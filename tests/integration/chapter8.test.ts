import { describe, expect, it } from 'vitest';
import { ARCHIVE_CLUE, EventNews, GUARDIAN_NEWS, HEART_CLUE } from '../../src/application/event-news.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { plainText } from '../../src/application/text-layout.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { enemyIntent } from '../../src/domain/combat.ts';
import { applyCommand, FUEL_CELL } from '../../src/domain/commands.ts';
import { enemyWeapon, LEASH_MARGIN } from '../../src/domain/encounters.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { applyEffects, openingNode } from '../../src/domain/missions.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { guardingLimb, nodulesHere } from '../../src/domain/parts.ts';
import type { EnemyState, GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { consoleTarget, vaultOf } from '../../src/domain/vaults.ts';
import { enterSector, laneFuel, gateRoute, travelPerkStands, visibleContacts } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, cmd, flyTo, must, openWorld, steps } from './helpers.ts';

/**
 * Chapter 8, "The Heart of the Reach" (docs/design/campaign-ch7-8-2026-12.md §2.4-2.6; M8-CAMPAIGN T6b), end to end
 * through real commands and fixed ticks: 8.1 The Broken Gate (Auntie Ool's call, Gatewatch, three masts read, Rill's
 * beacons relit, the Archive's register authenticated, the relay's parts carried, the relay built at home or rented
 * from Auntie Ool, the ring flown into), 8.2 The Heart Chamber (the stabilisers woken in glyph order, the Guardian
 * hunted or calmed, the Heart stabilised with two phase matrices: the record, clue M8) and 8.3's start. The merchant
 * path buys every part at Gatewatch's own market. A defeat at each phase of 8.2 tows the ship to Gatewatch and the
 * mission resumes where it stood. The endings themselves are tests/integration/endings.test.ts.
 *
 * Chapter 7 is written in parallel (T6a): the start state applies 7.3's outcome as flags (CH7_FLAGS below) and 8.1's
 * requirement stands in for `mission.ch7.siege-line` until the merge (DECISIONS M8-CAMPAIGN-CH8).
 */

const content = bundledContent();
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const SECOND = 30;
const MINUTE = 60 * SECOND;
const GATE_M = 'mission.ch8.broken-gate';
const HEART_M = 'mission.ch8.heart-chamber';
const FUTURE_M = 'mission.ch8.future-of-the-reach';
const VAULT_SECTOR = 'sector.nacre.silent-vault';
const BROKEN = 'sector.terminus.broken-gate';
const ARCHIVE = 'sector.terminus.archive';
const HEART = 'sector.terminus.heart-chamber';
const DOCK_NINE = 'sector.anchor.dock-nine';
const HOME_SITE = 'site.anchor.first-claim';
const GATEWATCH = 'station.terminus.gatewatch';
const HEART_VAULT = 'vault.terminus.heart';
const GUARDIAN = 'encounter.heart-guardian';
const RELAY = 'building.industry.gate-relay';
const R = (id: string): string => `resource.${id}`;
const W = (m: string): string => `module.weapon.${m}`;
const D = (m: string): string => `module.defence.${m}`;

/** 7.3's outcome as the start state carries it until chapter 7 merges: the lane open, a pledge, a siege ending, the relay's reading. */
const CH7_FLAGS = ['unlock.terminus', 'pledge.union', 'siege.by-truce', 'affinity.opened', 'unlock.red-meridian', 'unlock.capital-projects'];

const sector = (id: string) => content.sectors.get(id)!;
const contactIn = (sec: string, id: string) => sector(sec).contacts.find((c) => c.id === id)!;
const landmark = (sec: string, id: string) => sector(sec).landmarks.find((l) => l.id === id)!;
const ool = contactIn(BROKEN, 'contact.auntie-ool-gate');
const rill = contactIn(BROKEN, 'contact.rill-gate');
const archivist = contactIn(ARCHIVE, 'contact.archivist-7');
const prism = contactIn(HEART, 'contact.prism-heart');
const vaultDef = content.vaults.get(HEART_VAULT)!;
const consoleAt = (id: string) => vaultDef.consoles.find((c) => c.id === id)!;

// ---------- Helpers (as chapter6.test.ts) ----------

const calm = (s: GameState): GameState => ({ ...s, encounter: { ...s.encounter, nextSpawnTick: null } });
function at(s: GameState, x: number, y: number): GameState {
  return steps(content, calm({ ...s, ship: { ...s.ship, x, y, vx: 0, vy: 0, throttle: 0 } }), HOLD, 1);
}
function leave(s: GameState): GameState {
  return s.dockedAt === null ? s : must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
}
function through(s: GameState, gateId: string): GameState {
  const g = sector(s.sectorId).gates.find((x) => x.id === gateId)!;
  return calm(must(content, at(leave(s), g.x, g.y), { type: 'Jump', gate: g.id }));
}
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
  t = flyTo(content, calm(t), contact.x, contact.y, contact.talkRadius - 30);
  t = must(content, t, { type: 'Talk', contact: contact.id });
  for (const a of answers) t = say(t, a);
  return t;
}
/** Read every waiting transmission, answering with the given choices (or each node's first). */
function readComms(state: GameState, answers: Record<string, string[]> = {}, events: GameEvent[] = []): GameState {
  let s = state;
  while (s.comms.length > 0) {
    const id = s.comms[0]!;
    s = must(content, s, { type: 'OpenComms' });
    const queue = [...(answers[id] ?? [])];
    while (s.dialogue !== null) {
      const r = act(s, { type: 'ResolveChoice', dialogue: s.dialogue.id, node: s.dialogue.node, choice: queue.shift() ?? content.dialogues.get(s.dialogue.id)!.nodes[s.dialogue.node]!.choices[0]!.id });
      events.push(...r.events);
      s = r.state;
    }
  }
  return s;
}
function run(start: GameState, ticks: number, input: (s: GameState) => FlightInput = () => HOLD, until: (s: GameState, e: readonly GameEvent[]) => boolean = () => false, events: GameEvent[] = []): GameState {
  let s = start;
  for (let i = 0; i < ticks; i++) {
    const out = stepWorld(content, calm(s), input(s));
    s = out.state;
    events.push(...out.events);
    if (until(s, out.events)) break;
  }
  return s;
}
const toward = (s: GameState, x: number, y: number): FlightInput => {
  const dx = x - s.ship.x;
  const dy = y - s.ship.y;
  const d = Math.hypot(dx, dy) || 1;
  return { thrust: { x: dx / d, y: dy / d }, brake: false };
};
function act(s: GameState, body: Parameters<typeof cmd>[0]): { state: GameState; events: readonly GameEvent[] } {
  const r = applyCommand(content, s, cmd(body));
  if (!r.ok) throw new Error(`${body.type}: ${r.code} ${r.detail}`);
  return { state: r.value.state, events: r.value.events };
}
const stageOf = (s: GameState, m: string): string | undefined => content.missions.get(m)!.stages[s.missions.active[m]?.stage ?? -1]?.id;
const told = (s: GameState, events: readonly GameEvent[]) => new EventNews(content).read(s, events, false);

