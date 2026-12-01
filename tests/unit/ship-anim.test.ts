import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildArt } from '../../tools/art/lib/build.ts';
import { animFileSchema } from '../../tools/art/lib/anim-schema.ts';
import { validateRecipe } from '../../tools/art/lib/sprite-recipe.ts';
import { crop, familyOf, planPoses, renderPose, resolveParts } from '../../tools/art/lib/ship-anim.ts';
import type { AssetRegistry, RegistryAnim } from '../../src/render/asset-registry.ts';
import { choosePose, lampOn, recoilOffset, REST_ANIM, SHIP_ANIM, shiftAt, stepAnim, type AnimInput, type AnimMemory } from '../../src/render/ship-anim.ts';

/** Ship part animation (M6-SHIP-ANIM-01): pose frames compiled from the recipes, and the render-only rules that pick them. */

const build = buildArt();
const registry = build.json.get('registry.json') as AssetRegistry;
const poseAtlas = build.json.get('poses.json') as { frames: Record<string, unknown> };
const animFile = animFileSchema.parse(JSON.parse(readFileSync(new URL('../../art/recipes/ship-anim.json', import.meta.url), 'utf8')));

const idle: AnimInput = { throttle: 0, braking: false, dock: 0, hitFrom: null, stage: 0, dead: false, dtMs: 16, seed: 7, reducedMotion: false };
const run = (m: AnimMemory, input: Partial<AnimInput>, ms: number): AnimMemory => {
  let out = m;
  for (let t = 0; t < ms; t += 16) out = stepAnim(out, { ...idle, ...input });
  return out;
};

describe('ship pose frames (compiler)', () => {
  it('builds without errors and every pose frame is in the pose atlas and the hash list', () => {
    expect(build.errors).toEqual([]);
    for (const meta of Object.values(registry.sprites)) {
      for (const pose of Object.values(meta.anim?.poses ?? {})) {
        expect(poseAtlas.frames[pose.frame], pose.frame).toBeDefined();
        expect(build.hashes[pose.frame], pose.frame).toBeDefined();
      }
    }
    expect(build.hashes['atlas.poses']).toBeDefined();
  });

  it('gives every hull and ship composite a family set, a lamp and at least one moving pose', () => {
    const ships = Object.entries(registry.sprites).filter(([, m]) => m.engine);
    expect(ships.length).toBeGreaterThanOrEqual(44);
    const families = new Set<string>();
    for (const [id, m] of ships) {
      expect(m.anim, id).toBeDefined();
      families.add(m.anim!.family);
      // Meridian hulls are one piece by design (ship-anim.json): only the lamp and the knock-back.
      if (m.anim!.family !== 'meridian-legacy') expect(Object.keys(m.anim!.poses).length, id).toBeGreaterThan(0);
      expect(m.anim!.recoil, id).toBeGreaterThan(0);
      expect(m.anim!.lamp.points.length, id).toBeGreaterThan(0);
      for (const list of [m.anim!.thrust, m.anim!.brake, m.anim!.dock]) for (const p of list) expect(p === 'rest' || p in m.anim!.poses, `${id} ${p}`).toBe(true);
    }
    expect(families.size).toBe(16);
  });

  it('pushes the Kestrel thruster arms back one then two pixels under thrust, with its engine kits', () => {
    const anim = registry.sprites['ship.kestrel.base']!.anim!;
    expect(anim.bespoke).toBe(true);
    expect(anim.thrust).toEqual(['thrust-1', 'thrust-2']);
    const arm = (pose: string): readonly number[] | undefined => anim.poses[pose]!.shifts.find((r) => r[0] === -20);
    expect(arm('thrust-1')?.slice(4)).toEqual([0, 1]);
    expect(arm('thrust-2')?.slice(4)).toEqual([0, 2]);
    // The engine kit mounted on the arm (engine-left at -16, 15) rides with it.
    expect(shiftAt(anim.poses['thrust-2'], -16, 15)).toEqual({ dx: 0, dy: 2 });
    expect(shiftAt(anim.poses['thrust-2'], 16, 15)).toEqual({ dx: 0, dy: 2 });
    // The cockpit does not move.
    expect(shiftAt(anim.poses['thrust-2'], 0, -9)).toEqual({ dx: 0, dy: 0 });
    // Docking retracts the tool forks under the core and only the port arm hangs loose.
    expect(anim.dock.length).toBe(2);
    expect(anim.poses['loose']!.shifts).toHaveLength(1);
  });

  it('gives the signature ships bespoke motion: Needle nacelles, Manta wings and tail, Lantern dish', () => {
    for (const id of ['hull.vela.needle', 'hull.pelagi.manta', 'hull.vela.lantern']) expect(registry.sprites[id]!.anim!.bespoke, id).toBe(true);
    expect(registry.sprites['hull.pelagi.manta']!.anim!.idle).not.toBeNull();
    expect(registry.sprites['hull.vela.lantern']!.anim!.idle!.poses.length).toBe(4);
    expect(registry.sprites['hull.union.mule']!.anim!.bespoke).toBe(false);
  });

  it('moves parts by whole pixels only: a pose with no travel is the rest frame, pixel for pixel', () => {
    const hull = build.recipes.get('hull.union.kestrel')!;
    const { family } = familyOf(hull, animFile);
    const parts = resolveParts(hull, family);
    const loadout = { id: 'ship.kestrel.base', hull: hull.id, description: 'x', mounts: [{ anchor: 'engine-left', kit: 'kit.union.thruster-s' }, { anchor: 'engine-right', kit: 'kit.union.thruster-s' }, { anchor: 'tool-left', kit: 'kit.union.cutter-laser' }] };
    const still = renderPose(hull, loadout, build.recipes, build.palette, parts, new Map());
    const base = build.sprites.get('ship.kestrel.base')!;
    expect(still.raster.hash()).toBe(crop(base.raster).raster.hash());
    expect(still.shifts).toEqual([]);
    // Every plan step is an integer travel.
    for (const step of planPoses(parts)) for (const [dx, dy] of step.offsets.values()) expect(Number.isInteger(dx) && Number.isInteger(dy)).toBe(true);
  });

  it('is deterministic and leaves every base sprite hash as it was', () => {
    const again = buildArt();
    expect(again.hashes).toEqual(build.hashes);
    const expected = JSON.parse(readFileSync(new URL('../../art/recipes/expected-hashes.json', import.meta.url), 'utf8')) as Record<string, string>;
    for (const [id, hash] of Object.entries(build.hashes)) if (!id.includes('@') && id !== 'atlas.poses') expect(hash, id).toBe(expected[id]);
  }, 60_000);

  it('rejects a part rectangle outside the grid', () => {
    const hull = build.recipes.get('hull.union.kestrel')!;
    const bad = { ...hull, anim: { note: 'x', parts: [{ id: 'arm', rect: [30, 18, 20, 24] as [number, number, number, number], thrust: [0, 1] as [number, number] }] } };
    const errors = validateRecipe(bad, build.palette);
    expect(errors.some((e) => e.includes('runs outside the grid'))).toBe(true);
  });
});

