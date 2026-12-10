/**
 * node tools/qa/m7-ship-life-04-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * Heavy-hull ship life in the running game (M7-SHIP-LIFE-04), focused (not `npm run qa:capture`): the production build
 * in headless Chromium at a PC window (1280x720), a real save put on the page's IndexedDB first, then title, Combat
 * tester, one fight per heavy hostile that flies a heavy hull: the Breaker (Kade's Chimera) and the Helix arcshell
 * frigate (a Bastion). The starter ship keeps its default fit with "Can't die" on; the foe closes in to attack (its
 * combat mode) and, with X held for all guns, takes hits. Each fight writes a full still and a burst of crops around
 * the foe 80 ms apart (a strip at the screen's own size, the first crop at 3x), and logs the foe's distance, hull and
 * shield per crop and any console errors. Read-only: the save is built through the game's own pure functions; the page
 * is only watched through ?e2e=1 (`beltbornTester`, `beltbornWorldToScreen`). QA_PORT picks the preview port (4195).
 * Browser emulation is not device verification (masterplan §16.1).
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
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-ship-life-04'));
const PORT = Number(process.env['QA_PORT'] ?? 4195);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();

/** The heavy hostiles and the hull each flies. */
const FOES: readonly { readonly name: string; readonly def: string; readonly hull: string }[] = [
  { name: 'breaker', def: 'enemy.red-wake.breaker', hull: 'hull.ragline.chimera' },
  { name: 'shield-frigate', def: 'enemy.helix.shield-frigate', hull: 'hull.helix.bastion' },
];
const BURST = 12;
const BURST_GAP_MS = 80;
/** Half the crop, in CSS pixels (one game pixel is about 2.7 CSS pixels at 1280x720; the heavies are up to 92 px). */
const HALF = 150;

/** A real save: a new game past the tutorial. */
function realSave(): string {
  const r = applyCommand(content, createNewGame(content), { type: 'SkipTutorial', id: 'qa.m7-ship-life-04.0' });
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
  readonly ship?: { readonly x: number; readonly y: number; readonly heading: number };
  readonly foes?: readonly { readonly id: string; readonly def: string; readonly x: number; readonly y: number; readonly hull: number; readonly shield: number }[];
}
const tester = (page: Page): Promise<TesterProbe> => page.evaluate(() => (window as unknown as { beltbornTester: () => TesterProbe }).beltbornTester());
const toScreen = (page: Page, x: number, y: number): Promise<{ x: number; y: number }> =>
  page.evaluate(([a, b]) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(a!, b!), [x, y]);
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    for (const foe of FOES) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      await seed(context, realSave());
      const page = await context.newPage();
      page.on('pageerror', (e) => errors.push(`${foe.name}: ${e.message}`));
      page.on('console', (c) => {
        if (c.type() === 'error') errors.push(`${foe.name}: ${c.text()}`);
      });
      await page.goto(`${BASE}?e2e=1&intro=1`);
      await page.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
      await page.waitForSelector('#title-press:not([hidden])', { timeout: 30_000 });
      await page.click('#title-press');
      await page.waitForSelector('#title-tester', { timeout: 10_000 });
      await page.click('#title-tester');
      await page.waitForSelector('#tester-start', { timeout: 10_000 });
      await page.selectOption('#tester-foe-0', foe.def);
      await page.click('#tester-keep-hull');
      await page.click('#tester-start');
      await page.waitForFunction(() => (window as unknown as { beltbornTester: () => { open: boolean } }).beltbornTester().open, null, { timeout: 10_000 });
      // Let the foe close in and go to attack; run at it (the camera leads the ship, so the foe comes clear of the HUD),
      // then hold all guns so it takes hits during the burst.
      await wait(3000);
      await page.keyboard.down('KeyW');
      await wait(900);
      await page.keyboard.up('KeyW');
      await page.keyboard.down('KeyX');
      await wait(600);
      const crops: Raster[] = [];
      const lines: string[] = [];
      for (let i = 0; i < BURST; i++) {
        const p = await tester(page);
        const f = (p.foes ?? []).find((x) => x.def === foe.def);
        if (!f || !p.ship) {
          lines.push(`  ${i}: no ${foe.def} on the field`);
          break;
        }
        const c = await toScreen(page, f.x, f.y);
        const clip = { x: Math.max(0, Math.round(c.x - HALF)), y: Math.max(0, Math.round(c.y - HALF)), width: HALF * 2, height: HALF * 2 };
        const inside = clip.x + clip.width <= 1280 && clip.y + clip.height <= 720;
        if (i === 0) writeFileSync(join(OUT, `ingame-${foe.name}.png`), await page.screenshot());
        if (inside) crops.push(Raster.fromPng(await page.screenshot({ clip })));
        lines.push(`  ${i}: tick ${p.tick}, ${f.id} (${foe.hull}) ${Math.round(Math.hypot(f.x - p.ship.x, f.y - p.ship.y))} px off, hull ${f.hull}, shield ${f.shield}${inside ? '' : ', off screen (no crop)'}`);
        await wait(BURST_GAP_MS);
      }
      await page.keyboard.up('KeyX');
      if (crops.length > 0) {
        const strip = new Raster(crops.length * (HALF * 2 + 2) - 2, HALF * 2);
        crops.forEach((r, i) => strip.blit(r, i * (HALF * 2 + 2), 0));
        writeFileSync(join(OUT, `ingame-${foe.name}-1x.png`), strip.toPng());
        writeFileSync(join(OUT, `ingame-${foe.name}-3x.png`), crops[0]!.scaled(3).toPng());
      }
      log.push(`${foe.name} (${foe.def} flies ${foe.hull}), ${crops.length} crops:`, ...lines);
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
