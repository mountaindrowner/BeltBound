import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { missionMarkers } from '../../src/application/navigation.ts';
import { selectDialogue, selectHangar, selectHud, selectJournal, selectTransmissionLog, selectTransmissionReplay } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { commandPoints } from '../../src/domain/fleet.ts';
import { applyEffects, campaignChapter, choiceBlocker, nextObjective, openingNode, stepMissions } from '../../src/domain/missions.ts';
import { hazardAt } from '../../src/domain/hazards.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { visibleContacts } from '../../src/domain/world.ts';
import { activeMain, aimAt, assertInvariants, cmd, flyTo, must, pastTranslator, rawContent, steps } from './helpers.ts';

/**
 * Chapter 2, "Let the Machines Work" (masterplan v1.0 §10), end to end through
 * real commands and fixed ticks, from a chapter 1 played the same way.
 */

const content = bundledContent();
const dockNine = content.sectors.get('sector.anchor.dock-nine')!;
const dock = dockNine.stations[0]!;
const brrk = dockNine.contacts.find((c) => c.id === 'contact.brrk-of-seven')!;
const mara = dockNine.contacts.find((c) => c.id === 'contact.mara-venn')!;
const tallow = dockNine.landmarks.find((l) => l.id === 'landmark.tallow')!;
const site = dockNine.claimSites[0]!;
const foundry = content.sectors.get('sector.cinder.foundry-exchange')!;
const exchange = foundry.stations[0]!;
const tikk = foundry.contacts.find((c) => c.id === 'contact.tikk-of-two')!;
const ember = content.sectors.get('sector.cinder.ember-ring')!;
const dory = ember.contacts.find((c) => c.id === 'contact.dory-kask')!;
const hauler = ember.landmarks.find((l) => l.id === 'landmark.scorched-hauler')!;

const HOLD = { thrust: { x: 0, y: 0 }, brake: true };
const SECOND = 30;
const HOLLOW = 'mission.ch1.hollow-17';
const HANDS = 'mission.ch2.more-hands';
const EMBER = 'mission.ch2.ember-run';
const SEAT = 'mission.ch2.second-seat';
const FERRITE = 'resource.ferrite-ore';
const SILICATE = 'resource.silicate';
const COPPER = 'resource.copper-ore';
const COOLANT = 'resource.coolant';
const PLATES = 'resource.ferrite-plates';
const FUEL = 'resource.fuel-cell';

// ---------- Helpers: flying, talking, waiting ----------

function say(s: GameState, choice: string): GameState {
  return must(content, s, { type: 'ResolveChoice', dialogue: s.dialogue!.id, node: s.dialogue!.node, choice });
}

/** Read every waiting transmission, answering with the given choices in order (or each node's first choice). */
function readComms(state: GameState, answers: Record<string, string[]> = {}): GameState {
  let s = state;
  while (s.comms.length > 0) {
    const id = s.comms[0]!;
    s = must(content, s, { type: 'OpenComms' });
    const queue = [...(answers[id] ?? [])];
    while (s.dialogue !== null) s = say(s, queue.shift() ?? content.dialogues.get(s.dialogue.id)!.nodes[s.dialogue.node]!.choices[0]!.id);
  }
  return s;
}

/** Fight off a raider that has arrived, so a long test flight is not ended by a tow. */
function repel(state: GameState): GameState {
  let s = state;
  if (s.encounter.enemy === null || s.dockedAt !== null) return s;
  s = must(content, s, { type: 'SelectTarget', target: s.encounter.enemy.id });
  if (!s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: true });
  for (let i = 0; i < 150 * SECOND && s.encounter.enemy !== null; i++) {
    const e = s.encounter.enemy;
    if (s.target !== e.id) s = must(content, s, { type: 'SelectTarget', target: e.id });
    const dx = e.x - s.ship.x;
    const dy = e.y - s.ship.y;
    const d = Math.hypot(dx, dy) || 1;
    // Turning is manual (M6-COMBAT-01b): inside reach the pilot keeps the nose on it with a light touch.
    s = steps(content, s, d > 140 ? { thrust: { x: dx / d, y: dy / d }, brake: false } : aimAt(s, e.x, e.y), 1);
  }
  return s.combat.firing ? must(content, s, { type: 'SetFiring', firing: false }) : s;
}

/** Fly a list of waypoints (to keep clear of vents and dense fields), dealing with raiders on the way. */
function travel(state: GameState, points: readonly (readonly [number, number])[], distance = 30): GameState {
  let s = state;
  for (const [x, y] of points) {
    s = repel(flyTo(content, repel(s), x, y, distance));
    if (Math.hypot(s.ship.x - x, s.ship.y - y) > distance + 25) s = flyTo(content, s, x, y, distance);
  }
  return s;
}

function jump(state: GameState, gate: string): GameState {
  const g = content.sectors.get(state.sectorId)!.gates.find((x) => x.id === gate)!;
  const s = travel(state, [[g.x, g.y]], 40);
  return must(content, s, { type: 'Jump', gate });
}

function dockAt(state: GameState, station: { id: string; x: number; y: number; dockRadius: number }): GameState {
  return must(content, must(content, travel(state, [[station.x, station.y]], station.dockRadius - 30), { type: 'Dock', station: station.id }), { type: 'SkipDocking' });
}

function buy(state: GameState, resource: string, units: number): GameState {
  return must(content, state, { type: 'Buy', resource, units, quoteVersion: state.markets[state.dockedAt!]!.version });
}

/** Mine the nearest rocks of a resource until the hold carries `units` of it. */
function mineUntil(state: GameState, resource: string, units: number): GameState {
  let s = state;
  for (let guard = 0; guard < 16 && (s.cargo[resource] ?? 0) < units; guard++) {
    const rock = s.asteroids
      .filter((a) => a.resource === resource && a.remaining > 0)
      .sort((a, b) => Math.hypot(a.x - s.ship.x, a.y - s.ship.y) - Math.hypot(b.x - s.ship.x, b.y - s.ship.y))[0]!;
    s = must(content, repel(s), { type: 'SelectTarget', target: rock.id });
    s = flyTo(content, s, rock.x, rock.y, rock.radius + 40);
    s = must(content, s, { type: 'StartMining' });
    for (let i = 0; i < 90 * SECOND && s.mining.active && (s.cargo[resource] ?? 0) < units; i++) s = steps(content, s, HOLD, 1);
    if (s.mining.active) s = must(content, s, { type: 'StopMining' });
  }
  return s;
}

