// Mirrors server/internal/protocol/protocol.go. Keep the two in sync
// (generation with tygo is planned once the protocol grows).

export type Phase = "lobby" | "draft";

export interface SeatResponse {
  code: string;
  playerId: string;
  token: string;
}

export interface RoomSummary {
  code: string;
  phase: Phase;
  playerCount: number;
  maxPlayers: number;
}

export interface ErrorResponse {
  error: string;
  code: "room_not_found" | "room_full" | "game_started" | "bad_name" | "bad_request";
}

export type ClientMessage =
  | { type: "start" }
  | { type: "kick"; playerId: string }
  | { type: "leave" };

export interface PlayerView {
  id: string;
  name: string;
  connected: boolean;
}

export interface RoomView {
  code: string;
  phase: Phase;
  hostId: string;
  youId: string;
  players: PlayerView[];
  minPlayers: number;
  maxPlayers: number;
}

export type ServerMessage =
  | { type: "state"; room: RoomView }
  | { type: "error"; message: string }
  | { type: "kicked"; message: string }
  | { type: "closed"; message: string };
