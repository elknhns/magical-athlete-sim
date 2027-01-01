// The game's shared content, from the same files the server plays by.
import racers from "../../../content/racers.json";
import notes from "../../../content/notes.json";
import beanstalk from "../../../content/boards/beanstalk.json";
import crossroads from "../../../content/boards/crossroads.json";
import fairyRings from "../../../content/boards/fairy-rings.json";
import meadowRun from "../../../content/boards/meadow-run.json";
import serpentPath from "../../../content/boards/serpent-path.json";
import mountMeru from "../../../content/boards/mount-meru.json";
import nightMarket from "../../../content/boards/night-market.json";
import sungai from "../../../content/boards/sungai.json";
import type { Board, Pack, Racer, TileKind } from "./protocol";

/** Every board, in the order the lobby lists them. */
export const BOARDS = [meadowRun, serpentPath, crossroads, sungai, beanstalk, fairyRings, nightMarket, mountMeru] as Board[];

export function boardById(id: string | undefined): Board {
  return BOARDS.find((b) => b.id === id) ?? BOARDS[0];
}

/** Every racer, in card order. */
export const RACERS = racers as Racer[];

/** The fine print of each racer: rulings that its card has no room for. */
export const NOTES: Record<string, string[] | undefined> = notes;

/** The racer packs that a host can add, in the order they are listed. */
export const PACKS: { id: Pack; name: string }[] = [
  { id: "nusantara", name: "Nusantara pack" },
  { id: "tales", name: "Tall Tales pack" },
  { id: "norse", name: "Norse pack" },
];

export function packSize(pack: Pack): number {
  return racers.filter((r) => r.pack === pack).length;
}

/** Whether this space lies between the fork and where the roads meet again. */
export const splits = (b: Board, pos: number) => !!b.fork && pos >= b.fork.from && pos < b.fork.to;

/** The number of the high road's first space. The numbers before it are only on the low road. */
export const enter = (b: Board) => (b.fork ? b.fork.to - b.fork.spaces.length : 0);

/** Which way a move goes: along the high road of a fork, and over the corners (Springheel). */
export interface Way {
  high?: boolean;
  hops?: boolean;
}

/** The space next to this one, on the way to another. */
function beside(b: Board, pos: number, want: number, high = false): number {
  const forward = want > pos;
  if (b.fork && high && forward && pos === b.fork.from - 1) return enter(b);
  if (b.fork && high && !forward && pos === enter(b)) return b.fork.from - 1;
  return pos + (forward ? 1 : -1);
}

/** Where the next step takes a racer on its way to another space. Over the corners, unless it has to stop on one. */
export function nextSpace(b: Board, pos: number, want: number, { high, hops }: Way = {}): number {
  let at = beside(b, pos, want, high);
  while (hops && at !== want && spaceAt(b, at, high)?.zone === "corner") at = beside(b, at, want, high);
  return at;
}

/** Whether the step that took a racer here went over a corner. */
export function hopped(b: Board, from: number, at: number, { high, hops }: Way): boolean {
  if (!hops || at === from) return false;
  const before = beside(b, at, from, high);
  return before !== from && spaceAt(b, before, high)?.zone === "corner";
}

/** How many steps it is from one space to another. */
export function stepsTo(b: Board, from: number, to: number, { high, hops }: Way = {}): number {
  if (hops) {
    let steps = 0;
    for (let at = from; at !== to; at = nextSpace(b, at, to, { high, hops })) steps++;
    return steps;
  }
  const [low, far] = from < to ? [from, to] : [to, from];
  return far - low - (b.fork && high && low < b.fork.from && far >= enter(b) ? enter(b) - b.fork.from : 0);
}

/** The space with this number, on the high road or not where the track splits. */
export const spaceAt = (b: Board, pos: number, high = false) => (high && splits(b, pos) ? b.fork!.spaces[pos - enter(b)] : b.spaces[pos - 1]);

const TILE_ORDER: TileKind[] = ["tailwind", "pitfall", "laurel", "trip", "vine", "ring", "boot", "light"];

/** Every tile on a board, one of each kind, always in the order of the rules. */
export const tileKinds = (b: Board) =>
  [...new Map([...b.spaces, ...(b.fork?.spaces ?? [])].flatMap((s) => (s.tile ? [[s.tile.kind, s.tile] as const] : []))).values()].sort((x, y) => TILE_ORDER.indexOf(x.kind) - TILE_ORDER.indexOf(y.kind));

/** "35 spaces, 4 corners". A fork gives one count for each road. */
export function sizeOf(b: Board): string {
  const roads = [b.spaces];
  if (b.fork) roads.push([...b.spaces.slice(0, b.fork.from - 1), ...b.fork.spaces, ...b.spaces.slice(b.fork.to - 1)]);
  const counts = (of: (road: Board["spaces"]) => number) => [...new Set(roads.map(of))].join(" or ");
  return `${counts((road) => road.length)} spaces, ${counts((road) => road.filter((s) => s.zone === "corner").length)} corners`;
}

const once = new Set(racers.filter((r) => r.families.includes("once")).map((r) => r.id));

/** A racer whose ability works only once a race. */
export const isOnce = (racerId: string | undefined) => !!racerId && once.has(racerId);
