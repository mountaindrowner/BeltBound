import type Phaser from 'phaser';
import palette from '../../art/style/palette.json' with { type: 'json' };
import type { ShipLook } from './ship-fx-layer.ts';
import { pageKey, pageLightKey } from './atlas-pages.ts';
import { decalCutSprite, decalSeat, stampDecal, type DecalPixels } from './decals.ts';

/**
 * Liveries (M8-ENDGAME A1, docs/design/endgame-side-quests-2026-12.md §4.5, §6.1): a livery is a mapping from palette
 * ramps to palette ramps, applied by the renderer to the flown hull and its ship-life parts. Render only: it reads the
 * game state through `cosmeticsLook` and never writes it.
 *
 * How it paints: the flown ship's look (an atlas frame, a pose frame, a composed ship-life pose or a damage look, see
 * src/render/ship-fx-layer.ts `ShipLook`) is copied once per (look, livery, decal) into its own texture, each pixel of a
 * swapped ramp moved to the same tone of the livery's ramp, and its light data (tools/art/lib/sprite-light.ts: B is
 * 1 + ramp * 8 + tone) moved to the same slot, so the sector's star still lights it in whole steps along its new ramp.
 * The decal (src/render/decals.ts) is stamped on after. The standard livery with no decal is the look itself: no copy,
 * nothing changes for a ship that wears neither.
 *
 * Ramps a livery never touches (`KEPT_RAMPS`): outlines and dark panel lines (space-navy), glass, lamps and engine light
 * (the glow ramps), and magic. A swap maps a ramp only to a ramp of the same length, so every tone has its place.
 */

export type Ramps = Readonly<Record<string, readonly string[]>>;
/** The palette's ramps, in its order (the light data's ramp index is this order). */
export const PALETTE_RAMPS: Ramps = palette.ramps;

export const STANDARD_LIVERY = 'livery.standard';

/** Ramps no livery repaints: outlines, glass and lamps, engines and magic. */
export const KEPT_RAMPS: ReadonlySet<string> = new Set(['space-navy', 'coolant-teal', 'hazard-red', 'exhaust', 'thrum-glow', 'tessel-trace', 'meridian-seam', 'magic-violet', 'magic-prism', 'magic-red', 'magic-green']);

/**
 * The three new liveries' ramp swaps (A1's art; ticket B2 writes them into content/cosmetics.json as each livery's
 * `swaps`, and the renderer then reads content's). Every body ramp a hull uses is named, so each livery changes every
 * hull in the catalogue; commonly paired ramps go to different targets so two-tone hulls stay two-tone.
 * - founder (Homecoming): Dock Nine's pale hulls and gold trim.
 * - ragline (Broken Oath): Ragline black, near-black gunmetal hulls (a gunmetal hull goes darker still, to morrow
 *   dusk) with charcoal trim and highlights (tessel graphite; the pale Meridian hulls go to it too, as white is in both
 *   pale ramps) (M8-ENDGAME-POLISH-01: it read rust red, then grey).
 * - registry (A Name on the Hull): the hull's first owner's sea-green with pale trim.
 */
export const LIVERY_SWAPS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  'livery.founder': {
    steel: 'vela-alloy',
    'helix-gunmetal': 'vela-alloy',
    'tessel-graphite': 'vela-alloy',
    'varkuun-slate': 'vela-alloy',
    'silicate-rock': 'vela-alloy',
    'pelagi-coral': 'vela-alloy',
    'morrow-dusk': 'vela-alloy',
    'vela-alloy': 'industrial-ochre',
    'meridian-pale': 'industrial-ochre',
    'industrial-ochre': 'industrial-ochre',
    'ragline-rust': 'industrial-ochre',
    'klykk-brass': 'industrial-ochre',
    'quor-violet': 'industrial-ochre',
    'belt-rock': 'industrial-ochre',
    'organic-green': 'industrial-ochre',
  },
  'livery.ragline': {
    steel: 'helix-gunmetal',
    'helix-gunmetal': 'morrow-dusk',
    'tessel-graphite': 'helix-gunmetal',
    'varkuun-slate': 'helix-gunmetal',
    'silicate-rock': 'helix-gunmetal',
    'pelagi-coral': 'helix-gunmetal',
    'morrow-dusk': 'helix-gunmetal',
    'vela-alloy': 'tessel-graphite',
    'meridian-pale': 'tessel-graphite',
    'industrial-ochre': 'tessel-graphite',
    'ragline-rust': 'tessel-graphite',
    'klykk-brass': 'tessel-graphite',
    'quor-violet': 'tessel-graphite',
    'belt-rock': 'tessel-graphite',
    'organic-green': 'tessel-graphite',
  },
  'livery.registry': {
    steel: 'eidu-ribbon',
    'helix-gunmetal': 'eidu-ribbon',
    'tessel-graphite': 'eidu-ribbon',
    'varkuun-slate': 'eidu-ribbon',
    'silicate-rock': 'eidu-ribbon',
    'pelagi-coral': 'eidu-ribbon',
    'morrow-dusk': 'eidu-ribbon',
    'vela-alloy': 'eidu-ribbon',
    'meridian-pale': 'eidu-ribbon',
    'industrial-ochre': 'vela-alloy',
    'ragline-rust': 'vela-alloy',
    'klykk-brass': 'vela-alloy',
    'quor-violet': 'vela-alloy',
    'belt-rock': 'vela-alloy',
    'organic-green': 'vela-alloy',
  },
};

