/**
 * The magic colours (Magitech retrofit R1, docs/adr/0003-magitech-direction.md): one place for the render-side
 * constants of the four magic ramps in art/style/palette.json, so effects name a tone instead of scattering hex.
 *
 * - `magic-violet` is player and allied magic: engine fire, wards, conjured shapes, shots and the mining beam.
 * - `magic-prism` is an accent only: a single glint pixel, never a fill, and never on enemy magic.
 * - `magic-red` is Red Wake magic and `magic-green` scavenger magic; both are drawn broken (an edge missing).
 * Other hostiles keep their own colours. Pure data and lookups; nothing here touches game state.
 */

/** magic-violet, dark to light. */
export const MAGIC_VIOLET = [0x241a5c, 0x3d2fa8, 0x5a4ae0, 0x8fa0ff, 0xc8ceff, 0xeef0ff] as const;
/** magic-prism: pink, cyan, yellow. */
export const PRISM = [0xff9ad5, 0x7ff0ff, 0xfff3a0] as const;
/** magic-red, dark to light. */
export const MAGIC_RED = [0x5c0f1e, 0xa01a2e, 0xd8283c, 0xff7a7a, 0xffe0dc] as const;
/** magic-green, dark to light. */
export const MAGIC_GREEN = [0x103d1c, 0x1d6e30, 0x2fae4a, 0x8af27a, 0xe8ffd8] as const;

/** Whose magic: ours (the player and allies), the Red Wake's, or the scavengers'. */
export type MagicKind = 'ours' | 'red' | 'green';

/** Four named tones a small magic shape is drawn in: its far edges (mid), near edges (light), a glint (white), a dark rim. */
export interface MagicTones {
  readonly dark: number;
  readonly mid: number;
  readonly light: number;
  readonly white: number;
}

export const MAGIC_TONES: Readonly<Record<MagicKind, MagicTones>> = {
  ours: { dark: MAGIC_VIOLET[1], mid: MAGIC_VIOLET[2], light: MAGIC_VIOLET[3], white: MAGIC_VIOLET[5] },
  red: { dark: MAGIC_RED[1], mid: MAGIC_RED[2], light: MAGIC_RED[3], white: MAGIC_RED[4] },
  green: { dark: MAGIC_GREEN[1], mid: MAGIC_GREEN[2], light: MAGIC_GREEN[3], white: MAGIC_GREEN[4] },
};

/** The same shape on the beat a shot leaves: every tone a step up. */
export const MAGIC_FLASH: Readonly<Record<MagicKind, MagicTones>> = {
  ours: { dark: MAGIC_VIOLET[2], mid: MAGIC_VIOLET[3], light: MAGIC_VIOLET[5], white: MAGIC_VIOLET[5] },
  red: { dark: MAGIC_RED[2], mid: MAGIC_RED[3], light: MAGIC_RED[4], white: MAGIC_RED[4] },
  green: { dark: MAGIC_GREEN[2], mid: MAGIC_GREEN[3], light: MAGIC_GREEN[4], white: MAGIC_GREEN[4] },
};

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0').toUpperCase()}`;

/**
 * Engine fire by whose magic it is: five palette colours, fringe first and hottest last (the shape the compiled engine
 * profiles use, src/render/asset-registry.ts `RegistryEngine.colours`). Violet skips its darkest tone, which would
 * vanish against space.
 */
export const MAGIC_FIRE: Readonly<Record<MagicKind, readonly [string, string, string, string, string]>> = {
  ours: [hex(MAGIC_VIOLET[1]), hex(MAGIC_VIOLET[2]), hex(MAGIC_VIOLET[3]), hex(MAGIC_VIOLET[4]), hex(MAGIC_VIOLET[5])],
  red: [hex(MAGIC_RED[0]), hex(MAGIC_RED[1]), hex(MAGIC_RED[2]), hex(MAGIC_RED[3]), hex(MAGIC_RED[4])],
  green: [hex(MAGIC_GREEN[0]), hex(MAGIC_GREEN[1]), hex(MAGIC_GREEN[2]), hex(MAGIC_GREEN[3]), hex(MAGIC_GREEN[4])],
};

/** A hostile's magic by its faction (content/enemies.json `faction`): red for the Red Wake, green for scavengers, else none (it keeps its own colours). */
export function hostileMagic(faction: string): 'red' | 'green' | null {
  if (faction === 'faction.red-wake') return 'red';
  if (faction === 'faction.scavengers') return 'green';
  return null;
}
