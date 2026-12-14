"use client";

import { useMemo } from "react";
import type { ClientMessage, RoomView } from "@/lib/protocol";
import { describe, lookup } from "@/lib/names";
import { useCountdown } from "@/lib/useCountdown";
import { usePlayback } from "@/lib/usePlayback";
import type { Logged, Timer } from "@/lib/useRoom";
import { DraftBoard } from "./DraftBoard";
import { EventLog } from "./EventLog";
import { FinalStandings } from "./FinalStandings";
import { RaceResults } from "./RaceResults";
import { Scoreboard } from "./Scoreboard";
import { SecretPick } from "./SecretPick";
import { Track } from "./Track";
import { TurnPanel } from "./TurnPanel";
import { YourRacers } from "./YourRacers";

export interface GameProps {
  room: RoomView;
  log: Logged[];
  timer: Timer | null;
  send: (m: ClientMessage) => void;
}

export function Game({ room, log, timer, send }: GameProps) {
  const match = room.match!;
  const l = useMemo(() => lookup(room), [room]);
  const secondsLeft = useCountdown(timer?.deadline ?? null);
  const isHost = room.youId === room.hostId;
  const { shown, pending, runners } = usePlayback(log, match.runners ?? []);
  const lastRoll = shown.findLast((x) => x.event.type === "rolled");
  // The latest ability (or trip, nap or finish) pops up over the board.
  // The Tortoise's everyday plod of 3 isn't news; his catch-up of 5 is.
  const loud = shown.findLast(
    ({ event: e }) =>
      ["ability", "tripped", "skipped", "finished"].includes(e.type) &&
      !(e.type === "ability" && e.racerId === "tortoise" && e.value === 3),
  );
  const callout = loud ? { seq: loud.seq, text: describe(loud.event, l) ?? "" } : undefined;
  const lure =
    !pending.some((e) => e.type === "raceEnded") && match.decision?.kind === "lure" && match.decision.playerId === room.youId ? match.decision.targets ?? [] : undefined;
  // Stay on the track until the last moves of a race have played out.
  const finishing = pending.some((e) => e.type === "raceEnded");
  const phase = finishing ? "racing" : room.phase;
  const held = new Map<string, number>();
  for (const e of pending) if (e.type === "finished") held.set(e.playerId, (held.get(e.playerId) ?? 0) + (e.points ?? 0));

  switch (phase) {
    case "matchEnd":
      return <FinalStandings room={room} l={l} isHost={isHost} send={send} />;
    case "draft":
      return (
        <div className="flex flex-col gap-4">
          <DraftBoard room={room} l={l} secondsLeft={secondsLeft} timer={timer} send={send} />
          <EventLog log={shown} l={l} />
        </div>
      );
    case "secretPick":
      return (
        <div className="flex flex-col gap-4">
          <Scoreboard room={room} l={l} />
          <SecretPick room={room} l={l} secondsLeft={secondsLeft} timer={timer} send={send} />
          <EventLog log={shown} l={l} />
        </div>
      );
  }

  return (
    <div className="flex flex-col gap-4">
      <Scoreboard room={room} l={l} held={held} />
      {phase === "raceEnd" ? (
        <RaceResults room={room} l={l} isHost={isHost} secondsLeft={secondsLeft} timer={timer} send={send} />
      ) : (
        <TurnPanel
          room={room}
          l={l}
          secondsLeft={finishing ? null : secondsLeft}
          timer={finishing ? null : timer}
          lastRoll={lastRoll}
          finishing={finishing}
          send={send}
        />
      )}
      <Track
        match={match}
        runners={runners}
        settled={pending.length === 0}
        l={l}
        youId={room.youId}
        callout={callout}
        lure={lure}
        send={send}
      />
      <EventLog log={shown} l={l} />
      <YourRacers room={room} l={l} />
    </div>
  );
}
