"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { greet } from "@/lib/audio";
import type { ClientMessage, RoomView } from "@/lib/protocol";
import type { Lookup } from "@/lib/names";
import { seatColor } from "@/lib/seats";
import type { Playback } from "@/lib/usePlayback";
import type { Timer } from "@/lib/useRoom";
import { useScrollToTop } from "@/lib/useScrollToTop";
import { Button, TimerBar } from "../ui";
import { RulesButton } from "../Rules";
import { SoundButton } from "../Sound";
import { PickCard, PickedRacer } from "./PickCard";
import { PlayingCard } from "./PlayingCard";
import { Portrait } from "./Portrait";

/** How long a drafted card takes to reach its player. Keep it under the pause for "drafted" in usePlayback. */
const FLIGHT_MS = 1050;

export function DraftBoard({
  room,
  l,
  playback,
  secondsLeft,
  timer,
  send,
  onCard,
}: {
  room: RoomView;
  l: Lookup;
  playback: Playback;
  secondsLeft: number | null;
  timer: Timer | null;
  send: (m: ClientMessage) => void;
  onCard: (racerId: string) => void;
}) {
  const match = room.match!;
  const draft = match.draft!;
  const { shown, pending } = playback;
  const [chosen, setChosen] = useState<string | null>(null);
  const n = match.players.length;
  const perPlayer = draft.order.length / n;

  // The draft as far as it has been shown: picks still to play back haven't happened yet.
  const coming = new Set(pending.filter((e) => e.type === "drafted").map((e) => e.racerId));
  const pickNo = draft.pick - coming.size;
  const deal = draft.deals.length - pending.filter((e) => e.type === "dealt").length;
  const cards = draft.deals[deal - 1];
  const hands = new Map(match.players.map((p) => [p.id, p.racers.filter((id) => !coming.has(id))]));
  const owner = new Map([...hands].flatMap(([playerId, ids]) => ids.map((id) => [id, playerId] as const)));

  const allTaken = cards.every((id) => owner.has(id));
  const drafter = allTaken ? undefined : draft.order[pickNo];
  const after = pickNo + 1 < n * 2 * deal ? draft.order[pickNo + 1] : undefined;
  const yourTurn = pending.length === 0 && draft.drafterId === room.youId;
  // Someone may take the racer you were eyeing.
  const pick = chosen && cards.includes(chosen) && !owner.has(chosen) ? l.racer(chosen) : null;

  useScrollToTop(deal);

  // Fly each card to whoever takes it, but not the ones taken before this screen opened.
  const taken = shown.findLast((x) => x.event.type === "drafted");
  const main = useRef<HTMLElement>(null);
  const flyer = useRef<HTMLDivElement>(null);
  const flown = useRef(taken?.seq);
  useLayoutEffect(() => {
    if (!taken || taken.seq === flown.current) return;
    flown.current = taken.seq;
    const card = main.current?.querySelector(`[data-card="${taken.event.racerId}"]`);
    const slot = main.current?.querySelector(`[data-slot="${taken.event.racerId}"]`);
    if (card && slot && flyer.current && !matchMedia("(prefers-reduced-motion: reduce)").matches) fly(flyer.current, card, slot);
  }, [taken]);

  let status = "Dealing the next racers…";
  if (drafter && !after) {
    status = `The last card goes to ${drafter === room.youId ? "you" : l.player(drafter)}.`;
  } else if (drafter) {
    status = drafter === room.youId ? "Your pick! Choose a racer." : `${l.player(drafter)} is picking.`;
    status += ` Next: ${after === room.youId ? "you" : l.player(after!)}${after === drafter ? " again" : ""}.`;
  } else if (draft.deals.length === deal && draft.pick === draft.order.length) {
    status = "Everyone has their racers!";
  }

  return (
    <main ref={main} className="draft">
      <header className="draft-head sticky top-0 z-20 border-b-[3px] border-ink bg-white lg:static lg:border-b-0">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-3 lg:gap-3 lg:py-4">
          <div className="flex items-center justify-between gap-3 lg:flex-wrap lg:gap-2">
            <h1 className="font-title text-xl whitespace-nowrap sm:text-2xl lg:mr-auto">Snake draft</h1>
            <span className="ml-auto text-right text-[13px] leading-tight font-extrabold lg:order-1 lg:ml-0 lg:w-full lg:text-left">
              <span className="max-sm:block">Deal {deal} of {perPlayer / 2}</span>
              <span className="max-sm:hidden"> · </span>
              <span className="max-sm:block">pick {Math.min(pickNo + 1, draft.order.length)} of {draft.order.length}</span>
            </span>
            <RulesButton />
            <SoundButton />
          </div>
          <ul className="grid auto-cols-fr grid-flow-col gap-1.5 sm:gap-2.5 lg:grid-flow-row" aria-label="Who has which racers">
            {draft.order.slice(0, n).map((playerId) => {
              const seat = seatColor(match, playerId);
              const now = playerId === drafter;
              return (
                <li
                  key={playerId}
                  aria-current={now || undefined}
                  className={`min-w-0 rounded-xl border-[2.5px] border-ink p-1 lg:flex lg:items-center lg:gap-2 lg:p-1.5 lg:pl-2.5 ${now ? "outline-[3px] outline-offset-1 outline-accent" : ""}`}
                  style={{ background: seat.color, color: seat.ink }}
                >
                  <p className="mb-1 truncate text-center text-[11px] leading-tight font-extrabold lg:mb-0 lg:flex-1 lg:text-left lg:text-sm">{l.shortPlayer(playerId)}</p>
                  <div className="mx-auto grid w-fit shrink-0 grid-cols-2 gap-1 sm:grid-cols-4">
                    {Array.from({ length: perPlayer }, (_, i) => {
                      const id = hands.get(playerId)?.[i];
                      return id ? (
                        <button key={id} type="button" data-slot={id} onClick={() => onCard(id)} aria-label={l.racer(id).name} className="cursor-pointer">
                          <Portrait racer={l.racer(id)} className="size-6 border-2 sm:size-9 lg:size-10" />
                        </button>
                      ) : (
                        <span key={i} className="size-6 rounded-md border-2 border-dashed border-ink bg-white/40 sm:size-9 sm:rounded-lg lg:size-10" />
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="text-[13px] font-extrabold" aria-live="polite">
            {status}
          </p>
          <TimerBar timer={timer} secondsLeft={secondsLeft} />
        </div>
      </header>

      {/* Two full rows for any number of players: each deal has two racers a player. */}
      <div className="draft-cards flex-1 px-4 pt-4 pb-6 lg:py-4" style={{ "--wide-cols": Math.max(n, 2), "--around": "32px" } as CSSProperties}>
        <div className="card-table">
          {cards.map((id, i) => {
            const by = owner.get(id);
            return (
              <div key={id} data-card={id} className="animate-[deal_0.35s_ease-out_both]" style={{ animationDelay: `${i * 60}ms` }}>
                <PickCard
                  racer={l.racer(id)}
                  selected={id === pick?.id}
                  onClick={() => { if (by || !room.youId) return onCard(id); setChosen(id); greet(id); }}
                  gone={by ? { why: l.shortPlayer(by), ...seatColor(match, by) } : undefined}
                />
              </div>
            );
          })}
        </div>
      </div>

      {room.youId && <footer className="draft-foot sticky bottom-0 z-20 border-t-[3px] border-ink bg-white lg:border-t-0">
        <div className="mx-auto flex max-w-5xl flex-col gap-2.5 px-4 pt-2.5 pb-4">
          {pick && <PickedRacer racer={pick} />}
          <Button onClick={() => pick && send({ type: "draftPick", racerId: pick.id })} disabled={!yourTurn || !pick} className="text-[17px]">
            {yourTurn ? (pick ? `Draft ${pick.name}` : "Choose a racer") : pick ? `${pick.name}: wait for your pick` : "Wait for your pick"}
          </Button>
        </div>
      </footer>}

      {/* The card on its way to a player: only seen while it flies. */}
      <div ref={flyer} aria-hidden inert className="pointer-events-none fixed top-0 left-0 z-50 origin-top-left opacity-0">
        {taken && <TakenCard playerId={taken.event.playerId!} racerId={taken.event.racerId!} room={room} l={l} />}
      </div>
    </main>
  );
}

function TakenCard({ playerId, racerId, room, l }: { playerId: string; racerId: string; room: RoomView; l: Lookup }) {
  const seat = seatColor(room.match!, playerId);
  return (
    <div className="grid rounded-[20px] border-[3px] border-ink p-1.5" style={{ background: seat.color, color: seat.ink }}>
      <p className="truncate px-1 pb-1 text-center font-title text-[15px]">{playerId === room.youId ? "You take" : `${l.shortPlayer(playerId)} takes`}</p>
      <div className="grid text-ink">
        <PlayingCard racer={l.racer(racerId)} roomy />
      </div>
    </div>
  );
}

/** Lifts a copy of the card off the table, then drops it into the player's slot. */
function fly(el: HTMLElement, card: Element, slot: Element) {
  const from = card.getBoundingClientRect();
  const to = slot.getBoundingClientRect();
  el.style.width = `${from.width}px`;
  const height = el.offsetHeight;
  // The players are above the cards, or beside them on a wide screen.
  const head = slot.closest("header")!.getBoundingClientRect();
  const header = head.left < from.right ? head.bottom : 0;
  // The card may be scrolled out of sight: then it starts from the nearest edge.
  const top = Math.max(header + 8, Math.min(from.top, window.innerHeight - height - 90));
  const at = (x: number, y: number, scale: number) => `translate(${x}px, ${y}px) scale(${scale})`;
  const lifted = at(from.left - from.width * 0.04, top - 6, 1.08);
  el.animate(
    [
      { transform: at(from.left, top, 1), opacity: 1, easing: "ease-out" },
      { transform: lifted, opacity: 1, offset: 0.15 },
      { transform: lifted, opacity: 1, offset: 0.5, easing: "ease-in" },
      { transform: at(to.left, to.top, to.width / from.width), opacity: 1, offset: 0.92 },
      { transform: at(to.left, to.top, to.width / from.width), opacity: 0 },
    ],
    FLIGHT_MS,
  );
  slot.animate([{ opacity: 0 }, { opacity: 0, offset: 0.9 }, { opacity: 1 }], FLIGHT_MS);
}
