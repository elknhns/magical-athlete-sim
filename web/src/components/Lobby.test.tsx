import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { roomFor } from "@/testing";
import { Lobby } from "./Lobby";

const open = (room: ReturnType<typeof roomFor>) => {
  const send = vi.fn();
  const onSit = vi.fn();
  render(<Lobby room={room} send={send} onSit={onSit} />);
  return { send, onSit };
};

test("only the host can start", async () => {
  const { send } = open(roomFor("a"));
  await userEvent.click(screen.getByRole("button", { name: "Start the draft" }));
  expect(send).toHaveBeenCalledWith({ type: "start" });
});

test("the host can have the racers dealt instead of drafted", async () => {
  const { send } = open(roomFor("a"));
  await userEvent.click(screen.getByRole("button", { name: "Dealt at random" }));
  expect(send).toHaveBeenCalledWith({ type: "settings", settings: { ...roomFor("a").settings, dealt: true } });
  open({ ...roomFor("a"), settings: { ...roomFor("a").settings, dealt: true } });
  expect(screen.getByRole("button", { name: "Deal the racers" })).toBeTruthy();
});

test("a guest waits, and can leave", async () => {
  const { send } = open(roomFor("b"));
  expect(screen.queryByRole("button", { name: "Start the draft" })).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Leave room" }));
  expect(send).toHaveBeenCalledWith({ type: "leave" });
});

test("a spectator can only stop, or take a seat", async () => {
  const { send, onSit } = open({ ...roomFor(""), watchers: 2 });
  expect(screen.getByText("2 watching")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Stop watching" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Leave|Start|Remove|Add a bot/ })).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Take a seat" }));
  expect(onSit).toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
});

test("there's no seat to take in a full room", () => {
  open({ ...roomFor(""), maxPlayers: 2 });
  expect(screen.queryByRole("button", { name: "Take a seat" })).toBeNull();
});

test("the lobby only promises the boards that a match gets to", () => {
  const room = roomFor("a");
  const boards = ["meadow-run", "serpent-path", "crossroads", "sungai", "beanstalk", "fairy-rings"];
  const rotate = (n: number) => ({ ...room, settings: { ...room.settings, boardMode: "rotate" as const, boards: boards.slice(0, n) } });
  const { rerender } = render(<Lobby room={rotate(6)} send={vi.fn()} onSit={vi.fn()} />);
  const all = "In this order: Meadow Run, Serpent Path, Crossroads, Temple of Gongs.";
  expect(screen.getByText(`${all} A match has 4 races, so the other 2 aren’t played.`)).toBeTruthy();
  rerender(<Lobby room={rotate(5)} send={vi.fn()} onSit={vi.fn()} />);
  expect(screen.getByText(`${all} A match has 4 races, so the other one isn’t played.`)).toBeTruthy();
  rerender(<Lobby room={rotate(4)} send={vi.fn()} onSit={vi.fn()} />);
  expect(screen.getByText(all)).toBeTruthy();
});

test("every board says which special tiles it has", () => {
  open(roomFor("a"));
  for (const name of [
    /^Meadow Run\s*No special tiles$/,
    /^Beanstalk\s*Tiles: laurel, beanstalk, giant's boot$/,
    /^Mountain Pass\s*Tiles: tailwind, pitfall, laurel, trip tile, roll check$/,
  ]) {
    expect(screen.getByRole("button", { name })).toBeTruthy();
  }
});

test("everyone has to be ready before the host can start", async () => {
  const room = (youId: "a" | "b") => ({ ...roomFor(youId), players: roomFor(youId).players.map((p) => ({ ...p, ready: p.id === "a" })) });
  open(room("a"));
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Waiting for Ben to be ready" }).disabled).toBe(true);
  const { send } = open(room("b"));
  await userEvent.click(screen.getByRole("button", { name: "I’m ready" }));
  expect(send).toHaveBeenCalledWith({ type: "ready", ready: true });
});
