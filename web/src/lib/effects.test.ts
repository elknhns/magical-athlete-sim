import { expect, test } from "vitest";
import { RACERS } from "./content";
import { effectAt, EFFECTS, lossOf, lying, originOf, wearerOf } from "./effects";
import type { GameEvent } from "./protocol";

test("every racer has an effect with a prop that no other racer uses", () => {
  expect(Object.keys(EFFECTS).sort()).toEqual(RACERS.map((r) => r.id).sort());
  const users = Map.groupBy(Object.entries(EFFECTS), ([, fx]) => fx.glyph);
  expect([...users.values()].filter((all) => all.length > 1).map((all) => all.map(([id]) => id))).toEqual([]);
});

test("the abilities that take points say from whom, and who gets them", () => {
  const ability = (racerId: string, value?: number, target?: string) => lossOf({ type: "ability", racerId, value, target });
  expect(ability("davyjones", 2, "hare")).toEqual({ racerId: "hare", points: 2 });
  expect(ability("davyjones", undefined, "hare")).toBeUndefined();
  expect(ability("tuyul", 1, "hare")).toEqual({ racerId: "hare", points: 1, to: "tuyul" });
  expect(ability("andvari", -1, "hare")).toEqual({ racerId: "hare", points: 1 });
  expect(ability("andvari", 6, "hare")).toBeUndefined();
  expect(ability("quixote", 1)).toBeUndefined();
});

test("Andvari's ring starts from its bearer, wherever he is himself", () => {
  expect(originOf({ type: "ability", racerId: "andvari", target: "hare", value: 6 })).toBe("hare");
  expect(originOf({ type: "ability", racerId: "andvari", source: "hare", target: "hermes" })).toBe("hare");
  expect(originOf({ type: "ability", racerId: "loki", target: "hare" })).toBe("loki");
});

test("Sisyphus only shouts when the boulder gets away from him", () => {
  const word = (value?: number) => effectAt({ type: "ability", racerId: "sisyphus", value }).word;
  expect([word(5), word(-3), word()]).toEqual([undefined, "NOT AGAIN!", "NOT AGAIN!"]);
});

test("the Hare's earlier dice stay on the table when he rolls on", () => {
  expect([[2], [2, 4], [2, 4, 5]].map((dice) => lying({ type: "rolled", racerId: "hare", dice }))).toEqual([0, 1, 2]);
});

test("some of the Tall Tales do more than one thing", () => {
  const at = (racerId: string, more: Partial<GameEvent>) => effectAt({ type: "ability", racerId, ...more });
  expect([at("munchausen", { value: 6, dice: [6] }), at("munchausen", { value: 8 }), at("munchausen", { value: -6 })].map((fx) => fx.word)).toEqual(["TRUST ME!", "TRUE!", "LIAR!"]);
  expect([at("ahab", { target: "hare" }), at("ahab", { target: "hare", value: 1 })].map((fx) => fx.motion)).toEqual(["cast", "emblem"]);
  expect([at("cinderella", { target: "hare", value: 4 }), at("cinderella", { value: 5 })].map((fx) => fx.word)).toEqual(["BONG!", "MIDNIGHT!"]);
});

test("a racer keeps its prop on for the move that its ability gives it", () => {
  const shell: GameEvent = { type: "ability", racerId: "tortoise", value: 5 };
  expect(wearerOf(shell, undefined)).toBe("tortoise");
  expect(wearerOf({ type: "moved", racerId: "tortoise", from: 0, to: 5 }, shell)).toBe("tortoise");
  expect(wearerOf({ type: "moved", racerId: "hare", from: 0, to: 5 }, shell)).toBeUndefined();
  expect(wearerOf({ type: "ability", racerId: "hare", value: 5 }, shell)).toBeUndefined();
});
