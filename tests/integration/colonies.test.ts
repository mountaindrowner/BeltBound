import { describe, expect, it } from 'vitest';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { readFileSync } from 'node:fs';
import { decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { selectColonies, selectColony, selectTarget } from '../../src/application/selectors.ts';
import { selectSectorMap, selectSystemMap } from '../../src/application/navigation.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { burnTicks, colonyAt, powerReport, stepColony, storageUsed } from '../../src/domain/colony.ts';
import { hitDamage } from '../../src/domain/accuracy.ts';
import { HOSTILE_GUN_BEAT } from '../../src/domain/arcs.ts';
import { applyHit, CYCLE } from '../../src/domain/combat.ts';
import { applyDamage, shotDamage } from '../../src/domain/damage.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { shieldCover, turretShots } from '../../src/domain/defence.ts';
import { applyEffects } from '../../src/domain/missions.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { applyOffline } from '../../src/domain/offline.ts';
import type { ColonyState, EnemyState, GameEvent, GameState } from '../../src/domain/state.ts';
import { dockStations, legTicks, loadTicks } from '../../src/domain/trade-dock.ts';
import { tradeBuyQuote, tradeSellQuote } from '../../src/domain/trade.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, cmd, flyTo, must, openWorld, rawContent, steps } from './helpers.ts';

/**
 * M4-09b: several claims, the claim licence, and chapter 4's buildings (fusion reactor, trade dock,
 * defence turret, shield array). A test-only content variant adds a second claim site in the Shale Belt
 * and a mission whose objectives name sites; the shipped content has one claim site until Kepler.
 */

const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
const SECOND = 30;
const MINUTE = 60 * SECOND;
const FERRITE = 'resource.ferrite-ore';
const PLATES = 'resource.ferrite-plates';
const ALLOY = 'resource.alloy-plates';
const GLASS = 'resource.glass';
const COOLANT = 'resource.coolant';
const FUEL = 'resource.fuel-cell';
const REFINERY = 'building.industry.refinery';
const SOLAR = 'building.power.solar-array';
const DEPOT = 'building.storage.depot';
const BAY = 'building.industry.drone-bay';
const FUSION = 'building.power.fusion-reactor';
const DOCK = 'building.logistics.trade-dock';
const TURRET = 'building.defence.turret';
const SHIELD = 'building.defence.shield-array';
const MINER = 'drone.mining.mk1';
const HOME = 'site.anchor.first-claim';
const SHALE_SITE = 'site.test.shale-claim';
const DOCK_NINE = 'station.anchor.dock-nine';
const SHALE = 'sector.anchor.shale-belt';
const LICENCES = { 'licence.fusion': true, 'licence.trade-dock': true, 'licence.shield-array': true } as const;

const shipped = bundledContent();

/** The shipped content plus a second claim site in the Shale Belt and a mission that names both sites. */
function variant(edit: (raw: { sectors: { sectors: Record<string, unknown>[] }; missions: { missions: unknown[] }; buildings: { buildings: Record<string, unknown>[] } }) => void = () => {}): Content {
  const raw = rawContent() as unknown as RawContent & { sectors: { sectors: Record<string, unknown>[] }; missions: { missions: unknown[] }; buildings: { buildings: Record<string, unknown>[] } };
  const dockNine = raw.sectors.sectors.find((s) => s.id === 'sector.anchor.dock-nine')!;
  const home = (dockNine.claimSites as Record<string, unknown>[])[0]!;
  const shale = raw.sectors.sectors.find((s) => s.id === SHALE)!;
  shale.claimSites = [{ ...home, id: SHALE_SITE, name: 'Shale outcrop', claimedName: 'Shale camp', x: -1800, y: -500, starterGrants: {}, requires: null }];
  raw.missions.missions.push({
    id: 'mission.test.two-claims', chapter: 4, code: '4.9', title: 'Two Claims (test)', giver: 'Test', summary: 'A test mission whose objectives name claim sites.', primary: false, start: 'auto',
    requires: { missions: [], flags: ['test.two-claims'] }, minutes: [1, 2], startEffects: [],
    stages: [{ id: 'both', text: 'Hold both rocks', objectives: [
      { id: 'claim-shale', kind: 'claim', site: SHALE_SITE, text: 'Claim the Shale outcrop' },
      { id: 'solar-shale', kind: 'build', building: SOLAR, count: 1, site: SHALE_SITE, text: 'Build a solar array there' },
      { id: 'solars', kind: 'build', building: SOLAR, count: 2, text: 'Two solar arrays across your claims' },
      { id: 'plates-home', kind: 'produce', resource: PLATES, units: 3, site: HOME, text: 'Make 3 plates at home' },
      { id: 'dock-load', kind: 'delivery', by: 'dock', count: 1, text: 'A trade dock sells one load' },
      { id: 'sell-any', kind: 'sell', resource: PLATES, units: 40, station: DOCK_NINE, via: 'any', text: 'Sell 40 plates at Dock Nine, by hand or by route' },
    ] }],
    rewards: [{ type: 'credits', amount: 1 }], rewardText: '1 Cr',
  });
  edit(raw);
  return loadContent(raw);
}

const content = variant();
const dockSector = content.sectors.get('sector.anchor.dock-nine')!;
const homeSite = dockSector.claimSites[0]!;
const shaleSite = content.sectors.get(SHALE)!.claimSites[0]!;

/** A pilot at the home rock with the deed, money and the chapter 4 licences. */
function atHome(c: Content = content, credits = 200_000): GameState {
  const s = flyTo(c, openWorld(createNewGame(c)), homeSite.x, homeSite.y, homeSite.manageRadius - 25);
  return { ...s, credits, flags: { ...s.flags, ...LICENCES } };
}

/** Put goods straight into a colony's storage (test set-up only; commands move goods in play). */
function stock(s: GameState, site: string, goods: Record<string, number>): GameState {
  return { ...s, colonies: s.colonies.map((c) => (c.site === site ? { ...c, storage: { ...c.storage, ...goods } } : c)) };
}

const colony = (s: GameState, site = HOME): ColonyState => colonyAt(s, site)!;

/** Jump the ship to the Shale site (the same sector change a gate makes) and settle in its reach. */
function toShale(c: Content, s: GameState): GameState {
  const moved = enterSector(c, { ...s, dockedAt: null, mining: { active: false, accumulator: 0 }, target: null }, SHALE, shaleSite.x + 40, shaleSite.y + 60, 0, []);
  return steps(c, moved, HOLD, 20);
}

function toHome(c: Content, s: GameState): GameState {
  const moved = enterSector(c, s, 'sector.anchor.dock-nine', homeSite.x + 40, homeSite.y + 60, 0, []);
  return steps(c, moved, HOLD, 20);
}

describe('the claim licence (claimSlots)', () => {
  it('starts at one: a second claim is refused with the count, a claimSlots effect raises it (never lowers), then it succeeds', () => {
    let s = must(content, atHome(), { type: 'Claim', site: HOME });
    expect(s.colonies.map((c) => [c.id, c.site])).toEqual([['colony.1', HOME]]);
    expect(s.claimSlots).toBe(1);
    s = toShale(content, s);
    const refused = applyCommand(content, s, cmd({ type: 'Claim', site: SHALE_SITE }));
    expect(refused).toMatchObject({ ok: false, code: 'no-claim-slot', detail: 'Claims 1/1: your claim licence covers one rock. Another needs a wider licence' });
    // The claim card shows the same sentence and the count.
    const card = selectTarget(content, must(content, s, { type: 'SelectTarget', target: SHALE_SITE }))!;
    expect(card.detail).toContain('Claims 1/1');
    expect(card.action).toMatchObject({ kind: 'claim', enabled: false, reason: 'Claims 1/1: your claim licence covers one rock. Another needs a wider licence' });

    const events: GameEvent[] = [];
    s = applyEffects(content, s, [{ type: 'claimSlots', slots: 2 }], events);
    expect(s.claimSlots).toBe(2);
    expect(events).toEqual([{ type: 'ClaimSlotsRaised', slots: 2 }]);
    // Raising to what it already is, or lower, changes nothing (4.1 and the chapter 4 exit can both say two).
    expect(applyEffects(content, s, [{ type: 'claimSlots', slots: 2 }, { type: 'claimSlots', slots: 1 }], [])).toBe(s);

    const claimed = applyCommand(content, s, cmd({ type: 'Claim', site: SHALE_SITE }));
    if (!claimed.ok) throw new Error(claimed.detail);
    s = claimed.value.state;
    expect(claimed.value.events).toContainEqual({ type: 'Claimed', site: SHALE_SITE, colony: 'colony.2' });
    expect(s.colonies.map((c) => [c.id, c.site])).toEqual([['colony.1', HOME], ['colony.2', SHALE_SITE]]);
    expect(s.nextColony).toBe(3);
    expect(applyCommand(content, s, cmd({ type: 'Claim', site: SHALE_SITE }))).toMatchObject({ ok: false, code: 'already-claimed', detail: 'This rock is already yours' });
    expect(selectColonies(content, s).claims).toBe('Claims 2/2');
    assertInvariants(content, s);
  });

  it('a locked site names its deed before the licence count; content refuses a licence above three', () => {
    const locked = variant((raw) => {
      const shale = raw.sectors.sectors.find((x) => x.id === SHALE)!;
      (shale.claimSites as Record<string, unknown>[])[0]!.requires = { flag: 'deed.test-shale', lockedText: 'Needs the Shale outcrop deed' };
    });
    let s = must(locked, atHome(locked), { type: 'Claim', site: HOME });
    s = toShale(locked, s);
    expect(applyCommand(locked, s, cmd({ type: 'Claim', site: SHALE_SITE }))).toMatchObject({ ok: false, code: 'claim-locked', detail: 'Needs the Shale outcrop deed' });
    expect(() => variant((raw) => { raw.missions.missions.push({ ...(raw.missions.missions.at(-1) as object), id: 'mission.test.too-many', rewards: [{ type: 'claimSlots', slots: 4 }] }); })).toThrow();
  });

  it('content refuses claim sites whose reach overlaps, and objectives that name an unknown site', () => {
    expect(() => variant((raw) => {
      const shale = raw.sectors.sectors.find((x) => x.id === SHALE)!;
      const site = (shale.claimSites as Record<string, unknown>[])[0]!;
      shale.claimSites = [site, { ...site, id: 'site.test.too-close', x: -1750 }];
    })).toThrow(/manage radii overlap/);
    expect(() => variant((raw) => {
      const m = raw.missions.missions.at(-1) as { stages: { objectives: Record<string, unknown>[] }[] };
      m.stages[0]!.objectives[0]!.site = 'site.test.nowhere';
    })).toThrow(/unknown claim site/);
  });
});

/** Two claims: home (refinery, solar, depot) and Shale (refinery, solar), each with ore. */
function twoColonies(): GameState {
  let s = must(content, atHome(), { type: 'Claim', site: HOME });
  s = must(content, s, { type: 'Build', def: REFINERY, socket: 0 });
  s = must(content, s, { type: 'Build', def: SOLAR, socket: 1 });
  s = must(content, s, { type: 'Build', def: DEPOT, socket: 2 });
  s = stock(s, HOME, { [FERRITE]: 40 });
  s = must(content, s, { type: 'SetRecipe', building: 'building.instance.1', recipe: 'recipe.ferrite-plates' });
  s = applyEffects(content, s, [{ type: 'claimSlots', slots: 2 }], []);
  s = toShale(content, s);
  s = must(content, s, { type: 'Claim', site: SHALE_SITE });
  // The Shale claim has no starter kit: its refinery costs the full price.
  s = stock(s, SHALE_SITE, { [PLATES]: 12 });
  s = must(content, s, { type: 'Build', def: REFINERY, socket: 0 });
  s = must(content, s, { type: 'Build', def: SOLAR, socket: 1 });
  s = stock(s, SHALE_SITE, { [FERRITE]: 20 });
  return must(content, s, { type: 'SetRecipe', building: 'building.instance.1', recipe: 'recipe.ferrite-plates' });
}

describe('several colonies', () => {
  it('orders go to the colony in reach: the same building id names a different machine at each rock', () => {
    const s = twoColonies();
    // Both colonies number their buildings from 1; the Shale order changed only the Shale refinery.
    expect(colony(s, HOME).buildings.map((b) => b.id)).toEqual(['building.instance.1', 'building.instance.2', 'building.instance.3']);
    expect(colony(s, SHALE_SITE).buildings.map((b) => b.id)).toEqual(['building.instance.1', 'building.instance.2']);
    const view = selectColony(content, s)!;
    expect(view).toMatchObject({ site: SHALE_SITE, colonyId: 'colony.2', name: 'Shale camp', inReach: true, claims: 'Claim 2 of 2 · licence 2/2' });
    expect(selectColony(content, s, HOME)).toMatchObject({ site: HOME, inReach: false, name: 'Home rock' });
    // At home, nothing in reach of the Shale rock: the home colony takes the order.
    const home = toHome(content, s);
    expect(selectColony(content, home)!.site).toBe(HOME);
    const r = applyCommand(content, home, cmd({ type: 'SetRecipe', building: 'building.instance.1', recipe: null }));
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.events).toEqual([{ type: 'RecipeSet', site: HOME, building: 'building.instance.1', recipe: null }]);
    expect(colony(r.value.state, SHALE_SITE).buildings[0]!.recipe).toBe('recipe.ferrite-plates');
  });

  it('two colonies in two sectors produce independently, online, with the player in neither sector', () => {
    const s = twoColonies();
    // Fly off to Dock Nine's station sector side: neither colony is in reach, both keep working.
    const away = enterSector(content, s, 'sector.anchor.hollow-17', 0, 0, 0, []);
    const events: GameEvent[] = [];
    const after = steps(content, away, HOLD, 60 * SECOND, events);
    const batches = events.filter((e) => e.type === 'BatchFinished');
    // Each refinery runs 12 s batches: 5 a minute at each rock, counted per site.
    expect(batches.filter((e) => e.type === 'BatchFinished' && e.site === HOME)).toHaveLength(5);
    expect(batches.filter((e) => e.type === 'BatchFinished' && e.site === SHALE_SITE)).toHaveLength(5);
    expect(colony(after, HOME).storage).toMatchObject({ [FERRITE]: 40 - 6 * 4, [PLATES]: 15 });
    expect(colony(after, SHALE_SITE).storage).toEqual({ [PLATES]: 15 });
    assertInvariants(content, after);
  });

  it('offline credit runs every colony to its own limit, deterministically, and pays once', () => {
    const s = { ...twoColonies(), wallClockMs: 1_000_000 };
    const r = applyOffline(content, s, 1_000_000 + 10 * 60_000);
    // Home: 40 ore → 10 batches (30 plates); Shale: 20 ore → 5 batches (15 plates). Nothing else moves.
    expect(r.batches).toBe(15);
    expect(colony(r.state, HOME).storage).toEqual({ [PLATES]: 30 });
    expect(colony(r.state, SHALE_SITE).storage).toEqual({ [PLATES]: 15 });
    expect(applyOffline(content, s, 1_000_000 + 10 * 60_000).state).toEqual(r.state);
    // Loading the same save again pays nothing more: the clock was re-anchored.
    expect(applyOffline(content, r.state, 1_000_000 + 10 * 60_000).batches).toBe(0);
  });

  it('drones belong to their colony and mine their own sector', () => {
    let s = twoColonies();
    s = stock(s, SHALE_SITE, { [PLATES]: 6 });
    s = must(content, s, { type: 'Build', def: BAY, socket: 2 });
    s = must(content, s, { type: 'BuyDrone', def: MINER });
    expect(colony(s, SHALE_SITE).drones.map((d) => d.id)).toEqual(['drone.instance.1']);
    expect(colony(s, HOME).drones).toEqual([]);
    // The home rock has no bay: its own cradles are counted, not the Shale ones.
    const home = toHome(content, s);
    expect(applyCommand(content, home, cmd({ type: 'BuyDrone', def: MINER }))).toMatchObject({ ok: false, code: 'no-bay' });
    s = must(content, s, { type: 'AssignDrone', drone: 'drone.instance.1', task: { kind: 'mine', resource: FERRITE } });
    const events: GameEvent[] = [];
    const away = toHome(content, s);
    const after = steps(content, away, HOLD, 90 * SECOND, events);
    const mined = events.filter((e): e is Extract<GameEvent, { type: 'DroneMined' }> => e.type === 'DroneMined');
    expect(mined.length).toBeGreaterThan(0);
    expect(mined.every((e) => e.site === SHALE_SITE)).toBe(true);
    // Every unit came from a Shale rock (parked there while the ship is at home).
    const shaleRocks = after.sectorRocks[SHALE]!.asteroids;
    expect(mined.every((e) => shaleRocks.some((a) => a.id === e.asteroid))).toBe(true);
    assertInvariants(content, after);
  });

  it('objectives can name a site or count every colony', () => {
    let s = twoColonies();
    s = { ...s, flags: { ...s.flags, 'test.two-claims': true } };
    s = steps(content, s, HOLD, 1);
    const m = s.missions.active['mission.test.two-claims']!;
    expect(m.done).toEqual(expect.arrayContaining(['claim-shale', 'solar-shale', 'solars']));
    // Only plates made at home count for "at home": run until the home refinery finishes a batch.
    const events: GameEvent[] = [];
    s = steps(content, s, HOLD, 13 * SECOND, events);
    const homePlates = events.filter((e) => e.type === 'BatchFinished' && e.site === HOME).length * 3;
    expect(s.missions.active['mission.test.two-claims']!.counts['plates-home']).toBe(homePlates);
  });

  it('the maps and the colonies list show both claims', () => {
    const s = twoColonies();
    const list = selectColonies(content, s);
    expect(list.colonies.map((c) => [c.site, c.sectorName, c.inReach])).toEqual([[HOME, 'Dock Nine', false], [SHALE_SITE, 'Shale Belt', true]]);
    expect(selectSystemMap(content, s).sectors.filter((x) => x.colony).map((x) => x.id).sort()).toEqual(['sector.anchor.dock-nine', SHALE].sort());
    expect(selectSectorMap(content, s, SHALE).places.find((p) => p.id === SHALE_SITE)).toMatchObject({ kind: 'colony', name: 'Shale camp' });
    expect(selectSectorMap(content, s, 'sector.anchor.dock-nine').places.find((p) => p.id === HOME)).toMatchObject({ kind: 'colony', name: 'Home rock' });
  });

  it('saves round-trip two colonies exactly; the codec refuses broken claim lists', () => {
    const s = twoColonies();
    const text = encodeSave(s, 3, 1_000);
    const back = decodeSave(text, content);
    if (!back.ok) throw new Error(back.detail);
    expect(back.value.state).toEqual(s);
    const broken = (patch: (x: GameState) => GameState, why: RegExp): void => {
      const r = decodeSave(encodeSave(patch(s), 3, 1_000), content);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.detail).toMatch(why);
    };
    broken((x) => ({ ...x, claimSlots: 1 }), /more claims than the claim licence/);
    broken((x) => ({ ...x, colonies: [x.colonies[0]!, { ...x.colonies[1]!, site: HOME }] }), /claimed twice/);
    broken((x) => ({ ...x, colonies: [x.colonies[1]!, x.colonies[0]!] }), /out of order/);
    broken((x) => ({ ...x, nextColony: 2 }), /out of order/);
    broken((x) => ({ ...x, colonies: x.colonies.map((c) => ({ ...c, buildings: c.buildings.map((b) => ({ ...b, route: { order: { kind: 'sell' as const, resource: PLATES, station: DOCK_NINE, keep: 0 }, phase: 'home' as const, ticks: 0, cargo: {} } })) })) }), /not a trade dock/);
    broken((x) => ({ ...x, colonies: x.colonies.map((c) => ({ ...c, buildings: c.buildings.map((b) => (b.def === SOLAR ? { ...b, reserved: { [FUEL]: 1 } } : b)) })) }), /inputs without a recipe/);
  });

  it('the same commands and ticks give the same two-colony world', () => {
    const run = (): GameState => steps(content, twoColonies(), HOLD, 30 * SECOND);
    const a = run();
    const b = run();
    expect(JSON.stringify(a.colonies)).toBe(JSON.stringify(b.colonies));
  });
});

