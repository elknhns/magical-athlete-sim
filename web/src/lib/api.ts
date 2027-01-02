import type { Report } from "./gen/stats";
import type { ErrorResponse, RoomSummary, SeatResponse, Settings, SimulationResponse } from "./protocol";
import { visitorId } from "./session";

/**
 * Where the Go server lives. In production the Go server serves the site
 * and the API from one origin, so this is "". In local dev the site runs on
 * :3000 and the server on :8080.
 */
export function apiBase(): string {
  const configured = process.env.NEXT_PUBLIC_API_BASE;
  if (configured !== undefined) return configured;
  if (typeof window !== "undefined" && window.location.port === "3000") {
    return `${window.location.protocol}//${window.location.hostname}:8080`;
  }
  return "";
}

/** The live connection to a room: for the seat with this token, or without one to watch. */
export function wsUrl(code: string, token: string): string {
  const base = apiBase() || window.location.origin;
  const url = new URL("/ws", base);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.searchParams.set("code", code);
  if (token) url.searchParams.set("token", token);
  else url.searchParams.set("watch", "1");
  return url.toString();
}

export class ApiError extends Error {
  constructor(
    message: string,
    public code: ErrorResponse["code"] | "network",
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(apiBase() + path, {
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
  } catch {
    throw new ApiError("Can't reach the game server. Is it running?", "network");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const err = body as ErrorResponse | null;
    throw new ApiError(err?.error ?? `Request failed (${res.status})`, err?.code ?? "bad_request");
  }
  return body as T;
}

export const api = {
  /** With bots, the match against them starts as soon as the host connects. */
  createRoom: (name: string, bots = 0) =>
    request<SeatResponse>("/api/rooms", { method: "POST", body: JSON.stringify({ name, bots, visitor: visitorId() }) }),
  joinRoom: (code: string, name: string) =>
    request<SeatResponse>(`/api/rooms/${encodeURIComponent(code)}/join`, {
      method: "POST",
      body: JSON.stringify({ name, visitor: visitorId() }),
    }),
  /** Bots race these teams, of racer ids, for whoever watches the room with this code. */
  simulate: (teams: string[][], settings: Settings) => request<SimulationResponse>("/api/simulations", { method: "POST", body: JSON.stringify({ teams, settings }) }),
  getRoom: (code: string, signal?: AbortSignal) => request<RoomSummary>(`/api/rooms/${encodeURIComponent(code)}`, { signal }),
  /** Whether somebody wants a printed edition. Counted without a word on who it was. */
  wish: (wants: boolean) => request<null>("/api/wishes", { method: "POST", body: JSON.stringify({ wants }) }),
  /** How the game is doing, over the last so many days or (0) all of them. Needs the server's STATS_KEY. */
  getStats: (key: string, days: number) => request<Report>(`/api/stats?days=${days}`, { headers: { Authorization: `Bearer ${key}` } }),
};

/** Error text a player can act on. */
export function friendlyError(err: unknown): string {
  if (!(err instanceof ApiError)) return "Something went wrong. Try again.";
  switch (err.code) {
    case "room_not_found":
      return "No room with that code. Check the code and try again.";
    case "room_full":
      return "That room is full.";
    case "game_started":
      return "That game has already started.";
    case "server_busy":
      return "The game is full right now. Try again in a few minutes.";
    case "too_many_rooms":
      return "Too many new rooms from your network. Try again in a few minutes.";
    case "bad_name":
      return "Pick a name of 1–16 characters.";
    default:
      return err.message;
  }
}
