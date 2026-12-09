// Package engine is the rules engine. It has no I/O and no clock: all
// randomness comes from a seeded generator stored in the State, so a match
// can be replayed exactly and saved as plain data.
package engine

import (
	"errors"
	"math/rand/v2"
	"sort"
)

type Phase string

const (
	PhaseRacing   Phase = "racing"
	PhaseRaceEnd  Phase = "raceEnd"
	PhaseMatchEnd Phase = "matchEnd"
)

type Config struct {
	TrackLength      int   // the finish line is this space
	FinishersPerRace int   // the race ends once this many racers finish
	Points           []int // points by finishing place: Points[0] for 1st
}

func DefaultConfig() Config {
	return Config{TrackLength: 30, FinishersPerRace: 2, Points: []int{3, 1}}
}

// RacersPerPlayer is how many racers each player gets, which is also the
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
	ErrPlayerCount = errors.New("need 2-5 players")
	ErrWrongPhase  = errors.New("not possible right now")
	ErrNotYourTurn = errors.New("it's not your turn")
)

type Player struct {
	ID     string   `json:"id"`
	Racers []string `json:"racers"` // racer ids, raced in this order
	Score  int      `json:"score"`
	Firsts int      `json:"firsts"` // races won; first tiebreaker
}

// Runner is one racer in the current race.
type Runner struct {
	RacerID  string `json:"racerId"`
	PlayerID string `json:"playerId"`
	Pos      int    `json:"pos"`
	Place    int    `json:"place"` // 0 while still racing
}

type Race struct {
	Number   int      `json:"number"`  // 1-based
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

type State struct {
	Config     Config       `json:"config"`
	Phase      Phase        `json:"phase"`
	Players    []Player     `json:"players"` // seat order
	TotalRaces int          `json:"totalRaces"`
	Race       Race         `json:"race"`
	Results    []RaceResult `json:"results"`
	Winners    []string     `json:"winners,omitempty"` // set when the match ends
	RNG        []byte       `json:"rng"`               // serialized PCG state
}

type EventType string

const (
	EvRaceStarted EventType = "raceStarted"
	EvRolled      EventType = "rolled"
	EvMoved       EventType = "moved"
	EvFinished    EventType = "finished"
	EvRaceEnded   EventType = "raceEnded"
	EvMatchEnded  EventType = "matchEnded"
)

// Event is one thing that happened, in order, so clients can animate and
// log the game step by step.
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
}

// NewMatch deals racers to players (seat order) and starts race 1.
// The draft replaces the random deal in milestone 3.
func NewMatch(playerIDs []string, seed uint64, cfg Config) (*State, []Event, error) {
	n := len(playerIDs)
	if n < MinPlayers || n > MaxPlayers {
		return nil, nil, ErrPlayerCount
	}
	quota := RacersPerPlayer(n)
	s := &State{Config: cfg, TotalRaces: quota}
	s.RNG, _ = rand.NewPCG(seed, seed^0x9e3779b97f4a7c15).MarshalBinary()

	pool := make([]string, len(Roster))
	for i, r := range Roster {
		pool[i] = r.ID
	}
	s.withRand(func(r *rand.Rand) {
		r.Shuffle(len(pool), func(i, j int) { pool[i], pool[j] = pool[j], pool[i] })
	})
	for i, id := range playerIDs {
		s.Players = append(s.Players, Player{ID: id, Racers: append([]string(nil), pool[i*quota:(i+1)*quota]...)})
	}
	return s, s.startRace(1), nil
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

// startRace lines up each player's next racer. The first player to move
// rotates every race so nobody always goes first.
func (s *State) startRace(number int) []Event {
	n := len(s.Players)
	race := Race{Number: number}
	for k := range n {
		p := s.Players[(number-1+k)%n]
		race.Runners = append(race.Runners, Runner{RacerID: p.Racers[number-1], PlayerID: p.ID})
	}
	s.Race = race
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

func (s *State) player(id string) *Player {
	for i := range s.Players {
		if s.Players[i].ID == id {
			return &s.Players[i]
		}
	}
	return nil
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

// NextRace moves from the results screen to the next race.
func (s *State) NextRace() ([]Event, error) {
	if s.Phase != PhaseRaceEnd {
		return nil, ErrWrongPhase
	}
	return s.startRace(s.Race.Number + 1), nil
}
