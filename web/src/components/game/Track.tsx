"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { CELL, layoutBoard, shapeAt, standAt } from "@/lib/board";
import { boardById } from "@/lib/content";
import type { Decision, MatchView, Runner } from "@/lib/protocol";
import { ordinal, type Lookup } from "@/lib/names";
import { seatColor } from "@/lib/seats";
import { useSteppedPositions } from "@/lib/useSteppedPositions";
import { BoardArt, MARGIN } from "./BoardArt";
import { RacerFace } from "./RacerFace";

/** A space's side on screen, at most, and a token's, at least, in pixels. */
const MAX_CELL = 72;
const MIN_TOKEN = 27;

/** The element's size, live. */
function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const watch = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return { ref, size };
}

/**
 * The race board with every racer's token on its space, as big as fits. A
 * board that fits better standing upright is turned. Tap a token to see its
 * card, or to choose it when your ability asks for a racer.
 */
export function Track({
  match,
  runners,
  leaping,
  settled,
  l,
  onCard,
  decision,
  onChoose,
}: {
  match: MatchView;
  /** The positions to draw (mid-animation they lag the server). */
  runners: Runner[];
  leaping: Set<string>;
  /** Every event has played out, so the board shows the server's turn. */
  settled: boolean;
  l: Lookup;
  onCard: (racerId: string) => void;
  /** The open prompt: its targets glow, and a ghost shows where the racer would land. */
  decision?: Decision;
  /** Set while you may choose one of the prompt's targets. */
  onChoose?: (racerId: string) => void;
}) {
  const board = boardById(match.board);
  const { ref, size } = useSize();
  const layouts = useMemo(() => [layoutBoard(board, false), layoutBoard(board, true)], [board]);
  const { pos, walking } = useSteppedPositions(runners, leaping);

  // Pixels per unit of the drawing, both ways round. The board stands the way
  // that shows it bigger, and only turns again if that makes a real difference.
  const units = layouts.map((b) => Math.min(size.w / (b.cols * CELL + 2 * MARGIN), size.h / (b.rows * CELL + 2 * MARGIN), MAX_CELL / CELL));
  const [turned, setTurned] = useState<number | null>(null);
  const way = turned === null ? (units[1] > units[0] ? 1 : 0) : units[1 - turned] > units[turned] * 1.3 ? 1 - turned : turned;
  if (size.w > 0 && way !== turned) setTurned(way);
  const layout = layouts[way];
  const unit = units[way];
  const width = (layout.cols * CELL + 2 * MARGIN) * unit;
  const height = (layout.rows * CELL + 2 * MARGIN) * unit;
  const px = (v: number) => (v + MARGIN) * unit;

  // Who is drawn on each spot, in a stable order. A racer that has just
  // reached the finish takes the next free place.
  const placed = runners.filter((r) => r.place > 0).length;
  const spots = new Map<string, Runner[]>();
  for (const run of runners) {
    if (run.out) continue;
    const at = pos.get(run.racerId) ?? run.pos;
    const key = `${at}:${at >= board.length ? run.place || placed + 1 : 0}`;
    spots.set(key, [...(spots.get(key) ?? []), run]);
  }

  const token = (run: Runner, x: number, y: number, scale: number, ghost = false) => {
    const racer = l.racer(run.racerId);
    const at = pos.get(run.racerId) ?? run.pos;
    const target = !ghost && (decision?.targets?.includes(run.racerId) ?? false);
    const choose = target && onChoose;
    const active = settled && walking.size === 0 && run.racerId === match.activeRacerId;
    const state = [
      active && "active",
      target && "target",
      walking.has(run.racerId) && "walking",
      leaping.has(run.racerId) && "leaping",
      run.tripped && "tripped",
      ghost && "ghost",
    ];
    const style = {
      left: px(x),
      top: px(y),
      fontSize: Math.max(MIN_TOKEN, CELL * unit * 0.94) * scale * (active ? 1.15 : 1),
      zIndex: ghost ? 5 : walking.has(run.racerId) || leaping.has(run.racerId) ? 40 : target ? 35 : active ? 30 : 10,
      "--seat": seatColor(match, run.playerId).color,
    } as CSSProperties;
    const face = (
      <span className="disc">
        <RacerFace racer={racer} />
      </span>
    );
    const cls = `token ${state.filter(Boolean).join(" ")}`;
    if (ghost) {
      return (
        <span key="ghost" aria-hidden className={cls} style={style}>
          {face}
        </span>
      );
    }
    const where = run.place > 0 ? `finished ${ordinal(run.place)}` : at === 0 ? "at the start" : `on space ${at}`;
    return (
      <button
        key={run.racerId}
        type="button"
        className={cls}
        style={style}
        onClick={() => (choose ? onChoose(run.racerId) : onCard(run.racerId))}
        aria-label={`${choose ? "Choose " : ""}${racer.name} (${l.player(run.playerId)}), ${where}${run.tripped ? ", tripped" : ""}`}
      >
        {face}
        {run.racerId === "phaethon" && !run.tripped && (
          <span className="badge">
            <svg aria-hidden viewBox="0 0 10 10" className={`size-[80%] ${run.falling ? "rotate-180" : ""}`}>
              <path d="M5 9V1.5M1.8 4.6L5 1.4 8.2 4.6" fill="none" stroke="#141414" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        )}
      </button>
    );
  };

  const decider = decision?.to !== undefined ? runners.find((r) => r.racerId === (decision.kind === "dawn" ? decision.targets?.[0] : decision.racerId)) : undefined;
  const ghostAt = decider && standAt(shapeAt(layout, decision!.to!, 1), 0, 1);

  return (
    <section ref={ref} aria-label={`${board.name}: ${board.length} spaces to the finish`} className="race-board flex items-center justify-center">
      <div className="relative shrink-0 select-none" style={{ width, height }}>
        <BoardArt board={board} layout={layout} className="absolute inset-0 h-full w-full" />
        {/* Tokens are drawn in the racers' own order, so that a move is a transition and not a new element. */}
        {unit > 0 &&
          runners.map((run) => {
            for (const [key, here] of spots) {
              const i = here.indexOf(run);
              if (i < 0) continue;
              const [at, place] = key.split(":").map(Number);
              const p = standAt(shapeAt(layout, at, place), i, here.length);
              return token(run, p.x, p.y, p.scale);
            }
            return null;
          })}
        {unit > 0 && decider && ghostAt && token(decider, ghostAt.x, ghostAt.y, 0.9, true)}
      </div>
    </section>
  );
}
