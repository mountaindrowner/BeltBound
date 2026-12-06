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

/**
 * Our marks in flight (Magitech R3): the lock reticle's notches, pip and firing marks on a hostile you have selected,
 * the brackets round an ally or anything in reach, ally markers and their ward line, our colony's ward ring. Violet,
 * like our magic. Hostile marking keeps its coral: it means danger, not magic.
 */
export const OUR_MARKS = {
  /** Lock notches and the pip over the reticle. */
  notch: MAGIC_VIOLET[4],
  /** The notches on the frame a shot of yours leaves. */
  notchFlash: MAGIC_VIOLET[5],
  /** The firing marks inside the brackets (the only firing mark under Reduce motion). */
  firing: MAGIC_VIOLET[3],
  /** Brackets on something you can act on now (a rock in reach, a station, a gate), and its pip. */
  inReach: MAGIC_VIOLET[4],
  /** Allies: their brackets, chevron, edge marker and hit ring. */
  ally: MAGIC_VIOLET[3],
  /** A ward's share on an ally's small world bar, and our colony's ward ring. */
  ward: MAGIC_VIOLET[3],
} as const;

/** Who flies a ship, for its fire and wake. */
export type Flier = 'player' | 'ally' | 'civilian' | 'hostile';

/**
 * A ship's fire and wake by who flies it (Magitech R1 and R3): you and your allies (convoy freighters, hired escorts)
 * burn our violet with a wake by maker; civilian traffic burns violet with its maker's wake but never the prism glint
 * (the glint is ours), and sheds into what the wake pool has spare (`background`); the Red Wake burns red and
 * scavengers green; any other hostile its own fire (`fire` null).
 */
export function flierMagic(flier: Flier, faction = ''): { readonly fire: MagicKind | null; readonly glint: boolean; readonly background: boolean } {
  if (flier === 'hostile') return { fire: hostileMagic(faction), glint: false, background: false };
  return { fire: 'ours', glint: flier !== 'civilian', background: flier === 'civilian' };
}

/** A muzzle blast's tones (src/render/muzzle-blast.ts): flash core, flash and ring, edge, casing, sparks, smoke thinning out. */
export interface BlastTones {
  readonly core: number;
  readonly hot: number;
  readonly flame: number;
  readonly casing: number;
  readonly spark: number;
  readonly smoke: number;
  readonly smokeThin: number;
  readonly smokeLast: number;
}

/** Industrial ochre 2: a spent casing is brass whoever fires it. */
const BRASS = 0xba7b38;

/**
 * The cannon blast by whose magic (Magitech R3; industrial ochre before): ours violet with prism sparks; the Red Wake's
 * red and the scavengers' green, without the prism. The spent casing stays brass.
 */
export const BLAST_TONES: Readonly<Record<MagicKind, BlastTones>> = {
  ours: { core: MAGIC_VIOLET[5], hot: MAGIC_VIOLET[4], flame: MAGIC_VIOLET[3], casing: BRASS, spark: PRISM[1], smoke: MAGIC_VIOLET[2], smokeThin: MAGIC_VIOLET[1], smokeLast: MAGIC_VIOLET[0] },
  red: { core: MAGIC_RED[4], hot: MAGIC_RED[3], flame: MAGIC_RED[2], casing: BRASS, spark: MAGIC_RED[3], smoke: MAGIC_RED[1], smokeThin: MAGIC_RED[0], smokeLast: MAGIC_RED[0] },
  green: { core: MAGIC_GREEN[4], hot: MAGIC_GREEN[3], flame: MAGIC_GREEN[2], casing: BRASS, spark: MAGIC_GREEN[3], smoke: MAGIC_GREEN[1], smokeThin: MAGIC_GREEN[0], smokeLast: MAGIC_GREEN[0] },
};
