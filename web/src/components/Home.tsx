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

export function Home() {
  use(browser("Reads the saved player name from localStorage."));
  const router = useRouter();
  const [name, setName] = useState(getSavedName);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"create" | "join" | "watch" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const nameOk = name.trim().length > 0;

  async function enter(kind: "create" | "join") {
    setBusy(kind);
    setError(null);
    try {
      const seat = kind === "create" ? await api.createRoom(name) : await api.joinRoom(code, name);
      saveName(name.trim());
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
