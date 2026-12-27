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
