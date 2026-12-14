/**
 * Draws the board art: public/board/landscape.svg and portrait.svg.
 * Run after changing the board geometry or the art:
 *
 *   pnpm board-art
 *
 * Everything is original: a cartoon meadow with thick outlines, a dirt road
 * of numbered tiles, and scenery nodding to our own racers (the Kraken's
 * lake, Baba Yaga's hut, a grandstand of cheering blobs).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { boardLayout, distanceToTrack, type BoardLayout, type Orientation, type Point } from "../src/lib/board.ts";

const TRACK_LENGTH = 30; // matches the server's default track
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "board");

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
const SPECTATORS = [C.pink, C.yellow, C.teal, C.purple, C.orange, C.red, "#5b8cff", "#c6f36b"];
const FONT = `'Arial Black','Arial Rounded MT Bold',Futura,Impact,sans-serif`;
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

// ---- Scenery pieces ----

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

/** The title sign: a wooden board on two posts. */
function titleSign(x: number, y: number, w: number): string {
  const h = 118;
  return [
    shadow(x + 8, y + h / 2 + 34, w / 2, 14),
    `<rect x="${f(x - w / 2 + 40)}" y="${f(y)}" width="16" height="${h / 2 + 34}" rx="5" fill="${C.woodDark}" ${OUTLINE}/>`,
    `<rect x="${f(x + w / 2 - 56)}" y="${f(y)}" width="16" height="${h / 2 + 34}" rx="5" fill="${C.woodDark}" ${OUTLINE}/>`,
    `<g transform="rotate(-3 ${x} ${y})">`,
    `<rect x="${f(x - w / 2)}" y="${f(y - h / 2)}" width="${w}" height="${h}" rx="18" fill="${C.wood}" ${OUTLINE.replace('"4"', '"5"')}/>`,
    `<path d="M ${f(x - w / 2 + 16)} ${f(y - 14)} h ${w - 32} M ${f(x - w / 2 + 16)} ${f(y + 22)} h ${w - 32}" stroke="${C.woodDark}" stroke-width="3" opacity="0.5"/>`,
    `<text x="${x}" y="${y - 6}" text-anchor="middle" font-family="${FONT}" font-weight="900" font-size="46" fill="${C.yellow}" stroke="${C.ink}" stroke-width="8" paint-order="stroke" letter-spacing="2">MYTH</text>`,
    `<text x="${x}" y="${y + 42}" text-anchor="middle" font-family="${FONT}" font-weight="900" font-size="46" fill="${C.white}" stroke="${C.ink}" stroke-width="8" paint-order="stroke" letter-spacing="2">MARATHON</text>`,
    `</g>`,
  ].join("");
}

/** The Kraken's lake: water, lily pads and a few curious tentacles. */
function lake(x: number, y: number, rx: number, ry: number, rand: Rand): string {
  const tentacle = (tx: number, ty: number, flip: number) =>
    `<path d="M ${f(tx - 10)} ${f(ty + 14)} C ${f(tx - 12)} ${f(ty - 18)}, ${f(tx + 22 * flip)} ${f(ty - 36)}, ${f(tx + 20 * flip)} ${f(ty - 12)} C ${f(tx + 18 * flip)} ${f(ty)}, ${f(tx + 6 * flip)} ${f(ty - 6)}, ${f(tx + 8 * flip)} ${f(ty - 14)} C ${f(tx + 2)} ${f(ty - 10)}, ${f(tx + 8)} ${f(ty + 6)}, ${f(tx + 10)} ${f(ty + 14)} Z" fill="${C.purple}" ${OUTLINE}/>` +
    [0, 1, 2].map((k) => `<circle cx="${f(tx + (flip > 0 ? 6 + k * 3 : -2 - k * 3))}" cy="${f(ty - 4 - k * 9)}" r="2.6" fill="#d8c7ff"/>`).join("");
  return [
    `<path d="${blob(x, y, rx + 10, ry + 10, 0.16, rand, 12)}" fill="${C.grassLight}" ${OUTLINE}/>`,
    `<path d="${blob(x, y, rx, ry, 0.16, rand, 12)}" fill="${C.water}" ${OUTLINE}/>`,
    `<path d="M ${f(x - rx * 0.55)} ${f(y - ry * 0.35)} q 18 -10 36 0 M ${f(x + rx * 0.2)} ${f(y + ry * 0.45)} q 18 -10 36 0 M ${f(x - rx * 0.2)} ${f(y + ry * 0.05)} q 14 -8 28 0" fill="none" stroke="${C.waterLight}" stroke-width="5" stroke-linecap="round"/>`,
    `<path d="M ${f(x + rx * 0.5)} ${f(y - ry * 0.3)} m -16 0 a 16 12 0 1 0 32 0 a 16 12 0 1 0 -32 0 l 16 0 z" fill="${C.leafLight}" ${OUTLINE.replace('"4"', '"3"')}/>`,
    `<circle cx="${f(x + rx * 0.5 + 4)}" cy="${f(y - ry * 0.3 - 4)}" r="4" fill="${C.pink}"/>`,
    ...[
      [x - rx * 0.22, y - ry * 0.02, 1],
      [x + rx * 0.2, y + ry * 0.22, -1],
      [x - rx * 0.55, y + ry * 0.38, 1],
    ].map(([tx, ty, flip]) => `<g transform="translate(${f(tx)} ${f(ty)}) scale(1.45) translate(${f(-tx)} ${f(-ty)})">${tentacle(tx, ty, flip)}</g>`),
  ].join("");
}

