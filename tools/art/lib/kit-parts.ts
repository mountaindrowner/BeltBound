import type { Anchor, SpriteRecipe } from './sprite-recipe.ts';

/**
 * Gun kit parts (M6-HARDPOINTS-04, re-cut to the owner's confirmed rules in M6-HARDPOINTS-05; tools/art/lib/hardpoint-seat.ts
 * has the seating rule). Each gun kit is authored as its one-piece turret kit (`kit.module.<gun>`, with its dark outline:
 * "For the turrets an outline is good"), plus parts for an edge mount, which have no outline:
 * - `kit.module.<gun>.barrel`: the barrel that turns, pivot at its root on the centre column's left edge, its body
 *   running to the sprite's bottom edge, with a `muzzle` anchor at its tip. (A gun without a barrel, the phase emitter,
 *   has none: its base is all of it.)
 * - `kit.module.<gun>.base.fore`: the base plate, FORE_BASE wide and deep: its bottom row (the seam) covers the hull's
 *   outline along a face, the joint in the middle of its top row; pivot (the hinge) on the top edge at the centre column.
 * - Missile racks only: `kit.module.missile-pod.rack.fore` (long plate), `.rack.fore.short` (short plate),
 *   `.rack.fore.wide.tip` (tip plate, two tubes side by side) and `.rack.top`, the rack built into the hull at a fore
 *   seat and a turret spot (the owner: racks are built in, not snap-on).
 *
 * Generated here, so they always agree with what was authored:
 * - `….base.starboard`: the fore base turned sideways (the owner: "the front base turned sideways is the side mount"),
 *   a quarter turn clockwise, so its wide edge lies on a wall with the hull to its left and the joint is the middle of
 *   its outer edge; pivot (the hinge) on the outer edge at the joint's top. `….base.port` is it mirrored (rows
 *   reversed, pivot mirrored).
 * - `….barrel.starboard` / `….barrel.port`: the barrel pivoted on its root's left / right edge, so on a side seat it runs
 *   forward up the outer side of the base and, aimed straight out, leaves from the middle of the outer edge. The muzzle
 *   anchor moves with it.
 * - `….short` of each base (`….base.fore.short`, `….base.fore.wide.short`, `….base.starboard.short`,
 *   `….base.port.short`): the plate without its two end columns, for a face too short for the long plate
 *   (`plate: 'short'` on the seat); `….base.fore.wide.tip`, the short even-width plate without its end columns
 *   (as wide as the even-width barrel), for a centred gun on a needle nose (`plate: 'tip'`).
 * - `….rack.starboard` / `….rack.starboard.short`: the fore racks turned a quarter clockwise, like the bases, their
 *   outer edge on the wall; `….rack.port(.short)` them mirrored; `….rack.fore.wide(.short)` and `….rack.top.wide`.
 * - `.wide` of each odd-width, centre-pivoted part, turret kit and the turret ring: the centre column doubled, pivot on
 *   the new centre (the 12 px ring), so a lone gun on an integer mirror axis sits exactly on it (`hand: 'centre'`).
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

/**
 * A recipe turned a quarter clockwise (its top row becomes its right column): the fore base becomes the starboard side
 * base. The pivot turns with it; shading is redone on the turned grid, so the light stays upper left.
 */
export function turned(r: SpriteRecipe, id: string): SpriteRecipe {
  if (r.mirror) throw new Error(`${r.id}: a mirror-authored recipe cannot be turned`);
  const [w, h] = r.size;
  const rows = Array.from({ length: w }, (_, y) => Array.from({ length: h }, (_, x) => r.rows[h - 1 - x]![y]).join(''));
  const pivot: [number, number] = [h - r.pivot[1], r.pivot[0]];
  return { ...r, id, size: [h, w], rows, pivot, anchors: [], description: `${r.description} (Starboard side variant, generated: the fore part turned a quarter clockwise, its wide edge on the wall.)` };
}

/** A base plate without its two end columns (the short plate), pivot kept on the same column. */
export function shortened(r: SpriteRecipe, id: string): SpriteRecipe {
  const [w, h] = r.size;
  if (w < 4 || r.mirror) throw new Error(`${r.id}: only an unmirrored plate at least 4 px wide shortens`);
  const rows = r.rows.map((row) => row.slice(1, -1));
  const pivot: [number, number] = [r.pivot[0] - 1, r.pivot[1]];
  return { ...r, id, size: [w - 2, h], rows, pivot, anchors: [], description: `${r.description} (Short plate, generated: its two end columns dropped, for a face too short for the long plate.)` };
}

/** Mirror a recipe left to right: rows reversed, pivot and anchors mirrored. */
export function mirrored(r: SpriteRecipe, id: string): SpriteRecipe {
  if (r.mirror) throw new Error(`${r.id}: a mirror-authored recipe is already symmetric`);
  const rows = r.rows.map((row) => [...row].reverse().join(''));
  const pivot: [number, number] = [r.size[0] - r.pivot[0], r.pivot[1]];
  return { ...r, id, rows, pivot, anchors: r.anchors.map((a) => ({ ...a, x: -a.x })), description: `${r.description} (Port variant, generated: the starboard part mirrored, lit again from the upper left.)` };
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
    const fore = need(`${id}.base.fore`);
    if (fore) {
      tryAdd(() => widen(fore, `${id}.base.fore.wide`));
      tryAdd(() => {
        const side = turned(fore, `${id}.base.starboard`);
        out.push(side);
        return mirrored(side, `${id}.base.port`);
      });
      tryAdd(() => {
        const short = shortened(fore, `${id}.base.fore.short`);
        const wideShort = widen(short, `${id}.base.fore.wide.short`);
        out.push(short, wideShort, shortened(wideShort, `${id}.base.fore.wide.tip`));
        const side = turned(short, `${id}.base.starboard.short`);
        out.push(side);
        return mirrored(side, `${id}.base.port.short`);
      });
    }
    // Racks are built into the hull (missile pods only): the side racks are the fore racks turned, as the bases are.
    for (const plate of ['', '.short']) {
      const rack = recipes.get(`${id}.rack.fore${plate}`);
      if (!rack) continue;
      tryAdd(() => widen(rack, `${id}.rack.fore.wide${plate}`));
      tryAdd(() => {
        const side = turned(rack, `${id}.rack.starboard${plate}`);
        out.push(side);
        return mirrored(side, `${id}.rack.port${plate}`);
      });
    }
    const deck = recipes.get(`${id}.rack.top`);
    if (deck) tryAdd(() => widen(deck, `${id}.rack.top.wide`));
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
