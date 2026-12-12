import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Palette } from '../../tools/art/lib/palette.ts';
import { rasterizeRecipe, spriteRecipeSchema } from '../../tools/art/lib/sprite-recipe.ts';
import { checkSymmetry, findRecipe, recipeImage, type SymmetryImage } from '../../tools/art/symmetry-check.ts';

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

/**
 * M7-ROSTER-03-MURMUR (owner, 2026-12-11: "the bird one, it's like not symmetrical at all"): the redrawn Murmur, lit from
 * straight above, is an exact mirror; only the ward stone, which the Magitech layer lights from the upper-left, differs
 * from its mirror, and by one tone. The rejected drawing (06e1acf) fails the same check.
 */
describe('the redrawn Murmur (M7-ROSTER-03-MURMUR)', () => {
  const root = join(import.meta.dirname, '../..');
  const palette = Palette.load(join(root, 'art/style/palette.json'));
  const compile = (text: string) => rasterizeRecipe(spriteRecipeSchema.parse(JSON.parse(text)), palette);
  const sprite = compile(readFileSync(join(root, 'art/recipes/hulls/murmur.json'), 'utf8'));

  it('passes as compiled, mask and colour', () => {
    const r = checkSymmetry(sprite, palette.data.ramps);
    expect(r.issues).toEqual([]);
    expect(r.pairs).toBeGreaterThan(600);
  });

  it('differs from its mirror only in the ward stone (x 27..30, y 34..38), within one tone', () => {
    const r = checkSymmetry(sprite, palette.data.ramps, 0);
    expect(r.issues.length).toBeLessThanOrEqual(4);
    for (const i of r.issues) {
      expect(i.kind).toBe('colour');
      expect(i.x).toBeGreaterThanOrEqual(27);
      expect(i.x).toBeLessThanOrEqual(30);
      expect(i.y).toBeGreaterThanOrEqual(34);
      expect(i.y).toBeLessThanOrEqual(38);
    }
  });

  it('was not symmetric before the redraw (the rejected drawing at 06e1acf)', () => {
    let old: string;
    try {
      old = execFileSync('git', ['-C', root, 'show', '06e1acf:art/recipes/hulls/murmur.json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    } catch {
      return; // a shallow checkout without that commit: nothing to compare
    }
    expect(checkSymmetry(compile(old), palette.data.ramps).ok).toBe(false);
  });
});

/**
 * M7-ROSTER-03-VOW (owner, 2026-12-11: "not symmetrical in some ways"): the Magitech exemption, colours on more than
 * one ramp, and the redrawn Vow. The Vow's ward stone and shoulder gems are faceted by the game-wide crystal rule (lit
 * from the upper-left whichever side they sit on), so their colour failures are exempt by default; their mask is not.
 */
describe('the Magitech exemption and the redrawn Vow (M7-ROSTER-03-VOW)', () => {
  it('excuses a colour failure where exempt, counts it, and still fails the mask there', () => {
    const img = image(['g3g2g2g2g2g1', 'g2g2g2g2g2..']);
    const r = checkSymmetry(img, RAMPS, 1, (x) => x === 0);
    expect(r.exempt).toBe(1);
    expect(r.issues).toEqual([{ kind: 'mask', x: 0, y: 1, mx: 5, left: '#808080', right: 'none' }]);
    // A pair that would pass anyway is not counted as exempt.
    expect(checkSymmetry(image(['g2g2']), RAMPS, 1, () => true).exempt).toBe(0);
  });

  it('compares a colour by every ramp it sits on', () => {
    const shared = { a: ['#000001', '#000002'], b: ['#000002', '#000003'] };
    const px = (hex: string) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16), 255];
    const pair = (l: string, r: string): SymmetryImage => ({ width: 2, height: 1, data: [...px(l), ...px(r)] });
    expect(checkSymmetry(pair('#000002', '#000003'), shared).stepped).toBe(1);
    expect(checkSymmetry(pair('#000001', '#000003'), shared).ok).toBe(false);
    expect(checkSymmetry(pair('#123456', '#123457'), shared).ok).toBe(false);
  });

  it('passes the Vow as compiled, the crystals the only exemption; strict, only crystal pixels fail', () => {
    const root = join(import.meta.dirname, '../..');
    const palette = Palette.load(join(root, 'art/style/palette.json'));
    const path = findRecipe(join(root, 'art/recipes'), 'hull.klykk.vow');
    expect(path).not.toBeNull();
    const { image: sprite, magitech } = recipeImage(spriteRecipeSchema.parse(JSON.parse(readFileSync(path!, 'utf8'))), palette);
    const crystal = (x: number, y: number) => magitech.has(y * sprite.width + x);
    const r = checkSymmetry(sprite, palette.data.ramps, 1, crystal);
    expect(r.issues).toEqual([]);
    expect(r.pairs).toBeGreaterThan(1000);
    expect(r.exempt).toBeLessThan(10);
    const strict = checkSymmetry(sprite, palette.data.ramps);
    expect(strict.issues.length).toBe(r.exempt);
    for (const i of strict.issues) expect(i.kind === 'colour' && (crystal(i.x, i.y) || crystal(i.mx, i.y))).toBe(true);
  });
});
