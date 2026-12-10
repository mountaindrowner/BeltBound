import { describe, expect, it } from 'vitest';
import { Game } from '../../src/application/game.ts';
import { SaveService } from '../../src/application/save-service.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { MemorySaveStore } from '../../src/platform/save/save-store.ts';
import { selectColony } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { storageUsed } from '../../src/domain/colony.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { nearestRock } from '../../src/domain/drones.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { applyOffline, OFFLINE_CAP_MS } from '../../src/domain/offline.ts';
import { cargoUsed, type GameEvent, type GameState } from '../../src/domain/state.ts';
import { assertInvariants, cmd, flyTo, must, steps, openWorld } from './helpers.ts';

const content = bundledContent();
const sector = content.sectors.get('sector.anchor.dock-nine')!;
const site = sector.claimSites[0]!;
const dock = sector.stations[0]!;
const FERRITE = 'resource.ferrite-ore';
const PLATES = 'resource.ferrite-plates';
const MINER = 'drone.mining.mk1';
const HAULER = 'drone.cargo.mk1';
const BAY = 'building.industry.drone-bay';
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
const SECOND = 30;

/** A claimed rock with a refinery, power and a drone bay, parked in reach, with money to spend. */
function base(credits = 10_000): GameState {
  let s = flyTo(content, openWorld(createNewGame(content)), site.x, site.y, site.manageRadius - 25);
  s = { ...s, credits };
  s = must(content, s, { type: 'Claim', site: site.id });
  s = must(content, s, { type: 'Build', def: 'building.industry.refinery', socket: 0 });
  s = must(content, s, { type: 'Build', def: 'building.power.solar-array', socket: 1 });
  s = { ...s, colonies: [{ ...s.colonies[0]!, storage: { [PLATES]: 6 } }] };
  return must(content, s, { type: 'Build', def: BAY, socket: 2 });
}

function totals(start: GameState, s: GameState): { rocks: number; held: number } {
  void start;
  const rocks = s.asteroids.reduce((n, a) => n + a.remaining, 0);
  const inDrones = s.colonies.reduce((m, c) => m + c.drones.reduce((n, d) => n + Object.values(d.cargo).reduce((a, b) => a + b, 0), 0), 0);
  const reserved = s.colonies.reduce((n, c) => n + storageUsed(c), 0);
  return { rocks, held: inDrones + reserved + cargoUsed(s.cargo) };
}

describe('buying drones', () => {
  it('needs a bay with a free cradle, credits and presence', () => {
    let s = flyTo(content, openWorld(createNewGame(content)), site.x, site.y, site.manageRadius - 25);
    s = must(content, { ...s, credits: 5000 }, { type: 'Claim', site: site.id });
    expect(applyCommand(content, s, cmd({ type: 'BuyDrone', def: MINER }))).toMatchObject({ ok: false, code: 'no-bay' });
    s = base();
    expect(applyCommand(content, { ...s, credits: 100 }, cmd({ type: 'BuyDrone', def: MINER }))).toMatchObject({ ok: false, code: 'insufficient-credits' });
    expect(applyCommand(content, s, cmd({ type: 'BuyDrone', def: 'drone.none' }))).toMatchObject({ ok: false, code: 'unknown-drone' });
    const credits = s.credits;
    s = must(content, s, { type: 'BuyDrone', def: MINER });
    s = must(content, s, { type: 'BuyDrone', def: HAULER });
    expect(s.credits).toBe(credits - 1250 - 900);
    expect(s.colonies[0]!.drones.map((d) => [d.id, d.def, d.task, d.status])).toEqual([
      ['drone.instance.1', MINER, null, 'idle'],
      ['drone.instance.2', HAULER, null, 'idle'],
    ]);
    expect(applyCommand(content, s, cmd({ type: 'BuyDrone', def: MINER }))).toMatchObject({ ok: false, code: 'no-bay' });
    const away = flyTo(content, s, dock.x, dock.y, dock.dockRadius - 20);
    expect(applyCommand(content, away, cmd({ type: 'AssignDrone', drone: 'drone.instance.1', task: null }))).toMatchObject({ ok: false, code: 'out-of-range' });
  });

  it('checks that the job suits the drone', () => {
    const s = must(content, must(content, base(), { type: 'BuyDrone', def: MINER }), { type: 'BuyDrone', def: HAULER });
    expect(applyCommand(content, s, cmd({ type: 'AssignDrone', drone: 'drone.instance.1', task: { kind: 'sell', resource: PLATES, station: dock.id } }))).toMatchObject({ ok: false, code: 'wrong-role' });
    expect(applyCommand(content, s, cmd({ type: 'AssignDrone', drone: 'drone.instance.2', task: { kind: 'mine', resource: FERRITE } }))).toMatchObject({ ok: false, code: 'wrong-role' });
    expect(applyCommand(content, s, cmd({ type: 'AssignDrone', drone: 'drone.instance.1', task: { kind: 'mine', resource: 'resource.glass' } }))).toMatchObject({ ok: false, code: 'unknown-resource' });
    expect(applyCommand(content, s, cmd({ type: 'AssignDrone', drone: 'drone.instance.2', task: { kind: 'sell', resource: PLATES, station: 'station.none' } }))).toMatchObject({ ok: false, code: 'not-traded' });
    expect(applyCommand(content, s, cmd({ type: 'AssignDrone', drone: 'drone.instance.9', task: null }))).toMatchObject({ ok: false, code: 'unknown-drone' });
  });
});

