import type { GameEvent, PlayerView, Racer, RoomView, TileKind } from "./protocol";

export interface Lookup {
  /** Your player id. */
  you: string;
  player: (id: string) => string;
  /** The same without the bot's robot, for tight spots. */
  shortPlayer: (id: string) => string;
  racer: (id: string) => Racer;
}

export function lookup(room: RoomView): Lookup {
  const players = new Map(room.players.map((p) => [p.id, p.id === room.youId ? "You" : displayName(p)]));
  const racers = new Map((room.match?.roster ?? []).map((r) => [r.id, r]));
  return {
    you: room.youId,
    player: (id) => players.get(id) ?? "Someone",
    shortPlayer: (id) => (id === room.youId ? "You" : (room.players.find((p) => p.id === id)?.name ?? "Someone")),
    racer: (id) => racers.get(id) ?? { id, name: id, emoji: "❔", pack: "base", families: [], title: "", text: "" },
  };
}

/** The racer an event is about, whose face goes next to its line. */
export function eventRacer(e: GameEvent): string | undefined {
  return e.racerId;
}

/** A player's name as shown in the game: bots get a robot. */
export function displayName(p: PlayerView): string {
  return p.bot ? `🤖 ${p.name}` : p.name;
}

export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

const spaces = (n: number) => `${n} ${n === 1 ? "space" : "spaces"}`;

export const TILE_NAMES: Record<TileKind, string> = { tailwind: "tailwind", pitfall: "pitfall", laurel: "laurel", trip: "trip tile", vine: "beanstalk", ring: "fairy ring", boot: "giant's boot", light: "traffic light" };

/** One readable line per event; null for events not worth logging. The racer's face goes beside it (see eventRacer). */
export function describe(e: GameEvent, l: Lookup): string | null {
  const player = l.player(e.playerId ?? "");
  const name = e.racerId ? l.racer(e.racerId).name : "";
  switch (e.type) {
    case "draftStarted":
      return "The snake draft begins!";
    case "handedOut":
      return "Everyone has their racers.";
    case "drafted":
      return `${player} drafted ${name}${e.auto ? " (auto)" : ""}`;
    case "dealt":
      return "New racers are dealt.";
    case "draftEnded":
      return "The draft is done.";
    case "pickStarted":
      return `Choose your racer for race ${e.race}`;
    case "picked":
      return e.auto ? null : `${player} locked in a racer`;
    case "revealed":
      return `Racing: ${(e.picks ?? []).map((p) => `${l.racer(p.racerId).name} (${l.player(p.playerId)})`).join(", ")}`;
    case "startRolled":
      if (!e.playerId) return "A tie for the highest roll: they roll again";
      return player === "You" ? "You rolled highest and go first" : `${player} rolled highest and goes first`;
    case "raceStarted":
      return `Race ${e.race} begins!`;
    case "rolled": {
      const dice = e.dice && e.dice.length > 1 ? ` (${e.dice.join(" + ")})` : "";
      return `${name} rolled ${e.value}${dice}${rolledFor(e.ability)}${e.auto ? " (auto)" : ""}`;
    }
    case "moved":
    case "swapped":
      return null; // the roll, tile or ability line already says it
    case "ability":
      return describeAbility(e, l);
    case "blocked": {
      const by = l.racer(e.ability ?? "").name;
      return e.target && e.target !== e.racerId ? `${name} protects ${l.racer(e.target).name} from ${by}` : `${name} shrugs off ${by}`;
    }
    case "gate":
      if (e.high) return `The summit takes a ${e.value} or more: ${name} waits there`;
      return e.tile ? `${name} fell off the mountain, so it's the River road now` : `The mountain takes a roll of ${e.value} or more: ${name} goes along the river`;
    case "tile":
      switch (e.tile) {
        case "tailwind":
          return `A tailwind blows ${name} forward ${spaces(e.value ?? 0)}`;
        case "pitfall":
          return `${name} falls back ${spaces(Math.abs(e.value ?? 0))}`;
        case "laurel":
          return `${name} picks up a laurel (+1 point)`;
        case "vine":
          return `${name} climbs the beanstalk to space ${e.to}`;
        case "ring":
          return `${name} steps through a fairy ring to space ${e.to}`;
        case "boot":
          return e.to ? `The giant kicks ${name} down to space ${e.to}` : `The giant kicks ${name} back to the start`;
        case "light":
          return e.value ? `The light turns red: the traffic hits ${name} and knocks it ${spaces(e.value)} ahead` : `${name} waits at the red light`;
        default:
          return `${name} lands on the trip tile`;
      }
    case "lights":
      return "The traffic lights change";
    case "flipped":
      return `${name} is now ${e.value ? "Rising" : "Falling"}`;
    case "tripped":
      if (e.racerId === "einherji" && e.ability === "einherji") return "The Einherji fights and trips: he will rise stronger";
      return `${name} trips${e.ability && e.ability !== e.racerId ? ` (${l.racer(e.ability).name})` : ""} and will skip a turn`;
    case "slept":
      return "Too sure of himself: the Hare falls asleep and doesn't move";
    case "skipped":
      switch (e.ability) {
        case "hare":
          return "The Hare sleeps through his turn and wakes up";
        case "echo":
          return "Echo has already moved this round";
        default:
          return e.value ? `The Einherji rises again: +${e.value} from now on` : `${name} gets back up (turn skipped)`;
      }
    case "declined":
      return `${player} didn't decide in time`;
    case "ferried":
      return e.ability === "charon" ? `Charon ferries ${name} out of the race` : `The chain holds: ${name} is out of the race`;
    case "finished":
      return `${name} finished ${ordinal(e.place ?? 0)}${e.points ? ` (+${e.points})` : ""}`;
    case "raceEnded":
      return `Race ${e.race} is over.`;
    case "matchEnded": {
      const winners = e.winners ?? [];
      return `${winners.map(l.player).join(" & ")} ${winners.length > 1 ? "share the win" : winners[0] && l.player(winners[0]) === "You" ? "win" : "wins"}!`;
    }
  }
}

