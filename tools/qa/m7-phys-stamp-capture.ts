/**
 * node tools/qa/m7-phys-stamp-capture.ts   (requires a prior `npm run build`)
 *
 * Focused browser evidence for M7-PHYS-03-STAMP (the station terminal's rubber stamp and Undock lever), not
 * `npm run qa:capture`. The production build in headless Chromium at a landscape phone (844x390, touch, 3 device pixels
 * per CSS pixel) and two PC windows (1280x720 and 1920x1080). To docs/testing/evidence/m7-phys-stamp/<view>/:
 * - sell-strip.png: a sale stamped onto the hold row, frames top to bottom at 0, 20, 40, 60, 80, 100, 120, 160, 200
 *   and 260 ms after the tap (the page's finite CSS animations paused at those times through the Web Animations API, so
 *   each frame is exact).
 * - contract-strip.png (the same times) and contract-page.png: Accept on a board job, the stamp landing on the job in YOURS.
 * - marks.png, marks-sell-all.png: the ink after several sales (three on one row, a good sold to its last unit, then the
 *   Sell all bar).
 * - lever-tap-before.png, lever-tap.png: the lever, then the closing screen after a tap at 0, 30, 60, 90, 140, 200 and
 *   260 ms (handle slammed down, the flicker, the close); the close timer is held so the frames can be taken.
 * - lever-drag.png: the handle dragged down 0, 4, 8 and 11 px, then past the detent (caught: the closing screen).
 * - still-sell.png, still-lever.png: the same under Reduce motion (ink at once, no head; the lever down, no flicker).
 * - klykk-settled.png, klykk-owed.png (phone only): the Klykk Mutual's own stamp at the Foundry Exchange.
 * Checks, to capture-log.txt and measurements.json: the command each control sent (state before and after through the
 * ?e2e=1 probe), the ink inside its row and the lever inside its button, the keyboard path (Enter on Sell, Space on the
 * lever), no ink after a refused sale, the ink wiped by a tab change, and a burst of fast sales timed against the base
 * build (QA_BASE_DIST, a clean build of commit 2b0a0cc): the click handler's time per sale and the burst's wall time.
 * Read-only: saves go into the game's IndexedDB and the page is only watched. Browser emulation is not device
 * verification (masterplan §16.1). QA_PORT picks the preview port (4191; the base build uses the next one).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { PNG } from 'pngjs';
import { encodeSave } from '../../src/application/save-codec.ts';
import { selectContracts, selectTrade } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m7-phys-stamp');
const DIST = resolve(process.env['QA_DIST'] ?? join(ROOT, 'dist'));
const BASE_DIST = process.env['QA_BASE_DIST'] ? resolve(process.env['QA_BASE_DIST']) : null;
const PORT = Number(process.env['QA_PORT'] ?? 4191);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65534) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
if (!existsSync(join(DIST, 'index.html'))) throw new Error(`${DIST} has no build; run \`npm run build\` first`);
if (BASE_DIST && !existsSync(join(BASE_DIST, 'index.html'))) throw new Error(`${BASE_DIST} has no build`);
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
const dock = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!;
const FERRITE = 'resource.ferrite-ore';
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
type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;
function must(s: GameState, body: Body): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.stamp.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${body.type}: ${r.code} ${r.detail}`);
  return r.value.state;
}

/** Docked at Dock Nine, onboarding and lessons done, three goods the market buys in the hold, the board up. */
function docked(): { state: GameState; goods: string[] } {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  s = { ...s, credits: 5000, ship: { ...s.ship, x: dock.x, y: dock.y + dock.dockRadius - 20, vx: 0, vy: 0 } };
  s = must(must(s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
  const bought = selectTrade(content, s)!.rows.map((r) => r.resource).filter((r) => r !== FERRITE && !content.resources.get(r)!.protected);
  const goods = [FERRITE, ...bought.slice(0, 2)];
  s = { ...s, cargo: { [goods[0]!]: 30, [goods[1]!]: 6, [goods[2]!]: 4 }, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
  if (selectContracts(content, s)!.offers.length === 0) throw new Error('no contract on the Dock Nine board');
  return { state: s, goods };
}

const VIEWS = [
  { name: 'phone-844x390', width: 844, height: 390, dpr: 3, touch: true },
  { name: 'pc-1280x720', width: 1280, height: 720, dpr: 1, touch: false },
  { name: 'pc-1920x1080', width: 1920, height: 1080, dpr: 1, touch: false },
] as const;
type View = (typeof VIEWS)[number];

const serverErrors: string[] = [];
function preview(dist: string, port: number): ChildProcess {
    // Each build is previewed from its own project folder (vite allows one preview per project).
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--outDir', dist, '--port', String(port), '--strictPort', '--host', '127.0.0.1'], { cwd: dirname(dist), stdio: ['ignore', 'ignore', 'pipe'] });
  server.stderr?.on('data', (d: Buffer) => serverErrors.push(d.toString()));
  return server;
}

async function waitFor(server: ChildProcess, base: string): Promise<void> {
  for (let i = 0; i < 80; i++) {
    if (server.exitCode !== null) throw new Error(`vite preview exited (code ${server.exitCode}): ${serverErrors.join(' ').slice(0, 400)}`);
    try {
      if ((await fetch(base)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`vite preview did not start on ${base}`);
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

async function context(browser: Browser, v: View): Promise<BrowserContext> {
  return browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.dpr, hasTouch: v.touch, isMobile: v.touch });
}

/** A fresh page on `state` (and Reduce motion on or off), docked with the Market open. */
async function openWith(ctx: BrowserContext, base: string, state: GameState, still: boolean, errors: string[]): Promise<Page> {
  const first = await ctx.newPage();
  await first.goto(`${base}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 30_000 });
  await injectSave(first, encodeSave(state, 1000, Date.now(), content));
  await first.evaluate((s) => localStorage.setItem('beltborn.settings.reduce-motion', s ? '1' : '0'), still);
  await first.close();
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(`${base}?e2e=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 30_000 });
  await page.waitForSelector('#btn-sell-all');
  // The screen's boot is over before anything is pressed (the QA harness's rule).
  await page.waitForFunction(() => document.body.dataset['monitorFx'] === undefined, null, { timeout: 10_000 });
  return page;
}

interface Probe {
  credits: number;
  cargo: Record<string, number>;
  dockedAt: string | null;
  accepted: string[];
  processed: number;
}
async function probe(page: Page): Promise<Probe> {
  return page.evaluate(() => {
    const s = (window as unknown as { beltbornState: () => { credits: number; cargo: Record<string, number>; dockedAt: string | null; contracts: { accepted: { id: string }[] }; processedCommands: string[] } }).beltbornState();
    return { credits: s.credits, cargo: { ...s.cargo }, dockedAt: s.dockedAt, accepted: s.contracts.accepted.map((c) => c.id), processed: s.processedCommands.length };
  });
}

/**
 * Pause every animation that ends (the stamp, the lever, the screen's close) at `ms` into it, its own time with its delay
 * included; the screen's endless ones (glint, roll) are only paused where they are.
 */
async function freezeAt(page: Page, ms: number): Promise<void> {
  await page.evaluate((t) => {
    for (const a of document.getAnimations()) {
      a.pause();
      if (Number.isFinite(Number(a.effect?.getComputedTiming().endTime))) a.currentTime = t;
    }
  }, ms);
}

/** Run every animation that ends to its end, and let the endless ones go on. */
async function finishAll(page: Page): Promise<void> {
  await page.evaluate(() => {
    for (const a of document.getAnimations()) {
      if (Number.isFinite(Number(a.effect?.getComputedTiming().endTime))) a.finish();
      else a.play();
    }
  });
}

/**
 * Hold the page's longer timers (over 50 ms) from now on, so the closing screen (it hides itself on a timer after 120 to
 * 160 ms) stays up for its frames to be taken. Evidence only: the page is closed after.
 */
async function holdTimers(page: Page): Promise<void> {
  await page.evaluate(() => {
    const real = window.setTimeout.bind(window);
    window.setTimeout = ((fn: TimerHandler, ms?: number, ...rest: unknown[]) => ((ms ?? 0) > 50 ? 0 : real(fn, ms, ...rest))) as typeof window.setTimeout;
  });
}

/** Press a control the way the view's player would: a finger tap on the phone, a mouse click on the PC. */
async function press(page: Page, v: View, selector: string): Promise<void> {
  if (v.touch) await page.tap(selector);
  else await page.click(selector);
}

type Rect = { left: number; top: number; right: number; bottom: number; width: number; height: number };
const rectOf = (page: Page, selector: string): Promise<Rect | null> =>
  page.evaluate((sel) => {
    const n = document.querySelector(sel);
    if (!n) return null;
    const r = n.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
  }, selector);

/** A clip around `r`, padded, inside the viewport. */
function clipAround(r: Rect, v: View, pad: number): { x: number; y: number; width: number; height: number } {
  const x = Math.max(0, Math.floor(r.left - pad));
  const y = Math.max(0, Math.floor(r.top - pad));
  return { x, y, width: Math.min(v.width - x, Math.ceil(r.width + pad * 2)), height: Math.min(v.height - y, Math.ceil(r.height + pad * 2)) };
}

const FRAMES = [0, 20, 40, 60, 80, 100, 120, 160, 200, 260];

/** Stack frames top to bottom (a 4 px black gap between) into `out`, and drop the single frames. */
function stackFrames(dir: string, frames: readonly string[], out: string): void {
  const images = frames.map((f) => PNG.sync.read(readFileSync(join(dir, f))));
  const width = Math.max(...images.map((i) => i.width));
  const sheet = new PNG({ width, height: images.reduce((a, i) => a + i.height + 4, 0) });
  for (let i = 3; i < sheet.data.length; i += 4) sheet.data[i] = 255;
  let y = 0;
  for (const image of images) {
    PNG.bitblt(image, sheet, 0, 0, image.width, image.height, 0, y);
    y += image.height + 4;
  }
  writeFileSync(join(dir, out), PNG.sync.write(sheet));
  for (const f of frames) rmSync(join(dir, f));
}

async function strip(page: Page, v: View, dir: string, name: string, around: string, pad: number): Promise<void> {
  const files: string[] = [];
  for (const t of FRAMES) {
    await freezeAt(page, t);
    const r = await rectOf(page, around);
    if (!r) throw new Error(`${name}: ${around} not on screen`);
    files.push(`${name}-${String(t).padStart(3, '0')}ms.png`);
    await page.screenshot({ path: join(dir, files.at(-1)!), clip: clipAround(r, v, pad) });
  }
  // One picture, top to bottom: the frames at the FRAMES times after the tap.
  stackFrames(dir, files, `${name}.png`);
  await finishAll(page);
}

interface Measures {
  view: string;
  sellRow: { row: Rect | null; ink: Rect | null; head: Rect | null; inside: boolean };
  contractRow: { row: Rect | null; ink: Rect | null; inside: boolean };
  lever: { button: Rect | null; art: Rect | null; inside: boolean };
  keyboard: { sellEnter: boolean; leverSpace: boolean };
  refusedNoInk: boolean;
  wipedOnTab: boolean;
  still: { inkAtOnce: boolean; noHead: boolean; leverNoFlicker: boolean };
  commands: Record<string, string>;
}

const inside = (inner: Rect | null, outer: Rect | null): boolean => inner !== null && outer !== null && inner.left >= outer.left - 0.5 && inner.right <= outer.right + 0.5 && inner.top >= outer.top - 0.5 && inner.bottom <= outer.bottom + 0.5;

/** The counter's slider at one (M6-UI-STATION): the Sell button then sells one, and stays at one between sales. */
const one = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const range = document.querySelector<HTMLInputElement>('.mk-range')!;
    range.value = '1';
    range.dispatchEvent(new Event('input'));
  });

async function sceneSell(browser: Browser, base: string, v: View, dir: string, m: Measures, errors: string[]): Promise<void> {
  const { state, goods } = docked();
  const ctx = await context(browser, v);
  const page = await openWith(ctx, base, state, false, errors);
  const row = `[data-row="sell:${FERRITE}"]`;
  await press(page, v, row);
  await one(page);
  await page.waitForSelector(`[data-sell="${FERRITE}"]`);
  const before = await probe(page);
  await press(page, v, `[data-sell="${FERRITE}"]`);
  await freezeAt(page, 0);
  const after = await probe(page);
  m.commands['sell-one'] = `ferrite ${before.cargo[FERRITE]} -> ${after.cargo[FERRITE]}, credits ${before.credits} -> ${after.credits}, commands +${after.processed - before.processed}`;
  check(after.cargo[FERRITE] === before.cargo[FERRITE]! - 1 && after.processed === before.processed + 1, `${v.name}: Sell 1 sent one Sell of one unit (${m.commands['sell-one']})`);
  m.sellRow.row = await rectOf(page, row);
  m.sellRow.ink = await rectOf(page, `${row} .ink`);
  await strip(page, v, dir, 'sell-strip', row, v.touch ? 20 : 28);
  m.sellRow.inside = inside(m.sellRow.ink, m.sellRow.row);
  check(m.sellRow.inside, `${v.name}: the ink sits inside the hold row`);
  // Several sales: two more on ferrite (three marks), a good sold to its last unit (its stamped line stays).
  for (let i = 0; i < 2; i++) await press(page, v, `[data-sell="${FERRITE}"]`);
  await press(page, v, `[data-row="sell:${goods[1]}"]`);
  await press(page, v, '[data-qty="all"]');
  await press(page, v, `[data-sell="${goods[1]}"]`);
  await finishAll(page);
  const marks = await page.evaluate((f) => document.querySelectorAll(`[data-row="sell:${f}"] .ink`).length, FERRITE);
  const receipt = await page.locator(`[data-receipt="${goods[1]}"] .ink`).count();
  check(marks === 3 && receipt === 1, `${v.name}: three marks on the ferrite row, and the sold-out good keeps its stamped line (${marks}, ${receipt})`);
  await page.screenshot({ path: join(dir, 'marks.png') });
  // Sell all ore: the bar is stamped.
  const bar = await probe(page);
  await press(page, v, '#btn-sell-all');
  await finishAll(page);
  const sold = await probe(page);
  m.commands['sell-all'] = `hold ${JSON.stringify(bar.cargo)} -> ${JSON.stringify(sold.cargo)}, commands +${sold.processed - bar.processed}`;
  check(sold.processed === bar.processed + 1 && (await page.locator('#btn-sell-all .ink').count()) === 1, `${v.name}: Sell all ore sent one SellAll and stamped the bar (${m.commands['sell-all']})`);
  await page.screenshot({ path: join(dir, 'marks-sell-all.png') });
  // A tab change wipes the ink; coming back shows a clean manifest.
  await press(page, v, '#tab-contracts');
  await press(page, v, '#tab-trade');
  m.wipedOnTab = (await page.locator('#panel .ink').count()) === 0;
  check(m.wipedOnTab, `${v.name}: leaving the Market and coming back wipes the ink`);
  await ctx.close();
}

async function sceneRefused(browser: Browser, base: string, v: View, m: Measures, errors: string[]): Promise<void> {
  // A sale the domain refuses: the market's quote moves under the open page (another tab's sale, simulated by a second
  // page on the same save is not possible here), so the refusal is made the honest way: the Sell button of a page drawn
  // before the hold was emptied by Sell all, pressed through its stale handler.
  const { state } = docked();
  const ctx = await context(browser, v);
  const page = await openWith(ctx, base, state, false, errors);
  await press(page, v, `[data-row="sell:${FERRITE}"]`);
  await one(page);
  const result = await page.evaluate((f) => {
    const stale = document.querySelector<HTMLButtonElement>(`[data-sell="${f}"]`)!;
    document.querySelector<HTMLButtonElement>('#btn-sell-all')!.click();
    // The stale button is no longer in the page, but its handler still sends its old command (old quote version).
    stale.click();
    return { inks: document.querySelectorAll('#panel .ink').length, onRow: document.querySelectorAll(`[data-row="sell:${f}"] .ink, [data-receipt="${f}"] .ink`).length };
  }, FERRITE);
  m.refusedNoInk = result.onRow === 0 && result.inks === 1;
  check(m.refusedNoInk, `${v.name}: a refused sale (stale quote) leaves no ink on its row; only Sell all's bar is stamped (${JSON.stringify(result)})`);
  await ctx.close();
}

async function sceneContract(browser: Browser, base: string, v: View, dir: string, m: Measures, errors: string[]): Promise<void> {
  const { state } = docked();
  const ctx = await context(browser, v);
  const page = await openWith(ctx, base, state, false, errors);
  await press(page, v, '#tab-contracts');
  const id = await page.getAttribute('[data-accept]', 'data-accept');
  const before = await probe(page);
  await press(page, v, `[data-accept="${id}"]`);
  await freezeAt(page, 0);
  const after = await probe(page);
  m.commands['accept'] = `accepted ${JSON.stringify(before.accepted)} -> ${JSON.stringify(after.accepted)}, commands +${after.processed - before.processed}`;
  check(after.accepted.includes(id!) && after.processed === before.processed + 1, `${v.name}: Accept sent one AcceptContract (${m.commands['accept']})`);
  const row = `[data-contract="${id}"]`;
  m.contractRow.row = await rectOf(page, row);
  m.contractRow.ink = await rectOf(page, `${row} .ink`);
  m.contractRow.inside = inside(m.contractRow.ink, m.contractRow.row);
  check(m.contractRow.inside, `${v.name}: the job's ink sits inside its row in YOURS`);
  await strip(page, v, dir, 'contract-strip', row, v.touch ? 20 : 28);
  await page.screenshot({ path: join(dir, 'contract-page.png') });
  await ctx.close();
}

async function sceneLever(browser: Browser, base: string, v: View, dir: string, m: Measures, errors: string[]): Promise<void> {
  const { state } = docked();
  // Tap.
  {
    const ctx = await context(browser, v);
    const page = await openWith(ctx, base, state, false, errors);
    m.lever.button = await rectOf(page, '#btn-undock');
    m.lever.art = await rectOf(page, '#btn-undock .lever');
    m.lever.inside = inside(m.lever.art, m.lever.button);
    check(m.lever.inside, `${v.name}: the lever is drawn inside the Undock button (${JSON.stringify(m.lever.art)} in ${JSON.stringify(m.lever.button)})`);
    const label = await page.evaluate(() => {
      const b = document.querySelector('#btn-undock')!;
      return { role: b.getAttribute('role'), label: b.getAttribute('aria-label'), tag: b.tagName };
    });
    check(label.role === 'tab' && label.label === 'Undock' && label.tag === 'BUTTON', `${v.name}: the lever is still the plain button underneath (${JSON.stringify(label)})`);
    await page.screenshot({ path: join(dir, 'lever-tap-before.png') });
    const bar = await rectOf(page, '.fr-bottom');
    await holdTimers(page);
    await press(page, v, '#btn-undock');
    const after = await probe(page);
    m.commands['undock-tap'] = `dockedAt ${state.dockedAt} -> ${after.dockedAt}`;
    check(after.dockedAt === null, `${v.name}: tapping the lever sent Undock (${m.commands['undock-tap']})`);
    const files: string[] = [];
    for (const t of [0, 30, 60, 90, 140, 200, 260]) {
      await freezeAt(page, t);
      files.push(`lever-tap-${String(t).padStart(3, '0')}ms.png`);
      await page.screenshot({ path: join(dir, files.at(-1)!), clip: clipAround(bar!, v, v.touch ? 30 : 40) });
    }
    stackFrames(dir, files, 'lever-tap.png');
    await ctx.close();
  }
  // Drag (a finger on the phone, the mouse on the PC), a step at a time until it catches.
  {
    const ctx = await context(browser, v);
    const page = await openWith(ctx, base, state, false, errors);
    const art = (await rectOf(page, '#btn-undock .lever'))!;
    const bar = (await rectOf(page, '.fr-bottom'))!;
    const x = art.left + art.width / 2;
    const y = art.top + art.height / 3;
    const cdp = v.touch ? await ctx.newCDPSession(page) : null;
    const touch = async (type: 'touchStart' | 'touchMove' | 'touchEnd', yy: number): Promise<void> => {
      await cdp!.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: yy, id: 1 }] });
    };
    if (cdp) await touch('touchStart', y);
    else {
      await page.mouse.move(x, y);
      await page.mouse.down();
    }
    const steps = [0, 4, 8, 11];
    const files: string[] = [];
    for (const dy of steps) {
      if (cdp) await touch('touchMove', y + dy);
      else await page.mouse.move(x, y + dy);
      // Pointer moves reach the page on its next frame.
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));
      files.push(`lever-drag-${String(dy).padStart(2, '0')}px.png`);
      await page.screenshot({ path: join(dir, files.at(-1)!), clip: clipAround(bar, v, v.touch ? 30 : 40) });
    }
    const mid = await probe(page);
    check(mid.dockedAt !== null, `${v.name}: dragged 11 px (before the detent) the ship is still docked`);
    await holdTimers(page);
    if (cdp) await touch('touchMove', y + 16);
    else await page.mouse.move(x, y + 16);
    await page.waitForFunction(() => document.body.dataset['monitorFx'] === 'close', null, { timeout: 5000 });
    await freezeAt(page, 20);
    files.push('lever-drag-caught.png');
    await page.screenshot({ path: join(dir, files.at(-1)!), clip: clipAround(bar, v, v.touch ? 30 : 40) });
    stackFrames(dir, files, 'lever-drag.png');
    if (cdp) await touch('touchEnd', y + 16);
    else await page.mouse.up();
    const after = await probe(page);
    m.commands['undock-drag'] = `dockedAt ${mid.dockedAt} -> ${after.dockedAt}, commands +${after.processed - mid.processed}`;
    check(after.dockedAt === null && after.processed === mid.processed + 1, `${v.name}: dragging the lever past the detent sent one Undock (${m.commands['undock-drag']})`);
    await ctx.close();
  }
}

