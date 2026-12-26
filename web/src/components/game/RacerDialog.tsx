"use client";

import { useEffect } from "react";
import { greet } from "@/lib/audio";
import type { Racer } from "@/lib/protocol";
import { Button, Modal } from "../ui";
import { PlayingCard } from "./PlayingCard";

/** A racer's full card over the screen. */
export function RacerDialog({ racer, notes = [], onClose }: { racer: Racer; /** What is going on with it in this race. */ notes?: string[]; onClose: () => void }) {
  useEffect(() => greet(racer.id), [racer.id]);
  return (
    <Modal label={racer.name} onClose={onClose} className="w-[min(300px,82vw,calc((100svh-11rem)*0.716))] overflow-visible">
      <div className="flex animate-[slide-in_0.2s_ease-out] flex-col gap-3">
        <PlayingCard racer={racer} />
        {notes.length > 0 && (
          <ul className="rounded-2xl border-[3px] border-ink bg-white px-3 py-2 text-center text-sm font-bold">
            {notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
    </Modal>
  );
}
