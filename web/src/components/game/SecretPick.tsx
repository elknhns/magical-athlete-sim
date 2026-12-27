"use client";

import { useMemo, useState } from "react";
import { greet } from "@/lib/audio";
import { layoutBoard } from "@/lib/board";
import { boardById, cornersOf } from "@/lib/content";
import type { Board, ClientMessage, MatchView, RoomView, TileKind } from "@/lib/protocol";
import type { Lookup } from "@/lib/names";
import type { Timer } from "@/lib/useRoom";
import { Button, Card, TimerBar } from "../ui";
import { BoardArt, TileIcon } from "./BoardArt";
import { PlayingCard } from "./PlayingCard";
import { Portrait } from "./Portrait";
import { Prizes } from "./Prizes";

const LEGEND: Record<TileKind, string> = {
  tailwind: "Tailwind: forward",
  pitfall: "Pitfall: back",
  laurel: "Laurel: +1 point",
  trip: "Trip: skip a turn",
};

function NextBoard({ board, match }: { board: Board; match: MatchView }) {
  const layout = useMemo(() => layoutBoard(board, false), [board]);
  const kinds = [...new Map(board.spaces.flatMap((s) => (s.tile ? [[s.tile.kind, s.tile] as const] : []))).values()];
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-title text-lg">Next: {board.name}</h2>
        <span className="shrink-0 text-xs font-extrabold text-muted">
          {board.length - 1} spaces, {cornersOf(board)} corners
        </span>
      </div>
      <Prizes match={match} race={match.race} />
      <BoardArt board={board} layout={layout} className="mx-auto max-h-60 w-full" />
      {kinds.length > 0 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-extrabold">
          {kinds.map((t) => (
            <li key={t.kind} className="flex items-center gap-1.5">
              <TileIcon tile={t} />
              {LEGEND[t.kind]}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function SecretPick({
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
  const [chosen, setChosen] = useState<string | null>(null);
  const picked = new Set(match.picked ?? []);
  const me = match.players.find((p) => p.id === room.youId);
  const locked = match.yourPick;
  const raceOf = new Map(match.results.flatMap((r) => r.placings.map((p) => [p.racerId, r.number] as const)));

  return (
    <>
      <header className="flex flex-col gap-2">
        <h1 className="sign-text font-title text-3xl">
          Race {match.race} of {match.totalRaces}
        </h1>
        <Card className="px-3! py-2!">
          <TimerBar timer={timer} secondsLeft={secondsLeft} label={locked ? "then the rest get a random racer" : "then a random racer"} />
        </Card>
      </header>

      <NextBoard board={boardById(match.board)} match={match} />

      {!me ? null : locked ? (
        <Card className="flex flex-col items-center gap-3">
          <h2 className="font-title text-xl">Locked in</h2>
          <div className="w-full max-w-60">
            <PlayingCard racer={l.racer(locked)} />
          </div>
        </Card>
      ) : (
        <section className="flex flex-col gap-2.5" aria-label="Your racers left">
          <h2 className="sign-text font-title text-xl">Pick in secret</h2>
          {me.racers.map((id) => {
            const r = l.racer(id);
            const raced = me.used.includes(id);
            const selected = chosen === id;
            return (
              <button
                key={id}
                type="button"
                disabled={raced}
                aria-pressed={selected}
                onClick={() => { setChosen(id); greet(id); }}
                className={`flex items-center gap-3 rounded-2xl border-[3px] border-ink px-3 py-2 text-left ${
                  selected ? "bg-cream outline-4 outline-offset-2 outline-accent" : raced ? "bg-white/70" : "bg-white"
                } ${raced ? "" : "cursor-pointer"}`}
              >
                <Portrait racer={r} className={`size-14 ${raced ? "opacity-50" : ""}`} />
                <span className="min-w-0">
                  <span className="block font-title text-lg leading-tight">{r.name}</span>
                  <span className="block text-[13px] leading-snug font-semibold">{raced ? `Raced in race ${raceOf.get(id)}` : r.text}</span>
                </span>
              </button>
            );
          })}
        </section>
      )}

      <Card>
        <h2 className="mb-2 font-title text-lg">{me ? "What they have left" : "Picking in secret"}</h2>
        <ul className="flex flex-col gap-2">
          {match.players
            .filter((p) => p.id !== room.youId)
            .map((p) => (
              <li key={p.id} className="flex items-center gap-2 text-sm font-extrabold">
                <span className="min-w-0 flex-1 truncate">{l.player(p.id)}</span>
                {p.racers
                  .filter((id) => !p.used.includes(id))
                  .map((id) => (
                    <button key={id} type="button" onClick={() => onCard(id)} aria-label={l.racer(id).name} className="cursor-pointer">
                      <Portrait racer={l.racer(id)} className="size-9" />
                    </button>
                  ))}
                <span className={`chip ${picked.has(p.id) ? "bg-mint" : "border-dashed"}`}>{picked.has(p.id) ? "Ready" : "Picking"}</span>
              </li>
            ))}
        </ul>
      </Card>

      {me && !locked && (
        <div className="sticky bottom-3 mt-auto">
          <Button onClick={() => chosen && send({ type: "secretPick", racerId: chosen })} disabled={!chosen} className="min-h-14 w-full text-lg">
            {chosen ? `Lock in ${l.racer(chosen).name}` : "Choose a racer"}
          </Button>
        </div>
      )}
    </>
  );
}
