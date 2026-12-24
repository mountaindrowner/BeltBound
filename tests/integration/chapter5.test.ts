import { describe, expect, it } from 'vitest';
import { missionMarkers } from '../../src/application/navigation.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { selectDialogue, selectExpeditions, selectHud, selectJournal, selectTransmissionLog } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { applyCommand, FUEL_CELL } from '../../src/domain/commands.ts';
import type { DialogueDef } from '../../src/domain/content-types.ts';
import { hullReach } from '../../src/domain/docking.ts';
import { expeditionOf } from '../../src/domain/expeditions.ts';
import { applyEffects, campaignChapter, nextObjective, objectiveStatus, openingNode } from '../../src/domain/missions.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { buildQuote, contractQuote } from '../../src/domain/shipyard.ts';
import type { GameEvent, GameState, StoredShip } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { enterSector, gateRoute, visibleContacts } from '../../src/domain/world.ts';
import { boughtSpot, fightFlagship } from './encounter-helpers.ts';
import { assertInvariants, cmd, flyTo, must, openWorld, rawContent, steps } from './helpers.ts';
import { lessonsDue } from '../../src/domain/tutorial.ts';

/**
 * Chapter 5, "The Great Haul" (masterplan v1.0 §10; v1.1 §10 "the Great Haul with cross-faction comedy, genuine
 * stakes and a choice of industrial cooperation vs solo opportunism"), end to end through real commands and fixed
 * ticks: 5.1 Tail of the Giant (the news, Auntie Ool's manifest, a launch refused and made, the tail crossed through
 * its moving bands, ice and xenon cut, the core tagged, the First Haul's cache), 5.2 A Thousand Tons (the compact or
 * solo terms; the haul under contract escort, by the fleet, by specimen and trip by trip; the Comet Maw fought or
 * decoyed; Mara's wager won and lost; Kade by how 4.3 ended) and 5.3 From Rock to Ship (a hull built, restored or
 * contracted at the Mutual's berth; sold or kept). Hauls are flown for real (gates, rocks, mining, docking) so the
 * haul times printed by the timing test are game minutes; raiders are held off for the long hauls (the skimmer
 * event is tested on its own). Colony stocks for 5.3's bills are put in storage as giveStorage (the production
 * chain itself is industry.test.ts).
 */

const content = bundledContent();
const HOLD = { thrust: { x: 0, y: 0 }, brake: true };
const SECOND = 30;
const MINUTE = 60 * SECOND;
const TAIL_GIANT = 'mission.ch5.tail-of-the-giant';
const TONS = 'mission.ch5.thousand-tons';
const ROCK = 'mission.ch5.rock-to-ship';
const CH1_4 = ['mission.ch1.broken-contract', 'mission.ch1.empty-rock', 'mission.ch1.hollow-17', 'mission.ch2.more-hands', 'mission.ch2.ember-run', 'mission.ch2.second-seat', 'mission.ch3.freeport-passage', 'mission.ch3.no-captain', 'mission.ch3.broken-armada', 'mission.ch4.ore-crown-dispute', 'mission.ch4.supply-line', 'mission.ch4.crownbreaker'];
const APPROACH = 'sector.pale.comet-approach';
const TAIL = 'sector.pale.tail-field';
const CORE = 'sector.pale.deep-core';
const HELIX_GATE = 'sector.kepler.helix-gate';
const DOCK_NINE = 'sector.anchor.dock-nine';
const EXP = 'expedition.great-haul';
const MAW = 'encounter.comet-maw';
const VOLATILE = 'resource.volatile-ice';
const XENON = 'resource.xenon-gas';
const SPECIMEN = 'resource.comet-specimen';
const COOLANT = 'resource.coolant';
const COMET_GOODS = [VOLATILE, XENON, 'resource.water-ice', SPECIMEN];
const HOME_SITE = 'site.anchor.first-claim';
const YARD = 'building.industry.shipyard';
const UNION = 'faction.belt-union';
const HELIX = 'faction.helix-consortium';
const KLYKK = 'faction.klykk-mutual';
const CHOIR = 'faction.choir-of-routes';
const PLUME = { x: -1800, y: 2600 };
const DRIFTS = { x: 3000, y: -2600 };
const R = (id: string): string => `resource.${id}`;

const sector = (id: string) => content.sectors.get(id)!;
const contactIn = (sec: string, id: string) => sector(sec).contacts.find((c) => c.id === id)!;
const landmark = (sec: string, id: string) => sector(sec).landmarks.find((l) => l.id === id)!;
const ool = contactIn(APPROACH, 'contact.auntie-ool');
const rill = contactIn(APPROACH, 'contact.rill');
const nimTave = contactIn(TAIL, 'contact.nim-tave');
const brrk = contactIn(DOCK_NINE, 'contact.brrk-of-seven');
const PLATES = ['landmark.maw-plate-west', 'landmark.maw-plate-north', 'landmark.maw-plate-east', 'landmark.maw-plate-south', 'landmark.maw-plate-heart'];

// ---------- Helpers ----------

/** Put the ship at rest at a point (a long haul inside one sector), then let one tick see it there. */
function at(s: GameState, x: number, y: number): GameState {
  return steps(content, { ...s, ship: { ...s.ship, x, y, vx: 0, vy: 0, throttle: 0 } }, HOLD, 1);
}
function leave(s: GameState): GameState {
  return s.dockedAt === null ? s : must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
}
function through(s: GameState, gateId: string): GameState {
  const g = sector(s.sectorId).gates.find((x) => x.id === gateId)!;
  return must(content, at(leave(s), g.x, g.y), { type: 'Jump', gate: g.id });
}
/** The gate route to a sector, jumping from inside each gate's ring (a long haul inside each sector). */
function go(s: GameState, to: string): GameState {
  let t = s;
  for (const g of gateRoute(content, t.sectorId, to)!) t = through(t, g);
  return t;
}
function dock(s: GameState): GameState {
  const st = sector(s.sectorId).stations[0]!;
  return must(content, must(content, flyTo(content, at(leave(s), st.x, st.y + st.collisionRadius + 120), st.x, st.y, st.dockRadius - 40), { type: 'Dock', station: st.id }), { type: 'SkipDocking' });
}
function say(s: GameState, choice: string): GameState {
  return must(content, s, { type: 'ResolveChoice', dialogue: s.dialogue!.id, node: s.dialogue!.node, choice });
}
function talk(s: GameState, contact: { id: string; x: number; y: number; talkRadius: number }, answers: readonly string[]): GameState {
  let t = leave(s);
  if (Math.hypot(t.ship.x - contact.x, t.ship.y - contact.y) > 600) t = at(t, contact.x - 250, contact.y + 60);
  t = flyTo(content, t, contact.x, contact.y, contact.talkRadius - 30);
  t = must(content, t, { type: 'Talk', contact: contact.id });
  for (const a of answers) t = say(t, a);
  return t;
}
/** Read every waiting transmission, answering with the given choices (or each node's first). */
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
function buy(s: GameState, resource: string, units: number): GameState {
  return must(content, s, { type: 'Buy', resource, units, quoteVersion: s.markets[s.dockedAt!]!.version });
}
/** Sell every comet good aboard that this station buys. */
function sellGoods(s0: GameState, events: GameEvent[] = []): GameState {
  let s = s0;
  for (const r of COMET_GOODS) {
    if ((s.cargo[r] ?? 0) === 0 || !sector(s.sectorId).stations[0]!.market[r]) continue;
    const out = applyCommand(content, s, cmd({ type: 'Sell', resource: r, units: s.cargo[r]!, quoteVersion: s.markets[s.dockedAt!]!.version }));
    if (!out.ok) throw new Error(out.detail);
    s = out.value.state;
    events.push(...out.value.events);
  }
  return s;
}
const calm = (s: GameState): GameState => ({ ...s, encounter: { ...s.encounter, nextSpawnTick: null } });
const used = (s: GameState): number => Object.values(s.cargo).reduce((n, u) => n + u, 0);
const free = (s: GameState): number => shipStats(content, s).cargoCapacity - used(s);

type Input = { thrust: { x: number; y: number }; brake: boolean };

/**
 * Where a pilot turns to fly round a station whose hull lies across the straight way (M7-STATION-05: Procession Watch's
 * procession pier reaches into the old straight line from the Drift lane to the Tail gate), or null when it is clear.
 */
function roundStation(s: GameState, x: number, y: number): { x: number; y: number } | null {
  for (const st of sector(s.sectorId).stations) {
    const reach = hullReach(st) + 60;
    const [ax, ay, bx, by] = [s.ship.x, s.ship.y, x, y];
    const len2 = (bx - ax) ** 2 + (by - ay) ** 2;
    const u = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((st.x - ax) * (bx - ax) + (st.y - ay) * (by - ay)) / len2));
    const [px, py] = [ax + (bx - ax) * u, ay + (by - ay) * u];
    const d = Math.hypot(px - st.x, py - st.y);
    if (d >= reach || Math.hypot(ax - st.x, ay - st.y) < reach || Math.hypot(bx - st.x, by - st.y) < reach) continue;
    // Out from the station through the nearest point of the way, a little past its reach.
    const [nx, ny] = d > 1 ? [(px - st.x) / d, (py - st.y) / d] : [-(by - ay) / Math.sqrt(len2), (bx - ax) / Math.sqrt(len2)];
    return { x: st.x + nx * reach * 1.2, y: st.y + ny * reach * 1.2 };
  }
  return null;
}

