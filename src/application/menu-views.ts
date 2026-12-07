import type { Content, HullDef, ResourceDef, SpeciesDef } from '../domain/content-types.ts';
import { cargoUsed, type GameState } from '../domain/state.ts';
import { shipStats } from '../domain/stats.ts';
import { knownPrices, tradeSellQuote } from '../domain/trade.ts';
import { sectorOf } from '../domain/commands.ts';
import { seenAgo, selectCodex, selectStandings, type HudIcon } from './selectors.ts';
import { FAMILY_MARK, hardnessWords } from '../domain/rock-looks.ts';

/**
 * Views for the menu system (M5-UI-02, docs/design/menu-system.md): the ship menu's Cargo and Codex pages, and the
 * picture of the ship the Ship page and the Workshop share. Read-only and pure, from the same domain functions the
 * commands and the older views use (tradeSellQuote, knownPrices, selectCodex, selectStandings); nothing here is a new
 * game rule. What the player has not met stays hidden (masterplan §06.1 Catalog: no undiscovered spoilers).
 */

/** The goods icon for a resource (`icon.res.<tail>.16`, art/recipes/icons). */
export const resourceIcon = (resource: string): string => `res:${resource.replace(/^resource\./, '')}`;

/** The ship sprite the flight scene draws for this hull and fit (a composite when a fitted module has one). */
export function shipSprite(content: Content, hullId: string, fittedModules: readonly string[]): string {
  const hull = content.hulls.get(hullId)!;
  return Object.entries(hull.spriteByModule).find(([module]) => fittedModules.includes(module))?.[1] ?? hull.sprite;
}

// ---------- Cargo ----------

export interface CargoItemView {
  readonly resource: string;
  readonly name: string;
  readonly icon: string;
  readonly units: number;
  /** Raw or made; raw cargo can be lost when the ship is disabled. */
  readonly kind: 'raw' | 'processed';
  /** Quest cargo and supplies the station's "sell all" never takes (the resource's own `protected` rule). */
  readonly protected: boolean;
  /** What it is worth: here (the exact sale quote) when docked where it sells, else at the reference price. */
  readonly value: { readonly credits: number; readonly here: boolean; readonly text: string };
  /** The best price you remember for one unit, and where (masterplan 3.1: learn spreads), or null. */
  readonly best: { readonly station: string; readonly unitSell: number; readonly seen: string } | null;
  /** Recipes that use it ("Ferrite plates at a smelter"). */
  readonly makes: readonly string[];
  /** The living thing it was cut from, if any. */
  readonly from: string | null;
}

export interface CargoView {
  readonly used: number;
  readonly capacity: number;
  readonly items: readonly CargoItemView[];
}

const machineName = (content: Content, machine: string): string => content.buildings.get(machine)?.name.toLowerCase() ?? machine.split('.').pop()!.replace(/-/g, ' ');

/** The hold as a grid (M5-UI-02 Cargo): every good aboard with its value, where it sells best and what it makes. */
export function selectCargo(content: Content, state: GameState): CargoView {
  const station = state.dockedAt === null ? undefined : sectorOf(content, state).stations.find((s) => s.id === state.dockedAt);
  const items = Object.entries(state.cargo)
    .filter(([, units]) => units > 0)
    .map(([id, units]): CargoItemView => {
      const def: ResourceDef = content.resources.get(id)!;
      const here = station !== undefined && station.market[id] !== undefined;
      const credits = here ? tradeSellQuote(content, state, station, id, units).total : def.referencePrice * units;
      const best = knownPrices(content, state, id, null)[0];
      const makes = [...content.recipes.values()].filter((r) => r.inputs[id] !== undefined).map((r) => `${r.name} at a ${machineName(content, r.machine)}`);
      const from = def.organism === null ? null : (content.species.get(def.organism)?.name ?? null);
      return {
        resource: id,
        name: def.name,
        icon: resourceIcon(id),
        units,
        kind: def.kind,
        protected: def.protected,
        value: { credits, here, text: here ? `Sells here for ${credits.toLocaleString('en-US')} Cr` : `Worth about ${credits.toLocaleString('en-US')} Cr (reference price)` },
        best: best === undefined ? null : { station: best.station.name, unitSell: best.unitSell, seen: seenAgo(best.ageTicks) },
        makes,
        from,
      };
    })
    .sort((a, b) => Number(b.protected) - Number(a.protected) || b.value.credits - a.value.credits || a.resource.localeCompare(b.resource));
  return { used: cargoUsed(state.cargo), capacity: shipStats(content, state).cargoCapacity, items };
}

// ---------- Codex ----------

export type CodexTab = 'creatures' | 'peoples' | 'rocks' | 'languages' | 'ships' | 'factions';
export const CODEX_TABS: readonly CodexTab[] = ['creatures', 'peoples', 'rocks', 'languages', 'ships', 'factions'];

export interface CodexFact {
  readonly icon: HudIcon;
  readonly text: string;
}

