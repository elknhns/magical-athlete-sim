// Package protocol defines the JSON messages exchanged between the game
// server and browser clients. The TypeScript types in web/src/lib/gen are
// generated from it: run pnpm gen in web/ after a change.
package protocol

import (
	"github.com/mythmarathon/content"
	"github.com/mythmarathon/server/internal/engine"
)

// Phase is the stage a room is in.
type Phase string

const (
	PhaseLobby      Phase = "lobby"
	PhaseDraft      Phase = "draft" // from here on, the engine's phases
	PhaseSecretPick Phase = "secretPick"
	PhaseRacing     Phase = "racing"
	PhaseRaceEnd    Phase = "raceEnd"
	PhaseMatchEnd   Phase = "matchEnd"
)

// ---- REST ----

type CreateRoomRequest struct {
	Name string `json:"name"`
	// Visitor is a random id the browser made up, for counting players. Only
	// from people who agreed to it.
	Visitor string `json:"visitor,omitempty"`
	// Bots is for a race against so many bots, which starts right away.
	Bots int `json:"bots,omitempty"`
}

// SimulationRequest is for a match that bots play with teams somebody put
// together, to watch. It starts once the first spectator is there.
type SimulationRequest struct {
	Teams    [][]string      `json:"teams"`    // racer ids, as many for each team as there are races
	Settings engine.Settings `json:"settings"` // only its boards matter
}

type SimulationResponse struct {
	Code string `json:"code"`
}

// WishRequest says whether somebody wants a printed edition of the game.
type WishRequest struct {
	Wants bool `json:"wants"`
}

type JoinRoomRequest struct {
	Name    string `json:"name"`
	Visitor string `json:"visitor,omitempty"` // as in CreateRoomRequest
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
	MsgSettings    ClientMessageType = "settings"   // host, in the lobby
	MsgAddBot      ClientMessageType = "addBot"     // host, in the lobby; remove a bot with kick
	MsgDraftPick   ClientMessageType = "draftPick"  // racerId from the pool
	MsgSecretPick  ClientMessageType = "secretPick" // racerId from your unused racers
	MsgRoll        ClientMessageType = "roll"
	MsgDecide      ClientMessageType = "decide"      // answer an ability prompt: use, and racerId if it asks for one
	MsgReady       ClientMessageType = "ready"       // ready, or not after all: in the lobby, and for the next race on the results screen
	MsgBackToLobby ClientMessageType = "backToLobby" // host, after the match
)

type ClientMessage struct {
	Type     ClientMessageType `json:"type"`
	PlayerID string            `json:"playerId,omitempty"` // for kick
	RacerID  string            `json:"racerId,omitempty"`  // for draftPick, secretPick, decide
	Use      bool              `json:"use,omitempty"`      // for decide: false declines
	Throw    int               `json:"throw,omitempty"`    // for roll, and decide when it leads to a roll: any number, from how the player threw the die
	Settings *engine.Settings  `json:"settings,omitempty"` // for settings
	Ready    bool              `json:"ready,omitempty"`    // for ready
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
	Events []engine.Event `json:"events,omitempty"`
}

type PlayerView struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Connected bool   `json:"connected"`
	Bot       bool   `json:"bot,omitempty"`   // a computer player
	Ready     bool   `json:"ready,omitempty"` // in the lobby, and for the next race on the results screen
}

// RoomView is what one player, or a spectator, is allowed to see of a room.
type RoomView struct {
	Code       string          `json:"code"`
	Phase      Phase           `json:"phase"`
	HostID     string          `json:"hostId"`
	YouID      string          `json:"youId"` // empty for a spectator
	Players    []PlayerView    `json:"players"`
	MinPlayers int             `json:"minPlayers"`
	MaxPlayers int             `json:"maxPlayers"`
	Watchers   int             `json:"watchers,omitempty"`   // spectators here now
	Settings   engine.Settings `json:"settings"`             // for the next match, or the one being played
	Match      *MatchView      `json:"match,omitempty"`      // nil in the lobby
	Simulation bool            `json:"simulation,omitempty"` // bots race teams that somebody put together
}

type MatchPlayerView struct {
	ID     string   `json:"id"`
	Score  int      `json:"score"`
	Racers []string `json:"racers"` // drafted, public
	Used   []string `json:"used"`   // already raced, public
}

type MatchView struct {
	Board      string            `json:"board,omitempty"` // of this race; empty while drafting
	Race       int               `json:"race"`            // current (or, while picking, upcoming) race, 1-based
	TotalRaces int               `json:"totalRaces"`
	Roster     []content.Racer   `json:"roster"` // every racer, for names and abilities
	Players    []MatchPlayerView `json:"players"`
	Runners    []engine.Runner   `json:"runners"` // current race, in turn order
	// Whose turn it is, while racing.
	ActivePlayerID string `json:"activePlayerId,omitempty"`
	ActiveRacerID  string `json:"activeRacerId,omitempty"`
	// Milliseconds until the server acts on its own (auto-roll, next race).
	// Relative so client clock skew doesn't matter. 0 = no timer.
	TimeLeftMs int64               `json:"timeLeftMs"`
	TimerMs    int64               `json:"timerMs"` // the timer's full length; it starts once the last events have been shown, so more can be left
	Results    []engine.RaceResult `json:"results"`
	Winners    []string            `json:"winners,omitempty"`
	Prizes     [][]int             `json:"prizes"` // race by race: points for finishing 1st, 2nd…

	// Draft, while drafting and until the first race, so that clients can
	// show the last pick. Nil in a match without one.
	Draft *DraftView `json:"draft,omitempty"`
	// Secret pick, while picking: who has locked in (not what), and your own pick.
	Picked   []string `json:"picked,omitempty"`
	YourPick string   `json:"yourPick,omitempty"`
	LastRoll int      `json:"lastRoll,omitempty"` // the last die thrown for a move; of two at once, the higher
	Switched bool     `json:"switched,omitempty"` // the traffic lights are the other way round than at the start
	// Open ability prompt, while racing. Everyone sees it; it may be for a
	// player whose turn it isn't.
	Decision *engine.Decision `json:"decision,omitempty"`
}

type DraftView struct {
	Deals     [][]string `json:"deals"`     // the racers dealt so far, deal by deal
	Pool      []string   `json:"pool"`      // those of the last deal still available
	Order     []string   `json:"order"`     // player id for every pick
	Pick      int        `json:"pick"`      // index into Order of the pick on the clock
	DrafterID string     `json:"drafterId"` // whose pick it is; empty when it's over
}
