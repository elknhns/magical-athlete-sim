import { afterEach, expect, test, vi } from "vitest";
import type { ChangelogEntry } from "./gen/content";
import { CHANGELOG, differing, getSeen, markSeen, onSeen, unseen } from "./news";

afterEach(() => vi.restoreAllMocks());

const entries = ["c", "b", "a"].map((id): ChangelogEntry => ({ id, version: "1.0", date: "2026-01-01", title: id, changes: [] }));
const ids = (seen: string | null) => unseen(entries, seen).map((e) => e.id);

test("only what came after the last seen entry is news", () => {
  expect(ids("c")).toEqual([]);
  expect(ids("b")).toEqual(["c"]);
  expect(ids("a")).toEqual(["c", "b"]);
});

test("someone new, or with an entry that is gone, gets everything", () => {
  expect(ids(null)).toEqual(["c", "b", "a"]);
  expect(ids("gone")).toEqual(["c", "b", "a"]);
});

test("seen news is remembered", () => {
  const heard = vi.fn();
  const stop = onSeen(heard);
  expect(getSeen()).toBeNull();
  markSeen();
  stop();
  expect(heard).toHaveBeenCalledOnce();
  expect(unseen(CHANGELOG, getSeen())).toEqual([]);
});

test("without storage, it is remembered until the page is reloaded", () => {
  const blocked = () => {
    throw new Error("blocked");
  };
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
  expect(getSeen()).toBeNull();
  markSeen();
  expect(unseen(CHANGELOG, getSeen())).toEqual([]);
});

test("the words that differ are found", () => {
  expect(differing("move back 6 instead.", "move back 4 instead.")).toEqual(["move back", "6", "instead."]);
  expect(differing("rolls a 1, it trips.", "rolls a 1 on any die, it trips.")).toEqual(["rolls a", "1,", "it trips."]);
  expect(differing("go go", "go")).toEqual(["go", "go", ""]);
  expect(differing("go", "go go")).toEqual(["go", "", ""]);
});
