// Package room manages rooms, seats, live connections and game timers.
package room

import (
	"crypto/rand"
	"encoding/binary"
	"errors"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/mythmarathon/content"
	"github.com/mythmarathon/server/internal/engine"
	"github.com/mythmarathon/server/internal/protocol"
	"github.com/mythmarathon/server/internal/stats"
)

const (
	MinPlayers  = engine.MinPlayers
	MaxPlayers  = engine.MaxPlayers
	MaxNameRune = 16
	MaxWatchers = 20
)

var (
	ErrRoomNotFound = errors.New("room not found")
	ErrRoomFull     = errors.New("room is full")
	ErrBusy         = errors.New("the server has no space for another room right now")
	ErrTooMany      = errors.New("too many people are watching this room")
	ErrStarted      = errors.New("game already started")
	ErrBadName      = errors.New("name must be 1-16 characters")
	ErrBadToken     = errors.New("invalid seat token")
	ErrNotHost      = errors.New("only the host can do that")
	ErrNotEnough    = errors.New("need at least 2 players to start")
	ErrNotReady     = errors.New("not everyone is ready yet")
	ErrNoSuchPlayer = errors.New("no such player")
	ErrNotInLobby   = errors.New("only possible in the lobby")
	ErrRoomClosed   = errors.New("room is closed")
	ErrNoMatch      = errors.New("no game in progress")
	ErrNoHumans     = errors.New("a room needs at least one person")
)

// Conn is one live client connection. Send must not block; if the client
// can't keep up it should drop the connection.
type Conn interface {
	Send(msg protocol.ServerMessage)
	Close(reason string)
}

type player struct {
	id        string
	token     string
	name      string
	conn      Conn
	connID    uint64
	dropTimer *time.Timer
	bot       bool   // a computer player: never connects, the server moves for it
	ready     bool   // said so, for the match or the next race: see readyLocked
	visitor   string // the random id of their browser, for the match log
}

// Room is safe for concurrent use. All state changes happen under mu, and
// every change is followed by a broadcast of the new view.
type Room struct {
	code    string
	cfg     Config
	onEmpty func(code string)

	mu       sync.Mutex
	hostID   string
	players  []*player       // seat order
	watchers map[uint64]Conn // spectators, by connection id: no seat, no secrets
	settings engine.Settings // for the next match
	match    *engine.State
	matchID  string // of the match in the match log
	// startOnArrival: a race against bots, which starts as soon as its host connects.
	startOnArrival bool
	teams          [][]string // the racers of each seat in a simulation, which only has bots; nil in any other room
	closed         bool
	nextConn       uint64
	lastSeen       time.Time

	// The one pending game timer (auto-roll or next race).
	timer    *time.Timer
	timerGen uint64
	deadline time.Time
	timerLen time.Duration // full length of the current timer
	// offlineTimer: the timer is the short one because everyone the game
	// is waiting on was offline when it was set.
	offlineTimer bool
	// shownAt is when clients will have played back every event so far.
	shownAt time.Time
	// graceUntil: after a restart, give players until then to reconnect
	// before the server plays for them.
	graceUntil time.Time

	// botTimer makes the next bot move; botGen invalidates stale ones.
	botTimer *time.Timer
	botGen   uint64
}

func newRoom(code string, cfg Config, onEmpty func(string)) *Room {
	return &Room{code: code, cfg: cfg, onEmpty: onEmpty, watchers: map[uint64]Conn{}, settings: engine.DefaultSettings(), lastSeen: time.Now()}
}

func (r *Room) Code() string { return r.code }

func (r *Room) phaseLocked() protocol.Phase {
	if r.match == nil {
		return protocol.PhaseLobby
	}
	return protocol.Phase(r.match.Phase)
}

func (r *Room) inLobbyLocked() bool { return r.match == nil }

func cleanName(name string) (string, error) {
	name = strings.Join(strings.Fields(name), " ")
	if n := utf8.RuneCountInString(name); n < 1 || n > MaxNameRune {
		return "", ErrBadName
	}
	return name, nil
}

// uniqueName appends " 2", " 3"... so two players never share a name.
func (r *Room) uniqueName(name string) string {
	taken := func(n string) bool {
		for _, p := range r.players {
			if strings.EqualFold(p.name, n) {
				return true
			}
		}
		return false
	}
	if !taken(name) {
		return name
	}
	for i := 2; ; i++ {
		if candidate := name + " " + strconv.Itoa(i); !taken(candidate) {
			return candidate
		}
	}
}