/** The two chapter 8 fits on the Helix Specter (tests/unit/heart-guardian-fight.test.ts). */
const HUNT_FIT = { 'weapon-1': W('autocannon-mk1'), 'weapon-2': W('autocannon-mk1'), 'weapon-3': W('railgun-mk1'), 'weapon-4': W('railgun-mk1'), 'utility-1': D('thermal-sink'), 'utility-2': D('shield-booster'), 'utility-3': D('armour-tile'), 'utility-4': D('thermal-sink') };
const CALM_FIT = { 'weapon-1': W('ion-cannon-mk1'), 'weapon-2': W('ion-cannon-mk1'), 'weapon-3': W('autocannon-mk1'), 'weapon-4': W('autocannon-mk1'), 'utility-1': D('thermal-sink'), 'utility-2': D('shield-booster'), 'utility-3': D('armour-tile'), 'utility-4': D('shield-booster') };

/**
 * A pilot who has just closed chapter 7: every mission of chapters 1-6 complete (their reward flags and plans), 7.3's
 * outcome as CH7_FLAGS, the home claim at Dock Nine with two solar arrays and a depot, a Helix Specter on the given fit,
 * at rest beside the Terminus lane in the Silent Vault, with fuel cells and six circuits aboard.
 */
function chapterSevenDone(fit: Readonly<Record<string, string>> = HUNT_FIT, credits = 60_000, cargo: Record<string, number> = {}): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  const home = sector(DOCK_NINE).claimSites[0]!;
  s = flyTo(content, s, home.x, home.y, home.manageRadius - 25);
  s = must(content, s, { type: 'Claim', site: HOME_SITE });
  const before = [...content.missions.values()].filter((m) => m.chapter <= 6).map((m) => m.id);
  const rewarded = Object.fromEntries(before.flatMap((m) => content.missions.get(m)!.rewards.flatMap((e) => (e.type === 'flag' ? [[e.key, true] as const] : e.type === 'blueprint' ? [[`blueprint.${e.plan}`, true] as const] : []))));
  s = { ...s, credits: 20_000, flags: { ...s.flags, ...rewarded, ...Object.fromEntries(CH7_FLAGS.map((f) => [f, true])) } };
  for (const [def, socket] of [['building.power.solar-array', 1], ['building.power.solar-array', 2], ['building.storage.depot', 3]] as const) s = must(content, s, { type: 'Build', def, socket });
  const modules: Record<string, string> = {};
  const fitted: Record<string, string> = {};
  Object.entries(fit).forEach(([slot, m], i) => {
    modules[`module-instance.${300 + i}`] = m;
    fitted[slot] = `module-instance.${300 + i}`;
  });
  s = { ...s, credits, hullId: 'hull.helix.specter', shipName: 'Specter', modules, fit: fitted, fitVersion: s.fitVersion + 1, claimSlots: 3, reputation: {}, missions: { active: {}, completed: before, pinned: null } };
  const lane = sector(VAULT_SECTOR).gates.find((g) => g.id === 'gate.vault.terminus-lane')!;
  s = enterSector(content, { ...s, cargo: { [FUEL_CELL]: 8, [R('circuit')]: 6, ...cargo } }, VAULT_SECTOR, lane.x - 150, lane.y, Math.PI / 2, []);
  const stats = shipStats(content, s);
  s = { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
  return calm(s);
}

/** Gatewatch's market: buy units at the docked station's current quote. */
function buy(s: GameState, resource: string, units: number): GameState {
  return must(content, s, { type: 'Buy', resource, units, quoteVersion: s.markets[s.dockedAt!]!.version });
}

/** A deep scan of a landmark from 300 to its west. */
function scanLandmark(s0: GameState, id: string): GameState {
  const l = landmark(s0.sectorId, id);
  let s = must(content, at(leave(s0), l.x - 300, l.y), { type: 'SelectTarget', target: id });
  s = must(content, s, { type: 'StartDeepScan' });
  return run(s, 4 * SECOND, () => HOLD, (x) => x.flags[`scanned.${id}`] === true);
}

/** 8.1 through the archive: the call, Gatewatch, the masts, the beacons, the register. */
function archived(base = chapterSevenDone(), events: GameEvent[] = []): GameState {
  let s = steps(content, base, HOLD, 2);
  s = readComms(s, { 'dialogue.auntie-ool.gatewatch-call': ['why', 'ok'] }, events);
  s = through(s, 'gate.vault.terminus-lane');
  s = dock(s);
  for (const m of ['mast-north', 'mast-east', 'mast-south']) s = scanLandmark(s, `landmark.broken-gate.${m}`);
  s = talk(s, rill, ['give', 'bye']);
  s = go(s, ARCHIVE);
  const r = act(talk(s, archivist, ['register']), { type: 'ResolveChoice', dialogue: 'dialogue.archivist.archive', node: 'register', choice: 'ok' });
  events.push(...r.events);
  // The stage closes on the next tick (a flag objective at its contact).
  return run(r.state, 2, () => HOLD, () => false, events);
}

/** The merchant path: the relay's parts bought at Gatewatch's own market. */
function suppliedAtMarket(s0: GameState): GameState {
  let s = dock(go(s0, BROKEN));
  s = buy(s, R('relic-core'), 3);
  s = buy(s, R('phase-matrix'), 2);
  return run(s, 2);
}