/** The home colony with a fusion reactor (and no other power) and a refinery asking for power. */
function fusionColony(c: Content = content, cells = 3): GameState {
  let s = must(c, atHome(c), { type: 'Claim', site: HOME });
  s = stock(s, HOME, { [ALLOY]: 20, [COOLANT]: 6 });
  s = must(c, s, { type: 'Build', def: FUSION, socket: 1 });
  s = must(c, s, { type: 'Build', def: REFINERY, socket: 0 });
  s = stock(s, HOME, { [FUEL]: cells, [FERRITE]: 0 });
  return s;
}

describe('fusion reactor', () => {
  const def = content.buildings.get(FUSION)!;

  it('is licensed, costs the masterplan price in alloy, and supplies 60 only while it burns', () => {
    let s = must(content, { ...atHome(), flags: openWorld(createNewGame(content)).flags }, { type: 'Claim', site: HOME });
    s = flyTo(content, s, homeSite.x, homeSite.y, homeSite.manageRadius - 25);
    expect(applyCommand(content, stock(s, HOME, { [ALLOY]: 20, [COOLANT]: 6 }), cmd({ type: 'Build', def: FUSION, socket: 1 }))).toMatchObject({ ok: false, code: 'licence-locked', detail: 'Needs a fusion licence: reactors in the Reach are licensed' });
    expect(def).toMatchObject({ power: 60, cost: { credits: 4500, materials: { [ALLOY]: 20, [COOLANT]: 6 } }, fuel: { resource: FUEL, units: 1, seconds: 600, offline: false } });
    const f = fusionColony();
    // Nothing asks for power yet: dark, burning nothing, supplying nothing.
    expect(powerReport(content, colony(f))).toMatchObject({ supply: 0, demand: 0 });
    const idle = steps(content, f, HOLD, 5 * SECOND);
    expect(colony(idle).storage[FUEL]).toBe(3);
    expect(selectColony(content, idle)!.buildings.find((b) => b.name === 'Fusion reactor')!.status).toBe('Idle: nothing needs power (3 fuel cells ready)');
  });

  it('burns exactly one cell per 10 active minutes of demand, never flickering, and goes dark when the last is spent', () => {
    let s = fusionColony();
    s = must(content, s, { type: 'SetRecipe', building: 'building.instance.2', recipe: 'recipe.ferrite-plates' });
    let c = colony(s);
    const reactor = c.buildings.find((b) => b.def === FUSION)!.id;
    const events: GameEvent[] = [];
    let lit = 0;
    for (let t = 1; t <= 3 * 10 * MINUTE + 5; t++) {
      if (powerReport(content, c).lit.has(reactor)) lit++;
      c = stepColony(content, c, events);
      if (t === 1) expect([c.storage[FUEL], c.buildings.find((b) => b.id === reactor)!.progress]).toEqual([2, 1]);
      if (t === 10 * MINUTE - 1) expect(c.storage[FUEL]).toBe(2);
      // At exactly ten minutes the first cell is spent and the second goes in at once.
      if (t === 10 * MINUTE) expect([c.storage[FUEL], c.buildings.find((b) => b.id === reactor)!.progress, c.buildings.find((b) => b.id === reactor)!.reserved]).toEqual([1, 0, { [FUEL]: 1 }]);
      if (t === 20 * MINUTE) expect(c.storage[FUEL] ?? 0).toBe(0);
    }
    expect(burnTicks(def)).toBe(10 * MINUTE);
    // Three cells, thirty minutes of power to the tick, then dark.
    expect(lit).toBe(3 * 10 * MINUTE);
    expect(events.filter((e) => e.type === 'FuelLoaded')).toHaveLength(3);
    expect(events.filter((e) => e.type === 'FuelRanOut')).toEqual([{ type: 'FuelRanOut', site: HOME, building: reactor }]);
    expect(powerReport(content, c)).toMatchObject({ supply: 0, demand: 15 });
    expect(storageUsed(c)).toBe(0);
  });

  it('pauses with its load when nothing asks for power, and storage counts the loaded cell', () => {
    let s = fusionColony(content, 1);
    s = must(content, s, { type: 'SetRecipe', building: 'building.instance.2', recipe: 'recipe.ferrite-plates' });
    s = steps(content, s, HOLD, 100);
    const loaded = colony(s).buildings.find((b) => b.def === FUSION)!;
    expect([loaded.reserved, loaded.progress, colony(s).storage[FUEL] ?? 0, storageUsed(colony(s))]).toEqual([{ [FUEL]: 1 }, 100, 0, 1]);
    s = must(content, s, { type: 'SetRecipe', building: 'building.instance.2', recipe: null });
    const paused = steps(content, s, HOLD, 2 * MINUTE);
    expect(colony(paused).buildings.find((b) => b.def === FUSION)!.progress).toBe(100);
  });

  it('offline it neither burns nor powers anything (masterplan: not offline unless enabled); content can enable it', () => {
    let s = fusionColony();
    s = stock(s, HOME, { [FERRITE]: 40 });
    s = { ...must(content, s, { type: 'SetRecipe', building: 'building.instance.2', recipe: 'recipe.ferrite-plates' }), wallClockMs: 1_000_000 };
    const off = applyOffline(content, s, 1_000_000 + 20 * 60_000);
    expect(off.batches).toBe(0);
    expect(colony(off.state)).toEqual(colony(s));
    const enabled = variant((raw) => {
      const b = raw.buildings.buildings.find((x) => x.id === FUSION)!;
      b.fuel = { ...(b.fuel as object), offline: true };
    });
    const on = applyOffline(enabled, s, 1_000_000 + 20 * 60_000);
    // 40 ore is 10 batches of 12 s; the recipe stays set, so the reactor burns all 20 minutes: two cells spent, the third loaded.
    expect(on.batches).toBe(10);
    expect(colony(on.state).storage[FUEL] ?? 0).toBe(0);
    expect(colony(on.state).buildings.find((b) => b.def === FUSION)).toMatchObject({ reserved: { [FUEL]: 1 }, progress: 0 });
  });

  it('a dark reactor is the bottleneck, with its fuel as the fix', () => {
    let s = fusionColony(content, 0);
    s = must(content, s, { type: 'SetRecipe', building: 'building.instance.2', recipe: 'recipe.ferrite-plates' });
    expect(selectColony(content, s)!.advice).toMatchObject({ code: 'out-of-fuel', text: 'Power deficit: 15 needed, 0 supplied: the fusion reactor is dark, out of fuel cells: bring fuel cells here and unload them (Dock Nine sells them).' });
    // A dock with no order yet does not hide the dark reactor: power problems come first.
    const withDock = must(content, stock(s, HOME, { [ALLOY]: 20, [GLASS]: 8 }), { type: 'Build', def: DOCK, socket: 3 });
    expect(selectColony(content, withDock)!.advice!.code).toBe('out-of-fuel');
    expect(selectColony(content, { ...withDock, colonies: withDock.colonies.map((c) => ({ ...c, buildings: c.buildings.filter((b) => b.def !== REFINERY) })) })!.advice).toMatchObject({ code: 'no-route', text: 'Trade dock has no route: give it something to sell or buy.' });
    const carrying = { ...s, cargo: { [FUEL]: 4 } };
    expect(selectColony(content, carrying)!.advice).toMatchObject({ code: 'out-of-fuel', target: { kind: 'storage', resource: FUEL } });
    expect(selectColony(content, carrying)!.advice!.text).toContain('unload 4 fuel cells from your ship');
    const reactor = selectColony(content, s)!.buildings.find((b) => b.name === 'Fusion reactor')!;
    expect(reactor).toMatchObject({ working: false, status: 'Dark: no fuel cells in storage (1 per 10 min)' });
    // The last cell burning with none in storage: a warning before it goes dark.
    const last = steps(content, stock(s, HOME, { [FUEL]: 1, [FERRITE]: 40 }), HOLD, 1);
    expect(selectColony(content, last)!.advice).toMatchObject({ code: 'low-fuel', text: 'Fusion reactor: its last fuel cell burns out in about 10 min and storage has none: bring fuel cells here and unload them (Dock Nine sells them).' });
  });
});