/** Tick (docked, where raiders cannot reach) until a condition holds. */
function waitFor(state: GameState, done: (s: GameState) => boolean, seconds: number, events: GameEvent[] = []): GameState {
  let s = state;
  for (let i = 0; i < seconds * SECOND && !done(s); i++) s = steps(content, s, HOLD, 1, events);
  if (!done(s)) throw new Error(`still waiting after ${seconds} s`);
  return s;
}

const instanceOf = (s: GameState, module: string): string => Object.keys(s.modules).find((i) => s.modules[i] === module && !Object.values(s.fit).includes(i) && !s.hangar.some((sh) => Object.values(sh.fit).includes(i)))!;

// ---------- Chapter 1, played the way missions.test.ts plays it ----------

let chapterOneDone: GameState | null = null;

function chapterOne(): GameState {
  if (chapterOneDone) return chapterOneDone;
  let s = mineUntil(createNewGame(content), FERRITE, 12);
  s = dockAt(s, dock);
  s = must(content, s, { type: 'SellAll', quoteVersion: s.markets[dock.id]!.version });
  s = must(content, s, { type: 'BuyModule', module: 'module.utility.cargo-rack' });
  s = must(content, s, { type: 'Install', slot: 'utility-1', instance: instanceOf(s, 'module.utility.cargo-rack'), expectedFitVersion: s.fitVersion });
  s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
  s = flyTo(content, s, brrk.x, brrk.y, brrk.talkRadius - 15);
  s = pastTranslator(content, must(content, s, { type: 'Talk', contact: brrk.id }));
  s = say(say(say(s, 'help-free'), 'next'), 'lead-mining');
  s = readComms(s, { 'dialogue.pip.next-steps': ['mara'] });
  s = flyTo(content, s, mara.x, mara.y, mara.talkRadius - 20);
  s = say(must(content, s, { type: 'Talk', contact: mara.id }), 'deal');
  s = flyTo(content, s, tallow.x, tallow.y, 60);
  s = steps(content, s, HOLD, 1);
  s = must(content, s, { type: 'Salvage', landmark: tallow.id });
  for (let i = 0; i < 10 * SECOND && s.encounter.enemy === null; i++) s = steps(content, s, HOLD, 1);
  s = repel(s);
  s = mineUntil(s, SILICATE, 15);
  s = flyTo(content, s, mara.x, mara.y, mara.talkRadius - 20);
  s = must(content, s, { type: 'Talk', contact: mara.id });
  s = say(say(say(say(s, 'here'), 'take'), 'mining'), 'noted');
  s = readComms(s);
  for (const o of content.missions.get(HOLLOW)!.stages[0]!.objectives) if (o.kind === 'reach') s = flyTo(content, s, o.x, o.y, 15);
  s = steps(content, s, HOLD, 1);
  s = flyTo(content, s, site.x, site.y, site.manageRadius - 25);
  s = must(content, s, { type: 'Claim', site: site.id });
  s = must(content, s, { type: 'Build', def: 'building.industry.refinery', socket: 0 });
  s = must(content, s, { type: 'Build', def: 'building.power.solar-array', socket: 1 });
  s = must(content, s, { type: 'Build', def: 'building.storage.depot', socket: 2 });
  s = must(content, s, { type: 'SetRecipe', building: s.colonies[0]!.buildings[0]!.id, recipe: 'recipe.ferrite-plates' });
  s = mineUntil(s, FERRITE, 16);
  s = flyTo(content, s, site.x, site.y, site.manageRadius - 25);
  s = must(content, s, { type: 'Transfer', resource: FERRITE, units: s.cargo[FERRITE]!, direction: 'to-colony' });
  s = steps(content, s, HOLD, 4 * 12 * SECOND + 10);
  // Ivo's registration call; reading it completes 1.3, which starts 2.1 (and its transmission waits behind it).
  expect(s.comms).toEqual(['dialogue.ivo.registered']);
  s = must(content, s, { type: 'OpenComms' });
  s = say(s, 'thanks');
  expect(s.missions.completed).toContain(HOLLOW);
  chapterOneDone = s;
  return s;
}

// ---------- 2.1 More Than One Pair of Hands ----------

let handsDone: GameState | null = null;

