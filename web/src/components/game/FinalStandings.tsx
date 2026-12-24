import type { ClientMessage, RoomView } from "@/lib/protocol";
import { ordinal, type Lookup } from "@/lib/names";
import { Button, Card } from "../ui";
import { RacerFace } from "./RacerFace";

export function FinalStandings({
  room,
  l,
  isHost,
  send,
}: {
  room: RoomView;
  l: Lookup;
  isHost: boolean;
  send: (m: ClientMessage) => void;
}) {
  const match = room.match!;
  const winners = new Set(match.winners ?? []);
  const standings = [...match.players].sort((a, b) => b.score - a.score || b.firsts - a.firsts);
  const youWon = winners.has(room.youId);

  // Rank shares a number on a full tie (same score and same race wins).
  const ranked = standings.map((p) => ({
    ...p,
    rank: 1 + standings.findIndex((q) => q.score === p.score && q.firsts === p.firsts),
  }));

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col items-center gap-2 text-center">
        <p className="text-5xl">👑</p>
        <h2 className="font-display text-3xl text-gold">
          {youWon
            ? winners.size > 1
              ? "You share the crown!"
              : "You win!"
            : `${[...winners].map(l.player).join(" & ")} ${winners.size > 1 ? "share the win" : "wins"}!`}
        </h2>
      </Card>

      <Card className="flex flex-col gap-2 p-4">
        <h3 className="font-display text-xl">Final standings</h3>
        <ol className="flex flex-col gap-1.5">
          {ranked.map((p) => (
            <li
              key={p.id}
              className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
                winners.has(p.id) ? "border-gold bg-gold/10" : "border-line"
              }`}
            >
              <span className="w-9 font-display text-lg">{ordinal(p.rank)}</span>
              <span className="flex-1 font-semibold">{l.player(p.id)}</span>
              <span className="text-xs text-muted">
                {p.firsts} {p.firsts === 1 ? "win" : "wins"}
              </span>
              <span className="w-8 text-right font-display text-xl text-gold">{p.score}</span>
            </li>
          ))}
        </ol>
        <p className="text-xs text-muted">Ties are broken by most races won.</p>
      </Card>

      <Card className="flex flex-col gap-2 p-4">
        <h3 className="font-display text-xl">Race by race</h3>
        <ul className="flex flex-col gap-1 text-sm">
          {match.results.map((res) => (
            <li key={res.number} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-semibold">Race {res.number}:</span>
              {res.placings
                .filter((p) => p.place > 0)
                .map((p) => (
                  <span key={p.racerId} className="flex items-center gap-1" title={l.racer(p.racerId).name}>
                    {ordinal(p.place)}
                    <RacerFace racer={l.racer(p.racerId)} className="h-6 w-6 rounded-md border-[1.5px] border-[#141414]" />
                    <span className="sr-only">{l.racer(p.racerId).name}</span> {l.player(p.playerId)}
                  </span>
                ))}
            </li>
          ))}
        </ul>
      </Card>

      {isHost ? (
        <Button onClick={() => send({ type: "backToLobby" })} className="py-3 text-lg">
          Back to lobby for a rematch
        </Button>
      ) : (
        <p className="text-center text-muted">The host can start a rematch.</p>
      )}
    </div>
  );
}
