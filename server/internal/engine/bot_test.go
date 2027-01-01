package engine

import (
	"cmp"
	"os"
	"slices"
	"testing"

	"github.com/mythmarathon/content"
)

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
		s, _, err := NewMatch(ids(n), seed, DefaultConfig(), everything)
		if err != nil {
			t.Fatal(err)
		}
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
	pool := slices.Clone(s.Draft.Pool)
	ev := botAct(t, s)
	got := botRank[ev[0].RacerID]
	better := 0
	for _, id := range pool { // it can only pick from the cards on the table
		if botRank[id] > got {
			better++
		}
	}
	if better > 1 {
		t.Fatalf("first bot pick %s, but %d racers are better", ev[0].RacerID, better)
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

func TestBotAnswers(t *testing.T) {
	// Moon Cow saves her one leap for a big gap.
	s := race(t, nil, at{"mooncow", 0}, at{plain, 4})
	if ev := botAct(t, s); fired(ev, "mooncow") {
		t.Fatal("4 spaces is barely more than a roll")
	}
	s = race(t, nil, at{"mooncow", 0}, at{plain, 12})
	if ev := botAct(t, s); !fired(ev, "mooncow") {
		t.Fatal("12 spaces is worth the leap")
	}
	// Medusa goes for the racer in front.
	s = race(t, nil, at{"medusa", 5}, at{plain, 6}, at{plain2, 7})
	botAct(t, s)
	wantTripped(t, s, true, plain2)
	// Echo answers out of turn, and only takes a decent roll.
	s = race(t, []int{5}, at{plain, 0}, at{"echo", 3})
	botAct(t, s)
	if _, err := s.BotAct("A"); err != ErrNotYourTurn {
		t.Fatalf("the active player isn't being asked: %v", err)
	}
	botAct(t, s)
	wantPos(t, s, map[string]int{"echo": 8})
}

// How well each racer does when bots draft at random. Run it after changing
// a rule, and copy the ranks to botRank:
//
//	STRENGTH=1 go test ./internal/engine -run TestRacerStrength -v
func TestRacerStrength(t *testing.T) {
	if os.Getenv("STRENGTH") == "" {
		t.Skip("set STRENGTH=1 to measure")
	}
	starts, points := map[string]int{}, map[string]int{}
	for seed := range uint64(12000) {
		s, _, err := NewMatch(ids(3+int(seed%3)), seed, DefaultConfig(), everything)
		if err != nil {
			t.Fatal(err)
		}
		for guard := 0; s.Phase != PhaseMatchEnd; guard++ {
			if guard > 20000 {
				t.Fatalf("seed %d: bots never finished: %+v", seed, s.Race)
			}
			switch s.Phase {
			case PhaseRaceEnd:
				_, err = s.NextRace()
			case PhaseDraft:
				_, err = s.AutoDraft()
			default:
				botAct(t, s)
			}
			if err != nil {
				t.Fatal(err)
			}
		}
		for _, r := range s.Results {
			for _, p := range r.Placings {
				starts[p.RacerID]++
				points[p.RacerID] += p.Points + p.Laurels + p.Coins
			}
		}
	}
	avg := func(id string) float64 { return float64(points[id]) / float64(starts[id]) }
	racers := slices.Clone(Roster)
	slices.SortFunc(racers, func(a, b content.Racer) int { return cmp.Compare(avg(b.ID), avg(a.ID)) })
	for _, r := range racers {
		t.Logf("%-11s %.2f points a race", r.ID, avg(r.ID))
	}
}
