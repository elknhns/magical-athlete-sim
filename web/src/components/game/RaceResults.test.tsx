import { act, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { lookup } from "@/lib/names";
import { roomFor } from "@/testing";
import { RaceResults } from "./RaceResults";

beforeEach(() => {
  vi.useFakeTimers();
});

const room = roomFor("a", {
  race: 2,
  players: [
    { id: "a", score: 3, racers: ["hare", "tortoise"], used: ["hare", "tortoise"] },
    { id: "b", score: 5, racers: ["kraken", "echo"], used: ["kraken", "echo"] },
  ],
  results: [
    {
      number: 2,
      board: "meadow-run",
      placings: [
        { playerId: "b", racerId: "echo", place: 1, points: 4, laurels: 1 },
        { playerId: "a", racerId: "tortoise", place: 0, points: 0 },
      ],
    },
  ],
});
room.players = room.players.map((p) => ({ ...p, ready: false }));

test("the points of the race are added, then the places change, and then you can be ready", () => {
  const send = vi.fn();
  render(<RaceResults room={room} l={lookup(room)} secondsLeft={null} timer={null} send={send} />);
  const wait = (ms: number) => {
    for (let t = 0; t < ms; t += 100) act(() => vi.advanceTimersByTime(100));
  };
  const rows = () => screen.getAllByRole("listitem").filter((x) => x.classList.contains("leader")).map((x) => [x.style.transform, x.textContent]);
  const button = () => screen.queryByRole("button", { name: "Ready for race 3", hidden: true })!;
  const hidden = () => !!button().closest(".invisible");

  // Ann led by 3 to 0.
  expect(rows()).toEqual([["translateY(62px)", expect.stringMatching(/^2Ben.*\+50/)], ["translateY(0px)", expect.stringMatching(/^1You.*3/)]]);
  wait(2600);
  expect(rows()[0]).toEqual(["translateY(62px)", expect.stringMatching(/^2Ben.*5Not ready$/)]);
  expect(hidden()).toBe(true);
  wait(500);
  expect(rows().map(([at]) => at)).toEqual(["translateY(0px)", "translateY(62px)"]);
  expect(hidden()).toBe(true);
  wait(1100);
  expect(hidden()).toBe(false);
  button().click();
  expect(send).toHaveBeenCalledWith({ type: "ready", ready: true });
});
