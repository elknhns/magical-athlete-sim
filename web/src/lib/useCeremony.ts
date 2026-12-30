"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { duck, sfx } from "./audio";
import { drumroll, POINT, REVEALS } from "./audio/sfx";

/** The steps of the podium come one by one, 3rd first. Milliseconds. */
const TICK = 50;
const OPENING = 700;
/** The camera moves to the step. */
const MOVE = 700;
/** By place: how long the points count up, how long everyone holds their breath, and how long the player is shown. */
const PACE: Record<number, { count: number; hush: number; look: number }> = {
  3: { count: 1600, hush: 300, look: 1300 },
  2: { count: 2000, hush: 450, look: 1400 },
  1: { count: 3000, hush: 900, look: 2200 },
};

export interface StepShow {
  /** Waiting for its turn, counting its points, or with its player on it. */
  state: "waiting" | "counting" | "shown";
  /** The part of its points that has been counted, 0 to 1. */
  share: number;
}

interface Act {
  place: number;
  from: number;
  count: number;
  reveal: number;
  end: number;
}

/** When each place has its turn. Players who share a place share it too. */
export function acts(places: number[]): Act[] {
  let at = OPENING;
  return [...new Set(places)]
    .sort((a, b) => b - a)
    .map((place) => {
      const { count, hush, look } = PACE[place];
      const act = { place, from: at, count: at + MOVE, reveal: at + MOVE + count + hush, end: at + MOVE + count + hush + look };
      at = act.end;
      return act;
    });
}

/** Fast at first, and slower towards the last point. */
function shareAt({ place, count }: Act, time: number): number {
  const t = Math.min(1, Math.max(0, (time - count) / PACE[place].count));
  return 1 - (1 - t) ** 2;
}

export const countedAt = (score: number, share: number) => Math.floor(score * share + 1e-9);

/** Who won the match, told step by step. Also plays its sounds. */
export function useCeremony(podium: { place: number; score: number }[]) {
  const all = acts(podium.map((p) => p.place));
  const end = all.at(-1)?.end ?? 0;
  const [time, setTime] = useState(0);
  const done = time >= end;

  const onTick = useEffectEvent((now: number) => {
    for (const a of all) {
      if (now === a.count) {
        sfx(drumroll(PACE[a.place].count / 1000));
        duck((a.end - a.count) / 1000);
      }
      if (now === a.reveal) sfx(REVEALS[a.place]);
      const { score } = podium.find((p) => p.place === a.place)!;
      if (countedAt(score, shareAt(a, now)) !== countedAt(score, shareAt(a, now - TICK))) sfx(POINT);
    }
  });
  useEffect(() => {
    if (done) return;
    const id = setTimeout(() => {
      setTime(time + TICK);
      onTick(time + TICK);
    }, TICK);
    return () => clearTimeout(id);
  }, [time, done]);

  return {
    done,
    skip: () => setTime(end),
    /** The place the camera looks at, or nothing once it shows everything. */
    focus: done ? undefined : (all.findLast((a) => time >= a.from) ?? all[0])?.place,
    stepOf(place: number): StepShow {
      const act = all.find((a) => a.place === place)!;
      return { state: time >= act.reveal ? "shown" : time >= act.from ? "counting" : "waiting", share: shareAt(act, time) };
    },
  };
}
