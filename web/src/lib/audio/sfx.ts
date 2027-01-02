// What the rest of the game sounds like: dice, tiles, abilities and jingles.
import { isOnce } from "../content";
import { effectAt, effectOf, isDrag, isDragger, isMidnight, isSpeared, LAUGHS, lossOf, lying, type Motion } from "../effects";
import type { GameEvent } from "../protocol";
import { lossAt, UNDER_MS } from "../usePlayback";
import { stepOf } from "./steps";
import { bell, later, noise, thud, tone, type Sound } from "./synth";

/** Notes one after the other, on a small brass band. */
const fanfare = (notes: [hz: number, at: number, length: number][], gain = 0.3): Sound =>
  notes.flatMap(([f, at, length]) => [tone("sawtooth", f, length, gain, { at, soft: 2600, attack: 0.015 }), tone("square", f / 2, length, gain * 0.5, { at, soft: 1200, attack: 0.015 })]);

const knock = (at: number, gain: number, freq = 1500): Sound => [noise(freq, 0.03, gain, { at, q: 2 }), tone("triangle", freq * 0.4, 0.04, gain * 0.7, { at })];

export const CLICK: Sound = [tone("sine", [520, 760], 0.06, 0.22), noise(2200, 0.015, 0.2)];
export const YOUR_TURN: Sound = [...bell(784, 0.35, 0.3), ...bell(1047, 0.5, 0.32, 0.14)];
/** On the leaderboard: a point is added, and the players change places. */
export const POINT: Sound = bell(1319, 0.2, 0.16);
export const OVERTAKE: Sound = [noise([500, 2600], 0.5, 0.5, { attack: 0.2 }), tone("sine", [300, 900], 0.45, 0.24, { attack: 0.05 }), ...[784, 1047].flatMap((f, i) => bell(f, 0.4, 0.22, 0.55 + i * 0.09))];
export const TICK: Sound = [tone("square", 1500, 0.03, 0.14, { soft: 3000 }), noise(3500, 0.012, 0.25)];
/** On the podium at the end: a snare that gets louder while the points count up. */
export const drumroll = (seconds: number): Sound =>
  Array.from({ length: Math.round(seconds / 0.055) }, (_, i, all = Math.round(seconds / 0.055)) => noise(1700 + (i % 2) * 300, 0.05, 0.1 + (0.4 * i) / all, { at: i * 0.055 }));
const crash: Sound = [thud(80, 0.5, 1), noise([6500, 3500], 0.9, 0.5, { q: 0.5 })];
/** And the player on the step, by place. */
export const REVEALS: Record<number, Sound> = {
  3: [...crash, ...fanfare([[523, 0.05, 0.14], [659, 0.2, 0.5]])],
  2: [...crash, ...fanfare([[523, 0.05, 0.14], [659, 0.2, 0.14], [784, 0.35, 0.6]])],
  1: [
    ...crash,
    ...fanfare([[523, 0.05, 0.14], [659, 0.2, 0.14], [784, 0.35, 0.2], [523, 0.65, 1.4], [659, 0.65, 1.4], [1047, 0.65, 1.4]]),
    ...[1047, 1319, 1568, 2093, 2637].flatMap((f, i) => bell(f, 0.6, 0.2, 0.95 + i * 0.09)),
  ],
};
/** One shake of the die in a closed hand. */
export const RATTLE: Sound = [...knock(0, 0.3, 1700), ...knock(0.035, 0.2, 2100)];

/** The dice tumble for 0.8 seconds and then lie still. */
function dice(count: number, extra: Sound = []): Sound {
  const one: Sound = [0.05, 0.19, 0.31, 0.45, 0.56, 0.66].flatMap((at, i) => knock(at, 0.65 - i * 0.07, 1300 + (i % 3) * 250));
  return [...Array.from({ length: count }, (_, i) => later(i * 0.07, one)).flat(), thud(210, 0.09, 0.6, 0.78), ...extra];
}

/** One deep "Ha!": a breath, then a growling voice through a wide open mouth. */
function ha(at: number, hz: number, length: number): Sound {
  const voice = (mouth: number, q: number, gain: number) => tone("sawtooth", [hz * 1.2, hz * 0.72], length, gain, { at, mouth, q, attack: 0.03, wobble: [27, 0.035] });
  return [
    noise([1500, 900], 0.12, 0.5, { at: at - 0.08, attack: 0.05, q: 0.8 }),
    voice(700, 5, 2),
    voice(1120, 7, 1.5),
    voice(2500, 9, 0.6),
    tone("sawtooth", [hz * 0.6, hz * 0.36], length, 0.5, { at, soft: 420, attack: 0.03 }),
    thud(70, length, 0.5, at),
  ];
}

