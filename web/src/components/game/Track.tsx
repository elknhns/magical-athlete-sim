import type { MatchView } from "@/lib/protocol";
import { ordinal, type Lookup } from "@/lib/names";
import { Card } from "../ui";

/** One lane per runner; tokens slide along as positions change. */
export function Track({ match, l, youId }: { match: MatchView; l: Lookup; youId: string }) {
  const len = match.trackLength;
  const ticks = Array.from({ length: len / 5 + 1 }, (_, i) => i * 5);
  return (
    <Card className="flex flex-col gap-2 p-4">
      <div className="relative ml-28 h-4 text-[10px] text-muted sm:ml-36">
        {ticks.map((t) => (
          <span key={t} className="absolute -translate-x-1/2" style={{ left: `${(t / len) * 100}%` }}>
            {t === len ? "🏁" : t}
          </span>
        ))}
      </div>
      {match.runners.map((run) => {
        const r = l.racer(run.racerId);
        const active = run.racerId === match.activeRacerId;
        const mine = run.playerId === youId;
        return (
          <div key={run.racerId} className="flex items-center gap-2">
            <div className="w-26 shrink-0 truncate text-sm sm:w-34" title={`${r.name}: ${r.ability}${run.usedOnce ? " (used)" : ""}`}>
              <span className={`font-semibold ${mine ? "text-accent" : ""}`}>{r.name}</span>
              {run.tripped && (
                <span className="ml-1" title="Tripped: skips the next turn">
                  💫
                </span>
              )}
              <span className="block truncate text-xs text-muted">{l.player(run.playerId)}</span>
            </div>
            <div
              className={`relative h-9 flex-1 rounded-full border ${
                active ? "border-accent bg-accent/10" : "border-line bg-bg-deep/60"
              }`}
            >
              {ticks.slice(1, -1).map((t) => (
                <span key={t} className="absolute top-1 bottom-1 w-px bg-line" style={{ left: `${(t / len) * 100}%` }} />
              ))}
              <span
                className={`absolute top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-card text-xl shadow transition-[left] duration-700 ease-out ${
                  active ? "ring-2 ring-accent" : ""
                }`}
                style={{ left: `calc(${(run.pos / len) * 100}% * 0.92 + 4%)` }}
                title={`${r.name} on space ${run.pos}`}
              >
                {r.emoji}
              </span>
              {run.place > 0 && (
                <span className="absolute top-1/2 left-2 -translate-y-1/2 rounded-full bg-gold px-1.5 text-xs font-bold text-accent-ink">
                  {ordinal(run.place)}
                </span>
              )}
            </div>
            <span className="w-6 shrink-0 text-right font-mono text-xs text-muted">{run.pos}</span>
          </div>
        );
      })}
    </Card>
  );
}
