import { Fragment, type CSSProperties, type ReactNode } from "react";
import type { Point } from "@/lib/board";
import { isOnce, RACERS } from "@/lib/content";
import { effectAt, isDrag, isMidnight, isSpeared, LAUGHS, originOf, targetsOf } from "@/lib/effects";
import type { GameEvent } from "@/lib/protocol";
import { UNDER_MS } from "@/lib/usePlayback";
import { Glyph } from "./Glyph";
import { RacerFace } from "./RacerFace";

const INK = "#141414";
/** The card's words come first; a once-per-race ability also gets a big entrance. Seconds. */
const DELAY = 0.5;
const DELAY_ONCE = 1.7;

/** When the giant's foot hits, and when the racer lands. As fx-leg-kick and kicked in globals.css. Seconds. */
const KICK_HITS = 0.9;
const KICK_LANDS = 1.5;

/** Something that flies from one point to another, over an arc. */
function Flying({ from, to, size, delay, time = 0.75, lift = 0, turn = 0, spin = 0, children }: { from: Point; to: Point; size: number; delay: number; time?: number; lift?: number; turn?: number; spin?: number; children: ReactNode }) {
  const style = {
    left: from.x,
    top: from.y,
    width: size,
    height: size,
    "--dx": `${to.x - from.x}px`,
    "--dy": `${to.y - from.y}px`,
    "--lift": `${-lift}px`,
    "--turn": `${turn}deg`,
    "--spin": `${spin}deg`,
    animationDelay: `${delay}s`,
    animationDuration: `${time}s`,
  } as CSSProperties;
  return (
    <span className="fx-flying" style={style}>
      {children}
    </span>
  );
}

const angle = (a: Point, b: Point) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
const around = (p: Point, degrees: number, r: number): Point => ({ x: p.x + r * Math.cos((degrees * Math.PI) / 180), y: p.y + r * Math.sin((degrees * Math.PI) / 180) });

/** Held out from one point to another, a scythe is drawn back and then sweeps through that one, downwards. */
function Scythe({ from, to, size, delay, children }: { from: Point; to: Point; size: number; delay: number; children: ReactNode }) {
  // From the end of its handle to the middle of its blade, in the glyph's own units (26 across).
  const [x, y] = [7, 22.5];
  const side = to.x > from.x ? 1 : -1;
  const aim = angle(from, to);
  const reach = (Math.hypot(x, y) * size) / 26;
  const hand = around(to, aim + 180, reach);
  const style = {
    left: hand.x - size / 2,
    top: hand.y - size,
    width: size,
    height: size,
    "--aim": `${aim + 90 - side * ((Math.atan2(x, y) * 180) / Math.PI)}deg`,
    "--side": side,
    "--delay": `${delay}s`,
  } as CSSProperties;
  const mirror = { transform: `scaleX(${-side})` };
  return (
    <>
      {/* What its blade leaves in the air: an arc around the hand. */}
      <svg aria-hidden viewBox="-13 -13 26 26" className="fx-slash" style={style}>
        <g style={mirror} fill="none">
          <path d="M13 -7.2A24 24 0 0 0 -18.5 -2.2" pathLength={1} stroke={INK} strokeWidth={4} />
          <path d="M13 -7.2A24 24 0 0 0 -18.5 -2.2" pathLength={1} stroke="#fff" strokeWidth={2.4} />
        </g>
      </svg>
      <span className="fx-scythe" style={style}>
        <span className="block size-full" style={mirror}>
          {children}
        </span>
      </span>
    </>
  );
}

/** Seconds the reaching arm takes, and how much of that it spends growing. As fx-reach in globals.css. */
const REACH = 0.95;
const GROWING = 0.55;

