import { describe, expect, it } from 'vitest';
import { EventNews, NACRE_CLUE } from '../../src/application/event-news.ts';
import { missionMarkers } from '../../src/application/navigation.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { chapter6Toast, consoleTargetView, creatureEndToast, nacreMarks } from '../../src/application/chapter6-views.ts';
import { selectHud, selectJournal, selectTransmissionLog } from '../../src/application/selectors.ts';
import { plainText } from '../../src/application/text-layout.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { enemyIntent } from '../../src/domain/combat.ts';
import { applyCommand, FUEL_CELL } from '../../src/domain/commands.ts';
import type { DialogueDef } from '../../src/domain/content-types.ts';
import { enemyWeapon, LEASH_MARGIN } from '../../src/domain/encounters.ts';
import { catalogueCount } from '../../src/domain/fauna.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { applyEffects, campaignChapter, openingNode } from '../../src/domain/missions.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { guardingLimb, nodulesHere } from '../../src/domain/parts.ts';
import { FOCUS_RANGE } from '../../src/domain/scanner.ts';
import { buildQuote } from '../../src/domain/shipyard.ts';
import type { EnemyState, GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { consoleTarget, sealedDoors, vaultOf } from '../../src/domain/vaults.ts';
import { enterSector, gateRoute, presentLandmarks, visibleContacts } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, cmd, flyTo, must, openWorld, steps } from './helpers.ts';

/**
 * Chapter 6, "Things in the Dark" (masterplan v1.0 §10; v1.1 §10 "Nacre introduces sentient species vs non-sentient
 * creatures"), end to end through real commands and fixed ticks: 6.1 Distress at Farwatch (Dr. Quill's call on the
 * lane 5.3 opened, three kinds of creature read by focused scans without rousing them, probe FW-7 salvaged past the
 * reef and handed over at the Lab), 6.2 The Glassmother (the Accord and Tuesday, then the Cradle: her limbs and core
 * hunted, or her nodules read and her beacons silenced; both close the mission with the same campaign access) and 6.3
 * Silent Vault (Prism-Under-Rain, the consoles' glyphs read, a wrong console's surge and a retry, sentries outlasted or
 * silenced, the open Heart, Farwatch's research clearance; Red Meridian and capital projects as flags for chapter 7).
 * Long hauls inside a sector put the ship at rest at the far point (as chapter5.test.ts does); every fight, scan and
 * approach near a creature is flown for real. Raiders are held off (`calm`): their own tests cover them.
 */

const content = bundledContent();
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const SECOND = 30;
const MINUTE = 60 * SECOND;
const DISTRESS = 'mission.ch6.farwatch-distress';
const GLASS = 'mission.ch6.glassmother';
const VAULT = 'mission.ch6.silent-vault';
const ROCK = 'mission.ch5.rock-to-ship';
const CH1_5 = [
  'mission.ch1.broken-contract', 'mission.ch1.empty-rock', 'mission.ch1.hollow-17', 'mission.ch2.more-hands', 'mission.ch2.ember-run', 'mission.ch2.second-seat',
  'mission.ch3.freeport-passage', 'mission.ch3.no-captain', 'mission.ch3.broken-armada', 'mission.ch4.ore-crown-dispute', 'mission.ch4.supply-line', 'mission.ch4.crownbreaker',
  'mission.ch5.tail-of-the-giant', 'mission.ch5.thousand-tons', ROCK,
];
const APPROACH = 'sector.pale.comet-approach';
const FARWATCH = 'sector.nacre.farwatch';
const NURSERY = 'sector.nacre.nursery';
const VAULT_SECTOR = 'sector.nacre.silent-vault';
const DOCK_NINE = 'sector.anchor.dock-nine';
const HOME_SITE = 'site.anchor.first-claim';
const YARD = 'building.industry.shipyard';
const ENC = 'encounter.glassmother';
const SILENT = 'vault.nacre.silent';
const PROBE = 'landmark.farwatch-probe';
const SLED = 'landmark.sample-sled';
const SHARD = 'enemy.fauna.shardling';
const RAY = 'enemy.fauna.spore-ray';
const CRAWLER = 'enemy.fauna.armored-crawler';
const R = (id: string): string => `resource.${id}`;

const sector = (id: string) => content.sectors.get(id)!;
const contactIn = (sec: string, id: string) => sector(sec).contacts.find((c) => c.id === id)!;
const landmark = (sec: string, id: string) => sector(sec).landmarks.find((l) => l.id === id)!;
const nest = (id: string) => content.fauna.nests.get(id)!;
const quill = contactIn(FARWATCH, 'contact.lian-quill');
const ink = contactIn(NURSERY, 'contact.ink-in-a-cup');
const tuesday = contactIn(NURSERY, 'contact.tuesday');
const prism = contactIn(VAULT_SECTOR, 'contact.prism-under-rain');
const lab = sector(FARWATCH).stations[0]!;
const SHOAL = nest('nest.nacre.farwatch-shoal');
const REEF = nest('nest.nacre.farwatch-reef');
const GRAZING = nest('nest.nacre.nursery-grazing');
const vaultDef = content.vaults.get(SILENT)!;
const consoleAt = (id: string) => vaultDef.consoles.find((c) => c.id === id)!;

// ---------- Helpers (as chapter5.test.ts) ----------

const calm = (s: GameState): GameState => ({ ...s, encounter: { ...s.encounter, nextSpawnTick: null } });
/** Put the ship at rest at a point (a long haul inside one sector), then let one tick see it there. */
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
/** Run ticks (raiders held off), collecting events, until `until` holds. */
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
/**
 * Straight at a point, but a pilot wedged on a rock for a second side-steps for half a second, the way a player
 * nudges the stick. The doubled sectors (M6-WORLD-SCALE) put four times the rocks in a rich field twice as wide, so a
 * straight line through one now meets a rock it used to miss.
 */
function rashly(x: number, y: number): (s: GameState) => FlightInput {
  let stuck = 0;
  let side = 0;
  return (s) => {
    const go = toward(s, x, y);
    if (side > 0) {
      side--;
      return { thrust: { x: -go.thrust.y * 0.9 - go.thrust.x * 0.3, y: go.thrust.x * 0.9 - go.thrust.y * 0.3 }, brake: false };
    }
    stuck = Math.hypot(s.ship.vx, s.ship.vy) < 6 ? stuck + 1 : 0;
    if (stuck > SECOND) {
      stuck = 0;
      side = SECOND / 2;
    }
    return go;
  };
}
const inNest = (s: GameState, nestId: string): EnemyState[] => s.encounter.wing.filter((e) => e.group === `nest:${nestId}`);
const roused = (events: readonly GameEvent[]): GameEvent[] => events.filter((e) => e.type === 'FaunaRoused');
const hits = (events: readonly GameEvent[]): GameEvent[] => events.filter((e) => e.type === 'ShipHit');
/** Apply a command, returning its events too. */
function act(s: GameState, body: Parameters<typeof cmd>[0]): { state: GameState; events: readonly GameEvent[] } {
  const r = applyCommand(content, s, cmd(body));
  if (!r.ok) throw new Error(`${body.type}: ${r.code} ${r.detail}`);
  return { state: r.value.state, events: r.value.events };
}

/**
 * The chapter 6 fit: a Jackal with autocannon and railgun, thermal sink, shield booster and armour tile; its ion cannon
 * in storage (M6-HARDPOINTS-01: the Jackal has two gun mounts; the ion goes on its extra spot once a shipyard sells
 * it, M6-HARDPOINTS-02, which saves cannot record yet).
 */
const FIT = { 'weapon-1': 'module.weapon.autocannon-mk1', 'weapon-2': 'module.weapon.railgun-mk1', 'utility-1': 'module.defence.thermal-sink', 'utility-2': 'module.defence.shield-booster', 'utility-3': 'module.defence.armour-tile' };
const STORED = ['module.weapon.ion-cannon-mk1'];

