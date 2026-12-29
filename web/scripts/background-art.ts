/**
 * Draws the page backgrounds into public/board: the four places that the
 * screens outside of races sit in, and for the races on each board its ground
 * and the props that stand on it. The props are apart, since the game keeps them off the board
 * (src/lib/scenery.ts); their sizes go into src/lib/gen/scenery.json.
 *
 *   pnpm background-art
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

interface Point {
  x: number;
  y: number;
}

const C = {
  ink: "#2b1a3f",
  grass: "#8fd36b",
  grassDark: "#78c057",
  grassLight: "#abe385",
  dirt: "#d79a5b",
  dirtDark: "#b9783d",
  tileA: "#fff3d6",
  tileB: "#ffd86b",
  tile5: "#ff9fc6",
  water: "#5cc6f0",
  waterLight: "#a7e6ff",
  leaf: "#3fae5a",
  leafLight: "#66cc74",
  wood: "#c27b40",
  woodDark: "#8f5426",
  red: "#ff5b5b",
  pink: "#ff7fb6",
  yellow: "#ffd23f",
  white: "#ffffff",
  purple: "#8b5cf6",
  orange: "#ff9a3c",
  teal: "#2ec4b6",
};
const OUTLINE = `stroke="${C.ink}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;

// ---- Small helpers ----

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type Rand = () => number;
const f = (n: number) => n.toFixed(1);

/** A wobbly closed blob, for a hand-drawn look. */
function blob(cx: number, cy: number, rx: number, ry: number, wobble: number, rand: Rand, n = 10): string {
  const pts: Point[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + (rand() - 0.5) * wobble;
    pts.push({ x: cx + Math.cos(a) * rx * k, y: cy + Math.sin(a) * ry * k });
  }
  // Closed Catmull-Rom spline through the points, as cubic Béziers.
  let d = `M ${f(pts[0].x)} ${f(pts[0].y)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    d += ` C ${f(p1.x + (p2.x - p0.x) / 6)} ${f(p1.y + (p2.y - p0.y) / 6)} ${f(p2.x - (p3.x - p1.x) / 6)} ${f(p2.y - (p3.y - p1.y) / 6)} ${f(p2.x)} ${f(p2.y)}`;
  }
  return d + " Z";
}

const shadow = (cx: number, cy: number, rx: number, ry: number) =>
  `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" fill="${C.ink}" opacity="0.18"/>`;

function tree(x: number, y: number, s: number, rand: Rand): string {
  return [
    shadow(x + 6 * s, y + 30 * s, 34 * s, 12 * s),
    `<rect x="${f(x - 7 * s)}" y="${f(y + 8 * s)}" width="${f(14 * s)}" height="${f(24 * s)}" rx="${f(5 * s)}" fill="${C.wood}" ${OUTLINE}/>`,
    `<path d="${blob(x, y - 6 * s, 36 * s, 32 * s, 0.22, rand)}" fill="${C.leaf}" ${OUTLINE}/>`,
    `<path d="${blob(x - 10 * s, y - 16 * s, 14 * s, 11 * s, 0.3, rand, 7)}" fill="${C.leafLight}"/>`,
    rand() < 0.5
      ? `<circle cx="${f(x + 12 * s)}" cy="${f(y - 2 * s)}" r="${f(5 * s)}" fill="${C.red}" ${OUTLINE.replace('"4"', '"2.5"')}/>`
      : "",
  ].join("");
}

function bush(x: number, y: number, s: number, rand: Rand): string {
  return [
    shadow(x + 3 * s, y + 14 * s, 26 * s, 8 * s),
    `<path d="${blob(x, y, 26 * s, 17 * s, 0.35, rand, 9)}" fill="${C.leafLight}" ${OUTLINE}/>`,
    `<circle cx="${f(x - 8 * s)}" cy="${f(y - 4 * s)}" r="${f(3.5 * s)}" fill="${C.pink}"/>`,
    `<circle cx="${f(x + 9 * s)}" cy="${f(y + 2 * s)}" r="${f(3.5 * s)}" fill="${C.yellow}"/>`,
  ].join("");
}

function flower(x: number, y: number, color: string): string {
  const petals = [0, 72, 144, 216, 288]
    .map((a) => {
      const r = (a * Math.PI) / 180;
      return `<circle cx="${f(x + Math.cos(r) * 6)}" cy="${f(y + Math.sin(r) * 6)}" r="5" fill="${color}" stroke="${C.ink}" stroke-width="2"/>`;
    })
    .join("");
  return petals + `<circle cx="${f(x)}" cy="${f(y)}" r="4" fill="${C.yellow}" stroke="${C.ink}" stroke-width="2"/>`;
}

function mushroom(x: number, y: number, s: number): string {
  return [
    shadow(x + 2, y + 12 * s, 16 * s, 5 * s),
    `<rect x="${f(x - 6 * s)}" y="${f(y - 2 * s)}" width="${f(12 * s)}" height="${f(14 * s)}" rx="${f(4 * s)}" fill="${C.tileA}" ${OUTLINE}/>`,
    `<path d="M ${f(x - 18 * s)} ${f(y)} Q ${f(x - 18 * s)} ${f(y - 20 * s)} ${f(x)} ${f(y - 20 * s)} Q ${f(x + 18 * s)} ${f(y - 20 * s)} ${f(x + 18 * s)} ${f(y)} Z" fill="${C.red}" ${OUTLINE}/>`,
    `<circle cx="${f(x - 7 * s)}" cy="${f(y - 9 * s)}" r="${f(3.5 * s)}" fill="${C.white}"/>`,
    `<circle cx="${f(x + 6 * s)}" cy="${f(y - 13 * s)}" r="${f(2.5 * s)}" fill="${C.white}"/>`,
  ].join("");
}

function rock(x: number, y: number, s: number, rand: Rand, color = "#b8b2cc", light = "#dcd8ea"): string {
  return [
    shadow(x + 3, y + 9 * s, 18 * s, 6 * s),
    `<path d="${blob(x, y, 18 * s, 12 * s, 0.4, rand, 7)}" fill="${color}" ${OUTLINE}/>`,
    `<path d="${blob(x - 5 * s, y - 4 * s, 6 * s, 3.5 * s, 0.3, rand, 6)}" fill="${light}"/>`,
  ].join("");
}

function grassTuft(x: number, y: number, color = C.grassDark): string {
  return `<path d="M ${f(x - 7)} ${f(y)} q 2 -10 4 -2 q 2 -13 5 0 q 3 -9 5 2" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round"/>`;
}

/** A darker patch, to give the ground some texture. */
function patch(x: number, y: number, s: number, rand: Rand, color = C.grassDark): string {
  return `<path d="${blob(x, y, 60 * s, 34 * s, 0.4, rand, 9)}" fill="${color}" opacity="0.45"/>`;
}

/** A shape drawn round 0 0, put at a point. */
const at = (x: number, y: number, s: number, ...parts: string[]) => `<g transform="translate(${f(x)} ${f(y)}) scale(${s.toFixed(2)})">${parts.join("")}</g>`;
const shape = (d: string, fill: string) => `<path d="${d}" fill="${fill}" ${OUTLINE}/>`;
const line = (d: string, color: string, width: number) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

// ---- Serpent Path: ruins in the sand ----

const SAND = { ground: "#f0d08a", dark: "#dcb368", stone: "#e9e0cf", stoneDark: "#c9bca3", rock: "#cf9f6a", rockLight: "#e4bd8c" };

function pillar(x: number, y: number, s: number): string {
  return at(x, y, s,
    shadow(4, 34, 30, 9),
    shape("M-15 28V-22L-7 -30L-1 -21L7 -33L15 -24V28Z", SAND.stone),
    line("M-5 -14V22M5 -16V22", SAND.stoneDark, 4),
    shape("M-22 26H22V37H-22Z", SAND.stone),
  );
}

function fallenPillar(x: number, y: number, s: number): string {
  return at(x, y, s,
    shadow(4, 17, 48, 9),
    shape("M-40 -14H28L36 -6L30 2L37 14H-40Z", SAND.stone),
    line("M-24 -4H22M-24 5H20", SAND.stoneDark, 4),
    `<ellipse cx="-40" cy="0" rx="8" ry="14" fill="${SAND.stoneDark}" ${OUTLINE}/>`,
  );
}

function cactus(x: number, y: number, s: number): string {
  const limbs = "M0 30V-26M0 10H-17V-6M0 2H17V-14";
  return at(x, y, s,
    shadow(4, 31, 24, 7),
    line(limbs, C.ink, 23),
    line(limbs, C.leaf, 15),
    line("M-3 22V-24", C.leafLight, 3),
    `<circle cx="0" cy="-37" r="6" fill="${C.pink}" stroke="${C.ink}" stroke-width="3"/>`,
  );
}

function snakeTrail(x: number, y: number, turn: number): string {
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(turn)})">${line("M-70 0q12 -22 24 0t24 0t24 0t24 0t24 0", SAND.dark, 7)}</g>`;
}

