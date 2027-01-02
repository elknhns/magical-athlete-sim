package engine

import (
	"testing"

	"github.com/mythmarathon/content"
)

func TestDealtRacersAreAllDifferent(t *testing.T) {
	set := DefaultSettings()
	set.Dealt, set.Packs = true, content.Expansions
	for seed := range uint64(50) {
		s, events, err := NewMatch(ids(MaxPlayers), seed, DefaultConfig(), set)
		if err != nil {
			t.Fatal(err)
		}
		if s.Phase != PhaseSecretPick || s.Race.Number != 1 || events[0].Type != EvHandedOut || events[1].Type != EvPickStarted {
			t.Fatalf("phase %s, events %+v", s.Phase, events)
		}
		teams := [][]string{}
		for _, p := range s.Players {
			teams = append(teams, p.Racers)
		}
		if err := CheckTeams(teams); err != nil {
			t.Fatalf("seed %d: %v", seed, teams)
		}
	}
}

func TestDealtRacersComeFromTheChosenPacks(t *testing.T) {
	set := DefaultSettings()
	set.Dealt = true
	s, _, _ := NewMatch(ids(MaxPlayers), 7, DefaultConfig(), set)
	for _, p := range s.Players {
		for _, id := range p.Racers {
			if r, _ := content.RacerByID(id); r.Pack != content.PackBase {
				t.Errorf("%s is from %s", id, r.Pack)
			}
		}
	}
	for s.Phase != PhaseMatchEnd { // and it plays out
		step(t, s)
	}
}
