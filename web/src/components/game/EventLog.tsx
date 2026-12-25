import type { CSSProperties } from "react";
import type { MatchView } from "@/lib/protocol";
import { describe, eventRacer, type Lookup } from "@/lib/names";
import { seatColor } from "@/lib/seats";
import type { Logged } from "@/lib/useRoom";
import { RacerFace } from "./RacerFace";

/** The latest events, newest first. */
export function EventLog({ log, match, l, limit, className = "" }: { log: Logged[]; match: MatchView; l: Lookup; limit: number; className?: string }) {
  const lines = log
    .map((x) => ({ seq: x.seq, text: describe(x.event, l), racerId: eventRacer(x.event) }))
    .filter((x) => x.text !== null)
    .reverse()
    .slice(0, limit);
  return (
    <ul className={`flex flex-col gap-1.5 ${className}`} aria-live="polite" aria-label="Latest events">
      {lines.map((x) => {
        const owner = match.players.find((p) => x.racerId && p.racers.includes(x.racerId));
        return (
          <li
            key={x.seq}
            className="flex min-h-10 shrink-0 animate-[slide-in_0.3s_ease-out] items-center gap-2 rounded-xl border-2 border-ink bg-white py-1 pr-2.5 pl-1.5 text-[13px] leading-tight font-bold"
          >
            {x.racerId && (
              <span
                className="block size-7.5 shrink-0 overflow-hidden rounded-lg border-2 border-ink [outline-offset:-4.5px] outline-[2.5px] outline-(--seat)"
                style={owner && ({ "--seat": seatColor(match, owner.id).color } as CSSProperties)}
              >
                <RacerFace racer={l.racer(x.racerId)} className="h-full w-full" />
              </span>
            )}
            {x.text}
          </li>
        );
      })}
    </ul>
  );
}
