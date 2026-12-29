package engine

import (
	"encoding/json"
	"reflect"
	"slices"
	"testing"

	"github.com/mythmarathon/content"
)

func ids(n int) []string {
	out := make([]string, n)
	for i := range out {
		out[i] = string(rune('A' + i))
	}
	return out
}

func newMatch(t *testing.T, n int, seed uint64, cfg Config) *State {
	t.Helper()
	s, _, err := NewMatch(ids(n), seed, cfg, DefaultSettings())
	if err != nil {
		t.Fatal(err)
	}
	return s
}

// step makes one sensible move for whoever the game is waiting on:
// draft the first racer in the pool, pick the first unused racer, use an
// ability when asked (luring the first racer in reach), roll, or go to the
// next race.
func step(t *testing.T, s *State) []Event {
	t.Helper()
	var ev []Event
	var err error
	switch s.Phase {
	case PhaseDraft:
		ev, err = s.DraftPick(s.Drafter(), s.Draft.Pool[0])
	case PhaseSecretPick:
		id := s.WaitingOn()[0]
		ev, err = s.SecretPick(id, s.player(id).unused()[0])
	case PhaseRacing:
		if d := s.Race.Decision; d != nil {
			ev, err = s.Decide(d.PlayerID, true, append(d.Targets, "")[0], 0)
		} else {
			ev, err = s.Roll(s.Active().PlayerID, 0)
		}
	case PhaseRaceEnd:
		ev, err = s.NextRace()
	default:
		t.Fatalf("no move in phase %s", s.Phase)
	}
	if err != nil {
		t.Fatal(err)
	}
	return ev
}

func until(t *testing.T, s *State, phase Phase) []Event {
	t.Helper()
	var all []Event
	for guard := 0; s.Phase != phase; guard++ {
		if guard > 10000 {
			t.Fatalf("never reached %s", phase)
		}
		all = append(all, step(t, s)...)
	}
	return all
}

func playOut(t *testing.T, s *State) []Event { return until(t, s, PhaseMatchEnd) }

func TestPlayerCountAndRaces(t *testing.T) {
	for n := MinPlayers; n <= MaxPlayers; n++ {
		s := newMatch(t, n, 7, DefaultConfig())
		if s.TotalRaces != 4 || len(s.Draft.Order) != n*4 || len(s.Draft.Pool) != n*2 || len(s.Draft.Deck) != 26-n*2 {
			t.Errorf("%d players: races=%d picks=%d pool=%d deck=%d", n, s.TotalRaces, len(s.Draft.Order), len(s.Draft.Pool), len(s.Draft.Deck))
		}
	}
	for _, n := range []int{0, 1, 6} {
		if _, _, err := NewMatch(ids(n), 1, DefaultConfig(), DefaultSettings()); err != ErrPlayerCount {
			t.Errorf("%d players: got %v", n, err)
		}
	}
}

func TestSettings(t *testing.T) {
	s, _, err := NewMatch(ids(2), 1, DefaultConfig(), everything)
	if err != nil || len(s.Draft.Pool)+len(s.Draft.Deck) != len(Roster) {
		t.Fatalf("the Nusantara pack should join the draft: %d racers, %v", len(s.Draft.Pool)+len(s.Draft.Deck), err)
	}
	nusantara := []content.Pack{content.PackNusantara}
	for name, bad := range map[string]Settings{
		"mode":          {BoardMode: "all", Boards: []string{"sungai"}},
		"no board":      {BoardMode: BoardModeOne},
		"unknown board": {BoardMode: BoardModeOne, Boards: []string{"moon"}},
		"same board":    {BoardMode: BoardModeRotate, Boards: []string{"sungai", "sungai"}},
		"unknown pack":  {BoardMode: BoardModeOne, Boards: []string{"sungai"}, Packs: []content.Pack{"moon"}},
		"same pack":     {BoardMode: BoardModeOne, Boards: []string{"sungai"}, Packs: append(nusantara, nusantara...)},
	} {
		if _, _, err := NewMatch(ids(2), 1, DefaultConfig(), bad); err != ErrSettings {
			t.Errorf("%s: got %v", name, err)
		}
	}
}

