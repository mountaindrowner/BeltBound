/**
 * node tools/qa/m7-world-03-capture.ts   (requires a prior `npm run build`)
 *
 * Focused browser evidence for M7-WORLD-03 (Cinder's living world), not `npm run qa:capture`. Copied from
 * tools/qa/m7-world-02-capture.ts: the production build (vite preview of dist/) in headless Chromium at a landscape
 * phone (844x390, touch, 3 device pixels per CSS pixel) and a PC window (1280x720). To
 * docs/testing/evidence/m7-world-cinder/:
 * - <view>/port-board.png: docked at the Foundry Exchange, People tab, the port board (two notices, one overheard
 *   exchange), every entry Cinder's own.
 * - <view>/radio-caption.png: in flight in the Foundry Exchange, a caption with its source label.
 * - <view>/cinder-clue-tikk.png, cinder-clue-pip.png: Tikk-of-Two's conversation at the Ember Run's fee, the fee chosen
 *   and the farewell answered with the real buttons; Tikk's line a moment after, then PIP's (clue M2).
 * - phone-844x390/cinder-clue-log.png: Journal > Messages with both lines in the saved log.
 * Checks to capture-log.txt: the board's counts and ids, the caption inside the screen and clear of the HUD, the
 * toasts in order, the clue in the saved message log once each (and the Ember Run completed by the fee, unchanged),
 * and no page errors.
 *
 * The game's clock is not frozen; ambient picks are seeded and the radio's wait is skipped through the ?e2e=1 probe
 * (`beltbornRadioNow`). Browser emulation is not device verification (masterplan §16.1). QA_PORT picks the port (4196; 4193 and 4194 are other captures').
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { encodeSave } from '../../src/application/save-codec.ts';
import { CINDER_CLUE } from '../../src/application/event-news.ts';
import { plainText } from '../../src/application/text-layout.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m7-world-cinder');
const DIST = join(ROOT, 'dist');
const PORT = Number(process.env['QA_PORT'] ?? 4196);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65534) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
if (!existsSync(join(DIST, 'index.html'))) throw new Error('dist/ has no build; run `npm run build` first');
const BASE = `http://127.0.0.1:${PORT}/`;

const content = bundledContent();
const SECTOR = 'sector.cinder.foundry-exchange';
const sector = content.sectors.get(SECTOR)!;
const dock = sector.stations[0]!;
const tikk = sector.contacts.find((c) => c.id === 'contact.tikk-of-two')!;
const EMBER = 'mission.ch2.ember-run';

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
  const r = applyCommand(content, s, { ...body, id: `qa.world03.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}

/**
 * Chapter 2 in Cinder: chapter 1 and More Hands done, the Ember Run at its last stage (the copper delivered, the
 * miner seen to), Cinder open, onboarding and lessons done, nothing pinned.
 */
