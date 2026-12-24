import { writeFileSync } from 'node:fs';
import { encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { finaleOpensOn } from '../../src/application/finale.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { endingOf } from '../../src/domain/endings.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { assertInvariants, must, steps } from '../../tests/integration/helpers.ts';
import {
  act, at, buy, chosen, commission, CORE, debriefed, dock, DOCK_NINE, evacuated, expectCiviliansSafe, expectRelayRead, FUEL, go, HOLD, landmark, mustered,
  PLATES, PLEDGE, powered, PROMISE, readComms, RING, run, scanLandmark, sell, SIEGE, SIEGE_M, soothe, stabilised, stageOf, started, talk, through, toward, VOTE, voteHeard,
} from '../../tests/integration/campaign-helpers.ts';

/**
 * Writes tests/fixtures/save-v38-finale-done-at-dock-nine.json (M8-ENDGAME E1a): the input of the v38 to v39 migration
 * (the legacy record, electives, titles, decals, liveries, fleet route profit), written by the schema 38 build.
 *
 * The whole story's route (tests/integration/whole-story.test.ts, with the drivers of
 * tests/integration/campaign-helpers.ts): the v37 save that closed chapter 6 at Farwatch, migrated to 38 by the normal
 * load path, then 7.1 (the charter pledge), 7.2 (Brrk's shares for a Mothership), 7.3 (the relay's log, the pods, the
 * truce), a Helix Bastion bought at the Ring and fitted, 8.1 (Auntie Ool's relay rented), 8.2 (the Guardian calmed,
 * the Heart stabilised), 8.3's council heard and the licence taken with Archivist-7, and home to Dock Nine: 8.3
 * complete, the finale opened, `charter.endgame` set. Then a few quiet seconds docked at Dock Nine, as autosave writes it.
 *
 * Deterministic: fixed save clock and sequence, fixed inputs, raiders held off (`calm`) as the campaign tests do. The
 * test helpers name command ids per run, so the processed command ids are renamed `fixture-finale.<n>` before writing
 * (they only make a replayed id a no-op).
 * Usage (on a schema 38 build): node tools/qa/fixture-finale-done-v38.ts
 */
const content = bundledContent();
if ((SAVE_SCHEMA_VERSION as number) !== 38) throw new Error(`run on the schema 38 build (this one writes ${SAVE_SCHEMA_VERSION})`);

const GATE_M = 'mission.ch8.broken-gate';
const HEART_M = 'mission.ch8.heart-chamber';
const FUTURE_M = 'mission.ch8.future-of-the-reach';
const BROKEN = 'sector.terminus.broken-gate';
const ARCHIVE = 'sector.terminus.archive';
const HEART = 'sector.terminus.heart-chamber';
const RELIC_CORE = 'resource.relic-core';
const MATRIX = 'resource.phase-matrix';
const CIRCUIT = 'resource.circuit';
const ION = 'module.weapon.ion-cannon-mk1';
const AUTOCANNON = 'module.weapon.autocannon-mk1';
const SINK = 'module.defence.thermal-sink';
const SHIELD = 'module.defence.shield-booster';
const ARMOUR = 'module.defence.armour-tile';
const BASTION = 'hull.helix.bastion';

function check(ok: boolean, what: string): void {
  if (!ok) throw new Error(`fixture route broke: ${what}`);
}
function install(s: GameState, slot: string, module: string): GameState {
  const instance = Object.entries(s.modules).find(([i, d]) => d === module && !Object.values(s.fit).includes(i) && !s.hangar.some((h) => Object.values(h.fit).includes(i)))?.[0];
  if (instance === undefined) throw new Error(`no spare ${module}`);
  return must(content, s, { type: 'Install', slot, instance, expectedFitVersion: s.fitVersion });
}
function refitted(s0: GameState, events: GameEvent[]): GameState {
  let s = s0;
  for (const slot of Object.keys(s.fit)) s = must(content, s, { type: 'Uninstall', slot, expectedFitVersion: s.fitVersion });
  const bought = act(s, { type: 'BuyHull', hull: BASTION });
  events.push(...bought.events);
  s = bought.state;
  s = must(content, s, { type: 'SwitchShip', ship: s.hangar.find((h) => h.hullId === BASTION)!.id });
  for (const m of [AUTOCANNON, SHIELD]) s = must(content, s, { type: 'BuyModule', module: m });
  for (const [slot, m] of [['weapon-1', ION], ['weapon-3', AUTOCANNON], ['weapon-4', AUTOCANNON], ['utility-1', SINK], ['utility-2', SHIELD], ['utility-3', ARMOUR], ['utility-4', SHIELD]] as const) s = install(s, slot, m);
  return s;
}
function fuelled(s: GameState): GameState {
  const have = s.cargo[FUEL] ?? 0;
  return have >= 10 ? s : buy(s, FUEL, 10 - have);
}

function chapterSeven(events: GameEvent[]): GameState {
  let s = voteHeard(events, started());
  s = talk(s, PLEDGE.charter.contact, PLEDGE.charter.pledge, events);
  s = dock(s, RING);
  s = sell(s, PLATES, 40, events);
  s = steps(content, talk(s, 'contact.zekk-charter', ['file', 'bye'], events), HOLD, 1, events);
  check(s.missions.completed.includes(VOTE), '7.1');
  s = readComms(s);
  s = chosen(s, 'mothership');
  s = steps(content, talk(s, 'contact.brrk-shares', ['buy', 'bye'], events), HOLD, 1, events);
  s = commission(s, events);
  check(s.missions.completed.includes(PROMISE), '7.2');
  s = readComms(s);
  s = mustered(s, 'charter', events);
  const drive = landmark(SIEGE, 'landmark.siege-line.relay-log');
  const salvage = act(at(s, drive.x, drive.y + 60), { type: 'Salvage', landmark: drive.id });
  events.push(...salvage.events);
  s = expectRelayRead(steps(content, salvage.state, HOLD, 1, events), events, 'log');
  s = expectCiviliansSafe(evacuated(s, events), 'charter', events, 'evacuate');
  s = dock(s);
  s = sell(buy(s, CORE, 6), CORE, 6, events);
  s = steps(content, talk(s, 'contact.varga-truce', ['enter', 'bye'], events), HOLD, 1, events);
  s = debriefed(s, 'truce', events);
  check(s.missions.completed.includes(SIEGE_M), '7.3');
  return s;
}

function brokenGate(s0: GameState, events: GameEvent[]): GameState {
  let s = steps(content, s0, HOLD, 2, events);
  s = readComms(s, { 'dialogue.auntie-ool.gatewatch-call': ['why', 'ok'] });
  s = refitted(fuelled(dock(s, RING)), events);
  s = go(s, BROKEN, events);
  s = dock(s);
  s = buy(fuelled(s), CIRCUIT, 6);
  for (const m of ['mast-north', 'mast-east', 'mast-south']) s = scanLandmark(s, `landmark.broken-gate.${m}`);
  s = run(talk(s, 'contact.rill-gate', ['give', 'bye'], events), 2, () => HOLD, () => false, events);
  s = go(s, ARCHIVE, events);
  s = run(talk(s, 'contact.archivist-7', ['register', 'ok'], events), 2, () => HOLD, () => false, events);
  s = dock(go(s, BROKEN, events));
  s = run(buy(buy(s, RELIC_CORE, 3), MATRIX, 2), 2, () => HOLD, () => false, events);
  s = run(talk(s, 'contact.auntie-ool-gate', ['rent', 'bye'], events), 2, () => HOLD, () => false, events);
  check(stageOf(s, GATE_M) === 'gate', '8.1 relay');
  const ring = landmark(BROKEN, 'landmark.broken-gate.ring');
  s = run(at(s, ring.x - 700, ring.y), 60 * 30, (y) => toward(y, ring.x, ring.y), (y) => y.missions.completed.includes(GATE_M), events);
  check(s.missions.completed.includes(GATE_M), '8.1');
  return readComms(s, { 'dialogue.prism-under-rain.heart-call': ['what', 'ok'] });
}

function heartChamber(s0: GameState, events: GameEvent[]): GameState {
  let s = fuelled(dock(s0));
  s = install(must(content, s, { type: 'BuyModule', module: ION }), 'weapon-2', ION);
  s = through(s, 'gate.broken.heart', events);
  s = talk(s, 'contact.prism-heart', ['guardian', 'bye'], events);
  s = powered(s, events);
  s = soothe(s, events);
  s = run(s, 2, () => HOLD, () => false, events);
  check(s.flags['guardian.calmed'] === true, '8.2 calm');
  s = stabilised(s, events);
  check(s.missions.completed.includes(HEART_M), '8.2');
  return readComms(s, { 'dialogue.archivist.heart-record': ['listen', 'listen', 'listen', 'listen', 'listen', 'earth', 'ok'] });
}

function council(s0: GameState, events: GameEvent[]): GameState {
  let s = fuelled(dock(go(s0, SIEGE, events), RING));
  s = talk(s, 'contact.zekk-charter', ['hear'], events);
  s = run(readComms(s), 2, () => HOLD, () => false, events);
  check(s.flags['reach.council-heard'] === true, '8.3 council');
  return go(s, HEART, events);
}

function licensedAndHome(s0: GameState, events: GameEvent[]): GameState {
  let s = talk(s0, 'contact.archivist-7-heart', ['pip', 'license', 'ok'], events);
  s = run(s, 2, () => HOLD, () => false, events);
  check(endingOf(s) === 'license', 'the licence');
  s = readComms(s);
  s = fuelled(dock(go(s, SIEGE, events), RING));
  s = readComms(go(s, DOCK_NINE, events));
  const home: GameEvent[] = [];
  s = steps(content, dock(s, undefined, home), HOLD, 2, home);
  events.push(...home);
  check(s.missions.completed.includes(FUTURE_M) && finaleOpensOn(home), '8.3 and the finale');
  return s;
}

const events: GameEvent[] = [];
let s = licensedAndHome(council(heartChamber(brokenGate(chapterSeven(events), events), events), events), events);
s = steps(content, { ...s, encounter: { ...s.encounter, nextSpawnTick: null } }, HOLD, 30);
check(s.dockedAt !== null && s.sectorId === DOCK_NINE, 'docked at Dock Nine');
check(s.flags['charter.endgame'] === true, 'charter.endgame set');
assertInvariants(content, s);
s = { ...s, processedCommands: s.processedCommands.map((_id, i) => `fixture-finale.${i}`) };

const file = `tests/fixtures/save-v${SAVE_SCHEMA_VERSION}-finale-done-at-dock-nine.json`;
writeFileSync(file, `${encodeSave(s, 12, 1799000000000, content)}\n`);
console.log(`${file}: tick ${s.tick}, credits ${s.credits}, hull ${s.hullId}, hangar ${s.hangar.length}, completed ${s.missions.completed.length}, docked ${s.dockedAt}`);
