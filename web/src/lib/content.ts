// The game's shared content, from the same files the server plays by.
import racers from "../../../content/racers.json";
import crossroads from "../../../content/boards/crossroads.json";
import meadowRun from "../../../content/boards/meadow-run.json";
import serpentPath from "../../../content/boards/serpent-path.json";
import sungai from "../../../content/boards/sungai.json";
import type { Board, Pack } from "./protocol";

/** Every board, in the order the lobby lists them. */
export const BOARDS = [meadowRun, serpentPath, crossroads, sungai] as Board[];

export function boardById(id: string | undefined): Board {
  return BOARDS.find((b) => b.id === id) ?? BOARDS[0];
}

export function packSize(pack: Pack): number {
  return racers.filter((r) => r.pack === pack).length;
}

export const cornersOf = (b: Board) => b.spaces.filter((s) => s.zone === "corner").length;

const once = new Set(racers.filter((r) => r.families.includes("once")).map((r) => r.id));

/** A racer whose ability works only once a race. */
export const isOnce = (racerId: string | undefined) => !!racerId && once.has(racerId);
