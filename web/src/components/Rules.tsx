"use client";

import { useState } from "react";
import { NOTES, RACERS } from "@/lib/content";
import type { Racer, TileKind } from "@/lib/protocol";
import { TileIcon } from "./game/BoardArt";
import { Portrait } from "./game/Portrait";
import { Button, iconButton, Modal } from "./ui";

const TILES: { kind: TileKind; n: number; name: string; does: string }[] = [
  { kind: "tailwind", n: 2, name: "Tailwind", does: "Blows the racer forward by the number on it." },
  { kind: "pitfall", n: 2, name: "Pitfall", does: "Sends the racer back by the number on it." },
  { kind: "laurel", n: 0, name: "Laurel", does: "Worth 1 point, and you keep it even if the racer is moved off again." },
  { kind: "trip", n: 0, name: "Trip", does: "The racer trips." },
];

const WORDS: [string, string][] = [
  ["Trip", "A tripped racer misses its next turn. Until then its ability doesn't move it on other turns either, but others can still move it."],
  ["Pass", "Only a racer's own move passes others: it starts behind them and ends ahead of them. Being pushed, dragged or blown past someone doesn't count."],
  ["End a move", "Any move counts, on anyone's turn: a roll, a hop, a push or a tile."],
  ["The lead", "The racer furthest ahead that is still racing. Racers that have finished don't count."],
  ["Ahead of me", "Spaces in front of the racer. Its own space isn't ahead."],
];

/** The rules of the game, and every racer with its fine print. Racers in this race come first. */
export function Rules({ racing = [] }: { racing?: string[] }) {
  const groups: [string, Racer[]][] = [
    ["In this race", racing.flatMap((id) => RACERS.filter((r) => r.id === id))],
    ["Base set", RACERS.filter((r) => r.pack === "base")],
    ["Nusantara pack", RACERS.filter((r) => r.pack === "nusantara")],
  ];
  return (
    <div className="flex flex-col gap-5 text-sm leading-snug font-semibold">
      <Section title="The goal">
        <p>Score the most points over 4 races. In every race the first two racers to finish score, and later races pay more.</p>
        <table className="w-full max-w-72 text-left font-extrabold tabular-nums">
          <thead>
            <tr className="text-muted">
              <th className="font-extrabold">Race</th>
              <th className="font-extrabold">1st</th>
              <th className="font-extrabold">2nd</th>
            </tr>
          </thead>
          <tbody>
            {[["1", 3, 1], ["2 and 3", 4, 2], ["4", 5, 3]].map(([race, first, second]) => (
              <tr key={race} className="border-t-2 border-lilac">
                <td className="py-0.5">{race}</td>
                <td>{first}</td>
                <td>{second}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="The match">
        <ol className="flex list-decimal flex-col gap-1 pl-5">
          <li>Draft 4 racers each. The order turns around after everyone has picked.</li>
          <li>Before a race, everyone secretly picks one of their racers. Each races only once.</li>
          <li>Everyone rolls to see who goes first. Then you take turns until two racers have finished.</li>
        </ol>
      </Section>

      <Section title="Your turn, in order">
        <ol className="flex list-decimal flex-col gap-1 pl-5">
          <li>Abilities that say “at the start of my turn”.</li>
          <li>Roll the die and move that far. Some racers may do something else instead.</li>
          <li>
            <strong className="font-extrabold">The tile</strong> on the space where the racer ends up goes off.
          </li>
          <li>
            <strong className="font-extrabold">Then the racers’ abilities</strong>: for passing, for ending a move, and “after I move”. They count from where the tile left the racer.
          </li>
        </ol>
        <p>If several abilities apply, they go in turn order from the racer whose turn it is. Any number of racers can share a space.</p>
      </Section>

      <Section title="Tiles">
        <ul className="flex flex-col gap-2">
          {TILES.map((t) => (
            <li key={t.kind} className="flex items-center gap-2.5">
              <TileIcon tile={t} className="size-10 shrink-0" />
              <span>
                <strong className="font-extrabold">{t.name}.</strong> {t.does}
              </span>
            </li>
          ))}
        </ul>
        <p>A tile goes off for any racer that ends a move on it, also when an ability put it there. A move made by a tile never sets off another tile. Abilities don’t protect against tiles.</p>
      </Section>

      <Section title="Words on the cards">
        <dl className="flex flex-col gap-1.5">
          {WORDS.map(([word, means]) => (
            <div key={word}>
              <dt className="inline font-extrabold">{word}.</dt> <dd className="inline">{means}</dd>
            </div>
          ))}
        </dl>
      </Section>

      {groups.map(
        ([title, racers]) =>
          racers.length > 0 && (
            <Section key={title} title={title}>
              <ul className="flex flex-col">
                {racers.map((r) => (
                  <RacerRules key={r.id} racer={r} />
                ))}
              </ul>
            </Section>
          ),
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-title text-lg font-normal">{title}</h2>
      {children}
    </section>
  );
}

function RacerRules({ racer }: { racer: Racer }) {
  return (
    <li className="border-t-2 border-lilac first:border-t-0">
      <details>
        <summary className="flex min-h-12 cursor-pointer items-center gap-2.5 py-1">
          <Portrait racer={racer} className="size-10" />
          <span className="min-w-0 flex-1">
            <span className="block font-title text-[15px] leading-tight font-normal">{racer.name}</span>
            <span className="block text-xs text-muted">{racer.title}</span>
          </span>
          <svg aria-hidden width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" className="rules-arrow">
            <path d="M3 5l4 4 4-4" />
          </svg>
        </summary>
        <div className="flex flex-col gap-1.5 pb-3 pl-12.5">
          <p>{racer.text}</p>
          <ul className="flex list-disc flex-col gap-1 pl-4 text-[13px] text-muted">
            {NOTES[racer.id]?.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      </details>
    </li>
  );
}

/** Opens the rules over the screen. */
export function RulesButton({ racing, className = "", label }: { racing?: string[]; className?: string; /** Words on the button instead of a question mark. */ label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {label ? (
        <Button variant="secondary" className={className} onClick={() => setOpen(true)}>
          {label}
        </Button>
      ) : (
        <button type="button" className={`${iconButton} bg-white text-ink ${className}`} aria-label="How to play" onClick={() => setOpen(true)}>
          ?
        </button>
      )}
      {open && (
        <Modal label="How to play" onClose={() => setOpen(false)} className="w-[min(520px,94vw)] overflow-visible">
          <div className="panel flex max-h-[86svh] flex-col gap-3 p-4">
            <h1 className="font-title text-2xl">How to play</h1>
            <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
              <Rules racing={racing} />
            </div>
            <Button onClick={() => setOpen(false)}>Close</Button>
          </div>
        </Modal>
      )}
    </>
  );
}
