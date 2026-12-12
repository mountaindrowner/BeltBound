import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Palette } from '../../tools/art/lib/palette.ts';
import { rasterizeRecipe, spriteRecipeSchema } from '../../tools/art/lib/sprite-recipe.ts';
import { checkSymmetry, type SymmetryImage } from '../../tools/art/symmetry-check.ts';

// M7-ROSTER-03-BELL: the mirror-symmetry check (tools/art/symmetry-check.ts). Mask is an exact mirror; each mirrored
// pair is the same colour or one tone apart on one ramp (the upper-left light), never more, never another ramp.
const RAMPS = { grey: ['#101010', '#404040', '#808080', '#C0C0C0'], blue: ['#000040', '#0000A0', '#0000FF'] } as const;

/** A sprite from rows of ramp-tone codes: '.' clear, 'g0'-'g3' grey, 'b0'-'b2' blue, two characters per pixel. */
function image(rows: readonly string[]): SymmetryImage {
  const width = rows[0]!.length / 2;
  const data = new Uint8Array(width * rows.length * 4);
  rows.forEach((row, y) => {
    for (let x = 0; x < width; x++) {
      const code = row.slice(x * 2, x * 2 + 2);
      if (code === '..') continue;
      const hex = (code[0] === 'g' ? RAMPS.grey : RAMPS.blue)[Number(code[1])]!;
      const i = (y * width + x) * 4;
      data.set([parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16), 255], i);
    }
  });
  return { width, height: rows.length, data };
}

describe('symmetry check (M7-ROSTER-03-BELL)', () => {
  it('passes an exact mirror, even and odd widths', () => {
    const even = checkSymmetry(image(['..g2g2..', 'g1b2b2g1', '..g0g0..']), RAMPS);
    expect(even.ok).toBe(true);
    expect(even.exact).toBe(even.pairs);
    // An odd width's middle column is its own mirror.
    expect(checkSymmetry(image(['..b1..', 'g2g3g2']), RAMPS).ok).toBe(true);
  });

  it('allows a pair one tone apart on one ramp (the upper-left light), and counts it', () => {
    const r = checkSymmetry(image(['g3g2g2g2', 'g2b2b1g1']), RAMPS);
    expect(r.ok).toBe(true);
    expect(r.stepped).toBe(3);
  });

  it('fails a pair two tones apart, or on two ramps', () => {
    const twoSteps = checkSymmetry(image(['g3g1']), RAMPS);
    expect(twoSteps.ok).toBe(false);
    expect(twoSteps.issues[0]).toMatchObject({ kind: 'colour', x: 0, y: 0, mx: 1 });
    expect(checkSymmetry(image(['g2b2']), RAMPS).ok).toBe(false);
    // With a wider tolerance the two-step pair passes, the two-ramp pair never does.
    expect(checkSymmetry(image(['g3g1']), RAMPS, 2).ok).toBe(true);
    expect(checkSymmetry(image(['g2b2']), RAMPS, 5).ok).toBe(false);
  });

  it('fails a mask that is not an exact mirror (a detail on one side only)', () => {
    const r = checkSymmetry(image(['g2g2g2..', 'g2g2g2g2']), RAMPS);
    expect(r.ok).toBe(false);
    expect(r.issues).toEqual([{ kind: 'mask', x: 0, y: 0, mx: 3, left: '#808080', right: 'none' }]);
  });

  it('passes the Bell hull as compiled (shaded rows, outline and the Magitech layer)', () => {
    const root = join(import.meta.dirname, '../..');
    const palette = Palette.load(join(root, 'art/style/palette.json'));
    const recipe = spriteRecipeSchema.parse(JSON.parse(readFileSync(join(root, 'art/recipes/hulls/bell.json'), 'utf8')));
    const r = checkSymmetry(rasterizeRecipe(recipe, palette), palette.data.ramps);
    expect(r.issues).toEqual([]);
    expect(r.pairs).toBeGreaterThan(600);
  });
});
