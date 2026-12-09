"use client";

import { use, useState, type FormEvent } from "react";
import { browser } from "react-dom";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api, friendlyError } from "@/lib/api";
import type { SeatResponse } from "@/lib/protocol";
import { forgetSeat, getSavedName, getSeat, normalizeCode, saveName, saveSeat } from "@/lib/session";
import { useRoom } from "@/lib/useRoom";
import { Lobby } from "./Lobby";
import { NameField } from "./NameField";
import { Button, Card, ErrorText } from "./ui";

export function RoomScreen() {
  use(browser("Reads the guest seat token from localStorage."));
  const code = normalizeCode(useSearchParams().get("code") ?? "");
  // Keyed by code so following a link to a different room starts fresh.
  return <RoomForCode key={code} code={code} />;
}

function RoomForCode({ code }: { code: string }) {
  const [seat, setSeat] = useState<SeatResponse | null>(() => (code ? getSeat(code) : null));

  if (code.length !== 4) {
    return (
      <Card className="flex flex-col items-center gap-4 text-center">
        <p>That link doesn’t have a valid room code.</p>
        <Link href="/" className="font-semibold text-accent underline">
          Back to start
        </Link>
      </Card>
    );
  }
  if (!seat) return <JoinByLink code={code} onSeat={setSeat} />;
  return <ConnectedRoom seat={seat} onRejoin={() => { forgetSeat(code); setSeat(null); }} />;
}

/** Someone opened a shared link without a seat yet: ask for a name. */
function JoinByLink({ code, onSeat }: { code: string; onSeat: (s: SeatResponse) => void }) {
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
        <p className="text-center">
          Joining room <span className="font-mono text-2xl font-bold tracking-[0.3em] text-accent">{code}</span>
        </p>
        <NameField value={name} onChange={setName} autoFocus />
        <Button type="submit" disabled={busy || !name.trim()}>
          {busy ? "Joining…" : "Join race"}
        </Button>
        <ErrorText>{error}</ErrorText>
      </form>
    </Card>
  );
}

function ConnectedRoom({ seat, onRejoin }: { seat: SeatResponse; onRejoin: () => void }) {
  const { status, room, error, endedReason, send, clearError } = useRoom(seat);

  if (status === "ended") {
    return (
      <Card className="flex flex-col items-center gap-4 text-center">
        <p className="text-lg">{endedReason}</p>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onRejoin}>
            Rejoin room {seat.code}
          </Button>
          <Link href="/">
            <Button>Back to start</Button>
          </Link>
        </div>
      </Card>
    );
  }

  if (!room) {
    return (
      <Card className="text-center text-muted">
        {status === "reconnecting" ? "Can’t reach the server, retrying…" : "Connecting…"}
      </Card>
    );
  }

  return (
    <>
      {status === "reconnecting" && (
        <p role="status" className="rounded-xl bg-gold/15 px-4 py-2 text-center text-sm font-semibold text-gold">
          Connection lost. Reconnecting…
        </p>
      )}
      {room.phase === "lobby" ? (
        <Lobby room={room} send={send} />
      ) : (
        <Card className="flex flex-col items-center gap-3 text-center">
          <p className="font-display text-3xl text-gold">The race is on!</p>
          <p className="text-muted">
            {room.players.length} racers are in. The snake draft arrives in milestone 3.
          </p>
        </Card>
      )}
      {error && (
        <button onClick={clearError} className="text-left">
          <ErrorText>{error} (tap to dismiss)</ErrorText>
        </button>
      )}
    </>
  );
}

export function RoomFallback() {
  return <Card className="h-80 animate-pulse" />;
}
