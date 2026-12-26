import type { ReactNode } from "react";
import type { ClientMessage, Decision, RoomView, Runner } from "@/lib/protocol";
import type { Lookup } from "@/lib/names";
import { seatColor } from "@/lib/seats";
import type { Logged, Timer } from "@/lib/useRoom";
import { Button, TimerBar } from "../ui";
import { Portrait } from "./Portrait";
import { ThrowButton, type Throw } from "./ThrowButton";

interface Question {
  text: string;
  /** Instead of the ability's name, for you and for the others. */
  title?: [string, string];
  /** The button that uses the ability. Left out when using it means choosing a racer. */
  yes?: string;
  /** The button that declines, if you may. */
  no?: string;
  /** The answer that rolls: you throw the die with its button. */
  rolls?: "yes" | "no" | "both";
  /** What happens to the racers it is about, shown next to them. */
  fate?: string;
}

/** What each ability prompt asks. */
function question(d: Decision, l: Lookup, runners: Runner[]): Question {
  const target = d.targets?.[0] ? l.racer(d.targets[0]).name : "";
  switch (d.kind) {
    case "stone":
      return { text: "Turn a racer to stone? It trips.", no: "No thanks" };
    case "curse":
      return { text: "Name a racer: its ability does nothing until your next turn.", no: "No thanks" };
    case "box":
      return { text: "Make a racer roll a die? On a 1 it trips, on a 6 you move 2.", no: "Keep it shut" };
    case "throw":
      if (d.roll) return { text: `${d.roll} so far. Throw the next die.`, title: ["A 6! Roll again", "rolls again"], yes: "Roll the die", rolls: "yes" };
      return { text: "On a 1 you trip, on a 6 Pandora moves 2.", title: ["Pandora makes you roll!", "has to roll for Pandora"], yes: "Roll the die", rolls: "yes" };
    case "swap":
      return { text: "Swap places with a racer just ahead of you?", no: "Stay here" };
    case "jump":
      return { text: "Jump to a racer's space instead of rolling?", no: "Roll instead", rolls: "no" };
    case "bat":
      return { text: `You rolled a ${d.roll}. Fly to ${target}'s space instead?`, yes: "Fly", no: `Move ${d.roll}` };
    case "reroll":
      return { text: `You rolled ${d.roll}. Reroll? You must keep the second roll.`, yes: "Reroll", no: `Keep the ${d.roll}`, rolls: "yes" };
    case "echo":
      return { text: `Repeat ${target}'s ${d.roll} now? Then you won't roll on your turn.`, yes: `Move ${d.roll}`, no: "Wait" };
    case "dice":
      return { text: "Roll 2 dice? If they add up to 10 or more, you fall back 4.", yes: "Roll 2 dice", no: "Roll 1", rolls: "both" };
    case "discord": {
      // Protected (Barong, Hermes), or in the middle of the order.
      const still = runners.filter((r) => !r.place && !r.out && r.racerId !== d.racerId && !d.targets?.includes(r.racerId)).map((r) => l.racer(r.racerId).name);
      const you = d.to ? `You go to space ${d.to}.` : "You stay where you are.";
      const others = still.length ? ` ${new Intl.ListFormat("en").format(still)} ${still.length > 1 ? "stay" : "stays"} put.` : "";
      return { text: `Flip everyone's order, yours too? ${you}${others} Once per race.`, yes: "Flip them", no: "Roll instead", rolls: "no" };
    }
    case "leap":
      return { text: `Leap straight to ${target} on space ${d.to}? Once per race.`, yes: "Leap", no: "Roll instead", rolls: "no" };
    case "dawn":
      return { text: `${target} is about to finish. Stop it on the last space? Once per race.`, yes: "Stop it", no: "Let it go" };
    case "volley":
      return { text: "Trip every racer within 5 spaces ahead? You don't move this turn.", yes: "Loose the arrows", no: "Roll instead", rolls: "no", fate: "trips" };
  }
}

/** How the racer moves this turn, where its card alone doesn't say. */
function stateNote(run: Runner | undefined): string | null {
  if (run?.cursed) return "You're cursed: your ability does nothing this turn.";
  switch (run?.racerId) {
    case "phaethon":
      return run.falling
        ? "You're Falling: move your roll −1. The next corner flips you to Rising."
        : "You're Rising: move your roll +2. The next corner flips you to Falling.";
    case "kabayan":
      return run.tokens ? `Up to 3 on your roll, and +${run.tokens} for the racers that passed you.` : null;
    case "arjuna":
      return run.resting ? "You shot last turn, so now you have to roll." : null;
  }
  return null;
}

