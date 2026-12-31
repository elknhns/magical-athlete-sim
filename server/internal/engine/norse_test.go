package engine

import (
	"slices"
	"testing"
)

// The Norse pack. plain and plain2 have abilities that don't matter here.

func TestSkuld(t *testing.T) {
	s := race(t, []int{5, 2, 4, 3, 6, 1}, at{plain2, 0}, at{"skuld", 3}, at{"hare", 20})
	roll(t, s)
	if d := s.Race.Decision; d == nil || d.PlayerID != "B" || d.Roll != 5 || !slices.Equal(d.Targets, []string{plain2}) {
		t.Fatalf("got %+v", d)
	}
	decide(t, s, DecideCarve, true, "")
	wantPos(t, s, map[string]int{plain2: 2})
	// Her own roll isn't another's, and her round starts again after it.
	roll(t, s)
	wantPos(t, s, map[string]int{"skuld": 7})
	roll(t, s) // the hare is alone in the lead and sleeps, so this is plain2's
	decide(t, s, DecideCarve, false, "")
	if s.runner("skuld").Echoed {
		t.Fatal("declining keeps it for later in the round")
	}
	// Used once, she isn't asked again before her next turn.
	s = race(t, []int{5, 2, 6}, at{plain2, 0}, at{"hermes", 1}, at{"skuld", 3})
	roll(t, s)
	decide(t, s, DecideCarve, true, "")
	roll(t, s)
	noPrompt(t, s)
	wantPos(t, s, map[string]int{"hermes": 7})
	// Not with the Barong.
	s = race(t, []int{5}, at{plain2, 4}, at{"barong", 4}, at{"skuld", 3})
	roll(t, s)
	noPrompt(t, s)
}

func TestSkuldAfterLeprechaun(t *testing.T) {
	s := race(t, []int{2, 6, 1}, at{"leprechaun", 0}, at{"skuld", 3})
	roll(t, s)
	decide(t, s, DecideReroll, true, "")
	decide(t, s, DecideCarve, true, "")
	wantPos(t, s, map[string]int{"leprechaun": 1})
}

func TestFenrir(t *testing.T) {
	s := race(t, []int{2}, at{"fenrir", 0}, at{plain2, 9})
	decide(t, s, DecideStrain, true, "")
	wantPos(t, s, map[string]int{"fenrir": 6})
	s = race(t, []int{1}, at{"fenrir", 3}, at{plain2, 9})
	ev := decide(t, s, DecideStrain, true, "")
	if !s.runner("fenrir").Out || count(ev, EvFerried, "fenrir") != 1 || s.Active().RacerID != plain2 {
		t.Fatalf("the chain holds: %+v", ev)
	}
	// Without straining, a 1 is just a 1.
	s = race(t, []int{1}, at{"fenrir", 3}, at{plain2, 9})
	decide(t, s, DecideStrain, false, "")
	roll(t, s)
	wantPos(t, s, map[string]int{"fenrir": 4})
	// Skuld can make the chain hold.
	s = race(t, []int{6, 1}, at{"fenrir", 3}, at{"skuld", 9})
	decide(t, s, DecideStrain, true, "")
	decide(t, s, DecideCarve, true, "")
	if !s.runner("fenrir").Out {
		t.Fatal("the second roll counts")
	}
}

func placing(t *testing.T, s *State, racer string) Placing {
	t.Helper()
	if len(s.Results) == 0 {
		t.Fatal("the race isn't over")
	}
	for _, p := range s.Results[0].Placings {
		if p.RacerID == racer {
			return p
		}
	}
	t.Fatalf("no %s", racer)
	return Placing{}
}

