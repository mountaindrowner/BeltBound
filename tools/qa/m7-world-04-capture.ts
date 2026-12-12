/**
 * node tools/qa/m7-world-04-capture.ts   (requires a prior `npm run build`)
 *
 * Focused browser evidence for M7-WORLD-04 (the Broken Armada's living world), not `npm run qa:capture`. The production
 * build (vite preview of dist/) in headless Chromium at a landscape phone (844x390, touch, 3 device pixels per CSS
 * pixel) and a PC window (1280x720). To docs/testing/evidence/m7-world-armada/:
 * - <view>/evidence-flight.png and evidence-card.png: in the Armada, the charted service tender Carry the One targeted,
 *   then its story in the target details (the info button).
 * - <view>/radio-caption.png: in flight in the Armada with the gate-key expedition on, a sparse expedition caption.
 * - phone-844x390/m3-toast.png: the Ninth Hour deep scanned with the real DEEP SCAN button at the handshake stage, PIP's
 *   clue toast a moment after Sorrel's call is announced; <view>/m3-message.png: the clue in full in Journal > Messages.
 * - sound/*.wav: the three Armada cues rendered offline by the game's own synth (for listening), peaks in the log.
 * Checks to capture-log.txt: the card's text, the caption inside the screen and clear of the bark, toast and buttons,
 * the radio staying silent before the expedition, the clue in the saved message log once, and no page errors.
 *
 * The game's clock is not frozen (Phaser runs on the browser's animation frames); every ambient pick is seeded, and the
 * radio's wait is skipped through the ?e2e=1 probe (`beltbornRadioNow`), so a capture does not wait minutes of play.
 * Browser emulation is not device verification (masterplan §16.1). QA_PORT picks the preview port (4194).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { ARMADA_CLUE } from '../../src/application/event-news.ts';
import { encodeSave } from '../../src/application/save-codec.ts';
import { plainText } from '../../src/application/text-layout.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m7-world-armada');
const DIST = join(ROOT, 'dist');
const PORT = Number(process.env['QA_PORT'] ?? 4194);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65534) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
if (!existsSync(join(DIST, 'index.html'))) throw new Error('dist/ has no build; run `npm run build` first');
const BASE = `http://127.0.0.1:${PORT}/`;

const content = bundledContent();
const SECTOR = 'sector.drift.broken-armada';
const MISSION = 'mission.ch3.broken-armada';
const sector = content.sectors.get(SECTOR)!;
const tender = sector.landmarks.find((l) => l.id === 'landmark.armada.carry-the-one')!;
const ninth = sector.landmarks.find((l) => l.id === 'landmark.ninth-hour')!;
const BEFORE = ['mission.ch1.broken-contract', 'mission.ch1.empty-rock', 'mission.ch1.hollow-17', 'mission.ch2.more-hands', 'mission.ch2.ember-run', 'mission.ch2.second-seat', 'mission.ch3.freeport-passage', 'mission.ch3.no-captain'];
/** Before 3.3 can start (it starts on its own once 3.2 is done): 3.2 not finished yet. */
const BEFORE_ARMADA = BEFORE.filter((m) => m !== 'mission.ch3.no-captain');
const RADIO_FLAGS = ['credentials.offered', 'armada.kade', 'seen.landmark.graveyard-marker'];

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
  const r = applyCommand(content, s, { ...body, id: `qa.world04.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}

/**
 * Chapter 3 in the Armada: chapters 1-2 and 3.1-3.2 done, lessons done, at the given place. `stage`: the Broken Armada
 * under way at that stage (2: the handshake, seals aboard and Kade paid), or not started (null).
 */
function armada(x: number, y: number, flags: readonly string[], stage: number | null, completed: readonly string[] = BEFORE): GameState {
  const fresh = must(createNewGame(content), { type: 'SkipTutorial' });
  // Entered properly, so the Armada's own rocks are in the save.
  const s0 = enterSector(content, fresh, SECTOR, x, y, 0, []);
  const active = stage === null ? {} : { [MISSION]: { stage, counts: {}, done: [], missed: [], startedTick: 0 } };
  return {
    ...s0,
    ship: { ...s0.ship, x, y, vx: 0, vy: 0 },
    flags: { ...s0.flags, ...Object.fromEntries(flags.map((f) => [f, true as const])), 'visited.sector.drift.freeport': true, [`visited.${SECTOR}`]: true },
    tutorial: { ...s0.tutorial, lessons: content.lessons.map((l) => l.id) },
    missions: { ...s0.missions, completed: [...completed], active, pinned: stage === null ? null : MISSION },
  };
}
function cardState(): GameState {
  return must(armada(tender.x - 170, tender.y + 30, [...RADIO_FLAGS, `seen.${tender.id}`], null), { type: 'SelectTarget', target: tender.id });
}
const radioState = (flags: readonly string[], completed: readonly string[] = BEFORE): GameState => armada(-3400, 2600, flags, null, completed);
function handshakeState(): GameState {
  return must(armada(ninth.x - 900, ninth.y + 400, ['credentials.offered', 'armada.kade', 'credentials.seals', 'kade.paid', `seen.${ninth.id}`], 2), { type: 'SelectTarget', target: ninth.id });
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

async function open(ctx: BrowserContext, state: GameState, errors: string[]): Promise<Page> {
  const first = await ctx.newPage();
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 30_000 });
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
  await page.waitForSelector('body[data-ready="true"]', { timeout: 30_000 });
  await page.waitForFunction(() => document.body.dataset['monitorFx'] === undefined, null, { timeout: 10_000 }).catch(() => undefined);
  await page.waitForTimeout(600);
  return page;
}

const context = (browser: Browser, v: View): Promise<BrowserContext> => browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.dpr, hasTouch: v.touch, isMobile: v.touch });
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
const textOf = (page: Page, selector: string): Promise<string> => page.evaluate((sel) => (document.querySelector(sel) as HTMLElement | null)?.innerText.replace(/\s+/g, ' ').trim() ?? '', selector);

async function evidenceCard(browser: Browser, v: View, dir: string, errors: string[]): Promise<void> {
  const ctx = await context(browser, v);
  const page = await open(ctx, cardState(), errors);
  await page.waitForSelector('#target-card:not([hidden])', { timeout: 10_000 });
  await page.waitForTimeout(500);
  const card = await textOf(page, '#target-card');
  say(`  card: ${card}`);
  check(card.includes(tender.name.slice(0, 18)), `${v.name}: the target card names the tender`);
  const probe = await page.evaluate(([x, y, sprite]) => {
    const w = window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number; scale: number }; beltbornSprites: () => { missing: string[] } };
    return { at: w.beltbornWorldToScreen(x, y), missing: w.beltbornSprites().missing.includes(sprite), view: { w: innerWidth, h: innerHeight } };
  }, [tender.x, tender.y, tender.sprite] as const);
  say(`  tender on screen: ${JSON.stringify(probe)}`);
  check(!probe.missing, `${v.name}: the tender's sprite frame is in the atlas`);
  check(probe.at.x > 0 && probe.at.x < probe.view.w && probe.at.y > 0 && probe.at.y < probe.view.h, `${v.name}: the tender is inside the view`);
  await page.screenshot({ path: join(dir, 'evidence-flight.png') });
  // Its story is on the target details (the info button), as every wreck's is.
  await press(page, v, '#btn-info');
  await page.waitForSelector('#target-info:not([hidden])', { timeout: 5_000 });
  await page.waitForTimeout(300);
  const info = await textOf(page, '#target-info');
  say(`  details: ${info}`);
  check(info.includes('every reading green') && info.includes('It has not moved.'), `${v.name}: the target details show the tender's story in full`);
  await page.screenshot({ path: join(dir, 'evidence-card.png') });
  await ctx.close();
}

/** Brings the radio's opportunity to now until a caption shows (or `tries` run out); true when one showed. */
async function tune(page: Page, tries: number): Promise<boolean> {
  for (let i = 0; i < tries; i++) {
    await page.evaluate(() => (window as unknown as { beltbornRadioNow: () => void }).beltbornRadioNow());
    await page.waitForTimeout(300);
    if (await page.evaluate(() => !(document.getElementById('radio-caption') as HTMLElement).hidden)) return true;
  }
  return false;
}

async function radio(browser: Browser, v: View, dir: string, errors: string[]): Promise<void> {
  // Before the expedition: the Armada says nothing at all.
  const quietCtx = await context(browser, v);
  const quiet = await open(quietCtx, radioState([], BEFORE_ARMADA), errors);
  await quiet.waitForTimeout(1500);
  check(!(await tune(quiet, 25)), `${v.name}: no radio in the Armada before the gate-key expedition`);
  await quietCtx.close();

  const ctx = await context(browser, v);
  const page = await open(ctx, radioState(RADIO_FLAGS), errors);
  await page.waitForTimeout(2500);
  const shown = await tune(page, 120);
  check(shown, `${v.name}: an expedition caption shows in flight in the Armada`);
  if (shown) {
    const chip = await rect(page, '#radio-caption');
    say(`  caption: ${await textOf(page, '#radio-caption')}`);
    check(chip !== null && chip.left >= 0 && chip.right <= v.width && chip.top >= 0 && chip.bottom <= v.height, `${v.name}: the caption is inside the screen`);
    for (const other of ['#pip-bark', '#toast', '#btn-action', '#objective-chip']) check(!overlaps(chip, await rect(page, other)), `${v.name}: the caption is clear of ${other}`);
    const source = await textOf(page, '#radio-caption-source');
    check(['open channel', 'red wake channel', 'union marker'].includes(source.toLowerCase()), `${v.name}: the caption names an Armada source ("${source}")`);
    await page.screenshot({ path: join(dir, 'radio-caption.png') });
  }
  await ctx.close();
}

async function clue(browser: Browser, v: View, dir: string, errors: string[]): Promise<void> {
  const ctx = await context(browser, v);
  const page = await open(ctx, handshakeState(), errors);
  const scan = '#action-cluster .act[data-kind="deep-scan"]:not([hidden]):not([disabled])';
  await page.waitForSelector(scan, { timeout: 10_000 });
  await press(page, v, scan);
  // The scan itself, then Sorrel's call is announced, then PIP.
  await page.waitForFunction((mission) => (window as unknown as { beltbornState: () => { missions: { active: Record<string, { stage: number }> } } }).beltbornState().missions.active[mission]?.stage === 3, MISSION, { timeout: 15_000 });
  await page.waitForTimeout(ARMADA_CLUE.delayMs + 600);
  const toast = await textOf(page, '#toast');
  say(`  toast: ${toast}`);
  check(toast.includes('tender answered first'), `${v.name}: PIP's clue toast shows after the tender wakes`);
  if (v.touch) await page.screenshot({ path: join(dir, 'm3-toast.png') });
  const logged = await page.evaluate((text) => (window as unknown as { beltbornState: () => { messageLog: { text: string }[] } }).beltbornState().messageLog.filter((m) => m.text === text).length, plainText(ARMADA_CLUE.text));
  check(logged === 1, `${v.name}: the clue is in the saved message log once (${logged})`);
  // Journal > Messages: the newest message, in full.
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
  check(detail.includes('partial textual match') && detail.includes('I dislike the implications'), `${v.name}: Journal > Messages shows the clue in full`);
  await page.screenshot({ path: join(dir, 'm3-message.png') });
  await ctx.close();
}

async function sound(browser: Browser, errors: string[]): Promise<void> {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await open(ctx, radioState([]), errors);
  const result = await page.evaluate(() => (window as unknown as { beltbornAudioCheck: (wav: boolean) => Promise<{ stats: { id: string; seconds: number; peakDb: number; rmsDb: number }[]; wav: Record<string, string> }> }).beltbornAudioCheck(true));
  const dir = join(OUT, 'sound');
  mkdirSync(dir, { recursive: true });
  for (const id of ['ambient.hull-creak', 'ambient.hull-tick', 'ambient.sensor-ping', 'ambient.latch', 'ambient.cargo-motor', 'ambient.vent-sigh']) {
    const st = result.stats.find((x) => x.id === id);
    say(`  ${id}: ${st ? `${st.seconds.toFixed(2)} s, peak ${st.peakDb.toFixed(1)} dB, rms ${st.rmsDb.toFixed(1)} dB` : 'not rendered'}`);
    check(st !== undefined && st.seconds <= 2.1, `${id} rendered, two seconds at most`);
    if (id.startsWith('ambient.hull') || id === 'ambient.sensor-ping') writeFileSync(join(dir, `${id}.wav`), Buffer.from(result.wav[id]!, 'base64'));
  }
  const peak = (id: string): number => result.stats.find((x) => x.id === id)?.peakDb ?? 0;
  check(Math.max(peak('ambient.hull-creak'), peak('ambient.hull-tick'), peak('ambient.sensor-ping')) < Math.max(peak('ambient.latch'), peak('ambient.cargo-motor'), peak('ambient.vent-sigh')), 'the Armada cues peak lower than Dock Nine\'s');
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
        await evidenceCard(browser, v, dir, errors);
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
