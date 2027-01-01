package engine

import (
	"encoding/json"
	"math/rand/v2"
	"os"
	"reflect"
	"slices"
	"strconv"
	"strings"
	"testing"

	"github.com/mythmarathon/content"
)

type at struct {
	racer string
	pos   int
}

// race sets up the last race of a match on Meadow Run (no tiles; corners on
// 10 and 20): player A runs the first racer, B the second, and so on, in that
// turn order and at those spaces. Rolls come from dice before the RNG.
func race(t *testing.T, dice []int, runners ...at) *State {
	t.Helper()
	return raceOn(t, "meadow-run", dice, nil, runners...)
}

func raceOn(t *testing.T, board string, dice []int, before func(*State), runners ...at) *State {
	t.Helper()
	s := &State{Config: DefaultConfig(), Settings: DefaultSettings(), Phase: PhaseRacing, TotalRaces: 1, Picks: []Pick{}, Results: []RaceResult{}, dice: dice}
	s.RNG, _ = rand.NewPCG(1, 2).MarshalBinary()
	s.Race.Number, s.Race.Board = 1, board
	for i, r := range runners {
		id := string(rune('A' + i))
		s.Players = append(s.Players, Player{ID: id, Racers: []string{r.racer}, Used: []string{r.racer}})
		s.Race.Runners = append(s.Race.Runners, Runner{RacerID: r.racer, PlayerID: id, Pos: r.pos})
	}
	if before != nil {
		before(s)
	}
	s.play(s.newStep(StepStart))
	return s
}

func pos(s *State, racer string) int { return s.runner(racer).Pos }

func roll(t *testing.T, s *State) []Event {
	t.Helper()
	ev, err := s.Roll(s.Active().PlayerID, 0)
	if err != nil {
		t.Fatal(err)
	}
	return ev
}

// decide answers the open prompt, which must be of this kind.
func decide(t *testing.T, s *State, kind DecisionKind, use bool, target string) []Event {
	t.Helper()
	d := s.Race.Decision
	if d == nil || d.Kind != kind {
		t.Fatalf("want a %s prompt, got %+v", kind, d)
	}
	ev, err := s.Decide(d.PlayerID, use, target, 0)
	if err != nil {
		t.Fatal(err)
	}
	return ev
}

func noPrompt(t *testing.T, s *State) {
	t.Helper()
	if s.Race.Decision != nil {
		t.Fatalf("unexpected prompt %+v", s.Race.Decision)
	}
}

func wantPos(t *testing.T, s *State, want map[string]int) {
	t.Helper()
	for racer, p := range want {
		if got := pos(s, racer); got != p {
			t.Errorf("%s on %d, want %d", racer, got, p)
		}
	}
}

func wantTripped(t *testing.T, s *State, want bool, racers ...string) {
	t.Helper()
	for _, r := range racers {
		if s.runner(r).Tripped != want {
			t.Errorf("%s tripped: %v, want %v", r, !want, want)
		}
	}
}

func count(ev []Event, typ EventType, racer string) (n int) {
	for _, e := range ev {
		if e.Type == typ && e.RacerID == racer {
			n++
		}
	}
	return n
}

func fired(ev []Event, racer string) bool   { return count(ev, EvAbility, racer) > 0 }
func blocked(ev []Event, racer string) bool { return count(ev, EvBlocked, racer) > 0 }
func activeRacer(s *State) string           { return s.Active().RacerID }

// Plain racers for company: a roll of 2 to 5 is just that for Sun Wukong,
// and for Robin Hood too unless he passes the leader.
const (
	plain  = "wukong"
	plain2 = "robin"
)

// ---- Base set, one racer at a time ----

func TestMedusa(t *testing.T) {
	s := race(t, []int{3}, at{"medusa", 5}, at{plain, 7}, at{plain2, 8}, at{"hare", 5})
	if d := s.Race.Decision; d == nil || !reflect.DeepEqual(d.Targets, []string{plain}) || !d.Choose {
		t.Fatalf("only the racer 1-2 ahead is in range: %+v", d)
	}
	if _, err := s.Roll("A", 0); err != ErrDecide {
		t.Fatalf("rolling past a prompt: %v", err)
	}
	if _, err := s.Decide("A", true, plain2, 0); err != ErrBadTarget {
		t.Fatalf("out of range: %v", err)
	}
	if _, err := s.Decide("B", false, "", 0); err != ErrNotYourTurn {
		t.Fatalf("someone else's prompt: %v", err)
	}
	decide(t, s, DecideStone, true, plain)
	wantTripped(t, s, true, plain)
	noPrompt(t, s)
	ev := roll(t, s)
	wantPos(t, s, map[string]int{"medusa": 8})
	if count(ev, EvSkipped, plain) != 1 || activeRacer(s) != plain2 {
		t.Fatalf("the stoned racer loses its turn: %+v", ev)
	}
}

func TestWukongKeepsRollingSixes(t *testing.T) {
	s := race(t, []int{6, 6, 2}, at{"wukong", 0}, at{plain, 20})
	ev := roll(t, s)
	wantPos(t, s, map[string]int{"wukong": 0})
	if d := s.Race.Decision; d == nil || d.PlayerID != "A" || d.Roll != 6 {
		t.Fatalf("he throws the next die himself: %+v", d)
	}
	ev = append(ev, decide(t, s, DecideThrow, true, "")...)
	ev = append(ev, decide(t, s, DecideThrow, true, "")...)
	wantPos(t, s, map[string]int{"wukong": 14})
	// One die at a time, with his ability in between.
	for i, dice := range [][]int{{6}, {6, 6}, {6, 6, 2}} {
		if e := ev[2*i]; e.Type != EvRolled || !slices.Equal(e.Dice, dice) {
			t.Fatalf("throw %d: %+v", i+1, e)
		}
		if i > 0 && (ev[2*i-1].Type != EvAbility || ev[2*i-1].RacerID != "wukong") {
			t.Fatalf("before throw %d: %+v", i+1, ev[2*i-1])
		}
	}
	if ev[4].Value != 14 || count(ev, EvRolled, "wukong") != 3 {
		t.Fatalf("got %+v", ev)
	}

	// Out of time, the server throws the rest.
	s = race(t, []int{6, 6, 2}, at{"wukong", 0}, at{plain, 20})
	roll(t, s)
	ev, err := s.AutoAct()
	if err != nil || count(ev, EvRolled, "wukong") != 2 || !ev[0].Auto {
		t.Fatalf("got %+v, %v", ev, err)
	}
	wantPos(t, s, map[string]int{"wukong": 14})
}

func TestDracula(t *testing.T) {
	s := race(t, []int{2, 3, 3, 2}, at{"dracula", 0}, at{plain, 9}, at{plain2, 14})
	roll(t, s)
	if d := s.Race.Decision; d == nil || d.To != 9 || d.Roll != 2 {
		t.Fatalf("he may fly to the nearest racer: %+v", d)
	}
	decide(t, s, DecideBat, true, "")
	wantPos(t, s, map[string]int{"dracula": 9})

	s = race(t, []int{3}, at{"dracula", 0}, at{plain, 9})
	roll(t, s)
	noPrompt(t, s)
	wantPos(t, s, map[string]int{"dracula": 3})

	s = race(t, []int{1}, at{"dracula", 9}, at{plain, 9})
	roll(t, s)
	noPrompt(t, s) // nobody ahead
	wantPos(t, s, map[string]int{"dracula": 10})
}

func TestHarePushesHisLuck(t *testing.T) {
	// He adds up as long as each die is higher, and stops when he likes.
	s := race(t, []int{2, 3, 5}, at{"hare", 0}, at{plain, 20})
	roll(t, s)
	decide(t, s, DecidePush, true, "")
	if d := s.Race.Decision; d == nil || d.Roll != 5 || d.Last != 3 {
		t.Fatalf("2 + 3 so far: %+v", d)
	}
	decide(t, s, DecidePush, false, "")
	wantPos(t, s, map[string]int{"hare": 5})
	if s.Race.LastRoll != 3 {
		t.Fatalf("the last die stays on the table, not %d", s.Race.LastRoll)
	}
	// Nothing beats a 6.
	s = race(t, []int{4, 6}, at{"hare", 0}, at{plain, 20})
	roll(t, s)
	decide(t, s, DecidePush, true, "")
	noPrompt(t, s)
	wantPos(t, s, map[string]int{"hare": 10})
	// As high isn't higher. He loses the move and his next turn, but not by a trip.
	for _, second := range []int{4, 1} {
		s = race(t, []int{4, second, 2, 2, 3}, at{"hare", 3}, at{plain, 20})
		roll(t, s)
		ev := decide(t, s, DecidePush, true, "")
		wantPos(t, s, map[string]int{"hare": 3})
		wantTripped(t, s, false, "hare")
		if count(ev, EvSlept, "hare") != 1 || activeRacer(s) != plain || !s.runner("hare").Asleep {
			t.Fatalf("4 then %d: he should sleep: %+v", second, ev)
		}
		if ev = roll(t, s); count(ev, EvSkipped, "hare") != 1 || activeRacer(s) != plain || s.runner("hare").Asleep {
			t.Fatalf("he should sleep through one turn: %+v", ev)
		}
		roll(t, s)
		roll(t, s)
		decide(t, s, DecidePush, false, "")
		wantPos(t, s, map[string]int{"hare": 6})
	}
	// Running out of time keeps what he has.
	s = race(t, []int{2}, at{"hare", 0}, at{plain, 20})
	roll(t, s)
	if _, err := s.AutoAct(); err != nil {
		t.Fatal(err)
	}
	wantPos(t, s, map[string]int{"hare": 2})
}

func TestHareAndOthersWhoWatchTheDice(t *testing.T) {
	// Asleep, he doesn't move the 1 that Morpheus leaves him, but still trips.
	// One skipped turn is enough for both.
	s := race(t, []int{3, 1, 2}, at{"hare", 5}, at{"morpheus", 9})
	roll(t, s)
	decide(t, s, DecidePush, true, "")
	wantPos(t, s, map[string]int{"hare": 5})
	wantTripped(t, s, true, "hare")
	roll(t, s)
	if h := s.runner("hare"); h.Tripped || h.Asleep || activeRacer(s) != "morpheus" {
		t.Fatalf("up again after one turn: %+v", h)
	}
	// Skuld has nothing to change once he sleeps.
	s = race(t, []int{5, 2}, at{"hare", 5}, at{"skuld", 9})
	roll(t, s)
	decide(t, s, DecidePush, true, "")
	noPrompt(t, s)
	// Otherwise she makes him start over.
	s = race(t, []int{5, 2, 3, 1}, at{"hare", 5}, at{"skuld", 9})
	roll(t, s)
	decide(t, s, DecidePush, false, "")
	decide(t, s, DecideCarve, true, "")
	decide(t, s, DecidePush, true, "")
	decide(t, s, DecidePush, false, "")
	wantPos(t, s, map[string]int{"hare": 10})
	// The Sphinx goes by his first die.
	s = race(t, []int{3, 3, 4}, at{plain, 5}, at{"hare", 0}, at{"sphinx", 9})
	roll(t, s)
	roll(t, s)
	decide(t, s, DecidePush, true, "")
	decide(t, s, DecidePush, false, "")
	wantPos(t, s, map[string]int{"hare": 0})
}

