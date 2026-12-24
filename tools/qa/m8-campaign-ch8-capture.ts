/**
 * node tools/qa/m8-campaign-ch8-capture.ts   (requires `npm run art:compile`; starts its own Vite dev server)
 *
 * Focused browser evidence for M8-CAMPAIGN T6b (chapter 8, the endings and the finale's words), not
 * `npm run qa:capture`. Headless Chromium at a landscape phone (844x390, touch, 3 device pixels per CSS pixel) and a
 * PC window (1280x720). Each shot loads a dev save written here at the moment it shows: chapters 1 to 6 done, 7.3's
 * outcome as flags (chapter 7 is T6a's), a Helix Specter, every lesson done, and the chapter 8 mission at the stage
 * named. Conversations are opened with the game's own commands before the save is written. Nothing on disk changes
 * but the captures.
 *
 * To docs/testing/evidence/m8-campaign-ch8/<view>/ (QA_OUT: another folder under the repository, M8-POLISH-01):
 * - 73-1-debrief: 7.3's debrief with Zekk-of-Nine at the Charter Ring, REPORT given (the coordinates page).
 * - 73-2-handoff: the conversation closed: 7.3 complete, 8.1 begun (M8-POLISH-01, the 7.3 to 8.1 handoff).
 * - 73-3-pip-note: the first queued call, PIP's 7.3 note (the coordinates, the late shipyards).
 * - 73-4-ool-call: PIP's note closed, the next call: Auntie Ool from Gatewatch, which 8.1 starts with.
 * - 81-1-gatewatch: 8.1 begun, at Gatewatch (Auntie Ool and Rill by the camp), the arrive stage.
 * - 81-2-mast: beside the north mast, the survey stage.
 * - 81-3-archivist: Archivist-7's first words at the Archive.
 * - 81-4-rent: Auntie Ool with the relay's parts and the fee aboard (RENT offered).
 * - 81-5-ring: at the ring, the gate stage.
 * - 82-1-power: the Heart Chamber at the south-west stabiliser, the power stage (arcs, sentries).
 * - 82-2-guardian: the third console lit, the Guardian awake.
 * - 82-4-guardian-jackal: the Guardian four minutes into a hunt by the fixture's Jackal (AC, railgun, spare ion on
 *   the main mount), flown by a simple pilot here (M8-POLISH-01: the retuned fight on screen).
 * - 82-3-record: the Heart's record, its second page (the reveal).
 * - 83-1-decision: the decision at the Heart with Archivist-7 and PIP (three choices after the council).
 * - 83-2-ending-open / -license / -seal: PIP's note for each ending.
 * - 83-3-finale-rock, -fleet, -numbers, -mara: home to Dock Nine with the open ending: DOCK completes 8.3, the scene
 *   opens with the real words.
 * Checks to capture-log.txt. Browser emulation is not device verification (masterplan §16.1). QA_PORT (4393).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { bundledFinale } from '../../src/content/finale.ts';
import { enemyIntent } from '../../src/domain/combat.ts';
import { applyCommand, FUEL_CELL, type Command } from '../../src/domain/commands.ts';
import { enemyWeapon } from '../../src/domain/encounters.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { guardingLimb } from '../../src/domain/parts.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, process.env['QA_OUT'] ?? 'docs/testing/evidence/m8-campaign-ch8');
const PORT = Number(process.env['QA_PORT'] ?? 4393);
const BASE = `http://127.0.0.1:${PORT}/`;
const content = bundledContent();
const finale = bundledFinale(content);
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
const GATE_M = 'mission.ch8.broken-gate';
const HEART_M = 'mission.ch8.heart-chamber';
const FUTURE_M = 'mission.ch8.future-of-the-reach';
const SIEGE_M = 'mission.ch7.siege-line';
const SIEGE_LINE = 'sector.red-meridian.siege-line';
const BROKEN = 'sector.terminus.broken-gate';
const ARCHIVE = 'sector.terminus.archive';
const HEART = 'sector.terminus.heart-chamber';
const DOCK_NINE = 'sector.anchor.dock-nine';
const R = (id: string): string => `resource.${id}`;
const W = (m: string): string => `module.weapon.${m}`;
const D = (m: string): string => `module.defence.${m}`;
const FIT = { 'weapon-1': W('autocannon-mk1'), 'weapon-2': W('autocannon-mk1'), 'weapon-3': W('railgun-mk1'), 'weapon-4': W('railgun-mk1'), 'utility-1': D('thermal-sink'), 'utility-2': D('shield-booster'), 'utility-3': D('armour-tile'), 'utility-4': D('thermal-sink') };

const log: string[] = [];
const problems: string[] = [];
const say = (line: string): void => {
  log.push(line);
  console.log(line);
};
const check = (ok: boolean, what: string): void => {
  say(`${ok ? 'PASS' : 'FAIL'} ${what}`);
  if (!ok) problems.push(what);
};

let n = 0;
function must(s: GameState, body: Record<string, unknown>): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.m8-ch8.${n++}` } as unknown as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}
const tick = (s: GameState, k = 1): GameState => {
  let t = s;
  for (let i = 0; i < k; i++) t = stepWorld(content, { ...t, encounter: { ...t.encounter, nextSpawnTick: null } }, HOLD).state;
  return t;
};
const contact = (sec: string, id: string) => content.sectors.get(sec)!.contacts.find((c) => c.id === id)!;
const landmark = (sec: string, id: string) => content.sectors.get(sec)!.landmarks.find((l) => l.id === id)!;

/** Chapters 1 to 6 done with their rewards, chapter 7 done with 7.3's outcome as flags, a Specter, every lesson done; the given chapter 8 missions done. */
function base(done: readonly string[], extra: readonly string[] = [], siegeOpen = false): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  // Chapter 7 done too (8.1 needs 7.3, M8-CAMPAIGN merge); its outcome is the flags below, not its routes' effects.
  // `siegeOpen` (M8-POLISH-01): 7.3 not yet done and its reward (unlock.terminus) not yet given, for the handoff.
  const completed = [...content.missions.values()].filter((m) => m.chapter <= 7 && !(siegeOpen && m.id === SIEGE_M)).map((m) => m.id).concat(done);
  const flags: Record<string, true> = {};
  for (const id of completed) {
    const m = content.missions.get(id)!;
    if (m.chapter === 7) continue;
    for (const e of [...m.rewards, ...m.stages.flatMap((st) => [...st.effects, ...(st.routes[0]?.effects ?? [])])]) {
      if (e.type === 'flag') flags[e.key] = true;
      if (e.type === 'blueprint') flags[`blueprint.${e.plan}`] = true;
    }
  }
  for (const f of ['deed.first-claim', 'unlock.terminus', 'pledge.union', 'siege.by-truce', 'affinity.opened', 'unlock.red-meridian', 'unlock.capital-projects', ...extra]) flags[f] = true;
  if (siegeOpen) delete flags['unlock.terminus'];
  const modules: Record<string, string> = {};
  const fit: Record<string, string> = {};
  Object.entries(FIT).forEach(([slot, m], i) => {
    modules[`module-instance.${300 + i}`] = m;
    fit[slot] = `module-instance.${300 + i}`;
  });
  s = { ...s, credits: 48_000, flags: { ...s.flags, ...flags }, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) }, hullId: 'hull.helix.specter', shipName: 'Specter', modules, fit, fitVersion: s.fitVersion + 1, missions: { active: {}, completed, pinned: null } };
  const stats = shipStats(content, s);
  return { ...s, cargo: { [FUEL_CELL]: 6 }, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
}
/** Placed at (x, y) in a sector, the mission at a stage (started, pinned). */
function placed(s0: GameState, sector: string, x: number, y: number, mission: string, stage: number, heading = 0): GameState {
  let s = enterSector(content, s0, sector, x, y, heading, []);
  s = tick({ ...s, comms: [], encounter: { ...s.encounter, nextSpawnTick: null }, ship: { ...s.ship, x, y, vx: 0, vy: 0, heading } }, 2);
  const active = s.missions.active[mission];
  if (!active) throw new Error(`${mission} did not start`);
  return { ...s, comms: [], missions: { ...s.missions, pinned: mission, active: { ...s.missions.active, [mission]: { ...active, stage } } } };
}
const talkTo = (s: GameState, sec: string, id: string, answers: readonly string[] = []): GameState => {
  const c = contact(sec, id);
  let t = { ...s, ship: { ...s.ship, x: c.x - 60, y: c.y + 40, vx: 0, vy: 0 } };
  t = must(t, { type: 'Talk', contact: id });
  for (const a of answers) t = must(t, { type: 'ResolveChoice', dialogue: t.dialogue!.id, node: t.dialogue!.node, choice: a });
  return t;
};
const comms = (s: GameState, dialogue: string, answers: readonly string[] = []): GameState => {
  let t = must({ ...s, comms: [dialogue] }, { type: 'OpenComms' });
  for (const a of answers) t = must(t, { type: 'ResolveChoice', dialogue: t.dialogue!.id, node: t.dialogue!.node, choice: a });
  return t;
};

