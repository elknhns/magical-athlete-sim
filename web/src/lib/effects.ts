import type { GlyphName } from "@/components/game/Glyph";
import type { GameEvent } from "./protocol";

/**
 * How an ability looks on the board, between its racer and whoever it hits:
 * - burst: glyphs fly out of the racer
 * - cast: a glyph flies to each target
 * - steal: a glyph flies from each target to the racer
 * - swarm: a flock flies to the target
 * - rain: glyphs fall on each target
 * - beam: a cone of light from the racer to the target
 * - reach: an arm grabs the target
 * - rings: rings spread from the racer
 * - wave: water sweeps the board
 * - dawn: the sun comes up over the board
 * - coil: the glyphs circle the target
 * - inferno: the whole board burns, and the racer laughs
 * - wall: a serpent closes a circle round its space
 */
export type Motion = "burst" | "cast" | "steal" | "swarm" | "rain" | "beam" | "reach" | "rings" | "wave" | "dawn" | "coil" | "inferno" | "wall";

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

const EFFECTS: Record<string, Effect> = {
  medusa: { motion: "beam", glyph: "eye", tone: "#8ff06a" },
  wukong: { motion: "burst", glyph: "cloud", tone: "#ffffff" },
  dracula: { motion: "swarm", glyph: "bat", tone: "#5b2a7a" },
  hare: { motion: "burst", glyph: "dash", tone: "#ffa9bd" },
  tortoise: { motion: "burst", glyph: "leaf", tone: "#4fd68e" },
  cyclops: { motion: "rings", glyph: "star", tone: "#ffb648", word: "STOMP!", shake: true },
  robin: { motion: "cast", glyph: "arrow", tone: "#4fd68e" },
  piper: { motion: "burst", glyph: "note", tone: "#7fc4ff" },
  horseman: { motion: "cast", glyph: "pumpkin", tone: "#ff8a2b", word: "BOO!" },
  kraken: { motion: "reach", glyph: "drop", tone: "#f04e6e" },
  leprechaun: { motion: "burst", glyph: "clover", tone: "#3fbf5a" },
  babayaga: { motion: "burst", glyph: "foot", tone: "#ffb02e", word: "HOP!" },
  loki: { motion: "coil", glyph: "swirl", tone: "#ff5c8a" },
  echo: { motion: "rings", glyph: "note", tone: "#f6a6ff" },
  icarus: { motion: "burst", glyph: "feather", tone: "#fff0a6", word: "AAAH!" },
  cassandra: { motion: "beam", glyph: "eye", tone: "#b98bff" },
  hermes: { motion: "burst", glyph: "feather", tone: "#ffffff" },
  pandora: { motion: "cast", glyph: "box", tone: "#1fb5ad" },
  achilles: { motion: "burst", glyph: "dash", tone: "#ffd23f" },
  atalanta: { motion: "burst", glyph: "apple", tone: "#ffd23f" },
  sphinx: { motion: "cast", glyph: "question", tone: "#ffd23f" },
  morpheus: { motion: "cast", glyph: "zzz", tone: "#a9b8ff" },
  charon: { motion: "cast", glyph: "boat", tone: "#8a6a4a" },
  eris: { motion: "cast", glyph: "apple", tone: "#ffc21a", shake: true },
  phaethon: { motion: "burst", glyph: "sun", tone: "#ffb81f" },
  hanuman: { motion: "burst", glyph: "cloud", tone: "#ffffff", word: "HUP!", shake: true },
  kancil: { motion: "burst", glyph: "leaf", tone: "#7fcf5a" },
  kidul: { motion: "wave", glyph: "drop", tone: "#2fb8a8" },
  gatotkaca: { motion: "burst", glyph: "bolt", tone: "#ffe14d" },
  butoijo: { motion: "burst", glyph: "bone", tone: "#ffffff", word: "NOM!" },
  garuda: { motion: "burst", glyph: "feather", tone: "#ff7a4d" },
  barong: { motion: "burst", glyph: "star", tone: "#ffcf3f" },
  kabayan: { motion: "burst", glyph: "leaf", tone: "#a7e07a" },
  kumbakarna: { motion: "cast", glyph: "zzz", tone: "#ff8fb0", word: "GRR!", shake: true },
  kuntilanak: { motion: "rings", glyph: "star", tone: "#d6eea0", word: "HIHIHI!" },
  jonggrang: { motion: "dawn", glyph: "sun", tone: "#ffcb2f" },
  arjuna: { motion: "rain", glyph: "arrow", tone: "#ffd65a" },
  tuyul: { motion: "steal", glyph: "coin", tone: "#ffc21a", word: "HIHI!" },
  sisyphus: { motion: "burst", glyph: "rock", tone: "#b9bcc8", word: "NOT AGAIN!", shake: true },
  pegasus: { motion: "burst", glyph: "feather", tone: "#ff9fc6", word: "WHEEE!" },
  davyjones: { motion: "cast", glyph: "anchor", tone: "#8f97a8", word: "DOWN!", shake: true },
  quixote: { motion: "burst", glyph: "coin", tone: "#ffc21a", word: "+1" },
  skuld: { motion: "cast", glyph: "rune", tone: "#8fd3ff" },
  fenrir: { motion: "burst", glyph: "bolt", tone: "#c9d3e6", word: "GRRR!", shake: true },
  vidar: { motion: "burst", glyph: "coin", tone: "#ffc21a", word: "+3" },
  njord: { motion: "wave", glyph: "cloud", tone: "#8fdcf0" },
  ratatoskr: { motion: "coil", glyph: "leaf", tone: "#ff9a4d", word: "PSST!" },
  einherji: { motion: "burst", glyph: "star", tone: "#ffb648", word: "SKÅL!" },
  surtr: { motion: "inferno", glyph: "flame", tone: "#ff6a2b", word: "RAGNARÖK!", shake: true },
  valkyrie: { motion: "steal", glyph: "feather", tone: "#ffffff" },
  andvari: { motion: "cast", glyph: "ring", tone: "#ffc21a" },
  sleipnir: { motion: "burst", glyph: "dash", tone: "#a9d8ff", word: "NEIGH!" },
  jormungandr: { motion: "wall", glyph: "drop", tone: "#2fb8a8" },
  hel: { motion: "burst", glyph: "skull", tone: "#e9f3ff" },
  naga: { motion: "coil", glyph: "leaf", tone: "#3fbf5a" },
};

export const effectOf = (racerId: string | undefined): Effect => EFFECTS[racerId ?? ""] ?? { motion: "burst", glyph: "star", tone: "#ffd23f" };

/** How many of a roll's dice were already on the table: Sun Wukong adds them one at a time. */
export const lying = (e: GameEvent) => (e.racerId === "wukong" && !e.ability ? (e.dice?.length ?? 1) - 1 : 0);

/** Whether an ability is about to do something, rather than wear off: then its card's words show. */
export const showsCard = (e: GameEvent) => e.type === "ability" || e.type === "blocked" || (e.type === "skipped" && (e.ability === "hare" || !!e.value));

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
