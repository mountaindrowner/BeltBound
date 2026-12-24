import { describe, expect, it } from 'vitest';
import { ARMADA_CLUE, EventNews } from '../../src/application/event-news.ts';
import { missionMarkers } from '../../src/application/navigation.ts';
import { plainText } from '../../src/application/text-layout.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { selectDialogue, selectHud, selectJournal, selectTarget, selectTrade, selectTransmissionLog } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { BOARD_RANGE, MAX_SHIPS, SURRENDER_RANGE } from '../../src/domain/boarding.ts';
import { applyCommand, FUEL_CELL, licenceBlocker } from '../../src/domain/commands.ts';
import type { DialogueDef } from '../../src/domain/content-types.ts';
import { commandPoints } from '../../src/domain/fleet.ts';
import { campaignChapter, nextObjective, openingNode } from '../../src/domain/missions.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState, StoredShip } from '../../src/domain/state.ts';
import { cargoUsed } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { brokerage } from '../../src/domain/trade.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { visibleContacts } from '../../src/domain/world.ts';
import { fightFlagship } from './encounter-helpers.ts';
import { activeMain, aimAt, assertInvariants, cmd, flyTo, must, openWorld, rawContent, steps } from './helpers.ts';

/**
 * Chapter 3, "Beyond the Rim" (masterplan v1.0 §10), end to end through real
 * commands and fixed ticks: 3.1 both ways in (registered, and the freeport way
 * with the Compact hostile), all three ways to take a hull in 3.2, and all three
 * answers to Kade in 3.3. Chapters 1–2 are played in chapter2.test.ts; these
 * tests start from a pilot who has just finished them (2.3's rewards held).
 * Long hauls jump the ship to a gate ring (as drift.test.ts does); every
 * mission step itself is flown, docked, talked and fought.
 */

const content = bundledContent();
const HOLD = { thrust: { x: 0, y: 0 }, brake: true };
const SECOND = 30;
const PASSAGE = 'mission.ch3.freeport-passage';
const CAPTAIN = 'mission.ch3.no-captain';
const ARMADA = 'mission.ch3.broken-armada';
const CHAPTERS_1_2 = ['mission.ch1.broken-contract', 'mission.ch1.empty-rock', 'mission.ch1.hollow-17', 'mission.ch2.more-hands', 'mission.ch2.ember-run', 'mission.ch2.second-seat'];
const DOCK_NINE = 'sector.anchor.dock-nine';
const FOUNDRY = 'sector.cinder.foundry-exchange';
const FREEPORT = 'sector.drift.freeport';
const BROKEN = 'sector.drift.broken-armada';
const SHOAL = 'sector.drift.glass-shoal';
const CARBON = 'resource.carbon-ore';
const JACKAL = 'hull.ragline.jackal';
const COMPACT = 'faction.freeport-compact';
const freeportSector = content.sectors.get(FREEPORT)!;
const freeport = freeportSector.stations[0]!;
const foundry = content.sectors.get(FOUNDRY)!.stations[0]!;
const contactIn = (sector: string, id: string) => content.sectors.get(sector)!.contacts.find((c) => c.id === id)!;
const landmark = (sector: string, id: string) => content.sectors.get(sector)!.landmarks.find((l) => l.id === id)!;
const sorrel = contactIn(FREEPORT, 'contact.sorrel-vane');
const vess = contactIn(FREEPORT, 'contact.vess-nine');
const maraDrift = contactIn(FREEPORT, 'contact.mara-drift');
const kade = contactIn(BROKEN, 'contact.captain-kade');
const dazzle = landmark(SHOAL, 'landmark.dazzle');
const ninthHour = landmark(BROKEN, 'landmark.ninth-hour');

// ---------- Helpers ----------

/** Put the ship at rest at a point (a long haul inside one sector), then let one tick see it there. */
function at(s: GameState, x: number, y: number): GameState {
  return steps(content, { ...s, ship: { ...s.ship, x, y, vx: 0, vy: 0, throttle: 0 } }, HOLD, 1);
}

/** Jump through a gate from inside its ring. */
function through(s: GameState, gateId: string): GameState {
  const g = content.sectors.get(s.sectorId)!.gates.find((x) => x.id === gateId)!;
  return must(content, at(s, g.x, g.y), { type: 'Jump', gate: g.id });
}

function dock(s: GameState): GameState {
  const st = content.sectors.get(s.sectorId)!.stations[0]!;
  return must(content, must(content, flyTo(content, at(s, st.x, st.y + st.collisionRadius + 120), st.x, st.y, st.dockRadius - 40), { type: 'Dock', station: st.id }), { type: 'SkipDocking' });
}

function leave(s: GameState): GameState {
  return s.dockedAt === null ? s : must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
}

function say(s: GameState, choice: string): GameState {
  return must(content, s, { type: 'ResolveChoice', dialogue: s.dialogue!.id, node: s.dialogue!.node, choice });
}

/** Talk to a contact (flying the last stretch), then answer with the given choices in order. */
function talk(s: GameState, contact: { id: string; x: number; y: number; talkRadius: number }, answers: readonly string[]): GameState {
  let t = s.dockedAt !== null ? must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' }) : s;
  // A long haul across the sector is skipped; the last stretch is flown.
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

const spare = (s: GameState, module: string): string => Object.keys(s.modules).find((i) => s.modules[i] === module && !Object.values(s.fit).includes(i) && !s.hangar.some((sh) => Object.values(sh.fit).includes(i)))!;

function fit(s: GameState, slot: string, module: string): GameState {
  return must(content, s, { type: 'Install', slot, instance: spare(s, module), expectedFitVersion: s.fitVersion });
}

/** A pilot who has just finished chapter 2: both chapters' missions done, the Drift lane open, a cargo rack on the Kestrel. */
function chapterTwoDone(): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  s = { ...s, credits: 6_000, modules: { ...s.modules, 'module-instance.80': 'module.utility.cargo-rack' }, fit: { ...s.fit, 'utility-1': 'module-instance.80' }, fitVersion: s.fitVersion + 1 };
  s = { ...s, flags: { ...s.flags, 'unlock.drift': true, 'seat.closed': true, 'mara.arrived': true, 'ember.paid': true }, missions: { active: {}, completed: CHAPTERS_1_2, pinned: null } };
  return steps(content, s, HOLD, 1);
}

