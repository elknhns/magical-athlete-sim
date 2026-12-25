package room

import (
	"time"

	"github.com/mythmarathon/server/internal/engine"
)

// Clients play events back one at a time: a card going to whoever drafted
// it, a die, a token walking space by space. Everyone's clock, and the bots, wait for that.
// Otherwise a table of bots would run far ahead of what people see.

// showTime is about how long clients take to show these events, with step
// being the time a token takes per space. It follows pause() in
// web/src/lib/usePlayback.ts.
func showTime(events []engine.Event, step time.Duration) time.Duration {
	var d time.Duration
	for _, e := range events {
		switch e.Type {
		case engine.EvMoved:
			if n := max(e.To-e.From, e.From-e.To); !e.Leap {
				d += max(step*13/10, step*time.Duration(n)+step*3/10)
				continue
			}
			d += step * 17 / 10
		case engine.EvSwapped:
			d += step * 19 / 10
		case engine.EvFinished, engine.EvFerried:
			d += step * 14 / 10
		case engine.EvRolled, engine.EvAbility, engine.EvBlocked, engine.EvTile, engine.EvTripped, engine.EvSkipped:
			d += step
		case engine.EvDrafted:
			d += step * 22 / 10
		case engine.EvFlipped:
			d += step * 6 / 10
		}
	}
	return d
}

// showLocked adds events to what clients still have to play back.
func (r *Room) showLocked(events []engine.Event) {
	now := time.Now()
	if r.shownAt.Before(now) {
		r.shownAt = now
	}
	r.shownAt = r.shownAt.Add(showTime(events, r.cfg.StepTime))
}

// untilShownLocked is how long clients are still busy playing events back.
func (r *Room) untilShownLocked() time.Duration {
	return max(0, time.Until(r.shownAt))
}