/** Fly (really, collecting events) straight at a point until within `within`, braking to rest. Raiders held off. */
function cruise(s0: GameState, x: number, y: number, within: number, events: GameEvent[] = []): GameState {
  const turn = roundStation(s0, x, y);
  let s = turn ? cruise(s0, turn.x, turn.y, 60, events) : s0;
  // A pilot's way round a rock in the way: no progress for two seconds, and it slides sideways for one.
  let mark = { tick: s.tick, d: Infinity };
  let sidestep = 0;
  let side = 1;
  for (let i = 0; i < 20 * MINUTE; i++) {
    const dx = x - s.ship.x;
    const dy = y - s.ship.y;
    const d = Math.hypot(dx, dy);
    const speed = Math.hypot(s.ship.vx, s.ship.vy);
    if (d <= within && speed < 8) break;
    if (s.tick - mark.tick >= 2 * SECOND) {
      if (mark.d - d < 20 && d > within) {
        sidestep = SECOND;
        side = -side;
      }
      mark = { tick: s.tick, d };
    }
    const brake = d <= within || (speed > 8 && d - within < (speed * speed) / (2 * 200) + 4);
    let input: Input = brake ? HOLD : { thrust: { x: dx / d, y: dy / d }, brake: false };
    if (sidestep > 0) {
      sidestep--;
      input = { thrust: { x: (-dy / d) * side * 0.9 - (dx / d) * 0.3, y: (dx / d) * side * 0.9 - (dy / d) * 0.3 }, brake: false };
    }
    const out = stepWorld(content, calm(s), input);
    s = out.state;
    events.push(...out.events);
    if (out.events.some((e) => e.type === 'ShipDisabled')) throw new Error(`towed in ${s0.sectorId} flying to ${x},${y}: ${JSON.stringify(out.events.map((e) => e.type))}`);
  }
  if (Math.hypot(x - s.ship.x, y - s.ship.y) > within + 5) throw new Error(`cruise fell short in ${s.sectorId}: at ${Math.round(s.ship.x)},${Math.round(s.ship.y)} for ${x},${y}`);
  return s;
}
/** Fly (really) through the gates to a sector. */
function flyGates(s0: GameState, to: string, events: GameEvent[] = []): GameState {
  let s = leave(s0);
  for (const gid of gateRoute(content, s.sectorId, to)!) {
    const g = sector(s.sectorId).gates.find((x) => x.id === gid)!;
    s = cruise(s, g.x, g.y, 40, events);
    s = must(content, s, { type: 'Jump', gate: g.id });
  }
  return s;
}
/** Fly to this sector's station and dock (really). */
function flyDock(s0: GameState, events: GameEvent[] = []): GameState {
  const st = sector(s0.sectorId).stations[0]!;
  const s = cruise(leave(s0), st.x, st.y + st.dockRadius - 60, 30, events);
  return must(content, must(content, s, { type: 'Dock', station: st.id }), { type: 'SkipDocking' });
}
/** Mine (really: fly to the rock, select, cut) until the hold has `units` of `resource` or is full. */
function mineHold(s0: GameState, resource: string, units: number, near: { x: number; y: number }, events: GameEvent[] = []): GameState {
  let s = s0;
  const done = (x: GameState): boolean => (x.cargo[resource] ?? 0) >= units || free(x) <= 0;
  for (let guard = 0; guard < 30 && !done(s); guard++) {
    const rock = [...s.asteroids].filter((a) => a.resource === resource && a.remaining > 0).sort((a, b) => Math.hypot(a.x - near.x, a.y - near.y) - Math.hypot(b.x - near.x, b.y - near.y))[0]!;
    s = cruise(s, rock.x, rock.y, rock.radius + 35, events);
    s = must(content, s, { type: 'SelectTarget', target: rock.id });
    s = must(content, s, { type: 'StartMining' });
    for (let i = 0; i < 5 * MINUTE && s.mining.active && !done(s); i++) {
      const out = stepWorld(content, calm(s), HOLD);
      s = out.state;
      events.push(...out.events);
    }
    if (s.mining.active) s = must(content, s, { type: 'StopMining' });
  }
  return s;
}
/** One round trip from Procession Watch: out to the Tail Field, a hold of `resource`, back, sold. */
function haulTrip(s0: GameState, resource = VOLATILE, events: GameEvent[] = []): GameState {
  let s = flyGates(s0, TAIL, events);
  s = mineHold(s, resource, 10_000, resource === XENON ? DRIFTS : PLUME, events);
  s = flyGates(s, APPROACH, events);
  s = flyDock(s, events);
  return sellGoods(s, events);
}
const haul = (s: GameState): { units: number; value: number; checkpoint: number } => expeditionOf(s, EXP)!.haul;

/**
 * A pilot who has just closed chapter 4 by `route`: chapters 1-4 complete, the home claim at Dock Nine with a
 * refinery, two solar arrays, two depots, a smelter and an assembler (sockets 0-6), flying `ship` (the Kestrel with
 * laser, autocannon and cargo rack; or a Mule with a laser and a rack) out of the Drift lane into Comet Approach
 * with two cells aboard; the Jackal from 3.2 parked at Crown Watch.
 */
function chapterFourDone(route: 'fight' | 'hold' | 'ceasefire' = 'ceasefire', ship: 'kestrel' | 'mule' = 'kestrel', credits = 30_000): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  const home = sector(DOCK_NINE).claimSites[0]!;
  s = flyTo(content, s, home.x, home.y, home.manageRadius - 25);
  s = must(content, s, { type: 'Claim', site: HOME_SITE });
  s = { ...s, credits: 60_000, flags: { ...s.flags, 'licence.smelter': true, 'licence.assembler': true } };
  s = applyEffects(content, s, [{ type: 'giveStorage', resource: R('ferrite-plates'), units: 40, site: HOME_SITE }, { type: 'giveStorage', resource: R('glass'), units: 14, site: HOME_SITE }], []);
  for (const [def, socket] of [['building.industry.refinery', 0], ['building.power.solar-array', 1], ['building.power.solar-array', 2], ['building.storage.depot', 3], ['building.storage.depot', 4], ['building.industry.smelter', 5], ['building.industry.assembler', 6]] as const) s = must(content, s, { type: 'Build', def, socket });
  const modules = { ...s.modules, 'module-instance.80': 'module.utility.cargo-rack', 'module-instance.81': 'module.weapon.autocannon-mk1', 'module-instance.82': 'module.weapon.pulse-laser-mk1', 'module-instance.83': 'module.weapon.ion-cannon-mk1' };
  const jackal: StoredShip = { id: 'ship.instance.3', hullId: 'hull.ragline.jackal', name: 'Jackal', fit: { 'weapon-1': 'module-instance.81', 'weapon-2': 'module-instance.82' }, fitVersion: 1, openedSpots: [], spotFees: {}, fireModes: {}, livery: 'livery.standard', hull: 250_000, station: 'station.kepler.crown-watch', job: null };
  s = { ...s, credits, modules, fit: { ...s.fit, 'utility-1': 'module-instance.80' }, fitVersion: s.fitVersion + 1, hangar: [jackal], nextShip: 4 };
  // The Kestrel's main mount is extra-2, the Mule's main-1: the starting gun moves with the main mount (M7-MAIN-GUNS).
  if (ship === 'mule') s = { ...s, hullId: 'hull.union.mule', shipName: 'Mule', fit: Object.fromEntries(Object.entries(s.fit).map(([slot, i]) => [slot === 'extra-2' ? 'main-1' : slot, i])), fireModes: {}, fitVersion: s.fitVersion + 1 };
  const rewarded = Object.fromEntries(CH1_4.flatMap((m) => content.missions.get(m)!.rewards.flatMap((e) => (e.type === 'flag' ? [[e.key, true] as const] : []))));
  const how: Record<string, true> = { fight: { 'crown.by-fight': true, 'kade.crown-gone': true }, hold: { 'crown.by-hold': true, 'kade.crown-gone': true }, ceasefire: { 'crown.by-ceasefire': true, 'kade.crown-gone': true, 'kade.ceasefire': true } }[route] as Record<string, true>;
  s = { ...s, flags: { ...s.flags, ...rewarded, ...how, 'kepler.filed': true, 'deed.ore-crown': true }, claimSlots: 2, reputation: {}, missions: { active: {}, completed: CH1_4, pinned: null } };
  s = enterSector(content, { ...s, cargo: { [FUEL_CELL]: 2 } }, APPROACH, -4700, 800, Math.PI / 2, []);
  const stats = shipStats(content, s);
  s = { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
  return steps(content, calm(s), HOLD, 1);
}

/** 5.1 the quick way (real commands, the long hauls inside a sector put at rest): briefed, launched, tail, core, reported. */
function tailDone(base = chapterFourDone()): GameState {
  let s = readComms(base);
  s = talk(s, ool, ['wait', 'manifest', 'go']);
  s = dock(s);
  s = must(content, s, { type: 'LaunchExpedition', expedition: EXP });
  s = calm(go(s, TAIL));
  s = mineHold(s, VOLATILE, 30, PLUME);
  s = mineHold(s, XENON, 20, DRIFTS);
  s = at(s, 6650, -1300);
  s = calm(go(s, CORE));
  s = tagCore(s);
  s = readComms(go(s, APPROACH));
  s = talk(s, ool, ['tell', 'thanks']);
  expect(s.missions.completed).toContain(TAIL_GIANT);
  return s;
}

/** Deep scan the old core marker and plant the tag beside it. */
function tagCore(state: GameState): GameState {
  const marker = landmark(CORE, 'landmark.core-marker');
  let s = at(state, marker.x - 260, marker.y + 120);
  s = must(content, s, { type: 'SelectTarget', target: marker.id });
  s = must(content, s, { type: 'StartDeepScan' });
  s = steps(content, calm(s), HOLD, 4 * SECOND);
  expect(s.flags['scanned.landmark.core-marker']).toBe(true);
  return flyTo(content, s, marker.x, marker.y, 60);
}

