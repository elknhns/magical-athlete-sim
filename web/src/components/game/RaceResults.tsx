import { useState } from "react";
import { boardById, sizeOf } from "@/lib/content";
import type { ClientMessage, Placing, RoomView, Settings } from "@/lib/protocol";
import { ordinal, type Lookup } from "@/lib/names";
import { seatColor } from "@/lib/seats";
import type { Timer } from "@/lib/useRoom";
import { Button, Card, TimerBar } from "../ui";
import { Leaderboard } from "./Leaderboard";
import { Portrait } from "./Portrait";
import { Prizes } from "./Prizes";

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
  const [shown, setShown] = useState(false);
  const match = room.match!;
  const result = match.results.at(-1);
  if (!result) return null;
  const podium = result.placings.filter((p) => p.place > 0);
  const you = room.players.find((p) => p.id === room.youId);
  const waiting = room.players.filter((p) => !p.ready && p.id !== room.youId).map((p) => p.name);
  const waitingFor = waiting.length > 0 && `Waiting for ${new Intl.ListFormat("en").format(waiting)}`;

  return (
    <>
      <header className="text-center">
        {/* Beside the buttons in the corner. */}
        <p className="mt-2 mb-3 block w-fit rounded-full border-2 border-ink bg-white px-3 py-0.5 text-[13px] font-extrabold">
          Race {result.number} of {match.totalRaces} · {boardById(result.board).name}
        </p>
        <h1 className="sign-text font-title text-4xl leading-tight">{podium[0] ? `${l.racer(podium[0].racerId).name} wins!` : "Nobody finished!"}</h1>
      </header>

      {podium.length > 0 && (
        // Folds away in the end, to leave room for everyone's row and the button. The rows say it all too.
        <div className={`grid transition-[grid-template-rows,opacity,margin] duration-500 ${shown ? "-mb-4 grid-rows-[0fr] opacity-0" : "grid-rows-[1fr]"}`}>
          <ol className="flex min-h-0 items-end justify-center gap-3.5 overflow-hidden pt-1" aria-label="Podium">
            {podium.map((p) => (
              <Step key={p.racerId} room={room} l={l} placing={p} height={p.place === 1 ? "h-25" : "h-18"} />
            ))}
          </ol>
        </div>
      )}

      <Card className="px-2.5! pb-1.5!">
        <h2 className="mb-2 px-1 font-title text-lg">Leaderboard</h2>
        <Leaderboard room={room} l={l} result={result} onDone={() => setShown(true)} />
      </Card>

      {/* It has its place from the start, so that nothing jumps when it shows. */}
      <Card className={`sticky bottom-3 z-10 mt-auto flex flex-col gap-2.5 ${shown ? "animate-[pop-in_0.3s_ease-out]" : "invisible"}`}>
        <p className="text-center text-[13px] font-extrabold">Next is race {match.race + 1} on {nextBoard(room.settings, match.race + 1)}</p>
        <Prizes match={match} race={match.race + 1} className="justify-center" />
        {you ? (
          <Button onClick={() => send({ type: "ready", ready: true })} disabled={you.ready} className={`min-h-14 text-lg ${you.ready ? "bg-[#9be3c2]! text-ink!" : ""}`}>
            {you.ready ? waitingFor || "Here we go!" : `Ready for race ${match.race + 1}`}
          </Button>
        ) : (
          <p className="text-center text-sm font-bold">{waitingFor || "Here we go!"}</p>
        )}
        <TimerBar timer={timer} secondsLeft={secondsLeft} label={`then race ${match.race + 1}`} />
      </Card>
    </>
  );
}