/** 7.3 at its debrief stage beside Zekk-of-Nine, REPORT given: the flag that completes 7.3 is set, the coordinates page open. */
function debriefed(): GameState {
  const zekk = contact(SIEGE_LINE, 'contact.zekk-charter');
  const stage = content.missions.get(SIEGE_M)!.stages.findIndex((st) => st.id === 'debrief');
  return talkTo(placed(base([], ['meridian.charter', 'siege.begun', 'siege.standoff-over'], true), SIEGE_LINE, zekk.x - 60, zekk.y + 40, SIEGE_M, stage), SIEGE_LINE, 'contact.zekk-charter', ['report']);
}
/** The coordinates page closed and a few ticks flown: 7.3 completes and 8.1 starts (its call from Auntie Ool queued). */
function handedOff(): GameState {
  const s = debriefed();
  return tick(must(s, { type: 'ResolveChoice', dialogue: s.dialogue!.id, node: s.dialogue!.node, choice: 'bye' }), 3);
}

const MINUTE = 60 * 30;
const GUARDIAN = 'enemy.meridian.guardian';
const GUARDIAN_POST = 'encounter.heart-guardian';
/**
 * A plain hunt pilot (after tests/integration/campaign-helpers.ts hunt, which needs Vitest): escorts first, then the
 * vane guarding the core, then the core; it keeps out of the core's heat and, below 30% hull, is repaired where it is
 * (a picture of the fight, not its pacing: tests/integration/guardian-balance.test.ts measures that).
 */