function pot(x: number, y: number, s: number): string {
  return at(x, y, s,
    shadow(3, 19, 20, 6),
    shape("M-8 -14C-22 -4 -18 18 -8 20H8C18 18 22 -4 8 -14Z", "#d9743f"),
    line("M-14 1L-7 6L0 1L7 6L14 1", "#ffe2b0", 4),
    shape("M-11 -21H11V-13H-11Z", "#d9743f"),
  );
}

// ---- Crossroads: dusk, when the lanterns come on ----

const DUSK = { ground: "#8f8be0", dark: "#7670cb", bark: "#6b4a7a", glow: "#ffe27a", rock: "#b9b3ea", rockLight: "#dcd8fa" };

function lantern(x: number, y: number, s: number): string {
  return at(x, y, s,
    `<circle cx="0" cy="-18" r="44" fill="${DUSK.glow}" opacity="0.28"/>`,
    shadow(3, 40, 16, 5),
    shape("M-4 -2H4V40H-4Z", DUSK.bark),
    shape("M-12 -32H12L9 -2H-9Z", DUSK.glow),
    shape("M-16 -31L0 -45L16 -31Z", DUSK.bark),
    line("M0 -28V-6", C.ink, 3),
  );
}

function signpost(x: number, y: number, s: number): string {
  return at(x, y, s,
    shadow(3, 38, 18, 5),
    shape("M-5 -36H5V38H-5Z", C.woodDark),
    shape("M-10 -30H24L34 -21L24 -12H-10Z", C.wood),
    shape("M12 -7H-22L-32 2L-22 11H12Z", "#d9925a"),
  );
}