/** Baba Yaga's hut, up on its chicken legs. */
function hut(x: number, y: number): string {
  const leg = (lx: number, flip: number) =>
    `<path d="M ${f(lx)} ${f(y + 14)} q ${6 * flip} 22 ${-2 * flip} 40" fill="none" stroke="${C.orange}" stroke-width="9" stroke-linecap="round"/>` +
    `<path d="M ${f(lx)} ${f(y + 14)} q ${6 * flip} 22 ${-2 * flip} 40" fill="none" stroke="${C.ink}" stroke-width="2.5" stroke-linecap="round" opacity="0.6"/>` +
    `<path d="M ${f(lx - 2 * flip - 12)} ${f(y + 56)} l 12 -4 l 12 4 M ${f(lx - 2 * flip)} ${f(y + 52)} l 0 8" fill="none" stroke="${C.orange}" stroke-width="5" stroke-linecap="round"/>`;
  return [
    shadow(x + 6, y + 62, 56, 12),
    leg(x - 22, 1),
    leg(x + 22, -1),
    `<rect x="${f(x - 48)}" y="${f(y - 40)}" width="96" height="60" rx="8" fill="${C.wood}" ${OUTLINE}/>`,
    [0, 1, 2].map((k) => `<path d="M ${f(x - 44)} ${f(y - 24 + k * 16)} h 88" stroke="${C.woodDark}" stroke-width="3"/>`).join(""),
    `<path d="M ${f(x - 60)} ${f(y - 34)} L ${f(x)} ${f(y - 86)} L ${f(x + 60)} ${f(y - 34)} Z" fill="#7a4a8c" ${OUTLINE}/>`,
    `<path d="M ${f(x - 30)} ${f(y - 52)} l 8 -6 M ${f(x + 18)} ${f(y - 62)} l 8 6" stroke="#a774b8" stroke-width="4" stroke-linecap="round"/>`,
    `<rect x="${f(x - 14)}" y="${f(y - 26)}" width="28" height="26" rx="5" fill="${C.yellow}" ${OUTLINE.replace('"4"', '"3"')}/>`,
    `<path d="M ${f(x)} ${f(y - 26)} v 26 M ${f(x - 14)} ${f(y - 13)} h 28" stroke="${C.ink}" stroke-width="2.5"/>`,
    `<path d="M ${f(x + 30)} ${f(y - 70)} v -20 h 14 v 30" fill="${C.wood}" ${OUTLINE.replace('"4"', '"3"')}/>`,
    `<circle cx="${f(x + 40)}" cy="${f(y - 104)}" r="7" fill="#e7e2f3" opacity="0.9"/><circle cx="${f(x + 50)}" cy="${f(y - 118)}" r="9" fill="#e7e2f3" opacity="0.8"/>`,
  ].join("");
}

