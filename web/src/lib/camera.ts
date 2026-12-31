import type { Point } from "./board";
import { isDrag, originOf, targetsOf } from "./effects";
import type { Decision, MatchView } from "./protocol";
import type { Playback } from "./usePlayback";

/** How the board is drawn in its box: moved, in pixels, then scaled from its top left corner. */
export interface Camera {
  x: number;
  y: number;
  scale: number;
}

interface Size {
  w: number;
  h: number;
}

/** How many spaces the close view shows along its shorter side. */
const SPACES = 4.6;
/** Room round the racers in view, in spaces. */
const ROOM = 1.3;
/** How far the camera may look past the board's edge, as a share of its box. */
const PAST = 0.15;

/** The racers to look at now. None: the whole board. */
export function focusOf({ now, pending }: Playback, match: MatchView, decision?: Decision): string[] {
  const e = now?.event;
  if (!e) return decision ? [decision.racerId, ...(decision.targets ?? [])] : [match.activeRacerId ?? ""];
  switch (e.type) {
    case "swapped":
      return (e.moves ?? []).map((m) => m.racerId);
    case "ability":
      if (e.racerId === "surtr") return []; // it all burns
      return [originOf(e) ?? "", ...targetsOf(e, pending)];
    case "blocked":
      return [e.racerId ?? "", e.target ?? ""];
    case "pickStarted":
    case "revealed":
    case "startRolled":
    case "raceStarted":
    case "lights":
      return [];
  }
  return isDrag(e) ? [e.racerId ?? "", "davyjones"] : [e.racerId ?? ""];
}

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

/** Frames these points as closely as they fit. Without any, the whole board stands in the middle. */
export function frame(points: Point[], box: Size, board: Size, cell: number): Camera {
  let scale = 1;
  let middle = { x: board.w / 2, y: board.h / 2 };
  if (points.length > 0) {
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const room = 2 * ROOM * cell;
    const close = clamp(Math.min(box.w, box.h) / (SPACES * cell), 1.5, 3);
    scale = Math.max(1, Math.min(close, box.w / (right - left + room), box.h / (bottom - top + room)));
    middle = { x: (left + right) / 2, y: (top + bottom) / 2 };
  }
  const along = (at: number, view: number, size: number) => (size <= view ? (view - size) / 2 : clamp(view / 2 - at, view * (1 - PAST) - size, view * PAST));
  return { x: along(middle.x * scale, box.w, board.w * scale), y: along(middle.y * scale, box.h, board.h * scale), scale };
}