func TestBoardsRotateAndAreDrawn(t *testing.T) {
	boards := func(set Settings, seed uint64) (out []string) {
		s, _, err := NewMatch(ids(2), seed, DefaultConfig(), set)
		if err != nil {
			t.Fatal(err)
		}
		for _, e := range playOut(t, s) {
			if e.Type == EvPickStarted { // shown before anyone picks a racer
				out = append(out, e.Board)
			}
		}
		return out
	}
	two := []string{"sungai", "crossroads"}
	if got := boards(Settings{BoardMode: BoardModeRotate, Boards: two}, 3); !reflect.DeepEqual(got, []string{"sungai", "crossroads", "sungai", "crossroads"}) {
		t.Errorf("rotate: %v", got)
	}
	if got := boards(Settings{BoardMode: BoardModeOne, Boards: two}, 3); !reflect.DeepEqual(got, []string{"sungai", "sungai", "sungai", "sungai"}) {
		t.Errorf("one: %v", got)
	}
	seen := map[string]bool{}
	for seed := range uint64(20) {
		drawn := map[string]bool{}
		for _, b := range boards(everything, seed) {
			if drawn[b] {
				t.Errorf("random, seed %d: %s came twice", seed, b)
			}
			drawn[b], seen[b] = true, true
		}
		// With fewer boards than races, each has its turn before one comes back.
		got := boards(Settings{BoardMode: BoardModeRandom, Boards: two}, seed)
		if got[0] == got[1] || got[2] == got[3] {
			t.Errorf("random, seed %d: %v", seed, got)
		}
	}
	if len(seen) != len(content.Boards) {
		t.Errorf("random: only saw %v", seen)
	}
}

func TestSnakeDraftOrder(t *testing.T) {
	s := newMatch(t, 3, 4, DefaultConfig())
	o := s.Draft.Order
	if len(o) != 12 {
		t.Fatalf("want 12 picks, got %d", len(o))
	}
	// Deal 1 goes there and back again; deal 2 does too, from the next seat on.
	a, b, c := o[0], o[1], o[2]
	if want := []string{a, b, c, c, b, a, b, c, a, a, c, b}; !slices.Equal(o, want) {
		t.Fatalf("order %v, want %v", o, want)
	}
	seen := map[string]bool{o[0]: true, o[1]: true, o[2]: true}
	if len(seen) != 3 {
		t.Fatalf("round 1 should include everyone once: %v", o[:3])
	}
}

func TestDraftPickRules(t *testing.T) {
	s := newMatch(t, 2, 1, DefaultConfig())
	drafter := s.Drafter()
	other := "A"
	if drafter == "A" {
		other = "B"
	}
	first := s.Draft.Pool[0]
	if _, err := s.DraftPick(other, first); err != ErrNotYourTurn {
		t.Fatalf("out of turn: %v", err)
	}
	if _, err := s.DraftPick(drafter, "nobody"); err != ErrRacerTaken {
		t.Fatalf("unknown racer: %v", err)
	}
	ev, err := s.DraftPick(drafter, first)
	if err != nil || ev[0].Type != EvDrafted || ev[0].RacerID != first || ev[0].PlayerID != drafter {
		t.Fatalf("draft: %v %+v", err, ev)
	}
	if _, err := s.DraftPick(other, first); err != ErrRacerTaken {
		t.Fatalf("taken racer: %v", err)
	}
	if _, err := s.Roll(drafter, 0); err != ErrWrongPhase {
		t.Fatalf("roll during draft: %v", err)
	}
}

func TestDraftFillsEveryHandThenOpensSecretPick(t *testing.T) {
	s := newMatch(t, 4, 2, DefaultConfig())
	ev := until(t, s, PhaseSecretPick)
	if ev[len(ev)-2].Type != EvDraftEnded || ev[len(ev)-1].Type != EvPickStarted {
		t.Fatalf("draft should end then open race 1 picks: %+v", ev[len(ev)-2:])
	}
	seen := map[string]bool{}
	for _, p := range s.Players {
		if len(p.Racers) != 4 {
			t.Fatalf("%s drafted %d, want 4", p.ID, len(p.Racers))
		}
		for _, r := range p.Racers {
			if seen[r] {
				t.Fatalf("%s drafted twice", r)
			}
			seen[r] = true
		}
	}
	if s.Race.Number != 1 || len(s.WaitingOn()) != 4 {
		t.Fatalf("everyone should owe a pick for race 1: race=%d waiting=%v", s.Race.Number, s.WaitingOn())
	}
}

