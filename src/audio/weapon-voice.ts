import { SeededRandom } from '../domain/random.ts';

/**
 * Weapon voices (M7-COMBAT-OOMPH; owner 2026-12-13: "i want it to feel more meaningful with each hit, and each weapon
 * to have unique appropriate sound effects"). Every gun's own fire character, every gun's impact on a hostile, the bare
 * hull's clank, a heavy hit's crunch, a ship's groan as it is beaten low, and the hits you take, synthesised from a
 * handful of building blocks: a driven sub thump (the M6-COMBAT-05 cannon low end, folded in here so a shot has one
 * low end, not two), filtered noise with a moving cutoff, swept tones, struck metal (a few inharmonic resonators),
 * electric crackle (sparse sparks) and a supersonic N-wave.
 *
 * - **Fire:** the autocannon a punchy double-action chug with a casing ticking away; the pulse laser a bright, clipped
 *   falling zap; the ion cannon a short charge whine, a snap and a tail of crackle over a buzz; the railgun a magnetic
 *   whine-up into a supersonic crack, the deepest thump and a long rumbling tail; the missile rack a thump, an
 *   ignition pop and a fluttering hiss; the plasma lance a searing roar with a hiss on top.
 * - **Editions** are the same instrument played differently (pitch, brightness, weight, length; never new layers):
 *   Heavy-Duty deeper and longer with more body, Precision tighter and brighter, Efficient lighter and softer. How loud
 *   each plays is the routing's (src/audio/routing.ts `EDITION_LEVEL`): the renders are peak-normalised.
 * - **Impacts:** each gun's hull impact in a full and a light (small hit) form; the crunch under a big hit.
 *
 * Pure: renders into a plain Float32Array at any sample rate, like src/audio/cannon-body.ts and src/audio/shimmer.ts,
 * so the engine plays it from buffers made once per context and tools/audio/oomph-clips.ts renders the listening
 * clips from the same numbers. Every play is a little different: a seeded jitter of pitch, length and brightness, and
 * seeded noise (never `Math.random`).
 */

export const WEAPON_FAMILIES = ['autocannon', 'pulse', 'ion', 'railgun', 'missile', 'plasma'] as const;
export type WeaponFamily = (typeof WEAPON_FAMILIES)[number];

export const EDITIONS = ['standard', 'heavy', 'precision', 'efficient'] as const;
export type Edition = (typeof EDITIONS)[number];

export type FireVoice = `fire-${WeaponFamily}` | `fire-${WeaponFamily}-${Exclude<Edition, 'standard'>}`;
export type ImpactVoice = `impact-${WeaponFamily}` | `impact-${WeaponFamily}-light`;
/** A charged volley's release (M7-COMBAT-POLISH): the gun's fire voice with a bigger, heavier tail. */
export type VolleyVoice = `volley-${WeaponFamily}`;
export type WeaponVoice = FireVoice | ImpactVoice | VolleyVoice | 'impact-crunch' | 'hull-clank' | 'hull-groan' | 'incoming-kinetic' | 'incoming-energy' | 'incoming-blast' | 'incoming-heavy';

/** The release voice of a family's charged volley. */
export function volleyVoice(family: WeaponFamily): VolleyVoice {
  return `volley-${family}`;
}

/** The fire voice of a family in an edition. */
export function fireVoice(family: WeaponFamily, edition: Edition): FireVoice {
  return edition === 'standard' ? `fire-${family}` : `fire-${family}-${edition}`;
}

export const WEAPON_VOICES: readonly WeaponVoice[] = [
  ...WEAPON_FAMILIES.flatMap((f) => EDITIONS.map((e) => fireVoice(f, e))),
  ...WEAPON_FAMILIES.flatMap((f): ImpactVoice[] => [`impact-${f}`, `impact-${f}-light`]),
  'impact-crunch',
  'hull-clank',
  'hull-groan',
  'incoming-kinetic',
  'incoming-energy',
  'incoming-blast',
  'incoming-heavy',
  ...WEAPON_FAMILIES.map(volleyVoice),
];

/** How an edition plays its gun: frequencies, filter brightness, low-end weight and decay length, as multipliers. */
export interface EditionTone {
  readonly pitch: number;
  readonly bright: number;
  readonly weight: number;
  readonly length: number;
}

export const EDITION_TONE: Readonly<Record<Edition, EditionTone>> = {
  standard: { pitch: 1, bright: 1, weight: 1, length: 1 },
  // Deeper, darker, more body, a longer ring.
  heavy: { pitch: 0.84, bright: 0.8, weight: 1.5, length: 1.25 },
  // Tighter and brighter: a little higher, short decays, a lighter low end.
  precision: { pitch: 1.12, bright: 1.35, weight: 0.7, length: 0.75 },
  // Lighter and softer: a touch higher, the top rolled well off, the least low end.
  efficient: { pitch: 1.03, bright: 0.6, weight: 0.6, length: 0.85 },
};

/** The longest any voice may run (ms): the groan, the longest, is under it. */
export const MAX_VOICE_MS = 800;

/** How far one play may stray from the recipe (each ± this share). */
export const VOICE_JITTER = { pitch: 0.05, length: 0.08, bright: 0.12 } as const;

// ---------- Building blocks ----------

