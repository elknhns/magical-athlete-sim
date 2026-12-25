import { boardById } from "@/lib/content";
import type { ClientMessage, RoomView } from "@/lib/protocol";
import { ordinal, type Lookup } from "@/lib/names";
import { seatColor } from "@/lib/seats";
import { Button, Card } from "../ui";
import { Portrait } from "./Portrait";
import { Standings } from "./Standings";

export function FinalStandings({ room, l, send, onCard }: { room: RoomView; l: Lookup; send: (m: ClientMessage) => void; onCard: (racerId: string) => void }) {
  const match = room.match!;
  const winners = match.winners ?? [];
  const youWon = winners.includes(room.youId);
  const shared = winners.length > 1;

  return (
    <>
      <header className="flex flex-col items-center gap-2 pt-2 text-center">
        <svg aria-hidden width="84" height="55" viewBox="0 0 40 26">
          <path d="M3 23L6 5L14 14L20 2L26 14L34 5L37 23Z" fill="#ffd23f" stroke="#141414" strokeWidth="2.4" strokeLinejoin="round" />
        </svg>
        <h1 className="sign-text font-title text-4xl leading-tight">
          {youWon ? (shared ? "You share the crown!" : "You win!") : `${winners.map(l.shortPlayer).join(" & ")} ${shared ? "share the win" : "wins"}!`}
        </h1>
        <ul className="flex gap-2" aria-label="The winner's racers">
          {match.players
            .filter((p) => winners.includes(p.id))
            .flatMap((p) => p.racers.map((id) => ({ id, seat: seatColor(match, p.id).color })))
            .map(({ id, seat }) => (
              <li key={id}>
                <button type="button" onClick={() => onCard(id)} aria-label={l.racer(id).name} className="cursor-pointer">
                  <Portrait racer={l.racer(id)} seat={seat} className={shared ? "size-9" : "size-16"} />
                </button>
              </li>
            ))}
        </ul>
      </header>

      <Card className="px-2.5!">
        <Standings room={room} l={l} caption="Final standings" />
        <p className="px-1.5 pt-2 text-xs font-bold text-muted">Ties are broken by most races won.</p>
      </Card>

      <Card>
        <h2 className="mb-2 font-title text-lg">Race by race</h2>
        <ol className="flex flex-col gap-2 text-[13px] font-extrabold">
          {match.results.map((res) => (
            <li key={res.number} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="w-26">
                {res.number}. {boardById(res.board).name}
              </span>
              {res.placings
                .filter((p) => p.place > 0)
                .map((p) => (
                  <span key={p.racerId} className="flex items-center gap-1.5">
                    {ordinal(p.place)}
                    <Portrait racer={l.racer(p.racerId)} className="size-8" />
                    <span className="sr-only">{l.racer(p.racerId).name},</span>
                    {l.shortPlayer(p.playerId)}
                  </span>
                ))}
            </li>
          ))}
        </ol>
      </Card>

      {room.youId === room.hostId ? (
        <Button onClick={() => send({ type: "backToLobby" })} className="min-h-14 text-lg">
          Back to the lobby for a rematch
        </Button>
      ) : (
        <Card className="text-center font-bold">The host can start a rematch.</Card>
      )}
    </>
  );
}