function bareTree(x: number, y: number, s: number): string {
  const limbs = "M0 32C2 14 -2 6 0 -6M0 8C-10 0 -18 -4 -20 -20M-15 -6L-29 -10M0 -6C2 -18 10 -22 10 -36M0 2C12 -2 20 -6 25 -18M7 -22L-3 -36";
  return at(x, y, s, shadow(4, 33, 26, 7), line(limbs, C.ink, 16), line(limbs, DUSK.bark, 8));
}

const firefly = (x: number, y: number) =>
  `<circle cx="${f(x)}" cy="${f(y)}" r="10" fill="${DUSK.glow}" opacity="0.3"/><circle cx="${f(x)}" cy="${f(y)}" r="4" fill="${DUSK.glow}" stroke="${C.ink}" stroke-width="2"/>`;

// ---- Temple of Gongs: a stone temple yard with golden gongs ----

const YARD = { ground: "#b7b1a8", dark: "#a59e94", stone: "#8f8b8c", stoneLight: "#d9d4cb", gold: "#ffc21a", goldLight: "#ffe680", red: "#c8372d", pond: "#4aa9d8", pad: "#3c9c57" };

function stupa(x: number, y: number, s: number): string {
  return at(x, y, s,
    shadow(4, 33, 38, 9),
    shape("M-5 -22V-44H5V-22Z", YARD.stoneLight),
    shape("M-27 20C-31 -10 -16 -24 0 -24S31 -10 27 20Z", YARD.stone),
    `<path d="M-12 -7l6 8l-6 8l-6 -8ZM12 -7l6 8l-6 8l-6 -8Z" fill="${C.ink}"/>`,
    shape("M-35 19H35V33H-35Z", YARD.stoneLight),
  );
}

function gong(x: number, y: number, s: number): string {
  return at(x, y, s,
    shadow(4, 40, 42, 8),
    shape("M-38 40V-32H-28V40ZM28 40V-32H38V40Z", YARD.red),
    shape("M-46 -30C-48 -44 -36 -40 0 -40S48 -44 46 -30L38 -26H-38Z", YARD.gold),
    line("M-12 -26V-16M12 -26V-16", C.ink, 4),
    `<circle cx="0" cy="7" r="25" fill="${YARD.gold}" ${OUTLINE}/>`,
    `<circle cx="0" cy="7" r="16" fill="none" stroke="#d98e04" stroke-width="3"/>`,
    `<circle cx="0" cy="7" r="8" fill="${YARD.goldLight}" ${OUTLINE}/>`,
  );
}

/** A small stone temple, in steps up to a golden tip. */
function candi(x: number, y: number, s: number): string {
  return at(x, y, s,
    shadow(4, 45, 50, 10),
    shape("M-7 -48L0 -66L7 -48Z", YARD.gold),
    shape("M-14 -34H14V-48H-14Z", YARD.stoneLight),
    shape("M-23 -18H23V-34H-23Z", YARD.stone),
    shape("M-31 32V-18H31V32Z", YARD.stoneLight),
    shape("M-11 32V8C-11 -6 11 -6 11 8V32Z", C.ink),
    line("M-24 -4H-17M17 -4H24M-24 12H-17M17 12H24", YARD.dark, 4),
    shape("M-42 31H42V45H-42Z", YARD.stone),
  );
}

function banana(x: number, y: number, s: number): string {
  const leaf = (turn: number, fill: string) => `<g transform="rotate(${turn} 0 14)">${shape("M0 14C-15 0 -14 -28 0 -44C14 -28 15 0 0 14Z", fill)}${line("M0 8V-32", C.ink, 2.5)}</g>`;
  return at(x, y, s, shadow(4, 32, 28, 8), shape("M-6 6H6L8 32H-8Z", "#a7c957"), leaf(-68, C.leaf), leaf(68, C.leaf), leaf(-32, C.leafLight), leaf(32, C.leafLight), leaf(0, C.leaf));
}

