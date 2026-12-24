import { describe, expect, it } from 'vitest';
import { CROWN_CLUE, EventNews } from '../../src/application/event-news.ts';
import { missionMarkers } from '../../src/application/navigation.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { plainText } from '../../src/application/text-layout.ts';
import { selectDialogue, selectHud, selectJournal, selectTarget, selectTransmissionLog } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { colonyAt } from '../../src/domain/colony.ts';
import { applyCommand, FUEL_CELL } from '../../src/domain/commands.ts';
import type { DialogueDef } from '../../src/domain/content-types.ts';
import { commandPoints, planJob } from '../../src/domain/fleet.ts';
import { campaignChapter, nextObjective, openingNode } from '../../src/domain/missions.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { lessonsDue } from '../../src/domain/tutorial.ts';
import type { GameEvent, GameState, StoredShip } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { brokerage } from '../../src/domain/trade.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { enterSector, visibleContacts } from '../../src/domain/world.ts';
import { fightFlagship } from './encounter-helpers.ts';
import { aimAt, assertInvariants, cmd, flyTo, must, openWorld, rawContent, steps } from './helpers.ts';

/**
 * Chapter 4, "The Price of Ownership" (masterplan v1.0 §10), end to end through real commands and fixed
 * ticks: every way to the Ore Crown deed in 4.1, the 4.2 supply line by trade dock, by fleet trade route and
 * by hand with the Union convoy, and all three answers to the Crownbreaker in 4.3 (fight, hold the claim,
 * the ceasefire with its interception run). Chapters 1–3 are played in their own tests; these start from a
 * pilot who has just filed Kepler's credentials (3.3's rewards held). Long hauls inside a sector put the
 * ship at rest near the place (as chapter3.test.ts does); every mission step itself is flown, docked,
 * talked, mined, fought, escorted and run.
 */

const content = bundledContent();
const HOLD = { thrust: { x: 0, y: 0 }, brake: true };
const SECOND = 30;
const DISPUTE = 'mission.ch4.ore-crown-dispute';
const SUPPLY = 'mission.ch4.supply-line';
const CROWNBREAKER = 'mission.ch4.crownbreaker';
const CHAPTERS_1_3 = ['mission.ch1.broken-contract', 'mission.ch1.empty-rock', 'mission.ch1.hollow-17', 'mission.ch2.more-hands', 'mission.ch2.ember-run', 'mission.ch2.second-seat', 'mission.ch3.freeport-passage', 'mission.ch3.no-captain', 'mission.ch3.broken-armada'];
const CROSSING = 'sector.kepler.narrow-crossing';
const GATE = 'sector.kepler.helix-gate';
const CROWN = 'sector.kepler.ore-crown';
const DOCK_NINE = 'sector.anchor.dock-nine';
const NICKEL = 'resource.nickel-ore';
const ALLOY = 'resource.alloy-plates';
const PLATES = 'resource.ferrite-plates';
const GLASS = 'resource.glass';
const UNION = 'faction.belt-union';
const HELIX = 'faction.helix-consortium';
const KLYKK = 'faction.klykk-mutual';
const AC = 'module.weapon.autocannon-mk1';
const PL = 'module.weapon.pulse-laser-mk1';
const ION = 'module.weapon.ion-cannon-mk1';
const DOCK = 'building.logistics.trade-dock';
const SOLAR = 'building.power.solar-array';
const CROWN_SITE = 'site.kepler.ore-crown';
const HOME_SITE = 'site.anchor.first-claim';
const CONVOY = 'convoy.kepler.crown-supply';
const DEFENCE = 'defence.kepler.crown-claim';
const RUN = 'run.kepler.manifest-run';
const ENCOUNTER = 'encounter.crownbreaker';

const sector = (id: string) => content.sectors.get(id)!;
const contactIn = (sec: string, id: string) => sector(sec).contacts.find((c) => c.id === id)!;
const landmark = (sec: string, id: string) => sector(sec).landmarks.find((l) => l.id === id)!;
const banda = contactIn(CROWN, 'contact.oriel-banda');
const ivo = contactIn(CROWN, 'contact.ivo-crown');
const zekk = contactIn(CROWN, 'contact.arbiter-zekk');
const kade = contactIn(CROWN, 'contact.kade-crown');
const rook = contactIn(GATE, 'contact.sable-rook');
const varga = contactIn(CROSSING, 'contact.inspector-varga');
const crownSite = sector(CROWN).claimSites.find((c) => c.id === CROWN_SITE)!;
const crownWatch = sector(CROWN).stations[0]!;
const helixGate = sector(GATE).stations[0]!;

// ---------- Helpers ----------

/** Put the ship at rest at a point (a long haul inside one sector), then let one tick see it there. */
function at(s: GameState, x: number, y: number): GameState {
  return steps(content, { ...s, ship: { ...s.ship, x, y, vx: 0, vy: 0, throttle: 0 } }, HOLD, 1);
}

/** Jump through a gate from inside its ring. */
function through(s: GameState, gateId: string): GameState {
  const g = sector(s.sectorId).gates.find((x) => x.id === gateId)!;
  return must(content, at(leave(s), g.x, g.y), { type: 'Jump', gate: g.id });
}

/** The gate route between Kepler's three sectors (all one jump apart). */
function go(s: GameState, to: string): GameState {
  if (s.sectorId === to) return s;
  const gate = sector(s.sectorId).gates.find((g) => g.to.sector === to)!;
  return through(s, gate.id);
}

function dock(s: GameState): GameState {
  const st = sector(s.sectorId).stations[0]!;
  return must(content, must(content, flyTo(content, at(leave(s), st.x, st.y + st.collisionRadius + 120), st.x, st.y, st.dockRadius - 40), { type: 'Dock', station: st.id }), { type: 'SkipDocking' });
}

function leave(s: GameState): GameState {
  return s.dockedAt === null ? s : must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
}

function say(s: GameState, choice: string): GameState {
  return must(content, s, { type: 'ResolveChoice', dialogue: s.dialogue!.id, node: s.dialogue!.node, choice });
}

/** Talk to a contact (flying the last stretch), then answer with the given choices in order. */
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

function sell(s: GameState, resource: string, units: number): { s: GameState; events: GameEvent[] } {
  const r = applyCommand(content, s, cmd({ type: 'Sell', resource, units, quoteVersion: s.markets[s.dockedAt!]!.version }));
  if (!r.ok) throw new Error(r.detail);
  return { s: r.value.state, events: [...r.value.events] };
}

type Input = { thrust: { x: number; y: number }; brake: boolean };

/**
 * Run ticks with a pilot, collecting events, until `until` holds or `max` ticks pass. The pilot may give
 * commands first (select, fire: returned as `state`) and then the stick for this tick.
 */
function fly(s0: GameState, max: number, pilot: (s: GameState) => Input | { state: GameState; input: Input }, until: (s: GameState, events: readonly GameEvent[]) => boolean = () => false): { s: GameState; events: GameEvent[]; ticks: number } {
  let s = s0;
  const events: GameEvent[] = [];
  let t = 0;
  for (; t < max && !until(s, events); t++) {
    const p = pilot(s);
    const input = 'state' in p ? p.input : p;
    if ('state' in p) s = p.state;
    const out = stepWorld(content, s, input);
    s = out.state;
    events.push(...out.events);
  }
  return { s, events, ticks: t };
}