/** Points along an arm that bends from a over b to c, this far apart, each with the way it goes there and the moment the arm's tip gets there. */
function along(a: Point, b: Point, c: Point, gap: number) {
  const n = 60;
  const points = Array.from({ length: n + 1 }, (_, i): Point => {
    const [t, u] = [i / n, 1 - i / n];
    return { x: u * u * a.x + 2 * u * t * b.x + t * t * c.x, y: u * u * a.y + 2 * u * t * b.y + t * t * c.y };
  });
  const run = [0];
  for (let i = 1; i <= n; i++) run.push(run[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  const count = Math.max(3, Math.round(run[n] / gap));
  return Array.from({ length: count }, (_, k) => {
    const part = (k + 0.5) / count;
    const i = Math.min(n - 1, Math.max(1, run.findIndex((r) => r >= part * run[n])));
    const turn = angle(points[i - 1], points[i + 1]);
    // The arm eases in and out, so its tip isn't at half the way at a quarter of the time.
    return { ...points[i], turn, after: (REACH * GROWING * Math.acos(1 - 2 * part)) / Math.PI };
  });
}

function Ring({ at, size, tone, delay }: { at: Point; size: number; tone: string; delay: number }) {
  return <span className="fx-ring" style={{ left: at.x, top: at.y, width: size, height: size, borderColor: tone, animationDelay: `${delay}s` }} />;
}

/** A racer's soul: a little ghost with its face, under a halo, that sways as it floats up. */
function Soul({ racerId, at, size, rise }: { racerId: string; at: Point; size: number; rise: number }) {
  const racer = RACERS.find((r) => r.id === racerId);
  return (
    <span className="fx-soul" style={{ left: at.x, top: at.y, width: size, height: size * 1.5, "--rise": `${-rise}px` } as CSSProperties}>
      <span className="fx-sway">
        <svg viewBox="0 0 40 60" className="absolute inset-0 size-full overflow-visible" stroke={INK} strokeWidth={2} strokeLinejoin="round">
          <path d="M3 28C3 6 37 6 37 28V50C37 58 31 58 29 52C27 47 23 47 21 53C19 60 14 59 12 53C10 48 3 58 3 48Z" fill="#eef6ff" />
          <ellipse cx={20} cy={4} rx={11} ry={3.5} fill="none" stroke={INK} strokeWidth={6} />
          <ellipse cx={20} cy={4} rx={11} ry={3.5} fill="none" stroke="#ffd23f" strokeWidth={2.6} />
        </svg>
        {racer && (
          <span className="fx-soul-face">
            <RacerFace racer={racer} className="size-full" />
          </span>
        )}
      </span>
    </span>
  );
}

/** Two rows of teeth that snap shut on a racer. */
function Jaws({ at, cell, delay }: { at: Point; cell: number; delay: number }) {
  return [1, -1].map((side) => (
    <span key={side} className="fx-jaw" style={{ left: at.x, top: at.y, width: cell * 3, height: cell * 1.3, "--side": side, animationDelay: `${delay}s` } as CSSProperties}>
      <svg viewBox="-30 -26 60 26" className="size-full overflow-visible" stroke={INK} strokeWidth={2.4} strokeLinejoin="round">
        <path d="M-30 -8C-30 -32 30 -32 30 -8Z" fill="#e8364a" />
        <path d="M-28 -9L-22 0L-15 -9L-7.5 2L0 -9L7.5 2L15 -9L22 0L28 -9Z" fill="#fff" />
      </svg>
    </span>
  ));
}

/** Davy Jones throws his anchor: the chain runs out behind it link by link, and it hooks the target. */
function AnchorChain({ from, to, cell, delay, tone }: { from: Point; to: Point; cell: number; delay: number; tone: string }) {
  // On the same space there is hardly any distance, so the chain always goes over in an arc.
  const bend = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - cell * 1.7 };
  const links = along(from, bend, to, cell * 0.36);
  const hook = cell * 1.15;
  return (
    <>
      {links.map((at, k) => (
        <span key={k} className="fx-link" style={{ left: at.x, top: at.y, width: cell * 0.5, height: cell * (k % 2 ? 0.26 : 0.5), rotate: `${at.turn}deg`, animationDelay: `${delay + at.after}s` }}>
          <Glyph name="link" tone={k % 2 ? "#6d7588" : tone} />
        </span>
      ))}
      <span className="fx-hook" style={{ width: hook, height: hook, offsetPath: `path("M${from.x} ${from.y}Q${bend.x} ${bend.y} ${to.x} ${to.y}")`, animationDelay: `${delay}s`, animationDuration: `${REACH * GROWING}s` }}>
        <Glyph name="anchor" tone={tone} />
      </span>
      <Ring at={to} size={cell * 2.6} tone={tone} delay={delay + REACH * GROWING} />
    </>
  );
}

/** The ground breaks open where a racer goes under or comes up. */
export function Clods({ at, cell, delay }: { at: Point; cell: number; delay: number }) {
  return Array.from({ length: 8 }, (_, i) => {
    const side = (i - 3.5) / 3.5;
    return (
      <Flying key={i} from={{ x: at.x, y: at.y + cell * 0.4 }} to={{ x: at.x + side * cell * 1.3, y: at.y + cell * 0.7 }} size={cell * (0.2 + (i % 3) * 0.07)} delay={delay + (i % 3) * 0.05} time={0.5} lift={cell * (1.4 - Math.abs(side) * 0.6)}>
        <span className="fx-clod" />
      </Flying>
    );
  });
}

/** Njord fills his sails: the wind sweeps over the board, ahead or back, and his ship runs before it. */
function Gale({ from, cell, width, height, delay, tone, back, glyph }: { from: Point; cell: number; width: number; height: number; delay: number; tone: string; back: boolean; glyph: ReactNode }) {
  const [a, b] = back ? [width + cell, -cell * 2] : [-cell * 2, width + cell];
  return (
    <>
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className="fx-gust" style={{ top: ((i * 4) % 9 + 0.5) * (height / 9), width: cell * (3 + (i % 3)), height: cell * 0.7, "--a": `${a}px`, "--b": `${b}px`, animationDelay: `${delay + i * 0.045}s` } as CSSProperties}>
          <svg viewBox="0 0 80 14" className="size-full overflow-visible" fill="none" strokeLinecap="round" style={back ? { transform: "scaleX(-1)" } : undefined}>
            {[INK, tone].map((c, k) => (
              <path key={c} d="M0 11H66C76 11 76 1 68 1C62 1 62 7 67 7M14 5H50" stroke={c} strokeWidth={k ? 2.8 : 6} />
            ))}
          </svg>
        </span>
      ))}
      <Flying from={{ x: a, y: from.y }} to={{ x: b, y: from.y }} size={cell * 2} delay={delay} time={0.95} lift={cell * 0.4}>
        <span className="block size-full" style={back ? { transform: "scaleX(-1)" } : undefined}>
          {glyph}
        </span>
      </Flying>
    </>
  );
}

const FAIRY = ["#d6a8ff", "#8ff0ff", "#fff6a8"];

/** A fairy ring takes a racer in or lets it out: a whirling portal, and sparks that are drawn in or thrown out. */
function Portal({ at, cell, out }: { at: Point; cell: number; /** The racer comes out here. */ out: boolean }) {
  return (
    <>
      <span className={`fx-portal ${out ? "out" : ""}`} style={{ left: at.x, top: at.y, width: cell * 2.1, height: cell * 2.1 }}>
        <svg viewBox="-20 -20 40 40" className="size-full overflow-visible" fill="none" strokeLinecap="round">
          <circle r={18} fill="#2b1259" stroke={INK} strokeWidth={2} />
          {[0, 120, 240].map((turn, i) => (
            <path key={turn} d="M0 -2C6 -4 10 2 6 8C1 15 -11 12 -14 3" stroke={FAIRY[i]} strokeWidth={3} transform={`rotate(${turn})`} />
          ))}
          <circle r={18} stroke={FAIRY[0]} strokeWidth={1.6} strokeDasharray="4 5" />
        </svg>
      </span>
      {Array.from({ length: 12 }, (_, i) => {
        const [rim, middle] = [around(at, i * 30, cell * (1.5 + (i % 3) * 0.3)), around(at, i * 30 + 90, cell * 0.2)];
        return (
          <Flying key={i} from={out ? middle : rim} to={out ? rim : middle} size={cell * (0.2 + (i % 3) * 0.08)} delay={(out ? 0.15 : 0) + (i % 4) * 0.07} time={0.5}>
            <span className="fx-spark" style={{ background: FAIRY[i % 3] }} />
          </Flying>
        );
      })}
    </>
  );
}

