/**
 * node tools/qa/m7-world-02-capture.ts   (requires a prior `npm run build`)
 *
 * Focused browser evidence for M7-WORLD-02 (Dock Nine's living world), not `npm run qa:capture`. The production build
 * (vite preview of dist/) in headless Chromium at a landscape phone (844x390, touch, 3 device pixels per CSS pixel) and
 * a PC window (1280x720). To docs/testing/evidence/m7-world-dock-nine/:
 * - <view>/port-board.png: docked at Dock Nine, People tab, the port board (two notices, one overheard exchange);
 *   phone-844x390/port-board-largest-text.png: the same at the Largest text size; port-board-chatter-off.png: no talk.
 * - <view>/radio-caption.png: in flight in Dock Nine, a traffic caption with its source label.
 * - <view>/settings-chatter.png: the Ambient chatter row in Settings (Off / Fewer / Normal).
 * - phone-844x390/hollow-clue.png: the home claim made with the real CLAIM button, PIP's clue toast a moment after.
 * Checks to capture-log.txt: the board's counts, the caption inside the screen and clear of PIP's bark, the toast and
 * the action buttons, the setting written to `beltborn.settings.chatter`, Off keeping the radio silent and the board's
 * notices up, the clue in the saved message log once, and no page errors.
 *
 * The game's clock is not frozen (Phaser runs on the browser's animation frames); every ambient pick is seeded, and the
 * radio's wait is skipped through the ?e2e=1 probe (`beltbornRadioNow`), so a capture does not wait a minute of play.
 * Browser emulation is not device verification (masterplan §16.1). QA_PORT picks the preview port (4193).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { encodeSave } from '../../src/application/save-codec.ts';
import { HOLLOW_CLUE } from '../../src/application/event-news.ts';
import { plainText } from '../../src/application/text-layout.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m7-world-dock-nine');
const DIST = join(ROOT, 'dist');
const PORT = Number(process.env['QA_PORT'] ?? 4193);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65534) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
if (!existsSync(join(DIST, 'index.html'))) throw new Error('dist/ has no build; run `npm run build` first');
const BASE = `http://127.0.0.1:${PORT}/`;

const content = bundledContent();
const SECTOR = 'sector.anchor.dock-nine';
const sector = content.sectors.get(SECTOR)!;
const dock = sector.stations[0]!;
const site = sector.claimSites[0]!;

const log: string[] = [];
const say = (line: string): void => {
  log.push(line);
  console.log(line);
};
const problems: string[] = [];
const check = (ok: boolean, what: string): void => {
  say(`${ok ? 'PASS' : 'FAIL'} ${what}`);
  if (!ok) problems.push(what);
};

let cmdId = 0;
function must(s: GameState, body: Record<string, unknown>): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.world02.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}

/** Onboarding and lessons done, the first claim's deed in hand, nothing pinned (no waypoint toasts). */
function opened(): GameState {
  const s = must(createNewGame(content), { type: 'SkipTutorial' });
  return { ...s, flags: { ...s.flags, 'deed.first-claim': true }, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) }, missions: { ...s.missions, pinned: null } };
}
function dockedState(): GameState {
  const s = opened();
  return must(must({ ...s, ship: { ...s.ship, x: dock.x, y: dock.y + dock.dockRadius - 20, vx: 0, vy: 0 } }, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
}
function flightState(): GameState {
  const s = opened();
  return { ...s, ship: { ...s.ship, x: -900, y: 700, vx: 0, vy: 0 } };
}
function claimState(): GameState {
  const s = opened();
  return must({ ...s, ship: { ...s.ship, x: site.x - 20, y: site.y + site.manageRadius - 30, vx: 0, vy: 0 } }, { type: 'SelectTarget', target: site.id });
}

const VIEWS = [
  { name: 'phone-844x390', width: 844, height: 390, dpr: 3, touch: true },
  { name: 'pc-1280x720', width: 1280, height: 720, dpr: 1, touch: false },
] as const;
type View = (typeof VIEWS)[number];

async function waitFor(server: ChildProcess): Promise<void> {
  for (let i = 0; i < 80; i++) {
    if (server.exitCode !== null) throw new Error(`vite preview exited (code ${server.exitCode})`);
    try {
      if ((await fetch(BASE)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`vite preview did not start on ${BASE}`);
}

async function open(ctx: BrowserContext, state: GameState, settings: Record<string, string>, errors: string[]): Promise<Page> {
  const first = await ctx.newPage();
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 30_000 });
  const save = encodeSave(state, 1000, Date.now(), content);
  await first.evaluate(
    ([value, set]) =>
      new Promise<void>((done, fail) => {
        for (const [k, v] of Object.entries(set)) localStorage.setItem(k, v);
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
    [save, settings] as const,
  );
  await first.close();
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(`${BASE}?e2e=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 30_000 });
  await page.waitForFunction(() => document.body.dataset['monitorFx'] === undefined, null, { timeout: 10_000 }).catch(() => undefined);
  await page.waitForTimeout(600);
  return page;
}

const press = async (page: Page, v: View, selector: string): Promise<void> => (v.touch ? page.tap(selector) : page.click(selector));

type Rect = { left: number; top: number; right: number; bottom: number };
const rect = (page: Page, selector: string): Promise<Rect | null> =>
  page.evaluate((sel) => {
    const n = document.querySelector(sel) as HTMLElement | null;
    if (!n || n.hidden || n.getBoundingClientRect().width === 0) return null;
    const r = n.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  }, selector);
const overlaps = (a: Rect | null, b: Rect | null): boolean => a !== null && b !== null && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

async function portBoard(browser: Browser, v: View, dir: string, errors: string[]): Promise<void> {
  const shots: [string, Record<string, string>][] = [['port-board.png', {}]];
  if (v.touch) shots.push(['port-board-largest-text.png', { 'beltborn.settings.text-size': 'largest' }], ['port-board-chatter-off.png', { 'beltborn.settings.chatter': 'off' }]);
  for (const [file, settings] of shots) {
    const ctx = await browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.dpr, hasTouch: v.touch, isMobile: v.touch });
    const page = await open(ctx, dockedState(), settings, errors);
    await page.waitForSelector('#tab-people', { timeout: 10_000 });
    await press(page, v, '#tab-people');
    await page.waitForSelector('[data-notice]', { timeout: 5_000 });
    const notices = await page.locator('[data-notice]').count();
    const talk = await page.locator('[data-overheard]').count();
    const off = settings['beltborn.settings.chatter'] === 'off';
    check(notices === 2, `${v.name} ${file}: two notices on the board (${notices})`);
    check(talk === (off ? 0 : 1), `${v.name} ${file}: ${off ? 'no overheard talk with chatter off' : 'one overheard exchange'} (${talk})`);
    await page.locator(off ? '[data-notice]' : '[data-overheard]').last().scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const card = await rect(page, off ? '[data-notice]' : '[data-overheard]');
    const nav = await rect(page, '#tab-people');
    check(card !== null && card.right <= v.width + 0.5 && card.left >= -0.5, `${v.name} ${file}: the board card is inside the screen width`);
    check(!overlaps(card, nav), `${v.name} ${file}: the board does not cover the tab bar`);
    const words = await page.evaluate(() => [...document.querySelectorAll('[data-notice], [data-overheard]')].map((n) => (n as HTMLElement).innerText.replace(/\s+/g, ' ').trim()));
    say(`  board: ${JSON.stringify(words)}`);
    await page.screenshot({ path: join(dir, file) });
    await ctx.close();
  }
}

async function radio(browser: Browser, v: View, dir: string, errors: string[]): Promise<void> {
  const ctx = await browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.dpr, hasTouch: v.touch, isMobile: v.touch });
  const page = await open(ctx, flightState(), {}, errors);
  await page.waitForTimeout(2500);
  let shown = false;
  for (let i = 0; i < 60 && !shown; i++) {
    await page.evaluate(() => (window as unknown as { beltbornRadioNow: () => void }).beltbornRadioNow());
    await page.waitForTimeout(350);
    shown = await page.evaluate(() => !(document.getElementById('radio-caption') as HTMLElement).hidden);
  }
  check(shown, `${v.name}: a radio caption shows in flight at Dock Nine`);
  if (shown) {
    const chip = await rect(page, '#radio-caption');
    const text = await page.evaluate(() => (document.getElementById('radio-caption') as HTMLElement).innerText.replace(/\s+/g, ' ').trim());
    say(`  caption: ${text}`);
    check(chip !== null && chip.left >= 0 && chip.right <= v.width && chip.top >= 0 && chip.bottom <= v.height, `${v.name}: the caption is inside the screen`);
    for (const other of ['#pip-bark', '#toast', '#btn-action', '#objective-chip']) check(!overlaps(chip, await rect(page, other)), `${v.name}: the caption is clear of ${other}`);
    const source = await page.evaluate(() => document.getElementById('radio-caption-source')!.textContent ?? '');
    check(source.length > 0, `${v.name}: the caption names its source ("${source}")`);
    await page.screenshot({ path: join(dir, 'radio-caption.png') });
  }
  // Ambient chatter Off: the caption goes and no new one starts.
  await settings(page, v, dir);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  let quiet = true;
  for (let i = 0; i < 10; i++) {
    await page.evaluate(() => (window as unknown as { beltbornRadioNow: () => void }).beltbornRadioNow());
    await page.waitForTimeout(300);
    if (await page.evaluate(() => !(document.getElementById('radio-caption') as HTMLElement).hidden)) quiet = false;
  }
  check(quiet, `${v.name}: with Ambient chatter Off no caption shows`);
  await ctx.close();
}

/** Settings > Ambient chatter: the row, then Off chosen with the real button. */
async function settings(page: Page, v: View, dir: string): Promise<void> {
  await press(page, v, '#btn-pause');
  await page.waitForTimeout(400);
  await press(page, v, '#btn-settings');
  await page.waitForTimeout(500);
  await page.locator('#chatter').scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  const row = page.locator('#chatter').locator('xpath=ancestor::*[contains(@class,"set-row")][1]');
  const target = (await row.count()) > 0 ? row : page.locator('#chatter');
  await page.screenshot({ path: join(dir, 'settings-chatter.png') });
  await press(page, v, '#chatter [data-chatter="off"]');
  await page.waitForTimeout(200);
  const stored = await page.evaluate(() => localStorage.getItem('beltborn.settings.chatter'));
  const pressed = await page.evaluate(() => document.querySelector('#chatter [data-chatter="off"]')?.getAttribute('aria-checked'));
  check(stored === 'off' && pressed === 'true', `${v.name}: the Off button sets beltborn.settings.chatter (stored ${stored}, aria-checked ${pressed})`);
  const box = await target.boundingBox();
  say(`  settings row: ${box ? `${Math.round(box.width)}x${Math.round(box.height)} at ${Math.round(box.x)},${Math.round(box.y)}` : 'not measured'}`);
}

async function clue(browser: Browser, v: View, dir: string, errors: string[]): Promise<void> {
  const ctx = await browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.dpr, hasTouch: v.touch, isMobile: v.touch });
  const page = await open(ctx, claimState(), {}, errors);
  const claim = '#action-cluster .act[data-kind="claim"]:not([hidden])';
  await page.waitForSelector(claim, { timeout: 10_000 });
  await press(page, v, claim);
  await page.waitForTimeout(HOLLOW_CLUE.delayMs + 700);
  const toast = await page.evaluate(() => (document.getElementById('toast') as HTMLElement | null)?.innerText.replace(/\s+/g, ' ').trim() ?? '');
  say(`  toast: ${toast}`);
  check(/early reading|semitone/i.test(toast), `${v.name}: PIP's clue toast shows after the claim`);
  await page.screenshot({ path: join(dir, 'hollow-clue.png') });
  const logged = await page.evaluate((text) => (window as unknown as { beltbornState: () => { messageLog: { text: string }[] } }).beltbornState().messageLog.filter((m) => m.text === text).length, plainText(HOLLOW_CLUE.text));
  check(logged === 1, `${v.name}: the clue is in the saved message log once (${logged})`);
  await ctx.close();
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const errors: string[] = [];
  try {
    await waitFor(server);
    const browser = await chromium.launch();
    try {
      for (const v of VIEWS) {
        const dir = join(OUT, v.name);
        mkdirSync(dir, { recursive: true });
        say(`== ${v.name}`);
        await portBoard(browser, v, dir, errors);
        await radio(browser, v, dir, errors);
        if (v.touch) await clue(browser, v, dir, errors);
      }
    } finally {
      await browser.close();
    }
  } finally {
    server.kill();
  }
  check(errors.length === 0, `no page errors (${errors.length}${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''})`);
  say(problems.length === 0 ? 'ALL PASS' : `${problems.length} FAIL`);
  writeFileSync(join(OUT, 'capture-log.txt'), `${log.join('\n')}\n`);
  if (problems.length > 0) process.exitCode = 1;
}

await main();