func TestBotHareStopsInTime(t *testing.T) {
	for _, tc := range []struct {
		roll, last, pos int
		push            bool
	}{{1, 1, 0, true}, {2, 2, 0, true}, {3, 2, 0, true}, {3, 3, 0, false}, {4, 4, 0, false}, {5, 5, 0, false}, {2, 2, 28, false}} {
		s := race(t, nil, at{"hare", tc.pos}, at{plain, 5})
		if got, _ := s.botAnswer(&Decision{RacerID: "hare", Kind: DecidePush, Roll: tc.roll, Last: tc.last}); got != tc.push {
			t.Errorf("%+v: %v", tc, got)
		}
	}
}

func TestTortoiseNeverRolls(t *testing.T) {
	for behind, steps := range map[int]int{1: 3, 2: 5, 5: 5} { // tied for last counts too
		s := race(t, nil, at{"tortoise", 2}, at{plain, behind})
		if ev := roll(t, s); ev[0].Type != EvAbility || ev[0].Value != steps {
			t.Fatalf("another racer on %d: want %d, got %+v", behind, steps, ev)
		}
		wantPos(t, s, map[string]int{"tortoise": 2 + steps})
	}
}

func TestCyclopsStompsHisSpace(t *testing.T) {
	s := race(t, []int{4}, at{"cyclops", 0}, at{"piper", 4}, at{plain, 4}, at{"medusa", 9})
	roll(t, s)
	wantPos(t, s, map[string]int{"cyclops": 4, "piper": 2, plain: 2, "medusa": 9})
	s = race(t, []int{1}, at{"cyclops", 0}, at{plain, 1})
	roll(t, s)
	wantPos(t, s, map[string]int{plain: 0})
}

func TestRobinRobsTheLeader(t *testing.T) {
	s := race(t, []int{5}, at{"robin", 0}, at{"wukong", 2}, at{"babayaga", 4})
	ev := roll(t, s)
	wantPos(t, s, map[string]int{"robin": 6, "babayaga": 3, "wukong": 2})
	if !fired(ev, "robin") {
		t.Fatal("Robin should report the robbery")
	}
	// Passing anyone will do; the leader pays.
	s = race(t, []int{3}, at{"robin", 0}, at{"wukong", 2}, at{"babayaga", 9})
	roll(t, s)
	wantPos(t, s, map[string]int{"robin": 4, "wukong": 2, "babayaga": 8})
	s = race(t, []int{3}, at{"robin", 0}, at{"wukong", 5}, at{"babayaga", 9})
	if ev := roll(t, s); fired(ev, "robin") {
		t.Fatal("he passed nobody")
	}
}

func TestPiperParades(t *testing.T) {
	// 7 and 9 are within 3 behind; 6 is too far, 10 is his own space.
	s := race(t, []int{2}, at{"piper", 10}, at{plain, 7}, at{plain2, 9}, at{"hare", 6}, at{"medusa", 10})
	roll(t, s)
	wantPos(t, s, map[string]int{"piper": 14})
}

func TestHorseman(t *testing.T) {
	s := race(t, []int{3, 2}, at{plain, 0}, at{"horseman", 3})
	roll(t, s)
	wantTripped(t, s, true, plain)
	roll(t, s) // the Horseman moves on; Robin loses his turn
	if activeRacer(s) != "horseman" {
		t.Fatal("the tripped racer should skip once")
	}
	wantTripped(t, s, false, plain)

	s = race(t, []int{3}, at{"horseman", 0}, at{plain, 3}, at{plain2, 3})
	ev := roll(t, s)
	if count(ev, EvTripped, plain) != 1 || count(ev, EvTripped, plain2) != 1 {
		t.Fatal("he scares the racers he lands on")
	}

	// Not on the start space.
	s = race(t, []int{3}, at{"cyclops", 0}, at{plain, 3}, at{"horseman", 0})
	s.runner(plain).Pos = 2
	roll(t, s)
	wantTripped(t, s, false, plain)
}

func TestKrakenDragsBack(t *testing.T) {
	s := race(t, []int{4}, at{plain, 0}, at{"kraken", 3})
	roll(t, s)
	wantPos(t, s, map[string]int{plain: 3})
	s = race(t, []int{6}, at{"piper", 0}, at{"kraken", 3}) // 3 ahead is still in reach
	roll(t, s)
	wantPos(t, s, map[string]int{"piper": 3})
	s = race(t, []int{6}, at{"piper", 0}, at{"kraken", 2})
	roll(t, s)
	wantPos(t, s, map[string]int{"piper": 6})
}

func TestLeprechaunRerollsOnce(t *testing.T) {
	s := race(t, []int{2, 5, 1, 3}, at{"leprechaun", 0}, at{plain, 10})
	ev := roll(t, s)
	if len(ev) != 1 || ev[0].Type != EvRolled {
		t.Fatalf("the roll should show before the prompt: %+v", ev)
	}
	ev = decide(t, s, DecideReroll, true, "")
	if count(ev, EvRolled, "leprechaun") != 1 {
		t.Fatalf("the first roll was already sent: %+v", ev)
	}
	noPrompt(t, s) // the second roll must be kept
	wantPos(t, s, map[string]int{"leprechaun": 5})
	roll(t, s)
	roll(t, s)
	decide(t, s, DecideReroll, false, "")
	wantPos(t, s, map[string]int{"leprechaun": 8})
}

func TestBabaYagaHopsOnOthersSixes(t *testing.T) {
	s := race(t, []int{6, 6}, at{"cyclops", 0}, at{"babayaga", 0})
	roll(t, s)
	wantPos(t, s, map[string]int{"cyclops": 6, "babayaga": 2})
	roll(t, s)
	wantPos(t, s, map[string]int{"babayaga": 8}) // not on her own 6

	// Tripped, she stays down until the turn she misses is over.
	s = race(t, []int{6, 6}, at{"medusa", 0}, at{"cyclops", 0}, at{"babayaga", 2})
	decide(t, s, DecideStone, true, "babayaga")
	roll(t, s)
	roll(t, s)
	wantPos(t, s, map[string]int{"babayaga": 2})
	wantTripped(t, s, false, "babayaga")

	s = race(t, []int{6, 3}, at{"leprechaun", 0}, at{"babayaga", 0})
	roll(t, s)
	decide(t, s, DecideReroll, true, "")
	wantPos(t, s, map[string]int{"babayaga": 0}) // only the final roll counts
}

func TestLokiSwapsAhead(t *testing.T) {
	s := race(t, []int{3}, at{"loki", 0}, at{plain, 4}, at{plain2, 3})
	roll(t, s)
	if d := s.Race.Decision; d == nil || !reflect.DeepEqual(d.Targets, []string{plain}) {
		t.Fatalf("directly ahead only: %+v", d)
	}
	wantPos(t, s, map[string]int{"loki": 3}) // everyone sees where he is while he decides
	ev := decide(t, s, DecideSwap, true, plain)
	wantPos(t, s, map[string]int{"loki": 4, plain: 3})
	if count(ev, EvMoved, "loki") != 0 || count(ev, EvSwapped, "loki") != 1 {
		t.Fatalf("one swap, and no repeat of the walk: %+v", ev)
	}
}

func TestEcho(t *testing.T) {
	// Out of turn, once the roller has moved, and as far as its die.
	s := race(t, []int{5, 4, 2}, at{plain, 0}, at{plain2, 10}, at{"echo", 3})
	roll(t, s)
	d := s.Race.Decision
	if d == nil || d.PlayerID != "C" || d.Roll != 5 || d.To != 8 || s.WaitingOn()[0] != "C" {
		t.Fatalf("Echo's player should be asked: %+v", d)
	}
	wantPos(t, s, map[string]int{plain: 5, "echo": 3})
	decide(t, s, DecideEcho, true, "")
	wantPos(t, s, map[string]int{plain: 5, "echo": 8})
	ev := roll(t, s) // once per round: no prompt, and her own turn is spent
	if s.Race.Decision != nil || count(ev, EvSkipped, "echo") != 1 || activeRacer(s) != plain {
		t.Fatalf("Echo already moved this round: %+v", ev)
	}
	roll(t, s)
	decide(t, s, DecideEcho, false, "") // a new round

	// She hears 3 spaces, both ways, from where the roller ends up.
	for from, hears := range map[int]bool{4: false, 5: true, 11: true, 12: false} {
		s = race(t, []int{2}, at{plain, from}, at{"echo", 10})
		roll(t, s)
		if (s.Race.Decision != nil) != hears {
			t.Errorf("Echo on 10, a racer that ends on %d: asked %v", from+2, !hears)
		}
	}

	// A trip after her repeat costs the turn after the one she spent.
	s = race(t, []int{5, 2, 5, 3}, at{plain, 0}, at{"medusa", 5}, at{"echo", 2})
	roll(t, s)
	decide(t, s, DecideEcho, true, "")
	decide(t, s, DecideStone, true, "echo")
	roll(t, s)
	wantTripped(t, s, true, "echo")
	roll(t, s)
	noPrompt(t, s) // no repeat while she is down
	roll(t, s)
	wantPos(t, s, map[string]int{"echo": 7})
	wantTripped(t, s, false, "echo")

	// Otherwise she rolls on her turn like anyone else.
	s = race(t, []int{4, 6}, at{plain, 0}, at{"echo", 2}, at{"babayaga", 0})
	roll(t, s)
	decide(t, s, DecideEcho, false, "")
	ev = roll(t, s)
	wantPos(t, s, map[string]int{"echo": 8, "babayaga": 2})
	if count(ev, EvRolled, "echo") != 1 || s.Race.LastRoll != 6 {
		t.Fatalf("her own roll counts: %+v", ev)
	}

	// The roller's landing comes first: she goes on from where it left her.
	s = race(t, []int{5}, at{"cyclops", 0}, at{"echo", 5})
	roll(t, s)
	wantPos(t, s, map[string]int{"cyclops": 5, "echo": 3})
	decide(t, s, DecideEcho, true, "")
	wantPos(t, s, map[string]int{"echo": 8})

	// So does its finish, and a race that ends there leaves her behind.
	s = raceOn(t, "meadow-run", []int{4}, func(s *State) { s.runner("hare").Place, s.Race.Finished = 1, 1 },
		at{plain, 26}, at{"echo", 28}, at{"hare", 30})
	roll(t, s)
	if s.Phase != PhaseMatchEnd || s.runner(plain).Place != 2 || pos(s, "echo") != 28 {
		t.Fatalf("the roller should finish before Echo is asked: phase %s", s.Phase)
	}

	// She hears one die: Icarus's higher one, and Sun Wukong's last.
	s = race(t, []int{3, 5}, at{"icarus", 0}, at{"echo", 5})
	decide(t, s, DecideDice, true, "")
	decide(t, s, DecideEcho, true, "")
	wantPos(t, s, map[string]int{"icarus": 8, "echo": 10})
	s = race(t, []int{6, 2}, at{"wukong", 0}, at{"echo", 7})
	roll(t, s)
	decide(t, s, DecideThrow, true, "")
	decide(t, s, DecideEcho, true, "")
	wantPos(t, s, map[string]int{"wukong": 8, "echo": 9})
}

func TestIcarus(t *testing.T) {
	s := race(t, []int{4, 5}, at{"icarus", 8}, at{plain, 20})
	decide(t, s, DecideDice, true, "")
	wantPos(t, s, map[string]int{"icarus": 17})
	s = race(t, []int{5, 5}, at{"icarus", 8}, at{plain, 20})
	decide(t, s, DecideDice, true, "")
	wantPos(t, s, map[string]int{"icarus": 2})
	s = race(t, []int{5}, at{"icarus", 8}, at{plain, 20})
	decide(t, s, DecideDice, false, "") // rolls one die straight away
	wantPos(t, s, map[string]int{"icarus": 13})
}

