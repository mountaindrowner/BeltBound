import type { Anchor, SpriteRecipe } from './sprite-recipe.ts';

/**
 * Gun kit parts (M6-HARDPOINTS-04, tools/art/lib/hardpoint-seat.ts has the seating rule). Each gun kit is authored as
 * its one-piece turret kit (`kit.module.<gun>`), plus parts for an edge mount:
 * - `kit.module.<gun>.barrel`: the barrel that turns, pivot at its root on the centre column's left edge, its body
 *   running to the sprite's bottom edge (no outline under the root, so the root sits on the base's top edge), with a
 *   `muzzle` anchor at its tip. (A gun without a barrel, the phase emitter, has none: its base is all of it.)
 * - `kit.module.<gun>.base.starboard`: the base for a side seat with the hull to its left, pivot (the hinge) on its
 *   body's top-left corner.
 * - `kit.module.<gun>.base.fore`: the base for a fore seat, pivot on its body's top edge at the centre column's left edge.
 *
 * Generated here, so they always agree with what was authored:
 * - `….barrel.starboard` / `….barrel.port`: the barrel pivoted on its body's left / right edge (a side seat's hinge is
 *   the base's hull-side corner, so the barrel runs up the hull side of the base). The muzzle anchor moves with it.
 * - `….base.port`: the starboard base mirrored (rows reversed, pivot mirrored; shading is redone, so the light stays
 *   upper left).
 * - `.wide` of each odd-width, centre-pivoted part, turret kit and the turret ring: the centre column doubled, pivot on
 *   the new centre, so a lone gun on an integer mirror axis sits exactly on it (`hand: 'centre'`).
 * A mirrored pair's right-hand kit needs no art of its own: the renderer mirrors the pivot (`mirrorPivot`).
 */

export const GUN_KITS = ['autocannon', 'pulse-laser', 'railgun', 'ion-cannon', 'plasma-lance', 'missile-pod', 'point-defence', 'phase-emitter'] as const;
export const TURRET_RING = 'kit.mount.turret-ring';

/** The tip of a part: its top body row, as rows above the pivot (the barrel's length; twin rails end level). */
export function tipLength(rows: readonly string[], pivot: readonly [number, number]): number {
  const top = rows.findIndex((r) => /[^.]/.test(r));
  return pivot[1] - top;
}

/** The body columns of a barrel's bottom row (its root). */
function rootSpan(rows: readonly string[]): [number, number] {
  const last = rows[rows.length - 1]!;
  const first = [...last].findIndex((c) => c !== '.');
  const end = last.length - [...last].reverse().findIndex((c) => c !== '.');
  return [first, end];
}

function withMuzzle(anchors: readonly Anchor[], x: number, y: number): Anchor[] {
  return [...anchors.filter((a) => a.id !== 'muzzle'), { id: 'muzzle', type: 'beam', x, y, layer: 50 }];
}

/** Double the centre column of an odd-width, centre-pivoted recipe: an even-width part centred on its pivot. */
export function widen(r: SpriteRecipe, id: string): SpriteRecipe {
  const [w, h] = r.size;
  if (w % 2 === 0 || r.mirror) throw new Error(`${r.id}: only an odd-width, unmirrored part widens`);
  const c = (w - 1) / 2;
  if (r.pivot[0] !== c) throw new Error(`${r.id}: pivot ${r.pivot[0]} is not on the centre column ${c}`);
  const rows = r.rows.map((row) => row.slice(0, c + 1) + row.slice(c));
  const pivot: [number, number] = [c + 1, r.pivot[1]];
  const muzzle = r.anchors.find((a) => a.id === 'muzzle');
  return { ...r, id, size: [w + 1, h], pivot, rows, anchors: muzzle ? withMuzzle(r.anchors, 0, muzzle.y) : r.anchors, description: `${r.description} (Even-width variant, generated: the centre column doubled so it sits exactly on an integer mirror axis.)` };
}

/** Mirror a recipe left to right: rows reversed, pivot and anchors mirrored. */
export function mirrored(r: SpriteRecipe, id: string): SpriteRecipe {
  if (r.mirror) throw new Error(`${r.id}: a mirror-authored recipe is already symmetric`);
  const rows = r.rows.map((row) => [...row].reverse().join(''));
  const pivot: [number, number] = [r.size[0] - r.pivot[0], r.pivot[1]];
  return { ...r, id, rows, pivot, anchors: r.anchors.map((a) => ({ ...a, x: -a.x })), description: `${r.description} (Port variant, generated: the starboard base mirrored, lit again from the upper left.)` };
}

/** A barrel pivoted on its root's left (starboard) or right (port) edge, the muzzle anchor on the centre column's near edge. */
export function edgeBarrel(r: SpriteRecipe, id: string, side: 'starboard' | 'port'): SpriteRecipe {
  const [first, end] = rootSpan(r.rows);
  const bw = end - first;
  if (bw % 2 === 0) throw new Error(`${r.id}: a barrel's root is an odd number of pixels wide`);
  const pivot: [number, number] = [side === 'starboard' ? first : end, r.pivot[1]];
  const len = tipLength(r.rows, r.pivot);
  const lateral = side === 'starboard' ? (bw - 1) / 2 : -(bw - 1) / 2;
  return { ...r, id, pivot, anchors: withMuzzle(r.anchors, lateral, -len), description: `${r.description} (${side === 'starboard' ? 'Starboard' : 'Port'}-seat variant, generated: pivoted on its root's ${side === 'starboard' ? 'left' : 'right'} edge, the hull side of a side seat.)` };
}

/** Every generated part, from the authored recipes. Errors name what is missing or malformed. */
export function kitPartRecipes(recipes: ReadonlyMap<string, SpriteRecipe>, errors: string[]): SpriteRecipe[] {
  const out: SpriteRecipe[] = [];
  const need = (id: string): SpriteRecipe | null => {
    const r = recipes.get(id);
    if (!r) errors.push(`kit parts: ${id} is not authored (art/recipes/kits)`);
    return r ?? null;
  };
  const tryAdd = (make: () => SpriteRecipe): void => {
    try {
      out.push(make());
    } catch (e) {
      errors.push(`kit parts: ${(e as Error).message}`);
    }
  };
  for (const gun of GUN_KITS) {
    const id = `kit.module.${gun}`;
    const turret = need(id);
    if (turret) tryAdd(() => widen(turret, `${id}.wide`));
    const side = need(`${id}.base.starboard`);
    if (side) tryAdd(() => mirrored(side, `${id}.base.port`));
    const fore = need(`${id}.base.fore`);
    if (fore) tryAdd(() => widen(fore, `${id}.base.fore.wide`));
    // The phase emitter is a lens on a ring: no barrel to turn.
    if (gun === 'phase-emitter') continue;
    const barrel = need(`${id}.barrel`);
    if (!barrel) continue;
    const len = tipLength(barrel.rows, barrel.pivot);
    const m = barrel.anchors.find((a) => a.id === 'muzzle');
    if (!m || m.x !== 0 || m.y !== -len) errors.push(`${barrel.id}: needs a muzzle anchor at its tip (0, ${-len})`);
    tryAdd(() => edgeBarrel(barrel, `${id}.barrel.starboard`, 'starboard'));
    tryAdd(() => edgeBarrel(barrel, `${id}.barrel.port`, 'port'));
    tryAdd(() => widen(barrel, `${id}.barrel.wide`));
  }
  const ring = need(TURRET_RING);
  if (ring) tryAdd(() => widen(ring, `${TURRET_RING}.wide`));
  return out;
}