/** A pilot who turns on the nearest raider to `guard` (selecting it and firing), else flies to `home`. */
const defender = (guard: { x: number; y: number }, home: (s: GameState) => Input, reach = 130) => (x: GameState): { state: GameState; input: Input } => {
  const raider = [...x.encounter.wing].sort((a, b) => Math.hypot(a.x - guard.x, a.y - guard.y) - Math.hypot(b.x - guard.x, b.y - guard.y))[0];
  if (!raider) return { state: x, input: home(x) };
  let t = x.target !== raider.id ? must(content, x, { type: 'SelectTarget', target: raider.id }) : x;
  if (!t.combat.firing) t = must(content, t, { type: 'SetFiring', firing: true });
  // Inside reach the pilot keeps the nose on it (turning is fully manual, M6-COMBAT-01b).
  return { state: t, input: Math.hypot(raider.x - t.ship.x, raider.y - t.ship.y) <= reach ? aimAt(t, raider.x, raider.y) : toward(t, raider.x, raider.y, reach) };
};

const toward = (s: GameState, x: number, y: number, stop = 20): Input => {
  const dx = x - s.ship.x;
  const dy = y - s.ship.y;
  const d = Math.hypot(dx, dy);
  return d <= stop ? HOLD : { thrust: { x: dx / d, y: dy / d }, brake: false };
};

/** Mine `units` of a resource from the nearest rock of it (selecting and mining as the player does). */
function mine(state: GameState, resource: string, units: number, near: { x: number; y: number }): GameState {
  let s = state;
  for (let guard = 0; guard < 12 && (s.cargo[resource] ?? 0) < units; guard++) {
    const rock = [...s.asteroids].filter((a) => a.resource === resource && a.remaining > 0).sort((a, b) => Math.hypot(a.x - near.x, a.y - near.y) - Math.hypot(b.x - near.x, b.y - near.y))[0]!;
    s = at(s, rock.x + rock.radius + 25, rock.y);
    s = must(content, s, { type: 'SelectTarget', target: rock.id });
    s = must(content, s, { type: 'StartMining' });
    for (let i = 0; i < 120 * SECOND && s.mining.active && (s.cargo[resource] ?? 0) < units; i++) s = stepWorld(content, s, HOLD).state;
    if (s.mining.active) s = must(content, s, { type: 'StopMining' });
  }
  return s;
}


/**
 * A pilot who has just filed Kepler's credentials (3.3 done by paying Kade): chapters 1–3 complete, the home
 * claim staked with a refinery, a Kestrel (mining laser, autocannon, cargo rack) in flight in Narrow Crossing
 * by the Cinder lane, and the Jackal from 3.2 parked at Crown Watch with its two guns (M6-HARDPOINTS-01: the ion cannon
 * it carried on its old third mount is in storage).
 */
function chapterThreeDone(credits = 20_000): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  const home = sector(DOCK_NINE).claimSites[0]!;
  s = flyTo(content, s, home.x, home.y, home.manageRadius - 25);
  s = must(content, s, { type: 'Claim', site: HOME_SITE });
  const modules = { ...s.modules, 'module-instance.80': 'module.utility.cargo-rack', 'module-instance.81': AC, 'module-instance.82': PL, 'module-instance.83': ION };
  const jackal: StoredShip = { id: 'ship.instance.3', hullId: 'hull.ragline.jackal', name: 'Jackal', fit: { 'weapon-1': 'module-instance.81', 'weapon-2': 'module-instance.82' }, fitVersion: 1, openedSpots: [], spotFees: {}, fireModes: {}, livery: 'livery.standard', hull: 250_000, station: crownWatch.id, job: null };
  s = { ...s, credits, modules, fit: { ...s.fit, 'utility-1': 'module-instance.80' }, fitVersion: s.fitVersion + 1, hangar: [jackal], nextShip: 4 };
  // Every flag chapters 1–3 reward (a save is filled in with them on load), and how 3.3 went.
  const rewarded = Object.fromEntries(CHAPTERS_1_3.flatMap((m) => content.missions.get(m)!.rewards.flatMap((e) => (e.type === 'flag' ? [[e.key, true] as const] : []))));
  s = { ...s, flags: { ...s.flags, ...rewarded, 'kepler.filed': true, 'kade.paid': true }, missions: { active: {}, completed: CHAPTERS_1_3, pinned: null } };
  s = enterSector(content, { ...s, cargo: { [FUEL_CELL]: 2 } }, CROSSING, -3100, -230, Math.PI / 2, []);
  return steps(content, { ...s, encounter: { ...s.encounter, nextSpawnTick: null } }, HOLD, 1);
}

/** Raiders off for a long scripted stretch (the sector raids are tested elsewhere; set pieces bring their own). */
const calm = (s: GameState): GameState => ({ ...s, encounter: { ...s.encounter, nextSpawnTick: null } });


// ---------- 4.1 Ore Crown Dispute ----------

/** 4.1 under way with both claims heard: Banda at Crown Watch, Rook by her call (the abridged version). */
function claimsHeard(base = chapterThreeDone()): GameState {
  let s = base;
  expect(s.missions.active[DISPUTE]).toBeDefined();
  expect(s.missions.pinned).toBe(DISPUTE);
  expect(campaignChapter(content, s)).toBe(4);
  expect(commandPoints(content, s)).toBe(8);
  expect(s.comms).toEqual(['dialogue.ivo.kepler-call']);
  s = readComms(s, { 'dialogue.ivo.kepler-call': ['flags', 'ok'] });
  // The cast is out: Rook at the Gate, Varga at Customs, four faces at Ore Crown.
  expect(visibleContacts(sector(CROSSING), s).map((c) => c.id)).toEqual([varga.id]);
  expect(visibleContacts(sector(CROWN), s).map((c) => c.id)).toEqual(['contact.oriel-banda', 'contact.ivo-crown', 'contact.pell-achterberg', 'contact.arbiter-zekk']);
  expect(selectHud(content, s).objective).toBe("Ore Crown Dispute: Hear the Union's claim from Oriel Banda at Crown Watch, in Ore Crown");
  s = calm(go(s, CROWN));
  expect(missionMarkers(content, s)).toContainEqual({ x: banda.x, y: banda.y, label: "Hear the Union's claim from Oriel Banda at Crown Watch, in Ore Crown", kind: 'site' });
  // The rock is locked by the dispute, with the reason on its card.
  const locked = must(content, at(s, crownSite.x, crownSite.y + 120), { type: 'SelectTarget', target: CROWN_SITE });
  expect(selectTarget(content, locked)!.action).toMatchObject({ kind: 'claim', enabled: false, reason: crownSite.requires!.lockedText });
  s = talk(s, ivo, ['ends', 'helix', 'bye']);
  s = talk(s, banda, ['claim', 'me', 'settle', 'bye']);
  expect(s.flags['crown.union-heard']).toBe(true);
  // Rook calls at once: the backup for a pilot who would rather not fly into Helix space.
  expect(s.comms).toEqual(['dialogue.rook.call']);
  s = readComms(s, { 'dialogue.rook.call': ['abridged', 'ok'] });
  expect(s.missions.active[DISPUTE]!.stage).toBe(1);
  expect(selectHud(content, s).objective).toBe("Ore Crown Dispute: Work the rock, or buy Helix's filing, or call in your standing, or have the Klykk arbiter walk it");
  return s;
}

