import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Palette } from '../../tools/art/lib/palette.ts';
import { Raster } from '../../tools/art/lib/raster.ts';
import { spriteRecipeSchema } from '../../tools/art/lib/sprite-recipe.ts';
import { checkSymmetry, findRecipe, recipeImage, withinOneStep, rampIndex } from '../../tools/art/symmetry-check.ts';

// M7-ROSTER-03-VOW: the mirror symmetry gate (tools/art/symmetry-check.ts). Owner, 2026-12-11: the new ships were "not
// symmetrical in some ways"; a mirrored ship's mask must be an exact mirror and each mirrored pair the same colour or
// the same ramp within one step.
const ROOT = join(import.meta.dirname, '../..');
const palette = Palette.load(join(ROOT, 'art/style/palette.json'));
const ramps = palette.data.ramps;
const steel = (t: number) => palette.colour('steel', t);
const brass = (t: number) => palette.colour('klykk-brass', t);

/** A 6x3 image from rows of tokens: '.' empty, 's0'..'s4' steel, 'b0'..'b4' brass. */
function image(rows: string[][]): Raster {
  const r = new Raster(rows[0]!.length, rows.length);
  rows.forEach((row, y) =>
    row.forEach((t, x) => {
      if (t === '.') return;
      r.set(x, y, t[0] === 's' ? steel(Number(t[1])) : brass(Number(t[1])));
    }),
  );
  return r;
}

describe('symmetry-check (M7-ROSTER-03-VOW)', () => {
  it('passes an exact mirror', () => {
    const r = checkSymmetry(image([['.', 's2', 'b3', 'b3', 's2', '.'], ['s1', 's2', 's3', 's3', 's2', 's1']]), ramps);
    expect(r.pass).toBe(true);
    expect([r.pairs, r.exact, r.oneStep]).toEqual([5, 5, 0]);
  });

  it('fails a pixel on one side only (the mask), even where the colours would pass', () => {
    const r = checkSymmetry(image([['s2', 's2', 's2', 's2', 's2', '.']]), ramps);
    expect(r.pass).toBe(false);
    expect(r.maskMismatches).toEqual([{ x: 0, y: 0 }]);
  });

  it('allows one ramp step of light across the axis, never two, never another ramp', () => {
    expect(checkSymmetry(image([['s3', 's2', 's2', 's2', 's2', 's2']]), ramps).pass).toBe(true);
    const two = checkSymmetry(image([['s4', 's2', 's2', 's2', 's2', 's2']]), ramps);
    expect(two.pass).toBe(false);
    expect(two.colourMismatches).toHaveLength(1);
    const other = checkSymmetry(image([['b2', 's2', 's2', 's2', 's2', 's2']]), ramps);
    expect(other.pass).toBe(false);
  });

  it('compares a colour by every ramp it sits on, and rejects colours off the palette', () => {
    const index = rampIndex({ a: ['#000001', '#000002'], b: ['#000002', '#000003'] });
    expect(withinOneStep('#000002', '#000003', index)).toBe('step');
    expect(withinOneStep('#000001', '#000003', index)).toBe(false);
    expect(withinOneStep('#123456', '#123457', index)).toBe(false);
  });

  it('skips the colour test where exempt, but still tests the mask there', () => {
    const img = image([['s4', 's2', 's2', 's2', 's2', 's2'], ['s2', 's2', 's2', 's2', 's2', '.']]);
    const r = checkSymmetry(img, ramps, (x) => x === 0);
    expect(r.colourMismatches).toEqual([]);
    expect(r.exempt).toBe(1);
    expect(r.maskMismatches).toHaveLength(1);
  });

  it('passes the redrawn Vow: an exact mirror, the Magitech crystals (lit by the game-wide rule) the only exemption', () => {
    const path = findRecipe(join(ROOT, 'art/recipes'), 'hull.klykk.vow');
    expect(path).not.toBeNull();
    const recipe = spriteRecipeSchema.parse(JSON.parse(readFileSync(path!, 'utf8')));
    const { image: sprite, magitech } = recipeImage(recipe, palette);
    const r = checkSymmetry(sprite, ramps, (x, y) => magitech.has(y * sprite.width + x));
    expect(r.maskMismatches).toEqual([]);
    expect(r.colourMismatches).toEqual([]);
    expect(r.exempt).toBeLessThan(40);
  });
});