/**
 * A pilot who has just closed chapter 5: chapters 1-5 complete (every flag and blueprint their rewards set), the home
 * claim at Dock Nine with a refinery, two solar arrays, two depots and a shipyard, flying the chapter 6 Jackal out of
 * the Procession roadstead in Comet Approach, beside the Nacre lane, with three cells aboard.
 */
function chapterFiveDone(credits = 20_000): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  const home = sector(DOCK_NINE).claimSites[0]!;
  s = flyTo(content, s, home.x, home.y, home.manageRadius - 25);
  s = must(content, s, { type: 'Claim', site: HOME_SITE });
  const rewarded = Object.fromEntries(CH1_5.flatMap((m) => content.missions.get(m)!.rewards.flatMap((e) => (e.type === 'flag' ? [[e.key, true] as const] : e.type === 'blueprint' ? [[`blueprint.${e.plan}`, true] as const] : []))));
  s = { ...s, credits: 60_000, flags: { ...s.flags, ...rewarded, 'licence.smelter': true, 'licence.assembler': true } };
  s = applyEffects(content, s, [{ type: 'grantBuilding', building: YARD, site: HOME_SITE }], []);
  for (const [def, socket] of [['building.industry.refinery', 0], ['building.power.solar-array', 1], ['building.power.solar-array', 2], ['building.storage.depot', 3], ['building.storage.depot', 4], [YARD, 5]] as const) s = must(content, s, { type: 'Build', def, socket });
  const modules: Record<string, string> = {};
  const fit: Record<string, string> = {};
  Object.entries(FIT).forEach(([slot, m], i) => {
    modules[`module-instance.${300 + i}`] = m;
    fit[slot] = `module-instance.${300 + i}`;
  });
  STORED.forEach((m, i) => (modules[`module-instance.${350 + i}`] = m));
  s = { ...s, credits, hullId: 'hull.ragline.jackal', shipName: 'Jackal', modules, fit, fitVersion: s.fitVersion + 1, claimSlots: 2, reputation: {}, missions: { active: {}, completed: CH1_5, pinned: null } };
  const lane = sector(APPROACH).gates.find((g) => g.id === 'gate.approach.nacre-lane')!;
  s = enterSector(content, { ...s, cargo: { [FUEL_CELL]: 3 } }, APPROACH, lane.x - 120, lane.y, Math.PI / 2, []);
  const stats = shipStats(content, s);
  s = { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
  return steps(content, calm(s), HOLD, 1);
}

/** A focused scan of the creature of kind `def` in `nestId` nearest to `from`, from a standpoint on the line from the nest through it. */
function scanFrom(s0: GameState, nestId: string, def: string, standoff: number, events: GameEvent[]): GameState {
  const n = nest(nestId);
  let s = s0;
  const creature = [...inNest(s, nestId)].filter((e) => e.def === def).sort((a, b) => Math.hypot(a.x - s.ship.x, a.y - s.ship.y) - Math.hypot(b.x - s.ship.x, b.y - s.ship.y))[0]!;
  const ux = (creature.x - n.x) / (Math.hypot(creature.x - n.x, creature.y - n.y) || 1);
  const uy = (creature.y - n.y) / (Math.hypot(creature.x - n.x, creature.y - n.y) || 1);
  // Round the nest at a safe distance (a careful pilot's arc, put at rest), then fly in (for real) to the standpoint:
  // `standoff` from the nest's heart, on the creature's side.
  s = at(s, n.x + ux * (standoff + 120), n.y + uy * (standoff + 120));
  s = run(s,40 * SECOND, (x) => (Math.hypot(n.x + ux * standoff - x.ship.x, n.y + uy * standoff - x.ship.y) > 25 ? toward(x, n.x + ux * standoff, n.y + uy * standoff) : HOLD), (x) => Math.hypot(n.x + ux * standoff - x.ship.x, n.y + uy * standoff - x.ship.y) <= 25, events);
  s = run(s, SECOND, () => HOLD, () => false, events);
  const target = s.encounter.wing.find((e) => e.id === creature.id)!;
  expect(Math.hypot(target.x - s.ship.x, target.y - s.ship.y)).toBeLessThanOrEqual(FOCUS_RANGE);
  s = must(content, s, { type: 'SelectTarget', target: creature.id });
  s = must(content, s, { type: 'StartDeepScan' });
  const scan: GameEvent[] = [];
  s = run(s, 3 * SECOND, () => HOLD, (_x, e) => e.some((y) => y.type === 'OrganismScanned'), scan);
  events.push(...scan);
  if (!scan.some((e) => e.type === 'OrganismScanned')) throw new Error(`no scan of ${def}: ${JSON.stringify(scan.slice(0, 8))}`);
  return s;
}

/** 6.1 started: the call read, Farwatch reached by the lane, Dr. Quill heard (the careful way). */
function briefed(base = chapterFiveDone()): GameState {
  let s = readComms(base);
  s = through(s, 'gate.approach.nacre-lane');
  return talk(s, quill, ['creatures', 'probe', 'careful', 'ok']);
}

/** 6.1's survey the careful way: three kinds read from outside the reef's guard, the probe fetched round the reef and handed over. */
function surveyed(base = briefed(), events: GameEvent[] = [], sled = true): GameState {
  let s = at(base, SHOAL.x - 700, SHOAL.y);
  s = scanFrom(s, SHOAL.id, SHARD, 380, events);
  s = at(s, REEF.x - 600, REEF.y - 600);
  s = run(s, 2, () => HOLD, () => false, events);
  s = scanFrom(s, REEF.id, RAY, 670, events);
  s = scanFrom(s, REEF.id, CRAWLER, 670, events);
  // The probe, round the reef from the east.
  const probe = landmark(FARWATCH, PROBE);
  s = at(s, probe.x + 250, probe.y + 150);
  s = flyTo(content, s, probe.x, probe.y, 45);
  s = must(content, s, { type: 'Salvage', landmark: PROBE });
  if (sled) {
    const l = landmark(FARWATCH, SLED);
    s = flyTo(content, at(s, l.x - 200, l.y + 100), l.x, l.y, 45);
    s = must(content, s, { type: 'Salvage', landmark: SLED });
  }
  const st = lab;
  s = flyTo(content, at(s, st.x, st.y + st.collisionRadius + 120), st.x, st.y, st.dockRadius - 40);
  const started = act(s, { type: 'Dock', station: st.id });
  const docked = act(started.state, { type: 'SkipDocking' });
  events.push(...started.events, ...docked.events);
  return docked.state;
}

/** 6.1 complete: the readings and the probe's recording given to Dr. Quill. */
function distressDone(base = chapterFiveDone()): GameState {
  let s = surveyed(briefed(base));
  s = talk(s, quill, ['play', 'what', 'bye']);
  expect(s.missions.completed).toContain(DISTRESS);
  return s;
}

/** 6.2 under way: its calls read, the Nursery reached, Ink-in-a-Cup heard (and Tuesday, if asked). */
function accordDone(base = distressDone(), withTuesday = true): GameState {
  let s = readComms(base, { 'dialogue.quill.glass-call': ['want', 'ok'] });
  s = go(s, NURSERY);
  s = talk(s, ink, ['mother', 'ways', 'decide']);
  if (withTuesday) s = talk(s, tuesday, ['case', 'licked', 'cook', 'bye']);
  return s;
}

/**
 * The hunt (as tools/balance/ttk.ts bossFight, on the real post): guns on the limb guarding the core (then the core),
 * breaking away from the lunge's ram and heavy pulses; below 30% hull it breaks off past the leash and is repaired in
 * full as a dock would (the Nursery has none; the retreat counts).
 */
