"use client";

import { use, useState } from "react";
import { browser } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, friendlyError } from "@/lib/api";
import { BOARDS, PACKS, RACERS } from "@/lib/content";
import { MaxPlayers, MinPlayers, RacersPerPlayer as RACES } from "@/lib/gen/engine";
import type { RoomView, Settings } from "@/lib/protocol";
import { seatAt } from "@/lib/seats";
import { getSimulation, saveSimulation } from "@/lib/session";
import { PickedRacer } from "./game/PickCard";
import { Portrait } from "./game/Portrait";
import { Boards } from "./Lobby";
import { SoundButton } from "./Sound";
import { Button, Card, ErrorText } from "./ui";

interface Setup {
  /** Racer ids, team by team. */
  teams: string[][];
  settings: Settings;
}

const EMPTY: Setup = { teams: [[], []], settings: { boardMode: "one", boards: [BOARDS[0].id], packs: [] } };
const GROUPS = [{ id: "base", name: "Base set" }, ...PACKS];

/** The setup of last time, without racers and boards that are gone since. */
function lastSetup(): Setup {
  const { teams, settings } = getSimulation(EMPTY);
  const boards = settings.boards.filter((id) => BOARDS.some((b) => b.id === id));
  return {
    teams: teams.map((t) => t.filter((id) => RACERS.some((r) => r.id === id))),
    settings: boards.length ? { ...settings, boards } : EMPTY.settings,
  };
}

/** Fills every team up with racers that nobody has yet. */
export function fillUp(teams: string[][]): string[][] {
  const free = RACERS.map((r) => r.id).filter((id) => !teams.flat().includes(id));
  return teams.map((t) => [...t, ...Array.from({ length: RACES - t.length }, () => free.splice(Math.floor(Math.random() * free.length), 1)[0])]);
}

/** Starts a simulation and goes to watch it. */
function useSimulation() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async ({ teams, settings }: Setup) => {
    setBusy(true);
    setError(null);
    try {
      const { code } = await api.simulate(teams, settings);
      router.push(`/room?code=${code}&watch=1`);
    } catch (err) {
      setError(friendlyError(err));
      setBusy(false);
    }
  };
  return { run, busy, error };
}