function chapter2(): GameState {
  const s = must(createNewGame(content), { type: 'SkipTutorial' });
  const flags = { ...s.flags, 'deed.first-claim': true, 'unlock.cinder': true, 'ember.offered': true, 'tikk.met': true, 'ember.distress': true, 'dory.resolved': true, 'ember.copper-1': true, 'ember.copper-2': true } as Record<string, true>;
  const fee = content.missions.get(EMBER)!.stages.length - 1;
  return {
    ...s,
    sectorId: SECTOR,
    flags,
    tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) },
    missions: { active: { [EMBER]: { stage: fee, counts: {}, done: [], missed: [], startedTick: 0 } }, completed: ['mission.ch1.broken-contract', 'mission.ch1.empty-rock', 'mission.ch1.hollow-17', 'mission.ch2.more-hands'], pinned: null },
    ship: { ...s.ship, x: -1600, y: 300, vx: 0, vy: 0 },
  };
}
function dockedState(): GameState {
  const s = chapter2();
  return must(must({ ...s, ship: { ...s.ship, x: dock.x, y: dock.y + dock.dockRadius - 20, vx: 0, vy: 0 } }, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
}
/** In Tikk's conversation at the fee (the node both routes reach), beside his ship. */
function feeState(): GameState {
  const s = chapter2();
  return { ...s, ship: { ...s.ship, x: tikk.x, y: tikk.y + 70, vx: 0, vy: 0 }, dialogue: { id: CINDER_CLUE.dialogue, node: 'tools' } };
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
  const ctx = await browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.dpr, hasTouch: v.touch, isMobile: v.touch });
  const page = await open(ctx, dockedState(), {}, errors);
  await page.waitForSelector('#tab-people', { timeout: 10_000 });
  await press(page, v, '#tab-people');
  await page.waitForSelector('[data-notice]', { timeout: 5_000 });
  const ids = await page.evaluate(() => [...document.querySelectorAll('[data-notice], [data-overheard]')].map((n) => (n as HTMLElement).dataset['notice'] ?? (n as HTMLElement).dataset['overheard'] ?? ''));
  const notices = await page.locator('[data-notice]').count();
  const talk = await page.locator('[data-overheard]').count();
  check(notices === 2, `${v.name}: two notices on the Foundry's board (${notices})`);
  check(talk <= 1, `${v.name}: at most one overheard exchange (${talk})`);
  check(ids.length > 0 && ids.every((id) => id.startsWith('ambience.cinder.')), `${v.name}: every board entry is Cinder's own (${ids.join(', ')})`);
  await page.locator(talk > 0 ? '[data-overheard]' : '[data-notice]').last().scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const card = await rect(page, talk > 0 ? '[data-overheard]' : '[data-notice]');
  const nav = await rect(page, '#tab-people');
  check(card !== null && card.right <= v.width + 0.5 && card.left >= -0.5, `${v.name}: the board card is inside the screen width`);
  check(!overlaps(card, nav), `${v.name}: the board does not cover the tab bar`);
  const words = await page.evaluate(() => [...document.querySelectorAll('[data-notice], [data-overheard]')].map((n) => (n as HTMLElement).innerText.replace(/\s+/g, ' ').trim()));
  say(`  board: ${JSON.stringify(words)}`);
  await page.screenshot({ path: join(dir, 'port-board.png') });
  await ctx.close();
}

async function radio(browser: Browser, v: View, dir: string, errors: string[]): Promise<void> {
  const ctx = await browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.dpr, hasTouch: v.touch, isMobile: v.touch });
  const page = await open(ctx, chapter2(), {}, errors);
  await page.waitForTimeout(2500);
  let shown = false;
  for (let i = 0; i < 60 && !shown; i++) {
    await page.evaluate(() => (window as unknown as { beltbornRadioNow: () => void }).beltbornRadioNow());
    await page.waitForTimeout(350);
    shown = await page.evaluate(() => !(document.getElementById('radio-caption') as HTMLElement).hidden);
  }
  check(shown, `${v.name}: a radio caption shows in flight at the Foundry Exchange`);
  if (shown) {
    const chip = await rect(page, '#radio-caption');
    const text = await page.evaluate(() => (document.getElementById('radio-caption') as HTMLElement).innerText.replace(/\s+/g, ' ').trim());
    const id = await page.evaluate(() => (window as unknown as { beltbornAmbience: () => { radio: { showing: { id: string } | null } } }).beltbornAmbience().radio.showing?.id ?? '');
    say(`  caption: ${text} (${id})`);
    check(id.startsWith('ambience.cinder.radio.'), `${v.name}: the caption is Cinder's (${id})`);
    check(chip !== null && chip.left >= 0 && chip.right <= v.width && chip.top >= 0 && chip.bottom <= v.height, `${v.name}: the caption is inside the screen`);
    for (const other of ['#pip-bark', '#toast', '#btn-action', '#objective-chip']) check(!overlaps(chip, await rect(page, other)), `${v.name}: the caption is clear of ${other}`);
    await page.screenshot({ path: join(dir, 'radio-caption.png') });
  }
  await ctx.close();
}

