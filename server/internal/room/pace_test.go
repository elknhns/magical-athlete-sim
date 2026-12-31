package room

import (
	"testing"
	"time"

	"github.com/mythmarathon/content"
	"github.com/mythmarathon/server/internal/engine"
)

func TestShowTime(t *testing.T) {
	step := 500 * time.Millisecond
	roll := engine.Event{Type: engine.EvRolled}
	for name, c := range map[string]struct {
		events []engine.Event
		want   time.Duration
	}{
		"nothing":           {nil, 0},
		"silent":            {[]engine.Event{{Type: engine.EvPicked}}, 0},
		"drafts":            {[]engine.Event{{Type: engine.EvDrafted}, {Type: engine.EvDrafted}, {Type: engine.EvDealt}}, 2200 * time.Millisecond},
		"walk":              {[]engine.Event{roll, {Type: engine.EvMoved, From: 2, To: 8}}, 4650 * time.Millisecond},
		"tile":              {[]engine.Event{{Type: engine.EvTile}, {Type: engine.EvMoved, From: 5, To: 8, Tile: "tailwind"}}, 1850 * time.Millisecond},
		"gate":              {[]engine.Event{{Type: engine.EvGate}, {Type: engine.EvMoved, From: 8, To: 15, Skip: 4, High: true}}, 3450 * time.Millisecond},
		"laurel":            {[]engine.Event{{Type: engine.EvTile, Tile: "laurel"}}, 1500 * time.Millisecond},
		"ability":           {[]engine.Event{{Type: engine.EvAbility, RacerID: "medusa"}, {Type: engine.EvTripped}}, 2400 * time.Millisecond},
		"once":              {[]engine.Event{{Type: engine.EvAbility, RacerID: "eris"}}, 2750 * time.Millisecond},
		"ragnarök":          {[]engine.Event{{Type: engine.EvAbility, RacerID: "surtr"}}, 5 * time.Second},
		"serpent":           {[]engine.Event{{Type: engine.EvAbility, RacerID: "jormungandr"}}, 2200 * time.Millisecond},
		"rising":            {[]engine.Event{{Type: engine.EvSkipped}, {Type: engine.EvSkipped, RacerID: "einherji", Value: 2}}, 2700 * time.Millisecond},
		"dragged":           {[]engine.Event{{Type: engine.EvMoved, From: 8, To: 5, Ability: "kraken"}}, 950 * time.Millisecond},
		"davy jones":        {[]engine.Event{{Type: engine.EvMoved, RacerID: "hare", From: 8, Ability: "davyjones", Leap: true}, {Type: engine.EvMoved, RacerID: "davyjones", From: 7, Ability: "davyjones", Leap: true}}, 1500 * time.Millisecond},
		"robbed":            {[]engine.Event{{Type: engine.EvAbility, RacerID: "tuyul", Target: "hare", Value: 1}}, 3300 * time.Millisecond},
		"dragged to a loss": {[]engine.Event{{Type: engine.EvAbility, RacerID: "davyjones", Target: "hare", Value: 2}}, 4550 * time.Millisecond},
		"nothing to lose":   {[]engine.Event{{Type: engine.EvAbility, RacerID: "davyjones", Target: "hare"}}, 2750 * time.Millisecond},
		"the ring's bonus":  {[]engine.Event{{Type: engine.EvAbility, RacerID: "andvari", Target: "hare", Value: 5}}, 1500 * time.Millisecond},
		"the ring's curse":  {[]engine.Event{{Type: engine.EvAbility, RacerID: "andvari", Target: "hare", Value: -1}}, 3300 * time.Millisecond},
		"chained":           {[]engine.Event{{Type: engine.EvFerried, RacerID: "fenrir", Ability: "fenrir"}}, 2200 * time.Millisecond},
		"start":             {[]engine.Event{{Type: engine.EvRevealed}, {Type: engine.EvStartRolled}, {Type: engine.EvRaceStarted}}, 6500 * time.Millisecond},
		"short walk":        {[]engine.Event{{Type: engine.EvMoved, From: 1, To: 2}}, 950 * time.Millisecond},
		"finish":            {[]engine.Event{{Type: engine.EvFinished, Place: 1}}, 2 * time.Second},
		"kick":              {[]engine.Event{{Type: engine.EvTile, Tile: content.TileBoot}, {Type: engine.EvMoved, From: 25, Tile: content.TileBoot, Leap: true}}, 4100 * time.Millisecond},
		"leap":              {[]engine.Event{{Type: engine.EvMoved, From: 1, To: 20, Leap: true}}, 850 * time.Millisecond},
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
	if d := r.untilShownLocked(); d < 4700*time.Millisecond || d > 4800*time.Millisecond {
		t.Fatalf("%v left to show, want about 4.8s", d)
	}
}
