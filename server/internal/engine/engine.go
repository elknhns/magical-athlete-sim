// Package engine is the rules engine. It has no I/O and no clock: all
// randomness comes from a seeded generator stored in the State, so a match
// can be replayed exactly and saved as plain data.
//
// Match flow: Draft → (SecretPick → Racing → RaceEnd)… → MatchEnd.
package engine

import (
	"errors"
	"math/rand/v2"
	"sort"
)

type Phase string

const (
	PhaseDraft      Phase = "draft"
	PhaseSecretPick Phase = "secretPick"
	PhaseRacing     Phase = "racing"
	PhaseRaceEnd    Phase = "raceEnd"
	PhaseMatchEnd   Phase = "matchEnd"
)

type Config struct {
	TrackLength      int   // the finish line is this space
	FinishersPerRace int   // the race ends once this many racers finish
	Points           []int // points by finishing place: Points[0] for 1st
}

func DefaultConfig() Config {
	return Config{TrackLength: 30, FinishersPerRace: 2, Points: []int{3, 1}}
}

// RacersPerPlayer is how many racers each player drafts, which is also the
// number of races. It shrinks with more players so the 12-racer roster
// stretches to 5 players.
func RacersPerPlayer(players int) int {
	switch {
	case players <= 3:
		return 4
	case players == 4:
		return 3
	default:
		return 2
	}
}

const (
	MinPlayers = 2
	MaxPlayers = 5
)

var (
	ErrPlayerCount   = errors.New("need 2-5 players")
	ErrWrongPhase    = errors.New("not possible right now")
	ErrNotYourTurn   = errors.New("it's not your turn")
	ErrRacerTaken    = errors.New("that racer isn't available")
	ErrNotYourRacer  = errors.New("pick one of your own racers that hasn't raced yet")
	ErrAlreadyPicked = errors.New("you've already locked in a racer for this race")
)

type Player struct {
	ID     string   `json:"id"`
	Racers []string `json:"racers"` // drafted racer ids, in draft order
	Used   []string `json:"used"`   // racers that have already raced
	Score  int      `json:"score"`
	Firsts int      `json:"firsts"` // races won; first tiebreaker
}

func (p *Player) hasUnused(racerID string) bool {
	for _, r := range p.Racers {
		if r == racerID {
			for _, u := range p.Used {
				if u == racerID {
					return false
				}
			}
			return true
		}
	}
	return false
}

func (p *Player) unused() []string {
	var out []string
	for _, r := range p.Racers {
		if p.hasUnused(r) {
			out = append(out, r)
		}
	}
	return out
}

// Draft is the snake draft. Order lists who picks at each step: the seat
// order is shuffled once, then rounds alternate forwards and backwards.
type Draft struct {
	Pool  []string `json:"pool"`  // racers still available, in display order
	Order []string `json:"order"` // player id for every pick
	Pick  int      `json:"pick"`  // index into Order
}

// Runner is one racer in the current race.
type Runner struct {
	RacerID  string `json:"racerId"`
	PlayerID string `json:"playerId"`
	Pos      int    `json:"pos"`
	Place    int    `json:"place"` // 0 while still racing
}

type Race struct {
	Number   int      `json:"number"`  // 1-based; during SecretPick, the upcoming race
	Runners  []Runner `json:"runners"` // in turn order
	Active   int      `json:"active"`  // index into Runners
	Finished int      `json:"finished"`
}

type Placing struct {
	PlayerID string `json:"playerId"`
	RacerID  string `json:"racerId"`
	Place    int    `json:"place"` // 0 = did not finish
	Points   int    `json:"points"`
}

type RaceResult struct {
	Number   int       `json:"number"`
	Placings []Placing `json:"placings"`
}

// Pick is one player's racer for a race.
type Pick struct {
	PlayerID string `json:"playerId"`
	RacerID  string `json:"racerId"`
}

type State struct {
	Config     Config       `json:"config"`
	Phase      Phase        `json:"phase"`
	Players    []Player     `json:"players"` // seat order
	TotalRaces int          `json:"totalRaces"`
	Draft      Draft        `json:"draft"`
	Picks      []Pick       `json:"picks"` // secret picks for the upcoming race, in lock-in order
	Race       Race         `json:"race"`
	Results    []RaceResult `json:"results"`
	Winners    []string     `json:"winners,omitempty"` // set when the match ends
	RNG        []byte       `json:"rng"`               // serialized PCG state
}

type EventType string