func TestCassandra(t *testing.T) {
	s := race(t, []int{2, 3, 2}, at{"cassandra", 0}, at{"hare", 10}, at{"tortoise", 10})
	decide(t, s, DecideCurse, true, "hare")
	roll(t, s)
	roll(t, s)
	wantPos(t, s, map[string]int{"hare": 13}) // a plain 3
	roll(t, s)
	if s.runner("hare").Cursed {
		t.Fatal("the curse lifts when her next turn starts")
	}

	// Her tripped turn still starts.
	s = raceOn(t, "meadow-run", nil, func(s *State) { s.runner("cassandra").Tripped, s.runner("hare").Cursed = true, true },
		at{"cassandra", 0}, at{"hare", 3}, at{plain, 9})
	if s.runner("hare").Cursed || activeRacer(s) != "hare" {
		t.Fatal("skipped turn should lift the curse")
	}
}

func TestHermesCantBeStoppedTrippedOrPushedBack(t *testing.T) {
	for _, tc := range []struct {
		name  string
		dice  []int
		field []at
		want  int
	}{
		{"horseman", []int{3}, []at{{"hermes", 0}, {"horseman", 3}}, 3},
		{"kraken", []int{4}, []at{{"hermes", 0}, {"kraken", 3}}, 4},
		{"sphinx", []int{2, 2}, []at{{plain, 9}, {"hermes", 0}, {"sphinx", 9}}, 2},
		{"morpheus", []int{1}, []at{{"hermes", 0}, {"morpheus", 9}}, 1},
		{"kuntilanak", []int{4}, []at{{"hermes", 0}, {"kuntilanak", 3}}, 4},
		{"cyclops", []int{3}, []at{{"cyclops", 0}, {"hermes", 3}}, 3},
	} {
		s := race(t, tc.dice, tc.field...)
		var ev []Event
		for range tc.dice {
			ev = append(ev, roll(t, s)...)
		}
		if h := s.runner("hermes"); h.Pos != tc.want || h.Tripped {
			t.Errorf("%s: Hermes on %d, tripped %v (%+v)", tc.name, h.Pos, h.Tripped, ev)
		}
	}
	// He can't even be picked.
	s := race(t, nil, at{"medusa", 5}, at{"hermes", 6})
	noPrompt(t, s)
	s = race(t, nil, at{"arjuna", 5}, at{"hermes", 6})
	noPrompt(t, s)
	s = race(t, []int{2}, at{"loki", 0}, at{"hermes", 3})
	roll(t, s)
	noPrompt(t, s)
}

func TestPandora(t *testing.T) {
	s := race(t, []int{1, 3}, at{"pandora", 0}, at{plain, 5}, at{"babayaga", 5})
	decide(t, s, DecideBox, true, plain)
	if d := s.Race.Decision; d == nil || d.PlayerID != "B" || d.RacerID != plain || !slices.Equal(s.WaitingOn(), []string{"B"}) {
		t.Fatalf("the picked player throws: %+v", d)
	}
	ev := decide(t, s, DecideThrow, true, "")
	wantTripped(t, s, true, plain)
	if s.Race.LastRoll != 0 || ev[0].Type != EvRolled || ev[0].Ability != "pandora" || ev[0].Auto {
		t.Fatal("a forced roll isn't a roll for a move")
	}
	s = race(t, []int{6, 3}, at{"pandora", 0}, at{plain, 5}, at{"babayaga", 5})
	decide(t, s, DecideBox, true, plain)
	decide(t, s, DecideThrow, false, "") // no way out
	wantPos(t, s, map[string]int{"pandora": 2, plain: 5, "babayaga": 7})
	roll(t, s)
	wantPos(t, s, map[string]int{"pandora": 5})

	// Tripping before she rolls costs her this turn's roll, and no other.
	s = raceOn(t, "sungai", []int{6, 1, 3, 2}, nil, at{"pandora", 13}, at{plain, 5})
	decide(t, s, DecideBox, true, plain)
	ev = decide(t, s, DecideThrow, true, "") // onto the trip tile on 15
	wantPos(t, s, map[string]int{"pandora": 15})
	wantTripped(t, s, false, "pandora")
	if s.Active().RacerID != plain || count(ev, EvTripped, "pandora") != 1 || count(ev, EvSkipped, "pandora") != 1 {
		t.Fatalf("she tripped, so she can't roll: %+v", ev)
	}
	roll(t, s)
	decide(t, s, DecideBox, false, "")
	roll(t, s)
	wantPos(t, s, map[string]int{"pandora": 18})

	// So does crossing the finish: there is nothing left to roll for.
	s = race(t, []int{6}, at{"pandora", 28}, at{plain, 5}, at{plain2, 4})
	decide(t, s, DecideBox, true, plain)
	decide(t, s, DecideThrow, true, "")
	if s.runner("pandora").Place != 1 || s.Active().RacerID != plain {
		t.Fatalf("a finished racer is asked to roll: %+v", s.Race)
	}

	// If the picked player takes too long, the server throws, and Pandora still gets her own turn.
	s = race(t, []int{6, 3}, at{"pandora", 0}, at{plain, 5})
	decide(t, s, DecideBox, true, plain)
	ev, err := s.AutoAct()
	if err != nil || ev[0].Type != EvRolled || !ev[0].Auto || s.Active().RacerID != "pandora" || s.Race.Decision != nil {
		t.Fatalf("got %+v, %v", ev, err)
	}
	wantPos(t, s, map[string]int{"pandora": 2})
}

func TestAchilles(t *testing.T) {
	s := race(t, []int{3, 4}, at{"achilles", 0}, at{plain, 0})
	roll(t, s)
	wantPos(t, s, map[string]int{"achilles": 4})
	ev := roll(t, s)
	if count(ev, EvTripped, "achilles") != 1 || s.runner(plain).Tripped {
		t.Fatalf("landing on Achilles trips Achilles: %+v", ev)
	}
}

func TestAtalanta(t *testing.T) {
	s := race(t, []int{3}, at{"atalanta", 0}, at{plain, 0})
	roll(t, s)
	wantPos(t, s, map[string]int{"atalanta": 4})
	s = race(t, []int{1}, at{"atalanta", 0}, at{plain, 0})
	roll(t, s)
	wantPos(t, s, map[string]int{"atalanta": 0})
}

func TestSphinx(t *testing.T) {
	s := race(t, []int{4, 4, 4}, at{plain, 0}, at{plain2, 0}, at{"sphinx", 0})
	roll(t, s)
	ev := roll(t, s)
	wantPos(t, s, map[string]int{plain: 4, plain2: 0})
	if !fired(ev, "sphinx") {
		t.Fatal("the riddle should show")
	}
	roll(t, s)
	wantPos(t, s, map[string]int{"sphinx": 4}) // not her own rolls

	// Sun Wukong's first die is the one that has to differ. Stopped, he still
	// throws all his dice, and the last one stays on the table.
	s = race(t, []int{6, 6, 3, 3}, at{plain2, 0}, at{"wukong", 0}, at{"kraken", 0}, at{"sphinx", 0})
	roll(t, s)
	roll(t, s)
	ev = decide(t, s, DecideThrow, true, "")
	wantPos(t, s, map[string]int{"wukong": 0})
	if !fired(ev, "sphinx") || s.Race.LastRoll != 3 {
		t.Fatalf("last roll %d: %+v", s.Race.LastRoll, ev)
	}
	roll(t, s)
	wantPos(t, s, map[string]int{"kraken": 0})

	// Of Icarus's two dice, the higher one counts.
	s = race(t, []int{4, 4, 2, 4}, at{plain2, 0}, at{"icarus", 0}, at{"kraken", 0}, at{"sphinx", 0})
	roll(t, s)
	decide(t, s, DecideDice, true, "")
	wantPos(t, s, map[string]int{"icarus": 0})
	roll(t, s)
	wantPos(t, s, map[string]int{"kraken": 0})
	s = race(t, []int{4, 5, 4}, at{plain2, 0}, at{"icarus", 0}, at{"sphinx", 0})
	roll(t, s)
	decide(t, s, DecideDice, true, "")
	wantPos(t, s, map[string]int{"icarus": 9})
}

func TestMorpheus(t *testing.T) {
	s := race(t, []int{1, 2}, at{"achilles", 0}, at{"morpheus", 9})
	ev := roll(t, s)
	wantPos(t, s, map[string]int{"achilles": 1}) // exactly 1, whatever its ability adds
	wantTripped(t, s, true, "achilles")
	// Morpheus is announced before what he does.
	var order []EventType
	for _, e := range ev {
		if e.Type == EvRolled && len(order) > 0 {
			break
		}
		if e.Type == EvRolled || e.Type == EvAbility || e.Type == EvMoved || e.Type == EvTripped {
			order = append(order, e.Type)
		}
	}
	if want := []EventType{EvRolled, EvAbility, EvMoved, EvTripped}; !slices.Equal(order, want) {
		t.Fatalf("got %v, want %v", order, want)
	}

	s = race(t, []int{1}, at{"atalanta", 0}, at{"morpheus", 9})
	roll(t, s)
	wantPos(t, s, map[string]int{"atalanta": 0})
	wantTripped(t, s, true, "atalanta")

	// Any die counts, not the total.
	s = race(t, []int{5, 1}, at{"icarus", 0}, at{"morpheus", 9})
	decide(t, s, DecideDice, true, "")
	wantPos(t, s, map[string]int{"icarus": 1})
	wantTripped(t, s, true, "icarus")
	s = race(t, []int{6, 1}, at{"wukong", 0}, at{"morpheus", 9})
	roll(t, s)
	decide(t, s, DecideThrow, true, "")
	wantPos(t, s, map[string]int{"wukong": 1})
	wantTripped(t, s, true, "wukong")

	// With the Sphinx: rolled the same 1, so it doesn't move, and sleeps.
	s = race(t, []int{1, 1}, at{plain, 0}, at{plain2, 0}, at{"morpheus", 9}, at{"sphinx", 9})
	roll(t, s)
	roll(t, s)
	wantPos(t, s, map[string]int{plain2: 0})
	wantTripped(t, s, true, plain2)
}

func TestCharon(t *testing.T) {
	s := race(t, []int{4, 3}, at{"charon", 0}, at{plain, 2}, at{plain2, 9})
	ev := roll(t, s)
	if !s.runner(plain).Out || count(ev, EvFerried, plain) != 1 || activeRacer(s) != plain2 {
		t.Fatalf("the only racer he passes leaves the race: %+v", ev)
	}
	// It doesn't have to be in last place.
	s = race(t, []int{4}, at{"charon", 5}, at{plain, 7}, at{plain2, 1})
	roll(t, s)
	if !s.runner(plain).Out || s.runner(plain2).Out {
		t.Fatal("he ferries the leader too")
	}
	// Two at once are too many for his boat, on one space or on two.
	for _, second := range []int{2, 3} {
		s = race(t, []int{4}, at{"charon", 0}, at{plain, 2}, at{plain2, second})
		roll(t, s)
		if s.runner(plain).Out || s.runner(plain2).Out {
			t.Fatal("he passed two racers")
		}
	}
	// Landing beside a racer isn't passing it.
	s = race(t, []int{4}, at{"charon", 0}, at{plain, 4}, at{plain2, 9})
	roll(t, s)
	if s.runner(plain).Out {
		t.Fatal("he only caught up with it")
	}
	// The last one on the track still has to finish, and nobody is 2nd.
	s = raceOn(t, "meadow-run", []int{4, 6}, func(s *State) { s.runner(plain).Laurels = 2 }, at{"charon", 23}, at{plain, 25})
	roll(t, s)
	if s.Phase != PhaseRacing {
		t.Fatal("Charon still has to finish")
	}
	roll(t, s)
	want := []Placing{{PlayerID: "A", RacerID: "charon", Place: 1, Points: 3}, {PlayerID: "B", RacerID: plain, Out: true}}
	if s.Phase != PhaseMatchEnd || !reflect.DeepEqual(s.Results[0].Placings, want) {
		t.Fatalf("got %+v", s.Results)
	}
}

