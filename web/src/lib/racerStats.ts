import type { Both, Tally } from "./gen/stats";

/** Fewer races or offers than this say little about a racer. */
export const ENOUGH = 30;

export interface RacerRow {
  id: string;
  /** How often it was picked and how often it won, compared to chance: 1 is average, 2 is twice as often. */
  pick: number | null;
  win: number | null;
  points: number | null;
  offered: number;
  races: number;
}

const ratio = (n: number, of: number) => (of > 0 ? n / of : null);

const add = (a: Tally, b: Tally): Tally => ({
  offered: a.offered + b.offered,
  picked: a.picked + b.picked,
  fairPicks: a.fairPicks + b.fairPicks,
  races: a.races + b.races,
  wins: a.wins + b.wins,
  fairWins: a.fairWins + b.fairWins,
  points: a.points + b.points,
});

export type Who = "people" | "bots" | "all";

export function racerRows(racers: Record<string, Both>, who: Who): RacerRow[] {
  return Object.entries(racers).map(([id, both]) => {
    const t = who === "all" ? add(both.people, both.bots) : both[who];
    return { id, pick: ratio(t.picked, t.fairPicks), win: ratio(t.wins, t.fairWins), points: ratio(t.points, t.races), offered: t.offered, races: t.races };
  });
}

export type SortKey = Exclude<keyof RacerRow, "id">;

/** Highest first; racers without that number yet come last. */
export const sortRows = (rows: RacerRow[], key: SortKey) => [...rows].sort((a, b) => (b[key] ?? -Infinity) - (a[key] ?? -Infinity) || a.id.localeCompare(b.id));
