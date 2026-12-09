package engine

import (
	"encoding/json"
	"reflect"
	"testing"
)

func ids(n int) []string {
	out := make([]string, n)
	for i := range out {
		out[i] = string(rune('A' + i))
	}
	return out
}

// playOut rolls for whoever is active (and advances races) until the match ends.
func playOut(t *testing.T, s *State) []Event {
	t.Helper()
	var all []Event
	for guard := 0; s.Phase != PhaseMatchEnd; guard++ {
		if guard > 10000 {
			t.Fatal("match never ended")
		}
		var ev []Event
		var err error
		if s.Phase == PhaseRaceEnd {
			ev, err = s.NextRace()
		} else {
			ev, err = s.Roll(s.Active().PlayerID)
		}
		if err != nil {
			t.Fatal(err)
		}
		all = append(all, ev...)
	}
	return all
}

func TestDealIsUniqueAndSizedByPlayerCount(t *testing.T) {
	for n, want := range map[int]int{2: 4, 3: 4, 4: 3, 5: 2} {
		s, _, err := NewMatch(ids(n), 7, DefaultConfig())
		if err != nil {
			t.Fatal(err)
		}
		if s.TotalRaces != want {
			t.Errorf("%d players: %d races, want %d", n, s.TotalRaces, want)
		}
		seen := map[string]bool{}
		for _, p := range s.Players {
			if len(p.Racers) != want {
				t.Errorf("%d players: player has %d racers, want %d", n, len(p.Racers), want)
			}
			for _, r := range p.Racers {
				if _, ok := Racer(r); !ok || seen[r] {
					t.Errorf("bad or duplicate racer %q", r)
				}
				seen[r] = true
			}
		}
	}
	for _, n := range []int{0, 1, 6} {
		if _, _, err := NewMatch(ids(n), 1, DefaultConfig()); err != ErrPlayerCount {
			t.Errorf("%d players: got %v", n, err)
		}
	}
}

func TestSameSeedSameMatch(t *testing.T) {
	a, _, _ := NewMatch(ids(3), 42, DefaultConfig())
	b, _, _ := NewMatch(ids(3), 42, DefaultConfig())
	ea, eb := playOut(t, a), playOut(t, b)
	if !reflect.DeepEqual(ea, eb) || !reflect.DeepEqual(a, b) {
		t.Fatal("same seed must give the same match")
	}
	c, _, _ := NewMatch(ids(3), 43, DefaultConfig())
	if reflect.DeepEqual(ea, playOut(t, c)) {
		t.Fatal("different seeds should differ")
	}
}