function moreHands(): GameState {
  if (handsDone) return handsDone;
  let s = chapterOne();
  expect(s.missions.active[HANDS]).toBeDefined();
  expect(s.missions.pinned).toBe(HANDS);
  expect(s.colonies[0]!.grants['building.industry.drone-bay']).toBe(1);
  expect(s.comms).toEqual(['dialogue.ivo.drone-bay']);
  s = readComms(s, { 'dialogue.ivo.drone-bay': ['drones', 'ok'] });

  // The starter parts grant: the bay is free.
  s = flyTo(content, s, site.x, site.y, site.manageRadius - 25);
  const credits = s.credits;
  const plates = s.colonies[0]!.storage[PLATES] ?? 0;
  const events: GameEvent[] = [];
  const built = applyCommand(content, s, cmd({ type: 'Build', def: 'building.industry.drone-bay', socket: 3 }));
  if (!built.ok) throw new Error(built.detail);
  s = built.value.state;
  events.push(...built.value.events);
  expect(s.credits).toBe(credits);
  expect(s.colonies[0]!.storage[PLATES] ?? 0).toBe(plates);
  // The Union's two basic drones are in the cradles.
  expect(events.filter((e) => e.type === 'DroneGiven')).toEqual([
    { type: 'DroneGiven', def: 'drone.mining.mk1', site: site.id, drone: 'drone.instance.1', credits: 0 },
    { type: 'DroneGiven', def: 'drone.cargo.mk1', site: site.id, drone: 'drone.instance.2', credits: 0 },
  ]);
  expect(nextObjective(content, s, HANDS)!.id).toBe('deploy-miner');
  expect(selectHud(content, s).objective).toBe('More Than One Pair of Hands: Send a mining drone to cut ore (MANAGE at your rock)');
  expect(missionMarkers(content, s)).toContainEqual({ x: site.x, y: site.y, label: 'Send a mining drone to cut ore (MANAGE at your rock)', kind: 'site' });

  s = must(content, s, { type: 'AssignDrone', drone: 'drone.instance.1', task: { kind: 'mine', resource: FERRITE } });
  s = must(content, s, { type: 'AssignDrone', drone: 'drone.instance.2', task: { kind: 'sell', resource: PLATES, station: dock.id } });
  expect(nextObjective(content, s, HANDS)!.id).toBe('first-load');

  // Watch one cycle from the station: the first load sold finishes the mission and pays once.
  s = dockAt(s, dock);
  const before = s.credits;
  const watch: GameEvent[] = [];
  s = waitFor(s, (x) => x.missions.completed.includes(HANDS), 120, watch);
  const sold = watch.filter((e) => e.type === 'DroneSold').reduce((n, e) => n + (e.type === 'DroneSold' ? e.credits : 0), 0);
  expect(watch.filter((e) => e.type === 'MissionCompleted')).toEqual([{ type: 'MissionCompleted', mission: HANDS }]);
  expect(s.credits).toBe(before + sold + 1200);
  s = steps(content, s, HOLD, 5 * SECOND);
  expect(s.missions.completed.filter((m) => m === HANDS)).toHaveLength(1);
  // Ivo reports; Brrk calls about the Ember Run, which opened by itself (Cinder is open since 1.3).
  expect(s.comms.slice(0, 2)).toEqual(['dialogue.ivo.drones-working', 'dialogue.brrk.ember-run']);
  expect(s.missions.active[EMBER]).toBeDefined();
  assertInvariants(content, s);
  handsDone = s;
  return s;
}

describe('chapter 2.1, More Than One Pair of Hands', () => {
  it('starts when Hollow-17 completes, grants the bay, supplies two drones, and pays 1,200 Cr once after one delivery', () => {
    const s = moreHands();
    expect(s.missions.completed.slice(-2)).toEqual([HOLLOW, HANDS]);
    expect(s.colonies[0]!.drones.map((d) => d.def)).toEqual(['drone.mining.mk1', 'drone.cargo.mk1']);
    expect(s.colonies[0]!.grants['building.industry.drone-bay'] ?? 0).toBe(0);
  });

  it('a player who already filled the cradles reassigns their own drones and is paid the two drones in credits', () => {
    let s = chapterOne();
    s = readComms(s);
    s = flyTo(content, s, site.x, site.y, site.manageRadius - 25);
    // An earlier bay, full of bought drones, before the Union's parts arrive.
    const colony = s.colonies[0]!;
    const own = [0, 1].map((i) => ({ id: `drone.instance.${colony.nextDrone + i}`, def: i === 0 ? 'drone.mining.mk1' : 'drone.cargo.mk1', task: null, phase: 'home' as const, status: 'idle' as const, rock: null, x: site.x, y: site.y, heading: 0, cargo: {}, accumulator: 0 }));
    s = { ...s, colonies: [{ ...colony, drones: own, nextDrone: colony.nextDrone + 2, buildings: [...colony.buildings, { id: `building.instance.${colony.nextBuilding}`, def: 'building.industry.drone-bay', socket: 4, recipe: null, reserved: null, progress: 0, route: null, yard: null }], nextBuilding: colony.nextBuilding + 1 }] };
    const credits = s.credits;
    const events: GameEvent[] = [];
    s = steps(content, s, HOLD, 1, events);
    // The bay objective is met by the bay already standing; the cradles are full, so each drone comes as its price.
    expect(events.filter((e) => e.type === 'DroneGiven')).toEqual([
      { type: 'DroneGiven', def: 'drone.mining.mk1', site: null, drone: null, credits: 1250 },
      { type: 'DroneGiven', def: 'drone.cargo.mk1', site: null, drone: null, credits: 900 },
    ]);
    expect(s.credits).toBe(credits + 2150);
    // The grant is still owed: the next bay is free.
    expect(s.colonies[0]!.grants['building.industry.drone-bay']).toBe(1);
    s = must(content, s, { type: 'AssignDrone', drone: own[0]!.id, task: { kind: 'mine', resource: FERRITE } });
    s = must(content, s, { type: 'AssignDrone', drone: own[1]!.id, task: { kind: 'sell', resource: PLATES, station: dock.id } });
    expect(nextObjective(content, s, HANDS)!.id).toBe('first-load');
  });
});

// ---------- 2.2 The Ember Run ----------

