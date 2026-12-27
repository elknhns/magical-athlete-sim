import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { logged, runner } from "@/testing";
import { usePlayback } from "./usePlayback";
import type { Logged } from "./useRoom";

beforeEach(() => {
  vi.useFakeTimers();
});

const play = (log: Logged[], runners = [runner("hare", 5)]) =>
  renderHook((p: { log: Logged[]; runners: typeof runners }) => usePlayback(p.log, p.runners), { initialProps: { log, runners } });
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

const turn = logged({ type: "rolled", racerId: "hare", value: 3 }, { type: "moved", racerId: "hare", from: 0, to: 3 }, { type: "moved", racerId: "hare", from: 3, to: 5, tile: "tailwind" });

test("what happened before the page loaded isn't played again", () => {
  const { result } = play(turn);
  expect(result.current.pending).toEqual([]);
  expect(result.current.now).toBeUndefined();
  expect(result.current.runners[0].pos).toBe(5);
});

test("a turn is shown one event at a time, with the racer where it was by then", () => {
  const { result, rerender } = play([], [runner("hare", 0)]);
  rerender({ log: turn, runners: [runner("hare", 5)] });
  wait(0);
  expect(result.current.now?.event.type).toBe("rolled");
  expect(result.current.runners[0].pos).toBe(0);
  wait(1200);
  expect(result.current.now?.event.to).toBe(3);
  expect(result.current.runners[0].pos).toBe(3);
  wait(3 * 500 + 450);
  expect(result.current.runners[0].pos).toBe(5);
  expect(result.current.sliding).toEqual(new Set(["hare"]));
  wait(5000);
  expect(result.current.now).toBeUndefined();
  expect(result.current.pending).toEqual([]);
});

test("a laurel, a trip and a finish aren't given away early", () => {
  const { result, rerender } = play([], [runner("hare", 0)]);
  const log = logged({ type: "rolled", racerId: "hare", value: 1 }, { type: "tile", racerId: "hare", tile: "laurel" }, { type: "tripped", racerId: "hare" }, { type: "finished", racerId: "hare", place: 1 });
  rerender({ log, runners: [runner("hare", 0, { laurels: 1, tripped: true, place: 1 })] });
  wait(0);
  expect(result.current.runners[0]).toMatchObject({ laurels: 0, tripped: false, place: 0 });
});

test("far behind, it catches up without pausing", () => {
  const { result, rerender } = play([], [runner("hare", 0)]);
  const log = logged(...Array.from({ length: 40 }, () => ({ type: "tripped" as const, racerId: "hare" })));
  rerender({ log, runners: [runner("hare", 0)] });
  for (let i = 0; i < 16; i++) wait(0);
  expect(result.current.pending.length).toBeLessThanOrEqual(25);
});
