import { useEffect, useEffectEvent, type CSSProperties } from "react";
import { lossOf } from "@/lib/effects";
import type { Lookup } from "@/lib/names";
import type { GameEvent } from "@/lib/protocol";
import { lossAt } from "@/lib/usePlayback";
import { Portrait } from "./Portrait";

/** When the points break off, in ms after the plaque comes up. As in globals.css. */
const BREAKS = 700;

/** The star that stands for points, as on the avatars. */
const Star = () => (
  <svg viewBox="-12 -12.5 24 24" className="block size-full">
    <path d="M0 -11L3.2 -4.4L10.5 -3.4L5.2 1.7L6.5 8.9L0 5.5L-6.5 8.9L-5.2 1.7L-10.5 -3.4L-3.2 -4.4Z" fill="#ffd23f" stroke="#141414" strokeWidth={1.4} strokeLinejoin="round" />
  </svg>
);

/** An ability takes points from a player: who, how many, and what is left, too big to miss. onLand is called when they go. */
export function PointLoss({ event, owner, before, mine, l, onLand }: { event: GameEvent; /** The player who loses them. */ owner: string; /** That player's points until now. */ before: number; mine: boolean; l: Lookup; onLand: () => void }) {
  const loss = lossOf(event)!;
  const at = lossAt(event);
  const landed = useEffectEvent(onLand);
  useEffect(() => {
    const timer = setTimeout(() => landed(), at + BREAKS);
    return () => clearTimeout(timer);
  }, [at]);
  const points = `${loss.points} ${loss.points === 1 ? "point" : "points"}`;
  return (
    <div className="loss">
      {mine && <span aria-hidden className="loss-mine" />}
      <div className="plaque" aria-hidden>
        <p className="font-title text-xl leading-tight">{mine ? `You lose ${points}!` : `${l.player(owner)} loses ${points}!`}</p>
        <div className="mt-2 flex items-center justify-center gap-3">
          <Portrait racer={l.racer(loss.racerId)} className="size-16" />
          <span className="score">
            <Star />
            <span className="was">{before}</span>
            <span className="is">{before - loss.points}</span>
            {Array.from({ length: loss.points }, (_, i) => (
              <span key={i} className={`off ${loss.to ? "taken" : ""}`} style={{ "--n": i, "--side": i % 2 ? -1 : 1, "--half": "80px", "--far": "160px" } as CSSProperties}>
                <Star />
              </span>
            ))}
          </span>
          <span className="minus">−{loss.points}</span>
          {loss.to && (
            <span className="thief">
              <Portrait racer={l.racer(loss.to)} className="size-16" />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
