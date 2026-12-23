import { describe, expect, it } from 'vitest';
import { buildArt } from '../../tools/art/lib/build.ts';
import { expandRows, rasterizeRecipe, rasterizeShaded, recipeMagitech, validateRecipe, type SpriteRecipe } from '../../tools/art/lib/sprite-recipe.ts';
import type { Raster } from '../../tools/art/lib/raster.ts';

/**
 * Magitech retrofit R5 World, first pass (docs/design/magitech/RETROFIT_PLAN.md; measured magic,
 * art/style/depth-and-shapes.md §7): the world's recipe-built stations, colony buildings and drones carry a small
 * Magitech layer (humstone cells in clamps, gauges, seams, a sigil), drawn by tools/art/lib/magitech.ts inside their own
 * outline only, and humstone rocks show violet humstone crystal and seams. Same mechanics: nothing changes shape, and
 * no other ore borrows humstone's violet.
 */

const art = buildArt();
const palette = art.palette;
const hex = (c: readonly number[]): string => '#' + [c[0]!, c[1]!, c[2]!].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
const ramp = (name: string): Set<string> => new Set(palette.data.ramps[name]!);
const alphaOf = (r: Raster): string => {
  let s = '';
  for (let y = 0; y < r.height; y++) for (let x = 0; x < r.width; x++) s += r.alpha(x, y) === 0 ? '0' : '1';
  return s;
};

/**
 * The R5 first pass: every recipe-built station except the Meridian works and the Ninth, every building and drone. The
 * Dock Nine port (M7-STATION-PILOT) and its moving-part layers came later: its generator draws the hub's humstone cells
 * itself (tools/art/dock-nine-port.ts), as the Ninth's does, so it carries no R5 layer. The same holds for the later
 * ports: Crown Watch's beacon cells and Crossing Customs' humstone bar (M7-STATION-01), and the humstones in the Foundry's
 * brass collars (M7-STATION-02), are drawn by their generators, as are the Freeport's three humstone cells on the spine and
 * the Ninth's six emitter stones in its ward gate (M7-STATION-03). Gatewatch's route stone on its mast head is drawn by
 * its generator too (M8-WORLD-TERMINUS).
 */
const PORTS = ['station.union.dock-nine-port', 'station.union.crown-watch-port', 'station.helix.crossing-customs-port', 'station.klykk.foundry-port', 'station.compact.freeport-port', 'station.sanctum.ninth-port', 'station.helix.gate-port', 'station.choir.procession-watch-port', 'station.farwatch.lab-port', 'station.red-meridian.charter-ring', 'station.red-meridian.den', 'station.terminus.gatewatch'];
/** Terminus's Meridian works (M8-WORLD-TERMINUS): the ring, the Archive's stacks, caches, index and lens, the Heart's core and emitter. */
const MERIDIAN_WORKS = ['station.jump-gate-broken', 'station.archive-stacks', 'station.archive-cache', 'station.archive-index', 'station.meridian-archivist', 'station.heart-core', 'station.meridian-emitter'];
const KEPT = ['station.meridian.', 'station.sanctum.ninth', ...PORTS, ...MERIDIAN_WORKS];
const world = [...art.recipes.values()].filter((r) => r.kind === 'station' || r.kind === 'building' || r.kind === 'drone');
const layered = world.filter((r) => !KEPT.some((k) => r.id.startsWith(k)));

