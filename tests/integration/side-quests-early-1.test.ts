import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ambienceGateOpen } from '../../src/application/ambience.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import type { Content, SectorDef } from '../../src/domain/content-types.ts';
import { liveryBlocker } from '../../src/domain/cosmetics.ts';
import { onLead } from '../../src/domain/missions.ts';
import { generateSectorRocks } from '../../src/domain/new-game.ts';
import { activeSpecialists, specialistPermille } from '../../src/domain/specialists.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { presentLandmarks, visibleContacts } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { at, buy, calm, contact, dockAt, go, HOLD, landmark, leave, load, readComms, run, say, scanLandmark, SECOND, sector, sell, stageOf, talk, toward, V37 } from './campaign-helpers.ts';
import { assertInvariants, flyTo, must, steps } from './helpers.ts';

/**
 * M8-SIDE-EARLY-1 (ticket C1): the six early side quests of docs/design/endgame-side-quests-2026-12.md §3.1 to §3.6,
 * words from narrative/passes/2026-12-24-side-quests-1-words.md. Each is played by real commands and ticks on every
 * route: Last Shift (return, sell) from the chapter 1 save; Tiny Fortune, A Better Beam (cool and hot verdicts), Debt
 * of Steel (make, buy), A Name on the Hull (reunite, buy) and A Quiet Crossing (the smuggle run, the duty) from the
 * chapter 6 save, kitted at Dock Nine with a mining laser and a cargo rack. None of them needs a fight: the smuggle run
 * is flown without a shot. Also: old saves get their leads (never pinned), and no rock moved in a sector that gained
 * a contact or a landmark.
 */

const content = bundledContent();
const V13 = 'tests/fixtures/save-v13-chapter1-done-at-the-rock.json';
const V38 = 'tests/fixtures/save-v38-finale-done-at-dock-nine.json';
const DOCK_NINE = 'sector.anchor.dock-nine';
const SHALE = 'sector.anchor.shale-belt';
const FOUNDRY = 'sector.cinder.foundry-exchange';
const EMBER = 'sector.cinder.ember-ring';
const FREEPORT = 'sector.drift.freeport';
const ARMADA = 'sector.drift.broken-armada';
const CROSSING = 'sector.kepler.narrow-crossing';
const D9 = 'station.anchor.dock-nine';
const EXCHANGE = 'station.cinder.foundry-exchange';
const CROWN_WATCH = 'station.kepler.crown-watch';
const FUEL = 'resource.fuel-cell';
const FERRITE = 'resource.ferrite-ore';
const COPPER = 'resource.copper-ore';
const WIRE = 'resource.copper-wire';
const BELLS = 'resource.bell-crate';
const POD = 'landmark.shale.last-shift-pod';
const UNION = 'faction.belt-union';
const COMPACT = 'faction.freeport-compact';
const HELIX = 'faction.helix-consortium';
const RUN = 'run.kepler.quiet-crossing';
const M = {
  lastShift: 'mission.ch1.last-shift',
  fortune: 'mission.ch1.tiny-fortune',
  beam: 'mission.ch2.better-beam',
  steel: 'mission.ch2.debt-of-steel',
  hull: 'mission.ch3.name-on-hull',
  crossing: 'mission.ch3.quiet-crossing',
} as const;
const SIX = Object.values(M);

const read = (path: string): GameState => steps(content, calm(load(readFileSync(path, 'utf8').trim())), HOLD, 1);
const rep = (s: GameState, f: string): number => s.reputation[f] ?? 0;
const done = (s: GameState, id: string): boolean => s.missions.completed.includes(id);
const shown = (s: GameState, sectorId: string, contactId: string): boolean => visibleContacts(sector(sectorId), s).some((c) => c.id === contactId);
const owns = (s: GameState, module: string): boolean => Object.values(s.modules).includes(module);
const notice = (id: string) => content.ambience.entries.get(id)!;
const objective = (mission: string, stage: string, id: string) => content.missions.get(mission)!.stages.find((x) => x.id === stage)!.objectives.find((o) => o.id === id)!;

