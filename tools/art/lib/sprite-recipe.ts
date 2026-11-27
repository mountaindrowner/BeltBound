import { z } from 'zod';
import type { Palette } from './palette.ts';
import { Raster } from './raster.ts';

/**
 * Hand-authored indexed pixel templates. Each character of `rows` is one
 * logical pixel mapped through `legend` to a palette ramp + tone. With
 * `mirror`, rows describe the left half and are reflected, then shading runs
 * on the full image so the light stays upper-left on both sides.
 *
 * shade "auto": +1 tone on edges facing the light (up/left neighbour is a
 * different cluster), -1 tone on edges facing away (down/right). "flat": the
 * tone is used exactly as authored.
 */
const idPattern = /^[a-z0-9]+(\.[a-z0-9-]+)+$/;

const legendEntry = z.strictObject({
  ramp: z.string(),
  tone: z.number().int().min(0).max(5),
  shade: z.enum(['auto', 'flat']),
});

export const anchorSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  type: z.enum(['engine', 'mining', 'utility', 'emission', 'exhaust', 'beam']),
  /** Offset in logical pixels relative to the sprite pivot (x right, y down). */
  x: z.number().int(),
  y: z.number().int(),
  layer: z.number().int(),
});
export type Anchor = z.infer<typeof anchorSchema>;

export const spriteRecipeSchema = z.strictObject({
  id: z.string().regex(idPattern),
  assetVersion: z.number().int().positive(),
  kind: z.enum(['hull', 'kit', 'fx']),
  approval: z.enum(['candidate', 'approved']),
  description: z.string().min(1),
  forward: z.literal('north'),
  manufacturer: z.string().optional(),
  size: z.tuple([z.number().int().positive(), z.number().int().positive()]),
  /** Pivot in pixel coordinates of this sprite's own raster. */
  pivot: z.tuple([z.number().int(), z.number().int()]),
  mirror: z.boolean(),
  outline: z.strictObject({ ramp: z.string(), tone: z.number().int().min(0) }).nullable(),
  collisionRadius: z.number().positive().optional(),
  legend: z.record(z.string().length(1), legendEntry),
  rows: z.array(z.string()).min(1),
  anchors: z.array(anchorSchema),
});
export type SpriteRecipe = z.infer<typeof spriteRecipeSchema>;

export function validateRecipe(recipe: SpriteRecipe, palette: Palette): string[] {
  const errors: string[] = [];
  const [w, h] = recipe.size;
  const rowWidth = recipe.mirror ? w / 2 : w;
  if (recipe.mirror && w % 2 !== 0) errors.push(`${recipe.id}: mirrored sprite needs even width`);
  if (recipe.rows.length !== h) errors.push(`${recipe.id}: ${recipe.rows.length} rows, size says ${h}`);
  recipe.rows.forEach((row, y) => {
    if (row.length !== rowWidth) errors.push(`${recipe.id}: row ${y} has ${row.length} chars, expected ${rowWidth}`);
    for (const ch of row) {
      if (ch !== '.' && !recipe.legend[ch]) errors.push(`${recipe.id}: row ${y} uses unknown legend char "${ch}"`);
    }
  });
  for (const [ch, entry] of Object.entries(recipe.legend)) {
    if (ch === '.') errors.push(`${recipe.id}: "." is reserved for transparency`);
    if (!palette.data.ramps[entry.ramp]) errors.push(`${recipe.id}: legend "${ch}" uses unknown ramp "${entry.ramp}"`);
    else if (entry.tone >= palette.rampLength(entry.ramp)) errors.push(`${recipe.id}: legend "${ch}" tone out of ramp range`);
  }
  if (recipe.outline && !palette.data.ramps[recipe.outline.ramp]) errors.push(`${recipe.id}: unknown outline ramp`);
  const ids = new Set<string>();
  for (const a of recipe.anchors) {
    if (ids.has(a.id)) errors.push(`${recipe.id}: duplicate anchor "${a.id}"`);
    ids.add(a.id);
    const px = recipe.pivot[0] + a.x;
    const py = recipe.pivot[1] + a.y;
    // Anchors may sit just outside the art (mount points), but not far away.
    if (px < -4 || py < -4 || px > w + 4 || py > h + 4) errors.push(`${recipe.id}: anchor "${a.id}" is far outside the sprite`);
  }
  if (recipe.kind === 'hull' && recipe.collisionRadius === undefined) errors.push(`${recipe.id}: hull needs collisionRadius`);
  if (recipe.pivot[0] < 0 || recipe.pivot[1] < 0 || recipe.pivot[0] > w || recipe.pivot[1] > h) errors.push(`${recipe.id}: pivot outside sprite`);
  return errors;
}

/** Expand rows (applying mirror) into a full character grid. */
export function expandRows(recipe: SpriteRecipe): string[][] {
  return recipe.rows.map((row) => {
    const chars = [...row];
    return recipe.mirror ? [...chars, ...chars.slice().reverse()] : chars;
  });
}

export function rasterizeRecipe(recipe: SpriteRecipe, palette: Palette): Raster {
  const [w, h] = recipe.size;
  const grid = expandRows(recipe);
  const at = (x: number, y: number): string => (x < 0 || y < 0 || x >= w || y >= h ? '.' : grid[y]![x]!);
  const out = new Raster(w, h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = at(x, y);
      if (ch === '.') continue;
      const entry = recipe.legend[ch]!;
      let tone = entry.tone;
      if (entry.shade === 'auto') {
        const lit = at(x, y - 1) !== ch || at(x - 1, y) !== ch;
        const shadowed = at(x, y + 1) !== ch || at(x + 1, y) !== ch;
        if (lit && !shadowed) tone += 1;
        else if (shadowed && !lit) tone -= 1;
      }
      out.set(x, y, palette.colour(entry.ramp, tone));
    }
  }

  if (recipe.outline) {
    const c = palette.colour(recipe.outline.ramp, recipe.outline.tone);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (at(x, y) !== '.') continue;
        if (at(x - 1, y) !== '.' || at(x + 1, y) !== '.' || at(x, y - 1) !== '.' || at(x, y + 1) !== '.') out.set(x, y, c);
      }
    }
  }
  return out;
}
