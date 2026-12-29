"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { RACERS } from "@/lib/content";
import { CHANGELOG, getSeen, markSeen, onSeen, seenOnServer, unseen } from "@/lib/news";
import { Changelog } from "./Changelog";
import { Portrait } from "./game/Portrait";
import { Button, Modal } from "./ui";

/** How many entries the dialog shows. The rest are on /changelog. */
const MOST = 3;

/**
 * A bar over every page while there are changes this browser hasn't seen. It
 * takes its own room (--news in globals.css), so it never covers a game, and
 * the changes themselves only open on a tap.
 */
export function News() {
  const news = unseen(CHANGELOG, useSyncExternalStore(onSeen, getSeen, seenOnServer));
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const reading = path === "/changelog";
  useEffect(() => {
    if (reading) markSeen();
  }, [reading]);
  if (!news.length || reading) return null;

  const faces = news[0].changes.flatMap((c) => RACERS.filter((r) => c.about === "racer" && r.id === c.id)).slice(0, 2);
  const close = () => {
    setOpen(false);
    markSeen();
  };
  return (
    <aside aria-label="What’s new" className="news-bar flex shrink-0 justify-center border-b-[3px] border-ink bg-gold">
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="flex min-w-0 cursor-pointer items-center gap-2 pl-3 text-left focus-visible:-outline-offset-4!">
        <span className="flex shrink-0 gap-1">
          {faces.map((r) => (
            <Portrait key={r.id} racer={r} className="size-8" />
          ))}
        </span>
        <span className="min-w-0 leading-tight">
          <span className="block text-[11px] font-extrabold">What’s new in {news[0].version}</span>
          <span className="block truncate font-title text-sm leading-tight">{news[0].title}</span>
        </span>
        <span className="shrink-0 px-1 text-sm font-extrabold underline">See</span>
      </button>
      <button type="button" aria-label="Dismiss what’s new" onClick={markSeen} className="flex w-11 shrink-0 cursor-pointer items-center justify-center focus-visible:-outline-offset-4!">
        <svg aria-hidden width="14" height="14" viewBox="0 0 14 14">
          <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <Modal label="What’s new" onClose={close} className="w-[min(520px,94vw)] overflow-visible">
          <div className="panel flex max-h-[86svh] flex-col gap-3 p-4">
            <h1 className="font-title text-2xl">What’s new</h1>
            <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
              <Changelog entries={news.slice(0, MOST)} />
            </div>
            {/* Not in this tab during a game. */}
            <Link href="/changelog" target={path === "/room" ? "_blank" : undefined} onClick={close} className="self-center py-1 text-sm font-extrabold text-accent underline">
              All changes
            </Link>
            <Button onClick={close}>Close</Button>
          </div>
        </Modal>
      )}
    </aside>
  );
}