function hunt(start: GameState, events: GameEvent[], maxTicks = 20 * MINUTE): { state: GameState; ticks: number; retreats: number } {
  let s = start;
  const post = s.encounter.scripted.find((e) => e.id === ENC)!;
  let retreats = 0;
  let retreating = false;
  let t = 0;
  for (; t < maxTicks; t++) {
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
        retreats++;
        continue;
      }
      const def = content.enemies.get(boss.def)!;
      if (s.target !== boss.id) s = must(content, s, { type: 'SelectTarget', target: boss.id });
      if (!s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: true });
      const limb = guardingLimb(s, boss.id);
      const bx = boss.x - s.ship.x;
      const by = boss.y - s.ship.y;
      const bd = Math.hypot(bx, by) || 1;
      const aim = limb ?? boss;
      const tx = aim.x - s.ship.x;
      const ty = aim.y - s.ship.y;
      const td = Math.hypot(tx, ty) || 1;
      const intent = enemyIntent(boss, def, s.tick);
      const phase = def.boss?.phases[boss.phase];
      const gun = enemyWeapon(def, boss);
      if (phase?.ram && (intent === 'charging' || intent === 'firing') && bd < gun.range + 120) input = { thrust: { x: Math.cos(boss.heading) * 0.9 - (bx / bd) * 0.3, y: Math.sin(boss.heading) * 0.9 - (by / bd) * 0.3 }, brake: false };
      else if (gun.dps >= 20 && !phase?.ram && (intent === 'charging' || intent === 'firing') && bd < gun.range + 25) input = { thrust: { x: -bx / bd, y: -by / bd }, brake: false };
      else if (td > stats.weaponMinRange - 12) input = { thrust: { x: tx / td, y: ty / td }, brake: false };
    } else if (s.encounter.scripted.some((e) => e.id === ENC)) input = toward(s, post.x, post.y);
    else break;
    const out = stepWorld(content, calm(s), input);
    s = out.state;
    events.push(...out.events);
    if (out.events.some((e) => e.type === 'EncounterResolved')) break;
    if (out.events.some((e) => e.type === 'ShipDisabled')) throw new Error('disabled by the Glassmother');
  }
  return { state: s, ticks: t + 1, retreats };
}

/**
 * The calm route (as tools/balance/ttk.ts pacifyFight, on the real post): never a shot at her. Each beacon knocked
 * out with the guns, then each nodule read with a focused scan from close by (it holds between chimes), breaking away
 * from heavy telegraphs; below 30% hull it retreats past the leash and is repaired in full.
 */
function soothe(start: GameState, events: GameEvent[], maxTicks = 20 * MINUTE): { state: GameState; ticks: number; retreats: number } {
  let s = start;
  const post = s.encounter.scripted.find((e) => e.id === ENC)!;
  let retreats = 0;
  let retreating = false;
  let t = 0;
  for (; t < maxTicks; t++) {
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
        retreats++;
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
        const d = Math.hypot(beacon.x - s.ship.x, beacon.y - s.ship.y);
        if (d > stats.weaponMinRange - 12) input = toward(s, beacon.x, beacon.y);
      } else if (nodule) {
        if (s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: false });
        if (s.target !== nodule.id) s = must(content, s, { type: 'SelectTarget', target: nodule.id });
        if (s.scanner.deep === null && applyCommand(content, s, cmd({ type: 'StartDeepScan' })).ok) s = must(content, s, { type: 'StartDeepScan' });
        if (Math.hypot(nodule.x - s.ship.x, nodule.y - s.ship.y) > 300) input = toward(s, nodule.x, nodule.y);
      }
      if (phase?.ram && (intent === 'charging' || intent === 'firing') && bd < gun.range + 120) input = { thrust: { x: Math.cos(boss.heading) * 0.9 - (bx / bd) * 0.3, y: Math.sin(boss.heading) * 0.9 - (by / bd) * 0.3 }, brake: false };
      else if (gun.dps >= 20 && !phase?.ram && (intent === 'charging' || intent === 'firing') && bd < gun.range + 25) input = { thrust: { x: -bx / bd, y: -by / bd }, brake: false };
    } else if (s.encounter.scripted.some((e) => e.id === ENC)) input = toward(s, post.x, post.y);
    else break;
    const out = stepWorld(content, calm(s), input);
    s = out.state;
    events.push(...out.events);
    if (out.events.some((e) => e.type === 'EncounterResolved')) break;
    if (out.events.some((e) => e.type === 'ShipDisabled')) throw new Error('disabled while calming the Glassmother');
  }
  return { state: s, ticks: t + 1, retreats };
}

/**
 * Clue M6 (M7-WORLD-08): one part of it, as the game tells it from these events: once, a PIP line or Quill's, in the
 * saved log's discovery category, after the batch's own news.
 */
function expectNacreClue(s: GameState, events: readonly GameEvent[], part: 'glass' | 'quill'): void {
  const p = NACRE_CLUE[part];
  const text = part === 'quill' ? plainText(`${NACRE_CLUE.quill.speaker}: “${NACRE_CLUE.quill.text}”`) : plainText(p.text);
  const told = new EventNews(content).read(s, events, false);
  const clue = told.filter((n) => n.text === text);
  expect(clue).toHaveLength(1);
  expect(clue[0]).toMatchObject({ toast: true, category: 'discovery', delayMs: p.delayMs, short: p.short });
  expect(clue[0]!.pip === true).toBe(part !== 'quill');
  expect(told.at(-1)).toBe(clue[0]);
}

const TIMES: Record<string, number> = {};
const credited = (events: readonly GameEvent[]): number => events.reduce((n, e) => n + (e.type === 'SpoilsTaken' ? e.credits : 0), 0);

// ---------- 6.1 Distress at Farwatch ----------

