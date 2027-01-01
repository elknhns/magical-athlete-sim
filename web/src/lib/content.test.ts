import { expect, test } from "vitest";
import { boardById, hopped, nextSpace, stepsTo, type Way } from "./content";

const board = boardById("mount-meru"); // forks at 7, and the roads meet again on 26

/** Every space a racer steps on. */
function walk(from: number, to: number, way?: Way): number[] {
  const steps = [];
  for (let at = from; at !== to; ) steps.push((at = nextSpace(board, at, to, way)));
  return steps;
}

test("Springheel goes over the corners of the road that he takes", () => {
  const mountain = { high: true, hops: true };
  expect(walk(6, 31, mountain)).toEqual([19, 20, 27, 29, 30, 31]);
  expect(stepsTo(board, 6, 31, mountain)).toBe(6);
  expect(walk(6, 17, { hops: true })).toEqual([8, 9, 12, 16, 17]);
  // Stopped on a corner, he stands on it.
  expect(walk(8, 10, { hops: true })).toEqual([9, 10]);
});

test("only a step over a corner is a vault", () => {
  const river = { hops: true };
  expect([8, 9, 12].map((at) => hopped(board, 6, at, river))).toEqual([true, false, true]);
  expect(hopped(board, 7, 8, river)).toBe(false); // he started on that corner
  expect(hopped(board, 6, 8, {})).toBe(false);
});

test("others take every step, on either road", () => {
  expect(walk(6, 15, { high: true })).toEqual([7, 14, 15]);
  expect(stepsTo(board, 6, 15, { high: true })).toBe(3);
  expect(stepsTo(board, 6, 9)).toBe(3);
});
