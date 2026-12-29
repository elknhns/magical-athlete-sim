import type { ReactNode } from "react";

const INK = "#141414";

function text(word: string, size: number) {
  return function Text(tone: string) {
    return (
      <text textAnchor="middle" y={size * 0.36} fontSize={size} fill={tone} stroke={INK} strokeWidth={4} paintOrder="stroke" style={{ fontFamily: "var(--font-title)" }}>
        {word}
      </text>
    );
  };
}

function path(d: string) {
  return function Path(tone: string) {
    return <path d={d} fill={tone} />;
  };
}

/** Little props for the abilities' effects, drawn like the cards: flat, with an ink outline. Arrows point right. */
const GLYPHS = {
  bat: (tone) => (
    <>
      <path d="M0 -3L2 -7L4 -3C7 -8 10 -7 12 -3C9 -3 8 0 8 3C6 1 4 2 3 5L0 8L-3 5C-4 2 -6 1 -8 3C-8 0 -9 -3 -12 -3C-10 -7 -7 -8 -4 -3L-2 -7Z" fill={tone} />
      <circle cx={-1.7} cy={-0.5} r={1} fill="#ffe14d" stroke="none" />
      <circle cx={1.7} cy={-0.5} r={1} fill="#ffe14d" stroke="none" />
    </>
  ),
  tuktuk: (tone) => (
    <>
      <path d="M-11 5V-5C-11 -8 -9 -9 -6 -9H3C6 -9 8 -6 9 -1L11 0V5Z" fill={tone} />
      <path d="M-12 -7C-12 -10 -9 -11 -6 -11H4C6 -11 7 -9 7 -7Z" fill="#1faa5c" />
      <path d="M-8 -5H-2V0H-8ZM1 -5H4.5L6.5 0H1Z" fill="#d9f3ff" />
      <circle cx={-6.5} cy={6} r={3.2} fill="#3a3558" />
      <circle cx={7} cy={6} r={3.2} fill="#3a3558" />
      <circle cx={10} cy={2.4} r={1.1} fill="#fff7a0" />
    </>
  ),
  cloud: path("M-7 6C-12 6 -12 -1 -8 -2C-8 -8 0 -9 2 -5C7 -8 11 -3 8 0C12 2 10 6 6 6Z"),
  arrow: (tone) => (
    <>
      <path d="M-11 -1H5V1H-11Z" fill="#b8763a" />
      <path d="M4 -4.5L11 0L4 4.5Z" fill={tone} />
      <path d="M-11 -1L-8 -4H-4L-6 0L-4 4H-8L-11 1Z" fill="#ff5a5f" />
    </>
  ),
  clover: (tone) => (
    <>
      <path d="M0 0C1 5 3 8 6 10" fill="none" strokeWidth={2.6} />
      {[0, 90, 180, 270].map((turn) => (
        <path key={turn} d="M0 0C-7 -4 -5 -11 0 -8C5 -11 7 -4 0 0Z" fill={tone} transform={`rotate(${turn + 45})`} />
      ))}
    </>
  ),
  pumpkin: (tone) => (
    <>
      <path d="M-1 -7V-11H3L2 -7Z" fill="#3fbf5a" />
      <ellipse cy={1.5} rx={11} ry={9} fill={tone} />
      <path d="M-6 -2L-2 1H-7ZM6 -2L2 1H7ZM-7 4H7C5 9 -5 9 -7 4Z" fill={INK} stroke="none" />
    </>
  ),
  note: path("M-3 -10L9 -11V5C9 9 3 9 3 5.5C3 3 5 2.5 6 3V-6L0 -5V7C0 11 -7 11 -7 7.5C-7 5 -5 4 -3 5Z"),
  foot: path("M-1.5 -11H1.5V-1L9 6L7 8L1.5 4V11H-1.5V4L-7 8L-9 6L-1.5 -1Z"),
  apple: (tone) => (
    <>
      <path d="M0 -5C-3 -8 -11 -7 -10 1C-9 8 -4 11 0 9C4 11 9 8 10 1C11 -7 3 -8 0 -5Z" fill={tone} />
      <path d="M0 -5C0 -8 1 -10 3 -11" fill="none" />
      <path d="M2 -7C4 -11 8 -11 10 -10C9 -7 5 -5 2 -7Z" fill="#3fbf5a" />
    </>
  ),
  box: (tone) => (
    <>
      <path d="M-9 -1H9V10H-9Z" fill={tone} />
      <path d="M-11 -2L-8 -9L10 -6L11 -2Z" fill="#ffd23f" />
      <path d="M-2 1H2V5H-2Z" fill="#ffd23f" />
    </>
  ),
  sun: (tone) => (
    <>
      <path d="M0 -12L3 -7L8.5 -8.5L7 -3L12 0L7 3L8.5 8.5L3 7L0 12L-3 7L-8.5 8.5L-7 3L-12 0L-7 -3L-8.5 -8.5L-3 -7Z" fill={tone} />
      <circle r={5} fill="#fff3b0" />
    </>
  ),
  bolt: path("M3 -12L-7 2H-1L-3 12L8 -3H1Z"),
  bone: path("M-6 -2C-8 -6 -13 -2 -10 0C-13 2 -8 6 -6 2H6C8 6 13 2 10 0C13 -2 8 -6 6 -2Z"),
  feather: (tone) => (
    <>
      <path d="M-7 8C-9 -1 -1 -10 10 -11C10 0 3 8 -7 8Z" fill={tone} />
      <path d="M-11 11L4 -4" fill="none" />
    </>
  ),
  leaf: (tone) => (
    <>
      <path d="M-9 8C-11 -4 0 -10 10 -9C11 2 3 11 -9 8Z" fill={tone} />
      <path d="M-9 8L4 -4" fill="none" />
    </>
  ),
  shield: (tone) => (
    <>
      <path d="M0 -11L10 -8V0C10 6 4 9 0 11C-4 9 -10 6 -10 0V-8Z" fill={tone} />
      <path d="M0 -7V7M-6 -1H6" fill="none" strokeWidth={2.4} />
    </>
  ),
  drop: path("M0 -10C4 -3 7 0 7 4A7 6.5 0 0 1 -7 4C-7 0 -4 -3 0 -10Z"),
  boat: (tone) => (
    <>
      <path d="M-12 0C-6 4 6 4 12 0C10 8 5 9 0 9C-5 9 -10 8 -12 0Z" fill={tone} />
      <path d="M3 -11L-3 7" fill="none" strokeWidth={2.4} />
    </>
  ),
  coin: (tone) => (
    <>
      <circle r={10} fill={tone} />
      <circle r={6.5} fill="#ffe680" strokeWidth={1.2} />
      <path d="M0 -3.6V3.6" fill="none" strokeWidth={2.2} strokeLinecap="round" />
    </>
  ),
  rock: (tone) => (
    <>
      <path d="M-10 4L-8 -5L-1 -10L7 -7L11 1L7 9L-5 10Z" fill={tone} />
      <path d="M-3 -4L1 -1L-1 3" fill="none" />
    </>
  ),
  anchor: (tone) => (
    <>
      <path d="M-1.8 -5H1.8V6C5 6 7 4 7.5 1L5 2L8.5 -4L12 2L10 1.6C9.5 7.5 5 11 0 11S-9.5 7.5 -10 1.6L-12 2L-8.5 -4L-5 2L-7.5 1C-7 4 -5 6 -1.8 6Z" fill={tone} />
      <circle cy={-8} r={3} fill={tone} />
      <circle cy={-8} r={0.9} fill={INK} stroke="none" />
    </>
  ),
  flame: (tone) => (
    <>
      <path d="M0 -11C2 -6 8 -3 8 4C8 9 4 11 0 11S-8 9 -8 4C-8 1 -6 -1 -5 -4C-3 -3 -2.5 -2 -2 0C0 -3 1 -7 0 -11Z" fill={tone} />
      <path d="M0 2C2 4 3.5 5 3.5 7.5C3.5 9.5 2 11 0 11S-3.5 9.5 -3.5 7.5C-3.5 5 -1 5 0 2Z" fill="#ffe14d" />
    </>
  ),
  ring: (tone) => (
    <>
      <circle cy={3} r={7} fill="none" strokeWidth={6} />
      <circle cy={3} r={7} fill="none" stroke={tone} strokeWidth={3} />
      <path d="M-4 -8L0 -11L4 -8L0 -2.5Z" fill="#7fe0c8" />
    </>
  ),
  skull: (tone) => (
    <>
      <path d="M-9 -2C-9 -8 -5 -11 0 -11S9 -8 9 -2C9 2 7 4 5 5V10H-5V5C-7 4 -9 2 -9 -2Z" fill={tone} />
      <path d="M-1.7 6.5V10M1.7 6.5V10" fill="none" />
      <circle cx={-3.6} cy={-1.5} r={2.4} fill={INK} stroke="none" />
      <circle cx={3.6} cy={-1.5} r={2.4} fill={INK} stroke="none" />
    </>
  ),
  rune: (tone) => (
    <>
      <path d="M-7 10V-6L-3 -11H4L7 -7V10Z" fill={tone} />
      <path d="M-2.5 6V-6M-2.5 -5L3.5 -1M-2.5 0L3.5 4" fill="none" strokeWidth={2} strokeLinecap="round" />
    </>
  ),
  star: path("M0 -11L3.2 -4.4L10.5 -3.4L5.2 1.7L6.5 8.9L0 5.5L-6.5 8.9L-5.2 1.7L-10.5 -3.4L-3.2 -4.4Z"),
  dash: path("M-11 -2H9L11 0L9 2H-11Z"),
  swirl: (tone) => (
    <>
      <path d="M1 1C-2 1 -2 -4 2 -4C8 -4 8 6 0 6C-10 6 -10 -9 1 -10" fill="none" strokeWidth={6.4} strokeLinecap="round" />
      <path d="M1 1C-2 1 -2 -4 2 -4C8 -4 8 6 0 6C-10 6 -10 -9 1 -10" fill="none" stroke={tone} strokeWidth={3.2} strokeLinecap="round" />
    </>
  ),
  eye: (tone) => (
    <>
      <path d="M-11 0C-6 -8 6 -8 11 0C6 8 -6 8 -11 0Z" fill="#fff" />
      <circle r={4.6} fill={tone} />
      <circle r={1.8} fill={INK} stroke="none" />
    </>
  ),
  question: text("?", 22),
  zzz: text("Zz", 16),
} satisfies Record<string, (tone: string) => ReactNode>;

export type GlyphName = keyof typeof GLYPHS;

export function Glyph({ name, tone }: { name: GlyphName; tone: string }) {
  return (
    <svg aria-hidden viewBox="-13 -13 26 26" className="block size-full overflow-visible" stroke={INK} strokeWidth={1.6} strokeLinejoin="round">
      {GLYPHS[name](tone)}
    </svg>
  );
}