/** From Dock Nine to the Freeport: buy fuel, two systems, one lane each. */
function toFreeport(state: GameState): GameState {
  let s = dock(state);
  s = buy(s, FUEL_CELL, 4);
  s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
  s = through(s, 'gate.dock-nine.shale');
  s = through(s, 'gate.shale.cinder-lane');
  s = through(s, 'gate.foundry.slag');
  s = through(s, 'gate.slag.drift-lane');
  expect(s.sectorId).toBe(FREEPORT);
  return s;
}

/** One trade run: fill the hold with Freeport goods, take the lane, sell them at the Foundry Exchange, come back. */
function tradeRun(state: GameState, events: GameEvent[], goods = CARBON): GameState {
  let s = dock(state);
  if ((s.cargo[FUEL_CELL] ?? 0) < 2) s = buy(s, FUEL_CELL, 2 - (s.cargo[FUEL_CELL] ?? 0));
  const room = shipStats(content, s).cargoCapacity - cargoUsed(s.cargo);
  const r = applyCommand(content, s, cmd({ type: 'Buy', resource: goods, units: room, quoteVersion: s.markets[freeport.id]!.version }));
  if (!r.ok) throw new Error(r.detail);
  s = r.value.state;
  events.push(...r.value.events);
  s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
  s = through(s, 'gate.freeport.cinder-lane');
  s = through(s, 'gate.slag.foundry');
  s = dock(s);
  const sold = applyCommand(content, s, cmd({ type: 'Sell', resource: goods, units: s.cargo[goods]!, quoteVersion: s.markets[foundry.id]!.version }));
  if (!sold.ok) throw new Error(sold.detail);
  events.push(...sold.value.events);
  s = must(content, must(content, sold.value.state, { type: 'Undock' }), { type: 'SkipDocking' });
  s = through(s, 'gate.foundry.slag');
  return through(s, 'gate.slag.drift-lane');
}

/**
 * Trade until the passage objective is met: carbon first, then salvage plate. Station stock does not
 * recover between visits, so a second hold of carbon into the same market earns little: a trader who
 * reads the Trade tab moves on to other goods, as this does.
 */
function tradeUntilProven(state: GameState): { s: GameState; runs: number; events: GameEvent[] } {
  let s = state;
  const events: GameEvent[] = [];
  let runs = 0;
  const goods = [CARBON, 'resource.ferrite-plates', 'resource.quartz-crystal'];
  while (s.missions.active[PASSAGE]?.stage === 0 && !s.missions.active[PASSAGE].done.includes('trade-run') && runs < goods.length) {
    s = tradeRun(s, events, goods[runs]);
    runs++;
  }
  return { s, runs, events };
}

// ---------- 3.1 Freeport Passage ----------

let registeredDone: GameState | null = null;

function passageRegistered(): GameState {
  if (registeredDone) return registeredDone;
  let s = chapterTwoDone();
  // 2.3 finished: chapter 3 begins at once, with Mara's call; command points follow the chapter.
  expect(s.missions.active[PASSAGE]).toBeDefined();
  expect(s.missions.pinned).toBe(PASSAGE);
  expect(campaignChapter(content, s)).toBe(3);
  expect(commandPoints(content, s)).toBe(5);
  expect(s.comms).toEqual(['dialogue.mara.drift-lane']);
  s = readComms(s, { 'dialogue.mara.drift-lane': ['bring', 'papers', 'which', 'ok'] });
  expect(selectHud(content, s).objective).toBe('Freeport Passage: Dock at the Freeport, one lane jump past the Slag Fields (1 fuel cell)');

  s = toFreeport(s);
  // The harbourmaster and the broker are waiting; Mara is still at Dock Nine.
  expect(visibleContacts(freeportSector, s).map((c) => c.id)).toEqual(['contact.sorrel-vane', 'contact.vess-nine']);
  s = dock(s);
  expect(nextObjective(content, s, PASSAGE)!.id).toBe('meet-sorrel');
  // The HUD and the marker point at Sorrel.
  expect(missionMarkers(content, s)).toContainEqual({ x: sorrel.x, y: sorrel.y, label: 'Talk to Sorrel Vane, the harbourmaster, outside the dock', kind: 'site' });
  // Before registering: 6% brokerage, with the registration named on the Trade tab.
  expect(brokerage(content, s, freeport)).toEqual({ permille: 60, reduction: null });
  expect(selectTrade(content, s)!.brokerage!.note).toBe('Brokerage 6% on every trade here · Registered with the Compact: 2%');

  const credits = s.credits;
  s = talk(s, sorrel, ['rules', 'trade', 'ways', 'register']);
  expect(s.dialogue!.node).toBe('sign');
  s = say(say(s, 'sign'), 'bye');
  expect(s.credits).toBe(credits - 300);
  expect(s.flags['freeport.registered']).toBe(true);
  expect(s.reputation[COMPACT]).toBe(5);
  expect(brokerage(content, s, freeport)).toEqual({ permille: 20, reduction: 'Registered with the Compact' });
  // The route is chosen; the trade is what is left, counted in Cr.
  expect(selectHud(content, s).objective).toBe('Freeport Passage: Sell Freeport goods at another station for 600 Cr profit (0/600 Cr)');
  const journal = selectJournal(content, s).active.find((m) => m.id === PASSAGE)!;
  expect(journal.objectives.map((o) => [o.id, o.done, o.route])).toEqual([
    ['dock-freeport', true, null],
    ['meet-sorrel', true, null],
    ['trade-run', false, null],
    ['papers', true, 'Register with the Compact'],
    ['unpapered', false, 'Go the freeport way'],
  ]);
  // The route is chosen, so the other one (Vess) is no longer marked.
  expect(missionMarkers(content, s).some((m) => m.x === vess.x && m.y === vess.y)).toBe(false);
  // With the hold empty, the marker is the Freeport, where the goods are bought.
  expect(missionMarkers(content, s)).toContainEqual({ x: freeport.x, y: freeport.y, label: 'Sell Freeport goods at another station for 600 Cr profit', kind: 'site' });

  const trade = tradeUntilProven(s);
  s = trade.s;
  // The books: what the carbon fetched in Cinder over what it cost in the Freeport, fees included.
  const bought = trade.events.filter((e) => e.type === 'Bought' && e.resource !== FUEL_CELL).reduce((n, e) => n + (e.type === 'Bought' ? e.credits : 0), 0);
  const sold = trade.events.filter((e) => e.type === 'Sold').reduce((n, e) => n + (e.type === 'Sold' ? e.credits : 0), 0);
  expect(sold - bought).toBeGreaterThanOrEqual(600);
  // A Kestrel with a rack does it in one run at 2%.
  expect(trade.runs).toBe(1);
  expect(trade.events.filter((e) => e.type === 'Bought' && e.resource === CARBON).every((e) => e.type === 'Bought' && e.fee > 0)).toBe(true);
  expect(s.missions.active[PASSAGE]!.stage).toBe(1);
  expect(s.flags['passage.debrief']).toBe(true);
  expect(s.comms).toEqual(['dialogue.sorrel.books']);
  s = must(content, s, { type: 'OpenComms' });
  expect(s.dialogue!.node).toBe('call-registered');
  s = say(s, 'ok');

  // The bounty: four fuel cells into the hold, the trade rules, 4,000 Cr once.
  const before = s.credits;
  const fuel = s.cargo[FUEL_CELL] ?? 0;
  s = talk(s, sorrel, []);
  expect(s.dialogue!.node).toBe('debrief');
  const r = applyCommand(content, s, cmd({ type: 'ResolveChoice', dialogue: 'dialogue.sorrel.harbourmaster', node: 'debrief', choice: 'hold' }));
  if (!r.ok) throw new Error(r.detail);
  expect(r.value.events).toContainEqual({ type: 'MissionCompleted', mission: PASSAGE });
  s = say(say(r.value.state, 'four'), 'bye');
  expect(s.credits).toBe(before + 4000);
  expect(s.cargo[FUEL_CELL]).toBe(fuel + 4);
  expect(s.flags['rules.freeport-trade']).toBe(true);
  s = steps(content, s, HOLD, 5 * SECOND);
  expect(s.missions.completed.filter((m) => m === PASSAGE)).toHaveLength(1);
  expect(s.credits).toBe(before + 4000);
  // 3.2 is under way.
  expect(s.missions.active[CAPTAIN]).toBeDefined();
  assertInvariants(content, s);
  registeredDone = s;
  return s;
}

