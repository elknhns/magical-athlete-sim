// Every sound in the game is made here, from tones and filtered noise. There
// are no audio files: a sound is a short list of layers.

export interface Layer {
  /** An oscillator's shape, or noise through a band-pass filter. */
  wave: OscillatorType | "noise";
  /** Pitch in Hz, or where it slides from and to. For noise: the middle of the band. */
  freq: number | [number, number];
  /** Seconds until it has died away. */
  length: number;
  gain: number;
  /** Seconds after the start of the sound. */
  at?: number;
  /** Seconds to fade in. A few milliseconds unless given, so nothing clicks. */
  attack?: number;
  /** How narrow the band is, of noise or a mouth. */
  q?: number;
  /** Tones: take the edge off above this many Hz. */
  soft?: number;
  /** Tones: only what is near this many Hz comes through, as with a mouth held in one shape. How near: q. */
  mouth?: number;
  /** Tones: wobble, as [times a second, share of the pitch]. */
  wobble?: [number, number];
}

export type Sound = Layer[];

const noises = new WeakMap<BaseAudioContext, AudioBuffer>();

function noiseOf(ctx: BaseAudioContext): AudioBuffer {
  let buffer = noises.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noises.set(ctx, buffer);
  }
  return buffer;
}

const slide = (param: AudioParam, freq: Layer["freq"], start: number, end: number, by: number) => {
  const [from, to] = Array.isArray(freq) ? freq : [freq, freq];
  param.setValueAtTime(from * by, start);
  if (to !== from) param.exponentialRampToValueAtTime(to * by, end);
};

/** Plays a sound at a time on the context's clock. At speed 2 it takes half as long, at the same pitch. */
export function play(ctx: BaseAudioContext, out: AudioNode, sound: Sound, when: number, { gain = 1, pitch = 1, speed = 1 } = {}): void {
  for (const l of sound) {
    const start = when + (l.at ?? 0) / speed;
    const length = l.length / speed;
    const end = start + length;
    const env = ctx.createGain();
    const attack = Math.min(l.attack ?? 0.004, length / 2);
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(l.gain * gain, start + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    env.connect(out);

    let source: AudioScheduledSourceNode;
    if (l.wave === "noise") {
      const noise = ctx.createBufferSource();
      noise.buffer = noiseOf(ctx);
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = "bandpass";
      band.Q.value = l.q ?? 1;
      slide(band.frequency, l.freq, start, end, pitch);
      noise.connect(band).connect(env);
      noise.start(start, Math.random());
      source = noise;
    } else {
      const osc = ctx.createOscillator();
      osc.type = l.wave;
      slide(osc.frequency, l.freq, start, end, pitch);
      if (l.wobble) {
        const lfo = ctx.createOscillator();
        const depth = ctx.createGain();
        lfo.frequency.value = l.wobble[0];
        depth.gain.value = (Array.isArray(l.freq) ? l.freq[0] : l.freq) * pitch * l.wobble[1];
        lfo.connect(depth).connect(osc.frequency);
        lfo.start(start);
        lfo.stop(end);
      }
      if (l.mouth) {
        const mouth = ctx.createBiquadFilter();
        mouth.type = "bandpass";
        mouth.frequency.value = l.mouth;
        mouth.Q.value = l.q ?? 4;
        osc.connect(mouth).connect(env);
      } else if (l.soft) {
        const low = ctx.createBiquadFilter();
        low.type = "lowpass";
        low.frequency.value = l.soft;
        osc.connect(low).connect(env);
      } else {
        osc.connect(env);
      }
      osc.start(start);
      source = osc;
    }
    source.stop(end);
    source.onended = () => env.disconnect();
  }
}

/** A tone. */
export const tone = (wave: OscillatorType, freq: Layer["freq"], length: number, gain: number, more: Partial<Layer> = {}): Layer => ({ wave, freq, length, gain, ...more });

/** Noise: a tap, a hiss or a whoosh. */
export const noise = (freq: Layer["freq"], length: number, gain: number, more: Partial<Layer> = {}): Layer => ({ wave: "noise", freq, length, gain, ...more });

/** A dull thump that drops in pitch, like a drum. */
export const thud = (freq: number, length: number, gain: number, at = 0): Layer => ({ wave: "sine", freq: [freq, freq * 0.4], length, gain, at });

/** A struck bell: its overtones are out of tune with each other. */
export const bell = (freq: number, length: number, gain: number, at = 0): Sound => [
  tone("sine", freq, length, gain, { at }),
  tone("sine", freq * 2.76, length * 0.6, gain * 0.45, { at }),
  tone("sine", freq * 5.4, length * 0.3, gain * 0.25, { at }),
];

/** The same sound, later. */
export const later = (at: number, sound: Sound): Sound => sound.map((l) => ({ ...l, at: (l.at ?? 0) + at }));
