import { boardById, sizeOf } from "@/lib/content";
import type { ClientMessage, Placing, RoomView, Settings } from "@/lib/protocol";
import { ordinal, type Lookup } from "@/lib/names";
import { seatColor } from "@/lib/seats";
import type { Timer } from "@/lib/useRoom";
import { Button, Card, TimerBar } from "../ui";
import { Portrait } from "./Portrait";
import { Prizes } from "./Prizes";
import { Standings } from "./Standings";

/** The board of a race that hasn't started, if it's known. */
function nextBoard(s: Settings, race: number): string {
  if (s.boardMode === "random") return "a board drawn at random";
  const b = boardById(s.boards[s.boardMode === "rotate" ? (race - 1) % s.boards.length : 0]);
  return `${b.name}: ${sizeOf(b)}`;
}

function Step({ room, l, placing, height }: { room: RoomView; l: Lookup; placing: Placing; height: string }) {
  const first = placing.place === 1;
  return (
    <li className={`flex flex-col items-center gap-1 ${first ? "order-2 w-28" : "w-26"}`}>
      {first && (
        <svg aria-hidden width="40" height="26" viewBox="0 0 40 26">
          <path d="M3 23L6 5L14 14L20 2L26 14L34 5L37 23Z" fill="#ffd23f" stroke="#141414" strokeWidth="3" strokeLinejoin="round" />
        </svg>
      )}
      <Portrait racer={l.racer(placing.racerId)} seat={seatColor(room.match!, placing.playerId).color} className={first ? "size-20" : "size-17"} />
      <div className={`flex w-full flex-col items-center justify-center rounded-t-xl border-[3px] border-ink ${height} ${first ? "bg-gold" : "bg-[#d9ccf2]"}`}>
        <b className={`font-title leading-tight font-normal ${first ? "text-3xl" : "text-2xl"}`}>{ordinal(placing.place)}</b>
        <span className="text-xs font-extrabold">
          +{placing.points} · {l.shortPlayer(placing.playerId)}
        </span>
      </div>
    </li>
  );
}

export function RaceResults({
  room,
  l,
  secondsLeft,
  timer,
  send,
}: {
  room: RoomView;
  l: Lookup;
  secondsLeft: number | null;
  timer: Timer | null;
  send: (m: ClientMessage) => void;
}) {
  const match = room.match!;
  const result = match.results.at(-1);
  if (!result) return null;
  const podium = result.placings.filter((p) => p.place > 0);
  const others = result.placings.filter((p) => p.place === 0);
  // Points for something else than a place: laurels, and what abilities earned or stole.
  const extras = result.placings.flatMap((p) => ((p.laurels ?? 0) + (p.coins ?? 0) ? [{ ...p, extra: (p.laurels ?? 0) + (p.coins ?? 0) }] : []));

  return (
    <>
      <header className="text-center">
        <p className="inline-block rounded-full border-2 border-ink bg-white px-3 py-0.5 text-[13px] font-extrabold">
          Race {result.number} of {match.totalRaces} · {boardById(result.board).name}
        </p>
        <h1 className="sign-text mt-2 font-title text-4xl leading-tight">{podium[0] ? `${l.racer(podium[0].racerId).name} wins!` : "Nobody finished!"}</h1>
      </header>

      <div>
        <ol className="flex items-end justify-center gap-3.5" aria-label="Podium">
          {podium.map((p) => (
            <Step key={p.racerId} room={room} l={l} placing={p} height={p.place === 1 ? "h-25" : "h-18"} />
          ))}
        </ol>
        {others.length > 0 && (
          <Card className="px-3! py-2!">
            <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1.5">
              {others.map((p) => (
                <li key={p.racerId} className="flex items-center gap-1.5 text-xs font-extrabold">
                  <Portrait racer={l.racer(p.racerId)} className="size-8" />
                  {l.shortPlayer(p.playerId)}
                  {p.out && <span className="chip bg-[#d5dbe6]">Out</span>}
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      {extras.length > 0 && (
        <Card>
          <h2 className="mb-1.5 font-title text-lg">Extra points this race</h2>
          <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm font-bold">
            {extras.map((p) => (
              <li key={p.racerId} className="flex items-center gap-1.5">
                <Portrait racer={l.racer(p.racerId)} className="size-8" />
                {l.player(p.playerId)} <b>{p.extra > 0 ? `+${p.extra}` : `−${-p.extra}`}</b>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="px-2.5!">
        <Standings room={room} l={l} caption="Match standings" />
      </Card>

      <Card className="mt-auto flex flex-col gap-2.5">
        <p className="text-center text-[13px] font-extrabold">Next is race {match.race + 1} on {nextBoard(room.settings, match.race + 1)}</p>
        <Prizes match={match} race={match.race + 1} className="justify-center" />
        {room.youId === room.hostId ? (
          <Button onClick={() => send({ type: "nextRace" })} className="min-h-14 text-lg">
            On to race {match.race + 1}
          </Button>
        ) : null}
        <TimerBar timer={timer} secondsLeft={secondsLeft} label={`then race ${match.race + 1}`} />
      </Card>
    </>
  );
}