function pond(x: number, y: number, s: number, rand: Rand): string {
  const pad = (px: number, py: number) => shape(`M${px} ${py}L${px + 13} ${py - 5}A14 9 0 1 0 ${px + 13} ${py + 5}Z`, YARD.pad);
  const petals = [-50, -25, 0, 25, 50].map((turn) => `<path d="M0 4C-6 -3 -5 -12 0 -17C5 -12 6 -3 0 4Z" transform="rotate(${turn} 0 4)" fill="${C.pink}" stroke="${C.ink}" stroke-width="2.5"/>`);
  return at(x, y, s, shape(blob(0, 0, 58, 33, 0.18, rand), YARD.pond), pad(-26, -7), pad(20, 13), `<g transform="translate(12 -4)">${petals.join("")}</g>`);
}

function slab(x: number, y: number, s: number, turn: number): string {
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(turn)}) scale(${s.toFixed(2)})"><path d="M-22 -15H20L23 13L-19 16Z" fill="${YARD.dark}" stroke="${YARD.dark}" stroke-width="6" stroke-linejoin="round"/></g>`;
}

// ---- Beanstalk: up in the clouds, where the giant lives ----

const HEAVEN = { ground: "#a5def8", dark: "#8accec", cloud: "#ffffff", cloudDark: "#d5effb", stone: "#c3b6e0", stoneDark: "#9f8fc7", bean: "#2fa552", gold: "#ffc21a" };

function cloud(x: number, y: number, s: number): string {
  return at(x, y, s,
    shape("M-38 20C-56 20 -56 -4 -38 -6C-38 -26 -10 -30 -2 -16C10 -30 36 -22 34 -4C52 -4 54 20 36 20Z", HEAVEN.cloud),
    line("M-26 8C-18 12 -8 12 -2 7M12 9C18 12 24 11 28 8", HEAVEN.cloudDark, 5),
  );
}

function castle(x: number, y: number, s: number): string {
  return at(x, y, s,
    shape("M-34 34V-12H-26V-4H-18V-12H-10V-4H10V-12H18V-4H26V-12H34V34Z", HEAVEN.stone),
    shape("M-13 -4V-38H-6V-31H6V-38H13V-4Z", HEAVEN.stone),
    line("M0 -38V-60", C.ink, 5),
    shape("M0 -60L20 -53L0 -46Z", C.red),
    shape("M-9 34V18C-9 8 9 8 9 18V34Z", C.ink),
    line("M-26 8H-19M19 8H26M-4 -18H4", HEAVEN.stoneDark, 5),
    shape("M-46 40C-52 28 -38 24 -32 30C-26 22 -12 24 -10 31C-2 24 12 24 14 31C22 23 36 24 38 32C50 28 52 40 44 42H-40Z", HEAVEN.cloud),
  );
}

function sprout(x: number, y: number, s: number): string {
  const stalk = "M0 34C-14 22 12 12 0 0S-12 -20 2 -34C10 -42 20 -36 16 -28";
  const leaf = (px: number, py: number, turn: number) => `<g transform="translate(${px} ${py}) rotate(${turn})">${shape("M0 0C4 -14 20 -16 30 -10C26 4 12 8 0 0Z", C.leafLight)}</g>`;
  return at(x, y, s, shadow(2, 35, 22, 6), line(stalk, C.ink, 14), line(stalk, HEAVEN.bean, 7), leaf(2, 14, 0), leaf(-4, -6, 190), leaf(-2, -18, -14));
}

function egg(x: number, y: number, s: number): string {
  return at(x, y, s,
    shadow(2, 18, 24, 6),
    shape("M0 -20C10 -20 15 -4 15 4C15 14 8 18 0 18S-15 14 -15 4C-15 -4 -10 -20 0 -20Z", HEAVEN.gold),
    line("M-6 -8C-8 -4 -9 0 -8 3", "#fff0a6", 4),
    shape("M-24 8L-14 13L-6 9L2 14L10 9L18 13L25 8C25 20 16 24 0 24S-24 20 -24 8Z", C.wood),
  );
}

function bigBoot(x: number, y: number, s: number): string {
  return at(x, y, s,
    shadow(6, 33, 42, 7),
    shape("M-26 -34H8V0C28 0 40 8 38 26H-28C-32 6 -26 -10 -26 -34Z", "#a8642f"),
    shape("M-31 24H41V33H-31Z", "#5b3216"),
    shape("M-31 -40H13V-27H-31Z", "#d9925a"),
    line("M-10 -14H4M-10 -4H6", C.tileB, 4),
  );
}

// ---- Fairy Rings: a wood by moonlight ----

const WOOD = { ground: "#3f8f86", dark: "#347b74", cap: "#b06be8", capBlue: "#4fb3ff", stem: "#fff3d6", bark: "#5a3f63", glow: "#d9ff8f", rock: "#7fa9a8", rockLight: "#a9cbc6" };

function toadstool(x: number, y: number, s: number, color: string): string {
  return at(x, y, s,
    `<circle cx="0" cy="-8" r="46" fill="${WOOD.glow}" opacity="0.16"/>`,
    shadow(3, 34, 24, 7),
    shape("M-9 -4H9C8 12 10 22 14 32H-14C-10 22 -8 12 -9 -4Z", WOOD.stem),
    shape("M-36 0C-36 -46 36 -46 36 0C24 8 -24 8 -36 0Z", color),
    `<circle cx="-16" cy="-14" r="6" fill="${C.white}"/><circle cx="5" cy="-24" r="5" fill="${C.white}"/><circle cx="19" cy="-8" r="6" fill="${C.white}"/>`,
  );
}

