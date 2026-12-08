import { SeededRandom } from '../domain/random.ts';

/**
 * The humstone shimmer (Magitech retrofit R6): a light, glassy, tuned layer under the player's magic: the conjured
 * shots, the Arcshell taking a hit, the ripple ward, spells, the engine at speed and the mining beam; and the Arcshell's
 * power-down and its return. Measured magic (art/style/depth-and-shapes.md §7): every note is on one tuning, so the
 * magic sounds charted, not random.
 *
 * The tuning: the Quor taught the Reach to tune humstone in pure fifths. The humstone scale is five pure fifths folded
 * into one octave (1, 9/8, 81/64, 3/2, 27/16, a Pythagorean pentatonic) on A = 880 Hz. Each note is a glass voice: the
 * note, its octave and the fifth above that (all in tune), each a pair of sines a few hertz apart so it shimmers.
 *
 * Pure: renders into a plain Float32Array at any sample rate (like src/audio/cannon-body.ts), so the engine plays it
 * from a buffer made once per context (one buffer source per play: cheap on phones) and tools/audio/shimmer-clips.ts
 * renders the listening clips from the same numbers. Enemy magic (the Red Wake, scavengers) has no shimmer: it is the
 * sound of the player's own humstone.
 */

/** A = 880 Hz: the humstone root. Every frequency here is a multiple of 0.25 Hz, so the loops close seamlessly. */
export const HUMSTONE_ROOT = 880;
/** Five pure fifths folded into an octave. */
export const HUMSTONE_RATIOS: readonly number[] = [1, 9 / 8, 81 / 64, 3 / 2, 27 / 16];

/** The frequency of humstone step `step` (0 = the root, 5 = an octave up, -5 an octave down). */
export function humstone(step: number): number {
  const octave = Math.floor(step / HUMSTONE_RATIOS.length);
  const index = step - octave * HUMSTONE_RATIOS.length;
  return HUMSTONE_ROOT * 2 ** octave * HUMSTONE_RATIOS[index]!;
}

export const SHIMMER_VOICES = ['conjure-autocannon', 'conjure-pulse', 'conjure-ion', 'conjure-railgun', 'conjure-plasma', 'ward', 'ripple', 'cast', 'arc', 'sunseed', 'fold', 'collapse', 'restore'] as const;
export type ShimmerVoice = (typeof SHIMMER_VOICES)[number];

/**
 * The highest a shimmer may sit in its group (content/audio.json): a layer under the sound, never a wall of chimes.
 * v50 allowed 0.35; the smaller pass (owner 2026-12-08, "too big") put every shimmer about 5 dB down, under 0.2.
 */
export const SHIMMER_MAX_GAIN = 0.2;

export interface ShimmerNote {
  /** Start (ms), humstone step, decay time constant (ms), level. */
  readonly at: number;
  readonly step: number;
  readonly decay: number;
  readonly gain: number;
  /** How far the pitch sags over the note (a share; the power-down loses its tune). */
  readonly fall?: number;
}

export interface ShimmerRecipe {
  readonly notes: readonly ShimmerNote[];
  readonly attackMs: number;
  /** The two sines of each partial sit this far apart (Hz): the shimmer's beat. */
  readonly beat: number;
  /** A tiny glass tick on the first note (level against the notes), 0 for none. */
  readonly tick: number;
  /** A power-drain sweep under the notes (the power-down only): a sine from `from` to `to` Hz over `ms`. */
  readonly drain?: { readonly from: number; readonly to: number; readonly ms: number; readonly level: number };
  /** Steps added to every note, one per play in turn (a gun's shots alternate root and fifth). */
  readonly variants: readonly number[];
  /** Whole length (ms); the last eighth fades to silence. */
  readonly tailMs: number;
}

/** Samples between re-aiming a partial's pitch (a sagging note glides in steps too small to hear). */
const BLOCK = 32;

/** Glass partials: ratio to the note, level, and decay against the note's own. */
const PARTIALS: readonly (readonly [number, number, number])[] = [[1, 1, 1], [2, 0.32, 0.55], [3, 0.1, 0.35]];

