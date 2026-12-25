package room

import (
	"testing"
	"time"

	"github.com/mythmarathon/server/internal/engine"
)

func TestShowTime(t *testing.T) {
	step := 500 * time.Millisecond
	roll := engine.Event{Type: engine.EvRolled}
	for name, c := range map[string]struct {
		events []engine.Event
		want   time.Duration
	}{
		"nothing":    {nil, 0},
		"silent":     {[]engine.Event{{Type: engine.EvPicked}}, 0},
		"drafts":     {[]engine.Event{{Type: engine.EvDrafted}, {Type: engine.EvDrafted}, {Type: engine.EvDealt}}, 2200 * time.Millisecond},
		"walk":       {[]engine.Event{roll, {Type: engine.EvMoved, From: 2, To: 8}}, 3650 * time.Millisecond},
		"walk back":  {[]engine.Event{{Type: engine.EvMoved, From: 8, To: 5}}, 1650 * time.Millisecond},
		"short walk": {[]engine.Event{{Type: engine.EvMoved, From: 1, To: 2}}, 650 * time.Millisecond},
		"leap":       {[]engine.Event{{Type: engine.EvMoved, From: 1, To: 20, Leap: true}}, 850 * time.Millisecond},
	} {
		if got := showTime(c.events, step); got != c.want {
			t.Errorf("%s: %v, want %v", name, got, c.want)
		}
	}
}

// The clock starts when the last move has been shown, not when it was made.
func TestClocksWaitForThePlayback(t *testing.T) {
	r := &Room{cfg: Config{StepTime: time.Second}}
	r.showLocked([]engine.Event{{Type: engine.EvRolled}})
	r.showLocked([]engine.Event{{Type: engine.EvRolled}})
	if d := r.untilShownLocked(); d < 1900*time.Millisecond || d > 2*time.Second {
		t.Fatalf("%v left to show, want about 2s", d)
	}
}