/** Read the calls, buy fuel and coolant, fly to Cinder, meet Tikk-of-Two, then on to the Ember Ring and Dory. */
function toDory(): GameState {
  let s = moreHands();
  // Brrk remembers the free help in chapter 1 (a comms entry chosen by flag).
  s = readComms(s, { 'dialogue.ivo.drones-working': ['next', 'brrk'] });
  expect(s.flags['dialogue.done.dialogue.brrk.ember-run']).toBe(true);
  expect(s.resolvedChoices['dialogue.brrk.ember-run/favour']).toBe('uncle');
  expect(s.missions.pinned).toBe(EMBER);
  s = buy(s, FUEL, 2);
  s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
  s = jump(s, 'gate.dock-nine.shale');
  s = travel(s, [[-3600, -2600], [2000, -2900], [4900, 700]]);
  s = jump(s, 'gate.shale.cinder-lane');
  expect(s.sectorId).toBe(foundry.id);
  expect(visibleContacts(foundry, s).map((c) => c.id)).toEqual([tikk.id]);
  s = dockAt(s, exchange);
  s = buy(s, COOLANT, 10);
  s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
  // The port's pods face west (M7-STATION-02): round them to the south, as a pilot would, rather than through the hull.
  s = travel(s, [[-420, 300], [tikk.x, tikk.y]], tikk.talkRadius - 20);
  s = must(content, s, { type: 'Talk', contact: tikk.id });
  expect(s.dialogue!.node).toBe('meet');
  s = say(say(s, 'options'), 'heat');
  s = say(s, 'ok');
  expect(nextObjective(content, s, EMBER)!.id).toBe('find-miner');
  expect(s.flags['ember.distress']).toBe(true);
  s = jump(s, 'gate.foundry.ember');
  expect(visibleContacts(ember, s).map((c) => c.id)).toEqual([dory.id]);
  expect(missionMarkers(content, s)).toEqual([{ x: -2100, y: -1440, label: 'Find the stranded miner by the west vent in the Ember Ring', kind: 'waypoint' }]);
  s = travel(s, [[-3400, -300], [dory.x - 40, dory.y + 40]], 15);
  s = must(content, s, { type: 'Talk', contact: dory.id });
  expect(s.dialogue).toEqual({ id: 'dialogue.dory.stranded', node: 'plea' });
  return s;
}

/** Hand the copper over in two loads of forty, then take the laser. */
function copperRun(state: GameState): GameState {
  let s = state;
  s = jump(s, 'gate.ember.foundry');
  s = mineUntil(s, COPPER, 40);
  s = travel(s, [[tikk.x, tikk.y]], tikk.talkRadius - 20);
  s = must(content, s, { type: 'Talk', contact: tikk.id });
  expect(s.dialogue!.node).toBe('check');
  s = say(say(s, 'forty'), 'unload');
  expect(s.flags['ember.copper-1']).toBe(true);
  s = mineUntil(s, COPPER, 40);
  s = travel(s, [[tikk.x, tikk.y]], tikk.talkRadius - 20);
  s = must(content, s, { type: 'Talk', contact: tikk.id });
  expect(s.dialogue!.node).toBe('check-2');
  return say(say(s, 'forty'), 'unload');
}

/** Salvage the hauler's beacon and chart both vent rims (each one inside a burning vent), in and out. */
function reconRun(state: GameState): GameState {
  let s = state;
  s = travel(s, [[-600, 300], [2700, 100], [hauler.x, hauler.y]], 40);
  s = must(content, s, { type: 'Salvage', landmark: hauler.id });
  const rims: [number, number, string, readonly (readonly [number, number])[]][] = [
    // Since the sector doubled (M6-WORLD-SCALE) the rims and their last approach move with their vents (which kept
    // their size); the open-space points on the way double.
    [1300, -1870, 'hazard.ember.vent-2', [[1800, -300], [1300, -1650]]],
    [3600, 1510, 'hazard.ember.vent-4', [[1300, -1200], [2600, 300], [3600, 1230]]],
  ];
  for (const [x, y, vent, approach] of rims) {
    s = travel(s, approach, 30);
    const shield = s.combat.shield;
    s = flyTo(content, s, x, y, 25);
    // The rim is inside the vent: it burns while you chart it.
    expect(hazardAt(content, s, s.ship.x, s.ship.y)?.id).toBe(vent);
    expect(s.combat.shield).toBeLessThan(shield);
    s = travel(s, [approach.at(-1)!], 30);
  }
  return s;
}

