import { expect, test } from "vitest";
import { RACERS } from "./content";
import { EFFECTS } from "./effects";

test("every racer has an effect with a prop that no other racer uses", () => {
  expect(Object.keys(EFFECTS).sort()).toEqual(RACERS.map((r) => r.id).sort());
  const users = Map.groupBy(Object.entries(EFFECTS), ([, fx]) => fx.glyph);
  expect([...users.values()].filter((all) => all.length > 1).map((all) => all.map(([id]) => id))).toEqual([]);
});
