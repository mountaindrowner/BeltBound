/**
 * node tools/qa/m7-world-08-capture.ts   (requires a prior `npm run build`)
 *
 * Focused browser evidence for M7-WORLD-08 (phase D, Nacre: Farwatch, the Nursery, the Silent Vault, and clue M6), not
 * `npm run qa:capture`. Copied from tools/qa/m7-world-05-capture.ts: the production build (vite preview of dist/) in
 * headless Chromium at a landscape phone (844x390, touch, 3 device pixels per CSS pixel) and a PC window (1280x720). To
 * docs/testing/evidence/m7-world-08/:
 * - <view>/farwatch-port-board.png: docked at Farwatch Lab in chapter 6, People tab, the port board (two notices, one
 *   overheard exchange), every entry the Lab's own.
 * - <view>/farwatch-hail.png: DOCK tapped in reach of the Lab; Quill's hail as the docking starts.
 * - <view>/radio-farwatch.png, radio-nursery.png: in flight, a caption with its source label in each sector.
 * - <view>/m6-toast.png: the ship at the open Heart of the Silent Vault, PIP's clue toast; <view>/m6-message.png: the
 *   clue in full in Journal > Messages.
 * - sound/<cue>.wav: the ten new cues, rendered by the game's own synth (`beltbornAudioCheck`).
 * Checks to capture-log.txt: the board's counts and ids, the hail in the toast and the saved log, each caption inside
 * the screen and clear of the HUD, the clue in the saved log once, the cues two seconds at most and the Vault's quieter
 * than Farwatch's, and no page errors.
 *
 * The game's clock is not frozen; ambient picks are seeded and the radio's wait is skipped through the ?e2e=1 probe
 * (`beltbornRadioNow`). Browser emulation is not device verification (masterplan §16.1). QA_PORT picks the port (4208).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { NACRE_CLUE } from '../../src/application/event-news.ts';
import { encodeSave } from '../../src/application/save-codec.ts';
import { plainText } from '../../src/application/text-layout.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m7-world-08');
const DIST = join(ROOT, 'dist');
const PORT = Number(process.env['QA_PORT'] ?? 4208);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65534) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
if (!existsSync(join(DIST, 'index.html'))) throw new Error('dist/ has no build; run `npm run build` first');
const BASE = `http://127.0.0.1:${PORT}/`;

const content = bundledContent();
const FARWATCH = 'sector.nacre.farwatch';
const lab = content.sectors.get(FARWATCH)!.stations[0]!;
const CH5 = [...content.missions.values()].filter((m) => m.chapter <= 5).map((m) => m.id);
const GLASS = 'mission.ch6.glassmother';
const VAULT = 'mission.ch6.silent-vault';
const NEW_CUES = ['hydrophone-sweep', 'buoy-blip', 'cradle-sigh', 'far-call', 'spore-patter', 'reef-groan', 'shoal-flutter', 'deep-hum', 'dark-tick', 'glass-settle'].map((c) => `ambient.${c}`);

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
  const r = applyCommand(content, s, { ...body, id: `qa.world08.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}

/** A save in `sector` at (x, y): the given missions done, one under way at `stage`, onboarding and lessons done, nothing pinned. */
function place(sector: string, x: number, y: number, completed: readonly string[], active: string, flags: readonly string[], stage = 0): GameState {
  const s = must(createNewGame(content), { type: 'SkipTutorial' });
  return {
    ...s,
    sectorId: sector,
    flags: { ...s.flags, ...Object.fromEntries(['deed.first-claim', ...flags].map((f) => [f, true])) },
    tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) },
    missions: { active: { [active]: { stage, counts: {}, done: [], missed: [], startedTick: 0 } }, completed: [...completed], pinned: null },
    ship: { ...s.ship, x, y, vx: 0, vy: 0 },
  };
}
const NACRE_FLAGS = ['unlock.cinder', 'unlock.drift', 'unlock.kepler', 'unlock.nacre'];
/** Chapter 6 at Farwatch: Distress at Farwatch done, the Glassmother under way (the Nursery is ringing). */
const atFarwatch = (x: number, y: number): GameState => place(FARWATCH, x, y, [...CH5, 'mission.ch6.farwatch-distress'], GLASS, NACRE_FLAGS);
function dockedState(): GameState {
  return must(must(atFarwatch(lab.x, lab.y + lab.dockRadius - 20), { type: 'Dock', station: lab.id }), { type: 'SkipDocking' });
}
/** In the dock reach with the Lab targeted, ready for DOCK. */
function approachState(): GameState {
  const s = atFarwatch(lab.x - lab.dockRadius + 60, lab.y);
  return must({ ...s, flags: { ...s.flags, [`seen.${lab.id}`]: true } }, { type: 'SelectTarget', target: lab.id });
}
/** Silent Vault under way at the Heart stage, the vault open, the ship arriving at the Heart. */
function heartState(): GameState {
  const stage = content.missions.get(VAULT)!.stages.findIndex((x) => x.id === 'heart');
  const s = place('sector.nacre.silent-vault', 1800, -60, [...CH5, 'mission.ch6.farwatch-distress', GLASS], VAULT, [...NACRE_FLAGS, 'glass.calmed', 'glass.over', 'vault.briefed', 'opened.vault.nacre.silent', 'nacre.prism'], stage);
  return { ...s, vaults: [{ id: 'vault.nacre.silent', status: 'open', lit: ['south-east', 'north', 'south-west'], surges: 0, down: [] }] };
}
const RADIO = [
  { file: 'radio-farwatch.png', sector: FARWATCH, prefix: 'ambience.farwatch.radio.', state: (): GameState => atFarwatch(-2400, 1800) },
  { file: 'radio-nursery.png', sector: 'sector.nacre.nursery', prefix: 'ambience.nursery.radio.', state: (): GameState => place('sector.nacre.nursery', -2400, 1800, [...CH5, 'mission.ch6.farwatch-distress'], GLASS, NACRE_FLAGS) },
];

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

