"use client";

import { useState } from "react";
import type { ClientMessage, RoomView } from "@/lib/protocol";
import type { Lookup } from "@/lib/names";
import { seatColor } from "@/lib/seats";
import type { Timer } from "@/lib/useRoom";
import { Button, TimerBar } from "../ui";
import { Portrait } from "./Portrait";
import { RacerCard } from "./RacerCard";
import { RacerFace } from "./RacerFace";

type Filter = "all" | "base" | "nusantara" | "available";

export function DraftBoard({
  room,
  l,
  secondsLeft,
  timer,
  send,
  onCard,
}: {
  room: RoomView;
  l: Lookup;
  secondsLeft: number | null;
  timer: Timer | null;
  send: (m: ClientMessage) => void;
  onCard: (racerId: string) => void;
}) {
  const match = room.match!;
  const draft = match.draft!;
  const [filter, setFilter] = useState<Filter>("all");
  const [chosen, setChosen] = useState<string | null>(null);
  const n = match.players.length;
  const yourTurn = draft.drafterId === room.youId;
  const me = match.players.find((p) => p.id === room.youId);
  const perPlayer = draft.order.length / n;

  const owner = new Map(match.players.flatMap((p) => p.racers.map((id) => [id, p.id] as const)));
  const inDraft = match.roster.filter((r) => owner.has(r.id) || draft.pool.includes(r.id));
  const show = inDraft.filter((r) => filter === "all" || (filter === "available" ? !owner.has(r.id) : r.pack === filter));
  const filters: [Filter, string][] = [
    ["all", `All ${inDraft.length}`],
    ...(inDraft.some((r) => r.pack !== "base") ? ([["base", "Base"], ["nusantara", "Nusantara"]] as [Filter, string][]) : []),
    ["available", "Available"],
  ];
  // Someone may take the racer you were eyeing.
  const pick = chosen && !owner.has(chosen) ? l.racer(chosen) : null;

  // The racer each past pick took: a player's k-th pick is its k-th racer.
  const round = Math.floor(draft.pick / n);
  const picks = draft.order.map((playerId, i) => {
    const k = draft.order.slice(0, i).filter((id) => id === playerId).length;
    return { playerId, i, racerId: i < draft.pick ? match.players.find((p) => p.id === playerId)?.racers[k] : undefined };
  });

  return (
    <main className="flex w-full flex-1 flex-col">
      <header className="sticky top-0 z-20 border-b-[3px] border-ink bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-3">
          <div className="flex items-baseline justify-between gap-2">
            <h1 className="font-title text-2xl">Snake draft</h1>
            <span className="text-[13px] font-extrabold">
              Pick {draft.pick + 1} of {draft.order.length} · round {round + 1}
            </span>
          </div>
          <ol className="flex items-center gap-1.5 overflow-x-auto p-1" aria-label={`Pick order, round ${round + 1} and the next`}>
            {picks.slice(round * n, (round + 2) * n).map((p) => {
              const now = p.i === draft.pick;
              return (
                <li key={p.i} className="flex items-center gap-1.5">
                  {p.i % n === 0 && p.i > round * n && <span aria-hidden className="font-black">↩</span>}
                  <span
                    title={l.player(p.playerId)}
                    className={`block size-8 shrink-0 overflow-hidden rounded-[9px] border-2 border-ink ${now ? "outline-[3px] outline-offset-1 outline-accent" : ""}`}
                    style={{ background: seatColor(match, p.playerId).color }}
                  >
                    {p.racerId && <RacerFace racer={l.racer(p.racerId)} className="m-[3px] size-[22px] rounded-[5px]" />}
                    <span className="sr-only">
                      {l.player(p.playerId)}
                      {p.racerId ? `: ${l.racer(p.racerId).name}` : now ? ", picking now" : ""}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="text-[13px] font-extrabold" aria-live="polite">
            {yourTurn ? "Your pick! Choose a racer." : `${l.player(draft.drafterId)} is picking`}
          </p>
          <TimerBar timer={timer} secondsLeft={secondsLeft} />
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-3 px-4 pt-3 pb-6">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter racers">
          {filters.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className={`min-h-10 cursor-pointer rounded-full border-2 border-ink px-3 text-[13px] font-extrabold ${filter === key ? "bg-ink text-white" : "bg-white"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {show.map((r) => {
            const by = owner.get(r.id);
            return (
              <RacerCard
                key={r.id}
                racer={r}
                selected={r.id === pick?.id}
                disabled={!!by}
                onClick={() => (by ? onCard(r.id) : setChosen(r.id))}
                note={
                  by && (
                    <span className="chip" style={{ background: seatColor(match, by).color, color: seatColor(match, by).ink }}>
                      {l.shortPlayer(by)}
                    </span>
                  )
                }
              />
            );
          })}
        </div>
      </div>

      <footer className="sticky bottom-0 z-20 border-t-[3px] border-ink bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 pt-2.5 pb-4">
          <div className="flex items-center gap-2 text-[13px] font-extrabold">
            Your racers
            {Array.from({ length: perPlayer }, (_, i) =>
              me?.racers[i] ? (
                <button key={i} type="button" onClick={() => onCard(me.racers[i])} aria-label={l.racer(me.racers[i]).name} className="cursor-pointer">
                  <Portrait racer={l.racer(me.racers[i])} className="size-9" />
                </button>
              ) : (
                <span key={i} className="size-9 rounded-lg border-[2.5px] border-dashed border-ink bg-mist" />
              ),
            )}
          </div>
          <div className="flex gap-2">
            {pick && (
              <Button variant="secondary" onClick={() => onCard(pick.id)}>
                See card
              </Button>
            )}
            <Button onClick={() => pick && send({ type: "draftPick", racerId: pick.id })} disabled={!yourTurn || !pick} className="flex-1 text-[17px]">
              {yourTurn ? (pick ? `Draft ${pick.name}` : "Choose a racer") : pick ? `${pick.name}: wait for your pick` : "Wait for your pick"}
            </Button>
          </div>
        </div>
      </footer>
    </main>
  );
}