const (
	EvDraftStarted EventType = "draftStarted"
	EvDrafted      EventType = "drafted"
	EvDraftEnded   EventType = "draftEnded"
	EvPickStarted  EventType = "pickStarted"
	EvPicked       EventType = "picked" // no racer id: picks stay secret until the reveal
	EvRevealed     EventType = "revealed"
	EvRaceStarted  EventType = "raceStarted"
	EvRolled       EventType = "rolled"
	EvMoved        EventType = "moved"
	EvFinished     EventType = "finished"
	EvRaceEnded    EventType = "raceEnded"
	EvMatchEnded   EventType = "matchEnded"
)

// Event is one thing that happened, in order, so clients can animate and
// log the game step by step. Every event is safe to show every player.
type Event struct {
	Type     EventType `json:"type"`
	Race     int       `json:"race,omitempty"`
	PlayerID string    `json:"playerId,omitempty"`
	RacerID  string    `json:"racerId,omitempty"`
	Value    int       `json:"value,omitempty"` // die roll
	From     int       `json:"from,omitempty"`
	To       int       `json:"to,omitempty"`
	Place    int       `json:"place,omitempty"`
	Points   int       `json:"points,omitempty"`
	Auto     bool      `json:"auto,omitempty"` // done by the server on a timeout
	Winners  []string  `json:"winners,omitempty"`
	Picks    []Pick    `json:"picks,omitempty"` // revealed picks
}

// NewMatch seats the players (seat order is kept for display) and starts
// the snake draft over the whole roster.
func NewMatch(playerIDs []string, seed uint64, cfg Config) (*State, []Event, error) {
	n := len(playerIDs)
	if n < MinPlayers || n > MaxPlayers {
		return nil, nil, ErrPlayerCount
	}
	quota := RacersPerPlayer(n)
	if n*quota > len(Roster) {
		return nil, nil, ErrPlayerCount
	}
	s := &State{Config: cfg, TotalRaces: quota, Picks: []Pick{}, Results: []RaceResult{}}
	s.RNG, _ = rand.NewPCG(seed, seed^0x9e3779b97f4a7c15).MarshalBinary()
	for _, id := range playerIDs {
		s.Players = append(s.Players, Player{ID: id, Racers: []string{}, Used: []string{}})
	}

	pool := make([]string, len(Roster))
	for i, r := range Roster {
		pool[i] = r.ID
	}
	seats := append([]string(nil), playerIDs...)
	s.withRand(func(r *rand.Rand) {
		r.Shuffle(len(pool), func(i, j int) { pool[i], pool[j] = pool[j], pool[i] })
		r.Shuffle(len(seats), func(i, j int) { seats[i], seats[j] = seats[j], seats[i] })
	})
	order := make([]string, 0, n*quota)
	for round := range quota {
		for k := range n {
			if round%2 == 0 {
				order = append(order, seats[k])
			} else {
				order = append(order, seats[n-1-k])
			}
		}
	}
	s.Draft = Draft{Pool: pool, Order: order}
	s.Phase = PhaseDraft
	return s, []Event{{Type: EvDraftStarted}}, nil
}

func (s *State) withRand(f func(*rand.Rand)) {
	pcg := &rand.PCG{}
	if err := pcg.UnmarshalBinary(s.RNG); err != nil {
		panic("engine: corrupt RNG state: " + err.Error())
	}
	f(rand.New(pcg))
	s.RNG, _ = pcg.MarshalBinary()
}

func (s *State) rollDie() (v int) {
	s.withRand(func(r *rand.Rand) { v = r.IntN(6) + 1 })
	return v
}

func (s *State) randomOf(ids []string) (id string) {
	s.withRand(func(r *rand.Rand) { id = ids[r.IntN(len(ids))] })
	return id
}

func (s *State) player(id string) *Player {
	for i := range s.Players {
		if s.Players[i].ID == id {
			return &s.Players[i]
		}
	}
	return nil
}

// WaitingOn lists the players the game is waiting for right now.
func (s *State) WaitingOn() []string {
	switch s.Phase {
	case PhaseDraft:
		return []string{s.Draft.Order[s.Draft.Pick]}
	case PhaseSecretPick:
		var ids []string
		for _, p := range s.Players {
			if _, ok := s.PickOf(p.ID); !ok {
				ids = append(ids, p.ID)
			}
		}
		return ids
	case PhaseRacing:
		return []string{s.Active().PlayerID}
	}
	return nil
}

// ---- Racing ----

