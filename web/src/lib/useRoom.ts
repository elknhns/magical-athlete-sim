"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, wsUrl } from "./api";
import type { ClientMessage, GameEvent, RoomView, SeatResponse, ServerMessage } from "./protocol";

export type ConnStatus = "connecting" | "open" | "reconnecting" | "ended";

export interface RoomState {
  status: ConnStatus;
  room: RoomView | null;
  /** Last action error from the server (e.g. "only the host can do that"). */
  error: string | null;
  /** Why the session ended for good (kicked, left, room closed, bad seat). */
  endedReason: string | null;
  /** Local clock time (ms) when the server will act on its own, or null. */
  deadline: number | null;
  /** Recent game events, oldest first. Cleared when back in the lobby. */
  log: GameEvent[];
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
  const [deadline, setDeadline] = useState<number | null>(null);
  const [log, setLog] = useState<GameEvent[]>([]);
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
            const match = msg.room.match;
            setRoom(msg.room);
            setDeadline(match && match.timeLeftMs > 0 ? Date.now() + match.timeLeftMs : null);
            const events = msg.events ?? [];
            setLog((prev) => (match ? [...prev, ...events].slice(-LOG_SIZE) : []));
            break;
          }
          case "error":
            setError(msg.message);
            break;
          case "kicked":
          case "closed":
            ended = true;
            setEndedReason(msg.message);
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

  return { status, room, error, endedReason, deadline, log, send, clearError };
}