describe('mining drone', () => {
  it('mines the nearest rock of its ore and delivers whole loads to colony storage, conserving every unit', () => {
    let s = must(content, base(), { type: 'BuyDrone', def: MINER });
    s = must(content, s, { type: 'AssignDrone', drone: 'drone.instance.1', task: { kind: 'mine', resource: FERRITE } });
    const start = totals(s, s);
    const rock = nearestRock(s, FERRITE, site.x, site.y)!;
    const events: GameEvent[] = [];
    s = steps(content, s, HOLD, 90 * SECOND, events);
    const end = totals(s, s);
    expect(start.rocks + start.held).toBe(end.rocks + end.held);
    const mined = events.filter((e) => e.type === 'DroneMined').reduce((n, e) => n + (e.type === 'DroneMined' ? e.units : 0), 0);
    expect(mined).toBeGreaterThan(20);
    expect(events.every((e) => e.type !== 'DroneMined' || e.asteroid === rock.id || e.resource === FERRITE)).toBe(true);
    expect(s.colonies[0]!.storage[FERRITE]).toBeGreaterThanOrEqual(20);
    assertInvariants(content, s);
  });

  it('feeds the refinery so plates appear without the player hauling anything', () => {
    let s = must(content, base(), { type: 'BuyDrone', def: MINER });
    s = must(content, s, { type: 'AssignDrone', drone: 'drone.instance.1', task: { kind: 'mine', resource: FERRITE } });
    s = must(content, s, { type: 'SetRecipe', building: s.colonies[0]!.buildings[0]!.id, recipe: 'recipe.ferrite-plates' });
    s = steps(content, s, HOLD, 180 * SECOND);
    expect(s.colonies[0]!.storage[PLATES]! - 6).toBeGreaterThanOrEqual(9);
    expect(s.cargo).toEqual({});
  });

  it('moves on to the next rock when one runs dry, and says so when none are left', () => {
    let s = must(content, base(), { type: 'BuyDrone', def: MINER });
    // Leave exactly one small ferrite rock with 3 units in the whole sector.
    const keep = nearestRock(s, FERRITE, site.x, site.y)!;
    s = { ...s, asteroids: s.asteroids.map((a) => (a.resource !== FERRITE ? a : a.id === keep.id ? { ...a, remaining: 3 } : { ...a, remaining: 0 })) };
    s = must(content, s, { type: 'AssignDrone', drone: 'drone.instance.1', task: { kind: 'mine', resource: FERRITE } });
    s = steps(content, s, HOLD, 120 * SECOND);
    expect(s.colonies[0]!.storage[FERRITE]).toBe(3);
    expect(s.colonies[0]!.drones[0]!.status).toBe('no-rock');
    expect(selectColony(content, s)!.drones[0]!.status).toMatch(/no ferrite ore rock left/i);
  });

  it('shares a rock with the player without ever extracting more than it held', () => {
    let s = must(content, base(), { type: 'BuyDrone', def: MINER });
    const rock = nearestRock(s, FERRITE, site.x, site.y)!;
    s = must(content, s, { type: 'AssignDrone', drone: 'drone.instance.1', task: { kind: 'mine', resource: FERRITE } });
    s = must(content, s, { type: 'SelectTarget', target: rock.id });
    s = flyTo(content, s, rock.x, rock.y, rock.radius + 30);
    // 14 units left as both miners start on it (the flight out is long enough in the doubled sector for the drone to
    // get there first; counting starts here).
    s = { ...s, cargo: {}, asteroids: s.asteroids.map((a) => (a.id === rock.id ? { ...a, remaining: 14 } : a)) };
    const start = totals(s, s);
    s = must(content, s, { type: 'StartMining' });
    const events: GameEvent[] = [];
    s = steps(content, s, HOLD, 40 * SECOND, events);
    const end = totals(s, s);
    expect(s.asteroids.find((a) => a.id === rock.id)!.remaining).toBe(0);
    // Every unit taken from that rock by either miner adds up to exactly what it held.
    const fromRock = events.reduce((n, e) => n + ((e.type === 'DroneMined' && e.asteroid === rock.id) || (e.type === 'OreExtracted' && e.asteroid === rock.id) ? e.units : 0), 0);
    expect(fromRock).toBe(14);
    expect(start.rocks + start.held).toBe(end.rocks + end.held);
    expect(s.target).toBeNull();
    assertInvariants(content, s);
  });

  it('waits with a reason when storage is full instead of dropping ore', () => {
    let s = must(content, base(), { type: 'BuyDrone', def: MINER });
    s = { ...s, colonies: [{ ...s.colonies[0]!, storage: { [PLATES]: 6, 'resource.silicate': 94 } }] };
    s = must(content, s, { type: 'AssignDrone', drone: 'drone.instance.1', task: { kind: 'mine', resource: FERRITE } });
    s = steps(content, s, HOLD, 60 * SECOND);
    const d = s.colonies[0]!.drones[0]!;
    expect(d.status).toBe('waiting-storage');
    expect(d.cargo[FERRITE]).toBe(10);
    expect(storageUsed(s.colonies[0]!)).toBe(100);
  });
});

