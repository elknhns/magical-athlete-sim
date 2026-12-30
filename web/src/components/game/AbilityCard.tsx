import type { CSSProperties } from "react";
import { isOnce } from "@/lib/content";
import { describe, type Lookup } from "@/lib/names";
import { RACER_ART } from "@/lib/racerArt";
import type { Logged } from "@/lib/useRoom";
import { PlayingCard } from "./PlayingCard";
import { Portrait } from "./Portrait";

/** What a racer's card says, while its ability plays out: why whatever happens next happens. */
export function AbilityCaption({ caption, l, low }: { caption: Logged; l: Lookup; /** At the bottom of the board rather than the top. */ low: boolean }) {
  const racer = l.racer(caption.event.racerId ?? "");
  const art = RACER_ART[racer.id];
  return (
    <div
      key={caption.seq}
      aria-hidden
      data-racer={caption.event.racerId}
      className={`ability-caption ${low ? "bottom-0" : "top-0"}`}
      style={{ "--frame": art?.frame ?? "#7c3aed", "--inner": art?.inner ?? "#ffd23f" } as CSSProperties}
    >
      <Portrait racer={racer} className="size-13" />
      <div className="min-w-0">
        <p className="font-title text-[15px] leading-tight">{describe(caption.event, l)}</p>
        <p className="mt-0.5 text-xs leading-snug font-bold">
          <b className="font-black">{racer.title}:</b> {racer.text}
        </p>
      </div>
    </div>
  );
}

/** The big entrance of an ability that works once a race: its whole card, before anything happens. */
export function OnceCard({ playing, l }: { playing?: Logged; l: Lookup }) {
  if (playing?.event.type !== "ability" || !isOnce(playing.event.racerId)) return null;
  return (
    <div key={playing.seq} aria-hidden className="once-card">
      <span className="rays" />
      <div className="card-in w-[min(270px,64vw,46svh)]">
        <PlayingCard racer={l.racer(playing.event.racerId!)} />
      </div>
      <p className="card-in sign-text relative font-title text-3xl">Once per race!</p>
    </div>
  );
}
