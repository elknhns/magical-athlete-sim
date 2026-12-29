import { useId, type ReactNode } from "react";
import { CELL, type BoardLayout, type Point, type Shape } from "@/lib/board";
import type { Board } from "@/lib/protocol";

const INK = "#141414";
const TRACK = ["#ff7fa8", "#4fd68e", "#5aa9ff", "#ffd23f", "#a98bff", "#ff9a4d"];
/** Room around the track for its outline. */
export const MARGIN = 5;

type Tile = NonNullable<Board["spaces"][number]["tile"]>;

const angleOf = (s: Shape) => (Math.atan2(s.dir.y, s.dir.x) * 180) / Math.PI;
/** Which way a tile's arrow is turned: a pitfall points back to the space before it. */
export const tileAngle = (s: Shape, tile: Tile) => (tile.kind === "pitfall" && s.into ? angleOf({ ...s, dir: s.into }) : angleOf(s));
const middle = (s: Shape) => ({ x: s.x + s.w / 2, y: s.y + s.h / 2 });

function Word({ x, y, size, fill, line = 4, children }: { x: number; y: number; size: number; fill: string; line?: number; children: string }) {
  return (
    <text
      x={x}
      y={y + size * 0.36}
      textAnchor="middle"
      fontSize={size}
      fill={fill}
      stroke={INK}
      strokeWidth={line}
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

/** How a pair of fairy rings looks: its colours, and a sign for who can't tell those apart. The rings on one board come in pairs ten apart, so the last digit tells the pairs apart. */
const ringLook = (to = 0) =>
  to % 10
    ? { ground: "#0f8f8f", cap: "#ffd23f", sign: "M4.5 -7.2A7.5 7.5 0 1 0 4.5 7.2A8 8 0 0 1 4.5 -7.2Z" }
    : { ground: "#6d3fd1", cap: "#ff7fb6", sign: "M0 -7.5L2 -2L7.5 0L2 2L0 7.5L-2 2L-7.5 0L-2 -2Z" };

const VINE = "M-15 19C-15 9 -7 10 -8 1S-15 -8 -9 -19";
const LEAF = "M0 0C2 -7 9 -9 14 -7C13 -1 7 3 0 0Z";
const BOOT = "M-9 -15H4V1C12 1 16 5 15 12H-10C-11 4 -9 -4 -9 -15Z";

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
          {tile.n && (
            <Word x={-3 * Math.cos(r)} y={-3 * Math.sin(r)} size={14} fill="#fff">
              {`${back ? "−" : "+"}${tile.n}`}
            </Word>
          )}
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
    case "vine":
      return (
        <g transform="translate(9 0)">
          <path d={VINE} fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" />
          <path d={VINE} fill="none" stroke="#1f9d4c" strokeWidth={5} strokeLinecap="round" />
          {["translate(-8 -9)", "translate(-9 6) scale(-1 1)", "translate(-9 14)"].map((at) => (
            <path key={at} d={LEAF} transform={at} fill="#4fd06a" stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />
          ))}
        </g>
      );
    case "ring":
      return (
        <>
          {[0, 60, 120, 180, 240, 300].map((turn) => (
            <g key={turn} transform={`translate(${12.5 * Math.sin((turn * Math.PI) / 180)} ${-12.5 * Math.cos((turn * Math.PI) / 180)})`} stroke={INK} strokeWidth={1.4} strokeLinejoin="round">
              <path d="M-1.6 0H1.6V4H-1.6Z" fill="#fff7e0" />
              <path d="M-4.4 .8C-4.4 -5.4 4.4 -5.4 4.4 .8Z" fill={ringLook(tile.to).cap} />
            </g>
          ))}
          <path d={ringLook(tile.to).sign} fill="#fff7e0" stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
        </>
      );
    case "boot":
      return (
        <g transform="rotate(-14)">
          <path d={BOOT} transform="translate(-1 -5)" fill="#a8642f" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
          <path d="M-11 7H14V11H-11Z" transform="translate(0 -5)" fill="#5b3216" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
          <Word x={0} y={11} size={11} fill="#e4572e">
            KICK!
          </Word>
        </g>
      );
    case "light":
      return (
        <g strokeLinejoin="round">
          {[-13, -6.5, 0, 6.5, 13].map((x) => (
            <path key={x} d={`M${x - 1.7} 9.5H${x + 1.7}V17.5H${x - 1.7}Z`} fill="#fff" />
          ))}
          <path d="M-1.8 6H1.8V12H-1.8Z" fill={INK} />
          <rect x={-7.5} y={-16} width={15} height={24} rx={5} fill="#3a3558" stroke={INK} strokeWidth={2} />
          {[
            { y: -10, on: !tile.green, lit: "#ff3b3f", off: "#6b2f3f" },
            { y: 2, on: !!tile.green, lit: "#3dff7c", off: "#23573f" },
          ].map(({ y, on, lit, off }) => (
            <g key={y}>
              {on && <circle cy={y} r={7.5} fill={lit} opacity={0.35} />}
              <circle cy={y} r={4.6} fill={on ? lit : off} stroke={INK} strokeWidth={1.4} />
              {on && <circle cx={-1.5} cy={y - 1.5} r={1.2} fill="#fff" />}
            </g>
          ))}
        </g>
      );
  }
}

