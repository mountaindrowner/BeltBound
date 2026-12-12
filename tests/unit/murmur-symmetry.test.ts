import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Palette } from '../../tools/art/lib/palette.ts';
import { rasterizeRecipe, spriteRecipeSchema } from '../../tools/art/lib/sprite-recipe.ts';
import { checkSymmetry, colourTable, rampSteps, type Pixels } from '../../tools/art/symmetry-check.ts';

/**
 * M7-ROSTER-03 (owner, 2026-12-11: "they're not symmetrical in some ways ... the bird one, it's like not symmetrical
 * at all"): tools/art/symmetry-check.ts, and the redrawn Murmur held to it.
 */
const ROOT = resolve(import.meta.dirname, '../..');
const ramps = (JSON.parse(readFileSync(join(ROOT, 'art/style/palette.json'), 'utf8')) as { ramps: Record<string, string[]> }).ramps;
const table = colourTable(ramps);
const palette = Palette.load(join(ROOT, 'art/style/palette.json'));

/** A synthetic sprite from rows of single characters, each mapped to a hex colour ('.' transparent). */
function pixels(rows: readonly string[], colours: Readonly<Record<string, string>>): Pixels {
  const width = rows[0]!.length;
  const data = new Uint8Array(width * rows.length * 4);
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    const c = parseInt(colours[ch]!.slice(1), 16);
    data.set([(c >> 16) & 255, (c >> 8) & 255, c & 255, 255], (y * width + x) * 4);
  }));
  return { width, height: rows.length, data };
}
const dusk = ramps['morrow-dusk']!;
const C = { a: dusk[1]!, b: dusk[2]!, c: dusk[3]!, d: dusk[4]!, s: ramps['steel']![2]! };

describe('symmetry check (tools/art/symmetry-check.ts)', () => {
  it('passes an exact mirror, odd and even widths', () => {
    expect(checkSymmetry(pixels(['.abba.', 'cabbac'], C), table).ok).toBe(true);
    expect(checkSymmetry(pixels(['.aba.', 'cbsbc'], C), table).ok).toBe(true);
  });

  it('fails a mask that is not a mirror, naming the pixel', () => {
    const r = checkSymmetry(pixels(['.abba.', 'cabba.'], C), table);
    expect(r.ok).toBe(false);
    expect(r.issues).toEqual([expect.objectContaining({ kind: 'mask', x: 0, y: 1, mirrorX: 5 })]);
  });

  it('allows one ramp step on a pair (broad-face light), not two, and never a different ramp', () => {
    const oneStep = checkSymmetry(pixels(['bbbaaa'], { a: C.b, b: C.c }), table);
    expect(oneStep.ok).toBe(true);
    expect(oneStep.stepped).toBe(3);
    expect(checkSymmetry(pixels(['bbbaaa'], { a: C.b, b: C.c }), table, 0).ok).toBe(false);
    const farApart = checkSymmetry(pixels(['ab..ba', 'd....a'], C), table);
    expect(farApart.ok).toBe(false);
    expect(farApart.issues[0]).toEqual(expect.objectContaining({ kind: 'colour', x: 0, y: 1, mirrorX: 5 }));
    expect(farApart.issues[0]!.detail).toMatch(/3 ramp steps/);
    const otherRamp = checkSymmetry(pixels(['sbbb'], C), table);
    expect(otherRamp.ok).toBe(false);
    expect(otherRamp.issues[0]!.detail).toMatch(/different ramps/);
  });

  it('measures ramp steps on a shared ramp only', () => {
    const hex = (h: string): number => parseInt(h.slice(1), 16);
    expect(rampSteps(hex(dusk[0]!), hex(dusk[4]!), table)).toBe(4);
    expect(rampSteps(hex(dusk[2]!), hex(ramps['steel']![2]!), table)).toBe(null);
  });
});

describe('the redrawn Murmur is an exact mirror (M7-ROSTER-03)', () => {
  const recipe = spriteRecipeSchema.parse(JSON.parse(readFileSync(join(ROOT, 'art/recipes/hulls/murmur.json'), 'utf8')));
  const sprite = rasterizeRecipe(recipe, palette);

  it('has a mirrored mask and every mirrored pair within a tone of the same ramp', () => {
    const r = checkSymmetry(sprite, table);
    expect(r.issues).toEqual([]);
    expect(r.pairs).toBeGreaterThan(600);
  });

  it('differs from its mirror only in the ward stone, lit from the upper-left by the Magitech layer', () => {
    // Lit from straight above: the drawing itself is exact; only the compiler-painted ward stone and its clasp
    // (x 27..30, y 34..38) take the house light, and stay within one tone of their mirror.
    const r = checkSymmetry(sprite, table, 0);
    for (const i of r.issues) {
      expect(i.x).toBeGreaterThanOrEqual(27);
      expect(i.x).toBeLessThanOrEqual(30);
      expect(i.y).toBeGreaterThanOrEqual(34);
      expect(i.y).toBeLessThanOrEqual(38);
    }
    expect(r.issues.length).toBeLessThanOrEqual(4);
  });

  it('was not before the redraw (the rejected drawing at 06e1acf fails the same check)', () => {
    let old: string;
    try {
      old = execFileSync('git', ['-C', ROOT, 'show', '06e1acf:art/recipes/hulls/murmur.json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    } catch {
      return; // a shallow checkout without that commit: nothing to compare
    }
    const before = rasterizeRecipe(spriteRecipeSchema.parse(JSON.parse(old)), palette);
    expect(checkSymmetry(before, table).ok).toBe(false);
  });
});
