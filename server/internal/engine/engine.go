// Package engine is the rules engine. It has no I/O and no clock: all
// randomness comes from a seeded generator stored in the State, so a match
// can be replayed exactly and saved as plain data.
//
// Match flow: Draft → (SecretPick → Racing → RaceEnd)… → MatchEnd. Without a
// draft it starts at the first SecretPick.
package engine

import (
	"errors"
	"math/rand/v2"
	"slices"
	"sort"

	"github.com/mythmarathon/content"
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
	FinishersPerRace int // the race ends once this many racers finish
}

func DefaultConfig() Config {
	return Config{FinishersPerRace: 2}
}

// Prizes are the points for finishing 1st and 2nd, race by race. Later races
// are worth more, so it pays to save a strong racer.
var Prizes = [RacersPerPlayer][]int{{3, 1}, {4, 2}, {4, 2}, {5, 3}}

func DefaultSettings() Settings {
	return Settings{BoardMode: BoardModeOne, Boards: []string{content.Boards[0].ID}, Packs: []content.Pack{}}
}

// Check reports whether a match can be played with these settings.
func (c Settings) Check() error {
	if c.BoardMode != BoardModeOne && c.BoardMode != BoardModeRotate && c.BoardMode != BoardModeRandom {
		return ErrSettings
	}
	if len(c.Boards) == 0 {
		return ErrSettings
	}
	for i, id := range c.Boards {
		if content.BoardByID(id) == nil || slices.Contains(c.Boards[:i], id) {
			return ErrSettings
		}
	}
	for i, p := range c.Packs {
		if !slices.Contains(content.Expansions, p) || slices.Contains(c.Packs[:i], p) {
			return ErrSettings
		}
	}
	return nil
}

var (
	ErrPlayerCount   = errors.New("need 2-5 players")
	ErrWrongPhase    = errors.New("not possible right now")
	ErrNotYourTurn   = errors.New("it's not your turn")
	ErrRacerTaken    = errors.New("that racer isn't available")
	ErrNotYourRacer  = errors.New("pick one of your own racers that hasn't raced yet")
	ErrAlreadyPicked = errors.New("you've already locked in a racer for this race")
	ErrDecide        = errors.New("answer the ability prompt first")
	ErrNoDecision    = errors.New("there's nothing to decide right now")
	ErrBadTarget     = errors.New("that racer can't be chosen")
	ErrSettings      = errors.New("those game settings aren't possible")
	ErrTeams         = errors.New("every team needs 4 racers, and a racer can only be in one")
)

