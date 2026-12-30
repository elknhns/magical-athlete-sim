import { RACERS } from "./lib/content";
import type { GameEvent, MatchView, RoomView, Runner } from "./lib/protocol";
import type { Logged } from "./lib/useRoom";

/** Things the tests are made of. */

export const runner = (racerId: string, pos: number, more: Partial<Runner> = {}): Runner => ({ racerId, playerId: "a", pos, place: 0, ...more });

/** Events as they come in, numbered from 1. */
export const logged = (...events: GameEvent[]): Logged[] => events.map((event, i) => ({ seq: i + 1, event }));

/** Ann (a, the host) and Ben (b) in a room, as seen by one of them, or by a spectator. */
export function roomFor(youId: "a" | "b" | "", match?: Partial<MatchView>): RoomView {
  const room: RoomView = {
    code: "ABCD",
    phase: "lobby",
    hostId: "a",
    youId,
    players: [
      { id: "a", name: "Ann", connected: true, ready: true },
      { id: "b", name: "Ben", connected: true, ready: true },
    ],
    minPlayers: 2,
    maxPlayers: 5,
    settings: { boardMode: "one", boards: ["meadow-run"], packs: [] },
  };
  if (!match) return room;
  return {
    ...room,
    phase: "secretPick",
    match: {
      board: "meadow-run",
      race: 1,
      totalRaces: 4,
      roster: RACERS,
      players: [
        { id: "a", score: 0, racers: ["hare", "tortoise"], used: [] },
        { id: "b", score: 0, racers: ["kraken", "echo"], used: [] },
      ],
      runners: [],
      timeLeftMs: 0,
      timerMs: 0,
      results: [],
      prizes: [[3, 1]],
      ...match,
    },
  };
}