/** The home colony with solar power and a trade dock; 40 plates in storage. */
function dockColony(): GameState {
  let s = must(content, atHome(), { type: 'Claim', site: HOME });
  s = must(content, s, { type: 'Build', def: SOLAR, socket: 1 });
  s = stock(s, HOME, { [ALLOY]: 20, [GLASS]: 8 });
  s = must(content, s, { type: 'Build', def: DOCK, socket: 2 });
  return stock(s, HOME, { [PLATES]: 40 });
}
const dockId = (s: GameState): string => colony(s).buildings.find((b) => b.def === DOCK)!.id;

describe('trade dock', () => {
  const def = content.buildings.get(DOCK)!;

  it('sells a load at a station in the system on a timed trip, at the live price with brokerage, and the market moves', () => {
    let s = dockColony();
    const sell = { kind: 'sell' as const, resource: PLATES, station: DOCK_NINE, keep: 0 };
    s = must(content, s, { type: 'SetRoute', building: dockId(s), order: sell });
    const station = dockSector.stations[0]!;
    const quote = tradeSellQuote(content, s, station, PLATES, 40);
    const credits = s.credits;
    const trip = loadTicks(def) + legTicks(def, 0);
    // Loading, then the flight to Dock Nine: 40 s in the colony's sector (20 s before every sector doubled).
    expect(trip).toBe((6 + 40) * SECOND);
    const before = steps(content, s, HOLD, trip - 1);
    expect(before.credits).toBe(credits);
    expect(colony(before).storage[PLATES] ?? 0).toBe(0);
    expect(colony(before).buildings.find((b) => b.def === DOCK)!.route).toMatchObject({ phase: 'outbound', cargo: { [PLATES]: 40 } });
    const events: GameEvent[] = [];
    const sold = steps(content, before, HOLD, 1, events);
    expect(sold.credits).toBe(credits + quote.total);
    expect(sold.markets[DOCK_NINE]!.stock[PLATES]).toBe(quote.stockAfter);
    expect(events).toContainEqual({ type: 'DockTraded', site: HOME, building: dockId(s), kind: 'sell', station: DOCK_NINE, resource: PLATES, units: 40, credits: quote.total });
    // Home again after the return leg, empty; with nothing left above the kept 0, it waits.
    const home = steps(content, sold, HOLD, legTicks(def, 0));
    expect(colony(home).buildings.find((b) => b.def === DOCK)!.route).toMatchObject({ phase: 'home', cargo: {} });
    expect(selectColony(content, home)!.buildings.find((b) => b.name === 'Trade dock')!.status).toBe('Waiting for 14+ ferrite plates above the 0 kept');
    assertInvariants(content, home);
  });

  it('buys fuel for the colony until it holds what the order keeps, as far as credits allow', () => {
    let s = dockColony();
    const buy = { kind: 'buy' as const, resource: FUEL, station: DOCK_NINE, keep: 12 };
    s = must(content, s, { type: 'SetRoute', building: dockId(s), order: buy });
    const station = dockSector.stations[0]!;
    const quote = tradeBuyQuote(content, s, station, FUEL, 12);
    const trip = loadTicks(def) + 2 * legTicks(def, 0);
    const events: GameEvent[] = [];
    const after = steps(content, s, HOLD, trip, events);
    expect(colony(after).storage[FUEL]).toBe(12);
    expect(after.credits).toBe(s.credits - quote.total);
    expect(events.filter((e) => e.type === 'DockTraded')).toEqual([{ type: 'DockTraded', site: HOME, building: dockId(s), kind: 'buy', station: DOCK_NINE, resource: FUEL, units: 12, credits: quote.total }]);
    expect(selectColony(content, after)!.buildings.find((b) => b.name === 'Trade dock')!.status).toBe('Stocked: 12/12 fuel cells');
    // Short of credits: it buys what it can pay for and never overdraws.
    const poor = steps(content, { ...s, credits: 100 }, HOLD, trip);
    let affordable = 12;
    while (tradeBuyQuote(content, { ...s, credits: 100 }, station, FUEL, affordable).total > 100) affordable--;
    expect(affordable).toBeGreaterThan(0);
    expect(colony(poor).storage[FUEL]).toBe(affordable);
    expect(poor.credits).toBe(100 - tradeBuyQuote(content, s, station, FUEL, affordable).total);
  });

  it('refuses a station outside the system, a change while the shuttle is out, and stands still without power', () => {
    let s = dockColony();
    const id = dockId(s);
    expect(dockStations(content, colony(s)).map((x) => x.station.id)).toEqual([DOCK_NINE]);
    expect(applyCommand(content, s, cmd({ type: 'SetRoute', building: id, order: { kind: 'sell', resource: PLATES, station: 'station.cinder.foundry-exchange', keep: 0 } }))).toMatchObject({ ok: false, code: 'bad-route', detail: 'That station is outside this system' });
    expect(applyCommand(content, s, cmd({ type: 'SetRoute', building: 'building.instance.1', order: null }))).toMatchObject({ ok: false, code: 'not-a-dock' });
    expect(applyCommand(content, s, cmd({ type: 'SetRoute', building: id, order: { kind: 'sell', resource: PLATES, station: DOCK_NINE, keep: -1 } }))).toMatchObject({ ok: false, code: 'bad-route' });
    s = must(content, s, { type: 'SetRoute', building: id, order: { kind: 'sell', resource: PLATES, station: DOCK_NINE, keep: 10 } });
    const out = steps(content, s, HOLD, loadTicks(def) + 5);
    expect(colony(out).buildings.find((b) => b.id === id)!.route).toMatchObject({ phase: 'outbound', cargo: { [PLATES]: 30 } });
    expect(applyCommand(content, out, cmd({ type: 'SetRoute', building: id, order: null }))).toMatchObject({ ok: false, code: 'shuttle-out' });
    // No power (the solar array's draw goes to nothing else): the shuttle holds where it is.
    const dark = { ...out, colonies: out.colonies.map((c) => ({ ...c, buildings: c.buildings.filter((b) => b.def !== SOLAR) })) };
    expect(colony(steps(content, dark, HOLD, 300)).buildings.find((b) => b.id === id)!.route).toEqual(colony(dark).buildings.find((b) => b.id === id)!.route);
    // A save mid-trip restores the shuttle exactly.
    const back = decodeSave(encodeSave(out, 1, 1), content);
    if (!back.ok) throw new Error(back.detail);
    expect(back.value.state).toEqual(out);
  });

  it('counts for delivery objectives by dock, and for sell objectives that accept a route', () => {
    let s = dockColony();
    s = { ...s, flags: { ...s.flags, 'test.two-claims': true } };
    s = must(content, s, { type: 'SetRoute', building: dockId(s), order: { kind: 'sell', resource: PLATES, station: DOCK_NINE, keep: 0 } });
    s = steps(content, s, HOLD, loadTicks(def) + legTicks(def, 0));
    const m = s.missions.active['mission.test.two-claims']!;
    expect(m.done).toContain('dock-load');
    expect(m.counts['sell-any']).toBe(40);
  });
});

