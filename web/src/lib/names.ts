import type { GameEvent, RacerInfo, RoomView } from "./protocol";

export interface Lookup {
  player: (id: string) => string;
  racer: (id: string) => RacerInfo;
}

export function lookup(room: RoomView): Lookup {
  const players = new Map(room.players.map((p) => [p.id, p.id === room.youId ? "You" : p.name]));
  const racers = new Map((room.match?.roster ?? []).map((r) => [r.id, r]));
  return {
    player: (id) => players.get(id) ?? "Someone",
    racer: (id) => racers.get(id) ?? { id, name: id, emoji: "❔", ability: "" },
  };
}

const DIE = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
export const dieFace = (v: number) => DIE[v] ?? String(v);

export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

/** One readable line per event; null for events not worth logging. */
export function describe(e: GameEvent, l: Lookup): string | null {
  switch (e.type) {
    case "draftStarted":
      return "🐍 The snake draft begins!";
    case "drafted": {
      const r = l.racer(e.racerId);
      return `${l.player(e.playerId)} drafted ${r.emoji} ${r.name}${e.auto ? " (auto)" : ""}`;
    }
    case "draftEnded":
      return "The draft is done.";
    case "pickStarted":
      return `🤫 Choose your racer for race ${e.race}`;
    case "picked":
      return e.auto ? null : `${l.player(e.playerId)} locked in a racer`;
    case "revealed":
      return `🎭 Reveal: ${e.picks.map((p) => `${l.racer(p.racerId).emoji} ${l.racer(p.racerId).name} (${l.player(p.playerId)})`).join(", ")}`;
    case "raceStarted":
      return `🏁 Race ${e.race} begins!`;
    case "rolled": {
      const r = l.racer(e.racerId);
      return `${r.emoji} ${r.name} (${l.player(e.playerId)}) rolled ${e.value}${e.auto ? " (auto)" : ""}`;
    }
    case "moved":
      return null; // the roll line already says it
    case "finished": {
      const r = l.racer(e.racerId);
      return `🏆 ${r.name} finished ${ordinal(e.place)}${e.points ? ` (+${e.points})` : ""}`;
    }
    case "raceEnded":
      return `Race ${e.race} is over.`;
    case "matchEnded":
      return `👑 ${e.winners.map(l.player).join(" & ")} ${e.winners.length > 1 ? "share the win" : "wins"}!`;
  }
}