func TestVidar(t *testing.T) {
	last := func(s *State) { s.Race.Finished = 1 }
	for _, tc := range []struct{ vidar, other, want int }{{12, 11, 3}, {12, 12, 3}, {12, 13, 0}} {
		s := raceOn(t, "meadow-run", []int{3}, last, at{plain2, 28}, at{"vidar", tc.vidar}, at{"hermes", tc.other})
		roll(t, s)
		if p := placing(t, s, "vidar"); p.Coins != tc.want {
			t.Errorf("%+v: %+v", tc, p)
		}
	}
	// He takes a prize like anyone else, and then doesn't get this one.
	s := raceOn(t, "meadow-run", []int{3}, last, at{"vidar", 28}, at{plain2, 1})
	roll(t, s)
	if p := placing(t, s, "vidar"); p.Coins != 0 || p.Place != 2 && p.Place != 1 {
		t.Errorf("%+v", p)
	}
}

func TestNjord(t *testing.T) {
	s := race(t, nil, at{"njord", 4}, at{plain2, 9}, at{"hermes", 7}, at{"horseman", 0})
	decide(t, s, DecideWind, true, "")
	// Hermes can't be moved back, and nobody is behind the start.
	wantPos(t, s, map[string]int{plain2: 8, "hermes": 7, "horseman": 0, "njord": 4})
	s = race(t, nil, at{"njord", 4}, at{plain2, 9}, at{"hermes", 7}, at{"barong", 12})
	decide(t, s, DecideWind, false, "")
	wantPos(t, s, map[string]int{plain2: 10, "hermes": 8, "barong": 12})
	// It can carry a racer over the finish.
	s = race(t, nil, at{"njord", 4}, at{plain2, 29}, at{"hermes", 7})
	decide(t, s, DecideWind, false, "")
	if s.runner(plain2).Place != 1 {
		t.Fatal("29 and 1 is the finish")
	}
}

func TestRatatoskr(t *testing.T) {
	s := race(t, []int{4, 4, 4}, at{"ratatoskr", 1}, at{plain2, 12}, at{"hermes", 14})
	roll(t, s)
	if n := s.runner("ratatoskr").Tokens; n != 4 {
		t.Fatalf("his number is %d", n)
	}
	roll(t, s)
	wantPos(t, s, map[string]int{"ratatoskr": 12, plain2: 9}) // swapped to 5, then 4
	roll(t, s)
	noPrompt(t, s) // Hermes can't be moved back
	// Not for another number, nor for a racer behind him.
	for _, tc := range []struct{ die, pos int }{{3, 12}, {4, 2}} {
		s = race(t, []int{4, tc.die}, at{"ratatoskr", 1}, at{plain2, tc.pos})
		roll(t, s)
		roll(t, s)
		noPrompt(t, s)
	}
	// Swapped onto Kumbakarna's space: nobody stays there.
	s = race(t, []int{4, 4}, at{"ratatoskr", 1}, at{"kumbakarna", 12})
	roll(t, s)
	roll(t, s)
	wantPos(t, s, map[string]int{"ratatoskr": 12, "kumbakarna": 9})
}

func TestEinherji(t *testing.T) {
	s := race(t, []int{3, 1, 2, 1}, at{"einherji", 3}, at{plain, 6})
	ev := roll(t, s)
	wantTripped(t, s, true, "einherji")
	wantTripped(t, s, false, plain)
	if s.runner("einherji").Tokens != 2 || count(ev, EvTripped, "einherji") != 1 {
		t.Fatalf("%+v", ev)
	}
	ev = roll(t, s) // the Einherji skips a turn, so the other goes again
	if i := slices.IndexFunc(ev, func(e Event) bool { return e.Type == EvSkipped }); i < 0 || ev[i].Value != 2 || s.runner("einherji").Rising {
		t.Fatalf("he should rise with +2: %+v", ev)
	}
	roll(t, s)
	roll(t, s) // 1 and 2 more
	wantPos(t, s, map[string]int{"einherji": 9, plain: 9})
	if s.runner("einherji").Tokens != 4 {
		t.Fatal("they met again")
	}
	// Whoever comes to him fights as well, but not on the start.
	s = race(t, []int{3}, at{plain, 3}, at{"einherji", 6})
	if ev := roll(t, s); count(ev, EvTripped, "einherji") != 1 || s.runner("einherji").Tokens != 2 {
		t.Fatalf("%+v", ev)
	}
	s = race(t, []int{3}, at{"einherji", 0}, at{plain2, 0})
	wantTripped(t, s, false, "einherji")
	// A tile counts, and Medusa.
	s = race(t, nil, at{"medusa", 4}, at{"einherji", 5})
	decide(t, s, DecideStone, true, "einherji")
	if s.runner("einherji").Tokens != 2 {
		t.Fatal("whatever the cause")
	}
}

