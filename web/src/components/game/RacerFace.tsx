import type { RacerInfo } from "@/lib/protocol";
import { RACER_ART } from "@/lib/racerArt";

/** A racer's face. Fills its box; a racer without art shows its emoji. Decorative: name the racer next to it. */
export function RacerFace({ racer, className = "" }: { racer: RacerInfo; className?: string }) {
  const art = RACER_ART[racer.id];
  if (!art) {
    return (
      <span aria-hidden className={`flex items-center justify-center bg-white ${className}`}>
        {racer.emoji}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- the image optimizer isn't available in a static export
    <img src={`/racers/${racer.id}-face.jpg`} alt="" draggable={false} className={`object-cover ${className}`} style={{ background: art.sky }} />
  );
}

/** A racer mentioned in a line of text: small face and name. */
export function RacerTag({ racer }: { racer: RacerInfo }) {
  return (
    <span className="inline-flex items-center gap-1 align-bottom font-semibold whitespace-nowrap">
      <RacerFace racer={racer} className="h-[1.5em] w-[1.5em] shrink-0 rounded-[0.35em] border-[1.5px] border-[#141414]" />
      {racer.name}
    </span>
  );
}
