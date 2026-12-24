import type { GameEvent, PlayerView, RacerInfo, RoomView } from "./protocol";

export interface Lookup {
  player: (id: string) => string;
  /** The same without the bot's robot, for tight spots. */
  shortPlayer: (id: string) => string;
  racer: (id: string) => RacerInfo;
}

export function lookup(room: RoomView): Lookup {
  const players = new Map(room.players.map((p) => [p.id, p.id === room.youId ? "You" : displayName(p)]));
  const racers = new Map((room.match?.roster ?? []).map((r) => [r.id, r]));
  return {
    player: (id) => players.get(id) ?? "Someone",
    shortPlayer: (id) => (id === room.youId ? "You" : (room.players.find((p) => p.id === id)?.name ?? "Someone")),
    racer: (id) => racers.get(id) ?? { id, name: id, emoji: "❔", ability: "" },
  };
}

/** Splits "Stone Gaze: a racer…" into the ability's name and its text. */
export function splitAbility(r: RacerInfo): { name: string; text: string } {
  const i = r.ability.indexOf(": ");
  return i < 0 ? { name: "", text: r.ability } : { name: r.ability.slice(0, i), text: r.ability.slice(i + 2) };
}

/** The racer an event is about, whose face goes next to its line. */
export function eventRacer(e: GameEvent): string | undefined {
  return "racerId" in e ? e.racerId : undefined;
}

/** A player's name as shown in the game: bots get a robot. */
export function displayName(p: PlayerView): string {
  return p.bot ? `🤖 ${p.name}` : p.name;
}

const DIE = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
export const dieFace = (v: number) => DIE[v] ?? String(v);

export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

/** One readable line per event; null for events not worth logging. The racer's face goes beside it (see eventRacer). */
export function describe(e: GameEvent, l: Lookup): string | null {
  switch (e.type) {
    case "draftStarted":
      return "🐍 The snake draft begins!";
    case "drafted": {
      const r = l.racer(e.racerId);
      return `${l.player(e.playerId)} drafted ${r.name}${e.auto ? " (auto)" : ""}`;
    }
    case "draftEnded":
      return "The draft is done.";
    case "pickStarted":
      return `🤫 Choose your racer for race ${e.race}`;
    case "picked":
      return e.auto ? null : `${l.player(e.playerId)} locked in a racer`;
    case "revealed":
      return `🎭 Reveal: ${e.picks.map((p) => `${l.racer(p.racerId).name} (${l.player(p.playerId)})`).join(", ")}`;
    case "raceStarted":
      return `🏁 Race ${e.race} begins!`;
    case "rolled": {
      const r = l.racer(e.racerId);
      return `${r.name} (${l.player(e.playerId)}) rolled ${e.value}${e.auto ? " (auto)" : ""}`;
    }
    case "moved":
      return null; // the roll or ability line already says it
    case "ability":
      return describeAbility(e, l);
    case "tripped":
      return `${l.racer(e.racerId).name} trips on the Headless Horseman and will skip a turn`;
    case "skipped":
      return e.ability === "hare"
        ? "The Hare is alone in front and takes a nap (turn skipped)"
        : `${l.racer(e.racerId).name} is still dazed (turn skipped)`;
    case "declined":
      return `⏱ ${l.player(e.playerId)} didn't decide in time`;
    case "finished": {
      const r = l.racer(e.racerId);
      return `${r.name} finished ${ordinal(e.place)}${e.points ? ` (+${e.points})` : ""}`;
    }
    case "raceEnded":
      return `Race ${e.race} is over.`;
    case "matchEnded":
      return `👑 ${e.winners.map(l.player).join(" & ")} ${e.winners.length > 1 ? "share the win" : "wins"}!`;
  }
}

function describeAbility(e: Extract<GameEvent, { type: "ability" }>, l: Lookup): string {
  const r = l.racer(e.racerId);
  const t = e.target ? l.racer(e.target) : null;
  const target = t?.name ?? "";
  switch (e.racerId) {
    case "medusa":
      return `Medusa's gaze stops ${target} just past her`;
    case "wukong":
      return `Sun Wukong somersaults ${e.value} spaces!`;
    case "dracula":
      return `Count Dracula feeds: ${e.value} more`;
    case "tortoise":
      return `The Tortoise plods ${e.value}`;
    case "cyclops":
      return `Cyclops stomps! ${e.value === 1 ? "1 racer is" : `${e.value} racers are`} knocked back 2`;
    case "robin":
      return `Robin Hood robs ${target}: back 1 for them, 1 more for him`;
    case "piper":
      return `The Pied Piper lures ${target}`;
    case "kraken":
      return `The Kraken drags ${target} back`;
    case "leprechaun":
      return `The Leprechaun rerolls the ${e.value}`;
    case "babayaga":
      return `${target} rolled a 6: Baba Yaga's hut hops 2`;
    default:
      return `${r.name} uses an ability`;
  }
}
