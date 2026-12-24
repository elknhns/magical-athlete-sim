import type { CSSProperties } from "react";
import type { MatchView, RunnerView } from "@/lib/protocol";
import { ordinal, type Lookup } from "@/lib/names";
import { seatColor } from "@/lib/seats";
import { RacerFace } from "./RacerFace";

/** Everyone in this race in turn order: face, place, whose turn it is and who has tripped. Tap one to see its card. */
export function RacerBar({
  match,
  runners,
  settled,
  l,
  onCard,
}: {
  match: MatchView;
  /** As drawn on the board (mid-animation they lag the server). */
  runners: RunnerView[];
  settled: boolean;
  l: Lookup;
  onCard: (racerId: string) => void;
}) {
  const started = runners.some((r) => r.pos > 0);
  return (
    <nav className="racer-bar" aria-label="Racers in turn order">
      {runners.map((run) => {
        const racer = l.racer(run.racerId);
        const seat = seatColor(match, run.playerId);
        const active = settled && run.racerId === match.activeRacerId;
        const ahead = runners.filter((r) => r.place === 0 && r.pos > run.pos).length;
        const place = run.place || runners.filter((r) => r.place > 0).length + ahead + 1;
        const label = [
          `${l.player(run.playerId)}: ${racer.name}`,
          started && `${ordinal(place)}, ${run.place > 0 ? "finished" : `space ${run.pos}`}`,
          active && "taking a turn",
          run.tripped && "tripped",
        ];
        return (
          <button
            key={run.racerId}
            type="button"
            onClick={() => onCard(run.racerId)}
            aria-label={label.filter(Boolean).join(", ")}
            className={`avatar ${active ? "turn" : ""} ${run.tripped ? "tripped" : ""}`}
            style={{ "--seat": seat.color, "--seat-ink": seat.ink } as CSSProperties}
          >
            <span className="face">
              <RacerFace racer={racer} className="h-full w-full" />
              {started && <span className={`place ${run.place > 0 ? "finished" : ""}`}>{ordinal(place)}</span>}
            </span>
            <span className="name">{l.shortPlayer(run.playerId)}</span>
            {run.tripped && <span className="ribbon">Tripped</span>}
          </button>
        );
      })}
    </nav>
  );
}
