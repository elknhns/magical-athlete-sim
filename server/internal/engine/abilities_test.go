package engine

import (
	"encoding/json"
	"math/rand/v2"
	"reflect"
	"testing"
)

type at struct {
	racer string
	pos   int
}

// race sets up the last race of a match: player A runs the first racer, B
// the second, and so on, in that turn order and at those spaces. Rolls come
// from dice before the RNG.
func race(t *testing.T, dice []int, runners ...at) *State {
	t.Helper()
	s := &State{Config: DefaultConfig(), Phase: PhaseRacing, TotalRaces: 1, Picks: []Pick{}, Results: []RaceResult{}, dice: dice}
	s.RNG, _ = rand.NewPCG(1, 2).MarshalBinary()
	s.Race.Number = 1
	for i, r := range runners {
		id := string(rune('A' + i))
		s.Players = append(s.Players, Player{ID: id, Racers: []string{r.racer}, Used: []string{r.racer}})
		s.Race.Runners = append(s.Race.Runners, Runner{RacerID: r.racer, PlayerID: id, Pos: r.pos})
	}
	s.beginTurn()
	return s
}

func pos(s *State, racer string) int { return s.runner(racer).Pos }

func roll(t *testing.T, s *State) []Event {
	t.Helper()
	ev, err := s.Roll(s.Active().PlayerID)
	if err != nil {
		t.Fatal(err)
	}
	return ev
}

func decide(t *testing.T, s *State, use bool, target string) []Event {
	t.Helper()
	ev, err := s.Decide(s.Active().PlayerID, use, target)
	if err != nil {
		t.Fatal(err)
	}
	return ev
}

func wantPos(t *testing.T, s *State, want map[string]int) {
	t.Helper()
	for racer, p := range want {
		if got := pos(s, racer); got != p {
			t.Errorf("%s on %d, want %d", racer, got, p)
		}
	}
}

func fired(ev []Event, racer string) bool {
	for _, e := range ev {
		if e.Type == EvAbility && e.RacerID == racer {
			return true
		}
	}
	return false
}

func activeRacer(s *State) string { return s.Active().RacerID }

// ---- One racer at a time ----

func TestMedusaStopsPassers(t *testing.T) {
	s := race(t, []int{6}, at{"babayaga", 0}, at{"medusa", 3})
	ev := roll(t, s)
	wantPos(t, s, map[string]int{"babayaga": 4})
	if !fired(ev, "medusa") {
		t.Fatal("Medusa should report stopping Baba Yaga")
	}

	s = race(t, []int{3}, at{"babayaga", 0}, at{"medusa", 3})
	if ev := roll(t, s); fired(ev, "medusa") || pos(s, "babayaga") != 3 {
		t.Fatal("landing on Medusa isn't passing her")
	}
}

func TestMedusaIgnoresAbilityMoves(t *testing.T) {
	s := race(t, nil, at{"piper", 3}, at{"medusa", 1}, at{"babayaga", 0})
	decide(t, s, true, "babayaga")
	wantPos(t, s, map[string]int{"babayaga": 3})
}

func TestWukongDoublesOncePerRace(t *testing.T) {
	s := race(t, []int{4, 1, 5}, at{"wukong", 0}, at{"babayaga", 20})
	roll(t, s)
	if d := s.Race.Decision; d == nil || d.Kind != DecideDouble || d.Roll != 4 {
		t.Fatalf("want a double prompt, got %+v", d)
	}
	if _, err := s.Roll("A"); err != ErrDecide {
		t.Fatalf("rolling past a prompt: %v", err)
	}
	decide(t, s, true, "")
	wantPos(t, s, map[string]int{"wukong": 8})
	roll(t, s) // Baba Yaga
	roll(t, s)
	if s.Race.Decision != nil {
		t.Fatal("the somersault is once per race")
	}
	wantPos(t, s, map[string]int{"wukong": 13})
}

func TestDraculaGainsPerRacerPassed(t *testing.T) {
	s := race(t, []int{5}, at{"dracula", 0}, at{"cyclops", 2}, at{"piper", 3}, at{"kraken", 5})
	roll(t, s)
	// Passed Cyclops and the Piper, not the Kraken he landed on. Moving
	// 2 more takes him past the Kraken, but bonus moves don't pass.
	wantPos(t, s, map[string]int{"dracula": 7})
}

func TestHareMovesExtraButSkipsWhenAloneInFront(t *testing.T) {
	s := race(t, []int{3, 1, 2, 1}, at{"hare", 0}, at{"babayaga", 5})
	roll(t, s)
	wantPos(t, s, map[string]int{"hare": 5}) // tied for 1st: not alone
	roll(t, s)
	if activeRacer(s) != "hare" {
		t.Fatal("a tie for 1st shouldn't skip the Hare")
	}
	roll(t, s) // 5 → 9
	ev := roll(t, s)
	last := ev[len(ev)-1]
	if last.Type != EvSkipped || last.RacerID != "hare" || activeRacer(s) != "babayaga" {
		t.Fatalf("the Hare alone in 1st should skip: %+v", ev)
	}
}

