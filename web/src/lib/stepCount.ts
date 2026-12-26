import type { GameEvent } from "./protocol";
import type { Logged } from "./useRoom";

/** The number of steps a racer is about to take, shown over its token. */
export interface StepCount {
  racerId: string;
  /** Before an ability changed it. */
  was?: number;
  value: number;
}

/** How far a racer was about to go before this point: its roll, or what an ability made of it. */
function planned(before: Logged[], racerId: string): number | undefined {
  for (const { event: e } of [...before].reverse()) {
    if (e.type === "ability" && e.racerId === "naga" && e.target === racerId) continue;
    if (e.racerId !== racerId) continue;
    if (e.type === "moved" || e.type === "skipped") break;
    if (e.type === "rolled" && !e.ability) return e.value;
    if (e.type === "ability" && e.value && (!e.target || racerId === "echo")) return e.value;
  }
  // The Tortoise always goes 3.
  return racerId === "tortoise" ? 3 : undefined;
}

/** The step count an ability changes right now, if it does. */
function changed(shown: Logged[], now: Logged): StepCount | undefined {
  const e = now.event;
  if (e.type !== "ability") return undefined;
  const before = shown.filter((x) => x.seq < now.seq);
  if (e.racerId === "naga" && e.target) {
    const was = planned(before, e.target);
    return was ? { racerId: e.target, was, value: was - 1 } : undefined;
  }
  // With a target, the number is about something else.
  if (!e.racerId || e.target || !e.value) return undefined;
  const was = planned(before, e.racerId);
  return was && was !== e.value ? { racerId: e.racerId, was, value: e.value } : undefined;
}

/** The steps still to go for a racer on its way, counting the one it is taking until that lands. */
function left(e: GameEvent, at: number, landed: boolean): StepCount | undefined {
  const all = Math.abs((e.to ?? 0) - (e.from ?? 0));
  const ahead = Math.abs((e.to ?? 0) - at);
  return e.racerId && all ? { racerId: e.racerId, value: ahead === 0 && landed ? 0 : Math.min(all, ahead + 1) } : undefined;
}

/** What to show over a token now. at is the space each racer is drawn on, sliding the racers that don't walk, and landed whether the last step is done. */
export function stepCount(shown: Logged[], now: Logged | undefined, at: Map<string, number>, sliding: Set<string>, landed: boolean): StepCount | undefined {
  if (!now) return undefined;
  const e = now.event;
  if (e.type === "moved") return e.leap || sliding.has(e.racerId ?? "") ? undefined : left(e, at.get(e.racerId ?? "") ?? e.from ?? 0, landed);
  return changed(shown, now);
}