func TestStateSurvivesJSONRoundTrip(t *testing.T) {
	s, _, _ := NewMatch(ids(2), 9, DefaultConfig())
	for range 5 {
		s.Roll(s.Active().PlayerID)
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

func TestOnlyActivePlayerRolls(t *testing.T) {
	s, _, _ := NewMatch(ids(2), 1, DefaultConfig())
	active := s.Active().PlayerID
	other := "A"
	if active == "A" {
		other = "B"
	}
	if _, err := s.Roll(other); err != ErrNotYourTurn {
		t.Fatalf("got %v", err)
	}
	if _, err := s.NextRace(); err != ErrWrongPhase {
		t.Fatalf("NextRace mid-race: got %v", err)
	}
}

func TestRollMovesAndTurnsRotate(t *testing.T) {
	s, _, _ := NewMatch(ids(3), 5, DefaultConfig())
	first := s.Active().PlayerID
	ev, err := s.Roll(first)
	if err != nil {
		t.Fatal(err)
	}
	roll, moved := ev[0], ev[1]
	if roll.Type != EvRolled || roll.Value < 1 || roll.Value > 6 {
		t.Fatalf("bad roll event %+v", roll)
	}
	if moved.Type != EvMoved || moved.From != 0 || moved.To != roll.Value {
		t.Fatalf("bad move event %+v", moved)
	}
	if s.Active().PlayerID == first {
		t.Fatal("turn should pass to the next racer")
	}
}

func TestFirstMoverRotatesEachRace(t *testing.T) {
	s, _, _ := NewMatch(ids(3), 11, DefaultConfig())
	var firsts []string
	for s.Phase != PhaseMatchEnd {
		if s.Phase == PhaseRaceEnd {
			s.NextRace()
			continue
		}
		if s.Race.Active == 0 && s.Race.Runners[0].Pos == 0 {
			if len(firsts) < s.Race.Number {
				firsts = append(firsts, s.Active().PlayerID)
			}
		}
		s.Roll(s.Active().PlayerID)
	}
	want := []string{"A", "B", "C", "A"}
	if !reflect.DeepEqual(firsts, want) {
		t.Fatalf("first movers %v, want %v", firsts, want)
	}
}

func TestRaceEndsAfterTwoFinishersWithPoints(t *testing.T) {
	cfg := DefaultConfig()
	cfg.TrackLength = 6 // every roll of 6 finishes; races end fast
	s, _, _ := NewMatch(ids(4), 3, cfg)
	for s.Phase == PhaseRacing {
		s.Roll(s.Active().PlayerID)
	}
	res := s.Results[0]
	if res.Placings[0].Place != 1 || res.Placings[0].Points != 3 ||
		res.Placings[1].Place != 2 || res.Placings[1].Points != 1 {
		t.Fatalf("podium wrong: %+v", res.Placings)
	}
	for _, p := range res.Placings[2:] {
		if p.Place != 0 || p.Points != 0 {
			t.Fatalf("non-finishers should score 0: %+v", p)
		}
	}
	if len(res.Placings) != 4 {
		t.Fatal("every runner should be listed")
	}
}

func TestFinishedRacersAreSkipped(t *testing.T) {
	cfg := DefaultConfig()
	cfg.TrackLength = 4
	cfg.FinishersPerRace = 3
	s, _, _ := NewMatch(ids(4), 8, cfg)
	for s.Phase == PhaseRacing {
		a := s.Active()
		if a.Place != 0 {
			t.Fatal("a finished racer got a turn")
		}
		s.Roll(a.PlayerID)
	}
}

func TestFullMatchScoresAndWinner(t *testing.T) {
	s, _, _ := NewMatch(ids(5), 21, DefaultConfig())
	events := playOut(t, s)
	if len(s.Results) != s.TotalRaces {
		t.Fatalf("%d results for %d races", len(s.Results), s.TotalRaces)
	}
	total := 0
	for _, p := range s.Players {
		total += p.Score
	}
	if total != s.TotalRaces*(3+1) {
		t.Fatalf("total points %d, want %d", total, s.TotalRaces*4)
	}
	last := events[len(events)-1]
	if last.Type != EvMatchEnded || len(last.Winners) == 0 || !reflect.DeepEqual(last.Winners, s.Winners) {
		t.Fatalf("bad match end %+v", last)
	}
	// Each player raced each of their racers exactly once, in order.
	for i, res := range s.Results {
		for _, pl := range res.Placings {
			if s.player(pl.PlayerID).Racers[i] != pl.RacerID {
				t.Fatalf("race %d used the wrong racer for %s", i+1, pl.PlayerID)
			}
		}
	}
}

func TestWinnerTiebreaks(t *testing.T) {
	s := &State{Players: []Player{
		{ID: "A", Score: 4, Firsts: 1},
		{ID: "B", Score: 4, Firsts: 0},
		{ID: "C", Score: 2, Firsts: 0},
	}}
	if w := s.winners(); !reflect.DeepEqual(w, []string{"A"}) {
		t.Fatalf("more race wins should break the tie, got %v", w)
	}
	s.Players[1].Firsts = 1
	if w := s.winners(); !reflect.DeepEqual(w, []string{"A", "B"}) {
		t.Fatalf("full tie should be shared, got %v", w)
	}
}
