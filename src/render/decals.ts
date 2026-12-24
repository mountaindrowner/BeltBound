import palette from '../../art/style/palette.json' with { type: 'json' };
import seatFile from '../../art/recipes/decals/seats.json' with { type: 'json' };

/**
 * Decals (M8-ENDGAME A1, docs/design/endgame-side-quests-2026-12.md §4.4, §4.5, §6.1): the pilot's chosen emblem,
 * painted on the ship they fly. The emblems are atlas sprites drawn by tools/art/decals.ts (each in a 9, 7 and 5 px cut);
 * where one sits on each hull is art/recipes/decals/seats.json, computed from the hull's own pixels by
 * `node tools/art/decal-seats.ts` (the largest flat patch of hull off its kits and inside its ship-life core, and the
 * largest cut that fits there). The painter (src/render/livery.ts `ShipDresser`) stamps it into the flown ship's look,
 * so it turns, poses and takes the light with the hull and stays under the guns. Render only.
 */

/** A hull's seat: the decal cut that fits and its box's top-left pixel edge relative to the hull sprite's pivot. */
export interface DecalSeat {
  readonly sprite: string;
  readonly size: 9 | 7 | 5;
  readonly x: number;
  readonly y: number;
}

const SEATS: Readonly<Record<string, DecalSeat>> = seatFile.seats as Readonly<Record<string, DecalSeat>>;

/** The decal seat on a hull (content hull id), or null for a hull that has none. */
export function decalSeat(hullId: string): DecalSeat | null {
  return SEATS[hullId] ?? null;
}

/** Every hull with a seat (tests). */
export function seatedHulls(): string[] {
  return Object.keys(SEATS);
}

/** The atlas sprite of a decal's cut (`decal.fleet` at 7 px is `decal.fleet.small`; tools/art/decals.ts). */
export function decalCutSprite(decalSprite: string, size: 9 | 7 | 5): string {
  return size === 9 ? decalSprite : `${decalSprite}${size === 7 ? '.small' : '.tiny'}`;
}

/** The five mastery decals' art defaults, as content/cosmetics.json `decals` should hold them (B2): sprite and unlock flag. */
export const DECALS: readonly { readonly id: string; readonly sprite: string; readonly unlockedBy: string }[] = ['industrial', 'collector', 'fleet', 'explorer', 'commerce'].map((goal) => ({ id: `decal.${goal}`, sprite: `decal.${goal}`, unlockedBy: `mastery.${goal}` }));

/** Ramps whose top tone glows and is never lit (tools/art/lib/sprite-light.ts GLOW_RAMPS). */
const GLOW_RAMPS: ReadonlySet<string> = new Set(['hazard-red', 'coolant-teal', 'exhaust', 'thrum-glow', 'tessel-trace', 'meridian-seam']);

let slotCodes: Map<number, number> | null = null;
/**
 * Pixel colour (0xRRGGBB) to its light slot code (B: 1 + ramp * 8 + tone; 0 for the outline and the glow tones, which
 * are never lit), by the light data's rule (first ramp that holds a colour).
 */
export function slotCode(rgb: number): number {
  if (slotCodes === null) {
    const codes = new Map<number, number>();
    Object.entries(palette.ramps as Record<string, string[]>).forEach(([name, colours], ramp) => {
      colours.forEach((hex, tone) => {
        const c = parseInt(hex.slice(1, 7), 16);
        if (codes.has(c)) return;
        const unlit = (name === 'space-navy' && tone === 0) || (GLOW_RAMPS.has(name) && tone === colours.length - 1);
        codes.set(c, unlit ? 0 : 1 + ramp * 8 + tone);
      });
    });
    slotCodes = codes;
  }
  return slotCodes.get(rgb) ?? 0;
}

/** A decal's pixels (RGBA rows). */
export interface DecalPixels {
  readonly data: ArrayLike<number>;
  readonly w: number;
  readonly h: number;
}

/**
 * Stamp a decal into a look's pixels in place, its top-left at (x, y) of the look: only over the hull's own opaque
 * pixels, so a part that has moved off the seat is never painted past. Its light slots are its own colours' (the tilt
 * stays the hull's), so it is lit as painted metal. Returns how many pixels it painted.
 */
export function stampDecal(colour: Uint8Array, light: Uint8Array | null, w: number, h: number, x: number, y: number, decal: DecalPixels): number {
  let painted = 0;
  for (let dy = 0; dy < decal.h; dy++) {
    for (let dx = 0; dx < decal.w; dx++) {
      const j = (dy * decal.w + dx) * 4;
      if (decal.data[j + 3] === 0) continue;
      const tx = x + dx;
      const ty = y + dy;
      if (tx < 0 || ty < 0 || tx >= w || ty >= h) continue;
      const i = (ty * w + tx) * 4;
      if (colour[i + 3] === 0) continue;
      colour[i] = decal.data[j]!;
      colour[i + 1] = decal.data[j + 1]!;
      colour[i + 2] = decal.data[j + 2]!;
      if (light !== null) light[i + 2] = slotCode((decal.data[j]! << 16) | (decal.data[j + 1]! << 8) | decal.data[j + 2]!);
      painted++;
    }
  }
  return painted;
}
