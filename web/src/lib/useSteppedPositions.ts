"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Runner } from "./protocol";

/** How long a token takes to walk one space. */
export const STEP_MS = 500;
/** The same when it is blown or pushed. */
export const SLIDE_MS = 150;

/**
 * Walks each racer to its new space one space at a time, so a token
 * follows the track around the corners instead of cutting across. Leaping
 * racers go straight there, and everyone does without motion. Sliding
 * racers take the track too, only faster. Returns
 * the space to draw each racer on, and which racers are mid-walk. Every
 * step on foot is reported to onStep.
 */
export function useSteppedPositions(runners: Runner[], leaping: Set<string>, sliding: Set<string>, onStep?: (racerId: string) => void): { pos: Map<string, number>; walking: Set<string> } {
  const key = runners.map((r) => `${r.racerId}:${r.pos}${leaping.has(r.racerId) ? "!" : sliding.has(r.racerId) ? "~" : ""}`).join(",");
  const [pos, setPos] = useState(() => parse(key).pos);
  const current = useRef(pos);
  const stepped = useEffectEvent((racerId: string) => onStep?.(racerId));

  useEffect(() => {
    const { pos: target, leaps } = parse(key);
    const slid = key.includes("~");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      const cur = current.current;
      const next = new Map<string, number>();
      let again = false;
      for (const [id, want] of target) {
        const at = cur.get(id);
        if (at === undefined || at === want || still || leaps.has(id)) {
          if (still && at !== undefined && at !== want && !leaps.has(id) && !slid) stepped(id);
          next.set(id, want); // new racers appear where they are, leaping ones go straight there
          continue;
        }
        const step = at + Math.sign(want - at);
        next.set(id, step);
        if (!slid) stepped(id);
        if (step !== want) again = true;
      }
      current.current = next;
      setPos(next);
      if (again) timer = setTimeout(tick, slid ? SLIDE_MS : STEP_MS);
    };
    tick();
    return () => clearTimeout(timer);
  }, [key]);

  const walking = new Set<string>();
  for (const r of runners) if (pos.get(r.racerId) !== r.pos) walking.add(r.racerId);
  return { pos, walking };
}

function parse(key: string): { pos: Map<string, number>; leaps: Set<string> } {
  const pos = new Map<string, number>();
  const leaps = new Set<string>();
  for (const part of key ? key.split(",") : []) {
    const [id, at] = part.split(":");
    pos.set(id, parseInt(at, 10));
    if (at.endsWith("!")) leaps.add(id);
  }
  return { pos, leaps };
}
