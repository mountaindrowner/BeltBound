/**
 * node tools/qa/m7-intro-montage-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * M7-INTRO-MONTAGE evidence (the public-history montage before the Vesper Reach slide; src/render/intro-history.ts,
 * the morph in src/render/intro-script.ts), focused (not `npm run qa:capture`), adapted from
 * tools/qa/magitech-r2b-intro-capture.ts: the production build in headless Chromium at a landscape phone (844x390,
 * touch, 2 device pixels per CSS pixel) and a PC window (1280x720), into docs/testing/evidence/m7-intro-montage/ (or
 * `out-dir`). Per view:
 * - `1-h1-homeworld`, `3-h2-workshops`, `5-h3-contact-launch`, `6-h3-contact-stars`, `7-h4-neighbours`: full screenshots
 *   with the line typed out (and each scene's canvas at 3x, the scene alone without the text plate);
 * - `2-dissolve-h1-h2-{a,b}` and `4-dissolve-h2-h3-{a,b}`: the canvas 300 ms and 600 ms into the morph (the next era
 *   dithering in over the last in place; 1100 ms in all), and a full screenshot just after;
 * - `8-handover-fade` (h4 fading to black) and `9-handover-reach` (the Vesper Reach slide fading in), `10-01-reach`;
 * - then SKIP, which must leave the intro.
 * Reduce motion (PC): the h1 to h2 cut, two canvases 100 ms and 700 ms into h2 (identical: no dissolve, no drift), and
 * first contact's still. Untouched (PC): the intro run with nobody touching it, timed from its first frame to the end.
 * Read-only: no save is written by the capture itself; the page is only watched (?e2e=1&intro=1). QA_PORT picks the
 * preview port (4197). Browser emulation is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { Raster } from '../art/lib/raster.ts';
import { INTRO_BEATS, totalMs } from '../../src/render/intro-script.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-intro-montage'));
const PORT = Number(process.env['QA_PORT'] ?? 4197);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;

if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const VIEWS = [
  { name: 'phone', viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  { name: 'pc', viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, hasTouch: false, isMobile: false },
] as const;
type View = (typeof VIEWS)[number];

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

const png = (url: string): Raster => Raster.fromPng(Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));

/** The front end's pixel canvas at its true logical resolution. */
async function canvas(page: Page): Promise<Raster> {
  return png(await page.evaluate(() => (document.getElementById('front-canvas') as HTMLCanvasElement).toDataURL('image/png')));
}

/** Wait (in the page, frame-exact) for beat `beat` to show, then grab the canvas `after` ms later for each delay. */
async function canvasesInto(page: Page, beat: number, delays: readonly number[]): Promise<{ at: number; raster: Raster }[]> {
  const shots = await page.evaluate(
    async ({ beat, delays }) => {
      const cv = document.getElementById('front-canvas') as HTMLCanvasElement;
      const frame = (): Promise<number> => new Promise((r) => requestAnimationFrame(r));
      while (document.body.dataset['introBeat'] !== String(beat)) await frame();
      const t0 = performance.now();
      const out: { at: number; url: string }[] = [];
      for (const d of delays) {
        while (performance.now() - t0 < d) await frame();
        out.push({ at: Math.round(performance.now() - t0), url: cv.toDataURL('image/png') });
      }
      return out;
    },
    { beat, delays },
  );
  return shots.map((s) => ({ at: s.at, raster: png(s.url) }));
}

async function waitBeat(page: Page, beat: number): Promise<void> {
  await page.waitForFunction((b) => document.body.dataset['introBeat'] === String(b), beat, { timeout: 30_000 });
}