func TestTortoiseNeverRolls(t *testing.T) {
	s := race(t, nil, at{"tortoise", 0}, at{"babayaga", 0})
	ev := roll(t, s)
	if ev[0].Type != EvAbility || ev[0].Value != 3 {
		t.Fatalf("tied for last: moves 3, got %+v", ev)
	}
	s = race(t, nil, at{"tortoise", 2}, at{"babayaga", 5})
	roll(t, s)
	wantPos(t, s, map[string]int{"tortoise": 7})
	if s.RNG == nil || len(s.dice) != 0 {
		t.Fatal("unexpected state")
	}
}

func TestCyclopsStompsHisSpace(t *testing.T) {
	s := race(t, []int{4}, at{"cyclops", 0}, at{"piper", 4}, at{"babayaga", 4}, at{"medusa", 9})
	roll(t, s)
	wantPos(t, s, map[string]int{"cyclops": 4, "piper": 2, "babayaga": 2, "medusa": 9})

	s = race(t, []int{1}, at{"cyclops", 0}, at{"piper", 1})
	roll(t, s)
	wantPos(t, s, map[string]int{"piper": 0})
}

func TestRobinRobsTheLeader(t *testing.T) {
	s := race(t, []int{5}, at{"robin", 0}, at{"piper", 2}, at{"babayaga", 4})
	ev := roll(t, s)
	wantPos(t, s, map[string]int{"robin": 6, "babayaga": 3, "piper": 2})
	if !fired(ev, "robin") {
		t.Fatal("Robin should report the robbery")
	}

	s = race(t, []int{3}, at{"robin", 0}, at{"piper", 2}, at{"babayaga", 4})
	roll(t, s)
	wantPos(t, s, map[string]int{"robin": 3, "babayaga": 4})
}

func TestPiperLuresWithinReach(t *testing.T) {
	s := race(t, []int{1}, at{"piper", 5}, at{"babayaga", 2}, at{"cyclops", 1}, at{"medusa", 6})
	d := s.Race.Decision
	if d == nil || d.Kind != DecideLure || !reflect.DeepEqual(d.Targets, []string{"babayaga"}) {
		t.Fatalf("only Baba Yaga is in reach: %+v", d)
	}
	if _, err := s.Roll("A"); err != ErrDecide {
		t.Fatalf("roll before answering: %v", err)
	}
	if _, err := s.Decide("A", true, "cyclops"); err != ErrBadTarget {
		t.Fatalf("out of reach: %v", err)
	}
	if _, err := s.Decide("B", false, ""); err != ErrNotYourTurn {
		t.Fatalf("someone else's prompt: %v", err)
	}
	decide(t, s, true, "babayaga")
	wantPos(t, s, map[string]int{"babayaga": 5})
	roll(t, s)
	wantPos(t, s, map[string]int{"piper": 6})

	s = race(t, nil, at{"piper", 0}, at{"babayaga", 0})
	if s.Race.Decision != nil {
		t.Fatal("nobody behind: no prompt")
	}
}

func TestHorsemanTripsLanders(t *testing.T) {
	s := race(t, []int{3, 2}, at{"babayaga", 0}, at{"horseman", 3})
	ev := roll(t, s)
	if ev[len(ev)-1].Type != EvTripped || !s.runner("babayaga").Tripped {
		t.Fatalf("Baba Yaga should trip: %+v", ev)
	}
	ev = roll(t, s) // Horseman moves on; Baba Yaga loses her turn
	if activeRacer(s) != "horseman" || s.runner("babayaga").Tripped {
		t.Fatalf("Baba Yaga should skip once: %+v", ev)
	}
}

func TestKrakenDragsBack(t *testing.T) {
	s := race(t, []int{4}, at{"babayaga", 0}, at{"kraken", 3})
	roll(t, s)
	wantPos(t, s, map[string]int{"babayaga": 3})

	s = race(t, []int{5}, at{"babayaga", 0}, at{"kraken", 3})
	roll(t, s)
	wantPos(t, s, map[string]int{"babayaga": 5})
}

func TestLeprechaunRerollsOnce(t *testing.T) {
	s := race(t, []int{2, 5, 1, 3}, at{"leprechaun", 0}, at{"babayaga", 10})
	roll(t, s)
	if d := s.Race.Decision; d == nil || d.Kind != DecideReroll || d.Roll != 2 {
		t.Fatalf("want a reroll prompt, got %+v", d)
	}
	decide(t, s, true, "")
	if s.Race.Decision != nil {
		t.Fatal("the second roll must be kept")
	}
	wantPos(t, s, map[string]int{"leprechaun": 5})
	roll(t, s) // Baba Yaga
	roll(t, s)
	decide(t, s, false, "")
	wantPos(t, s, map[string]int{"leprechaun": 8})
}

