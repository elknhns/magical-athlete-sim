import { expect, test } from "vitest";
import { RACERS } from "@/lib/content";
import { fillUp } from "./Simulate";

test("filling up keeps what was chosen and gives nobody the same racer", () => {
  const teams = fillUp([["hare", "loki"], [], ["echo"], [], []]);
  expect(teams.map((t) => t.length)).toEqual([4, 4, 4, 4, 4]);
  expect(teams[0].slice(0, 2)).toEqual(["hare", "loki"]);
  expect(teams[2][0]).toBe("echo");
  const all = teams.flat();
  expect(new Set(all).size).toBe(20);
  expect(all.every((id) => RACERS.some((r) => r.id === id))).toBe(true);
});
