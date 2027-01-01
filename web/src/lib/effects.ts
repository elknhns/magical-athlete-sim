import type { GlyphName } from "@/components/game/Glyph";
import type { GameEvent } from "./protocol";

/**
 * How an ability looks on the board, between its racer and whoever it hits:
 * - burst: glyphs fly out of the racer
 * - fountain: glyphs spout up and fall back down around it
 * - drift: glyphs float down over it
 * - streak: glyphs shoot past it
 * - rise: glyphs come up out of the ground
 * - strike: glyphs crash down on it
 * - tumble: one big glyph rolls over it
 * - emblem: one big glyph shines over it
 * - wear: the racer puts it on, and keeps it on while it moves (Worn.tsx)
 * - wings: a pair of wings beats behind it
 * - chomp: a mouth snaps shut
 * - swap: the glyphs of the racer and its target change sides
 * - chain: a chain hooks the target
 * - gale: wind blows over the board
 * - cast: a glyph flies to each target
 * - steal: a glyph flies from each target to the racer
 * - swarm: a flock flies to the target
 * - rain: glyphs fall on each target
 * - beam: a cone of light from the racer to the target
 * - reach: an arm grabs the target
 * - rings: rings spread from the racer, with glyphs on them
 * - wave: water sweeps the board
 * - reap: a scythe cuts through the target
 * - dawn: the sun comes up over the board
 * - coil: the glyphs circle the target
 * - inferno: the whole board burns, and the racer laughs
 * - wall: a serpent closes a circle round its space
 * - duel: two rapiers clash over the racer and its target
 * - toll: a big clock strikes
 */
export type Motion = "burst" | "fountain" | "drift" | "streak" | "rise" | "strike" | "tumble" | "emblem" | "wear" | "wings" | "chomp" | "swap" | "chain" | "gale" | "cast" | "steal" | "swarm" | "rain" | "beam" | "reach" | "rings" | "wave" | "reap" | "dawn" | "coil" | "inferno" | "wall" | "duel" | "toll";

/** When Surtr goes "Ha!", in seconds after the board catches fire. */
export const LAUGHS = [2, 2.65, 3.3];

export interface Effect {
  motion: Motion;
  glyph: GlyphName;
  /** The effect's main colour. */
  tone: string;
  /** Shouted over the racer. */
  word?: string;
  /** The whole screen shakes. */
  shake?: boolean;
}

