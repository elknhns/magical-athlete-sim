import { useLayoutEffect, useMemo, useRef, type CSSProperties } from "react";
import { layoutBoard } from "@/lib/board";
import { boardById } from "@/lib/content";
import { ordinal, type Lookup } from "@/lib/names";
import type { ClientMessage, MatchView, Placing, RaceResult, RoomView } from "@/lib/protocol";
import { seatColor } from "@/lib/seats";
import { countedAt, useCeremony, type StepShow } from "@/lib/useCeremony";
import { Questions } from "../Questions";
import { Rerun } from "../Simulate";
import { Button, Card } from "../ui";
import { BoardArt } from "./BoardArt";
import { Portrait } from "./Portrait";
import { RacerFace } from "./RacerFace";

/** The colour of a step and how high it is, by place. */
const STEPS = [
  { tone: "bg-gold", height: "h-37" },
  { tone: "bg-[#d9ccf2]", height: "h-30" },
  { tone: "bg-[#ffb07a]", height: "h-26" },
];

const CONFETTI = ["#ffd23f", "#ff7fb6", "#5ab0f0", "#3fc6a8", "#7c3aed", "#ff6a2b"];

interface Finisher {
  id: string;
  place: number;
  score: number;
  /** Their racers, the one that earned the most points first. */
  racers: string[];
}

const earned = (p: Placing) => p.points + (p.laurels ?? 0) + (p.coins ?? 0);

/** Everyone by their points. Who has as many shares the place, and the next one is left out: 1st, 1st, 3rd. */
export function finishers(match: MatchView): Finisher[] {
  const points = new Map(match.results.flatMap((r) => r.placings.map((p) => [p.racerId, earned(p)])));
  return match.players
    .map((p) => ({
      id: p.id,
      place: 1 + match.players.filter((x) => x.score > p.score).length,
      score: p.score,
      racers: [...p.racers].sort((a, b) => (points.get(b) ?? 0) - (points.get(a) ?? 0)),
    }))
    .sort((a, b) => a.place - b.place);
}

const pointsOf = (n: number) => `${n} ${n === 1 ? "pt" : "pts"}`;

/** The end of the match: the podium fills up from 3rd to 1st, and then the camera backs away to show everything. */
export function FinalStandings({ room, l, send, onCard }: { room: RoomView; l: Lookup; send: (m: ClientMessage) => void; onCard: (racerId: string) => void }) {
  const match = room.match!;
  const winners = match.winners ?? [];
  const youWon = winners.includes(room.youId);
  const shared = winners.length > 1;
  const all = finishers(match);
  const podium = all.filter((f) => f.place <= 3);
  const rest = all.filter((f) => f.place > 3);
  const { done, skip, focus, stepOf } = useCeremony(podium);
  const stage = useCamera(focus);
  // Not there at all until the ceremony is over, so that nothing gives the winner away.
  const later = `transition-opacity duration-700 ${done ? "" : "invisible opacity-0"}`;

  return (
    <div className={`finale flex flex-1 flex-col items-center gap-3 ${done ? "" : "ceremony"}`}>
      <div aria-hidden className={`spotlight ${done ? "opacity-0" : ""}`} />
      {stepOf(1).state === "shown" && <Confetti />}
      <p role="status" className="sr-only">
        {podium
          .filter((f) => !done && stepOf(f.place).state === "shown")
          .map((f) => `${ordinal(f.place)}: ${l.shortPlayer(f.id)}, ${pointsOf(f.score)}.`)
          .join(" ")}
      </p>
      {/* On a phone it starts below the buttons in the corner. */}
      <h1 className={`sign-text pt-12 text-center font-title text-4xl leading-tight sm:px-28 sm:pt-0 sm:text-5xl ${later}`}>
        {youWon ? (shared ? "You share the crown!" : "You win!") : `${winners.map(l.shortPlayer).join(" & ")} ${shared ? "share the win" : "wins"}!`}
      </h1>

      <div className="flex w-full max-w-lg flex-col">
        {/* Read from 1st down, but the winner stands in the middle, with 2nd on the left. */}
        <ol ref={stage} className="podium relative flex items-end justify-center gap-2 px-1" aria-label="Podium">
          {podium.map((f, i) => (
            <Step key={f.id} match={match} l={l} finisher={f} order={i % 2 ? -i : i} show={stepOf(f.place)} onCard={onCard} />
          ))}
        </ol>
        {rest.length === 0 ? (
          <div className={`panel h-5 ${later}`} />
        ) : (
          <ol className={`panel relative flex justify-around gap-3 px-3 py-1.5 ${later}`} aria-label="The others">
            {rest.map((f) => (
              <li key={f.id} className="flex min-w-0 items-center gap-1.5 font-extrabold">
                <span className="sr-only">{ordinal(f.place)}:</span>
                <span aria-hidden className="font-title text-lg font-normal">
                  {f.place}
                </span>
                <Portrait racer={l.racer(f.racers[0])} seat={seatColor(match, f.id).color} className="size-8" />
                <span className="truncate">{l.shortPlayer(f.id)}</span>
                <span className="shrink-0 text-sm">{pointsOf(f.score)}</span>
              </li>
            ))}
          </ol>
        )}
      </div>

      <h2 className={`sign-text mt-1 font-title text-2xl ${later}`}>The {match.results.length} races</h2>
      <ol className={`grid w-full grid-cols-2 gap-3 lg:grid-cols-4 ${later}`} aria-label="Race by race">
        {match.results.map((r) => (
          <TrackCard key={r.number} result={r} match={match} l={l} />
        ))}
      </ol>

      {room.simulation ? (
        <Rerun room={room} className={`mt-1 w-full max-w-xl ${later}`} />
      ) : room.youId === room.hostId ? (
        <Button onClick={() => send({ type: "backToLobby" })} className={`mt-1 min-h-14 w-full max-w-xl text-lg ${done ? "" : "invisible"}`}>
          Back to the lobby for a rematch
        </Button>
      ) : (
        <Card className={`mt-1 w-full max-w-xl text-center font-bold ${later}`}>The host can start a rematch.</Card>
      )}
      {done && !room.simulation && room.youId && <Questions className="w-full max-w-xl" />}
      {!done && (
        <Button variant="secondary" onClick={skip} className="fixed! bottom-5 z-20 px-6">
          Skip
        </Button>
      )}
    </div>
  );
}

