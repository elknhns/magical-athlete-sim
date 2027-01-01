"use client";

import { useMemo, useState } from "react";
import { RACERS } from "@/lib/content";
import type { ClientMessage, Phase, RoomView, Runner } from "@/lib/protocol";
import { lookup } from "@/lib/names";
import { useCountdown } from "@/lib/useCountdown";
import { useGameSound } from "@/lib/useGameSound";
import { usePlayback } from "@/lib/usePlayback";
import type { Logged, Timer } from "@/lib/useRoom";
import { useScrollToTop } from "@/lib/useScrollToTop";
import { RulesButton } from "../Rules";
import { SoundButton } from "../Sound";
import { Page } from "../ui";
import { DraftBoard } from "./DraftBoard";
import { FinalStandings } from "./FinalStandings";
import { RacerDialog } from "./RacerDialog";
import { RaceIntro } from "./RaceIntro";
import { RaceResults } from "./RaceResults";
import { RaceScreen } from "./RaceScreen";
import { SecretPick } from "./SecretPick";

/** What the number on a racer's card means. */
function tokensNote(racerId: string, n: number): string {
  switch (racerId) {
    case "ratatoskr":
      return `His number is ${n}, his last roll.`;
    case "einherji":
      return `+${n} on his roll for the rest of the race.`;
    case "cinderella":
      return `The clock has struck ${n} of 5.`;
    case "faust":
      return `${n} ${n === 1 ? "coin" : "coins"} left: 1 buys 2 more spaces.`;
    case "surtr":
      return `${n} of 5 trips so far.`;
    case "sisyphus":
      return `+${n} on its next move, but ${n} back on a 1.`;
    default:
      return `+${n} on its next move.`;
  }
}

/** What a racer's card should add about this race. */
function notesOn(run: Runner | undefined): string[] {
  if (!run) return [];
  return [
    run.out && "Out of this race.",
    run.tripped && "Tripped: skips its next turn, and can't move itself until then.",
    run.asleep && "Asleep: skips his next turn.",
    run.cursed && "Cursed: its ability does nothing for now.",
    run.usedOnce && "Has used its ability this race.",
    run.racerId === "phaethon" && (run.falling ? "Falling: −1 on its roll." : "Rising: +2 on its roll."),
    run.ring && "Bears the cursed ring: +2 on its roll, and −1 point if it still has it when the race ends.",
    run.whale && `Hunting ${RACERS.find((r) => r.id === run.whale)?.name}.`,
    run.racerId === "skuld" && run.echoed && "Has carved this round.",
    run.tokens && tokensNote(run.racerId, run.tokens),
    run.coins && `Points on its card this race: ${run.coins}.`,
    run.laurels && `Laurels this race: ${run.laurels}.`,
  ].filter((x): x is string => !!x);
}

export function Game({ room, log, timer, send }: { room: RoomView; log: Logged[]; timer: Timer | null; send: (m: ClientMessage) => void }) {
  const match = room.match!;
  const l = useMemo(() => lookup(room), [room]);
  const [card, setCard] = useState<{ racerId: string; phase: Phase } | null>(null);
  const secondsLeft = useCountdown(timer?.deadline ?? null);
  const playback = usePlayback(log, match.runners);
  // Stay on the track until the last moves of a race have played out.
  const ending = match.runners.length > 0 && playback.pending.some((e) => e.type === "raceEnded");
  // And at the draft until its last card has reached its player.
  const drafting = !!match.draft && playback.pending.some((e) => e.type === "draftEnded");
  const phase = ending ? "racing" : drafting ? "draft" : room.phase;
  useScrollToTop(phase);
  useGameSound(room, phase, playback, secondsLeft);
  // The racer whose full card is open. It closes when the match moves on to another screen.
  const open = card?.phase === phase ? card.racerId : null;
  const onCard = (racerId: string) => setCard({ racerId, phase });
  // On the screens between races, your own racers come first in the rules.
  const mine = match.players.find((p) => p.id === room.youId)?.racers;
  const props = { room, l, secondsLeft, timer, send, onCard };

  return (
    <>
      {phase === "racing" ? (
        <RaceScreen {...props} playback={playback} />
      ) : phase === "draft" ? (
        <DraftBoard {...props} playback={playback} />
      ) : (
        // Whoever has a racer to pick gets the cards beside the board on a wide screen, and the end has its tracks in a row.
        <Page className={phase === "secretPick" && mine ? "secret-pick max-w-xl" : phase === "secretPick" || phase === "raceEnd" ? undefined : "relative max-w-5xl"}>
          <div className="absolute top-4 right-4 z-10 flex gap-2">
            <RulesButton racing={mine} />
            <SoundButton />
          </div>
          {phase === "secretPick" ? <SecretPick key={match.race} {...props} /> : phase === "raceEnd" ? <RaceResults {...props} /> : <FinalStandings {...props} />}
        </Page>
      )}
      <RaceIntro playing={playback.now} pending={playback.pending} match={match} l={l} />
      {open && (
        <RacerDialog
          key={open}
          racer={l.racer(open)}
          notes={phase === "racing" ? notesOn(playback.runners.find((r) => r.racerId === open)) : []}
          onClose={() => setCard(null)}
        />
      )}
    </>
  );
}
