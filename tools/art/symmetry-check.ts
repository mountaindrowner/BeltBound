/**
 * node tools/art/symmetry-check.ts <sprite-id | recipe.json | image.png> [--strict]
 *
 * Mirror symmetry gate (M7-ROSTER-03; owner, 2026-12-11: "they're not symmetrical in some ways"). A ship drawn as a
 * mirror must be one about its vertical centre line (column x reflects to width - 1 - x):
 * - the opaque mask is an exact mirror (no pixel, outline included, on one side only);
 * - every mirrored pixel pair is the same colour, or the same palette ramp within one tone step (the one allowance
 *   for light: a broad face may sit one step lighter on the lit side; nothing may move, appear or vanish).
 *
 * For a recipe (or a sprite id, found under art/recipes) the compiled sprite is checked. The Magitech layer's crystal
 * pixels (ward stone, gems) are faceted by the game-wide crystal rule, lit from the upper-left whichever side they sit
 * on (art/style/depth-and-shapes.md §3, tools/art/lib/magitech.ts), so their colours are exempt by default and
 * counted in the report; their mask is still checked. `--strict` checks them too. A PNG is checked as it is.
 * Exits 1 when the check fails. Read-only. Self-contained: only the palette and recipe readers are shared.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Palette } from './lib/palette.ts';
import { Raster } from './lib/raster.ts';
import { rasterizeRecipe, recipeMagitech, spriteRecipeSchema, type SpriteRecipe } from './lib/sprite-recipe.ts';

/** An RGBA image, row-major, 4 bytes a pixel. */
export interface SymmetryImage {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;
}

export interface SymmetryPair {
  readonly x: number;
  readonly y: number;
  readonly left: string;
  readonly right: string;
}

export interface SymmetryReport {
  readonly width: number;
  readonly height: number;
  /** Opaque pixels in the image. */
  readonly opaque: number;
  /** Pixels opaque on one side of the axis but not at their mirror (left-half coordinates). */
  readonly maskMismatches: readonly { readonly x: number; readonly y: number }[];
  /** Mirrored pairs (both opaque) compared, centre column excluded for odd widths. */
  readonly pairs: number;
  /** Pairs of identical colour. */
  readonly exact: number;
  /** Pairs on one ramp, one tone apart. */
  readonly oneStep: number;
  /** Pairs skipped by the exemption (both opaque, either exempt). */
  readonly exempt: number;
  /** Pairs that differ by more than a step, or across ramps (left-half coordinates). */
  readonly colourMismatches: readonly SymmetryPair[];
  readonly pass: boolean;
}

/** Colour (#RRGGBB) to every ramp and tone it appears at. */
export function rampIndex(ramps: Readonly<Record<string, readonly string[]>>): Map<string, { ramp: string; tone: number }[]> {
  const out = new Map<string, { ramp: string; tone: number }[]>();
  for (const [ramp, colours] of Object.entries(ramps)) {
    colours.forEach((hex, tone) => {
      const key = hex.toUpperCase();
      out.set(key, [...(out.get(key) ?? []), { ramp, tone }]);
    });
  }
  return out;
}

const hexAt = (img: SymmetryImage, x: number, y: number): string => {
  const i = (y * img.width + x) * 4;
  return '#' + [img.data[i]!, img.data[i + 1]!, img.data[i + 2]!].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
};

/** True when two colours are the same, or the same ramp at most one tone apart. */
export function withinOneStep(a: string, b: string, index: ReadonlyMap<string, readonly { ramp: string; tone: number }[]>): 'exact' | 'step' | false {
  if (a === b) return 'exact';
  const sa = index.get(a) ?? [];
  const sb = index.get(b) ?? [];
  for (const p of sa) for (const q of sb) if (p.ramp === q.ramp && Math.abs(p.tone - q.tone) <= 1) return 'step';
  return false;
}

/**
 * Checks an image for mirror symmetry about its vertical centre line. `exempt(x, y)` skips the colour test of a pair
 * when it holds for either pixel of it (the mask is always tested).
 */
