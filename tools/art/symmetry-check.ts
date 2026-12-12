/**
 * node tools/art/symmetry-check.ts [recipe-or-id ...] [--steps N]
 *
 * M7-ROSTER-03 (owner, 2026-12-11: "they're not symmetrical in some ways ... the bird one, it's like not symmetrical at
 * all"): checks that a hull is an exact mirror about its vertical centre line, as drawn (shaded rows, outline and the
 * Magitech layer, i.e. the sprite the game packs). Two rules:
 * - the opaque mask is an exact mirror: pixel (x, y) is opaque exactly when (w - 1 - x, y) is;
 * - each mirrored pair is the same colour, or two tones of the same palette ramp at most `steps` apart (default 1:
 *   light may make one side a step lighter on a broad face, never move, add or remove a detail).
 * It prints every failing pair and how many pairs differ by a tone, and exits 1 on any failure.
 *
 * Arguments are hull recipe paths (art/recipes/hulls/x.json) or sprite ids (hull.morrow.murmur); with none it checks the
 * Murmur. Self-contained: the check itself (`checkSymmetry`) takes plain RGBA data and a colour table, so tests can feed
 * it synthetic rasters. Read-only.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** RGBA pixels, row-major, 4 bytes a pixel (the shape of tools/art/lib/raster.ts Raster). */
export interface Pixels {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;
}

/** Where a colour sits in the palette: every (ramp, tone) it appears as. */
export type ColourTable = ReadonlyMap<number, readonly { readonly ramp: string; readonly tone: number }[]>;

export interface SymmetryIssue {
  readonly kind: 'mask' | 'colour';
  readonly x: number;
  readonly y: number;
  readonly mirrorX: number;
  readonly detail: string;
}

export interface SymmetryReport {
  readonly ok: boolean;
  readonly pairs: number;
  /** Mirrored opaque pairs that are not the same colour but are within the allowed ramp steps. */
  readonly stepped: number;
  readonly issues: readonly SymmetryIssue[];
}

const rgbAt = (p: Pixels, x: number, y: number): number => {
  const i = (y * p.width + x) * 4;
  return (p.data[i]! << 16) | (p.data[i + 1]! << 8) | p.data[i + 2]!;
};
const alphaAt = (p: Pixels, x: number, y: number): number => p.data[(y * p.width + x) * 4 + 3]!;
const hex = (c: number): string => `#${c.toString(16).padStart(6, '0').toUpperCase()}`;

/** A colour table from a palette file's `ramps` ({ name: ["#RRGGBB", ...] }). */
export function colourTable(ramps: Readonly<Record<string, readonly string[]>>): ColourTable {
  const out = new Map<number, { ramp: string; tone: number }[]>();
  for (const [ramp, tones] of Object.entries(ramps)) {
    tones.forEach((h, tone) => {
      const c = parseInt(h.slice(1, 7), 16);
      const list = out.get(c) ?? [];
      list.push({ ramp, tone });
      out.set(c, list);
    });
  }
  return out;
}

/** Fewest tone steps between two colours on a shared ramp, or null when they share no ramp. */
export function rampSteps(a: number, b: number, table: ColourTable): number | null {
  if (a === b) return 0;
  let best: number | null = null;
  for (const p of table.get(a) ?? []) {
    for (const q of table.get(b) ?? []) {
      if (p.ramp !== q.ramp) continue;
      const d = Math.abs(p.tone - q.tone);
      if (best === null || d < best) best = d;
    }
  }
  return best;
}

/** Check mirror symmetry about the vertical centre line (column x mirrors to width - 1 - x). */
export function checkSymmetry(p: Pixels, table: ColourTable, steps = 1): SymmetryReport {
  const issues: SymmetryIssue[] = [];
  let pairs = 0;
  let stepped = 0;
  const half = Math.ceil(p.width / 2);
  for (let y = 0; y < p.height; y++) {
    for (let x = 0; x < half; x++) {
      const mx = p.width - 1 - x;
      const a = alphaAt(p, x, y) !== 0;
      const b = alphaAt(p, mx, y) !== 0;
      if (a !== b) {
        issues.push({ kind: 'mask', x, y, mirrorX: mx, detail: `opaque on the ${a ? 'left' : 'right'} only` });
        continue;
      }
      if (!a || mx === x) continue;
      pairs++;
      const ca = rgbAt(p, x, y);
      const cb = rgbAt(p, mx, y);
      if (ca === cb) continue;
      const d = rampSteps(ca, cb, table);
      if (d !== null && d <= steps) {
        stepped++;
        continue;
      }
      issues.push({ kind: 'colour', x, y, mirrorX: mx, detail: `${hex(ca)} vs ${hex(cb)}: ${d === null ? 'different ramps' : `${d} ramp steps apart`}` });
    }
  }
  return { ok: issues.length === 0, pairs, stepped, issues };
}

/** One line per issue, then a summary. */
export function formatReport(name: string, r: SymmetryReport): string {
  const lines = r.issues.slice(0, 40).map((i) => `  ${i.kind} (${i.x},${i.y}) / (${i.mirrorX},${i.y}): ${i.detail}`);
  if (r.issues.length > 40) lines.push(`  ... and ${r.issues.length - 40} more`);
  lines.push(`${name}: ${r.ok ? 'symmetric' : 'NOT symmetric'}; ${r.pairs} mirrored pairs, ${r.stepped} a tone apart, ${r.issues.length} failing`);
  return lines.join('\n');
}

async function main(): Promise<void> {
  const root = resolve(import.meta.dirname, '../..');
  const { Palette } = await import('./lib/palette.ts');
  const { rasterizeRecipe, spriteRecipeSchema } = await import('./lib/sprite-recipe.ts');
  const args = process.argv.slice(2);
  const si = args.indexOf('--steps');
  const steps = si >= 0 ? Number(args.splice(si, 2)[1]) : 1;
  if (!Number.isInteger(steps) || steps < 0) throw new Error('--steps takes a whole number');
  const palettePath = join(root, 'art/style/palette.json');
  const palette = Palette.load(palettePath);
  const table = colourTable((JSON.parse(readFileSync(palettePath, 'utf8')) as { ramps: Record<string, string[]> }).ramps);
  const hullDir = join(root, 'art/recipes/hulls');
  const byId = (id: string): string => {
    for (const f of readdirSync(hullDir)) if (f.endsWith('.json') && (JSON.parse(readFileSync(join(hullDir, f), 'utf8')) as { id: string }).id === id) return join(hullDir, f);
    throw new Error(`no hull recipe with id ${id}`);
  };
  const targets = (args.length > 0 ? args : ['hull.morrow.murmur']).map((a) => (existsSync(a) ? resolve(a) : byId(a)));
  let failed = false;
  for (const file of targets) {
    const recipe = spriteRecipeSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
    const report = checkSymmetry(rasterizeRecipe(recipe, palette), table, steps);
    console.log(formatReport(recipe.id, report));
    failed ||= !report.ok;
  }
  if (failed) process.exitCode = 1;
}

if (import.meta.main) await main();
