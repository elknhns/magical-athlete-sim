import type { Racer } from "@/lib/protocol";
import { RacerFace } from "./RacerFace";

/** A racer's face in an ink frame, with a ring in its player's seat colour if there is one. Size it with a size-* class. */
export function Portrait({ racer, seat, className = "size-14" }: { racer: Racer; seat?: string; className?: string }) {
  return (
    <span
      className={`block shrink-0 overflow-hidden rounded-[22%] border-[2.5px] border-ink ${seat ? "m-[5px]" : ""} ${className}`}
      style={seat ? { boxShadow: `0 0 0 3px ${seat}, 0 0 0 5px #141414` } : undefined}
    >
      <RacerFace racer={racer} className="h-full w-full" />
    </span>
  );
}