/** A mushroom that someone lives in. */
function home(x: number, y: number, s: number): string {
  return at(x, y, s,
    shadow(4, 41, 36, 8),
    shape("M-22 -4H22C20 14 24 28 28 40H-28C-24 28 -20 14 -22 -4Z", WOOD.stem),
    shape("M-46 0C-46 -58 46 -58 46 0C30 10 -30 10 -46 0Z", C.red),
    `<circle cx="-22" cy="-18" r="7" fill="${C.white}"/><circle cx="4" cy="-31" r="6" fill="${C.white}"/><circle cx="26" cy="-12" r="7" fill="${C.white}"/>`,
    shape("M-8 40V22C-8 11 10 11 10 22V40Z", C.woodDark),
    `<circle cx="17" cy="17" r="5" fill="${C.yellow}" stroke="${C.ink}" stroke-width="3"/>`,
  );
}

function stump(x: number, y: number, s: number): string {
  return at(x, y, s,
    shadow(3, 21, 36, 8),
    shape("M-22 -10H22C22 6 26 14 36 22H-36C-26 14 -22 6 -22 -10Z", WOOD.bark),
    `<ellipse cx="0" cy="-10" rx="22" ry="9" fill="#d9b48f" ${OUTLINE}/><ellipse cx="0" cy="-10" rx="10" ry="4" fill="none" stroke="${WOOD.bark}" stroke-width="3"/>`,
  );
}

const glowworm = (x: number, y: number) =>
  `<circle cx="${f(x)}" cy="${f(y)}" r="10" fill="${WOOD.glow}" opacity="0.35"/><circle cx="${f(x)}" cy="${f(y)}" r="4" fill="${WOOD.glow}" stroke="${C.ink}" stroke-width="2"/>`;

// ---- Hidden City: a city that only shows itself at night ----

const CITY = { ground: "#4b3f7a", dark: "#40356b", mist: "#6a5ca3", glow: "#ffd76a", unlit: "#3a3064", metal: "#8d82bf" };

