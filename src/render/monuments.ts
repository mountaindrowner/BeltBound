import type Phaser from 'phaser';
import { contentCosmetics, listOf } from './livery.ts';

/**
 * Home monuments (M8-ENDGAME A1, docs/design/endgame-side-quests-2026-12.md §4.4, §4.5, §6.1): the five mastery
 * monuments and the founder's trophy, drawn beside the first claim's rock (`site.anchor.first-claim`), taking no socket.
 * Each is an atlas sprite from art/recipes/monuments (lit like a station); the Collector's plinth carries your rarest
 * owned hull at 1x on its deck. A monument shows once its unlock flag is set. Render only: it reads the state and never
 * writes it.
 */

export const MONUMENT_SITE = 'site.anchor.first-claim';

/** The six monuments' art defaults, as content/cosmetics.json `monuments` should hold them (B2): sprite, unlock flag, slot. */
export const MONUMENTS: readonly { readonly id: string; readonly sprite: string; readonly unlockedBy: string; readonly slot: number }[] = [
  { id: 'monument.industrial', sprite: 'monument.industrial', unlockedBy: 'mastery.industrial', slot: 0 },
  { id: 'monument.collector', sprite: 'monument.collector', unlockedBy: 'mastery.collector', slot: 1 },
  { id: 'monument.fleet', sprite: 'monument.fleet', unlockedBy: 'mastery.fleet', slot: 2 },
  { id: 'monument.explorer', sprite: 'monument.explorer', unlockedBy: 'mastery.explorer', slot: 3 },
  { id: 'monument.commerce', sprite: 'monument.commerce', unlockedBy: 'mastery.commerce', slot: 4 },
  { id: 'monument.founder-trophy', sprite: 'monument.founder-trophy', unlockedBy: 'side.homecoming.done', slot: 5 },
];

/**
 * Where each slot's monument stands (its pivot, the foot of the plinth), from the claim site's centre in world units: a
 * shallow arc below the home rock (its sockets lie within 42 of the centre and its rock within 52), 44 apart so the
 * widest (38 px) never touch. Slot 1, the Collector's, is not on the arc but on a pad east of the rock (`COLLECTOR_PAD`):
 * the hull it carries is drawn at 1x, and the rarest owned hull is often a capital ship hundreds of pixels long.
 */
export const MONUMENT_SLOTS: readonly (readonly [number, number] | null)[] = [[-88, 106], null, [-44, 118], [0, 122], [44, 118], [88, 106]];
/** The Collector's pad: the stack's west edge this far east of the site's centre (past the arc's east end, 107), centred north to south. */
export const COLLECTOR_PAD = 118;

/** The Collector's plinth: the hull stands on its deck, the middle of its stern row on the plinth's `stand` anchor. */
export const COLLECTOR = 'monument.collector';

/** Where the hull's pivot goes, from the plinth's pivot: its bottom row resting on the deck at `stand`, centred on it. */
export function hullOnStand(stand: { readonly x: number; readonly y: number }, hull: SpriteMeta): [number, number] {
  return [stand.x, stand.y - (hull.size[1] - hull.pivot[1])];
}

/** A sprite's size, pivot and anchors as the registry has them. */
export interface SpriteMeta {
  readonly size: readonly [number, number];
  readonly pivot: readonly [number, number];
  readonly anchors: readonly { readonly id: string; readonly x: number; readonly y: number }[];
}

/** The minimum of the state read here. */
export interface MonumentState {
  readonly sectorId: string;
  readonly hullId: string;
  readonly flags: Readonly<Record<string, boolean>>;
  readonly hangar: readonly { readonly hullId: string }[];
  /** Schema 39 (E1a): every hull ever owned and its first source; may be missing before it. */
  readonly legacy?: { readonly hulls?: Readonly<Record<string, string>> };
}

/** The minimum of the content read here. */
export interface MonumentContent {
  readonly hulls: ReadonlyMap<string, { readonly sprite: string; readonly class: string; readonly price: number }>;
  readonly sectors: ReadonlyMap<string, { readonly claimSites: readonly { readonly id: string; readonly x: number; readonly y: number }[] }>;
}

export interface MonumentShown {
  readonly id: string;
  readonly sprite: string;
  readonly slot: number;
  /** World position of its pivot. */
  readonly x: number;
  readonly y: number;
  /** The hull sprite standing on it (the Collector's), else null. */
  readonly hull: string | null;
}

const CLASS_RANK: Readonly<Record<string, number>> = { C: 4, H: 3, M: 2, S: 1 };

/**
 * Your rarest owned hull (the Collector's plinth): of every hull ever owned (schema 39's `legacy.hulls`) or, before it,
 * the flown ship and the hangar's, the largest class, then the dearest, then by id. Null when none is known.
 */
