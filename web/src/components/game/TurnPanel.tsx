import type { ClientMessage, Decision, GameEvent, RoomView } from "@/lib/protocol";
import { dieFace, type Lookup } from "@/lib/names";
import { Button, Card } from "../ui";

type Rolled = Extract<GameEvent, { type: "rolled" }>;

export function TurnPanel({
  room,
  l,
  secondsLeft,
  lastRoll,
  send,
}: {
  room: RoomView;
  l: Lookup;
  secondsLeft: number | null;
  lastRoll?: GameEvent;
  send: (m: ClientMessage) => void;
}) {
  const match = room.match!;
  const yourTurn = match.activePlayerId === room.youId;
  const racer = match.activeRacerId ? l.racer(match.activeRacerId) : null;
  const roll = lastRoll as Rolled | undefined;
  const decision = match.decision;

  return (
    <Card className="flex items-center gap-4 p-4">
      <div className="flex w-16 shrink-0 flex-col items-center" aria-live="polite">
        {roll ? (
          <>
            <span key={`${roll.racerId}-${match.runners.map((r) => r.pos).join()}`} className="animate-[pop_0.4s_ease-out] text-5xl leading-none">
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
        {yourTurn && decision ? (
          <Prompt decision={decision} l={l} send={send} />
        ) : yourTurn ? (
          <>
            <p className="font-semibold">
              Your turn — {racer?.emoji} {racer?.name}
            </p>
            <Button onClick={() => send({ type: "roll" })} className="py-3 text-lg">
              {match.activeRacerId === "tortoise" ? "Plod forward 🐢" : "Roll the die 🎲"}
            </Button>
          </>
        ) : (
          <p>
            {decision ? "Waiting while " : "Waiting for "}
            <span className="font-semibold">{l.player(match.activePlayerId ?? "")}</span>
            {racer && (
              <>
                {" "}
                {decision ? "decides" : "with"} {racer.emoji} {racer.name}
              </>
            )}
            …
          </p>
        )}
        {secondsLeft !== null && (
          <p className={`text-xs ${yourTurn && secondsLeft <= 5 ? "font-semibold text-danger" : "text-muted"}`}>
            {decision ? "Declines automatically" : "Auto-roll"} in {secondsLeft}s
          </p>
        )}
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
          <p className="font-semibold">🐀 Lure a racer onto your space?</p>
          <div className="flex flex-wrap gap-2">
            {(d.targets ?? []).map((id) => {
              const t = l.racer(id);
              return (
                <Button key={id} onClick={() => send({ type: "decide", use: true, racerId: id })}>
                  {t.emoji} {t.name}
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
          <p className="font-semibold">🍀 You rolled {d.roll}. Reroll? You must keep the second roll.</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => send({ type: "decide", use: true })}>Reroll 🎲</Button>
            {decline(`Keep the ${d.roll}`)}
          </div>
        </>
      );
    case "double":
      return (
        <>
          <p className="font-semibold">🐒 You rolled {d.roll}. Somersault to move {(d.roll ?? 0) * 2}? Once per race.</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => send({ type: "decide", use: true })}>Move {(d.roll ?? 0) * 2} ☁️</Button>
            {decline(`Save it, move ${d.roll}`)}
          </div>
        </>
      );
  }
}
