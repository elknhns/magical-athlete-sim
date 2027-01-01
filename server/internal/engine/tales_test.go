package engine

import (
	"slices"
	"testing"
)

// The second part of Tall Tales. plain and plain2 have abilities that don't matter here.

func TestCyrano(t *testing.T) {
	// He wins 5 to 2: he moves 3, and the other trips.
	s := race(t, []int{3, 5, 2}, at{"cyrano", 2}, at{plain2, 5}, at{plain, 20})
	roll(t, s)
	decide(t, s, DecideDuel, true, "")
	if d := s.Race.Decision; d == nil || d.PlayerID != "B" || d.Kind != DecideThrow || d.Roll != 5 {
		t.Fatalf("the other one throws too: %+v", d)
	}
	decide(t, s, DecideThrow, true, "")
	wantPos(t, s, map[string]int{"cyrano": 8, plain2: 5})
	if s.Active().RacerID != plain {
		t.Fatal("the loser trips, and loses its turn")
	}
	// Challenged on another's turn, he loses 1 to 4, and trips nobody.
	s = race(t, []int{3, 1, 4}, at{plain2, 2}, at{"cyrano", 5}, at{plain, 20})
	roll(t, s)
	decide(t, s, DecideDuel, true, "")
	decide(t, s, DecideThrow, true, "")
	wantPos(t, s, map[string]int{"cyrano": 5, plain2: 8})
	wantTripped(t, s, false, "cyrano", plain2)
	// A draw does nothing.
	s = race(t, []int{3, 4, 4}, at{"cyrano", 2}, at{plain2, 5})
	roll(t, s)
	decide(t, s, DecideDuel, true, "")
	decide(t, s, DecideThrow, true, "")
	wantPos(t, s, map[string]int{"cyrano": 5, plain2: 5})
	wantTripped(t, s, false, "cyrano", plain2)
}

func TestCyranoLeftAlone(t *testing.T) {
	// Three on a space, and one walks off: now it's just the two of them.
	s := race(t, []int{3, 5, 2}, at{plain, 5}, at{"cyrano", 5}, at{plain2, 5})
	roll(t, s)
	if d := s.Race.Decision; d == nil || !slices.Equal(d.Targets, []string{plain2}) {
		t.Fatalf("got %+v", d)
	}
	decide(t, s, DecideDuel, true, "")
	decide(t, s, DecideThrow, true, "")
	wantPos(t, s, map[string]int{"cyrano": 8, plain2: 5})
	wantTripped(t, s, true, plain2)

	// If he declines he isn't asked again until his own turn, and then before he rolls.
	s = race(t, []int{3, 2, 4, 4, 1}, at{plain, 5}, at{"kancil", 20}, at{"cyrano", 5}, at{plain2, 5})
	roll(t, s)
	decide(t, s, DecideDuel, false, "")
	noPrompt(t, s)
	roll(t, s)
	decide(t, s, DecideDuel, true, "")
	decide(t, s, DecideThrow, true, "") // a draw
	noPrompt(t, s)
	roll(t, s)
	wantPos(t, s, map[string]int{"cyrano": 6, plain2: 5})
}

func TestCyranoFindsNoFoe(t *testing.T) {
	// Not with two others, not on the start, not next to Ondel-Ondel, not while he is down.
	for name, s := range map[string]*State{
		"a crowd": race(t, []int{3}, at{"cyrano", 2}, at{plain2, 5}, at{plain, 5}),
		"ondel":   race(t, []int{3}, at{"cyrano", 2}, at{"ondel", 5}),
		"down": raceOn(t, "meadow-run", []int{3}, func(s *State) { s.runner("cyrano").Tripped = true },
			at{plain2, 2}, at{"cyrano", 5}),
	} {
		roll(t, s)
		if s.Race.Decision != nil {
			t.Errorf("%s: %+v", name, s.Race.Decision)
		}
	}
}

