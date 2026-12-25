import type { MatchView } from "./protocol";

/** Each seat's colour, for its tokens and avatars, and the ink that reads on it. */
const SEATS = [
  { color: "#e4572e", ink: "#141414" },
  { color: "#5ab0f0", ink: "#141414" },
  { color: "#3fc6a8", ink: "#141414" },
  { color: "#7c3aed", ink: "#ffffff" },
  { color: "#f2b705", ink: "#141414" },
];

export const seatAt = (i: number) => SEATS[Math.max(i, 0) % SEATS.length];

export function seatColor(match: MatchView, playerId: string) {
  return seatAt(match.players.findIndex((p) => p.id === playerId));
}