interface Ctx {
  readonly out: Float32Array;
  readonly rate: number;
  readonly rng: SeededRandom;
  readonly pitch: number;
  readonly bright: number;
  readonly weight: number;
  readonly len: number;
}

/**
 * The envelope of a layer, stepped sample by sample: an attack ramp, then an exponential decay with time constant `decay` (ms; no exp per sample): `next()` returns the level and advances. Phones
 * render every voice once per context, so the inner loops stay cheap.
 */
function stepper(rate: number, attack: number, decay: number): { next: () => number } {
  const attackSamples = Math.max(0, (attack / 1000) * rate);
  const fall = Math.exp(-1000 / (decay * rate));
  let n = 0;
  let level = 1;
  return {
    next: () => {
      if (n < attackSamples) return ++n / attackSamples;
      const v = level;
      level *= fall;
      return v;
    },
  };
}

/** A sine phasor rotated each step (no sin per sample) for a fixed rate in Hz. */
function phasor(rate: number, hz: number): { next: () => number } {
  const cw = Math.cos((2 * Math.PI * hz) / rate);
  const sw = Math.sin((2 * Math.PI * hz) / rate);
  let s = 0;
  let c = 1;
  return {
    next: () => {
      const v = s;
      const ns = s * cw + c * sw;
      c = c * cw - s * sw;
      s = ns;
      return v;
    },
  };
}

/** A fast white-noise source (xorshift32) seeded from the voice's generator: -1..1, one call per sample. */
function whiteNoise(rng: SeededRandom): () => number {
  let x = rng.nextUint32() | 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x | 0) / 2147483648;
  };
}

/** A fast soft clip close to tanh (a rational fit, exact at 0 and saturating at ±1). */
function softClip(x: number): number {
  if (x > 3) return 1;
  if (x < -3) return -1;
  const x2 = x * x;
  return (x * (27 + x2)) / (27 + 9 * x2);
}

/** The sample range a layer starting at `at` (ms) with this attack and decay needs (until about -80 dB). */
function span(c: Ctx, at: number, attack: number, decay: number): [number, number] {
  const start = Math.max(0, Math.round((at / 1000) * c.rate));
  const end = Math.min(c.out.length, start + Math.ceil(((attack + decay * 9.2) / 1000) * c.rate));
  return [start, end];
}

interface SubSpec { at: number; from: number; to: number; glide: number; attack: number; decay: number; drive: number; gain: number }

/** A sub thump that drops in pitch, soft-clipped so phone speakers hear its harmonics (as src/audio/cannon-body.ts). */
function sub(c: Ctx, s: SubSpec): void {
  const decay = s.decay * c.len;
  const [a, b] = span(c, s.at, s.attack, decay);
  const norm = softClip(s.drive);
  const e = stepper(c.rate, s.attack, decay);
  const glide = Math.exp(-1000 / (s.glide * c.rate));
  let over = (s.from - s.to) * c.pitch;
  let phase = 0;
  for (let i = a; i < b; i++) {
    phase += (2 * Math.PI * (s.to * c.pitch + over)) / c.rate;
    over *= glide;
    c.out[i] = c.out[i]! + (softClip(s.drive * Math.sin(phase)) / norm) * e.next() * s.gain * c.weight;
  }
}

type Wave = 'sine' | 'tri' | 'saw' | 'square';
interface ToneSpec { at: number; from: number; to: number; sweep: number; wave: Wave; attack: number; decay: number; gain: number; lp?: number; vib?: { rate: number; depth: number } }

/** A tone sliding from `from` toward `to` (time constant `sweep`), optionally low-passed and wobbled. */
function tone(c: Ctx, s: ToneSpec): void {
  const decay = s.decay * c.len;
  const [a, b] = span(c, s.at, s.attack, decay);
  const k = s.lp === undefined ? 1 : 1 - Math.exp((-2 * Math.PI * Math.min(0.45 * c.rate, s.lp * c.bright)) / c.rate);
  const e = stepper(c.rate, s.attack, decay);
  const vib = s.vib ? phasor(c.rate, s.vib.rate) : null;
  const sweep = Math.exp(-1000 / (s.sweep * c.rate));
  let over = s.from - s.to;
  let phase = 0;
  let low = 0;
  for (let i = a; i < b; i++) {
    const wobble = vib ? 1 + s.vib!.depth * vib.next() : 1;
    phase += ((s.to + over) * c.pitch * wobble) / c.rate;
    over *= sweep;
    phase -= Math.floor(phase);
    const v = s.wave === 'sine' ? Math.sin(2 * Math.PI * phase) : s.wave === 'tri' ? 1 - 4 * Math.abs(phase - 0.5) : s.wave === 'saw' ? 2 * phase - 1 : softClip(4 * Math.sin(2 * Math.PI * phase));
    low += k * (v - low);
    c.out[i] = c.out[i]! + low * e.next() * s.gain;
  }
}

interface FilterSpec { type: 'lp' | 'hp' | 'bp'; from: number; to?: number; q?: number; sweep?: number }
interface NoiseSpec { at: number; attack: number; decay: number; gain: number; filter?: FilterSpec; brown?: boolean; am?: { rate: number; depth: number } }

