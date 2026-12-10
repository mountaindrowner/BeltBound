import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { packAtlas } from '../../tools/art/lib/atlas.ts';
import { buildArt, hashDrift } from '../../tools/art/lib/build.ts';
import { composeLoadout } from '../../tools/art/lib/composite.ts';
import { Raster } from '../../tools/art/lib/raster.ts';
import { rasterizeRecipe, validateRecipe, type SpriteRecipe } from '../../tools/art/lib/sprite-recipe.ts';

const build = buildArt();

describe('art compiler', () => {
  it('validates all tracked recipes', () => {
    expect(build.errors).toEqual([]);
  });

  // Compiles the whole art set inside the test: its own timeout, the assertion unchanged.
  it('is reproducible: two builds give identical pixel hashes', { timeout: 30_000 }, () => {
    expect(buildArt().hashes).toEqual(build.hashes);
  });

  it('matches the tracked expected hashes (no unreviewed art drift)', () => {
    expect(hashDrift(build.hashes)).toEqual([]);
  });

  it('compiles the PixelLab Comet Maw (M5-ART-03) into the atlas: the cleaned pixels exactly, centred pivot, provenance, candidate', () => {
    const registry = build.json.get('registry.json') as { sprites: Record<string, { size: number[]; pivot: number[]; source?: string; approval: string }> };
    for (const id of ['creature.comet-maw', 'creature.comet-maw.telegraph', 'creature.comet-maw.damaged']) {
      const s = build.sprites.get(id);
      expect(s, id).toBeDefined();
      const clean = Raster.fromPng(readFileSync(`art/pixellab/clean/${id}.png`));
      expect(s!.raster.hash(), id).toBe(clean.hash());
      expect(registry.sprites[id], id).toMatchObject({ size: [160, 160], pivot: [80, 80], source: 'pixellab', approval: 'candidate' });
      expect(s!.raster.colours().size, id).toBeLessThanOrEqual(32);
      expect(existsSync(`art/provenance/${id}.md`), id).toBe(true);
    }
    // Recipe-made sprites carry no source field.
    expect(registry.sprites['hull.union.kestrel']?.source).toBeUndefined();
  });

  it('compiles the PixelLab Glassmother (with its states) and Nacre fauna (M5-ART-04): the cleaned pixels exactly, centred pivot, provenance, candidate', () => {
    const registry = build.json.get('registry.json') as { sprites: Record<string, { size: number[]; pivot: number[]; source?: string; approval: string }> };
    const sizes: Record<string, number> = {
      'creature.glassmother': 192, 'creature.glassmother.telegraph': 192, 'creature.glassmother.damaged': 192, 'creature.glassmother.pacified': 192,
      'creature.shardling': 40, 'creature.spore-ray': 64, 'creature.armored-crawler': 64,
    };
    for (const [id, size] of Object.entries(sizes)) {
      const s = build.sprites.get(id);
      expect(s, id).toBeDefined();
      const clean = Raster.fromPng(readFileSync(`art/pixellab/clean/${id}.png`));
      expect(s!.raster.hash(), id).toBe(clean.hash());
      expect(registry.sprites[id], id).toMatchObject({ size: [size, size], pivot: [size / 2, size / 2], source: 'pixellab', approval: 'candidate' });
      expect(s!.raster.colours().size, id).toBeLessThanOrEqual(32);
      expect(existsSync(`art/provenance/${id}.md`), id).toBe(true);
    }
  });

  it('uses only palette colours and hard alpha', () => {
    const allowed = build.palette.allColours();
    for (const s of build.sprites.values()) {
      expect(s.raster.hasPartialAlpha(), s.id).toBe(false);
      for (const c of s.raster.colours()) expect(allowed.has(c), `${s.id} ${c}`).toBe(true);
    }
  });

  it('compiles two visibly different Kestrel loadouts that both differ from the bare hull', () => {
    const hull = build.hashes['hull.union.kestrel'];
    const standard = build.hashes['ship.kestrel.standard'];
    const bore = build.hashes['ship.kestrel.bore'];
    expect(new Set([hull, standard, bore]).size).toBe(3);
  });

  it('keeps the Kestrel hull mirror-symmetric in silhouette', () => {
    const hull = build.sprites.get('hull.union.kestrel')!.raster;
    for (let y = 0; y < hull.height; y++) {
      for (let x = 0; x < hull.width / 2; x++) {
        expect(hull.alpha(x, y) > 0, `${x},${y}`).toBe(hull.alpha(hull.width - 1 - x, y) > 0);
      }
    }
  });

  it('aligns mounts: kits land on their anchors and kit anchors are re-based to the hull pivot', () => {
    const hull = build.recipes.get('hull.union.kestrel')!;
    const cutter = build.recipes.get('kit.union.cutter-laser')!;
    const composite = build.sprites.get('ship.kestrel.bore')!;
    const tool = hull.anchors.find((a) => a.id === 'tool-left')!;
    const beam = composite.anchors.find((a) => a.id === 'tool-left.beam')!;
    expect(beam).toMatchObject({ x: tool.x + cutter.anchors[0]!.x, y: tool.y + cutter.anchors[0]!.y });
    // The cutter overhangs the nose, so the composite grows upward and the pivot moves with it.
    expect(composite.raster.height).toBeGreaterThan(hull.size[1]);
    expect(composite.pivot[1] - hull.pivot[1]).toBe(composite.raster.height - hull.size[1]);
    // Emitter tip pixel sits directly below the beam origin, in the hot emitter colour.
    const tip = composite.raster.get(composite.pivot[0] + beam.x, composite.pivot[1] + beam.y);
    expect(tip.slice(0, 3)).toEqual([0xef, 0x82, 0x69]);
    // Mirrored mounts are symmetric.
    const right = composite.anchors.find((a) => a.id === 'tool-right.beam')!;
    expect(right).toMatchObject({ x: -beam.x, y: beam.y });
  });

  it('keeps exhaust anchors just behind the engine nozzles', () => {
    const ship = build.sprites.get('ship.kestrel.standard')!;
    const exhausts = ship.anchors.filter((a) => a.type === 'exhaust');
    expect(exhausts.length).toBe(3);
    for (const e of exhausts) {
      const x = ship.pivot[0] + e.x;
      const y = ship.pivot[1] + e.y;
      expect(ship.raster.alpha(x, y - 2), `${e.id} nozzle above`).toBe(255);
      expect(y).toBeLessThanOrEqual(ship.raster.height);
    }
  });

  it('rejects broken recipes with useful errors', () => {
    const good = build.recipes.get('kit.union.thruster-s')!;
    const bad: SpriteRecipe = { ...good, rows: [...good.rows.slice(1), 'S?'], anchors: [{ id: 'a', type: 'beam', x: 99, y: 0, layer: 1 }] };
    const errors = validateRecipe(bad, build.palette).join('\n');
    expect(errors).toMatch(/has 2 chars/);
    expect(errors).toMatch(/unknown legend char "\?"/);
    expect(errors).toMatch(/far outside/);
  });

  it('auto-shades lit and shadowed edges from the upper-left', () => {
    const recipe: SpriteRecipe = {
      id: 'kit.test.block', assetVersion: 1, kind: 'kit', approval: 'candidate', description: 't', forward: 'north',
      size: [3, 3], pivot: [1, 1], mirror: false, outline: null,
      legend: { S: { ramp: 'steel', tone: 2, shade: 'auto' } }, rows: ['SSS', 'SSS', 'SSS'], anchors: [],
    };
    const r = rasterizeRecipe(recipe, build.palette);
    expect(r.get(0, 0)).toEqual(build.palette.colour('steel', 3));
    expect(r.get(1, 1)).toEqual(build.palette.colour('steel', 2));
    expect(r.get(2, 2)).toEqual(build.palette.colour('steel', 1));
  });

  it('composes loadouts without mutating recipes', () => {
    const before = JSON.stringify([...build.recipes.values()]);
    composeLoadout({ id: 'ship.kestrel.test', hull: 'hull.union.kestrel', description: 't', mounts: [{ anchor: 'tool-right', kit: 'kit.union.cutter-laser' }] }, build.recipes, build.palette);
    expect(JSON.stringify([...build.recipes.values()])).toBe(before);
  });
});