/** 8.1 complete the rent way, the ring flown into; 8.2 waiting. */
function gateDone(base = chapterSevenDone()): GameState {
  let s = suppliedAtMarket(archived(base));
  s = talk(s, ool, ['rent', 'bye']);
  s = run(s, 2);
  const ring = landmark(BROKEN, 'landmark.broken-gate.ring');
  s = flyTo(content, at(s, ring.x - 700, ring.y), ring.x, ring.y, 250);
  return run(s, 2);
}

/** The Heart's stabilisers woken in glyph order, the ship put beside each (the sentries are left standing). */
const route = (s: GameState, c: string) => act({ ...s, ship: { ...s.ship, x: consoleAt(c).x, y: consoleAt(c).y + 60, vx: 0, vy: 0 } }, { type: 'RouteVaultPower', vault: HEART_VAULT, console: c });
function powered(s0: GameState, events: GameEvent[] = []): GameState {
  let s = s0;
  for (const c of vaultDef.sequence) {
    const r = route(s, c);
    events.push(...r.events);
    s = r.state;
  }
  return s;
}

/** A careful pilot keeps out of the core's heat (hazard.heart.core-heat, 260 round the core): inside 340 of it, the stick points out. */
function clearOfCore(s: GameState, input: FlightInput): FlightInput {
  const d = Math.hypot(s.ship.x, s.ship.y);
  if (d > 340) return input;
  const k = d || 1;
  return { thrust: { x: s.ship.x / k, y: s.ship.y / k }, brake: false };
}

/**
 * The hunt (tools/balance/ttk.ts bossFight on the real post): guns on the vane guarding the core, then the core,
 * breaking from heavy pulses; below 30% hull it breaks off past the leash and is repaired in full.
 */
function hunt(start: GameState, events: GameEvent[], maxTicks = 16 * MINUTE): GameState {
  let s = start;
  const post = s.encounter.scripted.find((e) => e.id === GUARDIAN)!;
  let retreating = false;
  for (let t = 0; t < maxTicks; t++) {
    const boss = s.encounter.enemy;
    const stats = shipStats(content, s);
    let input: FlightInput = HOLD;
    if (retreating) {
      const dx = s.ship.x - post.x;
      const dy = s.ship.y - post.y;
      const d = Math.hypot(dx, dy) || 1;
      if (boss === null && d > post.radius + LEASH_MARGIN + 50) {
        s = { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
        retreating = false;
      } else input = { thrust: { x: dx / d, y: dy / d }, brake: false };
    } else if (boss !== null) {
      if (s.combat.hull < stats.hullMax * 1000 * 0.3) {
        retreating = true;
        continue;
      }
      const def = content.enemies.get(boss.def)!;
      // Its escorts first (the ward phase launches them), as bossFight does; then the vane guarding the core, then the core.
      const escort = s.encounter.wing.filter((e) => e.group === `escort:${boss.id}` && e.mode !== 'flee').sort((a, b) => Math.hypot(a.x - s.ship.x, a.y - s.ship.y) - Math.hypot(b.x - s.ship.x, b.y - s.ship.y))[0];
      const target = escort ?? boss;
      if (s.target !== target.id) s = must(content, s, { type: 'SelectTarget', target: target.id });
      if (!s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: true });
      const limb = target === boss ? guardingLimb(s, boss.id) : null;
      const bx = boss.x - s.ship.x;
      const by = boss.y - s.ship.y;
      const bd = Math.hypot(bx, by) || 1;
      const aim = limb ?? target;
      const tx = aim.x - s.ship.x;
      const ty = aim.y - s.ship.y;
      const td = Math.hypot(tx, ty) || 1;
      const intent = enemyIntent(boss, def, s.tick);
      const phase = def.boss?.phases[boss.phase];
      const gun = enemyWeapon(def, boss);
      if (phase?.ram && (intent === 'charging' || intent === 'firing') && bd < gun.range + 120) input = { thrust: { x: Math.cos(boss.heading) * 0.9 - (bx / bd) * 0.3, y: Math.sin(boss.heading) * 0.9 - (by / bd) * 0.3 }, brake: false };
      else if (gun.dps >= 20 && !phase?.ram && (intent === 'charging' || intent === 'firing') && bd < gun.range + 25) input = { thrust: { x: -bx / bd, y: -by / bd }, brake: false };
      else if (gun.dps >= 20 && !phase?.ram && (intent === 'charging' || intent === 'firing') && target === boss) input = { thrust: { x: (tx / td) * 0.2, y: (ty / td) * 0.2 }, brake: true };
      else input = td > stats.weaponMinRange - 12 ? { thrust: { x: tx / td, y: ty / td }, brake: false } : { thrust: { x: (tx / td) * 0.2, y: (ty / td) * 0.2 }, brake: true };
    } else if (s.encounter.scripted.some((e) => e.id === GUARDIAN)) input = toward(s, post.x, post.y);
    else break;
    const out = stepWorld(content, calm(s), clearOfCore(s, input));
    s = out.state;
    events.push(...out.events);
    if (out.events.some((e) => e.type === 'EncounterResolved')) break;
    if (out.events.some((e) => e.type === 'ShipDisabled')) throw new Error('disabled while hunting the Guardian');
  }
  return s;
}

