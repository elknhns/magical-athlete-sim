import type { RoomView } from "@/lib/protocol";
import type { Lookup } from "@/lib/names";
import { Card } from "../ui";

/** held: points from finishes that haven't been shown yet, kept back so the score doesn't give the race away. */
export function Scoreboard({ room, l, held }: { room: RoomView; l: Lookup; held?: Map<string, number> }) {
  const match = room.match!;
  const online = new Map(room.players.map((p) => [p.id, p.connected]));
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-2xl">
          Race {match.race} <span className="text-muted">of {match.totalRaces}</span>
        </h2>
        <span className="text-xs font-semibold uppercase tracking-widest text-muted">Points</span>
      </div>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {match.players.map((p) => (
          <li
            key={p.id}
            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 ${
              p.id === match.activePlayerId ? "border-accent bg-accent/10" : "border-line"
            }`}
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${online.get(p.id) ? "bg-ok" : "bg-muted/50"}`}
                title={online.get(p.id) ? "Online" : "Offline: the server plays for them"}
              />
              <span className="truncate font-semibold">{l.player(p.id)}</span>
            </span>
            <span className="font-display text-xl text-gold">{p.score - (held?.get(p.id) ?? 0)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