func TestEris(t *testing.T) {
	s := race(t, []int{2}, at{"eris", 1}, at{plain, 12}, at{plain2, 7}, at{"horseman", 5}, at{"medusa", 9})
	ev := decide(t, s, DecideDiscord, true, "")
	wantPos(t, s, map[string]int{"eris": 12, "horseman": 9, plain2: 7, "medusa": 5, plain: 1})
	if count(ev, EvSwapped, "eris") != 1 || !s.runner("eris").UsedOnce || s.Active().RacerID != plain {
		t.Fatalf("one event, once per race, instead of her roll: %+v", ev)
	}
	s = race(t, []int{2}, at{"eris", 1}, at{plain, 12})
	if d := s.Race.Decision; d == nil || d.To != 12 || !slices.Equal(d.Targets, []string{plain}) {
		t.Fatalf("the prompt says where she would go: %+v", d)
	}
	decide(t, s, DecideDiscord, false, "") // then she rolls
	wantPos(t, s, map[string]int{"eris": 3, plain: 12})
	// Protected racers are left out of the flip.
	s = race(t, nil, at{"eris", 1}, at{"hermes", 14}, at{"gatotkaca", 12}, at{plain, 9}, at{plain2, 4})
	decide(t, s, DecideDiscord, true, "")
	wantPos(t, s, map[string]int{"hermes": 14, "gatotkaca": 12, "eris": 9, plain2: 4, plain: 1})
}

// Everyone the flip moves sets off the tile it ends on: Eris first, then in
// turn order. A racer that keeps its space doesn't.
func TestErisSetsOffTiles(t *testing.T) {
	s := raceOn(t, "serpent-path", nil, nil, at{"eris", 5}, at{plain, 25}, at{plain2, 20}, at{"tortoise", 15}, at{"horseman", 10})
	ev := decide(t, s, DecideDiscord, true, "")
	// Eris 25 trips; plain 5 → 7; plain2 10 has no tile; the Horseman takes the laurel; the Tortoise stays on the pitfall.
	wantPos(t, s, map[string]int{"eris": 25, plain: 7, plain2: 10, "tortoise": 15, "horseman": 20})
	var order []string
	for _, e := range ev {
		if e.Type == EvTile {
			order = append(order, e.RacerID)
		}
	}
	if !slices.Equal(order, []string{"eris", plain, "horseman"}) || !s.runner("eris").Tripped || s.runner("horseman").Laurels != 1 {
		t.Fatalf("tiles %v: %+v", order, ev)
	}
}

func TestPhaethon(t *testing.T) {
	s := race(t, []int{4, 2, 5}, at{"phaethon", 4}, at{plain, 0})
	ev := roll(t, s) // Rising: 6, onto the corner
	wantPos(t, s, map[string]int{"phaethon": 10})
	if !s.runner("phaethon").Falling || count(ev, EvFlipped, "phaethon") != 1 {
		t.Fatal("reaching a corner flips him")
	}
	roll(t, s)
	roll(t, s) // Falling: 4, off the corner
	wantPos(t, s, map[string]int{"phaethon": 14})
	if !s.runner("phaethon").Falling {
		t.Fatal("leaving a corner doesn't flip him")
	}
	falling := func(s *State) { s.runner("phaethon").Falling = true }
	s = raceOn(t, "meadow-run", []int{1}, falling, at{"phaethon", 12}, at{plain, 0})
	roll(t, s)
	wantPos(t, s, map[string]int{"phaethon": 13}) // at least 1
	s = raceOn(t, "sungai", []int{4}, nil, at{"phaethon", 5}, at{plain, 0})
	roll(t, s) // 5 → 11, through 7 and 9
	if s.runner("phaethon").Falling {
		t.Fatal("two corners flip him twice")
	}

	// His direction follows his space, whoever moves him.
	s = race(t, nil, at{"eris", 1}, at{"phaethon", 7}, at{plain, 13}, at{plain2, 12})
	ev = decide(t, s, DecideDiscord, true, "")
	wantPos(t, s, map[string]int{"phaethon": 12})
	if !s.runner("phaethon").Falling || count(ev, EvFlipped, "phaethon") != 1 {
		t.Fatal("being swapped past a corner flips him")
	}
	s = raceOn(t, "meadow-run", []int{1}, falling, at{"cyclops", 9}, at{"phaethon", 10})
	roll(t, s) // Cyclops lands on the corner and knocks him back off it
	wantPos(t, s, map[string]int{"phaethon": 8})
	if s.runner("phaethon").Falling {
		t.Fatal("being pushed back off a corner flips him back")
	}
	cursed := func(s *State) { s.runner("phaethon").Cursed = true }
	s = raceOn(t, "meadow-run", []int{4}, cursed, at{"phaethon", 8}, at{plain, 0})
	roll(t, s)
	wantPos(t, s, map[string]int{"phaethon": 12}) // no bonus
	if !s.runner("phaethon").Falling {
		t.Fatal("a curse doesn't stop the flip")
	}
}

func TestMoonCow(t *testing.T) {
	s := race(t, []int{3, 3, 3}, at{"mooncow", 0}, at{plain, 12}, at{"kabayan", 5})
	decide(t, s, DecideLeap, true, "")
	wantPos(t, s, map[string]int{"mooncow": 12})
	if s.runner("kabayan").Tokens != 2 {
		t.Fatal("his leap passes the racers in between")
	}
	roll(t, s)
	roll(t, s)
	noPrompt(t, s) // once per race
	s = race(t, []int{3}, at{"mooncow", 12}, at{plain, 12})
	noPrompt(t, s) // nobody to leap to
	s = race(t, []int{3}, at{"mooncow", 0}, at{plain, 12})
	decide(t, s, DecideLeap, false, "") // rolls instead
	wantPos(t, s, map[string]int{"mooncow": 3})
}

// ---- Nusantara ----

func TestKancil(t *testing.T) {
	s := race(t, nil, at{"kancil", 5}, at{plain, 10}, at{"kabayan", 6}, at{plain2, 11})
	if d := s.Race.Decision; d == nil || !reflect.DeepEqual(d.Targets, []string{plain, "kabayan"}) {
		t.Fatalf("up to 5 ahead: %+v", d)
	}
	decide(t, s, DecideJump, true, plain)
	wantPos(t, s, map[string]int{"kancil": 10})
	if s.runner("kabayan").Tokens != 0 {
		t.Fatal("a jump doesn't pass")
	}
}

func TestKidulsTide(t *testing.T) {
	s := race(t, nil, at{plain, 9}, at{"kidul", 7}, at{"hermes", 5}, at{plain2, 6}, at{"hare", 0})
	s.dice = []int{2}
	ev := roll(t, s)
	wantPos(t, s, map[string]int{plain: 11, "hermes": 5, plain2: 5, "hare": 0})
	if !blocked(ev, "hermes") {
		t.Fatal("Hermes stays put")
	}
}

func TestGatotkaca(t *testing.T) {
	s := race(t, []int{3}, at{"gatotkaca", 2}, at{plain, 9})
	roll(t, s)
	wantPos(t, s, map[string]int{"gatotkaca": 6})
	s = race(t, []int{3}, at{"cyclops", 0}, at{"gatotkaca", 3})
	if ev := roll(t, s); !blocked(ev, "gatotkaca") {
		t.Fatal("he can't be moved back")
	}
	wantPos(t, s, map[string]int{"gatotkaca": 3})
}

func TestButoIjoAndMalinKundang(t *testing.T) {
	s := race(t, []int{2}, at{"butoijo", 5}, at{plain, 6}, at{plain2, 8}, at{"hare", 9}, at{"medusa", 5})
	roll(t, s)
	wantPos(t, s, map[string]int{"butoijo": 9})
	s = race(t, []int{4}, at{"malin", 5}, at{plain, 8}, at{plain2, 2})
	roll(t, s)
	wantPos(t, s, map[string]int{"malin": 13})
	s = race(t, []int{4}, at{"malin", 5}, at{plain, 7})
	roll(t, s)
	wantPos(t, s, map[string]int{"malin": 9})
}

func TestOndelOndelShelters(t *testing.T) {
	s := race(t, []int{3}, at{"cyclops", 0}, at{plain, 3}, at{"ondel", 3})
	ev := roll(t, s)
	wantPos(t, s, map[string]int{plain: 3, "ondel": 3})
	if !blocked(ev, "ondel") {
		t.Fatal("Ondel-Ondel should be seen protecting")
	}
	s = race(t, nil, at{"cassandra", 0}, at{"ondel", 3}, at{plain, 3})
	noPrompt(t, s) // nobody to curse
	s = race(t, []int{3}, at{plain, 0}, at{"horseman", 3}, at{"ondel", 3})
	roll(t, s)
	wantTripped(t, s, false, plain)
	// A racer's own flaw isn't somebody else's ability.
	s = race(t, []int{3}, at{plain, 0}, at{"achilles", 3}, at{"ondel", 3})
	if ev := roll(t, s); count(ev, EvTripped, "achilles") != 1 {
		t.Fatal("Achilles still trips")
	}
}

func TestKabayan(t *testing.T) {
	s := race(t, []int{4, 5, 6}, at{plain, 0}, at{plain2, 0}, at{"kabayan", 1})
	roll(t, s)
	roll(t, s)
	if s.runner("kabayan").Tokens != 4 {
		t.Fatal("two racers passed him")
	}
	roll(t, s)
	wantPos(t, s, map[string]int{"kabayan": 8}) // 3 + 2 + 2
	if s.runner("kabayan").Tokens != 0 {
		t.Fatal("tokens are spent")
	}
}

func TestKumbakarna(t *testing.T) {
	s := race(t, []int{3}, at{plain, 0}, at{"kumbakarna", 3})
	ev := roll(t, s)
	wantPos(t, s, map[string]int{plain: 4})
	wantTripped(t, s, true, plain)
	// He is announced before he puts them ahead of him.
	var order []EventType
	for _, e := range ev[:5] {
		order = append(order, e.Type)
	}
	if !slices.Equal(order, []EventType{EvRolled, EvMoved, EvAbility, EvMoved, EvTripped}) || ev[1].To != 3 || ev[3].To != 4 || ev[3].Ability != "kumbakarna" {
		t.Fatalf("got %+v", ev)
	}
	s = race(t, []int{3}, at{"hermes", 0}, at{"kumbakarna", 3})
	roll(t, s)
	wantPos(t, s, map[string]int{"hermes": 4})
	wantTripped(t, s, false, "hermes")
	s = race(t, []int{1}, at{"dracula", 0}, at{"kumbakarna", 3})
	roll(t, s)
	decide(t, s, DecideBat, true, "")
	wantPos(t, s, map[string]int{"dracula": 4})
	wantTripped(t, s, true, "dracula")

	// The same goes for whoever he lands on.
	s = race(t, []int{3}, at{"kumbakarna", 2}, at{plain, 5}, at{"hermes", 5}, at{plain2, 4})
	ev = roll(t, s)
	wantPos(t, s, map[string]int{"kumbakarna": 5, plain: 6, "hermes": 6, plain2: 4})
	if count(ev, EvAbility, "kumbakarna") != 1 || count(ev, EvTripped, plain) != 1 || count(ev, EvSkipped, plain) != 1 {
		t.Fatalf("one flop, and the racer he landed on loses its turn: %+v", ev)
	}
	wantTripped(t, s, false, "hermes", plain2, "kumbakarna")
	// Ondel-Ondel only save them from the trip, whichever of the two goes first.
	for _, there := range [][]at{{{plain, 5}, {"ondel", 5}}, {{"ondel", 5}, {plain, 5}}} {
		s = race(t, []int{3}, at{"kumbakarna", 2}, there[0], there[1])
		roll(t, s)
		wantPos(t, s, map[string]int{"kumbakarna": 5, plain: 6, "ondel": 6})
		wantTripped(t, s, false, plain, "ondel")
	}
	s = race(t, []int{3}, at{"ondel", 2}, at{"kumbakarna", 5})
	roll(t, s)
	wantPos(t, s, map[string]int{"kumbakarna": 5, "ondel": 6})
	wantTripped(t, s, false, "ondel")
	// They may be sent over the finish, before him.
	s = race(t, []int{3}, at{"kumbakarna", 26}, at{plain, 29}, at{plain2, 4})
	roll(t, s)
	if s.runner(plain).Place != 1 {
		t.Fatal("the space ahead of him was the finish")
	}
}