type Player struct {
	ID     string   `json:"id"`
	Racers []string `json:"racers"` // drafted racer ids, in draft order
	Used   []string `json:"used"`   // racers that have already raced
	Score  int      `json:"score"`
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

// PicksPerDeal is how many racers each player drafts from one deal. A deal
// has exactly enough for that, so all of it is taken.
const PicksPerDeal = 2

// Draft is the snake draft. Order lists who picks at each step: the seat
// order is shuffled once and rounds alternate forwards and backwards. The
// second deal starts one seat further on, so somebody else picks first.
type Draft struct {
	Deals [][]string `json:"deals"`           // the racers dealt so far, deal by deal
	Pool  []string   `json:"pool"`            // those of the last deal still available
	Deck  []string   `json:"deck"`            // racers not dealt yet; secret
	Order []string   `json:"order"`           // player id for every pick
	Pick  int        `json:"pick"`            // index into Order
	Autos []int      `json:"autos,omitempty"` // the picks nobody chose: out of time, or the last racer
}

type Race struct {
	Number   int       `json:"number"`  // 1-based; during SecretPick, the upcoming race
	Board    string    `json:"board"`   // content board id
	Runners  []Runner  `json:"runners"` // in turn order
	Active   int       `json:"active"`  // index into Runners
	Finished int       `json:"finished"`
	LastRoll int       `json:"lastRoll,omitempty"` // the last die thrown for a move; of two at once, the higher
	Bonus    int       `json:"bonus,omitempty"`    // extra spaces the active racer earned at the start of its turn, or Munchausen when he was wrongly doubted
	Double   bool      `json:"double,omitempty"`   // Malin Kundang stood alone at the start of his turn
	Switched bool      `json:"switched,omitempty"` // the traffic lights are the other way round than at the start
	Burnt    bool      `json:"burnt,omitempty"`    // Surtr has ended the race
	Fallen   int       `json:"fallen,omitempty"`   // trips that Hel hasn't moved for yet; none while the game waits for a roll
	Decision *Decision `json:"decision,omitempty"` // open ability prompt; the game waits for it
}

type State struct {
	Config     Config       `json:"config"`
	Settings   Settings     `json:"settings"`
	Phase      Phase        `json:"phase"`
	Players    []Player     `json:"players"` // seat order
	TotalRaces int          `json:"totalRaces"`
	Draft      Draft        `json:"draft"`
	Picks      []Pick       `json:"picks"` // secret picks for the upcoming race, in lock-in order
	Race       Race         `json:"race"`
	Results    []RaceResult `json:"results"`
	Winners    []string     `json:"winners,omitempty"` // set when the match ends
	RNG        []byte       `json:"rng"`               // serialized PCG state

	// Pending is the step that an open prompt interrupted. See step.go.
	Pending *Step `json:"pending,omitempty"`

	step *Step   // the step being played
	out  []Event // what happened in it so far
	dice []int   // tests only: rolls to use before the RNG
}

// seat makes a match with its players (seat order is kept for display), who
// have no racers yet.
func seat(playerIDs []string, seed uint64, cfg Config, set Settings) (*State, error) {
	n := len(playerIDs)
	if n < MinPlayers || n > MaxPlayers {
		return nil, ErrPlayerCount
	}
	if err := set.Check(); err != nil {
		return nil, err
	}
	s := &State{Config: cfg, Settings: set, TotalRaces: RacersPerPlayer, Picks: []Pick{}, Results: []RaceResult{}}
	s.RNG, _ = rand.NewPCG(seed, seed^0x9e3779b97f4a7c15).MarshalBinary()
	for _, id := range playerIDs {
		s.Players = append(s.Players, Player{ID: id, Racers: []string{}, Used: []string{}})
	}
	return s, nil
}

// NewMatchOf starts a match with these racers for each player, in seat order.
// It goes straight to the first secret pick.
func NewMatchOf(playerIDs []string, teams [][]string, seed uint64, cfg Config, set Settings) (*State, []Event, error) {
	s, err := seat(playerIDs, seed, cfg, set)
	if err != nil {
		return nil, nil, err
	}
	if err := CheckTeams(teams); err != nil || len(teams) != len(playerIDs) {
		return nil, nil, ErrTeams
	}
	for i, racers := range teams {
		s.Players[i].Racers = slices.Clone(racers)
	}
	return s, append([]Event{{Type: EvHandedOut}}, s.startPicking(1)...), nil
}

// CheckTeams reports whether these teams can race each other.
func CheckTeams(teams [][]string) error {
	if len(teams) < MinPlayers || len(teams) > MaxPlayers {
		return ErrTeams
	}
	taken := map[string]bool{}
	for _, racers := range teams {
		if len(racers) != RacersPerPlayer {
			return ErrTeams
		}
		for _, id := range racers {
			if _, ok := content.RacerByID(id); !ok || taken[id] {
				return ErrTeams
			}
			taken[id] = true
		}
	}
	return nil
}

// NewMatch starts the snake draft, which deals from every racer in the chosen
// packs. Without a draft, everyone gets their racers from the same deck.
func NewMatch(playerIDs []string, seed uint64, cfg Config, set Settings) (*State, []Event, error) {
	s, err := seat(playerIDs, seed, cfg, set)
	if err != nil {
		return nil, nil, err
	}
	const quota = RacersPerPlayer
	n := len(playerIDs)
	var deck []string
	for _, r := range Roster {
		if r.Pack == content.PackBase || slices.Contains(set.Packs, r.Pack) {
			deck = append(deck, r.ID)
		}
	}
	seats := append([]string(nil), playerIDs...)
	s.withRand(func(r *rand.Rand) {
		r.Shuffle(len(deck), func(i, j int) { deck[i], deck[j] = deck[j], deck[i] })
		r.Shuffle(len(seats), func(i, j int) { seats[i], seats[j] = seats[j], seats[i] })
	})
	if set.Dealt {
		for i := range s.Players {
			s.Players[i].Racers = slices.Clone(deck[i*quota : (i+1)*quota])
		}
		return s, append([]Event{{Type: EvHandedOut}}, s.startPicking(1)...), nil
	}
	order := make([]string, 0, n*quota)
	for round := range quota {
		for k := range n {
			if round%PicksPerDeal == 1 {
				k = n - 1 - k
			}
			order = append(order, seats[(k+round/PicksPerDeal)%n])
		}
	}
	s.Draft = Draft{Deck: deck, Order: order}
	s.deal()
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
	if len(s.dice) > 0 {
		v, s.dice = s.dice[0], s.dice[1:]
		return v
	}
	s.withRand(func(r *rand.Rand) { v = r.IntN(6) + 1 })
	return v
}

// stir mixes a player's throw into the dice, so that how they throw decides
// what comes up. The generator is secret, so nobody can aim for a number.
func (s *State) stir(throw int) {
	if throw == 0 {
		return
	}
	var a, b uint64
	s.withRand(func(r *rand.Rand) { a, b = r.Uint64(), r.Uint64() })
	s.RNG, _ = rand.NewPCG(a^uint64(throw), b).MarshalBinary()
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
		if d := s.Race.Decision; d != nil {
			return []string{d.PlayerID}
		}
		return []string{s.Active().PlayerID}
	}
	return nil
}