// join adds a new seat. The caller provides fresh ids.
func (r *Room) join(name, playerID, token string) (protocol.SeatResponse, error) {
	name, err := cleanName(name)
	if err != nil {
		return protocol.SeatResponse{}, err
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.closed {
		return protocol.SeatResponse{}, ErrRoomClosed
	}
	if !r.inLobbyLocked() || r.teams != nil {
		return protocol.SeatResponse{}, ErrStarted
	}
	if len(r.players) >= MaxPlayers {
		return protocol.SeatResponse{}, ErrRoomFull
	}
	p := &player{id: playerID, token: token, name: r.uniqueName(name)}
	r.players = append(r.players, p)
	if r.hostID == "" {
		r.hostID = p.id
	}
	// The seat exists before the WebSocket connects. If it never connects,
	// release it after the grace period like any other disconnect.
	r.scheduleDropLocked(p)
	r.lastSeen = time.Now()
	r.broadcastLocked(nil)
	return protocol.SeatResponse{Code: r.code, PlayerID: p.id, Token: p.token}, nil
}

func (r *Room) findByToken(token string) *player {
	for _, p := range r.players {
		if p.token == token {
			return p
		}
	}
	return nil
}

func (r *Room) indexOf(id string) int {
	for i, p := range r.players {
		if p.id == id {
			return i
		}
	}
	return -1
}

func (r *Room) playerLocked(id string) *player {
	if i := r.indexOf(id); i >= 0 {
		return r.players[i]
	}
	return nil
}

// Attach binds a connection to the seat owning token. An older connection
// for the same seat is closed (e.g. the player opened a second tab).
// It returns the player id and a detach func to call when the conn ends.
func (r *Room) Attach(token string, c Conn) (string, func(), error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.closed {
		return "", nil, ErrRoomClosed
	}
	p := r.findByToken(token)
	if p == nil {
		return "", nil, ErrBadToken
	}
	if p.conn != nil {
		p.conn.Send(protocol.ServerMessage{Type: protocol.MsgClosed, Message: "Opened in another tab."})
		p.conn.Close("replaced")
	}
	if p.dropTimer != nil {
		p.dropTimer.Stop()
		p.dropTimer = nil
	}
	r.nextConn++
	id := r.nextConn
	p.conn, p.connID = c, id
	r.lastSeen = time.Now()
	if r.offlineTimer && r.waitingOnLocked(p.id) {
		r.scheduleLocked() // back while we were rushing them: full timer again
	}
	if r.startOnArrival && p.id == r.hostID {
		r.startOnArrival = false
		if r.inLobbyLocked() && r.startLocked() == nil {
			return p.id, func() { r.detach(p.id, id) }, nil
		}
	}
	r.broadcastLocked(nil)
	playerID := p.id
	return playerID, func() { r.detach(playerID, id) }, nil
}

// Watch lets a connection follow the room without a seat. Spectators see
// what every player sees and can't act; they don't keep a room open. It
// returns a func to call when the conn ends.
func (r *Room) Watch(c Conn) (func(), error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.closed {
		return nil, ErrRoomClosed
	}
	if len(r.watchers) >= MaxWatchers {
		return nil, ErrTooMany
	}
	r.nextConn++
	id := r.nextConn
	r.watchers[id] = c
	r.watchSimulationLocked()
	r.broadcastLocked(nil)
	return func() {
		r.mu.Lock()
		defer r.mu.Unlock()
		delete(r.watchers, id)
		if !r.closed {
			r.watchSimulationLocked()
			r.broadcastLocked(nil)
		}
	}, nil
}

func (r *Room) detach(playerID string, connID uint64) {
	r.mu.Lock()
	defer r.mu.Unlock()
	p := r.playerLocked(playerID)
	if p == nil || p.connID != connID { // gone, or replaced by a newer conn
		return
	}
	p.conn = nil
	r.lastSeen = time.Now()
	r.scheduleDropLocked(p)
	if !r.offlineTimer && r.waitingOnLocked(p.id) && r.allWaitingOfflineLocked() {
		r.scheduleLocked() // nobody left to wait for: don't sit out a full timer
	}
	r.broadcastLocked(nil)
}

// readyLocked: p doesn't hold up the start of the match or the next race.
// In the lobby that takes being there, and the host is ready by starting.
func (r *Room) readyLocked(p *player) bool {
	if p.bot || r.inLobbyLocked() && p.id == r.hostID {
		return true
	}
	return p.ready && (p.conn != nil || !r.inLobbyLocked())
}

func (r *Room) allReadyLocked() bool {
	for _, p := range r.players {
		if !r.readyLocked(p) {
			return false
		}
	}
	return true
}

func (r *Room) clearReadyLocked() {
	for _, p := range r.players {
		p.ready = false
	}
}

// waitingLocked is who the game waits for: whoever has to move, or whoever
// isn't ready for the next race.
func (r *Room) waitingLocked() []string {
	if r.match == nil {
		return nil
	}
	if r.match.Phase != engine.PhaseRaceEnd {
		return r.match.WaitingOn()
	}
	var ids []string
	for _, p := range r.players {
		if !r.readyLocked(p) {
			ids = append(ids, p.id)
		}
	}
	return ids
}

// nextRaceLocked leaves the results screen.
func (r *Room) nextRaceLocked() ([]engine.Event, error) {
	events, err := r.match.NextRace()
	if err == nil {
		r.clearReadyLocked()
	}
	return events, err
}

// waitingOnLocked reports whether the game is waiting for playerID.
func (r *Room) waitingOnLocked(playerID string) bool {
	for _, id := range r.waitingLocked() {
		if id == playerID {
			return true
		}
	}
	return false
}

// allWaitingOfflineLocked: everyone the game waits on is disconnected.
func (r *Room) allWaitingOfflineLocked() bool {
	for _, id := range r.waitingLocked() {
		if p := r.playerLocked(id); p != nil && (p.conn != nil || p.bot) {
			return false
		}
	}
	return true
}

// scheduleDropLocked frees a lobby seat whose owner stays away longer than
// the grace period. Once the game has started seats are kept, so the
// player can come back mid-match (the server plays for them meanwhile).
func (r *Room) scheduleDropLocked(p *player) {
	if !r.inLobbyLocked() || r.cfg.LobbyGrace <= 0 || p.conn != nil || p.bot {
		return
	}
	if p.dropTimer != nil {
		p.dropTimer.Stop()
	}
	id, token := p.id, p.token
	p.dropTimer = time.AfterFunc(r.cfg.LobbyGrace, func() {
		r.mu.Lock()
		defer r.mu.Unlock()
		i := r.indexOf(id)
		if i < 0 || r.players[i].token != token || r.players[i].conn != nil || !r.inLobbyLocked() {
			return
		}
		r.removeLocked(i)
	})
}

// removeLocked drops seat i, hands host to the next seat if needed, and
// closes the room when nobody is left.
func (r *Room) removeLocked(i int) {
	p := r.players[i]
	if p.dropTimer != nil {
		p.dropTimer.Stop()
	}
	r.players = append(r.players[:i], r.players[i+1:]...)
	if r.hostID == p.id {
		r.hostID = ""
		// Prefer a connected player as the new host.
		for _, q := range r.players {
			if q.conn != nil {
				r.hostID = q.id
				break
			}
		}
		if r.hostID == "" {
			for _, q := range r.players {
				if !q.bot {
					r.hostID = q.id
					break
				}
			}
		}
	}
	if !r.hasHumansLocked() {
		r.closeLocked()
		if r.onEmpty != nil {
			go r.onEmpty(r.code)
		}
		return
	}
	r.broadcastLocked(nil)
}

// scheduleLocked (re)arms the game timer for the current state: the
// server drafts, picks or rolls for whoever is taking too long (much
// sooner if they're all offline), and moves on from the results screen
// if somebody never says they are ready.
func (r *Room) scheduleLocked() {
	r.stopBotLocked()
	r.timerGen++
	if r.timer != nil {
		r.timer.Stop()
		r.timer = nil
	}
	r.deadline = time.Time{}
	r.timerLen = 0
	r.offlineTimer = false
	if r.match == nil || r.closed || r.pausedLocked() {
		return
	}
	var d time.Duration
	switch r.match.Phase {
	case engine.PhaseDraft:
		d = r.cfg.DraftTimeout
	case engine.PhaseSecretPick:
		d = r.cfg.PickTimeout
	case engine.PhaseRacing:
		d = r.cfg.TurnTimeout
		if x := r.match.Race.Decision; x != nil && x.PlayerID != r.match.Active().PlayerID {
			d = r.cfg.AsideTimeout // somebody else's turn is waiting
		}
	case engine.PhaseRaceEnd:
		d = r.cfg.RaceEndDelay
	default:
		return
	}
	if left := time.Until(r.graceUntil); left > 0 {
		d = max(d, left)
	} else if r.teams != nil {
		if r.match.Phase == engine.PhaseRaceEnd {
			d = min(d, simulationRest) // nobody has to say they are ready
		}
	} else if r.allWaitingOfflineLocked() {
		d, r.offlineTimer = r.cfg.OfflineTurnTimeout, true
	}
	gen := r.timerGen
	wait := r.untilShownLocked() + d
	r.deadline = time.Now().Add(wait)
	r.timerLen = d
	r.timer = time.AfterFunc(wait, func() {
		r.mu.Lock()
		defer r.mu.Unlock()
		if gen != r.timerGen || r.closed || r.match == nil {
			return
		}
		r.autoActLocked()
	})
	r.scheduleBotLocked()
}

func (r *Room) autoActLocked() {
	var events []engine.Event
	var err error
	switch r.match.Phase {
	case engine.PhaseDraft:
		events, err = r.match.AutoDraft()
	case engine.PhaseSecretPick:
		events, err = r.match.AutoPick()
	case engine.PhaseRacing:
		events, err = r.match.AutoAct()
	case engine.PhaseRaceEnd:
		events, err = r.nextRaceLocked()
	}
	if err != nil {
		return
	}
	r.showLocked(events)
	r.scheduleLocked()
	r.broadcastLocked(events)
}

func randomSeed() uint64 {
	var b [8]byte
	_, _ = rand.Read(b[:])
	return binary.LittleEndian.Uint64(b[:])
}

// Handle applies one client message from playerID.
func (r *Room) Handle(playerID string, msg protocol.ClientMessage) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.closed {
		return ErrRoomClosed
	}
	i := r.indexOf(playerID)
	if i < 0 {
		return ErrNoSuchPlayer
	}
	r.lastSeen = time.Now()
	isHost := playerID == r.hostID

	switch msg.Type {
	case protocol.MsgStart:
		if !isHost {
			return ErrNotHost
		}
		return r.startLocked()

	case protocol.MsgDraftPick, protocol.MsgSecretPick, protocol.MsgRoll, protocol.MsgDecide:
		if r.match == nil {
			return ErrNoMatch
		}
		var events []engine.Event
		var err error
		switch msg.Type {
		case protocol.MsgDraftPick:
			events, err = r.match.DraftPick(playerID, msg.RacerID)
		case protocol.MsgSecretPick:
			events, err = r.match.SecretPick(playerID, msg.RacerID)
		case protocol.MsgDecide:
			events, err = r.match.Decide(playerID, msg.Use, msg.RacerID, msg.Throw)
		default:
			events, err = r.match.Roll(playerID, msg.Throw)
		}
		if err != nil {
			return err
		}
		r.showLocked(events)
		// A secret pick that isn't the last one keeps the same deadline
		// for everyone else; every other move starts a fresh timer.
		if msg.Type != protocol.MsgSecretPick || r.match.Phase != engine.PhaseSecretPick {
			r.scheduleLocked()
		} else if !r.offlineTimer && r.allWaitingOfflineLocked() {
			r.scheduleLocked()
		}
		r.broadcastLocked(events)
		return nil

	case protocol.MsgReady:
		if r.match != nil && r.match.Phase != engine.PhaseRaceEnd {
			return engine.ErrWrongPhase
		}
		r.players[i].ready = msg.Ready
		if r.match == nil || !r.allReadyLocked() {
			// Whoever is left may all be offline: don't sit out a full timer.
			if r.match != nil && r.offlineTimer != r.allWaitingOfflineLocked() {
				r.scheduleLocked()
			}
			r.broadcastLocked(nil)
			return nil
		}
		events, err := r.nextRaceLocked()
		if err != nil {
			return err
		}
		r.showLocked(events)
		r.scheduleLocked()
		r.broadcastLocked(events)
		return nil

	case protocol.MsgBackToLobby:
		if !isHost {
			return ErrNotHost
		}
		if r.match == nil || r.match.Phase != engine.PhaseMatchEnd {
			return engine.ErrWrongPhase
		}
		r.match = nil
		r.scheduleLocked()
		for _, p := range r.players {
			r.scheduleDropLocked(p) // offline players get the usual lobby grace
		}
		r.broadcastLocked(nil)
		return nil

	case protocol.MsgKick:
		if !isHost {
			return ErrNotHost
		}
		if !r.inLobbyLocked() {
			return ErrNotInLobby
		}
		j := r.indexOf(msg.PlayerID)
		if j < 0 || msg.PlayerID == playerID {
			return ErrNoSuchPlayer
		}
		if c := r.players[j].conn; c != nil {
			c.Send(protocol.ServerMessage{Type: protocol.MsgKicked, Message: "The host removed you from the room."})
			c.Close("kicked")
		}
		r.removeLocked(j)
		return nil

	case protocol.MsgSettings:
		if !isHost {
			return ErrNotHost
		}
		if !r.inLobbyLocked() {
			return ErrNotInLobby
		}
		if msg.Settings == nil {
			return engine.ErrSettings
		}
		if err := msg.Settings.Check(); err != nil {
			return err
		}
		r.settings = *msg.Settings
		if r.settings.Packs == nil {
			r.settings.Packs = []content.Pack{}
		}
		r.broadcastLocked(nil)
		return nil

	case protocol.MsgAddBot:
		if !isHost {
			return ErrNotHost
		}
		if !r.inLobbyLocked() {
			return ErrNotInLobby
		}
		if len(r.players) >= MaxPlayers {
			return ErrRoomFull
		}
		r.addBotLocked()
		r.broadcastLocked(nil)
		return nil

	case protocol.MsgLeave:
		if !r.inLobbyLocked() {
			return ErrNotInLobby
		}
		if c := r.players[i].conn; c != nil {
			c.Send(protocol.ServerMessage{Type: protocol.MsgClosed, Message: "You left the room."})
			c.Close("left")
		}
		r.removeLocked(i)
		return nil

	default:
		return errors.New("unknown message type")
	}
}

