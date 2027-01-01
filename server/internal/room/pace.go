package room

import (
	"time"

	"github.com/mythmarathon/content"
	"github.com/mythmarathon/server/internal/engine"
)

// Clients play events back one at a time: a card going to whoever drafted
// it, a die, a token walking space by space, a racer's ability with its
// text. Everyone's clock, and the bots, wait for that. Otherwise a table of
// bots would run far ahead of what people see.

// showTime is about how long clients take to show these events, with step
// being the time a token takes per space. It follows pause() in
// web/src/lib/usePlayback.ts.
func showTime(events []engine.Event, step time.Duration) time.Duration {
	var d time.Duration
	for _, e := range events {
		switch e.Type {
		case engine.EvMoved:
			n := time.Duration(max(e.To-e.From, e.From-e.To) - e.Skip)
			switch {
			case e.Tile == content.TileBoot: // it whirls through the sky, and on the ground
				d += step * 56 / 10
			case e.Leap && e.Ability == "davyjones" && e.RacerID != "davyjones": // into the ground, and up at the start
				d += step * 3
			case e.Leap && e.Ability == "davyjones": // he came up along with it
			case e.Ability == "remora": // she came along with the racer she rides on
			case e.Leap:
				d += step * 17 / 10
			case e.Tile != "" || e.Ability != "" && e.To < e.From: // it slides
				d += step + step*3/10*n
			default:
				d += max(step*13/10, step*n+step*9/10)
			}
		case engine.EvSwapped:
			d += step * 19 / 10
		case engine.EvFerried:
			d += step * 4              // its soul floats away
			if e.Ability == "fenrir" { // his chains come down one after the other
				d += step * 4 / 10
			}
		case engine.EvFinished: // its trophy or medal flies to the player
			d += step * 4
		case engine.EvRolled:
			d += step * 24 / 10
		case engine.EvAbility:
			switch {
			case engine.OncePerRace(e.RacerID):
				d += step * 55 / 10
			case e.RacerID == "surtr": // the board burns while he laughs
				d += step * 10
			case e.RacerID == "jormungandr": // he closes his circle
				d += step * 44 / 10
			default:
				d += step * 3
			}
			if losesPoints(e) { // everyone sees them go
				d += step * 36 / 10
			}
		case engine.EvBlocked, engine.EvGate:
			d += step * 3
		case engine.EvSlept:
			d += step * 3
		case engine.EvSkipped:
			if e.Ability == "hare" {
				d += step * 3
			} else if e.Value > 0 { // an Einherji rises, stronger
				d += step * 44 / 10
			} else {
				d += step
			}
		case engine.EvTile, engine.EvTripped:
			switch e.Tile {
			case content.TileLaurel:
				d += step * 3
			case content.TileBoot: // the giant's leg comes down
				d += step * 26 / 10
			default:
				d += step * 18 / 10
			}
		case engine.EvDrafted:
			d += step * 22 / 10
		case engine.EvFlipped:
			d += step * 6 / 10
		case engine.EvPickStarted, engine.EvStartRolled:
			d += step * 5
		case engine.EvRevealed:
			d += step * 6
		case engine.EvRaceStarted, engine.EvLights:
			d += step * 2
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

// losesPoints: an ability takes points from a player. As lossOf in web/src/lib/effects.ts.
func losesPoints(e engine.Event) bool {
	switch e.RacerID {
	case "davyjones", "tuyul":
		return e.Value > 0
	case "andvari":
		return e.Value < 0
	}
	return false
}
