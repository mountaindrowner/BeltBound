/**
 * node tools/qa/m7-words-02-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * M7-WORDS-02 evidence (Arcshell, the shield word, and the measured-magic opening; narrative/passes/2026-12-07-magitech-voice/),
 * focused (not `npm run qa:capture`), adapted from tools/qa/m7-words-capture.ts: prepared saves loaded into the
 * production build in headless Chromium at a landscape phone (844x390, touch, 2 device pixels per CSS pixel) and a PC
 * window (1280x720). Per scenario a full still and crops, to docs/testing/evidence/m7-words-02/ (or `out-dir`):
 * - hud-arcshell / target-arcshell: in a fight with a Red Wake skirmisher selected: the vitals (the bar is an icon; its screen-reader
 *   text reads `arcshell n/m`), then the target details its info button opens (`Arcshell n/m`, its defence line);
 * - ship-arcshell: the Ship page's stat bars (`Arcshell 60/60` style);
 * - workshop-booster: the docked Workshop with the Arcshell booster selected, its description in the detail pane;
 * - spell-refused: a Jackal with Arc chain and Fold socketed, its arcshell at 1, the first spell button tapped: the
 *   refusal toast (`Arcshell too low: needs N`) and the greyed button;
 * - intro-01 / intro-02: the story intro's first two slides, typed out (title, New game, then the slides as they run).
 * Read-only: saves are built through the game's own pure functions and put in its IndexedDB; buttons are pressed as a
 * player would. QA_PORT picks the preview port (4194). Browser emulation is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { Raster } from '../art/lib/raster.ts';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { enemyRhythm } from '../../src/domain/encounters.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { INTRO_BEATS } from '../../src/render/intro-script.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-words-02'));
const PORT = Number(process.env['QA_PORT'] ?? 4194);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
const SHALE = 'sector.anchor.shale-belt';
const KESTREL = 'hull.union.kestrel';
const JACKAL = 'hull.ragline.jackal';
const AC = 'module.weapon.autocannon-mk1';
const BOOSTER = 'module.defence.shield-booster';
const ARC = 'module.sigil.arc-chain';
const FOLD = 'module.sigil.fold';
const SKIRMISHER = 'enemy.red-wake.skirmisher';

if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
let cmdId = 0;

type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;

function must(s: GameState, body: Body): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.m7-words-02.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${body.type}: ${r.code}`);
  return r.value.state;
}

const learned = (s: GameState): GameState => ({ ...s, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } });

/** A pilot past onboarding in the Shale Belt on `hull` with `fit` (slot to module); no spawns, full hull and arcshell. */
function pilot(hull: string, fit: Readonly<Record<string, string>>): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  s = { ...s, flags: { ...s.flags, 'deed.first-claim': true, 'unlock.cinder': true } };
  s = enterSector(content, s, SHALE, -1500, 1350, 0, []);
  const modules: Record<string, string> = { ...s.modules };
  const slots: Record<string, string> = {};
  Object.entries(fit).forEach(([slot, module], i) => {
    modules[`module-instance.${900 + i}`] = module;
    slots[slot] = `module-instance.${900 + i}`;
  });
  s = { ...s, hullId: hull, modules, fit: slots, fitVersion: s.fitVersion + 1, target: null, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(content, s);
  return learned({ ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } });
}

