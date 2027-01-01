import type { CSSProperties } from "react";
import { effectOf } from "@/lib/effects";
import type { GameEvent, Runner } from "@/lib/protocol";
import { Glyph } from "./Glyph";

/** When Andvari's ring has flown to whoever takes it, in seconds: see "steal" in BoardEffects. */
const RING_LANDS = 1.3;

/** What a racer wears on its token: the state it is in, and its own prop while its ability plays. */
export function Worn({ run, own, event }: { run: Runner; own: boolean; event: GameEvent | undefined }) {
  const ring = event?.type === "ability" && event.racerId === "andvari" ? event : undefined;
  const { glyph, tone } = effectOf(run.racerId);
  return (
    <>
      {own && (
        <span aria-hidden className={`worn ${glyph}`}>
          <Glyph name={glyph} tone={tone} />
        </span>
      )}
      {run.cursed && !run.place && !run.out && (
        <span aria-hidden className="worn curse" style={{ "--wait": "1s" } as CSSProperties}>
          <span>
            <Glyph name="orb" tone="#b98bff" />
          </span>
        </span>
      )}
      {run.ring && !run.out && (
        <span aria-hidden className={`worn gold-ring ${ring?.value && ring.target === run.racerId ? "shines" : ""}`} style={{ "--wait": ring?.source ? `${RING_LANDS}s` : "0s" } as CSSProperties}>
          <svg viewBox="-73 -73 146 146" className="block size-full overflow-visible" stroke="#141414" strokeLinejoin="round">
            <circle r={61} fill="none" strokeWidth={17} />
            <circle r={61} fill="none" stroke="#ffb300" strokeWidth={9} />
            <path d="M-43 -43A61 61 0 0 1 -12 -60" fill="none" stroke="#fff3b8" strokeWidth={4} strokeLinecap="round" />
            {/* Its stone is below, out of the way of the step count. */}
            <path d="M-27 51L-15 38H15L27 51L0 83Z" fill="#f0303c" strokeWidth={5} />
            <path d="M-25 51H25M-9 51L0 79L9 51L0 40Z" fill="none" strokeWidth={2.5} />
          </svg>
        </span>
      )}
      {run.asleep && !run.out && (
        <span aria-hidden className="worn sleep">
          <Glyph name="zzz" tone="#a9b8ff" />
          <Glyph name="zzz" tone="#a9b8ff" />
        </span>
      )}
    </>
  );
}