/** Bleachers full of cheering blobs. */
function grandstand(x: number, y: number, w: number, rand: Rand): string {
  const rows = 3;
  const rowH = 26;
  const out = [shadow(x + 8, y + rows * rowH / 2 + 18, w / 2 + 10, 12)];
  out.push(`<rect x="${f(x - w / 2 - 10)}" y="${f(y - rows * rowH / 2 - 14)}" width="${w + 20}" height="${rows * rowH + 28}" rx="14" fill="${C.woodDark}" ${OUTLINE}/>`);
  for (let r = 0; r < rows; r++) {
    const ry = y - rows * rowH / 2 + r * rowH;
    out.push(`<rect x="${f(x - w / 2)}" y="${f(ry + 12)}" width="${w}" height="10" rx="4" fill="${C.wood}" stroke="${C.ink}" stroke-width="2.5"/>`);
    const n = Math.floor(w / 30);
    for (let i = 0; i < n; i++) {
      const bx = x - w / 2 + 15 + i * (w - 30) / (n - 1) + (rand() - 0.5) * 6;
      const by = ry + 6 + (rand() - 0.5) * 4;
      const col = SPECTATORS[Math.floor(rand() * SPECTATORS.length)];
      if (rand() < 0.45) {
        out.push(`<path d="M ${f(bx - 8)} ${f(by)} l -7 -12 M ${f(bx + 8)} ${f(by)} l 7 -12" stroke="${C.ink}" stroke-width="3" stroke-linecap="round"/>`);
      }
      out.push(`<circle cx="${f(bx)}" cy="${f(by)}" r="11" fill="${col}" stroke="${C.ink}" stroke-width="3"/>`);
      out.push(`<circle cx="${f(bx - 3.5)}" cy="${f(by - 2)}" r="2.4" fill="${C.ink}"/><circle cx="${f(bx + 3.5)}" cy="${f(by - 2)}" r="2.4" fill="${C.ink}"/>`);
      out.push(rand() < 0.5 ? `<path d="M ${f(bx - 4)} ${f(by + 4)} q 4 4 8 0" fill="none" stroke="${C.ink}" stroke-width="2"/>` : `<ellipse cx="${f(bx)}" cy="${f(by + 5)}" rx="3" ry="3.5" fill="${C.ink}"/>`);
    }
  }
  // Bunting along the top.
  const top = y - rows * rowH / 2 - 14;
  const flags = Math.floor(w / 26);
  out.push(`<path d="M ${f(x - w / 2 - 10)} ${f(top)} Q ${f(x)} ${f(top + 14)} ${f(x + w / 2 + 10)} ${f(top)}" fill="none" stroke="${C.ink}" stroke-width="2.5"/>`);
  for (let i = 0; i < flags; i++) {
    const t = (i + 0.5) / flags;
    const fx = x - w / 2 - 10 + t * (w + 20);
    const fy = top + 14 * 4 * t * (1 - t) * 0.5 * 2;
    out.push(`<path d="M ${f(fx - 8)} ${f(fy)} L ${f(fx + 8)} ${f(fy)} L ${f(fx)} ${f(fy + 14)} Z" fill="${SPECTATORS[i % SPECTATORS.length]}" stroke="${C.ink}" stroke-width="2"/>`);
  }
  return out.join("");
}

/** A signpost with an upright label, for the start and the finish. */
function signpost(x: number, y: number, label: string, kind: "start" | "finish", compact = false): string {
  const w = label.length * 17 + 30;
  if (compact) {
    // Just the label, with a little flag inside: fits a narrow margin.
    const bw = w + 30;
    const fx = x - bw / 2 + 12;
    const mini =
      kind === "finish"
        ? `<rect x="${f(fx)}" y="${f(y - 9)}" width="18" height="18" fill="${C.white}" stroke="${C.ink}" stroke-width="2.5"/>` +
          [0, 1].map((r) => [0, 1].map((c) => ((r + c) % 2 === 0 ? `<rect x="${f(fx + c * 9)}" y="${f(y - 9 + r * 9)}" width="9" height="9" fill="${C.ink}"/>` : "")).join("")).join("")
        : `<path d="M ${f(fx)} ${f(y - 9)} l 18 9 l -18 9 Z" fill="${C.teal}" stroke="${C.ink}" stroke-width="2.5" stroke-linejoin="round"/>`;
    return [
      shadow(x + 4, y + 20, bw / 2, 6),
      `<rect x="${f(x - bw / 2)}" y="${f(y - 17)}" width="${bw}" height="34" rx="9" fill="${kind === "finish" ? C.yellow : C.white}" ${OUTLINE}/>`,
      mini,
      `<text x="${f(x + 12)}" y="${y + 8}" text-anchor="middle" font-family="${FONT}" font-weight="900" font-size="21" fill="${C.ink}" letter-spacing="1">${label}</text>`,
    ].join("");
  }
  const flag =
    kind === "finish"
      ? (() => {
          const cells: string[] = [];
          for (let r = 0; r < 3; r++)
            for (let c = 0; c < 4; c++)
              if ((r + c) % 2 === 0) cells.push(`<rect x="${f(x + 4 + c * 9)}" y="${f(y - 62 + r * 9)}" width="9" height="9" fill="${C.ink}"/>`);
          return `<rect x="${f(x + 4)}" y="${f(y - 62)}" width="36" height="27" fill="${C.white}" stroke="${C.ink}" stroke-width="3"/>` + cells.join("");
        })()
      : `<path d="M ${f(x + 4)} ${f(y - 62)} l 34 12 l -34 12 Z" fill="${C.teal}" stroke="${C.ink}" stroke-width="3" stroke-linejoin="round"/>`;
  return [
    shadow(x + 4, y + 26, 30, 7),
    `<rect x="${f(x - 4)}" y="${f(y - 66)}" width="8" height="92" rx="3" fill="${C.woodDark}" ${OUTLINE.replace('"4"', '"3"')}/>`,
    flag,
    `<rect x="${f(x - w / 2)}" y="${f(y - 20)}" width="${w}" height="34" rx="9" fill="${kind === "finish" ? C.yellow : C.white}" ${OUTLINE}/>`,
    `<text x="${x}" y="${y + 6}" text-anchor="middle" font-family="${FONT}" font-weight="900" font-size="21" fill="${C.ink}" letter-spacing="1">${label}</text>`,
  ].join("");
}