describe('chapter 3.1, Freeport Passage', () => {
  it('registered: 300 Cr papers lower the Freeport brokerage to 2%, one carbon run proves the lane, 4,000 Cr and four fuel cells once', () => {
    const s = passageRegistered();
    expect(s.missions.completed.slice(-1)).toEqual([PASSAGE]);
    // The registration is remembered by the Trade tab every time you dock.
    expect(selectTrade(content, dock(s))!.brokerage!.note).toBe('Registered with the Compact: brokerage 2% on every trade here');
    // Vess has nothing to offer a registered pilot.
    const v = talk(s, vess, []);
    expect(v.dialogue!.node).toBe('papered');
  });

  it('the freeport way, with the Compact hostile: registration is refused with the reason, Vess is the backup, and the lane still pays', () => {
    let s = readComms(chapterTwoDone());
    s = toFreeport(s);
    s = { ...s, reputation: { ...s.reputation, [COMPACT]: -70 } };
    s = dock(s);
    // Hostile owners still trade (neutral baseline), at half again the brokerage.
    expect(brokerage(content, s, freeport).permille).toBe(90);
    s = talk(s, sorrel, ['ways']);
    const view = selectDialogue(content, s)!;
    expect(view.choices.find((c) => c.id === 'register')!.locked).toBe('The Compact registers no one it is hostile to: make amends at the Freeport first');
    expect(applyCommand(content, s, cmd({ type: 'ResolveChoice', dialogue: s.dialogue!.id, node: 'ways', choice: 'register' }))).toMatchObject({ ok: false, code: 'choice-locked' });
    s = say(s, 'vess');
    expect(nextObjective(content, s, PASSAGE)!.id).toBe('trade-run');
    // Until a route is started the HUD names both.
    const trade = tradeUntilProven(s);
    s = trade.s;
    expect(s.missions.active[PASSAGE]!.stage).toBe(0);
    expect(selectHud(content, s).objective).toBe('Freeport Passage: Register with the Compact, or go the freeport way');
    expect(missionMarkers(content, s)).toContainEqual({ x: vess.x, y: vess.y, label: "Take Vess Nine's terms: her Armada charts and two boarding charges", kind: 'site' });

    // Vess's terms: her Armada manifest charts every wreck, and two boarding charges.
    const charges = s.cargo['resource.boarding-charge'] ?? 0;
    s = talk(s, vess, ['offer', 'cut', 'deal']);
    expect(s.dialogue!.node).toBe('shake');
    const r = applyCommand(content, s, cmd({ type: 'ResolveChoice', dialogue: 'dialogue.vess.salvage-broker', node: 'shake', choice: 'shake' }));
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.events).toContainEqual({ type: 'MissionRouteTaken', mission: PASSAGE, stage: 'passage', route: 'freeport' });
    s = say(r.value.state, 'bye');
    expect(s.cargo['resource.boarding-charge']).toBe(charges + 2);
    // "Every hull out there worth the fuel": the Armada's evidence wrecks (M7-WORLD-04) hold no salvage and are not in
    // her manifest; they are found by flying past them.
    for (const l of content.sectors.get(BROKEN)!.landmarks) expect(s.flags[`seen.${l.id}`]).toBe(l.id.startsWith('landmark.armada.') ? undefined : true);
    expect(s.flags['freeport.unpapered']).toBe(true);
    expect(s.flags['freeport.registered']).toBeUndefined();
    s = readComms(s);
    // Collect at the rock's storage (no colony here: the hold takes it).
    s = talk(s, sorrel, ['rock', 'read']);
    expect(s.missions.completed).toContain(PASSAGE);
    // Making amends afterwards is always possible: the Compact deals with you again.
    s = dock(s);
    s = must(content, { ...s, credits: 20_000 }, { type: 'MakeAmends' });
    expect(brokerage(content, s, freeport).permille).toBe(60);
    assertInvariants(content, s);
  });
});