/** The calm (tools/balance/ttk.ts pacifyFight): the emitters shot out, then each nodule read close by; never a shot at the Guardian. */
function soothe(start: GameState, events: GameEvent[], maxTicks = 16 * MINUTE): GameState {
  let s = start;
  const post = s.encounter.scripted.find((e) => e.id === GUARDIAN)!;
  let retreating = false;
  for (let t = 0; t < maxTicks; t++) {
    const boss = s.encounter.enemy;
    const stats = shipStats(content, s);
    let input: FlightInput = HOLD;
    if (retreating) {
      const dx = s.ship.x - post.x;
      const dy = s.ship.y - post.y;
      const d = Math.hypot(dx, dy) || 1;
      if (boss === null && d > post.radius + LEASH_MARGIN + 50) {
        s = { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
        retreating = false;
      } else input = { thrust: { x: dx / d, y: dy / d }, brake: false };
    } else if (boss !== null) {
      if (s.combat.hull < stats.hullMax * 1000 * 0.3) {
        retreating = true;
        if (s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: false });
        continue;
      }
      const def = content.enemies.get(boss.def)!;
      const beacon = s.encounter.wing.filter((e) => e.group?.startsWith(`beacon:${boss.id}:`)).sort((a, b) => Math.hypot(a.x - s.ship.x, a.y - s.ship.y) - Math.hypot(b.x - s.ship.x, b.y - s.ship.y))[0];
      const nodule = beacon ? null : (nodulesHere(content, s).find((n) => !n.known) ?? null);
      const bx = boss.x - s.ship.x;
      const by = boss.y - s.ship.y;
      const bd = Math.hypot(bx, by) || 1;
      const intent = enemyIntent(boss, def, s.tick);
      const phase = def.boss?.phases[boss.phase];
      const gun = enemyWeapon(def, boss);
      if (beacon) {
        if (s.target !== beacon.id) s = must(content, s, { type: 'SelectTarget', target: beacon.id });
        if (!s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: true });
        if (Math.hypot(beacon.x - s.ship.x, beacon.y - s.ship.y) > stats.weaponMinRange - 12) input = toward(s, beacon.x, beacon.y);
      } else if (nodule) {
        if (s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: false });
        if (s.target !== nodule.id) s = must(content, s, { type: 'SelectTarget', target: nodule.id });
        if (s.scanner.deep === null && applyCommand(content, s, cmd({ type: 'StartDeepScan' })).ok) s = must(content, s, { type: 'StartDeepScan' });
        if (Math.hypot(nodule.x - s.ship.x, nodule.y - s.ship.y) > 300) input = toward(s, nodule.x, nodule.y);
      }
      if (phase?.ram && (intent === 'charging' || intent === 'firing') && bd < gun.range + 120) input = { thrust: { x: Math.cos(boss.heading) * 0.9 - (bx / bd) * 0.3, y: Math.sin(boss.heading) * 0.9 - (by / bd) * 0.3 }, brake: false };
      else if (gun.dps >= 20 && !phase?.ram && (intent === 'charging' || intent === 'firing') && bd < gun.range + 25) input = { thrust: { x: -bx / bd, y: -by / bd }, brake: false };
    } else if (s.encounter.scripted.some((e) => e.id === GUARDIAN)) input = toward(s, post.x, post.y);
    else break;
    const out = stepWorld(content, calm(s), clearOfCore(s, input));
    s = out.state;
    events.push(...out.events);
    if (out.events.some((e) => e.type === 'EncounterResolved')) break;
    if (out.events.some((e) => e.type === 'ShipDisabled')) throw new Error('disabled while calming the Guardian');
  }
  return s;
}

/** Into the Heart Chamber with 8.2 under way: its calls read, Prism heard. */
function inChamber(base: GameState): GameState {
  let s = readComms(base, { 'dialogue.prism-under-rain.heart-call': ['what', 'ok'] });
  s = through(s, 'gate.broken.heart');
  return talk(s, prism, ['guardian', 'bye']);
}

/** The Archive's two caches salvaged (two relic cores and a phase matrix each): 8.2's matrices without a lab. */
function caches(s0: GameState): GameState {
  let s = go(s0, ARCHIVE);
  for (const id of ['landmark.archive.cache-east', 'landmark.archive.cache-west']) {
    const l = landmark(ARCHIVE, id);
    s = must(content, flyTo(content, at(s, l.x - 200, l.y + 100), l.x, l.y, 45), { type: 'Salvage', landmark: id });
    s = run(s, 20 * SECOND, () => HOLD, (x) => x.flags[`salvaged.${id}`] === true);
  }
  return s;
}

/** Stabilise: two phase matrices aboard, fly to the core. */
function stabilised(s0: GameState, events: GameEvent[]): GameState {
  const s = at(s0, 0, 500);
  return run(s, 20 * SECOND, (x) => toward(x, 0, 0), (x) => x.missions.completed.includes(HEART_M), events);
}

/** Disable the ship where it is: hull at a sliver, shield down, and one surge from a wrong console (or the Guardian's next shot). */
function sliver(s: GameState): GameState {
  return { ...s, combat: { ...s.combat, hull: 1000, shield: 0 } };
}

// ---------- 8.1 The Broken Gate ----------

