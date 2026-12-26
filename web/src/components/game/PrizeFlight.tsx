import { useEffectEvent, useLayoutEffect, useRef, type ReactNode } from "react";

/**
 * Something won on the board jumps up and flies to its player: from the
 * element that matches `from` to the one that matches `to`, as big as that
 * one in the end. onLand is called when it gets there.
 */
export function PrizeFlight({ from, to, time, lands, onLand, children }: { from: string; to: string; /** In ms. */ time: number; /** When it gets there, as a share of the time. */ lands: number; onLand: () => void; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const landed = useEffectEvent(onLand);
  useLayoutEffect(() => {
    const start = document.querySelector(from)?.getBoundingClientRect();
    const goal = document.querySelector(to)?.getBoundingClientRect();
    const still = !ref.current || !start || !goal || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => landed(), still ? 0 : time * lands);
    if (still) return () => clearTimeout(timer);
    const at = (x: number, y: number, scale: number, turn: number) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${scale}) rotate(${turn}deg)`;
    const x = goal.left + goal.width / 2;
    const y = goal.top + goal.height / 2;
    const small = goal.height / ref.current!.offsetHeight;
    const flight = ref.current!.animate(
      [
        { transform: at(start.left, start.top, 0.5, 0), opacity: 1, easing: "ease-out" },
        { transform: at(start.left, start.top - 12, 1.15, -12), opacity: 1, offset: lands * 0.22 },
        { transform: at(start.left, start.top - 8, 1, 6), opacity: 1, offset: lands * 0.45, easing: "cubic-bezier(0.5, 0, 0.7, 1)" },
        { transform: at(x, y, small, 360), opacity: 1, offset: lands },
        { transform: at(x, y, small * 1.5, 360), opacity: 0, offset: Math.min(1, lands + 0.1) },
        { transform: at(x, y, small * 1.5, 360), opacity: 0 },
      ],
      time,
    );
    return () => {
      clearTimeout(timer);
      flight.cancel();
    };
  }, [from, to, time, lands]);
  return (
    <span ref={ref} aria-hidden className="pointer-events-none fixed top-0 left-0 z-60 size-28 opacity-0">
      {children}
    </span>
  );
}