/**
 * Noise through a state-variable filter whose cutoff moves from `from` toward `to`. The edition's brightness moves a
 * band-pass with it, a low-pass at half strength (a body stays a body), and sets a high-pass layer's level instead of its
 * cutoff (a lower high-pass would let more through: brighter, not softer).
 */
function noise(c: Ctx, s: NoiseSpec): void {
  const decay = s.decay * c.len;
  const [a, b] = span(c, s.at, s.attack, decay);
  const f = s.filter;
  const track = f === undefined || f.type === 'hp' ? 1 : f.type === 'lp' ? Math.sqrt(c.bright) : c.bright;
  const level = s.gain * (f?.type === 'hp' ? c.bright ** 1.5 : 1);
  const k = 1 / (f?.q ?? 0.7071);
  const e = stepper(c.rate, s.attack, decay);
  const am = s.am ? phasor(c.rate, s.am.rate) : null;
  const rand = whiteNoise(c.rng);
  let ic1 = 0;
  let ic2 = 0;
  let g = 0;
  let brown = 0;
  for (let i = a; i < b; i++) {
    const t = ((i - a) / c.rate) * 1000;
    const white = rand();
    let x = white;
    if (s.brown) {
      brown = (brown + 0.02 * white) / 1.02;
      x = brown * 3.5;
    }
    if (f) {
      if ((i - a) % 16 === 0) {
        const hz = (f.to === undefined ? f.from : f.to + (f.from - f.to) * Math.exp(-t / (f.sweep ?? 50))) * track;
        g = Math.tan((Math.PI * Math.min(0.45 * c.rate, Math.max(20, hz))) / c.rate);
      }
      const a1 = 1 / (1 + g * (g + k));
      const v3 = x - ic2;
      const v1 = a1 * ic1 + g * a1 * v3;
      const v2 = ic2 + g * a1 * ic1 + g * g * a1 * v3;
      ic1 = 2 * v1 - ic1;
      ic2 = 2 * v2 - ic2;
      x = f.type === 'lp' ? v2 : f.type === 'bp' ? v1 * k : x - k * v1 - v2;
    }
    const flutter = am ? 1 - s.am!.depth * 0.5 * (1 + am.next()) : 1;
    c.out[i] = c.out[i]! + x * e.next() * level * flutter;
  }
}

interface ModesSpec { at: number; base: number; ratios: readonly number[]; decays: readonly number[]; gains: readonly number[]; gain: number }

/** Struck metal: a few inharmonic two-pole resonators rung by one impulse (cheap: no sine per sample). */
function modes(c: Ctx, s: ModesSpec): void {
  for (let m = 0; m < s.ratios.length; m++) {
    const hz = s.base * s.ratios[m]! * c.pitch;
    if (hz >= 0.45 * c.rate) continue;
    const decay = s.decays[m]! * c.len;
    const [a, b] = span(c, s.at, 0, decay);
    const w = (2 * Math.PI * hz) / c.rate;
    const r = Math.exp(-1000 / (decay * c.rate));
    const c1 = 2 * r * Math.cos(w);
    const c2 = -r * r;
    // A ringing partial up in the top end (a casing's tick, a bright clank) follows the edition's brightness.
    const level = (s.gains[m] ?? 1) * s.gain * (hz > 2500 ? c.bright : 1);
    // The impulse response of the resonator is sin((n + 1) w) r^n / sin(w): start it at amplitude 1.
    let y1 = 0;
    let y2 = 0;
    for (let i = a; i < b; i++) {
      const y = c1 * y1 + c2 * y2 + (i === a ? Math.sin(w) : 0);
      y2 = y1;
      y1 = y;
      c.out[i] = c.out[i]! + y * level;
    }
  }
}

interface CrackleSpec { at: number; dur: number; density: number; decay: number; gain: number; hp: number }

/** Electric crackle or debris: sparse random sparks (about `density` a second at the start), high-passed. */
function crackle(c: Ctx, s: CrackleSpec): void {
  const decay = s.decay * c.len;
  const a = Math.max(0, Math.round((s.at / 1000) * c.rate));
  const b = Math.min(c.out.length, a + Math.round(((s.dur * c.len) / 1000) * c.rate));
  const k = 1 - Math.exp((-2 * Math.PI * Math.min(0.45 * c.rate, s.hp)) / c.rate);
  // Brightness sets the sparks' level (as a high-pass noise layer's), not the cutoff.
  const level = s.gain * c.bright ** 1.5;
  const step = stepper(c.rate, 0, decay);
  const rand = whiteNoise(c.rng);
  const chance = (2 * s.density) / c.rate;
  let spark = 0;
  let low = 0;
  for (let i = a; i < b; i++) {
    const e = step.next();
    // rand() + 1 is uniform on 0..2: a spark lands with probability density / rate at full level, its sign and size from a second draw.
    if (rand() + 1 < chance * e) {
      const v = rand();
      spark = v < 0 ? v - 0.5 : v + 0.5;
    }
    else spark *= 0.35;
    low += k * (spark - low);
    c.out[i] = c.out[i]! + (spark - low) * level * Math.sqrt(e);
  }
}