// Nobody ever shares his space, however they came to stand there.
func TestKumbakarnaNeverShares(t *testing.T) {
	// Eris flips him onto a racer that keeps its space.
	s := race(t, nil, at{"eris", 1}, at{"kumbakarna", 4}, at{plain, 9}, at{"hermes", 9})
	decide(t, s, DecideDiscord, true, "")
	wantPos(t, s, map[string]int{"eris": 9, "kumbakarna": 4, plain: 1, "hermes": 9})
	s = race(t, nil, at{"eris", 4}, at{"kumbakarna", 9}, at{"hermes", 4})
	decide(t, s, DecideDiscord, true, "")
	wantPos(t, s, map[string]int{"eris": 9, "kumbakarna": 4, "hermes": 5})
	wantTripped(t, s, false, "hermes")

	// While he is cursed they can. When the curse ends they are bumped at once.
	s = raceOn(t, "meadow-run", nil, func(s *State) { s.runner("kumbakarna").Cursed = true },
		at{"cassandra", 0}, at{"kumbakarna", 3}, at{plain, 3})
	wantPos(t, s, map[string]int{"kumbakarna": 3, plain: 4})
	wantTripped(t, s, true, plain)

	// A pitfall of 1 just ahead would bring the racer back to him for ever.
	// That goes round once, and then it stays on the pitfall. No board has
	// this now.
	tile := content.BoardByID("serpent-path").At(15, false).Tile
	defer func(was content.Tile) { *tile = was }(*tile)
	*tile = content.Tile{Kind: content.TilePitfall, N: 1}
	for _, at := range [][]at{{{plain, 10}, {"kumbakarna", 14}}, {{"kumbakarna", 10}, {plain, 14}}} {
		s = raceOn(t, "serpent-path", []int{4}, nil, at...)
		ev := roll(t, s)
		wantPos(t, s, map[string]int{plain: 15, "kumbakarna": 14})
		if count(ev, EvAbility, "kumbakarna") != 1 || count(ev, EvTile, plain) != 1 || count(ev, EvTripped, plain) != 1 {
			t.Fatalf("one round: %+v", ev)
		}
	}

	// Roro Jonggrang can't stop a racer where he sleeps.
	s = race(t, []int{2}, at{plain, 27}, at{"kumbakarna", 29}, at{"jonggrang", 0})
	roll(t, s)
	noPrompt(t, s)
	if s.runner(plain).Place != 1 {
		t.Fatal("bumped over the finish")
	}
}

func TestKuntilanak(t *testing.T) {
	s := race(t, []int{5}, at{plain2, 0}, at{"kuntilanak", 3})
	roll(t, s)
	wantTripped(t, s, true, plain2)
	s = race(t, []int{5}, at{plain2, 0}, at{"kuntilanak", 2})
	roll(t, s)
	wantTripped(t, s, false, plain2)
}

func TestJonggrang(t *testing.T) {
	s := race(t, []int{5, 2, 5}, at{plain2, 27}, at{"jonggrang", 0})
	roll(t, s)
	if d := s.Race.Decision; d == nil || d.PlayerID != "B" || d.To != 29 || s.runner(plain2).Place != 0 {
		t.Fatalf("she should be asked before it finishes: %+v", d)
	}
	decide(t, s, DecideDawn, true, "")
	wantPos(t, s, map[string]int{plain2: 29})
	roll(t, s)
	roll(t, s)
	noPrompt(t, s)
	if s.runner(plain2).Place != 1 {
		t.Fatal("once per race")
	}
	s = race(t, []int{5}, at{"hermes", 27}, at{"jonggrang", 0})
	roll(t, s)
	if s.runner("hermes").Place != 1 {
		t.Fatal("Hermes can't be stopped")
	}
}

func TestArjuna(t *testing.T) {
	s := race(t, []int{2, 1, 2, 4}, at{"arjuna", 5}, at{plain, 10}, at{plain2, 5}, at{"achilles", 11})
	if d := s.Race.Decision; d == nil || !reflect.DeepEqual(d.Targets, []string{plain}) {
		t.Fatalf("1 to 5 ahead: %+v", d)
	}
	decide(t, s, DecideVolley, true, "")
	wantPos(t, s, map[string]int{"arjuna": 7})
	if activeRacer(s) != plain2 {
		t.Fatal("shooting is his whole turn, and Robin lost his")
	}
	roll(t, s) // Robin, as Sun Wukong lost his turn
	roll(t, s) // Achilles
	noPrompt(t, s)
	if activeRacer(s) != "arjuna" {
		t.Fatalf("active %s", activeRacer(s))
	}
	roll(t, s)
	if s.runner("arjuna").Resting {
		t.Fatal("after a roll he may shoot again")
	}
}

func TestNagaBasuki(t *testing.T) {
	s := race(t, []int{4, 2, 4}, at{plain, 7}, at{plain2, 9}, at{"naga", 12})
	roll(t, s)
	wantPos(t, s, map[string]int{plain: 10}) // through the corner on 10
	roll(t, s)
	wantPos(t, s, map[string]int{plain2: 10})
	roll(t, s)
	wantPos(t, s, map[string]int{"naga": 16})
	s = race(t, []int{1}, at{plain, 9}, at{"naga", 12})
	roll(t, s)
	wantPos(t, s, map[string]int{plain: 10}) // at least 1
	// Fairy Rings turns on 33 and ends on 36. The 1 comes off the whole roll,
	// so whoever rolls more than it takes still finishes.
	for die, want := range map[int]int{4: 35, 5: 36, 6: 36} {
		s = raceOn(t, "fairy-rings", []int{die}, nil, at{plain2, 32}, at{"naga", 12})
		ev := roll(t, s)
		wantPos(t, s, map[string]int{plain2: want})
		if fired(ev, "naga") != (want < 36) {
			t.Fatalf("a %d: Naga shows only when he costs a space: %+v", die, ev)
		}
	}
}

// ---- Tiles, on Serpent Path: +2 on 5, -2 on 15, laurel on 20, trip on 25, +3 on 30 ----

func TestTiles(t *testing.T) {
	s := raceOn(t, "serpent-path", []int{5}, nil, at{plain, 0}, at{plain2, 0})
	ev := roll(t, s)
	wantPos(t, s, map[string]int{plain: 7})
	if count(ev, EvTile, plain) != 1 || ev[len(ev)-1].Tile != content.TileTailwind {
		t.Fatalf("a tailwind: %+v", ev)
	}
	s = raceOn(t, "serpent-path", []int{5, 3, 5}, nil, at{"hermes", 10}, at{plain2, 0}, at{plain, 15})
	roll(t, s)
	wantPos(t, s, map[string]int{"hermes": 13}) // tiles ignore immunity
	roll(t, s)
	roll(t, s)
	if s.runner(plain).Laurels != 1 {
		t.Fatal("a laurel for landing on 20")
	}
	s = raceOn(t, "serpent-path", []int{5}, nil, at{plain, 20}, at{plain2, 0})
	roll(t, s)
	wantTripped(t, s, true, plain)
}

// The tile comes first, then the racers' abilities, from where it left them.
func TestTilesComeBeforeAbilitiesAndDontChain(t *testing.T) {
	// Blown from 5 to 7, right in front of the Kraken on 6: dragged to 6.
	s := raceOn(t, "serpent-path", []int{5}, nil, at{plain2, 0}, at{"kraken", 6})
	roll(t, s)
	wantPos(t, s, map[string]int{plain2: 6})
	// Within the Kraken's reach on 5, and still on 7: dragged to 4.
	s = raceOn(t, "serpent-path", []int{5}, nil, at{plain, 0}, at{"kraken", 4})
	ev := roll(t, s)
	wantPos(t, s, map[string]int{plain: 4})
	if count(ev, EvTile, plain) != 1 {
		t.Fatalf("the tile comes before the Kraken: %+v", ev)
	}
	// Blown out of its reach.
	s = raceOn(t, "serpent-path", []int{5}, nil, at{plain, 0}, at{"kraken", 3})
	roll(t, s)
	wantPos(t, s, map[string]int{plain: 7})
	// A laurel is kept, even by a racer that is then dragged off it.
	s = raceOn(t, "serpent-path", []int{5}, nil, at{plain, 15}, at{"kraken", 18})
	roll(t, s)
	wantPos(t, s, map[string]int{plain: 18})
	if s.runner(plain).Laurels != 1 {
		t.Fatal("the laurel comes before the Kraken")
	}
	// Stomped onto a pitfall: 17 → 15 → 13.
	s = raceOn(t, "serpent-path", []int{3}, nil, at{"cyclops", 14}, at{plain, 17})
	roll(t, s)
	wantPos(t, s, map[string]int{plain: 13})
	// The Cyclops stomps where the wind leaves him: on 7, not on 5.
	s = raceOn(t, "serpent-path", []int{5}, nil, at{"cyclops", 0}, at{plain, 5}, at{plain2, 7})
	roll(t, s)
	wantPos(t, s, map[string]int{"cyclops": 7, plain: 5, plain2: 7})
	// Dragged onto a tailwind that blows it on: once each, 6 → 5 → 7.
	s = raceOn(t, "serpent-path", []int{4}, nil, at{"phaethon", 0}, at{"kraken", 5})
	ev = roll(t, s)
	wantPos(t, s, map[string]int{"phaethon": 7})
	if count(ev, EvTile, "phaethon") != 1 || count(ev, EvAbility, "kraken") != 1 {
		t.Fatalf("got %+v", ev)
	}
	// Kuntilanak's 2 spaces count from where the tile leaves the racer.
	for from, kuntilanak := range map[int]int{0: 4, 10: 14} { // 5 → 7, and 15 → 13
		s = raceOn(t, "serpent-path", []int{5}, nil, at{plain, from}, at{"kuntilanak", kuntilanak})
		roll(t, s)
		wantTripped(t, s, false, plain)
	}
	// Blown away from Kumbakarna before he wakes.
	s = raceOn(t, "serpent-path", []int{5}, nil, at{plain, 0}, at{"kumbakarna", 5})
	roll(t, s)
	wantPos(t, s, map[string]int{plain: 7, "kumbakarna": 5})
	wantTripped(t, s, false, plain)
}