/** One stroke of a big clock. */
const STROKE: Sound = [...bell(196, 1.2, 0.6), ...bell(294, 0.8, 0.26), noise(1200, 0.04, 0.5, { q: 2 })];

/** How each kind of ability sounds. High is 1 for most racers, and a little more or less to tell them apart. */
const MOTIONS: Record<Motion, (high: number) => Sound> = {
  burst: (h) => [noise([700, 3200], 0.22, 0.5, { attack: 0.05 }), ...[0, 0.06, 0.12, 0.18].map((at, i) => tone("triangle", 523 * h * [1, 1.25, 1.5, 2][i], 0.16, 0.32, { at }))],
  fountain: (h) => [tone("sine", [300 * h, 1100 * h], 0.22, 0.4, { attack: 0.03 }), ...Array.from({ length: 7 }, (_, i) => tone("triangle", [(700 + (i % 3) * 170) * h, (460 + (i % 3) * 110) * h], 0.07, 0.34, { at: 0.42 + i * 0.07 }))],
  drift: (h) => [noise([2400, 900], 0.8, 0.3, { attack: 0.25 }), ...[1047, 880, 784, 659].map((f, i) => tone("sine", f * h, 0.3, 0.22, { at: i * 0.16, attack: 0.05 }))],
  streak: (h) => [0, 0.09, 0.18, 0.27, 0.36].flatMap((at) => [noise([800 * h, 3600 * h], 0.14, 0.45, { at, attack: 0.04 }), tone("sine", [500 * h, 950 * h], 0.1, 0.2, { at })]),
  rise: (h) => [tone("sine", [110 * h, 260 * h], 0.8, 0.45, { attack: 0.3, wobble: [6, 0.05] }), noise([300, 1300], 0.7, 0.4, { attack: 0.4, q: 1.4 })],
  strike: () => [0, 0.14, 0.28].flatMap((at) => [noise([6000, 1200], 0.12, 0.7, { at: at + 0.2 }), thud(110, 0.25, 0.8, at + 0.26)]),
  tumble: () => [noise([180, 320], 0.95, 0.8, { attack: 0.2, q: 0.8 })],
  emblem: (h) => [523, 784, 1047].flatMap((f, i) => bell(f * h, 0.6, 0.24, i * 0.05)).concat(noise([900, 4200], 0.35, 0.3, { attack: 0.12 })),
  wear: (h) => [523, 784, 1047].flatMap((f, i) => bell(f * h, 0.6, 0.24, i * 0.05)).concat(noise([900, 4200], 0.35, 0.3, { attack: 0.12 })),
  wings: () => [0, 0.24, 0.48].flatMap((at) => [noise([260, 900], 0.2, 0.9, { at, attack: 0.08, q: 0.7 })]).concat(tone("sawtooth", [1500, 900], 0.4, 0.2, { at: 0.1, soft: 2600, attack: 0.04 })),
  chomp: () => [noise([400, 1200], 0.24, 0.4, { attack: 0.18 }), thud(140, 0.16, 1, 0.3), noise(2000, 0.05, 0.9, { at: 0.3 })],
  swap: (h) => [tone("sine", [400 * h, 1200 * h], 0.7, 0.34, { attack: 0.05, wobble: [10, 0.04] }), tone("sine", [1200 * h, 400 * h], 0.7, 0.34, { attack: 0.05, wobble: [10, 0.04] })],
  chain: () => [...Array.from({ length: 11 }, (_, i) => bell(1500 + (i % 3) * 330, 0.07, 0.2, i * 0.045)).flat(), noise([700, 2400], 0.5, 0.35, { attack: 0.2 }), ...bell(330, 0.5, 0.5, 0.52), thud(90, 0.35, 1, 0.52)],
  gale: () => [noise([300, 1500], 1, 0.9, { attack: 0.4, q: 1.2 }), tone("sine", [500, 820], 0.9, 0.14, { attack: 0.4, wobble: [4, 0.08] })],
  cast: (h) => [tone("sine", [420 * h, 1500 * h], 0.3, 0.4, { attack: 0.03 }), noise([900, 4200], 0.3, 0.3, { attack: 0.08 }), thud(240, 0.14, 0.7, 0.34), noise(1500, 0.08, 0.5, { at: 0.34 })],
  steal: (h) => [tone("sine", [1500 * h, 700 * h], 0.2, 0.3), noise([3000, 900], 0.3, 0.3, { attack: 0.08 }), ...bell(1760 * h, 0.3, 0.3, 0.7), ...bell(2350 * h, 0.35, 0.28, 0.8)],
  swarm: (h) => Array.from({ length: 8 }, (_, i) => tone("sine", [(2600 + (i % 3) * 500) * h, (3300 + (i % 2) * 600) * h], 0.05, 0.2, { at: i * 0.06 })).concat(noise(900, 0.5, 0.35, { attack: 0.15 })),
  rain: (h) => Array.from({ length: 9 }, (_, i) => [noise([5200, 1400], 0.1, 0.35, { at: i * 0.07 }), thud(330 * h, 0.05, 0.45, i * 0.07 + 0.09)]).flat(),
  beam: (h) => [tone("sawtooth", [180 * h, 760 * h], 0.6, 0.24, { soft: 1900, attack: 0.2, wobble: [17, 0.05] }), tone("sine", [900 * h, 1350 * h], 0.6, 0.22, { attack: 0.2, wobble: [9, 0.03] })],
  reach: (h) => [noise([300, 1100], 0.3, 0.7, { attack: 0.1, q: 1.6 }), tone("sine", [130 * h, 420 * h], 0.3, 0.4, { attack: 0.05 }), tone("sine", [420 * h, 110 * h], 0.28, 0.5, { at: 0.32 }), noise([1300, 300], 0.2, 0.6, { at: 0.36, q: 1.5 })],
  rings: (h) => [0, 0.16, 0.32].flatMap((at, i) => [tone("sine", 440 * h * (1 + i * 0.25), 0.34, 0.4 - i * 0.08, { at, wobble: [8, 0.02] })]),
  wave: () => [noise([250, 1700], 0.6, 1, { attack: 0.35, q: 0.5 }), noise([2600, 500], 0.6, 0.6, { at: 0.5, attack: 0.05, q: 0.5 }), thud(90, 0.4, 0.5, 0.5)],
  // It is drawn back, sweeps through, and rings.
  reap: () => [tone("sine", [240, 420], 0.4, 0.2, { attack: 0.2 }), noise([700, 5200], 0.2, 0.9, { at: 0.36, attack: 0.12, q: 0.9 }), noise([7000, 3000], 0.14, 0.8, { at: 0.52, q: 2 }), ...bell(2200, 0.6, 0.26, 0.53), ...bell(2960, 0.5, 0.18, 0.54), thud(120, 0.2, 0.7, 0.53)],
  dawn: () => [523, 659, 784, 1047].flatMap((f, i) => tone("triangle", f, 0.8 - i * 0.1, 0.24, { at: i * 0.12, attack: 0.06 })).concat(tone("sawtooth", [700, 1150], 0.22, 0.2, { at: 0.55, soft: 2400, wobble: [24, 0.05] }), tone("sawtooth", [1150, 800], 0.3, 0.2, { at: 0.78, soft: 2400, wobble: [24, 0.05] })),
  inferno: () => [
    thud(60, 0.9, 1, 0.4),
    noise([200, 1400], 1.6, 0.9, { at: 0.3, attack: 0.7, q: 0.6 }),
    noise([700, 500], 3.4, 0.35, { at: 1.4, attack: 0.4, q: 0.5 }),
    ...Array.from({ length: 30 }, (_, i) => noise(2600 + (i % 3) * 700, 0.04, 0.4, { at: 0.5 + i * 0.13 + (i % 4) * 0.03, q: 4 })),
    // Each one lower and longer. The effect itself starts a little later than the event.
    ...LAUGHS.flatMap((at, i) => ha(at - 0.1, 118 - i * 12, [0.36, 0.36, 0.95][i])),
  ],
  wall: () => [
    noise([2600, 5200], 0.85, 0.35, { at: 0.35, attack: 0.3, q: 2 }),
    tone("sine", [90, 240], 0.85, 0.5, { at: 0.35, attack: 0.2, wobble: [9, 0.1] }),
    // He bites his tail, and is a wall.
    noise(1800, 0.06, 0.9, { at: 1.25, q: 2 }),
    thud(70, 0.6, 1, 1.25),
    noise([500, 200], 0.4, 0.9, { at: 1.25, q: 0.7 }),
  ],
  // Steel on steel, three times, and then they slide apart.
  duel: () => [
    noise([1200, 5200], 0.24, 0.4, { attack: 0.1, q: 1.2 }),
    ...[0.3, 0.56, 0.82].flatMap((at, i) => [...bell(2300 + i * 330, 0.28, 0.3, at), ...bell(3170 + i * 270, 0.2, 0.2, at), noise(5200, 0.04, 0.9, { at, q: 1.5 })]),
    noise([6500, 2800], 0.3, 0.3, { at: 0.84, q: 3 }),
  ],
  // Tick, tock, and it strikes.
  toll: () => [...knock(0, 0.5, 2300), ...knock(0.2, 0.5, 1800), ...later(0.4, STROKE)],
  coil: (h) => [tone("sine", [330 * h, 990 * h], 0.28, 0.4, { wobble: [12, 0.08] }), tone("sine", [990 * h, 440 * h], 0.3, 0.4, { at: 0.26, wobble: [12, 0.08] })],
};

