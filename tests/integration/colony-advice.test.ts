import { describe, expect, it } from 'vitest';
import { selectColony, type ColonyView } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { buildBlocker, siteOf } from '../../src/domain/colony.ts';
import { colonyFlow, TICKS_PER_MINUTE } from '../../src/domain/colony-flow.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { haulerCycleTicks, minerCycleTicks, nearestRock } from '../../src/domain/drones.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, cmd, flyTo, must, openWorld, steps } from './helpers.ts';

const content = bundledContent();
const sector = content.sectors.get('sector.anchor.dock-nine')!;
const site = sector.claimSites[0]!;
const dock = sector.stations[0]!;
const FERRITE = 'resource.ferrite-ore';
const PLATES = 'resource.ferrite-plates';
const REFINERY = 'building.industry.refinery';
const SOLAR = 'building.power.solar-array';
const DEPOT = 'building.storage.depot';
const BAY = 'building.industry.drone-bay';
const MINER = 'drone.mining.mk1';
const HAULER = 'drone.cargo.mk1';
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
const SECOND = 30;

function claimed(ore = 40, credits?: number): GameState {
  const s = flyTo(content, openWorld(createNewGame(content)), site.x, site.y, site.manageRadius - 25);
  return must(content, { ...s, cargo: ore > 0 ? { [FERRITE]: ore } : {}, credits: credits ?? s.credits }, { type: 'Claim', site: site.id });
}

/** Refinery on socket 0 set to plates, solar on socket 1, no ore anywhere unless given. */
function refineryBase(credits = 10_000, storage: Record<string, number> = {}): GameState {
  let s = claimed(0, credits);
  s = must(content, s, { type: 'Build', def: REFINERY, socket: 0 });
  s = must(content, s, { type: 'Build', def: SOLAR, socket: 1 });
  s = must(content, s, { type: 'SetRecipe', building: s.colonies[0]!.buildings[0]!.id, recipe: 'recipe.ferrite-plates' });
  return { ...s, colonies: [{ ...s.colonies[0]!, storage }] };
}

/** refineryBase plus a drone bay on socket 2. */
function bayBase(credits = 10_000, storage: Record<string, number> = {}): GameState {
  let s = refineryBase(credits, { [PLATES]: 6 });
  s = must(content, s, { type: 'Build', def: BAY, socket: 2 });
  return { ...s, colonies: [{ ...s.colonies[0]!, storage }] };
}

/** The view, checking along the way that asking for it changes nothing (and cannot: the state is frozen). */
function view(s: GameState): ColonyView {
  const before = structuredClone(s);
  const v = selectColony(content, deepFreeze(s))!;
  expect(s).toEqual(before);
  return v;
}