/** The home colony with a turret (or a shield array) on solar power; onboarding over, flying beside the rock. */
function defended(building: string): GameState {
  let s = must(content, atHome(), { type: 'Claim', site: HOME });
  s = must(content, s, { type: 'SkipTutorial' });
  s = must(content, s, { type: 'Build', def: SOLAR, socket: 1 });
  s = stock(s, HOME, { [ALLOY]: 12, [GLASS]: 4 });
  return must(content, s, { type: 'Build', def: building, socket: 2 });
}

function raider(s: GameState, x: number, y: number, patch: Partial<EnemyState> = {}): GameState {
  const def = shipped.enemies.get('enemy.red-wake.skirmisher')!;
  // Facing the ship: its guns are on a fixed forward mount (M6-COMBAT-01 firing arcs).
  const enemy: EnemyState = { id: 'enemy.instance.9', def: def.id, x, y, heading: Math.atan2(s.ship.x - x, -(s.ship.y - y)), hull: def.hull * 1000, shield: def.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS, ...patch };
  return { ...s, encounter: { ...s.encounter, enemy, nextSpawnTick: null, nextEnemy: 10 } };
}

describe('defence turret', () => {
  const turret = content.buildings.get(TURRET)!;
  const socket = homeSite.sockets[2]!;
  const at = { x: homeSite.x + socket.x, y: homeSite.y + socket.y };

  it('fires on a raider within range of its socket every tick, whether or not the player fires', () => {
    const s = raider(defended(TURRET), at.x + 150, at.y);
    expect(s.combat.firing).toBe(false);
    const shots = turretShots(content, s, s.encounter.enemy);
    expect(shots).toHaveLength(1);
    const expected = applyHit(shots[0]!.weapon, s.encounter.enemy!);
    const after = stepWorld(content, s, HOLD).state;
    expect([after.encounter.enemy!.shield, after.encounter.enemy!.hull]).toEqual([expected.shield, expected.hull]);
    expect(turret.turret).toEqual({ dps: 12, range: 240, hullPermille: 1000, shieldPermille: 1000 });
    expect(selectColony(content, s)!.buildings.find((b) => b.name === 'Defence turret')!.status).toBe('Firing on a raider · 12 dps');
  });

  it('holds fire out of range, without power, on a disabled ship and on one being boarded', () => {
    const base = defended(TURRET);
    expect(turretShots(content, raider(base, at.x + 400, at.y), raider(base, at.x + 400, at.y).encounter.enemy)).toEqual([]);
    const unpowered = { ...raider(base, at.x + 100, at.y), colonies: base.colonies.map((c) => ({ ...c, buildings: c.buildings.filter((b) => b.def !== SOLAR) })) };
    expect(turretShots(content, unpowered, unpowered.encounter.enemy)).toEqual([]);
    const disabled = raider(base, at.x + 100, at.y, { disabledUntilTick: base.tick + 300 });
    expect(turretShots(content, disabled, disabled.encounter.enemy)).toEqual([]);
    const boarding = { ...raider(base, at.x + 100, at.y), boarding: { enemy: 'enemy.instance.9', ticks: 10 } };
    expect(turretShots(content, boarding, boarding.encounter.enemy)).toEqual([]);
    // A turret in another sector never fires here.
    const elsewhere = toShale(content, base);
    expect(turretShots(content, raider(elsewhere, elsewhere.ship.x + 50, elsewhere.ship.y), raider(elsewhere, elsewhere.ship.x + 50, elsewhere.ship.y).encounter.enemy)).toEqual([]);
  });

  it('a raider the turret finishes is destroyed like any other: bounty paid once, the raid schedule moves on', () => {
    const s = raider(defended(TURRET), at.x + 100, at.y, { hull: 100, shield: 0 });
    const out = stepWorld(content, s, HOLD);
    const def = shipped.enemies.get('enemy.red-wake.skirmisher')!;
    expect(out.state.encounter.enemy).toBeNull();
    expect(out.events).toContainEqual({ type: 'EnemyDestroyed', enemy: 'enemy.instance.9', bounty: def.bounty });
    expect(out.state.credits).toBe(s.credits + def.bounty);
    expect(out.state.encounter.nextSpawnTick).not.toBeNull();
  });
});