describe('chapter 2.2, The Ember Run', () => {
  it('rescue Dory with coolant (Union standing), then the copper route: two loads of forty, a laser, 2,000 Cr once', () => {
    let s = toDory();
    const union = s.reputation['faction.belt-union'] ?? 0;
    expect(selectDialogue(content, s)!.choices.map((c) => c.locked)).toEqual([null, null, null]);
    s = say(s, 'rescue');
    s = say(s, 'bye');
    expect(s.reputation['faction.belt-union']).toBe(union + 10);
    expect(s.cargo[COOLANT] ?? 0).toBe(0);
    expect(s.flags['dory.rescued']).toBe(true);
    // She leaves under her own power.
    expect(visibleContacts(ember, s).map((c) => c.id)).toEqual([]);
    expect(nextObjective(content, s, EMBER)!.id).toBe('copper-1');
    // Until a route is started the HUD names both, not just the first.
    expect(selectHud(content, s).objective).toBe('The Ember Run: Deliver 80 copper ore, or recon the vents instead');
    // Both routes are in the journal, the shared part first.
    const journal = selectJournal(content, s).active.find((m) => m.id === EMBER)!;
    expect(journal.objectives.map((o) => [o.id, o.route])).toEqual([
      ['copper-1', 'Deliver 80 copper ore'],
      ['copper-2', 'Deliver 80 copper ore'],
      ['beacon', 'Recon the vents instead'],
      ['north-rim', 'Recon the vents instead'],
      ['great-rim', 'Recon the vents instead'],
    ]);

    const klykk = s.reputation['faction.klykk-mutual'] ?? 0;
    s = copperRun(s);
    expect(s.cargo[COPPER] ?? 0).toBe(0);
    expect(s.dialogue!.node).toBe('tools');
    const credits = s.credits;
    const r = applyCommand(content, s, cmd({ type: 'ResolveChoice', dialogue: 'dialogue.tikk.ember-run', node: 'tools', choice: 'laser' }));
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.events).toContainEqual({ type: 'MissionCompleted', mission: EMBER });
    s = say(r.value.state, 'klik');
    expect(s.missions.completed).toContain(EMBER);
    expect(s.credits).toBe(credits + 2000);
    expect(s.reputation['faction.klykk-mutual']).toBe(klykk + 5);
    expect(Object.values(s.modules).filter((m) => m === 'module.mining.laser-mk2')).toHaveLength(2);
    // The copper route was the one taken; Second Seat begins.
    expect(s.missions.active[SEAT]).toBeDefined();
    // Tikk has moved on.
    s = must(content, s, { type: 'Talk', contact: tikk.id });
    expect(s.dialogue!.node).toBe('after');
    assertInvariants(content, s);
  });

  it('claim Dory ore (no standing change), then the recon route through the heat: a scanner, 2,000 Cr once', () => {
    let s = toDory();
    const union = s.reputation['faction.belt-union'] ?? 0;
    const copper = s.cargo[COPPER] ?? 0;
    s = say(s, 'claim');
    s = say(s, 'bye');
    expect(s.cargo[COPPER]).toBe(copper + 30);
    expect(s.reputation['faction.belt-union'] ?? 0).toBe(union);
    expect(s.flags['dory.claimed']).toBe(true);
    expect(visibleContacts(ember, s)).toEqual([]);

    s = reconRun(s);
    // The heat burned, but the ship was not towed.
    expect(s.sectorId).toBe(ember.id);
    expect(s.missions.active[EMBER]!.stage).toBe(3);
    expect(s.flags['ember.recon-in']).toBe(true);
    expect(nextObjective(content, s, EMBER)!.id).toBe('collect');

    // Save and reload mid-chapter: progress and the route outcome survive, and the mission still pays once.
    const back = decodeSave(encodeSave(s, 7, 1_800_000_000_000), content);
    if (!back.ok) throw new Error(back.detail);
    expect(back.value.state.missions).toEqual(s.missions);
    s = back.value.state;

    s = jump(s, 'gate.ember.foundry');
    s = travel(s, [[tikk.x, tikk.y]], tikk.talkRadius - 20);
    const before = s.credits;
    s = must(content, s, { type: 'Talk', contact: tikk.id });
    expect(s.dialogue!.node).toBe('recon-pay');
    s = say(say(say(s, 'fee'), 'scanner'), 'klik');
    expect(s.missions.completed).toContain(EMBER);
    expect(s.credits).toBe(before + 2000);
    expect(Object.values(s.modules)).toContain('module.utility.survey-scanner');
    s = steps(content, s, HOLD, 3 * SECOND);
    expect(s.missions.completed.filter((m) => m === EMBER)).toHaveLength(1);
    assertInvariants(content, s);
  });

  it('Dory explains how to help when you have no coolant, and claiming needs room in the hold', () => {
    let s = toDory();
    s = { ...s, cargo: { [FERRITE]: shipStats(content, s).cargoCapacity } };
    expect(selectDialogue(content, s)!.choices.map((c) => c.locked)).toEqual(['Needs 10 coolant in the hold (0/10)', `Needs 30 free cargo space (0 free)`, null]);
    s = say(s, 'later');
    s = say(s, 'ok');
    expect(s.flags['dory.resolved']).toBeUndefined();
    // She is still there, and the conversation opens at the same plea.
    s = must(content, s, { type: 'Talk', contact: dory.id });
    expect(s.dialogue!.node).toBe('plea');
  });
});

// ---------- 2.3 Second Seat ----------

/** From the end of 2.2 (copper route, laser kept spare), back to Dock Nine for the hangar. */
function toDockNine(): GameState {
  let s = toDory();
  s = say(say(s, 'rescue'), 'bye');
  s = copperRun(s);
  s = say(say(s, 'laser'), 'klik');
  expect(s.missions.pinned).toBe(SEAT);
  expect(s.comms).toContain('dialogue.mara.second-seat');
  s = readComms(s, { 'dialogue.mara.second-seat': ['where', 'ok'] });
  s = travel(s, [[-3700, 0]], 40);
  s = must(content, s, { type: 'Jump', gate: 'gate.foundry.anchor-lane' });
  s = travel(s, [[2000, -2900], [-3600, -2600], [-4900, 0]], 40);
  s = must(content, s, { type: 'Jump', gate: 'gate.shale.anchor' });
  expect(s.sectorId).toBe(dockNine.id);
  return s;
}

/** Fit the spare laser to the parked hull, crew it, send it mining, and wait for its first load to sell. */
function crewAndShip(state: GameState, ship: string): GameState {
  let s = state;
  const flown = s.activeShipId;
  s = must(content, s, { type: 'SwitchShip', ship });
  s = must(content, s, { type: 'Install', slot: 'mining-1', instance: instanceOf(s, 'module.mining.laser-mk2'), expectedFitVersion: s.fitVersion });
  s = must(content, s, { type: 'SwitchShip', ship: flown });
  expect(nextObjective(content, s, SEAT)!.id).toBe('hire');
  s = must(content, s, { type: 'HireCaptain', ship });
  s = must(content, s, { type: 'AssignJob', ship, order: { kind: 'mine', sector: dockNine.id, resource: FERRITE } });
  expect(nextObjective(content, s, SEAT)!.id).toBe('first-shipment');
  const before = s.credits;
  const events: GameEvent[] = [];
  s = waitFor(s, (x) => x.missions.completed.includes(SEAT), 240, events);
  const sold = events.reduce((n, e) => n + (e.type === 'FleetSold' || e.type === 'DroneSold' ? e.credits : 0), 0);
  expect(s.credits).toBe(before + sold + 2500);
  expect(events.filter((e) => e.type === 'MissionCompleted')).toEqual([{ type: 'MissionCompleted', mission: SEAT }]);
  expect(s.comms).toContain('dialogue.mara.first-shipment');
  return s;
}

