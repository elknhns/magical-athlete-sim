"use client";

import { use, useState, type FormEvent } from "react";
import { browser } from "react-dom";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api, friendlyError } from "@/lib/api";
import type { SeatResponse } from "@/lib/protocol";
import { forgetSeat, getSavedName, getSeat, normalizeCode, saveName, saveSeat, watchSeat } from "@/lib/session";
import { useRoom } from "@/lib/useRoom";
import { Game } from "./game/Game";
import { Lobby } from "./Lobby";
import { NameField } from "./NameField";
import { Button, Card, ErrorText, Page, Shell } from "./ui";

const BLOCKED = "This network may be blocking the game. Try turning off your VPN or switching networks. Still retrying…";

export function RoomScreen() {
  use(browser("Reads the guest seat token from localStorage."));
  const params = useSearchParams();
  const code = normalizeCode(params.get("code") ?? "");
  // Keyed by code so following a link to a different room starts fresh.
  return <RoomForCode key={code} code={code} watch={params.has("watch")} />;
}

/** Keeps the address in step, so that a refresh does the same again. */
const setWatching = (code: string, on: boolean) => window.history.replaceState(null, "", `/room?code=${code}${on ? "&watch=1" : ""}`);

function RoomForCode({ code, watch }: { code: string; watch: boolean }) {
  // Whoever has a seat plays, even through a link to watch.
  const [seat, setSeat] = useState<SeatResponse | null>(() => (code ? (getSeat(code) ?? (watch ? watchSeat(code) : null)) : null));

  if (code.length !== 4) {
    return (
      <Shell>
        <Card className="flex flex-col items-center gap-4 text-center font-bold">
          <p>That link doesn’t have a valid room code.</p>
          <Link href="/" className="font-extrabold text-accent underline">
            Back to start
          </Link>
        </Card>
      </Shell>
    );
  }
  if (!seat) {
    return (
      <Shell>
        <JoinByLink code={code} onSeat={setSeat} onWatch={() => { setWatching(code, true); setSeat(watchSeat(code)); }} />
      </Shell>
    );
  }
  return <ConnectedRoom seat={seat} onRejoin={() => { forgetSeat(code); setWatching(code, false); setSeat(null); }} />;
}

/** Someone opened a shared link without a seat yet: ask for a name. */
function JoinByLink({ code, onSeat, onWatch }: { code: string; onSeat: (s: SeatResponse) => void; onWatch: () => void }) {
  const [name, setName] = useState(getSavedName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function join(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const seat = await api.joinRoom(code, name);
      saveName(name.trim());
      saveSeat(seat);
      onSeat(seat);
    } catch (err) {
      setError(friendlyError(err));
      setBusy(false);
    }
  }

  return (
    <Card>
      <form onSubmit={join} className="flex flex-col gap-5">
        <p className="text-center font-bold">
          Joining room <span className="font-title text-2xl tracking-[0.1em] text-accent">{code}</span>
        </p>
        <NameField value={name} onChange={setName} autoFocus />
        <Button type="submit" disabled={busy || !name.trim()}>
          {busy ? "Joining…" : "Join race"}
        </Button>
        <Button variant="secondary" onClick={onWatch} disabled={busy}>
          Just watch
        </Button>
        <ErrorText>{error}</ErrorText>
      </form>
    </Card>
  );
}

function ConnectedRoom({ seat, onRejoin }: { seat: SeatResponse; onRejoin: () => void }) {
  const { status, blocked, room, error, endedReason, timer, log, send, clearError } = useRoom(seat);

  if (status === "ended") {
    return (
      <Shell>
        <Card className="flex flex-col items-center gap-4 text-center">
          <p className="text-lg font-bold">{endedReason}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="secondary" onClick={onRejoin}>
              Rejoin room {seat.code}
            </Button>
            <Link href="/" className="btn bg-accent text-white">
              Back to start
            </Link>
          </div>
        </Card>
      </Shell>
    );
  }

  if (!room) {
    return (
      <Shell>
        <Card className="text-center font-bold">
          <p role="status">{status !== "reconnecting" ? "Connecting…" : blocked ? BLOCKED : "Can’t reach the server, retrying…"}</p>
        </Card>
      </Shell>
    );
  }

  return (
    <>
      {room.phase === "lobby" || !room.match ? (
        <Page>
          <Lobby room={room} send={send} onSit={onRejoin} />
        </Page>
      ) : (
        <Game room={room} log={log} timer={timer} send={send} />
      )}
      {/* Over the screen, so that nothing jumps. */}
      <div className="pointer-events-none fixed inset-x-0 top-2 z-[70] mx-auto flex max-w-md flex-col gap-2 px-4">
        {status === "reconnecting" && (
          <p role="status" className="rounded-xl border-2 border-ink bg-gold px-4 py-2 text-center text-sm font-extrabold">
            {blocked ? BLOCKED : "Connection lost. Reconnecting…"}
          </p>
        )}
        {error && (
          <button type="button" onClick={clearError} className="pointer-events-auto cursor-pointer text-left">
            <ErrorText>{error} (tap to dismiss)</ErrorText>
          </button>
        )}
      </div>
    </>
  );
}

export function RoomFallback() {
  return (
    <Shell>
      <Card className="h-80 animate-pulse" />
    </Shell>
  );
}