describe('shield array', () => {
  const socket = homeSite.sockets[2]!;
  const at = { x: homeSite.x + socket.x, y: homeSite.y + socket.y };

  /** A raider in the middle of its firing window, close to the ship. */
  function underFire(s: GameState): GameState {
    return raider(s, s.ship.x + 60, s.ship.y, { cycle: CYCLE.charge + 5 });
  }

  it('cuts raider damage to a ship inside its field by 40%, and only inside it, while powered', () => {
    const def = shipped.enemies.get('enemy.red-wake.skirmisher')!;
    const shielded = underFire(defended(SHIELD));
    expect(shieldCover(content, shielded, shielded.ship.x, shielded.ship.y)).toMatchObject({ reductionPermille: 400, radius: 260 });
    expect(Math.hypot(shielded.ship.x - at.x, shielded.ship.y - at.y)).toBeLessThan(260);
    // Its first shot that lands (M6-COMBAT-04: a raider's gun fires one shot a beat, and a shot can miss; a hit is the
    // beat's share of its dps over its accuracy), scaled by the field.
    const firstHit = (s: GameState): GameEvent | undefined => {
      let t = s;
      for (let i = 0; i < 4 * HOSTILE_GUN_BEAT; i++) {
        const out = stepWorld(content, t, HOLD);
        const hit = out.events.find((e) => e.type === 'ShipHit');
        if (hit) return hit;
        t = out.state;
      }
      return undefined;
    };
    const shot = hitDamage(shotDamage({ dps: def.weapon.dps, cadenceTicks: HOSTILE_GUN_BEAT }), def.weapon.accuracyPermille);
    const expected = applyDamage(Math.floor((shot * 600) / 1000), def.weapon, shielded.combat);
    expect(firstHit(shielded)).toEqual({ type: 'ShipHit', shield: expected.toShield, hull: expected.toHull });
    // The same fire with no array (or no power) lands in full.
    const bare = { ...shielded, colonies: shielded.colonies.map((c) => ({ ...c, buildings: c.buildings.filter((b) => b.def !== SOLAR) })) };
    expect(shieldCover(content, bare, bare.ship.x, bare.ship.y)).toBeNull();
    const full = applyDamage(shot, def.weapon, bare.combat);
    expect(firstHit(bare)).toEqual({ type: 'ShipHit', shield: full.toShield, hull: full.toHull });
    expect(expected.toShield).toBe(Math.floor((Math.floor((shot * 600) / 1000) * def.weapon.shieldPermille) / 1000));
    // Outside the field: no cover.
    expect(shieldCover(content, shielded, at.x + 400, at.y)).toBeNull();
    expect(selectColony(content, shielded)!.buildings.find((b) => b.name === 'Arcshell array')!.status).toBe('Field up · raiders do 40% less damage within 260');
  });
});