describe('chapter 3.1 saves', () => {
  it('a save made with Freeport goods in the hold keeps the trade books and loads (they are not unknown objectives)', () => {
    let s = dock(toFreeport(readComms(chapterTwoDone())));
    s = buy(s, CARBON, 40);
    const counts = s.missions.active[PASSAGE]!.counts;
    expect(counts['trade-run.units.resource.carbon-ore']).toBe(40);
    expect(counts['trade-run.cost.resource.carbon-ore']).toBeGreaterThan(0);
    const back = decodeSave(encodeSave(s, 21, 1_800_000_000_000), content);
    if (!back.ok) throw new Error(back.detail);
    expect(back.value.state).toEqual(s);
    // A count that names nothing in the stage is still refused.
    const bad = { ...s, missions: { ...s.missions, active: { ...s.missions.active, [PASSAGE]: { ...s.missions.active[PASSAGE]!, counts: { ...counts, 'trade-run.units.resource.nothing': 3 } } } } };
    expect(decodeSave(encodeSave(bad, 22, 1_800_000_000_000), content)).toMatchObject({ ok: false, code: 'invalid' });
  });
});

// ---------- 3.2 A Ship Without a Captain ----------

/** 3.2 under way: Mara found in the Freeport, the ion cannon in the locker, the marked Jackal armed in the Shoal. */
function briefed(): GameState {
  let s = passageRegistered();
  expect(s.comms).toEqual(['dialogue.mara.drift-hail']);
  s = readComms(s);
  // Mara has left Dock Nine for the Freeport.
  expect(visibleContacts(content.sectors.get(DOCK_NINE)!, s).some((c) => c.id === 'contact.mara-venn')).toBe(false);
  expect(visibleContacts(freeportSector, s).map((c) => c.id)).toContain(maraDrift.id);
  const cannons = Object.values(s.modules).filter((m) => m === 'module.weapon.ion-cannon-mk1').length;
  s = talk(s, maraDrift, ['ways', 'full', 'which', 'take', 'bye']);
  expect(Object.values(s.modules).filter((m) => m === 'module.weapon.ion-cannon-mk1')).toHaveLength(cannons + 1);
  expect(s.encounter.scripted.map((e) => [e.id, e.sector, e.hullPermille])).toEqual([['encounter.marked-jackal', SHOAL, 450]]);
  expect(s.flags['seen.landmark.dazzle']).toBe(true);
  expect(selectHud(content, s).objective).toBe('A Ship Without a Captain: Board the Jackal, or take its surrender, or tow the Dazzle instead');
  return s;
}

/** Into the Shoal with the ion cannon fitted (and a pod if boarding), then close on the marked Jackal until it is beaten. */
function beatJackal(state: GameState, withPod: boolean): GameState {
  let s = dock(state);
  s = fit(s, 'extra-2', 'module.weapon.ion-cannon-mk1');
  if (withPod) {
    s = must(content, s, { type: 'BuyModule', module: 'module.utility.boarding-pod' });
    s = fit(s, 'utility-2', 'module.utility.boarding-pod');
  }
  s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
  s = through(s, 'gate.freeport.shoal');
  // Markers in the Shoal: the Jackal's post and the vacant Dazzle.
  const post = s.encounter.scripted[0]!;
  const labels = missionMarkers(content, s).map((m) => [m.x, m.y]);
  expect(labels).toEqual(expect.arrayContaining([[post.x, post.y], [dazzle.x, dazzle.y]]));
  s = at(s, post.x - post.radius - 150, post.y);
  // Hold it at ion range: shields first, then the disable meter. (M6-COMBAT-01: the Kestrel's gun is a fixed forward
  // mount, so the pilot no longer backs away from it, which would turn the gun off it: inside reach it steers its nose
  // onto the target with a light touch; turning is fully manual, M6-COMBAT-01b.)
  for (let i = 0; i < 120 * SECOND; i++) {
    const e = s.encounter.enemy;
    let input = { thrust: { x: 1, y: 0 }, brake: false };
    if (e !== null) {
      if (s.target !== e.id) s = must(content, s, { type: 'SelectTarget', target: e.id });
      if (!s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: true });
      const dx = e.x - s.ship.x;
      const dy = e.y - s.ship.y;
      const d = Math.hypot(dx, dy) || 1;
      if (e.shield === 0 && s.tick < e.disabledUntilTick) break;
      input = d > 165 ? { thrust: { x: dx / d, y: dy / d }, brake: false } : aimAt(s, e.x, e.y);
    }
    s = stepWorld(content, s, input).state;
  }
  const e = s.encounter.enemy!;
  expect(e).toMatchObject({ def: 'enemy.red-wake.skirmisher', encounter: 'encounter.marked-jackal', shield: 0 });
  expect(s.tick).toBeLessThan(e.disabledUntilTick);
  return must(content, s, { type: 'SetFiring', firing: false });
}

function prizeChecks(s: GameState, route: string): void {
  expect(s.missions.completed).toContain(CAPTAIN);
  expect(s.flags[`jackal.${route}`]).toBe(true);
  expect(s.hangar.filter((sh) => sh.hullId === JACKAL && sh.station === freeport.id)).toHaveLength(1);
  // Mara's pod is in the locker, her cannon stays; the marked Jackal is no longer out there.
  expect(Object.values(s.modules)).toContain('module.utility.boarding-pod');
  expect(s.encounter.scripted).toEqual([]);
  expect(s.comms.slice(0, 2)).toEqual(['dialogue.mara.prize', 'dialogue.kade.first-call']);
  expect(s.missions.active[ARMADA]).toBeDefined();
  assertInvariants(content, s);
}

let towedDone: GameState | null = null;

/** The tow route of 3.2, played once and shared with 3.3. */
function towed(): GameState {
  if (towedDone) return towedDone;
  let s = briefed();
  s = leave(s);
  s = through(s, 'gate.freeport.shoal');
  s = at(s, dazzle.x - 300, dazzle.y);
  s = flyTo(content, s, dazzle.x, dazzle.y, 40);
  s = must(content, s, { type: 'SelectTarget', target: dazzle.id });
  expect(selectTarget(content, s)!.action).toMatchObject({ kind: 'recover', enabled: true });
  const credits = s.credits;
  const r = applyCommand(content, s, cmd({ type: 'RecoverWreck', landmark: dazzle.id }));
  if (!r.ok) throw new Error(r.detail);
  expect(r.value.events).toContainEqual({ type: 'EncounterResolved', encounter: 'encounter.marked-jackal', outcome: 'stood-down' });
  expect(r.value.events.some((e) => e.type === 'EnemyDestroyed' || e.type === 'ShipCaptured')).toBe(false);
  s = r.value.state;
  expect(s.credits).toBe(credits - 250 + 3000);
  expect(s.hangar.at(-1)).toMatchObject({ hullId: JACKAL, station: freeport.id, hull: 100_000 });
  prizeChecks(s, 'towed');
  s = readComms(s);
  expect(s.resolvedChoices['dialogue.mara.prize/report-towed']).toBeDefined();
  expect(s.resolvedChoices['dialogue.kade.first-call/call-towed']).toBeDefined();
  towedDone = s;
  return s;
}

