package engine

import "github.com/mythmarathon/content"

// Types in this file go over the wire as they are. web/src/lib/gen is
// generated from them (pnpm gen).

// RacersPerPlayer is how many racers each player drafts, which is also the
// number of races.
const RacersPerPlayer = 4

// How many players or, in a simulation, teams there can be.
const (
	MinPlayers = 2
	MaxPlayers = 5
)

// BoardMode is how a match picks the board of each race.
type BoardMode string

const (
	BoardModeOne    BoardMode = "one"    // the same board every race
	BoardModeRotate BoardMode = "rotate" // the listed boards in turn
	BoardModeRandom BoardMode = "random" // drawn from the listed boards, none again before all were played
)

// Settings are the host's choices for a match.
type Settings struct {
	BoardMode BoardMode      `json:"boardMode"`
	Boards    []string       `json:"boards"`          // board ids; with "one", only the first is used
	Packs     []content.Pack `json:"packs"`           // expansion packs in the draft, on top of the base set
	Dealt     bool           `json:"dealt,omitempty"` // no draft: everyone gets their racers at random
}

type EventType string

const (
	EvDraftStarted EventType = "draftStarted"
	EvHandedOut    EventType = "handedOut" // a match without a draft began: everyone has their racers
	EvDrafted      EventType = "drafted"
	EvDealt        EventType = "dealt" // the next racers to draft from are on the table
	EvDraftEnded   EventType = "draftEnded"
	EvPickStarted  EventType = "pickStarted"
	EvPicked       EventType = "picked" // no racer id: picks stay secret until the reveal
	EvRevealed     EventType = "revealed"
	EvStartRolled  EventType = "startRolled" // everyone in Rolls rolled to go first; PlayerID did, or is empty after a tie
	EvRaceStarted  EventType = "raceStarted"
	EvRolled       EventType = "rolled" // Value is the total, Dice each die (Sun Wukong adds one at a time: each is a new event with all of them so far); Ability is set on a roll that moves nobody
	EvMoved        EventType = "moved"
	EvSwapped      EventType = "swapped" // several racers change places at once: Moves
	EvFinished     EventType = "finished"
	EvFerried      EventType = "ferried"  // RacerID is out of the race, because of Ability
	EvAbility      EventType = "ability"  // RacerID's ability fired, on Target if set
	EvBlocked      EventType = "blocked"  // RacerID protected Target (or itself) from Ability
	EvGate         EventType = "gate"     // RacerID rolled less than Value: it is stopped by the check on To (High), or kept off the high road, for good once it fell (Tile: pitfall)
	EvTile         EventType = "tile"     // RacerID set off a tile, or waits at the red light on To; Value is how far a tile moves it
	EvLights       EventType = "lights"   // the traffic lights change; Value is 1 if they are now the other way round than at the start
	EvFlipped      EventType = "flipped"  // Phaethon turned; Value is 1 for Rising, 0 for Falling
	EvTripped      EventType = "tripped"  // RacerID will skip its next turn; Ability or Tile says why
	EvSlept        EventType = "slept"    // RacerID fell asleep over its roll, and will skip its next turn
	EvSkipped      EventType = "skipped"  // RacerID's turn was skipped; Ability says why, empty after a trip; Value is what an Einherji gained by it
	EvDeclined     EventType = "declined" // an ability prompt ran out of time
	EvRaceEnded    EventType = "raceEnded"
	EvMatchEnded   EventType = "matchEnded"
)

