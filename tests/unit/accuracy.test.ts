import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { beamDamage, crossingSpeed, evasionPermille, gunSeed, hitChancePermille, hitDamage, missPass, referencePermille, shotChance, shotRoll, type MissPass } from '../../src/domain/accuracy.ts';
import { HOSTILE_GUN_BEAT } from '../../src/domain/arcs.ts';
import type { WeaponDef } from '../../src/domain/content-types.ts';
import { shotDamage } from '../../src/domain/damage.ts';
import { missKey, missLift, missLine } from '../../src/render/weapon-fx.ts';
import { rawContent } from '../integration/helpers.ts';

/**
 * Misses and accuracy (M6-COMBAT-04; owner, 2026-12-05: "a certain percentage of chance … based on the gun or the gun
 * part, so that it shoots and it misses"; "enemies should be at least 75% accurate. Bosses maybe 80").
 */
const content = bundledContent();
const rules = content.combat;
const gun = (id: string): WeaponDef => content.modules.get(id)!.effects.weapon!;
const AC = 'module.weapon.autocannon-mk1';
const PL = 'module.weapon.pulse-laser-mk1';
const ION = 'module.weapon.ion-cannon-mk1';
const RAIL = 'module.weapon.railgun-mk1';
const LANCE = 'module.weapon.plasma-lance-mk1';
const RNG = [645636951, 2443783221, 785638942, 13] as const;

describe('every gun has an accuracy (content)', () => {
  it('player guns differ by type; a missile rack homes and is never rolled', () => {
    expect([AC, PL, ION, RAIL, LANCE].map((m) => gun(m).accuracyPermille)).toEqual([800, 880, 850, 920, 900]);
    expect(gun('module.weapon.missile-rack-mk1').accuracyPermille).toBe(1000);
  });

  it('hostiles are 75% accurate, bosses (and every boss phase) 80%', () => {
    for (const e of content.enemies.values()) {
      const guns = [e.weapon, ...(e.boss?.phases.map((p) => p.weapon) ?? [])].filter((w) => w.missile === null);
      for (const w of guns) expect(w.accuracyPermille, e.id).toBe(e.boss !== null ? 800 : 750);
    }
  });

  it('the loader refuses a gun without an accuracy, a missile with one, and one outside the floor and ceiling', () => {
    const variant = (edit: (raw: Record<string, { [k: string]: unknown }>) => void): (() => unknown) => () => {
      const raw = rawContent() as unknown as Record<string, { [k: string]: unknown }>;
      edit(raw);
      return loadContent(raw as never);
    };
    const mod = (raw: Record<string, { [k: string]: unknown }>, id: string): Record<string, unknown> => ((raw['modules']!['modules'] as Record<string, unknown>[]).find((m) => m['id'] === id)!['effects'] as Record<string, Record<string, unknown>>)['weapon']!;
    const enemy = (raw: Record<string, { [k: string]: unknown }>, id: string): Record<string, unknown> => (raw['enemies']!['enemies'] as Record<string, unknown>[]).find((m) => m['id'] === id)!['weapon'] as Record<string, unknown>;
    expect(variant(() => {})).not.toThrow();
    expect(variant((r) => { delete mod(r, AC)['accuracyPermille']; })).toThrow(/every gun states its accuracy/);
    expect(variant((r) => { mod(r, 'module.weapon.missile-rack-mk1')['accuracyPermille'] = 900; })).toThrow(/a missile rack homes and has no accuracy/);
    expect(variant((r) => { enemy(r, 'enemy.red-wake.skirmisher')['accuracyPermille'] = 200; })).toThrow(/enemy\.red-wake\.skirmisher: accuracy 200 outside 250-950/);
    expect(variant((r) => { mod(r, RAIL)['accuracyPermille'] = 990; })).toThrow(/accuracy 990 outside/);
    expect(variant((r) => { (r['combat']!['accuracy'] as Record<string, number>)['floorPermille'] = 990; })).toThrow(/floor at most the ceiling/);
    expect(variant((r) => { mod(r, AC)['accuracyPermille'] = Number.NaN; })).toThrow();
  });
});

