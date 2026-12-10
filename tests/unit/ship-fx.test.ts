import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildArt } from '../../tools/art/lib/build.ts';
import { enginesFileSchema } from '../../tools/art/lib/engine-profile.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import type { AssetRegistry, RegistrySprite } from '../../src/render/asset-registry.ts';
import {
  boostShape,
  damageStage,
  decodeDamage,
  flicker,
  hullVariant,
  idleCells,
  lightsOut,
  maxPlume,
  plumeCells,
  plumeLength,
  PLUME_PAD,
  REST_DRIVE,
  SHIP_FX,
  stepDrive,
  type DriveFx,
  type DriveInput,
} from '../../src/render/ship-fx.ts';

/** Ship engine and damage looks (M6-SHIP-FX-01): profiles from the art build, plume pixels, boost, brake and damage rules. Render only. */

const build = buildArt();
const registry = build.json.get('registry.json') as AssetRegistry;
const content = bundledContent();
const palette = new Set(Object.values((JSON.parse(readFileSync('art/style/palette.json', 'utf8')) as { ramps: Record<string, string[]> }).ramps).flat());
const engines = enginesFileSchema.parse(JSON.parse(readFileSync('art/recipes/engines.json', 'utf8')));
const shipSprites = Object.entries(registry.sprites).filter(([, s]) => s.hull !== undefined) as [string, RegistrySprite][];

const frame = (over: Partial<DriveInput>): DriveInput => ({ throttle: 0, share: 0, braking: false, dtMs: 1000 / 60, surge: false, reducedMotion: false, ...over });
const run = (fx: DriveFx, over: Partial<DriveInput>, frames: number): DriveFx => {
  let f = fx;
  for (let i = 0; i < frames; i++) f = stepDrive(f, frame(over)).fx;
  return f;
};

describe('engine profiles per hull (M6-SHIP-FX-01)', () => {
  it('compiles without errors', () => {
    expect(build.errors).toEqual([]);
  });

  it('gives every hull and ship composite a profile: nozzles on its exhaust anchors, palette colours, even width, ports near the art', () => {
    expect(shipSprites.length).toBeGreaterThanOrEqual(44);
    for (const [id, s] of shipSprites) {
      const e = s.engine;
      expect(e, id).toBeDefined();
      const exhausts = s.anchors.filter((a) => a.type === 'exhaust');
      expect(e!.nozzles.map((n) => [n.x, n.y]), id).toEqual(exhausts.map((a) => [a.x, a.y]));
      for (const c of [...e!.colours, e!.brake.panel]) expect(palette.has(c), `${id} ${c}`).toBe(true);
      expect(e!.width % 2, id).toBe(0);
      expect(e!.length, id).toBeGreaterThanOrEqual(4);
      expect(e!.brake.ports.length, id).toBeGreaterThan(0);
      for (const p of e!.brake.ports) {
        expect(Math.abs(p.x), `${id} port`).toBeLessThanOrEqual(s.size[0]);
        expect(Math.abs(p.y), `${id} port`).toBeLessThanOrEqual(s.size[1]);
        expect(Math.hypot(p.dx, p.dy), `${id} port direction`).toBeGreaterThan(0.5);
      }
    }
  });

  it('covers every hull the game flies and every hostile ship, by the manufacturer rule unless the recipe overrides it', () => {
    const recipes = build.recipes;
    for (const hull of content.hulls.values()) {
      const s = registry.sprites[hull.sprite];
      expect(s?.engine, hull.id).toBeDefined();
      const recipe = recipes.get(s!.hull!)!;
      const expected = recipe.engine?.style ?? engines.manufacturers[recipe.manufacturer ?? ''] ?? engines.fallback;
      expect(s!.engine!.style, hull.id).toBe(expected);
    }
    for (const def of content.enemies.values()) {
      if (def.creature) continue;
      const s = registry.sprites[def.sprite];
      if (!s?.hull) continue;
      expect(s.engine, def.id).toBeDefined();
    }
  });

  it('differs ship to ship: styles across makers, and no two hull recipes share every engine number', () => {
    const hulls = shipSprites.filter(([id]) => id.startsWith('hull.'));
    expect(new Set(hulls.map(([, s]) => s.engine!.shape)).size).toBeGreaterThanOrEqual(12);
    expect(new Set(hulls.map(([, s]) => s.engine!.style)).size).toBe(16);
    const keys = hulls.map(([, s]) => JSON.stringify([s.engine!.style, s.engine!.length, s.engine!.flickerMs, s.engine!.nozzles, s.engine!.width]));
    expect(new Set(keys).size).toBe(hulls.length);
  });

  it('applies recipe overrides: the Kestrel brakes through four outrigger vents and its centre jet is a trim jet; the Jackal runs mismatched engines', () => {
    const kestrel = registry.sprites['ship.kestrel.base']!.engine!;
    expect(kestrel.brake.ports).toHaveLength(4);
    expect(kestrel.nozzles.map((n) => n.scale)).toEqual([1, 1, 0.6]);
    const jackal = registry.sprites['hull.ragline.jackal']!.engine!;
    expect(jackal.nozzles.map((n) => n.scale)).toEqual([1, 0.7]);
    expect(registry.sprites['hull.helix.bastion']!.engine!.brake.kind).toBe('retro');
  });
});

