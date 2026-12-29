import { expect, test } from "vitest";
import { roomFor, runner } from "@/testing";
import { pointsNow } from "./seats";

test("points that abilities gave or stole count during the race, and only once after it", () => {
  const during = roomFor("a", {
    players: [
      { id: "a", score: 3, racers: [], used: [] },
      { id: "b", score: 2, racers: [], used: [] },
    ],
  }).match!;
  const runners = [runner("tuyul", 4, { coins: 1, laurels: 1 }), runner("hare", 4, { playerId: "b", coins: -1 })];
  expect([...pointsNow(during, runners, false)]).toEqual([["a", 5], ["b", 1]]);
  // A racer that is taken out keeps no gains, but a stolen point stays stolen.
  const out = [runner("quixote", 4, { coins: 3, out: true }), runner("hare", 4, { playerId: "b", coins: -1, out: true })];
  expect([...pointsNow(during, out, false)]).toEqual([["a", 3], ["b", 1]]);
  // Nobody goes below 0, even when the point it lost was a laurel that no longer counts.
  const poor = { ...during, players: [{ ...during.players[1], score: 0 }] };
  expect([...pointsNow(poor, [out[1]], false)]).toEqual([["b", 0]]);
  // The server has added the race to the score, but the page still plays it.
  const placings = [{ racerId: "tuyul", playerId: "a", place: 0, points: 0, laurels: 1, coins: 1 }];
  const over = { ...during, players: [{ ...during.players[0], score: 5 }], results: [{ number: 1, board: "meadow-run", placings }] };
  expect([...pointsNow(over, [runners[0]], true)]).toEqual([["a", 5]]);
});

test("a Valkyrie in the race swaps the prizes", () => {
  const match = roomFor("a", { players: [{ id: "a", score: 0, racers: [], used: [] }] }).match!;
  const first = runner("hare", 30, { place: 1 });
  expect(pointsNow(match, [first], false).get("a")).toBe(3);
  expect(pointsNow(match, [first, runner("valkyrie", 4, { playerId: "b" })], false).get("a")).toBe(1);
});