func TestRemora(t *testing.T) {
	s := race(t, []int{5, 2}, at{plain2, 6}, at{"remora", 6}, at{plain, 20})
	roll(t, s)
	if d := s.Race.Decision; d == nil || d.PlayerID != "B" || d.To != 10 {
		t.Fatalf("got %+v", d)
	}
	decide(t, s, DecideRide, true, "")
	wantPos(t, s, map[string]int{plain2: 10, "remora": 10})
	roll(t, s) // it is still her turn next
	wantPos(t, s, map[string]int{"remora": 12})
	// Left alone, it moves all of its roll.
	s = race(t, []int{5}, at{plain2, 6}, at{"remora", 6})
	roll(t, s)
	decide(t, s, DecideRide, false, "")
	wantPos(t, s, map[string]int{plain2: 11, "remora": 6})
	// A 1 stays 1.
	s = race(t, []int{1}, at{plain2, 6}, at{"remora", 6})
	roll(t, s)
	decide(t, s, DecideRide, true, "")
	wantPos(t, s, map[string]int{plain2: 7, "remora": 7})
	// Over the finish together.
	s = race(t, []int{6}, at{plain2, 26}, at{"remora", 26}, at{plain, 3})
	length := s.Board().Length
	s.runner(plain2).Pos, s.runner("remora").Pos = length-2, length-2
	roll(t, s)
	decide(t, s, DecideRide, true, "")
	if s.runner(plain2).Place != 1 || s.runner("remora").Place != 2 {
		t.Fatalf("she comes in right behind it: %+v", s.Race.Runners)
	}
}

func TestRemoraStaysBehind(t *testing.T) {
	// Not from the start, not with Ondel-Ondel, not while she is down.
	for name, s := range map[string]*State{
		"start": race(t, []int{3}, at{plain2, 0}, at{"remora", 0}),
		"ondel": race(t, []int{3}, at{"ondel", 5}, at{"remora", 5}),
		"down": raceOn(t, "meadow-run", []int{3}, func(s *State) { s.runner("remora").Tripped = true },
			at{plain2, 5}, at{"remora", 5}),
	} {
		roll(t, s)
		if s.Race.Decision != nil {
			t.Errorf("%s: %+v", name, s.Race.Decision)
		}
	}
}

func TestRemoraEndsWhereItEnds(t *testing.T) {
	// The Kraken drags the other one back, so she gets no further either.
	s := race(t, []int{5}, at{plain, 6}, at{"remora", 6}, at{"kraken", 8})
	roll(t, s)
	decide(t, s, DecideRide, true, "")
	wantPos(t, s, map[string]int{plain: 8, "remora": 8})
}

func TestMunchausen(t *testing.T) {
	boast := func(t *testing.T, die int, claim string, doubt bool) (*State, []Event) {
		t.Helper()
		s := race(t, []int{die}, at{"munchausen", 0}, at{plain2, 20}, at{plain, 21})
		ev := roll(t, s)
		if count(ev, EvRolled, "munchausen") != 0 || s.Race.Decision.Roll != die {
			t.Fatalf("only his player learns the roll: %+v", ev)
		}
		ev = decide(t, s, DecideClaim, true, claim)
		for _, e := range ev {
			if e.Type == EvRolled {
				t.Fatalf("not even now: %+v", e)
			}
		}
		if d := s.Race.Decision; d.PlayerID != "B" {
			t.Fatalf("the next player may doubt it: %+v", d)
		}
		return s, decide(t, s, DecideDoubt, doubt, "")
	}
	s, ev := boast(t, 2, "6", false)
	wantPos(t, s, map[string]int{"munchausen": 6})
	if count(ev, EvRolled, "munchausen") != 0 || s.Race.LastRoll != 6 {
		t.Fatalf("a lie that is believed is never found out: %+v", ev)
	}
	s, ev = boast(t, 2, "6", true)
	wantPos(t, s, map[string]int{"munchausen": 0})
	if count(ev, EvRolled, "munchausen") != 1 || ev[len(ev)-1].Value != -6 && ev[len(ev)-2].Value != -6 {
		t.Fatalf("now everyone sees the die: %+v", ev)
	}
	s, _ = boast(t, 4, "4", true)
	wantPos(t, s, map[string]int{"munchausen": 6})
	// Out of time, he tells the truth and is believed.
	s = race(t, []int{3}, at{"munchausen", 0}, at{plain2, 20})
	roll(t, s)
	for range 2 {
		if _, err := s.AutoAct(); err != nil {
			t.Fatal(err)
		}
	}
	wantPos(t, s, map[string]int{"munchausen": 3})
}

func TestMunchausensClaimIsHisRoll(t *testing.T) {
	// Baba Yaga hears a 6, and Skuld can't change what nobody saw.
	s := race(t, []int{2}, at{"munchausen", 0}, at{"babayaga", 20}, at{"skuld", 22})
	roll(t, s)
	decide(t, s, DecideClaim, true, "6")
	decide(t, s, DecideDoubt, false, "")
	noPrompt(t, s)
	wantPos(t, s, map[string]int{"munchausen": 6, "babayaga": 22})
}