function huntFor(start: GameState, ticks: number): GameState {
  let s = start;
  for (let t = 0; t < ticks; t++) {
    const boss = s.encounter.enemy;
    const stats = shipStats(content, s);
    let input: FlightInput;
    if (s.combat.hull < stats.hullMax * 1000 * 0.3) s = { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
    if (boss !== null) {
      const def = content.enemies.get(boss.def)!;
      const escort = s.encounter.wing.filter((e) => e.group === `escort:${boss.id}` && e.mode !== 'flee')[0];
      const target = escort ?? boss;
      if (s.target !== target.id) s = must(s, { type: 'SelectTarget', target: target.id });
      if (!s.combat.firing) s = must(s, { type: 'SetFiring', firing: true });
      const aim = (target === boss ? guardingLimb(s, boss.id) : null) ?? target;
      const bx = boss.x - s.ship.x;
      const by = boss.y - s.ship.y;
      const bd = Math.hypot(bx, by) || 1;
      const tx = aim.x - s.ship.x;
      const ty = aim.y - s.ship.y;
      const td = Math.hypot(tx, ty) || 1;
      const intent = enemyIntent(boss, def, s.tick);
      const gun = enemyWeapon(def, boss);
      if (gun.dps >= 20 && (intent === 'charging' || intent === 'firing') && bd < gun.range + 25) input = { thrust: { x: -bx / bd, y: -by / bd }, brake: false };
      else input = td > stats.weaponMinRange - 12 ? { thrust: { x: tx / td, y: ty / td }, brake: false } : { thrust: { x: (tx / td) * 0.2, y: (ty / td) * 0.2 }, brake: true };
    } else {
      const post = s.encounter.scripted.find((e) => e.id === GUARDIAN_POST);
      if (!post) break;
      const dx = post.x - s.ship.x;
      const dy = post.y - s.ship.y;
      const d = Math.hypot(dx, dy) || 1;
      input = { thrust: { x: dx / d, y: dy / d }, brake: false };
    }
    const r = Math.hypot(s.ship.x, s.ship.y);
    if (r < 340) input = { thrust: { x: s.ship.x / (r || 1), y: s.ship.y / (r || 1) }, brake: false };
    s = stepWorld(content, { ...s, encounter: { ...s.encounter, nextSpawnTick: null } }, input).state;
  }
  return s;
}
/** The Heart powered and the Guardian awake, flown by the fixture's Jackal (its own AC and railgun, the spare ion on the main mount). */
function jackalAtGuardian(): GameState {
  let s = placed(base([GATE_M], ['terminus.prism']), HEART, -1039, 660, HEART_M, 0);
  const v = content.vaults.get('vault.terminus.heart')!;
  for (const c of v.sequence) {
    const at = v.consoles.find((x) => x.id === c)!;
    s = must({ ...s, ship: { ...s.ship, x: at.x, y: at.y + 60, vx: 0, vy: 0 } }, { type: 'RouteVaultPower', vault: v.id, console: c });
  }
  const jackal = { 'weapon-1': W('autocannon-mk1'), 'weapon-2': W('railgun-mk1'), 'extra-2': W('ion-cannon-mk1'), 'utility-1': D('thermal-sink'), 'utility-2': D('shield-booster'), 'utility-3': D('armour-tile') };
  const modules: Record<string, string> = {};
  const fit: Record<string, string> = {};
  Object.entries(jackal).forEach(([slot, m], i) => {
    modules[`module-instance.${900 + i}`] = m;
    fit[slot] = `module-instance.${900 + i}`;
  });
  s = { ...s, hullId: 'hull.ragline.jackal', shipName: 'Jackal', modules, fit, fitVersion: s.fitVersion + 1, ship: { ...s.ship, x: -1500, y: 0, vx: 0, vy: 0 } };
  const stats = shipStats(content, s);
  return { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
}

/** `pages`: Continue taps before the shot (to a conversation's last page, where its choices are). */
interface Shot { readonly name: string; readonly state: () => GameState; readonly waitMs?: number; readonly expect?: RegExp; readonly pages?: number }

const SHOTS: readonly Shot[] = [
  { name: '73-1-debrief', state: debriefed, expect: /Terminus/ },
  { name: '73-2-handoff', state: handedOff, waitMs: 1500, expect: /Broken Gate|Gatewatch|8\.1/ },
  { name: '73-3-pip-note', state: () => must(handedOff(), { type: 'OpenComms' }), expect: /Siege Line: logged/ },
  { name: '73-4-ool-call', state: () => comms(must(must(handedOff(), { type: 'OpenComms' }), { type: 'ResolveChoice', dialogue: 'dialogue.pip.chapter-seven', node: 'note', choice: 'ok' }), 'dialogue.auntie-ool.gatewatch-call'), expect: /Auntie Ool/ },
  { name: '81-1-gatewatch', state: () => placed(base([]), BROKEN, -1820, -380, GATE_M, 0, 2.6), expect: /Gatewatch/ },
  { name: '81-2-mast', state: () => { const m = landmark(BROKEN, 'landmark.broken-gate.mast-north'); return placed(base([], ['visited.station.terminus.gatewatch']), BROKEN, m.x - 260, m.y + 40, GATE_M, 1, 1.57); }, expect: /mast/i },
  { name: '81-3-archivist', state: () => talkTo(placed(base([], ['gate.beacons-lit']), ARCHIVE, -200, 600, GATE_M, 2), ARCHIVE, 'contact.archivist-7'), expect: /Archivist-7/ },
  { name: '81-4-rent', state: () => { const s = placed(base([], ['gate.beacons-lit', 'archive.authenticated']), BROKEN, -2100, -200, GATE_M, 4); return talkTo({ ...s, cargo: { ...s.cargo, [R('relic-core')]: 3, [R('phase-matrix')]: 2 } }, BROKEN, 'contact.auntie-ool-gate'); }, pages: 2, expect: /Rent the Choir's relay/ },
  { name: '81-5-ring', state: () => placed(base([], ['gate.beacons-lit', 'archive.authenticated', 'relay.rented']), BROKEN, 4500, 120, GATE_M, 5, 1.57), expect: /ring/i },
  { name: '82-1-power', state: () => placed(base([GATE_M], ['terminus.prism']), HEART, -1100, 760, HEART_M, 0, 0.5), waitMs: 1500 },
  {
    name: '82-2-guardian',
    state: () => {
      let s = placed(base([GATE_M], ['terminus.prism']), HEART, -1039, 660, HEART_M, 0);
      const v = content.vaults.get('vault.terminus.heart')!;
      for (const c of v.sequence) {
        const at = v.consoles.find((x) => x.id === c)!;
        s = must({ ...s, ship: { ...s.ship, x: at.x, y: at.y + 60, vx: 0, vy: 0 } }, { type: 'RouteVaultPower', vault: v.id, console: c });
      }
      return tick({ ...s, ship: { ...s.ship, x: 360, y: 150, vx: 0, vy: 0, heading: 3.55 } }, 3);
    },
    waitMs: 3500,
  },
  { name: '82-4-guardian-jackal', state: () => huntFor(jackalAtGuardian(), 4 * MINUTE), waitMs: 1500, expect: /Guardian/ },
  { name: '82-3-record', state: () => comms(placed(base([GATE_M, HEART_M], ['heart.powered', 'guardian.hunted', 'guardian.over', 'heart.provenance']), HEART, 0, 400, FUTURE_M, 0), 'dialogue.archivist.heart-record', ['listen']), expect: /home world/ },
  { name: '83-1-decision', state: () => talkTo(placed(base([GATE_M, HEART_M], ['reach.council-heard', 'heart.provenance']), HEART, -300, 100, FUTURE_M, 1), HEART, 'contact.archivist-7-heart', ['pip']), expect: /Open|Seal/ },
  ...(['open', 'license', 'seal'] as const).map((e) => ({ name: `83-2-ending-${e}`, state: () => comms(placed(base([GATE_M, HEART_M], ['reach.council-heard', `ending.${e}`, 'reach.decided']), HEART, -300, 100, FUTURE_M, 2), `dialogue.pip.ending-${e}`) })),
];

const VIEWS = [
  { name: 'phone-844x390', width: 844, height: 390, dpr: 3, touch: true },
  { name: 'pc-1280x720', width: 1280, height: 720, dpr: 1, touch: false },
] as const;
type View = (typeof VIEWS)[number];

async function waitFor(server: ChildProcess): Promise<void> {
  for (let i = 0; i < 160; i++) {
    if (server.exitCode !== null) throw new Error(`vite exited (code ${server.exitCode})`);
    try {
      if ((await fetch(BASE)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`vite did not start on ${BASE}`);
}

const newContext = (browser: Browser, v: View): Promise<BrowserContext> => browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.dpr, hasTouch: v.touch, isMobile: v.touch });

async function open(ctx: BrowserContext, state: GameState, errors: string[]): Promise<Page> {
  const save = encodeSave(state, 1000, Date.now(), content);
  const checked = decodeSave(save, content);
  if (!checked.ok) throw new Error(`the QA save does not load: ${checked.code} ${checked.detail}`);
  const first = await ctx.newPage();
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 120_000 });
  await first.evaluate(
    (value) =>
      new Promise<void>((done, fail) => {
        const req = indexedDB.open('beltborn', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('saves');
        req.onsuccess = () => {
          const tx = req.result.transaction('saves', 'readwrite');
          tx.objectStore('saves').put(value, 'save.slot-a');
          tx.objectStore('saves').put(value, 'save.slot-b');
          tx.oncomplete = () => done();
          tx.onerror = () => fail(tx.error);
        };
        req.onerror = () => fail(req.error);
      }),
    save,
  );
  await first.close();
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
  });
  await page.goto(`${BASE}?e2e=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 120_000 });
  await page.waitForTimeout(1200);
  return page;
}
const press = async (page: Page, v: View, selector: string): Promise<void> => (v.touch ? page.tap(selector) : page.click(selector));
const visibleText = (page: Page): Promise<string> => page.evaluate(() => document.body.innerText);

async function finalePath(browser: Browser, v: View, dir: string, errors: string[]): Promise<void> {
  const ctx = await newContext(browser, v);
  const dock = content.sectors.get(DOCK_NINE)!.stations.find((x) => x.id === 'station.anchor.dock-nine')!;
  let s = placed(base([GATE_M, HEART_M], ['reach.council-heard', 'ending.open', 'reach.decided', 'crown.by-hold', 'yard.first-kept', 'guardian.hunted', 'glass.calmed']), DOCK_NINE, dock.x - dock.dockRadius + 60, dock.y, FUTURE_M, 2);
  s = must({ ...s, flags: { ...s.flags, [`seen.${dock.id}`]: true } }, { type: 'SelectTarget', target: dock.id });
  const page = await open(ctx, s, errors);
  await press(page, v, '#btn-action');
  await page.waitForFunction(() => { const n = document.getElementById('finale'); return n !== null && !n.hidden; }, null, { timeout: 30_000 });
  await page.waitForTimeout(900);
  const caption = await page.evaluate(() => document.querySelector('#finale .fn-caption')?.textContent ?? '');
  check(caption.includes(finale.firstRock.pip!.text), `${v.name}: the finale opens on PIP's real line over the first rock ("${caption.trim()}")`);
  await page.screenshot({ path: join(dir, '83-3-finale-rock.png') });
  await press(page, v, '#finale-next');
  await page.waitForTimeout(1300);
  await page.screenshot({ path: join(dir, '83-3-finale-fleet.png') });
  await press(page, v, '#finale-next');
  await page.waitForTimeout(700);
  const text = await visibleText(page);
  check(text.includes(finale.endings.open!), `${v.name}: the numbers card says the open ending's sentence`);
  await page.screenshot({ path: join(dir, '83-3-finale-numbers.png') });
  await press(page, v, '#finale-hear');
  await page.waitForTimeout(700);
  const line = await page.evaluate(() => document.querySelector('#finale .fn-line')?.textContent ?? '');
  check(line === finale.retrospective.find((l) => l.slot === 'opening')!.text, `${v.name}: Mara's first line is the pass's opening ("${line}")`);
  await page.screenshot({ path: join(dir, '83-3-finale-mara.png') });
  await ctx.close();
}

/** The handoff in the domain, before any picture (M8-POLISH-01). */
function handoffChecks(): void {
  const d = debriefed();
  check(d.flags['siege.debrief'] === true && d.dialogue?.node === 'coordinates', 'domain: REPORT sets siege.debrief and opens the coordinates page');
  const h = handedOff();
  check(h.missions.completed.includes(SIEGE_M), 'domain: 7.3 is complete after the debrief');
  check(h.flags['unlock.terminus'] === true, "domain: 7.3's reward unlock.terminus is given");
  check(h.missions.active[GATE_M] !== undefined, 'domain: 8.1 The Broken Gate has begun');
  check(h.comms.includes('dialogue.auntie-ool.gatewatch-call'), "domain: Auntie Ool's call is queued");
  const g = huntFor(jackalAtGuardian(), 4 * MINUTE);
  const boss = g.encounter.enemy;
  say(`  guardian after 4 min of the Jackal's hunt: ${boss ? `phase ${boss.phase}, hull ${Math.round(boss.hull / 1000)}` : 'not engaged'}`);
  check(boss !== null && boss.def === GUARDIAN, 'domain: the Jackal is fighting the Guardian four minutes in');
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  handoffChecks();
  const vite = join(dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin/vite.js');
  const server = spawn(process.execPath, [vite, '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const browser = await chromium.launch();
  try {
    await waitFor(server);
    for (const v of VIEWS) {
      if (process.env['QA_ONLY'] && !v.name.startsWith(process.env['QA_ONLY'])) continue;
      const dir = join(OUT, v.name);
      mkdirSync(dir, { recursive: true });
      const errors: string[] = [];
      say(`== ${v.name}`);
      for (const shot of SHOTS) {
        const ctx = await newContext(browser, v);
        const page = await open(ctx, shot.state(), errors);
        await page.waitForTimeout(shot.waitMs ?? 600);
        for (let k = 0; k < (shot.pages ?? 0); k++) {
          await press(page, v, '#btn-continue');
          await page.waitForTimeout(400);
        }
        const text = await visibleText(page);
        if (shot.expect) check(shot.expect.test(text), `${v.name}: ${shot.name} shows ${shot.expect}`);
        await page.screenshot({ path: join(dir, `${shot.name}.png`) });
        say(`  ${shot.name}: ${text.replace(/\s+/g, ' ').slice(0, 220)}`);
        await ctx.close();
      }
      await finalePath(browser, v, dir, errors);
      check(errors.length === 0, `${v.name}: no page errors${errors.length ? ` (${[...new Set(errors)].join(' | ')})` : ''}`);
    }
  } finally {
    await browser.close();
    server.kill();
  }
  say(problems.length === 0 ? 'ALL PASS' : `${problems.length} FAILED`);
  writeFileSync(join(OUT, 'capture-log.txt'), `${log.join('\n')}\n`);
  if (problems.length > 0) process.exitCode = 1;
}

await main();
