import type { Board } from "./protocol";

/** A space's side in the board drawing's units. */
export const CELL = 34;

export interface Point {
  x: number;
  y: number;
}

/** One space as drawn: a square, or a longer rectangle for the start. */
export interface Shape extends Point {
  w: number;
  h: number;
  /** Direction of travel, a unit step on the grid. */
  dir: Point;
  /** The same on the way in, if the track turns here. */
  into?: Point;
  path: string;
}

export interface BoardLayout {
  /** Standing upright: rows and columns swapped. */
  turned: boolean;
  /** In spaces. */
  cols: number;
  rows: number;
  start: Shape;
  /** shapes[i] is space i + 1. */
  spaces: Shape[];
  /** The high road, where the track splits: high[i] is space enter + i. */
  high: Shape[];
  enter: number;
  /** The spaces where the track splits and where the roads meet: which ways lead in, and which lead out. */
  signposts: { n: number; shape: Shape; ins: Point[]; outs: Point[] }[];
  /** The roads' names, between the two and pointing to each. */
  signs: (Point & { name: string; dir: Point })[];
  second: Shape;
  first: Shape;
}

const sub = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });

/** A rectangle whose corners have these radii: top left, top right, bottom right, bottom left. */
function rounded(x: number, y: number, w: number, h: number, [a, b, c, d]: number[]): string {
  const arc = (r: number, to: string) => (r ? `A${r} ${r} 0 0 1 ${to}` : "");
  return (
    `M${x + a} ${y}H${x + w - b}${arc(b, `${x + w} ${y + b}`)}V${y + h - c}${arc(c, `${x + w - c} ${y + h}`)}` +
    `H${x + d}${arc(d, `${x} ${y + h - d}`)}V${y + a}${arc(a, `${x + a} ${y}`)}Z`
  );
}

/** Radii for the corners that lie on this side of the middle. A side of 0 matches both. */
function radiiTowards(side: Point, r: number): number[] {
  const corners = [
    { x: -1, y: -1 },
    { x: 1, y: -1 },
    { x: 1, y: 1 },
    { x: -1, y: 1 },
  ];
  return corners.map((c) => (side.x * c.x >= 0 && side.y * c.y >= 0 ? r : 0));
}

const SQUARE = [0, 0, 0, 0];

