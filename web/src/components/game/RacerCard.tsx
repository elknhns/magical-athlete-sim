import type { ReactNode } from "react";
import type { Racer } from "@/lib/protocol";
import { Portrait } from "./Portrait";

/** What kind of ability a racer has, in a word or two. */
const FAMILIES: Record<string, { label: string; color: string }> = {
  trips: { label: "Trips", color: "#ffb39e" },
  reacts: { label: "Reacts", color: "#ffd9f0" },
  roll: { label: "Dice", color: "#cfe8ff" },
  bonus: { label: "Bonus", color: "#b6f5cf" },
  passing: { label: "Passing", color: "#ffe6b3" },
  moves: { label: "Moves others", color: "#ece2ff" },
  protects: { label: "Protects", color: "#fff" },
  blocks: { label: "Blocks", color: "#d5dbe6" },
  once: { label: "Once per race", color: "#ffd23f" },
  corners: { label: "Board shape", color: "#9be3c2" },
};

/** A racer to choose from: face, name, ability and what kind it is. */
export function RacerCard({ racer, onClick, selected, disabled, note }: { racer: Racer; onClick: () => void; selected?: boolean; disabled?: boolean; /** Replaces the chips, for example who took it. */ note?: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex cursor-pointer flex-col gap-1.5 rounded-2xl border-[3px] border-ink p-2.5 text-left ${
        disabled ? "bg-white/70 text-ink/70" : "shadow-[0_4px_0_#141414]"
      } ${selected ? "bg-cream outline-4 outline-offset-2 outline-accent" : disabled ? "" : "bg-white"}`}
    >
      <span className="flex items-center gap-2">
        <Portrait racer={racer} className={`size-13 ${disabled ? "opacity-60" : ""}`} />
        <span className="min-w-0 font-title text-[15px] leading-tight">{racer.name}</span>
      </span>
      <span className="text-xs leading-snug font-semibold">{racer.text}</span>
      <span className="mt-auto flex flex-wrap gap-1">
        {note ??
          racer.families.map((f) => (
            <span key={f} className="chip" style={{ background: FAMILIES[f]?.color }}>
              {FAMILIES[f]?.label ?? f}
            </span>
          ))}
      </span>
    </button>
  );
}