// ---- The track ----

function track(b: BoardLayout): string {
  const out: string[] = [
    `<path d="${b.path}" fill="none" stroke="${C.ink}" stroke-width="${b.trackWidth + 22}" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="${b.path}" fill="none" stroke="${C.dirt}" stroke-width="${b.trackWidth + 12}" stroke-linecap="round" stroke-linejoin="round"/>`,
  ];
  const last = b.spaces.length - 1;
  b.spaces.forEach((s, i) => {
    const along = 46;
    const across = b.trackWidth - 8;
    const t = `translate(${f(s.x)} ${f(s.y)}) rotate(${f(s.angle)})`;
    let fill = i % 2 === 0 ? C.tileA : C.tileB;
    if (i % 5 === 0) fill = C.tile5;
    if (i === 0) fill = C.teal;
    out.push(`<rect x="${-along / 2}" y="${-across / 2}" width="${along}" height="${across}" rx="10" transform="${t}" fill="${fill}" ${OUTLINE.replace('"4"', '"3.5"')}/>`);
    if (i === last) {
      // Checkered finish.
      const cells: string[] = [];
      const n = 4;
      const cw = along / n;
      const rows = 7;
      const ch = across / rows;
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < n; c++)
          if ((r + c) % 2 === 0) cells.push(`<rect x="${f(-along / 2 + c * cw)}" y="${f(-across / 2 + r * ch)}" width="${f(cw)}" height="${f(ch)}" fill="${C.ink}"/>`);
      out.push(`<g transform="${t}"><clipPath id="fin"><rect x="${-along / 2}" y="${-across / 2}" width="${along}" height="${across}" rx="10"/></clipPath><rect x="${-along / 2}" y="${-across / 2}" width="${along}" height="${across}" rx="10" fill="${C.white}"/><g clip-path="url(#fin)">${cells.join("")}</g><rect x="${-along / 2}" y="${-across / 2}" width="${along}" height="${across}" rx="10" fill="none" stroke="${C.ink}" stroke-width="3.5"/></g>`);
    } else if (i === 0) {
      out.push(`<g transform="${t}">${[-1, 0, 1].map((k) => `<path d="M ${-along / 2 + 8} ${k * 20 - 6} l 12 6 l -12 6" fill="none" stroke="${C.white}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`).join("")}</g>`);
    } else {
      const big = i % 5 === 0;
      out.push(
        `<text x="${f(s.x)}" y="${f(s.y + (big ? 9 : 7))}" text-anchor="middle" font-family="${FONT}" font-weight="900" font-size="${big ? 25 : 19}" fill="${C.ink}" opacity="${big ? 1 : 0.55}">${i}</text>`,
      );
    }
  });
  return out.join("");
}

// ---- Composition ----

interface Piece {
  at: Point;
  r: number; // keep-out radius for scattered scenery
  svg: (rand: Rand) => string;
}

