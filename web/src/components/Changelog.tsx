"use client";

import { boardById, RACERS } from "@/lib/content";
import type { Change, ChangelogEntry } from "@/lib/gen/content";
import { differing } from "@/lib/news";
import { BoardShape } from "./game/BoardArt";
import { Portrait } from "./game/Portrait";

const day = (date: string) => new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Changes to racers, boards and the game around them, with a changed card's text before and after. */
export function Changelog({ entries }: { entries: ChangelogEntry[] }) {
  return (
    <div className="flex flex-col gap-6 text-sm leading-snug font-semibold">
      {entries.map((e) => (
        <section key={e.id} className="flex flex-col gap-1">
          <h2 className="font-title text-lg leading-tight font-normal">{e.title}</h2>
          <p className="text-xs font-extrabold text-muted">
            Version {e.version} · <time dateTime={e.date}>{day(e.date)}</time>
          </p>
          <ul className="flex flex-col">
            {e.changes.map((c) => (
              <ChangeItem key={c.about + c.id} change={c} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function ChangeItem({ change: c }: { change: Change }) {
  const racer = c.about === "racer" ? RACERS.find((r) => r.id === c.id)! : undefined;
  const board = c.about === "board" ? boardById(c.id) : undefined;
  return (
    <li className="flex flex-col gap-1.5 border-t-2 border-lilac py-2.5 first:border-t-0">
      <div className="flex items-center gap-2.5">
        {racer ? <Portrait racer={racer} className="size-10" /> : board && <BoardShape board={board} className="size-10 shrink-0" />}
        <h3 className="min-w-0 flex-1 font-title text-[15px] leading-tight font-normal">{racer?.name ?? board?.name ?? c.name}</h3>
        <span className={`chip ${c.kind === "new" ? "bg-gold" : "bg-lilac"}`}>{c.kind}</span>
      </div>
      {c.before && c.after ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-2.5 gap-y-1.5">
          <dt className="font-extrabold text-muted">Before</dt>
          <dd className="text-muted">
            <Text text={c.before} other={c.after} mark="bg-[#ffd9cc]" />
          </dd>
          <dt className="font-extrabold">Now</dt>
          <dd>
            <Text text={c.after} other={c.before} mark="bg-mint" />
          </dd>
        </dl>
      ) : (
        <p>{c.note ?? racer?.text}</p>
      )}
    </li>
  );
}

/** A card's text with the words marked that differ from its other version. */
function Text({ text, other, mark }: { text: string; other: string; mark: string }) {
  const [start, words, end] = differing(text, other);
  return (
    <>
      {start} {words && <mark className={`rounded-sm box-decoration-clone px-0.5 text-ink ${mark}`}>{words}</mark>} {end}
    </>
  );
}
