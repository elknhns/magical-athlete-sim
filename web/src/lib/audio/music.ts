// The background music, written out note by note and played live by the synth.
import { bell, noise, thud, tone, type Sound } from "./synth";

/** The lobby's song, or a race's by the id of its board. */
export type SongName = "lobby" | "meadow-run" | "serpent-path" | "crossroads" | "sungai" | "beanstalk" | "fairy-rings" | "night-market" | "mount-meru";

interface Note {
  sound: Sound;
  gain: number;
}

export interface Song {
  /** Eighth notes a second. */
  rate: number;
  /** How late every second eighth is, as a share of an eighth. */
  swing: number;
  /** What starts on each eighth, from the first to the last before it repeats. */
  steps: Note[][];
}

// ---- Instruments: a pitch and a length in seconds make a sound.

type Instrument = (f: number, length: number) => Sound;

const tuba: Instrument = (f, d) => [tone("triangle", f, d, 0.9, { attack: 0.012 }), tone("square", f, d * 0.8, 0.16, { soft: 420, attack: 0.012 })];
const banjo: Instrument = (f) => [tone("sawtooth", f, 0.16, 0.3, { soft: 2200 }), tone("triangle", f * 2, 0.07, 0.2)];
const xylophone: Instrument = (f) => [tone("sine", f * 2, 0.26, 0.7), tone("sine", f * 8, 0.05, 0.22), noise(3000, 0.015, 0.2)];
const kazoo: Instrument = (f, d) => [tone("sawtooth", f, d, 0.3, { soft: 2400, attack: 0.02, wobble: [6.5, 0.012] }), tone("square", f, d, 0.12, { soft: 1500, attack: 0.02 })];
const whistle: Instrument = (f, d) => [tone("sine", f * 2, d, 0.45, { attack: 0.03, wobble: [6, 0.012] }), noise(f * 2, d * 0.5, 0.06, { q: 6, attack: 0.02 })];
const pungi: Instrument = (f, d) => [tone("square", f, d, 0.2, { soft: 1900, attack: 0.015, wobble: [7, 0.016] }), tone("sawtooth", f * 1.004, d, 0.16, { soft: 2600, attack: 0.015, wobble: [7, 0.016] })];
const oud: Instrument = (f) => [tone("sawtooth", f, 0.3, 0.5, { soft: 1100 }), tone("triangle", f * 2, 0.12, 0.25), noise(1800, 0.012, 0.2)];
const harmonica: Instrument = (f, d) => [tone("square", f, d, 0.17, { soft: 2300, attack: 0.03, wobble: [5, 0.008] }), tone("sawtooth", f * 1.006, d, 0.17, { soft: 2800, attack: 0.03, wobble: [5, 0.008] })];
const saron: Instrument = (f, d) => bell(f, Math.max(0.5, d * 1.4), 0.55);
const bonang: Instrument = (f) => [tone("sine", f, 0.34, 0.6), tone("sine", f * 1.52, 0.12, 0.22), tone("triangle", f * 2.9, 0.05, 0.12)];
const gong: Instrument = (f) => [tone("sine", f, 2.6, 1, { attack: 0.02, wobble: [2.2, 0.006] }), tone("sine", f * 1.48, 1.6, 0.4, { attack: 0.02 }), tone("sine", f * 2.1, 1.1, 0.25)];

const DRUMS: Record<string, Sound> = {
  k: [thud(120, 0.16, 1)], // kick
  s: [noise(1900, 0.1, 0.6), thud(210, 0.07, 0.4)], // snare
  h: [noise(8500, 0.035, 0.35)], // hat
  c: [noise(2600, 0.02, 0.5, { q: 6 }), tone("triangle", 1150, 0.05, 0.4)], // woodblock
  d: [tone("sine", [175, 120], 0.2, 0.9)], // kendang: dung
  t: [tone("sine", [430, 330], 0.08, 0.7), noise(1600, 0.03, 0.3)], // kendang: tak
};

// ---- Pitches

