"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CELL, layoutBoard, shapeAt, standAt, type BoardLayout, type Point } from "@/lib/board";
import { focusOf, frame } from "@/lib/camera";
import { boardById, hopped, isOnce, nextSpace, spaceAt, splits, stepsTo } from "@/lib/content";
import type { Decision, MatchView, Runner } from "@/lib/protocol";
import { type Playback, UNDER_MS } from "@/lib/usePlayback";
import type { Logged } from "@/lib/useRoom";
import { isDrag, isDragger, isSpeared, lying, originOf, reapedBy, wearerOf } from "@/lib/effects";
import { ordinal, type Lookup } from "@/lib/names";
import { setScenery, type Rect } from "@/lib/scenery";
import { seatColor } from "@/lib/seats";
import { step } from "@/lib/audio";
import { stepCount } from "@/lib/stepCount";
import { useSteppedPositions } from "@/lib/useSteppedPositions";
import { AbilityCaption } from "./AbilityCard";
import { BoardArt, CheckIcon, MARGIN, TileIcon, tileAngle, tileNow } from "./BoardArt";
import { BoardEffects } from "./BoardEffects";
import { Die } from "./Die";
import { Glyph } from "./Glyph";
import { RacerFace } from "./RacerFace";
import { Scenery, useSurroundings } from "./Scenery";
import { Worn } from "./Worn";

/** A space's side on screen, at most, and a token's, at least, in pixels. */
const MAX_CELL = 72;
const MIN_TOKEN = 27;

/** A space, on the high road or not where the track splits. */
export interface Spot {
  pos: number;
  high?: boolean;
}

/** Room beside a window's spaces, and above and below them together, in spaces. */
export const ASIDE = 0.7;
export const ABOVE = 2.4;

