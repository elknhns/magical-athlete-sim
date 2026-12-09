"use client";

import { useState } from "react";
import type { MatchView, RunnerView } from "@/lib/protocol";
import { ordinal, type Lookup } from "@/lib/names";
import { Card } from "../ui";

/** Left offset for a space, leaving room for a token at either end. */
const at = (space: number, len: number) => `calc(${(space / len) * 100}% * 0.92 + 4%)`;

/**
 * One lane per runner; tokens slide along as positions change. runners are
 * the positions to draw (mid-animation they lag the server). Tap a racer to
 * read its ability.
 */
export function Track({
  match,
  runners,
  moving,
  l,
  youId,
}: {
  match: MatchView;
  runners: RunnerView[];
  /** The racer whose move is playing right now. */
  moving?: string;
  l: Lookup;
  youId: string;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const len = match.trackLength;
  const ticks = Array.from({ length: len / 5 + 1 }, (_, i) => i * 5);
  return (
    <Card className="flex flex-col gap-2 p-3 sm:p-4">
      <div className="flex items-center gap-2">
        <span className="w-22 shrink-0 sm:w-34" />
        <div className="relative h-4 flex-1 text-[10px] text-muted">
          {ticks.map((t) => (
            <span key={t} className="absolute -translate-x-1/2" style={{ left: at(t, len) }}>
              {t === len ? "🏁" : t}
            </span>
          ))}
        </div>
        <span className="w-5 shrink-0" />
      </div>
      {runners.map((run) => {
        const r = l.racer(run.racerId);
        const active = run.racerId === match.activeRacerId;
        const mine = run.playerId === youId;
        const isOpen = open === run.racerId;
        return (
          <div key={run.racerId} className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : run.racerId)}
                aria-expanded={isOpen}
                className="w-22 shrink-0 truncate rounded-md text-left text-sm hover:bg-bg-deep sm:w-34"
              >
                <span className={`font-semibold ${mine ? "text-accent" : ""}`}>{r.name}</span>
                {run.tripped && (
                  <span className="ml-1" title="Tripped: skips the next turn">
                    💫
                  </span>
                )}
                <span className="block truncate text-xs text-muted">{l.player(run.playerId)}</span>
              </button>
              <div
                className={`relative h-9 flex-1 rounded-full border ${
                  active ? "border-accent bg-accent/10" : "border-line bg-bg-deep/60"
                }`}
              >
                {ticks.slice(1, -1).map((t) => (
                  <span key={t} className="absolute top-1 bottom-1 w-px bg-line" style={{ left: at(t, len) }} />
                ))}
                <span
                  className={`absolute top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-card text-xl shadow transition-[left,scale] duration-600 ease-out ${
                    active ? "ring-2 ring-accent" : ""
                  } ${moving === run.racerId ? "z-10 scale-125" : ""}`}
                  style={{ left: at(run.pos, len) }}
                  title={`${r.name} on space ${run.pos}`}
                >
                  {r.emoji}
                </span>
                {run.place > 0 && (
                  <span className="absolute top-1/2 left-2 -translate-y-1/2 rounded-full bg-gold px-1.5 text-xs font-bold text-accent-ink">
                    {ordinal(run.place)}
                  </span>
                )}
              </div>
              <span className="w-5 shrink-0 text-right font-mono text-xs text-muted">{run.pos}</span>
            </div>
            {isOpen && (
              <p className="rounded-lg bg-bg-deep px-2 py-1 text-xs">
                {r.emoji} <b>{r.name}</b> — {r.ability}
                {run.usedOnce && <span className="text-muted"> (already used this race)</span>}
              </p>
            )}
          </div>
        );
      })}
      <p className="text-center text-[11px] text-muted">Tap a racer to read its ability</p>
    </Card>
  );
}
