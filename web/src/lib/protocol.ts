// Mirrors server/internal/protocol/protocol.go (and the engine types it
// re-exports). Keep the two in sync.

export type Phase = "lobby" | "draft" | "secretPick" | "racing" | "raceEnd" | "matchEnd";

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
  | { type: "leave" }
  | { type: "addBot" } // host, in the lobby; remove a bot with kick
  | { type: "draftPick"; racerId: string }
  | { type: "secretPick"; racerId: string }
  | { type: "roll" }
  | { type: "decide"; use: boolean; racerId?: string }
  | { type: "nextRace" }
  | { type: "backToLobby" };

export interface PlayerView {
  id: string;
  name: string;
  connected: boolean;
  bot?: boolean; // a computer player
}

export interface RacerInfo {
  id: string;
  name: string;
  emoji: string;
  ability: string;
}

export interface MatchPlayerView {
  id: string;
  score: number;
  firsts: number;
  racers: string[]; // drafted, in draft order
  used: string[]; // already raced
}

export interface RunnerView {
  racerId: string;
  playerId: string;
  pos: number;
  place: number; // 0 while racing
  tripped?: boolean; // skips its next turn
  usedOnce?: boolean; // once-per-race ability spent
}

/** An open ability prompt for the active player. Declining is always allowed. */
export interface Decision {
  playerId: string;
  racerId: string;
  kind: "lure" | "reroll" | "double";
  targets?: string[]; // lure: racers in reach
  roll?: number; // reroll, double: the roll so far
}

export interface Placing {
  playerId: string;
  racerId: string;
  place: number; // 0 = did not finish
  points: number;
}

export interface RaceResult {
  number: number;
  placings: Placing[];
}

export interface MatchView {
  trackLength: number;
  race: number;
  totalRaces: number;
  roster: RacerInfo[];
  players: MatchPlayerView[];
  runners: RunnerView[];
  activePlayerId?: string;
  activeRacerId?: string;
  timeLeftMs: number;
  timerMs: number; // the timer's full length
  results: RaceResult[];
  winners?: string[];
  /** While drafting. */
  draft?: DraftView;
  /** While picking: who has locked in (not what), and your own pick. */
  picked?: string[];
  yourPick?: string;
  /** While racing: the active player's open ability prompt. */
  decision?: Decision;
}

export interface DraftView {
  pool: string[];
  order: string[]; // player id for every pick
  pick: number; // index into order of the pick on the clock
  drafterId: string;
}

export interface Pick {
  playerId: string;
  racerId: string;
}

export interface RoomView {
  code: string;
  phase: Phase;
  hostId: string;
  youId: string;
  players: PlayerView[];
  minPlayers: number;
  maxPlayers: number;
  match?: MatchView;
}

export type GameEvent =
  | { type: "draftStarted" }
  | { type: "drafted"; playerId: string; racerId: string; auto?: boolean }
  | { type: "draftEnded" }
  | { type: "pickStarted"; race: number }
  | { type: "picked"; playerId: string; auto?: boolean }
  | { type: "revealed"; race: number; picks: Pick[] }
  | { type: "raceStarted"; race: number }
  | { type: "rolled"; playerId: string; racerId: string; value: number; auto?: boolean }
  | { type: "moved"; playerId: string; racerId: string; from?: number; to?: number; ability?: string }
  /** racerId's ability fired, on target if set. */
  | { type: "ability"; playerId: string; racerId: string; target?: string; value?: number }
  | { type: "tripped"; playerId: string; racerId: string; ability: string }
  | { type: "skipped"; playerId: string; racerId: string; ability: string }
  | { type: "declined"; playerId: string; racerId: string; auto?: boolean }
  | { type: "finished"; playerId: string; racerId: string; place: number; points?: number }
  | { type: "raceEnded"; race: number }
  | { type: "matchEnded"; winners: string[] };

export type ServerMessage =
  | { type: "state"; room: RoomView; events?: GameEvent[] }
  | { type: "error"; message: string }
  | { type: "kicked"; message: string }
  | { type: "closed"; message: string };
