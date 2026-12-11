package engine

import "testing"

func botAct(t *testing.T, s *State) []Event {
	t.Helper()
	ev, err := s.BotAct(s.WaitingOn()[0])
	if err != nil {
		t.Fatal(err)
	}
	return ev
}

func TestBotsPlayWholeMatches(t *testing.T) {
	for seed := range uint64(200) {
		n := 2 + int(seed%4)
		s := newMatch(t, n, seed, DefaultConfig())
		for guard := 0; s.Phase != PhaseMatchEnd; guard++ {
			if guard > 5000 {
				t.Fatalf("seed %d: bots never finished", seed)
			}
			if s.Phase == PhaseRaceEnd {
				if _, err := s.NextRace(); err != nil {
					t.Fatal(err)
				}
				continue
			}
			botAct(t, s)
		}
	}
}

func TestBotOnlyMovesOnItsTurn(t *testing.T) {
	s := newMatch(t, 3, 1, DefaultConfig())
	for _, p := range s.Players {
		if p.ID != s.Drafter() {
			if _, err := s.BotAct(p.ID); err != ErrNotYourTurn {
				t.Fatalf("%s drafted out of turn: %v", p.ID, err)
			}
		}
	}
}

func TestBotDraftsStrongRacersFirst(t *testing.T) {
	s := newMatch(t, 2, 3, DefaultConfig())
	ev := botAct(t, s)
	if got := ev[0].RacerID; got != "wukong" && got != "hare" && got != "dracula" {
		t.Fatalf("first bot pick %s, want one of the top racers", got)
	}
}

func TestBotRerollsOnlyLowRolls(t *testing.T) {
	s := race(t, []int{2, 5}, at{"leprechaun", 0}, at{"medusa", 20})
	botAct(t, s) // rolls 2: prompt
	if ev := botAct(t, s); !fired(ev, "leprechaun") {
		t.Fatal("a 2 should be rerolled")
	}
	wantPos(t, s, map[string]int{"leprechaun": 5})

	s = race(t, []int{5}, at{"leprechaun", 0}, at{"medusa", 20})
	botAct(t, s)
	if ev := botAct(t, s); fired(ev, "leprechaun") {
		t.Fatal("a 5 should be kept")
	}
	wantPos(t, s, map[string]int{"leprechaun": 5})
}

func TestBotSavesTheDoubleForBigRolls(t *testing.T) {
	s := race(t, []int{3}, at{"wukong", 0}, at{"medusa", 20})
	botAct(t, s)
	botAct(t, s)
	wantPos(t, s, map[string]int{"wukong": 3})

	s = race(t, []int{5}, at{"wukong", 0}, at{"medusa", 20})
	botAct(t, s)
	botAct(t, s)
	wantPos(t, s, map[string]int{"wukong": 10})

	// A small roll is still doubled when that finishes the race.
	s = race(t, []int{2}, at{"wukong", 26}, at{"medusa", 0})
	botAct(t, s)
	if ev := botAct(t, s); !fired(ev, "wukong") {
		t.Fatal("double to finish")
	}
}

func TestBotLuresOnlyIntoATrap(t *testing.T) {
	// The Horseman shares the Piper's space: a lured racer trips.
	s := race(t, nil, at{"piper", 5}, at{"babayaga", 3}, at{"horseman", 5})
	ev := botAct(t, s)
	if !fired(ev, "piper") || !s.runner("babayaga").Tripped {
		t.Fatalf("should lure Baba Yaga onto the Horseman: %+v", ev)
	}

	// No trap: luring only helps them.
	s = race(t, nil, at{"piper", 5}, at{"babayaga", 3}, at{"horseman", 9})
	if ev := botAct(t, s); fired(ev, "piper") {
		t.Fatal("pointless lure")
	}
	if s.Race.Decision != nil {
		t.Fatal("the prompt should be answered")
	}
}
