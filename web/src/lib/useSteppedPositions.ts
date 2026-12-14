"use client";

import { useEffect, useRef, useState } from "react";
import type { RunnerView } from "./protocol";

/** How long a token takes to walk one space. */
export const STEP_MS = 500;

/**
 * Walks each racer to its new space one space at a time, so a token
 * follows the track around the bends instead of cutting across. Returns
 * the space to draw each racer on, and which racers are mid-walk.
 */
export function useSteppedPositions(runners: RunnerView[]): { pos: Map<string, number>; walking: Set<string> } {
  const key = runners.map((r) => `${r.racerId}:${r.pos}`).join(",");
  const [pos, setPos] = useState(() => parse(key));
  const current = useRef(pos);

  useEffect(() => {
    const target = parse(key);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      const cur = current.current;
      const next = new Map<string, number>();
      let again = false;
      for (const [id, want] of target) {
        const at = cur.get(id);
        if (at === undefined || at === want) {
          next.set(id, want); // new racers appear where they are
          continue;
        }
        const step = at + Math.sign(want - at);
        next.set(id, step);
        if (step !== want) again = true;
      }
      current.current = next;
      setPos(next);
      if (again) timer = setTimeout(tick, STEP_MS);
    };
    tick();
    return () => clearTimeout(timer);
  }, [key]);

  const walking = new Set<string>();
  for (const r of runners) if (pos.get(r.racerId) !== r.pos) walking.add(r.racerId);
  return { pos, walking };
}

function parse(key: string): Map<string, number> {
  const m = new Map<string, number>();
  if (!key) return m;
  for (const part of key.split(",")) {
    const i = part.lastIndexOf(":");
    m.set(part.slice(0, i), Number(part.slice(i + 1)));
  }
  return m;
}