// Event is one thing that happened, in order, so clients can animate and
// log the game step by step. Every event is safe to show every player.
type Event struct {
	Type     EventType        `json:"type"`
	Race     int              `json:"race,omitempty"`
	Board    string           `json:"board,omitempty"`
	PlayerID string           `json:"playerId,omitempty"`
	RacerID  string           `json:"racerId,omitempty"`
	Value    int              `json:"value,omitempty"`
	Dice     []int            `json:"dice,omitempty"` // of an ability: the number Munchausen claims
	From     int              `json:"from,omitempty"`
	To       int              `json:"to,omitempty"`
	High     bool             `json:"high,omitempty"`     // To is on the high road of a fork
	FromHigh bool             `json:"fromHigh,omitempty"` // and From is
	Skip     int              `json:"skip,omitempty"`     // numbers between From and To that are no steps: its road doesn't have them, or it hops over them
	Via      bool             `json:"via,omitempty"`      // came along the whole high road, from before the fork to behind it
	Hops     bool             `json:"hops,omitempty"`     // Springheel: over every corner on the way
	Leap     bool             `json:"leap,omitempty"`     // moved straight there, not along the track
	Moves    []Move           `json:"moves,omitempty"`
	Place    int              `json:"place,omitempty"`
	Points   int              `json:"points,omitempty"`
	Auto     bool             `json:"auto,omitempty"` // done by the server on a timeout
	Winners  []string         `json:"winners,omitempty"`
	Picks    []Pick           `json:"picks,omitempty"`   // revealed picks
	Rolls    []StartRoll      `json:"rolls,omitempty"`   // rolls for who goes first
	Target   string           `json:"target,omitempty"`  // racer affected by an ability
	Source   string           `json:"source,omitempty"`  // racer that Target took Andvari's ring from
	Ability  string           `json:"ability,omitempty"` // racer id whose ability caused this
	Tile     content.TileKind `json:"tile,omitempty"`    // tile that caused this
}

type Move struct {
	RacerID string `json:"racerId"`
	From    int    `json:"from"`
	To      int    `json:"to"`
	// Whether those are on the high road of a fork.
	FromHigh bool `json:"fromHigh,omitempty"`
	High     bool `json:"high,omitempty"`
}

// StartRoll is one player's roll for who goes first.
type StartRoll struct {
	PlayerID string `json:"playerId"`
	Value    int    `json:"value"`
}

// Pick is one player's racer for a race.
type Pick struct {
	PlayerID string `json:"playerId"`
	RacerID  string `json:"racerId"`
}

type Placing struct {
	PlayerID string `json:"playerId"`
	RacerID  string `json:"racerId"`
	Place    int    `json:"place"`             // 0 = did not finish
	Points   int    `json:"points"`            // for the place
	Laurels  int    `json:"laurels,omitempty"` // 1 more point each
	Out      bool   `json:"out,omitempty"`     // taken out of the race
	Coins    int    `json:"coins,omitempty"`   // points its ability earned, or a thief took
}

type RaceResult struct {
	Number   int       `json:"number"`
	Board    string    `json:"board"`
	Placings []Placing `json:"placings"`
}

// DecisionKind says which ability is asking.
type DecisionKind string

const (
	DecideStone   DecisionKind = "stone"   // Medusa: trip one of Targets
	DecideBat     DecisionKind = "bat"     // Dracula: fly to To instead of moving Roll
	DecideReroll  DecisionKind = "reroll"  // Leprechaun: reroll Roll
	DecidePush    DecisionKind = "push"    // the Hare: roll again, and add it to Roll if it beats Last; or else he sleeps
	DecideSwap    DecisionKind = "swap"    // Loki: swap places with one of Targets
	DecideEcho    DecisionKind = "echo"    // Echo: move Roll, as Targets[0] just did
	DecideDice    DecisionKind = "dice"    // Icarus: roll 2 dice; declining rolls 1
	DecideCurse   DecisionKind = "curse"   // Cassandra: switch off one of Targets
	DecideBox     DecisionKind = "box"     // Pandora: make one of Targets roll
	DecideThrow   DecisionKind = "throw"   // roll a die: for Pandora's box, Sun Wukong after a 6, with Roll so far, or a duel with Targets[0], who threw Roll; there is no declining
	DecideDiscord DecisionKind = "discord" // Eris: flip the order of Targets and herself
	DecideLeap    DecisionKind = "leap"    // Moon Cow: leap to To; declining rolls
	DecideJump    DecisionKind = "jump"    // Kancil: jump to one of Targets; declining rolls
	DecideDawn    DecisionKind = "dawn"    // Roro Jonggrang: stop Targets[0] short of the finish
	DecideVolley  DecisionKind = "volley"  // Arjuna: trip Targets and move 2; declining rolls
	DecideDrag    DecisionKind = "drag"    // Davy Jones: take one of Targets down to the start
	DecideCarve   DecisionKind = "carve"   // Skuld: make Targets[0] roll again, after a Roll
	DecideStrain  DecisionKind = "strain"  // Fenrir: roll for 4 more, and out on a 1; declining just rolls
	DecideWind    DecisionKind = "wind"    // Njord: blow Targets back 1; declining blows them ahead 1
	DecideDuel    DecisionKind = "duel"    // Cyrano: duel Targets[0]
	DecideRide    DecisionKind = "ride"    // Remora: ride along with Targets[0], about to To
	DecideClaim   DecisionKind = "claim"   // Munchausen: claim one of Targets, which are numbers, after a secret Roll; declining tells the truth
	DecideDoubt   DecisionKind = "doubt"   // whoever is next: doubt that Targets[0] rolled Roll
	DecideWhale   DecisionKind = "whale"   // Ahab: name one of Targets; declining names the first
	DecidePact    DecisionKind = "pact"    // Faust: pay a coin to move 2 more than Roll, to To
	DecideRoad    DecisionKind = "road"    // any racer at a fork: take the high road; declining takes the low one
)

