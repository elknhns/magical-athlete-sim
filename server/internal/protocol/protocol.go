// Package protocol defines the JSON messages exchanged between the game
// server and browser clients. It is the source of truth for the TypeScript
// types in web/src/lib/protocol.ts.
package protocol

import "github.com/mythmarathon/server/internal/engine"

// Phase is the stage a room is in.
type Phase string

const (
	PhaseLobby      Phase = "lobby"
	PhaseDraft      Phase = Phase(engine.PhaseDraft)
	PhaseSecretPick Phase = Phase(engine.PhaseSecretPick)
	PhaseRacing     Phase = Phase(engine.PhaseRacing)
	PhaseRaceEnd    Phase = Phase(engine.PhaseRaceEnd)
	PhaseMatchEnd   Phase = Phase(engine.PhaseMatchEnd)
)

// Engine types that go over the wire as-is.
type (
	Event      = engine.Event
	RacerInfo  = engine.RacerInfo
	RaceResult = engine.RaceResult
	Placing    = engine.Placing
	Pick       = engine.Pick
	Decision   = engine.Decision
)

// ---- REST ----

type CreateRoomRequest struct {
	Name string `json:"name"`
}

type JoinRoomRequest struct {
	Name string `json:"name"`
}

// SeatResponse is returned when a player creates or joins a room. The token
// authenticates the WebSocket and lets the player reclaim the seat later.
type SeatResponse struct {
	Code     string `json:"code"`
	PlayerID string `json:"playerId"`
	Token    string `json:"token"`
}

type RoomSummary struct {
	Code        string `json:"code"`
	Phase       Phase  `json:"phase"`
	PlayerCount int    `json:"playerCount"`
	MaxPlayers  int    `json:"maxPlayers"`
}

type ErrorResponse struct {
	Error string `json:"error"`
	// Code is a stable machine-readable reason, e.g. "room_not_found".
	Code string `json:"code"`
}

// ---- WebSocket: client -> server ----

type ClientMessageType string

const (
	MsgStart       ClientMessageType = "start"
	MsgKick        ClientMessageType = "kick"
	MsgLeave       ClientMessageType = "leave"
	MsgAddBot      ClientMessageType = "addBot"     // host, in the lobby; remove a bot with kick
	MsgDraftPick   ClientMessageType = "draftPick"  // racerId from the pool
	MsgSecretPick  ClientMessageType = "secretPick" // racerId from your unused racers
	MsgRoll        ClientMessageType = "roll"
	MsgDecide      ClientMessageType = "decide"      // answer an ability prompt: use, and racerId to lure
	MsgNextRace    ClientMessageType = "nextRace"    // host, on the results screen
	MsgBackToLobby ClientMessageType = "backToLobby" // host, after the match
)

type ClientMessage struct {
	Type     ClientMessageType `json:"type"`
	PlayerID string            `json:"playerId,omitempty"` // for kick
	RacerID  string            `json:"racerId,omitempty"`  // for draftPick, secretPick, decide (lure target)
	Use      bool              `json:"use,omitempty"`      // for decide: false declines
}

// ---- WebSocket: server -> client ----

type ServerMessageType string

const (
	MsgState  ServerMessageType = "state"
	MsgError  ServerMessageType = "error"
	MsgKicked ServerMessageType = "kicked"
	MsgClosed ServerMessageType = "closed"
)

type ServerMessage struct {
	Type    ServerMessageType `json:"type"`
	Room    *RoomView         `json:"room,omitempty"`
	Message string            `json:"message,omitempty"`
	// Events that led to this state, in order. Empty on a plain refresh
	// (e.g. someone connected).
	Events []Event `json:"events,omitempty"`
}

type PlayerView struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Connected bool   `json:"connected"`
	Bot       bool   `json:"bot,omitempty"` // a computer player
}

// RoomView is what one player is allowed to see of a room.
type RoomView struct {
	Code       string       `json:"code"`
	Phase      Phase        `json:"phase"`
	HostID     string       `json:"hostId"`
	YouID      string       `json:"youId"`
	Players    []PlayerView `json:"players"`
	MinPlayers int          `json:"minPlayers"`
	MaxPlayers int          `json:"maxPlayers"`
	Match      *MatchView   `json:"match,omitempty"` // nil in the lobby
}

type MatchPlayerView struct {
	ID     string   `json:"id"`
	Score  int      `json:"score"`
	Firsts int      `json:"firsts"`
	Racers []string `json:"racers"` // drafted, public
	Used   []string `json:"used"`   // already raced, public
}

type RunnerView struct {
	RacerID  string `json:"racerId"`
	PlayerID string `json:"playerId"`
	Pos      int    `json:"pos"`
	Place    int    `json:"place"`
	Tripped  bool   `json:"tripped,omitempty"`  // skips its next turn
	UsedOnce bool   `json:"usedOnce,omitempty"` // once-per-race ability spent
}

type MatchView struct {
	TrackLength int               `json:"trackLength"`
	Race        int               `json:"race"` // current (or, while picking, upcoming) race, 1-based
	TotalRaces  int               `json:"totalRaces"`
	Roster      []RacerInfo       `json:"roster"` // every racer, for names and abilities
	Players     []MatchPlayerView `json:"players"`
	Runners     []RunnerView      `json:"runners"` // current race, in turn order
	// Whose turn it is, while racing.
	ActivePlayerID string `json:"activePlayerId,omitempty"`
	ActiveRacerID  string `json:"activeRacerId,omitempty"`
	// Milliseconds until the server acts on its own (auto-roll, next race).
	// Relative so client clock skew doesn't matter. 0 = no timer.
	TimeLeftMs int64        `json:"timeLeftMs"`
	TimerMs    int64        `json:"timerMs"` // the timer's full length, for drawing how much is left
	Results    []RaceResult `json:"results"`
	Winners    []string     `json:"winners,omitempty"`

	// Draft, while drafting.
	Draft *DraftView `json:"draft,omitempty"`
	// Secret pick, while picking: who has locked in (not what), and your own pick.
	Picked   []string `json:"picked,omitempty"`
	YourPick string   `json:"yourPick,omitempty"`
	// Open ability prompt for the active player, while racing. Everyone sees it.
	Decision *Decision `json:"decision,omitempty"`
}

type DraftView struct {
	Pool      []string `json:"pool"`      // racers still available
	Order     []string `json:"order"`     // player id for every pick
	Pick      int      `json:"pick"`      // index into Order of the pick on the clock
	DrafterID string   `json:"drafterId"` // whose pick it is
}