/** One entry, in the one detail layout every kind of thing shares (picture, what it is, what you know). */
export interface CodexEntry {
  readonly id: string;
  readonly tab: CodexTab;
  readonly name: string;
  /** "Wild creature · not a person", "People", "Medium · Ragline". */
  readonly kind: string;
  readonly icon: HudIcon;
  /** An atlas sprite to draw, or null. */
  readonly sprite: string | null;
  /** A portrait speaker to show instead of a sprite, or null. */
  readonly speaker: string | null;
  /** A short word for the list ("scanned", "Fluent", "+12"). */
  readonly badge: string;
  readonly summary: string;
  readonly facts: readonly CodexFact[];
  /** Language entries: their phrases, known and still to find. */
  readonly phrases?: readonly { readonly id: string; readonly glyphs: string | null; readonly meaning: string | null; readonly category: string; readonly hint: string | null }[];
  /** Faction entries: the standing as a number. */
  readonly standing?: number;
}

export interface CodexTabView {
  readonly tab: CodexTab;
  readonly entries: readonly CodexEntry[];
  /** How many more there are to find (shown as a count, never named). */
  readonly unknown: number;
}

/** Peoples you have spoken with: a species any contact of which you have answered in conversation (humans always). */
function metSpecies(content: Content, state: GameState): Map<string, string[]> {
  const answered = new Set(Object.keys(state.resolvedChoices).map((k) => k.split('/')[0]!));
  const met = new Map<string, string[]>([['species.human', []]]);
  for (const sector of content.sectors.values()) {
    for (const c of sector.contacts) {
      if (!answered.has(c.dialogue)) continue;
      for (const sp of c.species) met.set(sp, [...(met.get(sp) ?? []), c.name]);
    }
  }
  return met;
}

const sentence = (s: string): string => s.trim().replace(/\.?$/, '.');

function hullKnown(content: Content, state: GameState): Set<string> {
  const known = new Set<string>([state.hullId, ...state.hangar.map((s) => s.hullId)]);
  for (const sector of content.sectors.values()) for (const st of sector.stations) if (state.marketMemory[st.id] !== undefined) for (const h of st.hangar) known.add(h);
  return known;
}

function hullEntry(h: HullDef, owned: boolean): CodexEntry {
  const classes = { S: 'Small', M: 'Medium', H: 'Heavy', C: 'Capital' } as const;
  const maker = h.manufacturer.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const how = h.acquisition.kind === 'shop' ? `Sold at shipyards for ${h.price.toLocaleString('en-US')} Cr` : h.acquisition.how;
  return {
    id: h.id,
    tab: 'ships',
    name: h.name,
    kind: `${classes[h.class]} ${h.role} · ${maker}`,
    icon: 'ship',
    sprite: h.sprite,
    speaker: null,
    badge: owned ? 'yours' : classes[h.class].toLowerCase(),
    summary: h.description,
    facts: [
      { icon: 'hull', text: `Hull ${h.base.hull} · arcshell ${h.base.shield}` },
      { icon: 'cargo', text: `Cargo ${h.base.cargo} · power ${h.base.power} · speed ${h.base.speed}` },
      { icon: 'workshop', text: `Sockets: ${h.slots.map((s) => s.type).join(', ')}` },
      { icon: 'credits', text: sentence(how) },
    ],
  };
}

/**
 * The Codex (masterplan §06.1 Catalog: browse what is known, no undiscovered spoilers): creatures from the Farwatch
 * catalogue you have recorded, peoples you have spoken with, languages (the phrase book), hulls you have owned or
 * seen for sale, and factions with your standing (the old Standing page).
 */
