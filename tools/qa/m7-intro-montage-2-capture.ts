/**
 * node tools/qa/m7-intro-montage-2-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * M7-INTRO-MONTAGE-2 evidence: the owner's chosen montage paintings in the running intro with their moving parts
 * (src/render/intro-painted.ts, layers from src/render/painted-motion.ts). Focused (not `npm run qa:capture`), built on
 * tools/qa/m7-intro-montage-capture.ts: the production build in headless Chromium at a landscape phone (844x390, touch,
 * 2 device pixels per CSS pixel) and a PC window (1280x720), into docs/testing/evidence/m7-intro-montage-2/ (or
 * `out-dir`). Per view and painted scene (`h1-homeworld`, `h2-workshops`, `h3-contact`, `h4-neighbours`):
 * - `<view>-<scene>.png`: a full screenshot with the line typed out;
 * - `<view>-<scene>-a-canvas-3x.png` and `-b-canvas-3x.png`: the scene canvas twice, 500 ms apart (the motion shows as
 *   the difference; the log counts the pixels that changed);
 * - `<view>-<scene>-strip.png`: six canvas frames 250 ms apart, left to right then down, at 1x;
 * and `<view>-dissolve-h1-h2-canvas-3x.png`, the canvas about 550 ms into the h1 to h2 dissolve (both layers moving).
 * Frame pacing: the mean and worst frame interval over two seconds on h1 and on h4 (headless; not a phone).
 * Reduce motion (PC): each painted scene's canvas twice, 500 ms apart, must be identical (the painting alone).
 * Ends with SKIP, which must leave the intro. Read-only: nothing is saved. QA_PORT picks the preview port (4198).
 * Browser emulation is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { Raster } from '../art/lib/raster.ts';
import { INTRO_BEATS } from '../../src/render/intro-script.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-intro-montage-2'));
const PORT = Number(process.env['QA_PORT'] ?? 4198);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;

if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const VIEWS = [
  { name: 'phone', viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  { name: 'pc', viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, hasTouch: false, isMobile: false },
] as const;
type View = (typeof VIEWS)[number];

const SCENES = ['h1-homeworld', 'h2-workshops', 'h3-contact', 'h4-neighbours'] as const;
const beatOf = (scene: string): number => INTRO_BEATS.findIndex((b) => b.id === `scene.intro.${scene}`);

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

/** Wait (in the page, frame-exact) for beat `beat`, then grab the canvas at each delay (ms from when it was seen). */
async function frames(page: Page, beat: number, delays: readonly number[]): Promise<{ at: number; raster: Raster }[]> {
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

/** Pixels that differ between two canvases of the same size. */
function changed(a: Raster, b: Raster): number {
  let n = 0;
  for (let i = 0; i < a.data.length; i += 4) if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2]) n++;
  return n;
}

/** Six frames in a 3x2 grid at 1x, with a 2 px dark gutter. */
function strip(rs: readonly Raster[]): Raster {
  const w = rs[0]!.width;
  const h = rs[0]!.height;
  const out = new Raster(w * 3 + 4, h * 2 + 2);
  out.fill([8, 13, 25, 255]);
  rs.forEach((r, i) => out.blit(r, (i % 3) * (w + 2), Math.floor(i / 3) * (h + 2)));
  return out;
}