/** 5.2 under way with `terms` signed on Zekk's call (or left to Auntie Ool). */
function tonsStarted(base = chapterFourDone(), terms: 'sign' | 'alone' | 'later' = 'sign'): GameState {
  let s = tailDone(base);
  expect(s.missions.active[TONS]).toBeDefined();
  expect(s.comms).toEqual(['dialogue.pip.comet', 'dialogue.zekk.comet-claims', 'dialogue.nim-tave.maw-sighting']);
  s = readComms(s, { 'dialogue.zekk.comet-claims': ['listen', 'listen', 'listen', 'listen', 'listen', terms, 'ok'] });
  return s;
}

// ---------- 5.1 Tail of the Giant ----------

describe('chapter 5.1, Tail of the Giant', () => {
  // Simulates many game minutes over doubled sectors (M6-WORLD-SCALE): its own time budget; the assertions are unchanged.
  it('the news, Auntie Ool heard patiently, the manifest refused and then launched, the tail crossed through its bands, the core tagged with the First Haul\'s cache; 10,000 Cr and the bio-gel plan once', { timeout: 30_000 }, () => {
    let s = chapterFourDone();
    expect(campaignChapter(content, s)).toBe(5);
    expect(s.missions.active[TAIL_GIANT]).toBeDefined();
    expect(s.missions.pinned).toBe(TAIL_GIANT);
    // The news is a jingle; Ivo's call brings the assembler licence (power cores need Pale's xenon).
    expect(s.comms).toEqual(['dialogue.rill.comet-news', 'dialogue.ivo.pale-call']);
    expect(s.flags['licence.assembler']).toBe(true);
    s = readComms(s, { 'dialogue.rill.comet-news': ['paid', 'ok'], 'dialogue.ivo.pale-call': ['licence', 'comet', 'else', 'ok'] });
    expect(visibleContacts(sector(APPROACH), s).map((c) => c.id)).toEqual(['contact.auntie-ool', 'contact.rill']);
    expect(visibleContacts(sector(TAIL), s).map((c) => c.id)).toEqual(['contact.nim-tave']);
    expect(selectHud(content, s).objective).toBe('Tail of the Giant: Hear Auntie Ool at Procession Watch (Comet Approach, Pale): she keeps the manifest');
    expect(missionMarkers(content, s)).toContainEqual({ x: ool.x, y: ool.y, label: 'Hear Auntie Ool at Procession Watch (Comet Approach, Pale): she keeps the manifest', kind: 'site' });
    // Before Auntie Ool, the Watch has no expedition on its board.
    let docked = dock(s);
    expect(selectExpeditions(content, docked)).toEqual([]);
    // Patience is respect (masterplan: long pauses signal respect for the Ool): +5 with the Choir.
    s = say(talk(s, ool, ['wait']), 'manifest');
    expect(s.reputation[CHOIR]).toBe(5);
    s = say(say(s, 'comet'), 'first');
    expect(s.dialogue!.node).toBe('first-haul');
    s = say(say(s, 'routes'), 'bye');
    expect(s.flags['comet.briefed']).toBe(true);
    expect(expeditionOf(s, EXP)).toMatchObject({ status: 'offered', launchedTick: null, elapsed: 0 });
    // Rill, optional: a jingle bought (250 Cr).
    const before = s.credits;
    s = talk(s, rill, ['jingle', 'buy', 'fix', 'bye']);
    expect(s.credits).toBe(before - 250);
    expect(s.flags['rill.jingle-bought']).toBe(true);
    expect(s.missions.active[TAIL_GIANT]!.stage).toBe(1);
    expect(s.missions.active[TAIL_GIANT]!.done).toContain('meet-rill');
    // No clock runs before launch, however long you fly about Pale.
    s = steps(content, calm(s), HOLD, 2 * MINUTE);
    expect(expeditionOf(s, EXP)!.elapsed).toBe(0);
    // The manifest, line by line: a short fuel line refuses the launch, in words.
    docked = dock({ ...s, cargo: { [FUEL_CELL]: 1 } });
    const view = selectExpeditions(content, docked)[0]!;
    expect(view.manifest.map((l) => [l.id, l.ok, l.required])).toEqual([['fuel', false, true], ['hold', true, true], ['hull', true, true], ['coolant', false, false], ['escort', false, false], ['haulers', false, false]]);
    expect(view.launchBlocked).toBe('Manifest: Fuel cells for the lane out and back (1/2 fuel cell aboard)');
    expect(applyCommand(content, docked, cmd({ type: 'LaunchExpedition', expedition: EXP }))).toMatchObject({ ok: false });
    // Two cells and ten coolant (advised), then launch.
    docked = buy(buy(docked, FUEL_CELL, 1), COOLANT, 10);
    expect(selectExpeditions(content, docked)[0]!.launchBlocked).toBeNull();
    const r = applyCommand(content, docked, cmd({ type: 'LaunchExpedition', expedition: EXP }));
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.events).toContainEqual({ type: 'ExpeditionLaunched', expedition: EXP });
    s = r.value.state;
    expect(s.missions.active[TAIL_GIANT]!.stage).toBe(2);
    expect(s.missions.active[TAIL_GIANT]!.missed).toEqual(['escort']);
    expect(selectHud(content, s).expedition).toBe('The Great Haul: 0/800 units or 0 Cr/36,000 Cr · clock paused at 0:00');
    // Out in Pale the clock runs; at a minute Auntie Ool calls with the true route.
    const events: GameEvent[] = [];
    s = flyGates(s, TAIL, events);
    expect(selectHud(content, s).expedition).toMatch(/^The Great Haul: 0\/800 units or 0 Cr\/36,000 Cr · \d+:\d\d out$/);
    s = mineHold(s, VOLATILE, 30, PLUME, events);
    s = mineHold(s, XENON, 20, DRIFTS, events);
    expect(events).toContainEqual({ type: 'ExpeditionEvent', expedition: EXP, index: 0, text: 'Auntie Ool is on the Choir channel with your route' });
    expect(s.comms).toContain('dialogue.auntie-ool.route-call');
    expect(s.missions.active[TAIL_GIANT]!.done).toEqual(expect.arrayContaining(['volatile', 'xenon']));
    // Sold at the Watch on the way: the haul's books count it (deliveries in 5.1 count toward 5.2's 800).
    s = sellGoods(flyDock(flyGates(s, APPROACH, events), events), events);
    expect(haul(s).units).toBeGreaterThanOrEqual(50);
    s = calm(go(s, TAIL));
    // Across the Tail Field to the Deep Core gate, flown from the west end of the Sweep: the bands telegraph and
    // sweep, and the HUD says so in words.
    s = at(s, -6000, -200);
    let alerts = 0;
    let banded = 0;
    // Twice the crossing at the same speed: 12 minutes allowed (6 before every sector doubled).
    for (let i = 0; i < 12 * MINUTE && Math.hypot(s.ship.x - 6650, s.ship.y + 1300) > 260; i++) {
      const dx = 6650 - s.ship.x;
      const dy = -1300 - s.ship.y;
      const d = Math.hypot(dx, dy);
      const out = stepWorld(content, calm(s), { thrust: { x: dx / d, y: dy / d }, brake: false });
      s = out.state;
      if (selectHud(content, s).alert?.match(/BAND|IN THE|SAFE LANE/)) alerts++;
      banded += out.events.filter((e) => e.type === 'BandEntered' || e.type === 'BandWarning').length;
    }
    s = steps(content, calm(s), HOLD, 2 * SECOND);
    expect(alerts).toBeGreaterThan(0);
    expect(banded).toBeGreaterThan(0);
    expect(s.missions.active[TAIL_GIANT]!.stage).toBe(3);
    expect(selectHud(content, s).objective).toBe('Tail of the Giant: Deep scan the old core marker at the Hollow\'s edge (Deep Core)');
    // The core: the First Haul's cache first (optional), then the old marker read and the new tag planted.
    s = calm(go(s, CORE));
    const firstHaul = landmark(CORE, 'landmark.first-haul');
    s = flyTo(content, at(s, firstHaul.x - 140, firstHaul.y), firstHaul.x, firstHaul.y, 50);
    const credits = s.credits;
    s = must(content, s, { type: 'Salvage', landmark: firstHaul.id });
    expect(s.credits).toBe(credits + 420);
    expect(s.cargo[XENON]).toBeGreaterThanOrEqual(12);
    s = tagCore(s);
    expect(s.missions.active[TAIL_GIANT]!.stage).toBe(4);
    expect(s.missions.active[TAIL_GIANT]!.missed).toEqual(['escort']);
    expect(s.flags['core.tagged']).toBe(true);
    expect(s.comms).toContain('dialogue.nim-tave.core-tagged');
    s = readComms(s, { 'dialogue.nim-tave.core-tagged': ['log', 'pro', 'ok'] });
    // Report to Auntie Ool, slowly: 10,000 Cr and the bio-gel plan (no biomass in the Reach yet: PIP says so).
    s = go(s, APPROACH);
    s = talk(s, ool, []);
    expect(s.dialogue!.node).toBe('tagged');
    const paid = s.credits;
    s = say(say(say(s, 'tell'), 'gel'), 'bye');
    expect(s.missions.completed).toContain(TAIL_GIANT);
    expect(s.credits).toBe(paid + 10_000);
    expect(s.flags['blueprint.plan.recipe.bio-gel']).toBe(true);
    expect(s.comms.slice(0, 1)).toEqual(['dialogue.pip.comet']);
    expect(content.dialogues.get('dialogue.pip.comet')!.nodes['note']!.text).toMatch(/needs \[\[BIOMASS\]\], and no market in the Reach sells any/);
    // 5.2 begins: the claims meeting, and the Maw awake in the Hollow.
    expect(s.missions.active[TONS]).toBeDefined();
    expect(s.encounter.scripted.map((e) => e.id)).toEqual([MAW]);
    const after = steps(content, calm(s), HOLD, 5 * SECOND);
    expect(after.missions.completed.filter((m) => m === TAIL_GIANT)).toHaveLength(1);
    expect(after.credits).toBe(s.credits);
    assertInvariants(content, after);
  });

  it('hurried: Auntie Ool loses her place but still gives the manifest, with no Choir standing; the lessons teach the manifest, the bands and escrow', () => {
    let s = readComms(chapterFourDone());
    s = talk(s, ool, ['hurry']);
    expect(s.dialogue!.node).toBe('hurried');
    s = say(say(s, 'manifest'), 'go');
    expect(s.reputation[CHOIR] ?? 0).toBe(0);
    expect(s.flags['comet.briefed']).toBe(true);
    // At the Watch: the manifest lesson, then escrow, both on the Expedition tab; launching learns the first, hiring the second.
    const docked = dock(s);
    const due = (x: GameState): string[] => lessonsDue(content, x).map((l) => l.id);
    expect(due(docked).filter((id) => ['lesson.expedition', 'lesson.escrow', 'lesson.bands', 'lesson.shipyard'].includes(id))).toEqual(['lesson.expedition', 'lesson.escrow']);
    const launched = applyCommand(content, docked, cmd({ type: 'LaunchExpedition', expedition: EXP }));
    if (!launched.ok) throw new Error(launched.detail);
    expect(launched.value.state.tutorial.lessons).toContain('lesson.expedition');
    const hired = must(content, launched.value.state, { type: 'HireEscort', expedition: EXP, offer: 'escort.klykk-contract' });
    expect(hired.tutorial.lessons).toContain('lesson.escrow');
    expect(hired.credits).toBe(launched.value.state.credits - 3200);
    // In the Tail Field, a band telegraphing: the bands lesson (on the HUD's warning line), learned by acknowledging it.
    let tail = calm(go(hired, TAIL));
    for (let i = 0; i < 3 * MINUTE && !due(tail).includes('lesson.bands'); i++) tail = stepWorld(content, calm(tail), HOLD).state;
    expect(due(tail)).toContain('lesson.bands');
    expect(due(must(content, tail, { type: 'DismissLesson', lesson: 'lesson.bands' }))).not.toContain('lesson.bands');
    // Her conversation now opens where you are: waiting for the launch.
    expect(openingNode(content.dialogues.get(ool.dialogue)!, s)).toBe('waiting');
    expect(selectHud(content, docked).objective).toBe('Tail of the Giant: Fill the manifest and launch the Great Haul at Procession Watch (Expedition tab)');
  });
});