func (r *Room) seed() uint64 {
	if r.cfg.Seed != 0 {
		return r.cfg.Seed
	}
	return randomSeed()
}

// viewLocked is the room as youID may see it; "" is a spectator.
func (r *Room) viewLocked(youID string) *protocol.RoomView {
	v := &protocol.RoomView{
		Code:       r.code,
		Phase:      r.phaseLocked(),
		HostID:     r.hostID,
		YouID:      youID,
		Players:    make([]protocol.PlayerView, 0, len(r.players)),
		MinPlayers: MinPlayers,
		MaxPlayers: MaxPlayers,
		Watchers:   len(r.watchers),
		Settings:   r.settings,
		Match:      r.matchViewLocked(youID),
		Simulation: r.teams != nil,
	}
	for _, p := range r.players {
		v.Players = append(v.Players, protocol.PlayerView{ID: p.id, Name: p.name, Connected: p.conn != nil || p.bot, Bot: p.bot, Ready: r.readyLocked(p)})
	}
	return v
}

// matchViewLocked is what youID may see. The only hidden information is
// the secret picks: others see that you've locked in, not which racer.
func (r *Room) matchViewLocked(youID string) *protocol.MatchView {
	m := r.match
	if m == nil {
		return nil
	}
	v := &protocol.MatchView{
		Board:      m.Race.Board,
		LastRoll:   m.Race.LastRoll,
		Switched:   m.Race.Switched,
		Race:       m.Race.Number,
		TotalRaces: m.TotalRaces,
		Roster:     engine.Roster,
		Results:    m.Results,
		Winners:    m.Winners,
		Prizes:     engine.Prizes[:],
	}
	for _, p := range m.Players {
		v.Players = append(v.Players, protocol.MatchPlayerView{ID: p.ID, Score: p.Score, Racers: p.Racers, Used: p.Used})
	}
	if m.Phase == engine.PhaseDraft || m.Phase == engine.PhaseSecretPick && m.Race.Number == 1 && len(m.Draft.Order) > 0 {
		v.Draft = &protocol.DraftView{Deals: m.Draft.Deals, Pool: m.Draft.Pool, Order: m.Draft.Order, Pick: m.Draft.Pick, DrafterID: m.Drafter()}
	}
	if m.Phase == engine.PhaseSecretPick {
		v.Picked = []string{}
		for _, p := range m.Picks {
			v.Picked = append(v.Picked, p.PlayerID)
		}
		v.YourPick, _ = m.PickOf(youID)
	}
	v.Runners = append([]engine.Runner{}, m.Race.Runners...)
	if a := m.Active(); a != nil {
		v.ActivePlayerID, v.ActiveRacerID = a.PlayerID, a.RacerID
		v.Decision = m.Race.Decision
		if d := v.Decision; d != nil && d.Kind == engine.DecideClaim && d.PlayerID != youID {
			hidden := *d
			hidden.Roll = 0 // only Munchausen's own player knows it
			v.Decision = &hidden
		}
	}
	if !r.deadline.IsZero() {
		v.TimeLeftMs = max(0, time.Until(r.deadline).Milliseconds())
		v.TimerMs = r.timerLen.Milliseconds()
	}
	if v.Results == nil {
		v.Results = []engine.RaceResult{}
	}
	return v
}

