package engine

// RacerInfo is the static description of a racer. The rules behind each
// ability live in turn.go.
type RacerInfo struct {
	ID      string `json:"id"`
	Name    string `json:"name"`
	Emoji   string `json:"emoji"`
	Ability string `json:"ability"`
}

// Roster is the v1 racer pool. Order is stable; ids are used on the wire.
// "Pass" means ending a move ahead of a racer that was strictly between
// your start and end spaces. Moves caused by abilities never pass anyone.
var Roster = []RacerInfo{
	{"medusa", "Medusa", "🐍", "Stone Gaze: a racer whose move would take it past Medusa stops on the space just past her."},
	{"wukong", "Sun Wukong", "🐒", "Cloud Somersault: once per race, after rolling, may move double the roll."},
	{"dracula", "Count Dracula", "🧛", "Bloodsucker: moves 1 extra space for every racer he passes."},
	{"hare", "The Hare", "🐇", "Overconfident: moves roll +2, but skips his turn if he starts it alone in 1st place."},
	{"tortoise", "The Tortoise", "🐢", "Slow and Steady: never rolls. Moves 3, or 5 if he starts his turn alone in last place."},
	{"cyclops", "Cyclops", "👁️", "Stomp: after his move, every other racer on his space is knocked back 2."},
	{"robin", "Robin Hood", "🏹", "Rob the Rich: when he passes the racer in the lead, they move back 1 and he moves 1 more."},
	{"piper", "Pied Piper", "🐀", "Lure: at the start of his turn, may pull a racer up to 3 spaces behind him onto his space."},
	{"horseman", "Headless Horseman", "🎃", "Spooky: any racer that ends a move on his space trips and skips its next turn."},
	{"kraken", "Kraken", "🐙", "Tentacles: a racer that ends a move 1 space ahead of the Kraken is dragged back onto his space."},
	{"leprechaun", "Leprechaun", "🍀", "Luck o' the Irish: may reroll once per turn, and must keep the second roll."},
	{"babayaga", "Baba Yaga", "🧙", "Chicken-Leg Hut: whenever another racer rolls a 6, Baba Yaga moves 2."},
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
