import type { ClientMessage, RoomView } from "@/lib/protocol";
import { ordinal, type Lookup } from "@/lib/names";
import type { Timer } from "@/lib/useRoom";
import { Button, Card, TimerBar } from "../ui";
import { RacerFace } from "./RacerFace";

export function RaceResults({
  room,
  l,
  isHost,
  secondsLeft,
  timer,
  send,
}: {
  room: RoomView;
  l: Lookup;
  isHost: boolean;
  secondsLeft: number | null;
  timer: Timer | null;
  send: (m: ClientMessage) => void;
}) {
  const match = room.match!;
  const result = match.results[match.results.length - 1];
  if (!result) return null;

  return (
    <Card className="flex flex-col gap-4 p-4">
      <h3 className="text-center font-display text-2xl text-gold">Race {result.number} results</h3>
      <ol className="flex flex-col gap-1.5">
        {result.placings.map((p) => {
          const r = l.racer(p.racerId);
          return (
            <li key={p.racerId} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2">
              <span className="w-9 font-display text-lg">{p.place ? ordinal(p.place) : "—"}</span>
              <RacerFace racer={r} className="h-10 w-10 shrink-0 rounded-lg border-2 border-[#141414] text-xl" />
              <span className="flex-1">
                <span className="block font-semibold">{r.name}</span>
                <span className="block text-sm text-muted">{l.player(p.playerId)}</span>
              </span>
              <span className={`font-display text-lg ${p.points ? "text-gold" : "text-muted"}`}>+{p.points}</span>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-col items-center gap-1">
        {isHost ? (
          <Button onClick={() => send({ type: "nextRace" })} className="w-full">
            Continue to race {match.race + 1}
          </Button>
        ) : (
          <p className="text-muted">Waiting for the host…</p>
        )}
        <div className="w-full">
          <TimerBar timer={timer} secondsLeft={secondsLeft} label="Next race picks in" />
        </div>
      </div>
    </Card>
  );
}
