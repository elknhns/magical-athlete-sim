"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { DEFAULTS, getVolumes, onVolumes, setVolumes, sfx, wake } from "@/lib/audio";
import { CLICK } from "@/lib/audio/sfx";
import { Button, iconButton, Modal } from "./ui";

/** Wakes the sound up on the first tap or key, and makes buttons click. */
export function SoundRoot() {
  useEffect(() => {
    const wakers = ["pointerdown", "touchend", "keydown"] as const;
    const click = (e: MouseEvent) => {
      wake();
      const on = e.target instanceof Element && e.target.closest("button, a, [type=checkbox]");
      if (on && !on.classList.contains("throw")) sfx(CLICK);
    };
    wakers.forEach((type) => window.addEventListener(type, wake, true));
    window.addEventListener("click", click, true);
    return () => {
      wakers.forEach((type) => window.removeEventListener(type, wake, true));
      window.removeEventListener("click", click, true);
    };
  }, []);
  return null;
}

/** Opens the volumes. Crossed out while the sound is off. */
export function SoundButton({ className = "" }: { className?: string }) {
  const volumes = useSyncExternalStore(onVolumes, getVolumes, () => DEFAULTS);
  const [open, setOpen] = useState(false);
  const off = volumes.muted || (volumes.music === 0 && volumes.effects === 0);
  return (
    <>
      <button type="button" className={`${iconButton} bg-white text-ink ${className}`} aria-label={off ? "Sound: off" : "Sound"} onClick={() => setOpen(true)}>
        <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" fill="currentColor" />
          <path d={off ? "M16 9.5l5 5M21 9.5l-5 5" : "M15.5 9a4.2 4.2 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"} />
        </svg>
      </button>
      {open && (
        <Modal label="Sound" onClose={() => setOpen(false)} className="w-[min(360px,92vw)] overflow-visible">
          <div className="panel flex flex-col gap-4 p-4">
            <h2 className="font-title text-xl">Sound</h2>
            <Volume label="Music" value={volumes.music} disabled={volumes.muted} onChange={(music) => setVolumes({ music })} />
            <Volume label="Effects" value={volumes.effects} disabled={volumes.muted} onChange={(effects) => setVolumes({ effects })} onDone={() => sfx(CLICK)} />
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" aria-pressed={volumes.muted} onClick={() => setVolumes({ muted: !volumes.muted })}>
                {volumes.muted ? "Turn sound on" : "Mute all"}
              </Button>
              <Button className="flex-1" onClick={() => setOpen(false)}>
                Done
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

function Volume({ label, value, disabled, onChange, onDone }: { label: string; value: number; disabled: boolean; onChange: (v: number) => void; onDone?: () => void }) {
  return (
    <label className={`flex flex-col gap-1 font-extrabold ${disabled ? "opacity-50" : ""}`}>
      <span className="flex justify-between">
        {label}
        <span className="text-muted tabular-nums">{Math.round(value * 100)}%</span>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={Math.round(value * 100)}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        onPointerUp={onDone}
        className="h-11 w-full cursor-pointer accent-accent"
      />
    </label>
  );
}