/** A livery's art defaults, as content/cosmetics.json `liveries` should hold them (B2): the unlock flag and the swaps. */
export const LIVERIES: readonly { readonly id: string; readonly unlockedBy: string | null; readonly swaps: Readonly<Record<string, string>> }[] = [
  { id: STANDARD_LIVERY, unlockedBy: null, swaps: {} },
  { id: 'livery.founder', unlockedBy: 'side.homecoming.done', swaps: LIVERY_SWAPS['livery.founder']! },
  { id: 'livery.ragline', unlockedBy: 'side.broken-oath.done', swaps: LIVERY_SWAPS['livery.ragline']! },
  { id: 'livery.registry', unlockedBy: 'side.name-on-hull.done', swaps: LIVERY_SWAPS['livery.registry']! },
];

const rgbOf = (hex: string): number => parseInt(hex.slice(1, 7), 16);

/** Why a set of swaps is not a valid livery over these ramps (empty when it is one). */
export function liveryProblems(id: string, swaps: Readonly<Record<string, string>>, ramps: Ramps = PALETTE_RAMPS): string[] {
  const out: string[] = [];
  for (const [from, to] of Object.entries(swaps)) {
    if (!ramps[from]) out.push(`${id}: swaps unknown ramp ${from}`);
    else if (!ramps[to]) out.push(`${id}: swaps ${from} to unknown ramp ${to}`);
    else if (ramps[from]!.length !== ramps[to]!.length) out.push(`${id}: ${from} has ${ramps[from]!.length} tones, ${to} has ${ramps[to]!.length}`);
    if (KEPT_RAMPS.has(from) && from !== to) out.push(`${id}: repaints ${from}, which liveries keep`);
  }
  // A colour in two ramps (white) is one pixel colour: every ramp that holds it must send it to the same place.
  const sent = new Map<string, Set<string>>();
  for (const [name, colours] of Object.entries(ramps)) {
    const to = swaps[name] !== undefined && ramps[swaps[name]!]?.length === colours.length ? ramps[swaps[name]!]! : colours;
    colours.forEach((hex, tone) => sent.set(hex, (sent.get(hex) ?? new Set()).add(to[tone]!)));
  }
  for (const [hex, targets] of sent) if (targets.size > 1) out.push(`${id}: ${hex} is in more than one ramp and would go to ${[...targets].join(' and ')}`);
  return out;
}

/** A livery as lookups: pixel colour (0xRRGGBB) to colour, and light slot code (B channel) to code. */
export interface LiveryTable {
  readonly colours: ReadonlyMap<number, number>;
  readonly codes: Uint8Array;
}

/**
 * The lookups for a set of swaps. A colour is read as the first ramp that holds it (the light data's rule,
 * tools/art/lib/sprite-light.ts `paletteSlots`); a swap to an unknown ramp or a ramp of another length is ignored.
 */
