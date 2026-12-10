/**
 * node tools/art/roster-sketches.ts [out-dir]
 *
 * Owner picture for the early and mid-tier roster paper (M7-ROSTER-01,
 * docs/design/roster-early-mid-2026-12.md). A design tool, not the game: it
 * writes `lineup-1x.png` (game size) and `lineup-3x.png` (enlarged) into
 * docs/design/roster-early-mid/ (or the given folder).
 *
 * Row 1: the Kestrel and Jackal as they are today (for scale), then the early
 * proposals. Row 2: the mid-tier proposals. The Murmur, Bell, Bloom, Vow and
 * Rookery are their existing candidate recipes (art/recipes/hulls/), drawn
 * unchanged. The Ox and Claw have no art yet: they are rough flat silhouettes
 * drawn here from rectangles, mirrored and outlined, labelled SKETCH. Palette
 * colours only, hard alpha, no external assets. Touches no game file.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ART_ROOT, REPO_ROOT } from './lib/build.ts';
import { Palette } from './lib/palette.ts';
import { drawText, textWidth } from './lib/pixel-font.ts';
import { Raster } from './lib/raster.ts';
import { rasterizeRecipe, spriteRecipeSchema, validateRecipe } from './lib/sprite-recipe.ts';

const palette = Palette.load(join(ART_ROOT, 'style/palette.json'));
const outDir = resolve(process.argv[2] ?? join(REPO_ROOT, 'docs/design/roster-early-mid'));

function recipeSprite(name: string): Raster {
  const recipe = spriteRecipeSchema.parse(JSON.parse(readFileSync(join(ART_ROOT, 'recipes/hulls', `${name}.json`), 'utf8')));
  const errors = validateRecipe(recipe, palette);
  if (errors.length > 0) throw new Error(errors.join('\n'));
  return rasterizeRecipe(recipe, palette);
}

/** [x, y, w, h, ramp, tone] on the left half of a mirrored sketch. */
type Box = readonly [number, number, number, number, string, number];

/** A flat silhouette: boxes on the left half, mirrored, then a one-pixel space-navy outline round the outside. */
function sketch(width: number, height: number, boxes: readonly Box[]): Raster {
  const body = new Raster(width, height);
  for (const [x, y, w, h, ramp, tone] of boxes) {
    const c = palette.colour(ramp, tone);
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) {
        body.set(xx, yy, c);
        body.set(width - 1 - xx, yy, c);
      }
    }
  }
  const out = new Raster(width + 2, height + 2);
  const line = palette.colour('space-navy', 0);
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) {
      if (body.alpha(x - 1, y - 1) !== 0) continue;
      const near = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => body.alpha(x - 1 + dx!, y - 1 + dy!) !== 0);
      if (near) out.set(x, y, line);
    }
  }
  out.blit(body, 1, 1);
  return out;
}

/** Union Works tug: sprung push plate on two rams, two short grab arms, a square core, cages, one thruster a side. */
const ox = sketch(34, 36, [
  [4, 0, 13, 3, 'steel', 3],
  ...[4, 5, 6, 8, 9, 10, 12, 13, 14, 16].map((x): Box => [x, 1, 1, 1, 'industrial-ochre', 3]),
  [8, 3, 2, 4, 'steel', 1],
  [0, 0, 4, 1, 'steel', 3],
  [3, 1, 1, 1, 'steel', 3],
  [0, 1, 2, 8, 'steel', 2],
  [1, 8, 5, 2, 'steel', 2],
  [6, 7, 11, 17, 'industrial-ochre', 2],
  [6, 7, 11, 1, 'industrial-ochre', 3],
  [6, 8, 1, 16, 'industrial-ochre', 3],
  [6, 23, 11, 1, 'industrial-ochre', 1],
  [14, 9, 3, 4, 'steel', 1],
  [15, 10, 2, 2, 'coolant-teal', 3],
  [2, 13, 4, 7, 'steel', 1],
  [3, 14, 2, 2, 'industrial-ochre', 3],
  [3, 17, 2, 2, 'industrial-ochre', 3],
  [3, 24, 14, 2, 'steel', 2],
  [6, 26, 6, 6, 'industrial-ochre', 2],
  [6, 27, 6, 1, 'industrial-ochre', 3],
  [7, 32, 4, 2, 'steel', 0],
  [8, 34, 2, 2, 'exhaust', 2],
]);