describe('chapter 3.2, A Ship Without a Captain', () => {
  it('board: ion cannon and pod, disable the damaged Jackal, hold the link; the hull, 3,000 Cr and a pod once', () => {
    let s = beatJackal(briefed(), true);
    const e = s.encounter.enemy!;
    s = flyTo(content, s, e.x, e.y, BOARD_RANGE);
    expect(selectTarget(content, s)!.secondary).toMatchObject({ kind: 'board', enabled: true });
    s = must(content, s, { type: 'StartBoarding' });
    const credits = s.credits;
    const events: GameEvent[] = [];
    s = steps(content, s, HOLD, 6 * SECOND, events);
    expect(events.filter((x) => x.type === 'ShipCaptured')).toHaveLength(1);
    expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: CAPTAIN, stage: 'jackal', route: 'board' });
    expect(events).toContainEqual({ type: 'EncounterResolved', encounter: 'encounter.marked-jackal', outcome: 'captured' });
    expect(s.credits).toBe(credits + 3000);
    prizeChecks(s, 'boarded');
    // Kade's call knows you boarded it.
    s = must(content, s, { type: 'OpenComms' });
    expect(s.dialogue!.node).toBe('report');
  });

  it('terms: beat it with the ion cannon and pay its crew 1,500 Cr; the hull without a fight to the death', () => {
    let s = beatJackal(briefed(), false);
    const e = s.encounter.enemy!;
    const view = selectTarget(content, s)!;
    expect(view.secondary).toMatchObject({ kind: 'surrender', label: 'TERMS · 1,500 Cr', enabled: true });
    expect(Math.hypot(e.x - s.ship.x, e.y - s.ship.y)).toBeLessThan(SURRENDER_RANGE);
    const credits = s.credits;
    s = must(content, s, { type: 'OfferSurrender', enemy: e.id });
    expect(s.credits).toBe(credits - 1500 + 3000);
    prizeChecks(s, 'terms');
    s = readComms(s);
    expect(s.resolvedChoices['dialogue.kade.first-call/call-terms']).toBeDefined();
  });

  it('tow: no shot fired; the vacant Dazzle goes to the Freeport for the 250 Cr tug, and the marked Jackal stands down', () => {
    expect(towed().flags['did.first-recovery']).toBe(true);
  });

  it('full hangars: every way is refused with the fix named, Mara says how to make a berth, and selling one clears it', () => {
    let s = briefed();
    const fleet: StoredShip[] = Array.from({ length: MAX_SHIPS - 1 }, (_, i) => ({ id: `ship.instance.${i + 40}`, hullId: 'hull.union.burro', name: `Burro ${i + 1}`, fit: {}, fitVersion: 1, openedSpots: [], spotFees: {}, fireModes: {}, livery: 'livery.standard', hull: 170_000, station: freeport.id, job: null }));
    s = { ...s, hangar: fleet };
    s = leave(s);
    s = through(s, 'gate.freeport.shoal');
    s = at(s, dazzle.x - 40, dazzle.y);
    s = must(content, s, { type: 'SelectTarget', target: dazzle.id });
    expect(applyCommand(content, s, cmd({ type: 'RecoverWreck', landmark: dazzle.id }))).toMatchObject({ ok: false, detail: 'Your hangars are full: sell a ship' });
    // Mara's answer when asked.
    s = through(s, 'gate.shoal.freeport');
    s = talk(s, maraDrift, []);
    expect(s.dialogue!.node).toBe('waiting');
    s = say(s, 'full');
    expect(selectDialogue(content, s)!.text).toMatch(/sell a hull at the broker where it's parked/);
    s = say(s, 'bye');
    s = dock(s);
    s = must(content, s, { type: 'SellShip', ship: 'ship.instance.40' });
    s = leave(s);
    s = through(s, 'gate.freeport.shoal');
    s = at(s, dazzle.x - 40, dazzle.y);
    s = must(content, s, { type: 'RecoverWreck', landmark: dazzle.id });
    expect(s.missions.completed).toContain(CAPTAIN);
    expect(1 + s.hangar.length).toBe(MAX_SHIPS);
  });

  it('a wreck towed before Mara asked still counts: her job closes as soon as she hands over the cannon', () => {
    let s = readComms(passageRegistered());
    s = leave(s);
    s = through(s, 'gate.freeport.shoal');
    s = at(s, dazzle.x - 40, dazzle.y);
    s = must(content, s, { type: 'RecoverWreck', landmark: dazzle.id });
    expect(s.missions.active[CAPTAIN]!.stage).toBe(0);
    s = through(s, 'gate.shoal.freeport');
    s = talk(s, maraDrift, ['ways', 'which', 'take', 'bye']);
    expect(s.missions.completed).toContain(CAPTAIN);
    expect(s.flags['jackal.towed']).toBe(true);
    expect(s.encounter.scripted).toEqual([]);
  });
});

// ---------- 3.3 Broken Armada ----------

