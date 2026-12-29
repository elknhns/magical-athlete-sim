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
 * the space to draw each racer on, which racers are mid-walk, and whether
 * the last step has landed. Every step on foot is reported to onStep, and
 * next says which space comes after one on the way to another.
 */
export function useSteppedPositions(runners: Runner[], leaping: Set<string>, sliding: Set<string>, onStep?: (racerId: string) => void, next: (racerId: string, at: number, want: number) => number = (_, at, want) => at + Math.sign(want - at)): { pos: Map<string, number>; walking: Set<string>; landed: boolean } {
  const key = runners.map((r) => `${r.racerId}:${r.pos}${leaping.has(r.racerId) ? "!" : sliding.has(r.racerId) ? "~" : ""}`).join(",");
  const [pos, setPos] = useState(() => parse(key).pos);
  const [landed, setLanded] = useState(true);
  const current = useRef(pos);
  const stepped = useEffectEvent((racerId: string) => onStep?.(racerId));
  const after = useEffectEvent(next);

  useEffect(() => {
    const { pos: target, leaps } = parse(key);
    const slid = key.includes("~");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      const cur = current.current;
      const next = new Map<string, number>();
      let again = false;
      let moving = false;
      for (const [id, want] of target) {
        const at = cur.get(id);
        if (at === undefined || at === want || still || leaps.has(id)) {
          if (still && at !== undefined && at !== want && !leaps.has(id) && !slid) stepped(id);
          next.set(id, want); // new racers appear where they are, leaping ones go straight there
          continue;
        }
        const step = after(id, at, want);
        next.set(id, step);
        moving = true;
        if (!slid) stepped(id);
        if (step !== want) again = true;
      }
      current.current = next;
      setPos(next);
      setLanded(!moving);
      // The last step takes as long as the others before its token is there.
      if (moving) timer = setTimeout(again ? tick : () => setLanded(true), slid ? SLIDE_MS : STEP_MS);
    };
    tick();
    return () => clearTimeout(timer);
  }, [key]);

  const walking = new Set<string>();
  for (const r of runners) if (pos.get(r.racerId) !== r.pos) walking.add(r.racerId);
  return { pos, walking, landed };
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
