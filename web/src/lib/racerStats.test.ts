import { expect, test } from "vitest";
import type { Tally } from "./gen/stats";
import { racerRows, sortRows } from "./racerStats";

const tally = (t: Partial<Tally>): Tally => ({ offered: 0, picked: 0, fairPicks: 0, races: 0, wins: 0, fairWins: 0, points: 0, ...t });
const racers = {
  loki: { people: tally({ races: 8, wins: 4, fairWins: 2, points: 20 }), bots: tally({ races: 2, fairWins: 2 }) },
  eris: { people: tally({ offered: 6, picked: 1, fairPicks: 2 }), bots: tally({}) },
};

test("numbers are compared to chance, for people, bots or both", () => {
  expect(racerRows(racers, "people")[0]).toMatchObject({ id: "loki", win: 2, points: 2.5, pick: null });
  expect(racerRows(racers, "all")[0]).toMatchObject({ win: 1, points: 2, races: 10 });
  expect(racerRows(racers, "people")[1]).toMatchObject({ id: "eris", pick: 0.5, win: null });
});

test("racers without a number come last", () => {
  const ids = (key: "win" | "pick") => sortRows(racerRows(racers, "people"), key).map((r) => r.id);
  expect(ids("win")).toEqual(["loki", "eris"]);
  expect(ids("pick")).toEqual(["eris", "loki"]);
});
