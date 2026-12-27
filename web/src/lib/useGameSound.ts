"use client";

import { useEffect, useEffectEvent } from "react";
import { duck, setMusic, sfx } from "./audio";
import { duckFor, soundOf, TICK, YOUR_TURN } from "./audio/sfx";
import { songFor } from "./audio/music";
import { boardById } from "./content";
import type { Phase, RoomView } from "./protocol";
import type { Playback } from "./usePlayback";

/** With more events waiting than this, the playback is catching up: stay quiet instead of playing them all on top of each other. */
const TOO_MANY = 25;

/** The music for the screen you are on, a sound for every event as it plays out, and a nudge when the game waits for you. */
export function useGameSound(room: RoomView, phase: Phase, { now, pending, runners }: Playback, secondsLeft: number | null): void {
  const match = room.match!;

  const racing = phase === "racing";
  const near = racing && runners.some((r) => !r.out && r.pos >= boardById(match.board).length * 0.75);
  const song = racing ? songFor(match.board) : "lobby";
  useEffect(() => setMusic(song, near), [song, near]);
  useEffect(() => () => setMusic("lobby"), []);

  const onEvent = useEffectEvent(() => {
    if (!now || pending.length > TOO_MANY) return;
    sfx(soundOf(now.event));
    duck(duckFor(now.event));
  });
  const seq = now?.seq;
  useEffect(() => {
    if (seq !== undefined) onEvent();
  }, [seq]);

  // Who the game waits for, once everything has been shown.
  const waiting = racing ? (match.decision?.playerId ?? match.activePlayerId) : phase === "draft" ? match.draft?.drafterId : undefined;
  const yours = !now && pending.length === 0 && waiting === room.youId;
  // A new question on the same turn rings again.
  const turn = yours ? `${match.race} ${match.draft?.pick} ${match.decision?.kind}` : "";
  useEffect(() => {
    if (turn) sfx(YOUR_TURN);
  }, [turn]);

  const hurry = yours && secondsLeft !== null && secondsLeft > 0 && secondsLeft <= 5 ? secondsLeft : 0;
  useEffect(() => {
    if (hurry) sfx(TICK);
  }, [hurry]);
}
