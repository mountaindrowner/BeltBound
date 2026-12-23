import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { computePlan, formatJson, PLAN_PATH, plannedHulls, readMarks, type applyPlan } from '../../tools/art/hardpoint-plan.ts';
import { expectedHullArcs, HULL_ARCS_PATH } from '../../tools/art/hull-arcs.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { expandRows, rasterizeRecipe, rasterizeShaded, recipeMagitech, validateRecipe, type SpriteRecipe } from '../../tools/art/lib/sprite-recipe.ts';
import { planPoses, renderPose, resolveParts, familyOf } from '../../tools/art/lib/ship-anim.ts';
import { animFileSchema } from '../../tools/art/lib/anim-schema.ts';
import type { Raster } from '../../tools/art/lib/raster.ts';

/**
 * Magitech retrofit R2 (docs/design/magitech/r2/README.md): every content hull carries a data-driven Magitech layer in
 * its recipe (canopy crystal glass, gems in clasps, bands, one ward stone), drawn by tools/art/lib/magitech.ts. The
 * layer may only recolour pixels inside the hull's own outline, from palette ramps, so the silhouette, the gun seats
 * and the arcs stay exactly as they were.
 */

const art = buildArt();
const content = bundledContent();
const palette = art.palette;
const hex = (c: readonly number[]): string => '#' + [c[0]!, c[1]!, c[2]!].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
const ramp = (name: string): Set<string> => new Set(palette.data.ramps[name]!);
const MAGIC = { violet: 'magic-violet', red: 'magic-red', green: 'magic-green' } as const;

/** The hull recipe behind a content hull (its sprite, or the hull of its composite). */
const hullRecipes: SpriteRecipe[] = [...content.hulls.values()].map((h) => art.recipes.get(h.id)!);
const without = (r: SpriteRecipe): SpriteRecipe => {
  const plain = { ...r };
  delete plain.magitech;
  return plain;
};
const alphaOf = (r: Raster): string => {
  let s = '';
  for (let y = 0; y < r.height; y++) for (let x = 0; x < r.width; x++) s += r.alpha(x, y) === 0 ? '0' : '1';
  return s;
};