/** Sounds that go with what the racer shouts. */
const SHOUTS: Record<string, Sound> = {
  cyclops: [thud(95, 0.5, 1), noise(130, 0.4, 0.9, { q: 0.6 })],
  horseman: [tone("sawtooth", [330, 160], 0.55, 0.4, { soft: 900, attack: 0.08, wobble: [7, 0.04] })],
  icarus: [tone("sine", [1500, 260], 0.9, 0.4, { wobble: [9, 0.03] })],
  mooncow: [tone("sawtooth", [175, 230], 0.25, 0.5, { soft: 750, attack: 0.08 }), tone("sawtooth", [230, 120], 0.55, 0.5, { soft: 700, at: 0.24, wobble: [7, 0.03] })],
  sisyphus: [0, 0.14, 0.27, 0.39, 0.5].flatMap((at, i) => [thud(150 - i * 12, 0.16, 0.9, at), noise(260, 0.12, 0.7, { at, q: 0.7 })]),
  davyjones: Array.from({ length: 6 }, (_, i) => tone("sine", [260 + i * 40, 520 + i * 60], 0.07, 0.3, { at: 0.55 + i * 0.07 })),
  quixote: [tone("square", [392, 380], 0.16, 0.16, { soft: 1800 }), tone("square", [523, 500], 0.4, 0.18, { soft: 1800, at: 0.17, wobble: [7, 0.02] })],
  butoijo: [0, 0.16, 0.32].flatMap((at) => [noise(800, 0.06, 0.8, { at }), thud(170, 0.08, 0.6, at)]),
  kumbakarna: [thud(70, 0.6, 1), noise(110, 0.5, 1, { q: 0.6 }), tone("sawtooth", [75, 60], 0.6, 0.45, { soft: 500, wobble: [22, 0.12] })],
  kuntilanak: Array.from({ length: 7 }, (_, i) => tone("triangle", [1500 - i * 95, 1180 - i * 95], 0.09, 0.34, { at: i * 0.1 })),
  fenrir: [tone("sawtooth", [90, 150], 0.6, 0.5, { soft: 700, attack: 0.1, wobble: [26, 0.1] }), ...[0.1, 0.2, 0.32].flatMap((at) => bell(1900, 0.12, 0.2, at))],
  einherji: [...bell(1250, 0.4, 0.35), ...bell(1610, 0.3, 0.25, 0.12), thud(130, 0.2, 0.8, 0.1)],
  sleipnir: Array.from({ length: 8 }, (_, i) => noise(700 + (i % 2) * 250, 0.045, 0.7, { at: i * 0.07 })),
  hel: [tone("sine", [330, 300], 0.8, 0.35, { attack: 0.15, wobble: [5, 0.03] }), tone("sine", [392, 350], 0.8, 0.25, { attack: 0.2, wobble: [5.5, 0.03] }), ...bell(147, 0.9, 0.35)],
  cyrano: [noise([700, 3400], 0.18, 0.4, { at: 0.02, attack: 0.05 })],
  remora: [noise([400, 2600], 0.26, 0.6, { at: 0.42, attack: 0.18, q: 2.5 }), tone("sine", [260, 980], 0.09, 0.5, { at: 0.68 })],
  // The cannon goes off.
  munchausen: [thud(85, 0.5, 1), noise([900, 200], 0.4, 0.9, { q: 0.6 })],
  // Cups and spoons.
  hatter: [0.05, 0.17, 0.24, 0.41, 0.53].flatMap((at, i) => bell(2093 * [1, 1.26, 1.5, 1.12, 1.68][i], 0.16, 0.24, at)),
  // A tree creaks, and comes down.
  bunyan: [tone("sawtooth", [140, 95], 0.4, 0.3, { soft: 1100, attack: 0.1, wobble: [31, 0.12] }), noise([3000, 700], 0.3, 0.6, { at: 0.4 }), thud(62, 0.6, 1, 0.56)],
  // It blows, and sings.
  ahab: [noise([900, 3600], 0.5, 0.5, { attack: 0.1, q: 0.8 }), tone("sine", [190, 420], 0.5, 0.45, { at: 0.2, attack: 0.15, wobble: [5, 0.04] }), tone("sine", [420, 240], 0.4, 0.4, { at: 0.6, attack: 0.08, wobble: [5, 0.04] })],
  // A spoon rings on a bowl: mmm!
  goldilocks: [...bell(1760, 0.2, 0.24), ...bell(1760, 0.25, 0.24, 0.13), tone("triangle", [330, 440], 0.4, 0.4, { at: 0.35, attack: 0.08, soft: 900 })],
  // The devil chuckles, and a coin drops.
  faust: [...[0.1, 0.24, 0.38, 0.52].map((at, i) => tone("sawtooth", [150 - i * 8, 105 - i * 6], 0.11, 0.8, { at, mouth: 640, q: 3, attack: 0.02 })), ...bell(2637, 0.3, 0.26, 0.62), ...bell(2637, 0.2, 0.18, 0.76)],
  springheel: [tone("triangle", [140, 620], 0.6, 0.6, { wobble: [16, 0.22] })],
  babayaga: [tone("square", [620, 1000], 0.1, 0.24, { soft: 2400 }), tone("square", [700, 520], 0.08, 0.2, { soft: 2400, at: 0.14 })],
};