/** The sheet at the bottom of the race: whose turn it is, and what you can do now. */
export function TurnSheet({
  room,
  l,
  secondsLeft,
  timer,
  lastRoll,
  moving,
  onThrow,
  send,
}: {
  room: RoomView;
  l: Lookup;
  secondsLeft: number | null;
  timer: Timer | null;
  lastRoll?: Logged;
  /** The racer whose move is still playing out on the board. */
  moving?: string;
  /** You threw a die this hard. */
  onThrow: (power: number) => void;
  send: (m: ClientMessage) => void;
}) {
  const match = room.match!;
  const d = moving ? undefined : match.decision;
  const racerId = moving ?? d?.racerId ?? match.activeRacerId ?? "";
  const actor = { racerId, playerId: match.runners.find((r) => r.racerId === racerId)?.playerId ?? "" };
  const yours = !moving && actor.playerId === room.youId;
  const racer = l.racer(actor.racerId);
  const roll = lastRoll?.event.dice ?? (match.lastRoll ? [match.lastRoll] : []);
  // The die that stays on the table for the Sphinx (see remembered in turn.go).
  const kept = lastRoll?.event.racerId === "wukong" ? roll.length - 1 : roll.indexOf(Math.max(...roll));

  const toss = (m: ClientMessage) => (t: Throw) => {
    onThrow(t.power);
    send({ ...m, throw: t.seed });
  };

  let title: string;
  let text: string;
  let actions: ReactNode = null;
  let ask: Question | undefined;
  if (d) {
    ask = question(d, l, match.runners);
    title = yours ? (ask.title?.[0] ?? `${racer.title}?`) : `${l.player(d.playerId)} ${ask.title?.[1] ?? "is deciding"}`;
    text = yours || ask.title ? ask.text : `${racer.name}: ${racer.title}`;
    const answer = (use: boolean, racerId?: string) => () => send({ type: "decide", use, racerId });
    if (yours) {
      actions = (
        <div className="flex flex-wrap gap-2.5">
          {d.choose &&
            d.targets?.map((id) => (
              <Button key={id} onClick={answer(true, id)} className="flex-1 bg-gold! py-1 text-ink!">
                <Portrait racer={l.racer(id)} className="size-9" />
                <span className="font-title font-normal">{l.racer(id).name}</span>
              </Button>
            ))}
          {!ask.no ? null : ask.rolls === "no" || ask.rolls === "both" ? (
            <ThrowButton variant="secondary" onThrow={toss({ type: "decide", use: false })} className="min-h-14 flex-1 font-title font-normal">
              {ask.no}
            </ThrowButton>
          ) : (
            <Button variant="secondary" onClick={answer(false)} className="min-h-14 flex-1 font-title font-normal">
              {ask.no}
            </Button>
          )}
          {ask.yes &&
            (ask.rolls === "yes" || ask.rolls === "both" ? (
              <ThrowButton onThrow={toss({ type: "decide", use: true })} className="min-h-14 flex-[1.4] font-title text-lg font-normal">
                {ask.yes}
              </ThrowButton>
            ) : (
              <Button onClick={answer(true)} className="min-h-14 flex-[1.4] font-title text-lg font-normal">
                {ask.yes}
              </Button>
            ))}
        </div>
      );
    }
  } else if (yours) {
    title = `Your turn, ${racer.name}!`;
    text = stateNote(match.runners.find((r) => r.racerId === racer.id)) ?? racer.text;
    const big = "min-h-15 flex-1 rounded-[18px] font-title text-[22px] font-normal";
    const rolls = racer.id !== "tortoise" || match.runners.find((r) => r.racerId === racer.id)?.cursed;
    actions = rolls ? (
      <ThrowButton onThrow={toss({ type: "roll" })} className={big} hint="Hold to shake, let go to throw">
        Roll the die
      </ThrowButton>
    ) : (
      <Button onClick={() => send({ type: "roll" })} className={big}>
        Plod forward
      </Button>
    );
  } else {
    title = actor.playerId === room.youId ? "Your turn" : `${l.player(actor.playerId)}'s turn`;
    text = `${racer.name}: ${racer.text}`;
  }

  return (
    <section className="race-sheet panel flex flex-col gap-3 px-4 pt-3 pb-4" aria-label="This turn">
      <div className="flex items-center gap-3">
        <Portrait racer={racer} seat={seatColor(match, actor.playerId).color} className="size-14" />
        <div className="min-w-0 flex-1" aria-live="polite">
          <h2 className="font-title text-xl leading-tight">{title}</h2>
          <p className="mt-0.5 text-[13px] leading-snug font-bold">{text}</p>
        </div>
        {roll.length > 0 && (
          <div className="flex shrink-0 flex-col items-center gap-1">
            <div key={lastRoll?.seq} className="flex animate-[pop_0.4s_ease-out] gap-1">
              {roll.slice(-3).map((v, i) => (
                <span
                  key={i}
                  className={`flex items-center justify-center rounded-xl border-[2.5px] border-ink font-title ${roll.length > 1 ? "size-8 text-lg" : "size-11 text-2xl"} ${roll.length > 1 && i === kept - Math.max(0, roll.length - 3) ? "bg-gold" : "bg-mist"}`}
                >
                  {v}
                </span>
              ))}
            </div>
            <span className="text-[11px] font-extrabold">Last roll</span>
          </div>
        )}
      </div>
      {yours && ask?.fate && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {d?.targets?.map((id) => (
            <li key={id} className="flex items-center gap-1.5 text-[13px] font-extrabold">
              <Portrait racer={l.racer(id)} className="size-9" />
              {l.racer(id).name} {ask.fate}
            </li>
          ))}
        </ul>
      )}
      {actions && <div className="flex flex-col">{actions}</div>}
      <div className={`mt-auto ${moving ? "invisible" : ""}`}>
        <TimerBar timer={timer} secondsLeft={secondsLeft} label={!yours ? undefined : d && ask?.no ? "then no" : "then you roll"} />
      </div>
    </section>
  );
}