const GROUND: Record<Tile["kind"], string> = { tailwind: "#b6f5cf", pitfall: "#ffc2c2", laurel: "#2f8cff", trip: "#ff5a1f", vine: "#c9f2a5", ring: "#6d3fd1", boot: "#ffd9a8", light: "#ff8f8f" };
const groundOf = (tile: Tile) => (tile.kind === "ring" ? ringLook(tile.to).ground : tile.kind === "light" && tile.green ? "#8df0ae" : GROUND[tile.kind]);

/** A tile as it looks now: the traffic lights change during a race. */
export const tileNow = (tile: Tile, switched = false): Tile => (tile.kind === "light" ? { ...tile, green: !!tile.green !== switched } : tile);

const SKY = "#a9dcff";

/** A roll check: the mountain, and what it takes to get past. */
function CheckArt({ roll }: { roll?: number }) {
  return (
    <>
      <path d="M-24 19L-11 -4L-6 2L3 -14L24 19Z" fill="#8a87a8" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
      <path d="M3 -14L-2.6 -4L.5 -6L3.5 -2.5L6.5 -5.5L9.2 -4.2Z" fill="#fff" stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
      {roll && (
        <>
          <Word x={0} y={1.5} size={16} fill="#ffd23f">
            {`${roll}+`}
          </Word>
          <Word x={0} y={12} size={7.2} fill="#fff" line={2.6}>
            TO PASS
          </Word>
        </>
      )}
    </>
  );
}

/** A roll check on its own. Like a tile without its n, one without a roll stands for all of them. */
export function CheckIcon({ roll, className = "size-7" }: { roll?: number; className?: string }) {
  return (
    <Framed ground={SKY} className={className}>
      <CheckArt roll={roll} />
    </Framed>
  );
}

const WAY = "#1f6fe0";

/** Where the track splits, or two roads meet: an arrow along each way on. The directions point away from the space. */
function Signpost({ ins, outs }: { ins: Point[]; outs: Point[] }) {
  const lines = [...ins.map((d) => `M0 0L${d.x * 17} ${d.y * 17}`), ...outs.map((d) => `M0 0L${d.x * 8} ${d.y * 8}`)].join("");
  const heads = outs.map((d) => <path key={`${d.x},${d.y}`} d="M6 -7.5L15.5 0L6 7.5Z" transform={`rotate(${(Math.atan2(d.y, d.x) * 180) / Math.PI})`} />);
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <g fill={INK} stroke={INK} strokeWidth={4}>
        <path d={lines} strokeWidth={10} />
        {heads}
      </g>
      <path d={lines} fill="none" stroke="#fff" strokeWidth={6} />
      <g fill="#fff">{heads}</g>
    </g>
  );
}

/** A space's art by itself, cropped and with an edge. */
function Framed({ ground, className, children }: { ground: string; className: string; children: ReactNode }) {
  const clip = useId();
  return (
    <svg aria-hidden viewBox="-18 -18 36 36" className={`shrink-0 ${className}`}>
      <clipPath id={clip}>
        <rect x={-17} y={-17} width={34} height={34} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect x={-17} y={-17} width={34} height={34} fill={ground} />
        {children}
      </g>
      <rect x={-17} y={-17} width={34} height={34} fill="none" stroke={INK} strokeWidth={2} />
    </svg>
  );
}