describe('chapter 6.1, Distress at Farwatch', () => {
  it('Quill calls on the lane 5.3 opened; she is met in person; three kinds read without rousing one; FW-7 salvaged and handed over; 12,000 Cr, 4 adaptive plates and the lab plan once', () => {
    let s = chapterFiveDone();
    expect(campaignChapter(content, s)).toBe(6);
    expect(s.missions.active[DISTRESS]).toBeDefined();
    expect(s.missions.pinned).toBe(DISTRESS);
    expect(s.comms).toEqual(['dialogue.quill.distress-call']);
    expect(s.flags['nacre.quill']).toBe(true);
    expect(visibleContacts(sector(FARWATCH), s).map((c) => c.id)).toEqual(['contact.lian-quill']);
    expect(visibleContacts(sector(NURSERY), s)).toEqual([]);
    expect(selectHud(content, s).objective).toBe('Distress at Farwatch: Hear Dr. Lian Quill at Farwatch Lab, in Nacre');
    s = readComms(s, { 'dialogue.quill.distress-call': ['why', 'go'] });
    // Out of the lane into Farwatch: nothing wild comes for a ship at the arrival or at the Lab, even running hot.
    const arrival: GameEvent[] = [];
    s = through(s, 'gate.approach.nacre-lane');
    expect(s.sectorId).toBe(FARWATCH);
    expect(missionMarkers(content, s)).toContainEqual(expect.objectContaining({ x: quill.x, y: quill.y }));
    run({ ...s, systems: { ...s.systems, heat: 60_000 } }, 30 * SECOND, () => HOLD, () => false, arrival);
    const atLab: GameEvent[] = [];
    const parked = run({ ...at(s, lab.x + 120, lab.y + 160), systems: { ...s.systems, heat: 60_000 } }, 30 * SECOND, () => HOLD, () => false, atLab);
    for (const e of [arrival, atLab]) expect([roused(e), hits(e)]).toEqual([[], []]);
    expect(parked.encounter.wing.filter((e) => e.group?.startsWith('nest:'))).toEqual([]);

    // Dr. Quill: the creatures, the job, the careful way. The Choir's Maw readings come with her.
    s = talk(s, quill, ['creatures']);
    expect(s.dialogue!.node).toBe('creatures');
    s = say(say(s, 'probe'), 'careful');
    expect(s.flags['farwatch.briefed']).toBe(true);
    expect(s.flags['codex.comet-maw']).toBe(true);
    s = say(s, 'ok');
    expect(s.missions.active[DISTRESS]!.stage).toBe(1);
    expect(selectHud(content, s).objective).toBe("Distress at Farwatch: SCAN three kinds of creature: shardlings, spore rays and armoured crawlers (0/3)");
    expect(openingNode(content.dialogues.get('dialogue.quill.farwatch-lab')!, s)).toBe('survey-wait');

    // Three kinds, read the careful way: a cool hull at the shoal; the reef from outside its rays' guard.
    const events: GameEvent[] = [];
    s = surveyed(s, events);
    expect(events.filter((e) => e.type === 'OrganismScanned').map((e) => e.type === 'OrganismScanned' && e.def)).toEqual([SHARD, RAY, CRAWLER]);
    expect(roused(events)).toEqual([]);
    expect(hits(events)).toEqual([]);
    expect(catalogueCount(content, s)).toBe(4);
    for (const id of ['codex.shardling', 'codex.spore-ray', 'codex.armored-crawler']) expect(s.flags[id], id).toBe(true);
    // The probe came aboard as quest cargo and was handed over on docking; the sled's cold boxes too.
    expect(events).toContainEqual({ type: 'Rescued', landmark: PROBE, station: lab.id, item: R('farwatch-probe') });
    expect(s.cargo[R('farwatch-probe')] ?? 0).toBe(0);
    expect(s.flags[`rescued.${PROBE}`]).toBe(true);
    expect(s.missions.active[DISTRESS]!.stage).toBe(2);
    expect(s.missions.active[DISTRESS]!.missed).toEqual([]);
    expect(s.flags['farwatch.surveyed']).toBe(true);
    expect(selectHud(content, s).objective).toBe("Distress at Farwatch: Give Dr. Quill your readings and the probe's last recording (Farwatch Lab)");

    // The report: the probe's recording, then the rewards, exactly once.
    const storage = s.colonies[0]!.storage[R('adaptive-plate')] ?? 0;
    s = talk(s, quill, ['play']);
    expect(s.dialogue!.node).toBe('recording');
    const credits = s.credits;
    const r = act(s, { type: 'ResolveChoice', dialogue: s.dialogue!.id, node: 'recording', choice: 'what' });
    s = r.state;
    expect(r.events).toContainEqual({ type: 'MissionCompleted', mission: DISTRESS });
    expect(s.credits).toBe(credits + 12_000);
    expect(s.colonies[0]!.storage[R('adaptive-plate')]).toBe(storage + 4);
    expect(s.flags['blueprint.plan.building.advanced-lab']).toBe(true);
    expect(r.events).toContainEqual({ type: 'BlueprintLearned', plan: 'plan.building.advanced-lab' });
    // 6.2 starts on the same answer: Ink-in-a-Cup and Tuesday appear, and the Glassmother waits in the Cradle.
    expect(s.missions.active[GLASS]).toBeDefined();
    expect(s.missions.pinned).toBe(GLASS);
    expect(s.comms).toEqual(['dialogue.pip.farwatch', 'dialogue.quill.glass-call']);
    // ...and 6.5's lead (M8-ENDGAME C2): Ink-in-a-Cup's second self by the grazing floor, offering Song of the Nursery.
    expect(visibleContacts(sector(NURSERY), s).map((c) => c.id).sort()).toEqual(['contact.ink-in-a-cup', 'contact.ink-nursery-song', 'contact.tuesday']);
    expect(s.encounter.scripted).toContainEqual(expect.objectContaining({ id: ENC, sector: NURSERY, x: 2000, y: 400 }));
    s = say(s, 'bye');
    const after = steps(content, calm(s), HOLD, 5 * SECOND);
    expect(after.credits).toBe(s.credits);
    expect(after.missions.completed.filter((m) => m === DISTRESS)).toHaveLength(1);
    expect(selectJournal(content, after).completed.map((c) => c.code)).toContain('6.1');
    assertInvariants(content, after);
  });

  it('a rash pilot learns the reef the hard way: flying straight through rouses the rays and their spores; a hot hull rouses the shoal; the probe still comes home', () => {
    let s = briefed();
    // A hot hull past the shoal (the guns were just used): the school rises.
    const hot: GameEvent[] = [];
    s = at(s, SHOAL.x - 450, SHOAL.y);
    run({ ...s, systems: { ...s.systems, heat: 60_000 } }, 3 * SECOND, () => HOLD, () => false, hot);
    expect(roused(hot).map((e) => e.type === 'FaunaRoused' && e.why)).toContain('heat');
    // Straight through the reef for the probe: the rays rise to guard it.
    const reef: GameEvent[] = [];
    const probe = landmark(FARWATCH, PROBE);
    s = at(s, REEF.x - 900, REEF.y - 500);
    s = run(s, 60 * SECOND, rashly(probe.x, probe.y), (x) => Math.hypot(x.ship.x - probe.x, x.ship.y - probe.y) < 60, reef);
    expect(roused(reef).some((e) => e.type === 'FaunaRoused' && e.def === RAY && e.why === 'nest')).toBe(true);
    expect(reef.some((e) => e.type === 'SporesHit')).toBe(true);
    s = flyTo(content, s, probe.x, probe.y, 45);
    s = must(content, s, { type: 'Salvage', landmark: PROBE });
    expect(s.cargo[R('farwatch-probe')]).toBe(1);
    // Aboard, it is no longer out there: it leaves the world (and the chart), as a towed wreck does.
    expect(presentLandmarks(sector(FARWATCH), s).some((l) => l.id === PROBE)).toBe(false);
    expect(missionMarkers(content, s)).toContainEqual(expect.objectContaining({ x: lab.x, y: lab.y }));
    // The probe cannot be sold; it is handed over on docking whatever happened on the way.
    s = dock(s);
    expect(s.flags[`rescued.${PROBE}`]).toBe(true);
    expect(s.missions.active[DISTRESS]!.done).toContain('probe');
  });
});

// ---------- 6.2 The Glassmother ----------