describe('chapter 2.3, Second Seat', () => {
  it("Mara's Burro lease: 1,500 Cr down, a bare Burro at Dock Nine; crew it, mine, one load sold, 2,500 Cr once", () => {
    let s = toDockNine();
    s = travel(s, [[mara.x, mara.y]], mara.talkRadius - 20);
    // Earned, not topped up: 2.1 and 2.2 paid enough for the lease.
    expect(s.credits).toBeGreaterThanOrEqual(1500);
    s = must(content, s, { type: 'Talk', contact: mara.id });
    expect(s.dialogue!.node).toBe('seat');
    s = say(s, 'catch');
    s = say(s, 'ok');
    s = must(content, s, { type: 'Talk', contact: mara.id });
    const credits = s.credits;
    s = say(say(s, 'lease'), 'thanks');
    const burro = s.hangar.find((sh) => sh.hullId === 'hull.union.burro')!;
    expect(burro).toMatchObject({ station: dock.id, fit: {}, job: null });
    expect(s.credits).toBe(credits - 1500);
    expect(nextObjective(content, s, SEAT)!.id).toBe('hire');
    // The lease is offered once.
    s = must(content, s, { type: 'Talk', contact: mara.id });
    expect(s.dialogue!.node).toBe('after');
    s = say(s, 'fine');
    s = dockAt(s, dock);
    s = crewAndShip(s, burro.id);
    s = readComms(s, { 'dialogue.mara.first-shipment': ['warm', 'now', 'ready'] });
    expect(s.missions.completed.slice(-3)).toEqual([HANDS, EMBER, SEAT]);
    // Chapter 2 is complete, the Drift lane is open, and chapter 3 begins (chapter3.test.ts plays it).
    expect(s.flags['unlock.drift']).toBe(true);
    expect(activeMain(content, s)).toEqual(['mission.ch3.freeport-passage']);
    assertInvariants(content, s);
  });

  it('or buy a hull at the broker; a medium hull can work in chapter two (three command points)', () => {
    let s = dockAt(toDockNine(), dock);
    // A top-up so a medium hull is affordable: this case is about command points, not prices.
    s = { ...s, credits: Math.max(s.credits, 20_000) };
    expect(campaignChapter(content, s)).toBe(2);
    expect(commandPoints(content, s)).toBe(3);
    expect(selectHangar(content, s)!.commandPoints.total).toBe(3);
    s = must(content, s, { type: 'BuyHull', hull: 'hull.union.mole' });
    const mole = s.hangar.find((sh) => sh.hullId === 'hull.union.mole')!;
    expect(nextObjective(content, s, SEAT)!.id).toBe('hire');
    s = crewAndShip(s, mole.id);
    assertInvariants(content, s);
  });
});

// ---------- The new rules, one at a time ----------

/** A state on a given stage of a chapter 2 mission, with nothing counted yet. */
function onStage(base: GameState, mission: string, stage: number): GameState {
  return { ...base, missions: { ...base.missions, active: { [mission]: { stage, counts: {}, done: [], missed: [], startedTick: 0 } }, pinned: mission } };
}

const parkedPipit = (i: number) => ({ id: `ship.instance.${20 + i}`, hullId: 'hull.vela.pipit', name: 'Pipit', fit: {}, fitVersion: 1, openedSpots: [], spotFees: {}, fireModes: {}, livery: 'livery.standard', hull: 95_000, station: dock.id, job: null });

describe('chapter 2 objective kinds', () => {
  it('drones count only drones of the role that have a task', () => {
    const base = onStage(moreHands(), HANDS, 1);
    const idle = { ...base, colonies: [{ ...base.colonies[0]!, drones: base.colonies[0]!.drones.map((d) => ({ ...d, task: null })) }] };
    expect(nextObjective(content, stepMissions(content, idle, []), HANDS)!.id).toBe('deploy-miner');
    const minerOnly = { ...idle, colonies: [{ ...idle.colonies[0]!, drones: idle.colonies[0]!.drones.map((d) => (d.def === 'drone.mining.mk1' ? { ...d, task: { kind: 'mine' as const, resource: FERRITE } } : d)) }] };
    const s = stepMissions(content, minerOnly, []);
    expect(s.missions.active[HANDS]!.done).toEqual(['deploy-miner']);
    expect(nextObjective(content, s, HANDS)!.id).toBe('deploy-hauler');
  });

  it('a drone delivery counts only cargo-drone sales: not the player selling, not a fleet ship', () => {
    const base = onStage(moreHands(), HANDS, 2);
    const s = stepMissions(content, base, [
      { type: 'Sold', station: 'station.anchor.dock-nine', resource: PLATES, units: 30, credits: 600, fee: 0 },
      { type: 'FleetSold', ship: 'ship.instance.2', station: 'station.anchor.dock-nine', site: site.id, resource: PLATES, units: 30, credits: 600 },
    ]);
    expect(s.missions.active[HANDS]!.counts).toEqual({});
    const done = stepMissions(content, s, [{ type: 'DroneSold', site: site.id, drone: 'drone.instance.2', resource: PLATES, units: 30, credits: 600 }]);
    expect(done.missions.completed).toContain(HANDS);
  });

  it('ships, captains and fleet jobs read the hangar: a captain on the flown ship or a hauling job does not count for a mining job', () => {
    let s = onStage(moreHands(), SEAT, 0);
    expect(stepMissions(content, s, []).missions.active[SEAT]!.stage).toBe(0);
    const parked = { id: 'ship.instance.9', hullId: 'hull.union.burro', name: 'Burro', fit: {}, fitVersion: 1, openedSpots: [], spotFees: {}, fireModes: {}, livery: 'livery.standard', hull: 170_000, station: dock.id, job: null };
    s = stepMissions(content, { ...s, hangar: [parked] }, []);
    expect(s.missions.active[SEAT]!.stage).toBe(1);
    s = stepMissions(content, { ...s, flags: { ...s.flags, [`captain.${s.activeShipId}`]: true } }, []);
    expect(s.missions.active[SEAT]!.done).toEqual([]);
    s = stepMissions(content, { ...s, flags: { ...s.flags, 'captain.ship.instance.9': true } }, []);
    expect(s.missions.active[SEAT]!.done).toEqual(['hire']);
    const hauling = { ...parked, job: { order: { kind: 'haul' as const, resource: PLATES, site: site.id }, phase: 'outbound' as const, ticks: 0, cargo: {}, recalled: false, profit: 0 } };
    s = stepMissions(content, { ...s, hangar: [hauling] }, []);
    expect(s.missions.active[SEAT]!.stage).toBe(1);
    const mining = { ...parked, job: { order: { kind: 'mine' as const, sector: dockNine.id, resource: FERRITE }, phase: 'outbound' as const, ticks: 0, cargo: {}, recalled: false, profit: 0 } };
    s = stepMissions(content, { ...s, hangar: [mining] }, []);
    expect(s.missions.active[SEAT]!.stage).toBe(2);
    expect(missionMarkers(content, { ...s, sectorId: dockNine.id })).toEqual([{ x: dock.x, y: dock.y, label: 'Wait for its first load to sell', kind: 'site' }]);
  });

  it('a stage with routes completes on whichever route finishes, applies only its effects, and drops the other', () => {
    const base = onStage(moreHands(), EMBER, 2);
    const half = stepMissions(content, { ...base, flags: { ...base.flags, 'ember.copper-1': true, [`salvaged.${hauler.id}`]: true } }, []);
    expect(half.missions.active[EMBER]!.stage).toBe(2);
    // One objective done on each route: the HUD follows the first listed.
    expect(nextObjective(content, half, EMBER)!.id).toBe('copper-2');
    const events: GameEvent[] = [];
    const s = stepMissions(content, { ...half, flags: { ...half.flags, 'ember.copper-2': true } }, events);
    expect(s.missions.active[EMBER]!.stage).toBe(3);
    expect(s.missions.active[EMBER]!.missed).toEqual([]);
    expect(s.flags['ember.recon-in']).toBeUndefined();
    expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: EMBER, stage: 'run', route: 'copper' });
    // The recon route instead: further along, so the HUD follows it; its effect tells Tikk.
    const recon = stepMissions(content, { ...base, sectorId: ember.id, ship: { ...base.ship, x: 1300, y: -1870 }, flags: { ...base.flags, [`salvaged.${hauler.id}`]: true } }, []);
    expect(recon.missions.active[EMBER]!.done).toEqual(['beacon', 'north-rim']);
    expect(nextObjective(content, recon, EMBER)!.id).toBe('great-rim');
    const charted = stepMissions(content, { ...recon, ship: { ...recon.ship, x: 3600, y: 1510 } }, []);
    expect(charted.missions.active[EMBER]!.stage).toBe(3);
    expect(charted.flags['ember.recon-in']).toBe(true);
  });

  it('the campaign chapter follows the primary missions reached, and command points with it', () => {
    const fresh = createNewGame(content);
    expect(campaignChapter(content, fresh)).toBe(1);
    expect(commandPoints(content, fresh)).toBe(1);
    expect(campaignChapter(content, chapterOne())).toBe(2);
    expect(commandPoints(content, chapterOne())).toBe(3);
  });
});

