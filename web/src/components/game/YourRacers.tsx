import type { RoomView } from "@/lib/protocol";
import type { Lookup } from "@/lib/names";
import { Card } from "../ui";
import { RacerCard } from "./RacerCard";

/** Your drafted racers: who's racing now, who's raced, who's still to come. */
export function YourRacers({ room, l, onCard }: { room: RoomView; l: Lookup; onCard: (racerId: string) => void }) {
  const match = room.match!;
  const me = match.players.find((p) => p.id === room.youId);
  if (!me) return null;
  const racingNow = match.runners.find((r) => r.playerId === room.youId)?.racerId;
  return (
    <Card className="flex flex-col gap-2 p-4">
      <h3 className="font-display text-xl">Your racers</h3>
      <ul className="flex flex-col gap-2">
        {me.racers.map((id) => {
          const r = l.racer(id);
          const status = id === racingNow ? "now" : me.used.includes(id) ? "done" : "later";
          return (
            <li key={id}>
              <RacerCard
                racer={r}
                onClick={() => onCard(id)}
                highlighted={status === "now"}
                dimmed={status === "done"}
                note={status === "now" ? "racing now" : status === "done" ? "already raced" : "still to race"}
              />
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
