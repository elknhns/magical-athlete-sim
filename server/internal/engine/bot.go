package engine

import (
	"hash/fnv"
	"slices"
	"strconv"

	"github.com/mythmarathon/content"
)

// Bot play by simple, sensible rules. In a room, bots also think their answers
// to prompts through (think.go), with these rules as their idea of how everyone
// plays on. Bots use the match's own
// seeded RNG, so a game with bots is as replayable as any other.

// botRank is how much a bot wants each racer in the draft (higher first).
// Rough strength from having the bots play each other (TestRacerStrength);
// ties are broken at random.
var botRank = map[string]int{
	"icarus":      20,
	"babayaga":    18,
	"hare":        15,
	"malin":       16,
	"leprechaun":  16,
	"charon":      16,
	"eris":        16,
	"phaethon":    15,
	"butoijo":     15,
	"wukong":      15,
	"atalanta":    15,
	"pandora":     14,
	"echo":        18,
	"horseman":    14,
	"sphinx":      14,
	"piper":       13,
	"medusa":      13,
	"morpheus":    13,
	"naga":        13,
	"mooncow":     12,
	"kumbakarna":  12,
	"kuntilanak":  12,
	"robin":       14,
	"ondel":       12,
	"dracula":     12,
	"hermes":      12,
	"gatotkaca":   11,
	"loki":        11,
	"jonggrang":   11,
	"cassandra":   10,
	"kidul":       10,
	"achilles":    10,
	"cyclops":     10,
	"kraken":      12,
	"kancil":      11,
	"tortoise":    11,
	"arjuna":      10,
	"kabayan":     11,
	"quixote":     13,
	"tuyul":       20,
	"sisyphus":    16,
	"pegasus":     13,
	"davyjones":   9,
	"sleipnir":    14,
	"valkyrie":    16,
	"vidar":       16,
	"skuld":       14,
	"fenrir":      15,
	"njord":       17,
	"einherji":    13,
	"surtr":       12,
	"andvari":     11,
	"hel":         13,
	"ratatoskr":   16,
	"jormungandr": 11,
	"cyrano":      12,
	"remora":      14,
	"munchausen":  14,
	"hatter":      10,
	"bunyan":      9,
	"ahab":        13,
	"goldilocks":  15,
	"cinderella":  12,
	"faust":       13,
	"springheel":  15,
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
		// Later races pay more, but always saving the best would give it away.
		return s.SecretPick(playerID, s.randomOf(p.unused()))

	case PhaseRacing:
		if !slices.Contains(s.WaitingOn(), playerID) {
			return nil, ErrNotYourTurn
		}
		if d := s.Race.Decision; d != nil {
			use, target := s.botAnswer(d)
			return s.Decide(playerID, use, target, 0)
		}
		return s.Roll(playerID, 0)
	}
	return nil, ErrWrongPhase
}

// botAnswer answers a prompt by rule of thumb. An average roll is 3.5.
func (s *State) botAnswer(d *Decision) (use bool, target string) {
	me := s.runner(d.RacerID)
	gain := d.To - me.Pos
	switch d.Kind {
	case DecideReroll:
		return d.Roll <= 3, ""
	case DecidePush:
		// Worth it if what the higher numbers add, over all six, beats what the
		// others throw away, with about 4 for the turn he sleeps. Not when he is about to finish.
		win := 0
		for v := d.Last + 1; v <= 6; v++ {
			win += v
		}
		return win > (d.Roll+4)*d.Last && me.Pos+d.Roll < s.Board().Length, ""
	case DecideBat:
		return gain > d.Roll, ""
	case DecideEcho:
		// Moving now costs Echo her own turn, so wait for a decent roll.
		return d.Roll >= 4 || d.To == s.Board().Length, ""
	case DecideLeap:
		// Once per race: save it until it beats two average rolls.
		return gain >= 7, ""
	case DecideJump:
		t := s.furthest(d.Targets)
		return s.runner(t).Pos-me.Pos >= 4, t
	case DecideVolley:
		// Not where the Kraken would drag him straight back: he could shoot
		// there for ever.
		if k := s.owner("kraken", me); k != nil {
			if lands := me.Pos + 2 - k.Pos; lands >= 1 && lands <= 3 {
				return false, ""
			}
		}
		// Now and then he rolls anyway: always the same answer can go round in
		// circles with a traffic light and racers that throw everyone back.
		return len(d.Targets) >= 2 && s.botChance("volley") < 0.85, ""
	case DecideDiscord:
		// Once per race, and it costs her roll: save it for a long way.
		return gain >= 8, ""
	case DecideDrag:
		// The earlier, the less track it costs him.
		return true, s.furthest(d.Targets)
	case DecideStone, DecideCurse, DecideBox:
		return true, s.furthest(d.Targets)
	case DecideSwap:
		return true, d.Targets[0]
	case DecideDice, DecideDawn, DecideThrow:
		return true, ""
	case DecideCarve:
		return d.Roll >= 5, ""
	case DecideStrain:
		// Out in one of six: only worth it to catch up.
		lead := s.leader(me)
		return lead != nil && lead.Pos > me.Pos, ""
	case DecideWind:
		return true, ""
	case DecideDuel:
		return true, ""
	case DecideRide:
		return gain > 0, ""
	case DecideClaim:
		return true, strconv.Itoa(s.botClaim(d.Roll))
	case DecideDoubt:
		return s.botDoubts(d.Roll), ""
	case DecideWhale:
		// The strongest is ahead the most, and worth the hunt.
		return true, slices.MaxFunc(d.Targets, func(a, b string) int { return botRank[a] - botRank[b] })
	case DecidePact:
		return true, ""
	case DecideRoad:
		return s.botRoad(me, d), ""
	}
	return false, ""
}

// botChance is a number from 0 up to 1 that only depends on the state of the
// dice and on salt. Drawing from the dice themselves would tell what they will show.
func (s *State) botChance(salt string) float64 {
	h := fnv.New64a()
	h.Write(s.RNG)
	h.Write([]byte(salt))
	return float64(h.Sum64()%10000) / 10000
}

// botClaim: Munchausen lies about 2 in 5 of his low rolls. A doubt costs a liar
// what he claimed and gives an honest one 2 more, so with more lies it would pay
// to doubt him always, and with fewer never.
func (s *State) botClaim(roll int) int {
	if roll <= 3 && s.botChance("lie") < 0.4 {
		return roll + 3
	}
	return roll
}

func (s *State) botDoubts(claim int) bool { return claim >= 4 && s.botChance("doubt") < 0.5 }

// farBehind is how many spaces behind the leader a bot stops racing for a
// place, and goes for the laurels instead.
const farBehind = 6

// botRoad: a bot takes the high road, which is shorter, unless it would end up
// on its pitfall or is so far behind that it goes for the points on the low one.
func (s *State) botRoad(me *Runner, d *Decision) bool {
	if up := s.Board().At(d.ToHigh, true); up != nil && up.Tile != nil && up.Tile.Kind == content.TilePitfall {
		return false
	}
	lead := s.leader(me)
	return lead == nil || lead.Pos-me.Pos < farBehind
}

func (s *State) furthest(ids []string) string {
	return slices.MaxFunc(ids, func(a, b string) int { return s.runner(a).Pos - s.runner(b).Pos })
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