async function open(ctx: BrowserContext, state: GameState, errors: string[]): Promise<Page> {
  const first = await ctx.newPage();
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  const save = encodeSave(state, 1000, Date.now(), content);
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
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(`${BASE}?e2e=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  await page.waitForFunction(() => document.body.dataset['monitorFx'] === undefined, null, { timeout: 10_000 }).catch(() => undefined);
  await page.waitForTimeout(600);
  return page;
}

const press = async (page: Page, v: View, selector: string): Promise<void> => (v.touch ? page.tap(selector) : page.click(selector));
const newContext = (browser: Browser, v: View): Promise<BrowserContext> => browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.dpr, hasTouch: v.touch, isMobile: v.touch });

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
  const ctx = await newContext(browser, v);
  const page = await open(ctx, dockedState(), errors);
  await page.waitForSelector('#tab-people', { timeout: 10_000 });
  await press(page, v, '#tab-people');
  await page.waitForSelector('[data-notice]', { timeout: 5_000 });
  const ids = await page.evaluate(() => [...document.querySelectorAll('[data-notice], [data-overheard]')].map((n) => (n as HTMLElement).dataset['notice'] ?? (n as HTMLElement).dataset['overheard'] ?? ''));
  const notices = await page.locator('[data-notice]').count();
  const talk = await page.locator('[data-overheard]').count();
  check(notices === 2, `${v.name}: two notices on Farwatch Lab's board (${notices})`);
  check(talk <= 1, `${v.name}: at most one overheard exchange (${talk})`);
  check(ids.length > 0 && ids.every((id) => id.startsWith('ambience.farwatch.')), `${v.name}: every board entry is the Lab's own (${ids.join(', ')})`);
  await page.locator(talk > 0 ? '[data-overheard]' : '[data-notice]').last().scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const card = await rect(page, talk > 0 ? '[data-overheard]' : '[data-notice]');
  const nav = await rect(page, '#tab-people');
  check(card !== null && card.right <= v.width + 0.5 && card.left >= -0.5, `${v.name}: the board card is inside the screen width`);
  check(!overlaps(card, nav), `${v.name}: the board does not cover the tab bar`);
  const words = await page.evaluate(() => [...document.querySelectorAll('[data-notice], [data-overheard]')].map((n) => (n as HTMLElement).innerText.replace(/\s+/g, ' ').trim()));
  say(`  board: ${JSON.stringify(words)}`);
  await page.screenshot({ path: join(dir, 'farwatch-port-board.png') });
  await ctx.close();
}

async function hail(browser: Browser, v: View, dir: string, errors: string[]): Promise<void> {
  const ctx = await newContext(browser, v);
  const page = await open(ctx, approachState(), errors);
  const label = await page.evaluate(() => (document.getElementById('btn-action') as HTMLElement | null)?.innerText.trim() ?? '');
  check(/DOCK/i.test(label), `${v.name}: the action button offers DOCK in reach of Farwatch Lab (${label})`);
  await press(page, v, '#btn-action');
  let toast = '';
  for (let i = 0; i < 20 && !/Quill/.test(toast); i++) {
    await page.waitForTimeout(200);
    toast = await page.evaluate(() => (document.getElementById('toast') as HTMLElement | null)?.innerText.replace(/\s+/g, ' ').trim() ?? '');
  }
  say(`  toast: ${toast}`);
  check(/Quill: (Engines to idle, please|Padded for the samples|Capitals are loud)\./.test(toast), `${v.name}: Quill's hail shows as the docking starts`);
  await page.screenshot({ path: join(dir, 'farwatch-hail.png') });
  const s = await page.evaluate(() => (window as unknown as { beltbornState: () => { messageLog: { text: string }[] } }).beltbornState());
  const logged = s.messageLog.filter((m) => /^Quill: “Farwatch Lab\. .+\. .+”$/.test(m.text));
  say(`  logged: ${logged.map((m) => m.text).join(' | ')}`);
  check(logged.length === 1, `${v.name}: the whole hail is in the saved log once, its berth named (${logged.length})`);
  await ctx.close();
}

async function radio(browser: Browser, v: View, dir: string, errors: string[]): Promise<void> {
  for (const r of RADIO) {
    const ctx = await newContext(browser, v);
    const page = await open(ctx, r.state(), errors);
    await page.waitForTimeout(2500);
    let shown = false;
    for (let i = 0; i < 80 && !shown; i++) {
      await page.evaluate(() => (window as unknown as { beltbornRadioNow: () => void }).beltbornRadioNow());
      await page.waitForTimeout(350);
      shown = await page.evaluate(() => !(document.getElementById('radio-caption') as HTMLElement).hidden);
    }
    check(shown, `${v.name}: a radio caption shows in flight in ${r.sector}`);
    if (shown) {
      const chip = await rect(page, '#radio-caption');
      const text = await page.evaluate(() => (document.getElementById('radio-caption') as HTMLElement).innerText.replace(/\s+/g, ' ').trim());
      const id = await page.evaluate(() => (window as unknown as { beltbornAmbience: () => { radio: { showing: { id: string } | null } } }).beltbornAmbience().radio.showing?.id ?? '');
      say(`  caption: ${text} (${id})`);
      check(id.startsWith(r.prefix), `${v.name}: the caption is the sector's own (${id})`);
      check(chip !== null && chip.left >= 0 && chip.right <= v.width && chip.top >= 0 && chip.bottom <= v.height, `${v.name}: the caption is inside the screen`);
      for (const other of ['#pip-bark', '#toast', '#btn-action', '#objective-chip']) check(!overlaps(chip, await rect(page, other)), `${v.name}: the caption is clear of ${other}`);
      await page.screenshot({ path: join(dir, r.file) });
    }
    await ctx.close();
  }
}

const textOf = (page: Page, selector: string): Promise<string> => page.evaluate((sel) => (document.querySelector(sel) as HTMLElement | null)?.innerText.replace(/\s+/g, ' ').trim() ?? '', selector);

async function clue(browser: Browser, v: View, dir: string, errors: string[]): Promise<void> {
  const ctx = await newContext(browser, v);
  const page = await open(ctx, heartState(), errors);
  // The first ticks reach the Heart; PIP's vault call is announced, then the clue.
  await page.waitForFunction((mission) => ((window as unknown as { beltbornState: () => { missions: { active: Record<string, { stage: number }> } } }).beltbornState().missions.active[mission]?.stage ?? 0) >= 3, VAULT, { timeout: 15_000 });
  let toast = '';
  for (let i = 0; i < 40 && !/candidate world/.test(toast); i++) {
    await page.waitForTimeout(250);
    toast = await textOf(page, '#toast');
  }
  say(`  toast: ${toast}`);
  check(/candidate world/.test(toast), `${v.name}: PIP's clue toast shows at the Heart`);
  await page.screenshot({ path: join(dir, 'm6-toast.png') });
  const logged = await page.evaluate((text) => (window as unknown as { beltbornState: () => { messageLog: { text: string }[] } }).beltbornState().messageLog.filter((m) => m.text === text).length, plainText(NACRE_CLUE.heart.text));
  check(logged === 1, `${v.name}: the clue is in the saved message log once (${logged})`);
  // Journal > Messages: the newest discovery, in full.
  await press(page, v, '#btn-pause');
  await page.waitForTimeout(400);
  await press(page, v, '#btn-journal');
  await page.waitForTimeout(400);
  await press(page, v, '#journal-tab-messages');
  await page.waitForTimeout(400);
  const row = page.locator('[data-message="discovery"]').first();
  await (v.touch ? row.tap() : row.click());
  await page.waitForSelector('#message-detail', { timeout: 5_000 });
  await page.waitForTimeout(300);
  const detail = await textOf(page, '#message-detail');
  say(`  message: ${detail}`);
  check(detail.includes('Settlement projects') && detail.includes('It seemed rude not to'), `${v.name}: Journal > Messages shows the clue in full`);
  await page.screenshot({ path: join(dir, 'm6-message.png') });
  await ctx.close();
}

async function sound(browser: Browser, errors: string[]): Promise<void> {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await open(ctx, atFarwatch(-2400, 1800), errors);
  const result = await page.evaluate(() => (window as unknown as { beltbornAudioCheck: (wav: boolean) => Promise<{ stats: { id: string; seconds: number; peakDb: number; rmsDb: number }[]; wav: Record<string, string> }> }).beltbornAudioCheck(true));
  const dir = join(OUT, 'sound');
  mkdirSync(dir, { recursive: true });
  for (const id of NEW_CUES) {
    const st = result.stats.find((x) => x.id === id);
    say(`  ${id}: ${st ? `${st.seconds.toFixed(2)} s, peak ${st.peakDb.toFixed(1)} dB, rms ${st.rmsDb.toFixed(1)} dB` : 'not rendered'}`);
    check(st !== undefined && st.seconds <= 2.1 && Number.isFinite(st.peakDb), `${id} rendered, two seconds at most, not silent`);
    if (result.wav[id] !== undefined) writeFileSync(join(dir, `${id}.wav`), Buffer.from(result.wav[id], 'base64'));
  }
  const peak = (id: string): number => result.stats.find((x) => x.id === id)?.peakDb ?? 0;
  const vault = Math.max(...['deep-hum', 'dark-tick', 'glass-settle'].map((c) => peak(`ambient.${c}`)));
  const lab = Math.max(...['hydrophone-sweep', 'buoy-blip', 'cradle-sigh', 'far-call'].map((c) => peak(`ambient.${c}`)));
  check(vault < lab, `the Silent Vault's cues peak lower than Farwatch's (${vault.toFixed(1)} < ${lab.toFixed(1)} dB)`);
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
        await hail(browser, v, dir, errors);
        await radio(browser, v, dir, errors);
        await clue(browser, v, dir, errors);
      }
      say('== sound');
      await sound(browser, errors);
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