/** Varkuun brawler-salvager: two blunt slab pincers round a cutter, a heavy brow with six eyes, slabs stepping aft. */
const claw = sketch(48, 54, [
  [11, 0, 6, 3, 'varkuun-slate', 3],
  [9, 3, 9, 5, 'varkuun-slate', 3],
  [8, 8, 10, 6, 'varkuun-slate', 2],
  [17, 3, 1, 11, 'varkuun-slate', 1],
  [10, 4, 1, 2, 'hazard-red', 2],
  [12, 4, 1, 2, 'hazard-red', 2],
  [22, 9, 2, 5, 'steel', 2],
  [22, 8, 2, 1, 'steel', 4],
  [3, 14, 21, 6, 'varkuun-slate', 3],
  [3, 14, 21, 1, 'varkuun-slate', 4],
  [5, 16, 1, 2, 'varkuun-slate', 0],
  [7, 16, 1, 2, 'varkuun-slate', 0],
  [9, 16, 1, 2, 'varkuun-slate', 0],
  [21, 15, 1, 1, 'steel', 4],
  [18, 15, 1, 1, 'steel', 4],
  [20, 17, 1, 1, 'steel', 4],
  [5, 20, 19, 9, 'varkuun-slate', 2],
  [5, 20, 19, 1, 'varkuun-slate', 3],
  [2, 21, 3, 7, 'varkuun-slate', 1],
  [7, 29, 17, 9, 'varkuun-slate', 2],
  [7, 29, 17, 1, 'varkuun-slate', 3],
  [7, 37, 17, 1, 'varkuun-slate', 1],
  [9, 38, 15, 7, 'varkuun-slate', 2],
  [9, 38, 15, 1, 'varkuun-slate', 3],
  [6, 45, 18, 4, 'varkuun-slate', 3],
  [6, 45, 18, 1, 'varkuun-slate', 4],
  [8, 49, 9, 2, 'steel', 0],
  [9, 51, 7, 2, 'exhaust', 1],
]);

interface Cell { readonly label: string; readonly sprite: Raster }
const rows: readonly (readonly Cell[])[] = [
  [
    { label: 'Kestrel today', sprite: recipeSprite('kestrel') },
    { label: 'Jackal today', sprite: recipeSprite('jackal') },
    { label: 'Ox sketch', sprite: ox },
    { label: 'Murmur', sprite: recipeSprite('murmur') },
    { label: 'Bell', sprite: recipeSprite('bell') },
  ],
  [
    { label: 'Claw sketch', sprite: claw },
    { label: 'Bloom', sprite: recipeSprite('bloom') },
    { label: 'Vow', sprite: recipeSprite('vow') },
    { label: 'Rookery', sprite: recipeSprite('rookery') },
  ],
];

const GAP = 8;
const LABEL = 9;
const cellWidth = (c: Cell): number => Math.max(c.sprite.width, textWidth(c.label));
const rowWidth = (row: readonly Cell[]): number => row.reduce((w, c) => w + cellWidth(c) + GAP, GAP);
const rowHeight = (row: readonly Cell[]): number => Math.max(...row.map((c) => c.sprite.height)) + LABEL + GAP;

const sheet = new Raster(Math.max(...rows.map(rowWidth)), rows.reduce((h, r) => h + rowHeight(r), GAP));
sheet.fill(palette.colour('space-navy', 1));
const ink = palette.colour('steel', 3);
let y = GAP;
for (const row of rows) {
  const base = y + Math.max(...row.map((c) => c.sprite.height));
  let x = GAP;
  for (const cell of row) {
    const w = cellWidth(cell);
    sheet.blit(cell.sprite, x + Math.floor((w - cell.sprite.width) / 2), base - cell.sprite.height);
    drawText(sheet, cell.label, x + Math.floor((w - textWidth(cell.label)) / 2), base + 3, ink);
    x += w + GAP;
  }
  y += rowHeight(row);
}

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'lineup-1x.png'), sheet.toPng());
writeFileSync(join(outDir, 'lineup-3x.png'), sheet.scaled(3).toPng());
console.log(`lineup ${sheet.width}x${sheet.height} -> ${outDir}`);
