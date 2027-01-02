"use client";

import { use, useState, type FormEvent } from "react";
import { browser } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, friendlyError } from "@/lib/api";
import { getSavedName, normalizeCode, saveName, saveSeat } from "@/lib/session";
import { VERSION } from "@/lib/news";
import { NameField } from "./NameField";
import { Button, Card, ErrorText, Input } from "./ui";

/** How many bots you race against: with you, a table of four. */
const BOTS = 3;

export function Home() {
  use(browser("Reads the saved player name from localStorage."));
  const router = useRouter();
  const [name, setName] = useState(getSavedName);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"create" | "bots" | "join" | "watch" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const nameOk = name.trim().length > 0;

  async function enter(kind: "create" | "bots" | "join") {
    setBusy(kind);
    setError(null);
    try {
      // Nobody else sees your name in a race against bots, so you may skip it.
      const seat = kind === "join" ? await api.joinRoom(code, name) : await api.createRoom(name.trim() || "Player", kind === "bots" ? BOTS : 0);
      if (nameOk) saveName(name.trim());
      saveSeat(seat);
      router.push(`/room?code=${seat.code}`);
    } catch (err) {
      setError(friendlyError(err));
      setBusy(null);
    }
  }

  async function watch() {
    setBusy("watch");
    setError(null);
    try {
      await api.getRoom(code);
      router.push(`/room?code=${code}&watch=1`);
    } catch (err) {
      setError(friendlyError(err));
      setBusy(null);
    }
  }

  const onJoin = (e: FormEvent) => {
    e.preventDefault();
    if (nameOk && code.length === 4) enter("join");
  };

  return (
    <Card className="flex flex-col gap-6">
      <NameField value={name} onChange={setName} autoFocus={!name} />

      <div className="flex flex-col gap-2">
        <Button onClick={() => enter("create")} disabled={!nameOk || busy !== null}>
          {busy === "create" ? "Creating…" : "Host a new race"}
        </Button>
        <p className="text-center text-xs font-bold text-muted">You’ll get a 4-letter code to share with friends.</p>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => enter("bots")} disabled={busy !== null} className="flex-1 whitespace-nowrap">
            {busy === "bots" ? "Starting…" : "Play against bots"}
          </Button>
          <Link href="/simulate" className="btn flex-1 bg-white text-ink">
            Simulate
          </Link>
        </div>
      </div>

      <div className="flex items-center gap-3 text-xs font-black uppercase tracking-widest text-muted">
        <span className="h-0.5 flex-1 bg-ink" /> or join one <span className="h-0.5 flex-1 bg-ink" />
      </div>

      <form onSubmit={onJoin} className="flex gap-2">
        <Input
          aria-label="Room code"
          value={code}
          onChange={(e) => setCode(normalizeCode(e.target.value))}
          placeholder="ABCD"
          className="text-center font-title text-xl tracking-[0.2em] uppercase"
          inputMode="text"
          autoCapitalize="characters"
          autoComplete="off"
        />
        <Button type="submit" variant="secondary" disabled={!nameOk || code.length !== 4 || busy !== null}>
          {busy === "join" ? "Joining…" : "Join"}
        </Button>
      </form>
      <button type="button" onClick={watch} disabled={code.length !== 4 || busy !== null} className="-mt-3 min-h-11 cursor-pointer text-sm font-extrabold text-accent underline disabled:cursor-default disabled:text-muted disabled:no-underline">
        {busy === "watch" ? "Opening…" : "Or just watch that room"}
      </button>

      <ErrorText>{error}</ErrorText>
      <div className="flex gap-2">
        <Link href="/rules" className="btn flex-1 bg-white text-ink">
          How to play
        </Link>
        <Link href="/changelog" className="btn flex-1 bg-white text-ink">
          What’s new
        </Link>
      </div>
      <p className="-mt-3 text-center text-xs font-bold text-muted">Version {VERSION}</p>
    </Card>
  );
}

export function HomeFallback() {
  return <Card className="h-80 animate-pulse" />;
}