describe('evasion and the hit chance', () => {
  it('crossing speed: only the target’s own speed across the line of fire counts', () => {
    expect(crossingSpeed({ x: 0, y: 0 }, { x: 100, y: 0, vx: 50, vy: 0 })).toBe(0);
    expect(crossingSpeed({ x: 0, y: 0 }, { x: 100, y: 0, vx: 0, vy: -80 })).toBe(80);
    expect(crossingSpeed({ x: 0, y: 0 }, { x: 0, y: 0, vx: 3, vy: 4 })).toBe(5);
    expect(crossingSpeed({ x: 0, y: 0 }, { x: 100, y: 0, vx: Number.NaN, vy: Number.POSITIVE_INFINITY })).toBe(0);
  });

  it('nothing for a target holding course; more for small, quick, far targets and slow-tracking guns; never past 1000', () => {
    const ac = gun(AC);
    expect(evasionPermille(rules, 15, 0, 100, ac)).toBe(0);
    const small = evasionPermille(rules, 10, 160, 100, ac);
    const large = evasionPermille(rules, 40, 160, 100, ac);
    expect(small).toBeGreaterThan(large);
    expect(evasionPermille(rules, 10, 80, 100, ac)).toBeLessThan(small);
    // Past full crossing speed it stops growing.
    expect(evasionPermille(rules, 10, 999, 100, ac)).toBe(evasionPermille(rules, 10, 160, 100, ac));
    expect(evasionPermille(rules, 10, 160, ac.range, ac)).toBeGreaterThan(evasionPermille(rules, 10, 160, 10, ac));
    expect(evasionPermille(rules, 10, 160, 100, gun(RAIL))).toBeGreaterThan(evasionPermille(rules, 10, 160, 100, { ...gun(RAIL), trackingPermille: 1000 }));
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, -5]) {
      expect(Number.isFinite(evasionPermille(rules, bad, bad, bad, ac))).toBe(true);
      expect(evasionPermille(rules, bad, bad, bad, ac)).toBeLessThanOrEqual(1000);
    }
  });

  it('the chance is the accuracy less the evasion’s share, inside the floor and ceiling', () => {
    const a = rules.accuracy;
    expect(hitChancePermille(a, 800, 0)).toBe(800);
    expect(hitChancePermille(a, 800, 250)).toBe(600);
    expect(hitChancePermille(a, 800, 1000)).toBe(a.floorPermille);
    expect(hitChancePermille(a, 1000, 0)).toBe(a.ceilingPermille);
    expect(hitChancePermille(a, 800, Number.NaN)).toBe(800);
    // The phase screen is not here: the combat step makes it a chance of 0 (every shot misses).
    expect(shotChance(rules, gun(AC), { x: 0, y: 0 }, { x: 120, y: 0, vx: 0, vy: 0, radius: 14 })).toBe(800);
  });
});

describe('rolls: decided when fired, from the seed, the shooter, the gun and the shot', () => {
  it('are stateless and repeatable, and differ by shooter and gun', () => {
    const seed = gunSeed(RNG, 'player', 'weapon-1');
    expect(gunSeed(RNG, 'player', 'weapon-1')).toBe(seed);
    expect(gunSeed(RNG, 'player', 'weapon-2')).not.toBe(seed);
    expect(gunSeed(RNG, 'enemy.instance.1', 'weapon-1')).not.toBe(seed);
    expect(gunSeed([1, 2, 3, 4], 'player', 'weapon-1')).not.toBe(seed);
    const rolls = Array.from({ length: 50 }, (_, i) => shotRoll(seed, i));
    expect(Array.from({ length: 50 }, (_, i) => shotRoll(seed, i))).toEqual(rolls);
    expect(rolls.every((r) => Number.isInteger(r) && r >= 0 && r <= 999)).toBe(true);
    expect(shotRoll(seed, Number.NaN)).toBe(shotRoll(seed, 0));
  });

  it('long-run rates equal the chance without streaks: at 75% a gun never misses twice running', () => {
    for (const shooter of ['player', 'enemy.instance.1', 'enemy.instance.77']) {
      const seed = gunSeed(RNG, shooter, '0');
      let hits = 0;
      let run = 0;
      let worst = 0;
      for (let i = 0; i < 10_000; i++) {
        const hit = shotRoll(seed, i) < 750;
        hits += hit ? 1 : 0;
        run = hit ? 0 : run + 1;
        worst = Math.max(worst, run);
      }
      expect(Math.abs(hits / 10_000 - 0.75)).toBeLessThan(0.005);
      expect(worst).toBe(1);
    }
  });

  it('a miss passes beside the hull most of the time, over or under it about one time in four', () => {
    const seed = gunSeed(RNG, 'enemy.instance.3', '0');
    const count: Record<MissPass, number> = { left: 0, right: 0, over: 0, under: 0 };
    for (let i = 0; i < 8000; i++) count[missPass(seed, i)]++;
    expect(count.left / 8000).toBeCloseTo(3 / 8, 1);
    expect(count.right / 8000).toBeCloseTo(3 / 8, 1);
    expect(count.over / 8000).toBeCloseTo(1 / 8, 1);
    expect(count.under / 8000).toBeCloseTo(1 / 8, 1);
    expect(missPass(seed, 17)).toBe(missPass(seed, 17));
  });
});