export const SHIMMER_RECIPES: Readonly<Record<ShimmerVoice, ShimmerRecipe>> = {
  // Smaller pass (owner 2026-12-08, "too big"): every ring about a third shorter than v50's (decays and tails x0.65),
  // the ripple ward a three-note flick, the Arcshell back a quick small chime, the power-down about half a second.
  // v50 values are recorded in docs/production/STATUS.md (2026-12-08, smaller magic) so this can be undone.
  // Guns: one short glass ping per conjured shot, a note per family; rapid fire alternates root and fifth.
  'conjure-autocannon': { notes: [{ at: 0, step: 0, decay: 45, gain: 1 }], attackMs: 2, beat: 6, tick: 0.2, variants: [0, 3], tailMs: 240 },
  'conjure-pulse': { notes: [{ at: 0, step: 3, decay: 55, gain: 1 }], attackMs: 3, beat: 7, tick: 0.1, variants: [0, 2], tailMs: 260 },
  'conjure-ion': { notes: [{ at: 0, step: 2, decay: 36, gain: 0.8 }, { at: 28, step: 4, decay: 45, gain: 1 }], attackMs: 2, beat: 9, tick: 0.15, variants: [0, 3], tailMs: 260 },
  'conjure-railgun': { notes: [{ at: 0, step: -5, decay: 120, gain: 1 }, { at: 0, step: -2, decay: 95, gain: 0.6 }], attackMs: 1, beat: 3, tick: 0.3, variants: [0], tailMs: 560 },
  'conjure-plasma': { notes: [{ at: 0, step: 1, decay: 58, gain: 1 }], attackMs: 14, beat: 5, tick: 0, variants: [0, 3], tailMs: 300 },
  // The Arcshell takes a hit: a bright glass tink on the octave and its fifth.
  ward: { notes: [{ at: 0, step: 5, decay: 45, gain: 1 }, { at: 0, step: 8, decay: 36, gain: 0.55 }, { at: 18, step: 3, decay: 62, gain: 0.5 }], attackMs: 1.5, beat: 8, tick: 0.35, variants: [0, 2], tailMs: 320 },
  // The ripple ward turning part of a hit: a quick three-note flick up the scale (v50: five notes over 650 ms).
  ripple: { notes: [3, 5, 8].map((step, i) => ({ at: i * 30, step, decay: 50, gain: 1 - i * 0.15 })), attackMs: 3, beat: 6, tick: 0, variants: [0], tailMs: 340 },
  // A spell leaving the crystal: root, fifth, octave.
  cast: { notes: [{ at: 0, step: 0, decay: 80, gain: 0.8 }, { at: 55, step: 3, decay: 85, gain: 0.9 }, { at: 110, step: 5, decay: 110, gain: 1 }], attackMs: 4, beat: 4, tick: 0.1, variants: [0], tailMs: 620 },
  // Arc chain jumping: quick high notes that skip about like the arc.
  arc: { notes: [7, 4, 7, 9, 6].map((step, i) => ({ at: i * 22, step, decay: 22, gain: 1 - i * 0.08 })), attackMs: 1, beat: 11, tick: 0.25, variants: [0], tailMs: 260 },
  // Sunseed bursting: a warm bloom of root, fifth and ninth that swells and fades.
  sunseed: { notes: [{ at: 0, step: -5, decay: 170, gain: 0.9 }, { at: 0, step: -2, decay: 150, gain: 0.75 }, { at: 10, step: 1, decay: 130, gain: 0.6 }, { at: 30, step: 5, decay: 100, gain: 0.45 }], attackMs: 45, beat: 3, tick: 0, variants: [0], tailMs: 850 },
  // Fold: a fast fall through the scale and one high note where the ship comes out.
  fold: { notes: [{ at: 0, step: 8, decay: 20, gain: 0.8 }, { at: 22, step: 6, decay: 20, gain: 0.75 }, { at: 44, step: 4, decay: 20, gain: 0.7 }, { at: 66, step: 2, decay: 20, gain: 0.65 }, { at: 150, step: 10, decay: 72, gain: 1 }], attackMs: 2, beat: 7, tick: 0.15, variants: [0], tailMs: 480 },
  // The Arcshell gone: a crack, then the scale tumbling down and losing its tune, and a hollow low fourth as the power
  // drains. About half a second (v50: 1.1 s); still a fall, still out of tune at the bottom: clearly bad news.
  collapse: {
    notes: [
      ...[10, 8, 7, 5, 3, 2, 0].map((step, i) => ({ at: [0, 30, 58, 83, 105, 125, 143][i]!, step, decay: 40, gain: 1 - i * 0.07, fall: 0.05 })),
      { at: 165, step: -5, decay: 90, gain: 0.8, fall: 0.1 },
      { at: 165, step: -7, decay: 80, gain: 0.6, fall: 0.12 },
    ],
    attackMs: 2,
    beat: 5,
    tick: 0.6,
    drain: { from: 300, to: 70, ms: 320, level: 0.3 },
    variants: [0],
    tailMs: 560,
  },
  // The Arcshell coming back: root, fifth, octave, small and quick (v50: 650 ms).
  restore: { notes: [{ at: 0, step: 0, decay: 35, gain: 0.7 }, { at: 40, step: 3, decay: 35, gain: 0.8 }, { at: 80, step: 5, decay: 60, gain: 1 }], attackMs: 4, beat: 5, tick: 0.1, variants: [0], tailMs: 380 },
};

