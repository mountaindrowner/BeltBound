/**
 * node tools/qa/m7-ship-scale-capital-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * The redrawn capitals in the running game (M7-SHIP-SCALE-CAPITAL), focused (not `npm run qa:capture`), the same way as
 * tools/qa/m7-ship-scale-pilot-capture.ts: the production build in headless Chromium at a PC window (1280x720), a real
 * save put on the page's IndexedDB first, then title, Combat tester, one fight per run with "Can't die" on:
 *   - crownbreaker: the starter ship against the Red Wake's Crownbreaker, the hostile that flies the detailed Leviathan;
 *   - dominion: the player flies the redrawn Dominion (standard fit, 280 px, the longest hull) under the big-ship view;
 *   - worldbreaker: the player flies the redrawn Worldbreaker (standard fit), its jaws shut and empty in a fight.
 * Each run writes a full still, a crop around the ship it is about (the player, or the foe) at 1x and 3x, and logs the
 * game canvas size (the big-ship view widens it, src/render/flight-camera.ts BIG_SHIP_VIEW), positions, and any console
 * errors. Read-only: the save is built through the game's own pure functions; the page is only watched through ?e2e=1
 * (`beltbornTester`, `beltbornWorldToScreen`). QA_PORT picks the preview port (4231). Browser emulation is not device
 * verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { Raster } from '../art/lib/raster.ts';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-ship-scale-capital/ingame'));
const PORT = Number(process.env['QA_PORT'] ?? 4231);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();

interface Run {
  readonly name: string;
  /** The hull the player flies, or null to keep the tester's default (the starter). */
  readonly hull: string | null;
  /** The hostile to set as the first group, or null for the tester's default. */
  readonly foe: string | null;
  /** Whose ship the crop centres on. */
  readonly focus: 'player' | 'foe';
}
const RUNS: readonly Run[] = [
  { name: 'crownbreaker', hull: null, foe: 'enemy.red-wake.crownbreaker', focus: 'foe' },
  { name: 'dominion', hull: 'hull.helix.dominion', foe: null, focus: 'player' },
  { name: 'worldbreaker', hull: 'hull.union.worldbreaker', foe: null, focus: 'player' },
];
/** Half the crop, in CSS pixels (a game pixel is about 1.7 to 2.7 CSS pixels at 1280x720; the Dominion is 280 long). */
const HALF = 340;

/** A real save: a new game past the tutorial. */
function realSave(): string {
  const r = applyCommand(content, createNewGame(content), { type: 'SkipTutorial', id: 'qa.m7-ship-scale-capital.0' });
  if (!r.ok) throw new Error(r.detail);
  return encodeSave({ ...r.value.state, wallClockMs: Date.UTC(2026, 11, 10) }, 3, Date.UTC(2026, 11, 10), content);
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

async function seed(context: BrowserContext, value: string): Promise<void> {
  const first = await context.newPage();
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  await first.evaluate(
    (v) =>
      new Promise<void>((done, fail) => {
        const req = indexedDB.open('beltborn', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('saves');
        req.onsuccess = () => {
          const tx = req.result.transaction('saves', 'readwrite');
          tx.objectStore('saves').put(v, 'save.slot-a');
          tx.oncomplete = () => {
            req.result.close();
            done();
          };
          tx.onerror = () => fail(tx.error);
        };
        req.onerror = () => fail(req.error);
      }),
    value,
  );
  await first.close();
}

interface TesterProbe {
  readonly open: boolean;
  readonly tick?: number;
  readonly hullId?: string;
  readonly target?: string | null;
  readonly ship?: { readonly x: number; readonly y: number; readonly heading: number };
  readonly foes?: readonly { readonly id: string; readonly def: string; readonly x: number; readonly y: number; readonly hull: number; readonly shield: number }[];
}
const tester = (page: Page): Promise<TesterProbe> => page.evaluate(() => (window as unknown as { beltbornTester: () => TesterProbe }).beltbornTester());
const toScreen = (page: Page, x: number, y: number): Promise<{ x: number; y: number }> =>
  page.evaluate(([a, b]) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(a!, b!), [x, y]);
const canvasSize = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const c = document.querySelector('canvas');
    return c === null ? 'no canvas' : `${c.width}x${c.height}`;
  });
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    for (const run of RUNS) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      await seed(context, realSave());
      const page = await context.newPage();
      page.on('pageerror', (e) => errors.push(`${run.name}: ${e.message}`));
      page.on('console', (c) => {
        if (c.type() === 'error') errors.push(`${run.name}: ${c.text()}`);
      });
      await page.goto(`${BASE}?e2e=1&intro=1`);
      await page.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
      await page.waitForSelector('#title-press:not([hidden])', { timeout: 30_000 });
      await page.click('#title-press');
      await page.waitForSelector('#title-tester', { timeout: 10_000 });
      await page.click('#title-tester');
      await page.waitForSelector('#tester-start', { timeout: 10_000 });
      if (run.hull !== null) {
        await page.selectOption('#tester-hull', run.hull);
        await page.click('#tester-standard');
      }
      if (run.foe !== null) await page.selectOption('#tester-foe-0', run.foe);
      await page.click('#tester-keep-hull');
      await page.click('#tester-start');
      await page.waitForFunction(() => (window as unknown as { beltbornTester: () => { open: boolean } }).beltbornTester().open, null, { timeout: 10_000 });
      const atStart = await canvasSize(page);
      // Let the foe close in; run at it, then hold all guns so the fight is on during the still.
      await wait(3000);
      await page.keyboard.down('KeyW');
      await wait(900);
      await page.keyboard.up('KeyW');
      await page.keyboard.down('KeyX');
      await wait(1200);
      const p = await tester(page);
      const f = p.foes?.[0];
      const at = run.focus === 'player' ? p.ship : f;
      const still = await page.screenshot();
      writeFileSync(join(OUT, `ingame-${run.name}.png`), still);
      let crop = 'no crop';
      if (at) {
        const c = await toScreen(page, at.x, at.y);
        const clip = { x: Math.min(1280 - HALF * 2, Math.max(0, Math.round(c.x - HALF))), y: Math.min(720 - HALF * 2, Math.max(0, Math.round(c.y - HALF))), width: HALF * 2, height: HALF * 2 };
        const r = Raster.fromPng(await page.screenshot({ clip }));
        writeFileSync(join(OUT, `ingame-${run.name}-crop-1x.png`), r.toPng());
        writeFileSync(join(OUT, `ingame-${run.name}-crop-3x.png`), r.scaled(3).toPng());
        crop = `crop around the ${run.focus} at CSS ${clip.x},${clip.y}`;
      }
      const canvas = await canvasSize(page);
      await page.keyboard.up('KeyX');
      const dist = f && p.ship ? Math.round(Math.hypot(f.x - p.ship.x, f.y - p.ship.y)) : null;
      log.push(
        `${run.name}: player flies ${p.hullId ?? '?'}; foe ${f ? `${f.def} hull ${f.hull} shield ${f.shield}, ${dist} px off` : 'none'}; target ${p.target ?? 'none'}; game canvas ${atStart} at start, ${canvas} at the still; ${crop}`,
      );
      await context.close();
    }
    await browser.close();
  } finally {
    server.kill();
  }
  log.push(errors.length === 0 ? 'console errors: none' : `console errors: ${errors.join(' | ')}`);
  writeFileSync(join(OUT, 'ingame-log.txt'), log.join('\n') + '\n');
  console.log(log.join('\n'));
}

await main();
