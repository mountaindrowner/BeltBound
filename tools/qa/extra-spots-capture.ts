/**
 * node tools/qa/extra-spots-capture.ts   (requires a prior `npm run build`)
 *
 * M6-HARDPOINTS-02 evidence, focused (not `npm run qa:capture`): the production build in headless Chromium at a
 * landscape phone (844x390, touch, 2 device pixels per CSS pixel) and a PC window (1280x720). To
 * docs/testing/evidence/m6-hardpoints-02/:
 * - workshop: a Jackal docked at Dock Nine (two starboard guns, a spare autocannon in the locker, 20,000 Cr). The
 *   Workshop tab is tapped, then the padlock on extra-1 (its fee), Open (the confirm), Open again (the yard opens it
 *   through the OpenExtraSpot command), then the spare autocannon fitted there like any socket. A still at each step,
 *   and a contact sheet per view (`<view>-workshop-sheet.png`).
 * - blocked: the same Jackal with 1,000 Cr: the Open button is disabled with its reason.
 * - lesson: the same Jackal with every other lesson learned: PIP's lesson card pointing at a padlock, then its "Why?".
 * - flight: the state the Workshop run left behind (read back from the page, not rebuilt), undocked in open Shale
 *   space with a raider off the port bow, where only the turret on extra-1 bears (the Jackal's built-in guns are
 *   starboard), and again off the starboard bow (all three). A full still and a frame strip round the ship
 *   (`<view>-flight-<side>-strip.png`), with the raider's shield and hull logged so the hits show in numbers.
 * Read-only: saves go into the game's IndexedDB and the page is only watched (?e2e=1 probe); every purchase is a tap.
 * QA_PORT picks the preview port (4186). Browser emulation is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { enemyRhythm } from '../../src/domain/encounters.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m6-hardpoints-02');
const PORT = Number(process.env['QA_PORT'] ?? 4186);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
const SHALE = 'sector.anchor.shale-belt';
const AC = 'module.weapon.autocannon-mk1';
const PL = 'module.weapon.pulse-laser-mk1';
const SPOT = 'extra-1';

if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
let cmdId = 0;
type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;
function must(s: GameState, body: Body): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.extra-spots.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${body.type}: ${r.code} ${r.detail}`);
  return r.value.state;
}

/** Every lesson learned but `except`, so no card covers the Workshop unless asked for. */
function lessons(s: GameState, except: string | null): GameState {
  return { ...s, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id).filter((id) => id !== except) } };
}

