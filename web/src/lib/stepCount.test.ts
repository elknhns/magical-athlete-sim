import { expect, test } from "vitest";
import { logged } from "@/testing";
import { stepCount } from "./stepCount";

const none = new Set<string>();

test("an ability that changes the roll shows both numbers", () => {
  const log = logged({ type: "rolled", racerId: "hare", value: 3 }, { type: "ability", racerId: "hare", value: 5 });
  expect(stepCount(log, log[1], new Map(), none, true)).toEqual({ racerId: "hare", was: 3, value: 5 });
});

test("the Tortoise goes from its usual 3 to 5", () => {
  const log = logged({ type: "ability", racerId: "tortoise", value: 5 });
  expect(stepCount(log, log[0], new Map(), none, true)).toEqual({ racerId: "tortoise", was: 3, value: 5 });
});

test("Naga Basuki takes 1 off", () => {
  const log = logged({ type: "rolled", racerId: "hare", value: 4 }, { type: "ability", racerId: "naga", target: "hare" });
  expect(stepCount(log, log[1], new Map(), none, true)).toEqual({ racerId: "hare", was: 4, value: 3 });
});

test("a walk counts down to 0", () => {
  const log = logged({ type: "moved", racerId: "hare", from: 2, to: 5 });
  const at = (pos: number, landed: boolean) => stepCount(log, log[0], new Map([["hare", pos]]), none, landed)?.value;
  expect([at(3, false), at(4, false), at(5, false), at(5, true)]).toEqual([3, 2, 1, 0]);
});

test("a racer that is blown away has no count", () => {
  const log = logged({ type: "moved", racerId: "hare", from: 5, to: 3, tile: "pitfall" });
  expect(stepCount(log, log[0], new Map([["hare", 4]]), new Set(["hare"]), false)).toBeUndefined();
});

test("Andvari's ring adds to its bearer's count, also when Naga Basuki slows it after", () => {
  const log = logged({ type: "rolled", racerId: "hare", value: 4 }, { type: "ability", racerId: "hare", value: 6 }, { type: "ability", racerId: "andvari", target: "hare", value: 8 }, { type: "ability", racerId: "naga", target: "hare" });
  expect(stepCount(log.slice(0, 3), log[2], new Map(), none, true)).toEqual({ racerId: "hare", was: 6, value: 8 });
  expect(stepCount(log, log[3], new Map(), none, true)).toEqual({ racerId: "hare", was: 8, value: 7 });
});

test("Sisyphus' boulder adds to his count, but shows none when it rolls back", () => {
  const up = logged({ type: "rolled", racerId: "sisyphus", value: 4 }, { type: "ability", racerId: "sisyphus", value: 6 });
  expect(stepCount(up, up[1], new Map(), none, true)).toEqual({ racerId: "sisyphus", was: 4, value: 6 });
  const back = logged({ type: "rolled", racerId: "sisyphus", value: 1 }, { type: "ability", racerId: "sisyphus", value: -3 });
  expect(stepCount(back, back[1], new Map(), none, true)).toBeUndefined();
});

test("carrying Remora takes 1 off, but never the last one", () => {
  const log = logged({ type: "rolled", racerId: "hare", value: 4 }, { type: "ability", racerId: "remora", target: "hare" }, { type: "ability", racerId: "naga", target: "hare" });
  expect(stepCount(log.slice(0, 2), log[1], new Map(), none, true)).toEqual({ racerId: "hare", was: 4, value: 3 });
  expect(stepCount(log, log[2], new Map(), none, true)).toEqual({ racerId: "hare", was: 3, value: 2 });
  const one = logged({ type: "rolled", racerId: "hare", value: 1 }, { type: "ability", racerId: "remora", target: "hare" });
  expect(stepCount(one, one[1], new Map(), none, true)).toBeUndefined();
});

test("the strokes of Cinderella's clock are not her steps", () => {
  const log = logged({ type: "rolled", racerId: "cinderella", value: 1 }, { type: "ability", racerId: "cinderella", value: 5 });
  expect(stepCount(log, log[1], new Map(), none, true)).toBeUndefined();
});