/** What a roll was for, if it wasn't for a move. */
function rolledFor(ability: string | undefined): string {
  switch (ability) {
    case undefined:
      return "";
    case "cyrano":
      return " in the duel";
    case "munchausen":
      return " in secret";
    default:
      return " from the box";
  }
}

function describeAbility(e: GameEvent, l: Lookup): string {
  const r = l.racer(e.racerId ?? "");
  const target = e.target ? l.racer(e.target).name : "";
  const v = e.value ?? 0;
  switch (e.racerId) {
    case "medusa":
      return `Medusa turns ${target} to stone`;
    case "dracula":
      return `Count Dracula flies to ${target}`;
    case "tortoise":
      return `The Tortoise plods ${v}`;
    case "cyclops":
      return "Cyclops stomps!";
    case "robin":
      return `Robin Hood robs ${target}`;
    case "horseman":
      return `The Headless Horseman spooks ${target}`;
    case "kraken":
      return `The Kraken drags ${target} back`;
    case "leprechaun":
      return `The Leprechaun rerolls the ${v}`;
    case "babayaga":
      return `${target} rolled a 6: Baba Yaga's hut hops 2`;
    case "loki":
      return `Loki swaps places with ${target}`;
    case "echo":
      return `Echo repeats ${target} and moves ${v}`;
    case "icarus":
      return `Icarus flew too high with ${v} and falls back 6`;
    case "cassandra":
      return `Cassandra curses ${target}: nobody believes in its ability`;
    case "pandora":
      return `Pandora opens the box for ${target}`;
    case "atalanta":
      return v ? `Atalanta moves ${v}` : "Atalanta stops for a golden apple";
    case "sphinx":
      return `The same ${v} again: the Sphinx stops ${target}`;
    case "morpheus":
      return `${target} rolled a 1: Morpheus sends it to sleep`;
    case "wukong":
      return "A 6! Sun Wukong rolls again";
    case "charon":
      return `Charon passes only ${target}, who now has to board`;
    case "eris":
      return "Eris throws her apple: everyone's order flips!";
    case "mooncow":
      return `Moon Cow leaps to ${target}!`;
    case "kancil":
      return `Kancil jumps to ${target}`;
    case "kidul":
      return "Nyi Roro Kidul's wave pulls everyone behind her back 1";
    case "kabayan":
      return target ? `${target} passes Si Kabayan: +2 on his next move` : `Si Kabayan strolls ${v}`;
    case "kumbakarna":
      return e.target ? `${target} wakes Kumbakarna` : "Kumbakarna flops down and bumps everyone there ahead";
    case "kuntilanak":
      return `Kuntilanak laughs at ${target}`;
    case "jonggrang":
      return `A false dawn! Roro Jonggrang stops ${target} before the finish`;
    case "arjuna":
      return "Arjuna looses a rain of arrows";
    case "naga":
      return `Naga Basuki's coils slow ${target} by 1`;
    case "tuyul":
      return `Tuyul steals 1 point from ${target}`;
    case "sisyphus":
      if (v > 0) return `Sisyphus gets the boulder rolling and moves ${v}`;
      return v ? `A 1! The boulder rolls Sisyphus back ${-v}` : "A 1! Sisyphus can't get the boulder moving";
    case "pegasus":
      return "Pegasus flies ahead to the first corner";
    case "davyjones":
      return `Davy Jones drags ${target} down to the start and goes too${v ? `. Its player loses ${v} ${v === 1 ? "point" : "points"}` : ""}`;
    case "quixote":
      return "A glorious defeat! Don Quixote scores 1 point";
    case "skuld":
      return `Skuld carves again: ${target}'s ${v} doesn't count`;
    case "fenrir":
      return v === 1 ? "A 1! Fenrir's chain holds" : `Fenrir strains at his chain and moves ${v}`;
    case "vidar":
      return `Vidar is still standing and nobody is ahead: he scores ${v} points`;
    case "njord":
      return v > 0 ? "Njord's fair wind blows everyone else 1 ahead" : "Njord's foul wind blows everyone else back 1";
    case "ratatoskr":
      return `A ${v}, Ratatoskr's number! He swaps places with ${target}`;
    case "surtr":
      return `Ragnarök! The race burns down, and Surtr scores ${v} points`;
    case "valkyrie":
      return `${target} came 1st: the Valkyrie scores 1 point`;
    case "andvari":
      if (v < 0) return `${target} bears the cursed ring and loses 1 point`;
      return v ? `The ring takes ${target} 2 further: it moves ${v}` : `${target} takes the ring`;
    case "sleipnir":
      return `A 4! Sleipnir gallops ${v}`;
    case "jormungandr":
      return `${target} needs a 4 or more to get past Jörmungandr`;
    case "hel":
      return `Another one has fallen: Hel moves ${v}`;
    case "cyrano":
      return `En garde! Cyrano challenges ${target} to a duel`;
    case "remora":
      return `Remora hitches a ride with ${target} and slows it by 1`;
    case "munchausen":
      if (v < 0) return "Caught! Munchausen lied, and doesn't move";
      return e.dice ? `Munchausen says he rolled ${v}` : `It was true! Munchausen moves ${v}`;
    case "hatter":
      return "A 1! Everyone moves one place on, and the front one goes last";
    case "bunyan":
      return `${target} steps into Paul Bunyan's footprint`;
    case "ahab":
      return v ? `Captain Ahab passes ${target}, his whale: +1 point` : `Captain Ahab names ${target} his whale`;
    case "goldilocks":
      return "A 3 is just right: Goldilocks goes again";
    case "cinderella":
      return target ? `${target} rolled a 1: the clock strikes ${v} of 5` : "Midnight! The race ends, and Cinderella scores 1 point";
    case "faust":
      return `Faust pays a coin and moves ${v}`;
    case "springheel":
      return "Springheel leaps over every corner on his way";
    case "achilles":
      return v ? `Achilles moves ${v}` : "Someone lands on Achilles' heel";
    default:
      return v ? `${r.name} moves ${v}` : `${r.name}: ${r.title}!`;
  }
}
