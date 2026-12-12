"use client";

import { useMemo, useState, type CSSProperties } from "react";
import type { MatchView, RunnerView } from "@/lib/protocol";
import { ordinal, type Lookup } from "@/lib/names";
import { boardLayout, crowdOffsets } from "@/lib/board";
import { useOrientation } from "@/lib/useOrientation";
import { useSteppedPositions } from "@/lib/useSteppedPositions";

/** Each seat's colour, for the ring around its tokens. */
export const SEAT_COLORS = ["#7c3aed", "#ef4444", "#0ea5e9", "#f59e0b", "#10b981"];

/** Token size in board units (the board art is 1200 × 720 or 720 × 1200). */
const TOKEN = 60;

/**
 * The race board: one shared U-shaped track drawn over the board art, with
 * every racer's token on its space. Racers on the same space crowd
 * together. The board turns with the screen. Tap a token (or a name in the
 * list below) to read the racer's ability.
 */
export function Track({
  match,
  runners,
  moving,
  l,
  youId,
}: {
  match: MatchView;
  /** The positions to draw (mid-animation they lag the server). */
  runners: RunnerView[];
  /** The racer whose move is playing right now. */
  moving?: string;
  l: Lookup;
  youId: string;
}) {
  const orientation = useOrientation();
  const board = useMemo(() => boardLayout(orientation, match.trackLength), [orientation, match.trackLength]);
  const { pos, walking } = useSteppedPositions(runners);
  const [open, setOpen] = useState<string | null>(null);

  const seat = new Map(match.players.map((p, i) => [p.id, i]));
  const color = (playerId: string) => SEAT_COLORS[(seat.get(playerId) ?? 0) % SEAT_COLORS.length];

  // Who is drawn on each space, in a stable order.
  const bySpace = new Map<number, RunnerView[]>();
  for (const run of runners) {
    const s = Math.min(Math.max(pos.get(run.racerId) ?? run.pos, 0), board.spaces.length - 1);
    bySpace.set(s, [...(bySpace.get(s) ?? []), run]);
  }

  const { width: W, height: H } = board;
  // As big as fits: the page width (wider than the column in landscape) and the screen height.
  const size =
    orientation === "landscape"
      ? `min(1100px, calc(100vw - 1.5rem), calc((100svh - 1.5rem) * ${W / H}))`
      : `min(100%, calc((100svh - 1.5rem) * ${W / H}))`;
  const frame: CSSProperties = {
    width: size,
    aspectRatio: `${W} / ${H}`,
    containerType: "inline-size",
    // Centre on the page, even when wider than the column it sits in.
    marginLeft: orientation === "landscape" ? `calc(50% - ${size} / 2)` : "auto",
    marginRight: orientation === "landscape" ? undefined : "auto",
  };
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  const cq = (units: number) => `${(units / W) * 100}cqw`;
  const openRunner = runners.find((r) => r.racerId === open);

  return (
    <section aria-label="Race board" className="flex flex-col gap-2">
      <div className="relative select-none drop-shadow-md" style={frame}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG; the image optimizer isn't available in a static export */}
        <img src={`/board/${orientation}.svg`} alt="" className="absolute inset-0 h-full w-full" draggable={false} />

        {[...bySpace].flatMap(([space, here]) => {
          const at = board.spaces[space];
          // Racers sharing a space shrink a little so they all fit on it.
          const size = TOKEN * (here.length === 1 ? 1 : here.length === 2 ? 0.86 : 0.74);
          const offsets = crowdOffsets(here.length, at, size * 0.62);
          return here.map((run, i) => {
            const r = l.racer(run.racerId);
            const active = run.racerId === match.activeRacerId;
            const isMoving = run.racerId === moving || walking.has(run.racerId);
            const x = at.x + offsets[i].x;
            const y = at.y + offsets[i].y;
            return (
              <button
                key={run.racerId}
                type="button"
                onClick={() => setOpen(open === run.racerId ? null : run.racerId)}
                aria-label={`${r.name} (${l.player(run.playerId)}) on space ${pos.get(run.racerId) ?? run.pos}`}
                aria-expanded={open === run.racerId}
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-[left,top] duration-100 ease-out focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white"
                style={{
                  left: pct(x, W),
                  top: pct(y, H),
                  width: cq(size),
                  height: cq(size),
                  zIndex: isMoving ? 40 : active ? 30 : run.place > 0 ? 20 : 10 + i,
                }}
              >
                <span
                  className={`flex h-full w-full items-center justify-center rounded-full bg-white shadow-[0_3px_0_rgba(43,26,63,0.45)] transition-transform duration-200 ${
                    isMoving ? "scale-125 animate-[hop_0.24s_ease-in-out_infinite]" : ""
                  } ${active && !isMoving ? "animate-[glow_1.4s_ease-in-out_infinite]" : ""}`}
                  style={{
                    border: `${cq(size / 12)} solid ${color(run.playerId)}`,
                    outline: `${cq(2.5)} solid #2b1a3f`,
                    fontSize: cq(size * 0.48),
                    lineHeight: 1,
                  }}
                >
                  {r.emoji}
                </span>
                {run.tripped && (
                  <span className="absolute -top-[30%] -right-[25%]" style={{ fontSize: cq(22) }} title="Tripped: skips the next turn">
                    💫
                  </span>
                )}
                {run.place > 0 && (
                  <span
                    className="absolute -top-[22%] -left-[30%] rounded-full border-2 border-[#2b1a3f] bg-gold px-1 font-bold whitespace-nowrap text-[#2b1a3f]"
                    style={{ fontSize: cq(15) }}
                  >
                    {ordinal(run.place)}
                  </span>
                )}
              </button>
            );
          });
        })}
      </div>

      {openRunner && (
        <p className="rounded-xl border border-line bg-card px-3 py-2 text-sm">
          {l.racer(openRunner.racerId).emoji} <b>{l.racer(openRunner.racerId).name}</b> — {l.racer(openRunner.racerId).ability}
          {openRunner.usedOnce && <span className="text-muted"> (already used this race)</span>}
        </p>
      )}

      <ul className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-sm">
        {runners.map((run) => {
          const r = l.racer(run.racerId);
          const mine = run.playerId === youId;
          return (
            <li key={run.racerId}>
              <button
                type="button"
                onClick={() => setOpen(open === run.racerId ? null : run.racerId)}
                className={`flex items-center gap-1.5 rounded-full px-2 py-0.5 hover:bg-bg-deep ${
                  run.racerId === match.activeRacerId ? "bg-accent/10 ring-1 ring-accent" : ""
                }`}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: color(run.playerId) }} />
                <span className={mine ? "font-semibold text-accent" : "font-semibold"}>
                  {r.emoji} {r.name}
                </span>
                <span className="text-muted">
                  {l.player(run.playerId)} · {run.place > 0 ? ordinal(run.place) : (pos.get(run.racerId) ?? run.pos)}
                  {run.tripped && " 💫"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-center text-[11px] text-muted">Tap a racer to read its ability</p>
    </section>
  );
}
