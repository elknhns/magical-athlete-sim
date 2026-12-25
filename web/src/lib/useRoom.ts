"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, wsUrl } from "./api";
import type { ClientMessage, GameEvent, RoomView, SeatResponse, ServerMessage } from "./protocol";

export type ConnStatus = "connecting" | "open" | "reconnecting" | "ended";

/** A game event with a sequence number that only ever goes up. */
export interface Logged {
  seq: number;
  event: GameEvent;
}

/** When the server will act on its own (local clock ms), with what was left and the full length when it arrived. */
export interface Timer {
  deadline: number;
  leftMs: number;
  fullMs: number;
}

export interface RoomState {
  status: ConnStatus;
  room: RoomView | null;
  /** Last action error from the server (e.g. "only the host can do that"). */
  error: string | null;
  /** Why the session ended for good (kicked, left, room closed, bad seat). */
  endedReason: string | null;
  /** The server's current timer, or null. */
  timer: Timer | null;
  /** Recent game events, oldest first. Cleared when back in the lobby. */
  log: Logged[];
  send: (msg: ClientMessage) => void;
  clearError: () => void;
}

const MAX_BACKOFF_MS = 8000;
const LOG_SIZE = 40;

/**
 * Keeps a WebSocket open to the room, reconnecting with backoff when it
 * drops. The server is the source of truth: every change arrives as a full
 * view of the room.
 */
export function useRoom(seat: SeatResponse | null): RoomState {
  const [status, setStatus] = useState<ConnStatus>("connecting");
  const [room, setRoom] = useState<RoomView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [endedReason, setEndedReason] = useState<string | null>(null);
  const [timer, setTimer] = useState<Timer | null>(null);
  const [log, setLog] = useState<Logged[]>([]);
  const seqRef = useRef(0);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!seat) return;
    let attempt = 0;
    let ended = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const connect = () => {
      const ws = new WebSocket(wsUrl(seat.code, seat.token));
      wsRef.current = ws;

      ws.onopen = () => {
        attempt = 0;
        setStatus("open");
      };
      ws.onmessage = (ev) => {
        const msg = JSON.parse(ev.data as string) as ServerMessage;
        switch (msg.type) {
          case "state": {
            if (!msg.room) break;
            const match = msg.room.match;
            setRoom(msg.room);
            setTimer(match && match.timeLeftMs > 0 ? { deadline: Date.now() + match.timeLeftMs, leftMs: match.timeLeftMs, fullMs: match.timerMs || match.timeLeftMs } : null);
            const events = (msg.events ?? []).map((event) => ({ seq: ++seqRef.current, event }));
            setLog((prev) => (match ? [...prev, ...events].slice(-LOG_SIZE) : []));
            break;
          }
          case "error":
            setError(msg.message ?? null);
            break;
          case "kicked":
          case "closed":
            ended = true;
            setEndedReason(msg.message ?? null);
            setStatus("ended");
            break;
        }
      };
      ws.onclose = () => {
        if (wsRef.current === ws) wsRef.current = null;
        if (ended) return;
        setStatus("reconnecting");
        const delay = Math.min(MAX_BACKOFF_MS, 500 * 2 ** attempt) + Math.random() * 250;
        attempt++;
        timer = setTimeout(async () => {
          // If the room no longer exists the upgrade fails with a 404 that
          // the WebSocket API hides, so ask the REST API before retrying.
          if (attempt > 1) {
            try {
              await api.getRoom(seat.code);
            } catch (err) {
              if (err instanceof ApiError && err.code === "room_not_found") {
                ended = true;
                setEndedReason("This room has closed.");
                setStatus("ended");
                return;
              }
            }
          }
          if (!ended) connect();
        }, delay);
      };
    };

    connect();
    // Reconnect right away when the tab comes back or the network returns.
    const wake = () => {
      if (!ended && !wsRef.current && document.visibilityState === "visible") {
        clearTimeout(timer);
        connect();
      }
    };
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);

    return () => {
      ended = true;
      clearTimeout(timer);
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [seat]);

  const send = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    } else {
      setError("Not connected. Reconnecting…");
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return { status, room, error, endedReason, timer, log, send, clearError };
}