func TestLaurelsScore(t *testing.T) {
	s := raceOn(t, "serpent-path", []int{5, 5}, func(s *State) { s.runner(plain).Laurels = 1 }, at{plain, 33}, at{"tortoise", 32}, at{"hare", 4})
	roll(t, s)
	roll(t, s)
	want := []Placing{{"A", plain, 1, 3, 1, false, 0}, {"B", "tortoise", 2, 1, 0, false, 0}, {"C", "hare", 0, 0, 0, false, 0}}
	if !reflect.DeepEqual(s.Results[0].Placings, want) || s.Players[0].Score != 4 || s.Results[0].Board != "serpent-path" {
		t.Fatalf("got %+v", s.Results[0])
	}
}

// ---- Interactions ----

func TestKrakenDragsOntoHorseman(t *testing.T) {
	s := race(t, []int{4}, at{plain, 0}, at{"kraken", 3}, at{"horseman", 3})
	roll(t, s)
	wantPos(t, s, map[string]int{plain: 3})
	wantTripped(t, s, true, plain)
}

func TestKrakenAndKumbakarnaTogetherEnd(t *testing.T) {
	// Bumped ahead first, then dragged back past him.
	s := race(t, []int{3}, at{plain, 0}, at{"kumbakarna", 3}, at{"kraken", 1})
	roll(t, s)
	wantPos(t, s, map[string]int{plain: 1, "kumbakarna": 3})
	wantTripped(t, s, true, plain)
}

func TestStompIntoTentacles(t *testing.T) {
	s := race(t, []int{5}, at{"cyclops", 0}, at{plain, 5}, at{"kraken", 1})
	roll(t, s)
	wantPos(t, s, map[string]int{plain: 1}) // knocked to 3, dragged to 1
}

func TestTwoPromptsInOneTurn(t *testing.T) {
	// Leprechaun's reroll, then Echo on the final number once he has moved,
	// then her finish stopped by Roro Jonggrang.
	s := race(t, []int{2, 5}, at{"leprechaun", 20}, at{"echo", 26}, at{"jonggrang", 4})
	first := roll(t, s)
	second := decide(t, s, DecideReroll, true, "")
	third := decide(t, s, DecideEcho, true, "")
	fourth := decide(t, s, DecideDawn, true, "")
	wantPos(t, s, map[string]int{"leprechaun": 25, "echo": 29})
	all := slices.Concat(first, second, third, fourth)
	if count(all, EvRolled, "leprechaun") != 2 || count(all, EvMoved, "echo") != 1 || count(all, EvMoved, "leprechaun") != 1 {
		t.Fatalf("each event exactly once: %+v", all)
	}
}

func TestBabaYagaFinishingEndsTheRaceBeforeTheRoll(t *testing.T) {
	s := raceOn(t, "meadow-run", []int{6}, func(s *State) { s.runner("hare").Place, s.Race.Finished = 1, 1 },
		at{"cyclops", 0}, at{"babayaga", 28}, at{"hare", 30})
	roll(t, s)
	if s.Phase != PhaseMatchEnd || pos(s, "cyclops") != 0 || s.runner("babayaga").Place != 2 {
		t.Fatalf("race should end on Baba Yaga's finish: phase %s", s.Phase)
	}
}

func TestTimeoutsDecline(t *testing.T) {
	s := race(t, []int{4}, at{"leprechaun", 0}, at{plain, 20})
	roll(t, s)
	ev, err := s.AutoAct()
	if err != nil || ev[0].Type != EvDeclined || pos(s, "leprechaun") != 4 {
		t.Fatalf("timeout should decline: %+v %v", ev, err)
	}
	s = race(t, []int{2}, at{"leprechaun", 0}, at{plain, 20})
	if _, err := s.AutoAct(); err != nil || s.Race.Decision != nil || pos(s, "leprechaun") != 2 {
		t.Fatal("an auto-roll keeps the roll without a prompt")
	}
	// Someone else still gets to answer during an auto-roll.
	s = race(t, []int{2}, at{"leprechaun", 17}, at{"echo", 20})
	s.AutoAct()
	decide(t, s, DecideEcho, true, "")
	wantPos(t, s, map[string]int{"leprechaun": 19, "echo": 22})
}

func TestOpenPromptSurvivesJSON(t *testing.T) {
	s := race(t, nil, at{"leprechaun", 0}, at{"echo", 3})
	roll(t, s)
	b, _ := json.Marshal(s)
	var r State
	if err := json.Unmarshal(b, &r); err != nil {
		t.Fatal(err)
	}
	for _, x := range []*State{s, &r} {
		decide(t, x, DecideReroll, true, "")
		decide(t, x, DecideEcho, true, "")
	}
	b1, _ := json.Marshal(s)
	b2, _ := json.Marshal(&r)
	if string(b1) != string(b2) {
		t.Fatalf("the restored game went another way:\n%s\n%s", b1, b2)
	}
}

// Every racer on a card has rules, and every rule belongs to a card.
func TestEveryRacerHasRules(t *testing.T) {
	var src string
	for _, f := range []string{"abilities.go", "turn.go"} {
		b, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		src += string(b)
	}
	for _, r := range Roster {
		if !strings.Contains(src, `, "`+r.ID+`")`) && !strings.Contains(src, `owner("`+r.ID+`"`) && !strings.Contains(src, `runner("`+r.ID+`"`) {
			t.Errorf("%s has a card but no rules", r.ID)
		}
		if _, ok := botRank[r.ID]; !ok {
			t.Errorf("bots don't know how good %s is", r.ID)
		}
	}
	for _, call := range []string{`owner("`, `, "`} {
		for _, part := range strings.Split(src, call)[1:] {
			id, _, _ := strings.Cut(part, `"`)
			if _, ok := content.RacerByID(id); !ok && !strings.Contains(id, " ") {
				t.Errorf("rules for %q, who has no card", id)
			}
		}
	}
	if n := len(Roster); n != 65 {
		t.Errorf("%d racers, want 65", n)
	}
}

// everything is a match with every pack, on random boards out of all of them.
var everything = Settings{BoardMode: BoardModeRandom, Boards: allBoards(), Packs: content.Expansions}

func allBoards() (ids []string) {
	for _, b := range content.Boards {
		ids = append(ids, b.ID)
	}
	return ids
}

// fuzzMatches is how many random matches to play: FUZZ=50000 for a long run.
func fuzzMatches() int {
	if n, err := strconv.Atoi(os.Getenv("FUZZ")); err == nil {
		return n
	}
	return 1500
}

// Random play, prompts taken or declined at random, always finishes. Along
// the way, the state and the events must always agree.
func TestRandomMatchesAlwaysFinish(t *testing.T) {
	for seed := range uint64(fuzzMatches()) {
		n := 2 + int(seed%4)
		s, _, err := NewMatch(ids(n), seed, DefaultConfig(), everything)
		if err != nil {
			t.Fatal(err)
		}
		pick := rand.New(rand.NewPCG(seed, 7))
		at := map[string]int{}
		for guard := 0; s.Phase != PhaseMatchEnd; guard++ {
			if guard > 20000 {
				t.Fatalf("seed %d: match never ended: %+v", seed, s.Race)
			}
			var ev []Event
			switch d := s.Race.Decision; {
			case s.Phase == PhaseRacing && pick.IntN(4) == 0:
				ev, err = s.AutoAct()
			case s.Phase == PhaseRacing && d != nil:
				target := ""
				if d.Choose {
					target = d.Targets[pick.IntN(len(d.Targets))]
				}
				ev, err = s.Decide(d.PlayerID, pick.IntN(3) > 0, target, 0)
			default:
				ev = step(t, s)
			}
			if err != nil {
				t.Fatal(err)
			}
			for _, e := range ev {
				switch e.Type {
				case EvRaceStarted:
					clear(at)
				case EvMoved:
					if at[e.RacerID] != e.From {
						t.Fatalf("seed %d: %s moved from %d but was on %d", seed, e.RacerID, e.From, at[e.RacerID])
					}
					at[e.RacerID] = e.To
				case EvSwapped:
					for _, m := range e.Moves {
						if at[m.RacerID] != m.From {
							t.Fatalf("seed %d: bad swap %+v", seed, e)
						}
						at[m.RacerID] = m.To
					}
				}
			}
			if a := s.Active(); a != nil && s.Race.Decision == nil && (a.Tripped || !a.racing()) {
				t.Fatalf("seed %d: %s is to roll, but is tripped or out: %+v", seed, a.RacerID, a)
			}
			if k := s.runner("kumbakarna"); k != nil && s.Phase == PhaseRacing && s.Race.Decision == nil && s.has(k, "kumbakarna") && k.Pos > 0 && len(s.within(k, 0, 0)) > 0 {
				t.Fatalf("seed %d: kumbakarna shares his space: %+v", seed, s.Race.Runners)
			}
			if r := s.runner("phaethon"); r != nil && r.racing() && r.Falling != (s.corners(0, r.Pos, r.High)%2 == 1) {
				t.Fatalf("seed %d: phaethon on %d has Falling %v", seed, r.Pos, r.Falling)
			}
			for _, r := range s.Race.Runners {
				if r.Pos != at[r.RacerID] || r.Pos < 0 || r.Pos > s.Board().Length {
					t.Fatalf("seed %d: %s on %d, events say %d", seed, r.RacerID, r.Pos, at[r.RacerID])
				}
			}
		}
		for _, p := range s.Players {
			if p.Score < 0 {
				t.Fatalf("seed %d: %s ends on %d points", seed, p.ID, p.Score)
			}
		}
		for _, r := range s.Results {
			// Surtr burns the world, or Fenrir is out and the other one stuck.
			open := slices.ContainsFunc(r.Placings, func(p Placing) bool { return p.RacerID == "surtr" || p.RacerID == "fenrir" })
			if r.Placings[0].Place != 1 && !open {
				t.Fatalf("seed %d: race %d has no winner: %+v", seed, r.Number, r)
			}
		}
	}
}

func TestSisyphus(t *testing.T) {
	// +0, +1, +2, +3, and then no more.
	s := race(t, []int{2, 5, 2, 5, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 1}, at{"sisyphus", 0}, at{"medusa", 0})
	turn := func(want int) []Event {
		t.Helper()
		ev := roll(t, s)
		wantPos(t, s, map[string]int{"sisyphus": want})
		for s.Active() != nil && activeRacer(s) != "sisyphus" {
			if s.Race.Decision != nil {
				decide(t, s, DecideStone, false, "")
			} else {
				roll(t, s)
			}
		}
		return ev
	}
	turn(2)
	turn(5)
	turn(9)
	turn(14)
	turn(19)
	// A 1 takes him back by the bonus, and he starts over.
	ev := turn(16)
	if s.runner("sisyphus").Tokens != 0 {
		t.Fatalf("%d left", s.runner("sisyphus").Tokens)
	}
	if i := slices.IndexFunc(ev, func(e Event) bool { return e.Type == EvAbility && e.RacerID == "sisyphus" }); i < 0 || ev[i].Value != -3 {
		t.Fatalf("%+v", ev)
	}
	turn(18)
	// Without a bonus he stays.
	s = race(t, []int{1}, at{"sisyphus", 7}, at{plain, 0})
	roll(t, s)
	wantPos(t, s, map[string]int{"sisyphus": 7})
	// A stopped roll changes nothing.
	s = raceOn(t, "meadow-run", []int{1}, func(s *State) { s.runner("sisyphus").Tokens = 2 }, at{"sisyphus", 7}, at{"morpheus", 0})
	roll(t, s)
	wantPos(t, s, map[string]int{"sisyphus": 8})
	if s.runner("sisyphus").Tokens != 2 {
		t.Fatal("Morpheus stops the boulder as well")
	}
}

