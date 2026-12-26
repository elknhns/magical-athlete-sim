import { useId } from "react";
import { CELL, type BoardLayout, type Shape } from "@/lib/board";
import type { Board } from "@/lib/protocol";

const INK = "#141414";
const TRACK = ["#ff7fa8", "#4fd68e", "#5aa9ff", "#ffd23f", "#a98bff", "#ff9a4d"];
/** Room around the track for its outline. */
export const MARGIN = 5;

type Tile = NonNullable<Board["spaces"][number]["tile"]>;

const angleOf = (s: Shape) => (Math.atan2(s.dir.y, s.dir.x) * 180) / Math.PI;
const middle = (s: Shape) => ({ x: s.x + s.w / 2, y: s.y + s.h / 2 });

function Word({ x, y, size, fill, children }: { x: number; y: number; size: number; fill: string; children: string }) {
  return (
    <text
      x={x}
      y={y + size * 0.36}
      textAnchor="middle"
      fontSize={size}
      fill={fill}
      stroke={INK}
      strokeWidth={4}
      strokeLinejoin="round"
      paintOrder="stroke"
      style={{ fontFamily: "var(--font-title)" }}
    >
      {children}
    </text>
  );
}

const STAR = "M0 -1L.2939 -.4045L.9511 -.309L.4755 .1545L.5878 .809L0 .5L-.5878 .809L-.4755 .1545L-.9511 -.309L-.2939 -.4045Z";
const ARROW = "M-19 -10H3V-17L17 0L3 17V10H-19Z";
const BURST =
  "24,0 14.4,3.4 20.2,10.4 9.8,9.1 10,17.5 2.1,11.9 -3.4,19 -6.2,10.9 -15.7,14.5 -12.6,6.5 -23,5.4 -15,0 -23,-5.4 -12.6,-6.5 -15.7,-14.5 -6.2,-10.9 -3.4,-19 2.1,-11.9 10,-17.5 9.8,-9.1 20.2,-10.4 14.4,-3.4";

function LaurelStar() {
  return (
    <>
      {[
        [40, "#ff5a5f"],
        [26, "#ff9f1c"],
        [14.5, "#ffe14d"],
      ].map(([size, fill]) => (
        <path key={size} d={STAR} transform={`translate(0 1.5) scale(${size})`} fill={String(fill)} stroke={INK} strokeWidth={2 / Number(size)} strokeLinejoin="round" />
      ))}
      <Word x={0} y={2} size={14} fill="#7c3aed">
        1
      </Word>
    </>
  );
}

/** The laurel tile's whole star, off its tile. */
export function StarIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="-42 -42 84 84" className={className}>
      <LaurelStar />
    </svg>
  );
}

/** A tile's art, drawn round 0 0 and cropped by its space. The board's direction there turns the arrows. */
function TileArt({ tile, angle }: { tile: Tile; angle: number }) {
  switch (tile.kind) {
    case "tailwind":
    case "pitfall": {
      const back = tile.kind === "pitfall";
      const turn = back ? angle + 180 : angle;
      const r = (turn * Math.PI) / 180;
      return (
        <>
          <path d={ARROW} transform={`rotate(${turn})`} fill={back ? "#f0353c" : "#1faa5c"} stroke={INK} strokeWidth={2} />
          <Word x={-3 * Math.cos(r)} y={-3 * Math.sin(r)} size={14} fill="#fff">
            {`${back ? "−" : "+"}${tile.n}`}
          </Word>
        </>
      );
    }
    case "laurel":
      return <LaurelStar />;
    case "trip":
      return (
        <g transform="rotate(-30)">
          <polygon points={BURST} fill="#ffe14d" stroke={INK} strokeWidth={2} />
          <Word x={0} y={0} size={12} fill="#e4572e">
            TRIP!
          </Word>
        </g>
      );
  }
}

const TILE_GROUND: Record<Tile["kind"], string> = { tailwind: "#b6f5cf", pitfall: "#ffc2c2", laurel: "#2f8cff", trip: "#ff5a1f" };

/** One tile on its own. */
export function TileIcon({ tile, className = "size-7", angle = 0 }: { tile: Tile; className?: string; angle?: number }) {
  const clip = useId();
  return (
    <svg aria-hidden viewBox="-18 -18 36 36" className={`shrink-0 ${className}`}>
      <clipPath id={clip}>
        <rect x={-17} y={-17} width={34} height={34} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect x={-17} y={-17} width={34} height={34} fill={TILE_GROUND[tile.kind]} />
        <TileArt tile={tile} angle={angle} />
      </g>
      <rect x={-17} y={-17} width={34} height={34} fill="none" stroke={INK} strokeWidth={2} />
    </svg>
  );
}

/** What 2nd place wins, round 0 0. */
function Medal() {
  return (
    <>
      <g stroke={INK} strokeWidth={2} strokeLinejoin="round">
        <path d="M-9 -14L-3 -2L1 -4L-4 -14Z" fill="#e4572e" />
        <path d="M9 -14L3 -2L-1 -4L4 -14Z" fill="#2f8cff" />
        <circle cy={4} r={9} fill="#dfe6f0" />
      </g>
      <Word x={0} y={4} size={12} fill="#7c3aed">
        2
      </Word>
    </>
  );
}

