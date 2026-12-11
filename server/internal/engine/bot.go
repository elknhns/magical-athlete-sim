package engine

import (
	"encoding/json"
	"slices"
)

// Bot play: simple, sensible rules, not a search. Bots use the match's own
// seeded RNG, so a game with bots is as replayable as any other.

// botRank is how much a bot wants each racer in the draft (higher first).
// Rough strength from playtesting; ties are broken at random.
var botRank = map[string]int{
	"wukong":     9,
	"hare":       8,
	"dracula":    8,
	"robin":      7,
	"leprechaun": 7,
	"tortoise":   6,
	"babayaga":   6,
	"kraken":     5,
	"cyclops":    5,
	"horseman":   4,
	"medusa":     4,
	"piper":      3,
}

// BotAct makes one move for playerID, if the game is waiting on them.
func (s *State) BotAct(playerID string) ([]Event, error) {
	switch s.Phase {
	case PhaseDraft:
		if s.Drafter() != playerID {
			return nil, ErrNotYourTurn
		}
		return s.DraftPick(playerID, s.botFavourite(s.Draft.Pool, 2))

	case PhaseSecretPick:
		p := s.player(playerID)
		if p == nil || !slices.Contains(s.WaitingOn(), playerID) {
			return nil, ErrNotYourTurn
		}
		// Any order is fine: every racer races once. Keep it unpredictable.
		return s.SecretPick(playerID, s.randomOf(p.unused()))

	case PhaseRacing:
		a := s.Active()
		if a == nil || a.PlayerID != playerID {
			return nil, ErrNotYourTurn
		}
		d := s.Race.Decision
		if d == nil {
			return s.Roll(playerID)
		}
		switch d.Kind {
		case DecideReroll:
			// A reroll averages 3.5, so it's worth it on a 1-3.
			return s.Decide(playerID, d.Roll <= 3, "")
		case DecideDouble:
			// Once per race: save it for a big roll, or to finish.
			finishes := a.Pos+d.Roll*2 >= s.Config.TrackLength
			return s.Decide(playerID, d.Roll >= 4 || finishes, "")
		case DecideLure:
			if t := s.botLureTarget(); t != "" {
				return s.Decide(playerID, true, t)
			}
			return s.Decide(playerID, false, "")
		}
	}
	return nil, ErrWrongPhase
}

// botFavourite picks at random among the top n racers of ids by botRank.
func (s *State) botFavourite(ids []string, n int) string {
	ranked := slices.Clone(ids)
	slices.SortStableFunc(ranked, func(a, b string) int { return botRank[b] - botRank[a] })
	best := []string{}
	for _, id := range ranked {
		if len(best) < n || botRank[id] == botRank[best[len(best)-1]] {
			best = append(best, id)
		}
	}
	return s.randomOf(best)
}

// botLureTarget returns the racer worth luring, or "". Luring pulls a
// racer forward, so it only pays when the landing hurts them (a trip or a
// drag back) and leaves them no better off. Each option is tried on a copy
// of the game; luring rolls no dice, so the copy shows exactly what happens.
func (s *State) botLureTarget() string {
	d := s.Race.Decision
	best, bestGain := "", 0
	for _, id := range d.Targets {
		before := s.runner(id)
		sim, err := s.clone()
		if err != nil {
			return ""
		}
		sim.decide(true, id)
		after := sim.runner(id)
		gain := before.Pos - after.Pos // how far the lure set them back
		if after.Tripped && !before.Tripped {
			gain += 3 // a lost turn is worth about a roll
		}
		if after.Pos > before.Pos && !after.Tripped {
			continue // only helped them
		}
		if gain > bestGain {
			best, bestGain = id, gain
		}
	}
	return best
}

func (s *State) clone() (*State, error) {
	b, err := json.Marshal(s)
	if err != nil {
		return nil, err
	}
	var c State
	return &c, json.Unmarshal(b, &c)
}