function pieces(o: Orientation): { pieces: Piece[]; start: Point; finish: Point; compact: boolean } {
  if (o === "landscape") {
    return {
      start: { x: 150, y: 64 },
      finish: { x: 1050, y: 64 },
      compact: false,
      pieces: [
        { at: { x: 600, y: 140 }, r: 230, svg: () => titleSign(600, 140, 400) },
        { at: { x: 380, y: 360 }, r: 160, svg: (rand) => lake(380, 360, 135, 88, rand) },
        { at: { x: 830, y: 350 }, r: 110, svg: () => hut(830, 350) },
        { at: { x: 600, y: 452 }, r: 140, svg: (rand) => grandstand(600, 452, 270, rand) },
      ],
    };
  }
  return {
    start: { x: 160, y: 62 },
    finish: { x: 160, y: 1142 },
    compact: true,
    pieces: [
      { at: { x: 290, y: 318 }, r: 200, svg: () => titleSign(290, 318, 360) },
      { at: { x: 280, y: 545 }, r: 150, svg: (rand) => lake(280, 545, 140, 90, rand) },
      { at: { x: 285, y: 745 }, r: 130, svg: (rand) => grandstand(285, 745, 250, rand) },
      { at: { x: 320, y: 925 }, r: 100, svg: () => hut(320, 925) },
    ],
  };
}

function scatter(b: BoardLayout, keepOut: Piece[], rand: Rand, count: number, minGap: number, clearance: number): Point[] {
  const pts: Point[] = [];
  for (let tries = 0; pts.length < count && tries < count * 60; tries++) {
    const p = { x: 20 + rand() * (b.width - 40), y: 20 + rand() * (b.height - 40) };
    if (distanceToTrack(b, p) < b.trackWidth / 2 + clearance) continue;
    if (keepOut.some((k) => Math.hypot(k.at.x - p.x, k.at.y - p.y) < k.r)) continue;
    if (pts.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < minGap)) continue;
    pts.push(p);
  }
  return pts;
}

function board(o: Orientation): string {
  const b = boardLayout(o, TRACK_LENGTH);
  const rand = rng(o === "landscape" ? 7 : 11);
  const { pieces: set, start, finish, compact } = pieces(o);
  const signs: Piece[] = [
    { at: start, r: 80, svg: () => signpost(start.x, start.y, "START", "start", compact) },
    { at: finish, r: 80, svg: () => signpost(finish.x, finish.y, "FINISH", "finish", compact) },
  ];
  const all = [...set, ...signs];

  const patches = scatter(b, [], rand, 14, 160, 10).map((p) => cloudPatch(p.x, p.y, 0.8 + rand() * 0.8, rand));
  const tufts = scatter(b, all, rand, 60, 34, 14).map((p) => grassTuft(p.x, p.y));
  const flowers = scatter(b, all, rand, 26, 40, 18).map((p) => flower(p.x, p.y, [C.white, C.pink, C.yellow][Math.floor(rand() * 3)]));
  const big = scatter(b, all, rand, 18, 84, 58).map((p) => {
    const k = rand();
    if (k < 0.5) return { y: p.y, svg: tree(p.x, p.y, 0.8 + rand() * 0.35, rand) };
    if (k < 0.75) return { y: p.y, svg: bush(p.x, p.y, 0.9 + rand() * 0.3, rand) };
    if (k < 0.88) return { y: p.y, svg: mushroom(p.x, p.y, 1) };
    return { y: p.y, svg: rock(p.x, p.y, 1, rand) };
  });

  // Draw back to front by height so overlaps look right.
  const front = [...big, ...all.map((p) => ({ y: p.at.y, svg: p.svg(rand) }))].sort((a, c) => a.y - c.y);

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${b.width} ${b.height}" width="${b.width}" height="${b.height}">`,
    `<title>Myth Marathon board</title>`,
    `<defs><clipPath id="frame"><rect width="${b.width}" height="${b.height}" rx="36"/></clipPath></defs>`,
    `<g clip-path="url(#frame)">`,
    `<rect width="${b.width}" height="${b.height}" fill="${C.grass}"/>`,
    ...patches,
    ...tufts,
    ...flowers,
    track(b),
    ...front.map((x) => x.svg),
    `</g>`,
    `<rect x="4" y="4" width="${b.width - 8}" height="${b.height - 8}" rx="34" fill="none" stroke="${C.ink}" stroke-width="8"/>`,
    `</svg>`,
  ].join("\n");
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

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "meadow.svg"), meadow());
console.log("wrote", join(OUT, "meadow.svg"));
for (const o of ["landscape", "portrait"] as const) {
  const file = join(OUT, `${o}.svg`);
  writeFileSync(file, board(o));
  console.log("wrote", file);
}