async function sceneKeyboard(browser: Browser, base: string, v: View, m: Measures, errors: string[]): Promise<void> {
  const { state } = docked();
  const ctx = await context(browser, v);
  const page = await openWith(ctx, base, state, false, errors);
  await press(page, v, `[data-row="sell:${FERRITE}"]`);
  await one(page);
  const before = await probe(page);
  await page.focus(`[data-sell="${FERRITE}"]`);
  await page.keyboard.press('Enter');
  const after = await probe(page);
  m.keyboard.sellEnter = after.cargo[FERRITE] === before.cargo[FERRITE]! - 1 && (await page.locator(`[data-row="sell:${FERRITE}"] .ink`).count()) === 1;
  check(m.keyboard.sellEnter, `${v.name}: Enter on Sell 1 sells one and stamps the row`);
  await page.focus('#btn-undock');
  await page.keyboard.press('Space');
  m.keyboard.leverSpace = (await probe(page)).dockedAt === null;
  check(m.keyboard.leverSpace, `${v.name}: Space on the focused lever undocks`);
  await ctx.close();
}

async function sceneStill(browser: Browser, base: string, v: View, dir: string, m: Measures, errors: string[]): Promise<void> {
  const { state } = docked();
  const ctx = await context(browser, v);
  const page = await openWith(ctx, base, state, true, errors);
  await press(page, v, `[data-row="sell:${FERRITE}"]`);
  await one(page);
  await press(page, v, `[data-sell="${FERRITE}"]`);
  const look = await page.evaluate((f) => {
    const ink = document.querySelector<HTMLElement>(`[data-row="sell:${f}"] .ink`);
    return { ink: ink !== null && getComputedStyle(ink).visibility === 'visible', head: document.querySelectorAll('.stamp-head').length, moving: ink?.classList.contains('falling') ?? true };
  }, FERRITE);
  m.still.inkAtOnce = look.ink && !look.moving;
  m.still.noHead = look.head === 0;
  check(m.still.inkAtOnce && m.still.noHead, `${v.name}: Reduce motion: the ink is there at once, with no head (${JSON.stringify(look)})`);
  await page.screenshot({ path: join(dir, 'still-sell.png') });
  const bar = (await rectOf(page, '.fr-bottom'))!;
  await holdTimers(page);
  await press(page, v, '#btn-undock');
  const ghost = await page.evaluate(() => {
    const g = document.querySelector<HTMLElement>('.mon-ghost');
    return { lever: g?.dataset['lever'] ?? null, art: g?.querySelector('.mon-ghost-lever') !== null, clunk: g?.querySelector('.mon-ghost-lever.clunk') !== null, after: g ? getComputedStyle(g, '::after').content : null };
  });
  m.still.leverNoFlicker = ghost.lever === 'still' && !ghost.clunk && (ghost.after === 'none' || ghost.after === 'normal');
  check(m.still.leverNoFlicker, `${v.name}: Reduce motion: the lever snaps down on the closing screen with no flicker (${JSON.stringify(ghost)})`);
  await freezeAt(page, 30);
  await page.screenshot({ path: join(dir, 'still-lever.png'), clip: clipAround(bar, v, v.touch ? 30 : 40) });
  await ctx.close();
}

