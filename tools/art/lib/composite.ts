import { z } from 'zod';
import type { Palette } from './palette.ts';
import { Raster } from './raster.ts';
import { rasterizeRecipe, type Anchor, type SpriteRecipe } from './sprite-recipe.ts';

export const loadoutFileSchema = z.strictObject({
  note: z.string(),
  loadouts: z.array(
    z.strictObject({
      id: z.string().regex(/^ship\.[a-z0-9-]+\.[a-z0-9-]+$/),
      hull: z.string(),
      description: z.string().min(1),
      mounts: z.array(z.strictObject({ anchor: z.string(), kit: z.string() })),
    }),
  ),
});
export type Loadout = z.infer<typeof loadoutFileSchema>['loadouts'][number];

export interface CompiledSprite {
  readonly id: string;
  readonly raster: Raster;
  /** Pivot as a pixel-edge coordinate inside `raster`. */
  readonly pivot: readonly [number, number];
  /** Anchors relative to the pivot. */
  readonly anchors: readonly Anchor[];
  readonly collisionRadius?: number | undefined;
}

export function validateLoadout(loadout: Loadout, recipes: ReadonlyMap<string, SpriteRecipe>): string[] {
  const errors: string[] = [];
  const hull = recipes.get(loadout.hull);
  if (!hull || hull.kind !== 'hull') return [`${loadout.id}: unknown hull "${loadout.hull}"`];
  const used = new Set<string>();
  for (const m of loadout.mounts) {
    const anchor = hull.anchors.find((a) => a.id === m.anchor);
    if (!anchor) errors.push(`${loadout.id}: hull has no anchor "${m.anchor}"`);
    else if (!['engine', 'mining', 'utility'].includes(anchor.type)) errors.push(`${loadout.id}: anchor "${m.anchor}" is not a mount`);
    if (used.has(m.anchor)) errors.push(`${loadout.id}: anchor "${m.anchor}" mounted twice`);
    used.add(m.anchor);
    const kit = recipes.get(m.kit);
    if (!kit || kit.kind !== 'kit') errors.push(`${loadout.id}: unknown kit "${m.kit}"`);
  }
  return errors;
}

/**
 * Assemble hull + kits. A kit is placed so its pivot coincides with
 * hullPivot + anchor; kits draw over the hull in anchor layer order. The
 * composite's bounds grow to include kits that overhang the hull, and kit
 * anchors (e.g. beam origin) are re-expressed relative to the hull pivot.
 */
export function composeLoadout(loadout: Loadout, recipes: ReadonlyMap<string, SpriteRecipe>, palette: Palette): CompiledSprite {
  const hull = recipes.get(loadout.hull)!;
  const hullRaster = rasterizeRecipe(hull, palette);
  const layers = loadout.mounts
    .map((m) => {
      const anchor = hull.anchors.find((a) => a.id === m.anchor)!;
      const kit = recipes.get(m.kit)!;
      return { anchor, kit, raster: rasterizeRecipe(kit, palette), x: hull.pivot[0] + anchor.x - kit.pivot[0], y: hull.pivot[1] + anchor.y - kit.pivot[1] };
    })
    .sort((a, b) => a.anchor.layer - b.anchor.layer || a.anchor.id.localeCompare(b.anchor.id));

  let minX = 0;
  let minY = 0;
  let maxX = hullRaster.width;
  let maxY = hullRaster.height;
  for (const l of layers) {
    minX = Math.min(minX, l.x);
    minY = Math.min(minY, l.y);
    maxX = Math.max(maxX, l.x + l.raster.width);
    maxY = Math.max(maxY, l.y + l.raster.height);
  }

  const out = new Raster(maxX - minX, maxY - minY);
  out.blit(hullRaster, -minX, -minY);
  // Exhausts, lights and the gun hardpoints (M6-COMBAT-01: a fitted gun's kit and fire come from its slot's anchor).
  const anchors: Anchor[] = hull.anchors.filter((a) => a.type === 'exhaust' || a.type === 'emission' || /^(weapon|extra)-\d+$/.test(a.id));
  for (const l of layers) {
    out.blit(l.raster, l.x - minX, l.y - minY);
    for (const ka of l.kit.anchors) {
      anchors.push({ ...ka, id: `${l.anchor.id}.${ka.id}`, x: l.anchor.x + ka.x, y: l.anchor.y + ka.y });
    }
  }
  return { id: loadout.id, raster: out, pivot: [hull.pivot[0] - minX, hull.pivot[1] - minY], anchors, collisionRadius: hull.collisionRadius };
}
