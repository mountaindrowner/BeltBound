/**
 * node tools/art/symmetry-check.ts <recipe id | recipe.json | image.png> [more ...] [--max-step N] [--strict]
 *
 * Mirror-symmetry check for a sprite drawn as an exact mirror about its vertical centre line (M7-ROSTER-03-BELL and
 * M7-ROSTER-03-VOW; owner, 2026-12-11: "they're not symmetrical in some ways"). It compiles each recipe exactly as
 * `art:compile` does (shaded rows, outline, Magitech layer) and checks every pixel against its mirror image (x and
 * width - 1 - x):
 * - **mask:** the opaque pixels are an exact mirror (both opaque or both transparent);
 * - **colour:** each mirrored pair is the same colour, or two tones of the same palette ramp at most `--max-step`
 *   (default 1) apart, which is the most the upper-left light may change between the two sides.
 * An odd width's middle column is its own mirror. A PNG is checked as it is.
 *
 * Magitech crystals (ward stone, gems) are faceted by the game-wide crystal rule, lit from the upper-left whichever
 * side they sit on (art/style/depth-and-shapes.md §3, tools/art/lib/magitech.ts). So, for a recipe, a pair whose
 * colours fail only because one of its pixels is Magitech paint is counted as exempt, not failing; its mask is
 * still checked, and `--strict` checks its colours too.
 *
 * Prints the counts and the first failing pairs; exits 1 on a failure. Read-only. Self-contained on purpose (only the
 * shared recipe compiler, raster and palette are imported).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Palette } from './lib/palette.ts';
import { Raster } from './lib/raster.ts';
import { rasterizeRecipe, recipeMagitech, spriteRecipeSchema, type SpriteRecipe } from './lib/sprite-recipe.ts';

export interface SymmetryImage {
  readonly width: number;
  readonly height: number;
  /** RGBA, row-major. */
  readonly data: ArrayLike<number>;
}

export interface SymmetryIssue {
  readonly kind: 'mask' | 'colour';
  /** The left pixel of the pair and its mirror column. */
  readonly x: number;
  readonly y: number;
  readonly mx: number;
  readonly left: string;
  readonly right: string;
}

export interface SymmetryReport {
  /** Mirrored pairs where both pixels are opaque. */
  readonly pairs: number;
  readonly exact: number;
  /** Pairs within `maxStep` tones of one ramp but not the same colour. */
  readonly stepped: number;
  /** Pairs whose colours would fail but that the exemption covers (Magitech crystal paint). */
  readonly exempt: number;
  readonly issues: readonly SymmetryIssue[];
  readonly ok: boolean;
}

const hexAt = (d: ArrayLike<number>, i: number): string => (d[i + 3] === 0 ? 'none' : `#${[d[i]!, d[i + 1]!, d[i + 2]!].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`);

/** Every (ramp, tone) a colour appears as (a colour may sit in more than one ramp). */
export function rampIndex(ramps: Readonly<Record<string, readonly string[]>>): Map<string, [string, number][]> {
  const out = new Map<string, [string, number][]>();
  for (const [name, list] of Object.entries(ramps)) {
    list.forEach((hex, tone) => {
      const at = out.get(hex.toUpperCase()) ?? [];
      at.push([name, tone]);
      out.set(hex.toUpperCase(), at);
    });
  }
  return out;
}

/** True when two colours are tones of one ramp at most `maxStep` apart. */
function nearTones(index: ReadonlyMap<string, [string, number][]>, a: string, b: string, maxStep: number): boolean {
  for (const [ra, ta] of index.get(a) ?? []) for (const [rb, tb] of index.get(b) ?? []) if (ra === rb && Math.abs(ta - tb) <= maxStep) return true;
  return false;
}

/**
 * Checks an image for mirror symmetry about its vertical centre line. `exempt(x, y)`, when given, excuses a pair's
 * colour failure if it holds for either pixel of the pair; the mask is always checked.
 */