/** Register the deed with Banda (stage 3) and check 4.1's rewards, once. */
function register(state: GameState): { s: GameState; events: GameEvent[] } {
  let s = go(state, CROWN);
  expect(s.missions.active[DISPUTE]!.stage).toBe(2);
  expect(s.flags['crown.deed-won']).toBe(true);
  expect(selectHud(content, s).objective).toBe('Ore Crown Dispute: Register the deed with Oriel Banda at Crown Watch');
  const credits = s.credits;
  s = talk(s, banda, []);
  expect(s.dialogue!.node).toBe('register');
  const r = applyCommand(content, s, cmd({ type: 'ResolveChoice', dialogue: 'dialogue.banda.crown-watch', node: 'register', choice: 'register' }));
  if (!r.ok) throw new Error(r.detail);
  expect(r.value.events).toContainEqual({ type: 'MissionCompleted', mission: DISPUTE });
  // Clue M4 (M7-WORLD-06): from Banda's copy of the camp log, unless the camp itself was recovered during 4.1.
  const clue = new EventNews(content).read(r.value.state, r.value.events, false).filter((n) => n.short === CROWN_CLUE.short);
  if (s.flags[`salvaged.${CROWN_CLUE.landmark}`] === true) expect(clue).toEqual([]);
  else expect(clue.map((n) => [n.text, n.pip, n.category, n.delayMs])).toEqual([[plainText(CROWN_CLUE.file), true, 'discovery', CROWN_CLUE.fileDelayMs]]);
  expect(r.value.events).toContainEqual({ type: 'ClaimSlotsRaised', slots: 2 });
  s = say(r.value.state, 'bye');
  expect(s.credits).toBe(credits + 6000);
  expect(s.flags['deed.ore-crown']).toBe(true);
  expect(s.claimSlots).toBe(2);
  // 4.2 begins at once; PIP's second-claim plan and Ivo's call are waiting.
  expect(s.missions.active[SUPPLY]).toBeDefined();
  expect(s.comms).toEqual(['dialogue.pip.second-claim', 'dialogue.ivo.supply-call']);
  const after = steps(content, s, HOLD, 5 * SECOND);
  expect(after.missions.completed.filter((m) => m === DISPUTE)).toHaveLength(1);
  expect(after.credits).toBe(s.credits);
  assertInvariants(content, after);
  return { s, events: [...r.value.events] };
}

describe('chapter 4.1, Ore Crown Dispute', () => {
  it('work: forty nickel mined off the Crown Shoulder and logged by Banda; +10 Union; 6,000 Cr, the deed and a second claim slot once', () => {
    let s = claimsHeard();
    const union = s.reputation[UNION] ?? 0;
    // Banda will not log work the hold does not carry.
    s = talk(s, banda, []);
    expect(s.dialogue!.node).toBe('routes');
    expect(selectDialogue(content, s)!.choices.find((c) => c.id === 'work')!.locked).toBe('Needs 40 nickel ore in the hold (0/40)');
    s = say(s, 'bye');
    s = mine(s, NICKEL, 40, { x: 1600, y: -950 });
    expect(s.missions.active[DISPUTE]!.done).toContain('work-mine');
    expect(selectHud(content, s).objective).toBe('Ore Crown Dispute: Deliver 40 nickel to Oriel Banda: the first work logged on the Crown');
    s = talk(s, banda, ['work', 'log']);
    expect(s.cargo[NICKEL] ?? 0).toBe(0);
    s = say(s, 'bye');
    expect(s.missions.active[DISPUTE]!.stage).toBe(2);
    expect(s.reputation[UNION]).toBe(union + 10);
    const { s: done } = register(s);
    // The deed opens the rock, and the licence now covers it.
    const claimed = must(content, at(done, crownSite.x, crownSite.y + 100), { type: 'Claim', site: CROWN_SITE });
    expect(claimed.colonies.map((c) => c.site)).toEqual([HOME_SITE, CROWN_SITE]);
    assertInvariants(content, claimed);
  });

  it("buy: Rook face to face, 4,500 Cr for Helix's filing with a trade permit (brokerage 4% to 1%); Banda registers it anyway", () => {
    let s = chapterThreeDone();
    s = readComms(s);
    // The Gate first this time: Rook's own costed version counts as hearing Helix.
    s = calm(go(s, GATE));
    expect(brokerage(content, s, helixGate)).toEqual({ permille: 40, reduction: null });
    s = talk(s, rook, ['crown', 'union', 'price', 'bye']);
    expect(s.flags['crown.helix-heard']).toBe(true);
    s = go(s, CROWN);
    s = talk(s, banda, ['claim', 'settle', 'bye']);
    // Rook's call arrives knowing you have heard her.
    expect(s.comms).toEqual(['dialogue.rook.call']);
    s = must(content, s, { type: 'OpenComms' });
    expect(s.dialogue!.node).toBe('known');
    s = say(s, 'ok');
    expect(s.missions.active[DISPUTE]!.stage).toBe(1);
    s = go(s, GATE);
    const credits = s.credits;
    s = talk(s, rook, ['buy', 'pay']);
    expect(s.credits).toBe(credits - 4500);
    expect(s.flags['helix.permit']).toBe(true);
    expect(brokerage(content, s, helixGate)).toEqual({ permille: 10, reduction: 'Helix trade permit' });
    expect(s.missions.active[DISPUTE]!.stage).toBe(2);
    expect(s.comms).toEqual(['dialogue.banda.bought']);
    s = readComms(s, { 'dialogue.banda.bought': ['feelings', 'ok'] });
    // Rook's door now opens on the permit holder.
    expect(openingNode(content.dialogues.get(rook.dialogue)!, s)).toBe('permit-holder');
    const { s: done } = register(s);
    expect(done.credits).toBe(credits - 4500 + 6000);
  });

  it('standing: Trusted with the Union, Banda signs the filing over under section nine; Trusted with Helix, Rook assigns hers for nothing', () => {
    let s = claimsHeard();
    s = talk(s, banda, []);
    expect(selectDialogue(content, s)!.choices.find((c) => c.id === 'trust')!.locked).toBe('Needs Trusted standing (25+) with the Belt Union');
    s = say(s, 'bye');
    const trusted = { ...s, reputation: { ...s.reputation, [UNION]: 30 } };
    let t = talk(trusted, banda, ['trust', 'sign']);
    expect(t.missions.active[DISPUTE]!.stage).toBe(2);
    expect(t.credits).toBe(s.credits);
    register(t);
    // The Helix way: the same route, at the Gate.
    t = go({ ...s, reputation: { ...s.reputation, [HELIX]: 26 } }, GATE);
    t = talk(t, rook, []);
    expect(t.dialogue!.node).toBe('offer');
    t = say(say(t, 'trust'), 'sign');
    expect(t.missions.active[DISPUTE]!.stage).toBe(2);
    expect(t.flags['helix.permit']).toBeUndefined();
    register(t);
  });

  it("arbitration: Zekk-of-Nine retained, both stakes deep scanned, the survey camp's log recovered, the count sworn on two arms", () => {
    let s = claimsHeard();
    s = talk(s, zekk, ['how', 'walk', 'yes', 'bye']);
    // Before the walk, the ruling is locked with the next count named.
    s = talk(s, zekk, []);
    expect(s.dialogue!.node).toBe('count');
    expect(selectDialogue(content, s)!.choices.find((c) => c.id === 'swear')!.locked).toBe('Deep scan the Union filing beacon first (north of the rock)');
    s = say(s, 'bye');
    for (const id of ['landmark.union-stake', 'landmark.helix-stake']) {
      const l = landmark(CROWN, id);
      expect(missionMarkers(content, s).some((m) => m.x === l.x && m.y === l.y)).toBe(true);
      s = at(s, l.x - 300, l.y + 200);
      s = must(content, s, { type: 'SelectTarget', target: id });
      s = must(content, s, { type: 'StartDeepScan' });
      s = steps(content, s, HOLD, 3 * SECOND);
      expect(s.flags[`scanned.${id}`]).toBe(true);
    }
    const camp = landmark(CROWN, 'landmark.surveyors-camp');
    s = at(s, camp.x - camp.collisionRadius - 100, camp.y);
    s = flyTo(content, s, camp.x, camp.y, camp.collisionRadius + 50);
    const salvaged = applyCommand(content, s, cmd({ type: 'Salvage', landmark: camp.id }));
    if (!salvaged.ok) throw new Error(salvaged.detail);
    s = salvaged.value.state;
    // Clue M4 where the log is recovered, after the objective's own news; registration then says nothing more.
    const told = new EventNews(content).read(s, salvaged.value.events, false);
    expect(told.filter((n) => n.short === CROWN_CLUE.short).map((n) => n.text)).toEqual([plainText(CROWN_CLUE.camp)]);
    expect(told.at(-1)!.text).toBe(plainText(CROWN_CLUE.camp));
    expect(nextObjective(content, s, DISPUTE)!.id).toBe('ruling');
    const klykk = s.reputation[KLYKK] ?? 0;
    s = talk(s, zekk, ['swear', 'swear']);
    expect(s.dialogue!.node).toBe('ruled');
    expect(s.lexicon['language.clicktrade']).toContain('formal-pact');
    s = say(s, 'bye');
    expect(s.missions.active[DISPUTE]!.stage).toBe(2);
    expect(s.reputation[KLYKK]).toBe(klykk + 5);
    register(s);
  });

  it('hostile with Helix: Rook sells nothing and says why; the Union charter still settles it and Banda registers it', () => {
    let s = claimsHeard();
    s = { ...s, reputation: { ...s.reputation, [HELIX]: -70 } };
    s = calm(go(s, GATE));
    s = talk(s, rook, []);
    expect(s.dialogue!.node).toBe('offer');
    expect(selectDialogue(content, s)!.choices.find((c) => c.id === 'buy')!.locked).toBe('The Consortium sells nothing to a pilot its patrols are told to stop');
    expect(applyCommand(content, s, cmd({ type: 'ResolveChoice', dialogue: rook.dialogue, node: 'offer', choice: 'buy' }))).toMatchObject({ ok: false, code: 'choice-locked' });
    s = say(s, 'bye');
    s = calm(go(s, CROWN));
    s = mine(s, NICKEL, 40, { x: 1600, y: -950 });
    s = talk(s, banda, ['work', 'log', 'bye']);
    register(s);
  });
});