/** Where everything on a board goes. Turned swaps rows and columns, so a wide board stands upright. */
export function layoutBoard(board: Board, turned: boolean): BoardLayout {
  const at = ([col, row]: number[]): Point => (turned ? { x: row, y: col } : { x: col, y: row });
  const start = board.start.map(at);
  const cells = board.spaces.map((s) => at(s.cell));
  const { from, to } = board.fork ?? { from: 0, to: 0 };
  const high = (board.fork?.spaces ?? []).map((s) => at(s.cell));
  const [second, first] = board.finish.map(at);
  const all = [...start, ...cells, ...high, second, first];

  const box = (a: Point, b: Point, dir: Point, radii: number[]): Shape => {
    const x = Math.min(a.x, b.x) * CELL;
    const y = Math.min(a.y, b.y) * CELL;
    const w = (Math.abs(a.x - b.x) + 1) * CELL;
    const h = (Math.abs(a.y - b.y) + 1) * CELL;
    return { x, y, w, h, dir, path: rounded(x, y, w, h, radii) };
  };

  /** The spaces of one way from the start to the finish. */
  const road = (cells: Point[], corner: (i: number) => boolean): Shape[] =>
    cells.map((c, i) => {
      const into = sub(c, i ? cells[i - 1] : start[start.length - 1]);
      const out = sub(i + 1 < cells.length ? cells[i + 1] : second, c);
      // A corner is rounded on the outside of the turn, unless another road leaves or comes in there.
      const joined = from > 0 && (i + 2 === from || c === cells[cells.length - 1 - (board.spaces.length - to)]);
      return { ...box(c, c, out, corner(i) && !joined ? radiiTowards(sub(into, out), CELL * 0.42) : SQUARE), into };
    });
  const upper = [...cells.slice(0, from - 1), ...high, ...cells.slice(to - 1)];
  const lows = road(cells, (i) => board.spaces[i].zone === "corner");
  const highs = high.length ? road(upper, (i) => board.fork!.spaces[i + 1 - from]?.zone === "corner").slice(from - 1, from - 1 + high.length) : [];

  const signposts: BoardLayout["signposts"] = [];
  if (board.fork) {
    const [split, join] = [cells[from - 2], cells[to - 1]];
    signposts.push(
      { n: from - 1, shape: lows[from - 2], ins: [sub(cells[from - 3], split)], outs: [sub(high[0], split), sub(cells[from - 1], split)] },
      { n: to, shape: lows[to - 1], ins: [sub(high[high.length - 1], join), sub(cells[to - 2], join)], outs: [sub(cells[to], join)] },
    );
  }

  const signs: BoardLayout["signs"] = [];
  if (board.fork) {
    // From the middle of the ring, towards the middle of each road.
    const middle = (road: Point[]) => {
      const [a, b] = [road[Math.floor((road.length - 1) / 2)], road[Math.ceil((road.length - 1) / 2)]];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    };
    const [up, down] = [middle(high), middle(cells.slice(from - 1, to - 1))];
    for (const [name, to, other] of [[board.fork.high, up, down], [board.fork.low, down, up]] as const) {
      const wide = Math.abs(to.x - other.x) > Math.abs(to.y - other.y);
      const dir = { x: wide ? Math.sign(to.x - other.x) : 0, y: wide ? 0 : Math.sign(to.y - other.y) };
      signs.push({ name, dir, x: ((up.x + down.x + 1) / 2 + dir.x * 1.55) * CELL, y: ((up.y + down.y + 1) / 2 + dir.y * 0.7) * CELL });
    }
  }

  const startDir = sub(cells[0], start[start.length - 1]);
  const lastDir = sub(first, second);
  return {
    turned,
    cols: Math.max(...all.map((p) => p.x)) + 1,
    rows: Math.max(...all.map((p) => p.y)) + 1,
    start: box(start[0], start[start.length - 1], startDir, radiiTowards({ x: -startDir.x, y: -startDir.y }, CELL / 2)),
    spaces: lows,
    high: highs,
    enter: to - high.length,
    signposts,
    signs,
    second: box(second, second, sub(second, cells[cells.length - 1]), SQUARE),
    first: box(first, first, lastDir, radiiTowards(lastDir, CELL / 2)),
  };
}

/** The shape racers on space pos stand on. The finish has a spot for each of the two places. */
export function shapeAt(layout: BoardLayout, pos: number, place: number, high = false): Shape {
  if (pos <= 0) return layout.start;
  if (high && layout.high[pos - layout.enter]) return layout.high[pos - layout.enter];
  if (pos <= layout.spaces.length) return layout.spaces[pos - 1];
  return place === 2 ? layout.second : layout.first;
}

/** Where racer i of n stands on a shape, and how big it is next to a racer that has the space to itself. */
export function standAt(shape: Shape, i: number, n: number): Point & { scale: number } {
  const middle = { x: shape.x + shape.w / 2, y: shape.y + shape.h / 2 };
  if (n === 1) return { ...middle, scale: 1 };
  if (shape.w !== shape.h) {
    // Along the start: in a row, or in two when there are many.
    const many = n > 2;
    const along = (i / (n - 1) - 0.5) * CELL * (many ? 1.35 : 1);
    const across = many ? (i % 2 ? 0.27 : -0.27) * CELL : 0;
    const wide = shape.w > shape.h;
    return { x: middle.x + (wide ? along : across), y: middle.y + (wide ? across : along), scale: many ? 0.72 : 0.95 };
  }
  const angle = (2 * Math.PI * i) / n - (n === 2 ? 0 : Math.PI / 2);
  const r = CELL * (n === 2 ? 0.24 : 0.28);
  return { x: middle.x + r * Math.cos(angle), y: middle.y + r * Math.sin(angle), scale: n === 2 ? 0.8 : 0.68 };
}
