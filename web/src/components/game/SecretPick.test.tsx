import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { lookup } from "@/lib/names";
import { roomFor } from "@/testing";
import { SecretPick } from "./SecretPick";

const open = (room: ReturnType<typeof roomFor>) => {
  const send = vi.fn();
  render(<SecretPick room={room} l={lookup(room)} secondsLeft={null} timer={null} send={send} onCard={() => {}} />);
  return send;
};

test("choose a racer, then lock it in", async () => {
  const send = open(roomFor("a", {}));
  await userEvent.click(screen.getByRole("button", { name: /The Hare/ }));
  expect(send).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Lock in The Hare" }));
  expect(send).toHaveBeenCalledWith({ type: "secretPick", racerId: "hare" });
});

test("a racer that has raced can't race again", () => {
  open(roomFor("a", { players: [{ id: "a", score: 3, racers: ["hare", "tortoise"], used: ["hare"] }] }));
  expect(screen.getByRole<HTMLButtonElement>("button", { name: /The Hare/ }).disabled).toBe(true);
});

test("a spectator sees who is ready, and has nothing to pick", () => {
  open(roomFor("", { picked: ["a"] }));
  expect(screen.getAllByText("Ready")).toHaveLength(1);
  expect(screen.getAllByText("Picking")).toHaveLength(1);
  expect(screen.queryByRole("button", { name: /Lock in|Choose/ })).toBeNull();
});