const LETTERS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "F#5" in Hz. */
function pitch(name: string): number {
  const semitones = LETTERS[name[0]] + (name[1] === "#" ? 1 : 0) + 12 * (Number(name.at(-1)) - 4) - 9;
  return 440 * 2 ** (semitones / 12);
}

/** The five notes of a pelog scale, which has no twin on a piano. "1" to "5"; "'" is an octave up. */
function pelog(name: string): number {
  const cents = [0, 120, 270, 675, 785][Number(name[0]) - 1];
  return 294 * 2 ** (cents / 1200 + name.length - 1);
}

// ---- Putting a song together

/** Writes a part into the song. Each word lasts an eighth: a note, "-" to hold the last one, or "." for silence. */
function part(steps: Note[][], rate: number, text: string, instrument: Instrument, gain: number, hz: (name: string) => number, from = 0) {
  const words = text.split(/[\s|]+/).filter(Boolean);
  words.forEach((w, i) => {
    if (w === "." || w === "-") return;
    let length = 1;
    while (words[i + length] === "-") length++;
    steps[(from + i) % steps.length].push({ sound: instrument(hz(w), (length * 0.92) / rate), gain });
  });
}

/** Repeats one bar of drums. */
function drums(steps: Note[][], bar: string, gain: number) {
  steps.forEach((step, i) => {
    for (const hit of bar.split(" ")[i % 8]) if (DRUMS[hit]) step.push({ sound: DRUMS[hit], gain });
  });
}

const CHORDS: Record<string, [bass: string, fifth: string, ...notes: string[]]> = {
  C: ["C3", "G2", "E4", "G4"],
  D: ["D3", "A2", "F#4", "A4"],
  D7: ["D3", "A2", "F#4", "C5"],
  E: ["E3", "B2", "E4", "G#4"],
  Em: ["E3", "B2", "E4", "G4"],
  F: ["F2", "C3", "F4", "A4"],
  G: ["G2", "D3", "D4", "G4"],
  A7: ["A2", "E3", "C#4", "G4"],
  A: ["A2", "E3", "C#4", "E4"],
  Bm: ["B2", "F#2", "D4", "F#4"],
  Dm: ["D3", "A2", "F4", "A4"],
  Am: ["A2", "E3", "E4", "A4"],
};

/** Oom-pah: the tuba on the beat, the banjo between. Each bar has one chord, or two as "F/G". */
function oompah(steps: Note[][], rate: number, chords: string) {
  chords.split(" ").forEach((bar, b) => {
    const [first, second = first] = bar.split("/");
    [first, second].forEach((name, half) => {
      const [bass, fifth, ...notes] = CHORDS[name];
      const at = b * 8 + half * 4;
      const low = half && first === second ? fifth : bass;
      steps[at].push({ sound: tuba(pitch(low), 1.5 / rate), gain: 0.5 });
      for (const n of notes) {
        steps[at + 2].push({ sound: banjo(pitch(n), 0.2), gain: 0.3 });
        if (half) steps[at + 3].push({ sound: banjo(pitch(n), 0.2), gain: 0.16 });
      }
    });
  });
}

const empty = (bars: number): Note[][] => Array.from({ length: bars * 8 }, () => []);

/** Meadow Run: a galop at 120 beats a minute, so that a step along the track takes one beat. */
function meadow(): Song {
  const rate = 4;
  const steps = empty(32);
  const A = "C C F G C Am F/G C";
  const B = "Am E Am D7 F C D7 G";
  oompah(steps, rate, [A, A, B, A].join(" "));
  const tune = `G4 C5 E5 C5 G5 - E5 . | G4 C5 E5 C5 E5 - - . | A4 C5 F5 C5 A5 - F5 . | G5 F5 D5 B4 G4 - . G4 |
    C5 . C5 E5 G5 . E5 . | A5 G5 E5 C5 A4 - . . | F5 E5 D5 C5 B4 D5 G5 B4 | C5 . G4 . C5 . . .`;
  const bridge = `A4 . A4 B4 C5 . E5 . | E5 D#5 E5 . B4 - . . | A4 . C5 . E5 . A5 . | F#5 E5 F#5 . D5 - . . |
    F5 . A5 F5 C5 . F5 . | E5 . G5 E5 C5 . E5 . | D5 E5 F#5 D5 A5 . F#5 . | G5 . D5 . B4 C5 D5 B4`;
  part(steps, rate, tune, xylophone, 0.42, pitch);
  part(steps, rate, tune, kazoo, 0.42, pitch, 64);
  part(steps, rate, bridge, whistle, 0.42, pitch, 128);
  part(steps, rate, tune, xylophone, 0.36, pitch, 192);
  part(steps, rate, tune, kazoo, 0.32, pitch, 192);
  drums(steps, "k h s h k k s h", 0.32);
  return { rate, swing: 0, steps };
}

