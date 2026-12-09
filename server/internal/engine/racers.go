package engine

// RacerInfo is the static description of a racer. Abilities are listed for
// players to read; they take effect in milestone 4.
type RacerInfo struct {
	ID      string `json:"id"`
	Name    string `json:"name"`
	Emoji   string `json:"emoji"`
	Ability string `json:"ability"`
}

// Roster is the v1 racer pool. Order is stable; ids are used on the wire.
var Roster = []RacerInfo{
	{"medusa", "Medusa", "🐍", "Stone Gaze: any racer that would pass Medusa stops on the space just past her."},
	{"wukong", "Sun Wukong", "🐒", "Cloud Somersault: once per race, after rolling, may move double the roll."},
	{"dracula", "Count Dracula", "🧛", "Bloodsucker: moves +1 extra for every racer he passes during his move."},
	{"hare", "The Hare", "🐇", "Overconfident: moves roll +2, but skips his turn if he starts it in sole 1st place."},
	{"tortoise", "The Tortoise", "🐢", "Slow and Steady: always moves exactly 3, or 5 if in last place. Never rolls."},
	{"cyclops", "Cyclops", "👁️", "Stomp: after he moves, every other racer on his space is knocked back 2."},
	{"robin", "Robin Hood", "🏹", "Rob the Rich: when he passes the leader, they move back 1 and he moves forward 1."},
	{"piper", "Pied Piper", "🐀", "Lure: at the start of his turn, may pull one racer within 3 spaces behind onto his space."},
	{"horseman", "Headless Horseman", "🎃", "Spooky: any racer that ends its move on his space trips and skips its next turn."},
	{"kraken", "Kraken", "🐙", "Tentacles: a racer that ends its move exactly 1 space ahead of the Kraken is dragged back to him."},
	{"leprechaun", "Leprechaun", "🍀", "Luck o' the Irish: may reroll once per turn and must keep the second roll."},
	{"babayaga", "Baba Yaga", "🧙", "Chicken-Leg Hut: whenever any other racer rolls a 6, Baba Yaga moves 2."},
}

var rosterByID = func() map[string]RacerInfo {
	m := make(map[string]RacerInfo, len(Roster))
	for _, r := range Roster {
		m[r.ID] = r
	}
	return m
}()

// Racer looks up a racer by id.
func Racer(id string) (RacerInfo, bool) {
	r, ok := rosterByID[id]
	return r, ok
}