describe('plume pixels (M6-SHIP-FX-01)', () => {
  it('are hard-pixel cells in the five profile tones, the frame as tall as the plume and centred on the nozzle edge, for every hull', () => {
    for (const [id, s] of shipSprites) {
      const e = s.engine!;
      const max = maxPlume(e);
      for (let len = 1; len <= max; len += Math.max(1, Math.floor(max / 9))) {
        for (const hot of [false, true]) {
          for (const f of [0, 1, 2]) {
            const p = plumeCells(e.shape, e.width, len, f, hot, e.seed);
            expect(p.w, id).toBe(e.width + PLUME_PAD * 2);
            expect(p.w % 2, id).toBe(0);
            expect(p.h, id).toBe(len);
            for (const v of p.cells) expect(v >= 0 && v <= 5, `${id} cell ${v}`).toBe(true);
            expect(p.cells.some((v) => v > 0), `${id} len ${len}`).toBe(true);
            // Deterministic.
            expect(plumeCells(e.shape, e.width, len, f, hot, e.seed).cells).toEqual(p.cells);
          }
        }
      }
    }
  });

  it('the throat is the hottest tone and a longer plume reaches further back', () => {
    const p = plumeCells('cone', 4, 12, 0, false, 1);
    const throat = Array.from(p.cells.slice(0, p.w)).filter((v) => v > 0);
    expect(throat.every((v) => v === 5)).toBe(true);
    const lastRow = (c: { w: number; h: number; cells: Uint8Array }): number => {
      for (let y = c.h - 1; y >= 0; y--) if (c.cells.slice(y * c.w, (y + 1) * c.w).some((v) => v > 0)) return y;
      return -1;
    };
    expect(lastRow(plumeCells('needle', 2, 20, 0, false, 1))).toBeGreaterThan(lastRow(plumeCells('needle', 2, 8, 0, false, 1)));
  });

  it('shapes read differently at the same size', () => {
    const shapes = ['cone', 'furnace', 'sooty', 'needle', 'seam', 'diamonds', 'beads', 'blocks', 'bubbles', 'motes', 'rings', 'ribbon', 'fork', 'wisp', 'prism'] as const;
    const prints = shapes.map((sh) => plumeCells(sh, 4, 16, 1, false, 7).cells.join(''));
    expect(new Set(prints).size).toBe(shapes.length);
  });

  it('the boost frames run hotter than the plain ones', () => {
    const sum = (c: Uint8Array): number => c.reduce((a, b) => a + b, 0);
    expect(sum(plumeCells('cone', 4, 12, 0, true, 3).cells)).toBeGreaterThan(sum(plumeCells('cone', 4, 12, 0, false, 3).cells));
  });

  it('idle glow is one or two rows at the nozzle', () => {
    expect(idleCells(4, 1).h).toBe(1);
    expect(idleCells(4, 2).h).toBe(2);
    expect(Array.from(idleCells(4, 2).cells).filter((v) => v > 0).length).toBeGreaterThan(0);
  });

  it('plume length follows throttle and is zero at idle; never NaN', () => {
    const e = { length: 13 };
    expect(plumeLength(e, 1, 0, 1, 1)).toBe(0);
    expect(plumeLength(e, 1, Number.NaN, 1, 1)).toBe(0);
    const lens = [0.1, 0.4, 0.7, 1].map((t) => plumeLength(e, 1, t, 1, 1));
    expect(lens).toEqual([...lens].sort((a, b) => a - b));
    expect(plumeLength(e, 1, 1, 1, 1)).toBe(13);
    expect(plumeLength(e, 1, 1, SHIP_FX.boostLength, 1)).toBe(Math.round(13 * SHIP_FX.boostLength));
  });
});