// ---------- 4.2 Supply Line ----------

/** 4.1 done the quick way (Union standing), 4.2's contract taken from Ivo: the convoy waits at Customs. */
function contractTaken(base = chapterThreeDone(), credits?: number): GameState {
  let s = claimsHeard(base);
  s = talk({ ...s, reputation: { ...s.reputation, [UNION]: 30 } }, banda, ['trust', 'sign']);
  s = register(s).s;
  s = readComms(s, { 'dialogue.pip.second-claim': ['plan', 'ok'], 'dialogue.ivo.supply-call': ['licences', 'ok'] });
  if (credits !== undefined) s = { ...s, credits };
  // The licences arrived with the contract (masterplan: "introduce trade dock, fusion").
  expect(s.flags['licence.trade-dock'] && s.flags['licence.fusion']).toBe(true);
  expect(selectHud(content, s).objective).toBe('Supply Line: Meet Ivo Serrat at Ore Crown to take the Union supply contract');
  s = talk(s, ivo, ['ways']);
  expect(s.flags['supply.contract']).toBe(true);
  s = say(say(s, 'defence'), 'bye');
  s = steps(content, s, HOLD, 1);
  expect(s.missions.active[SUPPLY]!.stage).toBe(1);
  // The Union convoy has formed up at Crossing Customs and waits for an escort.
  expect(s.scenarios.convoys.map((c) => c.id)).toEqual([CONVOY]);
  expect(selectHud(content, s).objective).toBe('Supply Line: Run a trade dock route, or run a fleet trade route, or ride with the Union convoy');
  return s;
}

/** Report to Banda (stage 3): 8,000 Cr, the trade dock kit (a free dock) and the shield array plan, once. */
function report(state: GameState, kitAt: string): GameState {
  let s = go(state, CROWN);
  expect(s.flags['supply.delivered']).toBe(true);
  expect(s.comms).toContain('dialogue.banda.supplied');
  s = readComms(s);
  const credits = s.credits;
  const grantsBefore = colonyAt(s, kitAt)!.grants[DOCK] ?? 0;
  s = talk(s, banda, []);
  expect(s.dialogue!.node).toBe('supplied');
  const r = applyCommand(content, s, cmd({ type: 'ResolveChoice', dialogue: banda.dialogue, node: 'supplied', choice: 'else' }));
  if (!r.ok) throw new Error(r.detail);
  expect(r.value.events).toContainEqual({ type: 'MissionCompleted', mission: SUPPLY });
  expect(r.value.events).toContainEqual({ type: 'BuildingGranted', site: kitAt, building: DOCK });
  s = say(r.value.state, 'bye');
  expect(s.credits).toBe(credits + 8000);
  expect(colonyAt(s, kitAt)!.grants[DOCK]).toBe(grantsBefore + 1);
  expect(s.flags['licence.shield-array']).toBe(true);
  // 4.3 starts at once: Kade's call, and his ship on the commons.
  expect(s.missions.active[CROWNBREAKER]).toBeDefined();
  expect(s.comms).toEqual(['dialogue.kade.crown-call']);
  expect(visibleContacts(sector(CROWN), s).some((c) => c.id === kade.id)).toBe(true);
  const after = steps(content, s, HOLD, 5 * SECOND);
  expect(after.missions.completed.filter((m) => m === SUPPLY)).toHaveLength(1);
  expect(after.credits).toBe(s.credits);
  assertInvariants(content, after);
  return s;
}

/** Fly the ship to the Ore Crown rock, inside its manage radius. */
const atCrown = (s: GameState): GameState => flyTo(content, at(leave(go(s, CROWN)), crownSite.x + 60, crownSite.y + 200), crownSite.x, crownSite.y, crownSite.manageRadius - 30);

