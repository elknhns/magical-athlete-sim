import type { MatchView } from "./protocol";

/** Each seat's colour, for its tokens and avatars, and the ink that reads on it. */
const SEATS = [
  { color: "#7c3aed", ink: "#ffffff" },
  { color: "#ef4444", ink: "#141414" },
  { color: "#0ea5e9", ink: "#141414" },
  { color: "#f59e0b", ink: "#141414" },
  { color: "#10b981", ink: "#141414" },
];

export function seatColor(match: MatchView, playerId: string) {
  const seat = match.players.findIndex((p) => p.id === playerId);
  return SEATS[Math.max(seat, 0) % SEATS.length];
}
