import type { ClientMessage, GameEvent, RoomView } from "@/lib/protocol";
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
        {yourTurn ? (
          <>
            <p className="font-semibold">
              Your turn — {racer?.emoji} {racer?.name}
            </p>
            <Button onClick={() => send({ type: "roll" })} className="py-3 text-lg">
              Roll the die 🎲
            </Button>
            {secondsLeft !== null && (
              <p className={`text-xs ${secondsLeft <= 5 ? "font-semibold text-danger" : "text-muted"}`}>
                Auto-roll in {secondsLeft}s
              </p>
            )}
          </>
        ) : (
          <>
            <p>
              Waiting for <span className="font-semibold">{l.player(match.activePlayerId ?? "")}</span>
              {racer && (
                <>
                  {" "}
                  with {racer.emoji} {racer.name}
                </>
              )}
              …
            </p>
            {secondsLeft !== null && <p className="text-xs text-muted">Auto-roll in {secondsLeft}s</p>}
          </>
        )}
      </div>
    </Card>
  );
}