describe('cargo drone', () => {
  it('takes full-enough loads to Dock Nine, sells at the live price and comes back', () => {
    let s = must(content, base(), { type: 'BuyDrone', def: HAULER });
    s = { ...s, colonies: [{ ...s.colonies[0]!, storage: { [PLATES]: 45 } }] };
    s = must(content, s, { type: 'AssignDrone', drone: 'drone.instance.1', task: { kind: 'sell', resource: PLATES, station: dock.id } });
    const credits = s.credits;
    const stock = s.markets[dock.id]!.stock[PLATES]!;
    const events: GameEvent[] = [];
    s = steps(content, s, HOLD, 60 * SECOND, events);
    const sales = events.filter((e) => e.type === 'DroneSold');
    const sold = sales.reduce((n, e) => n + (e.type === 'DroneSold' ? e.units : 0), 0);
    const earned = sales.reduce((n, e) => n + (e.type === 'DroneSold' ? e.credits : 0), 0);
    expect(sold).toBe(45);
    expect(s.credits - credits).toBe(earned);
    expect(s.markets[dock.id]!.stock[PLATES]).toBe(stock + 45);
    expect(s.colonies[0]!.storage[PLATES]).toBeUndefined();
    expect(s.colonies[0]!.drones[0]!.status).toBe('waiting-goods');
    assertInvariants(content, s);
  });

  it('a stale quote the player holds is refused after a drone sale moves the market', () => {
    let s = must(content, base(), { type: 'BuyDrone', def: HAULER });
    s = { ...s, colonies: [{ ...s.colonies[0]!, storage: { [PLATES]: 30 } }], cargo: { [FERRITE]: 5 } };
    s = must(content, s, { type: 'AssignDrone', drone: 'drone.instance.1', task: { kind: 'sell', resource: PLATES, station: dock.id } });
    s = flyTo(content, s, dock.x, dock.y, dock.dockRadius - 20);
    s = must(content, must(content, s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
    const version = s.markets[dock.id]!.version;
    s = steps(content, s, HOLD, 40 * SECOND);
    expect(s.markets[dock.id]!.version).toBeGreaterThan(version);
    expect(applyCommand(content, s, cmd({ type: 'SellAll', quoteVersion: version }))).toMatchObject({ ok: false, code: 'stale-quote' });
  });

  it('reassigning mid-trip brings the cargo home instead of losing it', () => {
    let s = must(content, base(), { type: 'BuyDrone', def: HAULER });
    s = { ...s, colonies: [{ ...s.colonies[0]!, storage: { [PLATES]: 30 } }] };
    s = must(content, s, { type: 'AssignDrone', drone: 'drone.instance.1', task: { kind: 'sell', resource: PLATES, station: dock.id } });
    s = steps(content, s, HOLD, 3 * SECOND);
    expect(s.colonies[0]!.drones[0]!.cargo[PLATES]).toBe(30);
    s = must(content, s, { type: 'AssignDrone', drone: 'drone.instance.1', task: null });
    s = steps(content, s, HOLD, 20 * SECOND);
    expect(s.colonies[0]!.storage[PLATES]).toBe(30);
    expect(s.colonies[0]!.drones[0]).toMatchObject({ phase: 'home', status: 'idle', cargo: {} });
  });
});

describe('drones and saves', () => {
  it('a drone mid-flight with cargo survives save/reload and continues identically', () => {
    let s = must(content, base(), { type: 'BuyDrone', def: MINER });
    s = must(content, s, { type: 'AssignDrone', drone: 'drone.instance.1', task: { kind: 'mine', resource: FERRITE } });
    s = steps(content, s, HOLD, 17 * SECOND);
    const decoded = decodeSave(encodeSave(s, 9, 0), content);
    if (!decoded.ok) throw new Error(decoded.detail);
    expect(decoded.value.state).toEqual(s);
    expect(steps(content, decoded.value.state, HOLD, 30 * SECOND)).toEqual(steps(content, s, HOLD, 30 * SECOND));
  });

  it('rejects saves with more drones than bays or overloaded drones', () => {
    let s = must(content, base(), { type: 'BuyDrone', def: MINER });
    const tooMany = { ...s, colonies: [{ ...s.colonies[0]!, drones: [...s.colonies[0]!.drones, { ...s.colonies[0]!.drones[0]!, id: 'drone.instance.7' }, { ...s.colonies[0]!.drones[0]!, id: 'drone.instance.8' }] }] };
    expect(decodeSave(encodeSave(tooMany, 1, 0), content)).toMatchObject({ ok: false, code: 'invalid' });
    s = { ...s, colonies: [{ ...s.colonies[0]!, drones: [{ ...s.colonies[0]!.drones[0]!, cargo: { [FERRITE]: 11 } }] }] };
    expect(decodeSave(encodeSave(s, 1, 0), content)).toMatchObject({ ok: false, code: 'invalid' });
  });
});

describe('offline production', () => {
  function refining(): GameState {
    let s = base();
    s = { ...s, colonies: [{ ...s.colonies[0]!, storage: { [FERRITE]: 80 } }] };
    s = must(content, s, { type: 'SetRecipe', building: s.colonies[0]!.buildings[0]!.id, recipe: 'recipe.ferrite-plates' });
    return { ...s, wallClockMs: 1_000_000 };
  }

  it('credits real time away at the normal rate, up to the input supply', () => {
    const s = refining();
    const r = applyOffline(content, s, 1_000_000 + 2 * 60 * 1000); // 2 minutes = 10 batches
    expect(r.appliedMs).toBe(120_000);
    expect(r.batches).toBe(10);
    expect(r.state.colonies[0]!.storage[PLATES]).toBe(30);
    expect(r.state.wallClockMs).toBe(1_120_000);
    // 80 ore = 20 batches at most, however long the absence.
    expect(applyOffline(content, s, 1_000_000 + OFFLINE_CAP_MS).state.colonies[0]!.storage[PLATES]).toBe(60);
  });

  it('caps long absences at 30 minutes and ignores clocks that moved backwards or are invalid', () => {
    const s = refining();
    const twoDays = applyOffline(content, s, 1_000_000 + 48 * 3600 * 1000);
    expect(twoDays.appliedMs).toBe(OFFLINE_CAP_MS);
    expect(twoDays.state.colonies[0]).toEqual(applyOffline(content, s, 1_000_000 + OFFLINE_CAP_MS).state.colonies[0]);
    expect(twoDays.state.colonies[0]).toEqual(applyOffline(content, s, 1_000_000 + 7 * OFFLINE_CAP_MS).state.colonies[0]);
    const back = applyOffline(content, s, 500_000);
    expect(back.appliedMs).toBe(0);
    expect(back.state.colonies[0]).toEqual(s.colonies[0]);
    expect(back.state.wallClockMs).toBe(500_000);
    expect(applyOffline(content, s, Number.NaN).state).toBe(s);
    // Never recorded (fresh game): no credit at all.
    expect(applyOffline(content, { ...s, wallClockMs: 0 }, 1_000_000_000).appliedMs).toBe(0);
  });

  it('does not run unpowered machines, move drones, or touch anything outside the colony', () => {
    let s = refining();
    s = must(content, s, { type: 'BuyDrone', def: MINER });
    s = must(content, s, { type: 'AssignDrone', drone: 'drone.instance.1', task: { kind: 'mine', resource: FERRITE } });
    const unpowered = { ...s, colonies: [{ ...s.colonies[0]!, buildings: s.colonies[0]!.buildings.filter((b) => b.def !== 'building.power.solar-array') }] };
    expect(applyOffline(content, unpowered, s.wallClockMs + 600_000).state.colonies[0]).toEqual(unpowered.colonies[0]);
    const r = applyOffline(content, s, s.wallClockMs + 600_000);
    const { colonies: c1, wallClockMs: w1, ...rest1 } = r.state;
    const { colonies: c0, wallClockMs: w0, ...rest0 } = s;
    void w1; void w0;
    expect(rest1).toEqual(rest0);
    expect(c1[0]!.drones).toEqual(c0[0]!.drones);
  });
});

describe('offline production through saves', () => {
  it('saving stamps the wall clock; reloading the same save twice credits the same time once', async () => {
    let s = base();
    s = { ...s, colonies: [{ ...s.colonies[0]!, storage: { [FERRITE]: 80 } }] };
    s = must(content, s, { type: 'SetRecipe', building: s.colonies[0]!.buildings[0]!.id, recipe: 'recipe.ferrite-plates' });
    const store = new MemorySaveStore();
    const game = new Game(content, s, 'a');
    game.recordWallClock(5_000_000);
    await new SaveService(store, content, () => 5_000_000).save(game.state);
    const load = async (): Promise<GameState> => (await new SaveService(store, content, () => 0).load()).save!.state;
    const first = new Game(content, await load(), 'b');
    const second = new Game(content, await load(), 'c');
    const r1 = first.creditOffline(5_000_000 + 60_000);
    const r2 = second.creditOffline(5_000_000 + 60_000);
    expect(r1.batches).toBe(5);
    expect(second.state.colonies[0]).toEqual(first.state.colonies[0]);
    expect(r2.appliedMs).toBe(60_000);
    // After crediting and saving, an immediate reload gets nothing more.
    await new SaveService(store, content, () => 5_060_000).save(first.state);
    const third = new Game(content, await load(), 'd');
    expect(third.creditOffline(5_060_500).batches).toBe(0);
  });
});
