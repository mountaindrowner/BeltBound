import { z } from 'zod';
import type { Palette } from './palette.ts';
import { Raster } from './raster.ts';
import { engineOverrideSchema } from './engine-profile.ts';
import { animOverrideSchema } from './anim-schema.ts';
import { applyPaint, magitechPaint, magitechSchema, signatureErrors, type MagitechPaint } from './magitech.ts';

/**
 * Hand-authored indexed pixel templates. Each character of `rows` is one
 * logical pixel mapped through `legend` to a palette ramp + tone. With
 * `mirror`, rows describe the left half and are reflected, then shading runs
 * on the full image so the light stays upper-left on both sides.
 *
 * shade "auto": +1 tone on edges facing the light (up/left neighbour is a
 * different cluster), -1 tone on edges facing away (down/right). "flat": the
 * tone is used exactly as authored. "round": each connected region of the
 * character is lit as a dome (tanks, sacs, shells): lighter toward the
 * upper-left, darker toward the lower-right, with one specular pixel on
 * regions big enough to carry it.
 *
 * outline mode "navy" (default) draws one dark colour around the silhouette;
 * mode "ramp" (selective outline) uses tone 0 of the ramp of the pixel it
 * borders, so warm hulls get warm edges and glass gets glass-dark edges.
 *
 * kind "icon" (art/recipes/icons): flat HUD/UI symbols (masterplan §07.2: 16x16 or 24x24 art,
 * independent >=44 px touch target). Same format; `forward` is "north" meaning upright, and the
 * art keeps a 1 px transparent margin so the outline fits inside the canvas.
 */
const idPattern = /^[a-z0-9]+(\.[a-z0-9-]+)+$/;

const legendEntry = z.strictObject({
  ramp: z.string(),
  tone: z.number().int().min(0).max(5),
  shade: z.enum(['auto', 'flat', 'round']),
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
  kind: z.enum(['hull', 'kit', 'fx', 'station', 'building', 'drone', 'creature', 'icon']),
  approval: z.enum(['candidate', 'approved']),
  description: z.string().min(1),
  forward: z.literal('north'),
  manufacturer: z.string().optional(),
  /**
   * The atlas page it is packed on (M7-STATION-05): unset is page 0, `sprites.png`, where every sprite before it lies;
   * page 1 is `sprites-1.png`. The first atlas is nearly full, so new large sprites (the later ports) go on page 1 and
   * page 0 stays exactly as it was. See tools/art/lib/build.ts.
   */
  atlasPage: z.number().int().min(0).max(3).optional(),
  /**
   * Up to 288: the owner's ship scale (2026-12-10, docs/design/ship-scale/README.md) puts capitals at 210 to 280 drawn px.
   * Stations up to 640 (M7-STATION-PILOT set 544 for Dock Nine, about 520 px across at scale 1; M7-STATION-04 raised it
   * to 640 for Helix Gate, about 608, and the Freeport's planned 640); see validateRecipe.
   */
  size: z.tuple([z.number().int().positive().max(640), z.number().int().positive().max(640)]),
  /** Pivot in pixel coordinates of this sprite's own raster. */
  pivot: z.tuple([z.number().int(), z.number().int()]),
  mirror: z.boolean(),
  outline: z.strictObject({ ramp: z.string(), tone: z.number().int().min(0), mode: z.enum(['navy', 'ramp']).optional() }).nullable(),
  /** Species / engineering tradition this design language belongs to. */
  species: z.string().regex(/^[a-z-]+$/).optional(),
  /** Hulls: id prefix of a 3-frame plume set (`<prefix>-0..2`). Defaults to fx.exhaust.small. */
  exhaustFx: z.string().regex(/^fx\.exhaust\.[a-z0-9-]+$/).optional(),
  /** Hulls: overrides of the engine rule (art/recipes/engines.json; M6-SHIP-FX-01). */
  engine: engineOverrideSchema.optional(),
  /** Hulls: bespoke articulated parts (M6-SHIP-ANIM-01; generic motion comes from art/recipes/ship-anim.json). */
  anim: animOverrideSchema.optional(),
  /**
   * The Magitech layer (tools/art/lib/magitech.ts): crystal features painted inside the outline. Hulls (retrofit R2);
   * stations, colony buildings and drones (R5 World: humstone cells, gauges, seams, sigils; no ward stone required).
   */
  magitech: magitechSchema.optional(),
  collisionRadius: z.number().positive().optional(),
  legend: z.record(z.string().length(1), legendEntry),
  rows: z.array(z.string()).min(1),
  anchors: z.array(anchorSchema),
});
export type SpriteRecipe = z.infer<typeof spriteRecipeSchema>;

/** Kinds that may carry a Magitech layer: hulls (R2) and the world's recipe-built things (R5 World). */
const MAGITECH_KINDS: ReadonlySet<string> = new Set(['hull', 'station', 'building', 'drone']);

