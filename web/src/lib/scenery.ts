import type { Point } from "./board";
import scenery from "./gen/scenery.json";

export interface Rect extends Point {
  w: number;
  h: number;
}

/** A prop on the page: its picture, and where that goes. */
export interface Standing extends Rect {
  src: string;
}

interface Prop {
  name: string;
  /** What it covers when drawn round 0 0: left, top, width, height. */
  box: number[];
  share: number;
  small: boolean;
}

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const near = (a: Rect, b: Rect, gap: number) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

/** Every prop as often as its share, shuffled. */
function deck(props: Prop[], rand: () => number): Prop[] {
  const cards = props.flatMap((p) => Array<Prop>(p.share).fill(p));
  return cards.map((p) => ({ p, k: rand() })).sort((a, b) => a.k - b.k).map((x) => x.p);
}

/**
 * Sets a board's props down on the page, only on ground that nothing uses:
 * well away from the board, so also not in the narrow lanes between its turns,
 * and not behind a panel. The same page always gets the same props.
 */
export function setScenery(art: string, page: Rect, taken: Rect[], panels: Rect[], cell: number): Standing[] {
  const props: Prop[] = (scenery as Record<string, Prop[]>)[art] ?? [];
  const rand = rng(7);
  const size = Math.min(0.85, Math.max(0.58, cell / 85));
  const standing: Standing[] = [];
  const fill = (kind: Prop[], each: number, gap: number) => {
    if (kind.length === 0) return;
    const count = Math.round((page.w * page.h) / (each * size * size));
    const cards = deck(kind, rand);
    for (let i = 0; i < count; i++) {
      const prop = cards[i % cards.length];
      for (let tries = 0; tries < 30; tries++) {
        const s = size * (0.9 + rand() * 0.25);
        const spot = { x: page.x + rand() * page.w, y: page.y + rand() * page.h, w: prop.box[2] * s, h: prop.box[3] * s };
        if (taken.some((r) => near(spot, r, cell * 0.3)) || panels.some((r) => near(spot, r, 4)) || standing.some((r) => near(spot, r, gap * size))) continue;
        standing.push({ ...spot, src: `/board/${art}/${prop.name}.svg` });
        break;
      }
    }
  };
  fill(props.filter((p) => !p.small), 62000, 56);
  fill(props.filter((p) => p.small), 46000, 30);
  // Whoever stands further down is in front.
  return standing.sort((a, b) => a.y + a.h - b.y - b.h);
}
