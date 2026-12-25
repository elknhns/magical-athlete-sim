package engine

import (
	"slices"

	"github.com/mythmarathon/content"
)

// Roster is every racer. What their cards say is in content/racers.json.
// Their rules are in abilities.go, and in turn.go for those that change
// how a racer rolls or walks.
var Roster = content.Racers

// OncePerRace reports whether a racer's ability works only once a race.
func OncePerRace(racerID string) bool {
	r, _ := content.RacerByID(racerID)
	return slices.Contains(r.Families, "once")
}