/** The longest one-shot shimmer (ms). v50: 1300. */
export const MAX_SHIMMER_MS = 900;

/** Seconds a voice lasts. */
export function shimmerSeconds(voice: ShimmerVoice): number {
  return SHIMMER_RECIPES[voice].tailMs / 1000;
}

/** How many plays a voice cycles through. */
export function shimmerVariants(voice: ShimmerVoice): number {
  return SHIMMER_RECIPES[voice].variants.length;
}

/**
 * Render one play of a voice: mono samples at `rate`, peak-normalised to `peak`. `variant` picks the transposition
 * (modulo the recipe's list). Deterministic: the only noise (the tick) is seeded.
 */
export function renderShimmer(voice: ShimmerVoice, rate: number, variant = 0, peak = 0.9): Float32Array<ArrayBuffer> {
  const r = SHIMMER_RECIPES[voice];
  const shift = r.variants[((variant % r.variants.length) + r.variants.length) % r.variants.length]!;
  const length = Math.ceil((r.tailMs / 1000) * rate);
  const out = new Float32Array(length);
  for (const n of r.notes) {
    const start = Math.round((n.at / 1000) * rate);
    const base = humstone(n.step + shift);
    for (const [ratio, level, decayShare] of PARTIALS) {
      const decay = n.decay * decayShare;
      // Long enough to fall about 50 dB, and never past the tail.
      const end = Math.min(length, start + Math.ceil(((r.attackMs + decay * 6) / 1000) * rate));
      const attack = (r.attackMs / 1000) * rate;
      const fade = Math.exp(-1000 / (rate * decay));
      for (const side of [-0.5, 0.5]) {
        // A rotating phasor (cheap on phones: no sin per sample); its step is re-aimed every block so a note can sag.
        let s = Math.sin(side * 1.3);
        let c = Math.cos(side * 1.3);
        let cw = 1;
        let sw = 0;
        let env = level * n.gain * 0.5;
        for (let i = start; i < end; i++) {
          const k = i - start;
          if (k % BLOCK === 0) {
            const sag = n.fall ? 1 - n.fall * Math.min(1, ((k / rate) * 1000) / (n.decay * 4)) : 1;
            const freq = (base * ratio + side * r.beat) * sag;
            if (freq >= rate / 2) break;
            const w = (2 * Math.PI * freq) / rate;
            cw = Math.cos(w);
            sw = Math.sin(w);
          }
          const ns = s * cw + c * sw;
          c = c * cw - s * sw;
          s = ns;
          out[i] = out[i]! + s * env * (k < attack ? k / attack : 1);
          env *= fade;
        }
      }
    }
  }
  if (r.tick > 0) {
    // A glass tick: seeded noise through a one-pole high-pass, gone in a few milliseconds.
    const noise = new SeededRandom(0x5a1e + SHIMMER_VOICES.indexOf(voice));
    let low = 0;
    const a = 1 - Math.exp((-2 * Math.PI * 4000) / rate);
    const end = Math.min(length, Math.ceil(0.02 * rate));
    for (let i = 0; i < end; i++) {
      const w = noise.nextFloat() * 2 - 1;
      low += a * (w - low);
      out[i] = out[i]! + (w - low) * r.tick * Math.exp(-((i / rate) * 1000) / 3);
    }
  }
  if (r.drain) {
    const d = r.drain;
    let phase = 0;
    const end = Math.min(length, Math.ceil((d.ms / 1000) * rate));
    for (let i = 0; i < end; i++) {
      const p = i / end;
      phase += (2 * Math.PI * d.from * (d.to / d.from) ** p) / rate;
      const env = Math.min(1, (i / rate) * 1000 / 8) * (1 - p) ** 1.5;
      out[i] = out[i]! + Math.sin(phase) * env * d.level;
    }
  }
  return finish(out, rate, peak);
}

/** Fade the last eighth (at least 15 ms) so a ring never stops dead, and peak-normalise. */
function finish(out: Float32Array<ArrayBuffer>, rate: number, peak: number): Float32Array<ArrayBuffer> {
  const fade = Math.min(out.length, Math.max(Math.ceil(0.015 * rate), Math.ceil(out.length / 8)));
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] = out[out.length - 1 - i]! * (i / fade) ** 2;
  let max = 0;
  for (const v of out) max = Math.max(max, Math.abs(v));
  if (max > 0) for (let i = 0; i < out.length; i++) out[i] = (out[i]! / max) * peak;
  return out;
}

/**
 * Rapid fire is not a wall of chimes: a gun's shimmer by the time since its last one (ms). Full from 200 ms (five a
 * second), easing to half at 100 ms, silent closer than that. Other voices are not gated (their cues have their own
 * spacing in src/audio/routing.ts MIN_GAP_MS).
 */
