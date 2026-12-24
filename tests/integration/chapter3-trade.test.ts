import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { checksum, decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { seenAgo, selectColony, selectJournal, selectTrade } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { applyEffects, objectiveStatus } from '../../src/domain/missions.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { brokerage, tradeBuyQuote, tradeSellQuote } from '../../src/domain/trade.ts';
import { assertInvariants, cmd, must, openWorld, rawContent, steps } from './helpers.ts';

// Red Meridian's armour tiles (M8-WORLD-RED) are a smelter recipe under the same licence.
const ARMOUR_TILE_ROW = { id: 'recipe.armour-tile', label: 'Armour tiles: 2 tungsten ore + 2 alloy plates → 2 armour tiles in 35s', locked: 'Needs a smelter licence' };

const content = bundledContent();
const DOCK = 'station.anchor.dock-nine';
const FOUNDRY = 'station.cinder.foundry-exchange';
const PLATES = 'resource.ferrite-plates';
const FERRITE = 'resource.ferrite-ore';
const IDLE = { thrust: { x: 0, y: 0 }, brake: true };

const stationDef = (c: Content, id: string) => [...c.sectors.values()].flatMap((x) => x.stations).find((x) => x.id === id)!;
const sectorOfStation = (c: Content, id: string): string => [...c.sectors.values()].find((x) => x.stations.some((st) => st.id === id))!.id;

/** Put the ship beside a station (in its sector) and dock. */
function dockAt(c: Content, state: GameState, station: string): GameState {
  const st = stationDef(c, station);
  let s = state.dockedAt !== null ? must(c, must(c, state, { type: 'Undock' }), { type: 'SkipDocking' }) : state;
  s = { ...s, sectorId: sectorOfStation(c, station), asteroids: [], target: null, ship: { x: st.x, y: st.y + st.dockRadius - 20, vx: 0, vy: 0, heading: 0, throttle: 0, spin: 0 } };
  return must(c, must(c, s, { type: 'Dock', station }), { type: 'SkipDocking' });
}

function pilot(c: Content = content): GameState {
  return { ...must(c, openWorld(createNewGame(c)), { type: 'SkipTutorial' }), credits: 50_000 };
}

/** Content with Dock Nine charging a brokerage fee that a registration lowers (the Freeport rule, on a station we have). */
function feeContent(): Content {
  const raw = rawContent() as RawContent & { sectors: { sectors: { stations: Record<string, unknown>[] }[] } };
  for (const sector of raw.sectors.sectors) for (const st of sector.stations) if (st['id'] === DOCK) st['brokerage'] = { permille: 60, reductions: [{ flag: 'registered.test', permille: 20, label: 'Registered hauler' }] };
  return loadContent(raw);
}

describe('market memory (masterplan 3.1: learn spreads and cargo limits)', () => {
  it('docking remembers what a station holds, undocking remembers it after your own trades, and the Trade tab compares', () => {
    let s = pilot();
    expect(s.marketMemory).toEqual({});
    expect(selectTrade(content, dockAt(content, s, DOCK))!.bestRun).toBeNull();
    s = dockAt(content, s, DOCK);
    expect(s.marketMemory[DOCK]).toEqual({ tick: s.tick, stock: s.markets[DOCK]!.stock });
    s = must(content, s, { type: 'Buy', resource: PLATES, units: 20, quoteVersion: s.markets[DOCK]!.version });
    s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
    // The prices you leave with are the ones remembered.
    expect(s.marketMemory[DOCK]!.stock[PLATES]).toBe(s.markets[DOCK]!.stock[PLATES]);
    s = steps(content, s, IDLE, 30 * 60 * 4);
    s = dockAt(content, s, FOUNDRY);
    const view = selectTrade(content, s)!;
    expect(view.stationsKnown).toBe(1);
    const row = view.rows.find((r) => r.resource === PLATES)!;
    const dock = stationDef(content, DOCK);
    const remembered = s.marketMemory[DOCK]!.stock[PLATES]!;
    // Known prices are exactly what the station's own quotes give for the remembered stock.
    expect(row.known).toMatchObject({ station: 'Dock Nine', unitSell: tradeSellQuote(content, s, dock, PLATES, 1, remembered).total, unitBuy: tradeBuyQuote(content, s, dock, PLATES, 1, remembered).total, seen: '4 min ago', lanes: 1 });
    // A full hold is sized by this ship's cargo limit, priced here with slippage, sold there with slippage.
    const capacity = view.cargoCapacity;
    const here = tradeBuyQuote(content, s, stationDef(content, FOUNDRY), PLATES, capacity);
    expect(row.run).toMatchObject({ units: here.units, cost: here.total, sale: tradeSellQuote(content, s, dock, PLATES, here.units, remembered).total, station: 'Dock Nine' });
    expect(row.run!.profit).toBe(row.run!.sale - row.run!.cost);
    assertInvariants(content, s);
  });

  it('a full-hold run is the one the commands then pay: buy here, fly, sell there at the remembered stock', () => {
    let s = pilot();
    // A glut of plates at Dock Nine and a shortage at the Foundry Exchange: a real spread.
    s = { ...s, markets: { ...s.markets, [DOCK]: { ...s.markets[DOCK]!, stock: { ...s.markets[DOCK]!.stock, [PLATES]: 400 } }, [FOUNDRY]: { ...s.markets[FOUNDRY]!, stock: { ...s.markets[FOUNDRY]!.stock, [PLATES]: 0 } } } };
    s = dockAt(content, s, FOUNDRY);
    s = dockAt(content, s, DOCK);
    const view = selectTrade(content, s)!;
    const row = view.rows.find((r) => r.resource === PLATES)!;
    expect(row.run!.profit).toBeGreaterThan(0);
    expect(view.bestRun?.resource).toBe(PLATES);
    expect(view.bestRun?.text).toMatch(/to Foundry Exchange: \+[\d,]+ Cr a hold, plus 1 fuel cell/);
    // The Fill button buys exactly what the run assumes when the hold is empty.
    expect(row.fillUnits).toBe(row.run!.units);
    const before = s.credits;
    s = must(content, s, { type: 'Buy', resource: PLATES, units: row.fillUnits, quoteVersion: view.quoteVersion });
    expect(before - s.credits).toBe(row.run!.cost);
    s = dockAt(content, s, FOUNDRY);
    const paid = s.credits;
    s = must(content, s, { type: 'Sell', resource: PLATES, units: row.run!.units, quoteVersion: s.markets[FOUNDRY]!.version });
    expect(s.credits - paid).toBe(row.run!.sale);
  });

  it('Fill hold stops at the free hold, the stock and the credits, and the buy button can never overspend', () => {
    let s = dockAt(content, pilot(), DOCK);
    const free = selectTrade(content, s)!.cargoFree;
    expect(selectTrade(content, s)!.rows.find((r) => r.resource === PLATES)!.fillUnits).toBe(Math.min(free, s.markets[DOCK]!.stock[PLATES]!));
    s = { ...s, credits: 100 };
    const row = selectTrade(content, s)!.rows.find((r) => r.resource === PLATES)!;
    expect(row.fillTotal).toBeLessThanOrEqual(100);
    expect(tradeBuyQuote(content, s, stationDef(content, DOCK), PLATES, row.fillUnits + 1).total).toBeGreaterThan(100);
    expect(seenAgo(0)).toBe('just now');
    expect(seenAgo(30 * 60 * 125)).toBe('2 h ago');
  });

  it('being towed in counts as a visit, and memory round-trips through a save', () => {
    let s = pilot();
    s = { ...s, sectorId: 'sector.anchor.shale-belt', asteroids: [], ship: { ...s.ship, x: 0, y: 0 }, combat: { ...s.combat, hull: 1, shield: 0 } };
    // It faces the ship (west): its guns are on a fixed forward mount (M6-COMBAT-01 firing arcs).
    s = { ...s, encounter: { ...s.encounter, enemy: { id: 'enemy.instance.9', def: 'enemy.red-wake.skirmisher', x: 60, y: 0, heading: -Math.PI / 2, hull: 140_000, shield: 40_000, lastHitTick: 0, mode: 'attack', cycle: 21, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS } } };
    // (M7-COMBAT-PROJECTILES: its shot takes a few ticks to get there.)
    for (let i = 0; i < 30 && s.dockedAt === null; i++) s = steps(content, s, IDLE, 1);
    expect(s.dockedAt).toBe(DOCK);
    expect(s.marketMemory[DOCK]).toEqual({ tick: s.tick, stock: s.markets[DOCK]!.stock });
    const back = decodeSave(encodeSave(s, 3, 0), content);
    expect(back.ok && back.value.state.marketMemory).toEqual(s.marketMemory);
    // A memory from the future, or of a station that does not exist, is refused.
    expect(decodeSave(encodeSave({ ...s, marketMemory: { [DOCK]: { tick: s.tick + 1, stock: {} } } }, 3, 0), content).ok).toBe(false);
    expect(decodeSave(encodeSave({ ...s, marketMemory: { 'station.nowhere': { tick: 0, stock: {} } } }, 3, 0), content).ok).toBe(false);
  });
});

describe('brokerage (Freeport fees, registration as a flag)', () => {
  it('a fee is charged on each trade total, shown first, lowered by a registration and raised by opposition', () => {
    const c = feeContent();
    let s = dockAt(c, { ...pilot(c), cargo: { [FERRITE]: 40 } }, DOCK);
    const dock = stationDef(c, DOCK);
    expect(brokerage(content, s, dock)).toEqual({ permille: 60, reduction: null });
    const view = selectTrade(c, s)!;
    expect(view.brokerage).toEqual({ percent: '6%', note: 'Brokerage 6% on every trade here · Registered hauler: 2%' });
    const q = tradeSellQuote(c, s, dock, FERRITE, 40);
    expect(q.fee).toBe(Math.ceil((q.gross * 60) / 1000));
    expect(view.rows.find((r) => r.resource === FERRITE)!.sellAllTotal).toBe(q.total);
    const r = applyCommand(c, s, cmd({ type: 'Sell', resource: FERRITE, units: 40, quoteVersion: s.markets[DOCK]!.version }));
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.events).toContainEqual({ type: 'Sold', station: DOCK, resource: FERRITE, units: 40, credits: q.total, fee: q.fee });
    expect(r.value.state.credits - s.credits).toBe(q.total);
    // A purchase pays the fee on top.
    const b = tradeBuyQuote(c, s, dock, PLATES, 10);
    expect(b.total).toBe(b.gross + Math.ceil((b.gross * 60) / 1000));
    // Registered: the lower rate, named.
    s = { ...s, flags: { ...s.flags, 'registered.test': true } };
    expect(brokerage(content, s, dock)).toEqual({ permille: 20, reduction: 'Registered hauler' });
    expect(selectTrade(c, s)!.brokerage!.note).toBe('Registered hauler: brokerage 2% on every trade here');
    // Opposition costs more: restricted +25%, hostile +50% (masterplan Freeport "higher brokerage fees").
    expect(brokerage(content, { ...s, reputation: { 'faction.belt-union': -30 } }, dock).permille).toBe(25);
    expect(brokerage(content, { ...s, reputation: { 'faction.belt-union': -80 } }, dock).permille).toBe(30);
    // No fee anywhere else, and none here in the shipped content.
    expect(brokerage(content, s, stationDef(c, FOUNDRY)).permille).toBe(0);
    expect(selectTrade(content, dockAt(content, pilot(), DOCK))!.brokerage).toBeNull();
  });

  it('no buy/sell cycle at one station can profit with or without fees', () => {
    const c = feeContent();
    const s = pilot(c);
    for (const st of [stationDef(c, DOCK), stationDef(c, FOUNDRY)]) {
      for (const resource of Object.keys(st.market)) {
        const buy = tradeBuyQuote(c, s, st, resource, 20);
        expect(tradeSellQuote(c, s, st, resource, buy.units, buy.stockAfter).total).toBeLessThan(buy.total);
      }
    }
  });

  it('content refuses a reduction that does not reduce', () => {
    const raw = rawContent() as RawContent & { sectors: { sectors: { stations: Record<string, unknown>[] }[] } };
    raw.sectors.sectors[0]!.stations[0]!['brokerage'] = { permille: 20, reductions: [{ flag: 'x', permille: 40, label: 'Worse' }] };
    expect(() => loadContent(raw)).toThrow(/does not reduce it/);
  });
});