/** A supersonic N-wave: a sharp rise, a straight fall through zero, a sharp return (`width` ms). */
function nwave(c: Ctx, at: number, width: number, gain: number): void {
  const a = Math.round((at / 1000) * c.rate);
  const n = Math.max(2, Math.round((width / 1000) * c.rate));
  for (let i = 0; i < n && a + i < c.out.length; i++) c.out[a + i] = c.out[a + i]! + (1 - (2 * i) / (n - 1)) * gain;
}

// ---------- Recipes ----------

interface Recipe {
  /** Whole length (ms); the last 15 ms fade to silence. */
  readonly ms: number;
  /** A hard stop (ms, a clipped zap): the sound fades out over 6 ms from here. */
  readonly cut?: number;
  /** Drive into a soft clip before normalising (1 = none): a searing, saturated edge. */
  readonly saturate?: number;
  readonly play: (c: Ctx) => void;
}

const FIRE: Readonly<Record<WeaponFamily, Recipe>> = {
  // A punchy double-action chug: the round's thump and bark, the bolt slamming home and returning, and a spent casing
  // ticking off the hull a beat later.
  autocannon: {
    ms: 300,
    play: (c) => {
      sub(c, { at: 0, from: 92, to: 46, glide: 30, attack: 1.5, decay: 80, drive: 2.4, gain: 0.55 });
      noise(c, { at: 0, attack: 0.5, decay: 22, gain: 1.3, filter: { type: 'bp', from: 1500, to: 700, q: 1.1, sweep: 30 } });
      noise(c, { at: 0, attack: 0.3, decay: 6, gain: 0.8, filter: { type: 'hp', from: 3500 } });
      modes(c, { at: 0, base: 1350, ratios: [1, 1.52, 2.18, 3.1], decays: [22, 16, 12, 8], gains: [1, 0.6, 0.4, 0.25], gain: 0.9 });
      modes(c, { at: 58, base: 1900, ratios: [1, 1.6, 2.4], decays: [14, 10, 8], gains: [1, 0.5, 0.3], gain: 0.45 });
      const tick = 112 + c.rng.nextFloat() * 30;
      modes(c, { at: tick, base: 4300, ratios: [1, 1.63, 2.71], decays: [35, 25, 18], gains: [1, 0.5, 0.3], gain: 0.4 });
      modes(c, { at: tick + 48, base: 4480, ratios: [1, 1.63, 2.71], decays: [25, 18, 12], gains: [1, 0.5, 0.3], gain: 0.18 });
    },
  },
  // A bright, clipped zap: two falling buzzy tones a fifth apart, a hard click on the front, a light whump, cut short.
  pulse: {
    ms: 190,
    cut: 125,
    play: (c) => {
      tone(c, { at: 0, from: 2900, to: 620, sweep: 28, wave: 'saw', attack: 0.4, decay: 48, gain: 0.55, lp: 7000 });
      tone(c, { at: 0, from: 4350, to: 930, sweep: 24, wave: 'square', attack: 0.4, decay: 36, gain: 0.22, lp: 9000 });
      noise(c, { at: 0, attack: 0.2, decay: 3, gain: 0.45, filter: { type: 'hp', from: 5000 } });
      sub(c, { at: 0, from: 130, to: 72, glide: 25, attack: 2, decay: 45, drive: 1.8, gain: 0.28 });
    },
  },
  // A charged crackle and an electric snap: a short rising charge, the snap, a tail of sparks over a low buzz.
  ion: {
    ms: 330,
    play: (c) => {
      tone(c, { at: 0, from: 380, to: 1500, sweep: 25, wave: 'square', attack: 30, decay: 12, gain: 0.35, lp: 3000 });
      noise(c, { at: 32, attack: 0.2, decay: 5, gain: 1.2, filter: { type: 'hp', from: 2800 } });
      crackle(c, { at: 34, dur: 200, density: 1100, decay: 70, gain: 1.1, hp: 1600 });
      tone(c, { at: 32, from: 118, to: 92, sweep: 60, wave: 'square', attack: 1, decay: 90, gain: 0.4, lp: 1100, vib: { rate: 47, depth: 0.08 } });
      sub(c, { at: 30, from: 84, to: 50, glide: 40, attack: 2, decay: 70, drive: 2.1, gain: 0.4 });
    },
  },
  // A magnetic whine-up into a supersonic crack, the deepest thump of any gun, a long rumbling tail and the rails ringing.
  railgun: {
    ms: 560,
    play: (c) => {
      tone(c, { at: 0, from: 1500, to: 5600, sweep: 30, wave: 'sine', attack: 52, decay: 6, gain: 0.5 });
      tone(c, { at: 0, from: 750, to: 2800, sweep: 30, wave: 'tri', attack: 52, decay: 6, gain: 0.28 });
      noise(c, { at: 55, attack: 0.1, decay: 9, gain: 1.4, filter: { type: 'hp', from: 3000 } });
      nwave(c, 55, 1.6, 0.9);
      sub(c, { at: 55, from: 74, to: 36, glide: 80, attack: 1, decay: 170, drive: 2.8, gain: 0.7 });
      noise(c, { at: 56, attack: 4, decay: 210, gain: 0.4, brown: true, filter: { type: 'lp', from: 500, to: 120, sweep: 150 } });
      tone(c, { at: 57, from: 3200, to: 900, sweep: 120, wave: 'sine', attack: 1, decay: 150, gain: 0.25 });
    },
  },
  // A launch: the tube's thump, an ignition pop, then the motor's fluttering hiss climbing away.
  missile: {
    ms: 560,
    play: (c) => {
      sub(c, { at: 0, from: 74, to: 40, glide: 40, attack: 3, decay: 90, drive: 2.2, gain: 0.55 });
      noise(c, { at: 0, attack: 1, decay: 35, gain: 0.6, filter: { type: 'lp', from: 520 } });
      noise(c, { at: 14, attack: 0.3, decay: 10, gain: 0.9, filter: { type: 'bp', from: 950, q: 2 } });
      noise(c, { at: 18, attack: 45, decay: 260, gain: 1.1, filter: { type: 'bp', from: 1400, to: 5200, q: 0.8, sweep: 140 }, am: { rate: 33, depth: 0.3 } });
      noise(c, { at: 18, attack: 30, decay: 220, gain: 0.25, brown: true, filter: { type: 'lp', from: 700 } });
    },
  },
  // A searing roar: a falling band of noise, a hiss on top and a thick wobbling buzz, driven into a soft clip.
  plasma: {
    ms: 240,
    saturate: 1.6,
    play: (c) => {
      noise(c, { at: 0, attack: 7, decay: 85, gain: 1, filter: { type: 'bp', from: 750, to: 330, q: 0.9, sweep: 60 } });
      noise(c, { at: 2, attack: 4, decay: 65, gain: 0.6, filter: { type: 'hp', from: 4200 } });
      tone(c, { at: 0, from: 165, to: 110, sweep: 70, wave: 'saw', attack: 6, decay: 95, gain: 0.33, lp: 1300, vib: { rate: 31, depth: 0.06 } });
      sub(c, { at: 0, from: 78, to: 42, glide: 60, attack: 5, decay: 95, drive: 1.9, gain: 0.35 });
    },
  },
};

