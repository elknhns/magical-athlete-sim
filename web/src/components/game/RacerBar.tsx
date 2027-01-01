import type { CSSProperties } from "react";
import type { MatchView, Runner } from "@/lib/protocol";
import { ordinal, type Lookup } from "@/lib/names";
import { seatColor } from "@/lib/seats";
import { PrizeIcon } from "./BoardArt";
import { RacerFace } from "./RacerFace";

/** What to say under a racer's avatar, most pressing first. */
function ribbon(run: Runner): { text: string; background: string; color?: string } | null {
  if (run.out) return { text: "Out", background: "#6b7280", color: "#fff" };
  if (run.place) return null;
  if (run.tripped) return { text: "Tripped", background: "#8a5a2b", color: "#fff" };
  if (run.asleep) return { text: "Asleep", background: "#a9b8ff" };
  if (run.cursed) return { text: "Cursed", background: "#7c3aed", color: "#fff" };
  if (run.racerId === "phaethon") return run.falling ? { text: "Falling", background: "#ff9a4d" } : { text: "Rising", background: "#ffd23f" };
  if (run.racerId === "echo") return run.echoed ? { text: "Moved", background: "#d9ccf2" } : { text: "Ready", background: "#9be3c2" };
  if (run.ring) return { text: "Ring", background: "#ffc21a" };
  if (run.racerId === "ratatoskr" && run.tokens) return { text: `Hears ${run.tokens}`, background: "#ffc79a" };
  if (run.racerId === "cinderella") return { text: `${run.tokens ?? 0} of 5`, background: "#a9d8ff" };
  if (run.racerId === "faust") return run.tokens ? { text: `${run.tokens} ${run.tokens === 1 ? "coin" : "coins"}`, background: "#ffc21a" } : { text: "Broke", background: "#d9ccf2" };
  if (run.racerId === "surtr") return { text: `${run.tokens ?? 0} of 5`, background: "#ff9a4d" };
  if (run.racerId === "einherji" && run.tokens) return { text: `+${run.tokens}`, background: "#9be3c2" };
  if (run.racerId === "skuld") return run.echoed ? { text: "Carved", background: "#d9ccf2" } : { text: "Ready", background: "#9be3c2" };
  if (run.tokens) return { text: `+${run.tokens} next`, background: "#9be3c2" };
  if (run.resting) return { text: "Reload", background: "#d9ccf2" };
  if (run.usedOnce) return { text: "Used", background: "#d9ccf2" };
  return null;
}

/** The dizzy stars over a racer that has tripped. */
function Stars() {
  const star = "M0 -5L1.5 -1.7 5 -1.5 2.2 .8 3.1 4.4 0 2.4 -3.1 4.4 -2.2 .8 -5 -1.5 -1.5 -1.7Z";
  return (
    <svg aria-hidden viewBox="0 0 64 26" className="stars">
      <path d="M8 17C16 5 48 5 56 17" fill="none" stroke="#141414" strokeWidth={1.6} strokeDasharray="3 3" />
      {["translate(11 15) rotate(-15) scale(1.25)", "translate(32 9) rotate(8) scale(1.6)", "translate(53 15) rotate(20) scale(1.25)"].map((t) => (
        <path key={t} d={star} transform={t} fill="#ffe14d" stroke="#141414" strokeWidth={1.2} strokeLinejoin="round" />
      ))}
    </svg>
  );
}

/** Everyone in this race in turn order: face, place, points, whose turn it is and what state they are in. Tap one to see its card. */
export function RacerBar({
  match,
  runners,
  points,
  changes,
  winning,
  settled,
  l,
  onCard,
}: {
  match: MatchView;
  /** As drawn on the board (mid-animation they lag the server). */
  runners: Runner[];
  /** Each player's points in the match so far. */
  points: Map<string, number>;
  /** Points that an ability just took from a player, or gave. */
  changes: Map<string, number>;
  /** The racer whose trophy or medal is still on its way. */
  winning?: string;
  settled: boolean;
  l: Lookup;
  onCard: (racerId: string) => void;
}) {
  const started = runners.some((r) => r.pos > 0);
  return (
    <nav className="racer-bar" aria-label="Racers in turn order" style={{ "--n": runners.length } as CSSProperties}>
      {runners.map((run) => {
        const racer = l.racer(run.racerId);
        const seat = seatColor(match, run.playerId);
        const active = settled && run.racerId === match.activeRacerId;
        const ahead = runners.filter((r) => !r.place && !r.out && r.pos > run.pos).length;
        const place = run.place || runners.filter((r) => r.place > 0).length + ahead + 1;
        const rib = ribbon(run);
        const change = changes.get(run.playerId) ?? 0;
        const score = points.get(run.playerId) ?? 0;
        const label = [
          `${l.player(run.playerId)}: ${racer.name}`,
          `${score} ${score === 1 ? "point" : "points"}`,
          run.out ? "out of the race" : started && `${ordinal(place)}, ${run.place > 0 ? "finished" : `space ${run.pos}`}`,
          active && "taking a turn",
          !run.out && rib?.text,
        ];
        return (
          <button
            key={run.racerId}
            type="button"
            onClick={() => onCard(run.racerId)}
            aria-label={label.filter(Boolean).join(", ")}
            className={`avatar ${active ? "turn" : ""} ${run.tripped ? "tripped" : ""} ${run.cursed ? "cursed" : ""} ${run.out ? "out" : ""} ${change < 0 ? "hit" : ""}`}
            style={{ "--seat": seat.color, "--seat-ink": seat.ink } as CSSProperties}
          >
            <span className="face">
              <RacerFace racer={racer} className="h-full w-full" />
            </span>
            <span className={`stats ${run.place > 0 ? "finished" : ""}`}>
              {started && !run.out && <span className="place">{ordinal(place)}</span>}
              <span key={score} data-points={run.playerId} className="points">
                <svg aria-hidden viewBox="-11 -12 22 22">
                  <path d="M0 -11L3.2 -4.4L10.5 -3.4L5.2 1.7L6.5 8.9L0 5.5L-6.5 8.9L-5.2 1.7L-10.5 -3.4L-3.2 -4.4Z" fill="#ffd23f" stroke="#141414" strokeWidth={2} strokeLinejoin="round" />
                </svg>
                {score}
              </span>
            </span>
            {/* Always there, so that the prize knows where to fly. */}
            <span data-prize={run.playerId} className="prize">
              {run.place > 0 && run.racerId !== winning && <PrizeIcon place={run.place} />}
            </span>
            {change !== 0 && (
              <span aria-hidden className={`change ${change < 0 ? "less" : ""}`}>
                {change < 0 ? "−" : "+"}
                {Math.abs(change)}
              </span>
            )}
            {run.tripped && <Stars />}
            <span className="name">{l.shortPlayer(run.playerId)}</span>
            {rib && (
              <span className="ribbon" style={{ background: rib.background, color: rib.color ?? "#141414" }}>
                {rib.text}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