/** Tikk's fee, then his farewell, with the real buttons; the two toasts of clue M2, then the saved log. */
async function clue(browser: Browser, v: View, dir: string, errors: string[]): Promise<void> {
  const ctx = await browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.dpr, hasTouch: v.touch, isMobile: v.touch });
  const page = await open(ctx, feeState(), {}, errors);
  const choose = async (choice: string): Promise<boolean> => {
    const sel = `.dialogue-frame [data-choice="${choice}"]:not([disabled])`;
    for (let i = 0; i < 12; i++) {
      if ((await page.locator(sel).count()) > 0) {
        await press(page, v, sel);
        await page.waitForTimeout(500);
        return true;
      }
      if ((await page.locator('#btn-continue').count()) > 0) await press(page, v, '#btn-continue');
      await page.waitForTimeout(400);
    }
    return false;
  };
  check(await choose('scanner'), `${v.name}: Tikk's fee offered and the survey scanner chosen`);
  check(await choose('klik'), `${v.name}: the farewell answered ("Klik-klik.")`);
  const state = (): Promise<{ messageLog: { text: string; category: string }[]; missions: { completed: string[] }; dialogue: unknown }> => page.evaluate(() => (window as unknown as { beltbornState: () => never }).beltbornState());
  const toast = (): Promise<string> => page.evaluate(() => (document.getElementById('toast') as HTMLElement | null)?.innerText.replace(/\s+/g, ' ').trim() ?? '');
  await page.waitForTimeout(CINDER_CLUE.tikkDelayMs + 900);
  const first = await toast();
  say(`  toast 1: ${first}`);
  check(/Tikk/.test(first), `${v.name}: Tikk's line shows a moment after the farewell`);
  await page.screenshot({ path: join(dir, 'cinder-clue-tikk.png') });
  await page.waitForTimeout(CINDER_CLUE.pipDelayMs - CINDER_CLUE.tikkDelayMs);
  const second = await toast();
  say(`  toast 2: ${second}`);
  check(/PIP/.test(second), `${v.name}: PIP's line follows`);
  await page.screenshot({ path: join(dir, 'cinder-clue-pip.png') });
  const s = await state();
  const tikkText = plainText(`${CINDER_CLUE.speaker}: “${CINDER_CLUE.tikk}”`);
  const pipText = plainText(CINDER_CLUE.pip);
  const count = (t: string): number => s.messageLog.filter((m) => m.text === t).length;
  check(count(tikkText) === 1 && count(pipText) === 1, `${v.name}: both lines are in the saved message log once (${count(tikkText)}, ${count(pipText)})`);
  check(s.messageLog.filter((m) => m.text === tikkText || m.text === pipText).every((m) => m.category === 'discovery'), `${v.name}: logged under Discovery`);
  check(s.missions.completed.includes(EMBER) && s.dialogue === null, `${v.name}: the Ember Run completed by its own fee, the conversation closed`);
  if (v.touch) {
    await press(page, v, '#btn-pause');
    await page.waitForTimeout(400);
    await press(page, v, '#btn-journal');
    await page.waitForTimeout(400);
    await press(page, v, '#journal-tab-messages');
    await page.waitForTimeout(500);
    const rows = await page.evaluate(() => [...document.querySelectorAll('[data-message]')].slice(0, 6).map((n) => (n as HTMLElement).innerText.replace(/\s+/g, ' ').trim().slice(0, 90)));
    say(`  log rows: ${JSON.stringify(rows)}`);
    check(rows.some((r) => r.includes('Tikk-of-Two')) && rows.some((r) => r.includes('Hollow-17')), `${v.name}: Journal > Messages lists both lines`);
    await page.screenshot({ path: join(dir, 'cinder-clue-log.png') });
  }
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
        await clue(browser, v, dir, errors);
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
