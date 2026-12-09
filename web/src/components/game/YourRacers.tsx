import type { RoomView } from "@/lib/protocol";
import type { Lookup } from "@/lib/names";
import { Card } from "../ui";

/** Your drafted racers: who's racing now, who's raced, who's still to come. */
export function YourRacers({ room, l }: { room: RoomView; l: Lookup }) {
  const match = room.match!;
  const me = match.players.find((p) => p.id === room.youId);
  if (!me) return null;
  const racingNow = match.runners.find((r) => r.playerId === room.youId)?.racerId;
  return (
    <Card className="flex flex-col gap-2 p-4">
      <div className="flex items-baseline justify-between">
        <h3 className="font-display text-xl">Your racers</h3>
        <span className="text-xs text-muted">Abilities switch on in a later update</span>
      </div>
      <ul className="flex flex-col gap-2">
        {me.racers.map((id) => {
          const r = l.racer(id);
          const status = id === racingNow ? "now" : me.used.includes(id) ? "done" : "later";
          return (
            <li
              key={id}
              className={`flex gap-3 rounded-xl border px-3 py-2 ${
                status === "now" ? "border-accent bg-accent/10" : "border-line"
              } ${status === "done" ? "opacity-50" : ""}`}
            >
              <span className="text-2xl">{r.emoji}</span>
              <div className="flex-1">
                <p className="font-semibold">
                  {r.name}{" "}
                  <span className="text-xs font-normal text-muted">
                    {status === "now" ? "racing now" : status === "done" ? "already raced" : "still to race"}
                  </span>
                </p>
                <p className="text-xs text-muted">{r.ability}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