/** Put teams together and choose the boards, and bots race them for you to watch. */
export function Simulate() {
  use(browser("Reads the last simulation from localStorage."));
  const [{ teams, settings }, setSetup] = useState(lastSetup);
  const [active, setActive] = useState(() => Math.max(0, teams.findIndex((t) => t.length < RACES)));
  const [seen, setSeen] = useState<string | null>(null);
  const { run, busy, error } = useSimulation();
  const missing = teams.reduce((n, t) => n + RACES - t.length, 0);
  const teamOf = new Map(teams.flatMap((t, i) => t.map((id) => [id, i] as const)));
  const shown = RACERS.find((r) => r.id === seen);

  const change = (next: Partial<Setup>) => {
    const setup = { teams, settings, ...next };
    setSetup(setup);
    saveSimulation(setup);
  };
  const drop = (id: string) => {
    setActive(teamOf.get(id)!);
    change({ teams: teams.map((t) => t.filter((x) => x !== id)) });
  };
  /** Takes a racer out of its team, or puts it in the one you're filling. */
  const tap = (id: string) => {
    setSeen(id);
    if (teamOf.has(id)) return drop(id);
    if (teams[active].length === RACES) return;
    const next = teams.map((t, i) => (i === active ? [...t, id] : t));
    change({ teams: next });
    const open = next.findIndex((t) => t.length < RACES);
    if (next[active].length === RACES && open >= 0) setActive(open);
  };

  return (
    <>
      <header className="flex items-start justify-between gap-3">
        <div className="sign-text">
          <h1 className="font-title text-3xl">Simulate a match</h1>
          <p className="text-sm font-extrabold">Put the teams together, pick the tracks, and watch bots race them.</p>
        </div>
        <SoundButton />
      </header>

      <Card className="flex flex-col gap-2">
        <h2 className="font-title text-lg">
          Teams · {teams.length} of {MaxPlayers}
        </h2>
        <ul className="flex flex-col gap-2">
          {teams.map((team, i) => {
            const { color, ink } = seatAt(i);
            return (
              <li
                key={i}
                className={`flex items-center gap-2 rounded-xl border-[2.5px] border-ink p-1.5 ${i === active ? "outline-[3px] outline-offset-1 outline-accent" : ""}`}
                style={{ background: color, color: ink }}
              >
                <button type="button" aria-pressed={i === active} onClick={() => setActive(i)} className="min-h-11 min-w-0 flex-1 cursor-pointer truncate pl-1 text-left text-sm font-extrabold">
                  Team {i + 1}
                </button>
                {Array.from({ length: RACES }, (_, k) => {
                  const racer = RACERS.find((r) => r.id === team[k]);
                  return racer ? (
                    <button key={racer.id} type="button" onClick={() => drop(racer.id)} aria-label={`Take ${racer.name} out`} className="cursor-pointer">
                      <Portrait racer={racer} className="size-11" />
                    </button>
                  ) : (
                    <button key={k} type="button" onClick={() => setActive(i)} aria-label={`Team ${i + 1}: empty place`} className="size-11 shrink-0 cursor-pointer rounded-[22%] border-2 border-dashed border-ink bg-white/40" />
                  );
                })}
                {teams.length > MinPlayers && (
                  <button
                    type="button"
                    aria-label={`Remove team ${i + 1}`}
                    onClick={() => {
                      change({ teams: teams.filter((_, x) => x !== i) });
                      setActive(Math.max(0, active - (i <= active ? 1 : 0)));
                    }}
                    className="flex h-11 w-7 shrink-0 cursor-pointer items-center justify-center"
                  >
                    <svg aria-hidden width="14" height="14" viewBox="0 0 14 14">
                      <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
                    </svg>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <div className="flex gap-2">
          {teams.length < MaxPlayers && (
            <button
              type="button"
              onClick={() => {
                change({ teams: [...teams, []] });
                setActive(teams.length);
              }}
              className="min-h-11 flex-1 cursor-pointer rounded-xl border-[3px] border-dashed border-ink bg-mist text-sm font-extrabold"
            >
              + Add a team
            </button>
          )}
          <Button variant="secondary" disabled={!missing} onClick={() => change({ teams: fillUp(teams) })} className="flex-1 text-sm">
            Fill at random
          </Button>
        </div>
      </Card>

      <Card className="flex flex-col gap-2">
        <h2 className="font-title text-lg">{missing ? `Racers for team ${active + 1}` : "Every team is full"}</h2>
        {GROUPS.map((pack) => (
          <section key={pack.id} aria-label={pack.name}>
            <h3 className="mb-1.5 text-sm font-extrabold text-muted">{pack.name}</h3>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-x-1 gap-y-2">
              {RACERS.filter((r) => r.pack === pack.id).map((r) => {
                const team = teamOf.get(r.id);
                return (
                  <li key={r.id}>
                    <button type="button" aria-pressed={team !== undefined} onClick={() => tap(r.id)} className="flex w-full cursor-pointer flex-col items-center gap-0.5 text-center text-[11px] leading-tight font-extrabold">
                      <Portrait racer={r} seat={team === undefined ? undefined : seatAt(team).color} className={team === undefined ? "m-[5px] size-12" : "size-12"} />
                      {r.name}
                      {team !== undefined && <span className="sr-only">, in team {team + 1}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </Card>

      <Boards settings={settings} change={(s) => change({ settings: { ...settings, ...s } })} />

      <div className="sticky bottom-3 z-10 mt-auto flex flex-col gap-2 pt-1">
        {shown && (
          <div className="panel px-3 py-2">
            <PickedRacer racer={shown} />
          </div>
        )}
        <ErrorText>{error}</ErrorText>
        <Button onClick={() => run({ teams, settings })} disabled={missing > 0 || busy} className="min-h-14 text-lg">
          {busy ? "Starting…" : missing ? `${missing} more ${missing === 1 ? "racer" : "racers"} to pick` : "Start the simulation"}
        </Button>
      </div>
      <Link href="/" className="btn self-center bg-white text-ink">
        Back to start
      </Link>
    </>
  );
}

/** After a simulation: the same teams on the same boards, or others. */
export function Rerun({ room, className }: { room: RoomView; className: string }) {
  const { run, busy, error } = useSimulation();
  const setup: Setup = { teams: room.match!.players.map((p) => p.racers), settings: room.settings };
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <ErrorText>{error}</ErrorText>
      <div className="flex gap-2">
        <Link href="/simulate" onClick={() => saveSimulation(setup)} className="btn min-h-14 flex-1 bg-white text-ink">
          Change the teams
        </Link>
        <Button onClick={() => run(setup)} disabled={busy} className="min-h-14 flex-1">
          {busy ? "Starting…" : "Run it again"}
        </Button>
      </div>
    </div>
  );
}
