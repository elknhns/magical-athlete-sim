// Guest identity lives in localStorage: one seat per room code, so a
// refresh or a dropped connection rejoins the same seat.
import type { SeatResponse } from "./protocol";

const SEATS_KEY = "mm.seats";
const NAME_KEY = "mm.name";
const CLOSE_KEY = "mm.close";
const AUTO_KEY = "mm.autoRoll";
const SIMULATION_KEY = "mm.simulation";
const VISITOR_KEY = "mm.visitor";

type Seats = Record<string, SeatResponse>;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or storage blocked: the game still works, just no reconnect after refresh.
  }
}

export function getSeat(code: string): SeatResponse | null {
  return read<Seats>(SEATS_KEY, {})[code.toUpperCase()] ?? null;
}

/** Stands in for a seat when you only watch a room. */
export const watchSeat = (code: string): SeatResponse => ({ code, playerId: "", token: "" });

export function saveSeat(seat: SeatResponse) {
  const seats = read<Seats>(SEATS_KEY, {});
  seats[seat.code.toUpperCase()] = seat;
  write(SEATS_KEY, seats);
}

export function forgetSeat(code: string) {
  const seats = read<Seats>(SEATS_KEY, {});
  delete seats[code.toUpperCase()];
  write(SEATS_KEY, seats);
}

export function getSavedName(): string {
  return read<string>(NAME_KEY, "");
}

export function saveName(name: string) {
  write(NAME_KEY, name);
}

/**
 * A random id for this browser, made up when it first plays. The server counts
 * players and who comes back with it, and it says nothing about who they are.
 */
export function visitorId(): string {
  const saved = read<string>(VISITOR_KEY, "");
  if (saved) return saved;
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  write(VISITOR_KEY, id);
  return id;
}

export function normalizeCode(raw: string): string {
  return raw.replace(/[^a-z]/gi, "").toUpperCase().slice(0, 4);
}

/** Whether this player's die rolls by itself. */
export const getAutoRoll = (): boolean => read(AUTO_KEY, false);
export const saveAutoRoll = (auto: boolean) => write(AUTO_KEY, auto);

/** The teams and boards of the last simulation. */
export const getSimulation = <T>(fallback: T): T => read(SIMULATION_KEY, fallback);
export const saveSimulation = (setup: unknown) => write(SIMULATION_KEY, setup);

/** Whether this player watches races up close. */
export const getClose = (): boolean => read(CLOSE_KEY, false);
export const saveClose = (close: boolean) => write(CLOSE_KEY, close);
