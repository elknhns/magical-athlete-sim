package engine

import (
	"math"
	"os"
	"reflect"
	"runtime"
	"sync"
	"testing"
	"time"
)

// Plays whole matches twice with the same start: once with a thinking bot in
// seat A, and once without.
//
//	THINK=400 go test ./internal/engine -run TestThinkingPays -v
func TestThinkingPays(t *testing.T) {
	n := 60
	if v := os.Getenv("THINK"); v != "" {
		n = 0
		for _, c := range v {
			n = n*10 + int(c-'0')
		}
	}
	type tally struct{ asked, other, used int }
	var mu sync.Mutex
	kinds := map[DecisionKind]*tally{}
	var gains []float64
	wins := [2]float64{}
	var took time.Duration
	thoughts := 0
	play := func(seed uint64, thinks bool) *State {
		s, _, err := NewMatch(ids(4), seed, DefaultConfig(), everything)
		if err != nil {
			t.Error(err)
			return nil
		}
		for guard := 0; s.Phase != PhaseMatchEnd && guard < 20000; guard++ {
			switch {
			case s.Phase == PhaseRaceEnd:
				_, err = s.NextRace()
			case s.Phase == PhaseDraft:
				_, err = s.AutoDraft()
			case thinks && s.Race.Decision != nil && s.Race.Decision.PlayerID == "A":
				d := s.Race.Decision
				use, target := s.botAnswer(d)
				from := time.Now()
				a := s.think(d)
				mu.Lock()
				took += time.Since(from)
				thoughts++
				k := kinds[d.Kind]
				if k == nil {
					k = &tally{}
					kinds[d.Kind] = k
				}
				k.asked++
				if a.Use {
					k.used++
				}
				if a.Use != use || a.Use && d.Choose && a.Target != target {
					k.other++
				}
				mu.Unlock()
				_, err = s.Decide("A", a.Use, a.Target, 0)
			default:
				_, err = s.BotAct(s.WaitingOn()[0])
			}
			if err != nil {
				t.Error(err)
				return nil
			}
		}
		return s
	}
	lead := func(s *State) float64 {
		x := 0.0
		for _, p := range s.Players {
			x -= float64(p.Score) / 3
		}
		return x + float64(s.Players[0].Score)*4/3
	}
	won := func(s *State) float64 {
		for _, w := range s.Winners {
			if w == "A" {
				return 1 / float64(len(s.Winners))
			}
		}
		return 0
	}
	var wg sync.WaitGroup
	slots := make(chan struct{}, max(1, runtime.NumCPU()-2))
	for seed := range uint64(n) {
		wg.Add(1)
		slots <- struct{}{}
		go func() {
			defer func() { <-slots; wg.Done() }()
			a, b := play(seed, true), play(seed, false)
			if a == nil || b == nil {
				return
			}
			mu.Lock()
			defer mu.Unlock()
			gains = append(gains, lead(a)-lead(b))
			wins[0] += won(a)
			wins[1] += won(b)
		}()
	}
	wg.Wait()
	mean, spread := compare(gains, make([]float64, len(gains)))
	t.Logf("%d matches: %+.2f points a match (± %.2f), wins %.1f%% against %.1f%%; %v a thought", n, mean, spread, 100*wins[0]/float64(n), 100*wins[1]/float64(n), took/time.Duration(max(1, thoughts)))
	for k, x := range kinds {
		t.Logf("%-8s asked %4d, used %3.0f%%, not by the rule of thumb %3.0f%%", k, x.asked, 100*float64(x.used)/float64(x.asked), 100*float64(x.other)/float64(x.asked))
	}
	if math.IsNaN(mean) || mean < -2*spread {
		t.Errorf("thinking makes bots worse")
	}
}

func TestThinkingLeavesTheMatchAlone(t *testing.T) {
	s := race(t, nil, at{"medusa", 5}, at{plain, 6}, at{plain2, 7})
	before := s.copy()
	s.think(s.Race.Decision)
	if !reflect.DeepEqual(before, s) {
		t.Fatalf("\n%+v\n%+v", before, s)
	}
}

func TestBotWeighsItsAnswers(t *testing.T) {
	wind := func(others int) int {
		s := raceOn(t, "serpent-path", nil, nil, at{"njord", 20}, at{plain, others}, at{plain2, others})
		if _, err := s.BotThink("A"); err != nil {
			t.Fatal(err)
		}
		return pos(s, plain)
	}
	// The space ahead has a trip tile, so Njord blows them onto it.
	if p := wind(24); p != 25 {
		t.Errorf("from 24 to %d", p)
	}
	// There is nothing there, so he blows them back.
	if p := wind(23); p != 22 {
		t.Errorf("from 23 to %d", p)
	}
	// A prompt is only for its own player.
	s := race(t, nil, at{"njord", 4}, at{plain, 9})
	if _, err := s.BotThink("B"); err != ErrNotYourTurn {
		t.Errorf("got %v", err)
	}
}