export function validateRecipe(recipe: SpriteRecipe, palette: Palette): string[] {
  const errors: string[] = [];
  const [w, h] = recipe.size;
  const rowWidth = recipe.mirror ? w / 2 : w;
  if (recipe.mirror && w % 2 !== 0) errors.push(`${recipe.id}: mirrored sprite needs even width`);
  if (recipe.kind !== 'station' && (w > 288 || h > 288)) errors.push(`${recipe.id}: only a station may be larger than 288 px`);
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
  if (recipe.engine && recipe.kind !== 'hull') errors.push(`${recipe.id}: only hulls carry an engine block`);
  if (recipe.anim && recipe.kind !== 'hull') errors.push(`${recipe.id}: only hulls carry an anim block`);
  // R2 hulls; R5 World: stations, colony buildings and drones (a layer only, never a signature piece).
  if (recipe.magitech && !MAGITECH_KINDS.has(recipe.kind)) errors.push(`${recipe.id}: only hulls, stations, buildings and drones carry a magitech layer`);
  if (recipe.magitech?.signature && recipe.kind !== 'hull') errors.push(`${recipe.id}: only hulls carry a magitech signature piece`);
  if (recipe.magitech && errors.length === 0) errors.push(...recipeMagitech(recipe, palette).errors);
  if (recipe.magitech?.signature && errors.length === 0) errors.push(...signatureErrors(recipe.id, recipe.magitech, expandRows(recipe), rasterizeShaded(recipe, palette), recipe.pivot, palette));
  const partIds = new Set<string>();
  for (const p of recipe.anim?.parts ?? []) {
    const [x, y, pw, ph] = p.rect;
    if (x + pw > w || y + ph > h) errors.push(`${recipe.id}: anim part "${p.id}" runs outside the grid`);
    if (partIds.has(p.id)) errors.push(`${recipe.id}: duplicate anim part "${p.id}"`);
    partIds.add(p.id);
    if (p.mirror && x + pw > w / 2) errors.push(`${recipe.id}: mirrored anim part "${p.id}" must sit in the left half`);
    if (!p.thrust && !p.brake && !p.dock && !p.hit && !p.loose && !p.idle) errors.push(`${recipe.id}: anim part "${p.id}" never moves`);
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

/**
 * The hull's Magitech layer as cell colours (empty without one), computed on the shaded hull without it. Pose frames
 * (tools/art/lib/ship-anim.ts) carry the same pixels along with the parts they sit on.
 */
export function recipeMagitech(recipe: SpriteRecipe, palette: Palette): MagitechPaint {
  if (!recipe.magitech) return { paint: new Map(), errors: [] };
  return magitechPaint(recipe.id, recipe.magitech, expandRows(recipe), rasterizeShaded(recipe, palette), palette, recipe.kind === 'hull');
}

/** The recipe's pixels: shaded rows, outline, then the Magitech layer (which only recolours hull pixels). */
export function rasterizeRecipe(recipe: SpriteRecipe, palette: Palette): Raster {
  const out = rasterizeShaded(recipe, palette);
  if (recipe.magitech) applyPaint(out, magitechPaint(recipe.id, recipe.magitech, expandRows(recipe), out, palette, recipe.kind === 'hull').paint, out.width);
  return out;
}

/** The recipe's shaded rows and outline, without the Magitech layer. */
export function rasterizeShaded(recipe: SpriteRecipe, palette: Palette): Raster {
  const [w, h] = recipe.size;
  const grid = expandRows(recipe);
  const at = (x: number, y: number): string => (x < 0 || y < 0 || x >= w || y >= h ? '.' : grid[y]![x]!);
  const out = new Raster(w, h);

  // Dome shading: flood-fill each connected region of a "round" character and
  // light it by position inside the region's bounding box.
  const roundDelta = new Int8Array(w * h);
  const seen = new Uint8Array(w * h);
  for (let y0 = 0; y0 < h; y0++) {
    for (let x0 = 0; x0 < w; x0++) {
      const ch = at(x0, y0);
      if (ch === '.' || seen[y0 * w + x0] || recipe.legend[ch]!.shade !== 'round') continue;
      const region: [number, number][] = [];
      const stack: [number, number][] = [[x0, y0]];
      seen[y0 * w + x0] = 1;
      while (stack.length > 0) {
        const [x, y] = stack.pop()!;
        region.push([x, y]);
        for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
          if (at(nx, ny) !== ch || seen[ny * w + nx]) continue;
          seen[ny * w + nx] = 1;
          stack.push([nx, ny]);
        }
      }
      const xs = region.map((p) => p[0]);
      const ys = region.map((p) => p[1]);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);
      const halfW = Math.max(1, (maxX - minX + 1) / 2);
      const halfH = Math.max(1, (maxY - minY + 1) / 2);
      let best = Infinity;
      let spec = -1;
      for (const [x, y] of region) {
        const nx = (x + 0.5 - (minX + maxX + 1) / 2) / halfW;
        const ny = (y + 0.5 - (minY + maxY + 1) / 2) / halfH;
        // Sphere normal lit from the upper-left and slightly toward the viewer:
        // a curved highlight cap and a crescent of shadow, not straight bands.
        const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, nx * nx + ny * ny)));
        const lit = -0.5 * nx - 0.5 * ny + 0.7 * nz;
        roundDelta[y * w + x] = lit > 0.86 ? 1 : lit < 0.3 ? -1 : 0;
        const d = (nx + 0.4) ** 2 + (ny + 0.4) ** 2;
        if (d < best) {
          best = d;
          spec = y * w + x;
        }
      }
      if (region.length >= 12 && spec >= 0) roundDelta[spec] = 2;
    }
  }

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
      } else if (entry.shade === 'round') {
        tone += roundDelta[y * w + x]!;
      }
      out.set(x, y, palette.colour(entry.ramp, tone));
    }
  }

  if (recipe.outline) {
    const fixed = palette.colour(recipe.outline.ramp, recipe.outline.tone);
    const selective = recipe.outline.mode === 'ramp';
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (at(x, y) !== '.') continue;
        // Prefer the neighbour toward the sprite body (below/right first keeps top-left edges crisp).
        const neighbour = [at(x, y + 1), at(x + 1, y), at(x - 1, y), at(x, y - 1)].find((c) => c !== '.');
        if (neighbour === undefined) continue;
        out.set(x, y, selective ? palette.colour(recipe.legend[neighbour]!.ramp, 0) : fixed);
      }
    }
  }
  return out;
}
