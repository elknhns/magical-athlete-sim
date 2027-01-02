import { useEffect, useState, type ReactNode } from "react";
import { boardById, spaceAt } from "@/lib/content";
import type { Board, ClientMessage, Decision, RoomView, Runner } from "@/lib/protocol";
import { rollsOn } from "@/lib/effects";
import { TILE_NAMES, type Lookup } from "@/lib/names";
import { seatColor } from "@/lib/seats";
import { getAutoRoll, saveAutoRoll } from "@/lib/session";
import type { Logged, Timer } from "@/lib/useRoom";
import { Button, TimerBar } from "../ui";
import { Portrait } from "./Portrait";
import { ThrowButton, type Throw } from "./ThrowButton";

export interface Question {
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

/** Where a road would take you: "space 15, a tailwind". */
function landing(board: Board, to = 0, high = false): string {
  const tile = spaceAt(board, to, high)?.tile;
  return `space ${to}${tile ? `, a ${TILE_NAMES[tile.kind]}` : ""}`;
}

/** What each ability prompt asks. */
export function question(d: Decision, l: Lookup, runners: Runner[], board: Board): Question {
  const target = d.targets?.[0] ? l.racer(d.targets[0]).name : "";
  switch (d.kind) {
    case "stone":
      return { text: "Turn a racer to stone? It trips.", no: "No thanks" };
    case "curse":
      return { text: "Name a racer: its ability does nothing until your next turn.", no: "No thanks" };
    case "box":
      return { text: "Make a racer roll a die? On a 1 it trips, on a 6 you move 2.", no: "Keep it shut" };
    case "throw":
      if (target) return { text: `Cyrano rolled ${d.roll}. The higher moves the difference ahead, and if he wins you trip.`, title: ["En garde!", "has to fence with Cyrano"], yes: "Roll the die", rolls: "yes" };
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
    case "push": {
      const last = d.last ?? 1;
      return {
        text: `${d.roll} so far. ${last < 5 ? `A ${last + 1} or more` : "Only a 6"} adds to it. Anything else and you sleep, next turn too.`,
        title: ["Push your luck?", "is feeling lucky"],
        yes: "Roll again",
        no: `Move ${d.roll}`,
        rolls: "yes",
      };
    }
    case "echo":
      return { text: `Repeat ${target}'s ${d.roll} now? Then you won't roll on your turn.`, yes: `Move ${d.roll}`, no: "Wait" };
    case "dice":
      return { text: "Roll 2 dice? If they add up to 10 or more, you fall back 6.", yes: "Roll 2 dice", no: "Roll 1", rolls: "both" };
    case "discord": {
      // Protected (Ondel-Ondel, Hermes), or in the middle of the order.
      const still = runners.filter((r) => !r.place && !r.out && r.racerId !== d.racerId && !d.targets?.includes(r.racerId)).map((r) => l.racer(r.racerId).name);
      const you = d.to ? `You go to space ${d.to}.` : "You stay where you are.";
      const others = still.length ? ` ${new Intl.ListFormat("en").format(still)} ${still.length > 1 ? "stay" : "stays"} put.` : "";
      return { text: `Flip everyone's order, yours too? ${you}${others} Once per race.`, yes: "Flip them", no: "Roll instead", rolls: "no" };
    }
    case "drag":
      return { text: "Drag a racer down to the start? You go too, and its player loses 2 points. Once per race.", no: "Not now" };
    case "leap":
      return { text: `Leap straight to ${target} on space ${d.to}? Once per race.`, yes: "Leap", no: "Roll instead", rolls: "no" };
    case "dawn":
      return { text: `${target} is about to finish. Stop it on the last space? Once per race.`, yes: "Stop it", no: "Let it go" };
    case "carve":
      return { text: `${target} rolled ${d.roll}. Make it roll again? The second roll counts. Once per round.`, yes: "Roll again", no: `Leave the ${d.roll}`, rolls: "yes" };
    case "strain":
      return { text: "Strain at your chain? You move your roll +4, but on a 1 you're out of the race.", yes: "Strain", no: "Just roll", rolls: "both" };
    case "wind":
      return { text: "Which way does the wind blow every other racer?", title: ["Fair or foul wind?", "is choosing the wind"], yes: "1 back", no: "1 ahead" };
    case "duel":
      return { text: `Duel ${target}? You both roll, and the higher moves the difference ahead. If you win, it also trips.`, yes: "En garde!", no: "Not now", rolls: "yes" };
    case "ride":
      return { text: `Ride along with ${target}, to about space ${d.to}? It moves 1 less.`, yes: "Hitch a ride", no: "Stay here" };
    case "claim":
      return { text: `You rolled ${d.roll}, and only you know. What do you tell them?`, title: ["What did you roll?", "is thinking up a number"] };
    case "doubt":
      return {
        text: `Munchausen says he rolled ${d.roll}. If that's a lie, he doesn't move. If it's true, he moves 2 more.`,
        title: ["Do you believe him?", "may doubt Munchausen"],
        yes: "Liar!",
        no: "Believe him",
      };
    case "whale":
      return { text: "Name your whale. Each time you pass it, you score 1 point.", title: ["Which one is your whale?", "is naming a whale"] };
    case "pact":
      return { text: `You rolled ${d.roll}. Pay a coin to move 2 more, to about space ${d.to}?`, yes: "Pay 1", no: `Move ${d.roll}` };
    case "road":
      return {
        text: `With a ${d.roll} you may climb. ${board.fork?.low}: ${landing(board, d.to)}. ${board.fork?.high}: ${landing(board, d.toHigh, true)}.`,
        title: ["Which way?", "is choosing a road"],
        yes: board.fork?.high,
        no: board.fork?.low,
      };
    case "volley":
      return { text: "Trip every racer within 5 spaces ahead, and move 2?", yes: "Loose the arrows", no: "Roll instead", rolls: "no", fate: "trips" };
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
    case "sisyphus":
      return run.tokens ? `You move your roll +${run.tokens}. On a 1 the boulder rolls you back ${run.tokens} instead.` : "No bonus yet: it grows by 1 with every move. On a 1 you stay put.";
    case "ratatoskr":
      return run.tokens ? `Your number is ${run.tokens}. This roll will be your new one.` : "This roll will be your number: you swap with whoever ahead of you rolls it next.";
    case "einherji":
      return run.tokens ? `You move your roll +${run.tokens}, for all the times you tripped.` : null;
    case "cinderella":
      return `The clock has struck ${run.tokens ?? 0} of 5. At 5 the race ends at once, and you score 1 point.`;
    case "faust":
      return run.tokens ? `${run.tokens} ${run.tokens === 1 ? "coin" : "coins"} left. After you roll, you may pay 1 to move 2 more.` : "Your coins are gone: you just move your roll.";
    case "surtr":
      return `${run.tokens ?? 0} of 5 trips so far. At 5 the race ends at once, and you score 3 points.`;
    case "arjuna":
      return run.resting ? "You shot last turn, so now you have to roll." : null;
  }
  return null;
}

/** What happens when the time is up, where that isn't "no" or a roll. */
const UNDECIDED: Partial<Record<Decision["kind"], string>> = { wind: "then 1 ahead", claim: "then the truth", whale: "then the first" };

/** How long an automatic roll waits, so that you see that it's your turn. */
const AUTO_MS = 800;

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
  const kept = rollsOn(lastRoll?.event.racerId) ? roll.length - 1 : roll.indexOf(Math.max(...roll));