// ---------- 5.2 A Thousand Tons ----------

describe('chapter 5.2, A Thousand Tons', () => {
  // Hours of hauling simulated in the doubled Pale sectors (M6-WORLD-SCALE: twice the flying, four times the rocks per
  // tick): 5-12 s alone where it took 1.5-3 s before, so its own timeout, the assertions unchanged.
  it('escort under the compact: Union pickets in escrow, paid out on arrival, the rest hauled; checkpoints call Mara, Rook and Brrk; the shares; 18,000 Cr, the Hammerhead voucher and the parts kit once', { timeout: 30_000 }, () => {
    let s = tonsStarted(chapterFourDone('ceasefire'), 'sign');
    expect(s.flags['haul.compact']).toBe(true);
    expect(s.missions.active[TONS]!.stage).toBe(1);
    expect(s.reputation[CHOIR]).toBe(10);
    expect(selectHud(content, s).objective).toBe('A Thousand Tons: Deliver 800 units of comet goods, or 36,000 Cr of reference value, anywhere (0/800)');
    // Escrow: 3 x 900 paid in at the Watch.
    s = dock(s);
    const start = { credits: s.credits, clock: expeditionOf(s, EXP)!.elapsed };
    const credits = s.credits;
    s = must(content, s, { type: 'HireEscort', expedition: EXP, offer: 'escort.union-pickets' });
    expect(s.credits).toBe(credits - 2700);
    expect(selectHud(content, s).expedition).toMatch(/escort 3\/3$/);
    // A save with the escort flying and the clock running round-trips exactly.
    const out = flyGates(s, TAIL);
    const back = decodeSave(encodeSave(out, 9, 1_800_000_000_000), content);
    if (!back.ok) throw new Error(back.detail);
    expect(back.value.state).toEqual(out);
    // The first load in with them flying pays them out.
    const events: GameEvent[] = [];
    s = haulTrip(s, VOLATILE, events);
    expect(events.find((e) => e.type === 'EscrowSettled')).toMatchObject({ reason: 'delivered', paid: 2700 });
    expect(s.missions.active[TONS]!.done).toEqual(expect.arrayContaining(['escort-hired', 'escort-paid']));
    // Then trip by trip (xenon for value), reading the checkpoint calls as they come.
    for (let trip = 0; trip < 20 && s.missions.active[TONS]; trip++) {
      s = haulTrip(s, trip % 2 === 0 ? XENON : VOLATILE, events);
      if (s.missions.active[TONS]) s = readComms(s, { 'dialogue.rook.comet-patent': ['patent', 'buy'], 'dialogue.mara.rival-hauler': ['ledger', 'ok'], 'dialogue.kade.tail-call': ['thanks', 'keep'] });
    }
    expect(events.filter((e) => e.type === 'HaulCheckpoint').map((e) => (e as { checkpoint: number }).checkpoint)).toEqual([1, 2, 3]);
    expect(s.flags['rook.licence']).toBe(true);
    expect(s.missions.completed).toContain(TONS);
    expect(expeditionOf(s, EXP)!.status).toBe('complete');
    expect(s.flags['haul.by-escort']).toBe(true);
    TIMES.escort = (expeditionOf(s, EXP)!.elapsed - start.clock) / MINUTE;
    // The sales, less the escrow paid out and Rook's licence, with the 18,000 Cr reward on top.
    CREDITS.escort = s.credits - start.credits - 18_000;
    expect(events).toContainEqual({ type: 'MissionCompleted', mission: TONS });
    // Rewards: 18,000 Cr, the Hammerhead voucher (30% of the base parts) and the parts kit (a free shipyard at home).
    expect(s.industry.vouchers).toContainEqual(expect.objectContaining({ id: 'voucher.ch5.hammerhead', hull: 'hull.union.hammerhead', partsPermille: 300 }));
    expect(s.colonies[0]!.grants[YARD]).toBe(1);
    const before = { ...s.reputation };
    s = readComms(s);
    // The compact's shares (Zekk): +10 Union, +10 Choir, +5 Mutual, +3 Helix.
    expect([UNION, CHOIR, KLYKK, HELIX].map((f) => (s.reputation[f] ?? 0) - (before[f] ?? 0))).toEqual([10, 10, 5, 3]);
    expect(s.flags['compact.closed']).toBe(true);
    expect(s.missions.active[ROCK]).toBeDefined();
    assertInvariants(content, s);
  });

  // Simulates many game minutes over doubled sectors (M6-WORLD-SCALE): its own time budget; the assertions are unchanged.
  it('the fleet: a Mule bought at the Watch, fitted, crewed and sent mining the tail; it hauls while you wait docked (the clock paused)', { timeout: 30_000 }, () => {
    let s = tonsStarted(chapterFourDone('hold', 'kestrel', 60_000), 'sign');
    s = dock(s);
    s = must(content, s, { type: 'BuyHull', hull: 'hull.union.mule' });
    const mule = s.hangar.find((sh) => sh.hullId === 'hull.union.mule')!;
    s = must(content, s, { type: 'SwitchShip', ship: mule.id });
    s = must(content, s, { type: 'BuyModule', module: 'module.mining.laser-mk2' });
    const laser = Object.entries(s.modules).find(([i, m]) => m === 'module.mining.laser-mk2' && !Object.values(s.fit).includes(i))![0];
    s = must(content, s, { type: 'Install', slot: 'mining-1', instance: laser, expectedFitVersion: s.fitVersion });
    const kestrel = s.hangar.find((sh) => sh.hullId === 'hull.union.kestrel')!;
    s = must(content, s, { type: 'SwitchShip', ship: kestrel.id });
    s = must(content, s, { type: 'HireCaptain', ship: mule.id });
    s = must(content, s, { type: 'AssignJob', ship: mule.id, order: { kind: 'mine', sector: TAIL, resource: VOLATILE } });
    const clock = expeditionOf(s, EXP)!.elapsed;
    const t0 = s.tick;
    const startCredits = s.credits;
    const events: GameEvent[] = [];
    for (let i = 0; i < 60 * MINUTE && s.missions.active[TONS]; i++) {
      const out = stepWorld(content, s, HOLD);
      s = out.state;
      events.push(...out.events);
    }
    expect(s.missions.completed).toContain(TONS);
    expect(s.flags['haul.by-fleet']).toBe(true);
    // Docked, the expedition clock never moved: the fleet worked in real (active) time.
    expect(expeditionOf(s, EXP)!.elapsed).toBe(clock);
    const minutes = (s.tick - t0) / MINUTE;
    expect(minutes).toBeGreaterThan(5);
    expect(events.filter((e) => e.type === 'FleetSold').length).toBeGreaterThanOrEqual(3);
    TIMES.fleet = minutes;
    CREDITS.fleet = s.credits - startCredits - 18_000;
  });

  // Hours of hauling simulated in the doubled Pale sectors (M6-WORLD-SCALE: twice the flying, four times the rocks per
  // tick): 5-12 s alone where it took 1.5-3 s before, so its own timeout, the assertions unchanged.
  it('the specimens: the Maw decoyed with 30 volatile ice, the five shed plates salvaged (100 specimens), sold at Helix Gate with xenon for the value target', { timeout: 30_000 }, () => {
    let s = tonsStarted(chapterFourDone('ceasefire', 'mule'), 'alone');
    expect(s.flags['haul.solo']).toBe(true);
    expect(shipStats(content, s).cargoCapacity).toBe(320);
    const t0 = expeditionOf(s, EXP)!.elapsed;
    const startCredits = s.credits;
    s = calm(go(s, TAIL));
    s = mineHold(s, VOLATILE, 30, PLUME);
    s = calm(go(s, CORE));
    // Into the Hollow: the Maw rises to meet you; the lure turns it.
    s = cruise(s, 1800 - 380, -300, 20);
    s = steps(content, s, HOLD, 2 * SECOND);
    expect(s.encounter.enemy?.encounter).toBe(MAW);
    const lured = applyCommand(content, s, cmd({ type: 'ReleaseLure', encounter: MAW }));
    if (!lured.ok) throw new Error(lured.detail);
    expect(lured.value.events).toContainEqual({ type: 'EncounterResolved', encounter: MAW, outcome: 'decoyed' });
    s = lured.value.state;
    expect(s.missions.active[TONS]!.done).toContain('maw');
    // The plates are free for the taking.
    for (const id of PLATES) {
      const l = landmark(CORE, id);
      s = cruise(s, l.x - 40, l.y, 20);
      s = must(content, s, { type: 'Salvage', landmark: id });
    }
    expect(s.cargo[SPECIMEN]).toBe(100);
    s = mineHold(s, XENON, 200, { x: 2000, y: 1350 });
    // Out the Kepler lane to the Helix Gate, which buys specimens and xenon.
    s = flyGates(s, HELIX_GATE);
    s = flyDock(s);
    const credits = s.credits;
    s = sellGoods(s);
    expect(s.credits - credits).toBeGreaterThan(10_000);
    expect(s.missions.active[TONS]?.done ?? []).toEqual(expect.arrayContaining(['specimens']));
    if (s.missions.active[TONS]) {
      s = buy(s, FUEL_CELL, 2);
      s = flyGates(s, CORE);
      s = mineHold(s, XENON, 120, { x: 2000, y: 1350 });
      s = flyGates(s, HELIX_GATE);
      s = sellGoods(flyDock(s));
    }
    expect(s.missions.completed).toContain(TONS);
    expect(s.flags['haul.by-specimens']).toBe(true);
    expect(haul(s).units).toBeLessThan(800);
    expect(haul(s).value).toBeGreaterThanOrEqual(36_000);
    TIMES.specimens = (expeditionOf(s, EXP)!.elapsed - t0) / MINUTE;
    CREDITS.specimens = s.credits - startCredits - 18_000;
    // Solo: Zekk notes it (Union -5); Mara's call holds no bet for a pilot who never took it.
    const union = s.reputation[UNION] ?? 0;
    s = readComms(s);
    expect(s.reputation[UNION]).toBe(union - 5);
    expect(s.flags['solo.closed']).toBe(true);
    s = calm(go(s, TAIL));
    s = talk(s, nimTave, []);
    expect(s.dialogue!.node).toBe('after');
  });

  // Hours of hauling simulated in the doubled Pale sectors (M6-WORLD-SCALE: twice the flying, four times the rocks per
  // tick): 5-12 s alone where it took 1.5-3 s before, so its own timeout, the assertions unchanged.
  it('trip by trip, alone, on Mara\'s wager: inside the clock Mara pays 4,000; the Kade of a fought Crownbreaker sends his crews', { timeout: 30_000 }, () => {
    let s = tonsStarted(chapterFourDone('fight', 'mule'), 'alone');
    const t0 = expeditionOf(s, EXP)!.elapsed;
    const startCredits = s.credits;
    const events: GameEvent[] = [];
    let kade = false;
    for (let trip = 0; trip < 12 && s.missions.active[TONS]; trip++) {
      s = haulTrip(s, trip % 2 === 0 ? VOLATILE : XENON, events);
      if (s.comms.includes('dialogue.kade.tail-call')) {
        s = readComms(s, { 'dialogue.kade.tail-call': ['send'], 'dialogue.mara.rival-hauler': ['bet', 'ok'] });
        expect(s.encounter.nextSpawnTick).not.toBeNull();
        s = calm(s);
        kade = true;
      }
      if (s.missions.active[TONS]) s = readComms(s, { 'dialogue.mara.rival-hauler': ['bet', 'ok'] });
    }
    expect(kade).toBe(true);
    expect(s.flags['mara.wager']).toBe(true);
    expect(s.missions.completed).toContain(TONS);
    expect(s.flags['haul.by-trips']).toBe(true);
    const minutes = (expeditionOf(s, EXP)!.elapsed - t0) / MINUTE;
    TIMES.trips = minutes;
    expect(s.flags['mara.clock-out']).toBeUndefined();
    const credits = s.credits;
    s = readComms(s, { 'dialogue.mara.haul-done': ['take'] });
    expect(s.credits).toBe(credits + 4000);
    CREDITS.trips = s.credits - startCredits - 18_000;
  });

  // Hours of hauling simulated in the doubled Pale sectors (M6-WORLD-SCALE: twice the flying, four times the rocks per
  // tick): 5-12 s alone where it took 1.5-3 s before, so its own timeout, the assertions unchanged.
  it('the wager lost: seventy minutes of the clock pass short of 800; Mara is paid (or owed), and nothing is paid twice', { timeout: 30_000 }, () => {
    let s = tonsStarted(chapterFourDone('ceasefire', 'mule'), 'alone');
    s = haulTrip(s, VOLATILE);
    s = readComms(s, { 'dialogue.mara.rival-hauler': ['bet', 'ok'] });
    expect(s.flags['mara.wager']).toBe(true);
    // Idle out in the tail until the clock passes seventy minutes (forty-five before every sector doubled).
    s = calm(go(s, TAIL));
    for (let i = 0; i < 75 * MINUTE && !s.flags['mara.clock-out']; i++) s = stepWorld(content, calm(s), HOLD).state;
    expect(s.flags['mara.clock-out']).toBe(true);
    const credits = s.credits;
    s = readComms(s, { 'dialogue.mara.time-call': ['pay', 'ok'] });
    expect(s.credits).toBe(credits - 4000);
    expect(s.flags['mara.settled']).toBe(true);
  });

  // Simulates many game minutes over doubled sectors (M6-WORLD-SCALE): its own time budget; the assertions are unchanged.
  it('the Maw fought: a chapter 5 fit in the Hollow, its plates cracked for specimens, 5-8 minutes; nobody\'s standing moves; Nim mourns, Tave is relieved', { timeout: 30_000 }, () => {
    let s = tonsStarted(chapterFourDone(), 'sign');
    // A chapter 5 fit on the Jackal (AC, railgun, ion; sink, shield booster, armour), as the TTK harness flies it. Since
    // M6-HARDPOINTS-01 the Jackal has two gun mounts; the chapter 5 player has bought its extra spot (owner: upgraded for
    // a fee, M6-HARDPOINTS-02: bought here through the OpenExtraSpot command) and the ion sits there, its old third mount.
    s = boughtSpot(content, { ...s, hullId: 'hull.ragline.jackal', shipName: 'Jackal', fit: {}, fitVersion: s.fitVersion + 1, openedSpots: [], spotFees: {} }, 'extra-1');
    const fit = { 'weapon-1': 'module.weapon.autocannon-mk1', 'weapon-2': 'module.weapon.railgun-mk1', 'extra-1': 'module.weapon.ion-cannon-mk1', 'utility-1': 'module.defence.thermal-sink', 'utility-2': 'module.defence.shield-booster', 'utility-3': 'module.defence.armour-tile' };
    const modules: Record<string, string> = { ...s.modules };
    const slots: Record<string, string> = {};
    Object.entries(fit).forEach(([slot, m], i) => {
      modules[`module-instance.${300 + i}`] = m;
      slots[slot] = `module-instance.${300 + i}`;
    });
    s = { ...s, hullId: 'hull.ragline.jackal', shipName: 'Jackal', modules, fit: slots, fitVersion: s.fitVersion + 1, cargo: {} };
    const stats = shipStats(content, s);
    s = { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
    s = calm(go(s, CORE));
    s = at(s, 900 - 1000, -150);
    const reputation = { ...s.reputation };
    expect(s.openedSpots).toEqual(['extra-1']);
    const log = fightFlagship(content, calm(s), 14 * MINUTE, 0.3);
    expect(log.events).toContainEqual({ type: 'EncounterResolved', encounter: MAW, outcome: 'destroyed' });
    const minutes = log.ticks / MINUTE;
    TIMES.maw = minutes;
    expect(minutes).toBeGreaterThanOrEqual(5);
    expect(minutes).toBeLessThanOrEqual(8);
    s = log.state;
    expect(s.cargo[SPECIMEN] ?? 0).toBeGreaterThanOrEqual(4);
    expect(s.reputation).toEqual(reputation);
    expect(s.missions.active[TONS]!.done).toContain('maw');
    s = calm(go(s, TAIL));
    s = talk(s, nimTave, []);
    expect(s.dialogue!.node).toBe('maw-dead');
  });

  it('terms left to Auntie Ool; Kade of the ceasefire warns and gives two cells; the hold-route Kade only talks business', () => {
    let s = tonsStarted(chapterFourDone('ceasefire'), 'later');
    expect(s.missions.active[TONS]!.stage).toBe(0);
    expect(selectHud(content, s).objective).toBe('A Thousand Tons: Sign the Procession compact, or haul for yourself alone');
    s = talk(s, ool, []);
    expect(s.dialogue!.node).toBe('terms');
    s = say(say(s, 'sign'), 'bye');
    expect(s.missions.active[TONS]!.stage).toBe(1);
    // The journal: all four haul routes, the shared target first.
    const journal = selectJournal(content, s).active.find((m) => m.id === TONS)!;
    expect(journal).toMatchObject({ code: '5.2', title: 'A Thousand Tons', giver: 'Zekk-of-Nine', part: 'Part 2 of 2' });
    expect(journal.objectives.map((o) => [o.id, o.route])).toEqual([
      ['haul', null], ['maw', null], ['escort-hired', 'Haul under contract escort'], ['escort-paid', 'Haul under contract escort'],
      ['fleet-job', 'Split the haul with your fleet'], ['fleet-haul', 'Split the haul with your fleet'], ['specimens', 'Go for the rare specimens'], ['trips', 'Haul it yourself, trip by trip'],
    ]);
    // Seven minutes on the clock: Kade, who remembers the ceasefire.
    s = calm(go(s, TAIL));
    for (let i = 0; i < 10 * MINUTE && !s.comms.includes('dialogue.kade.tail-call'); i++) s = stepWorld(content, calm(s), HOLD).state;
    s = must(content, s, { type: 'OpenComms' });
    while (s.dialogue?.id !== 'dialogue.kade.tail-call') {
      s = say(s, content.dialogues.get(s.dialogue!.id)!.nodes[s.dialogue!.node]!.choices[0]!.id);
      if (s.dialogue === null) s = must(content, s, { type: 'OpenComms' });
    }
    expect(s.dialogue!.node).toBe('friendly');
    const cells = s.cargo[FUEL_CELL] ?? 0;
    s = say(say(s, 'thanks'), 'take');
    expect(s.cargo[FUEL_CELL]).toBe(cells + 2);
    expect(openingNode(content.dialogues.get('dialogue.kade.tail-call')!, { ...s, flags: { 'crown.by-hold': true } })).toBe('business');
  });
});

// ---------- 5.3 From Rock to Ship ----------

/** 5.2 done trip by trip in a Mule under the compact (real flights and mining), its rewards read: 5.3 begins with Ivo's call. */
function rockStarted(): GameState {
  let s = tonsStarted(chapterFourDone('ceasefire', 'mule', 30_000), 'sign');
  for (let trip = 0; trip < 12 && s.missions.active[TONS]; trip++) {
    s = haulTrip(s, trip % 2 === 0 ? XENON : VOLATILE);
    if (s.missions.active[TONS]) s = readComms(s, { 'dialogue.kade.tail-call': ['thanks', 'keep'] });
  }
  expect(s.missions.completed).toContain(TONS);
  // The haul's reward calls (Zekk's shares, Mara, PIP), leaving Ivo's call to each test.
  while (s.comms.length > 0 && s.comms[0] !== 'dialogue.ivo.yard-call') {
    s = must(content, s, { type: 'OpenComms' });
    while (s.dialogue !== null) s = say(s, content.dialogues.get(s.dialogue.id)!.nodes[s.dialogue.node]!.choices[0]!.id);
  }
  expect(s.missions.active[ROCK]).toBeDefined();
  return s;
}
const ROCK_BASE = rockStartedOnce();
function rockStartedOnce(): () => GameState {
  let cached: GameState | null = null;
  return () => (cached ??= rockStarted());
}

/** Home to the first claim at Dock Nine, through the lanes (cells bought at the Watch). */
function home(state: GameState): GameState {
  let s = dock(go(state, APPROACH));
  s = buy(s, FUEL_CELL, 4);
  s = calm(go(s, DOCK_NINE));
  const site = sector(DOCK_NINE).claimSites[0]!;
  return flyTo(content, at(s, site.x, site.y + 200), site.x, site.y, site.manageRadius - 25);
}
const stock = (s: GameState, goods: Record<string, number>): GameState => applyEffects(content, s, Object.entries(goods).map(([resource, units]) => ({ type: 'giveStorage' as const, resource, units, site: HOME_SITE })), []);
const building = (s: GameState, def: string): string => s.colonies[0]!.buildings.find((b) => b.def === def)!.id;

/** Sell-or-keep and the chapter's rewards, once. */
function chapterExit(s: GameState, how: 'keep' | 'sell', events: readonly GameEvent[]): GameState {
  expect(events).toContainEqual({ type: 'MissionCompleted', mission: ROCK });
  expect(s.missions.completed).toContain(ROCK);
  expect(s.flags[how === 'keep' ? 'yard.first-kept' : 'yard.first-sold']).toBe(true);
  for (const f of ['licence.shipyard', 'blueprint.plan.building.drone-fabricator', 'unlock.heavy-hulls', 'unlock.nacre']) expect(s.flags[f], f).toBe(true);
  expect(s.comms).toEqual(expect.arrayContaining(['dialogue.ivo.first-hull', 'dialogue.pip.chapter-five']));
  expect(openingNode(content.dialogues.get('dialogue.ivo.first-hull')!, s)).toBe(how === 'keep' ? 'kept' : 'sold');
  // PIP says plainly what has no system yet (no drone fabricator) and what does now (M4-17a): the Nacre lane, open out of
  // Comet Approach, and Farwatch Lab's biomass for the bio-gel plan.
  const pip = content.dialogues.get('dialogue.pip.chapter-five')!.nodes['note']!.text;
  expect(pip).toMatch(/No drone fabricator exists in the Reach yet/);
  expect(pip).toMatch(/lane to Nacre, and its beacons have woken: the Nacre lane leaves Comet Approach/);
  expect(pip).toMatch(/Farwatch Lab .* sells \[\[BIOMASS\]\]/);
  const after = steps(content, calm(s), HOLD, 5 * SECOND);
  expect(after.missions.completed.filter((m) => m === ROCK)).toHaveLength(1);
  // Chapter 6 picks up at once (M4-17c): Dr. Quill's distress call from Farwatch, on the lane 5.3 opened.
  // The story goes on with one mission; the side quests the chapter closed wait as leads at their offer (M8-ENDGAME C2).
  const active = Object.keys(after.missions.active);
  expect(active.filter((m) => content.missions.get(m)!.primary)).toEqual(['mission.ch6.farwatch-distress']);
  expect(active.filter((m) => !content.missions.get(m)!.primary).sort()).toEqual(['mission.ch4.empty-convoy', 'mission.ch4.two-flags', 'mission.ch5.cold-storage', 'mission.ch5.long-tail']);
  for (const m of ['mission.ch4.empty-convoy', 'mission.ch4.two-flags', 'mission.ch5.cold-storage', 'mission.ch5.long-tail']) expect(after.missions.active[m]!.stage, m).toBe(0);
  expect(after.comms).toContain('dialogue.quill.distress-call');
  assertInvariants(content, after);
  return readComms(after);
}

describe('chapter 5.3, From Rock to Ship', () => {
  // Hours of hauling simulated in the doubled Pale sectors (M6-WORLD-SCALE: twice the flying, four times the rocks per
  // tick): 5-12 s alone where it took 1.5-3 s before, so its own timeout, the assertions unchanged.
  it('build and keep: the starter grant taken, the shipyard raised on the parts kit, a Mole built (saved mid-build), flown out of the hangar; 12,000 Cr, the licence, heavy plans with the Hammerhead voucher', { timeout: 30_000 }, () => {
    let s = ROCK_BASE();
    expect(s.comms).toEqual(['dialogue.ivo.yard-call']);
    s = readComms(s, { 'dialogue.ivo.yard-call': ['start', 'grant', 'take', 'ok'] });
    expect(s.industry.vouchers.map((v) => v.id)).toEqual(['voucher.ch5.hammerhead', 'voucher.ch5.starter-medium']);
    expect(selectHud(content, s).objective).toBe('From Rock to Ship: Build a hull in your own shipyard, or restore a damaged ship in your own yard, or contract the Mutual\'s assembly berth');
    s = home(s);
    // The parts kit: the shipyard costs nothing at the first claim.
    const credits = s.credits;
    s = must(content, s, { type: 'Build', def: YARD, socket: 7 });
    expect(s.credits).toBe(credits);
    expect(lessonsDue(content, s).map((l) => l.id)).toContain('lesson.shipyard');
    // The Mole's bill on the grant: 60% of every part, no assembly fee; storage short until stocked.
    const yard = building(s, YARD);
    expect(buildQuote(content, s, s.colonies[0]!, yard, 'plan.hull.union.mole')!.blocker).toBe('Storage is short: 27 alloy plates, 14 carbon composite, 7 circuit, 2 power core, 1 arc coil');
    s = stock(s, { [R('alloy-plates')]: 27, [R('carbon-composite')]: 14, [R('circuit')]: 7, [R('power-core')]: 2, [R('shield-coil')]: 1 });
    const quote = buildQuote(content, s, s.colonies[0]!, yard, 'plan.hull.union.mole')!;
    expect(quote).toMatchObject({ credits: 0, blocker: null, voucher: { id: 'voucher.ch5.starter-medium' } });
    s = must(content, s, { type: 'QueueHull', building: yard, plan: 'plan.hull.union.mole' });
    expect(s.tutorial.lessons).toContain('lesson.shipyard');
    // Saved a minute into the build, loaded, and finished.
    s = steps(content, calm(s), HOLD, MINUTE);
    const back = decodeSave(encodeSave(s, 9, 1_800_000_000_000), content);
    if (!back.ok) throw new Error(back.detail);
    expect(back.value.state).toEqual(s);
    const events: GameEvent[] = [];
    s = steps(content, calm(back.value.state), HOLD, MINUTE + 2, events);
    expect(events.find((e) => e.type === 'HullManufactured')).toMatchObject({ kind: 'build', hull: 'hull.union.mole', station: 'station.anchor.dock-nine' });
    expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: ROCK, stage: 'hull', route: 'build' });
    expect(s.comms).toEqual(['dialogue.pip.first-hull']);
    expect(selectHud(content, s).objective).toBe('From Rock to Ship: Keep it, or sell it');
    s = readComms(s, { 'dialogue.pip.first-hull': ['why', 'ok'] });
    // Keep it: dock and take it out.
    s = dock(s);
    const mole = s.hangar.find((sh) => sh.hullId === 'hull.union.mole')!;
    const paid = s.credits;
    const r = applyCommand(content, s, cmd({ type: 'SwitchShip', ship: mole.id }));
    if (!r.ok) throw new Error(r.detail);
    s = r.value.state;
    expect(s.hullId).toBe('hull.union.mole');
    expect(s.credits).toBe(paid + 12_000);
    s = chapterExit(s, 'keep', r.value.events);
    // Heavy plans are open, and the Hammerhead's spends its voucher: 30% of every base part.
    const hammer = buildQuote(content, s, s.colonies[0]!, building(s, YARD), 'plan.hull.union.hammerhead')!;
    expect(hammer.voucher?.id).toBe('voucher.ch5.hammerhead');
    expect(hammer.lines.find((l) => l.resource === R('alloy-plates'))!.need).toBe(114 - Math.ceil(114 * 0.3));
    expect(hammer.blocker).toMatch(/^Storage is short/);
    // Light plans too, with the shipyard licence.
    expect(buildQuote(content, s, s.colonies[0]!, building(s, YARD), 'plan.hull.union.kestrel')!.blocker).toMatch(/^Storage is short/);
  });

  it('restore and sell: the grant declined (+3 Union), the damaged Jackal restored at the yard, then sold at the broker', () => {
    let s = ROCK_BASE();
    const union = s.reputation[UNION] ?? 0;
    s = readComms(s, { 'dialogue.ivo.yard-call': ['allied', 'grant', 'own', 'ok'] });
    expect(s.reputation[UNION]).toBe(union + 3);
    expect(s.industry.vouchers.map((v) => v.id)).toEqual(['voucher.ch5.hammerhead']);
    s = home(s);
    // The Jackal came home from the haul's raids at 40% (parked at Dock Nine, the yard's station).
    s = { ...s, hangar: s.hangar.map((sh) => (sh.hullId === 'hull.ragline.jackal' ? { ...sh, hull: 100_000, station: 'station.anchor.dock-nine' } : sh)) };
    s = must(content, s, { type: 'Build', def: YARD, socket: 7 });
    s = stock(s, { [R('alloy-plates')]: 27, [R('carbon-composite')]: 12, [R('circuit')]: 8, [R('power-core')]: 3, [R('shield-coil')]: 2 });
    const credits = s.credits;
    s = must(content, s, { type: 'QueueRestore', building: building(s, YARD), ship: 'ship.instance.3' });
    expect(s.credits).toBe(credits - 2100);
    const events: GameEvent[] = [];
    s = steps(content, calm(s), HOLD, MINUTE + 2, events);
    expect(events.find((e) => e.type === 'HullManufactured')).toMatchObject({ kind: 'restore', hull: 'hull.ragline.jackal' });
    expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: ROCK, stage: 'hull', route: 'restore' });
    s = readComms(dock(s));
    const r = applyCommand(content, s, cmd({ type: 'SellShip', ship: 'ship.instance.3' }));
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.state.flags['did.sell-made']).toBe(true);
    chapterExit(r.value.state, 'sell', r.value.events);
  });

  it("contract: no yard of your own; Brrk's berth opened (+2 Mutual), the Mule's bill shown short, the parts carried in, the hull assembled on the grant at once; kept", () => {
    let s = ROCK_BASE();
    s = readComms(s, { 'dialogue.ivo.yard-call': ['allied', 'grant', 'take', 'ok'] });
    s = home(s);
    s = talk(s, brrk, []);
    expect(s.dialogue!.node).toBe('berth');
    const klykk = s.reputation[KLYKK] ?? 0;
    s = say(say(say(s, 'favour'), 'open'), 'order');
    expect(s.reputation[KLYKK]).toBe(klykk + 2);
    expect(s.dialogue!.node).toBe('berth-order');
    // The grant applies here too: 60% of the Mule's parts, the assembly (and so the berth's fee) covered.
    const locked = selectDialogue(content, s)!.choices.find((c) => c.id === 'mule')!.locked;
    expect(locked).toBe('Needs in the hold: 29 alloy plates (0), 15 carbon composite (0), 7 circuit (0), 2 power core (0), 1 arc coil (0)');
    expect(applyCommand(content, s, cmd({ type: 'ResolveChoice', dialogue: s.dialogue!.id, node: 'berth-order', choice: 'mule' }))).toMatchObject({ ok: false, code: 'choice-locked' });
    s = say(s, 'bye');
    // Without the grant the berth charges half again the assembly fee.
    expect(contractQuote(content, { ...s, industry: { ...s.industry, vouchers: [] } }, 'plan.hull.union.mule', 1500)!.credits).toBe(5250);
    // The parts from the colony store into the hold, at the rock.
    const parts = { [R('alloy-plates')]: 29, [R('carbon-composite')]: 15, [R('circuit')]: 7, [R('power-core')]: 2, [R('shield-coil')]: 1 };
    s = stock(s, parts);
    const site = sector(DOCK_NINE).claimSites[0]!;
    s = flyTo(content, at(leave(s), site.x, site.y + 200), site.x, site.y, site.manageRadius - 25);
    for (const [resource, units] of Object.entries(parts)) s = must(content, s, { type: 'Transfer', resource, units, direction: 'to-ship' });
    const credits = s.credits;
    s = talk(s, brrk, ['mule']);
    const r = applyCommand(content, s, cmd({ type: 'ResolveChoice', dialogue: s.dialogue!.id, node: 'mule', choice: 'fast' }));
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.events.find((e) => e.type === 'HullContracted')).toMatchObject({ plan: 'plan.hull.union.mule', station: 'station.anchor.dock-nine', credits: 0, voucher: 'voucher.ch5.starter-medium' });
    expect(r.value.events).toContainEqual({ type: 'MissionRouteTaken', mission: ROCK, stage: 'hull', route: 'contract' });
    s = r.value.state;
    expect(s.credits).toBe(credits);
    for (const resource of Object.keys(parts)) expect(s.cargo[resource] ?? 0).toBe(0);
    const made = s.hangar.filter((sh) => sh.hullId === 'hull.union.mule' && s.flags[`made.${sh.id}`]);
    expect(made).toHaveLength(1);
    s = readComms(dock(s));
    const k = applyCommand(content, s, cmd({ type: 'SwitchShip', ship: made[0]!.id }));
    if (!k.ok) throw new Error(k.detail);
    chapterExit(k.value.state, 'keep', k.value.events);
  });
});