/** 3.3 under way, the three officers' seals salvaged, Kade waiting with his demand. */
function seals(): GameState {
  let s = readComms(towed());
  expect(s.flags['armada.kade']).toBe(true);
  expect(nextObjective(content, s, ARMADA)!.id).toBe('seal-picket');
  s = through(s, 'gate.shoal.freeport');
  s = through(s, 'gate.freeport.armada');
  expect(visibleContacts(content.sectors.get(BROKEN)!, s).map((c) => c.id)).toEqual([kade.id]);
  // Before the seals: Kade wants nothing yet.
  s = talk(s, kade, ['what', 'bye']);
  for (const id of ['landmark.long-division', 'landmark.quiet-arithmetic', 'landmark.bountiful-remainder']) {
    const l = landmark(BROKEN, id);
    expect(missionMarkers(content, s).some((m) => m.x === l.x && m.y === l.y)).toBe(true);
    s = at(s, l.x - l.collisionRadius - 120, l.y);
    s = flyTo(content, s, l.x, l.y, l.collisionRadius + 50);
    s = must(content, s, { type: 'Salvage', landmark: id });
  }
  expect(s.missions.active[ARMADA]!.stage).toBe(1);
  expect(s.cargo[CARBON]).toBe(40);
  expect(s.comms).toEqual(['dialogue.kade.share-call']);
  s = readComms(s);
  expect(selectHud(content, s).objective).toBe("Broken Armada: Fight Kade's Breaker, or pay Kade's share, or slip past by the dark lane");
  return s;
}

/** Deep scan the Ninth Hour from where the ship is (within 1,500), selecting it as the sector chart does. */
function handshake(state: GameState, events?: GameEvent[]): GameState {
  let s = must(content, state, { type: 'SelectTarget', target: ninthHour.id });
  s = must(content, s, { type: 'StartDeepScan' });
  return steps(content, s, HOLD, 3 * SECOND, events);
}

/**
 * Clue M3 (M7-WORLD-04): PIP's line after the Ninth Hour wakes, as the game tells it from these events. Told once, after
 * Sorrel's call is announced, and logged; a second scan of the tender afterwards tells nothing.
 */
function expectArmadaClue(s: GameState, events: readonly GameEvent[]): void {
  const told = new EventNews(content).read(s, events, false);
  const clue = told.filter((n) => n.text === plainText(ARMADA_CLUE.text));
  expect(clue).toHaveLength(1);
  expect(clue[0]).toMatchObject({ pip: true, toast: true, category: 'discovery', delayMs: ARMADA_CLUE.delayMs });
  expect(told.at(-1)).toBe(clue[0]);
  expect(told.some((n) => n.text.startsWith('Incoming transmission: '))).toBe(true);
  // Later ticks in the Armada with the tender still targeted tell nothing more: the stage has completed.
  const later: GameEvent[] = [];
  const on = steps(content, must(content, s, { type: 'SelectTarget', target: ninthHour.id }), HOLD, 5 * SECOND, later);
  expect(on.missions.active[ARMADA]!.stage).toBe(3);
  expect(new EventNews(content).read(on, later, false).some((n) => n.pip === true)).toBe(false);
}

/** Back to the Freeport and file with Sorrel: the reward choice completes 3.3. */
function file(state: GameState, reward: 'sifter' | 'guns'): { s: GameState; events: GameEvent[] } {
  let s = readComms(state);
  s = through(s, 'gate.armada.freeport');
  s = talk(s, sorrel, []);
  expect(s.dialogue!.node).toBe('kepler-debrief');
  s = say(s, 'choose');
  const r = applyCommand(content, s, cmd({ type: 'ResolveChoice', dialogue: 'dialogue.sorrel.harbourmaster', node: 'yard', choice: reward }));
  if (!r.ok) throw new Error(r.detail);
  s = say(r.value.state, 'bye');
  return { s, events: [...r.value.events] };
}

function chapterExit(s: GameState, credits: number, events: readonly GameEvent[]): void {
  expect(events).toContainEqual({ type: 'MissionCompleted', mission: ARMADA });
  expect(s.credits).toBe(credits + 5000);
  for (const f of ['licence.smelter', 'licence.chemical', 'unlock.kepler', 'kepler.filed']) expect(s.flags[f]).toBe(true);
  // The licences open the buildings they lock.
  expect(licenceBlocker(s, content.buildings.get('building.industry.smelter')!)).toBeNull();
  expect(licenceBlocker(s, content.buildings.get('building.industry.chemical-plant')!)).toBeNull();
  // Exit check (masterplan): credentials recovered and a capture/recovery interaction completed.
  expect(s.flags['scanned.landmark.ninth-hour'] && (s.flags['did.first-capture'] || s.flags['did.first-surrender'] || s.flags['did.first-recovery'])).toBe(true);
  const after = steps(content, s, HOLD, 5 * SECOND);
  expect(after.missions.completed.filter((m) => m === ARMADA)).toHaveLength(1);
  expect(after.credits).toBe(s.credits);
  // Chapter 4 begins at once (masterplan: Kepler unlocked); chapter4.test.ts plays it.
  expect(activeMain(content, after)).toEqual(['mission.ch4.ore-crown-dispute']);
  assertInvariants(content, after);
}

