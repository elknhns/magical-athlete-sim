"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Button } from "../ui";
import { sfx } from "@/lib/audio";
import { RATTLE } from "@/lib/audio/sfx";
import { Die } from "./Die";

/** How long the power gauge takes to fill, and then to empty again. Same as the gauge animation. */
const GAUGE_MS = 700;

/** What a throw is made of. Only seed goes to the server. */
export interface Throw {
  /** 0 to 1. */
  power: number;
  /** Everything about the throw in one number; the server mixes it into the dice. */
  seed: number;
}

/**
 * Hold it to shake the die, let go to throw. How long and how hard you shake
 * and when you let go decide what comes up (see stir in the engine). A plain
 * tap or key press throws too.
 */
export function ThrowButton({ children, onThrow, variant, className = "", hint }: { children: ReactNode; onThrow: (t: Throw) => void; variant?: "primary" | "secondary"; className?: string; hint?: string }) {
  const [state, setState] = useState<"idle" | "held" | "thrown">("idle");
  const held = useRef<{ since: number; mix: number } | null>(null);

  // Normally the roll comes back and this button goes away. If not, allow another try.
  useEffect(() => {
    if (state !== "thrown") return;
    const id = setTimeout(() => setState("idle"), 3000);
    return () => clearTimeout(id);
  }, [state]);

  // The die rattles in your hand.
  useEffect(() => {
    if (state !== "held") return;
    const id = setInterval(() => sfx(RATTLE, 0.7 + Math.random() * 0.5), 105);
    return () => clearInterval(id);
  }, [state]);

  const mix = (n: number) => {
    if (held.current) held.current.mix = (Math.imul(held.current.mix, 31) + Math.round(n * 1000)) | 0;
  };
  const hold = () => {
    if (state !== "idle") return;
    held.current = { since: performance.now(), mix: 17 };
    setState("held");
  };
  const drop = () => {
    held.current = null;
    setState((s) => (s === "held" ? "idle" : s));
  };
  const release = () => {
    if (!held.current) return;
    const time = performance.now() - held.current.since;
    const phase = (time / GAUGE_MS) % 2;
    const power = phase < 1 ? phase : 2 - phase;
    mix(time);
    mix(power);
    const seed = (held.current.mix >>> 1) || 1;
    held.current = null;
    setState("thrown");
    onThrow({ power, seed });
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== " " && e.key !== "Enter") return;
    e.preventDefault(); // or the browser clicks as well
    if (e.type === "keyup") release();
    else if (!e.repeat) hold();
  };

  return (
    <Button
      variant={variant}
      disabled={state === "thrown"}
      className={`throw relative overflow-hidden ${className}`}
      onPointerDown={(e: PointerEvent<HTMLButtonElement>) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        hold();
      }}
      onPointerMove={(e) => mix(e.clientX * 7 + e.clientY)}
      onPointerUp={release}
      onPointerCancel={drop}
      onKeyDown={onKey}
      onKeyUp={onKey}
      onBlur={drop}
      onContextMenu={(e) => e.preventDefault()}
      // Screen readers and voice control click without pressing.
      onClick={(e) => {
        if (e.detail !== 0 || state !== "idle") return;
        hold();
        release();
      }}
    >
      {state === "held" && <span aria-hidden className="gauge" />}
      <span className="relative flex items-center gap-3">
        <span className="flex text-[30px]">
          <Die value={5} motion={state === "held" ? "held" : undefined} />
        </span>
        <span className="flex flex-col items-start">
          <span>{state === "held" ? "Let go to throw!" : state === "thrown" ? "Thrown!" : children}</span>
          {hint && state === "idle" && <span className="font-sans text-xs font-extrabold opacity-90">{hint}</span>}
        </span>
      </span>
    </Button>
  );
}