/** Mine (really: at the rock, select, cut) until `stop` holds; rocks of `resource` nearest `near` first. */
function mineUntil(s0: GameState, resource: string, near: { x: number; y: number }, stop: (s: GameState) => boolean): GameState {
  let s = s0;
  for (let guard = 0; guard < 20 && !stop(s); guard++) {
    const rock = [...s.asteroids].filter((a) => a.resource === resource && a.remaining > 0).sort((a, b) => Math.hypot(a.x - near.x, a.y - near.y) - Math.hypot(b.x - near.x, b.y - near.y))[0]!;
    s = at(s, rock.x + rock.radius + 25, rock.y);
    s = must(content, s, { type: 'SelectTarget', target: rock.id });
    s = must(content, s, { type: 'StartMining' });
    for (let i = 0; i < 120 * SECOND && s.mining.active && !stop(s); i++) s = stepWorld(content, calm(s), HOLD).state;
    if (s.mining.active) s = must(content, s, { type: 'StopMining' });
  }
  expect(stop(s), `mined ${resource} until done`).toBe(true);
  return s;
}

/** Salvage a landmark of the sector the ship is in, from beside it. */
function salvage(s0: GameState, id: string): GameState {
  const l = landmark(s0.sectorId, id);
  const s = flyTo(content, at(s0, l.x - 140, l.y), l.x, l.y, 50);
  return must(content, steps(content, s, HOLD, 1), { type: 'Salvage', landmark: id });
}

/** The chapter 6 save at Farwatch, its waiting calls read, its goods sold, fuel for the road; then at Dock Nine a
 * mining laser in the Jackal's empty mining spot and a cargo rack for its third utility spot. Built once. */
let kittedCache: GameState | null = null;
function kitted(): GameState {
  if (kittedCache !== null) return kittedCache;
  let s = readComms(read(V37));
  for (const r of Object.keys(s.cargo)) if (r !== FUEL) s = sell(s, r, s.cargo[r]!);
  s = buy(s, FUEL, 10 - (s.cargo[FUEL] ?? 0));
  s = readComms(dockAt(s, D9));
  if ((s.cargo[FUEL] ?? 0) < 10) s = buy(s, FUEL, 10 - (s.cargo[FUEL] ?? 0));
  const instance = (x: GameState, module: string): string => Object.entries(x.modules).find(([i, d]) => d === module && !Object.values(x.fit).includes(i))![0];
  s = must(content, s, { type: 'BuyModule', module: 'module.mining.laser-mk2' });
  s = must(content, s, { type: 'Install', slot: 'mining-1', instance: instance(s, 'module.mining.laser-mk2'), expectedFitVersion: s.fitVersion });
  s = must(content, s, { type: 'BuyModule', module: 'module.utility.cargo-rack' });
  s = must(content, s, { type: 'Uninstall', slot: 'utility-3', expectedFitVersion: s.fitVersion });
  s = must(content, s, { type: 'Install', slot: 'utility-3', instance: instance(s, 'module.utility.cargo-rack'), expectedFitVersion: s.fitVersion });
  for (const id of SIX) expect(onLead(content, s, id), id).toBe(true);
  kittedCache = s;
  return s;
}

/** Fuel topped up to ten at the station the ship is docked at (when it sells cells). */
const refuel = (s: GameState): GameState => ((s.cargo[FUEL] ?? 0) < 10 && s.markets[s.dockedAt!]?.stock[FUEL] !== undefined ? buy(s, FUEL, 10 - (s.cargo[FUEL] ?? 0)) : s);

