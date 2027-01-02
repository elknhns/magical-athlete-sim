"use client";

import { useMemo, useState } from "react";
import { greet } from "@/lib/audio";
import { layoutBoard } from "@/lib/board";
import { boardById, sizeOf, tileKinds } from "@/lib/content";
import type { Board, ClientMessage, MatchView, RoomView, TileKind } from "@/lib/protocol";
import type { Lookup } from "@/lib/names";
import type { Timer } from "@/lib/useRoom";
import { Button, Card, TimerBar } from "../ui";
import { BoardArt, TileIcon } from "./BoardArt";
import { PickCard, PickedRacer } from "./PickCard";
import { PlayingCard } from "./PlayingCard";
import { Portrait } from "./Portrait";
import { Prizes } from "./Prizes";

const LEGEND: Record<TileKind, string> = {
  tailwind: "Tailwind: forward",
  pitfall: "Pitfall: back",
  laurel: "Laurel: +1 point",
  trip: "Trip: skip a turn",
  vine: "Beanstalk: up the vine",
  ring: "Fairy ring: to its twin",
  boot: "Giant's boot: kicked down",
  light: "Traffic light: stop at red",
};

function NextBoard({ board, match }: { board: Board; match: MatchView }) {
  const layout = useMemo(() => layoutBoard(board, false), [board]);
  const kinds = tileKinds(board);
  return (
    <Card className="pick-board flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-title text-lg">Next: {board.name}</h2>
        <span className="shrink-0 text-xs font-extrabold text-muted">
          {sizeOf(board)}
        </span>
      </div>
      <Prizes match={match} race={match.race} />
      <BoardArt board={board} layout={layout} className="mx-auto max-h-60 w-full lg:max-h-none lg:min-h-0 lg:flex-1" />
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
      {board.fork && <p className="text-xs font-extrabold">The track splits. The {board.fork.high} is {board.fork.to - board.fork.from - board.fork.spaces.length} spaces shorter, but has roll checks: {board.fork.spaces.flatMap((s) => (s.check ? [`${s.check}+`] : [])).join(" to enter, ")} at the top.</p>}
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
      <header className="pick-head flex flex-col gap-2">
        <h1 className="sign-text font-title text-3xl">
          Race {match.race} of {match.totalRaces}
        </h1>
        <Card className="px-3! py-2!">
          <TimerBar timer={timer} secondsLeft={secondsLeft} label={locked ? "then the rest get a random racer" : "then a random racer"} />
        </Card>
      </header>

      <NextBoard board={boardById(match.board)} match={match} />

      {!me ? null : locked ? (
        <Card className="pick-cards flex flex-col items-center gap-3 lg:self-center">
          <h2 className="font-title text-xl">Locked in</h2>
          <div className="w-full max-w-60 lg:max-w-80">
            <PlayingCard racer={l.racer(locked)} />
          </div>
        </Card>
      ) : (
        <section className="pick-cards flex flex-col gap-2.5" aria-label="Your racers left">
          <h2 className="sign-text font-title text-xl lg:flex lg:h-11 lg:items-center lg:text-2xl">{room.settings.dealt && match.race === 1 ? "Dealt to you: pick in secret" : "Pick in secret"}</h2>
          <div className="card-table">
            {me.racers.map((id) => (
              <PickCard
                key={id}
                racer={l.racer(id)}
                selected={chosen === id}
                disabled={me.used.includes(id)}
                gone={me.used.includes(id) ? { why: `Raced in race ${raceOf.get(id)}`, color: "#fff", ink: "#141414" } : undefined}
                onClick={() => { setChosen(id); greet(id); }}
              />
            ))}
          </div>
        </section>
      )}

      <Card className="pick-others">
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
        <div className="pick-foot sticky bottom-3 z-10 mt-auto flex flex-col gap-2 lg:static">
          {chosen && (
            <div className="panel px-3 py-2 lg:hidden">
              <PickedRacer racer={l.racer(chosen)} />
            </div>
          )}
          <Button onClick={() => chosen && send({ type: "secretPick", racerId: chosen })} disabled={!chosen} className="min-h-14 w-full text-lg">
            {chosen ? `Lock in ${l.racer(chosen).name}` : "Choose a racer"}
          </Button>
        </div>
      )}
    </>
  );
}
