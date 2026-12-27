// The game's sound: one audio context, a music and an effects channel, and
// the player's volumes. Browsers keep it silent until the first tap or key.
import { HURRY, HURRY_PITCH, HURRY_SPEED, songOf, type SongName } from "./music";
import { stepOf } from "./steps";
import { later, play, type Sound } from "./synth";

export interface Volumes {
  /** 0 to 1. */
  music: number;
  effects: number;
  muted: boolean;
}

const KEY = "mm.sound";
export const DEFAULTS: Volumes = { music: 0.5, effects: 0.8, muted: false };

function saved(): Volumes {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return DEFAULTS;
  }
}

let volumes: Volumes | undefined;
const listeners = new Set<() => void>();

export const getVolumes = (): Volumes => (volumes ??= saved());

export function onVolumes(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setVolumes(change: Partial<Volumes>): void {
  volumes = { ...getVolumes(), ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify(volumes));
  } catch {
    // Storage blocked: the volumes last until the page closes.
  }
  mix();
  listeners.forEach((l) => l());
}

interface Desk {
  ctx: AudioContext;
  music: GainNode;
  /** Turns the music down under loud moments. */
  duck: GainNode;
  effects: GainNode;
}

let desk: Desk | undefined;

function mix() {
  if (!desk) return;
  const { music, effects, muted } = getVolumes();
  const now = desk.ctx.currentTime;
  // Squared, so that the slider sounds even.
  desk.music.gain.setTargetAtTime(muted ? 0 : music ** 2, now, 0.05);
  desk.effects.gain.setTargetAtTime(muted ? 0 : effects ** 2, now, 0.02);
}

/** Call from a tap or key press: starts the sound, or brings it back after the phone took it away. */
export function wake(): void {
  if (!desk) {
    if (typeof AudioContext === "undefined") return;
    const ctx = new AudioContext();
    const out = ctx.createDynamicsCompressor();
    out.threshold.value = -14;
    out.ratio.value = 6;
    out.connect(ctx.destination);
    const music = ctx.createGain();
    const duck = ctx.createGain();
    const effects = ctx.createGain();
    music.gain.value = effects.gain.value = 0;
    duck.connect(music).connect(out);
    effects.connect(out);
    desk = { ctx, music, duck, effects };
    mix();
    document.addEventListener("visibilitychange", () => void (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}));
    setInterval(keepPlaying, 100);
  }
  if (desk.ctx.state !== "running") desk.ctx.resume().catch(() => {});
}

/** Plays an effect now. */
export function sfx(sound: Sound | undefined, gain = 1): void {
  if (!sound || desk?.ctx.state !== "running" || getVolumes().muted || getVolumes().effects === 0) return;
  play(desk.ctx, desk.effects, sound, desk.ctx.currentTime + 0.005, { gain });
}

const walked = new Map<string, number>();

/** A racer puts a foot down. */
export function step(racerId: string): void {
  const n = walked.get(racerId) ?? 0;
  walked.set(racerId, n + 1);
  sfx(stepOf(racerId, n));
}

/** Two steps, to introduce a racer. */
export const greet = (racerId: string): void => sfx([...stepOf(racerId, 0), ...later(0.4, stepOf(racerId, 1))]);

/** Turns the music down for a moment. */
export function duck(seconds: number): void {
  if (!desk || !seconds) return;
  const now = desk.ctx.currentTime;
  desk.duck.gain.cancelScheduledValues(now);
  desk.duck.gain.setTargetAtTime(0.35, now, 0.05);
  desk.duck.gain.setTargetAtTime(1, now + seconds, 0.3);
}

let wanted: SongName = "lobby";
let hurry = false;
let playing: { name: SongName; out: GainNode; step: number; next: number } | undefined;

/** Which song plays from now on. Hurried, it is faster and higher, and has more going on. */
export function setMusic(name: SongName, hurried = false): void {
  wanted = name;
  hurry = hurried;
}

/** Plans the next notes, a little ahead so that a busy page doesn't make them stumble. */
function keepPlaying() {
  if (!desk || desk.ctx.state !== "running") return;
  const { ctx } = desk;
  const { muted, music } = getVolumes();
  const silent = muted || music === 0;
  if (playing && (silent || playing.name !== wanted)) {
    const old = playing.out;
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
    setTimeout(() => old.disconnect(), 1500);
    playing = undefined;
  }
  if (silent) return;
  if (!playing) {
    const out = ctx.createGain();
    out.connect(desk.duck);
    playing = { name: wanted, out, step: 0, next: ctx.currentTime + 0.3 };
  }
  const song = songOf(playing.name);
  // After a long gap, go on from here instead of catching up all at once.
  if (playing.next < ctx.currentTime) playing.next = ctx.currentTime + 0.05;
  const [speed, pitch] = hurry ? [HURRY_SPEED, HURRY_PITCH] : [1, 1];
  const eighth = 1 / (song.rate * speed);
  while (playing.next < ctx.currentTime + 0.35) {
    const late = playing.step % 2 ? song.swing * eighth : 0;
    for (const note of song.steps[playing.step]) play(ctx, playing.out, note.sound, playing.next + late, { gain: note.gain, pitch, speed });
    if (hurry) play(ctx, playing.out, HURRY, playing.next, { gain: 0.3, speed });
    playing.step = (playing.step + 1) % song.steps.length;
    playing.next += eighth;
  }
}
