import type { RacerInfo } from "@/lib/protocol";

/** A racer with its ability. Clickable when `onClick` is given. */
export function RacerCard({
  racer,
  onClick,
  disabled,
  selected,
  note,
}: {
  racer: RacerInfo;
  onClick?: () => void;
  disabled?: boolean;
  selected?: boolean;
  note?: string;
}) {
  const body = (
    <>
      <span className="text-3xl leading-none">{racer.emoji}</span>
      <span className="flex min-w-0 flex-1 flex-col text-left">
        <span className="font-semibold">
          {racer.name}
          {note && <span className="ml-1.5 text-xs font-normal text-muted">{note}</span>}
        </span>
        <span className="text-xs text-muted">{racer.ability}</span>
      </span>
    </>
  );
  const base = `flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 transition ${
    selected ? "border-accent bg-accent/15 ring-2 ring-accent/40" : "border-line bg-card"
  }`;
  if (!onClick) return <div className={base}>{body}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`${base} enabled:cursor-pointer enabled:hover:border-accent enabled:hover:bg-accent/10 disabled:cursor-default`}
    >
      {body}
    </button>
  );
}