/** The box around these spaces, in the drawing's units. */
export function boxOf(layout: BoardLayout, spots: Spot[]) {
  const shapes = spots.map((s) => shapeAt(layout, s.pos, 0, s.high));
  const [x, y] = [Math.min(...shapes.map((s) => s.x)), Math.min(...shapes.map((s) => s.y))];
  return { x, y, w: Math.max(...shapes.map((s) => s.x + s.w)) - x, h: Math.max(...shapes.map((s) => s.y + s.h)) - y };
}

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
  quiet,
  window: seen,
  l,
  onCard,
  decision,
  onChoose,
  children,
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
  /** No footsteps. */
  quiet?: boolean;
  /** Shows only the stretch of the board with these spaces, as big as fits (Demo). */
  window?: Spot[];
  l: Lookup;
  onCard: (racerId: string) => void;
  /** The open prompt: its targets glow, and a ghost shows where the racer would land. */
  decision?: Decision;
  /** Set while you may choose one of the prompt's targets. */
  onChoose?: (racerId: string) => void;
  /** Shown over the board. */
  children?: ReactNode;
}) {
  const board = boardById(match.board);
  const { runners, leaping, sliding, shown, pending, mount, now } = playback;
  const { ref, size } = useSize();
  const around = useSurroundings(ref);
  const layouts = useMemo(() => [layoutBoard(board, false), layoutBoard(board, true)], [board]);
  // Whether the racer that is on its way now comes along the high road.
  const viaHigh = now?.event.type === "moved" && !!(now.event.fromHigh || now.event.high || now.event.via);
  const route = { high: viaHigh, hops: now?.event.type === "moved" && !!now.event.hops };
  // Remora goes the way of the racer that carries her.
  const onRoute = (id: string) => now?.event.type === "moved" && (now.event.racerId === id || (id === "remora" && now.event.racerId === mount));
  const { pos, walking, landed } = useSteppedPositions(runners, leaping, sliding, quiet ? undefined : step, (id, at, want) => nextSpace(board, at, want, onRoute(id) ? route : undefined));

  // Pixels per unit of the drawing, both ways round. The board stands the way
  // that shows it bigger, and only turns again if that makes a real difference.
  // With a giant on it, it always stands upright: he kicks downwards.
  const units = layouts.map((b) => Math.min(size.w / (b.cols * CELL + 2 * MARGIN), size.h / (b.rows * CELL + 2 * MARGIN), MAX_CELL / CELL));
  const [turned, setTurned] = useState<number | null>(null);
  const upright = !!seen || board.spaces.some((s) => s.tile?.kind === "boot");
  const way = upright ? 0 : turned === null ? (units[1] > units[0] ? 1 : 0) : units[1 - turned] > units[turned] * 1.3 ? 1 - turned : turned;
  if (size.w > 0 && way !== turned) setTurned(way);
  const layout = layouts[way];
  const part = seen && boxOf(layout, seen);
  const unit = part ? Math.min(size.w / (part.w + CELL * ASIDE), size.h / (part.h + CELL * ABOVE), MAX_CELL / CELL) : units[way];
  const width = (layout.cols * CELL + 2 * MARGIN) * unit;
  const height = (layout.rows * CELL + 2 * MARGIN) * unit;
  const px = (v: number) => (v + MARGIN) * unit;

  // The props of the board's background stand clear of its track.
  const [left, top] = [(size.w - width) / 2, (size.h - height) / 2];
  const standing = useMemo(() => {
    if (!around || unit <= 0) return { onPage: [], inShot: [] };
    const track = [layout.start, ...layout.spaces, ...layout.high, layout.second, layout.first].map((s) => ({ x: left + s.x * unit, y: top + s.y * unit, w: (s.w + 2 * MARGIN) * unit, h: (s.h + 2 * MARGIN) * unit }));
    track.push(...layout.signs.map((s) => ({ x: left + (s.x + MARGIN - 62) * unit, y: top + (s.y + MARGIN - 26) * unit, w: 124 * unit, h: 52 * unit })));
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
  // The two ways over a crossing (they have a light) are one spot, the two roads at a fork are not.
  const spotKey = (at: number, high: boolean | undefined, place = 0) => {
    const tile = board.spaces[at - 1]?.tile;
    return `${tile?.kind === "light" ? Math.min(at, tile.to!) : at}:${place}:${high && splits(board, at) ? 1 : 0}`;
  };
  // Which road a racer is on at this point of its way: the one it is leaving, or the one it takes.
  const onHigh = (run: Runner, at: number) => (at !== run.pos && onRoute(run.racerId) ? viaHigh : run.high);
  for (const run of runners) {
    if (run.out && run.racerId !== leaving) continue;
    const at = pos.get(run.racerId) ?? run.pos;
    const key = spotKey(at, onHigh(run, at), at >= board.length ? run.place || placed + 1 : 0);
    spots.set(key, [...(spots.get(key) ?? []), run]);
  }

  // The racer that the open prompt would move, and the spot it would go to. At a fork it may go to either road.
  const decider = decision?.to !== undefined ? runners.find((r) => r.racerId === (decision.kind === "dawn" ? decision.targets?.[0] : decision.racerId)) : undefined;
  const goal = decision?.to ?? 0;
  const beside = runners.find((r) => r.pos === goal && decision?.targets?.includes(r.racerId));
  const roads = decision?.kind === "road" ? [false, true] : [(beside ?? decider)?.high];
  const ghostKeys = decider ? [...new Set(roads.map((high) => spotKey(high && decision?.toHigh ? decision.toHigh : goal, high, goal >= board.length ? placed + 1 : 0)))] : [];
  for (const key of ghostKeys) if (!spots.has(key)) spots.set(key, []);

  // Where each racer's token is drawn, in the drawing's units. A ghost stands
  // beside the racers already there, not hidden under them.
  const stand = new Map<string, Point & { scale: number }>();
  const ghosts: (Point & { scale: number })[] = [];
  for (const [key, here] of spots) {
    const [at, place, high] = key.split(":").map(Number);
    const shape = shapeAt(layout, at, place, !!high);
    const count = here.length + (ghostKeys.includes(key) ? 1 : 0);
    here.forEach((run, i) => stand.set(run.racerId, standAt(shape, i, count)));
    if (ghostKeys.includes(key)) ghosts.push(standAt(shape, here.length, count));
  }
  const pixels = (racerId: string | undefined) => {
    const p = stand.get(racerId ?? "");
    return p && { x: px(p.x), y: px(p.y) };
  };

  // What Bunyan and Ahab leave on the board while they race.
  const inRace = (id: string) => runners.find((r) => r.racerId === id && !r.place && !r.out);
  const prints = inRace("bunyan")?.prints ?? [];
  const headingAt = (p: Spot) => {
    const { dir } = shapeAt(layout, p.pos, 0, p.high);
    return (Math.atan2(dir.y, dir.x) * 180) / Math.PI;
  };
  const ahab = inRace("ahab");
  const whale = ahab?.whale;

  // What is happening to a racer's token right now.
  const event = now?.event;
  const count = stepCount(shown, now, pos, sliding, landed, (from, to) => stepsTo(board, from, to, route));
  const doing = (racerId: string): string => {
    if (isDrag(event) && leaping.has(racerId)) return "dragged";
    if (reapedBy(event) === racerId) return "reaped";
    if (!event || originOf(event) !== racerId) return "";
    switch (event.type) {
      case "ability":
        if (isSpeared(event)) return "speared";
        return isOnce(racerId) ? "casting charging" : "casting";
      case "tripped":
        return event.ability === "medusa" ? "petrifying" : "spinning";
      case "ferried":
        return event.ability === "fenrir" ? "hauled" : "leaving";
      case "tile":
        return event.tile === "boot" ? "stomped" : event.tile === "ring" ? "warping" : "";
      case "skipped":
        return event.value ? "rising" : "";
      case "moved":
        if (event.tile === "boot") return "kicked";
        if (event.tile === "ring") return "warped";
        if (!landed && hopped(board, event.from ?? 0, pos.get(racerId) ?? 0, route)) return "vaulting";
        return sliding.has(racerId) ? ((event.to ?? 0) > (event.from ?? 0) ? "boosted" : "pushed") : "";
    }
    return "";
  };
  const wearer = wearerOf(event, shown.at(-2)?.event);
  // Once Surtr has burned the board, it stays black until the race is over.
  const burnt = shown.findLast((x) => x.event.type === "raceStarted" || (x.event.type === "ability" && x.event.racerId === "surtr"))?.event.type === "ability";
  // As the traffic lights are at this point of the playback.
  const nextSwitch = pending.find((e) => e.type === "lights");
  const switched = nextSwitch ? !nextSwitch.value : !!match.switched;
  const changing = event?.type === "lights" ? board.spaces.flatMap((s, i) => (s.tile?.kind === "light" && s.tile.to! > i + 1 ? [{ shape: shapeAt(layout, i + 1, 0), tile: tileNow(s.tile, switched) }] : [])) : [];
  const stoned = (run: Runner) => run.tripped && shown.findLast((x) => x.event.type === "tripped" && x.event.racerId === run.racerId)?.event.ability === "medusa";
  const on = event?.type === "tile" ? runners.find((r) => r.racerId === event.racerId) : undefined;
  // A racer that waits for a red light isn't on that tile.
  const tileAt = event?.tile === "light" && event.to ? event.to : on?.pos;
  const tileShape = on && shapeAt(layout, tileAt!, 0, on.high);
  const onTile = on && spaceAt(board, tileAt!, on.high)?.tile;
  const tile = onTile && tileNow(onTile, switched);
  // The roll check that a racer doesn't get past.
  const check = event?.type === "gate" ? event.value : undefined;
  const checkShape = check && shapeAt(layout, event?.to ?? 0, 0, true);
  // Where the giant kicks a racer from, and to.
  const bootAt = event?.tile === "boot" ? (event.type === "tile" ? runners.find((r) => r.racerId === event.racerId)?.pos : event.from) : undefined;
  const kickedTo = event?.type === "tile" ? (bootAt && board.spaces[bootAt - 1].tile?.to) || 0 : (event?.to ?? 0);
  const middleOf = (space: number, high = false) => {
    const s = shapeAt(layout, space, 0, high);
    return { x: px(s.x + s.w / 2), y: px(s.y + s.h / 2) };
  };
  // From where to where racers go without crossing the board.
  const jumps = [event, isDrag(event) ? pending.find(isDragger) : undefined].flatMap((e) =>
    e?.type === "moved" && e.leap ? [{ from: middleOf(e.from ?? 0, e.fromHigh), to: pixels(e.racerId) ?? middleOf(e.to ?? 0, e.high) }] : [],
  );
  const prizeAt = event?.place === 2 ? layout.second : layout.first;
  const speaker = pixels(caption?.event.target ?? caption?.event.racerId) ?? pixels(caption?.event.racerId);

  // Up close, the camera frames whoever matters now: the racer on its way,
  // everyone an ability hits, the racer whose turn it is.
  const inView = close ? focusOf(playback, match, decision).flatMap((id) => pixels(id) ?? []) : [];
  if (close) inView.push(...ghosts.map((g) => ({ x: px(g.x), y: px(g.y) })));
  const camera = part ? { x: size.w / 2 - px(part.x + part.w / 2), y: size.h / 2 - px(part.y + part.h / 2), scale: 1 } : frame(inView, size, { w: width, h: height }, CELL * unit);
  // The part of the board that is on screen, in its own pixels: a film or the camera up close may cut some off.
  const view = {
    left: Math.max(0, -camera.x / camera.scale),
    right: Math.min(width, (size.w - camera.x) / camera.scale),
    top: Math.max(0, -camera.y / camera.scale),
  };
  // The board is centred in its box already.
  const shot: CSSProperties = {
    width,
    height,
    transform: `translate(${camera.x - left}px, ${camera.y - top}px) scale(${camera.scale})`,
    // In step with a token that moves, slower on its way to another racer.
    transitionDuration: event?.type === "moved" ? (event.tile === "boot" ? "1.5s" : "0.45s") : "0.8s",
    // It stays with a racer that Davy Jones takes until that is under the ground.
    transitionDelay: isDrag(event) ? `${UNDER_MS - 350}ms` : undefined,
  };

  const token = (run: Runner, x: number, y: number, scale: number, ghost?: number) => {
    const racer = l.racer(run.racerId);
    const at = pos.get(run.racerId) ?? run.pos;
    const target = ghost === undefined && (decision?.targets?.includes(run.racerId) ?? false);
    const choose = target && onChoose;
    const active = settled && walking.size === 0 && run.racerId === match.activeRacerId;
    const state = [
      active && "active",
      target && "target",
      walking.has(run.racerId) && "walking",
      leaping.has(run.racerId) && event?.tile !== "ring" && !isDrag(event) && "leaping",
      stoned(run) ? "stone" : run.tripped && "tripped",
      ghost !== undefined ? "ghost" : doing(run.racerId),
    ];
    const style = {
      translate: `calc(${px(x)}px - 50%) calc(${px(y)}px - 50%)`,
      fontSize: Math.max(MIN_TOKEN, CELL * unit * 0.94) * scale * (active ? 1.15 : 1),
      zIndex: ghost !== undefined ? 36 : count?.racerId === run.racerId ? 41 : walking.has(run.racerId) || leaping.has(run.racerId) ? 40 : target ? 35 : run.ring ? 31 : active ? 30 : 10,
      "--seat": seatColor(match, run.playerId).color,
    } as CSSProperties;
    const face = (
      <span className="disc">
        <RacerFace racer={racer} />
      </span>
    );
    const cls = `token ${state.filter(Boolean).join(" ")}`;
    if (ghost !== undefined) {
      return (
        <span key={`ghost${ghost}`} aria-hidden className={cls} style={style}>
          {face}
        </span>
      );
    }
    const where = run.place > 0 ? `finished ${ordinal(run.place)}` : at === 0 ? "at the start" : `on space ${at}${splits(board, at) ? `, ${onHigh(run, at) ? board.fork!.high : board.fork!.low}` : ""}`;
    return (
      <button
        key={run.racerId}
        type="button"
        className={cls}
        style={style}
        onClick={() => (choose ? onChoose(run.racerId) : onCard(run.racerId))}
        aria-label={`${choose ? "Choose " : ""}${racer.name} (${l.player(run.playerId)}), ${where}${run.tripped ? ", tripped" : run.asleep ? ", asleep" : ""}${run.cursed ? ", cursed" : ""}${run.ring ? ", bears the ring" : ""}`}
      >
        {face}
        <Worn run={run} own={wearer === run.racerId} event={event} />
        {event?.type === "ferried" && event.ability === "fenrir" && event.racerId === run.racerId && <Chains />}
        {isSpeared(event) && event?.racerId === run.racerId && (
          // One element for both his events, so that it stays in him.
          <span aria-hidden className="stuck">
            <Glyph name="spear" tone="#ffd23f" />
          </span>
        )}
        {event?.type === "moved" && sliding.has(run.racerId) && event.racerId === run.racerId && <Trail forward={(event.to ?? 0) > (event.from ?? 0)} dir={shapeAt(layout, at, run.place, onHigh(run, at)).dir} />}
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
        {run.racerId === whale && (
          <span aria-hidden className="badge whale">
            <Glyph name="whale" tone="#ffffff" />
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
          <BoardArt board={board} layout={layout} switched={switched} className={`board-art absolute inset-0 h-full w-full ${burnt ? "burnt" : ""}`} />
          {unit > 0 &&
            prints.map((p) => (
              <span key={`print${p.pos}:${p.high ? 1 : 0}`} aria-hidden className="bootprint" style={{ left: middleOf(p.pos, p.high).x, top: middleOf(p.pos, p.high).y, width: CELL * unit * 0.86, height: CELL * unit * 0.86, rotate: `${headingAt(p) + 90}deg` }}>
                <Glyph name="bootprint" tone="#8a5a34" />
              </span>
            ))}
          {/* Tokens are drawn in the racers' own order, so that a move is a transition and not a new element. */}
          {unit > 0 &&
            runners.map((run) => {
              const p = stand.get(run.racerId);
              return p && token(run, p.x, p.y, p.scale);
            })}
          {unit > 0 && decider && ghosts.map((g, i) => token(decider, g.x, g.y, g.scale * 0.9, i))}
          {tile && tileShape && tile.kind !== "boot" && tile.kind !== "ring" && (tile.kind === "laurel" ? (
            // Its star flies off to the player: see PrizeFlight.
            <span data-star aria-hidden className="absolute" style={{ left: px(tileShape.x + CELL / 2), top: px(tileShape.y + CELL / 2) }} />
          ) : (
            <span key={`tile${now!.seq}`} aria-hidden className="tile-zoom" style={{ left: px(tileShape.x + CELL / 2), top: px(tileShape.y + CELL / 2), width: CELL * unit, height: CELL * unit }}>
              <TileIcon tile={tile} className="size-full" angle={tileAngle(tileShape, tile)} />
            </span>
          ))}
          {unit > 0 &&
            changing.map(({ shape, tile }) => (
              <span key={`light${now!.seq}:${shape.x}:${shape.y}`} aria-hidden className="tile-zoom" style={{ left: px(shape.x + CELL / 2), top: px(shape.y + CELL / 2), width: CELL * unit, height: CELL * unit }}>
                <TileIcon tile={tile} className="size-full" />
              </span>
            ))}
          {check && checkShape && (
            <span key={`check${now!.seq}`} aria-hidden className="tile-zoom" style={{ left: px(checkShape.x + CELL / 2), top: px(checkShape.y + CELL / 2), width: CELL * unit, height: CELL * unit }}>
              <CheckIcon roll={check} className="size-full" />
            </span>
          )}
          {event?.type === "finished" && unit > 0 && (
            // Its trophy or medal flies off to the player: see PrizeFlight.
            <span data-won aria-hidden className="absolute" style={{ left: px(prizeAt.x + CELL / 2), top: px(prizeAt.y + CELL / 2) }} />
          )}
          {event && unit > 0 && <BoardEffects key={`fx${now!.seq}`} event={event} pending={pending} at={pixels} cell={CELL * unit} kick={bootAt ? { from: middleOf(bootAt), to: middleOf(kickedTo) } : undefined} jumps={jumps} width={width} height={height} view={view} track={event.racerId === "surtr" ? [layout.start, ...layout.spaces, ...layout.high, layout.second, layout.first].map((s) => ({ x: px(s.x + s.w / 2), y: px(s.y + s.h / 2) })) : []} />}
        </div>
      </div>
      {event?.type === "rolled" && (
        <div key={`dice${now!.seq}`} className="dice-throw" role="img" aria-label={`rolled ${event.value}`}>
          {event.dice?.map((v, i) => (i < lying(event) ? <Die key={i} value={v} /> : <Die key={i} value={v} motion="thrown" power={power} delay={(i - lying(event)) * 0.07} />))}
        </div>
      )}
      {caption && <AbilityCaption key={caption.seq} caption={caption} l={l} low={!speaker || speaker.y * camera.scale + camera.y < size.h / 2} />}
      {children}
    </section>
  );
}

/** Fenrir's chain holds: two of them drop from the sky, wrap him up and haul him away. */
function Chains() {
  return (
    <>
      <span aria-hidden className="chains">
        <i className="rope left" />
        <i className="rope right" />
      </span>
      <span aria-hidden className="binds">
        <i className="wrap" style={{ rotate: "58deg" }} />
        <i className="wrap" style={{ rotate: "-58deg" }} />
      </span>
    </>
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