describe('chapter 2 effects and choice requirements', () => {
  it('credits, cargo space and a free berth lock a choice with the reason', () => {
    const s = moreHands();
    expect(choiceBlocker(content, { ...s, credits: 1499 }, [{ type: 'credits', amount: 1500 }])).toBe('Needs 1,500 Cr');
    expect(choiceBlocker(content, { ...s, credits: 1500 }, [{ type: 'credits', amount: 1500 }])).toBeNull();
    const cap = shipStats(content, s).cargoCapacity;
    expect(choiceBlocker(content, { ...s, cargo: { [FERRITE]: cap - 29 } }, [{ type: 'space', units: 30 }])).toBe('Needs 30 free cargo space (29 free)');
    expect(choiceBlocker(content, { ...s, hangar: [0, 1, 2, 3, 4].map(parkedPipit) }, [{ type: 'berth' }])).toMatch(/hangar is full/);
    expect(choiceBlocker(content, { ...s, hangar: [0, 1, 2, 3].map(parkedPipit) }, [{ type: 'berth' }])).toBeNull();
  });

  it('giveCargo fills the hold as far as it has room; giveHull never overdraws or overfills', () => {
    const s = moreHands();
    const cap = shipStats(content, s).cargoCapacity;
    const events: GameEvent[] = [];
    const full = applyEffects(content, { ...s, cargo: { [FERRITE]: cap - 5 } }, [{ type: 'giveCargo', resource: COPPER, units: 30 }], events);
    expect(full.cargo[COPPER]).toBe(5);
    expect(events).toEqual([{ type: 'GoodsGiven', resource: COPPER, toStorage: 0, toHold: 5 }]);
    const lease = { type: 'giveHull' as const, hull: 'hull.union.burro', station: dock.id, price: 1500 };
    const poor = { ...s, credits: 1499 };
    expect(applyEffects(content, poor, [lease], [])).toBe(poor);
    const crowded = { ...s, credits: 9000, hangar: [0, 1, 2, 3, 4].map(parkedPipit) };
    expect(applyEffects(content, crowded, [lease], [])).toBe(crowded);
    const given: GameEvent[] = [];
    const leased = applyEffects(content, { ...s, credits: 9000 }, [lease], given);
    expect(leased.credits).toBe(7500);
    expect(leased.hangar.at(-1)).toMatchObject({ hullId: 'hull.union.burro', station: dock.id, fit: {}, job: null, hull: 170_000 });
    expect(given).toEqual([{ type: 'HullGiven', ship: `ship.instance.${s.nextShip}`, hull: 'hull.union.burro', station: dock.id, credits: 1500 }]);
  });

  it('a building grant needs a claim; a drone with no free cradle comes as its price', () => {
    const fresh = createNewGame(content);
    expect(applyEffects(content, fresh, [{ type: 'grantBuilding', building: 'building.industry.drone-bay', site: null }], [])).toBe(fresh);
    const events: GameEvent[] = [];
    const paid = applyEffects(content, fresh, [{ type: 'giveDrone', drone: 'drone.cargo.mk1', site: null }], events);
    expect(paid.credits).toBe(fresh.credits + 900);
    expect(events).toEqual([{ type: 'DroneGiven', def: 'drone.cargo.mk1', site: null, drone: null, credits: 900 }]);
  });

  it('a contact can leave with a flag, and a transmission opens at a flag-chosen entry', () => {
    const s = chapterOne();
    expect(visibleContacts(ember, s).map((c) => c.id)).toEqual([]);
    expect(visibleContacts(ember, { ...s, flags: { ...s.flags, 'ember.distress': true } }).map((c) => c.id)).toEqual([dory.id]);
    expect(visibleContacts(ember, { ...s, flags: { ...s.flags, 'ember.distress': true, 'dory.gone': true } })).toEqual([]);
    const call = content.dialogues.get('dialogue.brrk.ember-run')!;
    expect(openingNode(call, { ...s, flags: {} })).toBe('hello');
    expect(openingNode(call, { ...s, flags: { 'brrk.helped-paid': true } })).toBe('balanced');
    expect(openingNode(call, { ...s, flags: { 'brrk.shared-sandwich': true } })).toBe('sandwich');
  });
});