describe('flicker (M6-SHIP-FX-01)', () => {
  it('is deterministic in time and seed, and each pattern moves', () => {
    for (const pattern of ['steady', 'flutter', 'sputter', 'pulse', 'shimmer'] as const) {
      const frames = new Set<number>();
      for (let ms = 0; ms < 2000; ms += 16) {
        const a = flicker(pattern, 80, 1234, ms, false);
        expect(flicker(pattern, 80, 1234, ms, false)).toEqual(a);
        frames.add(a.frame);
      }
      expect(frames.size, pattern).toBeGreaterThan(1);
    }
  });

  it('Reduce motion slows it and keeps the length steady', () => {
    const changes = (reduced: boolean): number => {
      let n = 0;
      let last = -1;
      for (let ms = 0; ms < 3000; ms += 16) {
        const f = flicker('flutter', 70, 99, ms, reduced);
        if (reduced) expect(f.length).toBe(1);
        if (f.frame !== last) n++;
        last = f.frame;
      }
      return n;
    };
    expect(changes(true)).toBeLessThan(changes(false) / 2);
  });
});

describe('boost (M6-SHIP-FX-01)', () => {
  it('flares to the boost length, runs hot, then settles back by boostMs', () => {
    expect(boostShape(null)).toEqual({ length: 1, hot: false, ring: null });
    expect(boostShape(SHIP_FX.boostAttackMs).length).toBeCloseTo(SHIP_FX.boostLength, 6);
    expect(boostShape(100).hot).toBe(true);
    expect(boostShape(100).ring).not.toBeNull();
    expect(boostShape(SHIP_FX.boostHotMs + 1).hot).toBe(false);
    expect(boostShape(SHIP_FX.boostMs).length).toBe(1);
    expect(boostShape(400).length).toBeLessThan(boostShape(200).length);
  });

  it('fires on thrust from rest and on a full-stick surge from slow, from the engines alone (no camera)', () => {
    // From rest: idle long enough, then any real throttle.
    const rest = stepDrive(REST_DRIVE, frame({ throttle: 0.4 }));
    expect(rest.boostStarted).toBe(true);
    expect(Object.keys(rest)).not.toContain('kick');
    // Not after a short lift off the stick.
    const cruising = run(REST_DRIVE, { throttle: 0.5, share: 0.4 }, 80);
    const blip = run(cruising, { throttle: 0, share: 0.4 }, Math.floor(SHIP_FX.boostRestMs / (1000 / 60)) - 2);
    expect(stepDrive(blip, frame({ throttle: 0.5, share: 0.4 })).boostStarted).toBe(false);
    // Full stick from cruise, while slow.
    expect(stepDrive(cruising, frame({ throttle: 1, share: 0.4 })).boostStarted).toBe(true);
    // Not at speed, not while already at full stick, not while braking, and not again inside the cooldown.
    expect(stepDrive(cruising, frame({ throttle: 1, share: 0.9 })).boostStarted).toBe(false);
    expect(stepDrive(run(REST_DRIVE, { throttle: 1, share: 0.4 }, 80), frame({ throttle: 1, share: 0.4 })).boostStarted).toBe(false);
    expect(stepDrive(cruising, frame({ throttle: 1, share: 0.4, braking: true })).boostStarted).toBe(false);
    const full = stepDrive(cruising, frame({ throttle: 1, share: 0.4 }));
    const again = stepDrive(stepDrive(full.fx, frame({ throttle: 0.5, share: 0.4 })).fx, frame({ throttle: 1, share: 0.4 }));
    expect(again.boostStarted).toBe(false);
    // A surge read from a hostile's motion flares it too.
    expect(stepDrive(cruising, frame({ throttle: 0.6, share: 0.5, surge: true })).boostStarted).toBe(true);
  });

  it('stays subtle: at most a third longer, back to normal within half a second', () => {
    expect(SHIP_FX.boostLength).toBeLessThanOrEqual(1.4);
    expect(SHIP_FX.boostMs).toBeLessThanOrEqual(500);
  });
});