/** Content with a test mission whose one stage holds the trade objectives. */
function tradeMissionContent(objectives: unknown[]): Content {
  const raw = rawContent() as RawContent & { missions: { missions: unknown[] } };
  raw.missions.missions.push({ id: 'mission.test.trade', chapter: 3, code: '3.9', title: 'Test trade', giver: 'Test', summary: 'Trade.', primary: false, start: 'auto', requires: { missions: [], flags: [] }, minutes: [1, 2], stages: [{ id: 'run', text: 'Run cargo.', objectives }], rewards: [{ type: 'credits', amount: 1 }], rewardText: '1 Cr' });
  return loadContent(raw);
}

describe('trade objectives', () => {
  const objectives = [
    { id: 'buy-plates', kind: 'buy', resource: PLATES, units: 10, station: DOCK, text: 'Buy 10 plates at Dock Nine' },
    { id: 'profit', kind: 'trade', resource: PLATES, from: DOCK, to: FOUNDRY, profit: 150, text: 'Make 150 Cr on plates' },
    { id: 'sell-there', kind: 'sell', resource: PLATES, units: 10, station: FOUNDRY, text: 'Sell 10 plates at the Foundry' },
    { id: 'dock-foundry', kind: 'dock', station: FOUNDRY, text: 'Dock at the Foundry Exchange' },
  ];

  it('count purchases and sales by station, profit over what the goods cost, and ignore goods that cost nothing', () => {
    const c = tradeMissionContent(objectives);
    const def = c.missions.get('mission.test.trade')!;
    const status = (s: GameState, id: string) => objectiveStatus(c, s, s.missions.active['mission.test.trade']!, def.stages[0]!.objectives.find((o) => o.id === id)!);
    let s = pilot(c);
    s = { ...s, markets: { ...s.markets, [DOCK]: { ...s.markets[DOCK]!, stock: { ...s.markets[DOCK]!.stock, [PLATES]: 400 } }, [FOUNDRY]: { ...s.markets[FOUNDRY]!, stock: { ...s.markets[FOUNDRY]!.stock, [PLATES]: 0 } } } };
    // Plates that cost nothing (a gift) are sold first: they count as sales but never as profit.
    s = { ...s, cargo: { [PLATES]: 5 } };
    s = dockAt(c, s, FOUNDRY);
    expect(status(s, 'dock-foundry').done).toBe(true);
    s = must(c, s, { type: 'Sell', resource: PLATES, units: 5, quoteVersion: s.markets[FOUNDRY]!.version });
    expect(status(s, 'profit').have).toBe(0);
    expect(status(s, 'sell-there').have).toBe(5);
    // Buying at the Foundry does not count toward a Dock Nine purchase.
    s = must(c, s, { type: 'Buy', resource: PLATES, units: 5, quoteVersion: s.markets[FOUNDRY]!.version });
    expect(status(s, 'buy-plates').have ?? 0).toBe(0);
    s = { ...s, cargo: {} };
    s = dockAt(c, s, DOCK);
    const v = s.markets[DOCK]!.version;
    const r = applyCommand(c, s, cmd({ type: 'Buy', resource: PLATES, units: 20, quoteVersion: v }));
    if (!r.ok) throw new Error(r.detail);
    const cost = (r.value.events.find((e) => e.type === 'Bought') as Extract<GameEvent, { type: 'Bought' }>).credits;
    s = r.value.state;
    expect(status(s, 'buy-plates').done).toBe(true);
    expect(s.missions.active['mission.test.trade']!.counts).toMatchObject({ 'profit.units.resource.ferrite-plates': 20, 'profit.cost.resource.ferrite-plates': cost });
    // Selling back where they were bought is not the trade asked for.
    s = must(c, s, { type: 'Sell', resource: PLATES, units: 2, quoteVersion: s.markets[DOCK]!.version });
    expect(status(s, 'profit').have).toBe(0);
    s = dockAt(c, s, FOUNDRY);
    // The journal counts profit while it runs.
    expect(selectJournal(c, s).active.find((m) => m.id === 'mission.test.trade')!.objectives.find((o) => o.id === 'profit')!.text).toBe('Make 150 Cr on plates (0/150 Cr)');
    const sold = applyCommand(c, s, cmd({ type: 'Sell', resource: PLATES, units: 18, quoteVersion: s.markets[FOUNDRY]!.version }));
    if (!sold.ok) throw new Error(sold.detail);
    const credits = (sold.value.events.find((e) => e.type === 'Sold') as Extract<GameEvent, { type: 'Sold' }>).credits;
    // Profit = what 18 plates made, less 18/20 of what the 20 cost.
    const expected = credits - Math.floor((cost * 18) / 20);
    expect(expected).toBeGreaterThan(150);
    expect(sold.value.events.some((e) => e.type === 'MissionCompleted' && e.mission === 'mission.test.trade')).toBe(true);
    expect(sold.value.state.missions.completed).toContain('mission.test.trade');
  });

  it('a losing sale takes profit back, never below zero', () => {
    const c = tradeMissionContent([{ id: 'profit', kind: 'trade', resource: null, from: null, to: null, profit: 10_000, text: 'Make money' }]);
    let s = dockAt(c, pilot(c), DOCK);
    s = must(c, s, { type: 'Buy', resource: PLATES, units: 10, quoteVersion: s.markets[DOCK]!.version });
    s = must(c, s, { type: 'Sell', resource: PLATES, units: 10, quoteVersion: s.markets[DOCK]!.version });
    expect(s.missions.active['mission.test.trade']!.counts['profit']).toBe(0);
  });

  it('content refuses trades without two stations, unknown stations and stations that do not trade the goods', () => {
    expect(() => tradeMissionContent([{ id: 'p', kind: 'trade', resource: PLATES, from: DOCK, to: DOCK, profit: 5, text: 'x' }])).toThrow(/needs two stations/);
    expect(() => tradeMissionContent([{ id: 'p', kind: 'sell', resource: PLATES, units: 5, station: 'station.nowhere', text: 'x' }])).toThrow(/unknown station.nowhere/);
    expect(() => tradeMissionContent([{ id: 'p', kind: 'buy', resource: 'resource.volatile-ice', units: 5, station: DOCK, text: 'x' }])).toThrow(/does not trade resource.volatile-ice/);
    expect(() => tradeMissionContent([{ id: 'p', kind: 'dock', station: 'station.nowhere', text: 'x' }])).toThrow(/unknown station.nowhere/);
  });
});