const HULL_RATIOS = [1, 2.32, 4.25, 6.63] as const;

const IMPACT: Readonly<Record<ImpactVoice, Recipe>> = {
  // A cannon round on plate: a thud and a clank that rings.
  'impact-autocannon': {
    ms: 260,
    play: (c) => {
      sub(c, { at: 0, from: 110, to: 58, glide: 20, attack: 1, decay: 55, drive: 2.2, gain: 0.5 });
      modes(c, { at: 0, base: 520, ratios: HULL_RATIOS, decays: [90, 60, 40, 25], gains: [1, 0.6, 0.4, 0.25], gain: 0.8 });
      noise(c, { at: 0, attack: 0.3, decay: 14, gain: 0.6, filter: { type: 'bp', from: 2100, q: 1.4 } });
    },
  },
  'impact-autocannon-light': {
    ms: 120,
    play: (c) => {
      modes(c, { at: 0, base: 700, ratios: HULL_RATIOS, decays: [40, 28, 18, 12], gains: [1, 0.6, 0.4, 0.25], gain: 0.5 });
      noise(c, { at: 0, attack: 0.2, decay: 8, gain: 0.5, filter: { type: 'bp', from: 2600, q: 1.4 } });
      sub(c, { at: 0, from: 140, to: 80, glide: 15, attack: 1, decay: 25, drive: 1.6, gain: 0.3 });
    },
  },
  // A laser burning in: a fizzing sizzle with a falling tone and a short burn.
  'impact-pulse': {
    ms: 280,
    play: (c) => {
      noise(c, { at: 0, attack: 1, decay: 110, gain: 0.55, filter: { type: 'hp', from: 2800 }, am: { rate: 90, depth: 0.6 } });
      tone(c, { at: 0, from: 1900, to: 800, sweep: 40, wave: 'sine', attack: 0.5, decay: 50, gain: 0.25 });
      noise(c, { at: 0, attack: 3, decay: 90, gain: 0.35, filter: { type: 'bp', from: 1100, q: 1.2 } });
      sub(c, { at: 0, from: 120, to: 70, glide: 20, attack: 2, decay: 35, drive: 1.6, gain: 0.3 });
    },
  },
  'impact-pulse-light': {
    ms: 130,
    play: (c) => {
      noise(c, { at: 0, attack: 1, decay: 45, gain: 0.55, filter: { type: 'hp', from: 3200 }, am: { rate: 90, depth: 0.6 } });
      tone(c, { at: 0, from: 2100, to: 1000, sweep: 25, wave: 'sine', attack: 0.5, decay: 25, gain: 0.2 });
    },
  },
  // An ion bolt grounding out: a snap, a spray of sparks, a buzz.
  'impact-ion': {
    ms: 300,
    play: (c) => {
      noise(c, { at: 0, attack: 0.2, decay: 4, gain: 0.9, filter: { type: 'hp', from: 3000 } });
      crackle(c, { at: 1, dur: 220, density: 1500, decay: 80, gain: 1, hp: 1800 });
      tone(c, { at: 0, from: 130, to: 100, sweep: 50, wave: 'square', attack: 1, decay: 80, gain: 0.25, lp: 1200, vib: { rate: 53, depth: 0.08 } });
      sub(c, { at: 0, from: 100, to: 60, glide: 25, attack: 1, decay: 40, drive: 1.8, gain: 0.25 });
    },
  },
  'impact-ion-light': {
    ms: 150,
    play: (c) => {
      noise(c, { at: 0, attack: 0.2, decay: 3, gain: 0.8, filter: { type: 'hp', from: 3200 } });
      crackle(c, { at: 1, dur: 90, density: 1200, decay: 35, gain: 0.55, hp: 2000 });
      tone(c, { at: 0, from: 140, to: 110, sweep: 40, wave: 'square', attack: 1, decay: 35, gain: 0.18, lp: 1200 });
    },
  },
  // A slug punching through: a hard punch, the deepest thud, plate crunching and tearing, debris rattling out.
  'impact-railgun': {
    ms: 400,
    play: (c) => {
      nwave(c, 0, 1.2, 0.7);
      sub(c, { at: 0, from: 95, to: 38, glide: 50, attack: 0.5, decay: 130, drive: 3, gain: 0.7 });
      noise(c, { at: 0, attack: 0.5, decay: 55, gain: 1.1, filter: { type: 'bp', from: 1600, to: 450, q: 0.9, sweep: 40 } });
      crackle(c, { at: 8, dur: 260, density: 500, decay: 110, gain: 0.7, hp: 900 });
      modes(c, { at: 0, base: 310, ratios: [1, 1.41, 2.63, 3.77], decays: [120, 90, 60, 40], gains: [1, 0.7, 0.5, 0.3], gain: 0.4 });
    },
  },
  'impact-railgun-light': {
    ms: 200,
    play: (c) => {
      nwave(c, 0, 1, 0.5);
      sub(c, { at: 0, from: 110, to: 50, glide: 30, attack: 0.5, decay: 60, drive: 2.4, gain: 0.45 });
      noise(c, { at: 0, attack: 0.5, decay: 28, gain: 0.6, filter: { type: 'bp', from: 1800, to: 600, q: 0.9, sweep: 25 } });
      crackle(c, { at: 6, dur: 120, density: 400, decay: 50, gain: 0.6, hp: 1100 });
    },
  },
  // A missile's warhead on the hull: a low boom with debris, the plate ringing under it.
  'impact-missile': {
    ms: 440,
    play: (c) => {
      sub(c, { at: 0, from: 64, to: 30, glide: 60, attack: 2, decay: 190, drive: 2.8, gain: 0.7 });
      noise(c, { at: 0, attack: 2, decay: 160, gain: 0.75, brown: true, filter: { type: 'lp', from: 1000, to: 200, sweep: 100 } });
      crackle(c, { at: 10, dur: 300, density: 350, decay: 120, gain: 0.7, hp: 1200 });
      modes(c, { at: 0, base: 420, ratios: HULL_RATIOS, decays: [110, 80, 50, 30], gains: [1, 0.6, 0.4, 0.25], gain: 0.25 });
    },
  },
  'impact-missile-light': {
    ms: 240,
    play: (c) => {
      sub(c, { at: 0, from: 80, to: 40, glide: 40, attack: 2, decay: 90, drive: 2.4, gain: 0.5 });
      noise(c, { at: 0, attack: 2, decay: 70, gain: 0.6, brown: true, filter: { type: 'lp', from: 1200, to: 300, sweep: 60 } });
      crackle(c, { at: 8, dur: 140, density: 300, decay: 60, gain: 0.6, hp: 1400 });
    },
  },
  // Plasma searing into plate: a falling seared band, a long hiss and a sizzle.
  'impact-plasma': {
    ms: 320,
    play: (c) => {
      noise(c, { at: 0, attack: 4, decay: 130, gain: 0.6, filter: { type: 'bp', from: 2600, to: 800, q: 0.7, sweep: 90 } });
      noise(c, { at: 0, attack: 6, decay: 170, gain: 0.4, filter: { type: 'hp', from: 3800 }, am: { rate: 60, depth: 0.35 } });
      sub(c, { at: 0, from: 90, to: 50, glide: 30, attack: 4, decay: 60, drive: 1.8, gain: 0.5 });
      tone(c, { at: 0, from: 220, to: 140, sweep: 60, wave: 'saw', attack: 3, decay: 80, gain: 0.2, lp: 1500 });
    },
  },
  'impact-plasma-light': {
    ms: 150,
    play: (c) => {
      noise(c, { at: 0, attack: 3, decay: 55, gain: 0.6, filter: { type: 'bp', from: 2800, to: 1000, q: 0.7, sweep: 45 } });
      noise(c, { at: 0, attack: 4, decay: 70, gain: 0.35, filter: { type: 'hp', from: 4000 }, am: { rate: 60, depth: 0.35 } });
    },
  },
};

