// Package protocol defines the JSON messages exchanged between the game
// server and browser clients. It is the source of truth for the TypeScript
// types in web/src/lib/protocol.ts.
package protocol

// Phase is the stage a room is in.
type Phase string

const (
	PhaseLobby Phase = "lobby"
	// PhaseDraft is entered when the host starts the game. The draft itself
	// arrives in milestone 3.
	PhaseDraft Phase = "draft"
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
	MsgStart ClientMessageType = "start"
	MsgKick  ClientMessageType = "kick"
	MsgLeave ClientMessageType = "leave"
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
}