/** The giant's leg, drawn with the ball of its foot on 0 0 and coming from above. */
function GiantLeg({ at, turn, size, away }: { at: Point; turn: number; size: number; /** It has kicked, and is pulled back up. */ away: boolean }) {
  return (
    <span className="fx-leg" style={{ left: at.x, top: at.y, width: size, height: size, rotate: `${turn}deg` }}>
      <svg viewBox="0 0 100 100" className={`size-full overflow-visible ${away ? "fx-leg-away" : "fx-leg-kick"}`} stroke={INK} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">
        <path d="M-62 -420H22L8 -96H-46Z" fill="#3f6fd1" />
        <path d="M-30 -300L-24 -130M-4 -330L-8 -150" fill="none" stroke="#2c4f9e" strokeWidth={5} />
        <path d="M-60 -210L-18 -216L-14 -172L-56 -168Z" fill="#ffd23f" />
        <path d="M-50 -204L-46 -174M-26 -208L-24 -178" fill="none" strokeWidth={2} strokeDasharray="5 5" />
        <path d="M-48 -100H8V-56C38 -56 60 -40 58 -14H-52C-58 -40 -50 -70 -48 -100Z" fill="#a8642f" />
        <path d="M-54 -112H14V-90H-54Z" fill="#d9925c" />
        <path d="M-12 -74H8M-12 -60H12" fill="none" stroke="#ffd98a" strokeWidth={5} />
        <path d="M-58 -16H62V0H-58Z" fill="#5b3216" />
      </svg>
    </span>
  );
}

/** Seconds until the fire has spread over the whole board. */
const SPREAD = 1.2;

/** Fire runs along the track from Surtr, until all of it burns and he stands laughing in the middle. */
function Inferno({ racerId, from, track, cell, width, height, delay }: { racerId: string; from: Point; track: Point[]; cell: number; width: number; height: number; delay: number }) {
  const racer = RACERS.find((r) => r.id === racerId);
  const away = track.map((p) => Math.hypot(p.x - from.x, p.y - from.y));
  const furthest = Math.max(1, ...away);
  const face = Math.min(width, height) * 0.44;
  return (
    <>
      <span className="fx-sky blaze" style={{ left: from.x, top: from.y, animationDelay: `${delay}s`, animationDuration: `${SPREAD}s` }} />
      {track.map((p, i) => (
        <span key={i} className="fx-fire" style={{ left: p.x, top: p.y, width: cell * 1.5, height: cell * 1.5, animationDelay: `${delay + (away[i] / furthest) * SPREAD}s` }}>
          <span style={{ animationDuration: `${0.26 + (i % 5) * 0.04}s`, animationDelay: `${(i % 7) * -0.09}s` }}>
            <Glyph name="flame" tone={["#ff6a2b", "#ff4a1c", "#ff8f2b"][i % 3]} />
          </span>
        </span>
      ))}
      <span className="fx-laugher" style={{ left: width / 2, top: height / 2, width: face, height: face, animationDelay: `${LAUGHS[0] - 0.35}s` }}>
        {[-1, 1, 0].map((side) => (
          <span key={side} className="fx-crown" style={{ left: `${50 + side * 34}%`, scale: side ? "0.8" : "1.15" }}>
            <Glyph name="flame" tone="#ff4a1c" />
          </span>
        ))}
        {racer && (
          <span className="fx-laugh-face" style={{ animationDelay: LAUGHS.map((at) => `${at}s`).join() }}>
            <RacerFace racer={racer} className="size-full" />
          </span>
        )}
      </span>
      {LAUGHS.map((at, i) => (
        <span key={at} className="fx-ha sign-text" style={{ left: width / 2 + (i - 1) * face * 0.72, top: height / 2 + (i === 1 ? -0.68 : -0.42) * face, rotate: `${(i - 1) * 14}deg`, fontSize: face * (0.27 + i * 0.03), animationDelay: `${at}s` }}>
          HA!
        </span>
      ))}
    </>
  );
}

/** Seconds Jörmungandr needs to go round. As fx-slither in globals.css. */
const CIRCLE = 0.8;