describe('brake ports (M6-SHIP-FX-01)', () => {
  it('open within panelOpenMs while braking, puff on a schedule with a burst at the start, and close after', () => {
    const first = stepDrive(REST_DRIVE, frame({ braking: true }));
    expect(first.brakeStarted).toBe(true);
    expect(first.puffs).toBeGreaterThanOrEqual(SHIP_FX.brakeBurst);
    const open = run(REST_DRIVE, { braking: true }, Math.ceil(SHIP_FX.panelOpenMs / (1000 / 60)));
    expect(open.panel).toBe(1);
    let puffs = 0;
    let fx = open;
    for (let i = 0; i < 60; i++) {
      const s = stepDrive(fx, frame({ braking: true }));
      puffs += s.puffs;
      fx = s.fx;
    }
    // About one a puffEveryMs over one second.
    expect(puffs).toBeGreaterThanOrEqual(Math.floor(1000 / SHIP_FX.puffEveryMs) - 1);
    expect(puffs).toBeLessThanOrEqual(Math.ceil(1000 / SHIP_FX.puffEveryMs) + 1);
    const closing = run(fx, { braking: false }, 3);
    expect(closing.panel).toBeGreaterThan(0);
    expect(run(fx, { braking: false }, Math.ceil(SHIP_FX.panelCloseMs / (1000 / 60)) + 1).panel).toBe(0);
  });

  it('puff half as often with Reduce motion, and survive bad frame times', () => {
    const count = (reduced: boolean): number => {
      let fx = REST_DRIVE;
      let n = 0;
      for (let i = 0; i < 120; i++) {
        const s = stepDrive(fx, frame({ braking: true, reducedMotion: reduced }));
        n += s.puffs;
        fx = s.fx;
      }
      return n;
    };
    expect(count(true)).toBeLessThan(count(false) * 0.6);
    const bad = stepDrive(REST_DRIVE, frame({ braking: true, dtMs: Number.NaN, throttle: Number.POSITIVE_INFINITY }));
    expect(Number.isFinite(bad.fx.panel)).toBe(true);
    expect(bad.fx.prevThrottle).toBe(0);
  });
});