/** Everywhere else: the same band, strolling. */
function lobby(): Song {
  const rate = 3.4;
  const steps = empty(24);
  const A = "G Em C D G Em A7 D";
  const B = "C G C G Am Em A7 D";
  oompah(steps, rate, [A, B, A].join(" "));
  const tune = `D5 . B4 . G4 . B4 . | E5 - . D5 B4 . . . | C5 . E5 . G5 . E5 . | D5 - - . A4 . B4 C5 |
    D5 . B4 . G4 . B4 . | E5 . G5 . E5 . . . | C#5 . E5 . A5 . G5 . | F#5 . E5 . D5 . . .`;
  const bridge = `E5 . C5 . G4 . C5 E5 | D5 - . B4 G4 . . . | E5 . C5 . E5 . G5 . | B5 - A5 . G5 . . . |
    C5 . E5 . A5 . E5 . | B4 . E5 . G5 . E5 . | A5 G5 E5 C#5 A4 . C#5 . | D5 . . . F#5 . A5 .`;
  part(steps, rate, tune, whistle, 0.34, pitch);
  part(steps, rate, bridge, xylophone, 0.4, pitch, 64);
  part(steps, rate, tune, whistle, 0.3, pitch, 128);
  part(steps, rate, tune, xylophone, 0.2, pitch, 128);
  drums(steps, "k . c h k . c c", 0.24);
  return { rate, swing: 0.3, steps };
}

/** Serpent Path: a snake charmer, in a scale with a wide step between its second and third notes. */
function serpent(): Song {
  const rate = 4;
  const steps = empty(32);
  const riffs: Record<string, string> = {
    E: "E2 . . E2 B2 . E3 .",
    F: "F2 . . F2 C3 . F3 .",
    A: "A2 . . A2 E3 . A2 .",
  };
  const A = "E E F E E E F E";
  const B = "E A E E A F A E";
  part(steps, rate, [A, A, B, A].join(" ").split(" ").map((c) => riffs[c]).join(" "), oud, 0.5, pitch);
  const tune = `B4 . C5 B4 A4 . G#4 . | A4 . B4 A4 G#4 . F4 . | E4 . F4 G#4 A4 . B4 . | C5 B4 A4 G#4 B4 - - . |
    B4 . C5 B4 E5 . D5 C5 | B4 . C5 B4 A4 . G#4 . | F4 G#4 A4 B4 C5 B4 A4 G#4 | F4 . G#4 F4 E4 - - .`;
  const bridge = `E5 - - F5 E5 . D5 . | C5 . D5 C5 B4 - - . | E5 . F5 G#5 A5 . G#5 F5 | E5 - - - . . B4 . |
    A5 . G#5 F5 E5 . F5 G#5 | F5 . E5 D5 C5 . B4 . | C5 D5 C5 B4 A4 B4 A4 G#4 | F4 . G#4 . E4 - - .`;
  part(steps, rate, tune, pungi, 0.5, pitch);
  part(steps, rate, tune, oud, 0.34, pitch, 64);
  part(steps, rate, tune, pungi, 0.36, pitch, 64);
  part(steps, rate, bridge, pungi, 0.5, pitch, 128);
  part(steps, rate, tune, xylophone, 0.3, pitch, 192);
  part(steps, rate, tune, pungi, 0.4, pitch, 192);
  drums(steps, "d t h t d h t h", 0.34);
  return { rate, swing: 0, steps };
}