func (r *Room) broadcastLocked(events []engine.Event) {
	r.recordLocked(events)
	for _, p := range r.players {
		if p.conn != nil {
			p.conn.Send(protocol.ServerMessage{Type: protocol.MsgState, Room: r.viewLocked(p.id), Events: events})
		}
	}
	if len(r.watchers) == 0 {
		return
	}
	msg := protocol.ServerMessage{Type: protocol.MsgState, Room: r.viewLocked(""), Events: events}
	for _, c := range r.watchers {
		c.Send(msg)
	}
}

// recognise says which browser a player came with.
func (r *Room) recognise(playerID, visitor string) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if p := r.playerLocked(playerID); p != nil {
		p.visitor = stats.Visitor(visitor)
	}
}

// Summary is the public, pre-join information about a room.
func (r *Room) Summary() protocol.RoomSummary {
	r.mu.Lock()
	defer r.mu.Unlock()
	return protocol.RoomSummary{Code: r.code, Phase: r.phaseLocked(), PlayerCount: len(r.players), MaxPlayers: MaxPlayers}
}

// startLocked starts a match with everyone in the lobby.
func (r *Room) startLocked() error {
	if !r.inLobbyLocked() {
		return ErrStarted
	}
	if len(r.players) < MinPlayers {
		return ErrNotEnough
	}
	if !r.allReadyLocked() {
		return ErrNotReady
	}
	ids := make([]string, len(r.players))
	for k, p := range r.players {
		ids[k] = p.id
		if p.dropTimer != nil {
			p.dropTimer.Stop()
			p.dropTimer = nil
		}
	}
	var m *engine.State
	var events []engine.Event
	var err error
	if r.teams != nil {
		m, events, err = engine.NewMatchOf(ids, r.teams, r.seed(), r.cfg.Engine, r.settings)
	} else {
		m, events, err = engine.NewMatch(ids, r.seed(), r.cfg.Engine, r.settings)
	}
	if err != nil {
		return err
	}
	r.match = m
	r.clearReadyLocked()
	r.showLocked(events)
	r.scheduleLocked()
	r.broadcastLocked(events)
	return nil
}

// idle reports when the room last saw activity and whether nobody is
// connected right now. Spectators only count in a simulation.
func (r *Room) idle() (time.Time, bool) {
	r.mu.Lock()
	defer r.mu.Unlock()
	for _, p := range r.players {
		if p.conn != nil {
			return r.lastSeen, false
		}
	}
	if r.teams != nil && len(r.watchers) > 0 {
		return r.lastSeen, false
	}
	return r.lastSeen, true
}

func (r *Room) closeLocked() {
	r.closed = true
	r.stopBotLocked()
	r.timerGen++
	if r.timer != nil {
		r.timer.Stop()
	}
	for _, p := range r.players {
		if p.dropTimer != nil {
			p.dropTimer.Stop()
		}
		if p.conn != nil {
			p.conn.Send(protocol.ServerMessage{Type: protocol.MsgClosed, Message: "The room has closed."})
			p.conn.Close("room closed")
		}
	}
	for _, c := range r.watchers {
		c.Send(protocol.ServerMessage{Type: protocol.MsgClosed, Message: "The room has closed."})
		c.Close("room closed")
	}
}

func (r *Room) close() {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.closeLocked()
}
