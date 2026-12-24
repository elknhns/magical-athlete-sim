import type { RoomView } from "@/lib/protocol";
import type { Lookup } from "@/lib/names";
import type { Timer } from "@/lib/useRoom";
import { Card, TimerBar } from "../ui";
import { PlayingCard } from "./PlayingCard";
import { RacerCard } from "./RacerCard";
import { RacerTag } from "./RacerFace";

export function SecretPick({
  room,
  l,
  secondsLeft,
  timer,
  onCard,
}: {
  room: RoomView;
  l: Lookup;
  secondsLeft: number | null;
  timer: Timer | null;
  onCard: (racerId: string) => void;
}) {
  const match = room.match!;
  const picked = new Set(match.picked ?? []);
  const me = match.players.find((p) => p.id === room.youId);
  const available = me ? me.racers.filter((id) => !me.used.includes(id)) : [];
  const locked = match.yourPick;
  const waitingFor = match.players.filter((p) => !picked.has(p.id));

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-2 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-2xl">
            Secret pick <span className="text-muted">for race {match.race}</span>
          </h2>
        </div>
        <TimerBar timer={timer} secondsLeft={secondsLeft} label="Time left:" urgent={!locked && secondsLeft !== null && secondsLeft <= 10} />
        <p className="text-muted">
          Everyone secretly chooses one of their racers. Picks are revealed together when the last player locks in.
        </p>
        <ul className="flex flex-wrap gap-2">
          {match.players.map((p) => (
            <li
              key={p.id}
              className={`rounded-full border px-3 py-1 text-sm ${
                picked.has(p.id) ? "border-ok/50 text-ok" : "border-line text-muted"
              }`}
            >
              {picked.has(p.id) ? "✓" : "…"} {l.player(p.id)}
            </li>
          ))}
        </ul>
      </Card>

      <Card className="flex flex-col gap-2 p-4">
        {locked ? (
          <>
            <h3 className="font-display text-xl">Locked in 🤫</h3>
            <div className="mx-auto w-full max-w-[260px]">
              <PlayingCard racer={l.racer(locked)} />
            </div>
            <p className="text-sm text-muted">
              Waiting for {waitingFor.map((p) => l.player(p.id)).join(", ")}…
              {secondsLeft !== null && ` The server picks for them in ${secondsLeft}s.`}
            </p>
          </>
        ) : (
          <>
            <h3 className="font-display text-xl">Choose your racer</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {available.map((id) => (
                <RacerCard key={id} racer={l.racer(id)} onClick={() => onCard(id)} />
              ))}
            </div>
            {secondsLeft !== null && (
              <p className="text-xs text-muted">If you don’t choose in {secondsLeft}s, one is picked at random.</p>
            )}
          </>
        )}
      </Card>

      <Card className="flex flex-col gap-2 p-4">
        <h3 className="font-display text-xl">What they have left</h3>
        <ul className="flex flex-col gap-1.5 text-sm">
          {match.players
            .filter((p) => p.id !== room.youId)
            .map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-semibold">{l.player(p.id)}:</span>
                {p.racers
                  .filter((id) => !p.used.includes(id))
                  .map((id) => <RacerTag key={id} racer={l.racer(id)} />)}
              </li>
            ))}
        </ul>
      </Card>
    </div>
  );
}