describe('chapter 6.2, The Glassmother', () => {
  it('the Accord and Tuesday; nothing ambushes the Nursery mouth or Ink-in-a-Cup\'s spot; the journal offers both ways', () => {
    let s = readComms(distressDone(), { 'dialogue.quill.glass-call': ['want', 'ok'] });
    expect(openingNode(content.dialogues.get('dialogue.quill.farwatch-lab')!, s)).toBe('glass-wait');
    s = go(s, NURSERY);
    const mouth: GameEvent[] = [];
    run({ ...s, systems: { ...s.systems, heat: 60_000 } }, 30 * SECOND, () => HOLD, () => false, mouth);
    expect([roused(mouth), hits(mouth)]).toEqual([[], []]);
    // At Ink-in-a-Cup's spot, the grazing floor's creatures may be out, resting; even a hot hull rouses none.
    const near = flyTo(content, at(s, ink.x + 300, ink.y), ink.x, ink.y, ink.talkRadius - 30);
    const spot: GameEvent[] = [];
    run({ ...near, systems: { ...near.systems, heat: 60_000 } }, 30 * SECOND, () => HOLD, () => false, spot);
    expect([roused(spot), hits(spot)]).toEqual([[], []]);
    expect(Math.hypot(ink.x - GRAZING.x, ink.y - GRAZING.y)).toBeGreaterThan(GRAZING.wake);
    s = talk(s, ink, ['accord', 'ways']);
    expect(s.flags['glass.accord']).toBeUndefined();
    s = say(say(s, 'colours'), 'bye');
    expect(s.flags['glass.accord']).toBe(true);
    expect(s.missions.active[GLASS]!.stage).toBe(1);
    // Tuesday was optional: the stage moved on without the clue, and the clue is still there to hear.
    expect(s.missions.active[GLASS]!.missed).toEqual(['tuesday']);
    s = talk(s, tuesday, ['case', 'good', 'bye']);
    expect(s.flags['glass.clue']).toBe(true);
    const journal = selectJournal(content, s).active.find((m) => m.id === GLASS)!;
    expect(journal.stage).toBe("End the Glassmother's frenzy in the Cradle");
    expect(journal.objectives.map((o) => [o.id, o.route])).toEqual([
      ['limbs', 'Hunt her: limbs, then the core'], ['core', 'Hunt her: limbs, then the core'],
      ['nodules', 'Calm her: nodules and beacons'], ['beacons', 'Calm her: nodules and beacons'], ['calmed', 'Calm her: nodules and beacons'],
    ]);
    expect(selectHud(content, s).objective).toBe('The Glassmother: Hunt her: limbs, then the core, or calm her: nodules and beacons');
  });

  // Simulates many game minutes over doubled sectors (M6-WORLD-SCALE): its own time budget; the assertions are unchanged.
  it('the hunt: four limbs, then the core through three telegraphs; her chitin; 15,000 Cr and the Manta blueprint once; 6.3 begins', { timeout: 30_000 }, () => {
    let s = accordDone();
    const credits = s.credits;
    const chitin = s.cargo[R('chitin')] ?? 0;
    const events: GameEvent[] = [];
    const fight = hunt(at(s, 1300, 400), events);
    s = fight.state;
    TIMES['6.2 hunt (min)'] = Math.round((fight.ticks / MINUTE) * 10) / 10;
    TIMES['6.2 hunt retreats'] = fight.retreats;
    expect(events.filter((e) => e.type === 'LimbBroken')).toHaveLength(4);
    expect(events.filter((e) => e.type === 'BossPhaseChanged').length).toBeGreaterThanOrEqual(2);
    expect(events).toContainEqual({ type: 'EncounterResolved', encounter: ENC, outcome: 'destroyed' });
    expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: GLASS, stage: 'glassmother', route: 'hunt' });
    expect(events).toContainEqual({ type: 'MissionCompleted', mission: GLASS });
    // Clue M6's Glassmother part (M7-WORLD-08): the same words as on the calm route, once.
    expectNacreClue(s, events, 'glass');
    expect([s.flags[`destroyed.${ENC}`], s.flags[`won.${ENC}`], s.flags[`pacified.${ENC}`], s.flags['glass.hunted'], s.flags['glass.calmed']]).toEqual([true, true, undefined, true, undefined]);
    expect((s.cargo[R('chitin')] ?? 0) - chitin + Math.round(credited(events) / 80)).toBe(20);
    expect(s.credits).toBe(credits + 15_000 + credited(events));
    expect(s.flags['blueprint.plan.hull.pelagi.manta']).toBe(true);
    expect(s.missions.active[VAULT]).toBeDefined();
    expect(s.comms).toEqual(['dialogue.quill.glass-after', 'dialogue.pip.glassmother', 'dialogue.quill.vault-call']);
    expect(openingNode(content.dialogues.get('dialogue.quill.glass-after')!, s)).toBe('hunted');
    expect(openingNode(content.dialogues.get('dialogue.pip.glassmother')!, s)).toBe('hunted');
    expect(openingNode(content.dialogues.get('dialogue.ink-in-a-cup.nursery')!, s)).toBe('after-hunt');
    expect(nacreMarks(content, s).resting).toEqual([]);
    const later = steps(content, calm(s), HOLD, 5 * SECOND);
    expect(later.credits).toBe(s.credits);
    expect(later.missions.completed.filter((m) => m === GLASS)).toHaveLength(1);
    assertInvariants(content, later);
  });

  // Simulates many game minutes over doubled sectors (M6-WORLD-SCALE): its own time budget; the assertions are unchanged.
  it('the calm route: beacons silenced, nodules read while she chimes, never a shot at her; research samples of the same worth; the same rewards and the same 6.3', { timeout: 30_000 }, () => {
    let s = accordDone(undefined, false);
    const credits = s.credits;
    const events: GameEvent[] = [];
    const fight = soothe(at(s, 1300, 400), events);
    s = fight.state;
    TIMES['6.2 calm (min)'] = Math.round((fight.ticks / MINUTE) * 10) / 10;
    TIMES['6.2 calm retreats'] = fight.retreats;
    expect(events.filter((e) => e.type === 'BeaconDown')).toHaveLength(3);
    expect(events.filter((e) => e.type === 'NoduleScanned')).toHaveLength(3);
    expect(events.filter((e) => e.type === 'LimbBroken')).toHaveLength(0);
    expect(events).toContainEqual({ type: 'EncounterResolved', encounter: ENC, outcome: 'pacified' });
    expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: GLASS, stage: 'glassmother', route: 'calm' });
    // Clue M6's Glassmother part (M7-WORLD-08): the same words as on the hunt route, once.
    expectNacreClue(s, events, 'glass');
    expect([s.flags[`pacified.${ENC}`], s.flags[`won.${ENC}`], s.flags[`destroyed.${ENC}`], s.flags['glass.calmed'], s.flags['glass.hunted']]).toEqual([true, undefined, undefined, true, undefined]);
    const samples = events.filter((e) => e.type === 'SpoilsTaken');
    expect(samples.map((e) => e.type === 'SpoilsTaken' && e.resource)).toEqual([R('research-sample')]);
    // Comparable value (masterplan 6.2): her 20 chitin and the 10 samples are worth the same at reference prices.
    const worth = (bag: Readonly<Record<string, number>>): number => Object.entries(bag).reduce((n, [r, k]) => n + k * content.resources.get(r)!.referencePrice, 0);
    const def = content.enemies.get('enemy.creature.glassmother')!;
    expect(worth(def.pacify!.reward)).toBe(worth(def.spoils));
    expect(s.credits).toBe(credits + 15_000 + credited(events));
    expect(s.flags['blueprint.plan.hull.pelagi.manta']).toBe(true);
    // Equal campaign access: 6.3 waits exactly as it does after the hunt.
    expect(s.missions.active[VAULT]).toMatchObject({ stage: 0, done: [], missed: [] });
    expect(s.comms).toEqual(['dialogue.quill.glass-after', 'dialogue.pip.glassmother', 'dialogue.quill.vault-call']);
    expect(openingNode(content.dialogues.get('dialogue.quill.glass-after')!, s)).toBe('calmed');
    expect(openingNode(content.dialogues.get('dialogue.ink-in-a-cup.nursery')!, s)).toBe('after-calm');
    // She rests in the Cradle in her calmed art, on this visit and every later one (after a reload too).
    expect(nacreMarks(content, s).resting).toEqual([{ encounter: ENC, x: 2000, y: 400, sprite: 'creature.glassmother.pacified' }]);
    // The samples sell at Farwatch Lab.
    expect(lab.market[R('research-sample')]).toBeDefined();
    assertInvariants(content, s);
  });

  it('the Manta blueprint is a real shipyard plan: locked before 6.2, then quoted on the medium bill plus Farwatch\'s four adaptive plates', () => {
    const s = distressDone();
    const yard = s.colonies[0]!.buildings.find((b) => b.def === YARD)!.id;
    expect(buildQuote(content, s, s.colonies[0]!, yard, 'plan.hull.pelagi.manta')!.blocker).toBe("The Manta's blueprint comes with chapter 6 (The Glassmother)");
    const planned = { ...s, flags: { ...s.flags, 'blueprint.plan.hull.pelagi.manta': true as const } };
    const quote = buildQuote(content, planned, planned.colonies[0]!, yard, 'plan.hull.pelagi.manta')!;
    expect(quote.blocker).toMatch(/^Storage is short/);
    const plates = quote.lines.find((l) => l.resource === R('adaptive-plate'))!;
    expect(plates.need).toBe(4);
    expect(quote.blocker).not.toMatch(/adaptive/);
  });
});

// ---------- 6.3 Silent Vault ----------

/** In the Silent Vault with Prism heard. */
function vaultBriefed(base: GameState): GameState {
  let s = readComms(base, { 'dialogue.quill.vault-call': ['danger', 'ok'] });
  s = go(s, VAULT_SECTOR);
  return talk(s, prism, ['beacons', 'vault', 'order', 'heart', 'bye']);
}
const route = (s: GameState, c: string) => act({ ...s, ship: { ...s.ship, x: consoleAt(c).x, y: consoleAt(c).y + 60, vx: 0, vy: 0 } }, { type: 'RouteVaultPower', vault: SILENT, console: c });
const sentriesOut = (s: GameState): EnemyState[] => s.encounter.wing.filter((e) => e.group?.startsWith(`vault:${SILENT}:`) === true);

