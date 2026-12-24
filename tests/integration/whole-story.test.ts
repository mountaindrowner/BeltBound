import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { finaleOpensOn, finaleReplayAvailable, finaleView, retrospectiveLines } from '../../src/application/finale.ts';
import { electiveRecords, exhibitionOpensOn, legacyView, masteryView } from '../../src/application/charter-views.ts';
import { encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { selectSaveSummary } from '../../src/application/save-summary.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { bundledFinale } from '../../src/content/finale.ts';
import { electiveQuote } from '../../src/domain/electives.ts';
import { endingOf } from '../../src/domain/endings.ts';
import { onLead } from '../../src/domain/missions.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { playElective } from '../../tools/balance/electives.ts';
import { assertInvariants, must, steps } from './helpers.ts';
import {
  act, at, buy, calm, chosen, commission, CORE, debriefed, dock, DOCK_NINE, evacuated, expectCiviliansSafe, expectRelayRead, FUEL, go, HOLD, landmark, load, mustered,
  PLATES, PLEDGE, powered, PROMISE, readComms, RING, run, say, scanLandmark, sell, SIEGE, SIEGE_M, soothe, stabilised, stageOf, started, stocked, talk, through, toward, V37, VOTE, voteHeard,
} from './campaign-helpers.ts';

/**
 * The whole story's last two chapters in one save (M8-CAMPAIGN merge; docs/design/campaign-ch7-8-2026-12.md §5.1):
 * the v37 save that closed chapter 6 at Farwatch, migrated to schema 38 by the normal load path, played through 7.1,
 * 7.2, 7.3, 8.1, 8.2 and 8.3 to an ending and home to the finale, by commands and fixed ticks only (the conventions of
 * campaign-helpers.ts: long hauls inside a sector put the ship at rest, the fight pilot repairs after a retreat, raiders
 * are held off). The route: the charter pledge, Brrk's shares for a Mothership, the relay's log, the pods, the truce
 * (chapter 7 without a shot); the save's own Jackal through chapter 8, its spare ion cannon put on the main mount at
 * the Ring (nothing bought); Auntie Ool's relay rented; the Guardian calmed; the
 * Heart stabilised; the council heard at Zekk's chair (his choice sends it); the licence (and, from the same moment,
 * the open Reach). The late side jobs ride along (M8-ENDGAME B1): 7.4 and 7.5 wait as Leads after 7.3, Ghost in the Gate
 * (8.4) is played between 8.1 and 8.2 without a fight, and Homecoming (8.5) after the finale on the licence route.
 * Then the endgame (M8-ENDGAME Z1): the founder's title and livery worn (the save summary and the finale's numbers name
 * the title), The Licensed Lane won at tier 1 and Slag Blockade at tier 2 by tools/balance/electives.ts's pilot in the
 * save's own Jackal (their relic cores and exotic matter to the first claim), relics bought, the first blueprint
 * restored at the Archive and its resonance cutter built at the first claim's yard, and the Charter's goals, legacy and
 * records read.
 *
 * Every mission's credits arrive when it completes, the invariants hold at every chapter's turn, and the save
 * round-trips after 7.3, after 8.2, at the decision and at the end. chapter7.test.ts, chapter8.test.ts and endings.test.ts cover the other routes.
 */

const content = bundledContent();
const finale = bundledFinale(content);
const GATE_M = 'mission.ch8.broken-gate';
const HEART_M = 'mission.ch8.heart-chamber';
const FUTURE_M = 'mission.ch8.future-of-the-reach';
const OATH_M = 'mission.ch7.broken-oath';
const VIGIL_M = 'mission.ch7.fleet-of-one';
const GHOST_M = 'mission.ch8.ghost-in-the-gate';
const HOME_M = 'mission.ch8.homecoming';
const ECHO = 'vault.terminus.ring-echo';
const HOLLOW = 'sector.anchor.hollow-17';
const BROKEN = 'sector.terminus.broken-gate';
const ARCHIVE = 'sector.terminus.archive';
const HEART = 'sector.terminus.heart-chamber';
const RELIC_CORE = 'resource.relic-core';
const MATRIX = 'resource.phase-matrix';
const CIRCUIT = 'resource.circuit';
const ION = 'module.weapon.ion-cannon-mk1';
const AUTOCANNON = 'module.weapon.autocannon-mk1';
const RAILGUN = 'module.weapon.railgun-mk1';
const SINK = 'module.defence.thermal-sink';
const SHIELD = 'module.defence.shield-booster';
const ARMOUR = 'module.defence.armour-tile';
const JACKAL = 'hull.ragline.jackal';
const LANE = 'elective.terminus.licensed-lane';
const BLOCKADE = 'elective.cinder.slag-blockade';
const FIRST_CLAIM = 'site.anchor.first-claim';
const FRAGMENT = 'resource.relic-fragment';
const EXOTIC = 'resource.exotic-matter';
const LATTICE = 'resource.optical-lattice';
const CUTTER_PLAN = 'plan.module.resonance-cutter';
const CUTTER = 'module.mining.resonance-cutter';
const GATEWATCH = 'station.terminus.gatewatch';
const FARWATCH = 'station.nacre.farwatch-lab';

/** Fit an owned, unfitted module of a kind to a slot of the flown ship (docked). */
function install(s: GameState, slot: string, module: string): GameState {
  const instance = Object.entries(s.modules).find(([i, d]) => d === module && !Object.values(s.fit).includes(i) && !s.hangar.some((h) => Object.values(h.fit).includes(i)))?.[0];
  if (instance === undefined) throw new Error(`no spare ${module}`);
  return must(content, s, { type: 'Install', slot, instance, expectedFitVersion: s.fitVersion });
}

/**
 * Chapter 8's Guardian with the save's own ship (M8-POLISH-01's balance pass; tests/integration/guardian-balance.test.ts):
 * at the Charter Ring, docked, the spare ion cannon from the Jackal's locker goes on its empty main mount. Nothing is bought.
 */
function refitted(s0: GameState): GameState {
  let s = s0;
  expect(s.dockedAt).toBe(RING);
  expect(s.hullId).toBe(JACKAL);
  s = install(s, 'extra-2', ION);
  expect(Object.values(s.fit).map((i) => s.modules[i]).sort()).toEqual([AUTOCANNON, RAILGUN, ION, SINK, SHIELD, ARMOUR].sort());
  return s;
}

/** The credits a mission's rewards pay. */
const pays = (mission: string): number => content.missions.get(mission)!.rewards.reduce((n, e) => n + (e.type === 'credits' ? e.amount : 0), 0);

/** The step that completes a mission: it completes once, there, and its credits arrive with it. */
function completes(s0: GameState, mission: string, step: (s: GameState, events: GameEvent[]) => GameState, events: GameEvent[], slack = 0): GameState {
  const before = s0.credits;
  const mine: GameEvent[] = [];
  const s = step(s0, mine);
  events.push(...mine);
  expect(mine.filter((e) => e.type === 'MissionCompleted' && e.mission === mission), mission).toHaveLength(1);
  expect(s.missions.completed).toContain(mission);
  // What the step itself spent (7.2's commission buys the Ring's cutting laser and hires a captain) is added back, and
  // what the commissioned capital's fleet order earned meanwhile (its sales) taken off.
  const spent = mine.reduce((n, e) => n + (e.type === 'ModuleBought' || e.type === 'CaptainHired' ? e.credits : e.type === 'FleetSold' ? -e.credits : 0), 0);
  expect(s.credits - before + spent, `${mission} pays`).toBeGreaterThanOrEqual(pays(mission) - slack);
  expect(s.credits - before + spent, `${mission} pays`).toBeLessThanOrEqual(pays(mission));
  assertInvariants(content, s);
  return s;
}

/** The save holds it all. */
function roundTrips(s: GameState): void {
  expect(load(encodeSave(s, 7, 1_800_000_000_000, content))).toEqual(s);
}

/** Fuel cells topped up to ten (or `to`) at the docked station. */
function fuelled(s: GameState, to = 10): GameState {
  const have = s.cargo[FUEL] ?? 0;
  return have >= to ? s : buy(s, FUEL, to - have);
}

/** Chapter 7 on the charter route, without a shot: 7.1's pledge filed (its credits), 7.2 by Brrk's shares, 7.3 by the log, the pods and the truce. */
function chapterSeven(events: GameEvent[]): GameState {
  let s = voteHeard(events, started());
  // 7.1: the charter pledge with Sorrel at the Ring, the chest's 40 plates sold there, the pledge filed with Zekk.
  s = talk(s, PLEDGE.charter.contact, PLEDGE.charter.pledge, events);
  expect(s.flags['pledge.charter']).toBe(true);
  s = dock(s, RING);
  s = sell(s, PLATES, 40, events);
  expect(stageOf(s, VOTE)).toBe('charter');
  s = completes(s, VOTE, (x, e) => steps(content, talk(x, 'contact.zekk-charter', ['file', 'bye'], e), HOLD, 1, e), events);
  s = readComms(s);
  // 7.2: a Mothership, twelve shares bought from Brrk; a fleet order.
  s = chosen(s, 'mothership');
  s = steps(content, talk(s, 'contact.brrk-shares', ['buy', 'bye'], events), HOLD, 1, events);
  s = completes(s, PROMISE, (x, e) => commission(x, e), events);
  s = readComms(s);
  // 7.3: the free captains mustered; the relay's log salvaged; the pods flown in; the truce at Varga's table.
  s = mustered(s, 'charter', events);
  const drive = landmark(SIEGE, 'landmark.siege-line.relay-log');
  const salvage = act(at(s, drive.x, drive.y + 60), { type: 'Salvage', landmark: drive.id });
  events.push(...salvage.events);
  s = expectRelayRead(steps(content, salvage.state, HOLD, 1, events), events, 'log');
  s = expectCiviliansSafe(evacuated(s, events), 'charter', events, 'evacuate');
  s = dock(s);
  s = sell(buy(s, CORE, 6), CORE, 6, events);
  s = steps(content, talk(s, 'contact.varga-truce', ['enter', 'bye'], events), HOLD, 1, events);
  // The debrief checks 7.3's contract (30,000 Cr, the Terminus lane, the late shipyards), the invariants and a round trip.
  s = debriefed(s, 'truce', events);
  expect(s.missions.completed).toEqual(expect.arrayContaining([VOTE, PROMISE, SIEGE_M]));
  return s;
}

/** 8.1 the rent way: Gatewatch, the masts, Rill's beacons, the register, the parts, Auntie Ool's relay, the ring. */
function brokenGate(s0: GameState, events: GameEvent[]): GameState {
  // 7.3's completion opens the lane and starts 8.1: Auntie Ool's call.
  let s = steps(content, s0, HOLD, 2, events);
  expect(stageOf(s, GATE_M)).toBe('arrive');
  s = readComms(s, { 'dialogue.auntie-ool.gatewatch-call': ['why', 'ok'] });
  s = refitted(fuelled(dock(s, RING)));
  s = go(s, BROKEN, events);
  s = dock(s);
  expect(stageOf(s, GATE_M)).toBe('survey');
  s = buy(fuelled(s), CIRCUIT, 6);
  for (const m of ['mast-north', 'mast-east', 'mast-south']) s = scanLandmark(s, `landmark.broken-gate.${m}`);
  s = run(talk(s, 'contact.rill-gate', ['give', 'bye'], events), 2, () => HOLD, () => false, events);
  expect(stageOf(s, GATE_M)).toBe('archive');
  s = go(s, ARCHIVE, events);
  s = run(talk(s, 'contact.archivist-7', ['register', 'ok'], events), 2, () => HOLD, () => false, events);
  expect(s.flags['archive.authenticated']).toBe(true);
  expect(stageOf(s, GATE_M)).toBe('supplies');
  s = dock(go(s, BROKEN, events));
  s = run(buy(buy(s, RELIC_CORE, 3), MATRIX, 2), 2, () => HOLD, () => false, events);
  expect(stageOf(s, GATE_M)).toBe('relay');
  const credits = s.credits;
  s = run(talk(s, 'contact.auntie-ool-gate', ['rent', 'bye'], events), 2, () => HOLD, () => false, events);
  expect(s.credits).toBe(credits - 12_000);
  expect(stageOf(s, GATE_M)).toBe('gate');
  const ring = landmark(BROKEN, 'landmark.broken-gate.ring');
  s = completes(s, GATE_M, (x, e) => run(at(x, ring.x - 700, ring.y), 60 * 30, (y) => toward(y, ring.x, ring.y), (y) => y.missions.completed.includes(GATE_M), e), events);
  expect(s.flags['unlock.heart-chamber']).toBe(true);
  expect(Object.values(s.modules)).toContain('module.mining.exotic-cutter');
  expect(stageOf(s, HEART_M)).toBe('power');
  return readComms(s, { 'dialogue.prism-under-rain.heart-call': ['what', 'ok'] });
}

/**
 * 8.4 Ghost in the Gate between 8.1 and 8.2 (M8-ENDGAME B1), the way without a fight: Rill's watch taken, the ring's last
 * handshake woken in its order (no surge, so no sentry), the three pieces read at the First Camp, the Reading Room and the
 * Heart's first console, the entry rebuilt with Archivist-7, the last cycle heard. Back at the Broken Gate after.
 */
function ghostInTheGate(s0: GameState, events: GameEvent[]): GameState {
  let s = steps(content, s0, HOLD, 1, events);
  expect(stageOf(s, GHOST_M)).toBe('offer');
  s = steps(content, talk(s, 'contact.rill-ghost', ['take', 'bye'], events), HOLD, 1, events);
  expect(stageOf(s, GHOST_M)).toBe('answer');
  const echo = content.vaults.get(ECHO)!;
  for (const id of echo.sequence) {
    const c = echo.consoles.find((x) => x.id === id)!;
    s = steps(content, act(at(s, c.x, c.y + 60), { type: 'RouteVaultPower', vault: ECHO, console: id }).state, HOLD, 1, events);
  }
  expect(s.flags[`opened.${ECHO}`]).toBe(true);
  s = readComms(s);
  expect(stageOf(s, GHOST_M)).toBe('pieces');
  s = scanLandmark(s, 'landmark.broken-gate.first-camp');
  s = scanLandmark(go(fuelled(dock(s)), ARCHIVE, events), 'landmark.archive.reading-room');
  s = scanLandmark(go(s, HEART, events), 'landmark.heart.first-console');
  s = steps(content, go(s, ARCHIVE, events), HOLD, 1, events);
  expect(stageOf(s, GHOST_M)).toBe('assemble');
  s = steps(content, talk(s, 'contact.archivist-7-ghost', ['enter', 'ok'], events), HOLD, 1, events);
  expect(stageOf(s, GHOST_M)).toBe('hear');
  expect(s.comms).toEqual(['dialogue.archivist.ghost-log']);
  s = completes(s, GHOST_M, (x, e) => {
    let t = must(content, x, { type: 'OpenComms' });
    for (const choice of ['more', 'heard']) t = say(t, choice, e);
    return steps(content, t, HOLD, 1, e);
  }, events);
  expect(s.flags['side.ghost-gate.done']).toBe(true);
  return go(s, BROKEN, events);
}

/**
 * 8.5 Homecoming after the finale on the licence route: Mara's offer, Hollow-17, the fleet on the board (five ships,
 * two of them on orders), home to the party at Dock Nine and the toast. The exhibition opens on its completion.
 */
function homecoming(s0: GameState, events: GameEvent[]): GameState {
  let s = steps(content, s0, HOLD, 1, events);
  expect(stageOf(s, HOME_M)).toBe('offer');
  s = steps(content, talk(dock(s), 'contact.mara-homecoming', ['yes', 'bye'], events), HOLD, 1, events);
  expect(stageOf(s, HOME_M)).toBe('hollow');
  s = readComms(at(go(s, HOLLOW, events), 0, 120));
  expect(stageOf(s, HOME_M)).toBe('showcase');
  s = fuelled(dock(go(s, DOCK_NINE, events)));
  // The fleet: bought at Dock Nine up to five ships; captains hired and orders given (haul plates from home) up to two.
  const site = s.colonies[0]!.site;
  while (s.hangar.length + 1 < 5) s = must(content, s, { type: 'BuyHull', hull: 'hull.union.kestrel' });
  for (const ship of s.hangar.filter((x) => x.job === null).slice(0, Math.max(0, 2 - s.hangar.filter((x) => x.job !== null).length))) {
    if (s.flags[`captain.${ship.id}`] !== true) s = must(content, s, { type: 'HireCaptain', ship: ship.id });
    s = stocked(s, site, [{ resource: 'resource.ferrite-plates', missing: 20 }]);
    s = must(content, s, { type: 'AssignJob', ship: ship.id, order: { kind: 'haul', resource: 'resource.ferrite-plates', site } });
  }
  s = steps(content, s, HOLD, 2, events);
  expect(stageOf(s, HOME_M)).toBe('toast');
  expect(s.flags['side.homecoming.party']).toBe(true);
  const end: GameEvent[] = [];
  s = completes(s, HOME_M, (x, e) => steps(content, talk(x, 'contact.mara-party', ['ready', 'drink'], e), HOLD, 1, e), end, 1000);
  events.push(...end);
  expect(exhibitionOpensOn(end)).toBe(true);
  return s;
}

/**
 * Fly an elective from the board it was started at (docked), by tools/balance/electives.ts's pilot: every action a
 * command and every second of the run a fixed step; only the flight between gates of a sector it passes through is
 * estimated (the pilot's header). It must be won, pay exactly what the board quoted, and leave the hold and the save sound.
 */
function electiveWon(s0: GameState, elective: string, tier: number, route: string | undefined, events: GameEvent[]): GameState {
  const def = content.electives.get(elective)!;
  const r = playElective(content, s0, { elective, tier, ...(route === undefined ? {} : { route }) });
  events.push(...r.events);
  expect(r.won, `${elective} tier ${tier}: ${r.reason} after ${r.minutes.toFixed(1)} min`).toBe(true);
  expect(r.minutes, `${elective} inside its window`).toBeLessThanOrEqual(def.minutes[1]);
  const done = r.events.filter((e) => e.type === 'ElectiveCompleted');
  expect(done).toHaveLength(1);
  expect(r.state.electives.active).toBeNull();
  assertInvariants(content, r.state);
  return calm(r.state);
}

/** Over the first claim (in reach of its storage and yard), undocked. */
function atFirstClaim(s0: GameState, events: GameEvent[]): GameState {
  const site = content.sectors.get(DOCK_NINE)!.claimSites.find((c) => c.id === FIRST_CLAIM)!;
  return at(go(s0, DOCK_NINE, events), site.x, site.y + 40);
}

/**
 * The endgame after Homecoming (M8-ENDGAME Z1, plan §10): the founder's title and livery worn; two electives won with
 * the save's own ship (the licence's own, The Licensed Lane, at tier 1 from its board at Gatewatch; Slag Blockade at
 * tier 2 from Dock Nine's Charter board, for its relic cores); relic fragments bought at Gatewatch and Farwatch Lab, the optical lattice
 * at the Lab; two of the runs' relic cores carried from the first claim's storage to the Archive; the first damaged copy
 * restored with Archivist-7 (the resonance cutter's plan); the cutter built at the first claim's yard from that claim's
 * storage; then the Charter's three views read.
 */
function endgame(s0: GameState, events: GameEvent[]): GameState {
  // The founder's look (Homecoming's rewards) worn: the title on the save's summary and in the finale's numbers.
  let s = dock(s0, undefined, events);
  s = must(content, s, { type: 'SetTitle', title: 'title.founder' });
  s = must(content, s, { type: 'SetLivery', ship: s.activeShipId, livery: 'livery.founder' });
  expect(selectSaveSummary(content, s, null, 0).pilot.title).toBe('Founder');
  expect(finaleView(content, finale, s).rows[0]).toEqual({ key: 'title', label: 'Title', value: 'Founder' });

  // Two electives: the licence's own at tier 1 from its own board (Gatewatch, where the first relic fragments are
  // bought), then Slag Blockade at tier 2 from Dock Nine's. What the board quotes is what the win pays (the same
  // function as the command's).
  const quote = (id: string, tier: number): number => electiveQuote(content, s, id, tier, null, [])!.credits;
  s = fuelled(dock(go(s, BROKEN, events), GATEWATCH, events), 30);
  s = buy(s, FRAGMENT, 6);
  expect(content.electives.get(LANE)!.boards).toContain(GATEWATCH);
  const lanePay = quote(LANE, 1);
  s = electiveWon(s, LANE, 1, undefined, events);
  expect(events.filter((e) => e.type === 'ElectiveCompleted').at(-1)).toMatchObject({ elective: LANE, tier: 1, credits: lanePay, firstClear: true });
  s = fuelled(dock(go(s, DOCK_NINE, events), undefined, events), 30);
  const blockadePay = quote(BLOCKADE, 2);
  s = electiveWon(s, BLOCKADE, 2, 'break', events);
  expect(events.filter((e) => e.type === 'ElectiveCompleted').at(-1)).toMatchObject({ elective: BLOCKADE, tier: 2, credits: blockadePay, firstClear: true });
  // The runs' goods went to the first claim's storage: relic cores and exotic matter.
  const stored = (x: GameState, r: string): number => x.colonies.find((c) => c.site === FIRST_CLAIM)!.storage[r] ?? 0;
  expect(stored(s, RELIC_CORE)).toBe(3);
  expect(stored(s, EXOTIC)).toBe(6);

  // The rest of the restore's relics and the cutter's lattice, bought at Farwatch Lab.
  s = fuelled(dock(go(s, 'sector.nacre.farwatch', events), FARWATCH, events), 30);
  s = buy(buy(s, FRAGMENT, 20 - (s.cargo[FRAGMENT] ?? 0)), LATTICE, 4);
  // Two relic cores from the claim's storage into the hold, then the Archive.
  s = atFirstClaim(s, events);
  s = must(content, s, { type: 'Transfer', resource: RELIC_CORE, units: 2, direction: 'to-ship' });
  s = go(fuelled(dock(s, undefined, events), 30), ARCHIVE, events);
  const credits = s.credits;
  s = steps(content, talk(s, 'contact.archivist-7', ['restore', 'bye'], events), HOLD, 1, events);
  expect(s.flags[`blueprint.${CUTTER_PLAN}`]).toBe(true);
  expect(s.flags['legacy.restore-1']).toBe(true);
  expect(credits - s.credits).toBe(10_000);
  expect(s.cargo[FRAGMENT] ?? 0).toBe(0);
  expect(s.cargo[RELIC_CORE] ?? 0).toBe(0);

  // The cutter built at the first claim's yard: the lattice into storage beside the runs' exotic matter and core.
  s = atFirstClaim(fuelled(dock(go(s, BROKEN, events), GATEWATCH, events), 30), events);
  s = must(content, s, { type: 'Transfer', resource: LATTICE, units: 4, direction: 'to-colony' });
  const yard = s.colonies.find((c) => c.site === FIRST_CLAIM)!.buildings.find((b) => b.yard !== null)!.id;
  const owned = Object.values(s.modules).filter((m) => m === CUTTER).length;
  s = must(content, s, { type: 'QueueModule', building: yard, plan: CUTTER_PLAN });
  const built: GameEvent[] = [];
  s = run(s, content.shipyard.modules.get(CUTTER_PLAN)!.seconds * 30 + 300, () => HOLD, (_, e) => e.some((x) => x.type === 'ModuleManufactured'), built);
  events.push(...built);
  expect(built.filter((e) => e.type === 'ModuleManufactured' && e.module === CUTTER)).toHaveLength(1);
  expect(Object.values(s.modules).filter((m) => m === CUTTER).length).toBe(owned + 1);
  for (const r of [EXOTIC, RELIC_CORE, LATTICE]) expect(stored(s, r), r).toBe(0);

  // Journal > Charter: the five goals with real numbers, the plan restored, both runs on record.
  const mastery = masteryView(content, s);
  expect(mastery.goals.map((g) => g.id)).toEqual(content.mastery.goals.map((g) => g.id));
  for (const g of mastery.goals) for (const p of g.parts) expect(p.have, `${g.id}.${p.id}`).toBeLessThanOrEqual(p.need);
  const fleet = mastery.goals.find((g) => g.id === 'mastery.fleet')!;
  expect(fleet.done).toBe(false);
  const legacy = legacyView(content, s);
  expect(legacy.find((p) => p.id === CUTTER_PLAN)).toMatchObject({ restored: true, how: null });
  expect(legacy.find((p) => p.id === 'plan.module.legacy-core')!.restored).toBe(true);
  expect(legacy.find((p) => p.id === 'plan.module.meridian-plating')!.restored).toBe(false);
  expect(electiveRecords(content, s).map((r) => [r.id, r.line])).toEqual([
    [BLOCKADE, 'Best tier 2 · 1 won of 1'],
    [LANE, 'Best tier 1 · 1 won of 1'],
  ]);
  assertInvariants(content, s);
  return s;
}

/** 8.2 the calm way: the consoles in glyph order, the Guardian calmed, the Archive's caches, the Heart stabilised; the record read. */
function heartChamber(s0: GameState, events: GameEvent[]): GameState {
  let s = fuelled(dock(s0));
  s = through(s, 'gate.broken.heart', events);
  s = talk(s, 'contact.prism-heart', ['guardian', 'bye'], events);
  s = powered(s, events);
  expect(stageOf(s, HEART_M)).toBe('guardian');
  const fight: GameEvent[] = [];
  s = soothe(s, fight);
  events.push(...fight);
  expect(fight).toContainEqual(expect.objectContaining({ type: 'EncounterResolved', encounter: 'encounter.heart-guardian', outcome: 'pacified' }));
  expect(fight.filter((e) => e.type === 'LimbBroken')).toHaveLength(0);
  s = run(s, 2, () => HOLD, () => false, events);
  for (const f of ['guardian.calmed', 'guardian.over']) expect(s.flags[f], f).toBe(true);
  // The stabilise phase needs two phase matrices aboard: the calm's own reward (the Guardian's `pacify.reward`, three)
  // covers it, so the supply stage closes at once and no Archive cache is needed (chapter8.test.ts takes the caches).
  expect(s.cargo[MATRIX]).toBe(3);
  expect(stageOf(s, HEART_M)).toBe('stabilize');
  const matrices = s.cargo[MATRIX]!;
  s = completes(s, HEART_M, (x, e) => stabilised(x, e), events);
  expect(s.flags['heart.provenance']).toBe(true);
  expect(s.cargo[MATRIX] ?? 0).toBe(matrices - 2);
  expect(stageOf(s, FUTURE_M)).toBe('council');
  return readComms(s, { 'dialogue.archivist.heart-record': ['listen', 'listen', 'listen', 'listen', 'listen', 'earth', 'ok'] });
}

/** 8.3 to the decision: the council heard at Zekk's chair (his choice sends it), then Archivist-7 at the Heart. */
function council(s0: GameState, events: GameEvent[]): GameState {
  let s = dock(go(s0, SIEGE, events), RING);
  s = fuelled(s);
  s = talk(s, 'contact.zekk-charter', ['hear'], events);
  expect(s.comms).toContain('dialogue.reach.council');
  s = run(readComms(s), 2, () => HOLD, () => false, events);
  expect(s.flags['reach.council-heard']).toBe(true);
  expect(stageOf(s, FUTURE_M)).toBe('decide');
  // Zekk again: the council once more, as often as asked (`again` is repeatable), and nothing else changes.
  const again = readComms(talk(s, 'contact.zekk-charter', ['again'], events));
  expect(again.flags).toEqual(s.flags);
  expect(again.credits).toBe(s.credits);
  return go(s, HEART, events);
}

/** The decision with Archivist-7 under the charter pledge, then home to Dock Nine: 8.3 complete, the finale. */
function endsWith(s0: GameState, ending: 'open' | 'license' | 'seal', events: GameEvent[]): GameState {
  let s = talk(s0, 'contact.archivist-7-heart', ['pip', ending, 'ok'], events);
  s = run(s, 2, () => HOLD, () => false, events);
  expect(endingOf(s)).toBe(ending);
  expect(Object.keys(s.flags).filter((k) => k.startsWith('ending.'))).toEqual([`ending.${ending}`]);
  expect(stageOf(s, FUTURE_M)).toBe('return');
  s = readComms(s);
  // Home: lanes to Anchor, fuel bought on the way at the Ring.
  s = fuelled(dock(go(s, SIEGE, events), RING));
  s = readComms(go(s, DOCK_NINE, events));
  const home: GameEvent[] = [];
  s = completes(s, FUTURE_M, (x, e) => steps(content, dock(x, undefined, e), HOLD, 2, e), home, 1000);
  events.push(...home);
  expect(finaleOpensOn(home)).toBe(true);
  expect(finaleReplayAvailable(s)).toBe(true);
  return s;
}

describe('the whole story: the chapter six save through chapters 7 and 8 to an ending', () => {
  it('v37 save (schema 38 on load) -> 7.1 -> 7.2 -> 7.3 -> 8.1 -> 8.4 -> 8.2 -> 8.3 -> the licence and home -> 8.5: the finale reads that ending; the open Reach from the same decision', { timeout: 300_000 }, () => {
    const loaded = load(readFileSync(V37, 'utf8').trim());
    expect(JSON.parse(readFileSync(V37, 'utf8')).schemaVersion).toBe(37);
    expect(loaded.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(SAVE_SCHEMA_VERSION).toBe(39);
    assertInvariants(content, loaded);

    const events: GameEvent[] = [];
    let s = chapterSeven(events);
    // No shot from the vote to the debrief.
    const shots = ['ShotLanded', 'ShotMissed', 'HostileHit', 'ShipHit', 'EnemySpawned', 'EnemyDestroyed', 'EncounterEngaged', 'MissileLaunched', 'VolleyFired', 'WingShipLost'];
    expect(events.filter((e) => shots.includes(e.type))).toEqual([]);
    roundTrips(s);
    // 7.3 done: the two chapter 7 side jobs wait as Leads (M8-ENDGAME B1), never pinned.
    for (const m of [OATH_M, VIGIL_M]) {
      expect(stageOf(steps(content, s, HOLD, 1), m), m).toBe('offer');
      expect(onLead(content, steps(content, s, HOLD, 1), m), m).toBe(true);
    }

    s = brokenGate(s, events);
    s = ghostInTheGate(s, events);
    s = heartChamber(s, events);
    roundTrips(s);
    s = council(s, events);
    roundTrips(s);
    const atDecision = s;

    s = endsWith(atDecision, 'license', events);
    // The licence raises the pledged side's standing (the charter's Freeport Compact).
    expect(s.reputation['faction.freeport-compact'] ?? 0).toBeGreaterThanOrEqual(10);
    const view = finaleView(content, finale, s);
    expect(view.ending).toBe(finale.endings.license);
    expect(view.title).toBe(content.missions.get(FUTURE_M)!.title);
    // The retrospective tells this save's story: the charter pledge, the truce, the calmed Guardian, the licence.
    const lines = retrospectiveLines(finale, s);
    const requires = (slot: string): readonly string[] => finale.retrospective.find((l) => l.id === lines.find((x) => x.slot === slot)!.id)!.requires;
    expect(requires('war')).toContain('pledge.charter');
    expect(requires('war-end')).toContain('siege.by-truce');
    expect(requires('ending')).toContain('ending.license');
    expect(requires('heart').join()).toMatch(/calmed/);
    // After the finale, Homecoming (8.5) at Dock Nine: the party, the toast, the exhibition.
    s = homecoming(s, events);
    // Every mission of chapters 7 and 8 completed exactly once, in order (Ghost in the Gate between 8.1 and 8.2).
    const done = events.flatMap((e) => (e.type === 'MissionCompleted' ? [e.mission] : []));
    expect(done).toEqual([VOTE, PROMISE, SIEGE_M, GATE_M, GHOST_M, HEART_M, FUTURE_M, HOME_M]);
    roundTrips(s);
    // The endgame (M8-ENDGAME Z1): two electives won, the first damaged copy restored and its module built, the Charter read.
    s = endgame(s, events);
    expect(events.filter((e) => e.type === 'MissionCompleted').length, 'no mission completes in the endgame').toBe(done.length);
    roundTrips(s);

    // The same decision taken the other way: the open Reach, home, its own finale words.
    const open = endsWith(atDecision, 'open', []);
    expect(finaleView(content, finale, open).ending).toBe(finale.endings.open);
    assertInvariants(content, open);
  });
});
