import type { GameEvent } from "@/lib/protocol";
import { describe, type Lookup } from "@/lib/names";
import { Card } from "../ui";

export function EventLog({ log, l }: { log: GameEvent[]; l: Lookup }) {
  const lines = log
    .map((e, i) => ({ i, text: describe(e, l) }))
    .filter((x): x is { i: number; text: string } => x.text !== null)
    .reverse()
    .slice(0, 8);
  if (lines.length === 0) return null;
  return (
    <Card className="p-4">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted">What happened</h3>
      <ul className="flex flex-col gap-1 text-sm" aria-live="polite">
        {lines.map((x, k) => (
          <li key={x.i} className={k === 0 ? "font-semibold" : "text-muted"}>
            {x.text}
          </li>
        ))}
      </ul>
    </Card>
  );
}
