package engine

import "github.com/mythmarathon/content"

// Roster is every racer. What their cards say is in content/racers.json.
// Their rules are in abilities.go, and in turn.go for those that change
// how a racer rolls or walks.
var Roster = content.Racers