describe('chapter 8.1, The Broken Gate', () => {
  it("starts from 7.3's outcome; Auntie Ool calls; Gatewatch, the masts, Rill's beacons, the register (clue: the settlement programme, once)", { timeout: 60_000 }, () => {
    const base = chapterSevenDone();
    // The lane opens with 7.3's flag; 8.1 waits for it (and for chapter 6).
    const noLane = Object.fromEntries(Object.entries(base.flags).filter(([k]) => k !== 'unlock.terminus'));
    const without = steps(content, { ...base, flags: noLane }, HOLD, 2);
    expect(without.missions.active[GATE_M]).toBeUndefined();
    let s = steps(content, base, HOLD, 2);
    expect(stageOf(s, GATE_M)).toBe('arrive');
    expect(s.comms).toEqual(['dialogue.auntie-ool.gatewatch-call']);
    for (const f of ['blueprint.plan.building.gate-relay', 'blueprint.plan.recipe.phase-matrix']) expect(s.flags[f], f).toBe(true);
    s = readComms(s, { 'dialogue.auntie-ool.gatewatch-call': ['why', 'ok'] });
    s = through(s, 'gate.vault.terminus-lane');
    expect(s.sectorId).toBe(BROKEN);
    // Auntie Ool and Rill wait by Gatewatch; Quill not before the register.
    const here = visibleContacts(sector(s.sectorId), s).map((c) => c.id);
    expect(here).toEqual(expect.arrayContaining(['contact.auntie-ool-gate', 'contact.rill-gate']));
    expect(here).not.toContain('contact.quill-gate');
    s = dock(s);
    expect(stageOf(s, GATE_M)).toBe('survey');
    // The heart gate is dark until the relay holds it open.
    const heartGate = sector(BROKEN).gates.find((g) => g.id === 'gate.broken.heart')!;
    expect(applyCommand(content, at(leave(s), heartGate.x, heartGate.y), cmd({ type: 'Jump', gate: heartGate.id })).ok).toBe(false);
    for (const m of ['mast-north', 'mast-east', 'mast-south']) s = scanLandmark(s, `landmark.broken-gate.${m}`);
    expect(stageOf(s, GATE_M)).toBe('survey');
    // Rill takes six circuits for the beacons, once.
    const circuits = s.cargo[R('circuit')]!;
    s = talk(s, rill, ['give', 'bye']);
    expect(s.cargo[R('circuit')] ?? 0).toBe(circuits - 6);
    expect(s.flags['gate.beacons-lit']).toBe(true);
    s = run(s, 2);
    expect(stageOf(s, GATE_M)).toBe('archive');
    s = go(s, ARCHIVE);
    s = talk(s, archivist, ['what', 'register']);
    const r = act(s, { type: 'ResolveChoice', dialogue: 'dialogue.archivist.archive', node: 'register', choice: 'ok' });
    expect(r.state.flags['archive.authenticated']).toBe(true);
    const events: GameEvent[] = [...r.events];
    s = run(r.state, 2, () => HOLD, () => false, events);
    expect(stageOf(s, GATE_M)).toBe('supplies');
    expect(events).toContainEqual({ type: 'MissionStageCompleted', mission: GATE_M, stage: 'archive' });
    // Clue: the Archive's register, told once with the stage, in PIP's voice, kept in the discovery log.
    const news = told(s, events).filter((n) => n.text === plainText(ARCHIVE_CLUE.text));
    expect(news).toHaveLength(1);
    expect(news[0]).toMatchObject({ pip: true, category: 'discovery', toast: true, short: ARCHIVE_CLUE.short, delayMs: ARCHIVE_CLUE.delayMs });
    expect(told(s, [])).toEqual([]);
    // The Archivist's record of it stays: back again, it opens on "after"; Quill's field desk is open now.
    expect(openingNode(content.dialogues.get('dialogue.archivist.archive')!, s)).toBe('after');
    expect(visibleContacts(sector(BROKEN), s).map((c) => c.id)).toContain('contact.quill-gate');
    assertInvariants(content, s);
  });

  it('the merchant path and the rent: parts bought at Gatewatch, Auntie Ool rents the relay, the ring lights; 25,000 Cr, the exotic cutter, 8.2 begins', { timeout: 60_000 }, () => {
    let s = archived();
    s = dock(go(s, BROKEN));
    // Gatewatch sells the relay's parts: three relic cores and two phase matrices in stock.
    expect(s.markets[GATEWATCH]!.stock[R('relic-core')]).toBeGreaterThanOrEqual(3);
    expect(s.markets[GATEWATCH]!.stock[R('phase-matrix')]).toBeGreaterThanOrEqual(2);
    s = buy(s, R('relic-core'), 3);
    expect(stageOf(run(s, 2), GATE_M)).toBe('supplies');
    s = run(buy(s, R('phase-matrix'), 2), 2);
    expect(stageOf(s, GATE_M)).toBe('relay');
    // Auntie Ool will not rent without the parts and the fee: short a core, the choice is refused.
    const short = { ...s, cargo: { ...s.cargo, [R('relic-core')]: 2 } };
    const tried = talk(short, ool, []);
    expect(applyCommand(content, tried, cmd({ type: 'ResolveChoice', dialogue: tried.dialogue!.id, node: 'meet', choice: 'rent' })).ok).toBe(false);
    const credits = s.credits;
    s = talk(s, ool, ['rent', 'bye']);
    expect(s.credits).toBe(credits - 12_000);
    expect(s.cargo[R('relic-core')] ?? 0).toBe(0);
    expect(s.cargo[R('phase-matrix')] ?? 0).toBe(0);
    expect(s.flags['relay.rented']).toBe(true);
    s = run(s, 2);
    expect(stageOf(s, GATE_M)).toBe('gate');
    // Talking again pays nothing twice.
    const again = talk(s, ool, []);
    expect(again.dialogue!.node).toBe('rented');
    expect(say(again, 'bye').credits).toBe(s.credits);
    // Into the ring: the heart gate opens, PIP hears it, the mission pays once.
    const ring = landmark(BROKEN, 'landmark.broken-gate.ring');
    const events: GameEvent[] = [];
    const before = s.credits;
    s = flyTo(content, at(s, ring.x - 700, ring.y), ring.x, ring.y, 250);
    s = run(s, 2, () => HOLD, () => false, events);
    expect(s.missions.completed).toContain(GATE_M);
    expect(s.flags['unlock.heart-chamber']).toBe(true);
    expect(s.credits).toBeGreaterThanOrEqual(before + 25_000);
    expect(Object.values(s.modules)).toContain('module.mining.exotic-cutter');
    expect(s.comms).toEqual(expect.arrayContaining(['dialogue.pip.ring-alive', 'dialogue.pip.chapter-eight-one', 'dialogue.prism-under-rain.heart-call']));
    expect(stageOf(s, HEART_M)).toBe('power');
    expect(s.flags['terminus.prism']).toBe(true);
    expect(vaultOf(s, HEART_VAULT)).toMatchObject({ status: 'armed', lit: [] });
    // The Guardian sleeps until the third console: nothing armed yet.
    expect(s.encounter.scripted.some((e) => e.id === GUARDIAN)).toBe(false);
    const through_ = through(s, 'gate.broken.heart');
    expect(through_.sectorId).toBe(HEART);
    assertInvariants(content, s);
  });

  it('the build: the relay built at the home claim from carried parts; every jump free while it stands; the same ring and the same 8.2', { timeout: 60_000 }, () => {
    // The parts from the Archive's caches and the market (the caches are optional).
    let s = archived();
    s = suppliedAtMarket(s);
    expect(stageOf(s, GATE_M)).toBe('relay');
    const fuelled = s.cargo[FUEL_CELL]!;
    const bridge = sector(BROKEN).gates.find((g) => g.id === 'gate.broken.nacre-lane')!;
    expect(laneFuel(content, s, bridge)).toBeGreaterThan(0);
    s = go(s, DOCK_NINE);
    expect(s.cargo[FUEL_CELL]!).toBeLessThan(fuelled);
    const home = sector(DOCK_NINE).claimSites[0]!;
    s = flyTo(content, at(s, home.x - 200, home.y), home.x, home.y, home.manageRadius - 25);
    s = must(content, s, { type: 'Transfer', resource: R('relic-core'), units: 3, direction: 'to-colony' });
    s = must(content, s, { type: 'Transfer', resource: R('phase-matrix'), units: 2, direction: 'to-colony' });
    const credits = s.credits;
    s = must(content, s, { type: 'Build', def: RELAY, socket: 4 });
    expect(s.credits).toBe(credits - 12_000);
    expect(travelPerkStands(content, s)).toBe(true);
    s = run(s, 2);
    expect(stageOf(s, GATE_M)).toBe('gate');
    expect(s.flags['relay.rented']).toBeUndefined();
    // Every gate jump is free while the relay stands.
    expect(laneFuel(content, s, bridge)).toBe(0);
    const cells = s.cargo[FUEL_CELL]!;
    s = go(s, BROKEN);
    expect(s.cargo[FUEL_CELL]).toBe(cells);
    const ring = landmark(BROKEN, 'landmark.broken-gate.ring');
    s = flyTo(content, at(s, ring.x - 700, ring.y), ring.x, ring.y, 250);
    s = run(s, 2);
    expect(s.missions.completed).toContain(GATE_M);
    expect(stageOf(s, HEART_M)).toBe('power');
    assertInvariants(content, s);
  });
});