/** A Jackal docked at Dock Nine, bought and fitted through the commands: AC and PL on its starboard guns, a spare AC. */
function dockedJackal(credits: number): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  const dock = content.sectors.get(s.sectorId)!.stations[0]!;
  s = { ...s, credits: 60_000, ship: { ...s.ship, x: dock.x, y: dock.y + dock.dockRadius - 20, vx: 0, vy: 0 } };
  s = must(must(s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
  s = must(s, { type: 'BuyHull', hull: 'hull.ragline.jackal' });
  s = must(s, { type: 'SwitchShip', ship: s.hangar.find((h) => h.hullId === 'hull.ragline.jackal')!.id });
  for (const [slot, module] of [['weapon-1', AC], ['weapon-2', PL], [null, AC]] as const) {
    s = must(s, { type: 'BuyModule', module });
    if (slot !== null) s = must(s, { type: 'Install', slot, instance: `module-instance.${s.nextInstance - 1}`, expectedFitVersion: s.fitVersion });
  }
  return { ...s, credits };
}

/** `s` (as the page left it) undocked in open Shale space heading north, a skirmisher `dx`,`dy` away, selected, guns on. */
function flight(s0: GameState, dx: number, dy: number): GameState {
  let s: GameState = { ...s0, dockedAt: null };
  s = enterSector(content, s, SHALE, -1500, 1350, 0, []);
  const d = content.enemies.get('enemy.red-wake.skirmisher')!;
  const base: EnemyState = { id: 'enemy.instance.70', def: d.id, x: s.ship.x + dx, y: s.ship.y + dy, heading: Math.atan2(-dx, dy), hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
  const r = enemyRhythm(d, base);
  const enemy = { ...base, cycle: r.charge + r.fire };
  const stats = shipStats(content, s);
  return { ...s, asteroids: [], target: enemy.id, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: true }, encounter: { ...s.encounter, enemy, wing: [], nextEnemy: 71, nextSpawnTick: null } };
}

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

/** Images side by side in rows of `cols`, each scaled by `scale` and labelled (as tools/qa/combat-clarity-capture.ts). */
async function sheet(browser: Browser, shots: readonly Buffer[], cols: number, scale: number, labels: readonly string[]): Promise<Buffer> {
  const page = await browser.newPage();
  const data = await page.evaluate(
    async ([images, c, k, names]) => {
      const loaded = await Promise.all(
        images.map(
          (src) =>
            new Promise<HTMLImageElement>((done) => {
              const img = new Image();
              img.onload = () => done(img);
              img.src = `data:image/png;base64,${src}`;
            }),
        ),
      );
      const w = Math.round(loaded[0]!.width * k);
      const h = Math.round(loaded[0]!.height * k);
      const canvas = document.createElement('canvas');
      canvas.width = w * c + (c - 1) * 4;
      canvas.height = (h + 18) * Math.ceil(loaded.length / c);
      const g = canvas.getContext('2d')!;
      g.fillStyle = '#080d19';
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.imageSmoothingEnabled = false;
      g.font = '12px monospace';
      loaded.forEach((img, i) => {
        const x = (i % c) * (w + 4);
        const y = Math.floor(i / c) * (h + 18);
        g.fillStyle = '#c8d4e0';
        g.fillText(names[i] ?? '', x + 2, y + 13);
        g.drawImage(img, x, y + 18, w, h);
      });
      return canvas.toDataURL('image/png').slice('data:image/png;base64,'.length);
    },
    [shots.map((b) => b.toString('base64')), cols, scale, labels] as const,
  );
  await page.close();
  return Buffer.from(data, 'base64');
}

const probe = (page: Page): Promise<GameState> => page.evaluate(() => (window as unknown as { beltbornState: () => GameState }).beltbornState());

/** The Workshop run: padlock, fee, confirm, open, fit. Returns the game state the page ended with. */
async function workshop(browser: Browser, context: BrowserContext, view: string, errors: string[], log: string[]): Promise<GameState> {
  const page = await openWith(context, encodeSave(lessons(dockedJackal(20_000), null), 1000, Date.now(), content), errors);
  const shots: Buffer[] = [];
  const labels: string[] = [];
  const shot = async (name: string): Promise<void> => {
    await page.waitForTimeout(250);
    const b = await page.screenshot();
    writeFileSync(join(OUT, `${view}-workshop-${shots.length + 1}-${name}.png`), b);
    shots.push(b);
    labels.push(`${shots.length}. ${name}`);
  };
  await page.locator('#tab-workshop').tap();
  await shot('locked-spots');
  const pads = await page.locator('#panel [data-extra-spot]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-extra-spot')}: ${e.getAttribute('aria-label')}`));
  log.push(`${view} workshop padlocks: ${pads.join(' | ')}`);
  await page.locator(`#panel [data-extra-spot="${SPOT}"]`).tap();
  await shot('spot-fee');
  const open = page.locator(`button[data-open-spot="${SPOT}"]`);
  log.push(`${view} spot card: "${(await page.locator('#panel').innerText()).replace(/\s+/g, ' ').slice(0, 600)}"`);
  const before = await probe(page);
  await open.tap();
  await shot('confirm');
  log.push(`${view} after one tap: button "${(await open.innerText()).trim()}", armed ${await open.getAttribute('data-armed')}, credits ${(await probe(page)).credits} (was ${before.credits})`);
  await open.tap();
  await shot('opened');
  const opened = await probe(page);
  log.push(`${view} after the second tap: openedSpots ${JSON.stringify(opened.openedSpots)}, credits ${opened.credits} (paid ${before.credits - opened.credits}), fitVersion ${before.fitVersion} -> ${opened.fitVersion}`);
  await page.locator(`#panel [data-socket="${SPOT}"]`).tap();
  await page.locator(`#panel [data-offer="${AC}"][data-offer-slot="${SPOT}"]`).tap();
  await shot('autocannon-offer');
  await page.locator(`button[data-module="${AC}"][data-slot="${SPOT}"]`).tap();
  await shot('fitted');
  const fitted = await probe(page);
  log.push(`${view} fitted: ${SPOT} -> ${fitted.fit[SPOT] === undefined ? 'nothing' : fitted.modules[fitted.fit[SPOT]!]}, fit ${JSON.stringify(Object.fromEntries(Object.entries(fitted.fit).map(([k, v]) => [k, fitted.modules[v]])))}`);
  writeFileSync(join(OUT, `${view}-workshop-sheet.png`), await sheet(browser, shots, 3, view === 'phone' ? 0.5 : 0.5, labels));
  await page.close();
  return fitted;
}

