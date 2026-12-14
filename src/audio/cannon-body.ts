import { SeededRandom } from '../domain/random.ts';

/**
 * Cannons in space (M6-COMBAT-05; owner: "there's not a deep enough shot sound. It doesn't feel like it's firing cannons
 * in space"). A synthesised low end played with each of your own gun shots, under the recorded sample: a sub thump that
 * drops in pitch (40–90 Hz, driven a little so phone speakers, which cannot play 50 Hz, still hear its harmonics), a
 * short body of low noise, and a mechanical crack on the attack; no long echo, the whole tail inside 300 ms. One recipe
 * per weapon family: the autocannon a punchy thump, the railgun the deepest crack, plasma and pulse a heavier whump.
 *
 * Pure: renders into a plain Float32Array at any sample rate, so the engine plays it (src/platform/audio) and the
 * report tool measures it (tools/audio/cannon-report.ts) from the same numbers. Every shot is a little different: a
 * seeded jitter of pitch, decay, crack brightness and body level (never `Math.random`).
 */

export type CannonFamily = 'autocannon' | 'railgun' | 'plasma' | 'pulse' | 'ion';
export const CANNON_FAMILIES: readonly CannonFamily[] = ['autocannon', 'railgun', 'plasma', 'pulse', 'ion'];

export interface CannonRecipe {
  /** Sub thump: start and end pitch (Hz), how fast it drops (ms), its attack and decay (ms). */
  readonly subFrom: number;
  readonly subTo: number;
  readonly glideMs: number;
  readonly attackMs: number;
  readonly subDecayMs: number;
  /** Soft-clip drive on the sub (1 = clean): odd harmonics so small speakers hear the thump. */
  readonly drive: number;
  /** Low body: noise through a low-pass at `bodyHz`, its decay and level against the sub. */
  readonly bodyHz: number;
  readonly bodyDecayMs: number;
  readonly bodyGain: number;
  /** Mechanical crack: noise through a high-pass at `crackHz`, very short, at `crackGain` against the sub. */
  readonly crackHz: number;
  readonly crackDecayMs: number;
  readonly crackGain: number;
  /** Whole length (ms, at most 300): the last 20 ms fade to silence. */
  readonly tailMs: number;
}

export const CANNON_RECIPES: Readonly<Record<CannonFamily, CannonRecipe>> = {
  // A cannon round: a quick deep punch with a bright mechanical bark.
  autocannon: { subFrom: 88, subTo: 46, glideMs: 35, attackMs: 1.5, subDecayMs: 85, drive: 2.4, bodyHz: 520, bodyDecayMs: 55, bodyGain: 0.55, crackHz: 1900, crackDecayMs: 7, crackGain: 0.65, tailMs: 230 },
  // The deepest crack: the lowest drop, the longest sub, a hard supersonic snap.
  railgun: { subFrom: 72, subTo: 40, glideMs: 70, attackMs: 1, subDecayMs: 130, drive: 2.8, bodyHz: 380, bodyDecayMs: 80, bodyGain: 0.5, crackHz: 2600, crackDecayMs: 14, crackGain: 1, tailMs: 300 },
  // A heavy whump: a softer attack, more low body, hardly any crack.
  plasma: { subFrom: 76, subTo: 42, glideMs: 85, attackMs: 6, subDecayMs: 140, drive: 1.9, bodyHz: 300, bodyDecayMs: 120, bodyGain: 0.8, crackHz: 1200, crackDecayMs: 5, crackGain: 0.22, tailMs: 290 },
  pulse: { subFrom: 90, subTo: 54, glideMs: 50, attackMs: 4, subDecayMs: 85, drive: 2, bodyHz: 360, bodyDecayMs: 75, bodyGain: 0.65, crackHz: 3000, crackDecayMs: 4, crackGain: 0.2, tailMs: 220 },
  ion: { subFrom: 82, subTo: 50, glideMs: 45, attackMs: 2, subDecayMs: 80, drive: 2.1, bodyHz: 600, bodyDecayMs: 50, bodyGain: 0.42, crackHz: 2100, crackDecayMs: 6, crackGain: 0.35, tailMs: 210 },
};

/** The longest a body may ring (owner: no long echo). */
export const MAX_TAIL_MS = 300;

