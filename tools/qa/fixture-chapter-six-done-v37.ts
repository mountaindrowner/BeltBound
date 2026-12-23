import { writeFileSync } from 'node:fs';
import { encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { enemyIntent } from '../../src/domain/combat.ts';
import { applyCommand, FUEL_CELL, type Command } from '../../src/domain/commands.ts';
import { enemyWeapon, LEASH_MARGIN } from '../../src/domain/encounters.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { applyEffects } from '../../src/domain/missions.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { guardingLimb } from '../../src/domain/parts.ts';
import { FOCUS_RANGE } from '../../src/domain/scanner.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { consoleTarget } from '../../src/domain/vaults.ts';
import { enterSector, gateRoute } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';

/**
 * Writes tests/fixtures/save-v37-chapter-six-done-at-farwatch.json (M8-ENGINE): the input of the v37 to v38 migration
 * (the allied wing), written by the schema 37 build. A pilot who has just closed chapter 6: chapters 1-5 set up as
 * tests/integration/chapter6.test.ts `chapterFiveDone` does (their rewards' flags and blueprints, the home claim at Dock
 * Nine with a shipyard, the chapter 6 Jackal), then 6.1, 6.2 (the hunt) and 6.3 played through with real commands and
 * fixed ticks, exactly as that test plays them: Quill's survey and the probe, the Glassmother's limbs and core, the
 * Silent Vault's glyphs read and its consoles routed, the Heart's coordinates, Farwatch's clearance accepted. Then
 * docked at Farwatch Lab, with chapter 6's last transmissions still unread and 6.4's side contract running.
 * `unlock.red-meridian` and `unlock.capital-projects` are set; no chapter 7 state exists yet.
 *
 * Deterministic: fixed clock, fixed command ids, fixed inputs; raiders held off (`calm`) as the chapter 6 test does.
 * Usage (on a schema 37 build): node tools/qa/fixture-chapter-six-done-v37.ts
 */
const content = bundledContent();
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const SECOND = 30;
const MINUTE = 60 * SECOND;
const DISTRESS = 'mission.ch6.farwatch-distress';
const GLASS = 'mission.ch6.glassmother';
const VAULT = 'mission.ch6.silent-vault';
const CH1_5 = [
  'mission.ch1.broken-contract', 'mission.ch1.empty-rock', 'mission.ch1.hollow-17', 'mission.ch2.more-hands', 'mission.ch2.ember-run', 'mission.ch2.second-seat',
  'mission.ch3.freeport-passage', 'mission.ch3.no-captain', 'mission.ch3.broken-armada', 'mission.ch4.ore-crown-dispute', 'mission.ch4.supply-line', 'mission.ch4.crownbreaker',
  'mission.ch5.tail-of-the-giant', 'mission.ch5.thousand-tons', 'mission.ch5.rock-to-ship',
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

if ((SAVE_SCHEMA_VERSION as number) !== 37) throw new Error(`run on the schema 37 build (this one writes ${SAVE_SCHEMA_VERSION})`);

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
const vaultDef = content.vaults.get(SILENT)!;
const consoleAt = (id: string) => vaultDef.consoles.find((c) => c.id === id)!;

let n = 0;
type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;
function act(s: GameState, body: Body): { state: GameState; events: readonly GameEvent[] } {
  const r = applyCommand(content, s, { ...body, id: `fixture-ch6.${n++}` } as Command);
  if (!r.ok) throw new Error(`${body.type}: ${r.code} ${r.detail}`);
  return { state: r.value.state, events: r.value.events };
}
const must = (s: GameState, body: Body): GameState => act(s, body).state;
function steps(state: GameState, input: FlightInput, count: number): GameState {
  let s = state;
  for (let i = 0; i < count; i++) s = stepWorld(content, s, input).state;
  return s;
}
/** As tests/integration/helpers.ts `flyTo`: straight at a point, braking to rest inside `distance`. */
function flyTo(state: GameState, x: number, y: number, distance: number): GameState {
  let s = state;
  for (let i = 0; i < 6000; i++) {
    const dx = x - s.ship.x;
    const dy = y - s.ship.y;
    const d = Math.hypot(dx, dy);
    if (d <= distance) break;
    const speed = Math.hypot(s.ship.vx, s.ship.vy);
    const brake = speed > 8 && d - distance < (speed * speed) / (2 * 200) + 4;
    s = stepWorld(content, s, brake ? HOLD : { thrust: { x: dx / d, y: dy / d }, brake: false }).state;
  }
  return steps(s, HOLD, 40);
}

const calm = (s: GameState): GameState => ({ ...s, encounter: { ...s.encounter, nextSpawnTick: null } });
function at(s: GameState, x: number, y: number): GameState {
  return steps(calm({ ...s, ship: { ...s.ship, x, y, vx: 0, vy: 0, throttle: 0 } }), HOLD, 1);
}
function leave(s: GameState): GameState {
  return s.dockedAt === null ? s : must(must(s, { type: 'Undock' }), { type: 'SkipDocking' });
}
function through(s: GameState, gateId: string): GameState {
  const g = sector(s.sectorId).gates.find((x) => x.id === gateId)!;
  return calm(must(at(leave(s), g.x, g.y), { type: 'Jump', gate: g.id }));
}
function go(s: GameState, to: string): GameState {
  let t = s;
  for (const g of gateRoute(content, t.sectorId, to)!) t = through(t, g);
  return t;
}
function say(s: GameState, choice: string): GameState {
  return must(s, { type: 'ResolveChoice', dialogue: s.dialogue!.id, node: s.dialogue!.node, choice });
}
function talk(s: GameState, contact: { id: string; x: number; y: number; talkRadius: number }, answers: readonly string[]): GameState {
  let t = leave(s);
  if (Math.hypot(t.ship.x - contact.x, t.ship.y - contact.y) > 600) t = at(t, contact.x - 250, contact.y + 60);
  t = flyTo(calm(t), contact.x, contact.y, contact.talkRadius - 30);
  t = must(t, { type: 'Talk', contact: contact.id });
  for (const a of answers) t = say(t, a);
  return t;
}
function readComms(state: GameState, answers: Record<string, string[]> = {}): GameState {
  let s = state;
  while (s.comms.length > 0) {
    const id = s.comms[0]!;
    s = must(s, { type: 'OpenComms' });
    const queue = [...(answers[id] ?? [])];
    while (s.dialogue !== null) s = say(s, queue.shift() ?? content.dialogues.get(s.dialogue.id)!.nodes[s.dialogue.node]!.choices[0]!.id);
  }
  return s;
}
function run(start: GameState, ticks: number, input: (s: GameState) => FlightInput = () => HOLD, until: (s: GameState, e: readonly GameEvent[]) => boolean = () => false): GameState {
  let s = start;
  for (let i = 0; i < ticks; i++) {
    const out = stepWorld(content, calm(s), input(s));
    s = out.state;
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
const inNest = (s: GameState, nestId: string) => s.encounter.wing.filter((e) => e.group === `nest:${nestId}`);

const FIT = { 'weapon-1': 'module.weapon.autocannon-mk1', 'weapon-2': 'module.weapon.railgun-mk1', 'utility-1': 'module.defence.thermal-sink', 'utility-2': 'module.defence.shield-booster', 'utility-3': 'module.defence.armour-tile' };
const STORED = ['module.weapon.ion-cannon-mk1'];

function chapterFiveDone(): GameState {
  const fresh = createNewGame(content);
  let s = must({ ...fresh, flags: { ...fresh.flags, 'deed.first-claim': true, 'unlock.cinder': true } }, { type: 'SkipTutorial' });
  const home = sector(DOCK_NINE).claimSites[0]!;
  s = flyTo(s, home.x, home.y, home.manageRadius - 25);
  s = must(s, { type: 'Claim', site: HOME_SITE });
  const rewarded = Object.fromEntries(CH1_5.flatMap((m) => content.missions.get(m)!.rewards.flatMap((e) => (e.type === 'flag' ? [[e.key, true] as const] : e.type === 'blueprint' ? [[`blueprint.${e.plan}`, true] as const] : []))));
  s = { ...s, credits: 60_000, flags: { ...s.flags, ...rewarded, 'licence.smelter': true, 'licence.assembler': true } };
  s = applyEffects(content, s, [{ type: 'grantBuilding', building: YARD, site: HOME_SITE }], []);
  for (const [def, socket] of [['building.industry.refinery', 0], ['building.power.solar-array', 1], ['building.power.solar-array', 2], ['building.storage.depot', 3], ['building.storage.depot', 4], [YARD, 5]] as const) s = must(s, { type: 'Build', def, socket });
  const modules: Record<string, string> = {};
  const fit: Record<string, string> = {};
  Object.entries(FIT).forEach(([slot, m], i) => {
    modules[`module-instance.${300 + i}`] = m;
    fit[slot] = `module-instance.${300 + i}`;
  });
  STORED.forEach((m, i) => (modules[`module-instance.${350 + i}`] = m));
  s = { ...s, credits: 20_000, hullId: 'hull.ragline.jackal', shipName: 'Jackal', modules, fit, fitVersion: s.fitVersion + 1, claimSlots: 2, reputation: {}, missions: { active: {}, completed: CH1_5, pinned: null } };
  const lane = sector(APPROACH).gates.find((g) => g.id === 'gate.approach.nacre-lane')!;
  s = enterSector(content, { ...s, cargo: { [FUEL_CELL]: 3 } }, APPROACH, lane.x - 120, lane.y, Math.PI / 2, []);
  const stats = shipStats(content, s);
  s = { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
  return steps(calm(s), HOLD, 1);
}

function scanFrom(s0: GameState, nestId: string, def: string, standoff: number): GameState {
  const ns = nest(nestId);
  let s = s0;
  const creature = [...inNest(s, nestId)].filter((e) => e.def === def).sort((a, b) => Math.hypot(a.x - s.ship.x, a.y - s.ship.y) - Math.hypot(b.x - s.ship.x, b.y - s.ship.y))[0]!;
  const ux = (creature.x - ns.x) / (Math.hypot(creature.x - ns.x, creature.y - ns.y) || 1);
  const uy = (creature.y - ns.y) / (Math.hypot(creature.x - ns.x, creature.y - ns.y) || 1);
  s = at(s, ns.x + ux * (standoff + 120), ns.y + uy * (standoff + 120));
  s = run(s, 40 * SECOND, (x) => (Math.hypot(ns.x + ux * standoff - x.ship.x, ns.y + uy * standoff - x.ship.y) > 25 ? toward(x, ns.x + ux * standoff, ns.y + uy * standoff) : HOLD), (x) => Math.hypot(ns.x + ux * standoff - x.ship.x, ns.y + uy * standoff - x.ship.y) <= 25);
  s = run(s, SECOND);
  const target = s.encounter.wing.find((e) => e.id === creature.id)!;
  if (Math.hypot(target.x - s.ship.x, target.y - s.ship.y) > FOCUS_RANGE) throw new Error(`out of focus range of ${def}`);
  s = must(s, { type: 'SelectTarget', target: creature.id });
  s = must(s, { type: 'StartDeepScan' });
  let scanned = false;
  s = run(s, 3 * SECOND, () => HOLD, (_x, e) => (scanned = e.some((y) => y.type === 'OrganismScanned')));
  if (!scanned) throw new Error(`no scan of ${def}`);
  return s;
}

function distressDone(base: GameState): GameState {
  let s = readComms(base);
  s = through(s, 'gate.approach.nacre-lane');
  s = talk(s, quill, ['creatures', 'probe', 'careful', 'ok']);
  s = at(s, SHOAL.x - 700, SHOAL.y);
  s = scanFrom(s, SHOAL.id, SHARD, 380);
  s = at(s, REEF.x - 600, REEF.y - 600);
  s = run(s, 2);
  s = scanFrom(s, REEF.id, RAY, 670);
  s = scanFrom(s, REEF.id, CRAWLER, 670);
  const probe = landmark(FARWATCH, PROBE);
  s = at(s, probe.x + 250, probe.y + 150);
  s = flyTo(s, probe.x, probe.y, 45);
  s = must(s, { type: 'Salvage', landmark: PROBE });
  const sled = landmark(FARWATCH, SLED);
  s = flyTo(at(s, sled.x - 200, sled.y + 100), sled.x, sled.y, 45);
  s = must(s, { type: 'Salvage', landmark: SLED });
  s = flyTo(at(s, lab.x, lab.y + lab.collisionRadius + 120), lab.x, lab.y, lab.dockRadius - 40);
  s = must(must(s, { type: 'Dock', station: lab.id }), { type: 'SkipDocking' });
  s = talk(s, quill, ['play', 'what', 'bye']);
  if (!s.missions.completed.includes(DISTRESS)) throw new Error('6.1 did not complete');
  return s;
}

function accordDone(base: GameState): GameState {
  let s = readComms(base, { 'dialogue.quill.glass-call': ['want', 'ok'] });
  s = go(s, NURSERY);
  s = talk(s, ink, ['mother', 'ways', 'decide']);
  return talk(s, tuesday, ['case', 'licked', 'cook', 'bye']);
}

/** The hunt, as tests/integration/chapter6.test.ts `hunt` flies it. */
function hunt(start: GameState): GameState {
  let s = start;
  const post = s.encounter.scripted.find((e) => e.id === ENC)!;
  let retreating = false;
  for (let t = 0; t < 20 * MINUTE; t++) {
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
      if (s.target !== boss.id) s = must(s, { type: 'SelectTarget', target: boss.id });
      if (!s.combat.firing) s = must(s, { type: 'SetFiring', firing: true });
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
    if (out.events.some((e) => e.type === 'EncounterResolved')) break;
    if (out.events.some((e) => e.type === 'ShipDisabled')) throw new Error('disabled by the Glassmother');
  }
  if (!s.missions.completed.includes(GLASS)) throw new Error('6.2 did not complete');
  return s;
}

const route = (s: GameState, c: string): GameState => must({ ...s, ship: { ...s.ship, x: consoleAt(c).x, y: consoleAt(c).y + 60, vx: 0, vy: 0 } }, { type: 'RouteVaultPower', vault: SILENT, console: c });

function vaultDone(base: GameState): GameState {
  let s = readComms(base, { 'dialogue.quill.vault-call': ['danger', 'ok'] });
  s = go(s, VAULT_SECTOR);
  s = talk(s, prism, ['beacons', 'vault', 'order', 'heart', 'bye']);
  s = run(at(s, 1050, -150), 2);
  // The scanner reads each glyph's place (focused scans from beside each console), then the consoles in that order.
  const places: Record<string, number> = {};
  for (const c of vaultDef.consoles) {
    s = must({ ...s, ship: { ...s.ship, x: c.x, y: c.y + 80, vx: 0, vy: 0 } }, { type: 'SelectTarget', target: consoleTarget(SILENT, c.id) });
    s = must(s, { type: 'StartDeepScan' });
    let place = -1;
    s = run(s, 3 * SECOND, () => HOLD, (_x, e) => {
      const g = e.find((y) => y.type === 'GlyphRevealed');
      if (g?.type === 'GlyphRevealed') place = g.place;
      return place >= 0;
    });
    if (place < 0) throw new Error(`no glyph from ${c.id}`);
    places[c.id] = place;
  }
  for (const c of Object.keys(places).sort((a, b) => places[a]! - places[b]!)) s = route(s, c);
  s = flyTo(s, 1800, -200, 100);
  s = readComms(s, { 'dialogue.pip.vault-heart': ['deed', 'ok'] });
  s = go(s, FARWATCH);
  s = talk(s, quill, []);
  if (s.dialogue?.node !== 'clearance') throw new Error(`Quill opens at ${s.dialogue?.node}, not the clearance`);
  s = say(s, 'accept');
  s = say(s, 'bye');
  if (!s.missions.completed.includes(VAULT) || s.flags['unlock.red-meridian'] !== true) throw new Error('6.3 did not complete');
  return s;
}

let s = chapterFiveDone();
s = distressDone(s);
s = hunt(at(accordDone(s), 1300, 400));
s = vaultDone(s);
// Home to the Lab's berth: a docked save, as autosave writes one.
s = flyTo(at(leave(s), lab.x, lab.y + lab.collisionRadius + 120), lab.x, lab.y, lab.dockRadius - 40);
s = must(must(s, { type: 'Dock', station: lab.id }), { type: 'SkipDocking' });
s = steps(calm(s), HOLD, 30);
if (s.dockedAt !== lab.id) throw new Error('not docked at Farwatch Lab');

const file = `tests/fixtures/save-v${SAVE_SCHEMA_VERSION}-chapter-six-done-at-farwatch.json`;
writeFileSync(file, `${encodeSave(s, 11, 1798000000000, content)}\n`);
console.log(`${file}: tick ${s.tick}, credits ${s.credits}, completed ${s.missions.completed.length}, active ${Object.keys(s.missions.active).join(',')}, comms ${s.comms.join(',')}`);
