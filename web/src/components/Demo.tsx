"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CELL, layoutBoard } from "@/lib/board";
import { boardById, RACERS } from "@/lib/content";
import { describe, lookup, type Lookup } from "@/lib/names";
import type { Decision, GameEvent, MatchView, RoomView, Runner } from "@/lib/protocol";
import { usePlayback } from "@/lib/usePlayback";
import type { Logged } from "@/lib/useRoom";
import { ABOVE, ASIDE, boxOf, Track, type Spot } from "./game/Track";
import { question } from "./game/TurnSheet";
import { Portrait } from "./game/Portrait";

/** One player's move, and what it sets off. As demoStep in the server's demos_test.go. */
interface Step {
  events: GameEvent[];
  /** The racers after them. */
  runners: Runner[];
  active: string;
  switched?: boolean;
  /** The prompt that comes up then, and what its player says. */
  ask?: Decision;
  answer?: { use?: boolean; target?: string };
}

export interface Film {
  board: string;
  runners: Runner[];
  switched?: boolean;
  steps: Step[];
}

/** How long a player thinks, a turn starts, and a film rests at its end. */
const THINK_MS = 1700;
const TURN_MS = 550;
const REST_MS = 2600;

let films: Promise<Record<string, Film>> | undefined;
/** Every film, by racer or tile. Loaded when the first one is opened. */
export const loadFilms = () => (films ??= import("@/lib/gen/demos.json").then((m) => m.default as unknown as Record<string, Film>));

/** Shows what a racer or a tile does, over and over: a short stretch of a race on the game's own board. */
export function Demo({ id, name }: { id: string; name: string }) {
  const [film, setFilm] = useState<Film>();
  const [round, setRound] = useState(0);
  useEffect(() => {
    let gone = false;
    loadFilms().then(
      (all) => !gone && setFilm(all[id]),
      () => {}, // offline: the words are still there
    );
    return () => {
      gone = true;
    };
  }, [id]);
  const again = useCallback(() => setRound((n) => n + 1), []);
  if (!film) return <div className="h-44" />;
  return <Reel key={round} film={film} name={name} onEnd={again} />;
}

/** Every space that somebody stands on in a film. */
function spotsOf(film: Film): Spot[] {
  const spots: Spot[] = film.runners.map((r) => ({ pos: r.pos, high: r.high }));
  for (const e of film.steps.flatMap((s) => s.events)) {
    if (e.type === "moved") spots.push({ pos: e.from ?? 0, high: e.fromHigh }, { pos: e.to ?? 0, high: e.high });
    if (e.type === "gate" || (e.type === "tile" && e.tile === "light" && e.to)) spots.push({ pos: e.to ?? 0, high: e.type === "gate" });
  }
  return spots;
}

function Reel({ film, name, onEnd }: { film: Film; name: string; onEnd: () => void }) {
  // How many steps have begun. The board stands still before the first.
  const [begun, setBegun] = useState(0);
  const log = useMemo<Logged[]>(() => film.steps.slice(0, begun).flatMap((s) => s.events).map((event, i) => ({ seq: i + 1, event })), [film, begun]);
  const step = film.steps[begun - 1];
  const runners = step?.runners ?? film.runners;
  const playback = usePlayback(log, runners);
  const settled = playback.pending.length === 0 && !playback.now;

  const over = begun === film.steps.length;
  const wait = over ? REST_MS : step?.ask ? THINK_MS : TURN_MS;
  // Only starts over when one of these changes: in a game, the countdown draws this again and again.
  useEffect(() => {
    if (!settled) return;
    const id = setTimeout(over ? onEnd : () => setBegun(begun + 1), wait);
    return () => clearTimeout(id);
  }, [settled, over, wait, begun, onEnd]);

  const room = useMemo(() => roomOf(film), [film]);
  const l = useMemo<Lookup>(() => lookup(room), [room]);
  const match: MatchView = { ...room.match!, runners, activeRacerId: step?.active, switched: step ? step.switched : film.switched };
  const board = boardById(film.board);
  const spots = useMemo(() => spotsOf(film), [film]);
  const box = useMemo(() => boxOf(layoutBoard(board, false), spots), [board, spots]);
  const ask = settled ? step?.ask : undefined;
  const line = ask ? { racerId: ask.racerId, text: chosen(ask, step!.answer, l, runners, film, playback.shown.at(-1)?.event) } : lineOf(playback.shown, playback.now, l);

  return (
    <figure aria-label={`What ${name} does`} className="flex flex-col gap-2">
      <div
        className="demo"
        data-art={board.art}
        // As flat as its stretch of track, but with room for what happens above it.
        style={{ aspectRatio: `${box.w + CELL * ASIDE} / ${box.h + CELL * ABOVE}`, minHeight: 170, maxHeight: 400 }}
      >
        <div inert className="h-full">
          <Track match={match} playback={playback} settled={settled} power={0.5} close quiet window={spots} l={l} onCard={() => {}} decision={ask} />
        </div>
      </div>
      {/* Two lines high, so that the page doesn't jump. */}
      <figcaption className="flex min-h-9 items-center gap-2 text-[13px] leading-tight font-extrabold">
        {line && (
          <>
            {line.racerId && <Portrait racer={l.racer(line.racerId)} className="size-8" />}
            <span>{line.text}</span>
          </>
        )}
      </figcaption>
    </figure>
  );
}

/** What has just happened, in words. A roll is told once the die lies still, and again with the ability that changes it. */
function lineOf(shown: Logged[], now: Logged | undefined, l: Lookup) {
  if (now?.event.type === "rolled") return { racerId: now.event.racerId, text: `${l.racer(now.event.racerId ?? "").name} rolls…` };
  const i = shown.findLastIndex((x) => x.event.type !== "flipped" && describe(x.event, l));
  if (i < 0) return undefined;
  const { event } = shown[i];
  const text = describe(event, l)!;
  const roll = shown[i - 1]?.event;
  const told = roll?.type !== "rolled" || text.startsWith("A ") || new RegExp(`\\b${roll.value}\\b`).test(text);
  return { racerId: event.racerId, text: told ? text : `${thrown(roll)} ${text}` };
}

/** "Rolled 2 + 5." */
const thrown = (e: GameEvent) => `Rolled ${(e.dice ?? [e.value]).join(" + ")}.`;

/** "Rolled 2. The Hare: Roll again". */
function chosen(ask: Decision, answer: Step["answer"], l: Lookup, runners: Runner[], film: Film, last?: GameEvent): string {
  const q = question(ask, l, runners, boardById(film.board));
  const says = !answer?.use ? q.no : answer.target ? `${l.racer(answer.target).name}!` : q.yes;
  const choice = `${l.racer(ask.racerId).name}: ${says}`;
  return last?.type === "rolled" && last.racerId === ask.racerId ? `${thrown(last)} ${choice}` : choice;
}

/** The room that the board thinks it is in. */
function roomOf(film: Film): RoomView {
  const ids = film.runners.map((r) => r.playerId);
  return {
    code: "",
    phase: "racing",
    hostId: "",
    youId: "",
    players: ids.map((id) => ({ id, name: "", connected: true, ready: true })),
    minPlayers: 2,
    maxPlayers: 5,
    settings: { boardMode: "one", boards: [film.board], packs: [] },
    match: {
      board: film.board,
      race: 1,
      totalRaces: 1,
      roster: RACERS,
      players: film.runners.map((r) => ({ id: r.playerId, score: 3, racers: [r.racerId], used: [] })),
      runners: film.runners,
      timeLeftMs: 0,
      timerMs: 0,
      results: [],
      prizes: [[3, 1]],
    },
  };
}