describe('M8-SIDE-EARLY-1: old saves', { timeout: 300_000 }, () => {
  it('the chapter 1 save gets Last Shift as a lead (and no later quest); the chapter 6 and finale saves get all six; none is pinned', () => {
    const v13 = read(V13);
    expect(SIX.filter((id) => v13.missions.active[id] !== undefined)).toEqual([M.lastShift]);
    expect(onLead(content, v13, M.lastShift)).toBe(true);
    expect(v13.missions.pinned).not.toBe(M.lastShift);
    expect(shown(v13, DOCK_NINE, 'contact.mara-last-shift')).toBe(true);
    expect(shown(v13, DOCK_NINE, 'contact.brrk-fortune')).toBe(false);
    expect(presentLandmarks(sector(SHALE), v13).some((l) => l.id === POD)).toBe(true);
    for (const path of [V37, V38]) {
      const s = read(path);
      for (const id of SIX) {
        expect(onLead(content, s, id), `${path} ${id}`).toBe(true);
        expect(s.missions.pinned).not.toBe(id);
      }
      expect(s.flags['side.quiet-crossing.lead']).toBe(true);
      expect(['contact.tikk-beam', 'contact.tikk-steel'].every((c) => shown(s, FOUNDRY, c))).toBe(true);
      expect(['contact.sorrel-registry', 'contact.vess-crossing'].every((c) => shown(s, FREEPORT, c))).toBe(true);
      expect(shown(s, CROSSING, 'contact.varga-crossing')).toBe(true);
    }
    // A save from before chapter 1 closed has no lead, and the lifepod is not in the belt yet.
    const fresh = read('tests/fixtures/save-v13-onboarding-docked-before-selling.json');
    expect(SIX.filter((id) => fresh.missions.active[id] !== undefined)).toEqual([]);
    expect(presentLandmarks(sector(SHALE), fresh).some((l) => l.id === POD)).toBe(false);
  });
});

describe('Last Shift (1.4)', { timeout: 300_000 }, () => {
  /** From the chapter 1 save: Mara heard, the pod found in the Shale Belt, Agnes brought home to Dock Nine. */
  function agnesHome(): GameState {
    let s = readComms(read(V13));
    expect(stageOf(s, M.lastShift)).toBe('offer');
    s = talk(s, 'contact.mara-last-shift', ['look', 'gifts', 'go']);
    expect(stageOf(s, M.lastShift)).toBe('search');
    // Taken, it is a job, not a lead; it does not take the pin from the primary the HUD follows.
    expect(onLead(content, s, M.lastShift)).toBe(false);
    expect(s.missions.pinned).toBe('mission.ch2.more-hands');
    s = go(s, SHALE);
    s = scanLandmark(s, POD);
    expect(stageOf(s, M.lastShift)).toBe('rescue');
    s = salvage(s, POD);
    expect(s.cargo['resource.miner-pod']).toBe(1);
    s = dockAt(s, D9);
    expect(s.flags[`rescued.${POD}`]).toBe(true);
    expect(s.cargo['resource.miner-pod'] ?? 0).toBe(0);
    expect(stageOf(s, M.lastShift)).toBe('logs');
    return s;
  }

  it('return: the logs go to the Union (+10), 3,000 Cr, the foreman joins, Mara leaves and her crew posts a notice', () => {
    const s0 = agnesHome();
    const s = talk(s0, 'contact.mara-last-shift', ['union', 'ok']);
    expect(done(s, M.lastShift)).toBe(true);
    expect(s.flags['side.last-shift.by-return']).toBe(true);
    expect(s.credits - s0.credits).toBe(3000);
    expect(rep(s, UNION) - rep(s0, UNION)).toBe(10);
    expect(activeSpecialists(content, s)).toContain('specialist.last-shift-foreman');
    expect(specialistPermille(content, s, 'fleetMining')).toBe(1150);
    expect(shown(s, DOCK_NINE, 'contact.mara-last-shift')).toBe(false);
    expect(ambienceGateOpen(content, s, notice('ambience.dock-nine.notice.last-shift'))).toBe(true);
    expect(ambienceGateOpen(content, s0, notice('ambience.dock-nine.notice.last-shift'))).toBe(false);
    assertInvariants(content, s);
  });

  it('sell: the seam to Brrk for 6,000 Cr more and the Union -5; the foreman joins all the same', () => {
    const s0 = agnesHome();
    const s = talk(s0, 'contact.mara-last-shift', ['brrk', 'ok']);
    expect(done(s, M.lastShift)).toBe(true);
    expect(s.flags['side.last-shift.by-sell']).toBe(true);
    expect(s.credits - s0.credits).toBe(9000);
    expect(rep(s, UNION) - rep(s0, UNION)).toBe(-5);
    expect(activeSpecialists(content, s)).toContain('specialist.last-shift-foreman');
  });
});

