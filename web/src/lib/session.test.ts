import { expect, test } from "vitest";
import { wsUrl } from "./api";
import { forgetSeat, getSeat, normalizeCode, saveSeat, visitorId, watchSeat } from "./session";

test("room codes are four capital letters", () => {
  expect(normalizeCode(" ab-c1dE")).toBe("ABCD");
});

test("a browser keeps the id it made up", () => {
  const id = visitorId();
  expect(id).toMatch(/^[0-9a-f]{32}$/); // what the server takes
  expect(visitorId()).toBe(id);
});

test("one seat is kept per room", () => {
  const seat = { code: "ABCD", playerId: "a", token: "t" };
  saveSeat(seat);
  saveSeat({ ...seat, code: "WXYZ" });
  expect(getSeat("abcd")).toEqual(seat);
  forgetSeat("ABCD");
  expect(getSeat("ABCD")).toBeNull();
  expect(getSeat("WXYZ")).not.toBeNull();
});

test("a player connects with a token, a spectator asks to watch", () => {
  const player = new URL(wsUrl("ABCD", "t"));
  expect([player.protocol, player.searchParams.get("token"), player.searchParams.has("watch")]).toEqual(["ws:", "t", false]);
  const spectator = new URL(wsUrl("ABCD", watchSeat("ABCD").token));
  expect([spectator.searchParams.has("token"), spectator.searchParams.has("watch")]).toEqual([false, true]);
});