describe('chapter 4.2, Supply Line', () => {
  it('trade dock: Ore Crown staked, a solar array and a dock built, Helix plate unloaded, the shuttle sells 100 at Crown Watch; the convoy stands down', () => {
    let s = contractTaken();
    // PIP's second-claim lesson is due at the rock.
    s = atCrown(s);
    expect(lessonsDue(content, s).map((l) => l.id)).toContain('lesson.second-claim');
    s = must(content, s, { type: 'Claim', site: CROWN_SITE });
    expect(missionMarkers(content, s)).toContainEqual({ x: crownSite.x, y: crownSite.y, label: 'Build a trade dock on Ore Crown (stake the rock first)', kind: 'site' });
    // Materials for the dock: alloy and glass bought at Crown Watch.
    s = dock(s);
    s = buy(buy(s, ALLOY, 20), GLASS, 8);
    s = atCrown(s);
    s = must(content, s, { type: 'Transfer', resource: ALLOY, units: 20, direction: 'to-colony' });
    s = must(content, s, { type: 'Transfer', resource: GLASS, units: 8, direction: 'to-colony' });
    s = must(content, s, { type: 'Build', def: SOLAR, socket: 0 });
    s = must(content, s, { type: 'Build', def: DOCK, socket: 1 });
    expect(s.missions.active[SUPPLY]!.done).toContain('dock-build');
    expect(lessonsDue(content, s).map((l) => l.id)).toContain('lesson.trade-dock');
    // A hundred plates from Helix Gate, two hauls (two fuel cells ride along), unloaded into the rock's storage.
    for (const units of [68, 32]) {
      s = dock(go(s, GATE));
      s = buy(s, PLATES, units);
      s = atCrown(s);
      s = must(content, s, { type: 'Transfer', resource: PLATES, units, direction: 'to-colony' });
    }
    const dockId = colonyAt(s, CROWN_SITE)!.buildings.find((b) => b.def === DOCK)!.id;
    s = must(content, s, { type: 'SetRoute', building: dockId, order: { kind: 'sell', resource: PLATES, station: crownWatch.id, keep: 0 } });
    expect(lessonsDue(content, s).map((l) => l.id)).not.toContain('lesson.trade-dock');
    expect(selectHud(content, s).objective).toBe('Supply Line: Give the dock a route: its shuttle sells 100 alloy or ferrite plates at Crown Watch (0/100)');
    const run = fly(s, 6 * 60 * SECOND, () => HOLD, (x) => x.missions.active[SUPPLY]?.stage !== 1);
    s = run.s;
    const sold = run.events.filter((e) => e.type === 'DockTraded' && e.station === crownWatch.id).reduce((n, e) => n + (e.type === 'DockTraded' ? e.units : 0), 0);
    expect(sold).toBe(100);
    expect(run.events).toContainEqual({ type: 'MissionRouteTaken', mission: SUPPLY, stage: 'supply', route: 'dock' });
    // The route not taken: the convoy is called off.
    expect(s.scenarios.convoys).toEqual([]);
    report(s, CROWN_SITE);
  });

  it('fleet trade route: a Helix permit from Rook, a Lantern bought and crewed at Helix Gate, alloy run to Crown Watch until 100 are sold', () => {
    let s = contractTaken(chapterThreeDone(30_000));
    s = dock(go(s, GATE));
    s = must(content, s, { type: 'BuyHull', hull: 'hull.vela.lantern' });
    const lantern = s.hangar.find((sh) => sh.hullId === 'hull.vela.lantern')!;
    s = must(content, s, { type: 'HireCaptain', ship: lantern.id });
    // Without a permit, alloy is off the plan with the reason.
    expect(planJob(content, s, lantern, { kind: 'trade', resource: ALLOY, to: crownWatch.id }).blocked).toMatch(/^Helix restricted list/);
    s = talk(s, rook, []);
    expect(s.dialogue!.node).toBe('owner');
    s = say(say(s, 'permit'), 'pay');
    expect(s.flags['helix.permit']).toBe(true);
    s = dock(s);
    const plan = planJob(content, s, s.hangar.find((sh) => sh.id === lantern.id)!, { kind: 'trade', resource: ALLOY, to: crownWatch.id });
    expect(plan.blocked).toBeNull();
    expect(plan.creditsPerTrip).toBeGreaterThan(plan.costPerTrip);
    s = must(content, s, { type: 'AssignJob', ship: lantern.id, order: { kind: 'trade', resource: ALLOY, to: crownWatch.id } });
    expect(s.missions.active[SUPPLY]!.done).toContain('fleet-job');
    const run = fly(s, 12 * 60 * SECOND, () => HOLD, (x) => x.missions.active[SUPPLY]?.stage !== 1);
    s = run.s;
    const sold = run.events.filter((e) => e.type === 'FleetSold' && e.station === crownWatch.id).reduce((n, e) => n + (e.type === 'FleetSold' ? e.units : 0), 0);
    expect(sold).toBeGreaterThanOrEqual(100);
    expect(run.events).toContainEqual({ type: 'MissionRouteTaken', mission: SUPPLY, stage: 'supply', route: 'fleet' });
    // No Ore Crown claim: the dock kit goes to the home rock instead of being lost.
    report(s, HOME_SITE);
  });

  it('by hand with allied transport: a lost convoy forms again; the Jackal escorts it up the corridor; 40 Helix plates sold at Crown Watch', () => {
    let s = contractTaken();
    // Into the Jackal parked at Crown Watch: two guns for the corridor (M6-HARDPOINTS-01), room for forty plates.
    s = dock(go(s, CROWN));
    s = must(content, s, { type: 'SwitchShip', ship: 'ship.instance.3' });
    expect(shipStats(content, s).weapons).toHaveLength(2);
    s = buy(dock(go(s, GATE)), PLATES, 40);
    s = calm(go(s, CROSSING));
    // The waiting convoy is an offer: from Helix Gate the strip kept the routes; here beside it, it names the escort.
    expect(selectHud(content, s).objective).toMatch(/^ESCORT Crown supply convoy: 3\/3 freighters · hull 100% · waypoint 1\/4 · holding: stay within 520 of the lead$/);
    // A convoy shot to nothing while the mission still needs it forms again at Customs (the campaign cannot fail).
    const wrecked = { ...s, scenarios: { ...s.scenarios, convoys: s.scenarios.convoys.map((c) => ({ ...c, ships: [] })) } };
    const lost = stepWorld(content, wrecked, HOLD);
    expect(lost.events).toContainEqual({ type: 'ScenarioEnded', kind: 'convoy', id: CONVOY, outcome: 'lost', survivors: 0 });
    expect(lost.events).toContainEqual({ type: 'ScenarioStarted', kind: 'convoy', id: CONVOY });
    expect(lost.state.scenarios.convoys[0]!.ships).toEqual(s.scenarios.convoys[0]!.ships);
    s = lost.state;
    // Escort it: stay by the lead, turn on any raider that springs, guns firing.
    const lead = (x: GameState) => x.scenarios.convoys[0]?.ships.find((y) => !y.arrived) ?? { x: x.ship.x, y: x.ship.y };
    const run = fly(s, 8 * 60 * SECOND, (x) => defender(lead(x), (y) => toward(y, lead(y).x + 60, lead(y).y + 80, 50))(x), (x) => x.missions.active[SUPPLY]!.done.includes('escort'));
    s = run.s;
    expect(run.events.some((e) => e.type === 'WaveLaunched' && e.kind === 'convoy')).toBe(true);
    expect(s.scenarios.arrivals[CONVOY]).toBeGreaterThanOrEqual(2);
    expect(s.missions.active[SUPPLY]!.stage).toBe(1);
    expect(selectHud(content, s).objective).toBe('Supply Line: Sell the last 40 alloy or ferrite plates at Crown Watch yourself (0/40)');
    // Through the Ore Crown Gate beside the convoy's end, and the plates sold by hand.
    s = calm(dock(go(s, CROWN)));
    const sale = sell(s, PLATES, 40);
    expect(sale.events).toContainEqual({ type: 'MissionRouteTaken', mission: SUPPLY, stage: 'supply', route: 'convoy' });
    report(sale.s, HOME_SITE);
  });
});

// ---------- 4.3 Crownbreaker ----------

let crownbreakerStart: GameState | null = null;

/**
 * 4.3 just begun (4.2 by the fleet route), Kade's call answered, and the pilot in the Jackal at Crown Watch.
 * Ore Crown is not staked: the claim beacon is the deed's own.
 */
function crownbreakerStarted(): GameState {
  if (crownbreakerStart) return crownbreakerStart;
  let s = contractTaken(chapterThreeDone(30_000));
  s = dock(go(s, GATE));
  s = must(content, s, { type: 'BuyHull', hull: 'hull.vela.lantern' });
  const lantern = s.hangar.find((sh) => sh.hullId === 'hull.vela.lantern')!;
  s = must(content, s, { type: 'HireCaptain', ship: lantern.id });
  s = say(say(talk(s, rook, []), 'permit'), 'pay');
  s = must(content, dock(s), { type: 'AssignJob', ship: lantern.id, order: { kind: 'trade', resource: ALLOY, to: crownWatch.id } });
  s = fly(s, 12 * 60 * SECOND, () => HOLD, (x) => x.missions.active[SUPPLY]?.stage !== 1).s;
  s = report(s, HOME_SITE);
  // Kade keeps his word, and remembers how 3.3 went (he was paid).
  s = must(content, s, { type: 'OpenComms' });
  expect(s.dialogue!.node).toBe('call-paid');
  s = say(say(s, 'what'), 'ok');
  s = dock(s);
  s = must(content, s, { type: 'SwitchShip', ship: 'ship.instance.3' });
  s = calm(leave(s));
  expect(selectHud(content, s).objective).toBe('Crownbreaker: Fight the Crownbreaker, or hold the Ore Crown claim, or negotiate a ceasefire');
  expect(missionMarkers(content, s)).toContainEqual({ x: kade.x, y: kade.y, label: "Refuse Kade's toll to his face, on the Crown commons", kind: 'site' });
  crownbreakerStart = s;
  return s;
}

