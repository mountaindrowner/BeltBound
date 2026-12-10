import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CODEX_TABS, resourceIcon, selectCargo, selectCodexBook, shipSprite } from '../../src/application/menu-views.ts';
import { HUD_ICONS, selectCodex, selectFleetShips, selectShipStatus, selectStandings, selectTrade, targetInfo, type TargetView } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyEffects } from '../../src/domain/missions.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { tradeSellQuote } from '../../src/domain/trade.ts';
import { flyTo, must, openWorld } from './helpers.ts';

/** The menu system's views (M5-UI-02): read-only pages over existing state; no new rules. */
const content = bundledContent();
const dock = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!;
const give = (s: GameState, cargo: Record<string, number>): GameState => applyEffects(content, s, Object.entries(cargo).map(([resource, units]) => ({ type: 'giveCargo' as const, resource, units })), []);
const docked = (s0: GameState): GameState => must(content, must(content, flyTo(content, s0, dock.x, dock.y, dock.dockRadius - 20), { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });

describe('Cargo (the hold as a grid)', () => {
  it('lists every good aboard, protected ones first, valued at the reference price in flight', () => {
    const s = give(openWorld(createNewGame(content)), { 'resource.ferrite-ore': 12, 'resource.fuel-cell': 2, 'resource.copper-ore': 3 });
    const view = selectCargo(content, s);
    expect(view.items.map((i) => i.resource)).toEqual(['resource.fuel-cell', 'resource.ferrite-ore', 'resource.copper-ore'].sort((a, b) => (a === 'resource.fuel-cell' ? -1 : b === 'resource.fuel-cell' ? 1 : content.resources.get(b)!.referencePrice * (s.cargo[b] ?? 0) - content.resources.get(a)!.referencePrice * (s.cargo[a] ?? 0))));
    expect(view.items[0]).toMatchObject({ resource: 'resource.fuel-cell', protected: true, units: 2, icon: 'res:fuel-cell' });
    const ore = view.items.find((i) => i.resource === 'resource.ferrite-ore')!;
    expect(ore.value).toEqual({ credits: content.resources.get('resource.ferrite-ore')!.referencePrice * 12, here: false, text: `Worth about ${(content.resources.get('resource.ferrite-ore')!.referencePrice * 12).toLocaleString('en-US')} Cr (reference price)` });
    // What it makes: the recipes that take it, from content (no rule of the UI's own).
    const recipes = [...content.recipes.values()].filter((r) => r.inputs['resource.ferrite-ore'] !== undefined);
    expect(ore.makes).toHaveLength(recipes.length);
    expect(ore.makes[0]).toContain(recipes[0]!.name);
    expect(view.used).toBe(17);
  });

  it('docked where it sells, the value is the exact sale quote; prices seen are remembered as the best known', () => {
    const s = docked(give(openWorld(createNewGame(content)), { 'resource.ferrite-ore': 12 }));
    const ore = selectCargo(content, s).items.find((i) => i.resource === 'resource.ferrite-ore')!;
    expect(ore.value.here).toBe(true);
    expect(ore.value.credits).toBe(tradeSellQuote(content, s, dock, 'resource.ferrite-ore', 12).total);
    expect(ore.value.credits).toBe(selectTrade(content, s)!.rows.find((r) => r.resource === 'resource.ferrite-ore')!.sellAllTotal);
    expect(ore.best?.station).toBe(dock.name);
  });

  it('an empty hold has no items', () => {
    expect(selectCargo(content, { ...createNewGame(content), cargo: {} }).items).toEqual([]);
  });

  it('every resource has its goods icon in the pipeline', () => {
    const hashes = JSON.parse(readFileSync('art/recipes/expected-hashes.json', 'utf8')) as Record<string, unknown>;
    for (const r of content.resources.keys()) expect(Object.keys(hashes), r).toContain(`icon.${resourceIcon(r).replace(':', '.')}.16`);
  });
});

describe('Codex (creatures, peoples, languages, ships, factions)', () => {
  it('shows only what has been met: no creature before a scan, humans as people, the starting hull', () => {
    const s = createNewGame(content);
    const book = selectCodexBook(content, s);
    expect(book.map((t) => t.tab)).toEqual([...CODEX_TABS]);
    const tab = (t: string) => book.find((x) => x.tab === t)!;
    expect(tab('creatures').entries).toEqual([]);
    expect(tab('creatures').unknown).toBe(content.fauna.catalogue.size);
    expect(tab('peoples').entries.map((e) => e.id)).toEqual(['species.human']);
    expect(tab('languages').entries.map((e) => e.id)).toEqual(selectCodex(content, s).map((l) => l.id));
    expect(tab('ships').entries.map((e) => e.id)).toContain(s.hullId);
    expect(tab('ships').entries.find((e) => e.id === s.hullId)!.badge).toBe('yours');
    expect(tab('factions').entries.map((e) => e.id)).toEqual(selectStandings(content, s).map((f) => f.faction));
  });

  it('a recorded catalogue entry is a creature entry keyed by its species; a conversation answered adds its people', () => {
    const entry = [...content.fauna.catalogue.values()][0]!;
    let s: GameState = { ...createNewGame(content), flags: { ...createNewGame(content).flags, [entry.id]: true } };
    const species = content.enemies.get(entry.enemy)!.species!;
    const creature = selectCodexBook(content, s).find((t) => t.tab === 'creatures')!.entries[0]!;
    expect(creature).toMatchObject({ id: species, name: entry.name, kind: 'Wild creature · not a person', summary: entry.summary });
    expect(creature.facts.map((f) => f.text)).toEqual([entry.heat, entry.defences, entry.habitat]);
    // Answer a line of a Klykk contact's conversation: the Klykk are met.
    const klykk = [...content.sectors.values()].flatMap((x) => x.contacts).find((c) => c.species.includes('species.klykk'))!;
    s = { ...s, resolvedChoices: { [`${klykk.dialogue}/start`]: 'x' } };
    const peoples = selectCodexBook(content, s).find((t) => t.tab === 'peoples')!;
    expect(peoples.entries.map((e) => e.id)).toContain('species.klykk');
    expect(peoples.entries.find((e) => e.id === 'species.klykk')!.facts.at(-1)!.text).toContain(klykk.name);
  });

  it('hulls seen for sale at a station you have docked at are listed', () => {
    const s = docked(openWorld(createNewGame(content)));
    const ships = selectCodexBook(content, s).find((t) => t.tab === 'ships')!.entries.map((e) => e.id);
    for (const h of dock.hangar) expect(ships).toContain(h);
  });
});

describe('Ship page and the ship picture', () => {
  it('reads the fit by socket and the status, without changing anything', () => {
    const s = createNewGame(content);
    const view = selectShipStatus(content, s);
    expect(view.sockets.map((x) => x.slot)).toEqual(content.hulls.get(s.hullId)!.slots.map((x) => x.id));
    expect(view.sockets.find((x) => x.slot === 'mining-1')!.moduleId).toBe(s.modules[s.fit['mining-1']!]);
    expect(view.sockets.find((x) => x.slot === 'utility-1')!.module).toBeNull();
    expect(view.basic).toHaveLength(6);
    expect(view.hull.value).toBe(view.hull.max);
  });

  it('draws the composite a fitted module has (the Kestrel with its cargo rack)', () => {
    expect(shipSprite(content, 'hull.union.kestrel', [])).toBe('ship.kestrel.base');
    expect(shipSprite(content, 'hull.union.kestrel', ['module.utility.cargo-rack'])).toBe('ship.kestrel.standard');
  });
});

describe('Fleet page', () => {
  it('lists parked ships with their jobs from anywhere; a captain is hired where the ship is parked', () => {
    let s = docked({ ...openWorld(createNewGame(content)), credits: 30_000 });
    s = must(content, s, { type: 'BuyHull', hull: 'hull.vela.needle' });
    let view = selectFleetShips(content, s);
    expect(view.ships.map((x) => x.id)).toEqual(['ship.instance.2']);
    expect(view.ships[0]!.hireBlocked).toBeNull();
    s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
    view = selectFleetShips(content, s);
    expect(view.ships[0]!.hireBlocked).toBe(`Dock at ${dock.name} to hire a captain`);
    expect(view.ships[0]!.fleet.captain).toBe(false);
    expect(selectFleetShips(content, createNewGame(content)).ships).toEqual([]);
  });
});

describe('the info panel says each thing once and links the Codex (M5-UI-02)', () => {
  const act = { kind: 'attack', label: 'FIRE', enabled: true, reason: 'In range' } as const;
  const base: TargetView = { id: 't', kind: 'creature', name: 'Shardling', detail: 'Creature · Wild · drawn to heat over 40 · resting · Hull 40/40', sprite: 'creature.shardling', status: ['resting'], distance: 0, x: 0, y: 0, radius: 10, action: act, reading: { species: 'species.shardling', name: 'Shardling', sentient: false, label: 'Creature', text: 'Creature: a shardling.' } };

  it('a creature: "creature" and "resting" once each', () => {
    const info = targetInfo(base);
    expect(info.kindLabel).toBe('Shardling · creature, not a person');
    expect(info.lines[0]!.text).toBe('Wild · drawn to heat over 40 · resting · Hull 40/40');
    expect(info.lines.filter((l) => /resting/i.test(l.text))).toHaveLength(1);
    expect(info.lines.filter((l) => /^Creature ·/.test(l.text))).toHaveLength(0);
    expect(info.codex).toEqual({ tab: 'creatures', id: 'species.shardling' });
  });

  it('a status the detail does not mention stays; a person links to their people; a rock has no entry', () => {
    expect(targetInfo({ ...base, detail: 'Creature · Wild · Hull 40/40' }).lines.map((l) => l.text)).toContain('Resting');
    expect(targetInfo({ ...base, kind: 'person', reading: { species: 'species.klykk', name: 'Klykk', sentient: true, label: 'Person', text: 'Person: Klykk.' } }).codex).toEqual({ tab: 'peoples', id: 'species.klykk' });
    const rock: TargetView = { id: 'r', kind: 'rock', name: 'Asteroid', detail: 'Ferrite · 40 left', sprite: null, status: [], distance: 0, x: 0, y: 0, radius: 10, action: { kind: 'mine', label: 'MINE', enabled: true, reason: 'In range' } };
    expect(targetInfo(rock).codex).toBeNull();
  });

  it('every menu icon is one of the HUD icon set (drawn in the pipeline)', () => {
    for (const i of ['journal', 'map', 'ship', 'cargo', 'fleet', 'claims', 'codex', 'settings', 'crew', 'market', 'workshop', 'hangar', 'jobs', 'expedition', 'people', 'undock', 'back', 'close', 'info', 'pause', 'lesson', 'comms', 'person', 'creature', 'station', 'gate', 'wreck', 'rock', 'building', 'drone', 'yard', 'storage', 'power', 'faction', 'language', 'sound', 'textsize', 'mirror', 'motion', 'save', 'protect']) expect(HUD_ICONS as readonly string[]).toContain(i);
  });
});
