/**
 * Board geometry: a U-shaped track of spaces 0 (start) to trackLength
 * (finish). The same numbers draw the board art (scripts/board-art.ts) and
 * place the racer tokens on it, so they always line up.
 *
 * Landscape: the U opens upwards; start at the top of the left leg, finish
 * at the top of the right leg. Portrait is the same board mirrored along
 * its diagonal: the U opens to the left, start top-left, finish bottom-left.
 *
 * Plain TypeScript with no imports, so Node can run the art script directly.
 */

export type Orientation = "landscape" | "portrait";

export interface Point {
  x: number;
  y: number;
}

/** A space's centre and its direction of travel in degrees (0 = +x, 90 = +y). */
export interface Space extends Point {
  angle: number;
}

export interface BoardLayout {
  orientation: Orientation;
  width: number;
  height: number;
  /** Width of the track, across the direction of travel. */
  trackWidth: number;
  /** SVG path of the track's centre line, start to finish. */
  path: string;
  /** spaces[i] is space i; spaces.length = trackLength + 1. */
  spaces: Space[];
}

// The landscape frame; portrait swaps x and y.
const W = 1200;
const H = 720;
const LEFT = 150;
const RIGHT = 1050;
const TOP = 150;
const BOTTOM = 590;
const R = 180;
export const TRACK_WIDTH = 92;

type Segment =
  | { kind: "line"; from: Point; to: Point }
  | { kind: "arc"; cx: number; cy: number; from: number; to: number }; // radians, radius R

const SEGMENTS: Segment[] = [
  { kind: "line", from: { x: LEFT, y: TOP }, to: { x: LEFT, y: BOTTOM - R } },
  { kind: "arc", cx: LEFT + R, cy: BOTTOM - R, from: Math.PI, to: Math.PI / 2 },
  { kind: "line", from: { x: LEFT + R, y: BOTTOM }, to: { x: RIGHT - R, y: BOTTOM } },
  { kind: "arc", cx: RIGHT - R, cy: BOTTOM - R, from: Math.PI / 2, to: 0 },
  { kind: "line", from: { x: RIGHT, y: BOTTOM - R }, to: { x: RIGHT, y: TOP } },
];

const lengthOf = (s: Segment) =>
  s.kind === "line" ? Math.hypot(s.to.x - s.from.x, s.to.y - s.from.y) : Math.abs(s.to - s.from) * R;

const TOTAL = SEGMENTS.reduce((sum, s) => sum + lengthOf(s), 0);

/** Point and direction at distance d along the landscape centre line. */
function along(d: number): Space {
  for (const s of SEGMENTS) {
    const len = lengthOf(s);
    if (d <= len + 1e-9 || s === SEGMENTS[SEGMENTS.length - 1]) {
      const t = Math.min(1, Math.max(0, d / len));
      if (s.kind === "line") {
        const dx = s.to.x - s.from.x;
        const dy = s.to.y - s.from.y;
        return { x: s.from.x + dx * t, y: s.from.y + dy * t, angle: (Math.atan2(dy, dx) * 180) / Math.PI };
      }
      const a = s.from + (s.to - s.from) * t;
      // Travelling with decreasing angle: the tangent is the radius turned back 90°.
      const dir = a - Math.PI / 2;
      return { x: s.cx + R * Math.cos(a), y: s.cy + R * Math.sin(a), angle: (dir * 180) / Math.PI };
    }
    d -= len;
  }
  throw new Error("unreachable");
}

const swap = <T extends Point>(p: T): T => ({ ...p, x: p.y, y: p.x });

function flipAngle(angle: number): number {
  // Mirroring along the diagonal swaps the direction's x and y.
  const r = (angle * Math.PI) / 180;
  return (Math.atan2(Math.cos(r), Math.sin(r)) * 180) / Math.PI;
}

const LANDSCAPE_PATH = [
  `M ${LEFT} ${TOP}`,
  `L ${LEFT} ${BOTTOM - R}`,
  `A ${R} ${R} 0 0 0 ${LEFT + R} ${BOTTOM}`,
  `L ${RIGHT - R} ${BOTTOM}`,
  `A ${R} ${R} 0 0 0 ${RIGHT} ${BOTTOM - R}`,
  `L ${RIGHT} ${TOP}`,
].join(" ");

const PORTRAIT_PATH = [
  `M ${TOP} ${LEFT}`,
  `L ${BOTTOM - R} ${LEFT}`,
  `A ${R} ${R} 0 0 1 ${BOTTOM} ${LEFT + R}`,
  `L ${BOTTOM} ${RIGHT - R}`,
  `A ${R} ${R} 0 0 1 ${BOTTOM - R} ${RIGHT}`,
  `L ${TOP} ${RIGHT}`,
].join(" ");

export function boardLayout(orientation: Orientation, trackLength: number): BoardLayout {
  const spaces: Space[] = [];
  for (let i = 0; i <= trackLength; i++) {
    const p = along((TOTAL * i) / trackLength);
    spaces.push(orientation === "landscape" ? p : { ...swap(p), angle: flipAngle(p.angle) });
  }
  const landscape = orientation === "landscape";
  return {
    orientation,
    width: landscape ? W : H,
    height: landscape ? H : W,
    trackWidth: TRACK_WIDTH,
    path: landscape ? LANDSCAPE_PATH : PORTRAIT_PATH,
    spaces,
  };
}

/** Distance from p to the track's centre line (for keeping scenery off it). */
export function distanceToTrack(layout: BoardLayout, p: Point): number {
  let best = Infinity;
  const steps = 400;
  for (let i = 0; i <= steps; i++) {
    let q: Point = along((TOTAL * i) / steps);
    if (layout.orientation === "portrait") q = swap(q);
    best = Math.min(best, Math.hypot(q.x - p.x, q.y - p.y));
  }
  return best;
}

/**
 * Where to draw each of n racers sharing a space, as offsets from its
 * centre in board units: across the track first, then a second row.
 */
export function crowdOffsets(n: number, space: Space, spread = 26): Point[] {
  const local: Point[] = (() => {
    switch (n) {
      case 0:
      case 1:
        return [{ x: 0, y: 0 }];
      case 2:
        return [
          { x: 0, y: -spread * 0.6 },
          { x: 0, y: spread * 0.6 },
        ];
      case 3:
        return [
          { x: 0, y: -spread },
          { x: 0, y: 0 },
          { x: 0, y: spread },
        ];
      case 4:
        return [
          { x: -spread * 0.45, y: -spread * 0.6 },
          { x: -spread * 0.45, y: spread * 0.6 },
          { x: spread * 0.45, y: -spread * 0.6 },
          { x: spread * 0.45, y: spread * 0.6 },
        ];
      default:
        return [
          { x: -spread * 0.45, y: -spread },
          { x: -spread * 0.45, y: 0 },
          { x: -spread * 0.45, y: spread },
          { x: spread * 0.45, y: -spread * 0.5 },
          { x: spread * 0.45, y: spread * 0.5 },
        ];
    }
  })();
  // local x is along the direction of travel, y is across it.
  const r = (space.angle * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  return local.map((p) => ({ x: p.x * cos - p.y * sin, y: p.x * sin + p.y * cos }));
}
