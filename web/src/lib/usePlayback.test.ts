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

test("points that abilities move aren't given away early", () => {
  const { result, rerender } = play([], [runner("tuyul", 0), runner("quixote", 0, { coins: 3 })]);
  const log = logged({ type: "rolled", racerId: "tuyul", value: 1 }, { type: "ability", racerId: "tuyul", target: "quixote", value: 1 }, { type: "rolled", racerId: "quixote", value: 6 }, { type: "ability", racerId: "quixote", value: 1 });
  rerender({ log, runners: [runner("tuyul", 0, { coins: 1 }), runner("quixote", 0, { coins: 3 })] });
  const coins = () => result.current.runners.map((r) => r.coins);
  wait(0);
  expect(coins()).toEqual([0, 3]);
  wait(1200);
  expect(coins()).toEqual([1, 2]);
  // Tuyul's theft, and then the point that breaks off for all to see.
  wait(1500 + 1800);
  wait(1200);
  expect(coins()).toEqual([1, 3]);
});

test("the points that Davy Jones sinks are lost only when he drags the racer down", () => {
  const { result, rerender } = play([], [runner("davyjones", 0), runner("hare", 0)]);
  const log = logged({ type: "rolled", racerId: "hare", value: 1 }, { type: "ability", racerId: "davyjones", target: "hare", value: 2 });
  rerender({ log, runners: [runner("davyjones", 0), runner("hare", 0, { coins: -2 })] });
  const coins = () => result.current.runners.map((r) => r.coins ?? 0);
  wait(0);
  expect(coins()).toEqual([0, 0]);
  wait(1200);
  expect(coins()).toEqual([0, -2]);
});

test("a trip counts for Surtr once it has been shown, and for the Einherji once he gets up", () => {
  const before = [runner("einherji", 5), runner("surtr", 2, { playerId: "b", tokens: 1 })];
  const { result, rerender } = play([], before);
  const log = logged({ type: "rolled", racerId: "einherji", value: 3 }, { type: "tripped", racerId: "einherji", ability: "einherji" });
  const after = runner("surtr", 2, { playerId: "b", tokens: 2 });
  rerender({ log, runners: [runner("einherji", 5, { tripped: true, rising: true, tokens: 2 }), after] });
  wait(0);
  expect(result.current.runners.map((r) => r.tokens)).toEqual([0, 1]);
  wait(1200);
  expect(result.current.runners.map((r) => r.tokens)).toEqual([0, 2]);
  wait(900);
  const up = { seq: 3, event: { type: "skipped" as const, racerId: "einherji", value: 2 } };
  rerender({ log: [...log, up], runners: [runner("einherji", 5, { tokens: 2 }), after] });
  expect(result.current.runners[0]).toMatchObject({ tokens: 0, tripped: true });
  wait(0);
  expect(result.current.runners[0]).toMatchObject({ tokens: 2 });
  expect(result.current.runners[0].tripped).toBeFalsy();
});

test("Davy Jones goes to the start together with the racer he drags", () => {
  const { result, rerender } = play([], [runner("davyjones", 7), runner("phaethon", 8)]);
  const log = logged(
    { type: "moved", racerId: "phaethon", from: 8, to: 0, leap: true, ability: "davyjones" },
    { type: "flipped", racerId: "phaethon", value: 1 },
    { type: "moved", racerId: "davyjones", from: 7, to: 0, leap: true, ability: "davyjones" },
  );
  rerender({ log, runners: [runner("davyjones", 0), runner("phaethon", 0)] });
  wait(0);
  expect(result.current.runners.map((r) => r.pos)).toEqual([0, 0]);
  expect(result.current.leaping).toEqual(new Set(["davyjones", "phaethon"]));
  wait(1500);
  expect(result.current.now?.event.type).toBe("flipped");
  expect(result.current.runners.map((r) => r.pos)).toEqual([0, 0]);
  wait(300);
  wait(0);
  expect(result.current.now).toBeUndefined();
});