describe('Tiny Fortune (1.5)', { timeout: 300_000 }, () => {
  it('a fortune for 200 Cr, three survey nodes and the cluster in the Shale Belt, 60 ferrite: a Cargo rack Mk II', () => {
    let s = kitted();
    const paid = s.credits;
    s = talk(s, 'contact.brrk-fortune', ['buy', 'rack', 'go']);
    expect(paid - s.credits).toBe(200);
    expect(stageOf(s, M.fortune)).toBe('trace');
    s = go(s, SHALE);
    for (const id of ['node-1', 'node-2', 'node-3']) {
      const o = objective(M.fortune, 'trace', id);
      if (o.kind !== 'reach') throw new Error(id);
      s = at(s, o.x, o.y);
    }
    expect(stageOf(s, M.fortune)).toBe('collect');
    const cluster = objective(M.fortune, 'collect', 'cluster');
    if (cluster.kind !== 'reach') throw new Error('cluster');
    s = at(s, cluster.x, cluster.y);
    s = mineUntil(s, FERRITE, cluster, (x) => done(x, M.fortune));
    expect(owns(s, 'module.utility.cargo-rack-mk2')).toBe(true);
    expect(s.flags['side.tiny-fortune.done']).toBe(true);
    expect(shown(s, DOCK_NINE, 'contact.brrk-fortune')).toBe(false);
    assertInvariants(content, s);
  });
});

describe('A Better Beam (2.4)', { timeout: 300_000 }, () => {
  /** Both heads tested in the Ember Ring: 20 copper outside the north vent, 20 after flying into the great vent. */
  function tested(): GameState {
    let s = talk(kitted(), 'contact.tikk-beam', ['test', 'bring', 'go']);
    expect(stageOf(s, M.beam)).toBe('cool');
    s = go(s, EMBER);
    const cool = objective(M.beam, 'cool', 'cool-vent');
    if (cool.kind !== 'reach') throw new Error('cool');
    // Outside the north vent's heat (hazard.ember.vent-2): the reach ring keeps clear of it.
    const vent2 = sector(EMBER).hazards.find((h) => h.id === 'hazard.ember.vent-2')!;
    expect(Math.hypot(cool.x - vent2.x, cool.y - vent2.y) - cool.radius).toBeGreaterThan(vent2.radius);
    s = at(s, cool.x, cool.y);
    s = mineUntil(s, COPPER, cool, (x) => stageOf(x, M.beam) === 'hot');
    const hot = objective(M.beam, 'hot', 'hot-vent');
    if (hot.kind !== 'reach') throw new Error('hot');
    // Inside the great vent's heat (hazard.ember.vent-4): every point of the reach ring is in it.
    const vent4 = sector(EMBER).hazards.find((h) => h.id === 'hazard.ember.vent-4')!;
    expect(Math.hypot(hot.x - vent4.x, hot.y - vent4.y) + hot.radius).toBeLessThan(vent4.radius);
    s = at(s, hot.x, hot.y);
    s = mineUntil(s, COPPER, { x: 1800, y: -1400 }, (x) => stageOf(x, M.beam) === 'verdict');
    expect(s.flags['side.better-beam.tested']).toBe(true);
    return go(s, FOUNDRY);
  }

  it('the cool head: the verdict, 2,500 Cr and a Foundry beam that runs cooler than the Mk II', () => {
    const s0 = tested();
    const s = talk(s0, 'contact.tikk-beam', ['cool', 'klik']);
    expect(done(s, M.beam)).toBe(true);
    expect(s.flags['side.better-beam.cool']).toBe(true);
    expect(s.credits - s0.credits).toBe(2500);
    expect(owns(s, 'module.mining.foundry-beam')).toBe(true);
    const beam = content.modules.get('module.mining.foundry-beam')!;
    const mk2 = content.modules.get('module.mining.laser-mk2')!;
    expect(beam.effects.heatPerSecond ?? 0).toBeLessThan(mk2.effects.heatPerSecond ?? 0);
    expect(shown(s, FOUNDRY, 'contact.tikk-beam')).toBe(false);
  });

  it('the hot head: the other verdict, the same reward', () => {
    const s = talk(tested(), 'contact.tikk-beam', ['hot', 'klik']);
    expect(done(s, M.beam)).toBe(true);
    expect(s.flags['side.better-beam.hot']).toBe(true);
    expect(owns(s, 'module.mining.foundry-beam')).toBe(true);
  });
});

