"use client";

import { useEffect, useState } from "react";
import { greet } from "@/lib/audio";
import type { Racer } from "@/lib/protocol";
import { Demo } from "../Demo";
import { Button, Modal } from "../ui";
import { PlayingCard } from "./PlayingCard";

/** A racer's full card over the screen, or a film of what it does. */
export function RacerDialog({ racer, notes = [], onClose }: { racer: Racer; /** What is going on with it in this race. */ notes?: string[]; onClose: () => void }) {
  const [film, setFilm] = useState(false);
  useEffect(() => greet(racer.id), [racer.id]);
  return (
    <Modal label={racer.name} onClose={onClose} className="w-[min(300px,82vw,calc((100svh-14.5rem)*0.716))] overflow-visible">
      <div className="flex animate-[slide-in_0.2s_ease-out] flex-col gap-3">
        {film ? (
          <div className="panel flex flex-col gap-2 p-3">
            <h2 className="font-title text-xl leading-tight">{racer.name}</h2>
            <p className="text-[13px] leading-snug font-bold">{racer.text}</p>
            <Demo id={racer.id} name={racer.name} />
          </div>
        ) : (
          <PlayingCard racer={racer} />
        )}
        {notes.length > 0 && (
          <ul className="rounded-2xl border-[3px] border-ink bg-white px-3 py-2 text-center text-sm font-bold">
            {notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
        <Button onClick={() => setFilm(!film)}>{film ? "Show the card" : "See it in action"}</Button>
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
    </Modal>
  );
}
