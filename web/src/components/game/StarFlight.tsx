import { useLayoutEffect, useRef } from "react";
import { LAUREL_MS } from "@/lib/usePlayback";
import { StarIcon } from "./BoardArt";

/** When the star reaches its player, as a share of the event's time. */
const LANDS = 0.9;

/** A laurel's star jumps off its tile and flies to the player's points. */
export function StarFlight({ playerId }: { playerId: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const tile = document.querySelector("[data-star]")?.getBoundingClientRect();
    const goal = document.querySelector(`[data-points="${playerId}"]`)?.getBoundingClientRect();
    if (!ref.current || !tile || !goal || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const at = (x: number, y: number, scale: number, turn: number) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${scale}) rotate(${turn}deg)`;
    const x = goal.left + goal.width / 2;
    const y = goal.top + goal.height / 2;
    const flight = ref.current.animate(
      [
        { transform: at(tile.left, tile.top, 0.5, 0), opacity: 1, easing: "ease-out" },
        { transform: at(tile.left, tile.top - 12, 1.15, -12), opacity: 1, offset: 0.2 },
        { transform: at(tile.left, tile.top - 8, 1, 6), opacity: 1, offset: 0.4, easing: "cubic-bezier(0.5, 0, 0.7, 1)" },
        { transform: at(x, y, 0.3, 360), opacity: 1, offset: LANDS },
        { transform: at(x, y, 0.5, 360), opacity: 0 },
      ],
      LAUREL_MS,
    );
    return () => flight.cancel();
  }, [playerId]);
  return (
    <span ref={ref} aria-hidden className="pointer-events-none fixed top-0 left-0 z-60 size-28 opacity-0">
      <StarIcon className="size-full" />
    </span>
  );
}
