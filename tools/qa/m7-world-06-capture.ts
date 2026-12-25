/**
 * node tools/qa/m7-world-06-capture.ts   (requires a prior `npm run build`)
 *
 * Focused browser evidence for M7-WORLD-06's Kepler batch (Narrow Crossing, Helix Gate, Ore Crown; clue M4), not
 * `npm run qa:capture`. The production build (vite preview of dist/) in headless Chromium at a landscape phone
 * (844x390, touch, 3 device pixels per CSS pixel) and a PC window (1280x720). To docs/testing/evidence/m7-world-06/:
 * - <view>/helix-hail.png: DOCK pressed on Helix Gate's south apron, the berth board's hail toast while the autopilot
 *   takes the Kestrel into its slot; <view>/helix-board.png: docked, People tab, Helix Gate's port board.
 * - <view>/kepler-radio.png: in flight at Ore Crown during the dispute, a Kepler caption with its source.
 * - <view>/m4-toast.png (phone) and m4-message.png: the survey camp salvaged with the real SALVAGE button during 4.1,
 *   PIP's clue toast, then the clue in full in Journal > Messages.
 * - sound/*.wav: the nine new Kepler cues rendered offline by the game's own synth (for listening), peaks in the log.
 * Checks to capture-log.txt: the hail's text and that it is logged once, the board showing only Helix Gate's lines, the
 * caption inside the screen and clear of other HUD, the clue in the saved message log once, and no page errors.
 *
 * The radio's wait is skipped through the ?e2e=1 probe (`beltbornRadioNow`). Browser emulation is not device
 * verification (masterplan §16.1). QA_PORT picks the preview port (4206).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { CROWN_CLUE } from '../../src/application/event-news.ts';
import { encodeSave } from '../../src/application/save-codec.ts';
import { plainText } from '../../src/application/text-layout.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { hullReach, stationCircles } from '../../src/domain/docking.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m7-world-06');
const DIST = join(ROOT, 'dist');
const PORT = Number(process.env['QA_PORT'] ?? 4206);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65534) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
if (!existsSync(join(DIST, 'index.html'))) throw new Error('dist/ has no build; run `npm run build` first');
const BASE = `http://127.0.0.1:${PORT}/`;
/** Vite's CLI wherever Node resolves it (a worktree may share the main checkout's node_modules). */
const VITE = join(dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin/vite.js');

const content = bundledContent();
const GATE = 'sector.kepler.helix-gate';
const CROWN = 'sector.kepler.ore-crown';
const DISPUTE = 'mission.ch4.ore-crown-dispute';
const helix = content.sectors.get(GATE)!.stations.find((s) => s.id === 'station.kepler.helix-gate')!;
const camp = content.sectors.get(CROWN)!.landmarks.find((l) => l.id === CROWN_CLUE.landmark)!;
const DONE = ['mission.ch1.broken-contract', 'mission.ch1.empty-rock', 'mission.ch1.hollow-17', 'mission.ch2.more-hands', 'mission.ch2.ember-run', 'mission.ch2.second-seat', 'mission.ch3.freeport-passage', 'mission.ch3.no-captain', 'mission.ch3.broken-armada'];
const FLAGS = ['unlock.kepler', 'crown.routes', 'crown.union-heard', 'crown.helix-heard', 'visited.sector.kepler.narrow-crossing', 'visited.sector.kepler.helix-gate', 'visited.sector.kepler.ore-crown'];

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
  const r = applyCommand(content, s, { ...body, id: `qa.world06.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}

/** Chapter 4: chapters 1-3 done, lessons done, 4.1 at its deed stage (routes heard), at the given place in a Kepler sector. */
function kepler(sector: string, x: number, y: number, flags: readonly string[] = []): GameState {
  const fresh = must(createNewGame(content), { type: 'SkipTutorial' });
  const s0 = enterSector(content, fresh, sector, x, y, 0, []);
  return {
    ...s0,
    ship: { ...s0.ship, x, y, vx: 0, vy: 0 },
    flags: { ...s0.flags, ...Object.fromEntries([...FLAGS, ...flags].map((f) => [f, true as const])) },
    tutorial: { ...s0.tutorial, lessons: content.lessons.map((l) => l.id) },
    missions: { ...s0.missions, completed: [...DONE], active: { [DISPUTE]: { stage: 1, counts: {}, done: [], missed: [], startedTick: 0 } }, pinned: DISPUTE },
  };
}
/** A point in Helix Gate's dock reach on the south apron (the slots), clear of every hull circle. */
function apron(radius: number): { x: number; y: number } {
  for (const d of [helix.dockRadius - 20, helix.dockRadius - 50, hullReach(helix) + radius + 10])
    for (let k = 0; k < 36; k++) {
      const a = ((90 + (k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * 5) * Math.PI) / 180;
      const p = { x: helix.x + Math.cos(a) * d, y: helix.y + Math.sin(a) * d };
      if (stationCircles(helix).every((c) => Math.hypot(p.x - c.x, p.y - c.y) > c.radius + radius + 4)) return { x: Math.round(p.x), y: Math.round(p.y) };
    }
  throw new Error('no open point on the apron');
}
function hailState(): GameState {
  const s = kepler(GATE, 0, 0);
  const p = apron(content.hulls.get(s.hullId)!.collisionRadius);
  return must({ ...s, ship: { ...s.ship, x: p.x, y: p.y } }, { type: 'SelectTarget', target: helix.id });
}
const radioState = (): GameState => kepler(CROWN, -1800, 1400);
const campState = (): GameState => must(kepler(CROWN, camp.x - 40, camp.y + 30, [`seen.${camp.id}`]), { type: 'SelectTarget', target: camp.id });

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
type Probe = { dockedAt: string | null; messageLog: { text: string }[]; docking: { berth: { id: string } } | null };
const state = (page: Page): Promise<Probe> => page.evaluate(() => {
  const s = (window as unknown as { beltbornState: () => Probe }).beltbornState();
  return { dockedAt: s.dockedAt, messageLog: s.messageLog, docking: s.docking === null ? null : { berth: { id: s.docking.berth.id } } };
});

async function helixGate(browser: Browser, v: View, dir: string, errors: string[]): Promise<void> {
  const ctx = await context(browser, v);
  const page = await open(ctx, hailState(), errors);
  const dock = '#action-cluster .act[data-kind="dock"]:not([hidden]):not([disabled])';
  await page.waitForSelector(dock, { timeout: 10_000 });
  await press(page, v, dock);
  await page.waitForFunction(() => (document.getElementById('toast')?.dataset['full'] ?? '').startsWith('Berth board:'), null, { timeout: 8_000 }).catch(() => undefined);
  await page.waitForTimeout(250);
  const full = await page.evaluate(() => document.getElementById('toast')?.dataset['full'] ?? '');
  const shown = await textOf(page, '#toast');
  const during = await state(page);
  say(`  hail: "${full}" shown as "${shown}" (berth ${during.docking?.berth.id ?? 'none'})`);
  const berth = helix.berths.find((b) => b.id === during.docking?.berth.id);
  check(berth !== undefined && full === berth.hail?.text, `${v.name}: the berth board hails with its own berth's line`);
  check(shown.includes('Board:'), `${v.name}: the hail toast is on screen`);
  await page.screenshot({ path: join(dir, 'helix-hail.png') });
  await page.waitForFunction(() => (window as unknown as { beltbornState: () => { dockedAt: string | null } }).beltbornState().dockedAt !== null, null, { timeout: 15_000 });
  await page.waitForTimeout(800);
  const after = await state(page);
  check(after.messageLog.filter((m) => m.text === full).length === 1, `${v.name}: the hail is in the saved message log once`);
  await page.waitForSelector('#tab-people', { timeout: 10_000 });
  await press(page, v, '#tab-people');
  await page.waitForSelector('[data-notice]', { timeout: 5_000 });
  const words = await page.evaluate(() => [...document.querySelectorAll('[data-notice], [data-overheard]')].map((n) => (n as HTMLElement).innerText.replace(/\s+/g, ' ').trim()));
  say(`  board: ${JSON.stringify(words)}`);
  const mine = [...content.ambience.entries.values()].filter((e) => e.id.startsWith('ambience.helix-gate.') && e.kind !== 'radio').map((e) => e.lines.at(-1)!.text.slice(0, 30));
  check(words.length === 3 && words.every((w) => mine.some((m) => w.includes(m))), `${v.name}: Helix Gate's board shows two of its notices and one of its exchanges`);
  await page.locator('[data-overheard]').last().scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(dir, 'helix-board.png') });
  await ctx.close();
}

