"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { CELL, layoutBoard, shapeAt, standAt, type Point } from "@/lib/board";
import { focusOf, frame } from "@/lib/camera";
import { boardById, isOnce } from "@/lib/content";
import type { Decision, MatchView, Runner } from "@/lib/protocol";
import type { Playback } from "@/lib/usePlayback";
import type { Logged } from "@/lib/useRoom";
import { lying } from "@/lib/effects";
import { ordinal, type Lookup } from "@/lib/names";
import { setScenery, type Rect } from "@/lib/scenery";
import { seatColor } from "@/lib/seats";
import { step } from "@/lib/audio";
import { stepCount } from "@/lib/stepCount";
import { useSteppedPositions } from "@/lib/useSteppedPositions";
import { AbilityCaption } from "./AbilityCard";
import { BoardArt, MARGIN, TileIcon } from "./BoardArt";
import { BoardEffects } from "./BoardEffects";
import { Die } from "./Die";
import { Glyph } from "./Glyph";
import { RacerFace } from "./RacerFace";
import { Scenery, useSurroundings } from "./Scenery";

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
  playback,
  settled,
  caption,
  power,
  close,
  l,
  onCard,
  decision,
  onChoose,
}: {
  match: MatchView;
  /** Says where to draw everyone (mid-animation they lag the server), and what is happening to them. */
  playback: Playback;
  /** Every event has played out, so the board shows the server's turn. */
  settled: boolean;
  /** The ability that is playing out, to show what its card says. */
  caption?: Logged;
  /** How hard the dice were thrown, 0 to 1. */
  power: number;
  /** A camera up close follows the racers, instead of showing the whole board. */
  close: boolean;
  l: Lookup;
  onCard: (racerId: string) => void;
  /** The open prompt: its targets glow, and a ghost shows where the racer would land. */
  decision?: Decision;
  /** Set while you may choose one of the prompt's targets. */
  onChoose?: (racerId: string) => void;
}) {
  const board = boardById(match.board);
  const { runners, leaping, sliding, shown, pending, now } = playback;
  const { ref, size } = useSize();
  const around = useSurroundings(ref);
  const layouts = useMemo(() => [layoutBoard(board, false), layoutBoard(board, true)], [board]);
  const { pos, walking, landed } = useSteppedPositions(runners, leaping, sliding, step);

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

  // The props of the board's background stand clear of its track.
  const [left, top] = [(size.w - width) / 2, (size.h - height) / 2];
  const standing = useMemo(() => {
    if (!around || unit <= 0) return { onPage: [], inShot: [] };
    const track = [layout.start, ...layout.spaces, layout.second, layout.first].map((s) => ({ x: left + s.x * unit, y: top + s.y * unit, w: (s.w + 2 * MARGIN) * unit, h: (s.h + 2 * MARGIN) * unit }));
    const clearOf = (taken: Rect[]) => setScenery(board.art, around.page, taken, around.panels, CELL * unit);
    // Up close there is a window on the board, with props of its own in it.
    return close ? { onPage: clearOf([{ x: 0, y: 0, ...size }]), inShot: clearOf(track) } : { onPage: clearOf(track), inShot: [] };
  }, [around, layout, board.art, unit, left, top, close, size]);

  // Whoever Charon takes stays on the board until its soul has left.
  const leaving = now?.event.type === "ferried" ? now.event.racerId : undefined;

  // Who is drawn on each spot, in a stable order. A racer that has just
  // reached the finish takes the next free place.
  const placed = runners.filter((r) => r.place > 0).length;
  const spots = new Map<string, Runner[]>();
  for (const run of runners) {
    if (run.out && run.racerId !== leaving) continue;
    const at = pos.get(run.racerId) ?? run.pos;
    const key = `${at}:${at >= board.length ? run.place || placed + 1 : 0}`;
    spots.set(key, [...(spots.get(key) ?? []), run]);
  }

  // The racer that the open prompt would move, and the spot it would go to.
  const decider = decision?.to !== undefined ? runners.find((r) => r.racerId === (decision.kind === "dawn" ? decision.targets?.[0] : decision.racerId)) : undefined;
  const ghostKey = decider && `${decision!.to}:${decision!.to! >= board.length ? placed + 1 : 0}`;
  if (ghostKey && !spots.has(ghostKey)) spots.set(ghostKey, []);

  // Where each racer's token is drawn, in the drawing's units. A ghost stands
  // beside the racers already there, not hidden under them.
  const stand = new Map<string, Point & { scale: number }>();
  let ghostAt: (Point & { scale: number }) | undefined;
  for (const [key, here] of spots) {
    const [at, place] = key.split(":").map(Number);
    const shape = shapeAt(layout, at, place);
    const count = here.length + (key === ghostKey ? 1 : 0);
    here.forEach((run, i) => stand.set(run.racerId, standAt(shape, i, count)));
    if (key === ghostKey) ghostAt = standAt(shape, here.length, count);
  }
  const pixels = (racerId: string | undefined) => {
    const p = stand.get(racerId ?? "");
    return p && { x: px(p.x), y: px(p.y) };
  };

  // What is happening to a racer's token right now.
  const event = now?.event;
  const count = stepCount(shown, now, pos, sliding, landed);
  const doing = (racerId: string): string => {
    if (event?.racerId !== racerId) return "";
    switch (event.type) {
      case "ability":
        return isOnce(racerId) ? "casting charging" : "casting";
      case "tripped":
        return event.ability === "medusa" ? "petrifying" : "spinning";
      case "ferried":
        return "leaving";
      case "moved":
        return sliding.has(racerId) ? ((event.to ?? 0) > (event.from ?? 0) ? "boosted" : "pushed") : "";
    }
    return "";
  };
  const stoned = (run: Runner) => run.tripped && shown.findLast((x) => x.event.type === "tripped" && x.event.racerId === run.racerId)?.event.ability === "medusa";
  const tileShape = event?.type === "tile" ? shapeAt(layout, runners.find((r) => r.racerId === event.racerId)?.pos ?? 0, 0) : undefined;
  const tile = event?.type === "tile" ? board.spaces[(runners.find((r) => r.racerId === event.racerId)?.pos ?? 0) - 1]?.tile : undefined;
  const prizeAt = event?.place === 2 ? layout.second : layout.first;
  const speaker = pixels(caption?.event.target ?? caption?.event.racerId) ?? pixels(caption?.event.racerId);

  // Up close, the camera frames whoever matters now: the racer on its way,
  // everyone an ability hits, the racer whose turn it is.
  const inView = close ? focusOf(playback, match, decision).flatMap((id) => pixels(id) ?? []) : [];
  if (close && ghostAt) inView.push({ x: px(ghostAt.x), y: px(ghostAt.y) });
  const camera = frame(inView, size, { w: width, h: height }, CELL * unit);
  // The board is centred in its box already.
  const shot: CSSProperties = {
    width,
    height,
    transform: `translate(${camera.x - left}px, ${camera.y - top}px) scale(${camera.scale})`,
    // In step with a token that moves, slower on its way to another racer.
    transitionDuration: event?.type === "moved" ? "0.45s" : "0.8s",
  };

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
      stoned(run) ? "stone" : run.tripped && "tripped",
      ghost ? "ghost" : doing(run.racerId),
    ];
    const style = {
      translate: `calc(${px(x)}px - 50%) calc(${px(y)}px - 50%)`,
      fontSize: Math.max(MIN_TOKEN, CELL * unit * 0.94) * scale * (active ? 1.15 : 1),
      zIndex: ghost ? 36 : count?.racerId === run.racerId ? 41 : walking.has(run.racerId) || leaping.has(run.racerId) ? 40 : target ? 35 : active ? 30 : 10,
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
        {event?.type === "moved" && sliding.has(run.racerId) && event.racerId === run.racerId && <Trail forward={(event.to ?? 0) > (event.from ?? 0)} dir={shapeAt(layout, at, run.place).dir} />}
        {count?.racerId === run.racerId && (
          // Keyed by the number too, so that it pops at every step.
          <span key={`${now!.seq}:${count.value}`} aria-hidden className={`count ${count.was ? "changing" : ""}`}>
            {count.was && (
              <>
                <span className="was">{count.was}</span>
                <span className={`by ${count.value < count.was ? "less" : ""}`}>
                  {count.value > count.was ? "+" : "−"}
                  {Math.abs(count.value - count.was)}
                </span>
              </>
            )}
            <span className="value">{count.value}</span>
          </span>
        )}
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

  return (
    <section ref={ref} aria-label={`${board.name}: ${board.length} spaces to the finish`} className={`race-board ${close ? "close" : ""}`}>
      {around && <Scenery page={around.page} standing={standing.onPage} />}
      <div className="view absolute inset-0 flex items-center justify-center">
        <div className="shot relative shrink-0 select-none" style={shot}>
          {close && <span aria-hidden className="scene" />}
          {close && around && <Scenery page={around.page} standing={standing.inShot} x={-left} y={-top} />}
          <BoardArt board={board} layout={layout} className="absolute inset-0 h-full w-full" />
          {/* Tokens are drawn in the racers' own order, so that a move is a transition and not a new element. */}
          {unit > 0 &&
            runners.map((run) => {
              const p = stand.get(run.racerId);
              return p && token(run, p.x, p.y, p.scale);
            })}
          {unit > 0 && decider && ghostAt && token(decider, ghostAt.x, ghostAt.y, ghostAt.scale * 0.9, true)}
          {tile && tileShape && (tile.kind === "laurel" ? (
            // Its star flies off to the player: see PrizeFlight.
            <span data-star aria-hidden className="absolute" style={{ left: px(tileShape.x + CELL / 2), top: px(tileShape.y + CELL / 2) }} />
          ) : (
            <span key={`tile${now!.seq}`} aria-hidden className="tile-zoom" style={{ left: px(tileShape.x + CELL / 2), top: px(tileShape.y + CELL / 2), width: CELL * unit, height: CELL * unit }}>
              <TileIcon tile={tile} className="size-full" angle={(Math.atan2(tileShape.dir.y, tileShape.dir.x) * 180) / Math.PI} />
            </span>
          ))}
          {event?.type === "finished" && unit > 0 && (
            // Its trophy or medal flies off to the player: see PrizeFlight.
            <span data-won aria-hidden className="absolute" style={{ left: px(prizeAt.x + CELL / 2), top: px(prizeAt.y + CELL / 2) }} />
          )}
          {event && unit > 0 && <BoardEffects key={`fx${now!.seq}`} event={event} pending={pending} at={pixels} cell={CELL * unit} width={width} height={height} />}
        </div>
      </div>
      {event?.type === "rolled" && (
        <div key={`dice${now!.seq}`} className="dice-throw" role="img" aria-label={`rolled ${event.value}`}>
          {event.dice?.map((v, i) => (i < lying(event) ? <Die key={i} value={v} /> : <Die key={i} value={v} motion="thrown" power={power} delay={(i - lying(event)) * 0.07} />))}
        </div>
      )}
      {caption && <AbilityCaption key={caption.seq} caption={caption} l={l} low={!speaker || speaker.y * camera.scale + camera.y < size.h / 2} />}
    </section>
  );
}

/** Behind a token that is blown forward: speed lines. On one that is pushed back: sweat. */
function Trail({ forward, dir }: { forward: boolean; dir: Point }) {
  return (
    <span aria-hidden className={forward ? "speed" : "sweat"} style={forward ? { rotate: `${(Math.atan2(dir.y, dir.x) * 180) / Math.PI}deg` } : undefined}>
      {[0, 1, 2].map((i) => (
        <i key={i}>
          <Glyph name={forward ? "dash" : "drop"} tone={forward ? "#ffffff" : "#7fd4ff"} />
        </i>
      ))}
    </span>
  );
}
