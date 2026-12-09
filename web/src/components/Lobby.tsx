"use client";

import { useState } from "react";
import type { ClientMessage, RoomView } from "@/lib/protocol";
import { Button, Card } from "./ui";

export function Lobby({ room, send }: { room: RoomView; send: (m: ClientMessage) => void }) {
  const isHost = room.youId === room.hostId;
  const enough = room.players.length >= room.minPlayers;
  const emptySeats = room.maxPlayers - room.players.length;

  return (
    <div className="flex flex-col gap-4">
      <RoomCode code={room.code} />

      <Card className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-2xl">Racers</h2>
          <span className="text-sm text-muted">
            {room.players.length} / {room.maxPlayers}
          </span>
        </div>
        <ul className="flex flex-col gap-2">
          {room.players.map((p) => (
            <li key={p.id} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2">
              <span
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${p.connected ? "bg-ok" : "bg-muted/50"}`}
                title={p.connected ? "Online" : "Offline"}
              />
              <span className="flex-1 truncate font-semibold">
                {p.name}
                {p.id === room.youId && <span className="ml-1.5 font-normal text-muted">(you)</span>}
              </span>
              {p.id === room.hostId && (
                <span className="rounded-full bg-gold/15 px-2 py-0.5 text-xs font-bold uppercase text-gold">Host</span>
              )}
              {!p.connected && <span className="text-xs text-muted">offline</span>}
              {isHost && p.id !== room.youId && (
                <Button
                  variant="danger"
                  className="px-2 py-1 text-sm"
                  onClick={() => send({ type: "kick", playerId: p.id })}
                  aria-label={`Remove ${p.name}`}
                >
                  Remove
                </Button>
              )}
            </li>
          ))}
          {Array.from({ length: emptySeats }, (_, i) => (
            <li key={`empty-${i}`} className="rounded-xl border border-dashed border-line px-3 py-2 text-muted">
              Open seat
            </li>
          ))}
        </ul>
      </Card>

      <div className="flex flex-col gap-2">
        {isHost ? (
          <>
            <Button onClick={() => send({ type: "start" })} disabled={!enough} className="py-3 text-lg">
              Start the draft
            </Button>
            {!enough && (
              <p className="text-center text-sm text-muted">
                Waiting for at least {room.minPlayers} players to join.
              </p>
            )}
          </>
        ) : (
          <p className="text-center text-muted">Waiting for the host to start…</p>
        )}
        <Button variant="ghost" onClick={() => send({ type: "leave" })}>
          Leave room
        </Button>
      </div>
    </div>
  );
}

function RoomCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const link = typeof window !== "undefined" ? `${window.location.origin}/room?code=${code}` : "";

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked; the code is visible to read out anyway.
    }
  }

  return (
    <Card className="flex flex-col items-center gap-2 text-center">
      <p className="text-sm font-semibold uppercase tracking-widest text-muted">Room code</p>
      <p className="font-mono text-5xl font-bold tracking-[0.3em] text-accent" aria-label={`Room code ${code.split("").join(" ")}`}>
        {code}
      </p>
      <Button variant="secondary" onClick={copy} className="mt-1 text-sm">
        {copied ? "Link copied!" : "Copy invite link"}
      </Button>
    </Card>
  );
}