describe('damage looks (M6-SHIP-FX-01)', () => {
  it('stages by hull share: whole at 60% and up, stage 1 below 60%, stage 2 below 30%', () => {
    expect(damageStage(1)).toBe(0);
    expect(damageStage(0.6)).toBe(0);
    expect(damageStage(0.59)).toBe(1);
    expect(damageStage(0.3)).toBe(1);
    expect(damageStage(0.29)).toBe(2);
    expect(damageStage(0)).toBe(2);
    expect(damageStage(Number.NaN)).toBe(0);
    expect(hullVariant(0, false)).toBeNull();
    expect(hullVariant(2, true)).toBe('s2x');
  });

  it('every ship sprite has a scorch map on its own opaque pixels in palette colours, more at stage 2, plus lights, embers and leaks', () => {
    for (const [id, s] of shipSprites) {
      const d = s.damage;
      expect(d, id).toBeDefined();
      const raster = build.sprites.get(id)!.raster;
      const map = decodeDamage(d!);
      const one = map.scorch.filter((p) => p[2] === 1);
      const two = map.scorch.filter((p) => p[2] === 2);
      expect(one.length, id).toBeGreaterThan(0);
      expect(two.length, id).toBeGreaterThan(one.length);
      for (const [x, y, , c] of map.scorch) {
        expect(raster.alpha(x, y), `${id} scorch on empty pixel`).toBe(255);
        expect(palette.has(c), `${id} ${c}`).toBe(true);
      }
      for (const [x, y, c] of map.lights) {
        expect(raster.alpha(x, y), `${id} light`).toBe(255);
        expect(palette.has(c), `${id} ${c}`).toBe(true);
      }
      for (const c of [d!.gas, ...d!.smoke]) expect(palette.has(c), `${id} ${c}`).toBe(true);
      expect(d!.embers.length, id).toBeGreaterThan(0);
      expect(d!.leaks.length, id).toBeGreaterThan(0);
    }
  });

  it('stage 1 reads at phone scale (M6-COMBAT-01b): enough scorch, and stage 2 darkens every stage 1 mark again', () => {
    for (const [id, s] of shipSprites) {
      const raster = build.sprites.get(id)!.raster;
      let opaque = 0;
      for (let y = 0; y < raster.height; y++) for (let x = 0; x < raster.width; x++) if (raster.alpha(x, y) === 255) opaque++;
      const map = decodeDamage(s.damage!);
      const one = map.scorch.filter((p) => p[2] === 1);
      const two = new Map(map.scorch.filter((p) => p[2] === 2).map((p) => [`${p[0]},${p[1]}`, p[3]]));
      // At least 1.2% of the hull on the biggest hulls (30 burns, more past 13,500 px), 6% on the small and mid ships flown and fought most.
      expect(one.length / opaque, id).toBeGreaterThanOrEqual(opaque <= 1600 ? 0.06 : 0.012);
      // Every stage 1 mark is marked again at stage 2 (one tone darker, or already at the bottom of its ramp).
      for (const [x, y] of one) expect(two.has(`${x},${y}`), `${id} ${x},${y}`).toBe(true);
    }
    // Smoke: stage 1 wisps steady, stage 2 faster still.
    expect(SHIP_FX.smokeOneMs).toBeLessThanOrEqual(100);
    expect(SHIP_FX.smokeTwoMs).toBeLessThan(SHIP_FX.smokeOneMs);
  });

  it('is the same on every build (seeded by the sprite id)', () => {
    const again = buildArt().json.get('registry.json') as AssetRegistry;
    expect(again.sprites['ship.kestrel.base']!.damage).toEqual(registry.sprites['ship.kestrel.base']!.damage);
    expect(again.sprites['hull.helix.leviathan']!.engine).toEqual(registry.sprites['hull.helix.leviathan']!.engine);
  }, 30_000);

  it('lights: never out on a whole ship, always out on a dead one, flickering when hurt and less with Reduce motion', () => {
    const blinks = (stage: 0 | 1 | 2, reduced: boolean): number => {
      let n = 0;
      for (let ms = 0; ms < 20_000; ms += 70) if (lightsOut(stage, false, 42, ms, reduced)) n++;
      return n;
    };
    expect(blinks(0, false)).toBe(0);
    // Stage 1 flickers visibly (M6-COMBAT-01b): one beat in roughly nine of the 286 here.
    expect(blinks(1, false)).toBeGreaterThanOrEqual(15);
    expect(blinks(2, false)).toBeGreaterThan(blinks(1, false));
    expect(blinks(2, true)).toBeLessThan(blinks(2, false) / 2);
    expect(blinks(1, true)).toBe(0);
    expect(lightsOut(0, true, 42, 0, false)).toBe(true);
  });
});