/** 0.8 to 1.3, always the same for a racer. */
const highOf = (id: string) => 0.8 + ([...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) % 11) / 20;

function ability(id: string, motion: Motion, quiet = false): Sound {
  const effect: Sound = [...MOTIONS[motion](highOf(id)), ...(quiet ? [] : (SHOUTS[id] ?? []))];
  if (!isOnce(id)) return later(0.1, effect);
  // The big card builds up first; the effect comes when it is gone.
  const roll = Array.from({ length: 20 }, (_, i) => noise(1800, 0.05, 0.08 + i * 0.014, { at: 0.1 + i * 0.075 }));
  return [...fanfare([[392, 0, 0.14], [523, 0.15, 0.14], [659, 0.3, 0.6]]), ...roll, tone("sawtooth", [110, 440], 1.5, 0.18, { soft: 1200, attack: 0.8, at: 0.15 }), ...later(1.72, effect)];
}

const WHOOSH: Sound = [noise([500, 2600], 0.4, 0.6, { attack: 0.15 }), tone("sine", [300, 900], 0.35, 0.22, { attack: 0.05 })];

const SNORE: Sound = [0, 0.45].map((at) => tone("sawtooth", [95, 130], 0.4, 0.4, { at, soft: 600, attack: 0.12, wobble: [22, 0.1] }));

