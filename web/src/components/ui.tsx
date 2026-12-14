import Link from "next/link";
import type { ButtonHTMLAttributes, CSSProperties, InputHTMLAttributes, ReactNode } from "react";
import type { Timer } from "@/lib/useRoom";

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger" }) {
  const styles = {
    primary: "bg-accent text-accent-ink hover:brightness-110 shadow-sm",
    secondary: "border border-line bg-card text-ink hover:bg-bg-deep",
    ghost: "text-muted hover:text-ink hover:bg-bg-deep",
    danger: "text-danger hover:bg-bg-deep",
  }[variant];
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`}
      {...props}
    />
  );
}

export function Input({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`w-full rounded-xl border border-line bg-card px-4 py-2.5 text-ink placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 ${className}`}
      {...props}
    />
  );
}

export function Card({ children, className = "" }: { children?: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-line bg-card p-6 shadow-sm ${className}`}>{children}</section>;
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-10 sm:py-16">
      <Link href="/" className="self-center text-center">
        <h1 className="sign-text font-display text-5xl tracking-wide sm:text-6xl">Myth Marathon</h1>
        <p className="mt-2 inline-block rounded-full bg-card/90 px-3 py-0.5 text-sm font-semibold text-muted shadow-sm">
          Draft legends. Roll dice. Cheat a little.
        </p>
      </Link>
      {children}
    </main>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-sm font-medium text-danger">
      {children}
    </p>
  );
}

/**
 * A bar that drains until the server acts on its own, with the seconds left.
 * The bar is pure CSS: it starts at the share of time left and runs down
 * over the time left. Without motion it can't drain, so only the seconds show.
 */
export function TimerBar({
  timer,
  secondsLeft,
  label,
  urgent = false,
}: {
  timer: Timer | null;
  secondsLeft: number | null;
  /** Shown before the seconds, e.g. "Auto-roll in". */
  label: string;
  urgent?: boolean;
}) {
  if (!timer || secondsLeft === null) return null;
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-bg-deep motion-reduce:hidden" role="presentation">
        <div
          key={timer.deadline}
          className={`h-full w-full origin-left rounded-full transition-colors ${urgent ? "bg-danger" : "bg-accent"}`}
          style={
            {
              "--from": Math.min(1, timer.leftMs / timer.fullMs),
              animation: `drain ${timer.leftMs}ms linear forwards`,
            } as CSSProperties
          }
        />
      </div>
      <span className={`shrink-0 text-xs tabular-nums ${urgent ? "font-semibold text-danger" : "text-muted"}`}>
        {label} {secondsLeft}s
      </span>
    </div>
  );
}