async function tap(page: Page, view: View): Promise<void> {
  const x = view.viewport.width * 0.7;
  const y = view.viewport.height * 0.4;
  if (view.hasTouch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

async function open(browser: Browser, view: View, reduced: boolean, errors: string[]): Promise<Page> {
  const context = await browser.newContext({ viewport: view.viewport, deviceScaleFactor: view.deviceScaleFactor, hasTouch: view.hasTouch, isMobile: view.isMobile, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${view.name}: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`${view.name}: ${m.text()}`);
  });
  await page.goto(`${BASE}?e2e=1&intro=1`);
  await page.waitForFunction(() => document.body.dataset['front'] === 'press', undefined, { timeout: 20_000 });
  await page.waitForTimeout(800);
  await tap(page, view);
  await page.waitForFunction(() => document.body.dataset['front'] === 'menu', undefined, { timeout: 10_000 });
  await page.locator('#title-new').click();
  await page.waitForFunction(() => document.body.dataset['front'] === 'intro', undefined, { timeout: 10_000 });
  return page;
}

const index = (id: string): number => INTRO_BEATS.findIndex((b) => b.id === id);

async function run(browser: Browser, view: View, errors: string[], log: string[]): Promise<void> {
  const page = await open(browser, view, false, errors);
  const p = view.name;
  const shot = async (name: string, withCanvas = false): Promise<void> => {
    writeFileSync(join(OUT, `${p}-${name}.png`), await page.screenshot());
    if (withCanvas) {
      const c = await canvas(page);
      writeFileSync(join(OUT, `${p}-${name}-canvas-3x.png`), c.scaled(3).toPng());
      log.push(`${p}: ${name} (canvas ${c.width}x${c.height})`);
    } else log.push(`${p}: ${name}`);
  };
  const dissolve = async (into: number, name: string): Promise<void> => {
    const [a, b] = await canvasesInto(page, into, [300, 600]);
    writeFileSync(join(OUT, `${p}-${name}-a-canvas-3x.png`), a!.raster.scaled(3).toPng());
    writeFileSync(join(OUT, `${p}-${name}-b-canvas-3x.png`), b!.raster.scaled(3).toPng());
    writeFileSync(join(OUT, `${p}-${name}.png`), await page.screenshot());
    log.push(`${p}: ${name}: canvases ${a!.at} ms and ${b!.at} ms into the morph (of 1100), then a screenshot`);
  };
  // h1, typed out.
  await waitBeat(page, 0);
  await page.waitForTimeout(4600);
  await shot('1-h1-homeworld', true);
  // Tap: h1 leaves without a fade; h2 dissolves in over it.
  await tap(page, view);
  await dissolve(1, '2-dissolve-h1-h2');
  await page.waitForTimeout(4000);
  await shot('3-h2-workshops', true);
  await tap(page, view);
  await dissolve(2, '4-dissolve-h2-h3');
  // First contact: the launch, then the stars after the tilt.
  await page.waitForTimeout(2600);
  await shot('5-h3-contact-launch', true);
  // Before it starts to fade out by itself (at 9.7 s).
  await page.waitForTimeout(4600);
  await shot('6-h3-contact-stars', true);
  // h4 after the fade, typed out (its line takes about 6 s).
  await waitBeat(page, 3);
  await page.waitForTimeout(6800);
  await shot('7-h4-neighbours', true);
  // The hand-over to the approved slides: h4 fades out, the Reach fades in.
  await tap(page, view);
  await page.waitForTimeout(220);
  await shot('8-handover-fade');
  const reach = index('scene.intro.01-reach');
  await waitBeat(page, reach);
  await page.waitForTimeout(250);
  await shot('9-handover-reach');
  await page.waitForTimeout(5200);
  await shot('10-01-reach');
  // SKIP from the middle of the intro.
  await page.locator('#intro-skip').click();
  await page.waitForFunction(() => document.body.dataset['front'] !== 'intro', undefined, { timeout: 10_000 });
  log.push(`${p}: SKIP left the intro (front: ${await page.evaluate(() => document.body.dataset['front'])})`);
  await page.context().close();
}

async function reducedRun(browser: Browser, errors: string[], log: string[]): Promise<void> {
  const view = VIEWS[1];
  const page = await open(browser, view, true, errors);
  await waitBeat(page, 0);
  await page.waitForTimeout(1500);
  await tap(page, view);
  await page.waitForTimeout(150);
  await tap(page, view);
  const [a, b] = await canvasesInto(page, 1, [100, 700]);
  writeFileSync(join(OUT, 'pc-reduce-motion-h2-cut-canvas-3x.png'), a!.raster.scaled(3).toPng());
  const same = Buffer.compare(a!.raster.toPng(), b!.raster.toPng()) === 0;
  log.push(`pc-reduce-motion: h2 canvases ${a!.at} ms and ${b!.at} ms after the cut are ${same ? 'identical (hard cut, no dissolve, no drift)' : 'DIFFERENT'}`);
  await tap(page, view);
  await page.waitForTimeout(150);
  await tap(page, view);
  await waitBeat(page, 2);
  await page.waitForTimeout(600);
  writeFileSync(join(OUT, 'pc-reduce-motion-h3-contact.png'), await page.screenshot());
  log.push('pc-reduce-motion: h3 contact still captured');
  await page.context().close();
}

async function untouched(browser: Browser, errors: string[], log: string[]): Promise<void> {
  const page = await open(browser, VIEWS[1], false, errors);
  const ms = await page.evaluate(async () => {
    const t0 = performance.now();
    while (document.body.dataset['front'] === 'intro') await new Promise((r) => setTimeout(r, 50));
    return Math.round(performance.now() - t0);
  });
  log.push(`untouched run (pc): ${(ms / 1000).toFixed(1)} s from the first beat to the end of the intro (timeline says ${(totalMs() / 1000).toFixed(1)} s; the page clock caps a slow frame at 100 ms)`);
  await page.context().close();
}

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [`M7-INTRO-MONTAGE capture, ${INTRO_BEATS.length} beats, timeline ${(totalMs() / 1000).toFixed(1)} s untouched`];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    for (const view of VIEWS) await run(browser, view, errors, log);
    await reducedRun(browser, errors, log);
    if (process.env['QA_SKIP_UNTOUCHED'] !== '1') await untouched(browser, errors, log);
    await browser.close();
  } finally {
    server.kill();
  }
  log.push(`console errors: ${errors.length === 0 ? 'none' : errors.join(' | ')}`);
  writeFileSync(join(OUT, 'capture-log.txt'), log.join('\n') + '\n');
  console.log(log.join('\n'));
}

await main();