/** The last stage (Ivo's shipyard authorization) and the chapter's exit: rewards once, flags, Pale, two claim slots. */
function authorize(state: GameState, route: 'fight' | 'hold' | 'ceasefire'): GameState {
  let s = readComms(go(state, CROWN));
  expect(s.flags['crown.secure']).toBe(true);
  expect(s.flags[`crown.by-${route}`]).toBe(true);
  expect(visibleContacts(sector(CROWN), s).some((c) => c.id === kade.id)).toBe(false);
  expect(s.encounter.scripted).toEqual([]);
  expect(s.scenarios.defences).toEqual([]);
  expect(s.scenarios.runs).toEqual([]);
  expect(selectHud(content, s).objective).toBe('Crownbreaker: Collect the shipyard authorization from Ivo Serrat at Ore Crown');
  const credits = s.credits;
  s = talk(s, ivo, []);
  expect(s.dialogue!.node).toBe('authorize');
  const r = applyCommand(content, s, cmd({ type: 'ResolveChoice', dialogue: ivo.dialogue, node: 'authorize', choice: 'take' }));
  if (!r.ok) throw new Error(r.detail);
  expect(r.value.events).toContainEqual({ type: 'MissionCompleted', mission: CROWNBREAKER });
  s = r.value.state;
  expect(s.credits).toBe(credits + 10_000);
  for (const f of ['shipyard.authorization', 'unlock.pale', 'helix.permit']) expect(s.flags[f]).toBe(true);
  expect(s.claimSlots).toBe(2);
  // Larger ship plans: the Helix permit opens the restricted heavy hulls at the Gate's broker.
  // Chapter 5 begins at once: the Procession's news (Rill) and Ivo's call follow PIP's note.
  expect(s.comms).toEqual(['dialogue.rook.permit', 'dialogue.pip.chapter-four', 'dialogue.rill.comet-news', 'dialogue.ivo.pale-call']);
  s = readComms(s);
  // Exit check (masterplan): supply contract and threat resolved.
  expect(s.missions.completed).toEqual(expect.arrayContaining([DISPUTE, SUPPLY, CROWNBREAKER]));
  const later: GameEvent[] = [];
  const after = steps(content, s, HOLD, 5 * SECOND, later);
  expect(after.missions.completed.filter((m) => m === CROWNBREAKER)).toHaveLength(1);
  // Nothing paid twice: only the Lantern's own trade moves the credits now (a load sold or bought in these seconds).
  const trade = later.reduce((n, e) => n + (e.type === 'FleetSold' ? e.credits : e.type === 'FleetBought' ? -e.credits : 0), 0);
  expect(after.credits).toBe(s.credits + trade);
  // The story goes on with one mission; the side quests the chapter closed wait as leads at their offer (M8-ENDGAME C2).
  const active = Object.keys(after.missions.active);
  expect(active.filter((m) => content.missions.get(m)!.primary)).toEqual(['mission.ch5.tail-of-the-giant']);
  expect(active.filter((m) => !content.missions.get(m)!.primary).sort()).toEqual(['mission.ch4.empty-convoy', 'mission.ch4.two-flags']);
  for (const m of ['mission.ch4.empty-convoy', 'mission.ch4.two-flags']) expect(after.missions.active[m]!.stage, m).toBe(0);
  assertInvariants(content, after);
  return after;
}

