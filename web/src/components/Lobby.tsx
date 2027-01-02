"use client";

import { useMemo, useState } from "react";
import { layoutBoard } from "@/lib/board";
import { BOARDS, boardById, PACKS, packSize, tileKinds } from "@/lib/content";
import { RacersPerPlayer as RACES } from "@/lib/gen/engine";
import { TILE_NAMES } from "@/lib/names";
import type { Board, BoardMode, ClientMessage, RoomView, Settings } from "@/lib/protocol";
import { seatAt } from "@/lib/seats";
import { useScrollToTop } from "@/lib/useScrollToTop";
import { BoardArt, CheckIcon, TileIcon } from "./game/BoardArt";
import Link from "next/link";
import { RulesButton } from "./Rules";
import { SoundButton } from "./Sound";
import { Button, Card } from "./ui";

const MODES: [BoardMode, string][] = [
  ["one", "One board"],
  ["rotate", "Rotate"],
  ["random", "Random"],
];

const DRAFTS: [boolean, string][] = [
  [false, "Snake draft"],
  [true, "Dealt at random"],
];

export function Lobby({ room, send, onSit }: { room: RoomView; send: (m: ClientMessage) => void; /** A spectator wants to play. */ onSit: () => void }) {
  useScrollToTop("lobby");
  const isHost = room.youId === room.hostId;
  const watching = !room.youId;
  const enough = room.players.length >= room.minPlayers;
  const waiting = room.players.filter((p) => !p.ready);
  const ready = room.players.some((p) => p.id === room.youId && p.ready);
  const change = isHost ? (s: Partial<Settings>) => send({ type: "settings", settings: { ...room.settings, ...s } }) : undefined;

  return (
    <>
      <RoomCode code={room.code} />
      <Players room={room} isHost={isHost} send={send} />
      <Boards settings={room.settings} change={change} />
      <Racers settings={room.settings} change={change} />

      {/* The boards take more than a screen, so the start stays in reach. */}
      <div className="sticky bottom-3 z-10 mt-auto flex flex-col pt-1">
        {isHost ? (
          <Button onClick={() => send({ type: "start" })} disabled={!enough || waiting.length > 0} className="min-h-14 text-lg">
            {!enough ? `Waiting for at least ${room.minPlayers} players` : waiting.length ? `Waiting for ${waiting.length === 1 ? waiting[0].name : `${waiting.length} players`} to be ready` : room.settings.dealt ? "Deal the racers" : "Start the draft"}
          </Button>
        ) : watching ? (
          <Card className="text-center font-extrabold">Waiting for the host to start</Card>
        ) : (
          <Button onClick={() => send({ type: "ready", ready: !ready })} aria-pressed={ready} className={`min-h-14 text-lg ${ready ? "bg-[#9be3c2]! text-ink!" : ""}`}>
            {ready ? "You’re ready! Tap to undo" : "I’m ready"}
          </Button>
        )}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {watching && room.players.length < room.maxPlayers && <Button onClick={onSit}>Take a seat</Button>}
        <RulesButton label="How to play" />
        {watching ? (
          <Link href="/" className="btn bg-white text-ink">
            Stop watching
          </Link>
        ) : (
          <Button variant="secondary" onClick={() => send({ type: "leave" })}>
            Leave room
          </Button>
        )}
      </div>
    </>
  );
}

function RoomCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/room?code=${code}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked; the code is visible to read out anyway.
    }
  }

  return (
    <header className="flex items-end justify-between gap-3">
      <div className="sign-text">
        <p className="font-title text-sm">Room code</p>
        <p className="font-title text-[44px] leading-none tracking-[0.1em]" aria-label={`Room code ${code.split("").join(" ")}`}>
          {code}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="secondary" onClick={copy} className="text-sm">
          {copied ? "Copied!" : "Copy link"}
        </Button>
        <SoundButton />
      </div>
    </header>
  );
}