func TestHatter(t *testing.T) {
	s := race(t, []int{1}, at{"hatter", 5}, at{plain2, 9}, at{plain, 12}, at{"medusa", 5})
	roll(t, s)
	wantPos(t, s, map[string]int{"hatter": 9, "medusa": 9, plain2: 12, plain: 5})
	// Hermes can't be moved back, so the next one leads the dance.
	s = race(t, []int{1}, at{"hatter", 5}, at{plain2, 9}, at{"hermes", 12})
	roll(t, s)
	wantPos(t, s, map[string]int{"hatter": 9, plain2: 5, "hermes": 12})
	// With everyone on one space there is nowhere to go but on.
	s = race(t, []int{1}, at{"hatter", 5}, at{plain2, 5})
	roll(t, s)
	wantPos(t, s, map[string]int{"hatter": 6, plain2: 5})
	// Any other roll is just that.
	s = race(t, []int{2}, at{"hatter", 5}, at{plain2, 9})
	roll(t, s)
	wantPos(t, s, map[string]int{"hatter": 7, plain2: 9})
}

func TestBunyan(t *testing.T) {
	s := race(t, []int{2, 2, 2, 2, 2, 2}, at{"bunyan", 2}, at{plain2, 0})
	roll(t, s) // from 2 to 4
	ev := roll(t, s)
	if count(ev, EvTripped, plain2) != 1 {
		t.Fatalf("it stepped into his footprint on 2: %+v", ev)
	}
	// Only the last 3 stay, and not the start.
	s = race(t, []int{1, 1, 1, 1, 1}, at{"bunyan", 0}, at{"tortoise", 20})
	for range 9 {
		roll(t, s)
	}
	if got := s.runner("bunyan").Prints; !slices.Equal(got, []Spot{{Pos: 2}, {Pos: 3}, {Pos: 4}}) {
		t.Fatalf("got %+v", got)
	}
	// A tile that moves him on is no place he stood on, only where it takes him:
	// on Mountain Pass +2 on space 5, and -3 on space 15 of the high road.
	s = raceOn(t, "mount-meru", []int{2, 1}, nil, at{"bunyan", 3}, at{"tortoise", 20})
	roll(t, s)
	wantPos(t, s, map[string]int{"bunyan": 7})
	if got := s.runner("bunyan").Prints; !slices.Equal(got, []Spot{{Pos: 3}}) {
		t.Fatalf("after a tailwind: %+v", got)
	}
	s = raceOn(t, "mount-meru", []int{3}, nil, at{"bunyan", 6}, at{"tortoise", 20})
	roll(t, s)
	decide(t, s, DecideRoad, true, "")
	wantPos(t, s, map[string]int{"bunyan": 6})
	if got := s.runner("bunyan").Prints; !slices.Equal(got, []Spot{{Pos: 6}}) {
		t.Fatalf("after a pitfall: %+v", got)
	}
	// Off the high road, his footprint stays up there.
	s = raceOn(t, "mount-meru", []int{6}, func(s *State) { s.runner("bunyan").High = true }, at{"bunyan", 22}, at{"tortoise", 1})
	roll(t, s)
	if got := s.runner("bunyan").Prints; !slices.Equal(got, []Spot{{Pos: 22, High: true}}) {
		t.Fatalf("after the high road: %+v", got)
	}
	// Whoever stood there already is safe, and so is Hermes.
	s = raceOn(t, "meadow-run", []int{2, 2}, func(s *State) { s.runner("bunyan").Prints = []Spot{{Pos: 7}} },
		at{"hermes", 5}, at{"bunyan", 12}, at{plain2, 12})
	if ev := roll(t, s); !blocked(ev, "hermes") {
		t.Fatalf("got %+v", ev)
	}
	roll(t, s)
	wantTripped(t, s, false, plain2, "hermes")
}

