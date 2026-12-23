import type { Content, SectorDef } from './content-types.ts';
import type { AsteroidState } from './state.ts';
import { looksLikeLurker, MOON_ROCK } from './falserocks.ts';

/**
 * The rock look rule (M6-WORLD-01, docs/design/world-edges-and-rocks.md). What a rock looks like tells the pilot what
 * it is, and only some of its look means something:
 *
 * - colour and signature mark (flecks, veins, crystals, pockets, fronds, plates, inlays): the resource, one family
 *   per resource, never shared;
 * - size: the size class, a boulder (large), a rock (medium) or a meteoroid (small): how much it holds, and whether a
 *   ship's hull can knock it about (meteoroids drift when bumped, src/domain/rocks.ts);
 * - a bright exposed lode: rich, at least half as much again as the usual yield for its size in this sector;
 * - form (a, b or c: the round chunk, a slab, a fractured face, a rubble cluster or a frost cap, by family): variety
 *   only, picked from the sector seed so a field never repeats one rock. It means nothing.
 *
 * Pure functions of content and the rock; nothing here is state.
 */

export type SizeClass = 'boulder' | 'rock' | 'meteoroid';

/** The masterplan's small/medium/large nodes by their names in play. */
export const SIZE_CLASS: Readonly<Record<AsteroidState['kind'], SizeClass>> = { large: 'boulder', medium: 'rock', small: 'meteoroid' };

/** What each size holds against a medium rock, in permille (the field generator's 1.6x and 0.6x, src/domain/new-game.ts). */
export const SIZE_YIELD_PERMILLE: Readonly<Record<AsteroidState['kind'], number>> = { large: 1600, medium: 1000, small: 600 };

/** Rich: holding at least this much of the usual yield for its size here (permille). */
export const RICH_PERMILLE = 1500;

/** The forms every family is drawn in: '' (a, the family's own), 'b' and 'c' (art/recipes/asteroids.json `looks`). */
export const ROCK_FORMS = ['', 'b', 'c'] as const;

/** Whether a rock is rich: its first yield against the sector's usual for its size (the field's middle yield). */
export function isRich(sector: Pick<SectorDef, 'field'>, rock: Pick<AsteroidState, 'kind' | 'initialYield'>): boolean {
  const usual = (sector.field.yieldMin + sector.field.yieldMax) * SIZE_YIELD_PERMILLE[rock.kind];
  // initialYield >= RICH% x usual, in integers: usual is twice the middle yield x 1000.
  return rock.initialYield * 2 * 1000 * 1000 >= RICH_PERMILLE * usual;
}

/** FNV-1a over the sector seed and the rock id: a stable pick that does not touch the sector's random stream. */
function pick(seed: number, id: string): number {
  let h = 0x811c9dc5;
  const text = `${seed}|${id}`;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** The rock's form (0 = a, 1 = b, 2 = c), from the sector seed: the same rock always looks the same. */
export function rockForm(sector: Pick<SectorDef, 'seed'>, rockId: string): number {
  return pick(sector.seed, rockId) % ROCK_FORMS.length;
}

export interface RockLook {
  readonly sizeClass: SizeClass;
  readonly rich: boolean;
  readonly form: number;
  /** The atlas sprite: `<family>.<size>[-b|-c][-rich]`. */
  readonly sprite: string;
}

/** Everything a rock's look says, and the sprite that says it. */
export function rockLook(content: Content, sectorId: string, rock: AsteroidState): RockLook {
  const sector = content.sectors.get(sectorId)!;
  const family = content.resources.get(rock.resource)!.asteroidSprite;
  // Falserocks (src/domain/falserocks.ts): the false moon is drawn as a moonlet of its crust; a Lurker passes for the
  // richest rock in the field, its family's base form with a bright lode (the lure).
  if (rock.id === MOON_ROCK) return { sizeClass: 'boulder', rich: false, form: 0, sprite: `${family}.moonlet` };
  if (rock.kind === 'large' && looksLikeLurker(content, sectorId, rock.id)) return { sizeClass: 'boulder', rich: true, form: 0, sprite: `${family}.large-rich` };
  const rich = isRich(sector, rock);
  const form = rockForm(sector, rock.id);
  const suffix = `${ROCK_FORMS[form] === '' ? '' : `-${ROCK_FORMS[form]}`}${rich ? '-rich' : ''}`;
  return { sizeClass: SIZE_CLASS[rock.kind], rich, form, sprite: `${family}.${rock.kind}${suffix}` };
}

/** Each family's colour and mark in words (the Codex's Rocks page): the resource's half of the rule. */
export const FAMILY_MARK: Readonly<Record<string, string>> = {
  'asteroid.ferrite': 'Brown stone with ochre flecks.',
  'asteroid.silicate': 'Pale grey stone with silver glints.',
  'asteroid.ice': 'Blue-white ice with glassy faces.',
  'asteroid.copper': 'Graphite stone threaded with rust-red copper veins.',
  'asteroid.carbon': 'Gunmetal stone with steel-grey glints.',
  'asteroid.quartz': 'Indigo stone with violet crystal prisms breaking out of it.',
  'asteroid.nickel': 'Slate stone with green garnierite veins.',
  'asteroid.volatile': 'A pale crust pitted with dark sublimation vents.',
  'asteroid.xenon': 'Graphite stone with frozen gas pockets glowing blue.',
  'asteroid.reef': 'Violet stone grown over with coral fronds, polyp lights at the tips.',
  'asteroid.husk': 'A banded brass carapace, split along the back where its owner left it.',
  'asteroid.relic': 'Gunmetal stone with gold Meridian inlays set into it.',
  'asteroid.exotic': 'Black stone with violet light in its pockets and blue seams through it.',
};

/** How hard a resource cuts, in words: the masterplan's hardness multipliers (1.0 ordinary, 0.8 tough, 0.55 and below hard). */
export function hardnessWords(permille: number): string {
  const pct = Math.round(permille / 10);
  return permille >= 1000 ? 'cuts at the full rate' : permille >= 700 ? `tough: cuts at ${pct}% of the usual rate` : `hard: cuts at ${pct}% of the usual rate`;
}