const OTHER: Readonly<Record<Exclude<WeaponVoice, FireVoice | ImpactVoice | VolleyVoice>, Recipe>> = {
  // Under a big hit: a sub drop, a crunch of plate and a long scatter of debris.
  'impact-crunch': {
    ms: 480,
    play: (c) => {
      sub(c, { at: 0, from: 72, to: 30, glide: 90, attack: 1, decay: 220, drive: 3.2, gain: 1 });
      noise(c, { at: 0, attack: 0.5, decay: 70, gain: 0.7, filter: { type: 'bp', from: 900, to: 250, q: 0.8, sweep: 60 } });
      crackle(c, { at: 5, dur: 380, density: 320, decay: 150, gain: 0.5, hp: 700 });
      modes(c, { at: 0, base: 180, ratios: [1, 1.37, 2.21, 3.3], decays: [160, 120, 80, 50], gains: [1, 0.7, 0.5, 0.3], gain: 0.35 });
    },
  },
  // A hostile's bare hull struck: plate ringing, a short clank.
  'hull-clank': {
    ms: 280,
    play: (c) => {
      modes(c, { at: 0, base: 380, ratios: [1, 1.73, 2.95, 4.4, 6.1], decays: [110, 80, 55, 35, 20], gains: [1, 0.7, 0.5, 0.35, 0.2], gain: 0.6 });
      noise(c, { at: 0, attack: 0.3, decay: 9, gain: 0.5, filter: { type: 'bp', from: 1700, q: 1.5 } });
      sub(c, { at: 0, from: 130, to: 75, glide: 15, attack: 1, decay: 30, drive: 1.6, gain: 0.35 });
    },
  },
  // A ship beaten low: its frame groaning, a slow bending moan and a stressed whistle in the metal.
  'hull-groan': {
    ms: 780,
    play: (c) => {
      tone(c, { at: 0, from: 74, to: 52, sweep: 400, wave: 'saw', attack: 90, decay: 300, gain: 0.4, lp: 650, vib: { rate: 5.5, depth: 0.035 } });
      tone(c, { at: 30, from: 111, to: 80, sweep: 450, wave: 'tri', attack: 120, decay: 280, gain: 0.25, lp: 900, vib: { rate: 7, depth: 0.05 } });
      noise(c, { at: 40, attack: 100, decay: 280, gain: 0.3, filter: { type: 'bp', from: 520, to: 380, q: 6, sweep: 400 } });
      crackle(c, { at: 60, dur: 600, density: 70, decay: 300, gain: 0.4, hp: 400 });
    },
  },
  // Your hull hit by a round: a heavy thud through the frame, the plate's clang and the cockpit rattling.
  'incoming-kinetic': {
    ms: 440,
    play: (c) => {
      sub(c, { at: 0, from: 82, to: 38, glide: 40, attack: 1, decay: 140, drive: 2.6, gain: 1 });
      modes(c, { at: 0, base: 260, ratios: [1, 2.4, 3.9, 5.6], decays: [120, 80, 50, 30], gains: [1, 0.6, 0.4, 0.25], gain: 0.75 });
      noise(c, { at: 0, attack: 0.3, decay: 18, gain: 0.5, filter: { type: 'bp', from: 1400, q: 1.2 } });
      crackle(c, { at: 12, dur: 260, density: 260, decay: 110, gain: 0.6, hp: 1500 });
    },
  },
  // Your hull burned by a beam: a thump, a sizzle and the burn.
  'incoming-energy': {
    ms: 420,
    play: (c) => {
      sub(c, { at: 0, from: 72, to: 40, glide: 40, attack: 2, decay: 110, drive: 2.2, gain: 0.9 });
      noise(c, { at: 0, attack: 2, decay: 160, gain: 0.5, filter: { type: 'hp', from: 2400 }, am: { rate: 45, depth: 0.5 } });
      noise(c, { at: 0, attack: 3, decay: 120, gain: 0.45, filter: { type: 'bp', from: 900, q: 1 } });
      tone(c, { at: 0, from: 1400, to: 500, sweep: 60, wave: 'sine', attack: 1, decay: 70, gain: 0.2 });
    },
  },
  // A warhead on your hull: the lowest boom and a scatter of debris.
  'incoming-blast': {
    ms: 540,
    play: (c) => {
      sub(c, { at: 0, from: 58, to: 28, glide: 70, attack: 2, decay: 230, drive: 3, gain: 1 });
      noise(c, { at: 0, attack: 2, decay: 210, gain: 0.7, brown: true, filter: { type: 'lp', from: 800, to: 150, sweep: 120 } });
      crackle(c, { at: 6, dur: 400, density: 300, decay: 160, gain: 0.4, hp: 1000 });
    },
  },
  // A big hit on you, whatever made it: the deepest drop, the frame straining and everything loose rattling.
  'incoming-heavy': {
    ms: 700,
    play: (c) => {
      sub(c, { at: 0, from: 50, to: 26, glide: 100, attack: 1, decay: 300, drive: 3.2, gain: 1 });
      noise(c, { at: 0, attack: 2, decay: 260, gain: 0.6, brown: true, filter: { type: 'lp', from: 320 } });
      modes(c, { at: 0, base: 140, ratios: [1, 1.47, 2.31, 3.4], decays: [260, 200, 140, 90], gains: [1, 0.7, 0.5, 0.3], gain: 0.4 });
      crackle(c, { at: 20, dur: 500, density: 220, decay: 200, gain: 0.35, hp: 1300 });
    },
  },
};