// ---------- Content ----------

const openings = (d: DialogueDef): string[] => [d.start, ...(d.repeat ? [d.repeat] : []), ...d.entries.map((e) => e.node)];
const CH5_DIALOGUES = [
  'dialogue.rill.comet-news', 'dialogue.ivo.pale-call', 'dialogue.auntie-ool.procession-watch', 'dialogue.rill.lane-beacon', 'dialogue.nim-tave.tail-field', 'dialogue.nim-tave.core-tagged',
  'dialogue.auntie-ool.route-call', 'dialogue.pip.comet', 'dialogue.zekk.comet-claims', 'dialogue.nim-tave.maw-sighting', 'dialogue.kade.tail-call', 'dialogue.mara.rival-hauler',
  'dialogue.mara.time-call', 'dialogue.mara.haul-done', 'dialogue.rook.comet-patent', 'dialogue.brrk.haul-ledger', 'dialogue.zekk.shares', 'dialogue.pip.thousand-tons',
  'dialogue.ivo.yard-call', 'dialogue.pip.first-hull', 'dialogue.ivo.first-hull', 'dialogue.pip.chapter-five', 'dialogue.rill.haul-song',
];
const BERTH_NODES = ['berth', 'favour', 'account', 'berth-order', 'mole', 'mule', 'sifter'];