describe('atlas packer', () => {
  it('packs every frame without overlap and with padding', () => {
    const atlas = packAtlas([...build.sprites.values()].map((s) => ({ id: s.id, raster: s.raster })));
    expect(atlas.frames.length).toBe(build.sprites.size);
    for (const a of atlas.frames) {
      expect(a.x + a.w).toBeLessThanOrEqual(atlas.raster.width);
      expect(a.y + a.h).toBeLessThanOrEqual(atlas.raster.height);
      for (const b of atlas.frames) {
        if (a === b) continue;
        const apart = a.x + a.w + 2 <= b.x || b.x + b.w + 2 <= a.x || a.y + a.h + 2 <= b.y || b.y + b.h + 2 <= a.y;
        expect(apart, `${a.id} vs ${b.id}`).toBe(true);
      }
    }
  });

  it('copies pixels exactly', () => {
    const src = new Raster(2, 2);
    src.set(0, 0, [1, 2, 3, 255]);
    src.set(1, 1, [4, 5, 6, 255]);
    const atlas = packAtlas([{ id: 'x', raster: src }]);
    const f = atlas.frames[0]!;
    expect(atlas.raster.get(f.x, f.y)).toEqual([1, 2, 3, 255]);
    expect(atlas.raster.get(f.x + 1, f.y + 1)).toEqual([4, 5, 6, 255]);
    expect(atlas.raster.alpha(f.x + 1, f.y)).toBe(0);
  });

  it('falls back to a skyline when shelves do not fit the page, the same way every time (M7-STATION-04)', () => {
    // On a 64 page, shelves fit one 10x10 beside a 40x60; the skyline stacks five in the column beside it.
    const box = (w: number, h: number): Raster => {
      const r = new Raster(w, h);
      r.set(0, 0, [9, 9, 9, 255]);
      return r;
    };
    const set = [{ id: 'tall', raster: box(40, 60) }, ...[1, 2, 3, 4, 5].map((i) => ({ id: `s${i}`, raster: box(10, 10) }))];
    const a = packAtlas(set, 2, 64);
    expect([a.raster.width, a.raster.height]).toEqual([64, 64]);
    for (const f of a.frames) {
      expect(f.x + f.w).toBeLessThanOrEqual(64);
      expect(f.y + f.h).toBeLessThanOrEqual(64);
      for (const g of a.frames) if (f !== g) expect(f.x + f.w + 2 <= g.x || g.x + g.w + 2 <= f.x || f.y + f.h + 2 <= g.y || g.y + g.h + 2 <= f.y, `${f.id} vs ${g.id}`).toBe(true);
      expect(a.raster.get(f.x, f.y)).toEqual([9, 9, 9, 255]);
    }
    expect(packAtlas(set, 2, 64).frames).toEqual(a.frames);
    // One more does not fit either way.
    expect(() => packAtlas([...set, { id: 's6', raster: box(10, 10) }], 2, 64)).toThrow(/does not fit/);
  });
});

