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
  shield: (tone) => (
    <>
      <path d="M0 -11L10 -8V0C10 6 4 9 0 11C-4 9 -10 6 -10 0V-8Z" fill={tone} />
      <path d="M0 -7V7M-6 -1H6" fill="none" strokeWidth={2.4} />
    </>
  ),
  drop: path("M0 -10C4 -3 7 0 7 4A7 6.5 0 0 1 -7 4C-7 0 -4 -3 0 -10Z"),
  // Its blade points left, and its handle ends at the bottom: Scythe swings it round there.
  scythe: (tone) => (
    <>
      <path d="M0 13C1.6 5 -1.2 -3 0 -10.5M0.8 3H4" fill="none" strokeWidth={3} strokeLinecap="round" />
      <path d="M0 13C1.6 5 -1.2 -3 0 -10.5M0.8 3H4" fill="none" stroke="#a8703a" strokeWidth={1.4} strokeLinecap="round" />
      <path d="M1.8 -11.8C-5 -14.5 -12 -11 -13.5 -2C-10 -7 -5 -8.6 1.2 -7.4Z" fill={tone} strokeWidth={1.1} />
      <path d="M-11.6 -5.6C-8.5 -9 -4.5 -10.2 0 -9.6" fill="none" stroke="#fff" strokeWidth={0.9} />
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
      <path d="M-5 -8.5L-2.5 -11.5H2.5L5 -8.5L0 -2.5Z" fill="#f0303c" />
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
  cucumber: (tone) => (
    <g transform="rotate(-35)">
      <path d="M-12 0C-12 -4.5 -6 -5.5 0 -5.5S11 -5 12 0S6 5.5 0 5.5S-12 4.5 -12 0Z" fill={tone} />
      <path d="M-8 -2.4H-4M-1 -3H4M-5 0.6H0M3 0.6H8M-8 2.8H-5M-1 3.2H4" fill="none" stroke="#d6f5a8" strokeLinecap="round" />
      <path d="M12 0L13.5 -2" fill="none" strokeWidth={2.4} strokeLinecap="round" />
    </g>
  ),
  carrot: (tone) => (
    <>
      <path d="M-6 -1L-13 -5L-10 0L-13 5L-6 1Z" fill="#3fbf5a" />
      <path d="M12 0C6 5 0 6 -5 5C-8 3 -8 -3 -5 -5C0 -6 6 -5 12 0Z" fill={tone} />
      <path d="M-2 -5V-2M2 5V2M5 -3.6V-1.4" fill="none" />
    </>
  ),
  shell: (tone) => (
    <>
      <path d="M-11 5C-11 -13 11 -13 11 5Z" fill={tone} />
      <path d="M-4 -3L0 -5.5L4 -3V1L0 3.5L-4 1ZM-4 -3L-8 -5M4 -3L8 -5M0 -5.5V-8.5M-4 1L-7 5M4 1L7 5" fill="none" />
      <path d="M-12.5 5H12.5V8.5H-12.5Z" fill="#ffe08a" />
    </>
  ),
  impact: path("M0 -12L2.6 -5L9 -9L6 -2.4L12.5 1L5.6 3L7.5 10L1.5 5.6L-3 12L-3.6 5L-10.5 7L-6.4 1.4L-12.5 -3L-5.4 -3.4L-7 -10L-1.8 -5.4Z"),
  astra: (tone) => (
    <>
      <path d="M-12 -1H5V1H-12Z" fill="#8a4a1f" />
      <path d="M12 -9C1 -9 1 9 12 9C7 5 7 -5 12 -9Z" fill={tone} />
      <path d="M4 -3L12.5 0L4 3Z" fill="#ff4d5e" />
      <path d="M-12 -1L-13.5 -5H-8L-5 0L-8 5H-13.5L-12 1Z" fill="#fff" />
    </>
  ),
  ink: path("M0 -11C2 -7 5 -8 8 -9C9 -6 6 -4 11 -1C12 3 7 2 7 5C8 9 4 8 2 7C1 12 -3 12 -3 7C-6 9 -10 9 -8 5C-13 4 -12 -1 -7 -1C-11 -6 -7 -9 -4 -6C-3 -8 -2 -10 0 -11Z"),
  horns: (tone) => (
    <>
      <path d="M-6 0C-13 1 -14 -7 -9 -12C-9.5 -7 -7 -5 -4 -5ZM6 0C13 1 14 -7 9 -12C9.5 -7 7 -5 4 -5Z" fill="#ffd23f" />
      <path d="M-7 9V0C-7 -9 7 -9 7 0V9L3 6V2L0 4L-3 2V6Z" fill={tone} />
    </>
  ),
  mouth: (tone) => (
    <>
      <path d="M-11 0C-7 -7 -3 -9 0 -5.5C3 -9 7 -7 11 0C7 9 -7 9 -11 0Z" fill={tone} />
      <path d="M-7 0C-3 -3 3 -3 7 0C3 4 -3 4 -7 0Z" fill={INK} />
    </>
  ),
  orb: (tone) => (
    <>
      <path d="M-7 11L-5 6H5L7 11Z" fill="#ffd23f" />
      <circle cy={-1.5} r={9} fill={tone} />
      <path d="M-4 1C-2 -2 1 2 4 -1" fill="none" stroke="#fff" strokeLinecap="round" />
      <circle cx={-3.4} cy={-5} r={1.8} fill="#fff" stroke="none" />
    </>
  ),
  sandal: (tone) => (
    <>
      <path d="M-4 3C-12 2 -13.5 -6 -10 -12C-8.5 -9 -6 -9 -4 -9C-5 -7 -3 -6 -1 -6C-2 -3 -1 0 0 3Z" fill={tone} />
      <path d="M-7 5C-2 1 4 5 11 4C13 7 11 9 8 9H-5C-8 9 -9 7 -7 5Z" fill="#ffb02e" />
      <path d="M0 4L4 8M5 4.4L1 8.6" fill="none" />
    </>
  ),
  spear: (tone) => (
    <>
      <path d="M-13 -1H5V1H-13Z" fill="#8a4a1f" />
      <path d="M3 0L5 -4.5C9 -3.6 11 -2 13 0C11 2 9 3.6 5 4.5Z" fill={tone} />
      <path d="M3 -2.5V2.5" fill="none" stroke="#ff4d5e" strokeWidth={3} />
    </>
  ),
  chaos: (tone) => (
    <>
      {[0, 45, 90, 135].map((turn) => (
        <path key={turn} d="M-1.2 -6.5H-3.6L0 -12.5L3.6 -6.5H1.2V6.5H3.6L0 12.5L-3.6 6.5H-1.2Z" fill={tone} transform={`rotate(${turn}) scale(${turn % 90 ? 0.82 : 1})`} />
      ))}
      <circle r={3.4} fill="#ff4d5e" />
    </>
  ),
  moon: (tone) => (
    <>
      <path d="M3 -11.5A11.5 11.5 0 1 0 11.5 5A9.5 9.5 0 0 1 3 -11.5Z" fill={tone} />
      <path d="M8 -9L9 -6.5L11.5 -6L9.5 -4.2L10 -1.6L8 -3L6 -1.6L6.5 -4.2L4.5 -6L7 -6.5Z" fill="#ffe14d" strokeWidth={1.2} />
    </>
  ),
  cowbell: (tone) => (
    <>
      <path d="M-4 -8C-4 -13 4 -13 4 -8" fill="none" strokeWidth={2.4} />
      <circle cx={0} cy={10} r={3} fill="#c23b4a" />
      <path d="M-6 -8H6L10.5 8.5C4 10.5 -4 10.5 -10.5 8.5Z" fill={tone} />
      <path d="M-9 4C-3 5.5 3 5.5 9 4M-4 -4L-5.5 0" fill="none" />
    </>
  ),
  conch: (tone) => (
    <>
      <path d="M-11 8C-12 -1 -7 -10 1 -10C9 -10 13 -3 10 2C8 6 3 5 3 1C3 -2 6 -2 6 0C5 9 -5 12 -11 8Z" fill={tone} />
      <path d="M-8 1L-3 5M-5 -5L1 0M1 -10L3 -5" fill="none" />
    </>
  ),
  sail: (tone) => (
    <>
      <path d="M-9 -12V12" fill="none" strokeWidth={2.6} />
      <path d="M-9 -11C2 -11 10 -4 12 6C6 4 -2 4 -9 7Z" fill="#fffdf0" />
      <path d="M-9 -5.5C1 -6 7 -2 10.3 1.4L12 6C6 4 -2 4 -9 7V2C-3 -0.5 3 -0.6 8 1" fill={tone} />
    </>
  ),
  ondel: (tone) => (
    <>
      <path d="M-5 -5L-10 -11M-2 -6L-4 -13M2 -6L4 -13M5 -5L10 -11" fill="none" strokeWidth={1.4} />
      {[[-10, -11], [-4, -13], [4, -13], [10, -11]].map(([x, y], i) => (
        <circle key={x} cx={x} cy={y} r={1.9} fill={i % 2 ? "#3fae5a" : "#ff4d5e"} strokeWidth={1.1} />
      ))}
      <path d="M-9 -1C-9 -8 9 -8 9 -1V4C9 9 5 12 0 12S-9 9 -9 4Z" fill="#e8364a" />
      <path d="M-9 -1L-7 -7L-3.5 -4L0 -8L3.5 -4L7 -7L9 -1Z" fill={tone} />
      <circle cx={-4} cy={2.4} r={2.4} fill="#fff" />
      <circle cx={4} cy={2.4} r={2.4} fill="#fff" />
      <circle cx={-3.6} cy={2.6} r={1} fill={INK} stroke="none" />
      <circle cx={4.4} cy={2.6} r={1} fill={INK} stroke="none" />
      <path d="M-5 6.6C-3 5.4 -1.5 6.6 0 6.6S3 5.4 5 6.6" fill="none" strokeWidth={2} />
      <path d="M-3 9C-1 10 1 10 3 9" fill="none" />
    </>
  ),
  caping: (tone) => (
    <>
      <path d="M0 -9L13 5C7 10 -7 10 -13 5Z" fill={tone} />
      <path d="M0 -9L-5 8M0 -9L5 8M-7.5 -1C-3 1.5 3 1.5 7.5 -1" fill="none" />
    </>
  ),
  kamboja: (tone) => (
    <>
      {[0, 72, 144, 216, 288].map((turn) => (
        <path key={turn} d="M0 0C-7 -3 -6 -12 0 -12C6 -12 6 -4 0 0Z" fill={tone} transform={`rotate(${turn})`} />
      ))}
      <circle r={3.4} fill="#ffcb2f" stroke="none" />
    </>
  ),
  candi: (tone) => (
    <>
      <path d="M-11 11V6.5H-8.5V2.5H-6.5V-1.5H-4.8V-5.5H-2.6L0 -12.5L2.6 -5.5H4.8V-1.5H6.5V2.5H8.5V6.5H11V11Z" fill={tone} strokeWidth={1.2} />
      <path d="M-8.5 6.5H8.5M-6.5 2.5H6.5M-4.8 -1.5H4.8" fill="none" strokeWidth={0.9} />
      <path d="M-2.2 11V7C-2.2 4.5 2.2 4.5 2.2 7V11Z" fill={INK} stroke="none" />
    </>
  ),
  windmill: (tone) => (
    <>
      <path d="M-5 12L-3.4 -3C-3 -7 3 -7 3.4 -3L5 12Z" fill="#fff" />
      <path d="M-1.6 12V8C-1.6 6 1.6 6 1.6 8V12Z" fill="#8a4a1f" />
      <g className="fx-sails">
        {[0, 90, 180, 270].map((turn) => (
          <path key={turn} d="M0 0V-12M0 -11.5H4.4V-3H0" fill={tone} transform={`translate(0 -3) rotate(${turn + 20})`} />
        ))}
      </g>
      <circle cy={-3} r={1.6} fill={INK} stroke="none" />
    </>
  ),
  shoe: (tone) => (
    <>
      <path d="M-8 -11H2V0C7 0 12 3 12 8H-8Z" fill={tone} />
      <path d="M-9 8H12.5V12H-9Z" fill="#5b6275" />
      <path d="M-8 -7H2M-8 -3H2" fill="none" />
      <circle cx={5} cy={4.4} r={1.1} fill={INK} stroke="none" />
      <circle cx={8.6} cy={5.4} r={1.1} fill={INK} stroke="none" />
    </>
  ),
  helm: (tone) => (
    <>
      <path d="M-6 1C-13 0 -14 -7 -12 -12C-10 -9 -8 -9 -6 -8ZM6 1C13 0 14 -7 12 -12C10 -9 8 -9 6 -8Z" fill="#fff" />
      <path d="M-7.5 9V-1C-7.5 -11 7.5 -11 7.5 -1V9L3 11V4H1.4V8H-1.4V4H-3V11Z" fill={tone} />
      <path d="M-7 0H7" fill="none" />
    </>
  ),
  rainbow: (tone) => (
    <>
      <path d="M-10 8A10 10 0 0 1 10 8" fill="none" strokeWidth={9.6} />
      <path d="M-12 8A12 12 0 0 1 12 8" fill="none" stroke={tone} strokeWidth={2.6} />
      <path d="M-9.6 8A9.6 9.6 0 0 1 9.6 8" fill="none" stroke="#ffd23f" strokeWidth={2.6} />
      <path d="M-7.2 8A7.2 7.2 0 0 1 7.2 8" fill="none" stroke="#5cc6f0" strokeWidth={2.6} />
      <path d="M-13 10C-14 6 -9 5 -8.5 7C-5 6 -5 11 -8 11H-11ZM13 10C14 6 9 5 8.5 7C5 6 5 11 8 11H11Z" fill="#fff" />
    </>
  ),
  horseshoe: (tone) => (
    <>
      <path d="M-9 10L-5 10C-4 6 -5.5 4 -5.5 0A5.5 5.5 0 0 1 5.5 0C5.5 4 4 6 5 10L9 10C9 6 10.5 4 10.5 -1A10.5 10.5 0 0 0 -10.5 -1C-10.5 4 -9 6 -9 10Z" fill={tone} />
      {[[-7.6, 3], [-7, -4], [0, -8], [7, -4], [7.6, 3]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r={0.9} fill={INK} stroke="none" />
      ))}
    </>
  ),
  /** A link of a chain that runs from left to right. */
  link: (tone) => (
    <>
      <rect x={-12} y={-6} width={24} height={12} rx={6} fill="none" strokeWidth={7} />
      <rect x={-12} y={-6} width={24} height={12} rx={6} fill="none" stroke={tone} strokeWidth={3.8} />
    </>
  ),
  acorn: (tone) => (
    <>
      <path d="M-8 -2C-8 6 -3 9 0 12C3 9 8 6 8 -2Z" fill={tone} />
      <path d="M-10 -2C-10 -10 10 -10 10 -2Z" fill="#8a5a2b" />
      <path d="M0 -8V-12M-5 -4H-3M-1 -5.5H1M3 -4H5" fill="none" strokeLinecap="round" />
    </>
  ),
  mug: (tone) => (
    <>
      <path d="M6 -4H11C13 -4 13 6 11 6H6" fill="none" strokeWidth={5} />
      <path d="M6 -4H11C13 -4 13 6 11 6H6" fill="none" stroke="#b8763a" strokeWidth={2.2} />
      <path d="M-8 -5H7V11H-8Z" fill="#b8763a" />
      <path d="M-8 -1H7M-8 7H7" fill="none" stroke="#c9d3e6" strokeWidth={2.2} />
      <path d="M-10 -4C-12 -9 -7 -11 -5 -9C-3 -13 3 -13 4 -9C8 -11 11 -7 8 -4C6 -2 5 -4 3 -4V0H0V-4Z" fill={tone} />
    </>
  ),
  fang: path("M-8 -10H8C8 0 4 7 0 12C-4 7 -8 0 -8 -10Z"),
  longship: (tone) => (
    <>
      <path d="M0 -12V4" fill="none" strokeWidth={2.4} />
      <path d="M-8 -11H8C10 -7 10 -4 8 0H-8C-6 -4 -6 -7 -8 -11Z" fill={tone} />
      <path d="M-3 -11C-1 -7 -1 -4 -3 0M3 -11C5 -7 5 -4 3 0" fill="none" stroke="#ff5a5f" strokeWidth={2.4} />
      <path d="M-12 -1C-11 3 -9 4 -7 4H7C9 4 11 3 12 -3C14 4 10 11 5 11H-5C-10 11 -13 5 -12 -1Z" fill="#a8642f" />
    </>
  ),
  snake: (tone) => (
    <>
      <path d="M-10 9C-1 13 4 6 -1 2C-7 -2 -4 -9 3 -8" fill="none" strokeWidth={7.6} strokeLinecap="round" />
      <path d="M-10 9C-1 13 4 6 -1 2C-7 -2 -4 -9 3 -8" fill="none" stroke={tone} strokeWidth={4.4} strokeLinecap="round" />
      <path d="M1 -12C7 -14 12 -10 12 -7C10 -3 4 -3 1 -5Z" fill={tone} />
      <path d="M1 -11L0 -14L3.4 -12.6L5 -14.5L6.8 -12.4Z" fill="#ffd23f" strokeWidth={1.1} />
      <circle cx={6.6} cy={-8.6} r={1.2} fill={INK} stroke="none" />
    </>
  ),
  // Points right, and its hilt is at the left: Duel swings it from there.
  rapier: (tone) => (
    <>
      <path d="M-5 -0.9L13.5 0L-5 0.9Z" fill={tone} strokeWidth={1.1} />
      <path d="M-11.5 -1.1H-5V1.1H-11.5Z" fill="#8a4a1f" strokeWidth={1.1} />
      <path d="M-11 1C-10 5 -6 5 -5 3" fill="none" strokeWidth={2.6} strokeLinecap="round" />
      <path d="M-11 1C-10 5 -6 5 -5 3" fill="none" stroke="#ffd23f" strokeWidth={1.2} strokeLinecap="round" />
      <path d="M-6 -4.2C-2.6 -3.4 -2.6 3.4 -6 4.2Z" fill="#ffd23f" strokeWidth={1.1} />
      <circle cx={-12} r={1.5} fill="#ffd23f" strokeWidth={1.1} />
    </>
  ),
  remora: (tone) => (
    <>
      <path d="M-7 1L-13 -4L-11 1L-13 6Z" fill={tone} />
      <path d="M-3 5L-5 10L3 5.5Z" fill={tone} />
      <path d="M-8 1C-5 -4 6 -5 12 1C7 7 -4 7 -8 1Z" fill={tone} />
      <path d="M0 -3C0 -8 11 -7.5 10.5 -2Z" fill="#ffe0b0" />
      <path d="M3 -6V-3M5.6 -6.4V-3M8.2 -5.6V-2.6" fill="none" strokeWidth={1.1} />
      <circle cx={7.6} cy={0.8} r={1.2} fill={INK} stroke="none" />
      <path d="M9 4C8 4.6 7 4.4 6.4 3.6" fill="none" strokeWidth={1.1} />
    </>
  ),
  cannonball: (tone) => (
    <>
      <path d="M-13 -5H-5M-14 0H-5M-13 5H-5" fill="none" strokeWidth={4} strokeLinecap="round" />
      <path d="M-13 -5H-5M-14 0H-5M-13 5H-5" fill="none" stroke="#ffb02e" strokeWidth={1.8} strokeLinecap="round" />
      <circle cx={3} r={9} fill={tone} />
      <path d="M-1.5 -3C-0.5 -5.5 2 -6.4 4 -6" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" />
    </>
  ),
  teacup: (tone) => (
    <>
      <path d="M6 -2C13 -4 13 5 4.5 4.5" fill="none" strokeWidth={4.6} />
      <path d="M6 -2C13 -4 13 5 4.5 4.5" fill="none" stroke={tone} strokeWidth={1.8} />
      <ellipse cx={-1} cy={9} rx={11} ry={2.6} fill={tone} />
      <path d="M-10 -4H8C8 4 4 8.5 -1 8.5S-10 4 -10 -4Z" fill={tone} />
      <path d="M-9.4 0H7.4L6.6 3H-8.6Z" fill="#ff7fb6" strokeWidth={1} />
      <ellipse cx={-1} cy={-4} rx={9} ry={2.4} fill="#b8763a" />
      <path d="M-4 -8C-6 -10 -2 -11 -4 -13M2 -8C0 -10 4 -11 2 -13" fill="none" strokeLinecap="round" />
    </>
  ),
  // Toes up. Track draws it on the spaces where Bunyan has been.
  bootprint: (tone) => (
    <>
      <path d="M-5.5 -4C-7 -13.5 6.5 -14 6.5 -5C6.5 -1 4.5 0 4.5 4H-4C-4 0 -5 -1 -5.5 -4Z" fill={tone} />
      <path d="M-4 6.4H4.5V9.6C4.5 13.6 -4 13.6 -4 9.6Z" fill={tone} />
      <path d="M-3.4 -7H4M-3.6 -3.6H4.4M-2.6 -0.2H3.4M-1.6 9.6H2" fill="none" strokeWidth={1.4} strokeLinecap="round" />
    </>
  ),
  whale: (tone) => (
    <>
      <path d="M-5 -6C-5 -10 -9 -12 -11 -9M-5 -6C-5 -10 -1 -12 1 -9" fill="none" strokeWidth={3.8} strokeLinecap="round" />
      <path d="M-5 -6C-5 -10 -9 -12 -11 -9M-5 -6C-5 -10 -1 -12 1 -9" fill="none" stroke="#7fd4ff" strokeWidth={1.6} strokeLinecap="round" />
      <path d="M-13 2C-13 -5 -5 -6.5 0 -5C5 -3.4 6 1 8.4 0C9.6 -0.6 9 -3 6.4 -6C9 -7 10.6 -6 11 -4.4C11.6 -6 13 -6.4 14 -5C13.6 1 11 7.6 4 8.6C-4 9.8 -13 9 -13 2Z" fill={tone} />
      <path d="M-12.4 4.4C-9 5.6 -6 5 -4.4 2.6M-3 8.6C-2 6.6 0 6 2 6.6" fill="none" strokeWidth={1.3} strokeLinecap="round" />
      <circle cx={-4.6} cy={0} r={1.1} fill={INK} stroke="none" />
    </>
  ),
  porridge: (tone) => (
    <>
      <path d="M5 -3L10 -12" fill="none" strokeWidth={4.4} strokeLinecap="round" />
      <path d="M5 -3L10 -12" fill="none" stroke="#d9925c" strokeWidth={2} strokeLinecap="round" />
      <path d="M-11 -2H11C11 6 6 10 0 10S-11 6 -11 -2Z" fill={tone} />
      <path d="M-10.4 1.6C-6 4 -4 0.6 0 2.6S7 4 10.4 1.6" fill="none" stroke="#fff" strokeWidth={1.8} />
      <ellipse cy={-2} rx={11} ry={3} fill="#fff1c9" />
      <path d="M-6 -7C-8 -9 -4 -10 -6 -12M0 -7C-2 -9 2 -10 0 -12" fill="none" strokeLinecap="round" />
    </>
  ),
  // Without its hands: Toll turns those.
  clock: (tone) => (
    <>
      <circle r={12} fill={tone} />
      <circle r={9.6} fill="#fffaf0" strokeWidth={1.2} />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d={`M0 -8.6V${i % 3 ? -7.6 : -6.6}`} fill="none" strokeWidth={i % 3 ? 0.9 : 1.6} transform={`rotate(${i * 30})`} />
      ))}
    </>
  ),
  slipper: (tone) => (
    <>
      <path d="M-11.5 -8C-7 -8 -6 0 1 1.6C7 3 12 3 12.5 7.6H1C-4 7 -7 4 -8.6 1.6L-9 8H-11.4Z" fill={tone} />
      <path d="M-8.6 -4C-6.6 0 -4 2.6 0 3.8" fill="none" stroke="#fff" strokeWidth={1.4} strokeLinecap="round" />
    </>
  ),
  pact: (tone) => (
    <>
      <path d="M-7 -8H9V9H-7Z" fill="#ffeeb8" />
      <path d="M-9 -11H7C10 -11 10 -7 7 -7H-9C-12 -7 -12 -11 -9 -11ZM-7 7H9C12 7 12 11 9 11H-7C-10 11 -10 7 -7 7Z" fill="#f0c878" />
      <path d="M-4 -4H6M-4 -1H6M-4 2H-1" fill="none" strokeWidth={1.3} strokeLinecap="round" />
      <path d="M1 1L3 2.6L5.6 0.6L5.8 3.4L9 4L6.6 6L7 9L4 7.6L1.4 9L1.8 6L-0.6 4L1.8 3.6Z" fill={tone} strokeWidth={1.2} />
    </>
  ),
  spring: (tone) => (
    <>
      <path d="M-7 10H7L-6 5.4L6 2L-6 -1.4L6 -5L-6 -9.4H7" fill="none" strokeWidth={5.4} strokeLinecap="round" />
      <path d="M-7 10H7L-6 5.4L6 2L-6 -1.4L6 -5L-6 -9.4H7" fill="none" stroke={tone} strokeWidth={2.4} strokeLinecap="round" />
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
