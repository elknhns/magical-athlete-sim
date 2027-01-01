"use client";

import { useEffect, useRef, useState } from "react";
import type { GameEvent, Runner } from "./protocol";
import type { Logged } from "./useRoom";
import { isOnce } from "./content";
import { isDrag, isDragger, isMidnight, isRide, lossOf } from "./effects";
import { SLIDE_MS, STEP_MS } from "./useSteppedPositions";

/** Blown by a tile or pushed back by an ability: the token slides instead of walking. */
const slides = (e: GameEvent) => e.type === "moved" && !e.leap && (!!e.tile || (!!e.ability && (e.to ?? 0) < (e.from ?? 0)));

const distance = (e: GameEvent) => Math.abs((e.to ?? 0) - (e.from ?? 0)) - (e.skip ?? 0);

/** A laurel's star flies to its player. */
export const LAUREL_MS = 1500;

/** The trophy or medal flies to its player, who then gets the points. */
export const FINISH_MS = 2000;

/** The soul of a racer that Charon took floats away. */
export const SOUL_MS = 2000;

/** Fenrir's chains drop one after the other, and haul him away. */
export const CHAINED_MS = 2200;

/** A player's points break off, for everyone to see, once the ability has done its work. */
export const LOSS_MS = 1800;
/** When that begins, after its event. */
export const lossAt = (e: GameEvent) => (isOnce(e.racerId) ? 2750 : 1500);

/** The giant's leg comes down on a racer. */
export const BOOT_MS = 1300;
/** The racer flies down, whirling, and goes on whirling there. */
export const KICKED_MS = 2800;

/** Dragged off by Davy Jones: a racer sinks into the ground with him, and after this long they come up at the start. */
export const UNDER_MS = 750;
export const DRAG_MS = 1500;

/** The whole board burns, and Surtr laughs. */
export const RAGNAROK_MS = 5000;
/** Jörmungandr closes his circle, and stands like a wall. */
export const SERPENT_MS = 2200;
/** An Einherji rises, stronger than before. */
export const RISE_MS = 2200;

