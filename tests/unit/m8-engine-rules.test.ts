import { describe, expect, it } from 'vitest';
import { selectTarget } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { bandAt, bandsIn, bandStatus } from '../../src/domain/bands.ts';
import { SIM_HZ } from '../../src/domain/clock.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Content, SectorDef } from '../../src/domain/content-types.ts';
import { commandPoints } from '../../src/domain/fleet.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { entriesFor, entryFor, scheduledTick } from '../../src/domain/random-encounters.ts';
import type { BuildingState, ColonyState, GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { enterSector, laneFuel, travelPerkStands } from '../../src/domain/world.ts';
import { cmd, must, openWorld, rawContent } from '../integration/helpers.ts';

/**
 * M8-ENGINE, the smaller engine pieces chapters 7 and 8 need (docs/design/campaign-ch7-8-2026-12.md §5.1): the energy
 * arc band kind and `quietWith`; random encounter kinds `machine` and `checkpoint` and `requires`; contract template
 * `requires`; building `commandPoints` and `travelPerk`. Test-local content throughout (none of it is shipped yet).
 */

const shipped = bundledContent();
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
const SECOND = SIM_HZ;
const SHALE = 'sector.anchor.shale-belt';
const QUIET = 'test.arc-quiet';

type Raw = RawContent & {
  expeditions: { bands: Record<string, unknown>[] };
  randomEncounters: { encounters: Record<string, unknown>[] };
  buildings: { buildings: Record<string, unknown>[] };
  contracts: { templates: Record<string, unknown>[] };
  sectors: { sectors: { id: string; stations: { id: string; contracts: { templates: string[] } | null }[] }[] };
};

function variant(edit: (raw: Raw) => void): Content {
  const raw = rawContent() as Raw;
  edit(raw);
  return loadContent(raw);
}
function refused(edit: (raw: Raw) => void): string {
  try {
    variant(edit);
  } catch (e) {
    return String(e);
  }
  return 'loaded';
}

// ---------------------------------------------------------------------------------------------------

/** Sweeps the Shale Belt east as chapter 5's test band does, as an energy arc, quiet once `test.arc-quiet` is set. */
const arc = {
  id: 'band.test.arc', name: 'Test arc', kind: 'arc', system: 'system.anchor', sector: SHALE,
  heading: Math.PI / 2, width: 300, speed: 200, periodSeconds: 120, offsetSeconds: 0, warnSeconds: 6,
  damagePerSecond: 30, slowPermille: 500, lanes: [{ at: 1200, width: 270 }], quietWith: QUIET, description: 'A test arc.',
};
const withArc = (patch: Record<string, unknown> = {}) => (raw: Raw): void => { raw.expeditions.bands.push({ ...structuredClone(arc), ...patch }); };

describe('band kind arc and quietWith', () => {
  const content = variant(withArc());
  const band = content.bands.get(arc.id)!;
  const sector = content.sectors.get(SHALE)!;

  it('loads an arc band with the same geometry rules as ice and debris; quietWith defaults to null', () => {
    expect(band.kind).toBe('arc');
    expect(band.quietWith).toBe(QUIET);
    // Shipped: only the Heart Chamber's three arcs (M8-CAMPAIGN T6b) go quiet, with the seal ending.
    expect([...shipped.bands.values()].filter((b) => b.quietWith !== null).map((b) => [b.id, b.kind, b.quietWith])).toEqual(['', '-b', '-c'].map((x) => [`band.terminus.heart-arcs${x}`, 'arc', 'ending.seal']));
    expect(refused(withArc({ kind: 'plasma' }))).not.toBe('loaded');
    expect(refused(withArc({ quietWith: 'Not A Flag' }))).not.toBe('loaded');
  });

  it('is refused when a lane is too narrow for the largest hull, or its warning and sweep do not fit its period', () => {
    expect(refused(withArc({ lanes: [{ at: 1200, width: 200 }] }))).toMatch(/band\.test\.arc: a lane 200 wide is too narrow for the largest hull \(needs \d+\)/);
    // The Shale Belt is 10,400 across: at 200 a second the sweep takes 53.5 s, plus a 6 s warning.
    expect(refused(withArc({ periodSeconds: 59 }))).toMatch(/band\.test\.arc: its warning and sweep \(60 s\) do not fit its 59 s period/);
    expect(refused(withArc({ periodSeconds: 60 }))).toBe('loaded');
    expect(refused(withArc({ lanes: [{ at: 5200, width: 270 }] }))).toMatch(/band\.test\.arc: a lane lies outside/);
  });

  it('sweeps and burns like any band, and is quiet (no warning, no sweep, no burn, no slow) while its quietWith flag is set', () => {
    const at = 6 * SECOND + Math.round((5350 / 200) * SECOND);
    expect(bandStatus(band, sector, at).phase).toBe('sweeping');
    let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    s = enterSector(content, s, SHALE, 0, -600, 0, []);
    s = { ...s, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null }, tick: at - 40 };
    const stats = shipStats(content, s);
    s = { ...s, combat: { hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
    const run = (from: GameState, n: number): { state: GameState; events: GameEvent[] } => {
      let x = from;
      const events: GameEvent[] = [];
      for (let i = 0; i < n; i++) {
        const out = stepWorld(content, x, HOLD);
        x = out.state;
        events.push(...out.events);
      }
      return { state: x, events };
    };
    const loud = run(s, 3 * SECOND);
    expect(loud.events).toContainEqual({ type: 'BandEntered', band: arc.id });
    expect(loud.state.combat.hull + loud.state.combat.shield).toBeLessThan(s.combat.hull + s.combat.shield);
    const quietState: GameState = { ...s, flags: { ...s.flags, [QUIET]: true } };
    expect(bandsIn(content, SHALE, quietState.flags)).toEqual([]);
    expect(bandsIn(content, SHALE, s.flags).map((b) => b.id)).toEqual([arc.id]);
    expect(bandAt(content, SHALE, at, 0, -600, quietState.flags)).toBeNull();
    expect(bandAt(content, SHALE, at, 0, -600, s.flags)?.id).toBe(arc.id);
    const quiet = run(quietState, 3 * SECOND);
    expect(quiet.events.some((e) => e.type === 'BandEntered' || e.type === 'BandWarning' || e.type === 'BandCleared')).toBe(false);
    expect(quiet.state.combat).toEqual(quietState.combat);
    // From the start of a cycle, quiet: no warning either.
    const fromStart = run({ ...quietState, tick: 120 * SECOND - 1 }, 3);
    expect(fromStart.events.some((e) => e.type === 'BandWarning')).toBe(false);
    expect(run({ ...s, tick: 120 * SECOND - 1 }, 3).events.some((e) => e.type === 'BandWarning')).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------------

const MACHINE = 'encounter.random.test-machines';
const CHECKPOINT = 'encounter.random.test-checkpoint';
const machine = {
  id: MACHINE, kind: 'machine', weight: 100, systems: ['system.anchor'], frontierOnly: false, requires: 'test.machines-awake',
  lineups: [{ minTier: 1, enemies: ['enemy.meridian.beacon'], reward: 0 }],
  announce: 'PIP: Something old is waking.', done: 'PIP: Quiet again.',
};
const checkpoint = {
  id: CHECKPOINT, kind: 'checkpoint', weight: 100, systems: ['system.anchor'], frontierOnly: false, requires: 'test.checkpoints',
  announce: 'PIP: Coalition checkpoint. They want our transponder. They have it.', done: null,
};
const withEncounters = (...entries: Record<string, unknown>[]) => (raw: Raw): void => { raw.randomEncounters.encounters.push(...entries.map((e) => structuredClone(e))); };

describe('random encounters: requires, machine and checkpoint', () => {
  const content = variant(withEncounters(machine, checkpoint));
  const shale = content.sectors.get(SHALE)!;

  function pilotAt(flags: Record<string, true>, tick = 0): GameState {
    let s = must(content, createNewGame(content), { type: 'SkipTutorial' });
    s = enterSector(content, s, SHALE, -3000, 2700, 0, []);
    return { ...s, tick, flags: { ...s.flags, ...flags }, asteroids: [], ship: { x: -3000, y: 2700, vx: 0, vy: 0, heading: 0, throttle: 0, spin: 0 }, encounter: { ...s.encounter, nextSpawnTick: tick + 10 * 3600 * SIM_HZ } };
  }
  function windowWith(state: GameState, sector: SectorDef, id: string): { k: number; at: number } {
    for (let k = 1; k < 2000; k++) {
      const at = scheduledTick(content, state, k);
      if (at !== null && entryFor(content, state, k, sector)?.id === id) return { k, at };
    }
    throw new Error(`no ${id} window`);
  }

  it('an entry that requires a flag is never rolled until the flag is set; the shipped table holds one, the licence checkpoint', () => {
    // Shipped (M8-CAMPAIGN T6b): only the Coalition checkpoint waits on a flag, the licence ending.
    expect([...shipped.randomEncounters.encounters.values()].filter((e) => e.requires !== null).map((e) => [e.id, e.requires])).toEqual([['encounter.random.coalition-checkpoint', 'ending.license']]);
    const plain = pilotAt({});
    expect(entriesFor(content, shale, plain).map((e) => e.id)).not.toContain(MACHINE);
    for (let k = 1; k < 400; k++) expect([MACHINE, CHECKPOINT]).not.toContain(entryFor(content, plain, k, shale)?.id);
    // Without the flags, the picks are exactly the shipped table's.
    for (let k = 1; k < 400; k++) expect(entryFor(content, plain, k, shale)?.id).toBe(entryFor(shipped, plain, k, shale)?.id);
    const awake = pilotAt({ 'test.machines-awake': true });
    expect(entriesFor(content, shale, awake).map((e) => e.id)).toContain(MACHINE);
    expect(entriesFor(content, shale, awake).map((e) => e.id)).not.toContain(CHECKPOINT);
  });

  it('a machine encounter sends old Meridian constructs, and clearing them may pay nothing', () => {
    const awake = pilotAt({ 'test.machines-awake': true });
    const { at } = windowWith(awake, shale, MACHINE);
    const s0 = { ...awake, tick: at - 1, encounter: { ...awake.encounter, nextSpawnTick: at + 10 * 3600 * SIM_HZ } };
    const out = stepWorld(content, s0, HOLD);
    expect(out.events).toContainEqual(expect.objectContaining({ type: 'RandomEncounter', encounter: MACHINE, kind: 'machine' }));
    const lead = out.state.encounter.enemy;
    expect(lead).not.toBeNull();
    expect(content.enemies.get(lead!.def)!.construct).toBe(true);
  });

  it('a checkpoint only hails: an event at the ship, nobody hostile, nothing else changed', () => {
    const flagged = pilotAt({ 'test.checkpoints': true });
    const { at } = windowWith(flagged, shale, CHECKPOINT);
    const s0 = { ...flagged, tick: at - 1, encounter: { ...flagged.encounter, nextSpawnTick: at + 10 * 3600 * SIM_HZ } };
    const out = stepWorld(content, s0, HOLD);
    expect(out.events).toContainEqual({ type: 'RandomEncounter', encounter: CHECKPOINT, kind: 'checkpoint', tier: expect.any(Number), x: Math.round(out.state.ship.x), y: Math.round(out.state.ship.y) });
    expect(out.state.encounter.enemy).toBeNull();
    expect(out.state.encounter.wing).toEqual([]);
    expect(out.state.credits).toBe(s0.credits);
    // Docked, it says nothing.
    const docked = stepWorld(content, { ...s0, dockedAt: 'station.anchor.dock-nine' }, HOLD);
    expect(docked.events.some((e) => e.type === 'RandomEncounter')).toBe(false);
  });

  it('refuses a machine lineup with an ordinary ship, raiders with a construct, a checkpoint with lineups, a find or a done line, and a bad requires', () => {
    expect(refused(withEncounters({ ...machine, lineups: [{ minTier: 1, enemies: ['enemy.scavenger.gnat'], reward: 0 }] }))).toMatch(/is not a construct; a machine encounter sends only old machines/);
    expect(refused(withEncounters({ ...machine, kind: 'raiders', lineups: [{ minTier: 1, enemies: ['enemy.meridian.beacon'], reward: 50 }] }))).toMatch(/is a boss, a patrol or a construct/);
    expect(refused(withEncounters({ ...checkpoint, lineups: machine.lineups }))).toMatch(/a checkpoint sends nobody hostile/);
    expect(refused(withEncounters({ ...checkpoint, find: { credits: 10, fieldUnits: 0 } }))).toMatch(/only salvage has a find/);
    expect(refused(withEncounters({ ...checkpoint, done: 'PIP: Done.' }))).toMatch(/a checkpoint has nothing to clear or take/);
    expect(refused(withEncounters({ ...machine, requires: 'Bad Flag!' }))).not.toBe('loaded');
    expect(refused(withEncounters({ ...machine, kind: 'ambush' }))).not.toBe('loaded');
  });

  it('an entry with requires does not count toward a system having something that can happen', () => {
    // Nacre has only its creature and salvage entries: make both wait for a flag and Nacre is uncovered.
    expect(refused((raw) => {
      for (const e of raw.randomEncounters.encounters) {
        const systems = e['systems'] as string[];
        if (!systems.includes('system.nacre')) continue;
        if (systems.length === 1) e['requires'] = 'test.nacre-later';
        else e['systems'] = systems.filter((x) => x !== 'system.nacre');
      }
      raw.randomEncounters.encounters.push({ ...structuredClone(checkpoint), id: 'encounter.random.test-nacre', systems: ['system.nacre'] });
    })).toMatch(/a sector of system\.nacre has no entry that can happen there/);
  });
});

// ---------------------------------------------------------------------------------------------------

describe('contract template requires', () => {
  const TEMPLATE = 'contract.test.locked';
  const STATION = 'station.anchor.dock-nine';
  const content = variant((raw) => {
    const base = raw.contracts.templates.find((t) => t['kind'] === 'deliver')!;
    raw.contracts.templates.push({ ...structuredClone(base), id: TEMPLATE, requires: 'test.charter' });
    for (const sec of raw.sectors.sectors) for (const st of sec.stations) if (st.id === STATION) st.contracts!.templates = [TEMPLATE];
  });

  it('a template that requires a flag makes no offers until it is set; shipped ones: the two Red Meridian boards and the two seal-ending surveys', () => {
    // M8-CAMPAIGN-CH7: the Charter Ring's and the Den's boards open with the chapter 7 vote (`meridian.charter`).
    // M8-CAMPAIGN T6b: Gatewatch's research and Farwatch's Heart survey, after the seal ending.
    expect([...shipped.contractTemplates.values()].filter((t) => t.requires !== null).map((t) => [t.id, t.requires])).toEqual([
      ['contract.template.charter-war-supply', 'meridian.charter'],
      ['contract.template.den-salvage', 'meridian.charter'],
      ['contract.template.gatewatch-research', 'ending.seal'],
      ['contract.template.farwatch-heart-survey', 'ending.seal'],
    ]);
    expect(content.contractTemplates.get(TEMPLATE)!.requires).toBe('test.charter');
    const docked = (flags: Record<string, true>): GameState => {
      let s = openWorld(createNewGame(content));
      s = { ...s, flags: { ...s.flags, ...flags }, ship: { ...s.ship, x: 0, y: -40, vx: 0, vy: 0 } };
      return must(content, must(content, s, { type: 'Dock', station: STATION }), { type: 'SkipDocking' });
    };
    expect(docked({}).contracts.boards[STATION]!.offers).toEqual([]);
    const open = docked({ 'test.charter': true }).contracts.boards[STATION]!.offers;
    expect(open.length).toBeGreaterThan(0);
    expect(open.every((o) => o.template === TEMPLATE)).toBe(true);
    expect(refused((raw) => { raw.contracts.templates.push({ ...structuredClone(raw.contracts.templates[0]!), id: 'contract.test.bad', requires: 'NOPE NOPE' }); })).not.toBe('loaded');
  });
});

// ---------------------------------------------------------------------------------------------------

const CENTER = 'building.test.command-center';
const RELAY = 'building.test.gate-relay';
const withBuildings = (raw: Raw): void => {
  const solar = raw.buildings.buildings.find((b) => b['id'] === 'building.power.solar-array')!;
  raw.buildings.buildings.push({ ...structuredClone(solar), id: CENTER, name: 'Command center', power: -10, commandPoints: 4, description: 'A test command center.' });
  raw.buildings.buildings.push({ ...structuredClone(solar), id: RELAY, name: 'Gate relay', power: -10, travelPerk: true, description: 'A test gate relay.' });
};
const building = (def: string, socket: number): BuildingState => ({ id: `building.${socket + 1}`, def, socket, recipe: null, reserved: null, progress: 0, route: null, yard: null } as BuildingState);
const withColony = (s: GameState, defs: readonly string[]): GameState => {
  // A real site: the mastery step (filled by M8-ENDGAME B2) reads each colony's system.
  const colony: ColonyState = { id: 'colony.1', site: 'site.anchor.first-claim', buildings: defs.map((d, i) => building(d, i)), storage: {}, grants: {}, nextBuilding: defs.length + 1, drones: [], nextDrone: 1 };
  return { ...s, colonies: [colony] };
};

describe('building commandPoints and travelPerk', () => {
  const content = variant(withBuildings);

  it('load with defaults of 0 and false; only the shipped command centre has points (6, M8-CAMPAIGN-CH7) and the gate relay is the one travel perk (M8-CAMPAIGN T6b); out-of-range values are refused', () => {
    expect([...shipped.buildings.values()].filter((b) => b.commandPoints !== 0 || b.travelPerk).map((b) => [b.id, b.commandPoints, b.travelPerk])).toEqual([['building.industry.command-center', 6, false], ['building.industry.gate-relay', 0, true]]);
    expect(content.buildings.get(CENTER)).toMatchObject({ commandPoints: 4, travelPerk: false });
    expect(content.buildings.get(RELAY)).toMatchObject({ commandPoints: 0, travelPerk: true });
    expect(refused((raw) => { withBuildings(raw); raw.buildings.buildings.at(-2)!['commandPoints'] = 13; })).not.toBe('loaded');
    expect(refused((raw) => { withBuildings(raw); raw.buildings.buildings.at(-2)!['commandPoints'] = -1; })).not.toBe('loaded');
  });

  it('a standing command center raises the command point cap by its points, per building', () => {
    const s = openWorld(createNewGame(content));
    const base = commandPoints(content, s);
    expect(commandPoints(content, withColony(s, ['building.power.solar-array']))).toBe(base);
    expect(commandPoints(content, withColony(s, [CENTER]))).toBe(base + 4);
    expect(commandPoints(content, withColony(s, [CENTER, CENTER]))).toBe(base + 8);
  });

  it('a standing gate relay makes a lane jump free (still a lane transit), local gates are unchanged, and the gate shows it', () => {
    const shale = content.sectors.get(SHALE)!;
    const lane = shale.gates.find((g) => g.fuel > 0)!;
    const local = shale.gates.find((g) => g.fuel === 0)!;
    let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    s = enterSector(content, s, SHALE, lane.x, lane.y, 0, []);
    s = { ...s, ship: { ...s.ship, x: lane.x, y: lane.y, vx: 0, vy: 0 }, cargo: {}, encounter: { ...s.encounter, nextSpawnTick: null } };
    // No relay, no fuel: refused.
    expect(travelPerkStands(content, s)).toBe(false);
    expect(laneFuel(content, s, lane)).toBe(lane.fuel);
    expect(applyCommand(content, s, cmd({ type: 'Jump', gate: lane.id }))).toMatchObject({ ok: false, code: 'no-fuel' });
    // A relay standing: free, and still a lane transit.
    const relayed = withColony(s, [RELAY]);
    expect(travelPerkStands(content, relayed)).toBe(true);
    expect(laneFuel(content, relayed, lane)).toBe(0);
    expect(laneFuel(content, relayed, local)).toBe(0);
    const jumped = applyCommand(content, relayed, cmd({ type: 'Jump', gate: lane.id }));
    if (!jumped.ok) throw new Error(jumped.detail);
    expect(jumped.value.events).toContainEqual(expect.objectContaining({ type: 'LaneJumped', gate: lane.id, fuel: 0 }));
    expect(jumped.value.state.sectorId).toBe(lane.to.sector);
    expect(jumped.value.state.cargo).toEqual({});
    // With fuel aboard and a relay, none is burned.
    const fuelled = { ...relayed, cargo: { 'resource.fuel-cell': 2 } };
    const kept = applyCommand(content, fuelled, cmd({ type: 'Jump', gate: lane.id }));
    expect(kept.ok && kept.value.state.cargo['resource.fuel-cell']).toBe(2);
    // Without a relay, the lane burns its fuel as before.
    const burned = applyCommand(content, { ...s, cargo: { 'resource.fuel-cell': 2 } }, cmd({ type: 'Jump', gate: lane.id }));
    expect(burned.ok && burned.value.state.cargo['resource.fuel-cell']).toBe(2 - lane.fuel);
    // The gate's card says so, through the same rule.
    expect(selectTarget(content, { ...s, target: lane.id })!.action).toMatchObject({ kind: 'jump', label: `JUMP · ${lane.fuel} FUEL`, enabled: false });
    const card = selectTarget(content, { ...relayed, target: lane.id })!;
    expect(card.action).toMatchObject({ kind: 'jump', label: 'JUMP', enabled: true });
    expect(card.detail).toContain('free while a gate relay stands');
  });
});