// ---------- 8.2 The Heart Chamber ----------

describe('chapter 8.2, The Heart Chamber', () => {
  it('the hunt: the stabilisers in glyph order wake the Guardian; four vanes, then the core; the Heart stabilised; the record, clue M8 once; 35,000 Cr; 8.3 begins', { timeout: 120_000 }, () => {
    let s = inChamber(gateDone());
    expect(s.sectorId).toBe(HEART);
    expect(stageOf(s, HEART_M)).toBe('power');
    // A glyph read: the console's place in the sequence.
    const sw = consoleAt('south-west');
    s = must(content, { ...s, ship: { ...s.ship, x: sw.x, y: sw.y + 80, vx: 0, vy: 0 } }, { type: 'SelectTarget', target: consoleTarget(HEART_VAULT, 'south-west') });
    s = must(content, s, { type: 'StartDeepScan' });
    const scan: GameEvent[] = [];
    s = run(s, 3 * SECOND, () => HOLD, (_x, e) => e.some((y) => y.type === 'GlyphRevealed'), scan);
    expect(scan).toContainEqual(expect.objectContaining({ type: 'GlyphRevealed', place: 1 }));
    const events: GameEvent[] = [];
    s = powered(s, events);
    expect(events).toContainEqual({ type: 'VaultOpened', vault: HEART_VAULT });
    expect(events).toContainEqual({ type: 'MissionStageCompleted', mission: HEART_M, stage: 'power' });
    expect(s.flags['heart.powered']).toBe(true);
    expect(stageOf(s, HEART_M)).toBe('guardian');
    // The third console wakes it.
    expect(s.encounter.scripted.some((e) => e.id === GUARDIAN)).toBe(true);
    const fight: GameEvent[] = [];
    s = hunt(s, fight);
    if (process.env['CH8_DEBUG']) console.log(JSON.stringify({ limbs: fight.filter((e) => e.type === 'LimbBroken').length, phases: fight.filter((e) => e.type === 'BossPhaseChanged').length, disabled: fight.filter((e) => e.type === 'ShipDisabled').length, withdrew: fight.filter((e) => e.type === 'EncounterWithdrew').length, gens: fight.filter((e) => e.type === 'GeneratorDown').length, bumps: fight.filter((e) => e.type === 'RockBumped').length, hazard: fight.filter((e) => e.type === 'HazardEntered').length, randoms: fight.filter((e) => e.type === 'RandomEncounter').map((e) => JSON.stringify(e)), enemy: s.encounter.enemy && { hull: s.encounter.enemy.hull, phase: s.encounter.enemy.phase, x: Math.round(s.encounter.enemy.x), y: Math.round(s.encounter.enemy.y) }, ship: [Math.round(s.ship.x), Math.round(s.ship.y), s.combat.hull], kinds: [...new Set(fight.map((e) => e.type))] }));
    expect(fight.filter((e) => e.type === 'LimbBroken')).toHaveLength(4);
    expect(fight).toContainEqual(expect.objectContaining({ type: 'EncounterResolved', encounter: GUARDIAN }));
    s = run(s, 2, () => HOLD, () => false, fight);
    expect(fight).toContainEqual({ type: 'MissionStageCompleted', mission: HEART_M, stage: 'guardian' });
    for (const f of ['guardian.hunted', 'guardian.over']) expect(s.flags[f], f).toBe(true);
    expect(s.flags['guardian.calmed']).toBeUndefined();
    // PIP's line: the same on both routes.
    const guardianNews = told(s, fight).filter((n) => n.text === plainText(GUARDIAN_NEWS.text));
    expect(guardianNews).toHaveLength(1);
    // The stabilise phase: first two matrices aboard (they are not), then the core.
    expect(stageOf(s, HEART_M)).toBe('supply');
    // Prism's words follow the route.
    expect(openingNode(content.dialogues.get('dialogue.prism-under-rain.heart')!, s)).toBe('hunted');
    // Stabilise with two matrices: the reveal point.
    const credits = s.credits;
    const done: GameEvent[] = [];
    s = stabilised(go(caches(s), HEART), done);
    expect(done).toContainEqual({ type: 'MissionCompleted', mission: HEART_M });
    expect(s.flags['heart.provenance']).toBe(true);
    expect(s.flags['heart.recovery-plan']).toBe(true);
    expect(s.cargo[R('phase-matrix')] ?? 0).toBe(0);
    expect(s.credits).toBe(credits + 35_000);
    expect(s.comms).toEqual(expect.arrayContaining(['dialogue.archivist.heart-record', 'dialogue.pip.chapter-eight-two']));
    expect(stageOf(s, FUTURE_M)).toBe('council');
    // The record closes: clue M8, once (not on a second reading).
    const heard: GameEvent[] = [];
    let after = readComms(s, { 'dialogue.archivist.heart-record': ['listen', 'listen', 'listen', 'listen', 'listen', 'earth', 'ok'] }, heard);
    const clue = new EventNews(content);
    clue.read(s, [], false);
    const m8 = clue.read(after, heard, false).filter((n) => n.text === plainText(HEART_CLUE.text));
    expect(m8).toHaveLength(1);
    expect(m8[0]).toMatchObject({ pip: true, category: 'discovery', short: HEART_CLUE.short });
    // Archivist-7 now waits at the Heart for the decision.
    after = run(after, 2);
    expect(visibleContacts(sector(after.sectorId), after).map((c) => c.id)).toContain('contact.archivist-7-heart');
    assertInvariants(content, after);
  });

  it('the calm: the emitters silenced, the nodules read, never a shot at it; the same flags but the route, the same stabilise and 8.3', { timeout: 120_000 }, () => {
    let s = inChamber(gateDone(chapterSevenDone(CALM_FIT)));
    s = powered(s);
    const fight: GameEvent[] = [];
    s = soothe(s, fight);
    expect(fight).toContainEqual(expect.objectContaining({ type: 'EncounterResolved', encounter: GUARDIAN, outcome: 'pacified' }));
    expect(fight.filter((e) => e.type === 'LimbBroken')).toHaveLength(0);
    s = run(s, 2, () => HOLD, () => false, fight);
    for (const f of ['guardian.calmed', 'guardian.over']) expect(s.flags[f], f).toBe(true);
    expect(s.flags['guardian.hunted']).toBeUndefined();
    expect(told(s, fight).filter((n) => n.text === plainText(GUARDIAN_NEWS.text))).toHaveLength(1);
    expect(openingNode(content.dialogues.get('dialogue.prism-under-rain.heart')!, s)).toBe('calmed');
    const done: GameEvent[] = [];
    s = stabilised(go(caches(s), HEART), done);
    expect(s.missions.completed).toContain(HEART_M);
    expect(stageOf(s, FUTURE_M)).toBe('council');
  });

  it('a defeat at each phase tows the ship to Gatewatch; the mission, the lit consoles and the Guardian\'s phase stand where they were', { timeout: 120_000 }, () => {
    let s = inChamber(gateDone());
    // Phase 1: one console lit; a wrong console's surge jolts but never disables (it leaves a sliver of hull).
    s = route(s, vaultDef.sequence[0]!).state;
    const r = route(sliver(s), vaultDef.sequence[2]!);
    expect(r.events).toContainEqual(expect.objectContaining({ type: 'VaultSurge', vault: HEART_VAULT }));
    expect(r.state.combat.hull).toBeGreaterThan(0);
    // The sentries do: on a sliver of hull beside one, the ship goes down and is towed.
    const sentry = vaultDef.sentries[0]!;
    const surge: GameEvent[] = [...r.events];
    s = run(at(sliver(r.state), sentry.x + 160, sentry.y), MINUTE, () => HOLD, (_x, e) => e.some((y) => y.type === 'ShipDisabled'), surge);
    expect(surge).toContainEqual(expect.objectContaining({ type: 'ShipDisabled', station: GATEWATCH }));
    expect(s.sectorId).toBe(BROKEN);
    expect(s.dockedAt).toBe(GATEWATCH);
    expect(stageOf(s, HEART_M)).toBe('power');
    // The surge resets the lit row (that is the surge, not the tow); the stage stands and the vault stays armed.
    expect(vaultOf(s, HEART_VAULT)!.status).toBe('armed');
    // Back in: power it, wake the Guardian.
    s = powered(through(s, 'gate.broken.heart'));
    expect(stageOf(s, HEART_M)).toBe('guardian');
    // Phase 2: break two vanes, then go down to its next shot.
    const fight: GameEvent[] = [];
    s = hunt(s, fight, 3 * MINUTE);
    const broken = fight.filter((e) => e.type === 'LimbBroken').length;
    const phase = s.encounter.enemy?.phase ?? null;
    const towed: GameEvent[] = [];
    s = run(sliver(s), 2 * MINUTE, (x) => (x.encounter.enemy ? toward(x, x.encounter.enemy.x, x.encounter.enemy.y) : HOLD), (_x, e) => e.some((y) => y.type === 'ShipDisabled'), towed);
    expect(towed).toContainEqual(expect.objectContaining({ type: 'ShipDisabled', station: GATEWATCH }));
    expect(stageOf(s, HEART_M)).toBe('guardian');
    expect(s.encounter.scripted.some((e) => e.id === GUARDIAN)).toBe(true);
    // A save at the tow round-trips and plays on.
    const back = decodeSave(encodeSave(s, 9, 1_800_000_000_000), content);
    if (!back.ok) throw new Error(back.detail);
    expect(back.value.state).toEqual(s);
    // Back in: the Guardian waits at its post from its checkpoint, its broken vanes still broken.
    s = through(back.value.state, 'gate.broken.heart');
    s = run(s, 60 * SECOND, (x) => toward(x, 0, 0), (x) => x.encounter.enemy !== null);
    const guardian = s.encounter.enemy as EnemyState;
    expect(guardian).not.toBeNull();
    if (phase !== null) expect(guardian.phase).toBeGreaterThanOrEqual(phase);
    void broken;
    // Finish it. Phase 3 waits for two matrices: Gatewatch's went into the rent and its market does not restock, so
    // the Archive's caches give them.
    s = hunt(s, fight);
    s = run(s, 2);
    expect(stageOf(s, HEART_M)).toBe('supply');
    expect(s.markets[GATEWATCH]!.stock[R('phase-matrix')] ?? 0).toBe(0);
    s = caches(s);
    expect(s.cargo[R('phase-matrix')]).toBe(2);
    expect(stageOf(s, HEART_M)).toBe('stabilize');
    // Phase 3: a sliver of hull in the core's heat, short of the core itself: towed, matrices kept, the stage waits.
    s = go(s, HEART);
    const heat: GameEvent[] = [];
    s = run(at(sliver(s), 210, 0), MINUTE, () => HOLD, (_x, e) => e.some((y) => y.type === 'ShipDisabled'), heat);
    expect(heat).toContainEqual(expect.objectContaining({ type: 'ShipDisabled', station: GATEWATCH }));
    expect(stageOf(s, HEART_M)).toBe('stabilize');
    expect(s.cargo[R('phase-matrix')]).toBe(2);
    s = go(s, HEART);
    const done: GameEvent[] = [];
    s = stabilised(s, done);
    expect(s.missions.completed).toContain(HEART_M);
  });
});

