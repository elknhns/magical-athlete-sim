"use client";

import Link from "next/link";
import { useEffect, useRef, type ButtonHTMLAttributes, type CSSProperties, type InputHTMLAttributes, type ReactNode } from "react";
import type { Timer } from "@/lib/useRoom";
import { Logo } from "./Logo";
import { Signature } from "./Signature";

const BUTTONS = {
  primary: "bg-accent text-white",
  secondary: "bg-white text-ink",
  danger: "bg-ember text-ink",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof BUTTONS }) {
  return <button type="button" className={`btn ${BUTTONS[variant]} ${className}`} {...props} />;
}

/** A small square button in a corner of the screen. */
export const iconButton =
  "flex size-11 shrink-0 items-center justify-center rounded-xl border-[2.5px] border-ink font-title text-[17px] shadow-[0_3px_0_#141414] cursor-pointer";

export function Input({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`min-h-12 w-full rounded-2xl border-[3px] border-ink bg-white px-4 text-ink placeholder:text-muted/70 focus:outline-4 focus:outline-offset-1 focus:outline-accent ${className}`}
      {...props}
    />
  );
}

export function Card({ children, className = "" }: { children?: ReactNode; className?: string }) {
  return <section className={`panel p-4 ${className}`}>{children}</section>;
}

/** The column every screen but the race sits in. */
export function Page({ children, className = "max-w-xl" }: { children: ReactNode; className?: string }) {
  return <main className={`mx-auto flex w-full flex-1 flex-col gap-3 p-4 pb-6 ${className}`}>{children}</main>;
}

/** A page under the game's title. */
export function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-10 sm:py-16">
      <Link href="/" className="self-center text-center">
        <h1>
          <Logo className="mx-auto w-full max-w-[340px] sm:max-w-[400px]" />
        </h1>
        <p className="mt-3 inline-block rounded-full border-2 border-ink bg-white px-3 py-0.5 text-sm font-extrabold">
          Draft legends. Roll dice. Cheat a little.
        </p>
      </Link>
      {children}
      <Signature />
    </main>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-xl border-2 border-ink bg-[#ffd9cc] px-3 py-2 text-sm font-bold text-ink">
      {children}
    </p>
  );
}

/** Something over the screen: closes with Escape, its backdrop, or whatever is inside. */
export function Modal({ label, onClose, className = "", children }: { label: string; onClose: () => void; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={onClose}
      // The dialog has no padding, so a click on the element itself is on the backdrop.
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={`m-auto bg-transparent text-ink backdrop:bg-ink/65 ${className}`}
    >
      {children}
    </dialog>
  );
}

/**
 * A bar that drains until the server acts on its own, with the seconds left.
 * The bar is pure CSS: it starts at the share of time left and runs down
 * over the time left. Without motion it can't drain, so only the seconds show.
 */
export function TimerBar({ timer, secondsLeft, label }: { timer: Timer | null; secondsLeft: number | null; /** After the seconds, e.g. "then you roll". */ label?: string }) {
  if (!timer || secondsLeft === null) return null;
  const urgent = secondsLeft <= 5;
  return (
    <div className="flex items-center gap-2">
      <div className="h-3 flex-1 overflow-hidden rounded-full border-2 border-ink bg-mist motion-reduce:hidden" role="presentation">
        <div
          key={timer.deadline}
          className={`h-full w-full origin-left ${urgent ? "bg-ember" : "bg-gold"}`}
          // More than the full time left means that it hasn't started yet.
          style={
            {
              "--from": Math.min(1, timer.leftMs / timer.fullMs),
              animation: `drain ${Math.min(timer.leftMs, timer.fullMs)}ms linear ${Math.max(0, timer.leftMs - timer.fullMs)}ms both`,
            } as CSSProperties
          }
        />
      </div>
      <span className="shrink-0 text-xs font-extrabold tabular-nums">
        {Math.min(secondsLeft, Math.round(timer.fullMs / 1000))} s{label && `, ${label}`}
      </span>
    </div>
  );
}