/** Every racer has a prop of its own: a test checks that none is used twice. */
export const EFFECTS: Record<string, Effect> = {
  medusa: { motion: "beam", glyph: "eye", tone: "#8ff06a" },
  wukong: { motion: "burst", glyph: "cloud", tone: "#ffffff" },
  dracula: { motion: "swarm", glyph: "bat", tone: "#5b2a7a" },
  hare: { motion: "streak", glyph: "carrot", tone: "#ff8a2b" },
  tortoise: { motion: "wear", glyph: "shell", tone: "#4fd68e" },
  cyclops: { motion: "rings", glyph: "impact", tone: "#ffb648", word: "STOMP!", shake: true },
  robin: { motion: "cast", glyph: "arrow", tone: "#4fd68e" },
  piper: { motion: "burst", glyph: "note", tone: "#7fc4ff" },
  horseman: { motion: "cast", glyph: "pumpkin", tone: "#ff8a2b", word: "BOO!" },
  kraken: { motion: "reach", glyph: "ink", tone: "#f04e6e" },
  leprechaun: { motion: "burst", glyph: "clover", tone: "#3fbf5a" },
  babayaga: { motion: "burst", glyph: "foot", tone: "#ffb02e", word: "HOP!" },
  loki: { motion: "swap", glyph: "horns", tone: "#3fae5a" },
  echo: { motion: "rings", glyph: "mouth", tone: "#f6a6ff" },
  icarus: { motion: "drift", glyph: "feather", tone: "#fff0a6", word: "AAAH!" },
  cassandra: { motion: "coil", glyph: "orb", tone: "#b98bff" },
  hermes: { motion: "emblem", glyph: "sandal", tone: "#ffffff" },
  pandora: { motion: "cast", glyph: "box", tone: "#1fb5ad" },
  achilles: { motion: "streak", glyph: "spear", tone: "#ffd23f" },
  atalanta: { motion: "fountain", glyph: "apple", tone: "#ffd23f" },
  sphinx: { motion: "cast", glyph: "question", tone: "#ffd23f" },
  morpheus: { motion: "cast", glyph: "moon", tone: "#a9b8ff" },
  charon: { motion: "reap", glyph: "scythe", tone: "#dfe6f2" },
  eris: { motion: "cast", glyph: "chaos", tone: "#ffc21a", shake: true },
  phaethon: { motion: "burst", glyph: "sun", tone: "#ffb81f" },
  mooncow: { motion: "wear", glyph: "cowbell", tone: "#ffcf3f", word: "MOOO!", shake: true },
  kancil: { motion: "fountain", glyph: "cucumber", tone: "#4fb84a" },
  kidul: { motion: "wave", glyph: "conch", tone: "#2fb8a8" },
  gatotkaca: { motion: "strike", glyph: "bolt", tone: "#ffe14d" },
  butoijo: { motion: "chomp", glyph: "bone", tone: "#ffffff", word: "NOM!" },
  malin: { motion: "wings", glyph: "sail", tone: "#ffb184", word: "WHO?" },
  ondel: { motion: "emblem", glyph: "ondel", tone: "#ffd23f" },
  kabayan: { motion: "wear", glyph: "caping", tone: "#f0c878" },
  kumbakarna: { motion: "cast", glyph: "zzz", tone: "#ff8fb0", word: "GRR!", shake: true },
  kuntilanak: { motion: "rings", glyph: "kamboja", tone: "#fffdf0", word: "HIHIHI!" },
  jonggrang: { motion: "dawn", glyph: "candi", tone: "#a79a93" },
  arjuna: { motion: "rain", glyph: "astra", tone: "#ffd65a" },
  tuyul: { motion: "steal", glyph: "coin", tone: "#ffc21a", word: "HIHI!" },
  sisyphus: { motion: "tumble", glyph: "rock", tone: "#b9bcc8", word: "NOT AGAIN!", shake: true },
  pegasus: { motion: "emblem", glyph: "rainbow", tone: "#ff7fb6", word: "WHEEE!" },
  davyjones: { motion: "chain", glyph: "anchor", tone: "#8f97a8", word: "DOWN!", shake: true },
  quixote: { motion: "emblem", glyph: "windmill", tone: "#ffc21a", word: "+1" },
  skuld: { motion: "cast", glyph: "rune", tone: "#8fd3ff" },
  fenrir: { motion: "burst", glyph: "link", tone: "#c9d3e6", word: "GRRR!", shake: true },
  vidar: { motion: "burst", glyph: "shoe", tone: "#a9b4cc", word: "+3" },
  njord: { motion: "gale", glyph: "longship", tone: "#8fdcf0" },
  ratatoskr: { motion: "coil", glyph: "acorn", tone: "#e09a4d", word: "PSST!" },
  einherji: { motion: "fountain", glyph: "mug", tone: "#fff6da", word: "SKÅL!" },
  surtr: { motion: "inferno", glyph: "flame", tone: "#ff6a2b", word: "RAGNARÖK!", shake: true },
  valkyrie: { motion: "steal", glyph: "helm", tone: "#c9d3e6" },
  andvari: { motion: "cast", glyph: "ring", tone: "#ffc21a" },
  sleipnir: { motion: "streak", glyph: "horseshoe", tone: "#a9d8ff", word: "NEIGH!" },
  jormungandr: { motion: "wall", glyph: "fang", tone: "#2fb8a8" },
  hel: { motion: "rise", glyph: "skull", tone: "#e9f3ff" },
  naga: { motion: "coil", glyph: "snake", tone: "#3fbf5a" },
  cyrano: { motion: "duel", glyph: "rapier", tone: "#e6eefc", word: "EN GARDE!" },
  remora: { motion: "cast", glyph: "remora", tone: "#8fb4c9", word: "SLURP!" },
  munchausen: { motion: "streak", glyph: "cannonball", tone: "#8f9ac0", word: "TRUST ME!" },
  hatter: { motion: "coil", glyph: "teacup", tone: "#ffffff", word: "TEA TIME!" },
  bunyan: { motion: "strike", glyph: "bootprint", tone: "#b8763a", word: "TIMBER!", shake: true },
  ahab: { motion: "emblem", glyph: "whale", tone: "#f4f8ff", word: "+1" },
  goldilocks: { motion: "emblem", glyph: "porridge", tone: "#7fc4ff", word: "JUST RIGHT!" },
  cinderella: { motion: "toll", glyph: "clock", tone: "#ffd23f", word: "BONG!" },
  faust: { motion: "rise", glyph: "pact", tone: "#ff4a3d", word: "DEAL!" },
  springheel: { motion: "fountain", glyph: "spring", tone: "#c9d3e6", word: "BOING!" },
};

export const effectOf = (racerId: string | undefined): Effect => EFFECTS[racerId ?? ""] ?? { motion: "burst", glyph: "star", tone: "#ffd23f" };