describe('chapter 6.3, Silent Vault', () => {
  // Simulates many game minutes over doubled sectors (M6-WORLD-SCALE): its own time budget; the assertions are unchanged.
  it('Prism-Under-Rain; a guess surges (dark, a jolt), the glyphs read, the right order opens the Heart; the coordinates and the claim; saved mid-vault; Farwatch\'s clearance; 18,000 Cr and the relic plan once; Red Meridian and capital projects named', { timeout: 30_000 }, () => {
    const events: GameEvent[] = [];
    let s = hunt(at(accordDone(), 1300, 400), events).state;
    expect(s.missions.active[VAULT]).toBeDefined();
    // The vault wakes with 6.3: its seal is shut on the Heart, Prism appears.
    expect(vaultOf(s, SILENT)).toMatchObject({ status: 'armed', lit: [] });
    expect(s.flags['nacre.prism']).toBe(true);
    s = vaultBriefed(s);
    expect(s.flags['vault.briefed']).toBe(true);
    expect(s.missions.active[VAULT]!.stage).toBe(1);
    expect(s.missions.active[VAULT]!.missed).toEqual(['sigil']);
    expect(sealedDoors(content, s)).toEqual([{ x: 1800, y: -200, radius: 80 }]);
    // Inside the Nave the sentries stand.
    s = run(at(s, 1050, -150), 2);
    expect(sentriesOut(s)).toHaveLength(3);
    // The console card offers both: read the glyph (its place) or route power now.
    const card = consoleTargetView(content, { ...s, ship: { ...s.ship, x: consoleAt('south-west').x, y: consoleAt('south-west').y + 60 } }, consoleTarget(SILENT, 'south-west'))!;
    expect([card.power.label, card.power.enabled, card.scan?.label, card.scan?.reason]).toEqual(['ROUTE POWER', true, 'SCAN GLYPH', '2 s · reads where its glyph falls in the sequence']);
    // Its glyph word and vault, for the info panel's relic glyphs (M6-ART-WORLD).
    expect(card.glyph).toEqual({ word: 'Tide', vault: SILENT });
    // A guess: the south-west console first. It surges: all dark, a jolt, nothing locked.
    const hull = s.combat.hull + s.combat.shield;
    let r = route(s, 'south-west');
    expect(r.events).toContainEqual({ type: 'VaultSurge', vault: SILENT, console: 'south-west', surges: 1 });
    expect(r.events.some((e) => e.type === 'ShipHit')).toBe(true);
    s = r.state;
    expect(s.combat.hull + s.combat.shield).toBeLessThan(hull);
    expect(vaultOf(s, SILENT)).toMatchObject({ lit: [], surges: 1 });
    // The scanner reads each glyph's place (focused scans from beside each console).
    const places: Record<string, number> = {};
    for (const c of vaultDef.consoles) {
      s = must(content, { ...s, ship: { ...s.ship, x: c.x, y: c.y + 80, vx: 0, vy: 0 } }, { type: 'SelectTarget', target: consoleTarget(SILENT, c.id) });
      s = must(content, s, { type: 'StartDeepScan' });
      const scan: GameEvent[] = [];
      s = run(s, 3 * SECOND, () => HOLD, (_x, e) => e.some((y) => y.type === 'GlyphRevealed'), scan);
      const g = scan.find((e) => e.type === 'GlyphRevealed');
      if (g?.type !== 'GlyphRevealed') throw new Error(`no glyph from ${c.id}`);
      places[c.id] = g.place;
    }
    expect(places).toEqual({ north: 2, 'south-east': 1, 'south-west': 3 });
    const order = Object.keys(places).sort((a, b) => places[a]! - places[b]!);
    expect(order).toEqual(vaultDef.sequence);
    // The first console lit, then saved and loaded mid-vault: the same state, and it plays on.
    s = route(s, order[0]!).state;
    expect(vaultOf(s, SILENT)!.lit).toEqual(['south-east']);
    const back = decodeSave(encodeSave(s, 9, 1_800_000_000_000), content);
    if (!back.ok) throw new Error(back.detail);
    expect(back.value.state).toEqual(s);
    s = route(back.value.state, order[1]!).state;
    r = route(s, order[2]!);
    expect(r.events).toContainEqual({ type: 'VaultOpened', vault: SILENT });
    expect(r.events).toContainEqual({ type: 'MissionStageCompleted', mission: VAULT, stage: 'consoles' });
    s = r.state;
    // Survived rather than silenced: the vault's sentries stand down as it opens, so "survive or disable" is met.
    expect(s.missions.active[VAULT]!.missed).toEqual(['sigil']);
    expect(r.events).toContainEqual({ type: 'ObjectiveCompleted', mission: VAULT, objective: 'sentries' });
    expect(sealedDoors(content, s)).toEqual([]);
    expect(sentriesOut(s)).toEqual([]);
    expect(selectHud(content, s).objective).toBe('Silent Vault: Fly up to the open Heart: PIP copies its coordinates and a wreck claim');
    expect(openingNode(content.dialogues.get('dialogue.prism-under-rain.vault')!, s)).toBe('opened');
    // Into the open Heart (flown, from the last console).
    s = flyTo(content, s, 1800, -200, 100);
    expect(s.flags['heart.coordinates']).toBe(true);
    expect(s.flags['claim.reliquary-wreck']).toBe(true);
    expect(s.comms).toContain('dialogue.pip.vault-heart');
    s = readComms(s, { 'dialogue.pip.vault-heart': ['deed', 'ok'] });
    // The Reliquary the claim names (optional): a deep scan from outside the south-east door.
    const reliquary = landmark(VAULT_SECTOR, 'landmark.vault-reliquary');
    s = must(content, at(s, reliquary.x - 300, reliquary.y), { type: 'SelectTarget', target: reliquary.id });
    s = must(content, s, { type: 'StartDeepScan' });
    s = run(s, 3 * SECOND);
    expect(s.flags['scanned.landmark.vault-reliquary']).toBe(true);
    // Farwatch: clearance, and the chapter's rewards once.
    s = go(s, FARWATCH);
    s = talk(s, quill, []);
    expect(s.dialogue!.node).toBe('clearance');
    const credits = s.credits;
    const done = act(s, { type: 'ResolveChoice', dialogue: s.dialogue!.id, node: 'clearance', choice: 'accept' });
    s = done.state;
    expect(done.events).toContainEqual({ type: 'MissionCompleted', mission: VAULT });
    // Clue M6's last part (M7-WORLD-08): Quill revises her theory as the clearance closes the mission, once.
    expectNacreClue(s, done.events, 'quill');
    expect(s.credits).toBe(credits + 18_000);
    for (const f of ['clearance.research', 'heart.coordinates', 'blueprint.plan.recipe.relic-core', 'unlock.red-meridian', 'unlock.capital-projects']) expect(s.flags[f], f).toBe(true);
    expect(s.missions.completed.slice(-3)).toEqual([DISTRESS, GLASS, VAULT]);
    expect(s.dialogue!.node).toBe('after');
    s = say(s, 'bye');
    // Chapter 6 done, Farwatch's false-moon contract (6.4, M6-FAUNA-MIMIC) calls too, and chapter 7 opens with Zekk's call
    // to the vote of captains (7.1, M8-CAMPAIGN-CH7).
    expect(s.comms).toEqual(['dialogue.pip.chapter-six', 'dialogue.quill.false-moon-call', 'dialogue.zekk.vote-call']);
    // Farwatch's side contract and 7.1 are under way; nothing pays twice. The side quests of chapters 4 to 6 wait as leads
    // (M8-ENDGAME C2): those of 4 and 5 opened as each chapter closed, 6.5 with 6.1, and 6.6 with 6.3.
    const after = steps(content, calm(s), HOLD, 5 * SECOND);
    expect(Object.keys(after.missions.active)).toEqual(['mission.ch4.empty-convoy', 'mission.ch4.two-flags', 'mission.ch5.cold-storage', 'mission.ch5.long-tail', 'mission.ch6.nursery-song', 'mission.ch6.false-moon', 'mission.ch7.vote-of-captains', 'mission.ch6.collectors-eye']);
    for (const m of ['mission.ch4.empty-convoy', 'mission.ch4.two-flags', 'mission.ch5.cold-storage', 'mission.ch5.long-tail', 'mission.ch6.nursery-song', 'mission.ch6.collectors-eye']) expect(after.missions.active[m]!.stage, m).toBe(0);
    expect(after.credits).toBe(s.credits);
    const pip = content.dialogues.get('dialogue.pip.chapter-six')!.nodes['note']!.text;
    expect(pip).toMatch(/Red Meridian's lane beacons are still dark and no capital yard has opened in the Reach yet/);
    expect(selectTransmissionLog(content, readComms(after)).map((t) => t.id)).toEqual(expect.arrayContaining(['dialogue.quill.distress-call', 'dialogue.quill.glass-after', 'dialogue.pip.vault-heart', 'dialogue.pip.chapter-six']));
    assertInvariants(content, after);
  });

  // Simulates many game minutes over doubled sectors (M6-WORLD-SCALE): its own time budget; the assertions are unchanged.
  it('survive or silence: an ion EMP knocks the sentries dark for good, until a surge wakes them; the optional objective counts them', { timeout: 30_000 }, () => {
    let s = vaultBriefed(soothe(at(accordDone(undefined, false), 1300, 400), []).state);
    s = run(at(s, 1050, -150), 2);
    // Repaired in full first, as a dock would: the calming run before it leaves the hull wherever its last retreat did
    // (M6-COMBAT-04: misses move where that falls), and this checks the sentries, not that run.
    const repaired = shipStats(content, s);
    s = { ...s, combat: { ...s.combat, hull: repaired.hullMax * 1000, shield: repaired.shieldMax * 1000 } };
    const events: GameEvent[] = [];
    for (let guard = 0; guard < 3 && sentriesOut(s).length > 0; guard++) {
      const target = sentriesOut(s)[0]!;
      s = must(content, s, { type: 'SelectTarget', target: target.id });
      if (!s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: true });
      s = run(s, 90 * SECOND, (x) => {
        const e = x.encounter.wing.find((y) => y.id === target.id);
        return e && Math.hypot(e.x - x.ship.x, e.y - x.ship.y) > shipStats(content, x).weaponMinRange - 20 ? toward(x, e.x, e.y) : HOLD;
      }, (_x, e) => e.some((y) => y.type === 'SentryDown'), events);
    }
    expect(events.filter((e) => e.type === 'SentryDown')).toHaveLength(3);
    expect(vaultOf(s, SILENT)!.down).toEqual([0, 1, 2]);
    expect(s.missions.active[VAULT]!.done).toContain('sentries');
    s = must(content, s, { type: 'SetFiring', firing: false });
    // A surge wakes them (the objective stays latched), and the right order still opens it.
    s = route(s, 'north').state;
    expect(vaultOf(s, SILENT)!.down).toEqual([]);
    expect(s.missions.active[VAULT]!.done).toContain('sentries');
    for (const c of vaultDef.sequence) s = route(s, c).state;
    expect(s.flags[`opened.${SILENT}`]).toBe(true);
    expect(s.missions.active[VAULT]!.stage).toBe(2);
    expect(s.missions.active[VAULT]!.missed).toEqual(['sigil']);
  });
});