describe('Debt of Steel (2.5)', { timeout: 300_000 }, () => {
  /** The 24 spools sold at the exchange for the Union and the debt closed with Tikk; Ivo's thanks read. */
  function settled(s0: GameState): GameState {
    expect(stageOf(s0, M.steel)).toBe('deliver');
    expect(s0.flags['side.debt-of-steel.sourced']).toBe(true);
    let s = dockAt(s0, EXCHANGE);
    s = sell(s, WIRE, 24);
    const before = s;
    s = talk(s, 'contact.tikk-steel', ['sold', 'klik']);
    expect(done(s, M.steel)).toBe(true);
    expect(s.credits - before.credits).toBe(3000);
    expect(rep(s, UNION) - rep(before, UNION)).toBe(5);
    // The second refinery is a build grant at the home claim (built free from the claim's menu).
    const grants = (x: GameState): number => x.colonies[0]!.grants['building.industry.refinery'] ?? 0;
    expect(grants(s)).toBe(grants(before) + 1);
    expect(s.comms).toContain('dialogue.ivo.debt-of-steel-thanks');
    s = readComms(s);
    expect(shown(s, FOUNDRY, 'contact.tikk-steel')).toBe(false);
    assertInvariants(content, s);
    return s;
  }

  it('buy: 24 copper wire bought at Dock Nine (newly listed there)', () => {
    let s = talk(kitted(), 'contact.tikk-steel', ['take', 'go']);
    expect(stageOf(s, M.steel)).toBe('source');
    s = dockAt(s, D9);
    s = buy(s, WIRE, 24);
    expect(s.flags['side.debt-of-steel.by-buy']).toBe(true);
    settled(s);
  });

  it('make: 24 copper ore refined into wire at the home claim (one ore a spool)', () => {
    let s = talk(kitted(), 'contact.tikk-steel', ['take', 'go']);
    s = dockAt(s, D9);
    s = buy(s, COPPER, 24);
    const site = sector(DOCK_NINE).claimSites.find((x) => x.id === s.colonies[0]!.site)!;
    s = flyTo(content, at(s, site.x, site.y + site.manageRadius - 60), site.x, site.y, site.manageRadius - 25);
    s = must(content, s, { type: 'Transfer', resource: COPPER, units: 24, direction: 'to-colony' });
    const refinery = s.colonies[0]!.buildings.find((b) => b.def === 'building.industry.refinery')!;
    s = must(content, s, { type: 'SetRecipe', building: refinery.id, recipe: 'recipe.copper-wire' });
    s = run(s, 4 * 60 * SECOND, () => HOLD, (x) => stageOf(x, M.steel) === 'deliver');
    expect(s.flags['side.debt-of-steel.by-make']).toBe(true);
    s = must(content, s, { type: 'Transfer', resource: WIRE, units: 24, direction: 'to-ship' });
    settled(s);
  });
});