func TestDraftDealsTwice(t *testing.T) {
	for n := MinPlayers; n <= MaxPlayers; n++ {
		s := newMatch(t, n, 11, DefaultConfig())
		first := slices.Clone(s.Draft.Pool)
		var ev []Event
		for len(s.Draft.Deals) == 1 {
			ev = append(ev, step(t, s)...)
		}
		// Everyone has two of the first deal, and the last card went by itself.
		for _, p := range s.Players {
			if len(p.Racers) != 2 || !slices.Contains(first, p.Racers[0]) || !slices.Contains(first, p.Racers[1]) {
				t.Fatalf("%d players: %s has %v from %v", n, p.ID, p.Racers, first)
			}
		}
		if len(ev) != 2*n+1 || !ev[2*n-1].Auto || ev[2*n-2].Auto || ev[2*n].Type != EvDealt {
			t.Fatalf("%d players: %+v", n, ev)
		}
		if s.Draft.Pick != 2*n || len(s.Draft.Pool) != 2*n || !slices.Equal(s.Draft.Pool, s.Draft.Deals[1]) {
			t.Fatalf("%d players: second deal %+v", n, s.Draft)
		}
		for _, id := range s.Draft.Pool {
			if slices.Contains(first, id) {
				t.Fatalf("%s was dealt twice", id)
			}
		}
		if _, err := s.DraftPick(s.Drafter(), s.Draft.Deck[0]); err != ErrRacerTaken {
			t.Fatalf("a racer still in the deck: %v", err)
		}
	}
}

func TestAutoDraftTakesFromPool(t *testing.T) {
	s := newMatch(t, 2, 3, DefaultConfig())
	drafter := s.Drafter()
	ev, err := s.AutoDraft()
	if err != nil || !ev[0].Auto || ev[0].PlayerID != drafter {
		t.Fatalf("auto draft: %v %+v", err, ev)
	}
	if indexOf(s.Draft.Pool, ev[0].RacerID) >= 0 || len(s.Draft.Pool) != 3 {
		t.Fatal("auto-drafted racer should leave the pool")
	}
}

func TestSecretPickRulesAndReveal(t *testing.T) {
	s := newMatch(t, 2, 5, DefaultConfig())
	until(t, s, PhaseSecretPick)
	a, b := s.player("A"), s.player("B")

	if _, err := s.SecretPick("A", b.Racers[0]); err != ErrNotYourRacer {
		t.Fatalf("someone else's racer: %v", err)
	}
	ev, err := s.SecretPick("A", a.Racers[2])
	if err != nil {
		t.Fatal(err)
	}
	if len(ev) != 1 || ev[0].Type != EvPicked || ev[0].RacerID != "" {
		t.Fatalf("a lock-in must not reveal the racer: %+v", ev)
	}
	if _, err := s.SecretPick("A", a.Racers[1]); err != ErrAlreadyPicked {
		t.Fatalf("second pick: %v", err)
	}
	if s.Phase != PhaseSecretPick {
		t.Fatal("must wait for B")
	}

	ev, _ = s.SecretPick("B", b.Racers[1])
	if ev[1].Type != EvRevealed || ev[2].Type != EvStartRolled {
		t.Fatalf("last pick should reveal and start: %+v", ev)
	}
	want := []Pick{{"A", a.Racers[2]}, {"B", b.Racers[1]}}
	if !reflect.DeepEqual(ev[1].Picks, want) {
		t.Fatalf("revealed %+v, want %+v", ev[1].Picks, want)
	}
	for _, r := range s.Race.Runners {
		if pick := map[string]string{"A": a.Racers[2], "B": b.Racers[1]}[r.PlayerID]; r.RacerID != pick {
			t.Fatalf("%s raced %s, picked %s", r.PlayerID, r.RacerID, pick)
		}
	}

	// A used racer can't be picked again.
	until(t, s, PhaseSecretPick)
	if _, err := s.SecretPick("A", a.Racers[2]); err != ErrNotYourRacer {
		t.Fatalf("reusing a racer: %v", err)
	}
}