/** Mean and worst interval between animation frames over `ms`, measured in the page. */
async function pacing(page: Page, ms: number): Promise<string> {
  const r = await page.evaluate(async (ms) => {
    const gaps: number[] = [];
    let last = performance.now();
    const t0 = last;
    while (performance.now() - t0 < ms) {
      await new Promise((res) => requestAnimationFrame(res));
      const now = performance.now();
      gaps.push(now - last);
      last = now;
    }
    gaps.sort((a, b) => a - b);
    return { mean: gaps.reduce((s, g) => s + g, 0) / gaps.length, p95: gaps[Math.floor(gaps.length * 0.95)]!, worst: gaps[gaps.length - 1]!, n: gaps.length };
  }, ms);
  return `${r.n} frames, mean ${r.mean.toFixed(1)} ms, 95th ${r.p95.toFixed(1)} ms, worst ${r.worst.toFixed(1)} ms`;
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

/** Line typed out: the plate's typed part holds the whole beat line. */
async function typed(page: Page, beat: number): Promise<void> {
  await page.waitForFunction(
    ({ b, n }) => document.body.dataset['introBeat'] === String(b) && (document.querySelector('#intro-plate .intro-text')?.textContent ?? '').length >= n && (document.querySelector('.intro-rest')?.textContent ?? 'x') === '',
    { b: beat, n: INTRO_BEATS[beat]!.text.length },
    { timeout: 20_000 },
  );
}

async function run(browser: Browser, view: View, errors: string[], log: string[]): Promise<void> {
  const page = await open(browser, view, false, errors);
  const p = view.name;
  for (const scene of SCENES) {
    const beat = beatOf(scene);
    if (scene === 'h2-workshops') {
      // Mid-dissolve: h1 still moving underneath, h2 moving as it comes in.
      const [mid] = await frames(page, beat, [550]);
      writeFileSync(join(OUT, `${p}-dissolve-h1-h2-canvas-3x.png`), mid!.raster.scaled(3).toPng());
      log.push(`${p}: dissolve h1 to h2, canvas ${mid!.at} ms in (of 1100)`);
    }
    await typed(page, beat);
    await page.waitForTimeout(200);
    writeFileSync(join(OUT, `${p}-${scene}.png`), await page.screenshot());
    const shots = await frames(page, beat, [0, 500, 750, 1000, 1250, 1500]);
    const [a, b] = shots;
    writeFileSync(join(OUT, `${p}-${scene}-a-canvas-3x.png`), a!.raster.scaled(3).toPng());
    writeFileSync(join(OUT, `${p}-${scene}-b-canvas-3x.png`), b!.raster.scaled(3).toPng());
    writeFileSync(join(OUT, `${p}-${scene}-strip.png`), strip([a, ...shots.slice(1)].map((s) => s!.raster)).toPng());
    log.push(`${p}: ${scene} (canvas ${a!.raster.width}x${a!.raster.height}): ${changed(a!.raster, b!.raster)} pixels changed in ${b!.at - a!.at} ms; strip frames at ${shots.map((s) => s.at).join(', ')} ms`);
    if (scene === 'h1-homeworld' || scene === 'h4-neighbours') log.push(`${p}: ${scene} frame pacing: ${await pacing(page, 2000)}`);
    // On to the next beat (the line is typed, so one tap leaves).
    if (scene !== 'h4-neighbours') await tap(page, view);
  }
  await page.locator('#intro-skip').click();
  await page.waitForFunction(() => document.body.dataset['front'] !== 'intro', undefined, { timeout: 10_000 });
  log.push(`${p}: SKIP left the intro (front: ${await page.evaluate(() => document.body.dataset['front'])})`);
  await page.context().close();
}

async function reducedRun(browser: Browser, errors: string[], log: string[]): Promise<void> {
  const view = VIEWS[1];
  const page = await open(browser, view, true, errors);
  for (const scene of SCENES) {
    const beat = beatOf(scene);
    await typed(page, beat);
    const [a, b] = await frames(page, beat, [0, 500]);
    if (scene === 'h1-homeworld') writeFileSync(join(OUT, `pc-reduce-motion-${scene}-canvas-3x.png`), a!.raster.scaled(3).toPng());
    const n = changed(a!.raster, b!.raster);
    log.push(`pc-reduce-motion: ${scene}: canvases ${b!.at - a!.at} ms apart ${n === 0 ? 'identical (still)' : `DIFFER in ${n} pixels`}`);
    if (scene !== 'h4-neighbours') await tap(page, view);
  }
  await page.context().close();
}

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = ['M7-INTRO-MONTAGE-2 capture: the montage paintings with their moving parts'];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    for (const view of VIEWS) await run(browser, view, errors, log);
    await reducedRun(browser, errors, log);
    await browser.close();
  } finally {
    server.kill();
  }
  log.push(`console errors: ${errors.length === 0 ? 'none' : errors.join(' | ')}`);
  writeFileSync(join(OUT, 'capture-log.txt'), log.join('\n') + '\n');
  console.log(log.join('\n'));
}

await main();
