"use client";

import { useMemo } from "react";
import type { ClientMessage, GameEvent, RoomView } from "@/lib/protocol";
import { lookup } from "@/lib/names";
import { useCountdown } from "@/lib/useCountdown";
import { EventLog } from "./EventLog";
import { FinalStandings } from "./FinalStandings";
import { RaceResults } from "./RaceResults";
import { Scoreboard } from "./Scoreboard";
import { Track } from "./Track";
import { TurnPanel } from "./TurnPanel";
import { YourRacers } from "./YourRacers";

export interface GameProps {
  room: RoomView;
  log: GameEvent[];
  deadline: number | null;
  send: (m: ClientMessage) => void;
}

export function Game({ room, log, deadline, send }: GameProps) {
  const match = room.match!;
  const l = useMemo(() => lookup(room), [room]);
  const secondsLeft = useCountdown(deadline);
  const isHost = room.youId === room.hostId;
  const lastRoll = [...log].reverse().find((e) => e.type === "rolled");

  if (room.phase === "matchEnd") {
    return <FinalStandings room={room} l={l} isHost={isHost} send={send} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <Scoreboard room={room} l={l} />
      {room.phase === "raceEnd" ? (
        <RaceResults room={room} l={l} isHost={isHost} secondsLeft={secondsLeft} send={send} />
      ) : (
        <TurnPanel room={room} l={l} secondsLeft={secondsLeft} lastRoll={lastRoll} send={send} />
      )}
      <Track match={match} l={l} youId={room.youId} />
      <EventLog log={log} l={l} />
      <YourRacers room={room} l={l} />
    </div>
  );
}