describe('Magitech R5 World layer', () => {
  it('compiles clean and gives every listed station, building and drone a layer of one or two touches', () => {
    expect(art.errors).toEqual([]);
    expect(layered.length).toBeGreaterThanOrEqual(26);
    for (const r of layered) {
      expect(r.magitech, r.id).toBeDefined();
      expect(r.magitech!.signature, r.id).toBeUndefined();
      expect(r.magitech!.magic, r.id).toBe('violet');
      // Restraint: at most four features (a motif like the gate's four cells counts as one touch).
      expect(r.magitech!.features.length, r.id).toBeLessThanOrEqual(4);
      expect(validateRecipe(r, palette), r.id).toEqual([]);
    }
    // The Meridian works keep their own ancient seam and the Ninth its own magic.
    for (const r of world.filter((x) => KEPT.some((k) => x.id.startsWith(k)))) expect(r.magitech, r.id).toBeUndefined();
    // The port's humstone is in its own pixels: a little violet on the hub, none on the moving parts.
    const violet = (id: string): number => {
      const r = art.sprites.get(id)!.raster;
      let n = 0;
      for (let y = 0; y < r.height; y++) for (let x = 0; x < r.width; x++) if (r.alpha(x, y) !== 0 && ramp('magic-violet').has(hex(r.get(x, y)))) n++;
      return n;
    };
    for (const port of PORTS) {
      expect(violet(port), port).toBeGreaterThanOrEqual(12);
      for (const r of world.filter((x) => x.id.startsWith(`${port}.`))) expect(violet(r.id), r.id).toBe(0);
    }
  });

  it('only recolours the object\'s own cells: the alpha mask is the same with and without the layer', () => {
    for (const r of layered) {
      const before = rasterizeShaded(r, palette);
      const after = rasterizeRecipe(r, palette);
      expect(alphaOf(after), r.id).toBe(alphaOf(before));
      const grid = expandRows(r);
      let violet = 0;
      for (let y = 0; y < after.height; y++) {
        for (let x = 0; x < after.width; x++) {
          const c = hex(after.get(x, y));
          if (c === hex(before.get(x, y))) continue;
          expect(grid[y]![x], `${r.id} ${x},${y}`).not.toBe('.');
          if (ramp('magic-violet').has(c)) violet++;
        }
      }
      // Visible, but restrained: a pixel or more of humstone, never more than a fifth of the object.
      const opaque = alphaOf(before).split('').filter((v) => v === '1').length;
      expect(violet, r.id).toBeGreaterThanOrEqual(1);
      expect(violet / opaque, r.id).toBeLessThan(0.2);
    }
  });

  it('paints from the magic ramp, the clasp metal, the instrument colours and (ours only) the prism', () => {
    const instrument = new Set([palette.data.ramps['steel']![4]!, palette.data.ramps['space-navy']![1]!, palette.data.ramps['coolant-teal']![3]!, palette.data.ramps['coolant-teal']![1]!]);
    const prism = ramp('magic-prism');
    for (const r of layered) {
      const m = r.magitech!;
      const allowed = new Set([...ramp('magic-violet'), ...ramp(m.clasp), ...instrument, ...(m.glint ? prism : [])]);
      for (const c of new Set([...recipeMagitech(r, palette).paint.values()].map(hex))) expect(allowed.has(c), `${r.id} ${c}`).toBe(true);
      // Other peoples' stations are civilian: whole, no prism glint (depth-and-shapes §5). Ours (Union, the colony) glint.
      const ours = r.kind !== 'station' || r.manufacturer === 'union-works';
      expect(m.glint, r.id).toBe(ours);
    }
  });

  it('keeps humstone violet on humstone rocks only, so every other ore still reads as its own', () => {
    const violet = ramp('magic-violet');
    let humstone = 0;
    for (const [id, s] of art.sprites) {
      if (!id.startsWith('asteroid.')) continue;
      const uses = [...s.raster.colours()].some((c) => violet.has(c));
      if (id.startsWith('asteroid.quartz.')) {
        expect(uses, id).toBe(true);
        humstone++;
      } else expect(uses, id).toBe(false);
    }
    expect(humstone).toBe(18);
  });

  it('refuses a signature piece or two ward stones on a station, and a layer on a kit', () => {
    const dock = art.recipes.get('station.union.dock-nine')!;
    const m = dock.magitech!;
    const sig: SpriteRecipe = { ...dock, magitech: { ...m, signature: { kind: 'spots', cells: [[47, 47], [48, 48], [49, 49]] } } };
    expect(validateRecipe(sig, palette).join('\n')).toMatch(/only hulls carry a magitech signature/);
    const ward = { kind: 'ward' as const, at: [44, 44] as [number, number], size: 3 };
    expect(validateRecipe({ ...dock, magitech: { ...m, features: [...m.features, ward] } }, palette)).toEqual([]);
    expect(validateRecipe({ ...dock, magitech: { ...m, features: [...m.features, ward, ward] } }, palette).join('\n')).toMatch(/at most one ward/);
    const outside: SpriteRecipe = { ...dock, magitech: { ...m, features: [...m.features, { kind: 'gauge', at: [0, 0], size: 5 }] } };
    expect(validateRecipe(outside, palette).join('\n')).toMatch(/paints outside the hull/);
    // A seam ring must sit on the object's own cells all the way round: one wider than the station is refused.
    const wide: SpriteRecipe = { ...dock, magitech: { ...m, features: [...m.features, { kind: 'ring', at: [48, 48], r: 52 }] } };
    expect(validateRecipe(wide, palette).join('\n')).toMatch(/feature \d+ \(ring\) paints outside the hull/);
    const kit = [...art.recipes.values()].find((r) => r.kind === 'kit')!;
    expect(validateRecipe({ ...kit, magitech: m }, palette).join('\n')).toMatch(/only hulls, stations, buildings and drones/);
  });
});