describe('chapter 3.3, Broken Armada', () => {
  // Simulates many game minutes over doubled sectors (M6-WORLD-SCALE): its own time budget; the assertions are unchanged.
  it('fight: Kade warms the Breaker; saved and loaded while it waits; beaten through three phases; credentials; 5,000 Cr, licences and a Sifter once', { timeout: 30_000 }, () => {
    let s = seals();
    // A fighting ship: the towed Jackal, repaired, with an autocannon.
    s = through(s, 'gate.armada.freeport');
    s = dock(s);
    const jackal = s.hangar.find((sh) => sh.hullId === JACKAL)!;
    s = must(content, s, { type: 'SwitchShip', ship: jackal.id });
    s = must(content, s, { type: 'Repair' });
    s = must(content, s, { type: 'BuyModule', module: 'module.weapon.autocannon-mk1' });
    s = fit(s, 'weapon-1', 'module.weapon.autocannon-mk1');
    // M4-13: the Breaker is a five-to-eight-minute boss now; the chapter's ion cannon (3.2's reward, also sold here) goes alongside.
    if (!Object.entries(s.modules).some(([i, m]) => m === 'module.weapon.ion-cannon-mk1' && !Object.values(s.fit).includes(i) && !s.hangar.some((sh) => Object.values(sh.fit).includes(i)))) s = must(content, s, { type: 'BuyModule', module: 'module.weapon.ion-cannon-mk1' });
    s = fit(s, 'weapon-2', 'module.weapon.ion-cannon-mk1');
    s = leave(s);
    s = through(s, 'gate.freeport.armada');

    s = talk(s, kade, ['fight', 'back', 'fight', 'fight']);
    expect(s.dialogue!.node).toBe('guns-warm');
    s = say(s, 'go');
    expect(s.encounter.scripted.map((e) => e.id)).toEqual(['encounter.kade-breaker']);
    // Kade's ship is now the Breaker: his contact has gone, and the post is on the chart.
    expect(visibleContacts(content.sectors.get(BROKEN)!, s).map((c) => c.id)).toEqual([]);
    // M6-WORLD-SCALE: the fight site doubled with the sector (it was missed in the dialogue effect until M6-TEXT-01).
    expect(missionMarkers(content, s)).toContainEqual({ x: 1120, y: -600, label: "Beat Kade's Breaker in the graveyard core", kind: 'site' });
    // The fight is chosen: the HUD names it alone now.
    expect(selectHud(content, s).objective).toBe("Broken Armada: Beat Kade's Breaker in the graveyard core");
    // A save with the fight armed round-trips exactly, and plays on the same.
    const back = decodeSave(encodeSave(s, 11, 1_800_000_000_000), content);
    if (!back.ok) throw new Error(back.detail);
    expect(back.value.state).toEqual(s);
    s = back.value.state;

    const credits = s.credits;
    // Reading the telegraphs, and breaking off to repair below 30% hull as a player would (the boss keeps its checkpoint).
    const log = fightFlagship(content, s, 30 * 60 * 12, 0.3);
    s = log.state;
    expect(log.events.filter((e) => e.type === 'BossPhaseChanged')).toHaveLength(2);
    expect(log.events).toContainEqual({ type: 'EncounterResolved', encounter: 'encounter.kade-breaker', outcome: 'destroyed' });
    expect(log.events).toContainEqual({ type: 'MissionRouteTaken', mission: ARMADA, stage: 'share', route: 'fight' });
    expect(log.events.some((e) => e.type === 'ShipDisabled')).toBe(false);
    expect(s.comms).toEqual(['dialogue.kade.after-breaker', 'dialogue.pip.handshake']);
    const bounty = s.credits - credits;
    expect(bounty).toBe(2500);
    s = readComms(s);
    expect(nextObjective(content, s, ARMADA)!.id).toBe('handshake');
    s = at(s, ninthHour.x - 900, ninthHour.y + 400);
    const woke: GameEvent[] = [];
    s = handshake(s, woke);
    expect(s.missions.active[ARMADA]!.stage).toBe(3);
    expect(s.comms).toEqual(['dialogue.sorrel.handshake']);
    expectArmadaClue(s, woke);
    const filed = file(s, 'sifter');
    expect(filed.s.hangar.some((sh) => sh.hullId === 'hull.ragline.sifter' && sh.station === freeport.id)).toBe(true);
    chapterExit(filed.s, credits + bounty, filed.events);
  });

  it('negotiate: forty carbon from the ark settles it; the Breaker is never armed; two pulse lasers', () => {
    let s = seals();
    s = talk(s, kade, ['terms']);
    const choices = selectDialogue(content, s)!.choices;
    // A registered pilot gets no quiet price; a pilot at war with the Wake could not pay in credits.
    expect(choices.find((c) => c.id === 'nopapers')!.locked).toBe('Only for a pilot with no Compact papers');
    const atWar = { ...s, reputation: { ...s.reputation, 'faction.red-wake': -80 } };
    expect(selectDialogue(content, atWar)!.choices.find((c) => c.id === 'credits')!.locked).toMatch(/he wants the carbon/);
    expect(selectDialogue(content, atWar)!.choices.find((c) => c.id === 'carbon')!.locked).toBeNull();
    s = say(say(s, 'carbon'), 'hand');
    expect(s.cargo[CARBON] ?? 0).toBe(0);
    expect(s.flags['kade.paid']).toBe(true);
    s = say(s, 'bye');
    expect(s.missions.active[ARMADA]!.stage).toBe(2);
    expect(s.encounter.scripted).toEqual([]);
    expect(s.flags['stood-down.encounter.kade-breaker']).toBeUndefined();
    // He stays, with a clean ledger.
    expect(openingNode(content.dialogues.get(kade.dialogue)!, s)).toBe('paid');
    s = readComms(s);
    const credits = s.credits;
    s = at(s, ninthHour.x - 1000, ninthHour.y + 500);
    const woke: GameEvent[] = [];
    s = handshake(s, woke);
    expectArmadaClue(s, woke);
    const modules = Object.values(s.modules).filter((m) => m === 'module.weapon.pulse-laser-mk1').length;
    const filed = file(s, 'guns');
    expect(Object.values(filed.s.modules).filter((m) => m === 'module.weapon.pulse-laser-mk1')).toHaveLength(modules + 2);
    chapterExit(filed.s, credits, filed.events);
  });

  it('bypass: the dark lane along the east edge and a deep scan from the shadows; Kade never fights and calls it fair', () => {
    let s = seals();
    s = talk(s, kade, ['clever', 'bye']);
    for (const id of ['shadow-carrier', 'shadow-tollkeeper', 'shadow-last']) {
      const o = content.missions.get(ARMADA)!.stages[1]!.objectives.find((x) => x.id === id)!;
      if (o.kind !== 'reach') throw new Error('not a waypoint');
      expect(missionMarkers(content, s)).toContainEqual({ x: o.x, y: o.y, label: o.text, kind: 'waypoint' });
      // Well clear of the core where Kade sits.
      expect(Math.hypot(o.x - kade.x, o.y - kade.y)).toBeGreaterThan(1500);
      s = at(s, o.x - 200, o.y);
      s = flyTo(content, s, o.x, o.y, 30);
      s = steps(content, s, HOLD, 1);
    }
    const events: GameEvent[] = [];
    const before = s.credits;
    s = must(content, s, { type: 'SelectTarget', target: ninthHour.id });
    s = must(content, s, { type: 'StartDeepScan' });
    s = steps(content, s, HOLD, 3 * SECOND, events);
    expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: ARMADA, stage: 'share', route: 'bypass' });
    // The scan was the handshake too: straight on to filing, with no PIP hint about a scan already made.
    expect(s.missions.active[ARMADA]!.stage).toBe(3);
    expect(s.comms).toEqual(['dialogue.kade.bypassed', 'dialogue.sorrel.handshake']);
    expect(s.flags['kade.bypassed']).toBe(true);
    expectArmadaClue(s, events);
    expect(s.credits).toBe(before);
    s = readComms(s);
    expect(s.resolvedChoices['dialogue.kade.bypassed/call']).toBeDefined();
    const filed = file(s, 'guns');
    chapterExit(filed.s, before, filed.events);
  });

  it('the scan route still works after the Breaker is warm: retreat, slip round, and Kade stands his crew down', () => {
    let s = seals();
    s = talk(s, kade, ['fight', 'fight', 'go']);
    // It engages; run west out of the leash and it goes back to its post, waiting at its checkpoint.
    const events: GameEvent[] = [];
    s = steps(content, s, HOLD, 1, events);
    expect(s.encounter.enemy?.def).toBe('enemy.red-wake.breaker');
    for (let i = 0; i < 60 * SECOND && s.encounter.enemy !== null; i++) {
      const out = stepWorld(content, s, { thrust: { x: -1, y: 0.4 }, brake: false });
      s = out.state;
      events.push(...out.events);
    }
    expect(events).toContainEqual(expect.objectContaining({ type: 'EncounterWithdrew', encounter: 'encounter.kade-breaker' }));
    for (const id of ['shadow-carrier', 'shadow-tollkeeper', 'shadow-last']) {
      const o = content.missions.get(ARMADA)!.stages[1]!.objectives.find((x) => x.id === id)!;
      if (o.kind !== 'reach') throw new Error('not a waypoint');
      s = at(s, o.x, o.y);
    }
    s = handshake(s);
    expect(s.flags['stood-down.encounter.kade-breaker']).toBe(true);
    expect(s.encounter.scripted).toEqual([]);
    s = must(content, s, { type: 'OpenComms' });
    expect(s.dialogue).toEqual({ id: 'dialogue.kade.bypassed', node: 'call-warm' });
  });
});

