// The changes to racers and boards, and which of them this browser has seen.
import changelog from "../../../content/changelog.json";
import type { ChangelogEntry } from "./gen/content";

/** Every entry, newest first. */
export const CHANGELOG = changelog as ChangelogEntry[];

/** The version of the rules this page plays by. */
export const VERSION = CHANGELOG[0].version;

const SEEN_KEY = "mm.news";
const LATEST = CHANGELOG[0].id;

const listeners = new Set<() => void>();
/** What was seen on this page when storage is blocked: then a reload shows it again. */
let seen: string | null = null;

export function getSeen(): string | null {
  try {
    return localStorage.getItem(SEEN_KEY) ?? seen;
  } catch {
    return seen;
  }
}

/** For the page as exported, which can't know: nothing is news yet. */
export const seenOnServer = () => LATEST;

export function markSeen() {
  seen = LATEST;
  try {
    localStorage.setItem(SEEN_KEY, LATEST);
    seen = null;
  } catch {
    // Private mode or storage blocked.
  }
  listeners.forEach((l) => l());
}

/** Calls back when something is seen, here or in another tab. */
export function onSeen(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** The entries above the last one seen: all of them for someone new. */
export function unseen(entries: ChangelogEntry[], seenId: string | null): ChangelogEntry[] {
  const i = entries.findIndex((e) => e.id === seenId);
  return i < 0 ? entries : entries.slice(0, i);
}

/** Splits a text in what it shares with the other at both ends, and the words between that differ. */
export function differing(text: string, other: string): [start: string, words: string, end: string] {
  const a = text.split(" ");
  const b = other.split(" ");
  const most = Math.min(a.length, b.length);
  let start = 0;
  while (start < most && a[start] === b[start]) start++;
  let end = 0;
  while (end < most - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  return [a.slice(0, start).join(" "), a.slice(start, a.length - end).join(" "), a.slice(a.length - end).join(" ")];
}
