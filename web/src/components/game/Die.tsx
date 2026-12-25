import type { CSSProperties } from "react";

/** Where each number's pips are, on a 3 by 3 grid. */
const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
/** How each face is turned on the cube: about x, about y. Turning the cube the other way brings it to the front, and the stylesheet tips the front up to the top. */
const FACES: Record<number, [number, number]> = { 1: [0, 0], 2: [0, 90], 3: [90, 0], 4: [-90, 0], 5: [0, -90], 6: [0, 180] };

/**
 * A die, 1em wide. Thrown, it tumbles in and lands with its value on top; the harder
 * the throw (power, 0 to 1), the more it turns. In a hand, it shakes.
 */
export function Die({ value, motion, power = 0.5, delay = 0 }: { value: number; motion?: "thrown" | "held"; power?: number; delay?: number }) {
  const [x, y] = FACES[value] ?? FACES[1];
  const turns = 1 + Math.round(power * 3);
  const style = { "--x": `${-x}deg`, "--y": `${-y}deg`, "--spin": `${turns * 360}deg`, animationDelay: `${delay}s` } as CSSProperties;
  return (
    <span aria-hidden className={`die ${motion ?? ""}`} style={{ animationDelay: `${delay}s` }}>
      <span className="cube" style={style}>
        {Object.entries(FACES).map(([v, [fx, fy]]) => (
          <span key={v} className={`side ${Number(v) === value ? "top" : ""}`} style={{ transform: `rotateX(${fx}deg) rotateY(${fy}deg) translateZ(0.48em)` }}>
            {Array.from({ length: 9 }, (_, i) => (
              <i key={i} className={PIPS[Number(v)].includes(i) ? (v === "1" ? "pip one" : "pip") : ""} />
            ))}
          </span>
        ))}
      </span>
    </span>
  );
}