describe('hit rates over many seeded shots, per gun and target', () => {
  // Each player gun at each raider: holding course, and crossing at its top speed at two-thirds of the gun's reach.
  const raiders = ['enemy.scavenger.gnat', 'enemy.red-wake.skirmisher', 'enemy.red-wake.runner', 'enemy.helix.patrol-corvette', 'enemy.red-wake.crownbreaker'];
  for (const m of [AC, PL, ION, RAIL]) {
    for (const r of raiders) {
      it(`${m.split('.').pop()} at ${r.split('.').pop()}`, () => {
        const w = gun(m);
        const def = content.enemies.get(r)!;
        for (const crossing of [0, def.speed]) {
          const target = { x: (w.range * 2) / 3, y: 0, vx: 0, vy: crossing, radius: def.collisionRadius };
          const chance = shotChance(rules, w, { x: 0, y: 0 }, target);
          let hits = 0;
          const shots = 2000;
          for (let k = 0; k < 4; k++) {
            const seed = gunSeed([k + 1, 7, 11, k * 13], 'player', `weapon-${k + 1}`);
            for (let i = 0; i < shots; i++) hits += shotRoll(seed, i) < chance ? 1 : 0;
          }
          const rate = hits / (4 * shots);
          expect(Math.abs(rate - chance / 1000), `${crossing}`).toBeLessThan(0.01);
          if (crossing === 0) expect(chance).toBe(w.accuracyPermille);
          else expect(chance).toBeLessThan(w.accuracyPermille);
          expect(chance).toBeGreaterThanOrEqual(rules.accuracy.floorPermille);
        }
      });
    }
  }
});

describe('hits keep the guns’ damage per second', () => {
  it('a hostile’s continuous gun fires once a beat: at its accuracy on a ship holding course it lands its dps (within 1%)', () => {
    for (const def of content.enemies.values()) {
      const w = def.weapon;
      if (w.missile !== null) continue;
      const hit = hitDamage(shotDamage({ dps: w.dps, cadenceTicks: HOSTILE_GUN_BEAT }), w.accuracyPermille);
      const perSecond = ((hit * w.accuracyPermille) / 1000) * (30 / HOSTILE_GUN_BEAT);
      expect(Math.abs(perSecond - w.dps * 1000) / (w.dps * 1000), def.id).toBeLessThan(0.01);
    }
  });

  it('your hits make up for the evasion hostiles show circling (playerReferencePermille), so a fight lasts as long as before', () => {
    const ref = rules.accuracy.playerReferencePermille;
    const ac = gun(AC);
    expect(referencePermille(ac.accuracyPermille, ref)).toBe(Math.floor((800 * (1000 - ref)) / 1000));
    const base = shotDamage(ac);
    const hit = hitDamage(base, ac.accuracyPermille, ref);
    // At the reference chance the expected damage is the nominal shot.
    expect(Math.abs((hit * referencePermille(ac.accuracyPermille, ref)) / 1000 - base)).toBeLessThan(2);
    expect(hitDamage(base, 1000)).toBe(base);
    // A beam's tick at its chance: the chance's share over the reference.
    expect(beamDamage(1000, 900, 900, 0)).toBe(1000);
    expect(beamDamage(1000, 900, 450, 0)).toBe(500);
    // The reference evasion is held to 900 at most (never a divide by nothing).
    expect(referencePermille(800, 5000)).toBe(80);
  });
});

describe('a miss drawn passing by (render geometry)', () => {
  it('beside the hull on its side, on past it; a pass over or under crosses near the middle; reduced motion stops 8 px past', () => {
    const left = missLine(0, 0, 100, 0, 'left', 20, false);
    const right = missLine(0, 0, 100, 0, 'right', 20, false);
    expect(Math.sign(left.y1)).toBe(-Math.sign(right.y1));
    expect(left.x1).toBeGreaterThan(150);
    expect(left.passAt).toBeGreaterThan(0.5);
    expect(left.passAt).toBeLessThan(0.7);
    expect(left.layer).toBe('level');
    const over = missLine(0, 0, 100, 0, 'over', 20, false);
    expect(over.layer).toBe('over');
    expect(Math.abs(over.y1)).toBeLessThan(Math.abs(left.y1));
    expect(missLine(0, 0, 100, 0, 'under', 20, false).layer).toBe('under');
    const still = missLine(0, 0, 100, 0, 'left', 20, true);
    expect(Math.hypot(still.x1, still.y1) - Math.hypot(100, 20)).toBeCloseTo(8, 0);
    expect([missLift(0, 0.6, 6), missLift(0.6, 0.6, 6), missLift(1, 0.6, 6)]).toEqual([0, 6, 0]);
    expect(missKey('enemy.instance.2', 0, 90)).toBe('enemy.instance.2:0@90');
  });
});