export function liveryTable(swaps: Readonly<Record<string, string>>, ramps: Ramps = PALETTE_RAMPS): LiveryTable {
  const names = Object.keys(ramps);
  const index = new Map(names.map((n, i) => [n, i]));
  const colours = new Map<number, number>();
  const seen = new Set<number>();
  const codes = new Uint8Array(256);
  for (let c = 0; c < 256; c++) codes[c] = c;
  names.forEach((name, ramp) => {
    const from = ramps[name]!;
    const to = swaps[name];
    const target = to !== undefined && ramps[to] && ramps[to]!.length === from.length ? ramps[to]! : null;
    from.forEach((hex, tone) => {
      const rgb = rgbOf(hex);
      if (seen.has(rgb)) return;
      seen.add(rgb);
      if (target === null || to === name) return;
      colours.set(rgb, rgbOf(target[tone]!));
      const code = 1 + ramp * 8 + tone;
      if (code < 256) codes[code] = 1 + index.get(to!)! * 8 + tone;
    });
  });
  return { colours, codes };
}

/**
 * Repaint one look's pixels through a livery (pure; new arrays, the inputs are not touched). `light` is its light data
 * laid out alike, or null for a look drawn unlit.
 */
export function repaint(colour: ArrayLike<number>, light: ArrayLike<number> | null, table: LiveryTable): { colour: Uint8Array; light: Uint8Array | null } {
  const out = Uint8Array.from(colour);
  const lit = light === null ? null : Uint8Array.from(light);
  for (let i = 0; i < out.length; i += 4) {
    if (out[i + 3] === 0) continue;
    const to = table.colours.get((out[i]! << 16) | (out[i + 1]! << 8) | out[i + 2]!);
    if (to !== undefined) {
      out[i] = (to >> 16) & 255;
      out[i + 1] = (to >> 8) & 255;
      out[i + 2] = to & 255;
    }
    if (lit !== null) lit[i + 2] = table.codes[lit[i + 2]!]!;
  }
  return { colour: out, light: lit };
}

// ---------------------------------------------------------------------------------------------------------------------
// The narrow seam to the game (E1a's state, B2's content): everything A1's render reads, in one place.

/** What the cosmetics art needs from the game. */
export interface CosmeticsLook {
  /** The flown ship's livery id and its swaps (empty for the standard livery or one with no swaps). */
  readonly livery: string;
  readonly swaps: Readonly<Record<string, string>>;
  /** The pilot's decal (a cosmetic id, `decal.<name>`) and its sprite, or null for none. */
  readonly decal: string | null;
  readonly decalSprite: string | null;
}

/** The minimum of the game state read here (schema 39 adds `livery` and `pilot.decal`; both may be missing before it). */
export interface CosmeticsState {
  readonly hullId: string;
  readonly flags: Readonly<Record<string, boolean>>;
  readonly pilot: { readonly name: string; readonly decal?: string | null };
  readonly livery?: string;
}

/** A content list that may come as an array or as a map of id to record (the loader decides; both are read). */
export function listOf<T>(x: unknown): readonly T[] {
  if (Array.isArray(x)) return x as T[];
  if (x instanceof Map) return [...(x.values() as Iterable<T>)];
  return [];
}

/**
 * The content's cosmetics block (content/cosmetics.json, B2), or null before it is filled. E1a ships the file with
 * empty lists, so an all-empty block counts as not filled yet and the art's own tables stand in until B2 lands.
 */
export function contentCosmetics(content: unknown): { liveries: unknown; decals: unknown; monuments: unknown } | null {
  const c = (content as { cosmetics?: { liveries?: unknown; decals?: unknown; monuments?: unknown } } | null)?.cosmetics;
  if (!c) return null;
  const block = { liveries: c.liveries ?? [], decals: c.decals ?? [], monuments: c.monuments ?? [] };
  const filled = listOf(block.liveries).length + listOf(block.decals).length + listOf(block.monuments).length > 0;
  return filled ? block : null;
}

/** A livery's swaps: content's when it has them, else the art's own (LIVERY_SWAPS); {} for an unknown livery. */
export function liverySwaps(content: unknown, livery: string): Readonly<Record<string, string>> {
  const c = contentCosmetics(content);
  const fromContent = c ? listOf<{ id: string; swaps?: Record<string, string> }>(c.liveries).find((l) => l.id === livery) : undefined;
  return fromContent?.swaps ?? LIVERY_SWAPS[livery] ?? {};
}

/**
 * QA preview (render only, `?e2e=1&livery=<id>&decal=<id>`): lets a capture show a livery and a decal before the save
 * schema that stores them exists. Ignored unless e2e is on; never written anywhere.
 */
