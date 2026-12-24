"use client";

import { useMemo, useState, type ReactNode } from "react";
import type { ClientMessage, Phase, RoomView } from "@/lib/protocol";
import { describe, eventRacer, lookup } from "@/lib/names";
import { useCountdown } from "@/lib/useCountdown";
import { usePlayback } from "@/lib/usePlayback";
import type { Logged, Timer } from "@/lib/useRoom";
import { DraftBoard } from "./DraftBoard";
import { EventLog } from "./EventLog";
import { FinalStandings } from "./FinalStandings";
import { RacerBar } from "./RacerBar";
import { RacerDialog, type CardAction } from "./RacerDialog";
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
  const [card, setCard] = useState<{ racerId: string; phase: Phase } | null>(null);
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
  const callout = loud ? { seq: loud.seq, text: describe(loud.event, l) ?? "", racerId: eventRacer(loud.event) } : undefined;
  const lure =
    !pending.some((e) => e.type === "raceEnded") && match.decision?.kind === "lure" && match.decision.playerId === room.youId ? match.decision.targets ?? [] : undefined;
  // Stay on the track until the last moves of a race have played out.
  const finishing = pending.some((e) => e.type === "raceEnded");
  const phase = finishing ? "racing" : room.phase;
  // The racer whose full card is open. It closes when the match moves on to another screen.
  const open = card?.phase === phase ? card.racerId : null;
  const setOpen = (racerId: string | null) => setCard(racerId ? { racerId, phase } : null);
  const held = new Map<string, number>();
  for (const e of pending) if (e.type === "finished") held.set(e.playerId, (held.get(e.playerId) ?? 0) + (e.points ?? 0));

  const act = (message: ClientMessage) => () => {
    send(message);
    setOpen(null);
  };
  // What the open card can do right now. It follows the match while it's open.
  let action: CardAction | undefined;
  let note: string | undefined;
  if (open && phase === "draft") {
    const taken = match.players.find((p) => p.racers.includes(open));
    if (taken) note = `Drafted by ${l.player(taken.id)}`;
    else if (match.draft?.drafterId === room.youId) action = { label: "Draft", run: act({ type: "draftPick", racerId: open }) };
    else action = { label: "Wait for your pick" };
  } else if (open && phase === "secretPick" && !match.yourPick) {
    action = { label: "Lock in", run: act({ type: "secretPick", racerId: open }) };
  } else if (open) {
    const run = runners.find((r) => r.racerId === open);
    if (run?.tripped) note = "Tripped: skips its next turn.";
    else if (run?.usedOnce) note = "Already used its ability this race.";
  }

  let screen: ReactNode;
  switch (phase) {
    case "matchEnd":
      screen = <FinalStandings room={room} l={l} isHost={isHost} send={send} />;
      break;
    case "draft":
      screen = (
        <>
          <DraftBoard room={room} l={l} secondsLeft={secondsLeft} timer={timer} onCard={setOpen} />
          <EventLog log={shown} l={l} />
        </>
      );
      break;
    case "secretPick":
      screen = (
        <>
          <Scoreboard room={room} l={l} />
          <SecretPick room={room} l={l} secondsLeft={secondsLeft} timer={timer} onCard={setOpen} />
          <EventLog log={shown} l={l} />
        </>
      );
      break;
    default:
      screen = (
        <>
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
          <RacerBar match={match} runners={runners} settled={pending.length === 0} l={l} onCard={setOpen} />
          <Track
            match={match}
            runners={runners}
            settled={pending.length === 0}
            l={l}
            onCard={setOpen}
            callout={callout}
            lure={lure}
            send={send}
          />
          <EventLog log={shown} l={l} />
          <YourRacers room={room} l={l} onCard={setOpen} />
        </>
      );
  }

  return (
    <div className="flex flex-col gap-4">
      {screen}
      {open && <RacerDialog key={open} racer={l.racer(open)} note={note} action={action} onClose={() => setOpen(null)} />}
    </div>
  );
}
