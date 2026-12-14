import { describe, expect, it } from 'vitest';
import { audioManifest } from '../../src/audio/manifest.ts';
import { fireVoiceCue, weaponCue } from '../../src/audio/routing.ts';
import { bodyGate, CANNON_FAMILIES, CANNON_RECIPES, CANNON_VARIANTS, jittered, JITTER, MAX_TAIL_MS, nextVariant, renderCannonBody, variantSeed } from '../../src/audio/cannon-body.ts';

/**
 * M6-COMBAT-05 (owner: "there's not a deep enough shot sound. It doesn't feel like it's firing cannons in space"): your
 * gun shots carry a synthesised low end, a sub thump, a body and a crack per weapon family, short and seeded.
 */

const RATE = 44100;

/** Share of a signal's energy under ~150 Hz (a one-pole low-pass twice over). */
function lowShare(x: Float32Array): number {
  const a = 1 - Math.exp((-2 * Math.PI * 150) / RATE);
  let l1 = 0, l2 = 0, low = 0, all = 0;
  for (const v of x) {
    l1 += a * (v - l1);
    l2 += a * (l1 - l2);
    low += l2 * l2;
    all += v * v;
  }
  return low / all;
}

describe('cannon bodies (M6-COMBAT-05)', () => {
  it('every family is a deep thump inside 300 ms: a 40–90 Hz sub, short, faded to silence, peak-normalised', () => {
    for (const family of CANNON_FAMILIES) {
      const r = CANNON_RECIPES[family];
      expect(r.subFrom, family).toBeLessThanOrEqual(90);
      expect(r.subTo, family).toBeGreaterThanOrEqual(40);
      expect(r.subFrom, family).toBeGreaterThan(r.subTo);
      expect(r.tailMs, family).toBeLessThanOrEqual(MAX_TAIL_MS);
      for (let n = 0; n < CANNON_VARIANTS; n++) {
        const x = renderCannonBody(family, RATE, variantSeed(family, n));
        expect(x.length / RATE, family).toBeLessThanOrEqual(MAX_TAIL_MS / 1000 + 1e-9);
        expect(Math.max(...x.map(Math.abs))).toBeCloseTo(0.95, 6);
        expect(Math.abs(x[x.length - 1]!)).toBeLessThan(1e-6);
        expect(x.every(Number.isFinite)).toBe(true);
        // Most of its energy is low end.
        expect(lowShare(x), `${family} ${n}`).toBeGreaterThan(0.5);
      }
    }
    // The railgun drops deepest and rings longest; plasma has the softest attack (a whump) and hardly any crack.
    expect(Math.min(...CANNON_FAMILIES.map((f) => CANNON_RECIPES[f].subTo))).toBe(CANNON_RECIPES.railgun.subTo);
    expect(Math.max(...CANNON_FAMILIES.map((f) => CANNON_RECIPES[f].tailMs))).toBe(CANNON_RECIPES.railgun.tailMs);
    expect(Math.max(...CANNON_FAMILIES.map((f) => CANNON_RECIPES[f].attackMs))).toBe(CANNON_RECIPES.plasma.attackMs);
    expect(CANNON_RECIPES.plasma.crackGain).toBeLessThan(CANNON_RECIPES.autocannon.crackGain);
  });

  it('every shot differs a little by its seed, the same seed renders the same shot', () => {
    const a = renderCannonBody('autocannon', RATE, variantSeed('autocannon', 0));
    expect(renderCannonBody('autocannon', RATE, variantSeed('autocannon', 0))).toEqual(a);
    expect(renderCannonBody('autocannon', RATE, variantSeed('autocannon', 1))).not.toEqual(a);
    const seeds = new Set(CANNON_FAMILIES.flatMap((f) => Array.from({ length: CANNON_VARIANTS }, (_, n) => variantSeed(f, n))));
    expect(seeds.size).toBe(CANNON_FAMILIES.length * CANNON_VARIANTS);
    for (let seed = 0; seed < 200; seed++) {
      const j = jittered(CANNON_RECIPES.railgun, seed);
      expect(j.subTo / CANNON_RECIPES.railgun.subTo).toBeGreaterThanOrEqual(1 - JITTER.pitch);
      expect(j.subTo / CANNON_RECIPES.railgun.subTo).toBeLessThanOrEqual(1 + JITTER.pitch);
      expect(j.subDecayMs / CANNON_RECIPES.railgun.subDecayMs).toBeLessThanOrEqual(1 + JITTER.decay);
      expect(j.tailMs).toBe(CANNON_RECIPES.railgun.tailMs);
    }
  });

  it('rapid fire thins the body instead of a drum roll, and never plays one variant twice running', () => {
    expect([0, 60, 119, 120, 180, 240, 1000].map(bodyGate)).toEqual([0, 0, 0, 0.5, 0.75, 1, 1]);
    // Invalid input: a NaN or negative gap plays no body.
    expect(bodyGate(Number.NaN)).toBe(0);
    expect(bodyGate(-5)).toBe(0);
    expect(bodyGate(Number.POSITIVE_INFINITY)).toBe(1);
    let v = 0;
    const seen = new Set<number>();
    for (let shot = 0; shot < 300; shot++) {
      const next = nextVariant(v, shot);
      expect(next).not.toBe(v);
      expect(Number.isInteger(next) && next >= 0 && next < CANNON_VARIANTS).toBe(true);
      seen.add(next);
      v = next;
    }
    expect(seen.size).toBe(CANNON_VARIANTS);
  });

  it('every player gun has its low end in its own fire voice; the recorded shot, hostile and non-gun cues have none', () => {
    // M7-COMBAT-OOMPH folded each family's low end into the gun's fire voice (src/audio/weapon-voice.ts), a cue of its own
    // played with the recorded shot, so a shot has one low end, not two. Before, the shot cue carried the body itself.
    const manifest = audioManifest();
    for (const gun of ['module.weapon.autocannon-mk1', 'module.weapon.pulse-laser-mk1', 'module.weapon.ion-cannon-mk1', 'module.weapon.railgun-mk1', 'module.weapon.plasma-lance-mk1']) {
      expect(manifest.cues.find((c) => c.id === weaponCue(gun).cue)!.body, gun).toBeUndefined();
      const voice = manifest.cues.find((c) => c.id === fireVoiceCue(gun))!;
      expect(voice.body?.family, gun).toMatch(/^fire-/);
      expect(voice.body!.gain).toBeGreaterThan(0);
    }
    // Only the Arc chain (R6) still plays a cannon family: it kept the ion shot it borrowed, body and all, as `spell.arc`.
    const cannon = manifest.cues.filter((c) => c.body && (CANNON_FAMILIES as readonly string[]).includes(c.body.family)).map((c) => c.id);
    expect(cannon).toEqual(['spell.arc']);
    expect(manifest.cues.find((c) => c.id === 'spell.arc')!.body?.family).toBe('ion');
    for (const id of ['combat.enemy-fire', 'combat.missile-launch', 'combat.hull-hit', 'combat.shield-hit', 'combat.explosion']) expect(manifest.cues.find((c) => c.id === id)!.body, id).toBeUndefined();
  });
});