func TestPegasus(t *testing.T) {
	s := race(t, []int{5, 2, 1}, at{"pegasus", 10}, at{plain, 0})
	roll(t, s)
	wantPos(t, s, map[string]int{"pegasus": 14})
	roll(t, s)
	roll(t, s)
	wantPos(t, s, map[string]int{"pegasus": 15}) // at least 1
}

func TestBeforeTheRace(t *testing.T) {
	for _, b := range content.Boards {
		s := raceOn(t, b.ID, nil, nil, at{"pegasus", 0})
		p := s.runner("pegasus")
		ev := s.setOff(p)
		if !b.IsCorner(p.Pos, false) || len(ev) != 2 || ev[1].To != p.Pos || s.corners(0, p.Pos, false) != 1 {
			t.Fatalf("%s: %+v %+v", b.ID, p, ev)
		}
	}
}

func TestDavyJones(t *testing.T) {
	rich := func(s *State) { s.Players[1].Score = 5 }
	s := raceOn(t, "meadow-run", []int{3}, rich, at{"davyjones", 10}, at{plain, 13}, at{plain2, 14}, at{"hermes", 11}, at{"hare", 9})
	if d := s.Race.Decision; d == nil || !slices.Equal(d.Targets, []string{plain}) {
		t.Fatalf("up to 3 ahead, and not Hermes: %+v", d)
	}
	decide(t, s, DecideDrag, true, plain)
	wantPos(t, s, map[string]int{"davyjones": 0, plain: 0, plain2: 14})
	if his, theirs := s.runner("davyjones").Coins, s.runner(plain).Coins; his != 0 || theirs != -2 {
		t.Fatalf("his %d, theirs %d: the dragged player loses 2 and nobody gets them", his, theirs)
	}
	noPrompt(t, s)
	roll(t, s) // he still has his turn
	wantPos(t, s, map[string]int{"davyjones": 3})
	// Nobody goes below 0 points, and one without points can still be dragged.
	for score, want := range []int{0, -1} {
		s = raceOn(t, "meadow-run", nil, func(s *State) { s.Players[1].Score = score }, at{"davyjones", 10}, at{plain, 13})
		decide(t, s, DecideDrag, true, plain)
		if c := s.runner(plain).Coins; c != want || pos(s, plain) != 0 {
			t.Fatalf("with %d points: %d, want %d", score, c, want)
		}
	}
	// Everyone stands together at the start: nobody to drag.
	noPrompt(t, race(t, nil, at{"davyjones", 0}, at{plain, 0}))
}

func TestQuixote(t *testing.T) {
	coins := func(s *State, want int) {
		t.Helper()
		if c := s.runner("quixote").Coins; c != want {
			t.Fatalf("%d points, want %d", c, want)
		}
	}
	s := race(t, []int{4}, at{"quixote", 0}, at{"kraken", 3})
	roll(t, s) // dragged back, which is no trip
	coins(s, 0)
	s = race(t, []int{3}, at{"quixote", 0}, at{"horseman", 3})
	roll(t, s) // trips
	coins(s, 1)
	s = raceOn(t, "beanstalk", []int{4}, nil, at{"quixote", 21}, at{plain, 0})
	roll(t, s) // kicked to the start
	coins(s, 0)
	s = raceOn(t, "serpent-path", []int{4}, nil, at{"quixote", 21}, at{plain, 0})
	roll(t, s) // a trip tile
	coins(s, 1)
	s = race(t, []int{4}, at{"quixote", 0}, at{plain, 3})
	roll(t, s)
	coins(s, 0)
}

func TestTuyul(t *testing.T) {
	rich := func(s *State) { s.Players[1].Score, s.Players[2].Score = 2, 5 }
	s := raceOn(t, "meadow-run", []int{4, 1, 1, 1}, rich, at{"tuyul", 0}, at{plain, 4}, at{plain2, 4})
	roll(t, s)
	if s.runner("tuyul").Coins != 1 || s.runner(plain2).Coins != -1 || s.runner(plain).Coins != 0 {
		t.Fatalf("he robs the richest: %+v", s.Race.Runners)
	}
	// And again, every time.
	s.runner("tuyul").Pos, s.runner(plain2).Pos = 0, 9
	s.Race.Active, s.dice = 0, []int{4}
	roll(t, s)
	if s.runner("tuyul").Coins != 2 || s.runner(plain).Coins != -1 {
		t.Fatalf("he robs every time: %+v", s.Race.Runners)
	}
	// Someone without points can't be robbed.
	s = race(t, []int{4}, at{"tuyul", 0}, at{plain, 4})
	roll(t, s)
	if s.runner("tuyul").Coins != 0 || s.runner(plain).Coins != 0 {
		t.Fatalf("%+v", s.Race.Runners)
	}
}

func TestCoinsScore(t *testing.T) {
	s := raceOn(t, "meadow-run", []int{5, 5}, func(s *State) {
		s.Players[1].Score = 4
		s.runner(plain).Coins, s.runner(plain2).Coins = 2, -1
	}, at{plain, 28}, at{"kabayan", 0}, at{plain2, 28})
	s.Players[2].Score = 4
	roll(t, s)
	roll(t, s)
	roll2 := func() { s.AutoAct() }
	for s.Phase == PhaseRacing {
		roll2()
	}
	if s.player("A").Score != 5 || s.player("C").Score != 4 {
		t.Fatalf("%+v", s.Players)
	}
}

func TestJumpTiles(t *testing.T) {
	s := raceOn(t, "beanstalk", []int{5}, nil, at{plain, 5}, at{plain2, 0})
	roll(t, s)
	wantPos(t, s, map[string]int{plain: 16}) // up the vine
	s = raceOn(t, "beanstalk", []int{3}, nil, at{plain, 12}, at{"horseman", 11})
	roll(t, s) // kicked down to the first space below, where the Horseman waits
	wantPos(t, s, map[string]int{plain: 11})
	if !s.runner(plain).Tripped {
		t.Fatal("a kick lands like any other move")
	}
	// The giant's boot kicks as often as you step on it.
	s = raceOn(t, "beanstalk", []int{5, 1}, nil, at{plain, 20}, at{plain2, 0})
	for range 2 {
		s.runner(plain).Pos = 20
		s.dice = []int{5}
		s.Race.Active = 0
		if ev := roll(t, s); count(ev, EvTile, plain) != 1 {
			t.Fatalf("%+v", ev)
		}
		wantPos(t, s, map[string]int{plain: 0})
	}
	// A ring takes you to its twin, and doesn't send you back at once.
	s = raceOn(t, "fairy-rings", []int{4, 4}, nil, at{plain, 1}, at{plain2, 26})
	roll(t, s)
	roll(t, s)
	wantPos(t, s, map[string]int{plain: 25, plain2: 10})
	// A laurel between the rings counts again on every round trip.
	s = raceOn(t, "fairy-rings", nil, nil, at{plain, 14}, at{plain2, 0})
	for range 2 {
		s.runner(plain).Pos = 14
		s.dice = []int{1}
		s.Race.Active = 0
		roll(t, s)
	}
	if n := s.runner(plain).Laurels; n != 2 {
		t.Fatalf("%d laurels, want 2", n)
	}
}

// The Tortoise always moves 3, or 5 when it is last. Neither may send it
// round in circles.
func TestNoBoardTrapsTheTortoise(t *testing.T) {
	for _, b := range content.Boards {
		for start := range b.Length {
			for _, way := range []struct {
				steps int
				high  bool
			}{{3, false}, {5, false}, {3, true}, {5, true}} {
				if way.high && b.At(start, true) == nil && start > 0 {
					continue
				}
				s := raceOn(t, b.ID, nil, nil, at{plain, start}, at{plain2, 0})
				r := s.runner(plain)
				r.High = way.high && b.Splits(start)
				for n := 0; r.racing(); n++ {
					if n > 100 {
						t.Fatalf("%s: moving %d from %d never ends (high road: %v)", b.ID, way.steps, start, way.high)
					}
					from := r.Pos
					high := way.high && !r.Fell
					s.place(r, b.Go(r.Pos, way.steps, high), how{high: high})
					s.tile(r, from)
					s.switchLights()
				}
			}
		}
	}
}

func TestTrafficLights(t *testing.T) {
	const board = "night-market" // 5 is 15 and starts green, 20 is 30 and starts red
	on := func(dice []int, runners ...at) *State { return raceOn(t, board, dice, nil, runners...) }

	// Green lets everyone past, red stops them in front, both ways that cross.
	for _, tc := range []struct{ from, die, to, waits int }{
		{3, 4, 7, 0}, {13, 4, 17, 0}, {3, 2, 5, 0}, {17, 4, 19, 1}, {27, 4, 29, 1}, {17, 3, 19, 1}, {17, 2, 19, 0}, {19, 6, 19, 1},
	} {
		s := on([]int{tc.die}, at{"jonggrang", tc.from}, at{plain2, 0}, at{"hare", 0})
		ev := roll(t, s)
		if got := s.runner("jonggrang").Pos; got != tc.to || count(ev, EvTile, "jonggrang") != tc.waits {
			t.Errorf("a %d from %d: on %d, want %d (%+v)", tc.die, tc.from, got, tc.to, ev)
		}
	}

	// They change when the turn comes back to whoever went first, and the
	// traffic hits who stands there, whichever way it goes.
	s := on([]int{2, 2, 1}, at{plain, 3}, at{plain2, 13}, at{"jonggrang", 8})
	if ev := roll(t, s); count(ev, EvLights, "") != 0 {
		t.Error("changed in the middle of a round")
	}
	roll(t, s)
	wantPos(t, s, map[string]int{plain: 5, plain2: 15})
	ev := roll(t, s)
	wantPos(t, s, map[string]int{plain: 6, plain2: 16})
	if count(ev, EvSkipped, plain) != 1 || count(ev, EvSkipped, plain2) != 1 || s.Active().RacerID != "jonggrang" {
		t.Errorf("the traffic didn't cost them a turn: %+v", ev)
	}
	if count(ev, EvLights, "") != 1 || !s.Race.Switched || !s.red(5) || !s.red(15) || s.red(20) || s.red(30) {
		t.Errorf("the lights didn't change: %+v", ev)
	}
	// Also when whoever went first has finished or misses the turn.
	for _, before := range []func(*State){
		func(s *State) { s.Race.Runners[0].Place, s.Race.Finished, s.Race.Active = 1, 1, 2 },
		func(s *State) { s.Race.Runners[0].Tripped, s.Race.Active = true, 2 },
	} {
		s := raceOn(t, board, []int{1}, before, at{plain, 8}, at{plain2, 7}, at{"jonggrang", 6})
		if ev := roll(t, s); count(ev, EvLights, "") != 1 {
			t.Errorf("changed %d times", count(ev, EvLights, ""))
		}
	}

	// Pushed forward a racer stops at red too, pushed back onto it goes one further.
	s = on(nil, at{plain, 18}, at{plain2, 21})
	s.shift(s.runner(plain), 3, s.runner(plain))
	s.shift(s.runner(plain2), -1, s.runner(plain))
	wantPos(t, s, map[string]int{plain: 19, plain2: 19})

	// Kumbakarna asleep at a green light bumps racers of either way, each ahead on its own.
	for from, to := range map[int]int{3: 6, 13: 16} {
		s := on([]int{2}, at{plain, from}, at{"kumbakarna", 15}, at{plain2, 0})
		roll(t, s)
		wantPos(t, s, map[string]int{plain: to, "kumbakarna": 15})
	}
	// In front of a red one he throws them onto it. They miss the green round,
	// and are knocked on when it is red again.
	s = on([]int{4}, at{plain, 17}, at{"kumbakarna", 19}, at{plain2, 0})
	ev = roll(t, s)
	wantPos(t, s, map[string]int{plain: 20, "kumbakarna": 19})
	if count(ev, EvTripped, plain) != 1 {
		t.Errorf("not tripped: %+v", ev)
	}
	s.switchLights()
	wantPos(t, s, map[string]int{plain: 20})
	s.switchLights()
	wantPos(t, s, map[string]int{plain: 21, "kumbakarna": 19})
}

