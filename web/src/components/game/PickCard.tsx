import type { Racer } from "@/lib/protocol";
import { PlayingCard } from "./PlayingCard";
import { Portrait } from "./Portrait";

/** A racer's card to choose, as wide as its box. */
export function PickCard({
  racer,
  onClick,
  selected,
  disabled,
  gone,
}: {
  racer: Racer;
  onClick: () => void;
  selected?: boolean;
  disabled?: boolean;
  /** Why it can't be chosen any more, on a band in these colours. */
  gone?: { why: string; color: string; ink: string };
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      aria-label={`${racer.name}${gone ? ` (${gone.why})` : ""}: ${racer.text}`}
      className={`pick-card ${gone ? "gone" : ""}`}
    >
      <PlayingCard racer={racer} roomy />
      {gone && (
        <span className="band" style={{ background: gone.color, color: gone.ink }}>
          {gone.why}
        </span>
      )}
    </button>
  );
}

/** What the chosen racer does, in letters that are easy to read on any screen. */
export function PickedRacer({ racer }: { racer: Racer }) {
  return (
    <div className="flex items-center gap-2.5">
      <Portrait racer={racer} className="size-12" />
      <p className="min-w-0 text-[13px] leading-snug font-bold">
        <b className="block font-title text-[15px] leading-tight font-normal">{racer.name}</b>
        {racer.text}
      </p>
    </div>
  );
}