// ---- Racing ----

// rollForStart has everyone roll a die to go first. The highest does; those
// who tie for it roll again. It returns the first player's seat.
func (s *State) rollForStart(number int) (first int, events []Event) {
	in := make([]int, len(s.Players))
	for i := range in {
		in[i] = i
	}
	for {
		e := Event{Type: EvStartRolled, Race: number}
		best := 0
		var top []int
		for _, i := range in {
			var v int
			s.withRand(func(r *rand.Rand) { v = r.IntN(6) + 1 })
			e.Rolls = append(e.Rolls, StartRoll{PlayerID: s.Players[i].ID, Value: v})
			if v > best {
				best, top = v, nil
			}
			if v == best {
				top = append(top, i)
			}
		}
		if len(top) == 1 {
			e.PlayerID = s.Players[top[0]].ID
			return top[0], append(events, e)
		}
		events = append(events, e)
		in = top
	}
}

// startRace lines up the revealed picks, in seat order from whoever rolled
// highest.
func (s *State) startRace(number int) []Event {
	n := len(s.Players)
	first, events := s.rollForStart(number)
	race := Race{Number: number, Board: s.Race.Board}
	for k := range n {
		p := s.Players[(first+k)%n]
		pick, _ := s.PickOf(p.ID)
		race.Runners = append(race.Runners, Runner{RacerID: pick, PlayerID: p.ID})
	}
	s.Race = race
	s.Picks = []Pick{}
	s.Phase = PhaseRacing
	events = append(events, Event{Type: EvRaceStarted, Race: number, Board: race.Board})
	for i := range s.Race.Runners {
		events = append(events, s.setOff(&s.Race.Runners[i])...)
	}
	return append(events, s.play(s.newStep(StepStart))...)
}

// Active returns the runner whose turn it is, or nil outside a race.
func (s *State) Active() *Runner {
	if s.Phase != PhaseRacing {
		return nil
	}
	return &s.Race.Runners[s.Race.Active]
}

// Board is the track of the current (or upcoming) race.
func (s *State) Board() *content.Board { return content.BoardByID(s.Race.Board) }

// drawBoard picks the board for race number. A random one is only drawn again
// once all the others have been played as often.
func (s *State) drawBoard(number int) string {
	b := s.Settings.Boards
	switch s.Settings.BoardMode {
	case BoardModeRotate:
		return b[(number-1)%len(b)]
	case BoardModeRandom:
		played := map[string]int{}
		for _, r := range s.Results {
			played[r.Board]++
		}
		least := played[slices.MinFunc(b, func(x, y string) int { return played[x] - played[y] })]
		return s.randomOf(slices.DeleteFunc(slices.Clone(b), func(id string) bool { return played[id] > least }))
	}
	return b[0]
}

// endRace scores the race. A racer that left it scores nothing, not even
// its laurels.
func (s *State) endRace() {
	s.lastRites()
	runners := append([]Runner(nil), s.Race.Runners...)
	// Finishers by place, then the others by how far they got, then those
	// that left the race.
	sort.SliceStable(runners, func(i, j int) bool {
		a, b := runners[i], runners[j]
		if (a.Place == 0) != (b.Place == 0) {
			return a.Place != 0
		}
		if a.Place != 0 {
			return a.Place < b.Place
		}
		if a.Out != b.Out {
			return b.Out
		}
		return a.Pos > b.Pos
	})
	result := RaceResult{Number: s.Race.Number, Board: s.Race.Board}
	for _, r := range runners {
		x := Placing{PlayerID: r.PlayerID, RacerID: r.RacerID, Place: r.Place, Points: s.pointsFor(r.Place), Laurels: r.Laurels, Out: r.Out}
		x.Coins = r.Coins
		p := s.player(r.PlayerID)
		if r.Out {
			// A thief may have taken laurels that are now lost: not below 0 in all.
			x.Laurels, x.Coins = 0, max(-p.Score, min(0, r.Coins))
		}
		result.Placings = append(result.Placings, x)
		p.Score += x.Points + x.Laurels + x.Coins
	}
	s.Results = append(s.Results, result)
	s.emit(Event{Type: EvRaceEnded, Race: s.Race.Number})

	if s.Race.Number >= s.TotalRaces {
		s.Phase = PhaseMatchEnd
		s.Winners = s.winners()
		s.emit(Event{Type: EvMatchEnded, Winners: s.Winners})
		return
	}
	s.Phase = PhaseRaceEnd
}

// winners: highest score; a tie is shared.
func (s *State) winners() []string {
	best := 0
	for _, p := range s.Players {
		best = max(best, p.Score)
	}
	var ids []string
	for _, p := range s.Players {
		if p.Score == best {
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