describe('chapter 4.3, Crownbreaker', () => {
  // Simulates many game minutes over doubled sectors (M6-WORLD-SCALE): its own time budget; the assertions are unchanged.
  it('fight: the toll refused to Kade\'s face; the Crownbreaker and its escorts beaten through four phases; his bounty, a lifeboat call, 10,000 Cr', { timeout: 30_000 }, () => {
    let s = crownbreakerStarted();
    s = talk(s, kade, ['toll', 'fight', 'go']);
    expect(s.dialogue!.node).toBe('guns-warm');
    s = say(s, 'go');
    expect(s.encounter.scripted.map((e) => e.id)).toEqual([ENCOUNTER]);
    expect(visibleContacts(sector(CROWN), s).some((c) => c.id === kade.id)).toBe(false);
    expect(selectHud(content, s).objective).toBe('Crownbreaker: Beat the Crownbreaker and its escorts on the Crown commons');
    const credits = s.credits;
    const log = fightFlagship(content, s, 30 * 60 * 14, 0.3);
    expect(log.events).toContainEqual({ type: 'EncounterResolved', encounter: ENCOUNTER, outcome: 'destroyed' });
    expect(log.events).toContainEqual({ type: 'MissionRouteTaken', mission: CROWNBREAKER, stage: 'answer', route: 'fight' });
    expect(log.events.filter((e) => e.type === 'BossPhaseChanged')).toHaveLength(3);
    s = log.state;
    // Its bounty once (escorts pay none); the Lantern's trade runs go on meanwhile.
    expect(log.events.filter((e) => e.type === 'EnemyDestroyed' && e.bounty > 0).map((e) => (e.type === 'EnemyDestroyed' ? e.bounty : 0))).toEqual([content.enemies.get('enemy.red-wake.crownbreaker')!.bounty]);
    // At least the bounty, less only a load the Lantern bought and has not sold yet: the fight can end mid-run (the
    // ship-scale docks moved its timing, M7-SHIP-SCALE-CAPITAL), and that load is still in its hold.
    const lantern = s.hangar.find((sh) => sh.hullId === 'hull.vela.lantern')!;
    const lastBuy = [...log.events].reverse().find((e) => e.type === 'FleetBought' && e.ship === lantern.id);
    const inHold = lantern.job?.phase === 'outbound' && lastBuy?.type === 'FleetBought' ? lastBuy.credits : 0;
    expect(s.credits).toBeGreaterThanOrEqual(credits + 6000 - inHold);
    expect(s.comms).toEqual(['dialogue.kade.after-crownbreaker', 'dialogue.mara.crownbreaker']);
    s = must(content, s, { type: 'OpenComms' });
    s = say(say(s, 'hurt'), 'ok');
    s = must(content, s, { type: 'OpenComms' });
    expect(s.dialogue!.node).toBe('fought');
    s = say(s, 'ok');
    authorize(s, 'fight');
  });

  // Simulates many game minutes over doubled sectors (M6-WORLD-SCALE): its own time budget; the assertions are unchanged.
  it('hold: Banda lights the beacon; three waves at the unstaked claim held; saved and loaded mid-wave; the Crownbreaker stands down', { timeout: 30_000 }, () => {
    let s = crownbreakerStarted();
    s = go(s, CROWN);
    s = talk(s, banda, []);
    expect(s.dialogue!.node).toBe('siege');
    s = say(say(say(s, 'hold'), 'light'), 'go');
    expect(s.scenarios.defences.map((d) => [d.id, d.status])).toEqual([[DEFENCE, 'armed']]);
    expect(selectHud(content, s).objective).toBe('Crownbreaker: Hold the Ore Crown claim beacon through three waves');
    expect(missionMarkers(content, s)).toContainEqual({ x: crownSite.x, y: crownSite.y, label: 'Hold the Ore Crown claim beacon through three waves', kind: 'site' });
    s = at(leave(s), crownSite.x - 150, crownSite.y + 150);
    let saved = false;
    const run = fly(s, 6 * 60 * SECOND, defender(crownSite, (x) => toward(x, crownSite.x - 150, crownSite.y + 150, 30)), (x, events) => {
      // A save with the zone active and raiders out round-trips exactly.
      if (!saved && x.encounter.wing.length > 0) {
        const back = decodeSave(encodeSave(x, 9, 1_800_000_000_000), content);
        if (!back.ok) throw new Error(back.detail);
        expect(back.value.state).toEqual(x);
        expect(selectHud(content, x).objective).toMatch(/^HOLD the Ore Crown claim: wave 1\/3 · \d raiders? · Claim beacon \d+%$/);
        saved = true;
      }
      return events.some((e) => e.type === 'MissionRouteTaken');
    });
    expect(saved).toBe(true);
    expect(run.events).toContainEqual({ type: 'ScenarioEnded', kind: 'defence', id: DEFENCE, outcome: 'held', survivors: 0 });
    expect(run.events).toContainEqual({ type: 'MissionRouteTaken', mission: CROWNBREAKER, stage: 'answer', route: 'hold' });
    s = run.s;
    expect(s.comms).toEqual(['dialogue.kade.claim-held', 'dialogue.mara.crownbreaker']);
    authorize(s, 'hold');
  });

  it('ceasefire: two manifests from the convoy wrecks, sealed by Varga, run up the corridor past the pickets (saved mid-run); the hearing ends the toll', () => {
    let s = crownbreakerStarted();
    s = talk(s, kade, ['terms', 'bye']);
    s = calm(go(s, CROSSING));
    for (const id of ['landmark.honest-weight', 'landmark.quiet-tally']) {
      const l = landmark(CROSSING, id);
      expect(missionMarkers(content, s).some((m) => m.x === l.x && m.y === l.y)).toBe(true);
      s = at(s, l.x - 140, l.y);
      s = flyTo(content, s, l.x, l.y, 50);
      s = must(content, s, { type: 'Salvage', landmark: id });
    }
    expect(selectHud(content, s).objective).toBe('Crownbreaker: Enter the manifests as evidence: Inspector Varga at Crossing Customs, or Zekk-of-Nine');
    s = talk(s, varga, []);
    expect(s.dialogue!.node).toBe('manifests');
    s = say(say(say(s, 'enter'), 'seal'), 'bye');
    expect(s.flags['carry.manifests']).toBe(true);
    expect(s.scenarios.runs.map((r) => [r.id, r.status])).toEqual([[RUN, 'armed']]);
    const def = content.scenarios.runs.get(RUN)!;
    expect(missionMarkers(content, s)).toContainEqual({ x: def.start.x, y: def.start.y, label: "Run the manifests up the Crown corridor past Kade's pickets", kind: 'waypoint' });
    let saved = false;
    const run = fly(s, 3 * 60 * SECOND, (x) => {
      const r = x.scenarios.runs[0];
      if (!r) return HOLD;
      const wp = r.status === 'armed' ? def.start : def.waypoints[r.waypoint]!;
      return toward(x, wp.x, wp.y, 1);
    }, (x, events) => {
      const r = x.scenarios.runs[0];
      if (!saved && r?.status === 'running' && r.waypoint === 1) {
        const back = decodeSave(encodeSave(x, 9, 1_800_000_000_000), content);
        if (!back.ok) throw new Error(back.detail);
        expect(back.value.state).toEqual(x);
        expect(selectHud(content, x).objective).toMatch(/^RUN the Crown corridor: East corridor \(2\/4\) · \d+ away · LOCK \d+%$/);
        saved = true;
      }
      return events.some((e) => e.type === 'MissionRouteTaken');
    });
    expect(saved).toBe(true);
    expect(run.events).toContainEqual({ type: 'ScenarioEnded', kind: 'run', id: RUN, outcome: 'escaped', survivors: 0 });
    expect(run.events).toContainEqual({ type: 'MissionRouteTaken', mission: CROWNBREAKER, stage: 'answer', route: 'ceasefire' });
    s = run.s;
    // The hearing: Banda, Kade and Rook on one channel; the bounty withdrawn, the toll lifted.
    expect(s.comms).toEqual(['dialogue.kade.hearing', 'dialogue.mara.crownbreaker']);
    s = readComms(s);
    expect(s.flags['kade.ceasefire']).toBe(true);
    expect(s.encounter.scripted).toEqual([]);
    authorize(s, 'ceasefire');
  });

  it('the run is a pacifist route: the starter Kestrel flying the corridor line straight gets through (the lock climbs, it does not fill)', () => {
    const def = content.scenarios.runs.get(RUN)!;
    let s = calm(enterSector(content, chapterThreeDone(), CROSSING, def.start.x - 300, def.start.y, 0, []));
    expect(s.hullId).toBe('hull.union.kestrel');
    s = { ...s, flags: { ...s.flags, 'carry.manifests': true }, scenarios: { ...s.scenarios, runs: [{ id: RUN, status: 'armed', waypoint: 0, lock: 0, startedTick: 0, launched: 0 }] } };
    let peak = 0;
    // 180 s to fly it (90 s before every sector doubled: the corridor is twice as long at the same speed).
    const run = fly(s, 180 * SECOND, (x) => {
      const r = x.scenarios.runs[0];
      peak = Math.max(peak, r?.lock ?? 0);
      if (!r) return HOLD;
      const wp = r.status === 'armed' ? def.start : def.waypoints[r.waypoint]!;
      return toward(x, wp.x, wp.y, 1);
    }, (_x, events) => events.some((e) => e.type === 'ScenarioEnded'));
    expect(run.events).toContainEqual({ type: 'ScenarioEnded', kind: 'run', id: RUN, outcome: 'escaped', survivors: 0 });
    expect(peak).toBeGreaterThan(300);
  });

  it('hostile with Helix: Varga will not take evidence and says who will; Zekk-of-Nine witnesses the manifests and the run is armed', () => {
    let s = crownbreakerStarted();
    s = calm(go({ ...s, reputation: { ...s.reputation, [HELIX]: -75 } }, CROSSING));
    for (const id of ['landmark.honest-weight', 'landmark.quiet-tally']) {
      const l = landmark(CROSSING, id);
      s = flyTo(content, at(s, l.x - 140, l.y), l.x, l.y, 50);
      s = must(content, s, { type: 'Salvage', landmark: id });
    }
    s = talk(s, varga, []);
    expect(selectDialogue(content, s)!.choices.find((c) => c.id === 'enter')!.locked).toBe('Customs takes no evidence from a pilot Helix calls hostile: ask the Mutual arbiter at Ore Crown');
    s = say(s, 'bye');
    s = calm(go(s, CROWN));
    s = talk(s, zekk, []);
    expect(s.dialogue!.node).toBe('crown-threat');
    s = say(say(s, 'witness'), 'seal');
    expect(s.flags['carry.manifests']).toBe(true);
    expect(s.scenarios.runs.map((r) => r.id)).toEqual([RUN]);
    expect(nextObjective(content, s, CROWNBREAKER)!.id).toBe('run');
  });
});

// ---------- Content ----------