describe('licences (masterplan 3.3: smelter and chemical licences)', () => {
  const SITE = content.sectors.get('sector.anchor.dock-nine')!.claimSites[0]!;
  const SMELTER = 'building.industry.smelter';
  const CHEM = 'building.industry.chemical-plant';
  function claimed(): GameState {
    let s = pilot();
    s = { ...s, ship: { ...s.ship, x: SITE.x, y: SITE.y + 30 } };
    s = must(content, s, { type: 'Claim', site: SITE.id });
    for (const def of ['building.power.solar-array', 'building.power.solar-array']) s = must(content, s, { type: 'Build', def, socket: s.colonies[0]!.buildings.length });
    return { ...s, colonies: [{ ...s.colonies[0]!, storage: { [PLATES]: 40, 'resource.glass': 12, 'resource.nickel-ore': 6, 'resource.coolant': 4, 'resource.volatile-ice': 4 } }] };
  }

  it('Build refuses a licensed building with the sentence the player sees, and the colony sheet shows why', () => {
    const s = claimed();
    const r = applyCommand(content, s, cmd({ type: 'Build', def: SMELTER, socket: 2 }));
    expect(r.ok ? null : [r.code, r.detail]).toEqual(['licence-locked', 'Needs a smelter licence: hot work in the Reach is licensed']);
    const view = selectColony(content, s)!;
    expect(view.buildOptions.find((o) => o.def === SMELTER)).toMatchObject({ locked: true, blocked: 'Needs a smelter licence: hot work in the Reach is licensed' });
    expect(view.buildOptions.find((o) => o.def === CHEM)).toMatchObject({ locked: true, blocked: 'Needs a chemical licence: reactive work in the Reach is licensed' });
    expect(view.buildOptions.find((o) => o.def === 'building.industry.refinery')!.locked).toBe(false);
  });

  it('with the licences (flags) the smelter makes alloy from nickel and plates, and the plant makes fuel cells', () => {
    let s = claimed();
    const events: GameEvent[] = [];
    s = applyEffects(content, s, [{ type: 'flag', key: 'licence.smelter' }, { type: 'flag', key: 'licence.chemical' }], events);
    s = must(content, s, { type: 'Build', def: SMELTER, socket: 2 });
    s = must(content, s, { type: 'Build', def: CHEM, socket: 3 });
    expect(s.credits).toBe(50_000 - 600 - 1600 - 1500);
    expect(s.colonies[0]!.storage).toMatchObject({ [PLATES]: 40 - 16 - 12, 'resource.glass': 2 });
    const [smelter, plant] = s.colonies[0]!.buildings.slice(2);
    s = must(content, s, { type: 'SetRecipe', building: smelter!.id, recipe: 'recipe.alloy-plates' });
    s = must(content, s, { type: 'SetRecipe', building: plant!.id, recipe: 'recipe.fuel-cells' });
    s = steps(content, s, IDLE, 25 * 30 + 2);
    expect(s.colonies[0]!.storage['resource.alloy-plates']).toBe(3);
    expect(s.colonies[0]!.storage['resource.fuel-cell']).toBe(4);
    assertInvariants(content, s);
    // A recipe whose licence is not held is listed, locked, with its reason, and SetRecipe refuses it.
    const unlicensed = { ...s, flags: Object.fromEntries(Object.entries(s.flags).filter(([k]) => k !== 'licence.smelter')) as GameState['flags'] };
    const stopped = must(content, unlicensed, { type: 'SetRecipe', building: smelter!.id, recipe: null });
    const r = applyCommand(content, stopped, cmd({ type: 'SetRecipe', building: smelter!.id, recipe: 'recipe.alloy-plates' }));
    expect(r.ok ? null : [r.code, r.detail]).toEqual(['licence-locked', 'Needs a smelter licence']);
    expect(selectColony(content, stopped)!.buildings.find((b) => b.id === smelter!.id)!.recipes).toEqual([{ id: 'recipe.alloy-plates', label: 'Alloy plates: 3 nickel ore + 2 ferrite plates → 3 alloy plates in 25s', locked: 'Needs a smelter licence' }, ARMOUR_TILE_ROW]);
  });

  it('content refuses a malformed licence', () => {
    const raw = rawContent() as RawContent & { recipes: { recipes: Record<string, unknown>[] } };
    raw.recipes.recipes[0]!['requires'] = { flag: 'Bad Flag', lockedText: 'x' };
    expect(() => loadContent(raw)).toThrow();
  });
});