func TestSurtr(t *testing.T) {
	burning := func(s *State) { s.runner("surtr").Tokens = 4 }
	s := raceOn(t, "meadow-run", nil, burning, at{"medusa", 4}, at{plain2, 5}, at{"surtr", 9})
	ev := decide(t, s, DecideStone, true, plain2)
	if p := placing(t, s, "surtr"); p.Coins != 3 || p.Place != 0 || count(ev, EvRaceEnded, "") != 1 {
		t.Fatalf("%+v %+v", p, ev)
	}
	// His own trips count, and a racer that is down already doesn't trip again.
	s = raceOn(t, "meadow-run", nil, func(s *State) { s.runner("surtr").Tokens = 3 }, at{"medusa", 4}, at{"surtr", 5})
	decide(t, s, DecideStone, true, "surtr")
	if s.Phase != PhaseRacing || s.runner("surtr").Tokens != 4 {
		t.Fatalf("%+v", s.Race)
	}
	// Cursed he counts on, and burns the world when the curse is over.
	s = raceOn(t, "meadow-run", nil, func(s *State) { s.runner("surtr").Tokens, s.runner("surtr").Cursed = 5, true }, at{"cassandra", 4}, at{"surtr", 9})
	if placing(t, s, "surtr").Coins != 3 {
		t.Fatal("no fire")
	}
}

func TestValkyrie(t *testing.T) {
	s := race(t, []int{3, 3}, at{plain2, 28}, at{"valkyrie", 28}, at{"hermes", 0})
	roll(t, s)
	if s.runner("valkyrie").Coins != 1 {
		t.Fatal("another racer is 1st")
	}
	roll(t, s)
	first, second := placing(t, s, plain2), placing(t, s, "valkyrie")
	if first.Place != 1 || first.Points != 1 || second.Place != 2 || second.Points != 3 || second.Coins != 1 {
		t.Fatalf("%+v %+v", first, second)
	}
	s = race(t, []int{3}, at{"valkyrie", 28}, at{plain2, 0})
	ev := roll(t, s)
	if s.runner("valkyrie").Coins != 0 {
		t.Fatal("she came 1st herself")
	}
	if i := slices.IndexFunc(ev, func(e Event) bool { return e.Type == EvFinished }); ev[i].Points != 1 {
		t.Fatalf("%+v", ev[i])
	}
}