async function tune(page: Page, tries: number): Promise<boolean> {
  for (let i = 0; i < tries; i++) {
    await page.evaluate(() => (window as unknown as { beltbornRadioNow: () => void }).beltbornRadioNow());
    await page.waitForTimeout(300);
    if (await page.evaluate(() => !(document.getElementById('radio-caption') as HTMLElement).hidden)) return true;
  }
  return false;
}

async function radio(browser: Browser, v: View, dir: string, errors: string[]): Promise<void> {
  const ctx = await context(browser, v);
  const page = await open(ctx, radioState(), errors);
  await page.waitForTimeout(2500);
  const shown = await tune(page, 120);
  check(shown, `${v.name}: a Kepler caption shows in flight at Ore Crown`);
  if (shown) {
    const chip = await rect(page, '#radio-caption');
    say(`  caption: ${await textOf(page, '#radio-caption')}`);
    check(chip !== null && chip.left >= 0 && chip.right <= v.width && chip.top >= 0 && chip.bottom <= v.height, `${v.name}: the caption is inside the screen`);
    for (const other of ['#pip-bark', '#toast', '#btn-action', '#objective-chip']) check(!overlaps(chip, await rect(page, other)), `${v.name}: the caption is clear of ${other}`);
    const source = (await textOf(page, '#radio-caption-source')).toLowerCase();
    const sources = new Set([...content.ambience.entries.values()].filter((e) => e.id.startsWith('ambience.crown.radio.')).map((e) => (e.source ?? '').toLowerCase()));
    check(sources.has(source), `${v.name}: the caption names an Ore Crown source ("${source}")`);
    await page.screenshot({ path: join(dir, 'kepler-radio.png') });
  }
  await ctx.close();
}