/** Jörmungandr goes round his space, bites his own tail, and stands there as a wall. */
function SerpentWall({ at, cell, delay, tone }: { at: Point; cell: number; delay: number; tone: string }) {
  const r = cell * 1.05;
  const thick = cell * 0.46;
  const body = `M0 ${-r}A${r} ${r} 0 1 1 -0.01 ${-r}`;
  const draws = { animationDelay: `${delay}s`, animationDuration: `${CIRCLE}s` };
  const shut = { animationDelay: `${delay + CIRCLE}s` };
  return (
    <svg className="absolute inset-0 size-full overflow-visible" fill="none" strokeLinejoin="round">
      <g transform={`translate(${at.x} ${at.y})`}>
        <g className="fx-shut" style={shut}>
          {Array.from({ length: 14 }, (_, i) => (
            <g key={i} transform={`rotate(${(i + 0.5) * (360 / 14)}) translate(0 ${-r - thick * 0.42})`}>
              <path className="fx-fin" style={shut} d={`M${-thick * 0.34} 0L0 ${-thick * 0.75}L${thick * 0.34} 0Z`} fill="#ff5c4d" stroke={INK} strokeWidth={2.5} />
            </g>
          ))}
          <path className="fx-slither" style={draws} d={body} pathLength={1} stroke={INK} strokeWidth={thick} />
          <path className="fx-slither" style={draws} d={body} pathLength={1} stroke={tone} strokeWidth={thick - 6} />
          <path className="fx-scales" style={shut} d={body} pathLength={28} strokeDasharray="0.55 0.45" stroke="#ffe08a" strokeWidth={thick * 0.3} />
          <g className="fx-head" style={draws}>
            <g transform={`translate(0 ${-r}) scale(${cell / 50})`} stroke={INK} strokeWidth={2.5}>
              <path d="M17 0H28L32 -4M28 0L32 4" stroke="#ff3b4e" strokeLinecap="round" />
              <path d="M-12 -12C-2 -19 14 -15 21 -5C23 -2 23 2 21 5C14 15 -2 19 -12 12Z" fill={tone} />
              <circle cx={6} cy={-8} r={4.2} fill="#ffe14d" />
              <circle cx={6} cy={8} r={4.2} fill="#ffe14d" />
              <path d="M7 -10.5V-5.5M7 5.5V10.5" />
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}

/** When the blades meet, in seconds. As fx-blade in globals.css. */
const CLASHES = [0.3, 0.56, 0.82];

/** Cyrano and his rival cross rapiers, and sparks fly. */
function Duel({ at, cell, delay, children }: { at: Point; cell: number; delay: number; children: ReactNode }) {
  const long = cell * 2.9;
  const cross = { x: at.x, y: at.y - cell * 0.95 };
  return (
    <>
      {[1, -1].map((side) => (
        <span key={side} className="fx-blade" style={{ left: at.x - side * cell * 1.25, top: at.y - cell * 0.45, width: long, height: long, "--side": side, animationDelay: `${delay}s` } as CSSProperties}>
          {children}
        </span>
      ))}
      {CLASHES.flatMap((when, k) => [
        <Ring key={k} at={cross} size={cell * (1.5 + k * 0.5)} tone="#fff6a8" delay={delay + when} />,
        ...Array.from({ length: 6 }, (_, i) => (
          <Flying key={`${k}-${i}`} from={cross} to={around(cross, i * 60 + k * 30, cell * (1 + k * 0.3))} size={cell * 0.42} delay={delay + when} time={0.32} spin={160}>
            <Glyph name="star" tone={i % 2 ? "#ffd23f" : "#ffffff"} />
          </Flying>
        )),
      ])}
    </>
  );
}

/** Cinderella's clock strikes: every stroke brings it five minutes closer to twelve. */
function Toll({ at, strikes, midnight, cell, delay, tone, children }: { at: Point; strikes: number; midnight: boolean; cell: number; delay: number; tone: string; children: ReactNode }) {
  const size = cell * (midnight ? 2.9 : 2.3);
  const [before, after] = [strikes - 6, strikes - 5].map((n) => Math.min(0, n) * 30);
  const hand = (className: string, from: number, to: number, d: string, width: number) => <path className={className} style={{ "--a": `${from}deg`, "--b": `${to}deg`, animationDelay: `${delay}s` } as CSSProperties} d={d} fill="none" stroke={INK} strokeWidth={width} strokeLinecap="round" />;
  return (
    <>
      <span className="fx-rays" style={{ left: at.x, top: at.y, width: size * 1.9, height: size * 1.9, color: tone, animationDelay: `${delay}s` }} />
      <span className="fx-pop" style={{ left: at.x, top: at.y, width: size, height: size, animationDelay: `${delay}s` }}>
        <span className="fx-bong" style={{ animationDelay: `${delay + 0.4}s` }}>
          {children}
          <svg viewBox="-13 -13 26 26" className="absolute inset-0 size-full">
            {hand("fx-hand", before / 12, after / 12, "M0 1.4V-4.6", 2)}
            {hand("fx-hand", before, after, "M0 2V-7.4", 1.3)}
            <circle r={1.3} fill="#ff4d5e" stroke={INK} strokeWidth={0.8} />
          </svg>
        </span>
      </span>
      {[0, 0.16].map((later) => (
        <Ring key={later} at={at} size={size * 1.7} tone={tone} delay={delay + 0.4 + later} />
      ))}
      {midnight &&
        Array.from({ length: 9 }, (_, i) => {
          const side = (i - 4) / 4;
          return (
            <Flying key={i} from={at} to={{ x: at.x + side * cell * 3, y: at.y + cell * 2.2 }} size={cell * (i % 2 ? 0.9 : 0.6)} delay={delay + 0.4 + (i % 3) * 0.05} time={0.75} lift={-cell * 1.8} spin={side * 200}>
              <Glyph name={i % 2 ? "slipper" : "star"} tone={i % 2 ? "#bff0ff" : "#ffffff"} />
            </Flying>
          );
        })}
    </>
  );
}

const SPIRIT = "#5dffb0";

/** An Einherji rises: the underworld opens below him, and its fire lifts him up. As .token.rising in globals.css. */
function Rising({ at, gain, cell, width }: { at: Point; gain: number; cell: number; width: number }) {
  const lands = 1.6;
  const gate = { x: at.x, y: at.y + cell * 0.42 };
  return (
    <>
      <span className="fx-sky gloom" style={{ left: at.x, top: at.y, background: `radial-gradient(#140a2e55 ${cell / 6}px, #140a2ed9 ${(cell * 4) / 6}px)` }} />
      <span className="fx-gate" style={{ left: gate.x, top: gate.y, width: cell * 2.5, height: cell * 0.95, borderColor: SPIRIT }} />
      <span className="fx-column" style={{ left: gate.x, top: gate.y, width: cell * 1.7, height: cell * 3.2 }} />
      {Array.from({ length: 10 }, (_, i) => {
        const x = gate.x + (((i * 7) % 10) / 9 - 0.5) * cell * 2.1;
        return (
          <Flying key={i} from={{ x, y: gate.y }} to={{ x: x + (i % 2 ? 1 : -1) * cell * 0.3, y: gate.y - cell * (2 + (i % 3) * 0.5) }} size={cell * (i % 4 ? 0.55 : 0.7)} delay={0.15 + i * 0.11} time={0.8}>
            <Glyph name={i % 4 ? "flame" : "skull"} tone={i % 4 ? SPIRIT : "#e2fff0"} />
          </Flying>
        );
      })}
      <Ring at={at} size={cell * 3.6} tone={SPIRIT} delay={lands} />
      <span className="fx-gain sign-text" style={{ left: Math.min(Math.max(at.x + cell * 1.5, 50), width - 40), top: Math.max(28, at.y - cell * 0.9), color: SPIRIT, fontSize: Math.max(44, cell * 1.3) }}>
        +{gain}
      </span>
    </>
  );
}

/** What an event looks like on the board, in pixels of the board's box. Purely decorative: the card's words and the log say it too. */
export function BoardEffects({ event, pending, at, cell, kick, jumps, width, height, view, track }: { event: GameEvent; pending: GameEvent[]; at: (racerId: string | undefined) => Point | undefined; cell: number; /** From the giant's boot to the start. */ kick?: { from: Point; to: Point }; /** From where to where racers go without crossing the board. */ jumps: { from: Point; to: Point }[]; width: number; height: number; /** What is on screen of that box. */ view: { left: number; right: number; top: number }; /** The middle of every space, where they all matter. */ track: Point[] }) {
  const from = at(originOf(event));
  if (!from) return null;
  const big = Math.max(34, cell * 1.05);

  // The traffic: a tuk-tuk races over the crossing.
  if (event.type === "tile" && event.tile === "light") {
    if (!event.value) return null;
    return (
      <div aria-hidden className="fx">
        <Flying from={{ x: from.x - cell * 3, y: from.y }} to={{ x: from.x + cell * 3, y: from.y }} size={cell * 1.7} delay={0} time={0.85}>
          <Glyph name="tuktuk" tone="#ffb21a" />
        </Flying>
        <Ring at={from} size={cell * 3} tone="#ffffff" delay={0.4} />
        {Array.from({ length: 6 }, (_, i) => (
          <Flying key={i} from={from} to={around(from, i * 60 + 30, cell * 1.4)} size={big * 0.5} delay={0.4} time={0.45}>
            <Glyph name="star" tone="#ffd23f" />
          </Flying>
        ))}
      </div>
    );
  }

  if (kick) {
    const turn = angle(kick.from, kick.to) - 90;
    const hit = event.type === "tile";
    const { from: tile, to: landing } = kick;
    return (
      <div aria-hidden className="fx">
        {hit ? (
          <>
            <Ring at={tile} size={cell * 4.5} tone="#ffd23f" delay={KICK_HITS} />
            {Array.from({ length: 9 }, (_, i) => (
              <Flying key={i} from={tile} to={around(tile, i * 40, cell * (1.8 + (i % 3) * 0.5))} size={big * 0.7} delay={KICK_HITS} time={0.4} spin={160}>
                <Glyph name="star" tone={["#ffd23f", "#ff7a3c", "#ffffff"][i % 3]} />
              </Flying>
            ))}
          </>
        ) : (
          <>
            <Ring at={landing} size={cell * 3} tone="#ffffff" delay={KICK_LANDS} />
            {Array.from({ length: 6 }, (_, i) => (
              <Flying key={i} from={landing} to={around(landing, i * 60 + 30, cell * 1.4)} size={big * 0.5} delay={KICK_LANDS} time={0.45}>
                <Glyph name="star" tone="#ffffff" />
              </Flying>
            ))}
            {[0, 1, 2].map((i) => (
              <span key={i} className="fx-dizzy" style={{ left: landing.x, top: landing.y - cell * 0.62, width: cell * 1.5, height: cell * 0.5, "--n": i, animationDelay: `${KICK_LANDS + 0.1}s` } as CSSProperties}>
                <span style={{ width: big * 0.42, height: big * 0.42 }}>
                  <Glyph name="star" tone="#ffd23f" />
                </span>
              </span>
            ))}
          </>
        )}
        <GiantLeg at={tile} turn={turn} size={cell * 1.9} away={!hit} />
        {hit && (
          <span className="fx-word sign-text" style={{ left: Math.min(Math.max(tile.x + cell * 1.9, 70), width - 70), top: Math.max(28, tile.y + cell * 0.7), color: "#ff7a3c", animationDelay: `${KICK_HITS}s` }}>
            KICK!
          </span>
        )}
      </div>
    );
  }
  if (event.type === "blocked") {
    const who = at(event.target) ?? from;
    return (
      <div aria-hidden className="fx">
        <Ring at={who} size={cell * 3} tone="#7fd4ff" delay={DELAY} />
        <span className="fx-pop" style={{ left: who.x, top: who.y, width: big * 1.7, height: big * 1.7, animationDelay: `${DELAY}s` }}>
          <Glyph name="shield" tone="#7fd4ff" />
        </span>
      </div>
    );
  }
  if (event.tile === "ring" && (event.type === "tile" || event.type === "moved")) {
    // Where it goes in, and then where it comes out.
    const spot = event.type === "tile" ? from : (jumps[0]?.to ?? from);
    return (
      <div aria-hidden className="fx">
        <Portal at={spot} cell={cell} out={event.type === "moved"} />
        {event.type === "moved" && <Ring at={spot} size={cell * 3} tone={FAIRY[0]} delay={0.2} />}
      </div>
    );
  }
  if (isDrag(event)) {
    return (
      <div aria-hidden className="fx">
        {jumps.map((jump, i) => (
          <Fragment key={i}>
            <Clods at={jump.from} cell={cell} delay={0.05} />
            <Clods at={jump.to} cell={cell} delay={UNDER_MS / 1000} />
          </Fragment>
        ))}
      </div>
    );
  }
  if (event.type === "ferried" && event.ability === "fenrir") {
    // The chains are drawn with his token, which they pull up: see Track.
    return (
      <div aria-hidden className="fx">
        <Ring at={from} size={cell * 2.4} tone="#c9d3e6" delay={0.4} />
        <Ring at={from} size={cell * 2.8} tone="#c9d3e6" delay={0.68} />
      </div>
    );
  }
  if (event.type === "ferried") {
    return (
      <div aria-hidden className="fx">
        <Ring at={from} size={cell * 2.6} tone="#bfe3ff" delay={0} />
        <Soul racerId={event.racerId!} at={from} size={big * 1.7} rise={cell * 2.6} />
      </div>
    );
  }
  if (event.type === "finished") {
    return (
      <div aria-hidden className="fx">
        {Array.from({ length: 10 }, (_, i) => (
          <Flying key={i} from={from} to={around(from, i * 36, cell * (1.6 + (i % 3) * 0.5))} size={big * 0.5} delay={(i % 3) * 0.04} time={0.65} spin={200}>
            <Glyph name="star" tone={["#ffd23f", "#ff7fa8", "#5aa9ff", "#4fd68e"][i % 4]} />
          </Flying>
        ))}
      </div>
    );
  }
  if (event.type === "slept" || (event.type === "skipped" && event.ability === "hare")) {
    return (
      <div aria-hidden className="fx">
        {[0, 1, 2].map((i) => (
          <Flying key={i} from={from} to={{ x: from.x + cell * (0.4 + i * 0.35), y: from.y - cell * 1.6 }} size={big * 0.75} delay={0.2 + i * 0.3}>
            <Glyph name="zzz" tone="#a9b8ff" />
          </Flying>
        ))}
      </div>
    );
  }
  if (event.type === "skipped" && event.value) {
    return (
      <div aria-hidden className="fx">
        <Rising at={from} gain={event.value} cell={cell} width={width} />
      </div>
    );
  }
  if (event.type !== "ability") return null;

  if (isSpeared(event)) {
    // The spear is drawn with his token, as it stays in it: see Track.
    return (
      <div aria-hidden className="fx">
        <Ring at={from} size={cell * 2.4} tone="#ff4d5e" delay={0.7} />
      </div>
    );
  }

  const fx = { ...effectAt(event) };
  // The ring goes from its bearer to whoever takes it. Otherwise it shines on the bearer, who wears it: see Worn.
  if (event.racerId === "andvari") Object.assign(fx, event.value ? { motion: "wear", word: event.value > 0 ? "+2" : undefined } : { motion: "steal" });
  const start = isOnce(event.racerId) ? DELAY_ONCE : DELAY;
  const targets = targetsOf(event, pending).flatMap((id) => at(id) ?? []);
  const glyph = <Glyph name={fx.glyph} tone={fx.tone} />;
  const aimed = fx.glyph === "arrow";

  let art: ReactNode;
  switch (targets.length || !["cast", "steal", "swarm", "beam", "reach", "swap", "chain", "duel"].includes(fx.motion) ? fx.motion : "burst") {
    case "burst":
      art = Array.from({ length: 7 }, (_, i) => {
        // Mostly upwards, so that the glyphs don't hide the racer.
        const way = -90 + (i - 3) * 36;
        // These point the way they fly. A foot is drawn toes down, so it kicks outwards.
        const heading = fx.glyph === "dash" ? way : fx.glyph === "foot" ? way - 90 : undefined;
        return (
          <Flying key={i} from={from} to={around(from, way, cell * (1.5 + (i % 2) * 0.5))} size={big * 0.72} delay={start + (i % 3) * 0.08} turn={heading ?? 0} spin={heading === undefined ? (i - 3) * 25 : 0}>
            {glyph}
          </Flying>
        );
      });
      break;
    case "cast":
      art = targets.map((t, i) => (
        <span key={i}>
          <Flying from={from} to={t} size={big} delay={start} time={0.6} lift={aimed ? 0 : cell * 1.2} turn={aimed ? angle(from, t) : 0} spin={["apple", "pumpkin", "box"].includes(fx.glyph) ? 360 : 0}>
            {glyph}
          </Flying>
          <Ring at={t} size={cell * 2.4} tone={fx.tone} delay={start + 0.5} />
        </span>
      ));
      break;
    case "reap":
      art = targets.map((t, i) => (
        <span key={i}>
          <Scythe from={from} to={t} size={cell * 2.9} delay={start}>
            {glyph}
          </Scythe>
          <Ring at={t} size={cell * 2.2} tone="#ffffff" delay={start + 0.55} />
        </span>
      ));
      break;
    case "steal":
      art = targets.map((other, i) => {
        // Andvari's ring is taken by the other one.
        const [owner, taker] = event.racerId === "andvari" ? [from, other] : [other, from];
        // The two often stand on one space. So the loot pops out on the far side of its owner, and goes over in a high arc.
        const gap = Math.hypot(owner.x - taker.x, owner.y - taker.y) || 1;
        const out = { x: owner.x + ((owner.x - taker.x) / gap) * cell * 0.7, y: owner.y + ((owner.y - taker.y) / gap) * cell * 0.7 };
        return (
          <span key={i}>
            <Ring at={owner} size={cell * 2} tone="#ff4d5e" delay={start} />
            <Flying from={out} to={taker} size={big} delay={start + 0.1} time={0.8} lift={cell * 1.5} spin={360}>
              {glyph}
            </Flying>
            <Ring at={taker} size={cell * 2} tone={fx.tone} delay={start + 0.8} />
          </span>
        );
      });
      break;
    case "swarm":
      art = targets.flatMap((t, i) =>
        Array.from({ length: 9 }, (_, k) => {
          const off = around({ x: 0, y: 0 }, k * 137.5, cell * 0.25 * Math.sqrt(k));
          return (
            <Flying key={`${i}-${k}`} from={{ x: from.x + off.x, y: from.y + off.y }} to={{ x: t.x + off.x, y: t.y + off.y }} size={big * (0.6 + (k % 3) * 0.12)} delay={start + k * 0.035} time={0.7} lift={cell * (0.6 + (k % 4) * 0.4)}>
              <span className="fx-flap">{glyph}</span>
            </Flying>
          );
        }),
      );
      break;
    case "rain":
      art = targets.flatMap((t, i) =>
        [0, 1, 2, 3].map((k) => (
          <Flying key={`${i}-${k}`} from={{ x: t.x - cell * 1.5 + (k - 1.5) * cell * 0.4, y: t.y - cell * 4 }} to={{ x: t.x + (k - 1.5) * cell * 0.3, y: t.y }} size={big * 0.9} delay={start + k * 0.09 + i * 0.05} time={0.45} turn={70}>
            {glyph}
          </Flying>
        )),
      );
      break;
    case "beam":
      art = targets.map((t, i) => {
        const a = angle(from, t);
        const [p, q] = [around(t, a + 90, cell * 0.8), around(t, a - 90, cell * 0.8)];
        return (
          <span key={i}>
            <svg className="absolute inset-0 size-full overflow-visible" viewBox={`0 0 ${width} ${height}`}>
              <polygon className="fx-beam" points={`${from.x},${from.y} ${p.x},${p.y} ${q.x},${q.y}`} fill={fx.tone} style={{ animationDelay: `${start}s` }} />
            </svg>
            <span className="fx-pop" style={{ left: from.x, top: from.y, width: big * 1.7, height: big * 1.7, animationDelay: `${start - 0.15}s` }}>
              {glyph}
            </span>
          </span>
        );
      });
      break;
    case "reach":
      art = targets.map((t, i) => {
        const bend = around({ x: (from.x + t.x) / 2, y: (from.y + t.y) / 2 }, angle(from, t) - 90, cell * 1.1);
        const d = `M${from.x} ${from.y}Q${bend.x} ${bend.y} ${t.x} ${t.y}`;
        return (
          <svg key={i} className="absolute inset-0 size-full overflow-visible" viewBox={`0 0 ${width} ${height}`} fill="none" strokeLinecap="round">
            <path className="fx-reach" d={d} pathLength={1} stroke={INK} strokeWidth={cell * 0.42} style={{ animationDelay: `${start}s` }} />
            <path className="fx-reach" d={d} pathLength={1} stroke={fx.tone} strokeWidth={cell * 0.42 - 5} style={{ animationDelay: `${start}s` }} />
            {along(from, bend, t, cell * 0.26).map((cup, k) => (
              // Suction cups, on the arm's outer edge.
              <g key={k} transform={`translate(${cup.x} ${cup.y}) rotate(${cup.turn}) translate(0 ${-cell * 0.17})`}>
                <ellipse className="fx-cup" rx={cell * 0.1} ry={cell * 0.07} fill="#fbeccb" stroke={INK} strokeWidth={2} style={{ animationDelay: `${start + cup.after}s`, animationDuration: `${REACH - cup.after}s` }} />
              </g>
            ))}
          </svg>
        );
      });
      break;
    case "rings":
      art = (
        <>
          {[0, 1, 2].map((i) => (
            <Ring key={i} at={from} size={cell * 5} tone={fx.tone} delay={start + i * 0.14} />
          ))}
          {Array.from({ length: 6 }, (_, i) => (
            <Flying key={i} from={from} to={around(from, i * 60 - 60, cell * 2.3)} size={big * 0.8} delay={start + 0.05} time={0.8} spin={fx.glyph === "kamboja" ? 160 : 0}>
              {glyph}
            </Flying>
          ))}
        </>
      );
      break;
    case "fountain":
      art = Array.from({ length: 9 }, (_, i) => {
        const side = (i - 4) / 4;
        return (
          <Flying key={i} from={from} to={{ x: from.x + side * cell * 2.1, y: from.y + cell * (0.9 - Math.abs(side) * 0.3) }} size={big * (0.72 + (i % 3) * 0.12)} delay={start + (i % 4) * 0.06} time={0.8} lift={cell * (2.9 - Math.abs(side))} spin={side * 300}>
            {glyph}
          </Flying>
        );
      });
      break;
    case "drift":
      art = Array.from({ length: 8 }, (_, i) => {
        const x = from.x + (((i * 5) % 8) - 3.5) * cell * 0.5;
        return (
          <Flying key={i} from={{ x, y: from.y - cell * 2.4 }} to={{ x: x + (i % 2 ? 0.7 : -0.7) * cell, y: from.y + cell * 0.8 }} size={big * (0.7 + (i % 3) * 0.12)} delay={start + (i % 4) * 0.07} time={0.78} turn={i % 2 ? -35 : 35} spin={i % 2 ? 80 : -80}>
            {glyph}
          </Flying>
        );
      });
      break;
    case "streak":
      art = Array.from({ length: 7 }, (_, i) => {
        const y = from.y + (((i * 3) % 7) - 3) * cell * 0.34;
        return (
          <Flying key={i} from={{ x: from.x - cell * 2.4, y }} to={{ x: from.x + cell * 2.6, y }} size={big * (0.7 + (i % 3) * 0.14)} delay={start + i * 0.07} time={0.45}>
            {glyph}
          </Flying>
        );
      });
      break;
    case "rise":
      art = Array.from({ length: 7 }, (_, i) => {
        const x = from.x + (((i * 3) % 7) - 3) * cell * 0.45;
        return (
          <Flying key={i} from={{ x, y: from.y + cell * 0.9 }} to={{ x: x + (i % 2 ? 0.25 : -0.25) * cell, y: from.y - cell * (1.5 + (i % 3) * 0.4) }} size={big * (0.65 + (i % 3) * 0.15)} delay={start + i * 0.05} time={0.7}>
            {glyph}
          </Flying>
        );
      });
      break;
    case "strike": {
      // On whoever stepped into Bunyan's footprint, but Gatotkaca's lightning is his own.
      const hit = targets[0] ?? from;
      art = (
        <>
          {[-1, 1, 0].map((side, i) => (
            <Flying key={side} from={{ x: hit.x + side * cell * 1.3, y: hit.y - cell * 3.6 }} to={{ x: hit.x + side * cell * 0.75, y: hit.y - cell * 0.5 }} size={big * (side ? 1.4 : 2)} delay={start + i * 0.14} time={0.34}>
              {glyph}
            </Flying>
          ))}
          {[0, 1, 2].map((i) => (
            <Ring key={i} at={hit} size={cell * (2.2 + i * 0.7)} tone={fx.tone} delay={start + 0.28 + i * 0.14} />
          ))}
        </>
      );
      break;
    }
    case "tumble": {
      // Sisyphus pushes it uphill, until it gets away from him and comes back down.
      const top = { x: from.x + cell * 2.8, y: from.y - cell * 1.6 };
      const bottom = { x: from.x - cell * 2.8, y: from.y + cell * 0.9 };
      const up = !fx.word;
      art = (
        <Flying from={up ? bottom : top} to={up ? top : bottom} size={cell * 2} delay={start} time={0.95} spin={up ? 400 : -620}>
          {glyph}
        </Flying>
      );
      break;
    }
    case "emblem":
      art = (
        <>
          <span className="fx-rays" style={{ left: from.x, top: Math.max(view.top + cell * 1.05, from.y - cell * 1.25), width: cell * 4, height: cell * 4, color: fx.tone, animationDelay: `${start}s` }} />
          <span className="fx-pop" style={{ left: from.x, top: Math.max(view.top + cell * 1.05, from.y - cell * 1.25), width: cell * 2.1, height: cell * 2.1, animationDelay: `${start}s` }}>
            {glyph}
          </span>
        </>
      );
      break;
    case "wear":
      // The prop is drawn with its token: see Worn.
      art = <Ring at={from} size={cell * 2.8} tone={fx.tone} delay={start} />;
      break;
    case "wings":
      art = [-1, 1].map((side) => (
        <span key={side} className="fx-pop" style={{ left: from.x + side * cell * 1.25, top: from.y - cell * 0.55, width: cell * 2, height: cell * 2, animationDelay: `${start}s` }}>
          <span className="block size-full" style={{ transform: `scaleX(${side})` }}>
            <span className="fx-beat">{glyph}</span>
          </span>
        </span>
      ));
      break;
    case "chomp":
      art = (
        <>
          <Jaws at={from} cell={cell} delay={start} />
          {Array.from({ length: 6 }, (_, i) => (
            <Flying key={i} from={from} to={around(from, i * 60, cell * 1.9)} size={big * 0.7} delay={start + 0.32} time={0.55} spin={260}>
              {glyph}
            </Flying>
          ))}
        </>
      );
      break;
    case "swap":
      art = targets.flatMap((t, i) => {
        // Close together, so each goes round the other in a wide arc.
        const lift = cell * 1.7;
        return [
          <Flying key={`${i}a`} from={from} to={t} size={big * 1.3} delay={start} time={0.9} lift={lift}>
            {glyph}
          </Flying>,
          <Flying key={`${i}b`} from={t} to={from} size={big * 1.3} delay={start} time={0.9} lift={-lift}>
            <Glyph name={fx.glyph} tone="#ff5c8a" />
          </Flying>,
        ];
      });
      break;
    case "chain":
      art = targets.map((t, i) => <AnchorChain key={i} from={from} to={t} cell={cell} delay={start} tone={fx.tone} />);
      break;
    case "gale":
      art = <Gale from={from} cell={cell} width={width} height={height} delay={start} tone={fx.tone} back={(event.value ?? 1) < 0} glyph={glyph} />;
      break;
    case "coil":
      art = [from, ...targets].flatMap((p, i) =>
        Array.from({ length: 5 }, (_, k) => (
          <span key={`${i}-${k}`} className="fx-orbit" style={{ left: p.x, top: p.y, width: big * 0.62, height: big * 0.62, "--at": `${k * 72}deg`, "--r": `${cell * 0.95}px`, animationDelay: `${start}s` } as CSSProperties}>
            {glyph}
          </span>
        )),
      );
      break;
    case "inferno":
      art = <Inferno racerId={event.racerId!} from={from} track={track} cell={cell} width={width} height={height} delay={start} />;
      break;
    case "wall":
      art = <SerpentWall at={from} cell={cell} delay={start} tone={fx.tone} />;
      break;
    case "duel":
      art = targets.map((t, i) => (
        <Duel key={i} at={{ x: (from.x + t.x) / 2, y: (from.y + t.y) / 2 }} cell={cell} delay={start}>
          {glyph}
        </Duel>
      ));
      break;
    case "toll":
      art = (
        <Toll at={{ x: Math.min(Math.max(from.x, view.left + cell * 1.4), view.right - cell * 1.4), y: Math.max(view.top + cell * 1.4, from.y - cell * 1.5) }} strikes={event.value ?? 0} midnight={isMidnight(event)} cell={cell} delay={start} tone={fx.tone}>
          {glyph}
        </Toll>
      );
      break;
    case "wave":
      art = (
        <span className="absolute inset-0 overflow-hidden rounded-xl">
          <svg className="fx-wave" viewBox="0 0 200 100" preserveAspectRatio="none" style={{ animationDelay: `${start}s` }}>
            <path d="M40 -5C10 10 60 25 30 40C5 55 60 70 30 85C20 92 30 100 40 105H185C195 85 165 70 190 55C205 40 165 25 185 10L180 -5Z" fill={fx.tone} stroke={INK} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
            <path d="M52 -5C22 10 72 25 42 40C17 55 72 70 42 85C32 92 42 100 52 105" fill="none" stroke="#fff" strokeWidth={5} vectorEffect="non-scaling-stroke" />
          </svg>
          {/* Her shells tumble along in the surf. */}
          {[0.15, 0.4, 0.65, 0.88].map((y, i) => (
            <Flying key={y} from={{ x: width + cell, y: height * y }} to={{ x: -cell, y: height * y }} size={big * (1 + (i % 2) * 0.4)} delay={start + 0.08 + (i % 2) * 0.08} time={0.7} lift={i % 2 ? cell * 0.6 : -cell * 0.6} spin={-540}>
              <Glyph name={fx.glyph} tone="#ffb3c7" />
            </Flying>
          ))}
        </span>
      );
      break;
    case "dawn":
      art = (
        <span className="fx-dawn absolute inset-0 overflow-hidden rounded-xl" style={{ animationDelay: `${start - 0.3}s` }}>
          <span className="fx-sunrise" style={{ width: Math.min(width, height) * 0.9, height: Math.min(width, height) * 0.9, animationDelay: `${start - 0.3}s` }}>
            <Glyph name="sun" tone="#ffcb2f" />
          </span>
          {/* The temples of Prambanan, built in one night. */}
          {[-1, 1, 0].map((side) => (
            <span key={side} className="fx-temple" style={{ left: width / 2 + side * Math.min(width, height) * 0.27, width: Math.min(width, height) * (side ? 0.36 : 0.52), height: Math.min(width, height) * (side ? 0.36 : 0.52), animationDelay: `${start - 0.1 + Math.abs(side) * 0.12}s` }}>
              {glyph}
            </span>
          ))}
        </span>
      );
      break;
  }

  // The word goes over the racer, or out of the way of what flies there.
  const over = fx.motion === "strike" && targets[0] ? targets[0] : from;
  const wordAt =
    fx.motion === "steal" ? from.y + cell * 1.35 : fx.motion === "duel" || fx.motion === "toll" ? from.y + cell * 1.1 : fx.motion === "emblem" ? (from.y > view.top + cell * 3 ? from.y - cell * 2.6 : from.y + cell * 1.3) : Math.max(view.top + 28, over.y - cell * 1.3);
  // Room for half of the word at the board's sides.
  const aside = Math.max(70, (fx.word?.length ?? 0) * 11);
  return (
    <div aria-hidden className="fx">
      {art}
      {fx.word && (
        <span className="fx-word sign-text" style={{ left: Math.min(Math.max(over.x, view.left + aside), view.right - aside), top: wordAt, color: fx.tone, animationDelay: `${start}s` }}>
          {fx.word}
        </span>
      )}
    </div>
  );
}