func TestAndvari(t *testing.T) {
	s := race(t, []int{1, 4, 3}, at{"andvari", 0}, at{plain, 0}, at{"hermes", 0})
	s.runner("andvari").Ring = true
	ev := roll(t, s)
	wantPos(t, s, map[string]int{"andvari": 3})
	if count(ev, EvAbility, "andvari") != 1 {
		t.Fatalf("%+v", ev)
	}
	roll(t, s)
	ev = roll(t, s)
	if i := slices.IndexFunc(ev, func(e Event) bool { return e.Type == EvAbility && e.RacerID == "andvari" }); i < 0 || ev[i].Source != "andvari" || ev[i].Target != "hermes" {
		t.Fatalf("the ring should go from Andvari to Hermes: %+v", ev)
	}
	if s.runner("andvari").Ring || !s.runner("hermes").Ring {
		t.Fatal("Hermes landed on the bearer")
	}
	// The bearer ends its move on another racer: it keeps the ring.
	bear := func(id string) func(*State) { return func(s *State) { s.runner(id).Ring = true } }
	s = raceOn(t, "meadow-run", []int{1}, bear(plain2), at{plain2, 1}, at{"andvari", 4})
	roll(t, s)
	wantPos(t, s, map[string]int{plain2: 4})
	if !s.runner(plain2).Ring {
		t.Fatal("only who comes to the bearer takes it")
	}
	// Whoever bears it at the end loses a point, but nobody goes below 0.
	s = raceOn(t, "meadow-run", []int{3}, func(s *State) { bear(plain2)(s); s.Race.Finished = 1 }, at{plain2, 28}, at{"andvari", 4})
	roll(t, s)
	if p := placing(t, s, plain2); p.Points != 1 || p.Coins != -1 || s.Players[0].Score != 0 {
		t.Fatalf("%+v", p)
	}
	s = raceOn(t, "meadow-run", []int{3}, func(s *State) { bear("andvari")(s); s.Race.Finished = 1 }, at{plain2, 28}, at{"andvari", 4})
	roll(t, s)
	if p := placing(t, s, "andvari"); p.Coins != 0 {
		t.Fatalf("nothing to lose: %+v", p)
	}
	// It goes back to him when its bearer leaves the race.
	s = raceOn(t, "meadow-run", []int{3}, bear(plain2), at{"charon", 4}, at{plain2, 5}, at{"andvari", 2})
	roll(t, s)
	if !s.runner("andvari").Ring || s.runner(plain2).Ring {
		t.Fatal("the ring is gone")
	}
}

func TestSleipnir(t *testing.T) {
	for die, want := range map[int]int{3: 4, 4: 9, 6: 7} {
		s := race(t, []int{die}, at{"sleipnir", 1}, at{plain, 0})
		roll(t, s)
		wantPos(t, s, map[string]int{"sleipnir": want})
	}
}

func TestJormungandr(t *testing.T) {
	for _, tc := range []struct {
		racer          string
		from, die, pos int
	}{
		{plain, 2, 3, 4}, {plain, 2, 4, 6}, {plain, 2, 1, 3}, // stopped, past, not there yet
		{plain, 4, 3, 4}, {plain, 4, 4, 8}, {plain, 5, 1, 6}, // held, off, ahead of him
		{"hermes", 2, 3, 5}, {"tortoise", 2, 0, 4}, {"tortoise", 4, 0, 4}, {"hare", 2, 2, 4},
	} {
		s := race(t, []int{tc.die}, at{tc.racer, tc.from}, at{"jormungandr", 4}, at{"medusa", 0})
		roll(t, s)
		if got := s.runner(tc.racer).Pos; got != tc.pos {
			t.Errorf("%+v: on %d", tc, got)
		}
	}
	// Nobody is held on the start.
	s := race(t, []int{2}, at{plain2, 0}, at{"jormungandr", 0})
	roll(t, s)
	wantPos(t, s, map[string]int{plain2: 2})
}

func TestHel(t *testing.T) {
	s := race(t, nil, at{"medusa", 4}, at{plain2, 5}, at{"hel", 8})
	ev := decide(t, s, DecideStone, true, plain2)
	wantPos(t, s, map[string]int{"hel": 11})
	if count(ev, EvAbility, "hel") != 1 {
		t.Fatalf("%+v", ev)
	}
	// Not for her own trip, nor while she is down.
	s = race(t, nil, at{"medusa", 4}, at{"hel", 5})
	decide(t, s, DecideStone, true, "hel")
	wantPos(t, s, map[string]int{"hel": 5})
	s = raceOn(t, "meadow-run", nil, func(s *State) { s.runner("hel").Tripped = true }, at{"medusa", 4}, at{plain2, 5}, at{"hel", 8})
	decide(t, s, DecideStone, true, plain2)
	wantPos(t, s, map[string]int{"hel": 8})
	// Once for each: Arjuna's volley.
	s = race(t, nil, at{"arjuna", 1}, at{plain2, 3}, at{plain, 4}, at{"hel", 11})
	decide(t, s, DecideVolley, true, "")
	wantPos(t, s, map[string]int{"hel": 17})
}
