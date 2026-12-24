import type { GameEvent } from "@/lib/protocol";
import { describe, eventRacer, type Lookup } from "@/lib/names";
import type { Logged } from "@/lib/useRoom";
import { Card } from "../ui";
import { RacerFace } from "./RacerFace";

/** Ability lines stand out from plain rolls. */
const loud = new Set<GameEvent["type"]>(["ability", "tripped", "skipped", "finished", "revealed", "matchEnded"]);

/** Newest first. The latest turn's lines are bold. */
export function EventLog({ log, l }: { log: Logged[]; l: Lookup }) {
  const lines = log
    .map((x) => ({ seq: x.seq, e: x.event, text: describe(x.event, l), racerId: eventRacer(x.event) }))
    .filter((x): x is { seq: number; e: GameEvent; text: string; racerId: string | undefined } => x.text !== null)
    .reverse()
    .slice(0, 12);
  if (lines.length === 0) return null;
  // The latest turn: everything back to (and including) the newest roll or turn start.
  const start = lines.findIndex((x) => ["rolled", "skipped", "raceStarted", "pickStarted", "draftStarted", "drafted"].includes(x.e.type));
  const latest = start < 0 ? 1 : start + 1;
  return (
    <Card className="p-4">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted">What happened</h3>
      <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto text-sm" aria-live="polite">
        {lines.map((x, k) => (
          <li
            key={x.seq}
            className={`flex items-center gap-2 animate-[slide-in_0.3s_ease-out] ${k < latest ? "font-semibold" : "text-muted"} ${
              loud.has(x.e.type) ? "rounded-md bg-accent/10 px-1.5 -mx-1.5" : ""
            }`}
          >
            {x.racerId && <RacerFace racer={l.racer(x.racerId)} className="h-7 w-7 shrink-0 rounded-lg border-2 border-[#141414]" />}
            <span>{x.text}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