describe('schema 15 migration', () => {
  it('a v14 save written by the 0.23.0 build (5325bd5) becomes one colony on the list, licence one, a haul job naming its rock', () => {
    const d = decodeSave(readFileSync('tests/fixtures/save-v14-colony-drones-and-hauler.json', 'utf8').trim(), shipped);
    if (!d.ok) throw new Error(d.detail);
    const s = d.value.state;
    expect(s.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(s.claimSlots).toBe(1);
    expect(s.nextColony).toBe(2);
    expect(s.colonies).toHaveLength(1);
    const c = s.colonies[0]!;
    expect(c).toMatchObject({ id: 'colony.1', site: HOME, storage: { [FERRITE]: 46 } });
    expect(c.buildings.map((b) => [b.def, b.route])).toEqual([[REFINERY, null], [SOLAR, null], [DEPOT, null], [BAY, null]]);
    expect(c.buildings[0]).toMatchObject({ recipe: 'recipe.ferrite-plates', progress: 16, reserved: { [FERRITE]: 4 } });
    expect(c.drones.map((x) => [x.id, x.phase])).toEqual([['drone.instance.1', 'outbound'], ['drone.instance.2', 'outbound']]);
    expect(s.hangar[0]!.job!.order).toEqual({ kind: 'haul', resource: PLATES, site: HOME });
    // It plays on: the refinery finishes its batch and the hauler keeps working.
    const events: GameEvent[] = [];
    const later = steps(shipped, s, HOLD, 15 * SECOND, events);
    assertInvariants(shipped, later);
    expect(events).toContainEqual({ type: 'BatchFinished', site: HOME, building: 'building.instance.1', recipe: 'recipe.ferrite-plates' });
    // And a v15 save of it round-trips exactly.
    const back = decodeSave(encodeSave(s, 9, 1), shipped);
    if (!back.ok) throw new Error(back.detail);
    expect(back.value.state).toEqual(s);
  });
});