let previewOf: { search: string; livery: string | null; decal: string | null } | null = null;
function preview(): { livery: string | null; decal: string | null } {
  const search = typeof location === 'undefined' ? '' : location.search;
  if (previewOf?.search !== search) {
    const q = new URLSearchParams(search);
    const on = q.get('e2e') === '1';
    previewOf = { search, livery: on ? q.get('livery') : null, decal: on ? q.get('decal') : null };
  }
  return previewOf;
}

/** What the flown ship wears now (render only: reads the state, never writes it). */
export function cosmeticsLook(content: unknown, state: CosmeticsState): CosmeticsLook {
  const qa = preview();
  const livery = qa.livery ?? state.livery ?? STANDARD_LIVERY;
  const decal = qa.decal ?? state.pilot.decal ?? null;
  const c = contentCosmetics(content);
  const decalDef = decal === null ? undefined : c ? listOf<{ id: string; sprite?: string }>(c.decals).find((d) => d.id === decal) : undefined;
  return { livery, swaps: livery === STANDARD_LIVERY ? {} : liverySwaps(content, livery), decal, decalSprite: decal === null ? null : (decalDef?.sprite ?? decal) };
}

// ---------------------------------------------------------------------------------------------------------------------
// The painter (Phaser side). Only types come from Phaser here, so the pure parts above test without a browser.

/** Pixels of a texture frame: RGBA rows of its cut. */
interface Pixels {
  readonly data: Uint8Array;
  readonly w: number;
  readonly h: number;
}

/** Phaser.Textures.FilterMode.NEAREST (a value, so this module needs no runtime import of Phaser). */
const NEAREST = 1;
/** Dressed looks kept before the least recently shown are dropped. */
const DRESS_CACHE = 96;

/**
 * Dresses the flown ship's look in its livery and decal (one per flight scene). `litTexture` and `unlitTexture` are the
 * scene's light hooks (src/render/ship-fx-layer.ts): a dressed texture is lit with its repainted light data.
 */
