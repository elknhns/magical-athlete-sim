package room

import (
	"crypto/rand"
	"encoding/hex"
	"math/big"
	"strings"
	"sync"
	"time"

	"github.com/mythmarathon/server/internal/engine"
	"github.com/mythmarathon/server/internal/protocol"
	"github.com/mythmarathon/server/internal/stats"
)

// Room codes avoid letters that are easy to confuse (I, O) and digits.
const codeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ"
const codeLength = 4

type Config struct {
	// MaxRooms is how many rooms there can be at once; 0 means no limit.
	MaxRooms int
	// LobbyGrace is how long a lobby seat is held for a disconnected player.
	LobbyGrace time.Duration
	// IdleTTL is how long a room with nobody connected is kept.
	IdleTTL time.Duration
	// DraftTimeout is how long a player has for each draft pick.
	DraftTimeout time.Duration
	// PickTimeout is how long everyone has to lock in a racer before a race.
	PickTimeout time.Duration
	// TurnTimeout is how long a player has to roll before the server rolls for them.
	TurnTimeout time.Duration
	// AsideTimeout is how long a player has to answer a prompt during
	// someone else's turn.
	AsideTimeout time.Duration
	// OfflineTurnTimeout replaces the timers above when everyone the game
	// is waiting on is disconnected.
	OfflineTurnTimeout time.Duration
	// RaceEndDelay is how long the results screen waits for everyone to be
	// ready before the next race starts anyway.
	RaceEndDelay time.Duration
	// BotDelay is how long a bot "thinks" before each move.
	BotDelay time.Duration
	// StepTime is how long clients show a token walking one space. Timers
	// and bots wait until the last move has been shown; 0 means no waiting.
	StepTime time.Duration
	Engine   engine.Config
	// Log is where matches are written down; nil keeps nothing.
	Log *stats.Log
	// Seed fixes the dice for tests; 0 means random.
	Seed uint64

	thinking *budget // what bots have left, for all rooms together
}

func DefaultConfig() Config {
	return Config{
		MaxRooms:           1000,
		LobbyGrace:         60 * time.Second,
		IdleTTL:            30 * time.Minute,
		DraftTimeout:       45 * time.Second,
		PickTimeout:        30 * time.Second,
		TurnTimeout:        20 * time.Second,
		AsideTimeout:       8 * time.Second,
		OfflineTurnTimeout: 2 * time.Second,
		RaceEndDelay:       60 * time.Second,
		BotDelay:           1200 * time.Millisecond,
		StepTime:           500 * time.Millisecond,
		Engine:             engine.DefaultConfig(),
	}
}

type Manager struct {
	cfg   Config
	mu    sync.Mutex
	rooms map[string]*Room
	stop  chan struct{}
	once  sync.Once
	// suspended: rooms were handed off for a restart; don't overwrite the
	// saved snapshot with the now-empty room list.
	suspended bool
	saveMu    sync.Mutex // one SaveTo at a time
}

func NewManager(cfg Config) *Manager {
	cfg.thinking = newBudget(time.Now())
	return &Manager{cfg: cfg, rooms: map[string]*Room{}, stop: make(chan struct{})}
}

func randomCode() string {
	var b strings.Builder
	for range codeLength {
		n, _ := rand.Int(rand.Reader, big.NewInt(int64(len(codeAlphabet))))
		b.WriteByte(codeAlphabet[n.Int64()])
	}
	return b.String()
}

func randomHex(n int) string {
	b := make([]byte, n)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

// NormalizeCode upper-cases and trims user input.
func NormalizeCode(code string) string { return strings.ToUpper(strings.TrimSpace(code)) }

// Create makes a new room and seats the host in it.
func (m *Manager) Create(hostName string) (protocol.SeatResponse, error) {
	if _, err := cleanName(hostName); err != nil {
		return protocol.SeatResponse{}, err
	}
	r, err := m.open()
	if err != nil {
		return protocol.SeatResponse{}, err
	}
	return r.join(hostName, randomHex(8), randomHex(24))
}

// open makes an empty room, if there is space for one more.
func (m *Manager) open() (*Room, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.cfg.MaxRooms > 0 && len(m.rooms) >= m.cfg.MaxRooms {
		return nil, ErrBusy
	}
	code := randomCode()
	for m.rooms[code] != nil {
		code = randomCode()
	}
	r := newRoom(code, m.cfg, m.remove)
	m.rooms[code] = r
	return r, nil
}

func (m *Manager) Get(code string) (*Room, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	r, ok := m.rooms[NormalizeCode(code)]
	if !ok {
		return nil, ErrRoomNotFound
	}
	return r, nil
}

func (m *Manager) Join(code, name string) (protocol.SeatResponse, error) {
	r, err := m.Get(code)
	if err != nil {
		return protocol.SeatResponse{}, err
	}
	return r.join(name, randomHex(8), randomHex(24))
}

// Recognise says which browser a player came with, so that the match log can
// tell who comes back. An id that isn't one is ignored.
func (m *Manager) Recognise(seat protocol.SeatResponse, visitor string) {
	if r, err := m.Get(seat.Code); err == nil {
		r.recognise(seat.PlayerID, visitor)
	}
}

// AgainstBots seats n bots next to a new room's host. The match starts once
// the host connects.
func (m *Manager) AgainstBots(seat protocol.SeatResponse, n int) {
	if r, err := m.Get(seat.Code); err == nil {
		r.againstBots(n)
	}
}

func (m *Manager) remove(code string) {
	m.mu.Lock()
	r, ok := m.rooms[code]
	delete(m.rooms, code)
	m.mu.Unlock()
	if ok {
		r.close()
	}
}

func (m *Manager) Count() int {
	m.mu.Lock()
	defer m.mu.Unlock()
	return len(m.rooms)
}

// RunJanitor removes rooms nobody has been connected to for IdleTTL.
func (m *Manager) RunJanitor(every time.Duration) {
	t := time.NewTicker(every)
	defer t.Stop()
	for {
		select {
		case <-m.stop:
			return
		case <-t.C:
			m.sweep(time.Now())
		}
	}
}

func (m *Manager) sweep(now time.Time) {
	m.mu.Lock()
	rooms := make([]*Room, 0, len(m.rooms))
	for _, r := range m.rooms {
		rooms = append(rooms, r)
	}
	m.mu.Unlock()
	for _, r := range rooms {
		if last, empty := r.idle(); empty && now.Sub(last) > m.cfg.IdleTTL {
			m.remove(r.code)
		}
	}
}

func (m *Manager) stopJanitor() { m.once.Do(func() { close(m.stop) }) }

// Shutdown closes every room and tells its players so.
func (m *Manager) Shutdown() {
	m.stopJanitor()
	m.mu.Lock()
	codes := make([]string, 0, len(m.rooms))
	for c := range m.rooms {
		codes = append(codes, c)
	}
	m.mu.Unlock()
	for _, c := range codes {
		m.remove(c)
	}
}