// ---------- Content ----------

/** Nodes a conversation can open at: its start, its repeat and every entry. */
const openings = (d: DialogueDef): string[] => [d.start, ...(d.repeat ? [d.repeat] : []), ...d.entries.map((e) => e.node)];

describe('chapter 3 content', () => {
  const ids = ['dialogue.mara.drift-lane', 'dialogue.sorrel.harbourmaster', 'dialogue.vess.salvage-broker', 'dialogue.sorrel.books', 'dialogue.mara.drift-hail', 'dialogue.mara.no-captain', 'dialogue.mara.prize', 'dialogue.kade.first-call', 'dialogue.sorrel.credentials', 'dialogue.kade.share-call', 'dialogue.kade.armada', 'dialogue.kade.after-breaker', 'dialogue.kade.bypassed', 'dialogue.pip.handshake', 'dialogue.sorrel.handshake', 'dialogue.pip.licences'];

  it('loads: three primary missions in order, each started by the one before, at the masterplan reward values', () => {
    expect([...content.missions.keys()].slice(6, 9)).toEqual([PASSAGE, CAPTAIN, ARMADA]);
    expect(content.missions.get(PASSAGE)!.requires.missions).toEqual(['mission.ch2.second-seat']);
    expect(content.missions.get(CAPTAIN)!.requires.missions).toEqual([PASSAGE]);
    expect(content.missions.get(ARMADA)!.requires.missions).toEqual([CAPTAIN]);
    const credits = (id: string) => content.missions.get(id)!.rewards.reduce((n, e) => n + (e.type === 'credits' ? e.amount : 0), 0);
    expect([credits(PASSAGE), credits(CAPTAIN), credits(ARMADA)]).toEqual([4000, 3000, 5000]);
    // Every route of every stage has something to do; the 3.2 tow wreck can never be stripped first.
    expect(dazzle.salvage).toBeNull();
    expect(dazzle.recover).toEqual({ hull: JACKAL, conditionPermille: 400, station: freeport.id, credits: 250 });
    for (const id of ids) expect(content.dialogues.has(id)).toBe(true);
  });

  it('every node of every chapter 3 conversation is reachable, and from every node there is a way to close it without a requirement', () => {
    for (const id of ids) {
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
      // Closing without a requirement: walk requirement-free choices from each opening; every node met must reach an end.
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
    // ResolveChoice pays a node out once, ever: any choice there spends it. So a node whose choice pays or
    // takes something must have every choice carry its own effects, or it is a single-choice confirmation.
    for (const id of ids) {
      for (const [nodeId, node] of Object.entries(content.dialogues.get(id)!.nodes)) {
        const effectful = node.choices.filter((c) => c.effects.some((e) => e.type !== 'flag' || !e.key.endsWith('.met')));
        if (effectful.length > 0) expect(node.choices.every((c) => c.effects.length > 0), `${id}/${nodeId}`).toBe(true);
      }
    }
  });

  it('validation refuses a flag objective at an unknown contact and a standing check on an unknown faction', () => {
    type Missions = { missions: { id: string; stages: { objectives: Record<string, unknown>[] }[] }[] };
    type Dialogue = { id: string; nodes: Record<string, { choices: { requires?: unknown[] }[] }> };
    const raw = rawContent();
    (raw.missions as Missions).missions.find((m) => m.id === PASSAGE)!.stages[0]!.objectives[1]!['at'] = 'contact.nobody';
    const d = (raw.dialogues as Dialogue[]).find((x) => x.id === 'dialogue.kade.armada')!;
    d.nodes['terms']!.choices[1]!.requires = [{ type: 'credits', amount: 1500 }, { type: 'standing', faction: 'faction.nobody', min: 0, text: 'x' }];
    expect(() => loadContent(raw)).toThrow(/points at unknown contact\.nobody/);
    expect(() => loadContent(raw)).toThrow(/requires standing with unknown faction\.nobody/);
  });

  it('the journal and the transmission log read chapter 3 in campaign order', () => {
    const s = passageRegistered();
    const journal = selectJournal(content, s);
    expect(journal.completed.slice(-1)).toEqual([{ code: '3.1', title: 'Freeport Passage', reward: "4,000 Cr, 4 fuel cells and the Compact's trade rules" }]);
    expect(journal.active[0]).toMatchObject({ code: '3.2', title: 'A Ship Without a Captain', giver: 'Mara Venn', part: 'Part 1 of 2' });
    const log = selectTransmissionLog(content, s);
    expect(log.map((t) => t.id)).toEqual(expect.arrayContaining(['dialogue.mara.drift-lane', 'dialogue.sorrel.books']));
  });
});
