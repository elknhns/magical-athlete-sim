"use client";

import { useEffect, useRef, useState } from "react";
import type { GameEvent, Runner } from "./protocol";
import type { Logged } from "./useRoom";
import { STEP_MS } from "./useSteppedPositions";

/** How long to linger on an event before showing the next one. The server's showTime (pace.go) follows this. */
function pause(e: GameEvent): number {
  switch (e.type) {
    case "moved":
      // Let the token walk the whole way, a space at a time.
      return e.leap ? 850 : Math.max(650, Math.abs((e.to ?? 0) - (e.from ?? 0)) * STEP_MS + 150);
    case "swapped":
      return 950;
    case "rolled":
    case "ability":
    case "blocked":
    case "tile":
    case "tripped":
    case "skipped":
      return 500;
    case "drafted":
      return 1100; // the card flies to its player
    case "flipped":
      return 300;
    case "finished":
    case "ferried":
      return 700;
    default:
      return 0;
  }
}

/** With this many events waiting, stop pausing and catch up. */
const MAX_BACKLOG = 25;

export interface Playback {
  /** Events shown so far, oldest first. */
  shown: Logged[];
  /** Events still to show. */
  pending: GameEvent[];
  /** The runners as they were after the last shown event. */
  runners: Runner[];
  /** Racers that are going straight to their space, not along the track. */
  leaping: Set<string>;
}

/**
 * Reveals the events of a turn one at a time, so a roll, a move and every
 * ability it sets off can be followed on the track. The server's state is
 * always the end point: the runners are the server's, with everything that
 * hasn't been shown yet undone. Events from before the page loaded are
 * shown at once.
 */
export function usePlayback(log: Logged[], runners: Runner[]): Playback {
  const [played, setPlayed] = useState(() => log.at(-1)?.seq ?? 0);
  const playedAt = useRef(0);

  const next = log.find((x) => x.seq > played);
  const last = log.findLast((x) => x.seq <= played);

  useEffect(() => {
    if (!next) return;
    const backlog = log.length - log.indexOf(next);
    const wait = !last || backlog > MAX_BACKLOG ? 0 : Math.max(0, pause(last.event) - (Date.now() - playedAt.current));
    const id = setTimeout(() => {
      playedAt.current = Date.now();
      setPlayed(next.seq);
    }, wait);
    return () => clearTimeout(id);
  }, [log, next, last, played]);

  const shown = log.filter((x) => x.seq <= played);
  const pending = log.filter((x) => x.seq > played).map((x) => x.event);
  const latest = last?.event;
  const leaping = new Set(
    latest?.type === "swapped" ? latest.moves?.map((m) => m.racerId) : latest?.type === "moved" && latest.leap ? [latest.racerId!] : [],
  );
  return { shown, pending, runners: undo(runners, pending), leaping };
}

/** The runners as they were before these events. */
function undo(runners: Runner[], events: GameEvent[]): Runner[] {
  const before = new Map(runners.map((r) => [r.racerId, { ...r }]));
  for (const e of [...events].reverse()) {
    for (const m of e.moves ?? []) {
      const r = before.get(m.racerId);
      if (r) r.pos = m.from;
    }
    const r = e.racerId ? before.get(e.racerId) : undefined;
    if (!r) continue;
    switch (e.type) {
      case "moved":
        r.pos = e.from ?? 0;
        break;
      case "finished":
        r.place = 0;
        break;
      case "ferried":
        r.out = false;
        break;
      case "tripped":
        r.tripped = false;
        break;
      case "skipped":
        if (!e.ability) r.tripped = true;
        break;
      case "flipped":
        r.falling = !!e.value;
        break;
      case "tile":
        if (e.tile === "laurel") r.laurels = Math.max(0, (r.laurels ?? 0) - 1);
        break;
    }
  }
  return runners.map((r) => before.get(r.racerId)!);
}