const beacon = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="9" fill="${CITY.glow}" opacity="0.35"/><circle cx="${x}" cy="${y}" r="4.5" fill="${CITY.glow}" ${OUTLINE}/>`;

/** Rows of windows, some of them dark. */
const windows = (left: number, top: number, rows: string[]) =>
  rows.flatMap((row, i) => [...row].map((w, j) => `<rect x="${left + j * 12}" y="${top + i * 13}" width="7" height="8" rx="1.5" fill="${w === "1" ? CITY.glow : CITY.unlit}"/>`)).join("");

/** A tower with a stepped golden roof. */
function tower(x: number, y: number, s: number): string {
  return at(x, y, s,
    shadow(4, 58, 40, 8),
    line("M0 -58V-44", C.ink, 5),
    beacon(0, -61),
    shape("M-27 -18H27V56H-27Z", C.teal),
    shape("M-34 -16L-17 -30H17L34 -16Z", C.yellow),
    shape("M-19 -30L0 -48L19 -30Z", C.yellow),
    windows(-21.5, -9, ["1101", "1011", "0111"]),
    shape("M-9 56V40A9 9 0 0 1 9 40V56Z", CITY.glow),
  );
}

/** A taller, rounded glass tower next to a lower block. */
function skyscraper(x: number, y: number, s: number): string {
  return at(x, y, s,
    shadow(4, 58, 46, 8),
    shape("M4 0H40V56H4Z", C.pink),
    windows(18, 9, ["10", "11", "01"]),
    shape("M-36 56V-34A21 21 0 0 1 6 -34V56Z", C.purple),
    windows(-30.5, -30, ["101", "110", "011", "111", "101", "010"]),
  );
}

function streetLamp(x: number, y: number, s: number): string {
  return at(x, y, s,
    shadow(2, 40, 16, 5),
    `<circle cx="17" cy="-24" r="21" fill="${CITY.glow}" opacity="0.25"/>`,
    line("M-6 38V-26Q-6 -38 6 -38H14", C.ink, 10),
    line("M-6 38V-26Q-6 -38 6 -38H14", CITY.metal, 4),
    shape("M7 -36H27L23 -27H11Z", C.teal),
    `<circle cx="17" cy="-23" r="5.5" fill="${CITY.glow}" ${OUTLINE}/>`,
  );
}

function taxi(x: number, y: number, s: number): string {
  return at(x, y, s,
    `<path d="M40 2L70 -7V17L40 9Z" fill="${CITY.glow}" opacity="0.3"/>`,
    shadow(2, 22, 44, 7),
    shape("M-9 -30H9V-21H-9Z", C.white),
    shape("M-24 -2L-16 -21H14L25 -2Z", "#a7e6ff"),
    line("M0 -21V-2", C.ink, 4),
    shape("M-40 -3H34Q42 -3 42 5V15H-40Z", C.yellow),
    [-32, -20, -8, 4, 16].map((l) => `<rect x="${l}" y="4" width="6" height="5" fill="${C.ink}"/>`).join(""),
    `<circle cx="-22" cy="16" r="9" fill="#5a5570" ${OUTLINE}/><circle cx="22" cy="16" r="9" fill="#5a5570" ${OUTLINE}/>`,
  );
}

// ---- Mountain Pass: high up, between the snow and the river ----

const MERU = { ground: "#8fd0b4", dark: "#78bfa2", rock: "#8a87a8", rockDark: "#716e92", snow: "#ffffff", gate: "#c96f4a", rockLight: "#b3b0cb" };

function peak(x: number, y: number, s: number): string {
  return at(x, y, s,
    shadow(4, 41, 54, 8),
    shape("M-50 40L-14 -34L4 -6L16 -20L50 40Z", MERU.rock),
    shape("M-14 -34L-28 -5L-19 -10L-12 -1L-6 -9L4 -6Z", MERU.snow),
    line("M-20 14L-10 28M18 6L28 24", MERU.rockDark, 5),
  );
}

function pine(x: number, y: number, s: number): string {
  return at(x, y, s,
    shadow(3, 36, 24, 7),
    shape("M-5 18H5V35H-5Z", C.woodDark),
    shape("M0 -20L26 22H-26Z", "#2f8f62"),
    shape("M0 -44L19 -6H-19Z", "#3fae74"),
    shape("M0 -44L8 -28L0 -31L-8 -28Z", MERU.snow),
  );
}

/** A split gate, as at the foot of a temple. */
function splitGate(x: number, y: number, s: number): string {
  const half = "M-8 38V-40L-15 -30V-20L-23 -14V-2L-31 4V18L-39 24V38Z";
  return at(x, y, s, shadow(3, 39, 44, 7), shape(half, MERU.gate), `<g transform="scale(-1 1)">${shape(half, MERU.gate)}</g>`, line("M-30 28H-14M14 28H30M-22 8H-14M14 8H22", C.tileB, 4));
}

function waterfall(x: number, y: number, s: number): string {
  return at(x, y, s,
    shape("M-46 30C-40 18 40 18 46 30C40 44 -40 44 -46 30Z", C.water),
    shape("M-36 26L-30 -30H30L36 26Z", MERU.rock),
    shape("M-14 -30H14V24C8 30 -8 30 -14 24Z", C.waterLight),
    line("M-5 -20V10M6 -10V20", C.water, 4),
  );
}

// ---- The backgrounds ----

const W = 1600;
const H = 1000;

/** Points all over the page, none closer to another than the gap. */
type Spread = (count: number, minGap: number) => Point[];

/** Something that stands on the ground, drawn round 0 0. */
interface Prop {
  name: string;
  /** What it covers, shadow and all: left, top, width, height. */
  box: [number, number, number, number];
  /** How often it turns up next to the others of its size. */
  share: number;
  /** Small ones fill in between the others. */
  small?: boolean;
  svg: (rand: Rand) => string;
}

interface Scene {
  seed: number;
  ground: string;
  /** What lies flat on the ground, and so may run on under a board. */
  flat: (spread: Spread, rand: Rand) => string[];
  props: Prop[];
}

const pick = <T,>(from: T[], rand: Rand): T => from[Math.floor(rand() * from.length)];
const stone = (color: string, light: string): Prop => ({ name: "rock", box: [-26, -18, 54, 38], share: 2, svg: (rand) => rock(0, 0, 1.2, rand, color, light) });
const bloom = (name: string, color: string, share = 1): Prop => ({ name, box: [-13, -13, 26, 26], share, small: true, svg: () => flower(0, 0, color) });

const SCENES: Record<string, Scene> = {
  meadow: {
    seed: 23,
    ground: C.grass,
    flat: (spread, rand) => [
      ...spread(22, 200).map((p) => patch(p.x, p.y, 0.9 + rand() * 1.1, rand)),
      ...spread(110, 46).map((p) => grassTuft(p.x, p.y)),
    ],
    props: [
      { name: "tree", box: [-44, -44, 90, 90], share: 3, svg: (rand) => tree(0, 0, 1, rand) },
      { name: "tree2", box: [-44, -44, 90, 90], share: 2, svg: (rand) => tree(0, 0, 0.9, rand) },
      { name: "bush", box: [-36, -26, 72, 52], share: 3, svg: (rand) => bush(0, 0, 1, rand) },
      { name: "mushroom", box: [-22, -24, 46, 44], share: 2, svg: () => mushroom(0, 0, 1) },
      { ...stone("#b8b2cc", "#dcd8ea"), share: 1 },
      bloom("white-flower", C.white),
      bloom("pink-flower", C.pink),
      bloom("yellow-flower", C.yellow),
    ],
  },
  ruins: {
    seed: 7,
    ground: SAND.ground,
    flat: (spread, rand) => [
      ...spread(22, 200).map((p) => patch(p.x, p.y, 0.9 + rand() * 1.1, rand, SAND.dark)),
      ...spread(14, 230).map((p) => snakeTrail(p.x, p.y, rand() * 360)),
      ...spread(50, 60).map((p) => grassTuft(p.x, p.y, "#b98a45")),
    ],
    props: [
      { name: "pillar", box: [-26, -37, 62, 82], share: 3, svg: () => pillar(0, 0, 1) },
      { name: "fallen-pillar", box: [-52, -19, 106, 48], share: 2, svg: () => fallenPillar(0, 0, 1) },
      { name: "cactus", box: [-31, -47, 64, 88], share: 3, svg: () => cactus(0, 0, 1) },
      { name: "pot", box: [-22, -25, 46, 52], share: 2, svg: () => pot(0, 0, 1) },
      stone(SAND.rock, SAND.rockLight),
    ],
  },
  crossing: {
    seed: 11,
    ground: DUSK.ground,
    flat: (spread, rand) => [
      ...spread(22, 200).map((p) => patch(p.x, p.y, 0.9 + rand() * 1.1, rand, DUSK.dark)),
      ...spread(90, 50).map((p) => grassTuft(p.x, p.y, "#625bb8")),
    ],
    props: [
      { name: "lantern", box: [-46, -64, 92, 112], share: 4, svg: () => lantern(0, 0, 1) },
      { name: "signpost", box: [-36, -40, 74, 86], share: 2, svg: () => signpost(0, 0, 1) },
      { name: "bare-tree", box: [-40, -47, 76, 90], share: 3, svg: () => bareTree(0, 0, 1) },
      stone(DUSK.rock, DUSK.rockLight),
      { name: "firefly", box: [-11, -11, 22, 22], share: 1, small: true, svg: () => firefly(0, 0) },
    ],
  },
  temple: {
    seed: 5,
    ground: YARD.ground,
    flat: (spread, rand) => [
      ...spread(90, 80).map((p) => slab(p.x, p.y, 0.9 + rand() * 0.6, rand() * 16 - 8)),
      ...spread(36, 80).map((p) => grassTuft(p.x, p.y, "#6f9a55")),
    ],
    props: [
      { name: "gong", box: [-50, -48, 98, 98], share: 4, svg: () => gong(0, 0, 1) },
      { name: "candi", box: [-46, -70, 102, 126], share: 2, svg: () => candi(0, 0, 1) },
      { name: "stupa", box: [-38, -48, 82, 92], share: 2, svg: () => stupa(0, 0, 1) },
      { name: "banana", box: [-60, -48, 120, 92], share: 1, svg: () => banana(0, 0, 1) },
      { name: "pond", box: [-66, -40, 132, 80], share: 1, svg: (rand) => pond(0, 0, 1, rand) },
      { ...stone(YARD.stone, YARD.stoneLight), share: 1 },
      bloom("white-flower", C.white, 2),
      bloom("pink-flower", "#ffb3cf"),
    ],
  },
};

SCENES.beanstalk = {
  seed: 31,
  ground: HEAVEN.ground,
  flat: (spread, rand) => [
    ...spread(24, 190).map((p) => patch(p.x, p.y, 0.9 + rand() * 1.1, rand, HEAVEN.dark)),
    ...spread(26, 170).map((p) => patch(p.x, p.y, 0.5 + rand() * 0.6, rand, C.white)),
  ],
  props: [
    { name: "cloud", box: [-55, -30, 110, 54], share: 4, svg: () => cloud(0, 0, 1) },
    { name: "castle", box: [-54, -64, 108, 110], share: 2, svg: () => castle(0, 0, 1) },
    { name: "sprout", box: [-38, -46, 74, 90], share: 3, svg: () => sprout(0, 0, 1) },
    { name: "boot", box: [-38, -44, 90, 88], share: 1, svg: () => bigBoot(0, 0, 1) },
    { name: "egg", box: [-28, -24, 58, 52], share: 1, svg: () => egg(0, 0, 1) },
  ],
};
SCENES.fairy = {
  seed: 13,
  ground: WOOD.ground,
  flat: (spread, rand) => [
    ...spread(22, 200).map((p) => patch(p.x, p.y, 0.9 + rand() * 1.1, rand, WOOD.dark)),
    ...spread(90, 50).map((p) => grassTuft(p.x, p.y, "#2b6b64")),
  ],
  props: [
    { name: "toadstool", box: [-47, -55, 94, 98], share: 3, svg: () => toadstool(0, 0, 1, WOOD.cap) },
    { name: "toadstool2", box: [-47, -55, 94, 98], share: 2, svg: () => toadstool(0, 0, 1, WOOD.capBlue) },
    { name: "home", box: [-49, -47, 98, 98], share: 2, svg: () => home(0, 0, 1) },
    { name: "stump", box: [-40, -23, 80, 54], share: 2, svg: () => stump(0, 0, 1) },
    stone(WOOD.rock, WOOD.rockLight),
    { name: "glowworm", box: [-11, -11, 22, 22], share: 2, small: true, svg: () => glowworm(0, 0) },
    bloom("blue-flower", "#9fd0ff"),
  ],
};

SCENES.city = {
  seed: 17,
  ground: CITY.ground,
  flat: (spread, rand) => [
    ...spread(22, 200).map((p) => patch(p.x, p.y, 0.9 + rand() * 1.1, rand, CITY.dark)),
    ...spread(26, 170).map((p) => `<path d="${blob(p.x, p.y, 62, 9, 0.35, rand, 9)}" fill="${CITY.mist}" opacity="0.45"/>`),
  ],
  props: [
    { name: "tower", box: [-40, -72, 88, 140], share: 3, svg: () => tower(0, 0, 1) },
    { name: "skyscraper", box: [-46, -58, 98, 126], share: 3, svg: () => skyscraper(0, 0, 1) },
    { name: "street-lamp", box: [-16, -48, 56, 95], share: 3, svg: () => streetLamp(0, 0, 1) },
    { name: "taxi", box: [-44, -34, 116, 65], share: 2, svg: () => taxi(0, 0, 1) },
    { name: "firefly", box: [-11, -11, 22, 22], share: 1, small: true, svg: () => firefly(0, 0) },
  ],
};
SCENES.meru = {
  seed: 29,
  ground: MERU.ground,
  flat: (spread, rand) => [
    ...spread(22, 200).map((p) => patch(p.x, p.y, 0.9 + rand() * 1.1, rand, MERU.dark)),
    ...spread(90, 50).map((p) => grassTuft(p.x, p.y, "#5fa88a")),
  ],
  props: [
    { name: "peak", box: [-53, -38, 112, 88], share: 3, svg: () => peak(0, 0, 1) },
    { name: "pine", box: [-29, -48, 58, 92], share: 4, svg: () => pine(0, 0, 1) },
    { name: "gate", box: [-42, -44, 90, 91], share: 1, svg: () => splitGate(0, 0, 1) },
    { name: "waterfall", box: [-49, -33, 98, 75], share: 2, svg: () => waterfall(0, 0, 1) },
    stone(MERU.rock, MERU.rockLight),
    bloom("white-flower", C.white),
    bloom("pink-flower", "#ffb3cf"),
  ],
};

const spreader = (rand: Rand): Spread => (count, minGap) => {
  const pts: Point[] = [];
  for (let tries = 0; pts.length < count && tries < count * 60; tries++) {
    const p = { x: rand() * W, y: rand() * H };
    if (pts.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < minGap)) continue;
    pts.push(p);
  }
  return pts;
};

/** A picture that is drawn wide, so it covers any screen. */
const page = (title: string, ground: string, parts: string[]) =>
  [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice">`,
    `<title>Myth Marathon ${title}</title>`,
    `<rect width="${W}" height="${H}" fill="${ground}"/>`,
    ...parts,
    `</svg>`,
  ].join("\n");