describe('part animation rules (render only)', () => {
  const kestrel = (): RegistryAnim => registry.sprites['ship.kestrel.base']!.anim!;

  it('pushes back under thrust, then eases back to rest after the stick is released', () => {
    let m = run(REST_ANIM, { throttle: 1 }, 400);
    expect(choosePose(kestrel(), m, 0, false, false)).toBe('thrust-2');
    m = run(m, { throttle: 0 }, 160);
    expect(choosePose(kestrel(), m, 0, false, false)).toBe('thrust-1');
    m = run(m, { throttle: 0 }, 400);
    expect(choosePose(kestrel(), m, 0, false, false)).toBe('rest');
  });

  it('brakes over thrust, docks over braking, and a hit jolts over everything', () => {
    const m = run(REST_ANIM, { throttle: 1, braking: true }, 300);
    expect(choosePose(kestrel(), m, 0, false, false)).toBe('brake-1');
    const docked = run(m, { dock: 1 }, 600);
    expect(choosePose(kestrel(), docked, 0, false, false)).toBe('dock-2');
    const hit = stepAnim(docked, { ...idle, dock: 1, hitFrom: 0 });
    expect(choosePose(kestrel(), hit, 0, false, false)).toBe('hit');
    // Knocked away from a shot from the east: one pixel west, gone after the recoil.
    expect(recoilOffset(hit, 1)).toEqual({ x: -1, y: 0 });
    expect(recoilOffset(run(hit, { dock: 1 }, SHIP_ANIM.recoilMs + 40), 1)).toEqual({ x: 0, y: 0 });
  });

  it('rattles a loose part only below 30% hull', () => {
    const calm = run(REST_ANIM, { stage: 1 }, 5000);
    expect(calm.rattles).toBe(0);
    const hurt = run(REST_ANIM, { stage: 2 }, 5000);
    expect(hurt.rattles).toBeGreaterThan(0);
  });

  it('with Reduce motion: snaps, no recoil, no jolt, no rattle, no idle cycle, a steady lamp', () => {
    const rm = { reducedMotion: true };
    const m = stepAnim(REST_ANIM, { ...idle, ...rm, throttle: 1 });
    expect(m.thrust).toBe(1);
    const hit = stepAnim(m, { ...idle, ...rm, hitFrom: 1 });
    expect(hit.hitAge).toBeNull();
    expect(recoilOffset(hit, 1)).toEqual({ x: 0, y: 0 });
    expect(run(REST_ANIM, { ...rm, stage: 2 }, 6000).rattles).toBe(0);
    const lantern = registry.sprites['hull.vela.lantern']!.anim!;
    for (const t of [0, 1100, 2200, 3300]) expect(choosePose(lantern, REST_ANIM, t, true, false)).toBe('rest');
    expect(new Set([0, 1100, 2200, 3300].map((t) => choosePose(lantern, REST_ANIM, t, false, false))).size).toBeGreaterThan(1);
    for (const t of [0, 300, 700, 1500]) expect(lampOn('beacon', 1600, 3, t, true)).toBe(true);
  });

  it('blinks lamps in each rhythm and never lights a "none" lamp', () => {
    const lit = (blink: Parameters<typeof lampOn>[0]): number => Array.from({ length: 100 }, (_, i) => lampOn(blink, 1000, 0, i * 10, false)).filter(Boolean).length;
    expect(lit('none')).toBe(0);
    expect(lit('steady')).toBe(100);
    expect(lit('beacon')).toBeLessThan(lit('pulse'));
    expect(lit('double')).toBeGreaterThan(lit('beacon'));
  });

  it('does not touch anything it is given', () => {
    const before = JSON.stringify(REST_ANIM);
    stepAnim(REST_ANIM, { ...idle, throttle: 1, hitFrom: 2, stage: 2 });
    expect(JSON.stringify(REST_ANIM)).toBe(before);
    expect(stepAnim(REST_ANIM, { ...idle, dtMs: -5 })).toEqual(stepAnim(REST_ANIM, { ...idle, dtMs: 0 }));
  });
});