export function shimmerGate(voice: ShimmerVoice, sinceMs: number): number {
  if (!voice.startsWith('conjure-')) return 1;
  if (!(sinceMs >= 100)) return 0;
  if (sinceMs >= 200) return 1;
  return 0.5 + ((sinceMs - 100) / 100) * 0.5;
}

/** The two continuous shimmers: the humstone core at speed, and the mining beam singing a seam. */
export type ShimmerLoop = 'engine' | 'beam';
export const SHIMMER_LOOPS: readonly ShimmerLoop[] = ['engine', 'beam'];

/** Loop length (s): every partial and wobble completes whole cycles in it, so the loop has no seam. */
export const SHIMMER_LOOP_SECONDS = 4;

interface LoopPartial {
  readonly freq: number;
  readonly level: number;
  /** Beat between its two sines (Hz, a multiple of 0.5) and a slow breathing of its level (Hz, a multiple of 0.25; depth 0..1). */
  readonly beat: number;
  readonly lfo: number;
  readonly depth: number;
}

const LOOP_RECIPES: Readonly<Record<ShimmerLoop, readonly LoopPartial[]>> = {
  // The core at speed: root and fifth breathing slowly, a faint octave flickering above.
  engine: [
    { freq: humstone(0), level: 1, beat: 0.5, lfo: 0.5, depth: 0.5 },
    { freq: humstone(3), level: 0.6, beat: 1, lfo: 0.75, depth: 0.6 },
    { freq: humstone(5), level: 0.22, beat: 2, lfo: 6, depth: 0.7 },
  ],
  // The beam on rock: the octave and its fifth with a quick flutter, the third below quieter.
  beam: [
    { freq: humstone(5), level: 1, beat: 1.5, lfo: 7, depth: 0.45 },
    { freq: humstone(8), level: 0.45, beat: 2.5, lfo: 5, depth: 0.5 },
    { freq: humstone(2), level: 0.4, beat: 1, lfo: 0.5, depth: 0.4 },
  ],
};

/** Render a seamless loop of SHIMMER_LOOP_SECONDS, peak-normalised to `peak`. */
export function renderShimmerLoop(loop: ShimmerLoop, rate: number, peak = 0.9): Float32Array<ArrayBuffer> {
  const length = Math.round(SHIMMER_LOOP_SECONDS * rate);
  const out = new Float32Array(length);
  for (const p of LOOP_RECIPES[loop]) {
    // Three phasors (the two sines and the breath), set exactly every block and rotated between: whole cycles stay
    // whole, and the work stays small at the first touch on a phone.
    const f = [p.freq - p.beat / 2, p.freq + p.beat / 2, p.lfo];
    const offset = [0, 1.3, Math.PI / 2];
    const cw = f.map((x) => Math.cos((2 * Math.PI * x) / rate));
    const sw = f.map((x) => Math.sin((2 * Math.PI * x) / rate));
    const s = [0, 0, 0];
    const c = [0, 0, 0];
    const amp = 0.5 * p.level;
    for (let start = 0; start < length; start += BLOCK) {
      for (let j = 0; j < 3; j++) {
        const phase = (2 * Math.PI * ((f[j]! * start) % rate)) / rate + offset[j]!;
        s[j] = Math.sin(phase);
        c[j] = Math.cos(phase);
      }
      let s0 = s[0]!, c0 = c[0]!, s1 = s[1]!, c1 = c[1]!, s2 = s[2]!, c2 = c[2]!;
      const cw0 = cw[0]!, sw0 = sw[0]!, cw1 = cw[1]!, sw1 = sw[1]!, cw2 = cw[2]!, sw2 = sw[2]!;
      const end = Math.min(length, start + BLOCK);
      for (let i = start; i < end; i++) {
        // The third phasor's sine is cos(2π lfo t): the breath dips by `depth` once per wobble.
        out[i] = out[i]! + (s0 + s1) * amp * (1 - p.depth * 0.5 * (1 - s2));
        let n = s0 * cw0 + c0 * sw0;
        c0 = c0 * cw0 - s0 * sw0;
        s0 = n;
        n = s1 * cw1 + c1 * sw1;
        c1 = c1 * cw1 - s1 * sw1;
        s1 = n;
        n = s2 * cw2 + c2 * sw2;
        c2 = c2 * cw2 - s2 * sw2;
        s2 = n;
      }
    }
  }
  let max = 0;
  for (const v of out) max = Math.max(max, Math.abs(v));
  if (max > 0) for (let i = 0; i < length; i++) out[i] = (out[i]! / max) * peak;
  return out;
}

/** A loop's partials (the seam test: every sine and wobble closes on whole cycles in the loop). */
export function loopPartials(loop: ShimmerLoop): readonly { readonly freq: number; readonly beat: number; readonly lfo: number }[] {
  return LOOP_RECIPES[loop];
}