// ---------- The whole chapter: saves, determinism, content ----------

describe('chapter 6 saves and determinism', () => {
  it('a save mid-survey (one kind read: the distinct scan keeps which) loads and plays on; a made-up species in those books is refused', () => {
    const events: GameEvent[] = [];
    const s = scanFrom(at(briefed(), SHOAL.x - 700, SHOAL.y), SHOAL.id, SHARD, 380, events);
    expect(s.missions.active[DISTRESS]!.counts).toEqual({ scan: 1, [`scan.${SHARD}`]: 1 });
    const d = decodeSave(encodeSave(s, 9, 1_800_000_000_000), content);
    if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
    expect(d.value.state).toEqual(s);
    // Read the same kind again after loading: still one kind.
    const again = steps(content, calm(d.value.state), HOLD, 2);
    expect(again.missions.active[DISTRESS]!.counts['scan']).toBe(1);
    const forged = { ...s, missions: { ...s.missions, active: { ...s.missions.active, [DISTRESS]: { ...s.missions.active[DISTRESS]!, counts: { scan: 2, [`scan.${SHARD}`]: 1, 'scan.enemy.fauna.nope': 1 } } } } };
    expect(decodeSave(encodeSave(forged, 9, 1_800_000_000_000), content)).toMatchObject({ ok: false, detail: 'Distress at Farwatch: progress names unknown objectives' });
  });

  it('a save mid-6.1 (probe aboard) and mid-6.2 (two limbs broken, the core still guarded) round-trip exactly and play on identically', () => {
    let s = briefed();
    const probe = landmark(FARWATCH, PROBE);
    s = flyTo(content, at(s, probe.x + 250, probe.y + 150), probe.x, probe.y, 45);
    s = must(content, s, { type: 'Salvage', landmark: PROBE });
    for (const mid of [s]) {
      const d = decodeSave(encodeSave(mid, 9, 1_800_000_000_000), content);
      if (!d.ok) throw new Error(d.detail);
      expect(d.value.state).toEqual(mid);
      expect(dock(d.value.state).flags[`rescued.${PROBE}`]).toBe(true);
    }
    // Fight (for real) until two limbs are broken, then save.
    const two: GameEvent[] = [];
    let g = at(accordDone(), 1300, 400);
    for (let i = 0; i < 40 && two.filter((e) => e.type === 'LimbBroken').length < 2; i++) g = hunt(g, two, 15 * SECOND).state;
    expect(two.filter((e) => e.type === 'LimbBroken').length).toBeGreaterThanOrEqual(2);
    expect(guardingLimb(g, g.encounter.enemy!.id)).not.toBeNull();
    const d = decodeSave(encodeSave(g, 9, 1_800_000_000_000), content);
    if (!d.ok) throw new Error(d.detail);
    expect(d.value.state).toEqual(g);
    const a = steps(content, calm(g), HOLD, 10 * SECOND);
    const b = steps(content, calm(d.value.state), HOLD, 10 * SECOND);
    expect(b).toEqual(a);
  });

  it('the same commands give the same chapter: 6.1 played twice is identical but for command ids', () => {
    const play = (): GameState => distressDone();
    const one = play();
    const two = play();
    expect({ ...one, processedCommands: [] }).toEqual({ ...two, processedCommands: [] });
  });
});

const openings = (d: DialogueDef): string[] => [d.start, ...(d.repeat ? [d.repeat] : []), ...d.entries.map((e) => e.node)];
const CH6_DIALOGUES = [
  'dialogue.quill.distress-call', 'dialogue.quill.farwatch-lab', 'dialogue.pip.farwatch', 'dialogue.quill.glass-call', 'dialogue.ink-in-a-cup.nursery', 'dialogue.tuesday.garden',
  'dialogue.quill.glass-after', 'dialogue.pip.glassmother', 'dialogue.quill.vault-call', 'dialogue.prism-under-rain.vault', 'dialogue.pip.vault-heart', 'dialogue.pip.chapter-six',
];

