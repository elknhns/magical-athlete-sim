import type { ClientMessage, RoomView } from "@/lib/protocol";
import type { Lookup } from "@/lib/names";
import { Card } from "../ui";
import { RacerCard } from "./RacerCard";

export function DraftBoard({
  room,
  l,
  secondsLeft,
  send,
}: {
  room: RoomView;
  l: Lookup;
  secondsLeft: number | null;
  send: (m: ClientMessage) => void;
}) {
  const match = room.match!;
  const draft = match.draft!;
  const yourTurn = draft.drafterId === room.youId;
  const n = match.players.length;
  const racersById = new Map(match.players.map((p) => [p.id, p.racers]));

  // Which racer each past pick took: the k-th time a player appears in the
  // order is their k-th drafted racer.
  const seen = new Map<string, number>();
  const picks = draft.order.map((playerId, i) => {
    const k = seen.get(playerId) ?? 0;
    seen.set(playerId, k + 1);
    return { playerId, i, racerId: i < draft.pick ? racersById.get(playerId)?.[k] : undefined };
  });
  const rounds = Array.from({ length: draft.order.length / n }, (_, r) => picks.slice(r * n, r * n + n));

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-3 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-2xl">Snake draft</h2>
          <span className="text-sm text-muted">
            Pick {draft.pick + 1} of {draft.order.length}
          </span>
        </div>
        <p className={yourTurn ? "font-semibold text-accent" : ""} aria-live="polite">
          {yourTurn ? "Your pick! Choose a racer below." : <>Waiting for <b>{l.player(draft.drafterId)}</b> to pick…</>}
          {secondsLeft !== null && (
            <span className={`ml-2 text-xs ${yourTurn && secondsLeft <= 10 ? "font-semibold text-danger" : "text-muted"}`}>
              {yourTurn ? "Auto-pick" : "Time left"}: {secondsLeft}s
            </span>
          )}
        </p>

        <ol className="flex flex-col gap-1.5" aria-label="Pick order">
          {rounds.map((round, r) => (
            <li key={r} className="flex items-center gap-1.5">
              <span className="w-20 shrink-0 whitespace-nowrap text-xs text-muted">
                Round {r + 1} {r % 2 ? "←" : "→"}
              </span>
              <span className="flex flex-1 flex-wrap gap-1.5">
                {round.map((p) => (
                  <span
                    key={p.i}
                    className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${
                      p.i === draft.pick
                        ? "border-accent bg-accent text-accent-ink font-semibold"
                        : p.i < draft.pick
                          ? "border-line text-muted"
                          : "border-line"
                    }`}
                  >
                    {p.racerId && <span>{l.racer(p.racerId).emoji}</span>}
                    {l.player(p.playerId)}
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ol>
      </Card>

      <Card className="flex flex-col gap-2 p-4">
        <h3 className="font-display text-xl">Available racers</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {draft.pool.map((id) => (
            <RacerCard
              key={id}
              racer={l.racer(id)}
              disabled={!yourTurn}
              onClick={() => send({ type: "draftPick", racerId: id })}
            />
          ))}
        </div>
      </Card>

      <Card className="flex flex-col gap-3 p-4">
        <h3 className="font-display text-xl">Teams so far</h3>
        <ul className="grid gap-2 sm:grid-cols-2">
          {match.players.map((p) => (
            <li key={p.id} className="rounded-xl border border-line px-3 py-2">
              <p className={`font-semibold ${p.id === room.youId ? "text-accent" : ""}`}>{l.player(p.id)}</p>
              <p className="text-sm">
                {p.racers.length === 0 ? (
                  <span className="text-muted">No racers yet</span>
                ) : (
                  p.racers.map((id) => `${l.racer(id).emoji} ${l.racer(id).name}`).join(", ")
                )}
              </p>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