describe('schema 13', () => {
  it('a v12 save (in flight, a raider attacking) loads with an empty memory, no encounters and the raider at phase 0, then plays on', () => {
    const d = decodeSave(readFileSync('tests/fixtures/save-v12-shale-raider-after-trading.json', 'utf8').trim(), content);
    if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
    const s = d.value.state;
    expect(s.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(s.marketMemory).toEqual({});
    expect(s.encounter.scripted).toEqual([]);
    expect(s.encounter.enemy).toMatchObject({ def: 'enemy.scavenger.gnat', mode: 'attack', phase: 0, regroupUntilTick: 0, encounter: null });
    expect(s.cargo).toEqual({ 'resource.fuel-cell': 5 });
    const later = steps(content, s, IDLE, 90);
    assertInvariants(content, later);
    const again = decodeSave(encodeSave(later, 58, 0), content);
    expect(again.ok && again.value.state).toEqual(later);
  });

  it('a v12 save made while docked remembers that station at once', () => {
    const raw = JSON.parse(readFileSync('tests/fixtures/save-v12-shale-raider-after-trading.json', 'utf8')) as { payload: string; checksum: string };
    const payload = JSON.parse(raw.payload) as Record<string, unknown>;
    const docked = { ...payload, sectorId: 'sector.anchor.dock-nine', asteroids: [], sectorRocks: {}, dockedAt: DOCK, target: DOCK, encounter: { enemy: null, nextSpawnTick: null, defeated: 0, nextEnemy: 2 }, ship: { x: 0, y: 20, vx: 0, vy: 0, heading: 0, throttle: 0 } };
    const text = JSON.stringify(docked);
    const d = decodeSave(JSON.stringify({ schemaVersion: 12, contentVersion: payload['contentVersion'], revision: 1, savedAtUtcMs: 0, checksum: checksum(text), payload: text }), content);
    if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
    expect(d.value.state.marketMemory[DOCK]).toEqual({ tick: d.value.state.tick, stock: d.value.state.markets[DOCK]!.stock });
  });
});