func TestAhab(t *testing.T) {
	s := race(t, []int{5, 1, 1, 5}, at{"ahab", 1}, at{plain2, 3}, at{plain, 4})
	if d := s.Race.Decision; d == nil || d.Kind != DecideWhale || !slices.Equal(d.Targets, []string{plain2, plain}) {
		t.Fatalf("got %+v", d)
	}
	decide(t, s, DecideWhale, true, plain)
	ev := roll(t, s)
	if s.runner("ahab").Coins != 1 || !fired(ev, "ahab") {
		t.Fatalf("he passed his whale: %+v", ev)
	}
	// And every time after that.
	s.runner("ahab").Pos = 2
	roll(t, s)
	roll(t, s)
	roll(t, s)
	if got := s.runner("ahab").Coins; got != 2 {
		t.Fatalf("%d points", got)
	}
	// Out of time, he hunts whoever is next. Passing another earns nothing.
	s = race(t, []int{3}, at{"ahab", 1}, at{plain2, 9}, at{plain, 3})
	if _, err := s.AutoAct(); err != nil {
		t.Fatal(err)
	}
	if got := s.runner("ahab").Whale; got != plain2 {
		t.Fatalf("his whale is %q", got)
	}
	roll(t, s)
	if got := s.runner("ahab").Coins; got != 0 {
		t.Fatalf("%d points", got)
	}
}

func TestGoldilocks(t *testing.T) {
	s := race(t, []int{3, 2}, at{"goldilocks", 0}, at{plain, 20})
	ev := roll(t, s)
	wantPos(t, s, map[string]int{"goldilocks": 3})
	if !fired(ev, "goldilocks") || s.Active().RacerID != "goldilocks" {
		t.Fatalf("she goes again: %+v", ev)
	}
	roll(t, s)
	wantPos(t, s, map[string]int{"goldilocks": 5})
	if s.Active().RacerID != plain {
		t.Fatal("only once for each 3")
	}
	// If she trips on the way, that costs her the other turn.
	s = race(t, []int{3}, at{"goldilocks", 2}, at{"horseman", 5}, at{plain, 20})
	ev = roll(t, s)
	if count(ev, EvSkipped, "goldilocks") != 1 || s.Active().RacerID != "horseman" {
		t.Fatalf("got %+v", ev)
	}
}

func TestCinderella(t *testing.T) {
	four := func(s *State) { s.runner("cinderella").Tokens = 4 }
	s := raceOn(t, "meadow-run", []int{1}, four, at{plain2, 5}, at{"cinderella", 9}, at{plain, 9}, at{"medusa", 12})
	roll(t, s)
	wantPos(t, s, map[string]int{plain2: 5}) // the race was over before it moved
	for racer, want := range map[string]Placing{
		"medusa":     {Place: 1, Points: 3},
		"cinderella": {Place: 2, Points: 1, Coins: 1}, // before plain, whose turn is later
		plain:        {},
	} {
		if p := placing(t, s, racer); p.Place != want.Place || p.Points != want.Points || p.Coins != want.Coins {
			t.Errorf("%s: %+v", racer, p)
		}
	}
	// Every racer's 1 counts, hers too, but no other number.
	s = race(t, []int{1, 2, 1}, at{plain2, 5}, at{plain, 9}, at{"cinderella", 12})
	for range 3 {
		roll(t, s)
	}
	if got := s.runner("cinderella").Tokens; got != 2 {
		t.Fatalf("%d strikes", got)
	}
	// Cursed, she hears it strike, but it ends nothing until the curse does.
	s = raceOn(t, "meadow-run", []int{2, 1}, four, at{"cassandra", 5}, at{plain2, 7}, at{"cinderella", 9})
	decide(t, s, DecideCurse, true, "cinderella")
	roll(t, s)
	roll(t, s)
	if s.raceOver() || s.runner("cinderella").Tokens != 5 {
		t.Fatalf("got %+v", s.Race)
	}
}

func TestFaust(t *testing.T) {
	s := raceOn(t, "meadow-run", []int{3, 2, 4, 2, 5}, func(s *State) { s.setOff(&s.Race.Runners[0]) }, at{"faust", 0}, at{plain, 20})
	roll(t, s)
	if d := s.Race.Decision; d == nil || d.To != 5 {
		t.Fatalf("got %+v", d)
	}
	decide(t, s, DecidePact, true, "")
	wantPos(t, s, map[string]int{"faust": 5})
	roll(t, s)
	roll(t, s)
	decide(t, s, DecidePact, true, "")
	wantPos(t, s, map[string]int{"faust": 11})
	roll(t, s)
	roll(t, s) // his coins are gone
	noPrompt(t, s)
	wantPos(t, s, map[string]int{"faust": 16})
	if s.runner("faust").Coins != 0 {
		t.Fatal("his coins aren't points")
	}
}