/** How long to linger on an event before showing the next one. The server's showTime (pace.go) follows this. */
function pause(e: GameEvent): number {
  switch (e.type) {
    case "moved":
      if (isDrag(e)) return DRAG_MS;
      if (isDragger(e) || isRide(e)) return 0;
      if (e.leap) return e.tile === "boot" ? KICKED_MS : 850;
      if (slides(e)) return 500 + distance(e) * SLIDE_MS;
      // Let the token walk the whole way, a space at a time, and its count reach 0.
      return Math.max(650, distance(e) * STEP_MS + 450);
    case "swapped":
      return 950;
    case "rolled":
      return 1200; // the dice tumble, then lie still for a moment
    case "ability":
      if (e.racerId === "surtr") return RAGNAROK_MS;
      if (e.racerId === "jormungandr") return SERPENT_MS;
      return lossAt(e) + (lossOf(e) ? LOSS_MS : 0); // what the card says, then the effect
    case "blocked":
      return 1500;
    case "tile":
      return e.tile === "laurel" ? LAUREL_MS : e.tile === "boot" ? BOOT_MS : 900;
    case "tripped":
      return 900;
    case "gate":
      return 1500; // its message is all there is to see
    case "slept":
      return 1500;
    case "skipped":
      return e.ability === "hare" ? 1500 : e.value ? RISE_MS : 500;
    case "drafted":
      return 1100; // the card flies to its player
    case "lights":
      return 1000;
    case "flipped":
      return 300;
    case "finished":
      return FINISH_MS;
    case "ferried":
      return e.ability === "fenrir" ? CHAINED_MS : SOUL_MS;
    case "pickStarted":
    case "startRolled":
      return 2500;
    case "revealed":
      return 3000;
    case "raceStarted":
      return 1000;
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
  /** Racers that are being blown or pushed along the track. */
  sliding: Set<string>;
  /** The racer that carries Remora right now. */
  mount?: string;
  /** The event playing right now. Unset once everything has played out. */
  now?: Logged;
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
  const [done, setDone] = useState(played);
  const playedAt = useRef(0);

  // Locking in a racer shows nothing, so it goes along with what comes after
  // it: the race's intro would blink away otherwise.
  const next = log.find((x) => x.seq > played && x.event.type !== "picked") ?? log.find((x) => x.seq > played);
  const last = log.findLast((x) => x.seq <= played);

  useEffect(() => {
    const left = last ? Math.max(0, pause(last.event) - (Date.now() - playedAt.current)) : 0;
    if (!next) {
      if (!last || last.seq <= done) return;
      const id = setTimeout(() => setDone(last.seq), left);
      return () => clearTimeout(id);
    }
    const wait = log.length - log.indexOf(next) > MAX_BACKLOG ? 0 : left;
    const id = setTimeout(() => {
      playedAt.current = Date.now();
      setPlayed(next.seq);
    }, wait);
    return () => clearTimeout(id);
  }, [log, next, last, played, done]);

  const shown = log.filter((x) => x.seq <= played);
  const pending = log.filter((x) => x.seq > played).map((x) => x.event);
  const latest = last?.event;
  // Davy Jones goes along with the racer he drags, though his own move comes after it (and after Phaethon turns).
  const along = isDrag(shown.findLast((x) => x.event.type === "moved")?.event) ? pending.find(isDragger) : undefined;
  const leaping = new Set(
    latest?.type === "swapped" ? latest.moves?.map((m) => m.racerId) : latest?.type === "moved" && latest.leap && !isDragger(latest) ? [latest.racerId!, ...(along ? [along.racerId!] : [])] : [],
  );
  // Remora goes wherever the racer she rides on does, until her own move says where she got off.
  const mount = pending.some(isRide) ? shown.findLast((x) => x.event.type === "ability" && x.event.racerId === "remora")?.event.target : undefined;
  if (mount && leaping.has(mount)) leaping.add("remora");
  const sliding = new Set(latest && slides(latest) ? [latest.racerId!] : []);
  return { shown, pending, runners: ride(undo(runners, pending.filter((e) => e !== along), shown), mount), leaping, sliding, mount, now: last && last.seq > done ? last : undefined };
}

/** The runners with Remora on the space of the one that carries her, if any does. */
function ride(runners: Runner[], mount: string | undefined): Runner[] {
  const under = runners.find((r) => r.racerId === mount);
  return under ? runners.map((r) => (r.racerId === "remora" ? { ...r, pos: under.pos, high: under.high } : r)) : runners;
}

/** What each trip adds to an Einherji's moves. */
const RISE = 2;

/** Bunyan's footprints before he left this space. The start gets none, and neither does a tile that moves him on. */
const unprinted = (r: Runner, from: number) => (from > 0 ? r.prints?.slice(0, -1) : r.prints);

/** The runners as they were before these events, which come after the ones shown. */
function undo(runners: Runner[], events: GameEvent[], shown: Logged[]): Runner[] {
  const before = new Map(runners.map((r) => [r.racerId, { ...r }]));
  for (const e of [...events].reverse()) {
    for (const m of e.moves ?? []) {
      const r = before.get(m.racerId);
      if (r) [r.pos, r.high, r.prints] = [m.from, m.fromHigh, unprinted(r, m.from)];
    }
    const r = e.racerId ? before.get(e.racerId) : undefined;
    if (!r) continue;
    switch (e.type) {
      case "moved":
        r.pos = e.from ?? 0;
        r.high = e.fromHigh;
        if (!e.tile) r.prints = unprinted(r, r.pos);
        break;
      case "ability": {
        // Points that an ability gives, takes or loses.
        const n = e.value ?? 0;
        if (e.racerId === "ahab") {
          if (n) r.coins = (r.coins ?? 0) - n;
          else r.whale = undefined;
        }
        if (e.racerId === "cinderella") {
          r.tokens = n - 1;
          if (isMidnight(e)) r.coins = (r.coins ?? 0) - 1;
        }
        if (e.racerId === "faust") r.tokens = (r.tokens ?? 0) + 1;
        if (e.racerId === "quixote") r.coins = (r.coins ?? 0) - n;
        if (e.racerId === "sisyphus") {
          // What his boulder added to the roll, or took him back.
          const rolled = [...shown.map((x) => x.event), ...events.slice(0, events.indexOf(e))].findLast((x) => x.type === "rolled" && x.racerId === e.racerId);
          r.tokens = n > 0 ? n - (rolled?.value ?? n) : -n;
        }
        if (e.racerId === "vidar" || e.racerId === "surtr" || e.racerId === "valkyrie") r.coins = (r.coins ?? 0) - n;
        const cursed = e.racerId === "andvari" && n < 0 ? before.get(e.target ?? "") : undefined;
        if (cursed) cursed.coins = (cursed.coins ?? 0) - n;
        if (e.racerId === "andvari" && e.source) {
          for (const x of before.values()) if (x.racerId === e.source || x.racerId === e.target) x.ring = x.racerId === e.source;
        }
        const named = e.racerId === "cassandra" ? before.get(e.target ?? "") : undefined;
        if (named) named.cursed = false;
        const robbed = e.racerId === "tuyul" ? before.get(e.target ?? "") : undefined;
        const dragged = e.racerId === "davyjones" ? before.get(e.target ?? "") : undefined;
        if (dragged) dragged.coins = (dragged.coins ?? 0) + n;
        if (robbed) [r.coins, robbed.coins] = [(r.coins ?? 0) - n, (robbed.coins ?? 0) + n];
        break;
      }
      case "finished":
        r.place = 0;
        break;
      case "ferried":
        r.out = false;
        break;
      case "tripped":
        r.tripped = false;
        if (r.rising) [r.tokens, r.rising] = [(r.tokens ?? 0) - RISE, false];
        // What this trip has added to Surtr's count.
        for (const x of before.values()) if (x.racerId === "surtr" && !x.place && !x.out) x.tokens = Math.max(0, (x.tokens ?? 0) - 1);
        break;
      case "slept":
        r.asleep = false;
        break;
      case "skipped":
        if (!e.ability) r.tripped = true;
        if (e.ability === "hare") r.asleep = true;
        if (e.value) r.rising = true;
        break;
      case "flipped":
        r.falling = !!e.value;
        break;
      case "tile":
        if (e.tile === "laurel") r.laurels = Math.max(0, (r.laurels ?? 0) - 1);
        break;
    }
  }
  // An Einherji gets what a trip adds as he rises.
  for (const r of before.values()) if (r.rising) r.tokens = (r.tokens ?? 0) - RISE;
  return runners.map((r) => before.get(r.racerId)!);
}