describe('Magitech R2 hull layer', () => {
  it('compiles clean, and every content hull has a layer with exactly one ward stone', () => {
    expect(art.errors).toEqual([]);
    // 34 with the Quor Bell, the Morrow Murmur and the Klykk Vow (M7-ROSTER-02).
    expect(hullRecipes).toHaveLength(34);
    for (const r of hullRecipes) {
      expect(r, r.id).toBeDefined();
      expect(r.magitech, r.id).toBeDefined();
      const wards = r.magitech!.features.filter((f) => f.kind === 'ward');
      expect(wards, r.id).toHaveLength(1);
      expect(wards[0]!.mirror ?? false, r.id).toBe(false);
      expect(validateRecipe(r, palette), r.id).toEqual([]);
    }
  });

  it('only recolours hull cells: the alpha mask and the outline are the same with and without the layer', () => {
    for (const r of hullRecipes) {
      const before = rasterizeShaded(r, palette);
      const after = rasterizeRecipe(r, palette);
      expect([after.width, after.height], r.id).toEqual([before.width, before.height]);
      expect(alphaOf(after), r.id).toBe(alphaOf(before));
      const grid = expandRows(r);
      let changed = 0;
      for (let y = 0; y < after.height; y++) {
        for (let x = 0; x < after.width; x++) {
          if (hex(before.get(x, y)) === hex(after.get(x, y))) continue;
          changed++;
          // '.' cells hold the outline (or nothing): never painted.
          expect(grid[y]![x], `${r.id} ${x},${y}`).not.toBe('.');
        }
      }
      // A visible layer: at least a ward stone's worth of pixels.
      expect(changed, r.id).toBeGreaterThanOrEqual(7);
    }
  });

  it('paints from the magic ramp, the clasp metal and (only where allowed) the prism; red and green never show ours', () => {
    const violet = ramp('magic-violet');
    const prism = ramp('magic-prism');
    for (const r of hullRecipes) {
      const m = r.magitech!;
      const allowed = new Set([...ramp(MAGIC[m.magic]), ...ramp(m.clasp), ...(m.glint ? prism : [])]);
      const used = new Set([...recipeMagitech(r, palette).paint.values()].map(hex));
      for (const c of used) expect(allowed.has(c), `${r.id} ${c}`).toBe(true);
      if (m.magic !== 'violet') {
        expect(m.glint, r.id).toBe(false);
        for (const c of used) expect(violet.has(c) || prism.has(c), `${r.id} ${c}`).toBe(false);
      }
      // The magic ramp itself is on the hull (not just metal).
      expect([...used].some((c) => ramp(MAGIC[m.magic]).has(c)), r.id).toBe(true);
    }
  });

  it('follows the faction rules on hostile hulls: Red Wake red, scavengers green, other hostiles no prism glint', () => {
    const own = new Map<string, 'red' | 'green' | 'other'>();
    for (const e of content.enemies.values()) {
      if (!e.sprite.startsWith('hull.')) continue;
      const kind = e.faction === 'faction.red-wake' ? 'red' : e.faction === 'faction.scavengers' ? 'green' : 'other';
      own.set(e.sprite, kind);
    }
    expect(own.size).toBeGreaterThanOrEqual(7);
    for (const [id, kind] of own) {
      const m = art.recipes.get(id)!.magitech!;
      if (kind === 'other') expect(m.glint, id).toBe(false);
      // The Crownbreaker flies a captured Helix Leviathan, a sprite shared with the Helix hull sold to the player: it
      // keeps the Helix look without glints (an owner question in the R2 README).
      else if (id === 'hull.helix.leviathan') expect([m.magic, m.glint], id).toEqual(['violet', false]);
      // The Siege Ark is a stolen Union Forge Ark (M8-WORLD-RED, campaign paper §2.8), the sprite sold to the player as a
      // Union capital: it keeps the Union Works look, violet with its glints.
      else if (id === 'hull.union.forge-ark') expect([m.magic, m.glint], id).toEqual(['violet', true]);
      else {
        expect(m.magic, id).toBe(kind);
        expect(m.glint, id).toBe(false);
      }
    }
    // Red Wake stones are cracked; scavenger stones are chipped.
    for (const id of ['hull.ragline.jackal', 'hull.ragline.shade', 'hull.ragline.sifter', 'hull.ragline.chimera']) {
      expect(art.recipes.get(id)!.magitech!.features.find((f) => f.kind === 'ward'), id).toMatchObject({ cracked: true });
    }
    expect(art.recipes.get('hull.ragline.gnat')!.magitech!.features.find((f) => f.kind === 'ward')).toMatchObject({ chipped: true });
  });

  it('leaves every pose frame the same shape with and without the layer', { timeout: 60_000 }, () => {
    const animFile = animFileSchema.parse(JSON.parse(readFileSync('art/recipes/ship-anim.json', 'utf8')));
    let frames = 0;
    for (const r of hullRecipes) {
      const { family } = familyOf(r, animFile);
      const parts = resolveParts(r, family);
      for (const step of planPoses(parts)) {
        const a = renderPose(r, null, art.recipes, palette, parts, step.offsets).raster;
        const b = renderPose(without(r), null, art.recipes, palette, parts, step.offsets).raster;
        expect([a.width, a.height], `${r.id} ${step.name}`).toEqual([b.width, b.height]);
        expect(alphaOf(a), `${r.id} ${step.name}`).toBe(alphaOf(b));
        frames++;
      }
    }
    expect(frames).toBeGreaterThan(31);
  });

  it('keeps content/hull-arcs.json, content/hardpoint-plan.json and content/hulls.json byte-identical to what the art gives', { timeout: 60_000 }, () => {
    const errors: string[] = [];
    expect(expectedHullArcs(errors, art)).toBe(readFileSync(HULL_ARCS_PATH, 'utf8'));
    const marks = readMarks();
    const hulls = (JSON.parse(readFileSync('content/hulls.json', 'utf8')) as { hulls: Parameters<typeof applyPlan>[0] }).hulls;
    const sizes = (JSON.parse(readFileSync('content/combat.json', 'utf8')) as { sizes: Parameters<typeof applyPlan>[2] }).sizes;
    const plan = computePlan(marks, hulls, art.sprites, errors);
    expect(errors).toEqual([]);
    expect(formatJson(plan)).toBe(readFileSync(PLAN_PATH, 'utf8'));
    // The plan's hardpoints, with the main mounts on top (M7-MAIN-GUNS, content/main-mounts.json).
    expect(plannedHulls(hulls, plan, sizes)).toEqual(hulls);
  });

  it('rejects a layer that paints outside the hull, a second ward, a glint on enemy magic and a layer on a non-hull', () => {
    const kestrel = art.recipes.get('hull.union.kestrel')!;
    const m = kestrel.magitech!;
    const outside: SpriteRecipe = { ...kestrel, magitech: { ...m, features: [...m.features, { kind: 'gem', at: [0, 0], size: 3 }] } };
    expect(validateRecipe(outside, palette).join('\n')).toMatch(/paints outside the hull/);
    const twoWards: SpriteRecipe = { ...kestrel, magitech: { ...m, features: [...m.features, m.features.find((f) => f.kind === 'ward')!] } };
    expect(validateRecipe(twoWards, palette).join('\n')).toMatch(/exactly one ward/);
    const redGlint: SpriteRecipe = { ...kestrel, magitech: { ...m, magic: 'red', glint: true } };
    expect(validateRecipe(redGlint, palette).join('\n')).toMatch(/glint is ours only/);
    const badClasp: SpriteRecipe = { ...kestrel, magitech: { ...m, clasp: 'not-a-ramp' } };
    expect(validateRecipe(badClasp, palette).join('\n')).toMatch(/clasp ramp/);
    const kit = [...art.recipes.values()].find((r) => r.kind === 'kit')!;
    expect(validateRecipe({ ...kit, magitech: m }, palette).length).toBeGreaterThan(0);
  });
});