describe('A Name on the Hull (3.4)', { timeout: 300_000 }, () => {
  /** Sorrel heard; the freighter on Impound Row deep scanned; its three names read at the desk. */
  function namesRead(): GameState {
    let s = talk(kitted(), 'contact.sorrel-registry', ['take', 'go']);
    expect(stageOf(s, M.hull)).toBe('read');
    s = scanLandmark(s, 'landmark.impound-row');
    expect(stageOf(s, M.hull)).toBe('claim');
    s = talk(s, 'contact.sorrel-registry', ['read', 'later']);
    expect(s.flags['side.name-on-hull.read']).toBe(true);
    return s;
  }

  it('reunite: the Odd Socks scanned in the Armada, the claim filed: 4,000 Cr, Compact +10, the Odd Pair livery, half-price tows, the owners\' notice', () => {
    let s = namesRead();
    s = go(s, ARMADA);
    s = scanLandmark(s, 'landmark.odd-socks');
    s = go(s, FREEPORT);
    const before = s;
    s = talk(s, 'contact.sorrel-registry', ['claim', 'file', 'bye']);
    expect(done(s, M.hull)).toBe(true);
    expect(s.flags['side.name-on-hull.by-reunite']).toBe(true);
    expect(s.credits - before.credits).toBe(4000);
    expect(rep(s, COMPACT) - rep(before, COMPACT)).toBe(10);
    expect(liveryBlocker(content, s, 'livery.registry')).toBeNull();
    expect(liveryBlocker(content, before, 'livery.registry')).not.toBeNull();
    expect(specialistPermille(content, s, 'towFee')).toBe(500);
    expect(s.hangar.length).toBe(before.hangar.length);
    expect(ambienceGateOpen(content, s, notice('ambience.freeport.notice.other-sock'))).toBe(true);
    assertInvariants(content, s);
  });

  it('buy: the claim on the Odd Socks is locked until she is scanned; 9,000 Cr in fees and she is yours, at the Freeport, at 35%', () => {
    let s = namesRead();
    s = must(content, leave(s), { type: 'Talk', contact: 'contact.sorrel-registry' });
    expect(s.dialogue!.node).toBe('names');
    s = say(s, 'later');
    const before = s;
    s = talk(s, 'contact.sorrel-registry', ['buy', 'bye']);
    expect(done(s, M.hull)).toBe(true);
    expect(s.flags['side.name-on-hull.by-buy']).toBe(true);
    expect(s.credits - before.credits).toBe(-9000 + 4000);
    const mule = s.hangar.find((sh) => !before.hangar.some((b) => b.id === sh.id))!;
    expect(mule).toMatchObject({ hullId: 'hull.union.mule', station: 'station.drift.freeport' });
    expect(mule.hull).toBe(content.hulls.get('hull.union.mule')!.base.hull * 350);
    expect(liveryBlocker(content, s, 'livery.registry')).toBeNull();
  });
});

