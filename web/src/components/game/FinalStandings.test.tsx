import { act, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { lookup } from "@/lib/names";
import type { MatchView } from "@/lib/protocol";
import { roomFor } from "@/testing";
import { FinalStandings, finishers } from "./FinalStandings";

afterEach(() => {
  vi.useRealTimers();
});

const scores = (...all: number[]) => ({ players: all.map((score, i) => ({ id: `p${i}`, score, racers: [], used: [] })), results: [] }) as unknown as MatchView;
const places = (...all: number[]) => finishers(scores(...all)).map((f) => [f.id, f.place]);

test("players with as many points share a place", () => {
  expect(places(3, 9, 5)).toEqual([["p1", 1], ["p2", 2], ["p0", 3]]);
  expect(places(9, 4, 9, 4, 1)).toEqual([["p0", 1], ["p2", 1], ["p1", 3], ["p3", 3], ["p4", 5]]);
});

test("the podium fills up from 2nd to 1st, and then every track shows with its own podium", () => {
  vi.useFakeTimers();
  const match = {
    race: 2,
    winners: ["b"],
    players: [
      { id: "a", score: 3, racers: ["hare", "tortoise"], used: ["hare", "tortoise"] },
      { id: "b", score: 6, racers: ["kraken", "echo"], used: ["kraken", "echo"] },
    ],
    results: [
      { number: 1, board: "beanstalk", placings: [{ playerId: "a", racerId: "hare", place: 1, points: 3 }, { playerId: "b", racerId: "kraken", place: 2, points: 1 }] },
      { number: 2, board: "meadow-run", placings: [{ playerId: "b", racerId: "echo", place: 1, points: 4, laurels: 1 }, { playerId: "a", racerId: "tortoise", place: 0, points: 0 }] },
      { number: 3, board: "crossroads", placings: [{ playerId: "a", racerId: "hare", place: 0, points: 0 }] },
    ],
  };
  const room = { ...roomFor("a", match), phase: "matchEnd" as const };
  const send = vi.fn();
  const onCard = vi.fn();
  render(<FinalStandings room={room} l={lookup(room)} send={send} onCard={onCard} />);

  const wait = (ms: number) => {
    for (let t = 0; t < ms; t += 50) act(() => vi.advanceTimersByTime(50));
  };
  const at = (place: number) => document.querySelector(`[data-place="${place}"]`)!.textContent;
  const ceremony = () => !!document.querySelector(".ceremony");
  // Nobody is named before their points have been counted.
  wait(1400);
  expect([at(2), at(1)]).toEqual(["??2nd0 pts", "??1st0 pts"]);
  wait(2450);
  expect([at(2), at(1)]).toEqual(["You2nd3 pts", "??1st0 pts"]);
  wait(1400 + 700 + 3000);
  expect(at(1)).toBe("??1st6 pts");
  wait(900);
  expect(at(1)).toBe("Ben1st6 pts");
  expect(ceremony()).toBe(true);
  wait(2200);
  expect(ceremony()).toBe(false);
  expect(screen.queryByRole("button", { name: "Skip" })).toBeNull();

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Ben wins!");
  const steps = within(screen.getByRole("list", { name: "Podium" })).getAllByRole("listitem");
  expect(steps.map((s) => s.textContent)).toEqual(["Ben1st6 pts", "You2nd3 pts"]);
  // The racer that earned the most stands on the step.
  const [star] = within(steps[0]).getAllByRole("button");
  expect(star.getAttribute("aria-label")).toBe("Echo");
  star.click();
  expect(onCard).toHaveBeenCalledWith("echo");

  const tracks = [...screen.getByRole("list", { name: "Race by race" }).children].map((t) => [within(t as HTMLElement).getByRole("heading").textContent, t.textContent]);
  expect(tracks).toEqual([
    ["Beanstalk", expect.stringMatching(/1st\+3You.*2nd\+1Ben$/)],
    ["Meadow Run", expect.stringMatching(/1st\+4Ben$/)],
    ["Crossroads", expect.stringMatching(/Nobody finished$/)],
  ]);
  screen.getByRole("button", { name: "Back to the lobby for a rematch" }).click();
  expect(send).toHaveBeenCalledWith({ type: "backToLobby" });
});

test("the ceremony can be skipped", () => {
  const room = roomFor("a", { winners: ["a"], players: [{ id: "a", score: 5, racers: ["hare"], used: [] }, { id: "b", score: 2, racers: ["echo"], used: [] }] });
  render(<FinalStandings room={room} l={lookup(room)} send={vi.fn()} onCard={vi.fn()} />);
  expect(document.querySelector(".ceremony")).toBeTruthy();
  act(() => screen.getByRole("button", { name: "Skip" }).click());
  expect(document.querySelector(".ceremony")).toBeNull();
  expect(screen.getByRole("list", { name: "Podium" }).textContent).toBe("You1st5 ptsBen2nd2 pts");
});
