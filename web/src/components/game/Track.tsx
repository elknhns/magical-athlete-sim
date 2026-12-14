"use client";

import { useMemo, useState, type CSSProperties } from "react";
import type { ClientMessage, MatchView, RunnerView } from "@/lib/protocol";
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
  settled,
  l,
  youId,
  callout,
  lure,
  send,
}: {
  match: MatchView;
  /** The positions to draw (mid-animation they lag the server). */
  runners: RunnerView[];
  /** Every event has played out, so the board shows the server's turn. */
  settled: boolean;
  l: Lookup;
  youId: string;
  /** The latest ability to announce over the board. */
  callout?: { seq: number; text: string };
  /** You're the Pied Piper and may lure one of these racers. */
  lure?: string[];
  send: (m: ClientMessage) => void;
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
            const isMoving = walking.has(run.racerId);
            const lurable = lure?.includes(run.racerId) ?? false;
            // Until the last turn has played out, the server's turn is someone else's moment.
            const active = settled && walking.size === 0 && run.racerId === match.activeRacerId;
            const x = at.x + offsets[i].x;
            const y = at.y + offsets[i].y;
            return (
              <button
                key={run.racerId}
                type="button"
                onClick={() =>
                  lurable ? send({ type: "decide", use: true, racerId: run.racerId }) : setOpen(open === run.racerId ? null : run.racerId)
                }
                aria-label={`${lurable ? "Lure " : ""}${r.name} (${l.player(run.playerId)}) on space ${pos.get(run.racerId) ?? run.pos}`}
                aria-expanded={open === run.racerId}
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-[left,top] duration-[450ms] ease-in-out focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white"
                style={{
                  left: pct(x, W),
                  top: pct(y, H),
                  width: cq(size),
                  height: cq(size),
                  zIndex: isMoving ? 40 : lurable || active ? 30 : run.place > 0 ? 20 : 10 + i,
                }}
              >
                <span
                  className={`flex h-full w-full items-center justify-center rounded-full bg-white shadow-[0_3px_0_rgba(43,26,63,0.45)] transition-transform duration-200 ${
                    isMoving ? "scale-125 animate-[hop_0.5s_ease-in-out_infinite]" : ""
                  } ${active ? "scale-110 animate-[wiggle_0.9s_ease-in-out_infinite,glow_1.4s_ease-in-out_infinite]" : ""} ${
                    lurable ? "cursor-pointer animate-[glow_1s_ease-in-out_infinite] ring-4 ring-[#ffd23f]" : ""
                  }`}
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

        {lure && (
          <div
            className="absolute top-[3%] left-1/2 z-50 w-[min(92%,26rem)] -translate-x-1/2 animate-[pop_0.4s_ease-out] rounded-2xl border-4 border-[#2b1a3f] bg-[#fff7d6] p-3 text-center text-[#2b1a3f] shadow-[0_5px_0_#2b1a3f]"
            role="dialog"
            aria-label="Pied Piper's lure"
          >
            <p className="font-display text-lg leading-tight sm:text-xl">🐀 Lure a racer onto your space!</p>
            <p className="text-xs sm:text-sm">Tap a glowing racer, or:</p>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              {lure.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => send({ type: "decide", use: true, racerId: id })}
                  className="rounded-xl border-2 border-[#2b1a3f] bg-[#ffd23f] px-3 py-1 text-sm font-bold"
                >
                  {l.racer(id).emoji} {l.racer(id).name}
                </button>
              ))}
              <button
                type="button"
                onClick={() => send({ type: "decide", use: false })}
                className="rounded-xl border-2 border-[#2b1a3f] bg-white px-3 py-1 text-sm font-bold"
              >
                No thanks
              </button>
            </div>
          </div>
        )}

        {callout?.text && !lure && (
          <div
            key={callout.seq}
            className="pointer-events-none absolute top-[4%] left-1/2 z-50 w-max max-w-[90%] -translate-x-1/2 animate-[callout_2.6s_ease-out_forwards] rounded-2xl border-4 border-[#2b1a3f] bg-[#fff7d6] px-4 py-2 text-center font-display text-[#2b1a3f] shadow-[0_5px_0_#2b1a3f]"
            style={{ fontSize: cq(30) }}
            role="status"
          >
            {callout.text}
          </div>
        )}
      </div>

      {openRunner && (
        <p className="rounded-xl border border-line bg-card px-3 py-2 text-sm">
          {l.racer(openRunner.racerId).emoji} <b>{l.racer(openRunner.racerId).name}</b> — {l.racer(openRunner.racerId).ability}
          {openRunner.usedOnce && <span className="text-muted"> (already used this race)</span>}
        </p>
      )}

      <div className="rounded-2xl border border-line bg-card/95 px-3 py-2 shadow-sm">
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
                  settled && run.racerId === match.activeRacerId ? "bg-accent/10 ring-1 ring-accent" : ""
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
      <p className="mt-1 text-center text-[11px] text-muted">Tap a racer to read its ability</p>
      </div>
    </section>
  );
}
