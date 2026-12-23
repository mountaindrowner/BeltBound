import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { bandAt, bandOrigin, bandStatus, bandsIn, inLane, sweepTicks } from '../../src/domain/bands.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { escortCoverPermille, expeditionOf, launchBlocker, manifestLines, noteExpeditionEvents } from '../../src/domain/expeditions.ts';
import { lureBlocker } from '../../src/domain/lure.ts';
import { applyEffects, objectiveStatus } from '../../src/domain/missions.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { boardingBlocker } from '../../src/domain/boarding.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import type { EnemyState, GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { bossFight, pilot as ttkPilot, type Loadout } from '../../tools/balance/ttk.ts';
import { aimAtTarget, assertInvariants, cmd, must, openWorld, rawContent } from './helpers.ts';

/**
 * M4-15b, the mechanics chapter 5 needs (masterplan 5.1-5.3): moving hazard bands, expeditions with a pre-launch
 * manifest and a clock that starts only at launch, the great haul's books and checkpoints, contract escorts paid
 * into escrow, the Comet Maw (ice plates, a gulp, an inhale; fed by bands; decoyed by a lure). The Pale content in
 * content/expeditions.json is dormant until the Pale sectors exist, so these tests run a test-local band and
 * expedition in the Shale Belt and Dock Nine, and check the bundled Pale entries go live against stand-in sectors.
 */

const shipped = bundledContent();
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
const SECOND = 30;
const SHALE = 'sector.anchor.shale-belt';
const DOCK = 'sector.anchor.dock-nine';
const STATION = 'station.anchor.dock-nine';
const MAW = 'enemy.creature.comet-maw';
const EXP = 'expedition.test.haul';
const ICE = 'resource.water-ice';
const ORE = 'resource.ferrite-ore';

type Raw = RawContent & { expeditions: { bands: Record<string, unknown>[]; expeditions: Record<string, unknown>[] }; missions: { missions: unknown[] }; systems: { systems: { id: string; sectors: unknown[] }[] }; sectors: { sectors: Record<string, unknown>[] } };

/**
 * Sized for the Shale Belt as doubled in M6-WORLD-SCALE (5200 half wide; 2600 before): by the shipped bands' rule its
 * lane moved out to 1200 (600 before) and its cycle doubled to 120 s (60 before); width, speed and warning are kept. Its
 * lane widened 240 to 270 when the Dominion grew to a 113 radius (M7-SHIP-SCALE-CAPITAL; the rule needs 2 x 113 + 40).
 */
const testBand = {
  id: 'band.test.shale', name: 'Test band', kind: 'ice', system: 'system.anchor', sector: SHALE,
  heading: Math.PI / 2, width: 300, speed: 200, periodSeconds: 120, offsetSeconds: 0, warnSeconds: 6,
  damagePerSecond: 30, slowPermille: 500, lanes: [{ at: 1200, width: 270 }], description: 'A test band sweeping east.',
};

const testExpedition = {
  id: EXP, name: 'Test haul', system: 'system.anchor', sectors: [SHALE], launchFrom: [STATION],
  manifest: [
    { id: 'fuel', kind: 'cargo', resource: 'resource.fuel-cell', units: 1, required: true, text: 'A fuel cell' },
    { id: 'hold', kind: 'space', units: 20, required: true, text: 'Hold space' },
    { id: 'coolant', kind: 'cargo', resource: 'resource.coolant', units: 4, required: false, text: 'Coolant' },
    { id: 'escort', kind: 'escort', required: false, text: 'An escort' },
  ],
  coolant: { resource: 'resource.coolant', units: 1 },
  events: [{ atSeconds: 5, text: 'Five seconds out', effects: [{ type: 'flag', key: 'test.five-seconds' }] }],
  haul: {
    goods: [ICE, ORE], to: [STATION], units: 100, value: 1500,
    checkpoints: [{ units: 30, text: 'Thirty in', effects: [{ type: 'credits', amount: 7 }] }, { units: 60, text: 'Sixty in', effects: [] }],
  },
  escorts: [
    { id: 'escort.test.wing', name: 'Test wing', faction: 'faction.belt-union', sprite: 'hull.vela.needle', ships: 2, escrowPerShip: 500, hull: 120, shield: 40, dps: 10, range: 300, damageType: 'kinetic', coverPermille: 200, collisionRadius: 14, mount: { kind: 'turret', turnDegreesPerSecond: 120 }, description: 'Two test escorts.' },
    { id: 'escort.test.glass', name: 'Glass wing', faction: 'faction.belt-union', sprite: 'hull.vela.needle', ships: 2, escrowPerShip: 300, hull: 1, shield: 0, dps: 1, range: 100, damageType: 'kinetic', coverPermille: 100, collisionRadius: 14, mount: { kind: 'turret', turnDegreesPerSecond: 120 }, description: 'Fragile.' },
  ],
  description: 'A test expedition.',
};

const testMission = {
  id: 'mission.test.haul', chapter: 5, code: '5.8', title: 'Haul (test)', giver: 'Test', summary: 'Objectives reading the haul.', primary: false, start: 'auto',
  requires: { missions: [], flags: ['test.haul'] }, minutes: [1, 2],
  startEffects: [{ type: 'expedition', expedition: EXP, action: 'offer' }],
  stages: [
    { id: 'launch', text: 'Launch', objectives: [{ id: 'launched', kind: 'expedition', expedition: EXP, status: 'launched', text: 'Launch the haul' }] },
    { id: 'haul', text: 'Haul', objectives: [
      { id: 'cp1', kind: 'haul', expedition: EXP, checkpoint: 1, text: 'First checkpoint' },
      { id: 'escorted', kind: 'escort', expedition: EXP, outcome: 'settled', text: 'Pay an escort out', optional: true },
      { id: 'all', kind: 'haul', expedition: EXP, units: 100, value: 1500, text: 'Deliver 100 units or 1,500 Cr of goods' },
    ] },
  ],
  rewards: [{ type: 'credits', amount: 1 }], rewardText: '1 Cr',
};

function variant(edit: (raw: Raw) => void = () => {}): Content {
  const raw = rawContent() as Raw;
  raw.expeditions.bands.push(structuredClone(testBand));
  raw.expeditions.expeditions.push(structuredClone(testExpedition));
  raw.missions.missions.push(structuredClone(testMission));
  edit(raw);
  return loadContent(raw);
}
const content = variant();
/** The same, without the test band (for the expedition's own bookkeeping without burns). */
const calm = variant((raw) => {
  raw.expeditions.bands = raw.expeditions.bands.filter((b) => b['id'] !== 'band.test.shale');
});

function inShale(c: Content, x = -3000, y = 2700): GameState {
  let s = must(c, openWorld(createNewGame(c)), { type: 'SkipTutorial' });
  s = enterSector(c, s, SHALE, x, y, 0, []);
  s = { ...s, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(c, s);
  return { ...s, combat: { hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
}

/** Docked at Dock Nine, with the test haul offered (by its mission's start effect). */
function dockedWithHaul(c: Content, cargo: Record<string, number> = { 'resource.fuel-cell': 2 }): GameState {
  let s = must(c, openWorld(createNewGame(c)), { type: 'SkipTutorial' });
  s = { ...s, ship: { ...s.ship, x: 0, y: -40, vx: 0, vy: 0 }, cargo, credits: 10_000, flags: { ...s.flags, 'test.haul': true } };
  s = must(c, must(c, s, { type: 'Dock', station: STATION }), { type: 'SkipDocking' });
  expect(expeditionOf(s, EXP)?.status).toBe('offered');
  return s;
}

function run(c: Content, start: GameState, ticks: number, input: (s: GameState) => { thrust: { x: number; y: number }; brake: boolean } = () => HOLD): { state: GameState; events: GameEvent[] } {
  let s = start;
  const events: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    const out = stepWorld(c, s, input(s));
    s = out.state;
    events.push(...out.events);
  }
  return { state: s, events };
}

const roundTrip = (c: Content, s: GameState): GameState => {
  const d = decodeSave(encodeSave(s, 9, 1), c);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  return d.value.state;
};

// ---------------------------------------------------------------------------------------------------

describe('moving hazard bands', () => {
  const band = content.bands.get('band.test.shale')!;
  const sector = content.sectors.get(SHALE)!;

  it('run a fixed cycle of active time: incoming (the telegraph), sweeping edge to edge, idle; the same at every replay', () => {
    expect(bandStatus(band, sector, 0)).toMatchObject({ phase: 'incoming', seconds: 6, from: 'the west' });
    const sweep = sweepTicks(band, sector);
    expect(sweep).toBe(Math.ceil(((2 * 5200 + 300) / 200) * SECOND));
    const start = bandStatus(band, sector, 6 * SECOND);
    expect(start.phase).toBe('sweeping');
    expect(start.position).toBeCloseTo(-(5200 + 150));
    expect(bandStatus(band, sector, 6 * SECOND + 10 * SECOND).position).toBeCloseTo(-5350 + 2000);
    expect(bandStatus(band, sector, 6 * SECOND + sweep).phase).toBe('idle');
    expect(bandStatus(band, sector, 120 * SECOND)).toEqual(bandStatus(band, sector, 0));
    // Ticks before zero (never reached in play) still fold into the cycle instead of breaking it.
    expect(bandStatus(band, sector, -SECOND).phase).toBe('idle');
    expect(bandOrigin(0)).toBe('the south');
    expect(bandOrigin(Math.PI)).toBe('the north');
  });

  it('burn and slow a ship inside them, never one in a safe lane or docked; telegraph each pass once', () => {
    const at = 6 * SECOND + Math.round((5350 / 200) * SECOND);
    // The band's centre line reaches x = 0 at that tick; a ship at (0, 0) is inside, one at (0, 1200) is in the lane.
    expect(bandAt(content, SHALE, at, 0, 0)?.id).toBe(band.id);
    expect(inLane(band, 0, 1200)).toBe(true);
    expect(bandAt(content, SHALE, at, 0, 1200)).toBeNull();
    // Thirty ticks before that the leading edge has not reached the ship yet: it sweeps over a ship at rest.
    const s0 = { ...inShale(content, 0, 0), tick: at - 30 };
    const inside = run(content, s0, 60);
    expect(inside.events.filter((e) => e.type === 'BandEntered')).toHaveLength(1);
    expect(inside.state.combat.shield + inside.state.combat.hull).toBeLessThan(s0.combat.shield + s0.combat.hull);
    const lane = run(content, { ...s0, ship: { ...s0.ship, y: 1200 } }, 60);
    expect(lane.events.some((e) => e.type === 'BandEntered')).toBe(false);
    expect(lane.state.combat).toEqual({ ...s0.combat, lastHitTick: s0.combat.lastHitTick });
    // Slowed: full thrust east for a second covers less ground inside the band than outside it.
    const east = () => ({ thrust: { x: 1, y: 0 }, brake: false });
    const slowed = run(content, { ...s0, tick: at }, 30, east).state.ship.x - s0.ship.x;
    const free = run(calm, { ...s0, tick: at }, 30, east).state.ship.x - s0.ship.x;
    expect(slowed).toBeLessThan(free * 0.8);
    // The warning fires the tick a cycle's telegraph starts, and on arrival in a sector while one is incoming.
    const warned = run(content, { ...inShale(content), tick: 120 * SECOND - 1 }, 2).events.filter((e) => e.type === 'BandWarning');
    expect(warned).toEqual([{ type: 'BandWarning', band: band.id, seconds: 6, from: 'the west' }]);
    assertInvariants(content, inside.state);
  });

  it('are validated: a lane too narrow for the largest hull, a sweep longer than its period, an unknown sector in a built system, a lane outside the sector', () => {
    const bad = (patch: Record<string, unknown>): (() => Content) => () => variant((raw) => Object.assign(raw.expeditions.bands.find((b) => b['id'] === testBand.id)!, patch));
    expect(bad({ lanes: [{ at: 0, width: 100 }] })).toThrow(/too narrow for the largest hull/);
    expect(bad({ periodSeconds: 20 })).toThrow(/do not fit its 20 s period/);
    expect(bad({ sector: 'sector.anchor.nowhere' })).toThrow(/unknown sector\.anchor\.nowhere/);
    expect(bad({ sector: 'sector.cinder.slag-fields' })).toThrow(/is not in system\.anchor/);
    expect(bad({ lanes: [{ at: 5000, width: 270 }] })).toThrow(/lane lies outside/);
  });

  it('in the bundled content are Pale\'s and live now Pale is built; an entry for a system with no sectors yet is dormant (checked, not loaded)', () => {
    // Pale's four, and since M8-CAMPAIGN T6b the Heart Chamber's three arcs (tests/integration/chapter8.test.ts).
    expect([...shipped.bands.keys()].sort()).toEqual(['band.pale.approach-debris', 'band.pale.core-shards', 'band.pale.tail-ice-north', 'band.pale.tail-ice-west', 'band.terminus.heart-arcs', 'band.terminus.heart-arcs-b', 'band.terminus.heart-arcs-c']);
    expect(shipped.expeditions.get('expedition.great-haul')).toMatchObject({ haul: { units: 800, value: 36_000 } });
    expect(bandsIn(shipped, 'sector.pale.tail-field')).toHaveLength(2);
    // The Tail Field's crosswind band leaves the Sweep (y about -100) open as its lane.
    const crosswind = shipped.bands.get('band.pale.tail-ice-west')!;
    expect(inLane(crosswind, 0, -100)).toBe(true);
    expect(inLane(crosswind, 0, 400)).toBe(false);
    // Every system on the map has its sectors now (Nacre in M4-17a, Red Meridian in M8-WORLD-RED, Terminus in
    // M8-WORLD-TERMINUS), so the test adds an unbuilt one of its own: a band there is dormant, but still checked.
    const unbuilt = (raw: Raw): void => {
      const terminus = raw.systems.systems.find((x) => x.id === 'system.terminus')!;
      const copy: Record<string, unknown> = { ...structuredClone(terminus), id: 'system.test.unbuilt', name: 'Unbuilt', sectors: [] };
      delete copy['core'];
      raw.systems.systems.push(copy as { id: string; sectors: unknown[] });
    };
    expect([...shipped.systems.values()].every((x) => x.sectors.length > 0)).toBe(true);
    const dormant = variant((raw) => { unbuilt(raw); raw.expeditions.bands.push({ ...structuredClone(testBand), id: 'band.test.unbuilt', system: 'system.test.unbuilt', sector: 'sector.test.nowhere' }); });
    expect(dormant.systems.get('system.test.unbuilt')!.sectors).toEqual([]);
    expect(dormant.bands.has('band.test.unbuilt')).toBe(false);
    expect(() => variant((raw) => { unbuilt(raw); raw.expeditions.bands.push({ ...structuredClone(testBand), id: 'band.test.unbuilt', system: 'system.test.unbuilt', sector: 'sector.test.nowhere', lanes: [{ at: 0, width: 90 }] }); })).toThrow(/too narrow/);
  });
});

describe('expeditions: the manifest and the launch', () => {
  it('show a manifest line by line in words and refuse a launch until every required line is ticked; nothing runs before launch', () => {
    let s = dockedWithHaul(calm, {});
    const def = calm.expeditions.get(EXP)!;
    expect(manifestLines(calm, s, def).map((l) => [l.id, l.ok, l.detail])).toEqual([
      ['fuel', false, '0/1 fuel cell aboard'],
      ['hold', true, '50/20 hold free'],
      ['coolant', false, '0/4 coolant aboard'],
      ['escort', false, 'No escort hired'],
    ]);
    expect(applyCommand(calm, s, cmd({ type: 'LaunchExpedition', expedition: EXP }))).toMatchObject({ ok: false, code: 'cannot-launch', detail: 'Manifest: A fuel cell (0/1 fuel cell aboard)' });
    // Idle docked for a minute: no clock, no events, nothing consumed.
    const waited = run(calm, s, 60 * SECOND).state;
    expect(expeditionOf(waited, EXP)).toMatchObject({ status: 'offered', elapsed: 0, fired: 0, launchedTick: null });
    s = { ...s, cargo: { 'resource.fuel-cell': 1 } };
    expect(launchBlocker(calm, s, EXP)).toBeNull();
    const launch = cmd({ type: 'LaunchExpedition', expedition: EXP });
    const launched = applyCommand(calm, s, launch);
    if (!launched.ok) throw new Error(launched.detail);
    expect(launched.value.events).toContainEqual({ type: 'ExpeditionLaunched', expedition: EXP });
    // Replaying the command id changes nothing; launching again is refused.
    expect(applyCommand(calm, launched.value.state, launch)).toMatchObject({ ok: true, value: { duplicate: true } });
    expect(applyCommand(calm, launched.value.state, cmd({ type: 'LaunchExpedition', expedition: EXP }))).toMatchObject({ ok: false, detail: 'Already under way' });
    // The mission's first stage reads it at once.
    expect(launched.value.state.missions.active['mission.test.haul']?.stage).toBe(1);
  });

  it('refuse a launch undocked, at the wrong station, for an expedition not on offer, or with a malformed command', () => {
    const s = dockedWithHaul(calm);
    const away = { ...inShale(calm), expeditions: s.expeditions, cargo: s.cargo };
    expect(applyCommand(calm, away, cmd({ type: 'LaunchExpedition', expedition: EXP }))).toMatchObject({ ok: false, detail: 'Launch from a station: dock first' });
    expect(applyCommand(calm, s, cmd({ type: 'LaunchExpedition', expedition: 'expedition.none' }))).toMatchObject({ ok: false, detail: 'No such expedition is on offer' });
    expect(applyCommand(calm, s, { id: 'bad.1', type: 'LaunchExpedition', expedition: 7 } as never)).toMatchObject({ ok: false, code: 'bad-command' });
    const elsewhere = variant((raw) => {
      raw.expeditions.expeditions.find((x) => x['id'] === EXP)!['launchFrom'] = ['station.cinder.foundry-exchange'];
    });
    expect(applyCommand(elsewhere, dockedWithHaul(elsewhere), cmd({ type: 'LaunchExpedition', expedition: EXP }))).toMatchObject({ ok: false, detail: 'This expedition does not launch from here' });
  });

  it('count the clock only while launched, undocked, in its own sectors; timed events fire once; the clock survives a save', () => {
    let s = must(calm, dockedWithHaul(calm), { type: 'LaunchExpedition', expedition: EXP });
    s = run(calm, s, 10 * SECOND).state;
    expect(expeditionOf(s, EXP)!.elapsed).toBe(0);
    s = must(calm, must(calm, s, { type: 'Undock' }), { type: 'SkipDocking' });
    s = run(calm, s, 10 * SECOND).state;
    expect(expeditionOf(s, EXP)!.elapsed).toBe(0);
    s = enterSector(calm, s, SHALE, -1500, 1350, 0, []);
    const out = run(calm, s, 6 * SECOND);
    expect(expeditionOf(out.state, EXP)).toMatchObject({ elapsed: 6 * SECOND, fired: 1 });
    expect(out.events.filter((e) => e.type === 'ExpeditionEvent')).toEqual([{ type: 'ExpeditionEvent', expedition: EXP, index: 0, text: 'Five seconds out' }]);
    expect(out.state.flags['test.five-seconds']).toBe(true);
    const back = roundTrip(calm, out.state);
    expect(back.expeditions).toEqual(out.state.expeditions);
    expect(run(calm, back, 60 * SECOND).events.some((e) => e.type === 'ExpeditionEvent')).toBe(false);
  });

  it('vent an overheat with coolant aboard while out on it, and only then', () => {
    let s = must(calm, dockedWithHaul(calm, { 'resource.fuel-cell': 1, 'resource.coolant': 2 }), { type: 'LaunchExpedition', expedition: EXP });
    s = must(calm, must(calm, s, { type: 'Undock' }), { type: 'SkipDocking' });
    s = enterSector(calm, s, SHALE, -1500, 1350, 0, []);
    const hot = { ...s, systems: { ...s.systems, heat: 99_990, heatedTick: s.tick + 1 }, mining: s.mining };
    // Mining heat pushes it over; the coolant vent catches it on the same tick.
    const vented = run(calm, { ...hot, systems: { ...hot.systems, heat: 100_000 } }, 1);
    const plain = run(calm, { ...hot, expeditions: [], systems: { ...hot.systems, heat: 100_000 } }, 1);
    expect(plain.state.systems.overheatedTick).not.toBeNull();
    expect(vented.events).toContainEqual({ type: 'CoolantVented', expedition: EXP, units: 1 });
    expect(vented.state.systems.overheatedTick).toBeNull();
    expect(vented.state.cargo['resource.coolant']).toBe(1);
  });
});

describe('the great haul: books, checkpoints and completion', () => {
  /** Launched, in the Shale Belt. */
  const outThere = (): GameState => {
    let s = must(calm, dockedWithHaul(calm, { 'resource.fuel-cell': 1 }), { type: 'LaunchExpedition', expedition: EXP });
    s = must(calm, must(calm, s, { type: 'Undock' }), { type: 'SkipDocking' });
    return { ...s, cargo: {} };
  };
  /** Back at Dock Nine with goods aboard, docked. */
  const deliverHere = (s: GameState, cargo: Record<string, number>): GameState => must(calm, must(calm, { ...enterSector(calm, s, DOCK, 0, -40, 0, []), cargo }, { type: 'Dock', station: STATION }), { type: 'SkipDocking' });

  it('count goods sold at its stations after launch, by units and reference value, fire each checkpoint once and never go back', () => {
    let s = deliverHere(outThere(), { [ICE]: 25, [ORE]: 20 });
    const quote = s.markets[STATION]!.version;
    let r = applyCommand(calm, s, cmd({ type: 'Sell', resource: ICE, units: 25, quoteVersion: quote }));
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.events).toContainEqual({ type: 'HaulDelivered', expedition: EXP, resource: ICE, units: 25, value: 250 });
    s = r.value.state;
    expect(expeditionOf(s, EXP)!.haul).toMatchObject({ units: 25, value: 250, checkpoint: 0 });
    const credits = s.credits;
    r = applyCommand(calm, s, cmd({ type: 'Sell', resource: ORE, units: 20, quoteVersion: s.markets[STATION]!.version }));
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.events).toContainEqual({ type: 'HaulCheckpoint', expedition: EXP, checkpoint: 1, text: 'Thirty in' });
    s = r.value.state;
    // The checkpoint's own effect (+7 Cr) on top of the sale.
    const sale = r.value.events.find((e) => e.type === 'Sold')!;
    expect(s.credits).toBe(credits + (sale.type === 'Sold' ? sale.credits : 0) + 7);
    expect(objectiveStatus(calm, s, s.missions.active['mission.test.haul']!, calm.missions.get('mission.test.haul')!.stages[1]!.objectives[0]!).done).toBe(true);
    // Goods not on the list, or sold before launch, do not count.
    const other = applyCommand(calm, { ...s, cargo: { 'resource.silicate': 10 } }, cmd({ type: 'Sell', resource: 'resource.silicate', units: 10, quoteVersion: s.markets[STATION]!.version }));
    expect(other.ok && other.value.events.some((e) => e.type === 'HaulDelivered')).toBe(false);
    // A save mid-haul keeps the books exactly.
    expect(roundTrip(calm, s).expeditions).toEqual(s.expeditions);
  });

  it('net off goods bought back at a haul station, so buying and selling the same units adds nothing', () => {
    let s = deliverHere(outThere(), {});
    s = { ...s, credits: 50_000 };
    s = must(calm, s, { type: 'Buy', resource: ICE, units: 20, quoteVersion: s.markets[STATION]!.version });
    s = must(calm, s, { type: 'Sell', resource: ICE, units: 20, quoteVersion: s.markets[STATION]!.version });
    expect(expeditionOf(s, EXP)!.haul).toMatchObject({ units: 0, value: 0, bought: {} });
  });

  it('count automation too (a trade dock or a fleet ship selling at a haul station) and complete on units or on value', () => {
    let s = outThere();
    const events: GameEvent[] = [{ type: 'FleetSold', ship: 'ship.instance.2', station: STATION, site: null, resource: ICE, units: 40, credits: 300 }, { type: 'DockTraded', site: 'site.anchor.first-claim', building: 'building.instance.1', kind: 'sell', station: STATION, resource: ORE, units: 30, credits: 300 }];
    s = noteExpeditionEvents(calm, s, events);
    expect(expeditionOf(s, EXP)!.haul).toMatchObject({ units: 70, value: 400 + 360, checkpoint: 2 });
    // Value route: 1,500 Cr of reference value completes it before 100 units (rare goods count for more).
    const done: GameEvent[] = [];
    const v = noteExpeditionEvents(calm, s, [{ type: 'FleetSold', ship: 'ship.instance.2', station: STATION, site: null, resource: ORE, units: 62, credits: 600 }, ...done]);
    expect(expeditionOf(v, EXP)).toMatchObject({ status: 'complete', haul: { units: 132 } });
    const valueOnly = variant((raw) => {
      const x = raw.expeditions.expeditions.find((e) => e['id'] === EXP)! as { haul: { units: number; value: number } };
      x.haul.units = 10_000;
      x.haul.value = 900;
    });
    let t = must(valueOnly, dockedWithHaul(valueOnly), { type: 'LaunchExpedition', expedition: EXP });
    t = noteExpeditionEvents(valueOnly, t, [{ type: 'FleetSold', ship: 'ship.instance.2', station: STATION, site: null, resource: ORE, units: 75, credits: 600 }]);
    expect(expeditionOf(t, EXP)!.status).toBe('complete');
    // Complete is final: later deliveries change nothing.
    expect(noteExpeditionEvents(valueOnly, t, events)).toBe(t);
  });
});

describe('contract escorts with escrow', () => {
  const docked = (): GameState => must(calm, dockedWithHaul(calm, { 'resource.fuel-cell': 1 }), { type: 'LaunchExpedition', expedition: EXP });

  it('take the escrow at hire, refuse a second contract, a shortfall or the wrong place, and refund every credit on dismissal', () => {
    const s = docked();
    const hire = applyCommand(calm, s, cmd({ type: 'HireEscort', expedition: EXP, offer: 'escort.test.wing' }));
    if (!hire.ok) throw new Error(hire.detail);
    const h = hire.value.state;
    expect(h.credits).toBe(s.credits - 1000);
    expect(h.flags['escort.hired.mission']).toBeUndefined();
    expect(h.flags[`escort.hired.${EXP}`]).toBe(true);
    expect(expeditionOf(h, EXP)!.escort).toMatchObject({ offer: 'escort.test.wing', escrow: 1000, hired: 2, lost: 0 });
    expect(applyCommand(calm, h, cmd({ type: 'HireEscort', expedition: EXP, offer: 'escort.test.glass' }))).toMatchObject({ ok: false, detail: 'An escort contract is already running' });
    expect(applyCommand(calm, { ...s, credits: 999 }, cmd({ type: 'HireEscort', expedition: EXP, offer: 'escort.test.wing' }))).toMatchObject({ ok: false, detail: 'Needs 1,000 Cr for the escrow' });
    expect(applyCommand(calm, s, cmd({ type: 'HireEscort', expedition: EXP, offer: 'escort.none' }))).toMatchObject({ ok: false, detail: 'No such escort contract' });
    expect(applyCommand(calm, must(calm, must(calm, s, { type: 'Undock' }), { type: 'SkipDocking' }), cmd({ type: 'HireEscort', expedition: EXP, offer: 'escort.test.wing' }))).toMatchObject({ ok: false });
    const dismissed = must(calm, h, { type: 'DismissEscort', expedition: EXP });
    expect(dismissed.credits).toBe(s.credits);
    expect(expeditionOf(dismissed, EXP)!.escort).toBeNull();
    expect(applyCommand(calm, dismissed, cmd({ type: 'DismissEscort', expedition: EXP }))).toMatchObject({ ok: false, detail: 'No escort contract is running' });
  });

  it('fly in formation, take a share of hostile fire meant for you, and pay out the escrow on arrival after a delivery', () => {
    let s = must(calm, docked(), { type: 'HireEscort', expedition: EXP, offer: 'escort.test.wing' });
    s = must(calm, must(calm, s, { type: 'Undock' }), { type: 'SkipDocking' });
    s = enterSector(calm, s, SHALE, -1500, 1350, 0, []);
    s = run(calm, s, 2).state;
    const ships = expeditionOf(s, EXP)!.escort!.ships;
    expect(ships).toHaveLength(2);
    for (const sh of ships) expect(Math.hypot(sh.x - s.ship.x, sh.y - s.ship.y)).toBeLessThan(160);
    expect(escortCoverPermille(calm, s)).toBe(400);
    // A raider attacking: part of its fire lands on an escort instead; the escorts fire back.
    const raider = shipped.enemies.get('enemy.red-wake.skirmisher')!;
    const enemy: EnemyState = { id: 'enemy.instance.70', def: raider.id, x: s.ship.x + 150, y: s.ship.y, heading: 0, hull: raider.hull * 1000, shield: raider.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 25, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
    const fight = run(calm, { ...s, encounter: { ...s.encounter, enemy, nextEnemy: 71 } }, 3 * SECOND);
    expect(fight.events.some((e) => e.type === 'EscortCovered')).toBe(true);
    const hostile = fight.state.encounter.enemy;
    expect(hostile === null || hostile.hull + hostile.shield < raider.hull * 1000 + raider.shield * 1000).toBe(true);
    // Arrival: dock at a haul station and sell haul goods from the hold.
    let back: GameState = { ...enterSector(calm, { ...s, encounter: { ...s.encounter, enemy: null } }, DOCK, 0, -40, 0, []), cargo: { [ICE]: 10 } };
    back = must(calm, must(calm, back, { type: 'Dock', station: STATION }), { type: 'SkipDocking' });
    const before = back.credits;
    const sold = applyCommand(calm, back, cmd({ type: 'Sell', resource: ICE, units: 10, quoteVersion: back.markets[STATION]!.version }));
    if (!sold.ok) throw new Error(sold.detail);
    expect(sold.value.events).toContainEqual({ type: 'EscrowSettled', expedition: EXP, paid: 1000, refunded: 0, reason: 'delivered' });
    const sale = sold.value.events.find((e) => e.type === 'Sold')!;
    expect(sold.value.state.credits).toBe(before + (sale.type === 'Sold' ? sale.credits : 0));
    expect(sold.value.state.flags[`escort.settled.${EXP}`]).toBe(true);
    expect(expeditionOf(sold.value.state, EXP)!.escort).toBeNull();
  });

  it("refund a lost ship's share at once, and everything left when the wing is wiped out or you are towed: escrow is never lost unfairly", () => {
    // The glass wing (1 hull each) flies through the test band: both go down, both shares come back.
    let s = must(content, must(content, dockedWithHaul(content, { 'resource.fuel-cell': 1 }), { type: 'LaunchExpedition', expedition: EXP }), { type: 'HireEscort', expedition: EXP, offer: 'escort.test.glass' });
    const paid = s.credits;
    s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
    const at = 6 * SECOND + Math.round((5350 / 200) * SECOND);
    s = { ...enterSector(content, s, SHALE, 0, -600, Math.PI / 2, []), tick: at - 5 };
    const out = run(content, s, 2 * SECOND);
    const lost = out.events.filter((e) => e.type === 'EscortLost');
    expect(lost.map((e) => (e.type === 'EscortLost' ? e.refund : 0))).toEqual([300, 300]);
    expect(out.events).toContainEqual({ type: 'EscrowSettled', expedition: EXP, paid: 0, refunded: 0, reason: 'wiped-out' });
    expect(out.state.credits).toBe(paid + 600);
    // Towed home mid-trip: the whole escrow comes back.
    let t = must(calm, must(calm, dockedWithHaul(calm, { 'resource.fuel-cell': 1 }), { type: 'LaunchExpedition', expedition: EXP }), { type: 'HireEscort', expedition: EXP, offer: 'escort.test.wing' });
    const towedFrom = t.credits;
    t = noteExpeditionEvents(calm, t, [{ type: 'ShipDisabled', station: STATION, fee: 0, lost: {} }]);
    expect(t.credits).toBe(towedFrom + 1000);
    expect(expeditionOf(t, EXP)!.escort).toBeNull();
    // Recalled (the expedition stood down): refunded too, and the haul books are kept.
    let r = must(calm, must(calm, dockedWithHaul(calm, { 'resource.fuel-cell': 1 }), { type: 'LaunchExpedition', expedition: EXP }), { type: 'HireEscort', expedition: EXP, offer: 'escort.test.wing' });
    const ev: GameEvent[] = [];
    const held = r.credits;
    r = applyEffects(calm, r, [{ type: 'expedition', expedition: EXP, action: 'stop' }], ev);
    expect(r.credits).toBe(held + 1000);
    expect(expeditionOf(r, EXP)!.status).toBe('offered');
    expect(roundTrip(calm, r).expeditions).toEqual(r.expeditions);
  });

  it('survive a save with the escort flying, and refuse a save whose escrow does not add up', () => {
    let s = must(calm, must(calm, dockedWithHaul(calm, { 'resource.fuel-cell': 1 }), { type: 'LaunchExpedition', expedition: EXP }), { type: 'HireEscort', expedition: EXP, offer: 'escort.test.wing' });
    s = run(calm, must(calm, must(calm, s, { type: 'Undock' }), { type: 'SkipDocking' }), 10).state;
    expect(roundTrip(calm, s)).toEqual(s);
    const e = expeditionOf(s, EXP)!;
    const bad = { ...s, expeditions: [{ ...e, escort: { ...e.escort!, escrow: 5000 } }] };
    expect(decodeSave(encodeSave(bad, 3, 1), calm)).toMatchObject({ ok: false, detail: 'an escort holds more escrow than its ships are owed' });
  });
});

describe('the Comet Maw', () => {
  const maw = shipped.enemies.get(MAW)!;
  const POST = { id: 'encounter.test-maw', enemy: MAW, sector: SHALE, x: -2400, y: 600, radius: 600, hullPermille: 1000 } as const;
  const armed = (c: Content, cargo: Record<string, number> = {}): GameState => applyEffects(c, { ...inShale(c, -2900, 600), cargo }, [{ type: 'encounter', ...POST }], []);
  const engaged = (c: Content, patch: Partial<EnemyState> = {}): GameState => {
    const s = armed(c);
    const enemy: EnemyState = { id: 'enemy.instance.80', def: MAW, x: s.ship.x + 110, y: s.ship.y, heading: 0, hull: maw.hull * 1000, shield: 0, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: POST.id, ...ENEMY_EXTRAS, ...patch };
    return { ...s, target: enemy.id, encounter: { ...s.encounter, enemy, nextEnemy: 81 } };
  };

  it('is a creature boss with three distinct telegraphs and a subsystem mechanic (ice plates)', () => {
    expect(maw.creature).toBe(true);
    expect(maw.boss!.phases.map((p) => p.telegraph)).toEqual(['Spitting ice: open the range or brace', 'MAW GAPING: get off its line now', 'INHALING: get beyond 170 now']);
    expect(maw.boss!.phases[0]!.plates).toMatchObject({ feedsOnBands: true, shed: { resource: 'resource.comet-specimen' } });
    expect(maw.boss!.phases[1]!.ram).not.toBeNull();
    expect(boardingBlocker(shipped, engaged(shipped, { hull: 1000 }))).toBe('creature');
  });

  it('takes little hull damage through whole plates; kinetic fire cracks them fastest; shattered, they shed specimens into the hold', () => {
    // The starter Kestrel's autocannon (kinetic).
    const firing = must(shipped, engaged(shipped), { type: 'SetFiring', firing: true });
    // The Maw sits abeam: the pilot turns the nose onto it (turning is fully manual, M6-COMBAT-01b).
    const r = run(shipped, firing, 4 * SECOND, aimAtTarget);
    const e = r.state.encounter.enemy!;
    expect(e.generator).toBeGreaterThan(0);
    // Through whole plates only a sliver reaches the hull.
    expect(maw.hull * 1000 - e.hull).toBeLessThan(e.generator / 4);
    // Shatter them: the meter at strength, one more hit (M6-COMBAT-01: the pilot turns the Kestrel's fixed gun onto it,
    // then one autocannon cycle; a second is enough, and another for the shot to get there, M7-COMBAT-PROJECTILES).
    const nearly = engaged(shipped, { generator: maw.boss!.phases[0]!.plates!.strength * 1000 - 1 });
    const broke = run(shipped, must(shipped, nearly, { type: 'SetFiring', firing: true }), 60, aimAtTarget);
    const event = broke.events.find((x) => x.type === 'PlatesBroken');
    expect(event).toMatchObject({ type: 'PlatesBroken', shed: 'resource.comet-specimen', units: 4 });
    expect(broke.state.cargo['resource.comet-specimen']).toBe(4);
    expect(broke.state.encounter.enemy!.generatorDownUntilTick).toBeGreaterThan(broke.state.tick);
  });

  it('survives a save mid-fight with its plates half cracked, and in its last phase with them shattered', () => {
    const cracked = engaged(shipped, { generator: 140_000 });
    expect(roundTrip(shipped, cracked)).toEqual(cracked);
    const late = engaged(shipped, { phase: 2, hull: 3_000_000, generatorDownUntilTick: 200 });
    expect(roundTrip(shipped, { ...late, tick: 100, encounter: { ...late.encounter, scripted: late.encounter.scripted.map((e) => ({ ...e, phase: 2 })) } }).encounter.enemy!.phase).toBe(2);
    // A meter past the plates' strength is refused.
    const bad = engaged(shipped, { generator: maw.boss!.phases[0]!.plates!.strength * 1000 });
    expect(decodeSave(encodeSave(bad, 2, 1), shipped)).toMatchObject({ ok: false, detail: 'an arcwall generator meter past its strength' });
  });

  it('regrows its plates when a hazard band washes over it (the environmental mechanic)', () => {
    const at = 6 * SECOND + Math.round(((5350 - 2400 + 1000) / 200) * SECOND);
    const s = { ...engaged(content, { generator: 120_000, generatorDownUntilTick: 0 }), tick: 0 };
    // Put the Maw on the band's line at that tick: x where the band's centre is.
    const st = bandStatus(content.bands.get('band.test.shale')!, content.sectors.get(SHALE)!, at);
    const fed = run(content, { ...s, tick: at - 1, encounter: { ...s.encounter, enemy: { ...s.encounter.enemy!, x: st.position, y: -200 } }, ship: { ...s.ship, x: st.position - 400, y: -200 } }, 1);
    expect(fed.events.some((e) => e.type === 'PlatesRegrown')).toBe(true);
    expect(fed.state.encounter.enemy!.generator).toBe(0);
  });

  it('can be decoyed instead of fought: a lure of volatile ice, near enough, ends it `decoyed`; never by a lure it does not take', () => {
    const far = armed(shipped, { 'resource.volatile-ice': 40 });
    expect(lureBlocker(shipped, far, POST.id)).toMatchObject({ code: 'out-of-range' });
    const near = { ...far, ship: { ...far.ship, x: POST.x - 300, y: POST.y } };
    expect(lureBlocker(shipped, { ...near, cargo: { 'resource.volatile-ice': 10 } }, POST.id)).toMatchObject({ code: 'no-cargo', text: 'Needs 30 volatile ice in the hold to release (10/30)' });
    expect(applyCommand(shipped, near, cmd({ type: 'ReleaseLure', encounter: 'encounter.none' }))).toMatchObject({ ok: false, code: 'cannot-lure' });
    const r = applyCommand(shipped, near, cmd({ type: 'ReleaseLure', encounter: POST.id }));
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.events).toContainEqual({ type: 'EncounterResolved', encounter: POST.id, outcome: 'decoyed' });
    expect(r.value.state.cargo['resource.volatile-ice']).toBe(10);
    expect(r.value.state.flags[`decoyed.${POST.id}`]).toBe(true);
    expect(r.value.state.flags[`won.${POST.id}`]).toBeUndefined();
    expect(r.value.state.encounter.scripted).toEqual([]);
    // Mid-fight too, in any phase: the engaged Maw leaves.
    const fighting = { ...engaged(shipped, { phase: 2 }), cargo: { 'resource.volatile-ice': 30 } };
    const mid = applyCommand(shipped, fighting, cmd({ type: 'ReleaseLure', encounter: POST.id }));
    expect(mid.ok && mid.value.state.encounter.enemy).toBeNull();
    // An ordinary boss takes no lure.
    const breaker = applyEffects(shipped, { ...inShale(shipped, -2700, 600), cargo: { 'resource.volatile-ice': 30 } }, [{ type: 'encounter', ...POST, id: 'encounter.test-breaker', enemy: 'enemy.red-wake.breaker' }], []);
    expect(lureBlocker(shipped, breaker, 'encounter.test-breaker')).toMatchObject({ code: 'no-lure' });
  });

  it("killing it changes nobody's standing, and the fight takes 5-8 minutes with a chapter 5 fit (measured like the TTK harness)", () => {
    // M6-HARDPOINTS-01: the chapter 5 fit on a Jackal with its extra spot opened (owner: the Jackal is upgraded for a
    // fee, M6-HARDPOINTS-02), the ion there (its old third mount). As tools/balance/ttk.ts flies it.
    const fit: Loadout = { id: 'ch5 Jackal AC+RAIL+spot ION sink+shield+armour', chapter: 5, hull: 'hull.ragline.jackal', fit: { 'weapon-1': 'module.weapon.autocannon-mk1', 'weapon-2': 'module.weapon.railgun-mk1', 'extra-1': 'module.weapon.ion-cannon-mk1', 'utility-1': 'module.defence.thermal-sink', 'utility-2': 'module.defence.shield-booster', 'utility-3': 'module.defence.armour-tile' }, extraSpots: ['extra-1'] };
    const p = ttkPilot(shipped, fit)!; // opens extra-1 with the real OpenExtraSpot command at Dock Nine
    expect(p.openedSpots).toEqual(['extra-1']);
    const before = { ...p.reputation };
    const r = bossFight(shipped, p, MAW);
    expect(r.minutes).not.toBeNull();
    expect(r.minutes!).toBeGreaterThanOrEqual(5);
    expect(r.minutes!).toBeLessThanOrEqual(8);
    expect(r.phases).toBe(2);
    expect(before).toEqual(p.reputation);
  });
});

describe('content validation of the new hooks', () => {
  it('refuses a creature that takes terms, a lure on a ship, two mechanics in one phase, a manifest that requires escorts, an unknown expedition', () => {
    const bad = (edit: (raw: Raw) => void): (() => Content) => () => variant(edit);
    const mawOf = (raw: Raw): Record<string, unknown> => (raw.enemies as { enemies: Record<string, unknown>[] }).enemies.find((e) => e['id'] === MAW)!;
    expect(bad((raw) => (mawOf(raw)['surrender'] = { credits: 10 }))).toThrow(/a creature takes no terms/);
    expect(bad((raw) => ((raw.enemies as { enemies: Record<string, unknown>[] }).enemies.find((e) => e['id'] === 'enemy.red-wake.breaker')!['lure'] = { resource: 'resource.volatile-ice', units: 5, range: 300, text: 'x' }))).toThrow(/only a creature follows a lure/);
    expect(bad((raw) => (((mawOf(raw)['boss'] as { phases: Record<string, unknown>[] }).phases[1]!['plates'] = { strength: 10, downSeconds: 5 })))).toThrow(/one mechanic per phase/);
    expect(bad((raw) => ((raw.expeditions.expeditions.find((x) => x['id'] === EXP)!['manifest'] as Record<string, unknown>[])[3]!['required'] = true))).toThrow(/escorts are a choice/);
    expect(bad((raw) => ((raw.missions.missions.find((m) => (m as { id: string }).id === 'mission.test.haul') as { startEffects: unknown[] }).startEffects = [{ type: 'expedition', expedition: 'expedition.none', action: 'offer' }]))).toThrow(/names unknown expedition\.none/);
    expect(bad((raw) => ((raw.missions.missions.find((m) => (m as { id: string }).id === 'mission.test.haul') as { stages: { objectives: Record<string, unknown>[] }[] }).stages[1]!.objectives[0]!['checkpoint'] = 5))).toThrow(/has 2 checkpoints/);
  });

  it('keeps every command, effect and objective deterministic: the same commands and ticks give the same state', () => {
    const play = (): GameState => {
      let s = must(content, dockedWithHaul(content, { 'resource.fuel-cell': 1 }), { type: 'LaunchExpedition', expedition: EXP }, );
      s = must(content, s, { type: 'HireEscort', expedition: EXP, offer: 'escort.test.wing' });
      s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
      s = enterSector(content, s, SHALE, -1500, 0, Math.PI / 2, []);
      return run(content, s, 90 * SECOND, () => ({ thrust: { x: 1, y: 0.2 }, brake: false })).state;
    };
    const a = play();
    const b = play();
    expect({ ...a, processedCommands: [] }).toEqual({ ...b, processedCommands: [] });
    assertInvariants(content, a);
  });
});
