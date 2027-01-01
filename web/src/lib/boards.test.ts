import { expect, test } from "vitest";
import { songFor, songOf } from "./audio/music";
import { layoutBoard, shapeAt } from "./board";
import { BOARDS, boardById, nextSpace, sizeOf, spaceAt, stepsTo } from "./content";

test.each(BOARDS.map((b) => b.id))("%s has its own song", (id) => {
  expect(songFor(id)).toBe(id);
  expect(songOf(songFor(id)).steps.some((notes) => notes.length > 0)).toBe(true);
});

test("the high road leaves at the fork, skips numbers and comes back", () => {
  const board = boardById("mount-meru");
  const layout = layoutBoard(board, false);
  expect(shapeAt(layout, 14, 0, true)).not.toEqual(shapeAt(layout, 14, 0));
  expect(shapeAt(layout, 26, 0, true)).toEqual(shapeAt(layout, 26, 0));
  expect(spaceAt(board, 15, true).tile?.kind).toBe("pitfall");
  expect(spaceAt(board, 15).tile?.kind).toBe("tailwind");
  expect(sizeOf(board)).toBe("32 or 26 spaces, 14 corners");

  const walk = (from: number, to: number, high: boolean) => {
    const way = [from];
    while (way.at(-1) !== to) way.push(nextSpace(board, way.at(-1)!, to, { high }));
    return way;
  };
  expect(walk(6, 15, true)).toEqual([6, 7, 14, 15]);
  expect(walk(15, 6, true)).toEqual([15, 14, 7, 6]);
  expect(walk(6, 9, false)).toEqual([6, 7, 8, 9]);
  expect([stepsTo(board, 6, 15, { high: true }), stepsTo(board, 15, 6, { high: true }), stepsTo(board, 6, 15), stepsTo(board, 16, 27, { high: true })]).toEqual([3, 3, 9, 11]);
  expect(walk(27, 24, true)).toEqual([27, 26, 25, 24]);
});

test("Mountain Pass is the same on both sides", () => {
  const board = boardById("mount-meru");
  const cells = [...board.start, ...board.spaces.map((s) => s.cell), ...board.finish, ...board.fork!.spaces.map((s) => s.cell)].map(([x, y]) => `${x},${y}`);
  const mirrored = cells.map((c) => c.split(",").map(Number)).map(([x, y]) => `${11 - x},${y}`);
  expect(mirrored.sort()).toEqual(cells.sort());
});

test("signposts point along the ways on", () => {
  const { signposts } = layoutBoard(boardById("mount-meru"), false);
  expect(signposts.map((p) => [p.n, p.ins.length, p.outs.length])).toEqual([
    [7, 1, 2],
    [26, 2, 1],
  ]);
});
