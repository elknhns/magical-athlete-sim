"use client";

import { useMemo, type CSSProperties } from "react";
import { layoutBoard } from "@/lib/board";
import { boardById, cornersOf } from "@/lib/content";
import type { Lookup } from "@/lib/names";
import type { GameEvent, MatchView } from "@/lib/protocol";
import { seatColor } from "@/lib/seats";
import type { Logged } from "@/lib/useRoom";
import { BoardArt } from "./BoardArt";
import { Die } from "./Die";
import { Prizes } from "./Prizes";
import { RacerFace } from "./RacerFace";

function TrackReveal({ event, match }: { event: GameEvent; match: MatchView }) {
  const board = boardById(event.board);
  const layout = useMemo(() => layoutBoard(board, false), [board]);
  return (
    <>
      <p className="intro-drop sign-text font-title text-2xl">
        Race {event.race} of {match.totalRaces}
      </p>
      <BoardArt board={board} layout={layout} className="intro-zoom max-h-[46svh] w-full max-w-3xl" />
      <div className="intro-rise text-center">
        <h2 className="sign-text font-title text-5xl leading-tight">{board.name}</h2>
        <p className="mt-2 inline-block rounded-full border-2 border-ink bg-white px-3 py-0.5 text-sm font-extrabold">
          {board.length - 1} spaces, {cornersOf(board)} corners
        </p>
        <Prizes match={match} race={event.race ?? 0} className="mt-3 justify-center" />
      </div>
    </>
  );
}

function RacersReveal({ event, match, l }: { event: GameEvent; match: MatchView; l: Lookup }) {
  return (
    <>
      <h2 className="intro-drop sign-text font-title text-4xl">Racing today</h2>
      <ul className="flex max-w-3xl flex-wrap justify-center gap-3.5">
        {event.picks?.map((p, i) => {
          const seat = seatColor(match, p.playerId);
          const racer = l.racer(p.racerId);
          return (
            <li
              key={p.playerId}
              className="intro-flip w-[min(148px,28vw)] overflow-hidden rounded-2xl border-[3px] border-ink text-center shadow-[0_5px_0_#141414]"
              style={{ background: seat.color, color: seat.ink, animationDelay: `${0.25 + i * 0.22}s` }}
            >
              <p className="truncate px-1.5 py-1 text-[13px] font-black">{l.shortPlayer(p.playerId)}</p>
              <RacerFace racer={racer} className="aspect-square w-full border-y-[3px] border-ink" />
              <p className="flex h-11 items-center justify-center bg-white px-1 font-title text-[15px] leading-none text-ink">{racer.name}</p>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function StartRoll({ event, match, l }: { event: GameEvent; match: MatchView; l: Lookup }) {
  const rolls = event.rolls ?? [];
  const best = Math.max(...rolls.map((r) => r.value));
  const first = event.playerId;
  return (
    <>
      <h2 className="intro-drop sign-text text-center font-title text-4xl leading-tight">{rolls.length < match.players.length ? "Tied! Roll again" : "Who goes first?"}</h2>
      <ul className="flex max-w-3xl flex-wrap justify-center gap-3.5">
        {rolls.map((r, i) => {
          const seat = seatColor(match, r.playerId);
          return (
            <li
              key={r.playerId}
              className={`flex w-[min(140px,28vw)] flex-col items-center gap-3 rounded-2xl border-[3px] border-ink px-1.5 pt-4 pb-2 shadow-[0_5px_0_#141414] ${r.value === best ? "intro-best" : "intro-beaten"}`}
              style={{ background: seat.color, color: seat.ink } as CSSProperties}
            >
              <span className="text-[56px]" role="img" aria-label={`rolled ${r.value}`}>
                <Die value={r.value} motion="thrown" power={0.3 + (i % 3) * 0.3} delay={0.15 + i * 0.1} />
              </span>
              <span className="w-full truncate text-center text-[13px] font-black">{l.shortPlayer(r.playerId)}</span>
            </li>
          );
        })}
      </ul>
      <p className="intro-late sign-text text-center font-title text-3xl">{!first ? "A tie!" : first === l.you ? "You go first!" : `${l.shortPlayer(first)} goes first!`}</p>
    </>
  );
}

/** Between the results and the race: which track it is, who is racing, and the roll for who goes first. */
export function RaceIntro({ playing, pending, match, l }: { playing?: Logged; pending: GameEvent[]; match: MatchView; l: Lookup }) {
  const event = playing?.event;
  switch (event?.type) {
    case "pickStarted":
    case "revealed":
    case "startRolled":
      return (
        <div className="race-intro" role="status">
          <div key={playing!.seq} className="flex w-full flex-col items-center gap-6">
            {event.type === "pickStarted" ? <TrackReveal event={event} match={match} /> : event.type === "revealed" ? <RacersReveal event={event} match={match} l={l} /> : <StartRoll event={event} match={match} l={l} />}
          </div>
        </div>
      );
    case "raceStarted":
      return (
        <div className="race-go" role="status">
          <p className="sign-text font-title text-8xl">Go!</p>
        </div>
      );
  }
  // The room is already on its next screen when the intro is about to start: cover it.
  const next = pending.find((e) => e.type !== "picked")?.type;
  return next === "pickStarted" || next === "revealed" || next === "startRolled" ? <div className="race-intro" /> : null;
}