/** Crossroads: a shuffling twelve-bar blues, twice round. */
function crossroads(): Song {
  const rate = 4;
  const steps = empty(24);
  const walks: Record<string, string> = {
    A7: "A2 . C#3 . E3 . F#3 .",
    D7: "D3 . F#3 . A3 . B3 .",
    E: "E3 . G#3 . B3 . G#3 .",
  };
  const blues = "A7 A7 A7 A7 D7 D7 A7 A7 E D7 A7 E".split(" ");
  [...blues, ...blues].forEach((chord, bar) => {
    part(steps, rate, walks[chord], tuba, 0.46, pitch, bar * 8);
    // The banjo answers on the second and fourth beats.
    for (const at of [2, 6]) for (const n of CHORDS[chord].slice(2)) steps[bar * 8 + at].push({ sound: banjo(pitch(n), 0.2), gain: 0.28 });
  });
  const call = `A4 . C5 C#5 E5 . . . | G5 . E5 . C5 A4 . . | A4 . C5 C#5 E5 . G5 . | E5 - - . . . . . |
    D5 . F5 F#5 A5 . . . | A5 . F#5 . D5 C5 . . | A4 . C5 C#5 E5 . G5 . | E5 - - . . . . . |
    E5 . G#5 . B5 . G#5 . | A5 . F#5 . D5 . C5 . | A4 . C5 C#5 E5 C5 A4 . | E4 . G#4 . B4 . E5 .`;
  const answer = `E5 - - D5 C5 A4 . . | G4 A4 C5 . A4 - - . | E5 - - D5 C5 A4 . . | A4 . C5 C#5 A4 . . . |
    F#5 - - E5 D5 C5 . . | A4 C5 D5 . D5 - - . | E5 - - D5 C5 A4 . . | G4 A4 C5 . A4 - - . |
    B4 . E5 . G#5 - - . | A5 . G5 . F#5 . D5 . | C#5 C5 A4 . G4 . A4 . | E4 . B4 . E5 - - .`;
  part(steps, rate, call, banjo, 0.6, pitch);
  part(steps, rate, call, whistle, 0.2, pitch);
  part(steps, rate, answer, harmonica, 0.52, pitch, 96);
  drums(steps, "k h s h k h s h", 0.3);
  return { rate, swing: 0.3, steps };
}

/** Temple of Gongs: a gamelan, at the same pace as the other races. */
function temple(): Song {
  const rate = 4;
  // The slow tune, a note a beat, four to a bar.
  const slow = "3 4 5 4  2 3 2 1  3 2 3 4  5 4 3 2  1' 5 4 3  4 5 4 3  2 3 4 3  2 1 2 1  5 4 5 1'  2' 1' 5 4  3 4 5 4  3 2 3 1  2 3 2 1  2 3 4 5  1' 5 4 2  3 2 5 1".split(/\s+/);
  const steps = empty(slow.length / 4);
  slow.forEach((n, i) => {
    steps[i * 2].push({ sound: saron(pelog(n), 1 / 2), gain: 0.34 });
    if (i % 2) return;
    // The bonang takes two notes of the tune at a time and plays them twice as fast, just before they come.
    const pair = [n, slow[i + 1]];
    for (let k = 0; k < 4; k++) steps[i * 2 + k].push({ sound: bonang(pelog(pair[k % 2]) * 2, 0.2), gain: k % 2 ? 0.2 : 0.26 });
  });
  for (let bar = 0; bar < slow.length / 4; bar++) {
    if (bar % 4 === 0) steps[bar * 8].push({ sound: gong(73.5, 2), gain: 0.55 });
    else steps[bar * 8].push({ sound: gong(pelog(slow[bar * 4]) / 2, 2), gain: 0.22 });
  }
  drums(steps, "d . t d . t d t", 0.34);
  return { rate, swing: 0, steps };
}