describe('chapter 6 content', () => {
  it('three primary missions after chapter 5, each started by the one before, at the masterplan reward values', () => {
    // (6.4, Farwatch's false-moon contract, M6-FAUNA-MIMIC, follows them: a side mission, checked in falserocks.test.ts.)
    expect([...content.missions.keys()].slice(15, 18)).toEqual([DISTRESS, GLASS, VAULT]);
    expect(content.missions.get(DISTRESS)!.requires).toEqual({ missions: [ROCK], flags: ['unlock.nacre'] });
    expect(content.missions.get(GLASS)!.requires.missions).toEqual([DISTRESS]);
    expect(content.missions.get(VAULT)!.requires.missions).toEqual([GLASS]);
    for (const m of [DISTRESS, GLASS, VAULT]) expect(content.missions.get(m)!).toMatchObject({ chapter: 6, primary: true, start: 'auto' });
    const credits = (id: string) => content.missions.get(id)!.rewards.reduce((n, e) => n + (e.type === 'credits' ? e.amount : 0), 0);
    expect([credits(DISTRESS), credits(GLASS), credits(VAULT)]).toEqual([12_000, 15_000, 18_000]);
    expect(content.missions.get(DISTRESS)!.rewards).toEqual(expect.arrayContaining([
      { type: 'giveStorage', resource: R('adaptive-plate'), units: 4, site: null },
      { type: 'blueprint', plan: 'plan.building.advanced-lab' },
    ]));
    expect(content.missions.get(GLASS)!.rewards).toContainEqual({ type: 'blueprint', plan: 'plan.hull.pelagi.manta' });
    expect(content.missions.get(VAULT)!.rewards).toEqual(expect.arrayContaining([
      { type: 'blueprint', plan: 'plan.recipe.relic-core' }, { type: 'flag', key: 'unlock.red-meridian' }, { type: 'flag', key: 'unlock.capital-projects' },
    ]));
    // Both Glassmother routes end the same stage, and nothing in them differs but their flag.
    const stage = content.missions.get(GLASS)!.stages[1]!;
    expect(stage.routes.map((r) => [r.id, r.effects])).toEqual([['hunt', [{ type: 'flag', key: 'glass.hunted' }]], ['calm', [{ type: 'flag', key: 'glass.calmed' }]]]);
    // The Glassmother's post: the Cradle, its beacons inside the encounter, nothing of the Nursery's people in it.
    const post = content.missions.get(GLASS)!.startEffects.find((e) => e.type === 'encounter')!;
    expect(post).toMatchObject({ id: ENC, sector: NURSERY, x: 2000, y: 400, radius: 650 });
    const cradle = sector(NURSERY).field.clearings.find((c) => c.id === 'clearing.nursery-cradle')!;
    if (post.type !== 'encounter') throw new Error('post');
    for (const b of content.enemies.get('enemy.creature.glassmother')!.pacify!.beacons) {
      expect(Math.hypot(b.x, b.y), b.id).toBeLessThanOrEqual(post.radius);
      expect(Math.hypot(post.x + b.x - cradle.x, post.y + b.y - cradle.y), b.id).toBeLessThan(cradle.radius);
    }
    for (const c of sector(NURSERY).contacts) expect(Math.hypot(c.x - post.x, c.y - post.y) - post.radius - LEASH_MARGIN, c.id).toBeGreaterThan(0);
    // The probe: Farwatch hardware past the reef's guard, quest cargo handed over at the Lab.
    const probe = landmark(FARWATCH, PROBE);
    expect(probe.rescue).toEqual({ item: R('farwatch-probe'), station: lab.id });
    expect(probe.salvage!.cargo).toEqual({ [R('farwatch-probe')]: 1 });
    expect(Math.hypot(probe.x - REEF.x, probe.y - REEF.y)).toBeGreaterThan(content.enemies.get(RAY)!.wildlife!.guard!);
    for (const id of CH6_DIALOGUES) expect(content.dialogues.has(id), id).toBe(true);
  });

  it('every node of every chapter 6 conversation is reachable and can be closed without a requirement; a paying node offers nothing else', () => {
    for (const id of CH6_DIALOGUES) {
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
      const closes = (n: string, seen: Set<string>): boolean => {
        if (seen.has(n)) return false;
        seen.add(n);
        return d.nodes[n]!.choices.some((c) => c.requires.length === 0 && (c.next === null || closes(c.next, seen)));
      };
      for (const n of Object.keys(d.nodes)) expect(closes(n, new Set()), `${id}/${n}`).toBe(true);
      for (const [n, node] of Object.entries(d.nodes)) {
        const effectful = node.choices.filter((c) => c.effects.length > 0);
        if (effectful.length > 0) expect(node.choices.every((c) => c.effects.length > 0), `${id}/${n}`).toBe(true);
      }
    }
  });

  it('every chapter 6 voice has a face (M5-ART-04, candidate art); every tag names one of its expressions, and each of the cast speaks in all of theirs', () => {
    const used: Record<string, Set<string>> = {};
    for (const id of CH6_DIALOGUES) {
      for (const node of Object.values(content.dialogues.get(id)!.nodes)) {
        const who = content.portraits.get(node.speaker);
        expect(who?.portrait, `${id}: ${node.speaker}`).toBeTruthy();
        if (node.expression !== null) expect(who!.expressions, `${id}: ${node.speaker} ${node.expression}`).toContain(node.expression);
        (used[node.speaker] ??= new Set()).add(node.expression ?? 'neutral');
      }
    }
    for (const speaker of ['Dr. Lian Quill', 'Tuesday', 'Ink-in-a-Cup', 'Prism-Under-Rain']) expect([...used[speaker]!].sort(), speaker).toEqual([...content.portraits.get(speaker)!.expressions].sort());
    // Ink-in-a-Cup's first line is her polite green.
    expect(content.dialogues.get('dialogue.ink-in-a-cup.nursery')!.nodes['meet']!.expression).toBe('polite');
  });
});

describe('chapter 6 toasts', () => {
  it('say what a scan taught, what a surge did, and how a creature ended, never calling it a pirate', () => {
    const s = chapterFiveDone();
    const scanned = chapter6Toast(content, { ...s, flags: { ...s.flags, 'codex.shardling': true } }, { type: 'OrganismScanned', enemy: 'enemy.instance.9', def: SHARD, entry: 'codex.shardling', first: true })!;
    expect(scanned.text).toBe(`Farwatch catalogue: Shardling (1/${content.fauna.catalogue.size}). ${content.fauna.catalogue.get('codex.shardling')!.heat} ${content.fauna.catalogue.get('codex.shardling')!.defences}`);
    expect(chapter6Toast(content, s, { type: 'OrganismScanned', enemy: 'enemy.instance.9', def: SHARD, entry: 'codex.shardling', first: false })!.text).toBe('Read: Shardling, already in the Farwatch catalogue.');
    expect(chapter6Toast(content, s, { type: 'Rescued', landmark: PROBE, station: lab.id, item: R('farwatch-probe') })!.text).toBe('Stranded probe FW-7 handed over at Farwatch Lab.');
    expect(chapter6Toast(content, s, { type: 'GlyphRevealed', vault: SILENT, console: 'south-east', place: 1 })!.text).toBe('Glyph read: Ember, the south-east console, is 1st in the sequence.');
    expect(chapter6Toast(content, s, { type: 'VaultSurge', vault: SILENT, console: 'north', surges: 1 })!.text).toMatch(/^Wrong console: the vault surges/);
    expect(chapter6Toast(content, s, { type: 'LimbBroken', encounter: ENC, limb: 'fore-left', broken: 4, of: 4 })!.text).toBe('All 4 limbs broken: her core is open.');
    expect(chapter6Toast(content, s, { type: 'MissionPinned', mission: null })).toBeNull();
    expect(creatureEndToast(content, 'enemy.creature.glassmother', 'pacified')).toBe('The Glassmother quiets, and rests.');
    expect(creatureEndToast(content, 'enemy.creature.glassmother', 'destroyed')).toBe('The Glassmother is down.');
    expect(creatureEndToast(content, 'enemy.red-wake.breaker', 'destroyed')).toBeNull();
  });
});

describe('chapter 6 times (game minutes, measured above)', () => {
  it('prints them for the hand-back', () => {
    console.log('chapter 6 fight times:', JSON.stringify(TIMES));
    expect(true).toBe(true);
  });
});