export function rarestHull(content: MonumentContent, state: MonumentState): string | null {
  const owned = new Set<string>([...Object.keys(state.legacy?.hulls ?? {}), state.hullId, ...state.hangar.map((s) => s.hullId)]);
  const known = [...owned].filter((id) => content.hulls.has(id));
  known.sort((a, b) => {
    const ha = content.hulls.get(a)!;
    const hb = content.hulls.get(b)!;
    return (CLASS_RANK[hb.class] ?? 0) - (CLASS_RANK[ha.class] ?? 0) || hb.price - ha.price || a.localeCompare(b);
  });
  return known[0] ?? null;
}

/**
 * The Collector's foot on its pad, from the site's centre: west edge `COLLECTOR_PAD` east of it, the plinth and the hull
 * standing on it centred north to south on the rock.
 */
export function collectorPad(plinth: SpriteMeta, hull: SpriteMeta | null): [number, number] {
  const stand = plinth.anchors.find((a) => a.id === 'stand') ?? { x: 0, y: -plinth.pivot[1] };
  const at = hull === null ? null : hullOnStand(stand, hull);
  const half = Math.max(plinth.pivot[0], plinth.size[0] - plinth.pivot[0], hull === null ? 0 : Math.max(hull.pivot[0] - at![0], hull.size[0] - hull.pivot[0] + at![0]));
  const top = hull === null ? plinth.pivot[1] : Math.max(plinth.pivot[1], hull.pivot[1] - at![1]);
  const bottom = plinth.size[1] - plinth.pivot[1];
  return [COLLECTOR_PAD + half, Math.round((top - bottom) / 2)];
}

/**
 * The monuments to draw in the state's sector now: none unless the first claim's site is here; each unlocked one at its
 * slot. `sprites` (the registry's) places the Collector on its pad by the size of the hull it carries.
 */
export function monumentsShown(content: MonumentContent, state: MonumentState, sprites: Readonly<Record<string, SpriteMeta>> = {}): MonumentShown[] {
  const site = content.sectors.get(state.sectorId)?.claimSites.find((s) => s.id === MONUMENT_SITE);
  if (!site) return [];
  const c = contentCosmetics(content);
  // Each list falls back on its own: content may fill liveries (a side quest's) before it fills monuments (B2).
  const fromContent = c ? listOf<{ id: string; sprite: string; unlockedBy: string | null; slot: number }>(c.monuments) : [];
  const defs = fromContent.length > 0 ? fromContent : MONUMENTS;
  const out: MonumentShown[] = [];
  for (const m of defs) {
    if (m.unlockedBy !== null && state.flags[m.unlockedBy] !== true) continue;
    const hullId = m.id === COLLECTOR ? rarestHull(content, state) : null;
    const hull = hullId === null ? null : content.hulls.get(hullId)!.sprite;
    const plinth = sprites[m.sprite];
    const at = m.slot === 1 ? (plinth ? collectorPad(plinth, hull === null ? null : (sprites[hull] ?? null)) : [COLLECTOR_PAD + 20, 0]) : MONUMENT_SLOTS[m.slot];
    if (!at) continue;
    out.push({ id: m.id, sprite: m.sprite, slot: m.slot, x: site.x + at[0], y: site.y + at[1], hull });
  }
  return out.sort((a, b) => a.slot - b.slot);
}

/**
 * Draws the monuments for one flight scene: made again only when what is shown changes (`sync` compares a key), each
 * just under the player's ship in the display list.
 */
export class MonumentLayer {
  private readonly scene: Phaser.Scene;
  private readonly sprites: Readonly<Record<string, SpriteMeta>>;
  private images: Phaser.GameObjects.Image[] = [];
  private key = '';

  constructor(scene: Phaser.Scene, sprites: Readonly<Record<string, SpriteMeta>>) {
    this.scene = scene;
    this.sprites = sprites;
  }

  /** The images drawn now (QA and tests). */
  get count(): number {
    return this.images.length;
  }

  sync(content: MonumentContent, state: MonumentState, below: Phaser.GameObjects.GameObject): void {
    const shown = monumentsShown(content, state, this.sprites).filter((m) => this.sprites[m.sprite] !== undefined);
    const key = shown.map((m) => `${m.id}@${m.x},${m.y}:${m.hull ?? ''}`).join(';');
    if (key === this.key) return;
    this.key = key;
    for (const i of this.images) i.destroy();
    this.images = [];
    const place = (sprite: string, x: number, y: number): void => {
      const meta = this.sprites[sprite]!;
      const image = this.scene.add.image(x, y, 'sprites', sprite).setOrigin(meta.pivot[0] / meta.size[0], meta.pivot[1] / meta.size[1]);
      this.scene.children.moveBelow(image as Phaser.GameObjects.GameObject, below);
      this.images.push(image);
    };
    for (const m of shown) {
      place(m.sprite, m.x, m.y);
      const stand = this.sprites[m.sprite]!.anchors.find((a) => a.id === 'stand');
      if (m.hull !== null && stand && this.sprites[m.hull]) {
        const [hx, hy] = hullOnStand(stand, this.sprites[m.hull]!);
        place(m.hull, m.x + hx, m.y + hy);
      }
    }
  }
}