/** Moves the podium so that the steps of one place fill the screen, or back to where it belongs. */
function useCamera(place: number | undefined) {
  const stage = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => {
    const el = stage.current!;
    const steps = [...el.children].filter((s): s is HTMLElement => s instanceof HTMLElement && s.dataset.place === String(place));
    if (steps.length === 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.transform = "";
      return;
    }
    // Where things are without the zoom.
    const home = el.parentElement!.getBoundingClientRect();
    const left = Math.min(...steps.map((s) => s.offsetLeft));
    const right = Math.max(...steps.map((s) => s.offsetLeft + s.offsetWidth));
    const [step] = steps;
    const [w, h] = [document.documentElement.clientWidth, window.innerHeight];
    const zoom = Math.min(2.2, (0.9 * w) / (right - left), (0.62 * h) / step.offsetHeight);
    const x = w / 2 - home.left - (zoom * (left + right)) / 2;
    const y = h * 0.5 - (home.top + window.scrollY) - zoom * (step.offsetTop + step.offsetHeight / 2);
    el.style.transform = `translate(${x}px, ${y}px) scale(${zoom})`;
  }, [place]);
  return stage;
}

function Step({ match, l, finisher, order, show, onCard }: { match: MatchView; l: Lookup; finisher: Finisher; order: number; show: StepShow; onCard: (racerId: string) => void }) {
  const { id, place, score, racers } = finisher;
  const [star, ...others] = racers;
  const { color, ink } = seatColor(match, id);
  const { tone, height } = STEPS[place - 1];
  const shown = show.state === "shown";
  return (
    // It goes up with its points.
    <li
      data-place={place}
      className={`podium-step flex min-w-0 flex-1 flex-col items-center ${place === 1 ? "max-w-36" : "max-w-30"} ${show.state === "waiting" ? "invisible opacity-0" : ""}`}
      style={{ order, transform: `translateY(${(1 - show.share) * 64}px)` }}
    >
      {place === 1 && (
        <svg aria-hidden width="54" height="35" viewBox="0 0 40 26" className={`mb-2 ${shown ? "animate-[pop-in_0.4s_0.15s_ease-out_backwards]" : "invisible"}`}>
          <path d="M3 23L6 5L14 14L20 2L26 14L34 5L37 23Z" fill="#ffd23f" stroke="#141414" strokeWidth="2.6" strokeLinejoin="round" />
        </svg>
      )}
      {!shown && (
        <span aria-hidden className="flex aspect-square w-[calc(100%-14px)] items-center justify-center rounded-[20px] bg-[#3b2a66] font-title text-5xl text-white/80" style={{ boxShadow: "0 0 0 4px #6b5a96, 0 0 0 7px #141414" }}>
          ?
        </span>
      )}
      <button
        type="button"
        hidden={!shown}
        onClick={() => onCard(star)}
        aria-label={l.racer(star).name}
        className="aspect-square w-[calc(100%-14px)] animate-[pop-in_0.45s_ease-out] cursor-pointer overflow-hidden rounded-[20px]"
        style={{ boxShadow: `0 0 0 4px ${color}, 0 0 0 7px #141414` }}
      >
        <RacerFace racer={l.racer(star)} whole className="size-full object-[50%_40%]" />
      </button>
      <span className={`z-1 -my-2 max-w-full truncate rounded-xl border-[3px] border-ink px-[min(12px,8%)] font-title text-[17px] leading-snug ${shown ? "animate-[pop-in_0.45s_ease-out]" : "invisible"}`} style={{ background: color, color: ink }}>
        {shown ? l.shortPlayer(id) : "?"}
      </span>
      <div className={`flex w-full flex-col items-center justify-center gap-0.5 rounded-t-xl border-[3px] border-b-0 border-ink pt-2 ${height} ${tone}`}>
        <b className="font-title text-3xl leading-none font-normal">{ordinal(place)}</b>
        <span className={`font-black tabular-nums ${shown ? "text-sm" : "font-title text-lg leading-5 font-normal"}`}>{pointsOf(countedAt(score, show.share))}</span>
        <span className={`mt-1 flex w-full justify-center gap-0.5 px-0.5 ${shown ? "" : "invisible"}`}>
          {others.map((r) => (
            <button key={r} type="button" onClick={() => onCard(r)} aria-label={l.racer(r).name} className="aspect-square w-7 min-w-0 cursor-pointer overflow-hidden rounded-[25%] border-2 border-ink">
              <RacerFace racer={l.racer(r)} className="size-full" />
            </button>
          ))}
        </span>
      </div>
    </li>
  );
}

