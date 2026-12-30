"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { sfx } from "@/lib/audio";
import { OVERTAKE, POINT } from "@/lib/audio/sfx";
import { ordinal, type Lookup } from "@/lib/names";
import type { RaceResult, RoomView } from "@/lib/protocol";
import { seatColor } from "@/lib/seats";
import { StarIcon } from "./BoardArt";
import { Portrait } from "./Portrait";

/** The show, in milliseconds: a look at the old standings, the points of this race, then everyone's new place. */
const TICK = 100;
const COUNT_FROM = 1300;
const COUNT_FOR = 1200;
const MOVE_AT = COUNT_FROM + COUNT_FOR + 500;
const MOVE_FOR = 1100;
/** A row's height, in pixels. */
const ROW = 62;

const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

/** The match so far, and what the last race did to it. */
export function standingsAfter(room: RoomView, result: RaceResult) {
  const rows = room.match!.players.map((p, seat) => {
    const placing = result.placings.find((x) => x.playerId === p.id);
    const extra = (placing?.laurels ?? 0) + (placing?.coins ?? 0);
    const gain = (placing?.points ?? 0) + extra;
    return { id: p.id, seat, placing, extra, gain, before: p.score - gain, after: p.score };
  });
  /** Where each row stands, and the place it shares with everyone who has as many points. */
  const rank = (key: "before" | "after") => {
    const order = [...rows].sort((a, b) => b[key] - a[key] || a.seat - b.seat);
    return new Map(order.map((r, at) => [r.id, { at, place: 1 + order.filter((x) => x[key] > r[key]).length }]));
  };
  const [was, is] = [rank("before"), rank("after")];
  return rows.map((r) => ({ ...r, was: was.get(r.id)!, is: is.get(r.id)! })).sort((a, b) => a.is.at - b.is.at);
}

/** Everyone's points in the match. Those of the last race are added on screen, and then the players change places. */
export function Leaderboard({ room, l, result, onDone }: { room: RoomView; l: Lookup; result: RaceResult; /** Everything has been shown. */ onDone: () => void }) {
  const match = room.match!;
  const rows = standingsAfter(room, result);
  const moves = rows.some((r) => r.was.at !== r.is.at);
  const [time, setTime] = useState(0);
  const end = moves ? MOVE_AT + MOVE_FOR : MOVE_AT;
  const share = Math.min(1, Math.max(0, (time - COUNT_FROM) / COUNT_FOR));
  const moved = time >= MOVE_AT;
  const counted = (gain: number, part = share) => Math.round(gain * part);

  const onTick = useEffectEvent((now: number) => {
    const part = (t: number) => Math.min(1, Math.max(0, (t - COUNT_FROM) / COUNT_FOR));
    if (rows.some((r) => counted(r.gain, part(now)) !== counted(r.gain, part(now - TICK)))) sfx(POINT);
    if (now === MOVE_AT && moves) sfx(OVERTAKE);
    if (now === end) onDone();
  });
  const over = time >= end;
  useEffect(() => {
    if (over) return;
    const id = setTimeout(() => {
      setTime(time + TICK);
      onTick(time + TICK);
    }, TICK);
    return () => clearTimeout(id);
  }, [time, over]);

  return (
    <ol aria-label="Leaderboard" className="relative" style={{ height: rows.length * ROW }}>
      {rows.map((r) => {
        const { at, place } = moved ? r.is : r.was;
        const up = r.was.at - r.is.at;
        const left = r.gain - counted(r.gain);
        const p = r.placing;
        return (
          <li
            key={r.id}
            className={`leader absolute inset-x-0 top-0 flex items-center gap-2 rounded-xl border-[2.5px] border-ink px-2 ${r.id === room.youId ? "bg-cream" : "bg-white"} ${up > 0 ? "climbs" : ""}`}
            style={{ height: ROW - 6, transform: `translateY(${at * ROW}px)` }}
          >
            <span className="flex w-7 shrink-0 flex-col items-center leading-none">
              <span className="font-title text-xl">{place}</span>
              {moved && up !== 0 && (
                <span className={`mt-0.5 text-[11px] font-black ${up > 0 ? "text-[#0b7a45]" : "text-[#b3261e]"}`}>
                  <span aria-hidden>{up > 0 ? "▲" : "▼"}</span>
                  <span className="sr-only">{up > 0 ? "up " : "down "}</span>
                  {Math.abs(up)}
                </span>
              )}
            </span>
            {p && <Portrait racer={l.racer(p.racerId)} seat={seatColor(match, r.id).color} className="size-10 shrink-0" />}
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate font-extrabold">{l.player(r.id)}</span>
              <span className="flex items-center gap-2 text-xs font-bold whitespace-nowrap text-muted">
                {p?.out ? "Out" : p?.place ? `${ordinal(p.place)} ${signed(p.points)}` : "No prize"}
                {r.extra !== 0 && (
                  <span className="flex items-center gap-0.5">
                    <StarIcon className="size-4" />
                    <span className="sr-only">Extra points </span>
                    {signed(r.extra)}
                  </span>
                )}
              </span>
            </span>
            {left !== 0 && <span className={`rounded-full border-2 border-ink px-2 font-title text-base ${left > 0 ? "bg-gold" : "bg-ember"}`}>{signed(left)}</span>}
            <span key={r.after - left} className={`w-9 shrink-0 text-right font-title text-2xl tabular-nums ${share > 0 && r.gain !== 0 ? "animate-[pop-in_0.2s_ease-out]" : ""}`}>
              {r.after - left}
            </span>
            <Check ready={room.players.some((x) => x.id === r.id && x.ready)} />
          </li>
        );
      })}
    </ol>
  );
}

/** Whether a player is ready for the next race. */
function Check({ ready }: { ready: boolean }) {
  return (
    <span className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-ink ${ready ? "bg-[#9be3c2]" : "border-dashed bg-white opacity-50"}`}>
      {ready && (
        <svg aria-hidden viewBox="0 0 12 12" className="size-3.5">
          <path d="M2 6.5L5 9.5L10 3" fill="none" stroke="#141414" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      <span className="sr-only">{ready ? "Ready" : "Not ready"}</span>
    </span>
  );
}