export function checkSymmetry(img: SymmetryImage, ramps: Readonly<Record<string, readonly string[]>>, exempt: (x: number, y: number) => boolean = () => false): SymmetryReport {
  const index = rampIndex(ramps);
  const { width: w, height: h } = img;
  const alpha = (x: number, y: number): boolean => img.data[(y * w + x) * 4 + 3]! !== 0;
  const maskMismatches: { x: number; y: number }[] = [];
  const colourMismatches: SymmetryPair[] = [];
  let opaque = 0;
  let pairs = 0;
  let exact = 0;
  let oneStep = 0;
  let skipped = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) if (alpha(x, y)) opaque++;
    for (let x = 0; x < Math.floor(w / 2); x++) {
      const m = w - 1 - x;
      const a = alpha(x, y);
      const b = alpha(m, y);
      if (a !== b) {
        maskMismatches.push({ x, y });
        continue;
      }
      if (!a) continue;
      pairs++;
      if (exempt(x, y) || exempt(m, y)) {
        skipped++;
        continue;
      }
      const left = hexAt(img, x, y);
      const right = hexAt(img, m, y);
      const same = withinOneStep(left, right, index);
      if (same === 'exact') exact++;
      else if (same === 'step') oneStep++;
      else colourMismatches.push({ x, y, left, right });
    }
  }
  return { width: w, height: h, opaque, maskMismatches, pairs, exact, oneStep, exempt: skipped, colourMismatches, pass: maskMismatches.length === 0 && colourMismatches.length === 0 };
}

/** Finds a sprite recipe by id under `root` (art/recipes), or null. */
export function findRecipe(root: string, id: string): string | null {
  for (const entry of readdirSync(root, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
    const path = join(entry.parentPath, entry.name);
    try {
      const data = JSON.parse(readFileSync(path, 'utf8')) as { id?: unknown; rows?: unknown };
      if (data.id === id && Array.isArray(data.rows)) return path;
    } catch {
      // Not a JSON recipe: skip it.
    }
  }
  return null;
}

/** The compiled sprite of a recipe and the cells its Magitech layer paints. */
export function recipeImage(recipe: SpriteRecipe, palette: Palette): { image: Raster; magitech: Set<number> } {
  return { image: rasterizeRecipe(recipe, palette), magitech: new Set(recipeMagitech(recipe, palette).paint.keys()) };
}

function main(argv: readonly string[]): number {
  const root = resolve(import.meta.dirname, '../..');
  const target = argv.find((a) => !a.startsWith('--'));
  const strict = argv.includes('--strict');
  if (!target) {
    console.error('usage: node tools/art/symmetry-check.ts <sprite-id | recipe.json | image.png> [--strict]');
    return 2;
  }
  const palette = Palette.load(join(root, 'art/style/palette.json'));
  let image: SymmetryImage;
  let exempt: (x: number, y: number) => boolean = () => false;
  let label = target;
  if (target.endsWith('.png')) {
    image = Raster.fromPng(readFileSync(target));
  } else {
    const path = target.endsWith('.json') ? target : findRecipe(join(root, 'art/recipes'), target);
    if (!path) {
      console.error(`symmetry-check: no recipe with id ${target} under art/recipes`);
      return 2;
    }
    const recipe = spriteRecipeSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
    const built = recipeImage(recipe, palette);
    image = built.image;
    label = `${recipe.id} (${path.replace(root + '/', '')})`;
    if (!strict) exempt = (x, y) => built.magitech.has(y * image.width + x);
  }
  const r = checkSymmetry(image, palette.data.ramps, exempt);
  console.log(`symmetry-check ${label}: ${r.width}x${r.height}, ${r.opaque} opaque pixels`);
  console.log(`  mask: ${r.maskMismatches.length === 0 ? 'exact mirror' : `${r.maskMismatches.length} pixels without a mirror`}`);
  console.log(`  colour: ${r.pairs} mirrored pairs: ${r.exact} identical, ${r.oneStep} one tone step apart on one ramp, ${r.exempt} Magitech crystal pairs exempt${strict ? '' : ' (--strict to test them)'}, ${r.colourMismatches.length} mismatched`);
  for (const p of r.maskMismatches.slice(0, 12)) console.log(`  mask mismatch at ${p.x},${p.y} / ${r.width - 1 - p.x},${p.y}`);
  for (const p of r.colourMismatches.slice(0, 12)) console.log(`  colour mismatch at ${p.x},${p.y} ${p.left} / ${r.width - 1 - p.x},${p.y} ${p.right}`);
  console.log(`  ${r.pass ? 'PASS' : 'FAIL'}`);
  return r.pass ? 0 : 1;
}

if (import.meta.main) process.exit(main(process.argv.slice(2)));
