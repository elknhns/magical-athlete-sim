import type { ClientMessage, Decision, GameEvent, RoomView } from "@/lib/protocol";
import { dieFace, type Lookup } from "@/lib/names";
import type { Logged, Timer } from "@/lib/useRoom";
import { Button, Card, TimerBar } from "../ui";
import { RacerFace, RacerTag } from "./RacerFace";

type Rolled = Extract<GameEvent, { type: "rolled" }>;

export function TurnPanel({
  room,
  l,
  secondsLeft,
  timer,
  lastRoll,
  finishing,
  send,
}: {
  room: RoomView;
  l: Lookup;
  secondsLeft: number | null;
  timer: Timer | null;
  lastRoll?: Logged;
  /** The race is over but its last moves are still playing. */
  finishing: boolean;
  send: (m: ClientMessage) => void;
}) {
  const match = room.match!;
  const yourTurn = match.activePlayerId === room.youId;
  const racer = match.activeRacerId ? l.racer(match.activeRacerId) : null;
  const roll = lastRoll?.event as Rolled | undefined;
  const decision = match.decision;

  return (
    <Card className="flex items-center gap-4 p-4">
      <div className="flex w-16 shrink-0 flex-col items-center" aria-live="polite">
        {roll ? (
          <>
            <span key={lastRoll?.seq} className="animate-[pop_0.4s_ease-out] text-5xl leading-none">
              {dieFace(roll.value)}
            </span>
            <span className="mt-1 text-center text-[11px] leading-tight text-muted">
              {l.racer(roll.racerId).name} rolled {roll.value}
            </span>
          </>
        ) : (
          <span className="text-5xl leading-none opacity-30">🎲</span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2">
        {finishing ? (
          <p className="font-semibold">🏁 The race is over…</p>
        ) : yourTurn && decision ? (
          <Prompt decision={decision} l={l} send={send} />
        ) : yourTurn ? (
          <>
            <p className="font-semibold">
              Your turn — {racer && <RacerTag racer={racer} />}
            </p>
            {match.activeRacerId === "piper" && (
              <p className="text-sm text-muted">No racer is 1–3 spaces behind you, so there’s no one to lure this turn.</p>
            )}
            <Button onClick={() => send({ type: "roll" })} className="py-3 text-lg">
              {match.activeRacerId === "tortoise" ? "Plod forward" : "Roll the die 🎲"}
            </Button>
          </>
        ) : (
          <p>
            {decision ? "Waiting while " : "Waiting for "}
            <span className="font-semibold">{l.player(match.activePlayerId ?? "")}</span>
            {racer && (
              <>
                {" "}
                {decision ? "decides with" : "with"} <RacerTag racer={racer} />
              </>
            )}
            …
          </p>
        )}
        <TimerBar
          timer={timer}
          secondsLeft={secondsLeft}
          label={decision ? "Declines in" : "Auto-roll in"}
          urgent={yourTurn && secondsLeft !== null && secondsLeft <= 5}
        />
      </div>
    </Card>
  );
}

function Prompt({ decision: d, l, send }: { decision: Decision; l: Lookup; send: (m: ClientMessage) => void }) {
  const decline = (label: string) => (
    <Button variant="secondary" onClick={() => send({ type: "decide", use: false })}>
      {label}
    </Button>
  );
  switch (d.kind) {
    case "lure":
      return (
        <>
          <p className="font-semibold">Lure a racer onto your space?</p>
          <div className="flex flex-wrap gap-2">
            {(d.targets ?? []).map((id) => {
              const t = l.racer(id);
              return (
                <Button key={id} onClick={() => send({ type: "decide", use: true, racerId: id })}>
                  <RacerFace racer={t} className="h-7 w-7 rounded-md border-2 border-[#141414]" />
                  {t.name}
                </Button>
              );
            })}
            {decline("No thanks")}
          </div>
        </>
      );
    case "reroll":
      return (
        <>
          <p className="font-semibold">You rolled {d.roll}. Reroll? You must keep the second roll.</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => send({ type: "decide", use: true })}>Reroll 🎲</Button>
            {decline(`Keep the ${d.roll}`)}
          </div>
        </>
      );
    case "double":
      return (
        <>
          <p className="font-semibold">You rolled {d.roll}. Somersault to move {(d.roll ?? 0) * 2}? Once per race.</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => send({ type: "decide", use: true })}>Move {(d.roll ?? 0) * 2} ☁️</Button>
            {decline(`Save it, move ${d.roll}`)}
          </div>
        </>
      );
  }
}
