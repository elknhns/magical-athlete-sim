package engine

// RacerInfo is the static description of a racer. The rules behind each
// ability live in turn.go. Ability is "Name: text", in the racer's own
// voice: the web app prints both parts on the racer's card.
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
	{"medusa", "Medusa", "🐍", "Stone Gaze: A racer that would move past me stops on the space just past me instead."},
	{"wukong", "Sun Wukong", "🐒", "Cloud Somersault: Once per race, after I roll, I may move double my roll."},
	{"dracula", "Count Dracula", "🧛", "Bloodsucker: I move 1 extra space for every racer I pass."},
	{"hare", "The Hare", "🐇", "Overconfident: I move my roll +2, but I skip my turn if I'm alone in 1st place when it starts."},
	{"tortoise", "The Tortoise", "🐢", "Slow and Steady: I never roll. I always move exactly 3, or 5 if I'm alone in last place when my turn starts."},
	{"cyclops", "Cyclops", "👁️", "Stomp: After I move, every other racer on my space is knocked back 2."},
	{"robin", "Robin Hood", "🏹", "Rob the Rich: When I pass the race leader, it moves back 1 and I move forward 1."},
	{"piper", "Pied Piper", "🐀", "Lure: At the start of my turn, I may pull a racer up to 3 spaces behind me onto my space."},
	{"horseman", "Headless Horseman", "🎃", "Spooky: Any other racer that ends a move on my space trips and skips its next turn."},
	{"kraken", "Kraken", "🐙", "Tentacles: When another racer ends its move exactly 1 space ahead of me, I drag it back onto my space."},
	{"leprechaun", "Leprechaun", "🍀", "Luck o' the Irish: Once per turn, I may reroll, and I must keep the second roll."},
	{"babayaga", "Baba Yaga", "🧙", "Chicken-Leg Hut: Whenever another racer rolls a 6, I move 2."},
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