export function checkSymmetry(img: SymmetryImage, ramps: Readonly<Record<string, readonly string[]>>, maxStep = 1, exempt: ((x: number, y: number) => boolean) | null = null): SymmetryReport {
  const index = rampIndex(ramps);
  const issues: SymmetryIssue[] = [];
  let pairs = 0;
  let exact = 0;
  let stepped = 0;
  let excused = 0;
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < Math.floor(img.width / 2); x++) {
      const mx = img.width - 1 - x;
      const left = hexAt(img.data, (y * img.width + x) * 4);
      const right = hexAt(img.data, (y * img.width + mx) * 4);
      if ((left === 'none') !== (right === 'none')) {
        issues.push({ kind: 'mask', x, y, mx, left, right });
        continue;
      }
      if (left === 'none') continue;
      pairs++;
      if (left === right) exact++;
      else if (nearTones(index, left, right, maxStep)) stepped++;
      else if (exempt && (exempt(x, y) || exempt(mx, y))) excused++;
      else issues.push({ kind: 'colour', x, y, mx, left, right });
    }
  }
  return { pairs, exact, stepped, exempt: excused, issues, ok: issues.length === 0 };
}

/** Finds a sprite recipe by id under `root` (art/recipes), or null. */
export function findRecipe(root: string, id: string): string | null {
  for (const entry of readdirSync(root, { withFileTypes: true, recursive: true }).sort((a, b) => join(a.parentPath, a.name).localeCompare(join(b.parentPath, b.name)))) {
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

/** The compiled sprite of a recipe and the pixels (y * width + x) its Magitech layer paints. */
export function recipeImage(recipe: SpriteRecipe, palette: Palette): { image: Raster; magitech: Set<number> } {
  return { image: rasterizeRecipe(recipe, palette), magitech: new Set(recipeMagitech(recipe, palette).paint.keys()) };
}

function main(argv: readonly string[]): number {
  const root = resolve(import.meta.dirname, '../..');
  const palette = Palette.load(join(root, 'art/style/palette.json'));
  const stepAt = argv.indexOf('--max-step');
  const maxStep = stepAt >= 0 ? Number(argv[stepAt + 1]) : 1;
  const strict = argv.includes('--strict');
  const targets = argv.filter((a, i) => !a.startsWith('--') && (stepAt < 0 || i !== stepAt + 1));
  if (targets.length === 0 || !Number.isInteger(maxStep) || maxStep < 0) {
    console.error('usage: node tools/art/symmetry-check.ts <recipe id | recipe.json | image.png> [...] [--max-step N] [--strict]');
    return 2;
  }
  let failed = false;
  for (const target of targets) {
    let image: SymmetryImage;
    let label: string;
    let exempt: ((x: number, y: number) => boolean) | null = null;
    if (target.endsWith('.png')) {
      image = Raster.fromPng(readFileSync(target));
      label = target;
    } else {
      const path = target.endsWith('.json') ? resolve(target) : findRecipe(join(root, 'art/recipes'), target);
      if (!path) {
        console.error(`${target}: no recipe with that id under art/recipes`);
        failed = true;
        continue;
      }
      const recipe = spriteRecipeSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
      const built = recipeImage(recipe, palette);
      image = built.image;
      label = recipe.id;
      if (!strict) exempt = (x, y) => built.magitech.has(y * built.image.width + x);
    }
    const r = checkSymmetry(image, palette.data.ramps, maxStep, exempt);
    const excused = r.exempt > 0 ? `, ${r.exempt} Magitech crystal pairs exempt (--strict to test them)` : '';
    console.log(`${label} ${image.width}x${image.height}: ${r.ok ? 'PASS' : 'FAIL'} — ${r.pairs} opaque mirrored pairs, ${r.exact} exact, ${r.stepped} within ${maxStep} tone of one ramp${excused}, ${r.issues.length} failing`);
    for (const i of r.issues.slice(0, 12)) console.log(`  ${i.kind} at (${i.x},${i.y}) vs (${i.mx},${i.y}): ${i.left} | ${i.right}`);
    if (!r.ok) failed = true;
  }
  return failed ? 1 : 0;
}

if (import.meta.main) process.exit(main(process.argv.slice(2)));