/** Nodes a conversation can open at: its start, its repeat and every entry. */
const openings = (d: DialogueDef): string[] => [d.start, ...(d.repeat ? [d.repeat] : []), ...d.entries.map((e) => e.node)];
const CH4_DIALOGUES = [
  'dialogue.ivo.kepler-call', 'dialogue.ivo.ore-crown', 'dialogue.banda.crown-watch', 'dialogue.rook.helix-gate', 'dialogue.rook.call', 'dialogue.banda.bought',
  'dialogue.varga.checkpoint', 'dialogue.zekk.arbiter', 'dialogue.achterberg.survey', 'dialogue.pip.second-claim', 'dialogue.ivo.supply-call', 'dialogue.banda.supplied',
  'dialogue.kade.crown-call', 'dialogue.kade.crownbreaker', 'dialogue.kade.after-crownbreaker', 'dialogue.kade.claim-held', 'dialogue.kade.hearing', 'dialogue.mara.crownbreaker',
  'dialogue.rook.permit', 'dialogue.pip.chapter-four',
];

describe('chapter 4 content', () => {
  it('loads: three primary missions after chapter 3, each started by the one before, at the masterplan reward values', () => {
    expect([...content.missions.keys()].slice(9, 12)).toEqual([DISPUTE, SUPPLY, CROWNBREAKER]);
    expect(content.missions.get(DISPUTE)!.requires).toEqual({ missions: ['mission.ch3.broken-armada'], flags: ['unlock.kepler'] });
    expect(content.missions.get(SUPPLY)!.requires.missions).toEqual([DISPUTE]);
    expect(content.missions.get(CROWNBREAKER)!.requires.missions).toEqual([SUPPLY]);
    const credits = (id: string) => content.missions.get(id)!.rewards.reduce((n, e) => n + (e.type === 'credits' ? e.amount : 0), 0);
    expect([credits(DISPUTE), credits(SUPPLY), credits(CROWNBREAKER)]).toEqual([6000, 8000, 10_000]);
    // The routes the masterplan names, one stage each.
    expect(content.missions.get(DISPUTE)!.stages[1]!.routes.map((r) => r.id)).toEqual(['work', 'buy', 'standing', 'arbiter']);
    expect(content.missions.get(SUPPLY)!.stages[1]!.routes.map((r) => r.id)).toEqual(['dock', 'fleet', 'convoy']);
    expect(content.missions.get(CROWNBREAKER)!.stages[0]!.routes.map((r) => r.id)).toEqual(['fight', 'hold', 'ceasefire']);
    // Owning the second base is never required: no chapter 4 objective outside the dock route names a claim.
    for (const m of [DISPUTE, SUPPLY, CROWNBREAKER]) for (const st of content.missions.get(m)!.stages) for (const o of st.objectives) if (o.kind === 'claim' || o.kind === 'build' || o.kind === 'produce') expect(o.route, `${m}/${o.id}`).toBe('dock');
    for (const id of CH4_DIALOGUES) expect(content.dialogues.has(id), id).toBe(true);
    // Every Kepler voice has a portrait (PixelLab batch 2, candidate art), and every chapter 4 expression tag names one of its expressions.
    const keplerFaces: Record<string, string> = { 'Director Sable Rook': 'portrait.human.rook', 'Inspector Ilse Varga': 'portrait.human.varga', 'Oriel Banda': 'portrait.human.banda', 'Pell Achterberg': 'portrait.human.achterberg', 'Zekk-of-Nine': 'portrait.klykk.zekk' };
    for (const [speaker, portrait] of Object.entries(keplerFaces)) expect(content.portraits.get(speaker)).toMatchObject({ portrait });
    for (const id of CH4_DIALOGUES) {
      for (const node of Object.values(content.dialogues.get(id)!.nodes)) if (node.expression !== null) expect(content.portraits.get(node.speaker)?.expressions ?? [], `${id}: ${node.expression}`).toContain(node.expression);
    }
  });

  it('every node of every chapter 4 conversation is reachable, and from every node there is a way to close it without a requirement', () => {
    for (const id of CH4_DIALOGUES) {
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
      // Walk requirement-free choices from each opening; every node met must reach an end without one.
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

  it('a node with a priced or rewarding choice offers nothing else that would use up its one payout', () => {
    for (const id of CH4_DIALOGUES) {
      for (const [nodeId, node] of Object.entries(content.dialogues.get(id)!.nodes)) {
        const effectful = node.choices.filter((c) => c.effects.length > 0);
        if (effectful.length > 0) expect(node.choices.every((c) => c.effects.length > 0), `${id}/${nodeId}`).toBe(true);
      }
    }
  });

  it('validation refuses substitutes without a named good, unknown or doubled substitutes, and ones the station does not trade', () => {
    type Missions = { missions: { id: string; stages: { objectives: Record<string, unknown>[] }[] }[] };
    const broken = (edit: (o: Record<string, unknown>) => void): string => {
      const raw = rawContent();
      edit((raw.missions as Missions).missions.find((m) => m.id === SUPPLY)!.stages[1]!.objectives.find((o) => o['id'] === 'haul')!);
      try {
        loadContent(raw);
        return 'loaded';
      } catch (e) {
        return String(e);
      }
    };
    expect(broken((o) => (o['resource'] = null))).toMatch(/haul: substitutes stand in for a named resource/);
    expect(broken((o) => (o['substitutes'] = ['resource.nope']))).toMatch(/haul: unknown substitute resource\.nope/);
    expect(broken((o) => (o['substitutes'] = [PLATES, PLATES]))).toMatch(/haul: resource\.ferrite-plates is listed twice/);
    expect(broken((o) => (o['substitutes'] = ['resource.carbon-ore']))).toMatch(/haul: station\.kepler\.crown-watch does not trade resource\.carbon-ore/);
  });

  it('a sell objective with substitutes counts either good, and nothing else', () => {
    let s = contractTaken();
    s = buy(dock(go(s, GATE)), PLATES, 20);
    s = buy(s, NICKEL, 10);
    s = calm(dock(go(s, CROWN)));
    // Plates count for "alloy or ferrite plates" in the convoy route's haul (it leads once the convoy is not underway).
    let out = sell(s, PLATES, 20);
    expect(out.s.missions.active[SUPPLY]!.counts['haul']).toBe(20);
    out = sell(out.s, NICKEL, 10);
    expect(out.s.missions.active[SUPPLY]!.counts['haul']).toBe(20);
    expect(journalRoutes(out.s)).toContainEqual(['haul', false, 'Ride with the Union convoy']);
  });

  it('the journal lists every route of the deed, then the chapter in campaign order', () => {
    const s = claimsHeard();
    const journal = selectJournal(content, s).active.find((m) => m.id === DISPUTE)!;
    expect(journal).toMatchObject({ code: '4.1', title: 'Ore Crown Dispute', giver: 'Oriel Banda', part: 'Part 2 of 3', stage: 'Win the deed to Ore Crown' });
    expect(journal.objectives.map((o) => [o.id, o.route])).toEqual([
      ['work-mine', 'Work the rock'], ['work-deliver', 'Work the rock'], ['buy-filing', "Buy Helix's filing"], ['signed-over', 'Call in your standing'],
      ['walk-union', 'Have the Klykk arbiter walk it'], ['walk-helix', 'Have the Klykk arbiter walk it'], ['walk-camp', 'Have the Klykk arbiter walk it'], ['ruling', 'Have the Klykk arbiter walk it'],
    ]);
    const log = selectTransmissionLog(content, s).map((t) => t.id);
    expect(log).toEqual(expect.arrayContaining(['dialogue.ivo.kepler-call', 'dialogue.rook.call']));
  });
});

function journalRoutes(s: GameState): [string, boolean, string | null][] {
  return selectJournal(content, s).active.find((m) => m.id === SUPPLY)!.objectives.map((o) => [o.id, o.done, o.route]);
}
