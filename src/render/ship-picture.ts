import type { Content, HullDef } from '../domain/content-types.ts';
import type { RegistrySprite } from './asset-registry.ts';
import { kitPlacements, seatedKit, type KitPart } from './weapon-mounts.ts';

/**
 * A ship's picture with what is really fitted on it (M6-UI-STATION; owner: "you can't really see the ship … it's still
 * the same looking gun"): the hull's sprite and every kit where flight draws it, at rest and facing north, for the menus'
 * canvases (src/ui/icons.ts `drawShipParts`). The same placement and seating as src/render/flight-scene.ts `syncKits`
 * (`kitPlacements`, `seatedKit`), in the order `raiseShip` stacks them. Every hull's guns rest pointing dead ahead
 * (tests/unit/ship-picture.test.ts holds that), so nothing here is turned and every pixel stays whole. Pure.
 */

/** The cutter drawn on a mining spot. Flight draws only the emitter's three-pixel head there, too small to pick a part by. */
export const CUTTER_KIT = 'kit.union.cutter-laser';

export type PartLayer = 'deck' | 'gun';

export interface ShipPart {
  /** The slot the part serves. */
  readonly slot: string;
  readonly sprite: string;
  /** Its top-left corner in sprite pixels from the hull's pivot. */
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** Deck kits sit under the hull's floating magic piece; guns and cutters over it. */
  readonly layer: PartLayer;
}

export interface ShipPicture {
  /** The hull's sprite (its composite when a fitted module has one). */
  readonly hull: string;
  readonly size: readonly [number, number];
  readonly pivot: readonly [number, number];
  readonly parts: readonly ShipPart[];
}

type Sprites = Readonly<Record<string, Pick<RegistrySprite, 'size' | 'pivot' | 'anchors'> | undefined>>;

/** What is fitted, slot by slot: slot id to module id. */
export type FitModules = Readonly<Record<string, string>>;

const FALLBACK_SIZE = [32, 32] as const;

/** The hull sprite a fit shows (the first composite whose module is fitted, else the plain hull). */
export function hullSprite(hull: Pick<HullDef, 'sprite' | 'spriteByModule'>, fit: FitModules): string {
  const fitted = Object.values(fit);
  return Object.entries(hull.spriteByModule).find(([module]) => fitted.includes(module))?.[1] ?? hull.sprite;
}

/** The parts of `hull` (with its opened spots, src/domain/extra-spots.ts `shipHull`) wearing `fit`. */
export function shipPicture(content: Pick<Content, 'modules'>, sprites: Sprites, hull: HullDef, fit: FitModules): ShipPicture {
  const id = hullSprite(hull, fit);
  const meta = sprites[id];
  if (meta === undefined) return { hull: id, size: FALLBACK_SIZE, pivot: [16, 16], parts: [] };
  // The hull's own order of slots, so the picture never depends on the order things were fitted in.
  const fitted = hull.slots.flatMap((s) => {
    const module = fit[s.id] === undefined ? undefined : content.modules.get(fit[s.id]!);
    return module === undefined ? [] : [{ slot: s.id, kit: module.kit, composite: hull.spriteByModule[module.id] !== undefined, mining: module.slotType === 'mining' }];
  });
  const deck: ShipPart[] = [];
  const bare: ShipPart[] = [];
  const bases: ShipPart[] = [];
  const guns: ShipPart[] = [];
  const put = (into: ShipPart[], slot: string, part: KitPart, x: number, y: number, layer: PartLayer): void => {
    into.push({ slot, sprite: part.sprite, x: Math.round(x - part.pivot[0]), y: Math.round(y - part.pivot[1]), w: part.size[0], h: part.size[1], layer });
  };
  for (const p of kitPlacements(meta, fitted)) {
    if (sprites[p.kit] === undefined) continue;
    const slot = hull.slots.find((s) => s.id === p.slot);
    const mount = slot?.mount ?? null;
    const seated = seatedKit(sprites, p.kit, slot?.seat, mount);
    if (seated.gun !== null && seated.base !== null) {
      put(bases, p.slot, seated.base, p.x, p.y, 'gun');
      put(guns, p.slot, seated.gun, p.x, p.y, 'gun');
    } else {
      const only = seated.gun ?? seated.base;
      if (only !== null) put(mount === null ? deck : bare, p.slot, only, p.x, p.y, mount === null ? 'deck' : 'gun');
    }
  }
  const cutter = sprites[CUTTER_KIT];
  if (cutter !== undefined) {
    for (const f of fitted) {
      const at = f.mining ? spotAt(hull, meta, f.slot) : null;
      if (at !== null) put(bare, f.slot, { sprite: CUTTER_KIT, pivot: cutter.pivot, size: cutter.size }, at[0], at[1], 'gun');
    }
  }
  return { hull: id, size: meta.size, pivot: meta.pivot, parts: [...deck, ...bare, ...bases, ...guns] };
}

/** Where a slot sits on the hull, in sprite pixels from its pivot, or null for one inside it (a utility bay, a sigil socket). */
export function spotAt(hull: Pick<HullDef, 'slots' | 'extraMounts'>, meta: Pick<RegistrySprite, 'anchors'>, slot: string): readonly [number, number] | null {
  const anchor = meta.anchors.find((a) => a.id === slot);
  if (anchor !== undefined) return [anchor.x, anchor.y];
  const at = hull.slots.find((s) => s.id === slot)?.at ?? hull.extraMounts.find((e) => e.id === slot)?.at;
  return at ?? null;
}

/** The box round the hull and every part, in sprite pixels from the hull's top-left corner (parts can overhang it). */
export function pictureBox(p: ShipPicture): { readonly x: number; readonly y: number; readonly w: number; readonly h: number } {
  let x0 = 0;
  let y0 = 0;
  let x1 = p.size[0];
  let y1 = p.size[1];
  for (const q of p.parts) {
    x0 = Math.min(x0, p.pivot[0] + q.x);
    y0 = Math.min(y0, p.pivot[1] + q.y);
    x1 = Math.max(x1, p.pivot[0] + q.x + q.w);
    y1 = Math.max(y1, p.pivot[1] + q.y + q.h);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
