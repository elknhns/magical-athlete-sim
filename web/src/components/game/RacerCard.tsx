import type { ReactNode } from "react";
import type { RacerInfo } from "@/lib/protocol";
import { splitAbility } from "@/lib/names";
import { RacerFace } from "./RacerFace";

/** A racer in a list: face, name and ability. Tap it for the full card. */
export function RacerCard({
  racer,
  onClick,
  highlighted,
  dimmed,
  note,
}: {
  racer: RacerInfo;
  onClick: () => void;
  highlighted?: boolean;
  dimmed?: boolean;
  note?: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      className={`flex w-full cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition hover:border-accent hover:bg-accent/10 ${
        highlighted ? "border-accent bg-accent/10" : "border-line bg-card"
      } ${dimmed ? "opacity-50" : ""}`}
    >
      <RacerFace racer={racer} className="h-14 w-14 shrink-0 rounded-xl border-[2.5px] border-[#141414] text-3xl" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-semibold">
          {racer.name}
          {note && <span className="ml-1.5 text-xs font-normal text-muted">{note}</span>}
        </span>
        <span className="text-xs text-muted">{splitAbility(racer).text}</span>
      </span>
    </button>
  );
}