test("Sisyphus' bonus doesn't give away his roll", () => {
  const start = [runner("sisyphus", 9, { tokens: 2 })];
  const { result, rerender } = play([], start);
  const tokens = () => result.current.runners[0].tokens;
  const up = logged({ type: "rolled", racerId: "sisyphus", value: 4 }, { type: "ability", racerId: "sisyphus", value: 6 });
  rerender({ log: up, runners: [runner("sisyphus", 9, { tokens: 3 })] });
  wait(0);
  expect(tokens()).toBe(2);
  wait(1200);
  expect(tokens()).toBe(3);
  wait(3000);
  const down = logged(...up.map((x) => x.event), { type: "rolled", racerId: "sisyphus", value: 1 }, { type: "ability", racerId: "sisyphus", value: -3 });
  rerender({ log: down, runners: [runner("sisyphus", 9)] });
  wait(0);
  expect(tokens()).toBe(3);
  wait(1200);
  expect(tokens() ?? 0).toBe(0);
});

test("the Hare is asleep from when he dozes off until he has skipped a turn", () => {
  const { result, rerender } = play([], [runner("hare", 5)]);
  const asleep = () => !!result.current.runners[0].asleep;
  const log = logged({ type: "rolled", racerId: "hare", value: 7, dice: [4, 3] }, { type: "slept", racerId: "hare" });
  rerender({ log, runners: [runner("hare", 5, { asleep: true })] });
  wait(0);
  expect(asleep()).toBe(false);
  wait(1200);
  expect(asleep()).toBe(true);
  wait(1500);
  const later = logged(...log.map((x) => x.event), { type: "rolled", racerId: "echo", value: 2 }, { type: "skipped", racerId: "hare", ability: "hare" });
  rerender({ log: later, runners: [runner("hare", 5)] });
  wait(0);
  expect(asleep()).toBe(true);
  wait(1200);
  expect(asleep()).toBe(false);
});

test("Remora goes along with the racer she rides on, also where a tile takes it", () => {
  const log = logged({ type: "ability", racerId: "remora", target: "hare" }, { type: "moved", racerId: "hare", from: 2, to: 5 }, { type: "moved", racerId: "hare", from: 5, to: 3, tile: "pitfall" }, { type: "moved", racerId: "remora", from: 2, to: 3, ability: "remora" });
  const { result, rerender } = play([], [runner("hare", 2), runner("remora", 2)]);
  rerender({ log, runners: [runner("hare", 3), runner("remora", 3)] });
  const seen: number[][] = [];
  for (let i = 0; i < 80; i++) {
    const at = result.current.runners.map((r) => r.pos);
    if (at.join() !== seen.at(-1)?.join()) seen.push(at);
    wait(100);
  }
  expect(seen).toEqual([[2, 2], [5, 5], [3, 3]]);
});

test("Bunyan leaves no footprint on a tile that moves him on", () => {
  const log = logged({ type: "moved", racerId: "bunyan", from: 3, to: 5 }, { type: "tile", racerId: "bunyan", tile: "tailwind", value: 2 }, { type: "moved", racerId: "bunyan", from: 5, to: 7, tile: "tailwind" });
  const { result, rerender } = play([], [{ ...runner("bunyan", 3), prints: [{ pos: 1 }] }]);
  rerender({ log, runners: [{ ...runner("bunyan", 7), prints: [{ pos: 1 }, { pos: 3 }] }] });
  wait(100);
  expect(result.current.now?.event.to).toBe(5);
  expect(result.current.runners[0].prints).toEqual([{ pos: 1 }, { pos: 3 }]);
  wait(9000);
  expect(result.current.runners[0].prints).toEqual([{ pos: 1 }, { pos: 3 }]);
});

test("Bunyan leaves a footprint only once he has gone", () => {
  const log = logged({ type: "rolled", racerId: "bunyan", value: 3 }, { type: "moved", racerId: "bunyan", from: 4, to: 7 });
  const { result, rerender } = play([], [{ ...runner("bunyan", 4), prints: [{ pos: 1 }] }]);
  rerender({ log, runners: [{ ...runner("bunyan", 7), prints: [{ pos: 1 }, { pos: 4 }] }] });
  wait(100);
  expect(result.current.runners[0].prints).toEqual([{ pos: 1 }]);
  wait(5000);
  expect(result.current.runners[0].prints).toEqual([{ pos: 1 }, { pos: 4 }]);
});