func TestSpringheel(t *testing.T) {
	// Corners on 10 and 20.
	s := race(t, []int{3}, at{"springheel", 8}, at{plain, 1})
	ev := roll(t, s)
	wantPos(t, s, map[string]int{"springheel": 12})
	if count(ev, EvAbility, "springheel") != 1 {
		t.Fatalf("a corner that he skips shows: %+v", ev)
	}
	s = race(t, []int{2}, at{"springheel", 8}, at{plain, 1})
	roll(t, s)
	wantPos(t, s, map[string]int{"springheel": 11})
	s = race(t, []int{1}, at{"springheel", 8}, at{plain, 1})
	ev = roll(t, s)
	wantPos(t, s, map[string]int{"springheel": 9})
	if count(ev, EvAbility, "springheel") != 0 {
		t.Fatalf("no corner, no leap: %+v", ev)
	}
}

// Others react to what he says he rolled, or to the real number if he is caught.
func TestOthersHearMunchausensClaim(t *testing.T) {
	boast := func(t *testing.T, die, before int, claim string, doubt bool, other at) *State {
		t.Helper()
		s := raceOn(t, "meadow-run", []int{die}, func(s *State) { s.Race.LastRoll = before }, at{"munchausen", 5}, other, at{plain, 25})
		roll(t, s)
		decide(t, s, DecideClaim, true, claim)
		decide(t, s, DecideDoubt, doubt, "")
		return s
	}
	// Echo repeats the claim, or the real number.
	if s := boast(t, 2, 0, "6", false, at{"echo", 9}); s.Race.Decision == nil || s.Race.Decision.Kind != DecideEcho || s.Race.Decision.Roll != 6 {
		t.Errorf("believed: %+v", s.Race.Decision)
	}
	if s := boast(t, 2, 0, "6", true, at{"echo", 7}); s.Race.Decision == nil || s.Race.Decision.Kind != DecideEcho || s.Race.Decision.Roll != 2 {
		t.Errorf("caught: %+v", s.Race.Decision)
	}
	for _, tc := range []struct {
		name        string
		die, before int
		claim       string
		doubt       bool
		other       string
		pos         int
		trips       bool
		last        int
	}{
		{"hides a 1 from Morpheus", 1, 0, "5", false, "morpheus", 10, false, 5},
		{"caught hiding a 1", 1, 0, "5", true, "morpheus", 5, true, 1},
		{"an honest 1, doubted", 1, 0, "1", true, "morpheus", 6, true, 1},
		{"hides the same number from the Sphinx", 4, 4, "5", false, "sphinx", 10, false, 5},
		{"claims the same number", 2, 4, "4", false, "sphinx", 5, false, 4},
		{"an honest repeat, doubted", 4, 4, "4", true, "sphinx", 5, false, 4},
	} {
		s := boast(t, tc.die, tc.before, tc.claim, tc.doubt, at{tc.other, 20})
		m := s.runner("munchausen")
		if m.Pos != tc.pos || m.Tripped != tc.trips || s.Race.LastRoll != tc.last {
			t.Errorf("%s: on %d, tripped %v, last roll %d", tc.name, m.Pos, m.Tripped, s.Race.LastRoll)
		}
	}
}

// On Mountain Pass he can cross the whole high road in one move, from before
// the fork to behind it. What players see has to follow him up there.
func TestSpringheelOverTheMountain(t *testing.T) {
	s := raceOn(t, "mount-meru", []int{6}, nil, at{"springheel", 6}, at{plain, 1})
	roll(t, s)
	ev := decide(t, s, DecideRoad, true, "")
	wantPos(t, s, map[string]int{"springheel": 31})
	i := slices.IndexFunc(ev, func(e Event) bool { return e.Type == EvMoved })
	if m := ev[i]; !m.Via || !m.Hops || m.To-m.From-m.Skip != 6 {
		t.Fatalf("6 steps along the high road: %+v", m)
	}
	// The low road, which is longer.
	s = raceOn(t, "mount-meru", []int{6}, nil, at{"springheel", 6}, at{plain, 1})
	roll(t, s)
	ev = decide(t, s, DecideRoad, false, "")
	i = slices.IndexFunc(ev, func(e Event) bool { return e.Type == EvMoved })
	if m := ev[i]; m.Via || m.High || m.To-m.From-m.Skip != 6 {
		t.Fatalf("6 steps along the low road: %+v", m)
	}
}