  const toss = (m: ClientMessage) => (t: Throw) => {
    onThrow(t.power);
    send({ ...m, throw: t.seed });
  };

  // Only what leaves you nothing to choose goes by itself: your roll, or one that an ability demands.
  const [auto, setAuto] = useState(getAutoRoll);
  const demanded = d?.kind === "throw";
  const rolling = auto && yours && (!d || demanded);
  useEffect(() => {
    if (!rolling) return;
    const id = setTimeout(() => {
      onThrow(0.5);
      send({ ...(demanded ? { type: "decide", use: true } : { type: "roll" }), throw: 1 + Math.floor(Math.random() * 0x3fffffff) });
    }, AUTO_MS);
    return () => clearTimeout(id);
  }, [rolling, demanded, onThrow, send]);

  let title: string;
  let text: string;
  let actions: ReactNode = null;
  let ask: Question | undefined;
  if (d) {
    ask = question(d, l, match.runners, boardById(match.board));
    title = yours ? (ask.title?.[0] ?? `${racer.title}?`) : `${l.player(d.playerId)} ${ask.title?.[1] ?? "is deciding"}`;
    text = yours || ask.title ? ask.text : `${racer.name}: ${racer.title}`;
    const answer = (use: boolean, racerId?: string) => () => send({ type: "decide", use, racerId });
    if (yours) {
      actions = (
        <div className="flex flex-wrap gap-2.5">
          {d.choose &&
            d.targets?.map((id) => (
              <Button key={id} onClick={answer(true, id)} className="flex-1 bg-gold! py-1 text-ink!">
                {d.kind === "claim" ? (
                  <span className="font-title text-xl font-normal">{id}</span>
                ) : (
                  <>
                    <Portrait racer={l.racer(id)} className="size-9" />
                    <span className="font-title font-normal">{l.racer(id).name}</span>
                  </>
                )}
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
    const run = match.runners.find((r) => r.racerId === racer.id);
    text = stateNote(run) ?? racer.text;
    if (run?.ring && racer.id !== "andvari") text += " And you bear the ring: +2.";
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

  if (rolling) {
    actions = (
      <Button disabled className="min-h-15 rounded-[18px] font-title text-[22px] font-normal">
        Rolling for you…
      </Button>
    );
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
      <div className="mt-auto flex items-center gap-3">
        <div className={`min-w-0 flex-1 ${moving ? "invisible" : ""}`}>
        <TimerBar timer={timer} secondsLeft={secondsLeft} label={!yours ? undefined : (d && UNDECIDED[d.kind]) ?? (d && ask?.no ? "then no" : "then you roll")} />
        </div>
        {room.youId && (
          <button
            type="button"
            role="switch"
            aria-checked={auto}
            onClick={() => {
              setAuto(!auto);
              saveAutoRoll(!auto);
            }}
            className="-my-2 flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 text-xs font-extrabold"
          >
            Auto roll
            <span aria-hidden className={`flex h-6 w-10.5 rounded-full border-[2.5px] border-ink p-0.5 ${auto ? "justify-end bg-[#9be3c2]" : "bg-mist"}`}>
              <span className="aspect-square h-full rounded-full border-2 border-ink bg-white" />
            </span>
          </button>
        )}
      </div>
    </section>
  );
}
