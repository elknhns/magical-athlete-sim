/**
 * Draws the page background, a cartoon meadow: public/board/meadow.svg.
 *
 *   pnpm meadow-art
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";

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

function rock(x: number, y: number, s: number, rand: Rand): string {
  return [
    shadow(x + 3, y + 9 * s, 18 * s, 6 * s),
    `<path d="${blob(x, y, 18 * s, 12 * s, 0.4, rand, 7)}" fill="#b8b2cc" ${OUTLINE}/>`,
    `<path d="${blob(x - 5 * s, y - 4 * s, 6 * s, 3.5 * s, 0.3, rand, 6)}" fill="#dcd8ea"/>`,
  ].join("");
}

function grassTuft(x: number, y: number): string {
  return `<path d="M ${f(x - 7)} ${f(y)} q 2 -10 4 -2 q 2 -13 5 0 q 3 -9 5 2" fill="none" stroke="${C.grassDark}" stroke-width="3" stroke-linecap="round"/>`;
}

function cloudPatch(x: number, y: number, s: number, rand: Rand): string {
  // Darker grass patches give the meadow some texture.
  return `<path d="${blob(x, y, 60 * s, 34 * s, 0.4, rand, 9)}" fill="${C.grassDark}" opacity="0.45"/>`;
}

/** The page background: the same meadow, without a track. Drawn wide so it covers any screen. */
function meadow(): string {
  const W = 1600;
  const H = 1000;
  const rand = rng(23);
  const spread = (count: number, minGap: number): Point[] => {
    const pts: Point[] = [];
    for (let tries = 0; pts.length < count && tries < count * 60; tries++) {
      const p = { x: rand() * W, y: rand() * H };
      if (pts.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < minGap)) continue;
      pts.push(p);
    }
    return pts;
  };
  const patches = spread(22, 200).map((p) => cloudPatch(p.x, p.y, 0.9 + rand() * 1.1, rand));
  const tufts = spread(110, 46).map((p) => grassTuft(p.x, p.y));
  const flowers = spread(50, 60).map((p) => flower(p.x, p.y, [C.white, C.pink, C.yellow][Math.floor(rand() * 3)]));
  const big = spread(26, 150)
    .map((p) => {
      const k = rand();
      if (k < 0.45) return { y: p.y, svg: tree(p.x, p.y, 0.8 + rand() * 0.4, rand) };
      if (k < 0.75) return { y: p.y, svg: bush(p.x, p.y, 0.9 + rand() * 0.3, rand) };
      if (k < 0.88) return { y: p.y, svg: mushroom(p.x, p.y, 1) };
      return { y: p.y, svg: rock(p.x, p.y, 1, rand) };
    })
    .sort((a, c) => a.y - c.y);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice">`,
    `<title>Myth Marathon meadow</title>`,
    `<rect width="${W}" height="${H}" fill="${C.grass}"/>`,
    ...patches,
    ...tufts,
    ...flowers,
    ...big.map((x) => x.svg),
    `</svg>`,
  ].join("\n");
}

const file = join(import.meta.dirname, "../public/board/meadow.svg");
writeFileSync(file, meadow());
console.log("wrote", file);