describe('chapter 5 content', () => {
  it('loads: three primary missions after chapter 4, each started by the one before, at the masterplan reward values', () => {
    expect([...content.missions.keys()].slice(12, 15)).toEqual([TAIL_GIANT, TONS, ROCK]);
    expect(content.missions.get(TAIL_GIANT)!.requires).toEqual({ missions: ['mission.ch4.crownbreaker'], flags: ['unlock.pale'] });
    expect(content.missions.get(TONS)!.requires.missions).toEqual([TAIL_GIANT]);
    expect(content.missions.get(ROCK)!.requires.missions).toEqual([TONS]);
    const credits = (id: string) => content.missions.get(id)!.rewards.reduce((n, e) => n + (e.type === 'credits' ? e.amount : 0), 0);
    expect([credits(TAIL_GIANT), credits(TONS), credits(ROCK)]).toEqual([10_000, 18_000, 12_000]);
    expect(content.missions.get(TONS)!.stages.map((st) => st.routes.map((r) => r.id))).toEqual([['compact', 'solo'], ['escort', 'fleet', 'specimens', 'trips']]);
    expect(content.missions.get(ROCK)!.stages.map((st) => st.routes.map((r) => r.id))).toEqual([['build', 'restore', 'contract'], ['keep', 'sell']]);
    // The rewards as the masterplan names them (and what stands in for what has no system yet).
    expect(content.missions.get(TAIL_GIANT)!.rewards).toContainEqual({ type: 'blueprint', plan: 'plan.recipe.bio-gel' });
    expect(content.missions.get(TONS)!.rewards).toEqual(expect.arrayContaining([
      { type: 'voucher', id: 'voucher.ch5.hammerhead', hull: 'hull.union.hammerhead', hullClass: null, partsPermille: 300, assemblyPermille: 0, text: 'Hammerhead fabrication voucher: 30% of the base parts' },
      { type: 'grantBuilding', building: YARD, site: null },
    ]));
    expect(content.missions.get(ROCK)!.rewards).toEqual(expect.arrayContaining([{ type: 'flag', key: 'licence.shipyard' }, { type: 'blueprint', plan: 'plan.building.drone-fabricator' }, { type: 'flag', key: 'unlock.heavy-hulls' }, { type: 'flag', key: 'unlock.nacre' }]));
    // The Maw is armed once, in the Hollow, and never required.
    const maw = content.missions.get(TONS)!.startEffects.find((e) => e.type === 'encounter')!;
    expect(maw).toMatchObject({ id: MAW, enemy: 'enemy.creature.comet-maw', sector: CORE, x: 1800, y: -300 });
    for (const m of [TAIL_GIANT, TONS, ROCK]) for (const st of content.missions.get(m)!.stages) for (const o of st.objectives) if (o.kind === 'encounter') expect(o.optional, o.id).toBe(true);
    // The expedition launches only from the Watch; its story is filled.
    const x = content.expeditions.get(EXP)!;
    expect(x.launchFrom).toEqual(['station.pale.procession-watch']);
    expect(x.events.map((e) => e.atSeconds)).toEqual([60, 420, 900, 1500, 4200]);
    expect(x.haul.checkpoints.map((c) => c.effects.length)).toEqual([1, 1, 1]);
    for (const id of CH5_DIALOGUES) expect(content.dialogues.has(id), id).toBe(true);
    // Every expression tag names one of that speaker's portrait expressions.
    for (const id of [...CH5_DIALOGUES, 'dialogue.brrk.first-contact']) {
      for (const node of Object.values(content.dialogues.get(id)!.nodes)) if (node.expression !== null) expect(content.portraits.get(node.speaker)?.expressions ?? [], `${id}: ${node.speaker} ${node.expression}`).toContain(node.expression);
      for (const node of Object.values(content.dialogues.get(id)!.nodes)) expect(content.portraits.get(node.speaker)?.portrait, `${id}: ${node.speaker}`).not.toBeNull();
    }
  });

  it('every node of every chapter 5 conversation is reachable, and from every node there is a way to close it without a requirement', () => {
    for (const id of CH5_DIALOGUES) {
      const d = content.dialogues.get(id)!;
      const reached = new Set<string>();
      const queue = [...openings(d)];
      while (queue.length > 0) {
        const n = queue.shift()!;
        if (reached.has(n)) continue;
        reached.add(n);
        for (const c of d.nodes[n]!.choices) if (c.next !== null) queue.push(c.next);
      }
      expect([...reached].sort(), id).toEqual(Object.keys(d.nodes).sort());
      const free = new Set<string>();
      const walk = [...openings(d)];
      while (walk.length > 0) {
        const n = walk.shift()!;
        if (free.has(n)) continue;
        free.add(n);
        for (const c of d.nodes[n]!.choices) if (c.requires.length === 0 && c.next !== null) walk.push(c.next);
      }
      const closes = (n: string, seen: Set<string>): boolean => {
        if (seen.has(n)) return false;
        seen.add(n);
        return d.nodes[n]!.choices.some((c) => c.requires.length === 0 && (c.next === null || closes(c.next, seen)));
      };
      for (const n of free) expect(closes(n, new Set()), `${id}/${n}`).toBe(true);
    }
  });

  it('a node with a priced or rewarding choice offers nothing else that would use up its one payout (Brrk\'s berth included)', () => {
    const nodes = [...CH5_DIALOGUES.flatMap((id) => Object.entries(content.dialogues.get(id)!.nodes).map(([n, node]) => [`${id}/${n}`, node] as const)), ...BERTH_NODES.map((n) => [`berth/${n}`, content.dialogues.get('dialogue.brrk.first-contact')!.nodes[n]!] as const)];
    for (const [where, node] of nodes) {
      const effectful = node.choices.filter((c) => c.effects.length > 0);
      if (effectful.length > 0) expect(node.choices.every((c) => c.effects.length > 0), where).toBe(true);
    }
  });

  it('validation refuses a contracted build without its requirement, on a mission, of an unknown plan, or parked where there is no hangar', () => {
    type Raw = { missions: { missions: { id: string; rewards: unknown[] }[] }; dialogues: { id: string; nodes: Record<string, { choices: { requires?: unknown[]; effects: Record<string, unknown>[] }[] }> }[] };
    const broken = (edit: (raw: Raw) => void): string => {
      const raw = rawContent();
      edit(raw as unknown as Raw);
      try {
        loadContent(raw);
        return 'loaded';
      } catch (e) {
        return String(e);
      }
    };
    const berth = (raw: Raw) => raw.dialogues.find((d) => d.id === 'dialogue.brrk.first-contact')!.nodes['mule']!.choices[0]!;
    expect(broken((raw) => (berth(raw).requires = []))).toMatch(/builds plan\.hull\.union\.mule without requiring the contract/);
    expect(broken((raw) => (berth(raw).effects[0]!['station'] = 'station.kepler.crossing-customs'))).toMatch(/crossing-customs has no hangar/);
    expect(broken((raw) => (berth(raw).effects[0]!['plan'] = 'plan.hull.nope'))).toMatch(/contracts unknown build plan plan\.hull\.nope/);
    expect(broken((raw) => raw.missions.missions.find((m) => m.id === ROCK)!.rewards.push({ type: 'contractHull', plan: 'plan.hull.union.mole', station: 'station.anchor.dock-nine', feePermille: 1000 }))).toMatch(/contractHull belongs on a dialogue choice/);
    // The effect re-checks: with the hold empty (or the fee short, or no berth) it changes nothing at all.
    const s = chapterFourDone();
    const events: GameEvent[] = [];
    expect(applyEffects(content, s, [{ type: 'contractHull', plan: 'plan.hull.union.mole', station: 'station.anchor.dock-nine', feePermille: 1500 }], events)).toBe(s);
    expect(events).toEqual([]);
    expect(contractQuote(content, s, 'plan.hull.nope', 1500)).toBeNull();
    const parts = { [R('alloy-plates')]: 49, [R('carbon-composite')]: 24, [R('circuit')]: 12, [R('power-core')]: 4, [R('shield-coil')]: 3 };
    expect(contractQuote(content, { ...s, cargo: parts, credits: 5000 }, 'plan.hull.union.mole', 1500)!.blocker).toBe("Needs 5,250 Cr for the yard's fee");
    expect(contractQuote(content, { ...s, cargo: parts }, 'plan.hull.union.kestrel', 1500)!.blocker).toBe('Light hull plans need the shipyard licence');
  });

  it('chapter 5 waits for chapter 4, and the haul\'s optional Maw objective counts a fight or a decoy, never an untouched Maw', () => {
    const early = chapterFourDone();
    const before = steps(content, { ...early, missions: { active: {}, completed: CH1_4.slice(0, 11), pinned: null } }, HOLD, 1);
    expect(before.missions.active[TAIL_GIANT]).toBeUndefined();
    const def = content.missions.get(TONS)!.stages[1]!.objectives.find((o) => o.id === 'maw')!;
    const progress = { stage: 1, counts: {}, done: [], missed: [], startedTick: 0 };
    expect(objectiveStatus(content, early, progress, def).done).toBe(false);
    expect(objectiveStatus(content, { ...early, flags: { ...early.flags, [`decoyed.${MAW}`]: true } }, progress, def).done).toBe(true);
    expect(objectiveStatus(content, { ...early, flags: { ...early.flags, [`destroyed.${MAW}`]: true } }, progress, def).done).toBe(true);
    // The transmission log keeps chapter 5's calls to read again.
    const s = readComms(early);
    expect(selectTransmissionLog(content, s).map((t) => t.id)).toEqual(expect.arrayContaining(['dialogue.rill.comet-news', 'dialogue.ivo.pale-call']));
    expect(nextObjective(content, s, TAIL_GIANT)!.id).toBe('meet-ool');
  });
});

const TIMES: Record<string, number> = {};
const CREDITS: Record<string, number> = {};

describe('haul times (game minutes, measured above)', () => {
  it('prints them for the hand-back', () => {
    console.log('chapter 5 haul times (game minutes):', JSON.stringify(TIMES), 'credits made on the haul beyond the 18,000 Cr reward:', JSON.stringify(CREDITS));
    expect(true).toBe(true);
  });
});