async function clue(browser: Browser, v: View, dir: string, errors: string[]): Promise<void> {
  const ctx = await context(browser, v);
  const page = await open(ctx, campState(), errors);
  const salvage = '#action-cluster .act[data-kind="salvage"]:not([hidden]):not([disabled])';
  await page.waitForSelector(salvage, { timeout: 10_000 });
  await press(page, v, salvage);
  await page.waitForFunction((id) => (window as unknown as { beltbornState: () => { flags: Record<string, boolean> } }).beltbornState().flags[`salvaged.${id}`] === true, camp.id, { timeout: 10_000 });
  await page.waitForTimeout(CROWN_CLUE.campDelayMs + 700);
  const toast = await textOf(page, '#toast');
  say(`  toast: ${toast}`);
  check(toast.includes('three plans for one ring'), `${v.name}: PIP's clue toast shows after the camp is salvaged`);
  if (v.touch) await page.screenshot({ path: join(dir, 'm4-toast.png') });
  const logged = (await state(page)).messageLog.filter((m) => m.text === plainText(CROWN_CLUE.camp)).length;
  check(logged === 1, `${v.name}: the clue is in the saved message log once (${logged})`);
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
  check(detail.includes('licensed network') && detail.includes('Only the page with the timestamps'), `${v.name}: Journal > Messages shows the clue in full`);
  await page.screenshot({ path: join(dir, 'm4-message.png') });
  await ctx.close();
}

const CUES = ['ambient.queue-tone', 'ambient.scan-sweep', 'ambient.toll-chirp', 'ambient.exchange-chime', 'ambient.mirror-servo', 'ambient.weld-crackle', 'ambient.door-slide', 'ambient.crown-ring', 'ambient.beacon-pip'];
async function sound(browser: Browser, errors: string[]): Promise<void> {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await open(ctx, radioState(), errors);
  const result = await page.evaluate(() => (window as unknown as { beltbornAudioCheck: (wav: boolean) => Promise<{ stats: { id: string; seconds: number; peakDb: number; rmsDb: number }[]; wav: Record<string, string> }> }).beltbornAudioCheck(true));
  const dir = join(OUT, 'sound');
  mkdirSync(dir, { recursive: true });
  for (const id of [...CUES, 'ambient.latch']) {
    const st = result.stats.find((x) => x.id === id);
    say(`  ${id}: ${st ? `${st.seconds.toFixed(2)} s, peak ${st.peakDb.toFixed(1)} dB, rms ${st.rmsDb.toFixed(1)} dB` : 'not rendered'}`);
    check(st !== undefined && st.seconds <= 2.1 && st.peakDb < -1, `${id} rendered, two seconds at most, no clipping`);
    if (CUES.includes(id) && result.wav[id] !== undefined) writeFileSync(join(dir, `${id}.wav`), Buffer.from(result.wav[id]!, 'base64'));
  }
  await ctx.close();
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const server = spawn(process.execPath, [VITE, 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const errors: string[] = [];
  try {
    await waitFor(server);
    const browser = await chromium.launch();
    try {
      for (const v of VIEWS) {
        const dir = join(OUT, v.name);
        mkdirSync(dir, { recursive: true });
        say(`== ${v.name}`);
        await helixGate(browser, v, dir, errors);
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