/** What 1st place wins, round 0 0. */
function Trophy() {
  return (
    <>
      <g stroke={INK} strokeWidth={2} strokeLinejoin="round">
        <path d="M-8 -9C-15 -9 -15 0 -6 2M8 -9C15 -9 15 0 6 2" fill="none" />
        <path d="M-9 -12H9V-6C9 3 4 6 0 6C-4 6 -9 3 -9 -6Z" fill="#ffc21a" />
        <path d="M-2 6H2V9H-2Z" fill="#ffc21a" />
        <path d="M-7 9H7V13H-7Z" fill="#b45309" />
      </g>
      <Word x={0} y={-3} size={11} fill="#fff">
        1
      </Word>
    </>
  );
}

/** The trophy or the medal by itself. */
export function PrizeIcon({ place, className }: { place: number; className?: string }) {
  return (
    <svg aria-hidden viewBox="-16 -16 32 32" className={className}>
      {place === 1 ? <Trophy /> : <Medal />}
    </svg>
  );
}

function Second({ shape }: { shape: Shape }) {
  const { x, y } = middle(shape);
  const third = CELL / 6;
  return (
    <>
      <path d={shape.path} fill="#c9d3e3" />
      {/* The finish line runs along the edge the racers come in by. */}
      <g transform={`translate(${x} ${y}) rotate(${angleOf(shape)}) translate(${-CELL / 2} ${-CELL / 2})`} fill={INK}>
        {[0, 2, 4].map((i) => (
          <rect key={i} y={i * third} width={5} height={third} />
        ))}
      </g>
      <g transform={`translate(${x + 2 * shape.dir.x} ${y + 2 * shape.dir.y})`}>
        <Medal />
      </g>
    </>
  );
}

function First({ shape }: { shape: Shape }) {
  const m = middle(shape);
  const x = m.x - 2 * shape.dir.x;
  const y = m.y - 2 * shape.dir.y;
  return (
    <>
      <path d={shape.path} fill="#ffe680" />
      <g transform={`translate(${x} ${y})`}>
        <Trophy />
      </g>
    </>
  );
}

/** The whole board, from the file the server plays by (docs/boards.md says how it looks). */
export function BoardArt({ board, layout, className }: { board: Board; layout: BoardLayout; className?: string }) {
  const id = useId();
  const { start, spaces, second, first } = layout;
  const mid = middle(start);
  return (
    <svg
      aria-hidden
      viewBox={`${-MARGIN} ${-MARGIN} ${layout.cols * CELL + 2 * MARGIN} ${layout.rows * CELL + 2 * MARGIN}`}
      className={className}
    >
      {[start, ...spaces, second, first].map((s, i) => (
        <path key={i} d={s.path} fill={INK} stroke={INK} strokeWidth={2 * MARGIN - 1} strokeLinejoin="round" />
      ))}
      <path d={start.path} fill="#fff" stroke={INK} strokeWidth={2} />
      <g transform={`translate(${mid.x} ${mid.y}) rotate(${start.h > start.w ? 90 : 0})`}>
        <Word x={0} y={0} size={14} fill="#a98bff">
          START
        </Word>
      </g>
      {spaces.map((s, i) => {
        const tile = board.spaces[i].tile;
        const m = middle(s);
        return (
          <g key={i}>
            <path d={s.path} fill={tile ? TILE_GROUND[tile.kind] : TRACK[i % TRACK.length]} />
            {tile && (
              <>
                <clipPath id={`${id}${i}`}>
                  <path d={s.path} />
                </clipPath>
                <g clipPath={`url(#${id}${i})`}>
                  <g transform={`translate(${m.x} ${m.y})`}>
                    <TileArt tile={tile} angle={angleOf(s)} />
                  </g>
                </g>
              </>
            )}
            {!tile && (i + 1) % 5 === 0 && (
              <Word x={m.x} y={m.y} size={14} fill="#fff">
                {String(i + 1)}
              </Word>
            )}
            <path d={s.path} fill="none" stroke={INK} strokeWidth={2} />
          </g>
        );
      })}
      <Second shape={second} />
      <path d={second.path} fill="none" stroke={INK} strokeWidth={2} />
      <First shape={first} />
      <path d={first.path} fill="none" stroke={INK} strokeWidth={2} />
    </svg>
  );
}

/** Just a board's shape, for the board picker. */
export function BoardShape({ board, className }: { board: Board; className?: string }) {
  const cells = [...board.start, ...board.spaces.map((s) => s.cell), ...board.finish];
  const cols = Math.max(...cells.map((c) => c[0])) + 1;
  const rows = Math.max(...cells.map((c) => c[1])) + 1;
  const line = Math.max(cols / 60, rows / 34) * 5;
  return (
    <svg aria-hidden viewBox={`0 0 ${cols} ${rows}`} className={className}>
      <polyline points={cells.map(([x, y]) => `${x + 0.5},${y + 0.5}`).join(" ")} fill="none" stroke={INK} strokeWidth={line} strokeLinecap="square" />
    </svg>
  );
}