function Players({ room, isHost, send }: { room: RoomView; isHost: boolean; send: (m: ClientMessage) => void }) {
  return (
    <Card className="flex flex-col gap-1.5">
      <h2 className="font-title text-lg">
        Players · {room.players.length} of {room.maxPlayers}
        {!!room.watchers && <span className="ml-2 font-sans text-sm font-extrabold text-muted">{room.watchers} watching</span>}
      </h2>
      <ul className="flex flex-col gap-1">
        {room.players.map((p, i) => (
          <li key={p.id} className="flex min-h-11 items-center gap-2.5 font-extrabold">
            <span aria-hidden className="size-8 shrink-0 rounded-full border-[3px] border-ink" style={{ background: seatAt(i).color }} />
            <span className="min-w-0 flex-1 truncate">
              {p.name}
              {p.id === room.youId && " (you)"}
            </span>
            {!p.connected && <span className="text-xs text-[#8a3a12]">offline</span>}
            {p.id === room.hostId && <span className="chip bg-gold">Host</span>}
            {p.bot && <span className="chip bg-lilac">Bot</span>}
            {!p.bot && p.id !== room.hostId && <span className={`chip ${p.ready ? "bg-[#9be3c2]" : "bg-white"}`}>{p.ready ? "Ready" : "Not ready"}</span>}
            {isHost && p.id !== room.youId && (
              <button
                type="button"
                onClick={() => send({ type: "kick", playerId: p.id })}
                aria-label={`Remove ${p.name}`}
                className="-mr-2 flex size-11 cursor-pointer items-center justify-center rounded-xl"
              >
                <svg aria-hidden width="14" height="14" viewBox="0 0 14 14">
                  <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
                </svg>
              </button>
            )}
          </li>
        ))}
      </ul>
      {isHost && room.players.length < room.maxPlayers && (
        <button
          type="button"
          onClick={() => send({ type: "addBot" })}
          className="min-h-11 cursor-pointer rounded-xl border-[3px] border-dashed border-ink bg-mist text-sm font-extrabold"
        >
          + Add a bot
        </button>
      )}
    </Card>
  );
}

type Change = ((s: Partial<Settings>) => void) | undefined;

