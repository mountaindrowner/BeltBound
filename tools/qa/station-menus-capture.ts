/**
 * node tools/qa/station-menus-capture.ts [view ...]   (requires a prior `npm run build`, or QA_BASE for a dev server)
 *
 * M6-UI-STATION evidence, focused (not `npm run qa:capture`): the docked Workshop and Hangar driven by taps, as a player
 * does, at Dock Nine in a Jackal with a Kestrel parked beside it. For each view it opens the Workshop, a gun's tray, looks
 * at a part, buys and fits it (one picture with the part in the air, one as it lands), presses a refused button, undoes
 * nothing it should not, then the Hangar: your ships, the yard's, buying one and flying it. It measures, and fails on:
 * the six key stats and the Buy & fit button wholly on screen, targets at least 44 px, nothing wider than its page, and
 * the state after each tap (credits, fit, ship flown). Pictures and `capture-log.txt` go to
 * docs/testing/evidence/m6-ui-station/. The save goes into the game's IndexedDB; everything else is a tap.
 * Browser emulation is not device verification (masterplan §16.1). QA_PORT picks the preview port (4193).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(ROOT, process.env['QA_OUT'] ?? 'docs/testing/evidence/m6-ui-station');
const PORT = Number(process.env['QA_PORT'] ?? 4193);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const DEV = process.env['QA_BASE'];
const BASE = DEV ?? `http://127.0.0.1:${PORT}/`;
if (DEV === undefined && !existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

interface View {
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly dpr: number;
  readonly touch: boolean;
  readonly settings?: Readonly<Record<string, string>>;
}
const VIEWS: readonly View[] = [
  { name: 'phone', width: 844, height: 390, dpr: 2, touch: true },
  { name: 'pc', width: 1280, height: 720, dpr: 1, touch: false },
  { name: 'small', width: 667, height: 375, dpr: 2, touch: true },
  { name: 'largest', width: 844, height: 390, dpr: 2, touch: true, settings: { 'beltborn.settings.text-size': 'largest' } },
  { name: 'mirrored', width: 844, height: 390, dpr: 2, touch: true, settings: { 'beltborn.settings.mirror-controls': '1' } },
  { name: 'desktop', width: 1920, height: 1080, dpr: 1, touch: false },
];

const content = bundledContent();
let cmdId = 0;
type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;
function must(s: GameState, body: Body): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.station.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${body.type}: ${r.code} ${r.detail}`);
  return r.value.state;
}

/** Docked at Dock Nine in a Jackal with its guns on, the Kestrel parked, and enough for one gun and one small ship. */
function dockedInJackal(credits: number): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  const dock = content.sectors.get(s.sectorId)!.stations[0]!;
  s = { ...s, credits: 60_000, ship: { ...s.ship, x: dock.x, y: dock.y + dock.dockRadius - 20, vx: 0, vy: 0 } };
  s = must(must(s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
  s = must(s, { type: 'BuyHull', hull: 'hull.ragline.jackal' });
  s = must(s, { type: 'SwitchShip', ship: s.hangar[0]!.id });
  for (const [slot, module] of [['weapon-1', 'module.weapon.autocannon-mk1'], ['mining-1', 'module.mining.laser-mk2'], ['utility-1', 'module.utility.cargo-rack']] as const) {
    s = must(s, { type: 'BuyModule', module });
    const instance = Object.keys(s.modules).filter((i) => s.modules[i] === module && !Object.values(s.fit).includes(i) && !s.hangar.some((h) => Object.values(h.fit).includes(i)))[0]!;
    s = must(s, { type: 'Install', slot, instance, expectedFitVersion: s.fitVersion });
  }
  return { ...s, credits, hostileLog: ['enemy.scavenger.gnat'], tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
}

const log: string[] = [];
const problems: string[] = [];

async function open(context: BrowserContext, view: View, save: string, errors: string[]): Promise<Page> {
  if (view.settings) await context.addInitScript((all: Record<string, string>) => { for (const [k, v] of Object.entries(all)) localStorage.setItem(k, v); }, { ...view.settings });
  const first = await context.newPage();
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 40_000 });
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
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(`${BASE}?e2e=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 40_000 });
  await page.waitForSelector('#tab-workshop');
  // The monitor's boot is over.
  await page.waitForTimeout(900);
  return page;
}

const stateOf = (page: Page): Promise<GameState> => page.evaluate(() => (window as unknown as { beltbornState: () => unknown }).beltbornState()) as Promise<GameState>;

/** What must hold on every still: key things wholly on screen, targets big enough, nothing sticking out of the page. */
async function measure(page: Page, view: View, step: string, need: readonly string[]): Promise<void> {
  const bad = await page.evaluate((selectors) => {
    const out: string[] = [];
    const vis = (n: Element): DOMRect | null => {
      const r = n.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(n).visibility !== 'hidden' ? r : null;
    };
    const body = document.querySelector('#panel .fr-body')!.getBoundingClientRect();
    for (const s of selectors) {
      const found = Array.from(document.querySelectorAll(s));
      if (found.length === 0) out.push(`${s} is missing`);
      for (const n of found) {
        const r = vis(n);
        if (r === null) out.push(`${s} is hidden`);
        else if (r.left < body.left - 1 || r.right > body.right + 1 || r.top < body.top - 1 || r.bottom > body.bottom + 1) out.push(`${s} is cut off (${Math.round(r.left - body.left)},${Math.round(r.top - body.top)} to ${Math.round(r.right - body.left)},${Math.round(r.bottom - body.top)} in ${Math.round(body.width)}x${Math.round(body.height)})`);
        else {
          const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          if (top !== null && !n.contains(top) && !top.contains(n) && !top.closest('.bay-say, .fit-stamp')) out.push(`${s} is covered by .${top.className}`);
        }
      }
    }
    for (const n of Array.from(document.querySelectorAll('#panel button'))) {
      const r = vis(n);
      if (r !== null && (r.width < 43.5 || r.height < 43.5)) out.push(`button "${(n.textContent || n.getAttribute('aria-label') || '').trim().slice(0, 20)}" is ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    for (const n of Array.from(document.querySelectorAll('.ws-go, .ws-alt, .st p, .hg-role, .hg-tile b, .hg-vs b, .ws-part b, .fr-bottom-item .lbl, .hg-tag b, .ws-name b'))) {
      if (vis(n) !== null && n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).display !== 'inline') out.push(`text does not fit: "${(n.textContent ?? '').slice(0, 30)}" ${n.scrollWidth}>${n.clientWidth}`);
    }
    if (document.documentElement.scrollWidth > innerWidth) out.push('the page scrolls sideways');
    return [...new Set(out)];
  }, need);
  for (const b of bad) problems.push(`${view.name} ${step}: ${b}`);
  log.push(`${view.name} ${step}: ${bad.length === 0 ? 'ok' : `${bad.length} problem(s)`}`);
}

