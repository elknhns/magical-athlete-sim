import { expect, test } from "vitest";
import { RACERS } from "./content";
import { effectAt, EFFECTS, lossOf, lying, originOf } from "./effects";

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