func TestAutoPickAndForcedLastPick(t *testing.T) {
	s := newMatch(t, 2, 6, DefaultConfig())
	until(t, s, PhaseSecretPick)
	s.SecretPick("A", s.player("A").Racers[0])
	ev, err := s.AutoPick()
	if err != nil || ev[0].PlayerID != "B" || !ev[0].Auto || ev[1].Type != EvRevealed {
		t.Fatalf("auto pick for B: %v %+v", err, ev)
	}

	// Race 4: each player has one racer left, so the race starts with no picks needed.
	for s.Race.Number < 4 || s.Phase != PhaseRaceEnd {
		if s.Phase == PhaseMatchEnd {
			t.Fatal("ended early")
		}
		if s.Phase == PhaseRaceEnd && s.Race.Number == 3 {
			ev, _ := s.NextRace()
			types := []EventType{}
			for _, e := range ev {
				if e.Type != EvStartRolled {
					types = append(types, e.Type)
				}
			}
			want := []EventType{EvPickStarted, EvPicked, EvPicked, EvRevealed, EvRaceStarted}
			if !reflect.DeepEqual(types, want) {
				t.Fatalf("last race should start straight away: %v", types)
			}
			break
		}
		step(t, s)
	}
}

func TestSameSeedSameMatch(t *testing.T) {
	a, b := newMatch(t, 3, 42, DefaultConfig()), newMatch(t, 3, 42, DefaultConfig())
	ea, eb := playOut(t, a), playOut(t, b)
	if !reflect.DeepEqual(ea, eb) || !reflect.DeepEqual(a, b) {
		t.Fatal("same seed must give the same match")
	}
	if reflect.DeepEqual(ea, playOut(t, newMatch(t, 3, 43, DefaultConfig()))) {
		t.Fatal("different seeds should differ")
	}
}

func TestStateSurvivesJSONRoundTrip(t *testing.T) {
	s := newMatch(t, 3, 9, DefaultConfig())
	for range 15 { // mid-draft into the picks
		step(t, s)
	}
	raw, _ := json.Marshal(s)
	var restored State
	if err := json.Unmarshal(raw, &restored); err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(playOut(t, s), playOut(t, &restored)) {
		t.Fatal("a restored snapshot must continue identically, RNG included")
	}
}

func TestRollMovesAndTurnsRotate(t *testing.T) {
	s := race(t, []int{4}, at{"babayaga", 0}, at{"medusa", 20}, at{"cyclops", 20})
	if _, err := s.Roll("B", 0); err != ErrNotYourTurn {
		t.Fatalf("out of turn: %v", err)
	}
	ev, err := s.Roll("A", 0)
	if err != nil {
		t.Fatal(err)
	}
	roll, moved := ev[0], ev[1]
	if roll.Type != EvRolled || roll.Value != 4 || moved.Type != EvMoved || moved.To != 4 {
		t.Fatalf("bad events %+v", ev)
	}
	if s.Active().PlayerID != "B" {
		t.Fatal("turn should pass to the next racer")
	}
}

func TestHighestRollGoesFirst(t *testing.T) {
	ties, firsts := 0, map[string]bool{}
	for seed := range uint64(30) {
		s := newMatch(t, 3, seed, DefaultConfig())
		in := []string{"A", "B", "C"}
		for _, e := range until(t, s, PhaseRacing) {
			if e.Type != EvStartRolled {
				continue
			}
			best := slices.MaxFunc(e.Rolls, func(a, b StartRoll) int { return a.Value - b.Value }).Value
			var rolled, top []string
			for _, r := range e.Rolls {
				rolled = append(rolled, r.PlayerID)
				if r.Value == best {
					top = append(top, r.PlayerID)
				}
			}
			if !slices.Equal(rolled, in) {
				t.Fatalf("%v rolled, want %v", rolled, in)
			}
			if len(top) > 1 {
				ties++
				if e.PlayerID != "" {
					t.Fatalf("nobody wins a tie: %+v", e)
				}
			} else if e.PlayerID != top[0] || s.Race.Runners[0].PlayerID != top[0] {
				t.Fatalf("%s rolled highest: %+v, first is %s", top[0], e, s.Race.Runners[0].PlayerID)
			}
			in = top
		}
		// The others follow in seat order.
		k := int(s.Race.Runners[0].PlayerID[0] - 'A')
		for i, r := range s.Race.Runners {
			if want := s.Players[(k+i)%3].ID; r.PlayerID != want {
				t.Fatalf("runner %d is %s's, want %s's", i, r.PlayerID, want)
			}
		}
		firsts[s.Race.Runners[0].PlayerID] = true
	}
	if ties == 0 || len(firsts) != 3 {
		t.Fatalf("%d ties, first movers %v", ties, firsts)
	}
}