/** A Red Wake skirmisher close by on the attack, selected (between its shots, so the frame is calm). */
function withRaider(s: GameState): GameState {
  const d = content.enemies.get(SKIRMISHER)!;
  const base: EnemyState = { id: 'enemy.instance.70', def: d.id, x: s.ship.x + 170, y: s.ship.y - 90, heading: Math.atan2(-170, -90), hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
  const r = enemyRhythm(d, base);
  const enemy = { ...base, cycle: r.charge + r.fire };
  return { ...s, target: enemy.id, encounter: { ...s.encounter, enemy, wing: [], nextEnemy: 71 } };
}

const fight = (): GameState => withRaider(pilot(KESTREL, { 'weapon-1': AC }));

/** The Jackal with two spell sigils, in a fight, its arcshell down to one point and just hit (no recharge yet). */
function spellLow(): GameState {
  const s = withRaider(pilot(JACKAL, { 'sigil-1': ARC, 'sigil-2': FOLD }));
  return { ...s, combat: { ...s.combat, shield: 1000, lastHitTick: s.tick } };
}

/** Docked at Dock Nine with credits (the Workshop sells the Arcshell booster). */
function docked(): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  const dock = content.sectors.get(s.sectorId)!.stations[0]!;
  s = { ...s, credits: 60_000, ship: { ...s.ship, x: dock.x, y: dock.y + dock.dockRadius - 20, vx: 0, vy: 0 } };
  s = must(must(s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
  return learned(s);
}

interface Press {
  readonly selector: string;
  readonly optional?: boolean;
}
interface Scenario {
  readonly name: string;
  readonly state: () => GameState;
  readonly presses?: readonly Press[];
  readonly reveal?: string;
  readonly at: number;
  readonly crops: readonly string[];
  /** Words that must be on screen (the page's text, or the screen-reader vitals line) for the shot to count. */
  readonly expect: readonly string[];
}

const SCENARIOS: readonly Scenario[] = [
  { name: 'hud-arcshell', state: fight, at: 700, crops: ['#status', '#target-card'], expect: ['arcshell '] },
  { name: 'target-arcshell', state: fight, presses: [{ selector: '#btn-info' }], at: 300, crops: ['#target-info'], expect: ['arcshell ', 'Arcshell ', 'arcshells'] },
  { name: 'ship-arcshell', state: fight, presses: [{ selector: '#btn-pause' }, { selector: '#btn-ship' }], at: 0, crops: ['#panel .stat-bars'], expect: ['Arcshell '] },
  { name: 'workshop-booster', state: docked, presses: [{ selector: '#tab-workshop' }, { selector: '#panel [data-socket="utility-1"]', optional: true }, { selector: `#panel [data-offer="${BOOSTER}"]` }], reveal: '#panel .ld-detail', at: 0, crops: ['#panel .ld-detail'], expect: ['Arcshell booster', 'arcshell emitter'] },
  { name: 'spell-refused', state: spellLow, presses: [{ selector: '#btn-spell-1' }], at: 150, crops: ['#toast', '#btn-spell-1'], expect: ['Arcshell too low: needs'] },
];

const VIEWS = [
  { name: 'phone', viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  { name: 'pc', viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, hasTouch: false, isMobile: false },
] as const;
type View = (typeof VIEWS)[number];

async function waitForServer(server: ReturnType<typeof spawn>): Promise<void> {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw new Error(`vite preview exited (code ${server.exitCode}); is port ${PORT} in use?`);
    try {
      if ((await fetch(BASE)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`vite preview did not start on ${BASE}`);
}

async function injectSave(page: Page, text: string): Promise<void> {
  await page.evaluate(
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
    text,
  );
}

async function openWith(context: BrowserContext, save: string, errors: string[]): Promise<Page> {
  const first = await context.newPage();
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
  await injectSave(first, save);
  await first.close();
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(`${BASE}?e2e=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
  return page;
}

/** A crop of `selector`, padded and scaled up for reading (nearest pixel), or null when it is not on screen. */
async function cropOf(page: Page, view: View, selector: string): Promise<Buffer | null> {
  const vp = page.viewportSize()!;
  const box = await page.locator(selector).first().boundingBox().catch(() => null);
  if (box === null) return null;
  const pad = 4;
  const x = Math.max(0, Math.floor(box.x - pad));
  const y = Math.max(0, Math.floor(box.y - pad));
  const clip = { x, y, width: Math.min(vp.width - x, Math.ceil(box.width + 2 * pad)), height: Math.min(vp.height - y, Math.ceil(box.height + 2 * pad)) };
  const scale = Math.max(1, Math.min(4, Math.floor(640 / (clip.width * view.deviceScaleFactor))));
  return Raster.fromPng(await page.screenshot({ clip })).scaled(scale).toPng();
}

async function scenarios(browser: Browser, view: View, log: string[], errors: string[], failures: string[]): Promise<void> {
  for (const sc of SCENARIOS) {
    const prefix = `${view.name}-${sc.name}`;
    const context = await browser.newContext({ viewport: view.viewport, deviceScaleFactor: view.deviceScaleFactor, hasTouch: view.hasTouch, isMobile: view.isMobile, reducedMotion: 'no-preference' });
    const page = await openWith(context, encodeSave(sc.state(), 1000, Date.now()), errors);
    for (const press of sc.presses ?? []) {
      const target = page.locator(press.selector).first();
      if (press.selector.startsWith('#btn-spell')) await target.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => undefined);
      if ((await target.count()) === 0 || !(await target.isVisible())) {
        if (press.optional === true) {
          log.push(`${prefix}: no ${press.selector} (optional, skipped)`);
          continue;
        }
        throw new Error(`${prefix}: ${press.selector} is missing`);
      }
      // A greyed spell button is aria-disabled, not disabled: a player's tap still reaches it (force skips Playwright's check).
      const force = press.selector.startsWith('#btn-spell');
      await (view.hasTouch ? target.tap({ force }) : target.click({ force }));
      await page.waitForTimeout(350);
    }
    if (sc.reveal !== undefined) await page.locator(sc.reveal).first().scrollIntoViewIfNeeded({ timeout: 3_000 }).catch(() => log.push(`${prefix}: no ${sc.reveal} to reveal`));
    await page.waitForFunction(() => !document.body.hasAttribute('data-monitor-fx'), undefined, { timeout: 5_000 }).catch(() => undefined);
    if (sc.at > 0) await page.waitForTimeout(sc.at);
    writeFileSync(join(OUT, `${prefix}.png`), await page.screenshot());
    for (const [i, selector] of sc.crops.entries()) {
      const png = await cropOf(page, view, selector);
      if (png === null) log.push(`${prefix}: no ${selector} on screen (crop skipped)`);
      else writeFileSync(join(OUT, `${prefix}-crop${i + 1}.png`), png);
    }
    const seen = await page.evaluate(() => ({ vitals: document.querySelector('#hull-text')?.textContent ?? '', toast: document.querySelector('#toast-text')?.textContent ?? '', text: document.body.innerText }));
    const all = `${seen.text}\n${seen.vitals}\n${seen.toast}`;
    const missing = sc.expect.filter((w) => !all.includes(w));
    if (missing.length > 0) failures.push(`${prefix}: not on screen: ${missing.join(', ')}`);
    const lines = seen.text.split('\n').filter((l) => sc.expect.some((w) => l.includes(w))).slice(0, 4);
    log.push(`${prefix}: vitals (screen reader) "${seen.vitals}"; toast "${seen.toast}"; lines with the words: ${lines.map((l) => JSON.stringify(l.slice(0, 160))).join(' / ') || 'none'}`);
    await context.close();
  }
}

/** The story intro's first two slides, each once typed out: title, New game, then the slides as they run. */
async function intro(browser: Browser, view: View, log: string[], errors: string[], failures: string[]): Promise<void> {
  const context = await browser.newContext({ viewport: view.viewport, deviceScaleFactor: view.deviceScaleFactor, hasTouch: view.hasTouch, isMobile: view.isMobile, reducedMotion: 'no-preference' });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${view.name}/intro: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`${view.name}/intro: ${m.text()}`);
  });
  await page.goto(`${BASE}?e2e=1&intro=1`);
  await page.waitForFunction(() => document.body.dataset['front'] === 'press', undefined, { timeout: 20_000 });
  await page.waitForTimeout(800);
  const x = view.viewport.width * 0.7;
  const y = view.viewport.height * 0.45;
  if (view.hasTouch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  await page.waitForFunction(() => document.body.dataset['front'] === 'menu', undefined, { timeout: 10_000 });
  await page.locator('#title-new').click();
  await page.waitForFunction(() => document.body.dataset['front'] === 'intro', undefined, { timeout: 10_000 });
  // Slides counted from 01 (the history montage, M7-INTRO-MONTAGE, plays first; up to about 40 s untouched).
  const first = INTRO_BEATS.findIndex((b) => b.id === 'scene.intro.01-reach');
  for (const slide of [0, 1]) {
    const beat = first + slide;
    const text = INTRO_BEATS[beat]!.text;
    await page.waitForFunction((b) => document.body.dataset['introBeat'] === String(b), beat, { timeout: 60_000 });
    // Typed out: the plate's typed part holds the whole line (the gate has failed on slide 02 by then).
    await page.waitForFunction((n) => (document.querySelector('#intro-plate .intro-text')?.textContent ?? '').length >= n && (document.querySelector('.intro-rest')?.textContent ?? 'x') === '', text.length, { timeout: 15_000 }).catch(() => log.push(`${view.name}-intro-0${slide + 1}: the line did not finish typing in 15 s`));
    await page.waitForTimeout(400);
    const prefix = `${view.name}-intro-0${slide + 1}`;
    writeFileSync(join(OUT, `${prefix}.png`), await page.screenshot());
    const png = await cropOf(page, view, '#intro-plate');
    if (png !== null) writeFileSync(join(OUT, `${prefix}-crop1.png`), png);
    const shown = await page.evaluate(() => ({ text: (document.querySelector('#intro-plate .intro-text') as HTMLElement | null)?.innerText ?? '', plate: document.querySelector('#intro-plate')?.getBoundingClientRect().toJSON() as { height: number; top: number } | undefined }));
    const lines = text.split('\n');
    const missing = lines.filter((l) => !shown.text.includes(l));
    if (missing.length > 0) failures.push(`${prefix}: not on the plate: ${missing.join(' | ')}`);
    log.push(`${prefix}: plate ${Math.round(shown.plate?.height ?? 0)} px tall at y ${Math.round(shown.plate?.top ?? 0)}; text ${JSON.stringify(shown.text)}`);
  }
  await context.close();
}

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  const failures: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    for (const view of VIEWS) {
      await scenarios(browser, view, log, errors, failures);
      await intro(browser, view, log, errors, failures);
    }
    await browser.close();
  } finally {
    server.kill();
  }
  log.push(errors.length === 0 ? 'console errors: none' : `console errors: ${errors.join(' | ')}`);
  log.push(failures.length === 0 ? 'expected words: all on screen' : `MISSING: ${failures.join(' | ')}`);
  writeFileSync(join(OUT, 'capture-log.txt'), log.join('\n') + '\n');
  console.log(log.join('\n'));
  if (failures.length > 0) process.exitCode = 1;
}

await main();