describe('A Quiet Crossing (3.5)', { timeout: 300_000 }, () => {
  /** Vess's four crates aboard at the Freeport; the run armed. */
  function loaded(): GameState {
    let s = go(kitted(), FREEPORT);
    s = talk(s, 'contact.vess-crossing', ['take', 'quiet', 'ok']);
    expect(s.cargo[BELLS]).toBe(4);
    expect(stageOf(s, M.crossing)).toBe('cross');
    expect(s.scenarios.runs.map((r) => [r.id, r.status])).toEqual([[RUN, 'armed']]);
    return s;
  }
  /** The crates sold at Crown Watch, in Ore Crown: 6,000 Cr and a Quiet drive. */
  function delivered(s0: GameState): GameState {
    expect(stageOf(s0, M.crossing)).toBe('deliver');
    let s = refuel(dockAt(s0, CROWN_WATCH));
    const before = s;
    s = sell(s, BELLS, 4);
    expect(done(s, M.crossing)).toBe(true);
    expect(s.cargo[BELLS] ?? 0).toBe(0);
    expect(s.credits - before.credits).toBeGreaterThanOrEqual(6000);
    expect(owns(s, 'module.utility.quiet-drive')).toBe(true);
    expect(shown(s, FREEPORT, 'contact.vess-crossing')).toBe(false);
    expect(shown(s, CROSSING, 'contact.varga-crossing')).toBe(false);
    assertInvariants(content, s);
    return s;
  }

  it('quiet: the run flown from the Drift Lane mouth to the Ore Crown Gate without a shot; Compact +5, Helix -5', () => {
    let s = refuel(loaded());
    s = go(s, CROSSING);
    const def = content.scenarios.runs.get(RUN)!;
    const before = s;
    const events: GameEvent[] = [];
    s = run(s, 6 * 60 * SECOND, (x) => {
      const r = x.scenarios.runs.find((y) => y.id === RUN);
      if (!r) return HOLD;
      const wp = r.status === 'armed' ? def.start : def.waypoints[r.waypoint]!;
      return toward(x, wp.x, wp.y);
    }, (_x, e) => e.some((ev) => ev.type === 'ScenarioEnded' && ev.outcome === 'escaped'), events);
    expect(events).toContainEqual({ type: 'ScenarioEnded', kind: 'run', id: RUN, outcome: 'escaped', survivors: 0 });
    // The corvettes came out (it is a run, not a stroll), and every waypoint was passed in order.
    expect(events.filter((e) => e.type === 'WaveLaunched' && e.kind === 'run' && e.id === RUN).length).toBeGreaterThanOrEqual(2);
    expect(events.filter((e) => e.type === 'RunWaypoint' && e.run === RUN).map((e) => (e.type === 'RunWaypoint' ? e.waypoint : 0))).toEqual(def.waypoints.map((_, i) => i + 1));
    // Not a shot from the player's guns (every shot of theirs targets an enemy), and nothing destroyed.
    expect(events.some((e) => ((e.type === 'ShotLanded' || e.type === 'ShotMissed') && e.target !== 'player') || e.type === 'EnemyDestroyed')).toBe(false);
    expect(s.flags['side.quiet-crossing.by-quiet']).toBe(true);
    expect(rep(s, COMPACT) - rep(before, COMPACT)).toBe(5);
    expect(rep(s, HELIX) - rep(before, HELIX)).toBe(-5);
    // Varga has nothing to clear afterwards: her desk's idle line.
    const varga = contact('contact.varga-crossing');
    s = must(content, flyTo(content, at(s, varga.x - 250, varga.y + 60), varga.x, varga.y, varga.talkRadius - 30), { type: 'Talk', contact: varga.id });
    expect(s.dialogue!.node).toBe('idle');
    s = say(s, 'bye');
    delivered(s);
  });

  it('legal: the duty paid to Inspector Varga (3,000 Cr, needs the crates aboard), the run stood down; Helix +5', () => {
    let s = refuel(loaded());
    s = go(s, CROSSING);
    const before = s;
    s = talk(s, 'contact.varga-crossing', ['list', 'pay', 'ok']);
    expect(before.credits - s.credits).toBe(3000);
    expect(s.flags['side.quiet-crossing.by-legal']).toBe(true);
    expect(s.scenarios.runs.some((r) => r.id === RUN)).toBe(false);
    expect(rep(s, HELIX) - rep(before, HELIX)).toBe(5);
    delivered(s);
  });

  it('the run will not start without the crates, and the duty needs them aboard', () => {
    const def = content.scenarios.runs.get(RUN)!;
    expect(def.requires).toMatchObject({ flag: 'side.quiet-crossing.accepted', label: "Vess's crates aboard" });
    const s = loaded();
    const choice = content.dialogues.get('dialogue.varga.quiet-crossing')!.nodes['declare']!.choices.find((c) => c.id === 'pay')!;
    expect(choice.requires).toContainEqual({ type: 'cargo', resource: BELLS, units: 4 });
    expect(contact('contact.varga-crossing').sector).toBe(CROSSING);
    expect(s.flags['side.quiet-crossing.accepted']).toBe(true);
  });
});