// How you throw decides the roll, every number stays as likely, and the same
// throw always gives the same roll.
func TestThrowDecidesTheRoll(t *testing.T) {
	throw := func(n int) int {
		s := race(t, nil, at{"babayaga", 0}, at{"medusa", 20})
		ev, err := s.Roll("A", n)
		if err != nil {
			t.Fatal(err)
		}
		return ev[0].Value
	}
	seen := map[int]int{}
	for n := range 6000 {
		seen[throw(n+1)]++
	}
	for v := 1; v <= 6; v++ {
		if seen[v] < 850 || seen[v] > 1150 {
			t.Errorf("rolled %d %d times in 6000", v, seen[v])
		}
	}
	if throw(7) != throw(7) {
		t.Error("the same throw should give the same roll")
	}

	// A throw with an answer survives the replays that later prompts cause.
	s := race(t, nil, at{"leprechaun", 0}, at{plain, 20}, at{"echo", 3})
	first, err := s.Roll("A", 5)
	if err != nil {
		t.Fatal(err)
	}
	second, err := s.Decide("A", true, "", 99)
	if err != nil {
		t.Fatal(err)
	}
	rolled := second[slices.IndexFunc(second, func(e Event) bool { return e.Type == EvRolled })].Value
	if s.Race.Decision == nil || s.Race.Decision.Roll != rolled {
		t.Fatalf("Echo should be asked about the %d: %+v (first %+v)", rolled, s.Race.Decision, first)
	}
	decide(t, s, DecideEcho, false, "")
	wantPos(t, s, map[string]int{"leprechaun": rolled})
}

func TestRaceEndsAfterTwoFinishersWithPoints(t *testing.T) {
	s := newMatch(t, 4, 3, DefaultConfig())
	until(t, s, PhaseRaceEnd)
	res := s.Results[0]
	if len(res.Placings) != 4 || res.Placings[0].Points != 3 || res.Placings[1].Points != 1 {
		t.Fatalf("podium wrong: %+v", res.Placings)
	}
	for _, p := range res.Placings[2:] {
		if p.Place != 0 || p.Points != 0 {
			t.Fatalf("non-finishers should score 0: %+v", p)
		}
	}
}

func TestFinishedRacersAreSkipped(t *testing.T) {
	cfg := DefaultConfig()
	cfg.FinishersPerRace = 3
	s := newMatch(t, 4, 8, cfg)
	until(t, s, PhaseRacing)
	for s.Phase == PhaseRacing {
		if s.Active().Place != 0 {
			t.Fatal("a finished racer got a turn")
		}
		step(t, s)
	}
}

func TestFullMatchUsesEveryRacerOnce(t *testing.T) {
	s := newMatch(t, 5, 21, DefaultConfig())
	events := playOut(t, s)
	if len(s.Results) != s.TotalRaces {
		t.Fatalf("%d results for %d races", len(s.Results), s.TotalRaces)
	}
	total, scored := 0, 0
	for i, res := range s.Results {
		for _, pl := range res.Placings {
			scored += pl.Points + pl.Laurels + pl.Coins
			if want := [][]int{{0, 3, 1}, {0, 4, 2}, {0, 4, 2}, {0, 5, 3}}[i][pl.Place]; pl.Points != want {
				t.Fatalf("race %d, place %d gave %d points, want %d", i+1, pl.Place, pl.Points, want)
			}
		}
	}
	for _, p := range s.Players {
		total += p.Score
		raced := map[string]bool{}
		for _, res := range s.Results {
			for _, pl := range res.Placings {
				if pl.PlayerID == p.ID {
					raced[pl.RacerID] = true
				}
			}
		}
		if len(raced) != len(p.Racers) {
			t.Fatalf("%s raced %v, drafted %v", p.ID, raced, p.Racers)
		}
	}
	if total != scored || scored < s.TotalRaces*3 {
		t.Fatalf("players have %d points, the races gave %d", total, scored)
	}
	last := events[len(events)-1]
	if last.Type != EvMatchEnded || !reflect.DeepEqual(last.Winners, s.Winners) || len(s.Winners) == 0 {
		t.Fatalf("bad match end %+v", last)
	}
}

func TestTiesAreShared(t *testing.T) {
	s := &State{Players: []Player{
		{ID: "A", Score: 5},
		{ID: "B", Score: 4},
		{ID: "C", Score: 2},
	}}
	if w := s.winners(); !reflect.DeepEqual(w, []string{"A"}) {
		t.Fatalf("the highest score wins, got %v", w)
	}
	s.Players[1].Score = 5
	if w := s.winners(); !reflect.DeepEqual(w, []string{"A", "B"}) {
		t.Fatalf("a tie should be shared, got %v", w)
	}
}
