const INK = "#141414";
const LINE = { stroke: INK, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** Where a letter stands: its middle, how far it hops up or down, and its tilt. */
interface Stand {
  letter: string;
  x: number;
  hop: number;
  tilt: number;
}
const MYTH: Stand[] = [
  { letter: "M", x: 140, hop: 0, tilt: -5 },
  { letter: "Y", x: 252, hop: 0, tilt: 3 },
  { letter: "T", x: 350, hop: 0, tilt: -3 },
  { letter: "H", x: 450, hop: 0, tilt: 5 },
];
const MARATHON: (Stand & { legs: [Pose, Pose] })[] = [
  { letter: "M", x: 62, hop: 0, tilt: -6, legs: ["back", "front"] },
  { letter: "A", x: 142, hop: -6, tilt: 4, legs: ["down", "front"] },
  { letter: "R", x: 214, hop: 3, tilt: -3, legs: ["back", "down"] },
  { letter: "A", x: 288, hop: -5, tilt: 5, legs: ["back", "front"] },
  { letter: "T", x: 356, hop: 2, tilt: -4, legs: ["down", "front"] },
  { letter: "H", x: 428, hop: -6, tilt: 3, legs: ["back", "front"] },
  { letter: "O", x: 508, hop: 0, tilt: 0, legs: ["back", "front"] },
  { letter: "N", x: 586, hop: -4, tilt: 6, legs: ["down", "front"] },
];

const POSES = {
  front: { leg: "M0 -14C10 4 24 6 22 24", foot: "translate(22 24) rotate(-14)" },
  back: { leg: "M0 -14C6 6 -12 8 -24 12", foot: "translate(-24 12) rotate(62)" },
  down: { leg: "M0 -14C4 4 -4 10 2 26", foot: "translate(2 26) rotate(4)" },
};
type Pose = keyof typeof POSES;

function Leg({ x, y, pose }: { x: number; y: number; pose: Pose }) {
  return (
    <g transform={`translate(${x} ${y}) scale(1.25)`}>
      <path d={POSES[pose].leg} fill="none" strokeWidth={8} {...LINE} />
      <path d="M-9 -5C-3 -9 3 -7 8 -3C16 -2 21 2 20 9H-9Z" transform={POSES[pose].foot} fill="#e4572e" strokeWidth={5} {...LINE} />
    </g>
  );
}

/** A letter over its hard shadow, turned round its middle. */
function Letter({ letter, x, y, tilt, size, fill }: { letter: string; x: number; y: number; tilt: number; size: number; fill: string }) {
  const text = { x, textAnchor: "middle", fontSize: size, strokeWidth: size * 0.2, transform: `rotate(${tilt} ${x} ${y - size * 0.35})`, style: { fontFamily: "var(--font-title)", paintOrder: "stroke" }, ...LINE } as const;
  return (
    <>
      <text {...text} y={y + size * 0.07} fill={INK}>{letter}</text>
      <text {...text} y={y} fill={fill}>{letter}</text>
    </>
  );
}

/** The O: a cyclops' eye under a laurel wreath, drawn round 0 0. Also the icon (src/app/icon.svg). */
function Eye() {
  return (
    <>
      <circle cy={7} r={34} fill={INK} strokeWidth={18} {...LINE} />
      <circle r={34} fill="#ffd23f" strokeWidth={9} {...LINE} />
      <path d="M-34 -6A34 34 0 0 1 34 -10Z" fill="#a77bff" strokeWidth={7} {...LINE} />
      <circle cx={12} cy={7} r={10} fill={INK} />
      <circle cx={16} cy={3} r={3} fill="#fff" />
      {[-62, -26, 10, 46].map((turn) => (
        <path key={turn} d="M-15 0C-6 -11 8 -11 17 0C8 11 -6 11 -15 0Z" transform={`rotate(${turn + 8}) translate(0 -50)${turn < 0 ? " scale(-1 1)" : ""}`} fill="#4fd78f" strokeWidth={6} {...LINE} />
      ))}
    </>
  );
}

/** The game's logo: the letters of MARATHON run the race. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="-40 34 700 308" role="img" aria-label="Myth Marathon" className={className}>
      <g transform="translate(24 0) skewX(-7)">
        <path d="M4 96H66M-24 126H54M10 156H72" fill="none" strokeWidth={9} {...LINE} />
        {MYTH.map((l) => (
          <Letter key={l.letter} {...l} y={166 + l.hop} size={138} fill="#ffd23f" />
        ))}
        {MARATHON.map(({ x, hop, legs }) => (
          <g key={x}>
            <Leg x={x - 16} y={284 + hop} pose={legs[0]} />
            <Leg x={x + 16} y={284 + hop} pose={legs[1]} />
          </g>
        ))}
        {MARATHON.map((l) =>
          l.letter === "O" ? null : <Letter key={l.x} {...l} y={264 + l.hop} size={96} fill="#fff" />,
        )}
        <g transform="translate(508 232)">
          <Eye />
        </g>
      </g>
    </svg>
  );
}
