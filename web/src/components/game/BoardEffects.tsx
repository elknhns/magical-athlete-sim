import type { CSSProperties, ReactNode } from "react";
import type { Point } from "@/lib/board";
import { isOnce, RACERS } from "@/lib/content";
import { effectOf, LAUGHS, targetsOf } from "@/lib/effects";
import type { GameEvent } from "@/lib/protocol";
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

/** Seconds the reaching arm takes, and how much of that it spends growing. As fx-reach in globals.css. */
const REACH = 0.95;
const GROWING = 0.55;

/** Suction cups along the outer edge of an arm that bends from a over b to c, each with the moment the arm's tip gets there. */
function cupsAlong(a: Point, b: Point, c: Point, arm: number) {
  const n = 60;
  const points = Array.from({ length: n + 1 }, (_, i): Point => {
    const [t, u] = [i / n, 1 - i / n];
    return { x: u * u * a.x + 2 * u * t * b.x + t * t * c.x, y: u * u * a.y + 2 * u * t * b.y + t * t * c.y };
  });
  const run = [0];
  for (let i = 1; i <= n; i++) run.push(run[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  const count = Math.max(3, Math.round(run[n] / (arm * 0.62)));
  return Array.from({ length: count }, (_, k) => {
    const part = (k + 0.5) / count;
    const i = Math.min(n - 1, Math.max(1, run.findIndex((r) => r >= part * run[n])));
    const turn = angle(points[i - 1], points[i + 1]);
    // The arm eases in and out, so its tip isn't at half the way at a quarter of the time.
    return { ...around(points[i], turn - 90, arm * 0.4), turn, after: (REACH * GROWING * Math.acos(1 - 2 * part)) / Math.PI };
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
export function BoardEffects({ event, pending, at, cell, kick, width, height, track }: { event: GameEvent; pending: GameEvent[]; at: (racerId: string | undefined) => Point | undefined; cell: number; /** From the giant's boot to the start. */ kick?: { from: Point; to: Point }; width: number; height: number; /** The middle of every space, where they all matter. */ track: Point[] }) {
  const from = at(event.racerId);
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
  if (event.type === "skipped" && event.ability === "hare") {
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

  const fx = effectOf(event.racerId);
  const start = isOnce(event.racerId) ? DELAY_ONCE : DELAY;
  const targets = targetsOf(event, pending).flatMap((id) => at(id) ?? []);
  const glyph = <Glyph name={fx.glyph} tone={fx.tone} />;
  const aimed = fx.glyph === "arrow";

  let art: ReactNode;
  switch (targets.length || !["cast", "steal", "swarm", "beam", "reach"].includes(fx.motion) ? fx.motion : "burst") {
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
    case "steal":
      art = targets.map((t, i) => (
        <span key={i}>
          <Ring at={t} size={cell * 2.2} tone={fx.tone} delay={start} />
          {/* The two stand on one space, so the loot takes a high arc. */}
          <Flying from={{ x: t.x + cell * 0.9, y: t.y }} to={from} size={big} delay={start} time={0.8} lift={cell * 1.8} spin={360}>
            {glyph}
          </Flying>
        </span>
      ));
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
            {cupsAlong(from, bend, t, cell * 0.42).map((cup, k) => (
              <g key={k} transform={`translate(${cup.x} ${cup.y}) rotate(${cup.turn})`}>
                <ellipse className="fx-cup" rx={cell * 0.1} ry={cell * 0.07} fill="#fbeccb" stroke={INK} strokeWidth={2} style={{ animationDelay: `${start + cup.after}s`, animationDuration: `${REACH - cup.after}s` }} />
              </g>
            ))}
          </svg>
        );
      });
      break;
    case "rings":
      art = [0, 1, 2].map((i) => <Ring key={i} at={from} size={cell * 5} tone={fx.tone} delay={start + i * 0.14} />);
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
    case "wave":
      art = (
        <span className="absolute inset-0 overflow-hidden rounded-xl">
          <svg className="fx-wave" viewBox="0 0 200 100" preserveAspectRatio="none" style={{ animationDelay: `${start}s` }}>
            <path d="M40 -5C10 10 60 25 30 40C5 55 60 70 30 85C20 92 30 100 40 105H200V-5Z" fill={fx.tone} stroke={INK} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
            <path d="M52 -5C22 10 72 25 42 40C17 55 72 70 42 85C32 92 42 100 52 105" fill="none" stroke="#fff" strokeWidth={5} vectorEffect="non-scaling-stroke" />
          </svg>
        </span>
      );
      break;
    case "dawn":
      art = (
        <span className="fx-dawn absolute inset-0 overflow-hidden rounded-xl" style={{ animationDelay: `${start - 0.3}s` }}>
          <span className="fx-sunrise" style={{ width: Math.min(width, height) * 0.9, height: Math.min(width, height) * 0.9, animationDelay: `${start - 0.3}s` }}>
            {glyph}
          </span>
        </span>
      );
      break;
  }

  return (
    <div aria-hidden className="fx">
      {art}
      {fx.word && (
        <span className="fx-word sign-text" style={{ left: Math.min(Math.max(from.x, 70), width - 70), top: Math.max(28, from.y - cell * 1.3), color: fx.tone, animationDelay: `${start}s` }}>
          {fx.word}
        </span>
      )}
    </div>
  );
}
