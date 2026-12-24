"use client";

import { useEffect, useRef } from "react";
import type { RacerInfo } from "@/lib/protocol";
import { Button } from "../ui";
import { PlayingCard } from "./PlayingCard";

export interface CardAction {
  label: string;
  /** Left out while the action has to wait, for example for your turn. */
  run?: () => void;
}

/** A racer's full card over the screen, with what you can do with it now. */
export function RacerDialog({
  racer,
  note,
  action,
  onClose,
}: {
  racer: RacerInfo;
  note?: string;
  action?: CardAction;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={racer.name}
      onClose={onClose}
      // The dialog has no padding, so a click on the element itself is on the backdrop.
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-auto w-[min(300px,82vw,calc((100svh-11rem)*0.716))] overflow-visible bg-transparent backdrop:bg-[#141414]/65"
    >
      <div className="flex animate-[slide-in_0.2s_ease-out] flex-col gap-3">
        <PlayingCard racer={racer} />
        {note && <p className="rounded-xl bg-card px-3 py-2 text-center text-sm font-semibold text-ink">{note}</p>}
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onClose} className="flex-1">
            Close
          </Button>
          {action && (
            <Button onClick={action.run} disabled={!action.run} className="flex-[2]">
              {action.label}
            </Button>
          )}
        </div>
      </div>
    </dialog>
  );
}