/** How far one shot may stray from the recipe: pitch, decays, crack brightness, body level (each ± this share). */
export const JITTER = { pitch: 0.07, decay: 0.12, crack: 0.2, body: 0.15 } as const;

/** One shot's recipe after its seeded jitter. */
export function jittered(recipe: CannonRecipe, seed: number): CannonRecipe {
  const rng = new SeededRandom(seed);
  const j = (share: number): number => 1 + (rng.nextFloat() * 2 - 1) * share;
  const pitch = j(JITTER.pitch);
  const decay = j(JITTER.decay);
  return {
    ...recipe,
    subFrom: recipe.subFrom * pitch,
    subTo: recipe.subTo * pitch,
    subDecayMs: recipe.subDecayMs * decay,
    bodyDecayMs: recipe.bodyDecayMs * decay,
    crackHz: recipe.crackHz * j(JITTER.crack),
    bodyGain: recipe.bodyGain * j(JITTER.body),
  };
}

/**
 * Render one shot's low end: mono samples at `rate`, peak-normalised to `peak`. Deterministic for a seed: the noise and
 * the jitter come from it.
 */
export function renderCannonBody(family: CannonFamily, rate: number, seed: number, peak = 0.95): Float32Array<ArrayBuffer> {
  const r = jittered(CANNON_RECIPES[family], seed);
  const length = Math.ceil((Math.min(MAX_TAIL_MS, r.tailMs) / 1000) * rate);
  const out = new Float32Array(length);
  const noise = new SeededRandom(seed ^ 0x5eed);
  const lpBody = 1 - Math.exp((-2 * Math.PI * r.bodyHz) / rate);
  const lpCrack = 1 - Math.exp((-2 * Math.PI * r.crackHz) / rate);
  const fadeFrom = length - Math.ceil(0.02 * rate);
  const norm = Math.tanh(r.drive);
  let phase = 0;
  let body = 0;
  let crackLow = 0;
  let max = 0;
  for (let i = 0; i < length; i++) {
    const tMs = (i / rate) * 1000;
    const freq = r.subTo + (r.subFrom - r.subTo) * Math.exp(-tMs / r.glideMs);
    phase += (2 * Math.PI * freq) / rate;
    const attack = 1 - Math.exp(-tMs / Math.max(0.2, r.attackMs / 3));
    const sub = (Math.tanh(r.drive * Math.sin(phase)) / norm) * attack * Math.exp(-tMs / r.subDecayMs);
    const white = noise.nextFloat() * 2 - 1;
    body += lpBody * (white - body);
    crackLow += lpCrack * (white - crackLow);
    const crack = (white - crackLow) * Math.exp(-tMs / r.crackDecayMs);
    let v = sub + body * 2.2 * r.bodyGain * attack * Math.exp(-tMs / r.bodyDecayMs) + crack * r.crackGain;
    if (i >= fadeFrom) v *= Math.max(0, (length - 1 - i) / Math.max(1, length - 1 - fadeFrom));
    out[i] = v;
    max = Math.max(max, Math.abs(v));
  }
  if (max > 0) for (let i = 0; i < length; i++) out[i] = (out[i]! / max) * peak;
  return out;
}

/** Variants rendered per family and cycled shot by shot (each its own seed). */
export const CANNON_VARIANTS = 6;

/** The seed of a family's `n`th variant (stable across runs and builds). */
export function variantSeed(family: CannonFamily, n: number): number {
  return 0xca0 + CANNON_FAMILIES.indexOf(family) * 97 + n * 7919;
}

/**
 * Rapid fire is not a drum roll: the body's level by the time since this cue's last body (ms). Full from 240 ms
 * (about four a second), easing down to half at 120 ms, silent closer than that; the recorded shot always plays.
 */
export function bodyGate(sinceMs: number): number {
  if (!(sinceMs >= 120)) return 0;
  if (sinceMs >= 240) return 1;
  return 0.5 + ((sinceMs - 120) / 120) * 0.5;
}

/** Which variant plays next, of `count`: a seeded walk that never repeats the previous one. */
export function nextVariant(previous: number, shot: number, count = CANNON_VARIANTS): number {
  if (count <= 1) return 0;
  const step = 1 + Math.floor(new SeededRandom(0xb0d7 + shot).nextFloat() * (count - 1));
  return (previous + step) % count;
}