describe('transmission replay with flag-chosen openings', () => {
  it("replays Brrk's call from the opening the player heard, not the dialogue's default start", () => {
    const s = chapterOne();
    // A pilot who helped Brrk for free hears the "favour" opening; the replay must start there.
    const heard: GameState = { ...s, flags: { ...s.flags, 'brrk.helped-free': true, 'dialogue.done.dialogue.brrk.ember-run': true }, resolvedChoices: { ...s.resolvedChoices, 'dialogue.brrk.ember-run/favour': 'uncle', 'dialogue.brrk.ember-run/job': 'go' } };
    const call = content.dialogues.get('dialogue.brrk.ember-run')!;
    const log = selectTransmissionLog(content, heard).find((t) => t.id === call.id)!;
    expect(log.firstLine.length).toBeGreaterThan(0);
    expect(call.nodes['favour']!.text.startsWith(log.firstLine.replace(/…$/, ''))).toBe(true);
    const replay = selectTransmissionReplay(content, heard, call.id)!;
    expect(replay.lines[0]!.text).toBe(call.nodes['favour']!.text);
    expect(replay.lines.map((l) => l.reply)).toEqual([call.nodes['favour']!.choices.find((c) => c.id === 'uncle')!.text, call.nodes['job']!.choices.find((c) => c.id === 'go')!.text]);
  });
});

describe('chapter 2 content validation', () => {
  type Choice = { id: string; requires?: unknown[]; effects: unknown[] };
  type Raw = {
    missions: { missions: { id: string; rewards: unknown[]; stages: { id: string; routes?: { id: string; text: string }[]; objectives: Record<string, unknown>[] }[] }[] };
    dialogues: { id: string; nodes: Record<string, { choices: Choice[] }> }[];
    drones: { drones: { role: string }[] };
  };
  const failure = (mutate: (r: Raw) => void): string => {
    const r = rawContent();
    mutate(r as unknown as Raw);
    try {
      loadContent(r);
      return '';
    } catch (e) {
      return String(e);
    }
  };
  const mission = (r: Raw, id: string) => r.missions.missions.find((m) => m.id === id)!;
  const choice = (r: Raw, dialogue: string, node: string, id: string) => r.dialogues.find((d) => d.id === dialogue)!.nodes[node]!.choices.find((c) => c.id === id)!;

  it('the shipped chapter 2 loads', () => {
    expect(failure(() => {})).toBe('');
    expect([...content.missions.keys()].slice(3, 6)).toEqual([HANDS, EMBER, SEAT]);
  });

  it('refuses goods or hulls handed over without the check the player sees, or outside dialogue, and unknown grants', () => {
    const message = failure((r) => {
      delete choice(r, 'dialogue.dory.stranded', 'claim', 'bye').requires;
      choice(r, 'dialogue.mara.empty-rock', 'lease', 'thanks').requires = [{ type: 'credits', amount: 1000 }];
      mission(r, SEAT).rewards.push({ type: 'giveCargo', resource: COPPER, units: 5 });
      mission(r, HANDS).rewards.push({ type: 'giveDrone', drone: 'drone.nope' }, { type: 'grantBuilding', building: 'building.nope' });
    });
    expect(message).toMatch(/dory\.stranded\/claim\/bye: gives resource\.copper-ore without requiring the space/);
    expect(message).toMatch(/lease\/thanks: gives a hull without requiring a berth/);
    expect(message).toMatch(/lease\/thanks: sells a hull without requiring the credits/);
    expect(message).toMatch(/second-seat rewards: giveCargo belongs on a dialogue choice/);
    expect(message).toMatch(/gives unknown drone\.nope/);
    expect(message).toMatch(/grants unknown building\.nope/);
  });

  it('refuses a single route, a route with nothing required, and an objective on an unknown route', () => {
    const message = failure((r) => {
      const run = mission(r, EMBER).stages[2]!;
      run.objectives[0]!.route = 'convoy';
      for (const o of run.objectives) if (o.route === 'recon') o.optional = true;
      mission(r, HANDS).stages[0]!.routes = [{ id: 'only', text: 'The only way' }];
      mission(r, HANDS).stages[0]!.objectives[0]!.route = 'only';
    });
    expect(message).toMatch(/ember-run\/copper-1: unknown route convoy/);
    expect(message).toMatch(/ember-run\/run: route recon has no required objective/);
    expect(message).toMatch(/more-hands\/bay: a single route is not an alternative/);
  });

  it('refuses automation objectives the content cannot meet, and malformed new objectives', () => {
    const message = failure((r) => {
      r.drones.drones = r.drones.drones.filter((d) => d.role !== 'hauler');
    });
    expect(message).toMatch(/deploy-hauler: no drone has the role hauler/);
    expect(message).toMatch(/first-load: no drone can deliver/);
    // A "second" ship objective that asks for one ship, and a job kind that does not exist, fail the schema.
    expect(failure((r) => void (mission(r, SEAT).stages[0]!.objectives[0]!.count = 1))).not.toBe('');
    expect(failure((r) => void (mission(r, SEAT).stages[1]!.objectives[1]!.order = 'salvage'))).not.toBe('');
    expect(failure((r) => void (mission(r, HANDS).stages[2]!.objectives[0]!.by = 'player'))).not.toBe('');
  });
});