/**
 * A charged volley's release (M7-COMBAT-POLISH; it played the railgun's or the autocannon's shot cue for every gun): the
 * gun's own fire voice, played a little lower and fuller (as a Heavy-Duty edition plays), with a heavier tail: a
 * second, deeper sub drop that rolls on, a falling rumble of low noise and, for the guns that fire rounds, the hull
 * ringing low. A pulse laser's hard cut is left off so the tail can sound. Still under MAX_VOICE_MS.
 */
const VOLLEY_TAIL_MS = 320;
const RINGS: Readonly<Record<WeaponFamily, boolean>> = { autocannon: true, pulse: false, ion: false, railgun: true, missile: true, plasma: false };

function volleyRecipe(family: WeaponFamily): Recipe {
  const fire = FIRE[family];
  return {
    ms: Math.min(MAX_VOICE_MS, fire.ms + VOLLEY_TAIL_MS),
    ...(fire.saturate !== undefined ? { saturate: fire.saturate } : {}),
    play: (c) => {
      fire.play({ ...c, pitch: c.pitch * EDITION_TONE.heavy.pitch, weight: c.weight * EDITION_TONE.heavy.weight, bright: c.bright * 0.9 });
      // The second drop lands after the shot's own peak (so it adds weight instead of only loudness), then rolls on.
      sub(c, { at: 70, from: 62, to: 30, glide: 120, attack: 12, decay: 250, drive: 2.6, gain: 0.75 });
      noise(c, { at: 30, attack: 20, decay: 270, gain: 0.55, brown: true, filter: { type: 'lp', from: 650, to: 100, sweep: 220 } });
      if (RINGS[family]) modes(c, { at: 10, base: 210, ratios: HULL_RATIOS, decays: [260, 170, 110, 70], gains: [1, 0.55, 0.35, 0.2], gain: 0.35 });
    },
  };
}

