// Package protocol defines the JSON messages exchanged between the game
// server and browser clients. It is the source of truth for the TypeScript
// types in web/src/lib/protocol.ts.
package protocol

import "github.com/mythmarathon/server/internal/engine"

// Phase is the stage a room is in.
type Phase string

const (
	PhaseLobby    Phase = "lobby"
	PhaseRacing   Phase = Phase(engine.PhaseRacing)
	PhaseRaceEnd  Phase = Phase(engine.PhaseRaceEnd)
	PhaseMatchEnd Phase = Phase(engine.PhaseMatchEnd)
)

// Engine types that go over the wire as-is.
type (
	Event      = engine.Event
	RacerInfo  = engine.RacerInfo
	RaceResult = engine.RaceResult
	Placing    = engine.Placing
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
	MsgRoll        ClientMessageType = "roll"
	MsgNextRace    ClientMessageType = "nextRace"    // host, on the results screen
	MsgBackToLobby ClientMessageType = "backToLobby" // host, after the match
)

type ClientMessage struct {
	Type     ClientMessageType `json:"type"`
	PlayerID string            `json:"playerId,omitempty"` // for kick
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
	Racers []string `json:"racers"`
}

type RunnerView struct {
	RacerID  string `json:"racerId"`
	PlayerID string `json:"playerId"`
	Pos      int    `json:"pos"`
	Place    int    `json:"place"`
}

type MatchView struct {
	TrackLength int               `json:"trackLength"`
	Race        int               `json:"race"` // current race number, 1-based
	TotalRaces  int               `json:"totalRaces"`
	Roster      []RacerInfo       `json:"roster"` // racers in this match
	Players     []MatchPlayerView `json:"players"`
	Runners     []RunnerView      `json:"runners"` // current race, in turn order
	// Whose turn it is, while racing.
	ActivePlayerID string `json:"activePlayerId,omitempty"`
	ActiveRacerID  string `json:"activeRacerId,omitempty"`
	// Milliseconds until the server acts on its own (auto-roll, next race).
	// Relative so client clock skew doesn't matter. 0 = no timer.
	TimeLeftMs int64        `json:"timeLeftMs"`
	Results    []RaceResult `json:"results"`
	Winners    []string     `json:"winners,omitempty"`
}
