import type { CSSProperties, ReactNode } from "react";
import type { Point } from "@/lib/board";
import { isOnce, RACERS } from "@/lib/content";
import { effectOf, targetsOf } from "@/lib/effects";
import type { GameEvent } from "@/lib/protocol";
import { Glyph } from "./Glyph";
import { RacerFace } from "./RacerFace";

const INK = "#141414";
/** The card's words come first; a once-per-race ability also gets a big entrance. Seconds. */
const DELAY = 0.5;
const DELAY_ONCE = 1.7;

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

/** What an event looks like on the board, in pixels of the board's box. Purely decorative: the card's words and the log say it too. */
export function BoardEffects({ event, pending, at, cell, width, height }: { event: GameEvent; pending: GameEvent[]; at: (racerId: string | undefined) => Point | undefined; cell: number; width: number; height: number }) {
  const from = at(event.racerId);
  if (!from) return null;
  const big = Math.max(34, cell * 1.05);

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
  if (event.type !== "ability") return null;

  const fx = effectOf(event.racerId);
  const start = isOnce(event.racerId) ? DELAY_ONCE : DELAY;
  const targets = targetsOf(event, pending).flatMap((id) => at(id) ?? []);
  const glyph = <Glyph name={fx.glyph} tone={fx.tone} />;
  const aimed = fx.glyph === "arrow";

  let art: ReactNode;
  switch (targets.length || !["cast", "swarm", "beam", "reach"].includes(fx.motion) ? fx.motion : "burst") {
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