const VOLLEY: Readonly<Record<VolleyVoice, Recipe>> = Object.fromEntries(WEAPON_FAMILIES.map((f) => [volleyVoice(f), volleyRecipe(f)])) as Record<VolleyVoice, Recipe>;

const EDITION_SUFFIX = /-(heavy|precision|efficient)$/;

/** A voice's recipe and the edition it plays in (impacts and the rest always play standard). */
function recipeOf(voice: WeaponVoice): { recipe: Recipe; edition: Edition } {
  if (voice.startsWith('fire-')) {
    const m = EDITION_SUFFIX.exec(voice);
    const edition: Edition = m ? (m[1] as Edition) : 'standard';
    const family = voice.slice('fire-'.length).replace(EDITION_SUFFIX, '') as WeaponFamily;
    return { recipe: FIRE[family], edition };
  }
  if (voice in IMPACT) return { recipe: IMPACT[voice as ImpactVoice], edition: 'standard' };
  if (voice in VOLLEY) return { recipe: VOLLEY[voice as VolleyVoice], edition: 'standard' };
  return { recipe: OTHER[voice as keyof typeof OTHER], edition: 'standard' };
}

/** A voice's length (ms), before jitter: the edition stretches or tightens it. */
export function voiceMs(voice: WeaponVoice): number {
  const { recipe, edition } = recipeOf(voice);
  return Math.min(MAX_VOICE_MS, Math.round(recipe.ms * Math.max(1, EDITION_TONE[edition].length)));
}

export function isWeaponVoice(name: string): name is WeaponVoice {
  return (WEAPON_VOICES as readonly string[]).includes(name);
}

/**
 * Render one play of a voice: mono samples at `rate`, peak-normalised to `peak`. Deterministic for a seed (the jitter
 * and every noise come from it).
 */
export function renderWeaponVoice(voice: WeaponVoice, rate: number, seed: number, peak = 0.95): Float32Array<ArrayBuffer> {
  const { recipe, edition } = recipeOf(voice);
  const tone = EDITION_TONE[edition];
  const rng = new SeededRandom(seed);
  const j = (share: number): number => 1 + (rng.nextFloat() * 2 - 1) * share;
  const pitch = tone.pitch * j(VOICE_JITTER.pitch);
  const len = tone.length * j(VOICE_JITTER.length);
  const bright = tone.bright * j(VOICE_JITTER.bright);
  const length = Math.ceil((voiceMs(voice) / 1000) * rate);
  const out = new Float32Array(length);
  recipe.play({ out, rate, rng, pitch, bright, weight: tone.weight, len });
  if (recipe.saturate !== undefined && recipe.saturate > 1) {
    let m = 0;
    for (const v of out) m = Math.max(m, Math.abs(v));
    const drive = recipe.saturate / Math.max(1e-9, m);
    for (let i = 0; i < length; i++) out[i] = Math.tanh(out[i]! * drive);
  }
  if (recipe.cut !== undefined) {
    const from = Math.round(((recipe.cut * len) / 1000) * rate);
    const fade = Math.ceil(0.006 * rate);
    for (let i = Math.max(0, from); i < length; i++) out[i] = out[i]! * Math.max(0, 1 - (i - from) / fade);
  }
  const fade = Math.min(length, Math.ceil(0.015 * rate));
  for (let i = 0; i < fade; i++) out[length - 1 - i] = out[length - 1 - i]! * (i / fade);
  let max = 0;
  for (const v of out) max = Math.max(max, Math.abs(v));
  if (max > 0) for (let i = 0; i < length; i++) out[i] = (out[i]! / max) * peak;
  return out;
}