/** One race: the track it was on, and its own small podium. */
function TrackCard({ result, match, l }: { result: RaceResult; match: MatchView; l: Lookup }) {
  const board = boardById(result.board);
  const layout = useMemo(() => layoutBoard(board, false), [board]);
  const placed = result.placings.filter((p) => p.place > 0).sort((a, b) => a.place - b.place);
  return (
    <li data-art={board.art} className="track-card relative flex min-w-0 flex-col items-center gap-2 overflow-hidden rounded-[18px] border-[3px] border-ink px-1.5 pt-2">
      <span className="absolute -top-[3px] -left-[3px] rounded-tl-[18px] rounded-br-xl bg-ink px-2.5 py-1.5 font-title leading-none text-white">
        <span className="sr-only">Race </span>
        {result.number}
      </span>
      <h3 className="ml-6 rounded-full border-[2.5px] border-ink bg-white px-2 font-title text-[13px] leading-snug whitespace-nowrap sm:text-base">{board.name}</h3>
      <BoardArt board={board} layout={layout} className="h-32 w-full px-1" />
      {placed.length > 0 ? (
        <ol className="mt-auto flex items-end gap-1.5">
          {placed.map((p) => (
            <li key={p.racerId} className={`flex w-17 flex-col items-center ${p.place === 1 ? "order-2" : ""}`}>
              <Portrait racer={l.racer(p.racerId)} seat={seatColor(match, p.playerId).color} className="size-11" />
              <span className="sr-only">{l.racer(p.racerId).name},</span>
              <span className={`flex w-full items-center justify-center gap-1 rounded-t-lg border-[2.5px] border-b-0 border-ink ${p.place === 1 ? "h-11 bg-gold" : "h-7 bg-[#d9ccf2]"}`}>
                <b className="font-title leading-none font-normal">{ordinal(p.place)}</b>
                <span className="text-xs font-black">+{p.points}</span>
              </span>
              <span className="w-full truncate border-[2.5px] border-b-0 border-ink bg-white px-0.5 text-center text-xs font-black">{l.shortPlayer(p.playerId)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-auto mb-3 rounded-full border-2 border-ink bg-white px-2.5 text-xs font-extrabold">Nobody finished</p>
      )}
    </li>
  );
}

function Confetti() {
  return (
    <div aria-hidden className="confetti">
      {Array.from({ length: 40 }, (_, i) => (
        <span
          key={i}
          style={
            {
              left: `${(i * 37 + 3) % 100}%`,
              top: `${(i * 53 + 4) % 90}%`,
              rotate: `${i * 47}deg`,
              background: CONFETTI[i % CONFETTI.length],
              animationDuration: `${5 + (i % 5)}s`,
              animationDelay: `${-(i % 9)}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