/** Beanstalk: the tune climbs up and up, until the giant comes stomping along. */
function beanstalk(): Song {
  const rate = 4;
  const steps = empty(32);
  const A = "C F C G C F G C";
  const B = "Am Em F C Am Em D7 G";
  oompah(steps, rate, [A, A, B, A].join(" "));
  const tune = `C4 E4 G4 C5 E5 . G5 . | A5 . F5 . C5 . A4 . | G4 C5 E5 G5 C6 . G5 . | B5 . G5 . D5 . . . |
    C4 E4 G4 C5 E5 . G5 . | A5 - F5 . A5 . C6 . | B5 A5 G5 F5 D5 . B4 . | C5 . E5 . C5 . . .`;
  const giant = `A3 . A3 . C4 - . . | E3 . E3 . G3 - . . | F3 . A3 . C4 . A3 . | G3 - - . . . . . |
    A3 . A3 . E4 - . . | B3 . G3 . E3 - . . | D3 . F#3 . A3 . C4 . | G3 - - . G4 A4 B4 .`;
  part(steps, rate, tune, xylophone, 0.42, pitch);
  part(steps, rate, tune, whistle, 0.34, pitch, 64);
  part(steps, rate, tune, xylophone, 0.24, pitch, 64);
  part(steps, rate, giant, kazoo, 0.5, pitch, 128);
  part(steps, rate, giant, tuba, 0.4, pitch, 128);
  part(steps, rate, tune, whistle, 0.32, pitch, 192);
  part(steps, rate, tune, xylophone, 0.32, pitch, 192);
  drums(steps, "k . c h k c c h", 0.3);
  return { rate, swing: 0.12, steps };
}

/** Fairy Rings: a music box in a dark wood. */
function fairies(): Song {
  const rate = 4;
  const steps = empty(32);
  const harp: Record<string, string> = {
    Em: "E3 . B3 . E4 . B3 .",
    D: "D3 . A3 . D4 . A3 .",
    G: "G2 . D3 . G3 . D3 .",
    A: "A2 . E3 . A3 . E3 .",
    C: "C3 . G3 . C4 . G3 .",
  };
  const A = "Em D Em D Em G A Em";
  const B = "C G D D C Em D Em";
  part(steps, rate, [A, A, B, A].join(" ").split(" ").map((c) => harp[c]).join(" "), oud, 0.42, pitch);
  const tune = `E5 . B5 . G5 F#5 E5 . | D5 . A5 . F#5 E5 D5 . | E5 G5 B5 . E6 . B5 . | A5 F#5 D5 . A4 - - . |
    B4 . E5 . G5 F#5 E5 . | D5 . G5 . B5 . G5 . | A5 G5 E5 . C#5 . E5 . | E5 - - . B4 . . .`;
  const bridge = `G5 - - F#5 E5 . D5 . | B4 - - . D5 E5 G5 . | A5 - - G5 F#5 . E5 . | F#5 - - . . . . . |
    G5 - - A5 B5 . G5 . | E5 - - . G5 A5 B5 . | A5 . F#5 . D5 . F#5 . | E5 - - . . . . .`;
  part(steps, rate, tune, saron, 0.34, pitch);
  part(steps, rate, tune, whistle, 0.28, pitch, 64);
  part(steps, rate, tune, xylophone, 0.2, pitch, 64);
  part(steps, rate, bridge, whistle, 0.34, pitch, 128);
  part(steps, rate, tune, saron, 0.3, pitch, 192);
  part(steps, rate, tune, whistle, 0.2, pitch, 192);
  drums(steps, "k . h c . h k c", 0.22);
  return { rate, swing: 0, steps };
}