async function still(context: BrowserContext, state: GameState, file: string, prepare: (page: Page) => Promise<void>, errors: string[]): Promise<Page> {
  const page = await openWith(context, encodeSave(state, 1000, Date.now(), content), errors);
  await prepare(page);
  await page.waitForTimeout(400);
  writeFileSync(join(OUT, file), await page.screenshot());
  return page;
}

async function flightRun(browser: Browser, context: BrowserContext, view: string, side: 'port' | 'starboard', state: GameState, errors: string[], log: string[]): Promise<void> {
  const page = await openWith(context, encodeSave(state, 1000, Date.now(), content), errors);
  const start = state.encounter.enemy!;
  await page.waitForTimeout(300);
  const p0 = await probe(page);
  const xy = await page.evaluate((s) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(s.x, s.y), p0.ship);
  const vp = page.viewportSize()!;
  const box = 130;
  const w = Math.min(vp.width, box * 2);
  const h = Math.min(vp.height, box * 2);
  const clip = { x: Math.max(0, Math.min(vp.width - w, Math.round(xy.x - w / 2))), y: Math.max(0, Math.min(vp.height - h, Math.round(xy.y - h / 2))), width: w, height: h };
  const frames: Buffer[] = [];
  const labels: string[] = [];
  const t0 = Date.now();
  for (let i = 0; i < 12; i++) {
    frames.push(await page.screenshot({ clip }));
    labels.push(`+${Date.now() - t0 + 300}ms`);
    await page.waitForTimeout(90);
  }
  writeFileSync(join(OUT, `${view}-flight-${side}-strip.png`), await sheet(browser, frames, 6, view === 'phone' ? 0.5 : 1, labels));
  writeFileSync(join(OUT, `${view}-flight-${side}.png`), await page.screenshot());
  const p1 = await probe(page);
  const e = p1.encounter.enemy;
  log.push(`${view} flight, raider off the ${side} bow: ${e === null ? 'raider gone' : `raider shield ${e.shield} hull ${e.hull}`} after ${p1.tick - state.tick} ticks (started shield ${start.shield} hull ${start.hull}); fit ${JSON.stringify(Object.fromEntries(Object.entries(p1.fit).map(([k, v]) => [k, p1.modules[v]])))}`);
  await page.close();
}

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    const views = [
      { name: 'phone', options: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } },
      { name: 'pc', options: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, hasTouch: true } },
    ];
    for (const view of views) {
      let context = await browser.newContext(view.options);
      const after = await workshop(browser, context, view.name, errors, log);
      await context.close();

      context = await browser.newContext(view.options);
      const blocked = await still(context, lessons(dockedJackal(1_000), null), `${view.name}-blocked.png`, async (page) => {
        await page.locator('#tab-workshop').tap();
        await page.locator(`#panel [data-extra-spot="${SPOT}"]`).tap();
      }, errors);
      const b = blocked.locator(`button[data-open-spot="${SPOT}"]`);
      log.push(`${view.name} blocked: disabled ${await b.isDisabled()}, title "${await b.getAttribute('title')}"`);
      await context.close();

      context = await browser.newContext(view.options);
      const lesson = await still(context, lessons(dockedJackal(20_000), 'lesson.extra-spots'), `${view.name}-lesson.png`, async (page) => {
        await page.locator('#tab-workshop').tap();
        await page.waitForTimeout(800);
      }, errors);
      log.push(`${view.name} lesson card: "${(await lesson.locator('body').innerText()).includes('padlock') ? 'shown' : 'NOT shown'}"`);
      await lesson.locator('#coach-why').tap();
      await lesson.waitForTimeout(300);
      writeFileSync(join(OUT, `${view.name}-lesson-why.png`), await lesson.screenshot());
      await context.close();

      for (const [side, dx] of [['port', -110], ['starboard', 110]] as const) {
        context = await browser.newContext(view.options);
        await flightRun(browser, context, view.name, side, flight(after, dx, -90), errors, log);
        await context.close();
      }
    }
    await browser.close();
  } finally {
    server.kill();
  }
  log.push(errors.length === 0 ? 'console errors: none' : `console errors: ${errors.join(' | ')}`);
  writeFileSync(join(OUT, 'capture-log.txt'), log.join('\n') + '\n');
  console.log(log.join('\n'));
}

await main();