export function selectCodexBook(content: Content, state: GameState): readonly CodexTabView[] {
  const catalogue = [...content.fauna.catalogue.values()];
  const recorded = catalogue.filter((c) => state.flags[c.id] === true);
  const creatures: CodexEntry[] = recorded.map((c) => {
    const enemy = content.enemies.get(c.enemy);
    return {
      id: enemy?.species ?? c.id,
      tab: 'creatures',
      name: c.name,
      kind: c.sentient ? 'Creature · a person' : 'Wild creature · not a person',
      icon: 'creature',
      sprite: enemy?.sprite ?? null,
      speaker: null,
      badge: 'scanned',
      summary: c.summary,
      facts: [
        { icon: 'heat', text: c.heat },
        { icon: 'shield', text: c.defences },
        { icon: 'map', text: c.habitat },
      ],
    };
  });

  const met = metSpecies(content, state);
  const peoples = [...content.species.values()].filter((s: SpeciesDef) => s.form === 'people');
  const peopleEntries: CodexEntry[] = peoples
    .filter((s) => met.has(s.id))
    .map((s) => {
      const names = met.get(s.id) ?? [];
      return {
        id: s.id,
        tab: 'peoples',
        name: s.name,
        kind: 'People',
        icon: 'person',
        sprite: null,
        speaker: names[0] ?? null,
        badge: names.length > 0 ? `${names.length} met` : 'met',
        summary: s.description,
        facts: [{ icon: 'scan', text: s.scan }, ...(names.length > 0 ? [{ icon: 'talk' as const, text: `Met: ${[...new Set(names)].join(', ')}` }] : [])],
      };
    });

  const languages: CodexEntry[] = selectCodex(content, state).map((l) => ({
    id: l.id,
    tab: 'languages',
    name: l.name,
    kind: l.known ? 'Spoken everywhere' : `${l.rank} · ${l.learned}/${l.total} phrases`,
    icon: 'language',
    sprite: null,
    speaker: null,
    badge: l.known ? 'native' : `${l.learned}/${l.total}`,
    summary: `${sentence(l.speakers)} ${l.style}`,
    facts: l.next === null ? [] : [{ icon: 'lesson', text: l.next }],
    phrases: l.known ? [] : l.phrases,
  }));

  const knownHulls = hullKnown(content, state);
  const owned = new Set([state.hullId, ...state.hangar.map((s) => s.hullId)]);
  const ships = [...content.hulls.values()].filter((h) => knownHulls.has(h.id)).map((h) => hullEntry(h, owned.has(h.id)));

  const factions: CodexEntry[] = selectStandings(content, state).map((f) => ({
    id: f.faction,
    tab: 'factions',
    name: f.name,
    kind: `${f.bandName} · ${f.standing > 0 ? '+' : ''}${f.standing}`,
    icon: 'faction',
    sprite: null,
    speaker: null,
    badge: `${f.standing > 0 ? '+' : ''}${f.standing}`,
    summary: f.agenda,
    facts: [...f.effects.map((e) => ({ icon: (f.band === 'hostile' || f.band === 'restricted' ? 'warn' : 'objective') as HudIcon, text: e })), ...(f.next ? [{ icon: 'lesson' as const, text: f.next }] : [])],
    standing: f.standing,
  }));

  const rocks = rockEntries(content, state);
  return [
    { tab: 'creatures', entries: creatures, unknown: catalogue.length - recorded.length },
    { tab: 'peoples', entries: peopleEntries, unknown: peoples.length - peopleEntries.length },
    { tab: 'rocks', entries: rocks.entries, unknown: rocks.unknown },
    { tab: 'languages', entries: languages, unknown: 0 },
    { tab: 'ships', entries: ships, unknown: content.hulls.size - ships.length },
    { tab: 'factions', entries: factions, unknown: 0 },
  ];
}

/**
 * The Codex's Rocks page (M6-WORLD-01, docs/design/world-edges-and-rocks.md): first how to read any rock (the look
 * rule, src/domain/rock-looks.ts), then each resource whose rocks lie in a sector you have flown, by its look.
 */
function rockEntries(content: Content, state: GameState): { entries: CodexEntry[]; unknown: number } {
  const minable = new Map<string, Set<string>>();
  for (const sector of content.sectors.values()) {
    const ids = [...sector.fixedAsteroids.map((a) => a.resource), ...sector.field.resources.map((r) => r.resource), ...sector.field.clusters.flatMap((c) => c.resources.map((r) => r.resource))];
    for (const id of ids) minable.set(id, (minable.get(id) ?? new Set()).add(sector.id));
  }
  const seen = (sectors: Set<string>): boolean => [...sectors].some((id) => id === state.sectorId || state.flags[`visited.${id}`] === true);
  const rule: CodexEntry = {
    id: 'rocks.reading',
    tab: 'rocks',
    name: 'Reading a rock',
    kind: 'How the belt tells you what it holds',
    icon: 'rock',
    sprite: 'asteroid.ferrite.large-rich',
    speaker: null,
    badge: 'guide',
    summary: 'Colour and mark say what a rock is; size says how much; a bright lode says rich. Its shape (round, slab, cracked, rubble or frost-capped) is only its shape.',
    facts: [
      { icon: 'rock', text: `${SIZE_NAME.large}: the most ore; it does not move.` },
      { icon: 'rock', text: `${SIZE_NAME.medium}: an ordinary load; it stays put.` },
      { icon: 'rock', text: `${SIZE_NAME.small}: a small load. A bump knocks it loose; it floats off and drifts home again.` },
      { icon: 'mine', text: 'A bright lode across the face: rich, half again the usual yield for its size here.' },
    ],
  };
  const known = [...minable.entries()].filter(([, sectors]) => seen(sectors)).map(([id]) => content.resources.get(id)!).sort((a, b) => a.name.localeCompare(b.name));
  const entries = known.map((r): CodexEntry => ({
    id: r.id,
    tab: 'rocks',
    name: r.name,
    kind: `Asteroid · ${hardnessWords(r.hardnessPermille)}`,
    icon: 'rock',
    sprite: `${r.asteroidSprite}.medium`,
    speaker: null,
    badge: `${Math.round(r.hardnessPermille / 10)}%`,
    summary: FAMILY_MARK[r.asteroidSprite] ?? 'Ordinary stone.',
    facts: [
      { icon: 'rock', text: 'Boulder, rock or meteoroid; rich ones carry a bright lode.' },
      { icon: 'credits', text: `About ${r.referencePrice} Cr a unit at a neutral market.` },
    ],
  }));
  return { entries: [rule, ...entries], unknown: minable.size - known.length };
}

const SIZE_NAME = { large: 'Boulder', medium: 'Rock', small: 'Meteoroid' } as const;