/** Night Market: a flute over the kendang, as at a street party. */
function market(): Song {
  const rate = 4;
  const steps = empty(32);
  const A = "Am Am Dm Am F G E Am";
  const B = "F G C Am Dm Am E Am";
  oompah(steps, rate, [A, A, B, A].join(" "));
  const tune = `A4 . C5 E5 - D5 C5 . | B4 C5 D5 C5 A4 . . . | D5 . F5 A5 - G5 F5 . | E5 F5 E5 D5 C5 . A4 . |
    A5 - G5 F5 E5 . C5 . | B4 . D5 G5 - F5 D5 . | E5 . G#5 . B5 A5 G#5 F5 | E5 - . . A4 . . .`;
  const bridge = `C5 F5 A5 . G5 F5 C5 . | D5 G5 B5 . A5 G5 D5 . | E5 . G5 . C6 - G5 . | A5 - - . E5 . . . |
    F5 A5 D6 . C6 A5 F5 . | E5 A5 C6 . B5 A5 E5 . | G#5 . B5 . D6 C6 B5 G#5 | A5 - - . . . . .`;
  part(steps, rate, tune, whistle, 0.4, pitch);
  part(steps, rate, tune, harmonica, 0.4, pitch, 64);
  part(steps, rate, tune, xylophone, 0.2, pitch, 64);
  part(steps, rate, bridge, whistle, 0.42, pitch, 128);
  part(steps, rate, bridge, banjo, 0.3, pitch, 128);
  part(steps, rate, tune, harmonica, 0.36, pitch, 192);
  part(steps, rate, tune, whistle, 0.3, pitch, 192);
  drums(steps, "d . t t d t . t", 0.36);
  return { rate, swing: 0.08, steps };
}

/** Mount Meru: a march uphill, with a gong at the top of every climb. */
function mountain(): Song {
  const rate = 4;
  const steps = empty(32);
  const A = "D D G D D A G A";
  const B = "Bm G D A Bm G A D";
  oompah(steps, rate, [A, A, B, A].join(" "));
  const tune = `D4 . F#4 A4 D5 - A4 . | B4 . D5 F#5 A5 - F#5 . | G5 - F#5 E5 D5 . B4 . | A4 . D5 . F#5 - - . |
    D4 . F#4 A4 D5 - A4 . | E5 . A5 . C#6 - A5 . | B5 - A5 G5 F#5 . D5 . | E5 - C#5 . A4 . . .`;
  const bridge = `F#5 - - D5 B4 . D5 . | G5 - - E5 D5 . B4 . | A5 - F#5 . D5 . F#5 . | E5 - - . C#5 . A4 . |
    B4 . D5 . F#5 . B5 . | G5 . B5 . D6 - B5 . | C#6 - A5 . E5 . G5 . | D5 - - . . . . .`;
  part(steps, rate, tune, whistle, 0.36, pitch);
  part(steps, rate, tune, saron, 0.24, pitch, 64);
  part(steps, rate, tune, whistle, 0.36, pitch, 64);
  part(steps, rate, bridge, harmonica, 0.44, pitch, 128);
  part(steps, rate, tune, saron, 0.26, pitch, 192);
  part(steps, rate, tune, harmonica, 0.4, pitch, 192);
  for (let bar = 0; bar < 32; bar += 4) steps[bar * 8].push({ sound: gong(73.5, 2), gain: 0.42 });
  drums(steps, "k . s s k s s .", 0.26);
  return { rate, swing: 0, steps };
}

const WRITERS: Record<SongName, () => Song> = { lobby, "meadow-run": meadow, "serpent-path": serpent, crossroads, sungai: temple, beanstalk, "fairy-rings": fairies, "night-market": market, "mount-meru": mountain };

/** The song for a race on this board. */
export const songFor = (board = ""): SongName => (board in WRITERS ? (board as SongName) : "meadow-run");
const written = new Map<SongName, Song>();

export function songOf(name: SongName): Song {
  let song = written.get(name);
  if (!song) written.set(name, (song = WRITERS[name]()));
  return song;
}

/** On top of the race when somebody is close to the finish: a shaker on every sixteenth. */
export const HURRY: Sound = [noise(7000, 0.04, 0.4, { q: 1.5 }), noise(6000, 0.03, 0.22, { q: 1.5, at: 0.125 })];
/** And everything goes up by a minor third, and a quarter faster. */
export const HURRY_PITCH = 2 ** (3 / 12);
export const HURRY_SPEED = 1.25;