describe('M8-SIDE-EARLY-1: the world', { timeout: 300_000 }, () => {
  // The contacts and the landmark C1 added (plan §11.3: open water, checked by the sector's "no rock moved" test).
  const ADDED: Record<string, { contacts: string[]; landmarks: string[] }> = {
    [DOCK_NINE]: { contacts: ['contact.mara-last-shift', 'contact.brrk-fortune'], landmarks: [] },
    [SHALE]: { contacts: [], landmarks: [POD] },
    [FOUNDRY]: { contacts: ['contact.tikk-beam', 'contact.tikk-steel'], landmarks: [] },
    [FREEPORT]: { contacts: ['contact.sorrel-registry', 'contact.vess-crossing'], landmarks: [] },
    [CROSSING]: { contacts: ['contact.varga-crossing'], landmarks: [] },
  };

  it('adding them moved no rock in any of their sectors', () => {
    for (const [id, added] of Object.entries(ADDED)) {
      const def = content.sectors.get(id)!;
      const without: SectorDef = { ...def, contacts: def.contacts.filter((c) => !added.contacts.includes(c.id)), landmarks: def.landmarks.filter((l) => !added.landmarks.includes(l.id)) };
      expect(without.contacts.length + without.landmarks.length, id).toBe(def.contacts.length + def.landmarks.length - added.contacts.length - added.landmarks.length);
      const before: Content = { ...content, sectors: new Map([...content.sectors, [id, without]]) };
      expect(generateSectorRocks(content, id), id).toEqual(generateSectorRocks(before, id));
    }
  });

  it('every giver appears with its lead and leaves when its quest is done; each beside its speaker\'s usual desk', () => {
    const givers: Record<string, string> = {
      'contact.mara-last-shift': 'last-shift', 'contact.brrk-fortune': 'tiny-fortune', 'contact.tikk-beam': 'better-beam', 'contact.tikk-steel': 'debt-of-steel',
      'contact.sorrel-registry': 'name-on-hull', 'contact.vess-crossing': 'quiet-crossing', 'contact.varga-crossing': 'quiet-crossing',
    };
    for (const [id, key] of Object.entries(givers)) expect(contact(id), id).toMatchObject({ appearsWith: `side.${key}.lead`, leavesWith: `side.${key}.done` });
    expect(landmark(SHALE, POD).showWith).toBe('side.last-shift.lead');
  });

  it('markets: copper wire at Dock Nine and the Foundry Exchange; bell crates bought at Crown Watch only; the new goods are protected quest cargo', () => {
    const market = (st: string) => [...content.sectors.values()].flatMap((x) => x.stations).find((x) => x.id === st)!.market;
    expect(market(D9)[WIRE]).toBeDefined();
    expect(market(EXCHANGE)[WIRE]).toBeDefined();
    expect([...content.sectors.values()].flatMap((x) => x.stations).filter((x) => x.market[BELLS] !== undefined).map((x) => x.id)).toEqual([CROWN_WATCH]);
    expect([...content.sectors.values()].flatMap((x) => x.stations).filter((x) => x.market['resource.miner-pod'] !== undefined)).toEqual([]);
    for (const r of [BELLS, 'resource.miner-pod']) expect(content.resources.get(r)!.protected, r).toBe(true);
  });
});
