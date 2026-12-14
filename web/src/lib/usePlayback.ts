"use client";

import { useEffect, useRef, useState } from "react";
import type { GameEvent, RunnerView } from "./protocol";
import type { Logged } from "./useRoom";
import { STEP_MS } from "./useSteppedPositions";

/** How long to linger on an event before showing the next one. */
function pause(e: GameEvent): number {
  switch (e.type) {
    case "moved":
      // Let the token walk the whole way, a space at a time.
      return Math.max(650, Math.abs((e.to ?? 0) - (e.from ?? 0)) * STEP_MS + 150);
    case "rolled":
    case "ability":
    case "tripped":
    case "skipped":
      return 500;
    case "finished":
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
  runners: RunnerView[];
}

/**
 * Reveals the events of a turn one at a time, so a roll, a move and every
 * ability it sets off can be followed on the track. The server's state is
 * always the end point: the runners are its positions with the moves that
 * haven't been shown yet undone. Events from before the page loaded are
 * shown at once.
 */
export function usePlayback(log: Logged[], runners: RunnerView[]): Playback {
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

  // Undo what hasn't been shown yet, newest first.
  const pos = new Map(runners.map((r) => [r.racerId, { ...r }]));
  for (const e of [...pending].reverse()) {
    const r = "racerId" in e ? pos.get(e.racerId) : undefined;
    if (!r) continue;
    if (e.type === "moved") r.pos = e.from ?? 0;
    if (e.type === "finished") r.place = 0;
  }
  return { shown, pending, runners: runners.map((r) => pos.get(r.racerId)!) };
}
