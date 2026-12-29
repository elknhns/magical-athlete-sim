import type { MatchView, Runner } from "./protocol";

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

/** What each place in a race pays. A Valkyrie among its racers swaps 1st and 2nd. */
export function prizesOf(match: MatchView, race: number, runners: Runner[] = []): number[] | undefined {
  const prizes = match.prizes?.[race - 1];
  return prizes && runners.some((r) => r.racerId === "valkyrie") ? [...prizes].reverse() : prizes;
}

/** Everyone's points right now: the match so far, and what this race has shown of its laurels, its ability's points and places. */
export function pointsNow(match: MatchView, runners: Runner[], /** The race is over on the server, but not yet on screen. */ finishing: boolean): Map<string, number> {
  const counted = finishing ? match.results.at(-1)?.placings : undefined;
  return new Map(
    match.players.map((p) => {
      const run = runners.find((r) => r.playerId === p.id);
      const end = counted?.find((x) => x.playerId === p.id);
      const before = p.score - (end ? end.points + (end.laurels ?? 0) + (end.coins ?? 0) : 0);
      const race = !run ? 0 : run.out ? Math.max(-before, Math.min(0, run.coins ?? 0)) : (run.laurels ?? 0) + (run.coins ?? 0) + (prizesOf(match, match.race, runners)?.[run.place - 1] ?? 0);
      return [p.id, before + race];
    }),
  );
}