func TestBabaYagaHopsOnOthersSixes(t *testing.T) {
	s := race(t, []int{6, 6}, at{"cyclops", 0}, at{"babayaga", 0})
	roll(t, s)
	wantPos(t, s, map[string]int{"cyclops": 6, "babayaga": 2})
	roll(t, s)
	wantPos(t, s, map[string]int{"babayaga": 8}) // not on her own 6
}

// ---- Interactions ----

func TestKrakenDragsOntoHorseman(t *testing.T) {
	s := race(t, []int{4}, at{"babayaga", 0}, at{"kraken", 3}, at{"horseman", 3})
	roll(t, s)
	if pos(s, "babayaga") != 3 || !s.runner("babayaga").Tripped {
		t.Fatal("dragged onto the Horseman's space should trip")
	}
}

func TestStompIntoTentacles(t *testing.T) {
	s := race(t, []int{5}, at{"cyclops", 0}, at{"babayaga", 5}, at{"kraken", 2})
	roll(t, s)
	wantPos(t, s, map[string]int{"babayaga": 2}) // knocked to 3, dragged to 2
}

func TestRobbedLeaderFallsToKraken(t *testing.T) {
	s := race(t, []int{5}, at{"robin", 0}, at{"babayaga", 4}, at{"kraken", 2})
	roll(t, s)
	wantPos(t, s, map[string]int{"robin": 6, "babayaga": 2})
}

func TestDraculaStoppedByMedusaStillFeeds(t *testing.T) {
	s := race(t, []int{5}, at{"dracula", 0}, at{"cyclops", 1}, at{"medusa", 2})
	roll(t, s)
	// Stopped on 3, having passed Cyclops and Medusa: 2 more.
	wantPos(t, s, map[string]int{"dracula": 5})
}

func TestBabaYagaFinishingEndsTheRaceBeforeTheRoll(t *testing.T) {
	s := race(t, []int{6}, at{"cyclops", 0}, at{"babayaga", 28}, at{"hare", 30})
	s.Race.Runners[2].Place, s.Race.Finished = 1, 1
	roll(t, s)
	if s.Phase != PhaseMatchEnd || pos(s, "cyclops") != 0 || s.runner("babayaga").Place != 2 {
		t.Fatalf("race should end on Baba Yaga's finish: phase %s", s.Phase)
	}
}

func TestTimeoutsDecline(t *testing.T) {
	s := race(t, []int{4}, at{"wukong", 0}, at{"babayaga", 20})
	roll(t, s)
	ev, err := s.AutoAct()
	if err != nil || ev[0].Type != EvDeclined || pos(s, "wukong") != 4 || s.runner("wukong").UsedOnce {
		t.Fatalf("timeout should decline: %+v %v", ev, err)
	}

	s = race(t, []int{2}, at{"leprechaun", 0}, at{"babayaga", 20})
	if _, err := s.AutoAct(); err != nil || s.Race.Decision != nil || pos(s, "leprechaun") != 2 {
		t.Fatal("an auto-roll keeps the roll without a prompt")
	}
}

func TestOpenPromptSurvivesJSON(t *testing.T) {
	s := race(t, []int{3}, at{"wukong", 0}, at{"babayaga", 20})
	roll(t, s)
	b, _ := json.Marshal(s)
	var r State
	if err := json.Unmarshal(b, &r); err != nil {
		t.Fatal(err)
	}
	if _, err := r.Decide("A", true, ""); err != nil || pos(&r, "wukong") != 6 {
		t.Fatalf("restored prompt: %v", err)
	}
}

// Random play, prompts taken or declined at random, always finishes.
func TestRandomMatchesAlwaysFinish(t *testing.T) {
	for seed := range uint64(300) {
		n := 2 + int(seed%4)
		s := newMatch(t, n, seed, DefaultConfig())
		pick := rand.New(rand.NewPCG(seed, 7))
		for guard := 0; s.Phase != PhaseMatchEnd; guard++ {
			if guard > 5000 {
				t.Fatalf("seed %d: match never ended", seed)
			}
			if s.Phase != PhaseRacing || pick.IntN(4) > 0 {
				step(t, s)
				continue
			}
			if _, err := s.AutoAct(); err != nil {
				t.Fatal(err)
			}
		}
		for _, r := range s.Results {
			if r.Placings[0].Place != 1 {
				t.Fatalf("seed %d: race %d has no winner", seed, r.Number)
			}
		}
	}
}