// Decision is an open ability prompt. It can be for a player whose turn it
// isn't. Declining is always allowed, and is what happens on a timeout,
// except for DecideThrow: then the server rolls. Everybody may see a Decision
// but the Roll of a DecideClaim, which is for its own player.
type Decision struct {
	PlayerID string       `json:"playerId"`
	RacerID  string       `json:"racerId"`
	Kind     DecisionKind `json:"kind"`
	Targets  []string     `json:"targets,omitempty"` // racers it would affect
	Choose   bool         `json:"choose,omitempty"`  // using it means picking one of Targets
	Roll     int          `json:"roll,omitempty"`    // the roll it's about
	Last     int          `json:"last,omitempty"`    // the last die of Roll, for the Hare
	To       int          `json:"to,omitempty"`      // where the racer would end up
	ToHigh   int          `json:"toHigh,omitempty"`  // the same by the high road, at a fork
}

// Spot is a space, on the high road of a fork or not.
type Spot struct {
	Pos  int  `json:"pos"`
	High bool `json:"high,omitempty"`
}

// Runner is one racer in the current race. Everything here would be visible
// on a table: a figure's space, a marker, or a turned card.
type Runner struct {
	RacerID  string `json:"racerId"`
	PlayerID string `json:"playerId"`
	Pos      int    `json:"pos"`
	High     bool   `json:"high,omitempty"`     // on the high road of a fork
	Fell     bool   `json:"fell,omitempty"`     // slid back out of the high road, so it can't take it again
	Place    int    `json:"place"`              // 0 while still racing
	Out      bool   `json:"out,omitempty"`      // left the race
	Tripped  bool   `json:"tripped,omitempty"`  // skips its next turn
	Asleep   bool   `json:"asleep,omitempty"`   // the Hare fell asleep over his roll, and skips his next turn
	Cursed   bool   `json:"cursed,omitempty"`   // its ability does nothing (Cassandra)
	UsedOnce bool   `json:"usedOnce,omitempty"` // once-per-race ability spent
	Falling  bool   `json:"falling,omitempty"`  // Phaethon
	Echoed   bool   `json:"echoed,omitempty"`   // Echo has moved, or Skuld has carved, this round
	Resting  bool   `json:"resting,omitempty"`  // Arjuna shot last turn, so he must roll now
	Rising   bool   `json:"rising,omitempty"`   // an Einherji that tripped: his Tokens count already, and clients show it when he gets up
	Again    bool   `json:"again,omitempty"`    // Goldilocks takes another turn
	Whale    string `json:"whale,omitempty"`    // the racer Ahab named
	Foe      string `json:"foe,omitempty"`      // the racer Cyrano is alone with, once he has had his chance to duel it
	Prints   []Spot `json:"prints,omitempty"`   // where Bunyan's footprints are, the oldest first
	Tokens   int    `json:"tokens,omitempty"`   // what Si Kabayan or Sisyphus adds to his next move, or an Einherji to all of his; Ratatoskr's number; the trips Surtr has counted, or Cinderella's strikes; Faust's coins
	Ring     bool   `json:"ring,omitempty"`     // bears Andvari's ring
	Laurels  int    `json:"laurels,omitempty"`  // points picked up on the track
	Coins    int    `json:"coins,omitempty"`    // points on its card: earned by its ability, or below 0 when robbed
}
