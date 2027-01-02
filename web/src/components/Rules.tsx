"use client";

import { useState, type ReactNode } from "react";
import { NOTES, PACKS, RACERS } from "@/lib/content";
import type { Racer, TileKind } from "@/lib/protocol";
import { Demo } from "./Demo";
import { CheckIcon, TileIcon } from "./game/BoardArt";
import { Portrait } from "./game/Portrait";
import { Button, iconButton, Modal } from "./ui";

const TILES: { kind: TileKind; n: number; to?: number; green?: boolean; name: string; does: string }[] = [
  { kind: "tailwind", n: 2, name: "Tailwind", does: "Blows the racer forward by the number on it." },
  { kind: "pitfall", n: 2, name: "Pitfall", does: "Sends the racer back by the number on it." },
  { kind: "laurel", n: 0, name: "Laurel", does: "Worth 1 point, and you keep it even if the racer is moved off again." },
  { kind: "trip", n: 0, name: "Trip", does: "The racer trips." },
  { kind: "vine", n: 0, to: 22, name: "Beanstalk", does: "The racer climbs the vine, up to the space where it ends." },
  { kind: "ring", n: 0, to: 20, name: "Fairy ring", does: "The racer comes out of the other ring with the same colour and sign, further on or further back." },
  { kind: "boot", n: 0, name: "Giant's boot", does: "Kicks the racer straight down to the first space below it, or to the start." },
  { kind: "light", n: 1, green: true, name: "Traffic light", does: "Where the track crosses itself, a light says who may go. See below." },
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
    ...PACKS.map((p): [string, Racer[]] => [p.name, RACERS.filter((r) => r.pack === p.id)]),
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
          <li>Draft 4 racers each. The order turns around after everyone has picked. Or the host has them dealt at random.</li>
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
        <p>If effects would keep setting each other off without end, they go round once, in order, and then stop.</p>
      </Section>

      <Section title="Tiles">
        <ul className="flex flex-col">
          {TILES.map((t) => (
            <Showable key={t.kind} film={t.kind} name={t.name} icon={<TileIcon tile={t} className="size-10 shrink-0" />}>
              <strong className="font-extrabold">{t.name}.</strong> {t.does}
            </Showable>
          ))}
        </ul>
        <p>A tile goes off for any racer that ends a move on it, also when an ability put it there. A move made by a tile never sets off another tile. Abilities don’t protect against tiles.</p>
      </Section>

      <Section title="Traffic lights">
        <ul className="flex flex-col gap-2">
          {[
            { green: true, text: "Green: walk past it, or onto it. The space belongs to both ways that cross there." },
            { green: false, text: "Red: a move along the track stops right in front of it, and nobody can walk or be pushed onto it. A leap gets over it." },
          ].map(({ green, text }) => (
            <li key={text} className="flex items-center gap-2.5">
              <TileIcon tile={{ kind: "light", n: 1, green }} className="size-10 shrink-0" />
              <span>{text}</span>
            </li>
          ))}
        </ul>
        <p>There are two lights, and one is green while the other is red. They change every round, just before the turn of whoever went first in the race, even if that racer misses the turn or has left the track.</p>
        <p>A racer on a light that turns red is hit by the traffic: it’s knocked 1 space ahead and trips. So stopping on a green light nearly always costs a turn, unless someone moves you off it in time.</p>
        <p>There is one way to stand on a red light: Kumbakarna throws you there, or you swap with someone who is there. You may walk on from there, but the traffic hits you if you are still there when the light turns red again.</p>
      </Section>

      <Section title="Where the track splits">
        <ul className="flex flex-col">
          {[
            { roll: 2, film: "gate", name: "the fork", text: "To enter the Mountain road, you need a roll of 2 or more. If your move goes past the fork with such a roll, you choose a road. Every other move past the fork takes the River road, so the Tortoise, who never rolls, and Echo repeating someone’s roll can’t go up." },
            { roll: 5, film: "summit", name: "the summit", text: "To get past the summit, you need a roll of 5 or more. With less, your move ends on the summit, and you stay there until you roll it. Other racers’ abilities can still move you past, and that’s the only way for the Tortoise." },
          ].map(({ roll, film, name, text }) => (
            <Showable key={roll} film={film} name={name} icon={<CheckIcon roll={roll} className="size-10 shrink-0" />}>
              {text}
            </Showable>
          ))}
        </ul>
        <p>Only the die counts for a roll check, before anything is added. Two dice count together.</p>
        <p>The pitfall just past the entrance drops a racer back in front of the fork. From then on that racer has to take the River road.</p>
        <p>Whoever is closer to the finish is ahead, whichever road they are on. The numbers show it: the higher one is ahead, which is why the mountain skips a few.</p>
        <p>Racers on different roads don’t share a space or pass each other, and an ability that reaches a number of spaces doesn’t reach the other road.</p>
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

const Arrow = () => (
  <svg aria-hidden width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" className="rules-arrow shrink-0">
    <path d="M3 5l4 4 4-4" />
  </svg>
);

/** A line of the rules that opens to a film of what it says. */
function Showable({ film, name, icon, children }: { film: string; name: string; icon: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="border-t-2 border-lilac first:border-t-0">
      <details onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary className="flex min-h-12 cursor-pointer items-center gap-2.5 py-1.5">
          {icon}
          <span className="min-w-0 flex-1">{children}</span>
          <Arrow />
        </summary>
        <div className="pb-3">{open && <Demo id={film} name={name} />}</div>
      </details>
    </li>
  );
}

function RacerRules({ racer }: { racer: Racer }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="border-t-2 border-lilac first:border-t-0">
      <details onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary className="flex min-h-12 cursor-pointer items-center gap-2.5 py-1">
          <Portrait racer={racer} className="size-10" />
          <span className="min-w-0 flex-1">
            <span className="block font-title text-[15px] leading-tight font-normal">{racer.name}</span>
            <span className="block text-xs text-muted">{racer.title}</span>
          </span>
          <Arrow />
        </summary>
        <div className="flex flex-col gap-2 pb-3">
          <p>{racer.text}</p>
          {open && <Demo id={racer.id} name={racer.name} />}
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