/** The racer that has put on its own prop: while its ability plays, and on the move that follows. */
export function wearerOf(now: GameEvent | undefined, before: GameEvent | undefined): string | undefined {
  const e = now?.type === "moved" && before?.racerId === now.racerId ? before : now;
  return e?.type === "ability" && effectOf(e.racerId).motion === "wear" ? e.racerId : undefined;
}

/** Cinderella's clock has struck for the last time. */
export const isMidnight = (e: GameEvent) => e.type === "ability" && e.racerId === "cinderella" && !e.target;

/** The effect of this event, as some abilities do more than one thing. */
export function effectAt(e: GameEvent): Effect {
  const fx = effectOf(e.racerId);
  const n = e.value ?? 0;
  switch (e.racerId) {
    case "sisyphus": // only shouts when his boulder gets away from him
      return n > 0 ? { ...fx, word: undefined, shake: false } : fx;
    case "munchausen": // says a number (with dice), is caught lying, or turns out to be honest
      if (n < 0) return { ...fx, motion: "strike", word: "LIAR!", shake: true };
      return e.dice ? fx : { ...fx, word: "TRUE!" };
    case "ahab": // names his whale, and later passes it
      return n ? fx : { ...fx, motion: "cast", word: "THAR SHE BLOWS!" };
    case "cinderella":
      return isMidnight(e) ? { ...fx, word: "MIDNIGHT!", shake: true } : fx;
    default:
      return fx;
  }
}

/** Racers that throw their dice one after the other. The last one stays on the table (see remembered in turn.go). */
export const rollsOn = (racerId: string | undefined) => racerId === "wukong" || racerId === "hare";

/** How many of a roll's dice were already on the table: Sun Wukong and the Hare add them one at a time. */
export const lying = (e: GameEvent) => (rollsOn(e.racerId) && !e.ability ? (e.dice?.length ?? 1) - 1 : 0);

/** Whether an ability is about to do something, rather than wear off: then its card's words show. */
export const showsCard = (e: GameEvent) => e.type === "ability" || e.type === "blocked" || e.type === "slept" || (e.type === "skipped" && (e.ability === "hare" || !!e.value));

const byDavy = (e: GameEvent | undefined) => e?.type === "moved" && !!e.leap && e.ability === "davyjones";
/** Davy Jones drags a racer to the start: they go under the ground, and come up there together. */
export const isDrag = (e: GameEvent | undefined) => byDavy(e) && e?.racerId !== "davyjones";
/** His own move there. It has been shown with the one before. */
export const isDragger = (e: GameEvent | undefined) => byDavy(e) && e?.racerId === "davyjones";

/** Remora arrives with the racer she rides on. It has been shown with that racer's own move: see usePlayback. */
export const isRide = (e: GameEvent | undefined) => e?.type === "moved" && e.racerId === "remora" && e.ability === "remora";

/** Points that an ability takes from a player: whose racer loses them, and which racer gets them, if any. The server's losesPoints (pace.go) follows this. */
export function lossOf(e: GameEvent | undefined): { racerId: string; points: number; to?: string } | undefined {
  if (e?.type !== "ability" || !e.value) return undefined;
  if (e.racerId === "davyjones" && e.target) return { racerId: e.target, points: e.value };
  if (e.racerId === "tuyul" && e.target) return { racerId: e.target, points: e.value, to: e.racerId };
  if (e.racerId === "andvari" && e.target && e.value < 0) return { racerId: e.target, points: -e.value };
  return undefined;
}

/** Someone lands on Achilles' heel: a spear hits him, and sticks while he falls. */
export const isSpeared = (e: GameEvent | undefined) => e?.racerId === "achilles" && ((e.type === "ability" && e.target === "achilles") || (e.type === "tripped" && e.ability === "achilles"));

/** Where an effect starts: at the ability's racer, but Andvari's ring works from whoever bears it. */
export const originOf = (e: GameEvent) => (e.type === "ability" && e.racerId === "andvari" ? (e.source ?? e.target) : e.racerId);

/** The racer that Charon's scythe cuts. */
export const reapedBy = (e: GameEvent | undefined) => (e?.type === "ability" && e.racerId && effectOf(e.racerId).motion === "reap" ? e.target : undefined);

/** The racers an ability is about to hit: its target, or everyone it moves or trips next. */
export function targetsOf(e: GameEvent, pending: GameEvent[]): string[] {
  if (e.target) return [e.target];
  const hit = new Set<string>();
  for (const next of pending) {
    if (next.type === "ability" || next.type === "rolled" || next.type === "skipped") break;
    if (next.ability !== e.racerId) continue;
    if (next.type === "swapped") next.moves?.forEach((m) => m.racerId !== e.racerId && hit.add(m.racerId));
    else if (next.racerId && next.racerId !== e.racerId) hit.add(next.racerId);
  }
  return [...hit];
}