export class ShipDresser {
  private readonly scene: Phaser.Scene;
  private readonly kept = new Map<string, { light: string | null; used: number }>();
  private readonly tables = new Map<string, LiveryTable>();
  private frame = 0;
  private scratch: HTMLCanvasElement | null = null;
  litTexture: ((key: string, light: string) => void) | null = null;
  unlitTexture: ((key: string) => void) | null = null;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    scene.events.once('shutdown', () => {
      for (const [key, v] of this.kept) {
        this.unlitTexture?.(key);
        if (scene.textures.exists(key)) scene.textures.remove(key);
        if (v.light !== null && scene.textures.exists(v.light)) scene.textures.remove(v.light);
      }
      this.kept.clear();
    });
  }

  /** How many dressed looks are kept now. */
  get count(): number {
    return this.kept.size;
  }

  /**
   * The look to show: `look` itself for the standard livery with no decal (or anything that cannot be read), else its
   * dressed copy. `hullId` picks the decal's seat; `shift` is how far the part under the seat has moved in this look
   * (the ship-life core does not move, so normally none). Render only.
   */
  look(look: ShipLook, wear: CosmeticsLook, hullId: string, shift: { readonly dx: number; readonly dy: number } = { dx: 0, dy: 0 }): ShipLook {
    this.frame++;
    const plain = Object.keys(wear.swaps).length === 0;
    const seat = wear.decalSprite === null ? null : decalSeat(hullId);
    const decalId = seat === null || wear.decalSprite === null ? null : decalCutSprite(wear.decalSprite, seat.size);
    const decalReady = decalId !== null && this.scene.textures.exists('sprites') && this.scene.textures.get('sprites').has(decalId);
    if (plain && !decalReady) return look;
    const key = `dress.${wear.livery}.${decalReady ? decalId : 'none'}.${shift.dx},${shift.dy}.${look.key}.${look.frame ?? ''}`;
    const hit = this.kept.get(key);
    if (hit) {
      hit.used = this.frame;
      return { key, frame: undefined, origin: look.origin };
    }
    const colour = this.read(look.key, look.frame);
    if (colour === null) return look;
    const light = this.readLight(look.key, look.frame);
    let table = this.tables.get(wear.livery);
    if (!table) {
      table = liveryTable(wear.swaps);
      this.tables.set(wear.livery, table);
    }
    const painted = plain ? { colour: Uint8Array.from(colour.data), light: light === null ? null : Uint8Array.from(light.data) } : repaint(colour.data, light?.data ?? null, table);
    if (decalReady && seat !== null) {
      const decal = this.read('sprites', decalId!);
      if (decal !== null) {
        const pixels: DecalPixels = { data: decal.data, w: decal.w, h: decal.h };
        stampDecal(painted.colour, painted.light, colour.w, colour.h, Math.round(look.origin[0] * colour.w) + seat.x + shift.dx, Math.round(look.origin[1] * colour.h) + seat.y + shift.dy, pixels);
      }
    }
    const tex = this.scene.textures;
    if (tex.exists(key)) tex.remove(key);
    tex.addUint8Array(key, painted.colour, colour.w, colour.h)?.setFilter(NEAREST);
    let lightKey: string | null = null;
    if (painted.light !== null) {
      lightKey = `${key}.light`;
      if (tex.exists(lightKey)) tex.remove(lightKey);
      tex.addUint8Array(lightKey, painted.light, colour.w, colour.h)?.setFilter(NEAREST);
      this.litTexture?.(key, lightKey);
    }
    this.kept.set(key, { light: lightKey, used: this.frame });
    if (this.kept.size > DRESS_CACHE) this.drop();
    return { key, frame: undefined, origin: look.origin };
  }

  /** Drop the dressed looks not shown for a while (never this frame's). */
  private drop(): void {
    const old = [...this.kept].filter(([, v]) => this.frame - v.used > 2).sort((a, b) => a[1].used - b[1].used);
    for (const [key, v] of old.slice(0, Math.max(0, this.kept.size - DRESS_CACHE / 2))) {
      this.unlitTexture?.(key);
      this.scene.textures.remove(key);
      if (v.light !== null) this.scene.textures.remove(v.light);
      this.kept.delete(key);
    }
  }

  /** A frame's pixels (or a whole texture's when `frame` is undefined), from a canvas read or the raw bytes it was made from. */
  private read(key: string, frame: string | undefined): Pixels | null {
    const tex = this.scene.textures;
    if (!tex.exists(key)) return null;
    const f = tex.getFrame(key, frame);
    if (!f) return null;
    const src = f.source.source as unknown;
    const w = f.cutWidth;
    const h = f.cutHeight;
    const data = new Uint8Array(w * h * 4);
    if (src instanceof Uint8Array) {
      const sw = f.source.width;
      for (let y = 0; y < h; y++) data.set(src.subarray(((f.cutY + y) * sw + f.cutX) * 4, ((f.cutY + y) * sw + f.cutX + w) * 4), y * w * 4);
      return { data, w, h };
    }
    this.scratch ??= document.createElement('canvas');
    const canvas = this.scratch;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, w, h, 0, 0, w, h);
    data.set(ctx.getImageData(0, 0, w, h).data);
    return { data, w, h };
  }

  /** The light data laid out like a look, or null for one drawn unlit (a damage look). */
  private readLight(key: string, frame: string | undefined): Pixels | null {
    const tex = this.scene.textures;
    if (key === 'sprites' && frame !== undefined) {
      const f = tex.getFrame('sprites', frame);
      if (!f) return null;
      // The frame's page: page 0 is the atlas's own first source, a later page n is `sprites-page-n` joined in.
      let lightKey = 'sprites-light';
      for (let n = 1; tex.exists(pageKey(n)); n++) if (tex.get(pageKey(n)).source[0] === f.source) lightKey = pageLightKey(n, false);
      return this.readAt(lightKey, f);
    }
    if (key === 'poses' && frame !== undefined) {
      const f = tex.getFrame('poses', frame);
      return f ? this.readAt('poses-light', f) : null;
    }
    if (key.startsWith('life.') && tex.exists(`${key}.light`)) return this.read(`${key}.light`, undefined);
    return null;
  }

  /** The pixels of another texture at a frame's cut (light data is laid out exactly like its atlas). */
  private readAt(key: string, f: Phaser.Textures.Frame): Pixels | null {
    const tex = this.scene.textures;
    if (!tex.exists(key)) return null;
    const t = tex.get(key);
    const name = `dress.cut.${f.cutX}.${f.cutY}.${f.cutWidth}.${f.cutHeight}`;
    if (!t.has(name)) t.add(name, 0, f.cutX, f.cutY, f.cutWidth, f.cutHeight);
    return this.read(key, name);
  }
}