/** A row of choices, of which one is on. */
function Choice<T>({ label, options, value, onPick }: { label: string; options: [T, string][]; value: T; onPick?: (v: T) => void }) {
  return (
    <div className="flex gap-1 rounded-[14px] border-2 border-ink bg-mist p-1" role="group" aria-label={label}>
      {options.map(([v, name]) => (
        <button
          key={name}
          type="button"
          disabled={!onPick}
          aria-pressed={value === v}
          onClick={() => onPick?.(v)}
          className={`min-h-11 flex-1 rounded-[10px] text-sm font-extrabold ${onPick ? "cursor-pointer" : ""} ${value === v ? "bg-accent text-white" : ""}`}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

/** Which boards to race on. */
export function Boards({ settings, change }: { settings: Settings; change: Change }) {
  const { boardMode: mode, boards } = settings;
  const inUse = mode === "one" ? boards.slice(0, 1) : boards;

  const pickMode = (next: BoardMode) => {
    // Going back to one board keeps the first. A choice of boards starts with all of them.
    change?.({ boardMode: next, boards: next === "one" ? boards.slice(0, 1) : mode === "one" ? BOARDS.map((b) => b.id) : boards });
  };
  const pickBoard = (id: string) => {
    if (mode === "one") change?.({ boards: [id] });
    else if (!boards.includes(id)) change?.({ boards: [...boards, id] });
    else if (boards.length > 1) change?.({ boards: boards.filter((b) => b !== id) });
  };

  const names = inUse.slice(0, RACES).map((id) => boardById(id).name);
  const left = inUse.length - names.length;
  return (
    <Card className="flex flex-col gap-2.5">
      <h2 className="font-title text-lg">Boards</h2>
      <Choice label="How boards are chosen" options={MODES} value={mode} onPick={change && pickMode} />
      <div className="grid grid-cols-2 gap-2">
        {BOARDS.map((b) => {
          const on = inUse.includes(b.id);
          return (
            <button
              key={b.id}
              type="button"
              disabled={!change}
              aria-pressed={on}
              onClick={() => pickBoard(b.id)}
              className={`flex min-w-0 flex-col gap-2 rounded-[14px] border-[3px] border-ink p-2 text-left leading-tight font-extrabold ${change ? "cursor-pointer" : ""} ${on ? "bg-gold" : "bg-white"}`}
            >
              <BoardCard board={b} />
            </button>
          );
        })}
      </div>
      <p className="text-xs font-bold text-muted">
        {mode === "one"
          ? `Every race is on ${names[0]}.`
          : mode === "rotate"
            ? `In this order: ${names.join(", ")}.${left ? ` A match has ${RACES} races, so the other ${left === 1 ? "one isn’t" : `${left} aren’t`} played.` : ""}`
            : "Each race draws one of the chosen boards. None comes back before all have been played."}
      </p>
    </Card>
  );
}

/** A board as it is played on, and which kinds of special tiles it has, without their numbers. */
function BoardCard({ board }: { board: Board }) {
  const layout = useMemo(() => layoutBoard(board, false), [board]);
  const tiles = tileKinds(board);
  const checks = board.fork?.spaces.some((s) => s.check);
  const names = [...tiles.map((t) => TILE_NAMES[t.kind]), ...(checks ? ["roll check"] : [])];
  return (
    <>
      {/* Its own row, also when empty: any corner of the picture may have track in it. */}
      <span aria-hidden className="flex h-6 justify-end gap-0.5 sm:h-7 sm:gap-1">
        {tiles.map((t) => (
          <TileIcon key={t.kind} tile={{ ...t, n: undefined }} className="size-6 sm:size-7" />
        ))}
        {checks && <CheckIcon className="size-6 sm:size-7" />}
      </span>
      <BoardArt board={board} layout={layout} className="aspect-square w-full" />
      <span className="font-title text-[15px] font-normal">{board.name}</span>
      <span className="sr-only">{names.length ? `Tiles: ${names.join(", ")}` : "No special tiles"}</span>
    </>
  );
}

/** How everyone gets their racers, and from which packs. */
function Racers({ settings, change }: { settings: Settings; change: Change }) {
  const row = "flex min-h-10 items-center gap-2.5 font-extrabold";
  return (
    <Card>
      <h2 className="mb-2.5 font-title text-lg">Racers</h2>
      <Choice label="How you get your racers" options={DRAFTS} value={!!settings.dealt} onPick={change && ((dealt: boolean) => change({ dealt }))} />
      <p className="mt-2 mb-1 text-xs font-bold text-muted">
        {settings.dealt ? `No draft: everyone is dealt ${RACES} racers, and you go straight to the first track.` : `Everyone takes turns to draft ${RACES} racers.`}
      </p>
      <label className={row}>
        <input type="checkbox" checked disabled className="size-5.5 accent-accent" />
        <span className="flex-1">Base set</span>
        <span className="text-sm text-muted">{packSize("base")} racers</span>
      </label>
      {PACKS.map(({ id, name }) => (
        <label key={id} className={`${row} ${change ? "cursor-pointer" : ""}`}>
          <input
            type="checkbox"
            checked={settings.packs.includes(id)}
            disabled={!change}
            onChange={() => change?.({ packs: PACKS.map((p) => p.id).filter((p) => settings.packs.includes(p) !== (p === id)) })}
            className="size-5.5 accent-accent"
          />
          <span className="flex-1">{name}</span>
          <span className="text-sm text-muted">{packSize(id)} racers</span>
        </label>
      ))}
    </Card>
  );
}
