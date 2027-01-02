// What the server and the client send each other. The types are generated
// from Go into ./gen (pnpm gen); this file only gives them handier names.
export type { Board, Pack, Racer, TileKind } from "./gen/content";
export type { BoardMode, Decision, DecisionKind, Event as GameEvent, Move, Placing, RaceResult, Runner, Settings } from "./gen/engine";
export type { ClientMessage, ErrorResponse, MatchView, Phase, PlayerView, RoomSummary, RoomView, SeatResponse, ServerMessage, SimulationResponse } from "./gen/protocol";