/** The Klykk Mutual's own stamp at the Foundry Exchange: a sale SETTLED, a job OWED (phone and PC alike; one view). */
async function sceneKlykk(browser: Browser, base: string, v: View, dir: string, errors: string[]): Promise<void> {
  const sector = content.sectors.get('sector.cinder.foundry-exchange')!;
  const foundry = sector.stations[0]!;
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  s = { ...s, credits: 5000, sectorId: sector.id, flags: { ...s.flags, 'unlock.cinder': true }, ship: { ...s.ship, x: foundry.x, y: foundry.y + foundry.dockRadius - 20, vx: 0, vy: 0 } };
  s = must(must(s, { type: 'Dock', station: foundry.id }), { type: 'SkipDocking' });
  const good = selectTrade(content, s)!.rows.map((r) => r.resource).find((r) => !content.resources.get(r)!.protected)!;
  s = { ...s, cargo: { [good]: 12 }, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
  const ctx = await context(browser, v);
  const page = await openWith(ctx, base, s, false, errors);
  await press(page, v, `[data-row="sell:${good}"]`);
  await one(page);
  await press(page, v, `[data-sell="${good}"]`);
  await finishAll(page);
  const sold = await page.locator(`[data-row="sell:${good}"] .ink b`).textContent();
  await page.screenshot({ path: join(dir, 'klykk-settled.png') });
  let owed: string | null = null;
  if (selectContracts(content, s)!.offers.length > 0) {
    await press(page, v, '#tab-contracts');
    const id = await page.getAttribute('[data-accept]', 'data-accept');
    await press(page, v, `[data-accept="${id}"]`);
    await finishAll(page);
    owed = await page.locator(`[data-contract="${id}"] .ink b`).textContent();
    await page.screenshot({ path: join(dir, 'klykk-owed.png') });
  }
  check(sold === 'SETTLED' && (owed === null || owed === 'OWED'), `${v.name}: at the Foundry Exchange the Klykk stamp reads ${sold} and ${owed ?? '(no job on the board)'}`);
  await ctx.close();
}

/** A burst of fast sales: the click handler's time for each (dispatch, stamp, redraw) and the burst's wall time. */
async function burst(browser: Browser, base: string, v: View, errors: string[]): Promise<{ perTap: number[]; wallMs: number; sold: number; realTaps: { wallMs: number; sold: number } }> {
  const { state } = docked();
  const ctx = await context(browser, v);
  const page = await openWith(ctx, base, state, false, errors);
  await press(page, v, `[data-row="sell:${FERRITE}"]`);
  await one(page);
  // Warm up the page (first-redraw costs) with two sales, then time twenty.
  for (let i = 0; i < 2; i++) await page.click(`[data-sell="${FERRITE}"]`);
  const timed = await page.evaluate((f) => {
    const perTap: number[] = [];
    const start = performance.now();
    for (let i = 0; i < 20; i++) {
      const b = document.querySelector<HTMLButtonElement>(`[data-sell="${f}"]`)!;
      const t0 = performance.now();
      b.click();
      perTap.push(performance.now() - t0);
    }
    return { perTap, wallMs: performance.now() - start };
  }, FERRITE);
  const mid = await probe(page);
  // Then real input: six taps as fast as the browser takes them.
  const t0 = Date.now();
  for (let i = 0; i < 6; i++) await press(page, v, `[data-sell="${FERRITE}"]`);
  const wallMs = Date.now() - t0;
  const end = await probe(page);
  await ctx.close();
  return { ...timed, sold: 30 - 2 - mid.cargo[FERRITE]!, realTaps: { wallMs, sold: mid.cargo[FERRITE]! - end.cargo[FERRITE]! } };
}

const stats = (xs: number[]): { mean: number; median: number; max: number } => {
  const s = [...xs].sort((a, b) => a - b);
  return { mean: +(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(2), median: +s[Math.floor(s.length / 2)]!.toFixed(2), max: +s[s.length - 1]!.toFixed(2) };
};

async function main(): Promise<void> {
  const servers: ChildProcess[] = [];
  const base = `http://127.0.0.1:${PORT}/`;
  servers.push(preview(DIST, PORT));
  const baseUrl = BASE_DIST ? `http://127.0.0.1:${PORT + 1}/` : null;
  if (BASE_DIST) servers.push(preview(BASE_DIST, PORT + 1));
  const browser = await chromium.launch();
  const all: Measures[] = [];
  const timing: Record<string, unknown> = {};
  const errors: string[] = [];
  try {
    await waitFor(servers[0]!, base);
    if (baseUrl) await waitFor(servers[1]!, baseUrl);
    for (const v of VIEWS) {
      const dir = join(OUT, v.name);
      mkdirSync(dir, { recursive: true });
      say(`== ${v.name}`);
      const m: Measures = { view: v.name, sellRow: { row: null, ink: null, head: null, inside: false }, contractRow: { row: null, ink: null, inside: false }, lever: { button: null, art: null, inside: false }, keyboard: { sellEnter: false, leverSpace: false }, refusedNoInk: false, wipedOnTab: false, still: { inkAtOnce: false, noHead: false, leverNoFlicker: false }, commands: {} };
      await sceneSell(browser, base, v, dir, m, errors);
      await sceneRefused(browser, base, v, m, errors);
      await sceneContract(browser, base, v, dir, m, errors);
      await sceneLever(browser, base, v, dir, m, errors);
      await sceneKeyboard(browser, base, v, m, errors);
      await sceneStill(browser, base, v, dir, m, errors);
      if (v.name === 'phone-844x390') await sceneKlykk(browser, base, v, dir, errors);
      all.push(m);
      // Bursts on the stamp build and the base build, taken in turn (stamp, base, stamp, base...) so drift in the
      // machine's load falls on both alike.
      const builds: [string, string][] = [['stamp', base]];
      if (baseUrl) builds.push(['base-2b0a0cc', baseUrl]);
      const bursts = new Map<string, Awaited<ReturnType<typeof burst>>[]>(builds.map(([label]) => [label, []]));
      for (let i = 0; i < 4; i++) for (const [label, url] of builds) bursts.get(label)!.push(await burst(browser, url, v, label === 'stamp' ? errors : []));
      const runs: Record<string, unknown> = {};
      for (const [label, list] of bursts) {
        const perTap = list.flatMap((b) => b.perTap);
        runs[label] = { perTapMs: stats(perTap), burstWallMs: list.map((b) => +b.wallMs.toFixed(1)), soldPerBurst: list.map((b) => b.sold), realTaps: list.map((b) => b.realTaps) };
        say(`${v.name} ${label}: per-sale handler ${JSON.stringify(stats(perTap))} ms; 20-sale bursts ${list.map((b) => b.wallMs.toFixed(1)).join(', ')} ms; sold ${list.map((b) => b.sold).join(', ')}; 6 real taps ${list.map((b) => `${b.realTaps.wallMs} ms (${b.realTaps.sold} sold)`).join(', ')}`);
        for (const b of list) check(b.sold === 20 && b.realTaps.sold === 6, `${v.name} ${label}: every tap of the burst sold one`);
      }
      timing[v.name] = runs;
    }
    check(errors.length === 0, `no page errors (${errors.length}${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''})`);
  } finally {
    await browser.close();
    for (const s of servers) s.kill();
  }
  writeFileSync(join(OUT, 'measurements.json'), `${JSON.stringify({ views: all, timing }, null, 2)}\n`);
  writeFileSync(join(OUT, 'capture-log.txt'), `${log.join('\n')}\n`);
  if (problems.length > 0) {
    console.error(`${problems.length} problem(s):\n${problems.join('\n')}`);
    process.exitCode = 1;
  }
}

await main();