function deepFreeze<T>(o: T): T {
  if (o !== null && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
}

describe('bottleneck advice', () => {
  it('starter kit first: points at the free refinery on the first socket', () => {
    const a = view(claimed()).advice!;
    expect(a.code).toBe('starter-kit');
    expect(a.text).toMatch(/starter kit still holds a refinery/i);
    expect(a.target).toEqual({ kind: 'build', def: REFINERY });
    expect(a.build).toMatchObject({ def: REFINERY, socket: 0, costText: 'Free (starter kit)', blocked: null });
  });

  it('no recipe: suggests the recipe whose inputs are on hand', () => {
    const s = must(content, claimed(40), { type: 'Build', def: REFINERY, socket: 0 });
    const a = view(s).advice!;
    expect(a).toMatchObject({ code: 'no-recipe', target: { kind: 'building', id: s.colonies[0]!.buildings[0]!.id }, build: null });
    expect(a.text).toBe('Refinery has no recipe: set it to make ferrite plates.');
  });

  it('power deficit: recommends a solar array with its cost and socket, and the Build command agrees', () => {
    let s = must(content, claimed(40), { type: 'Build', def: REFINERY, socket: 0 });
    s = must(content, s, { type: 'SetRecipe', building: s.colonies[0]!.buildings[0]!.id, recipe: 'recipe.ferrite-plates' });
    const v = view(s);
    expect(v.advice!.code).toBe('power-deficit');
    expect(v.advice!.text).toBe('Power deficit: 15 needed, 0 supplied: build a solar array (+20 power, 300 Cr).');
    expect(v.advice!.build).toEqual({ def: SOLAR, name: 'Solar array', socket: 1, costText: '300 Cr', blocked: null });
    // The recommendation is the Build row's own preview, and following it through the real command works.
    expect(v.buildOptions.find((o) => o.def === SOLAR)).toMatchObject({ costText: '300 Cr', blocked: null });
    const built = must(content, s, { type: 'Build', def: SOLAR, socket: v.advice!.build!.socket! });
    expect(view(built).advice?.code).not.toBe('power-deficit');

    // Too poor: the advice says so, exactly as the Build row and the command do.
    const poor = { ...s, credits: 100 };
    const pv = view(poor);
    expect(pv.advice!.build!.blocked).toBe('Needs 300 Cr');
    expect(pv.buildOptions.find((o) => o.def === SOLAR)!.blocked).toBe('Needs 300 Cr');
    expect(pv.advice!.text).toMatch(/needs 300 Cr\.$/);
    expect(applyCommand(content, poor, cmd({ type: 'Build', def: SOLAR, socket: 1 }))).toMatchObject({ ok: false, code: 'insufficient-credits' });

    // Every socket taken: no socket to offer.
    const others = site.sockets.slice(1).map((_, i) => ({ id: `building.instance.x${i}`, def: DEPOT, socket: i + 1, recipe: null, reserved: null, progress: 0, route: null, yard: null }));
    const packed: GameState = { ...s, colonies: [{ ...s.colonies[0]!, buildings: [...s.colonies[0]!.buildings, ...others] }] };
    const kv = view(packed);
    expect(kv.advice!.code).toBe('power-deficit');
    expect(kv.advice!.build).toMatchObject({ def: SOLAR, socket: null, blocked: 'No free socket' });
  });

  it('waiting for inputs: unload from the ship first, then a drone, then a drone bay', () => {
    // Ore aboard: unload it.
    let s = refineryBase();
    s = { ...s, cargo: { [FERRITE]: 25 } };
    let a = view(s).advice!;
    expect(a).toMatchObject({ code: 'missing-input', target: { kind: 'storage', resource: FERRITE } });
    expect(a.text).toBe('Refinery is out of ferrite ore: unload 25 ferrite ore from your ship.');

    // Nothing aboard and no bay: recommend the bay, previewed with the Build rule (it needs plates).
    a = view(refineryBase()).advice!;
    expect(a.code).toBe('missing-input');
    expect(a.target).toEqual({ kind: 'build', def: BAY });
    expect(a.build).toMatchObject({ def: BAY, socket: 2, blocked: 'Needs 6 ferrite plates in storage' });
    expect(a.text).toMatch(/build a drone bay .* for a mining drone — needs 6 ferrite plates in storage, or mine ferrite ore yourself/);

    // A bay with a free cradle: recommend buying a miner, with its real rate.
    s = bayBase();
    a = view(s).advice!;
    expect(a.target).toEqual({ kind: 'drone-offer', def: MINER });
    expect(a.text).toMatch(/buy a mining drone \(1,250 Cr, about [\d.]+ ferrite ore\/min\)/);

    // An idle miner: put it to work (and nothing is bought or assigned by asking).
    s = must(content, s, { type: 'BuyDrone', def: MINER });
    a = view(s).advice!;
    expect(a).toMatchObject({ code: 'missing-input', target: { kind: 'drone', id: 'drone.instance.1' } });
    expect(a.text).toBe('Refinery is out of ferrite ore: set Mining drone 1 to mine ferrite ore.');
    expect(s.colonies[0]!.drones[0]!.task).toBeNull();
  });

  it('a refinery fed by a fast enough miner is not a bottleneck between deliveries', () => {
    let s = must(content, bayBase(), { type: 'BuyDrone', def: MINER });
    s = must(content, s, { type: 'AssignDrone', drone: 'drone.instance.1', task: { kind: 'mine', resource: FERRITE } });
    const flow = colonyFlow(content, s);
    const minerRate = flow.drones[0]!.perMinute;
    expect(minerRate).toBeGreaterThan(20); // one miner out-cuts one refinery (masterplan §7)
    expect(flow.machines[0]).toMatchObject({ status: 'waiting-inputs', pace: 1, limitedBy: null });
    expect(view(s).advice).toBeNull();
  });

  it('storage full: recommends a storage depot on the next free socket', () => {
    let s = must(content, bayBase(), { type: 'BuyDrone', def: MINER });
    s = must(content, s, { type: 'AssignDrone', drone: 'drone.instance.1', task: { kind: 'mine', resource: FERRITE } });
    // Fill storage to the brim with plates: the refinery waits for ore, the miner comes home to no room.
    s = { ...s, colonies: [{ ...s.colonies[0]!, storage: { [PLATES]: 100 } }] };
    for (let i = 0; i < 120 * SECOND && s.colonies[0]!.drones[0]!.status !== 'waiting-storage'; i++) s = stepWorld(content, s, HOLD).state;
    expect(s.colonies[0]!.drones[0]!.status).toBe('waiting-storage');
    const v = view(s);
    expect(v.advice).toMatchObject({ code: 'storage-full', target: { kind: 'build', def: DEPOT } });
    expect(v.advice!.build).toEqual({ def: DEPOT, name: 'Storage depot', socket: 3, costText: '250 Cr', blocked: null });
    expect(v.advice!.text).toBe('Storage is full (100/100): build a storage depot (+200 storage, 250 Cr) or haul goods out.');
    expect(v.flow.storage).toMatch(/100\/100 used · full/);
    expect(colonyFlow(content, s).drones[0]!.perMinute).toBe(0);
    // Following the advice through the real Build command clears it.
    const fixed = steps(content, must(content, s, { type: 'Build', def: DEPOT, socket: 3 }), HOLD, 2);
    expect(view(fixed).advice?.code).not.toBe('storage-full');
    assertInvariants(content, fixed);
  });

  it('a miner with no rock left: suggests another ore it can reach', () => {
    let s = must(content, bayBase(10_000, { [FERRITE]: 80 }), { type: 'BuyDrone', def: MINER });
    s = { ...s, asteroids: s.asteroids.map((a) => (a.resource === FERRITE ? { ...a, remaining: 0 } : a)) };
    s = must(content, s, { type: 'AssignDrone', drone: 'drone.instance.1', task: { kind: 'mine', resource: FERRITE } });
    s = steps(content, s, HOLD, 2);
    expect(s.colonies[0]!.drones[0]!.status).toBe('no-rock');
    const a = view(s).advice!;
    expect(a).toMatchObject({ code: 'drone-no-rock', target: { kind: 'drone', id: 'drone.instance.1' }, build: null });
    expect(a.text).toMatch(/^Mining drone 1 has no ferrite ore rock left in the sector: set it to mine \w/);
    expect(colonyFlow(content, s).drones[0]!.perMinute).toBe(0);
  });

  it('an idle cargo drone: suggests selling what is stocked', () => {
    let s = must(content, bayBase(10_000, { [FERRITE]: 60, [PLATES]: 20 }), { type: 'BuyDrone', def: HAULER });
    s = must(content, s, { type: 'SetRecipe', building: s.colonies[0]!.buildings[0]!.id, recipe: 'recipe.ferrite-plates' });
    const a = view(s).advice!;
    expect(a).toMatchObject({ code: 'drone-no-job', target: { kind: 'drone', id: 'drone.instance.1' } });
    expect(a.text).toBe('Cargo drone 1 has no job: set it to sell ferrite ore.');
  });

  it('keeps the bottleneck string identical to the advice line', () => {
    for (const s of [claimed(), refineryBase(), bayBase()]) {
      const v = view(s);
      expect(v.bottleneck).toBe(v.advice?.text ?? null);
    }
  });
});

describe('flow forecast matches the ticks', () => {
  it('a running refinery: 20 ore out and 15 plates in over the next simulated minute', () => {
    const s = refineryBase(10_000, { [FERRITE]: 40 });
    const v = view(s);
    expect(v.flow.rows.find((r) => r.resource === FERRITE)).toMatchObject({ inPerMinute: 0, outPerMinute: 20, netPerMinute: -20, stored: 40, note: 'Runs out in about 2 min' });
    expect(v.flow.rows.find((r) => r.resource === PLATES)).toMatchObject({ inPerMinute: 15, outPerMinute: 0 });
    expect(v.flow.rows.find((r) => r.resource === PLATES)!.text).toBe('In +15/min from Refinery · net +15/min');
    expect(v.flow.rows.find((r) => r.resource === FERRITE)!.text).toBe('Out −20/min to Refinery · net −20/min');
    expect(v.flow.power).toBe('Power: 15 in use of 20 (5 spare)');
    const after = steps(content, s, HOLD, TICKS_PER_MINUTE);
    expect(40 - (after.colonies[0]!.storage[FERRITE] ?? 0)).toBe(20);
    expect(after.colonies[0]!.storage[PLATES]).toBe(15);
    // Net storage change: 5 batches turn 4 units into 3.
    expect(colonyFlow(content, s).storageNetPerMinute).toBeCloseTo(-5, 9);
  });

  it('a mining drone: deliveries come exactly one forecast round trip apart, and a minute brings the forecast within one load', () => {
    let s = must(content, bayBase(), { type: 'BuyDrone', def: MINER });
    s = must(content, s, { type: 'SetRecipe', building: s.colonies[0]!.buildings[0]!.id, recipe: null });
    s = { ...s, credits: 10_000 };
    s = must(content, s, { type: 'Build', def: DEPOT, socket: 3 });
    s = must(content, s, { type: 'AssignDrone', drone: 'drone.instance.1', task: { kind: 'mine', resource: FERRITE } });
    // A rock big enough for every trip in the window, so the drone never has to move on.
    const near = nearestRock(s, FERRITE, site.x, site.y)!;
    s = { ...s, asteroids: s.asteroids.map((a) => (a.id === near.id ? { ...a, remaining: 500, initialYield: 500 } : a)) };
    const def = content.drones.get(MINER)!;
    const rock = nearestRock(s, FERRITE, site.x, site.y)!;
    const cycle = minerCycleTicks(content, def, siteOf(content, s.colonies[0]!), rock)!;
    const forecast = colonyFlow(content, s).drones[0]!.perMinute;
    expect(forecast).toBeCloseTo((def.cargo * TICKS_PER_MINUTE) / cycle, 9);
    expect(view(s).flow.rows.find((r) => r.resource === FERRITE)!.text).toMatch(/^In \+[\d.]+\/min from mining drone · net \+/);

    const deliveries: number[] = [];
    let prev = 0;
    for (let t = 1; t <= 3 * TICKS_PER_MINUTE; t++) {
      s = stepWorld(content, s, HOLD).state;
      const now = s.colonies[0]!.storage[FERRITE] ?? 0;
      if (now > prev) deliveries.push(t);
      prev = now;
    }
    expect(deliveries.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < deliveries.length; i++) expect(deliveries[i]! - deliveries[i - 1]!).toBe(cycle);
    // Three simulated minutes against three forecast minutes: within one load.
    expect(Math.abs(prev - 3 * forecast)).toBeLessThanOrEqual(def.cargo);
  });

  it('a cargo drone: sales come exactly one forecast round trip apart, and a minute sells the forecast within one load', () => {
    let s = must(content, bayBase(10_000, { [PLATES]: 90 }), { type: 'BuyDrone', def: HAULER });
    s = must(content, s, { type: 'SetRecipe', building: s.colonies[0]!.buildings[0]!.id, recipe: null });
    s = must(content, s, { type: 'AssignDrone', drone: 'drone.instance.1', task: { kind: 'sell', resource: PLATES, station: dock.id } });
    const def = content.drones.get(HAULER)!;
    const cycle = haulerCycleTicks(def, siteOf(content, s.colonies[0]!), dock);
    const forecast = colonyFlow(content, s).drones[0]!.perMinute;
    expect(forecast).toBeCloseTo(Math.min(90, (def.cargo * TICKS_PER_MINUTE) / cycle), 9);
    const sales: number[] = [];
    let sold = 0;
    for (let t = 1; t <= TICKS_PER_MINUTE; t++) {
      const out = stepWorld(content, s, HOLD);
      s = out.state;
      for (const e of out.events as GameEvent[]) if (e.type === 'DroneSold') {
        sales.push(t);
        sold += e.units;
      }
    }
    for (let i = 1; i < sales.length; i++) expect(sales[i]! - sales[i - 1]!).toBe(cycle);
    expect(Math.abs(sold - forecast)).toBeLessThanOrEqual(def.cargo);
  });

  it('a miner feeding the refinery: in steady state the plates made per minute match the forecast within one batch', () => {
    let s = must(content, bayBase(), { type: 'BuyDrone', def: MINER });
    s = must(content, s, { type: 'AssignDrone', drone: 'drone.instance.1', task: { kind: 'mine', resource: FERRITE } });
    s = must(content, s, { type: 'Build', def: DEPOT, socket: 3 });
    s = steps(content, s, HOLD, TICKS_PER_MINUTE); // warm up: first loads in
    const forecast = colonyFlow(content, s).entries.filter((e) => e.resource === PLATES).reduce((n, e) => n + e.perMinute, 0);
    expect(forecast).toBeCloseTo(15, 9);
    const before = s.colonies[0]!.storage[PLATES] ?? 0;
    s = steps(content, s, HOLD, 3 * TICKS_PER_MINUTE);
    expect(Math.abs((s.colonies[0]!.storage[PLATES] ?? 0) - before - 3 * forecast)).toBeLessThanOrEqual(3);
    assertInvariants(content, s);
  });
});

describe('build blocker shared by the command and the previews', () => {
  it('rejects bad sockets, occupied sockets, then money, then materials', () => {
    const s = must(content, claimed(), { type: 'Build', def: REFINERY, socket: 0 });
    const colony = s.colonies[0]!;
    const refinery = content.buildings.get(REFINERY)!;
    const solar = content.buildings.get(SOLAR)!;
    for (const bad of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, site.sockets.length]) expect(buildBlocker(site, colony, 10_000, solar, bad)).toBe('bad-socket');
    expect(buildBlocker(site, colony, 10_000, solar, 0)).toBe('socket-occupied');
    expect(buildBlocker(site, colony, 299, solar, 1)).toBe('insufficient-credits');
    expect(buildBlocker(site, colony, 10_000, refinery, 1)).toBe('insufficient-materials');
    expect(buildBlocker(site, colony, 300, solar, 1)).toBeNull();
    for (const [socket, code] of [[-1, 'bad-socket'], [0, 'socket-occupied']] as const) {
      expect(applyCommand(content, s, cmd({ type: 'Build', def: SOLAR, socket }))).toMatchObject({ ok: false, code });
    }
  });
});