// ---------- 8.3's opening and the content ----------

describe('chapter 8 content', () => {
  it('three primary missions after chapter 7, each started by the one before, at the plan\'s reward values', () => {
    const ms = [GATE_M, HEART_M, FUTURE_M].map((id) => content.missions.get(id)!);
    for (const m of ms) {
      expect(m.chapter).toBe(8);
      expect(m.primary).toBe(true);
    }
    expect(ms[1]!.requires.missions).toEqual([GATE_M]);
    expect(ms[2]!.requires.missions).toEqual([HEART_M]);
    const credits = (id: string) => content.missions.get(id)!.rewards.flatMap((e) => (e.type === 'credits' ? [e.amount] : []));
    expect(credits(GATE_M)).toEqual([25_000]);
    expect(credits(HEART_M)).toEqual([35_000]);
    expect(credits(FUTURE_M)).toEqual([20_000]);
    // Every ending's reward is the same: both capital plans and the endgame charter.
    const final = content.missions.get(FUTURE_M)!.rewards;
    expect(final).toEqual(expect.arrayContaining([{ type: 'blueprint', plan: 'plan.hull.union.worldbreaker' }, { type: 'blueprint', plan: 'plan.hull.meridian.meridian-one' }, { type: 'flag', key: 'charter.endgame' }]));
    // The three last missions together fill the plan's minutes.
    expect(ms.map((m) => m.minutes)).toEqual([[35, 55], [30, 50], [10, 20]]);
  });

  it('the Heart arcs: three bands a third of a turn apart, warned 3 s ahead, lanes wide enough, quiet once the Heart is sealed', () => {
    const arcs = [...content.bands.values()].filter((b) => b.sector === HEART);
    expect(arcs.map((b) => b.id)).toEqual(['band.terminus.heart-arcs', 'band.terminus.heart-arcs-b', 'band.terminus.heart-arcs-c']);
    for (const b of arcs) {
      expect(b.kind).toBe('arc');
      expect(b.warnSeconds).toBe(3);
      expect(b.quietWith).toBe('ending.seal');
    }
    expect(new Set(arcs.map((b) => Math.round(b.heading * 100))).size).toBe(3);
    expect(new Set(arcs.map((b) => b.offsetSeconds)).size).toBe(3);
  });

  it('Gatewatch hails and takes contracts; Terminus wakes old machines; a licensed Reach adds checkpoints', () => {
    const gatewatch = sector(BROKEN).stations[0]!;
    expect(gatewatch.contracts?.templates).toEqual(expect.arrayContaining(['contract.template.gatewatch-relic', 'contract.template.gatewatch-research']));
    const machine = content.randomEncounters.encounters.get('encounter.random.terminus-machine')!;
    expect(machine.kind).toBe('machine');
    const checkpoint = content.randomEncounters.encounters.get('encounter.random.coalition-checkpoint')!;
    expect(checkpoint.kind).toBe('checkpoint');
    expect(checkpoint.requires).toBe('ending.license');
    expect(content.buildings.get(RELAY)!.travelPerk).toBe(true);
  });

  it('Terminus ambience: Gatewatch talks, the ring and the Archive are quiet; the epilogue waits for the Heart\'s record', () => {
    const entries = [...content.ambience.entries.values()];
    const at = (loc: string, kind: string) => entries.filter((e) => e.location === loc && e.kind === kind);
    expect(at(GATEWATCH, 'notice')).toHaveLength(4);
    expect(at(GATEWATCH, 'overheard')).toHaveLength(6);
    expect(at(BROKEN, 'radio')).toHaveLength(5);
    expect(at(ARCHIVE, 'radio')).toHaveLength(1);
    expect(at(HEART, 'radio')).toHaveLength(0);
    for (const e of entries.filter((x) => /^ambience\.(gatewatch|broken-gate|archive)\./.test(x.id))) {
      expect(e.gate.minChapter, e.id).toBe(8);
      expect(e.spoiler, e.id).toBe('public');
    }
    // The epilogue: twelve lines across the Reach, every one gated on the reveal point; the ending's own lines on its flag.
    const epilogue = entries.filter((e) => e.id.startsWith('ambience.epilogue.'));
    expect(epilogue).toHaveLength(12);
    for (const e of epilogue) expect(e.gate.flags, e.id).toContain('heart.provenance');
    for (const ending of ['open', 'license', 'seal']) expect(epilogue.filter((e) => e.gate.flags.includes(`ending.${ending}`)).length, ending).toBeGreaterThanOrEqual(3);
    // One line names Earth: a specialist tier, revealed by the Heart's record.
    const earth = epilogue.filter((e) => /\bEarth\b/.test(e.lines.map((l) => l.text).join(' ')));
    expect(earth.map((e) => [e.id, e.spoiler])).toEqual([['ambience.epilogue.open-reading', 'specialist']]);
    // Five chapter 7 lines held by T6a for chapter 8's flags: each waits on its ending, or on the Heart's record.
    const HELD = ['licensed-lanes', 'public-reading', 'sealed', 'radio.coalition-desk', 'summary'];
    expect(entries.filter((e) => HELD.some((h) => e.id.endsWith(`.${h}`)) && /^ambience\.(charter-ring|den)\./.test(e.id)).map((e) => [e.id, e.gate.flags])).toEqual([
      ['ambience.charter-ring.notice.licensed-lanes', ['ending.license']],
      ['ambience.charter-ring.notice.public-reading', ['ending.open']],
      ['ambience.charter-ring.sealed', ['ending.seal']],
      ['ambience.charter-ring.radio.coalition-desk', ['ending.license']],
      ['ambience.den.summary', ['heart.provenance']],
    ]);
    // Each place its own sounds; the ring and the Archive paced quiet.
    for (const sec of [BROKEN, ARCHIVE, HEART]) expect(content.ambience.sounds.get(sec)?.cues.length, sec).toBeGreaterThanOrEqual(2);
    expect(content.ambience.radioQuiet.get(BROKEN)).toBe(3);
    expect(content.ambience.radioQuiet.get(ARCHIVE)).toBe(4);
  });

  it('applyEffects stays the only path: 8.1 cannot start without chapter 6 done', () => {
    const s = applyEffects(content, chapterSevenDone(), [], []);
    const notDone = steps(content, { ...s, missions: { ...s.missions, completed: s.missions.completed.filter((m) => m !== 'mission.ch6.silent-vault') } }, HOLD, 2);
    expect(notDone.missions.active[GATE_M]).toBeUndefined();
  });
});