// startRace lines up the revealed picks. The first player to move rotates
// every race so nobody always goes first.
func (s *State) startRace(number int) []Event {
	n := len(s.Players)
	race := Race{Number: number}
	for k := range n {
		p := s.Players[(number-1+k)%n]
		pick, _ := s.PickOf(p.ID)
		race.Runners = append(race.Runners, Runner{RacerID: pick, PlayerID: p.ID})
	}
	s.Race = race
	s.Picks = []Pick{}
	s.Phase = PhaseRacing
	return []Event{{Type: EvRaceStarted, Race: number}}
}

// Active returns the runner whose turn it is, or nil outside a race.
func (s *State) Active() *Runner {
	if s.Phase != PhaseRacing {
		return nil
	}
	return &s.Race.Runners[s.Race.Active]
}

// Roll takes the active player's turn: roll a die and move.
func (s *State) Roll(playerID string) ([]Event, error) {
	a := s.Active()
	if a == nil {
		return nil, ErrWrongPhase
	}
	if a.PlayerID != playerID {
		return nil, ErrNotYourTurn
	}
	v := s.rollDie()
	events := []Event{{Type: EvRolled, PlayerID: a.PlayerID, RacerID: a.RacerID, Value: v}}
	events = append(events, s.move(a, v)...)

	if s.Race.Finished >= s.Config.FinishersPerRace || s.Race.Finished == len(s.Race.Runners) {
		return append(events, s.endRace()...), nil
	}
	s.advanceTurn()
	return events, nil
}

func (s *State) move(r *Runner, steps int) []Event {
	from := r.Pos
	r.Pos = min(r.Pos+steps, s.Config.TrackLength)
	events := []Event{{Type: EvMoved, PlayerID: r.PlayerID, RacerID: r.RacerID, From: from, To: r.Pos}}
	if r.Pos >= s.Config.TrackLength && r.Place == 0 {
		s.Race.Finished++
		r.Place = s.Race.Finished
		events = append(events, Event{Type: EvFinished, PlayerID: r.PlayerID, RacerID: r.RacerID, Place: r.Place, Points: s.pointsFor(r.Place)})
	}
	return events
}

func (s *State) pointsFor(place int) int {
	if place >= 1 && place <= len(s.Config.Points) {
		return s.Config.Points[place-1]
	}
	return 0
}

func (s *State) advanceTurn() {
	n := len(s.Race.Runners)
	for k := 1; k <= n; k++ {
		i := (s.Race.Active + k) % n
		if s.Race.Runners[i].Place == 0 {
			s.Race.Active = i
			return
		}
	}
}

func (s *State) endRace() []Event {
	runners := append([]Runner(nil), s.Race.Runners...)
	// Finishers by place, then everyone else by how far they got.
	sort.SliceStable(runners, func(i, j int) bool {
		a, b := runners[i], runners[j]
		if (a.Place == 0) != (b.Place == 0) {
			return a.Place != 0
		}
		if a.Place != 0 {
			return a.Place < b.Place
		}
		return a.Pos > b.Pos
	})
	result := RaceResult{Number: s.Race.Number}
	for _, r := range runners {
		pts := s.pointsFor(r.Place)
		result.Placings = append(result.Placings, Placing{PlayerID: r.PlayerID, RacerID: r.RacerID, Place: r.Place, Points: pts})
		p := s.player(r.PlayerID)
		p.Score += pts
		if r.Place == 1 {
			p.Firsts++
		}
	}
	s.Results = append(s.Results, result)
	events := []Event{{Type: EvRaceEnded, Race: s.Race.Number}}

	if s.Race.Number >= s.TotalRaces {
		s.Phase = PhaseMatchEnd
		s.Winners = s.winners()
		return append(events, Event{Type: EvMatchEnded, Winners: s.Winners})
	}
	s.Phase = PhaseRaceEnd
	return events
}

// winners: highest score; ties broken by most race wins; still tied = shared.
func (s *State) winners() []string {
	best := s.Players[0]
	for _, p := range s.Players[1:] {
		if p.Score > best.Score || (p.Score == best.Score && p.Firsts > best.Firsts) {
			best = p
		}
	}
	var ids []string
	for _, p := range s.Players {
		if p.Score == best.Score && p.Firsts == best.Firsts {
			ids = append(ids, p.ID)
		}
	}
	return ids
}

// NextRace moves from the results screen to the secret pick for the next race.
func (s *State) NextRace() ([]Event, error) {
	if s.Phase != PhaseRaceEnd {
		return nil, ErrWrongPhase
	}
	return s.startPicking(s.Race.Number + 1), nil
}