/** A player's points break off and tumble away. */
const LOSS: Sound = [
  ...[466, 440, 415, 311].flatMap((f, i) => [tone("sawtooth", i < 3 ? f : [f, f * 0.9], i < 3 ? 0.16 : 0.7, 0.3, { at: i * 0.17, soft: 1500, attack: 0.02, ...(i < 3 ? {} : { wobble: [6, 0.03] as [number, number] }) })]),
  thud(90, 0.4, 1, 0.68),
  ...[1760, 1480, 1175, 880].flatMap((f, i) => bell(f, 0.2, 0.2, 0.72 + i * 0.09)),
];

/** The sound of an event, or nothing. Steps along the track are not in here: see useSteppedPositions. */
export function soundOf(e: GameEvent): Sound | undefined {
  switch (e.type) {
    case "rolled": {
      const thrown = (e.dice?.length ?? 1) - lying(e);
      if ((lying(e) ? e.dice!.at(-1) : e.value) === 6) return dice(thrown, later(0.82, [...bell(1319, 0.3, 0.22), ...bell(1760, 0.4, 0.22, 0.08)]));
      if (e.value === 1) return dice(1, [tone("triangle", [330, 220], 0.3, 0.4, { at: 0.86 })]);
      return dice(thrown);
    }
    case "moved":
      if (e.tile === "boot") {
        // It whistles down, whirling, lands, and sees birds.
        return [
          tone("sine", [1500, 260], 1.45, 0.34, { wobble: [9, 0.09] }),
          noise([900, 2400], 1.4, 0.3, { attack: 0.3 }),
          thud(110, 0.3, 1, 1.5),
          noise(500, 0.2, 0.8, { at: 1.5 }),
          ...[1.75, 1.95, 2.15, 2.4].flatMap((at, i) => bell(i % 2 ? 1976 : 2349, 0.22, 0.14, at)),
        ];
      }
      // Out of the other fairy ring, sparkling.
      if (e.tile === "ring") return [tone("sine", [1800, 600], 0.3, 0.26, { wobble: [14, 0.06] }), ...[2637, 2093, 3136].flatMap((f, i) => bell(f, 0.35, 0.18, 0.2 + i * 0.07))];
      if (isDragger(e)) return undefined;
      if (isDrag(e)) {
        // The ground swallows a racer, and lets it go again at the start.
        const gulp = (at: number, up: boolean): Sound => [noise(up ? [160, 700] : [700, 160], 0.5, 0.9, { at, attack: 0.08, q: 0.8 }), tone("sine", up ? [70, 220] : [220, 60], 0.5, 0.5, { at, attack: 0.05 })];
        return [...gulp(0.05, false), ...gulp(UNDER_MS / 1000, true)];
      }
      if (e.leap) return [...WHOOSH, ...later(0.55, e.racerId ? stepOf(e.racerId, 0) : [])];
      // Blown by a tile: it sounds as the racer goes, not as the tile lights up.
      if (e.tile === "tailwind") return [noise([500, 3800], 0.6, 0.8, { attack: 0.12 }), tone("sine", [440, 1320], 0.5, 0.36, { attack: 0.04 })];
      if (e.tile === "light") return [tone("sine", [300, 900], 0.2, 0.42), tone("sine", [900, 220], 0.22, 0.42, { at: 0.2 }), thud(120, 0.2, 0.9, 0.4)];
      if (e.tile === "pitfall") return [tone("sine", [980, 170], 0.4, 0.42), thud(120, 0.2, 0.9, 0.4), noise(300, 0.18, 0.6, { at: 0.4 })];
      if (!e.ability) return undefined;
      return (e.to ?? 0) < (e.from ?? 0) ? [tone("sine", [620, 240], 0.45, 0.42, { wobble: [14, 0.03] }), noise([1800, 500], 0.4, 0.3)] : undefined;
    case "swapped":
      return [...WHOOSH, tone("sine", [900, 300], 0.6, 0.34), tone("sine", [300, 900], 0.6, 0.34), thud(170, 0.12, 0.7, 0.62)];
    case "lights":
      return [...knock(0, 0.8, 1200), ...bell(988, 0.25, 0.2, 0.05), ...bell(1319, 0.3, 0.2, 0.2)];
    case "tile":
      switch (e.tile) {
        case "tailwind":
        case "pitfall":
          return undefined; // it sounds with the move that follows
        case "laurel":
          // The star pops up, flies, and rings when it lands on the points.
          return [tone("sine", [500, 1000], 0.14, 0.3), noise([700, 2800], 0.6, 0.3, { at: 0.65, attack: 0.35 }), ...later(1.33, [784, 988, 1175, 1568].flatMap((f, i) => bell(f, 0.4, 0.24, i * 0.07)))];
        case "vine":
          return [523, 587, 659, 784, 880, 1047].flatMap((f, i) => [tone("triangle", f, 0.12, 0.36, { at: i * 0.09 }), noise(2200, 0.03, 0.25, { at: i * 0.09 })]);
        case "ring":
          return [1568, 1976, 2349, 1976, 2637].flatMap((f, i) => bell(f, 0.4, 0.2, i * 0.09)).concat(tone("sine", [500, 1500], 0.5, 0.16, { attack: 0.2, wobble: [11, 0.04] }));
        case "light":
          // Two honks and a crash; or just a short honk at who has to wait.
          return e.value
            ? [...[0, 0.16].flatMap((at) => [tone("square", 466, 0.11, 0.2, { at, soft: 1800 }), tone("square", 587, 0.11, 0.18, { at, soft: 1800 })]), noise([300, 1500], 0.4, 0.5, { attack: 0.3 }), thud(110, 0.25, 1, 0.42), noise(2600, 0.16, 0.8, { at: 0.42 })]
            : [tone("square", 392, 0.12, 0.16, { soft: 1500 }), tone("square", 494, 0.12, 0.14, { soft: 1500 })];
        case "boot":
          // The leg comes down, draws back, and hits as it does in globals.css.
          return [noise([300, 900], 0.35, 0.5, { attack: 0.2 }), tone("sine", [180, 520], 0.32, 0.3, { at: 0.42, attack: 0.1 }), noise([2600, 500], 0.16, 0.8, { at: 0.75 }), thud(60, 0.55, 1, 0.9), noise(300, 0.35, 1, { at: 0.9, q: 0.7 }), noise(1600, 0.08, 0.9, { at: 0.9 })];
        default:
          return [...knock(0, 1, 900), ...bell(330, 0.25, 0.5)];
      }
    case "tripped":
      if (e.ability === "medusa") return [noise([2600, 500], 0.4, 0.7, { q: 1.5 }), ...[0, 0.09, 0.17, 0.24].map((at) => noise(1100, 0.05, 0.8, { at, q: 3 })), thud(130, 0.25, 1, 0.34)];
      return [tone("sine", [420, 1150], 0.18, 0.36), tone("sine", [1150, 190], 0.3, 0.36, { at: 0.18 }), thud(150, 0.16, 0.9, 0.47), noise(900, 0.12, 0.6, { at: 0.47 }), ...bell(1480, 0.3, 0.14, 0.55), ...bell(1720, 0.3, 0.12, 0.66)];
    case "slept":
      return SNORE;
    case "skipped":
      if (e.value) {
        // A choir from below, a drum as he lands, and a bell for the +2.
        return [
          ...[110, 165, 220, 262].map((f, i) => tone("sawtooth", [f * 0.94, f], 1.7, 0.2, { at: 0.05 + i * 0.09, attack: 0.7, soft: 900, wobble: [5, 0.012] })),
          noise([250, 2200], 1.4, 0.45, { at: 0.1, attack: 1, q: 1.2 }),
          ...later(1, [...bell(880, 0.7, 0.26), ...bell(1319, 0.8, 0.26, 0.1)]),
          thud(75, 0.5, 1, 1.6),
          noise(400, 0.25, 0.7, { at: 1.6, q: 0.7 }),
        ];
      }
      return e.ability === "hare" ? SNORE : [tone("triangle", [420, 700], 0.18, 0.6), noise(1100, 0.05, 0.5, { at: 0.12 })];
    case "ability":
      // A spear whistles in, and sticks.
      if (isMidnight(e)) return [...ability("cinderella", "toll"), ...[0.62, 1.1].flatMap((at) => later(at, STROKE)), ...[1568, 1976, 2349, 3136].flatMap((f, i) => bell(f, 0.4, 0.16, 0.7 + i * 0.08))];
      if (isSpeared(e)) return [tone("sine", [1900, 700], 0.26, 0.3, { at: 0.46 }), noise([3800, 900], 0.26, 0.5, { at: 0.46, attack: 0.1 }), thud(150, 0.2, 1, 0.72), noise(1300, 0.06, 0.9, { at: 0.72, q: 2 }), tone("triangle", [210, 180], 0.5, 0.4, { at: 0.74, wobble: [19, 0.12] })];
      return e.racerId ? [...ability(e.racerId, effectAt(e).motion, !!effectOf(e.racerId).word && !effectAt(e).word), ...(lossOf(e) ? later(lossAt(e) / 1000, LOSS) : [])] : undefined;
    case "blocked":
      return [tone("square", 740, 0.3, 0.2, { soft: 3500 }), tone("square", 1107, 0.24, 0.16, { soft: 3500 }), noise(4200, 0.12, 0.6, { q: 2 }), thud(190, 0.12, 0.4)];
    case "flipped":
      return [tone("triangle", e.value ? [440, 880] : [880, 440], 0.24, 0.55)];
    case "ferried":
      if (e.ability === "fenrir") {
        // Chains rattle down, snap tight and haul him up, howling.
        return [
          ...Array.from({ length: 9 }, (_, i) => bell(1700 + (i % 3) * 300, 0.07, 0.2, i * 0.045)).flat(),
          ...bell(392, 0.5, 0.5, 0.4),
          thud(95, 0.3, 1, 0.4),
          ...bell(330, 0.5, 0.5, 0.68),
          thud(85, 0.3, 1, 0.68),
          tone("sawtooth", [260, 560], 0.5, 0.3, { at: 0.85, soft: 1100, attack: 0.15, wobble: [6, 0.03] }),
          tone("sawtooth", [560, 330], 0.7, 0.26, { at: 1.35, soft: 1000, wobble: [6, 0.03] }),
          ...Array.from({ length: 12 }, (_, i) => bell(1500 + (i % 4) * 260, 0.06, 0.16, 1.4 + i * 0.06)).flat(),
        ];
      }
      // A bell tolls, and the soul wails on its way up.
      return [
        ...bell(196, 1.1, 0.6),
        noise([400, 1700], 1.5, 0.35, { attack: 0.4, at: 0.15 }),
        tone("sine", [330, 880], 1.6, 0.3, { attack: 0.35, at: 0.2, wobble: [5.5, 0.045] }),
        tone("triangle", [494, 1320], 1.4, 0.1, { attack: 0.5, at: 0.35, wobble: [4.5, 0.05] }),
      ];
    case "finished":
      // Then the trophy or medal rings when it lands on the player.
      return [
        ...(e.place === 1 ? fanfare([[523, 0, 0.12], [523, 0.13, 0.12], [659, 0.26, 0.12], [784, 0.39, 0.6], [1047, 0.39, 0.6]]) : fanfare([[523, 0, 0.12], [659, 0.13, 0.12], [784, 0.26, 0.4]], 0.24)),
        ...later(1.36, (e.place === 1 ? [1047, 1319, 1568, 2093] : [784, 988, 1175]).flatMap((f, i) => bell(f, 0.45, 0.24, i * 0.07))),
      ];
    case "drafted":
      return [noise([900, 2600], 0.14, 0.45, { attack: 0.04 }), noise([2400, 900], 0.2, 0.35, { at: 0.6, attack: 0.08 }), ...(e.racerId ? later(0.95, stepOf(e.racerId, 0)) : [])];
    case "draftStarted":
    case "handedOut":
    case "dealt":
      return Array.from({ length: 6 }, (_, i) => noise(2600 + (i % 2) * 500, 0.05, 0.45, { at: i * 0.06, attack: 0.012 }));
    case "pickStarted":
      return [...fanfare([[392, 0.1, 0.14], [523, 0.25, 0.14], [659, 0.4, 0.14], [784, 0.55, 0.7]], 0.26), thud(130, 0.2, 0.7, 0.55)];
    case "revealed":
      // Each racer says hello as its card turns.
      return (e.picks ?? []).flatMap((p, i) => later(0.3 + i * 0.22, [noise([900, 2200], 0.07, 0.4), ...later(0.07, stepOf(p.racerId, 0))]));
    case "startRolled":
      return dice(Math.min(3, e.rolls?.length ?? 1));
    case "raceStarted":
      return [tone("sine", 2500, 0.4, 0.3, { wobble: [30, 0.05] }), ...fanfare([[784, 0.1, 0.5], [1047, 0.1, 0.5]], 0.22), thud(120, 0.3, 0.8, 0.1)];
    case "raceEnded":
      return fanfare([[523, 0, 0.14], [659, 0.15, 0.14], [784, 0.3, 0.14], [1047, 0.45, 0.22], [784, 0.7, 0.12], [1047, 0.84, 0.8]]);
    // "matchEnded" is quiet: the podium tells who won (REVEALS), and when.
  }
}

/** Events worth turning the music down for, and for how many seconds. */
export function duckFor(e: GameEvent): number {
  if (e.type === "ability" && e.racerId === "surtr") return 4.8;
  if (e.type === "skipped" && e.value) return 1.8;
  if (e.type === "ability") return isOnce(e.racerId) ? 2.6 : 0.9;
  if (e.type === "raceEnded") return 1.6;
  return e.type === "finished" || e.type === "pickStarted" || e.type === "raceStarted" ? 1 : 0;
}
