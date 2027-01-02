import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { lookup } from "@/lib/names";
import type { Decision } from "@/lib/protocol";
import { roomFor, runner } from "@/testing";
import { TurnSheet } from "./TurnSheet";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

function open({ decision, active = "a", moving }: { decision?: Decision; active?: "a" | "b"; moving?: string } = {}) {
  const runners = [runner("hare", 3), runner("medusa", 5, { playerId: "b" })];
  const room = { ...roomFor("a", { runners, activePlayerId: active, activeRacerId: active === "a" ? "hare" : "medusa", decision }), phase: "racing" as const };
  const send = vi.fn();
  render(<TurnSheet room={room} l={lookup(room)} secondsLeft={null} timer={null} moving={moving} onThrow={() => {}} send={send} />);
  return send;
}
const turnOn = () => fireEvent.click(screen.getByRole("switch", { name: "Auto roll" }));
const wait = () => act(() => vi.advanceTimersByTime(5000));

test("auto roll rolls once on your turn, and is remembered", () => {
  const send = open();
  wait();
  expect(send).not.toHaveBeenCalled();
  turnOn();
  wait();
  expect(send).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledWith({ type: "roll", throw: expect.any(Number) });
  expect(localStorage.getItem("mm.autoRoll")).toBe("true");
});

test("auto roll leaves every choice to you", () => {
  const send = open({ decision: { playerId: "a", racerId: "hare", kind: "push", roll: 3, last: 3 } });
  turnOn();
  wait();
  expect(send).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Move 3" })).toBeTruthy();
});

test("auto roll also throws a die that an ability demands", () => {
  const send = open({ decision: { playerId: "a", racerId: "hare", kind: "throw" } });
  turnOn();
  wait();
  expect(send).toHaveBeenCalledWith({ type: "decide", use: true, throw: expect.any(Number) });
});

test("auto roll waits for your turn, and until the last move has been shown", () => {
  const other = open({ active: "b" });
  turnOn();
  wait();
  expect(other).not.toHaveBeenCalled();
  const moving = open({ moving: "medusa" });
  wait();
  expect(moving).not.toHaveBeenCalled();
});
