"use client";

import { useState, type CSSProperties } from "react";
import { boardById, isOnce } from "@/lib/content";
import { effectAt, isDrag, lossOf, showsCard } from "@/lib/effects";
import type { ClientMessage, RoomView } from "@/lib/protocol";
import type { Lookup } from "@/lib/names";
import { pointsNow } from "@/lib/seats";
import { getClose, saveClose } from "@/lib/session";
import { FINISH_MS, LAUREL_MS, lossAt, type Playback } from "@/lib/usePlayback";
import type { Timer } from "@/lib/useRoom";
import { RulesButton } from "../Rules";
import { SoundButton } from "../Sound";
import { Button, iconButton, Modal } from "../ui";
import { OnceCard } from "./AbilityCard";
import { PrizeIcon, StarIcon } from "./BoardArt";
import { EventLog } from "./EventLog";
import { PointLoss } from "./PointLoss";
import { Portrait } from "./Portrait";
import { PrizeFlight } from "./PrizeFlight";
import { RacerBar } from "./RacerBar";
import { Standings } from "./Standings";
import { Track } from "./Track";
import { TurnSheet } from "./TurnSheet";

/** One race: the board, who is on it, what just happened and what you can do. */
export function RaceScreen({
  room,
  l,
  playback,
  secondsLeft,
  timer,
  send,
  onCard,
}: {
  room: RoomView;
  l: Lookup;
  playback: Playback;
  secondsLeft: number | null;
  timer: Timer | null;
  send: (m: ClientMessage) => void;
  onCard: (racerId: string) => void;
}) {
  const match = room.match!;
  const { shown, pending, runners, now } = playback;
  /** The event whose prize has reached its player. */
  const [arrived, setArrived] = useState(0);
  const [power, setPower] = useState(0.5);
  const [close, setClose] = useState(getClose);
  const [open, setOpen] = useState<"log" | "scores" | null>(null);
  // The server is done, but the last moves are still playing.
  const finishing = pending.some((e) => e.type === "raceEnded");
  const settled = pending.length === 0 && !now;
  const decision = settled ? match.decision : undefined;
  // Whose turn is playing out: the last to roll, or to miss one.
  const turn = shown.findLast((x) => (x.event.type === "rolled" || x.event.type === "skipped") && !x.event.ability)?.event.racerId;
  const moving = settled ? undefined : (turn && match.runners.some((r) => r.racerId === turn) ? turn : match.activeRacerId);
  const choosing = decision?.choose && decision.playerId === room.youId;
  const me = match.players.find((p) => p.id === room.youId);
  const points = pointsNow(match, runners, finishing);
  // A laurel or a place counts once its star, trophy or medal has reached the player.
  const e = now?.event;
  const laurel = e?.type === "tile" && e.tile === "laurel";
  const finish = e?.type === "finished";
  const gainer = laurel || finish ? e.playerId : undefined;
  const flying = gainer !== undefined && arrived !== now!.seq;
  if (flying) points.set(gainer, (points.get(gainer) ?? 0) - (laurel ? 1 : (e!.points ?? 0)));
  // Points that an ability takes go when everyone sees them break off.
  const playerOf = (racerId: string | undefined) => match.runners.find((r) => r.racerId === racerId)?.playerId ?? "";
  const loss = lossOf(e);
  const robbed = playerOf(loss?.racerId);
  const before = (points.get(robbed) ?? 0) + (loss?.points ?? 0);
  if (loss && arrived !== now!.seq) {
    points.set(robbed, before);
    if (loss.to) points.set(playerOf(loss.to), (points.get(playerOf(loss.to)) ?? 0) - loss.points);
  }
  // It stays on their avatars until the next roll.
  const lost = now && shown.findLast((x) => lossOf(x.event) || x.event.type === "rolled" || x.event.type === "skipped");
  const taken = lost && (lost !== now || arrived === lost.seq) ? lossOf(lost.event) : undefined;
  const changes = new Map(taken ? [[playerOf(taken.racerId), -taken.points], ...(taken.to ? [[playerOf(taken.to), taken.points] as const] : [])] : []);
  const score = points.get(room.youId) ?? 0;
  // Don't say what was rolled before the dice have landed.
  const landed = now?.event.type === "rolled" ? shown.filter((x) => x !== now) : shown;
  // The words of the last ability stay up while it plays out.
  const latest = !now ? undefined : shown.findLast((x) => showsCard(x.event) || ["rolled", "skipped", "pickStarted"].includes(x.event.type));
  // But not once Davy Jones drags a racer down: up close they would cover it. Nor once points have been lost, which PointLoss tells.
  const dragged = shown.some((x) => x.seq > (latest?.seq ?? 0) && isDrag(x.event));
  const caption = latest && showsCard(latest.event) && !dragged && (latest === now || !lossOf(latest.event)) ? latest : undefined;
  const kick = now?.event.type === "tile" && now.event.tile === "boot";
  const shake = kick || (now?.event.type === "ability" && effectAt(now.event).shake);
  const thrower = match.runners.find((r) => r.racerId === now?.event.racerId)?.playerId;
  const racers = match.runners.map((r) => r.racerId);
  const racing = match.runners.find((r) => r.playerId === room.youId)?.racerId;

  return (
    <main data-art={boardById(match.board).art} style={loss && ({ "--at": `${lossAt(e!)}ms` } as CSSProperties)} className={`race ${loss ? "losing" : ""} ${shake ? (kick ? "shake kick" : isOnce(now?.event.racerId) ? "shake late" : "shake") : ""}`}>
      <header className="race-head flex items-center justify-between gap-3 px-4 pt-3 pb-1">
        <div className="sign-text">
          <h1 className="font-title text-2xl leading-none">{boardById(match.board).name}</h1>
          <p className="mt-1.5 font-title text-sm leading-none">
            Race {match.race} of {match.totalRaces}
            {!room.youId && (
              <span className="max-[759px]:mt-1 max-[759px]:block">
                <span className="max-[759px]:hidden"> · </span>{room.simulation ? "simulation" : "watching"}
              </span>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className={`${iconButton} ${close ? "bg-[#9be3c2]" : "bg-white"}`}
            aria-label="Follow the racers up close"
            aria-pressed={close}
            onClick={() => {
              setClose(!close);
              saveClose(!close);
            }}
          >
            <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round">
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d={close ? "M15.5 15.5L21 21M8 10.5h5" : "M15.5 15.5L21 21M8 10.5h5M10.5 8v5"} />
            </svg>
          </button>
          <SoundButton />
          {/* On a phone there is only room for it in the event log. */}
          <RulesButton racing={racers} className="max-[759px]:hidden" />
          <button type="button" className={`${iconButton} bg-white`} aria-label="Event log" onClick={() => setOpen("log")}>
            <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round">
              <path d="M5 6h14M5 12h14M5 18h9" />
            </svg>
          </button>
          <button type="button" className={`${iconButton} bg-gold`} aria-label={me ? `Scores: you have ${score}` : "Scores"} onClick={() => setOpen("scores")}>
            {me ? score : <PrizeIcon place={1} className="size-7" />}
          </button>
        </div>
      </header>

      <Track
        match={match}
        playback={playback}
        settled={settled}
        caption={caption}
        power={thrower === room.youId && !now?.event.auto ? power : 0.5}
        close={close}
        l={l}
        onCard={onCard}
        decision={decision}
        onChoose={choosing ? (racerId) => send({ type: "decide", use: true, racerId }) : undefined}
      >
        {loss && <PointLoss key={now!.seq} event={e!} owner={robbed} before={before} mine={robbed === room.youId} l={l} onLand={() => setArrived(now!.seq)} />}
      </Track>

      <div className="race-side">
        <RacerBar match={match} runners={runners} points={points} changes={changes} winning={finish && flying ? e.racerId : undefined} settled={settled} l={l} onCard={onCard} />
        <EventLog log={landed} match={match} l={l} limit={40} className="race-log px-4 py-2 min-[760px]:p-0" />
        <TurnSheet
          room={room}
          l={l}
          secondsLeft={secondsLeft}
          timer={timer}
          lastRoll={landed.findLast((x) => x.event.type === "rolled" && !x.event.ability)}
          moving={moving}
          onThrow={setPower}
          send={send}
        />
      </div>

      {laurel && (
        <PrizeFlight key={now!.seq} from="[data-star]" to={`[data-points="${gainer}"]`} time={LAUREL_MS} lands={0.88} onLand={() => setArrived(now!.seq)}>
          <StarIcon className="size-full" />
        </PrizeFlight>
      )}
      {finish && (
        <PrizeFlight key={now!.seq} from="[data-won]" to={`[data-prize="${gainer}"]`} time={FINISH_MS} lands={0.68} onLand={() => setArrived(now!.seq)}>
          <PrizeIcon place={e.place ?? 1} className="size-full" />
        </PrizeFlight>
      )}
      <OnceCard playing={now} l={l} />

      {open && (
        <Modal label={open === "log" ? "Event log" : "Scores"} onClose={() => setOpen(null)} className="w-[min(420px,92vw)] overflow-visible">
          <div className="panel flex max-h-[80svh] flex-col gap-4 overflow-y-auto p-4">
            {open === "log" ? (
              <>
                <div className="flex items-center justify-between">
                  <h2 className="font-title text-xl">What happened</h2>
                  <RulesButton racing={racers} className="min-[760px]:hidden" />
                </div>
                <EventLog log={shown} match={match} l={l} limit={40} />
              </>
            ) : (
              <>
                <Standings room={room} l={l} caption="Match so far" hideLast={finishing} />
                {me && <div>
                  <h2 className="mb-2 px-1.5 font-title text-lg">Your racers</h2>
                  <ul className="grid grid-cols-4 gap-2 text-center text-[11px] font-extrabold">
                    {me.racers.map((id) => (
                      <li key={id}>
                        <button type="button" onClick={() => { setOpen(null); onCard(id); }} className={`w-full cursor-pointer ${me.used.includes(id) && id !== racing ? "opacity-50" : ""}`}>
                          <Portrait racer={l.racer(id)} className="mx-auto mb-1 size-14" />
                          {l.racer(id).name}
                          <span className="block text-muted">{id === racing ? "racing now" : me.used.includes(id) ? "has raced" : "still to race"}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>}
              </>
            )}
            <Button variant="secondary" onClick={() => setOpen(null)}>
              Close
            </Button>
          </div>
        </Modal>
      )}
    </main>
  );
}