const expect = (view: View, step: string, ok: boolean, what: string): void => {
  if (!ok) problems.push(`${view.name} ${step}: ${what}`);
};

async function run(browser: Browser, view: View): Promise<void> {
  const errors: string[] = [];
  const start = dockedInJackal(6600);
  const context = await browser.newContext({ viewport: { width: view.width, height: view.height }, deviceScaleFactor: view.dpr, hasTouch: view.touch, isMobile: view.touch });
  const page = await open(context, view, encodeSave(start, 1000, Date.now(), content), errors);
  const tap = async (sel: string, force = false): Promise<void> => {
    const at = page.locator(sel).first();
    if (view.touch) await at.tap({ force });
    else await at.click({ force });
  };
  const shot = async (name: string): Promise<void> => {
    await page.screenshot({ path: join(OUT, `${view.name}-${name}.png`) });
  };
  const STATS = ['hull', 'arcshell', 'damage', 'speed', 'cargo', 'power'].map((k) => `#ship-stats [data-stat="${k}"]`);
  try {
    await shot('00-market');
    await tap('#tab-workshop');
    await page.waitForTimeout(500);
    await measure(page, view, 'workshop', [...STATS, '#btn-sim']);
    await shot('01-workshop');

    // A gun on the ship itself, then its tray.
    await tap('#panel [data-mark="weapon-1"]');
    await page.waitForTimeout(400);
    await measure(page, view, 'gun tray', [...STATS, '.ws-tray', '[data-remove="weapon-1"]']);
    await shot('02-gun-tray');
    await tap('[data-offer="module.weapon.pulse-laser-mk1"]');
    await page.waitForTimeout(300);
    await measure(page, view, 'part chosen', [...STATS, 'button[data-module="module.weapon.pulse-laser-mk1"]']);
    await shot('03-part-chosen');
    const before = await stateOf(page);
    await tap('button[data-module="module.weapon.pulse-laser-mk1"]');
    await page.waitForTimeout(150);
    await shot('04-in-the-air');
    await page.waitForTimeout(700);
    await shot('05-fitted');
    const after = await stateOf(page);
    expect(view, 'fit', after.modules[after.fit['weapon-1']!] === 'module.weapon.pulse-laser-mk1', 'the pulse laser should be on weapon-1');
    expect(view, 'fit', after.credits < before.credits, 'it should have been paid for');
    await page.waitForTimeout(1300);
    await measure(page, view, 'after the fit', [...STATS, '#btn-undo-fit', '#btn-sim']);
    await tap('#btn-undo-fit');
    await page.waitForTimeout(300);
    const undone = await stateOf(page);
    expect(view, 'undo', undone.modules[undone.fit['weapon-1']!] === 'module.weapon.autocannon-mk1', 'undo should put the autocannon back');

    await tap('#panel [data-socket="utility-2"]');
    await page.waitForTimeout(300);
    await measure(page, view, 'bay tray', [...STATS, '.ws-tray']);
    await shot('07-inside-bay');
    if ((await page.locator('#panel [data-extra-spot]').count()) > 0) {
      await tap('#panel [data-extra-spot]');
      await page.waitForTimeout(250);
      await measure(page, view, 'extra spot', [...STATS, '[data-open-spot]']);
      await shot('08-extra-spot');
    }
    await tap('#btn-tray-close');
    await tap('#btn-sim');
    await page.waitForTimeout(300);
    await measure(page, view, 'practice fight', [...STATS, '#btn-sim-start']);
    await shot('09-sim');

    // The Hangar.
    await tap('#tab-hangar');
    await page.waitForTimeout(400);
    await measure(page, view, 'hangar', ['.hg-tile', '.hg-vs > div', '.hg-act button', '.hg-seg button']);
    await shot('10-hangar');
    await tap('.hg-car:not(.on)');
    await page.waitForTimeout(250);
    await measure(page, view, 'parked ship', ['.hg-tile', '.hg-vs > div', '[data-fly]']);
    await shot('11-parked');
    await tap('.hg-morebtn');
    await page.waitForTimeout(250);
    await shot('12-parked-more');
    await tap('[data-list="sale"]');
    await page.waitForTimeout(300);
    await measure(page, view, 'for sale', ['.hg-tile', '[data-buy-hull]', '.hg-filters']);
    await shot('13-for-sale');
    await tap('[data-row="hull:hull.vela.needle"]');
    await page.waitForTimeout(250);
    await measure(page, view, 'needle', ['.hg-tile', '.hg-vs > div', '[data-buy-hull]']);
    await shot('14-needle');
    // One it cannot afford.
    const far = await page.evaluate(() => Array.from(document.querySelectorAll('.hg-car')).filter((n) => n.querySelector('em.dear') !== null && n.querySelector('.ico') === null).at(-1)?.getAttribute('data-row') ?? null);
    if (far !== null) {
      await tap(`[data-row="${far}"]`);
      await page.waitForTimeout(200);
      await tap('[data-buy-hull]', true);
      await page.waitForTimeout(250);
      expect(view, 'hull refused', (await page.locator('.bay-say.bad').count()) === 1, 'a hull that costs too much should say so');
      await shot('15-hull-refused');
    }
    await tap('[data-row="hull:hull.vela.needle"]');
    const rich = await stateOf(page);
    await tap('[data-buy-hull="hull.vela.needle"]');
    await page.waitForTimeout(450);
    const bought = await stateOf(page);
    expect(view, 'buy', bought.hangar.length === rich.hangar.length + 1, 'the Needle should be in the hangar');
    await measure(page, view, 'bought', ['.hg-pip p', '[data-fly-new]', '[data-later]']);
    await shot('16-bought');
    await tap('[data-fly-new]');
    await page.waitForTimeout(400);
    const flying = await stateOf(page);
    expect(view, 'fly', flying.hullId === 'hull.vela.needle', `should be flying the Needle, is in ${flying.hullId}`);
    await shot('17-flying');
    await tap('[data-open-workshop]');
    await page.waitForTimeout(400);
    await measure(page, view, 'empty ship', [...STATS]);
    await shot('18-empty-needle');

    // Something it cannot take: red, pressable, and it says what is short.
    await tap('#panel [data-socket="weapon-1"]');
    await page.waitForTimeout(300);
    const dear = await page.evaluate(() => {
      const row = Array.from(document.querySelectorAll('.ws-part')).find((n) => n.querySelector('em.dear')) ?? Array.from(document.querySelectorAll('.ws-part')).at(-1);
      return row?.getAttribute('data-offer') ?? null;
    });
    if (dear !== null) {
      await tap(`[data-offer="${dear}"]`);
      await page.waitForTimeout(200);
      await tap(`button[data-module="${dear}"]`, true);
      await page.waitForTimeout(250);
      const said = await page.locator('.bay-say.bad').textContent().catch(() => null);
      expect(view, 'refused', said !== null, `pressing a refused ${dear} should say why`);
      log.push(`${view.name} refused: ${dear}: "${await page.locator(`button[data-module="${dear}"]`).textContent()}" / "${said}"`);
      await measure(page, view, 'refused', [...STATS, `button[data-module="${dear}"]`]);
      await shot('19-refused');
    }
  } catch (e) {
    problems.push(`${view.name}: ${e instanceof Error ? e.message.split('\n').slice(0, 3).join(' ') : String(e)}`);
    await shot('error').catch(() => undefined);
  }
  for (const e of errors) problems.push(`${view.name}: console: ${e}`);
  await context.close();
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

const wanted = process.argv.slice(2);
const views = wanted.length === 0 ? VIEWS : VIEWS.filter((v) => wanted.includes(v.name));
const server = DEV === undefined ? spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore' }) : null;
try {
  if (server !== null) await waitForServer(server);
  const browser = await chromium.launch();
  // Two at a time: each view is its own browser context.
  const queue = [...views];
  await Promise.all([0, 1].map(async () => {
    for (let v = queue.shift(); v !== undefined; v = queue.shift()) await run(browser, v);
  }));
  await browser.close();
} finally {
  server?.kill();
}
const lines = [...log, '', problems.length === 0 ? 'No problems.' : `${problems.length} problem(s):`, ...problems];
writeFileSync(join(OUT, 'capture-log.txt'), `${lines.join('\n')}\n`);
console.log(lines.join('\n'));
if (problems.length > 0) process.exitCode = 1;