describe('fleet design languages', () => {
  const hulls = [...build.recipes.values()].filter((r) => r.kind === 'hull');

  it('covers every engineering tradition', () => {
    const makers = new Set(hulls.map((h) => h.manufacturer));
    expect(hulls.length).toBeGreaterThanOrEqual(31);
    // 17 with the Chantry concept hull (the Taproot, M7-SHIP-LIFE showcase).
    expect(makers.size).toBe(17);
    const species = new Set(hulls.map((h) => h.species));
    for (const s of ['human', 'klykk', 'glubbi', 'varkuun', 'ool', 'nimbri', 'thrum', 'quor', 'tessel', 'morrow', 'pelagi', 'eidu', 'ancient']) {
      expect(species.has(s), s).toBe(true);
    }
  });

  it('gives every hull a manufacturer, species, collision radius, cockpit light and nozzle-backed exhausts', () => {
    for (const h of hulls) {
      expect(h.manufacturer, h.id).toBeTruthy();
      expect(h.species, h.id).toBeTruthy();
      expect(h.collisionRadius, h.id).toBeGreaterThan(0);
      expect(h.anchors.some((a) => a.type === 'emission'), `${h.id} cockpit light`).toBe(true);
      const raster = build.sprites.get(h.id)!.raster;
      const exhausts = h.anchors.filter((a) => a.type === 'exhaust');
      expect(exhausts.length, `${h.id} exhausts`).toBeGreaterThan(0);
      for (const e of exhausts) {
        const x = h.pivot[0] + e.x;
        const y = h.pivot[1] + e.y;
        const backed = [x - 1, x].some((px) => raster.alpha(px, y - 1) === 255 || raster.alpha(px, y - 2) === 255);
        expect(backed, `${h.id} ${e.id} has no nozzle above it`).toBe(true);
      }
    }
  });

  it('has a complete three-frame plume set for every hull', () => {
    for (const h of hulls) {
      const fx = h.exhaustFx ?? 'fx.exhaust.small';
      for (const n of [0, 1, 2]) expect(build.sprites.has(`${fx}-${n}`), `${h.id} ${fx}-${n}`).toBe(true);
    }
  });

  it('keeps standard-frame human hulls on the 4-px grid', () => {
    for (const h of hulls.filter((x) => ['hull.vela.pipit', 'hull.union.burro', 'hull.union.mole', 'hull.vela.lantern', 'hull.union.mule', 'hull.union.dredger', 'hull.union.hammerhead', 'hull.union.titan'].includes(x.id))) {
      expect(h.size[0] % 4, `${h.id} width`).toBe(0);
      expect(h.size[1] % 4, `${h.id} height`).toBe(0);
    }
  });

  it('keeps hulls within the size guideline and visually distinct', () => {
    const hashes = hulls.map((h) => build.hashes[h.id]);
    expect(new Set(hashes).size).toBe(hulls.length);
    for (const h of hulls) {
      // Capitals reach 280 drawn px on the owner's ship scale (2026-12-10, docs/design/ship-scale/README.md).
      expect(Math.max(...h.size), h.id).toBeLessThanOrEqual(288);
      expect(Math.min(...h.size), h.id).toBeGreaterThanOrEqual(24);
    }
  });
});