func TestFork(t *testing.T) {
	// Splits after 7 and is one road again from 26: 8 to 25 by the river, 14
	// to 25 over the mountain. That takes a 2 on 14 to enter and a 5 to get
	// past 19, and has a pitfall on 15 and a trip tile on 25.
	const board = "mount-meru"
	on := func(dice []int, before func(*State), runners ...at) *State {
		return raceOn(t, board, dice, before, runners...)
	}
	high := func(racers ...string) func(*State) {
		return func(s *State) {
			for _, r := range racers {
				s.runner(r).High = true
			}
		}
	}
	wantAt := func(s *State, racer string, pos int, high bool) {
		t.Helper()
		if r := s.runner(racer); r.Pos != pos || r.High != high {
			t.Errorf("%s on %d (high: %v), want %d (%v)", racer, r.Pos, r.High, pos, high)
		}
	}

	// With a high enough roll the player chooses, if the move goes past the fork.
	for up, to := range map[bool]int{true: 17, false: 11} {
		s := on([]int{5}, nil, at{plain, 6}, at{plain2, 0})
		roll(t, s)
		if d := s.Race.Decision; d == nil || d.Kind != DecideRoad || d.To != 11 || d.ToHigh != 17 {
			t.Fatalf("no choice of roads: %+v", d)
		}
		ev, err := s.Decide(s.Race.Decision.PlayerID, up, "", 0)
		if err != nil {
			t.Fatal(err)
		}
		wantAt(s, plain, to, up)
		if skip := ev[0].Skip; ev[0].To-ev[0].From-skip != 5 {
			t.Errorf("5 steps with %d numbers skipped: %+v", skip, ev[0])
		}
	}
	s := on([]int{4}, nil, at{plain, 3}, at{plain2, 0})
	ev := roll(t, s)
	wantAt(s, plain, 7, false)
	if count(ev, EvGate, plain) != 0 {
		t.Error("met the gate before the fork")
	}

	// The gate looks at the die alone, and only at the racer's own.
	for _, tc := range []struct {
		racer    string
		die, to  int
		mayClimb bool
	}{{plain, 1, 8, false}, {"phaethon", 1, 10, false}, {"phaethon", 2, 11, true}, {"pegasus", 2, 8, true}, {"tortoise", 6, 12, false}} {
		s := on([]int{tc.die}, nil, at{tc.racer, 7}, at{plain2, 7})
		ev := roll(t, s)
		if asked := s.Race.Decision != nil && s.Race.Decision.Kind == DecideRoad; asked != tc.mayClimb {
			t.Errorf("%s with a %d: asked %v", tc.racer, tc.die, asked)
		} else if !asked {
			wantAt(s, tc.racer, tc.to, false)
			if count(ev, EvGate, tc.racer) != 1 {
				t.Errorf("%s with a %d: nobody said why", tc.racer, tc.die)
			}
		} else if s.Race.Decision.To != tc.to {
			t.Errorf("%s with a %d goes to %d", tc.racer, tc.die, s.Race.Decision.To)
		}
	}
	// So Echo gets no choice when she repeats a 6.
	s = on([]int{6}, nil, at{"jonggrang", 1}, at{"echo", 5})
	roll(t, s)
	if d := s.Race.Decision; d == nil || d.Kind != DecideEcho {
		t.Fatalf("Echo heard nothing: %+v", d)
	}
	if _, err := s.Decide(s.Race.Decision.PlayerID, true, "", 0); err != nil {
		t.Fatal(err)
	}
	wantAt(s, "echo", 11, false)

	// The pitfall drops a racer back in front of the gate, which stays shut.
	s = on([]int{1, 1, 5}, high(plain), at{plain, 14}, at{plain2, 0})
	roll(t, s)
	wantAt(s, plain, 6, false)
	if !s.runner(plain).Fell {
		t.Fatal("it may go up again")
	}
	for s.Active().RacerID != plain {
		roll(t, s)
	}
	roll(t, s)
	if s.Race.Decision != nil || s.runner(plain).High {
		t.Error("went up the mountain after a fall")
	}

	// Rolling too low ends a move on the summit, and leaves a racer there.
	for _, tc := range []struct{ from, die, to, stops int }{
		{17, 4, 19, 1}, {17, 2, 19, 0}, {16, 2, 18, 0}, {17, 5, 22, 0}, {19, 4, 19, 1}, {19, 5, 24, 0}, {19, 6, 25, 0}, {20, 1, 21, 0},
	} {
		s := on([]int{tc.die}, high("jonggrang"), at{"jonggrang", tc.from}, at{plain2, 0})
		ev := roll(t, s)
		wantAt(s, "jonggrang", tc.to, true)
		if n := count(ev, EvGate, "jonggrang"); n != tc.stops {
			t.Errorf("a %d from %d: stopped %d times", tc.die, tc.from, n)
		}
	}
	// A 6 from there is one too many. Pushes pass.
	s = on([]int{6}, high("jonggrang"), at{"jonggrang", 19}, at{plain2, 0})
	if ev := roll(t, s); count(ev, EvTripped, "jonggrang") != 1 {
		t.Error("no trip on the way down")
	}
	// The Tortoise never rolls, so it never gets past by itself. Another racer
	// can still push it on.
	s = on([]int{1}, high("tortoise"), at{"tortoise", 17}, at{plain2, 0})
	for range 3 {
		roll(t, s)
		wantAt(s, "tortoise", 19, true)
		roll(t, s)
	}
	s.shift(s.runner("tortoise"), 1, s.runner(plain2))
	wantAt(s, "tortoise", 20, true)
	// Alone there, it ends the race.
	s = on([]int{4}, high("tortoise"), at{plain2, content.BoardByID("mount-meru").Length - 1}, at{"tortoise", 19})
	roll(t, s)
	if s.Phase == PhaseRacing || s.runner("tortoise").Place != 0 || s.runner(plain2).Place != 1 {
		t.Errorf("the race goes on for a stranded Tortoise: %+v", s.Race)
	}
	// It is over as soon as it gets there, not before.
	s = on([]int{4}, high("tortoise"), at{plain2, content.BoardByID("mount-meru").Length - 1}, at{"tortoise", 14})
	roll(t, s)
	if s.Phase != PhaseRacing {
		t.Error("it wasn't at the check yet")
	}
	for s.Phase == PhaseRacing {
		roll(t, s)
	}
	if r := s.runner("tortoise"); r.Pos != 19 || r.Place != 0 {
		t.Errorf("%+v", r)
	}
	s = on(nil, high(plain), at{plain, 18}, at{plain2, 0})
	s.shift(s.runner(plain), 2, s.runner(plain2))
	wantAt(s, plain, 20, true)

	// The river's last tailwind blows a racer to where the roads meet.
	s = on([]int{1}, nil, at{plain, 24}, at{plain2, 0})
	roll(t, s)
	wantAt(s, plain, 26, false)

	// The roads keep to themselves: no sharing and no passing across.
	s = on([]int{3}, high(plain), at{plain, 20}, at{"kumbakarna", 23}, at{"kabayan", 22})
	roll(t, s)
	wantAt(s, plain, 23, true)
	wantAt(s, "kumbakarna", 23, false)
	if s.runner("kabayan").Tokens != 0 || s.together(s.runner(plain), s.runner("kumbakarna")) {
		t.Error("met a racer on the other road")
	}
	// Where they meet again it is one road.
	s = on([]int{4}, high(plain), at{plain, 24}, at{plain2, 0})
	roll(t, s)
	wantAt(s, plain, 28, false)
	// A leap to a racer goes to its road, whatever road the leaper was on.
	s = on(nil, high(plain), at{"kancil", 6}, at{plain, 16})
	if _, err := s.Decide("A", true, plain, 0); err != nil {
		t.Fatal(err)
	}
	wantAt(s, "kancil", 16, true)
	// Pushed back past the fork the way it came, and from behind where the
	// roads meet onto the low road.
	s = on(nil, high(plain), at{plain, 14}, at{plain2, 28})
	s.shift(s.runner(plain), -1, s.runner(plain2))
	s.shift(s.runner(plain2), -4, s.runner(plain))
	wantAt(s, plain, 7, false)
	wantAt(s, plain2, 24, false)
	if s.runner(plain).Fell {
		t.Error("only the pitfall shuts the gate")
	}
	// Reach goes along the road: 14 is the next space after 7.
	s = on(nil, high(plain), at{plain, 14}, at{plain2, 7})
	if a, b := s.runner(plain), s.runner(plain2); !s.near(b, a, 1, 1) || !s.near(a, b, -1, -1) {
		t.Error("14 isn't one step from 7")
	}
	// And never across: the Kraken and Loki can't reach the river from the
	// mountain, though a racer there may be closer to the finish.
	s = on([]int{1}, high("kraken"), at{plain, 16}, at{"kraken", 16})
	roll(t, s)
	wantAt(s, plain, 17, false)
	s = on([]int{1}, high("loki"), at{"loki", 16}, at{plain, 18})
	roll(t, s)
	if s.Race.Decision != nil {
		t.Error("Loki reached across")
	}
	// Where the roads meet it is one road again, in reach from both. Dragged up
	// from there, the Tortoise is past the summit and walks on.
	s = on(nil, high("kraken"), at{"tortoise", 23}, at{"kraken", 25}, at{plain, 0})
	roll(t, s)
	wantAt(s, "tortoise", 25, true)
	if to, _ := s.reach(s.runner("tortoise"), 3, 0, true); to != 28 {
		t.Errorf("the Tortoise only gets to %d", to)
	}
	// Who is in front goes by the distance to the finish, on any road.
	s = on(nil, high(plain), at{plain, 14}, at{plain2, 13}, at{"kidul", 15})
	if l := s.leader(s.runner(plain2)); l.RacerID != "kidul" {
		t.Errorf("%s leads", l.RacerID)
	}
	if s.leader(s.runner("kidul")).RacerID != plain {
		t.Error("the mountain's 14 isn't ahead of the river's 13")
	}
}

// Arjuna's volley used up every green round at the light on space 5, and then
// Cyclops and Njord put everyone back where they were: bots did that for ever.
func TestBotArjunaGetsPastTheLights(t *testing.T) {
	for seed := range uint64(50) {
		s := raceOn(t, "night-market", nil, func(s *State) {
			s.RNG, _ = rand.NewPCG(seed, 2).MarshalBinary()
			s.Race.Runners[3].Place, s.Race.Finished = 1, 1
		}, at{"arjuna", 1}, at{"cyclops", 3}, at{"njord", 2}, at{"hermes", 32})
		for n := 0; s.Phase == PhaseRacing; n++ {
			if n > 1000 {
				t.Fatalf("seed %d: still racing: %+v", seed, s.Race.Runners)
			}
			if _, err := s.BotAct(s.WaitingOn()[0]); err != nil {
				t.Fatal(err)
			}
		}
	}
}