/** One tile on its own. */
export function TileIcon({ tile, className = "size-7", angle = 0 }: { tile: Tile; className?: string; angle?: number }) {
  return (
    <Framed ground={groundOf(tile)} className={className}>
      <TileArt tile={tile} angle={angle} />
    </Framed>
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

/** The vine itself, from its tile to where it ends. It hangs behind the track, so it shows between two rows. */
function Beanstalk({ from, to }: { from: Point; to: Point }) {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const length = Math.hypot(dx, dy);
  const n = Math.max(2, Math.round(length / 17));
  const at = (t: number, side: number) => `${from.x + dx * t - (dy / length) * side} ${from.y + dy * t + (dx / length) * side}`;
  let d = `M${at(0, 0)}`;
  for (let i = 0; i < n; i++) d += `Q${at((i + 0.5) / n, i % 2 ? 9 : -9)} ${at((i + 1) / n, 0)}`;
  const turn = (Math.atan2(dy, dx) * 180) / Math.PI;
  return (
    <>
      <path d={d} fill="none" stroke={INK} strokeWidth={13} strokeLinecap="round" />
      <path d={d} fill="none" stroke="#1f9d4c" strokeWidth={8} strokeLinecap="round" />
      {Array.from({ length: n }, (_, i) => (
        <path key={i} d={LEAF} transform={`translate(${at((i + 0.5) / n, i % 2 ? 4 : -4)}) rotate(${turn + (i % 2 ? 60 : -30)}) scale(1.15)`} fill="#4fd06a" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
      ))}
    </>
  );
}

/** The whole board, from the file the server plays by (docs/boards.md says how it looks). */
export function BoardArt({ board, layout, switched, className }: { board: Board; layout: BoardLayout; /** The traffic lights are the other way round than at the start. */ switched?: boolean; className?: string }) {
  const id = useId();
  const { start, second, first } = layout;
  const spaces = [...layout.spaces.map((s, i) => ({ s, n: i + 1, tile: board.spaces[i].tile, check: 0 })), ...layout.high.map((s, i) => ({ s, n: layout.enter + i, tile: board.fork!.spaces[i].tile, check: board.fork!.spaces[i].check }))];
  const mid = middle(start);
  return (
    <svg
      aria-hidden
      viewBox={`${-MARGIN} ${-MARGIN} ${layout.cols * CELL + 2 * MARGIN} ${layout.rows * CELL + 2 * MARGIN}`}
      className={className}
    >
      {spaces.map(({ s, tile }, i) => tile?.kind === "vine" && <Beanstalk key={i} from={middle(s)} to={middle(layout.spaces[tile.to! - 1])} />)}
      {[start, ...spaces.map((x) => x.s), second, first].map((s, i) => (
        <path key={i} d={s.path} fill={INK} stroke={INK} strokeWidth={2 * MARGIN - 1} strokeLinejoin="round" />
      ))}
      <path d={start.path} fill="#fff" stroke={INK} strokeWidth={2} />
      <g transform={`translate(${mid.x} ${mid.y}) rotate(${start.h > start.w ? 90 : 0})`}>
        <Word x={0} y={0} size={14} fill="#a98bff">
          START
        </Word>
      </g>
      {spaces.map(({ s, n, tile: plain, check }, i) => {
        const tile = plain && tileNow(plain, switched);
        const m = middle(s);
        const post = layout.signposts.find((p) => p.shape === s);
        return (
          <g key={i}>
            <path d={s.path} fill={post ? WAY : check ? SKY : tile ? groundOf(tile) : TRACK[(n - 1) % TRACK.length]} />
            {(tile || post || check) && (
              <clipPath id={`${id}${i}`}>
                <path d={s.path} />
              </clipPath>
            )}
            {tile && (
              <>
                <g clipPath={`url(#${id}${i})`}>
                  <g transform={`translate(${m.x} ${m.y})`}>
                    <TileArt tile={tile} angle={tileAngle(s, tile)} />
                  </g>
                </g>
              </>
            )}
            {!!check && (
              <g clipPath={`url(#${id}${i})`}>
                <g transform={`translate(${m.x} ${m.y})`}>
                  <CheckArt roll={check} />
                </g>
              </g>
            )}
            {post && (
              <g clipPath={`url(#${id}${i})`}>
                <g transform={`translate(${m.x} ${m.y})`}>
                  <Signpost ins={post.ins} outs={post.outs} />
                </g>
              </g>
            )}
            {!tile && !post && !check && n % 5 === 0 && (
              <Word x={m.x} y={m.y} size={14} fill="#fff">
                {String(n)}
              </Word>
            )}
            <path d={s.path} fill="none" stroke={INK} strokeWidth={2} />
          </g>
        );
      })}
      {layout.signs.map(({ name, x, y, dir }) => (
        <g key={name} transform={`translate(${x} ${y})`}>
          <path d="M-7 5L0 -6L7 5Z" transform={`translate(${dir.x * 54} ${dir.y * 17}) rotate(${(Math.atan2(dir.y, dir.x) * 180) / Math.PI + 90})`} fill="#ffd23f" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
          <Word x={0} y={0} size={13} fill="#fff">
            {name}
          </Word>
        </g>
      ))}
      <Second shape={second} />
      <path d={second.path} fill="none" stroke={INK} strokeWidth={2} />
      <First shape={first} />
      <path d={first.path} fill="none" stroke={INK} strokeWidth={2} />
    </svg>
  );
}

/** Just a board's shape, for the board picker. */
export function BoardShape({ board, className }: { board: Board; className?: string }) {
  const low = [...board.start, ...board.spaces.map((s) => s.cell), ...board.finish];
  // The other road, with the spaces where it leaves and comes back.
  const high = board.fork && [board.spaces[board.fork.from - 2], ...board.fork.spaces, board.spaces[board.fork.to - 1]].map((s) => s.cell);
  const cells = [...low, ...(high ?? [])];
  const cols = Math.max(...cells.map((c) => c[0])) + 1;
  const rows = Math.max(...cells.map((c) => c[1])) + 1;
  const line = Math.max(cols / 60, rows / 34) * 5;
  return (
    <svg aria-hidden viewBox={`0 0 ${cols} ${rows}`} className={className}>
      {[low, high].map((road, i) => road && <polyline key={i} points={road.map(([x, y]) => `${x + 0.5},${y + 0.5}`).join(" ")} fill="none" stroke={INK} strokeWidth={line} strokeLinecap="square" />)}
    </svg>
  );
}