const web = join(import.meta.dirname, "..");
const write = (path: string, text: string) => {
  mkdirSync(dirname(join(web, path)), { recursive: true });
  writeFileSync(join(web, path), text);
  console.log("wrote", path);
};

/**
 * A place outside of races, ground and props in one. The middle, where the logo
 * and the panels are, has no props down to where the home page's panel ends.
 */
function outside(art: string): string {
  const { seed, ground, flat, props } = SCENES[art];
  const rand = rng(seed);
  const spread = spreader(rand);
  const lay = (small: boolean, count: number, gap: number) => {
    const deck = props.filter((p) => (p.small ?? false) === small).flatMap((p) => Array<Prop>(p.share).fill(p));
    if (deck.length === 0) return [];
    return spread(count, gap)
      .filter((p) => Math.abs(p.x - W / 2) > 410 || p.y > 810)
      .sort((a, b) => a.y - b.y)
      .map((p) => `<g transform="translate(${f(p.x)} ${f(p.y)}) scale(${(0.9 + rand() * 0.3).toFixed(2)})">${pick(deck, rand).svg(rand)}</g>`);
  };
  return page(art, ground, [...flat(spread, rand), ...lay(true, 60, 70), ...lay(false, 45, 150)]);
}

for (const art of Object.keys(SCENES)) write(`public/board/${art}.svg`, outside(art));
const list: Record<string, Omit<Prop, "svg">[]> = {};
for (const [art, { seed, ground, flat, props }] of Object.entries(SCENES)) {
  const rand = rng(seed);
  write(`public/board/${art}/ground.svg`, page(art, ground, flat(spreader(rand), rand)));
  for (const { name, box, svg } of props) {
    write(`public/board/${art}/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(" ")}" width="${box[2]}" height="${box[3]}">${svg(rand)}</svg>`);
  }
  list[art] = props.map(({ name, box, share, small }) => ({ name, box, share, small: small ?? false }));
}
write("src/lib/gen/scenery.json", JSON.stringify(list, null, 2) + "\n");
