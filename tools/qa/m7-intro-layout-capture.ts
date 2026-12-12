/**
 * node tools/qa/m7-intro-layout-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * M7-INTRO-LAYOUT evidence (owner, 2026-12-12: "Text box totally covers the story frames"): the story intro's film
 * frame (src/render/film-fit.ts): every painted beat shows its whole 480x270 painting with the text plate in a band
 * below it. Focused (not `npm run qa:capture`): the production build in headless Chromium at two landscape phones
 * (844x390 and 740x360, touch, 2 device pixels per CSS pixel) and two PC windows (1280x720 and 1920x1080), into
 * docs/testing/evidence/m7-intro-layout/ (or `out-dir`):
 * - `<view>-<beat>.png` for each painted beat (h1 to h4, slides 01 to 05) with its line typed out (slide 02 with the
 *   gate failing, slide 05 with the stamp);
 * - `<view>-04-transit-callouts.png`: slide 04 once all three call-outs are up;
 * - `<view>-dissolve-h1-h2.png`: about half way through the h1 to h2 dissolve;
 * - `<view>-06-pip.png`: the PIP hand-off (no painting: the cover fit, unchanged);
 * - `largest-<view>-h4-neighbours.png`: the longest beat at the largest text size on both phones;
 * - `short-640x320-h4-neighbours.png`: a screen too short for the band (the old overlap).
 * For each painted beat the log measures, in the page, the plate against the picture (from `filmFit` for the viewport):
 * the gap between the picture's bottom and the plate's top (negative means overlap), whether the plate's text is cut
 * (the text's box past the plate's inner edge), whether the plate runs off the screen and whether the progress dashes
 * sit on the plate; and, on slide 04, each call-out
 * label's anchor against the painting. Ends with SKIP. Read-only: nothing is saved (the text-size key is set in a
 * fresh context only). QA_PORT picks the preview port (4199). Browser emulation is not device verification
 * (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { filmFit } from '../../src/render/film-fit.ts';
import { INTRO_BEATS } from '../../src/render/intro-script.ts';
import { TRANSIT_ART } from '../../src/render/intro-scenes.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-intro-layout'));
const PORT = Number(process.env['QA_PORT'] ?? 4199);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;

if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

interface View {
  readonly name: string;
  readonly viewport: { readonly width: number; readonly height: number };
  readonly deviceScaleFactor: number;
  readonly hasTouch: boolean;
}

const PHONE = { deviceScaleFactor: 2, hasTouch: true } as const;
const PC = { deviceScaleFactor: 1, hasTouch: false } as const;
const VIEWS: readonly View[] = [
  { name: 'phone-844x390', viewport: { width: 844, height: 390 }, ...PHONE },
  { name: 'phone-740x360', viewport: { width: 740, height: 360 }, ...PHONE },
  { name: 'pc-1280x720', viewport: { width: 1280, height: 720 }, ...PC },
  { name: 'pc-1920x1080', viewport: { width: 1920, height: 1080 }, ...PC },
];

const PAINTED = INTRO_BEATS.slice(0, -1).map((b) => b.id.replace('scene.intro.', ''));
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

async function tap(page: Page, view: View): Promise<void> {
  const x = view.viewport.width * 0.5;
  const y = view.viewport.height * 0.3;
  if (view.hasTouch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

async function open(browser: Browser, view: View, errors: string[], textSize?: string): Promise<Page> {
  const context = await browser.newContext({ viewport: view.viewport, deviceScaleFactor: view.deviceScaleFactor, hasTouch: view.hasTouch, isMobile: view.hasTouch });
  if (textSize) await context.addInitScript((id) => localStorage.setItem('beltborn.settings.text-size', id), textSize);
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

/** The plate against the painting: gap below the picture (CSS px; negative = overlap), text cut, off screen, its type. */
async function measure(page: Page, view: View): Promise<string> {
  const fit = filmFit(view.viewport.width, view.viewport.height, view.deviceScaleFactor);
  const r = await page.evaluate(() => {
    const plate = document.getElementById('intro-plate')!;
    const text = plate.querySelector('.intro-text') as HTMLElement;
    const box = plate.getBoundingClientRect();
    const textBox = text.getBoundingClientRect();
    const pips = document.getElementById('intro-pips')!.getBoundingClientRect();
    const canvas = document.getElementById('front-canvas')!;
    return { top: box.top, bottom: box.bottom, left: box.left, width: box.width, height: box.height, cut: textBox.bottom > box.bottom - 2 + 0.5, pipsIn: pips.top >= box.top && pips.bottom <= box.bottom && pips.right <= box.right, film: canvas.classList.contains('film'), font: getComputedStyle(text).fontSize, lh: getComputedStyle(text).lineHeight, inner: innerHeight };
  });
  if (!fit) return `no film fit (cover); plate ${Math.round(r.top)}..${Math.round(r.bottom)} of ${r.inner}, canvas film=${r.film}`;
  const picBottom = fit.pictureCss.top + fit.pictureCss.height;
  const gap = r.top - picBottom;
  return `canvas film=${r.film}; plate ${Math.round(r.width)}x${Math.round(r.height)} at y ${Math.round(r.top)}..${Math.round(r.bottom)} (screen ${r.inner}); gap below picture ${gap.toFixed(1)} px${gap < -0.5 ? ' OVERLAP' : ''}; text ${r.font}/${r.lh}${r.cut ? ' CUT' : ''}; dashes ${r.pipsIn ? 'on the plate' : 'off the plate'}${r.bottom > r.inner + 0.5 ? ' OFF SCREEN' : ''}`;
}

/** Slide 04's call-out labels against the Kestrel's hull box in the painting (CSS px). */
async function callouts(page: Page, view: View): Promise<string> {
  const fit = filmFit(view.viewport.width, view.viewport.height, view.deviceScaleFactor);
  const labels = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#intro-callouts .callout')].map((el) => ({ id: el.dataset['callout'], left: parseFloat(el.style.left), top: parseFloat(el.style.top) })));
  if (!fit) return `call-outs ${JSON.stringify(labels)}`;
  const k = fit.cssScale;
  const [hx, hy] = TRANSIT_ART.hull;
  const want: Record<string, readonly [number, number]> = { kestrel: [hx, hy - 2], transponder: [40, 150], pip: [332, 150] };
  return labels
    .map((l) => {
      const w = want[l.id ?? ''];
      if (!w) return `${l.id}: ?`;
      const ex = fit.pictureCss.left + w[0] * k;
      const ey = fit.pictureCss.top + w[1] * k;
      return `${l.id} at (${l.left}, ${l.top}), painting anchor (${ex.toFixed(0)}, ${ey.toFixed(0)}), off by ${Math.hypot(l.left - ex, l.top - ey).toFixed(1)} px`;
    })
    .join('; ');
}

async function run(browser: Browser, view: View, errors: string[], log: string[]): Promise<void> {
  const fit = filmFit(view.viewport.width, view.viewport.height, view.deviceScaleFactor);
  log.push(
    fit
      ? `${view.name} (dpr ${view.deviceScaleFactor}): scale ${fit.cssScale} CSS px per art pixel (${fit.scale} device px), picture ${fit.pictureCss.width}x${fit.pictureCss.height} at (${fit.pictureCss.left}, ${fit.pictureCss.top}), band ${fit.band.height.toFixed(0)} px from y ${fit.band.top.toFixed(0)}`
      : `${view.name}: no film fit`,
  );
  const page = await open(browser, view, errors);
  for (const scene of PAINTED) {
    const beat = beatOf(scene);
    if (scene === 'h2-workshops') {
      await page.evaluate(async (b) => {
        const frame = (): Promise<number> => new Promise((r) => requestAnimationFrame(r));
        while (document.body.dataset['introBeat'] !== String(b)) await frame();
        const t0 = performance.now();
        while (performance.now() - t0 < 450) await frame();
      }, beat);
      writeFileSync(join(OUT, `${view.name}-dissolve-h1-h2.png`), await page.screenshot());
      log.push(`${view.name}: dissolve h1 to h2 captured about 0.5 s into 1.1 s`);
    }
    await typed(page, beat);
    await page.waitForTimeout(250);
    writeFileSync(join(OUT, `${view.name}-${scene}.png`), await page.screenshot());
    log.push(`${view.name}: ${scene}: ${await measure(page, view)}`);
    if (scene === '04-transit') {
      await page.waitForFunction(() => document.querySelector('#intro-callouts [data-callout="pip"]') !== null, undefined, { timeout: 10_000 });
      await page.waitForTimeout(150);
      writeFileSync(join(OUT, `${view.name}-04-transit-callouts.png`), await page.screenshot());
      log.push(`${view.name}: 04-transit call-outs: ${await callouts(page, view)}`);
    }
    await tap(page, view);
  }
  const pip = INTRO_BEATS.length - 1;
  await page.waitForFunction((b) => document.body.dataset['introBeat'] === String(b), pip, { timeout: 10_000 });
  await page.waitForTimeout(3600);
  writeFileSync(join(OUT, `${view.name}-06-pip.png`), await page.screenshot());
  log.push(`${view.name}: 06-pip: canvas film=${await page.evaluate(() => document.getElementById('front-canvas')!.classList.contains('film'))} (expected false: the hand-off keeps the cover fit)`);
  await page.locator('#intro-skip').click();
  await page.waitForFunction(() => document.body.dataset['front'] !== 'intro', undefined, { timeout: 10_000 });
  log.push(`${view.name}: SKIP left the intro (front: ${await page.evaluate(() => document.body.dataset['front'])})`);
  await page.context().close();
}

/** One beat at a given text size or screen: skip ahead by taps to `scene`, capture it typed out. */
async function single(browser: Browser, view: View, scene: string, file: string, errors: string[], log: string[], textSize?: string): Promise<void> {
  const page = await open(browser, view, errors, textSize);
  const target = beatOf(scene);
  for (let b = 0; b < target; b++) {
    await typed(page, b);
    await tap(page, view);
  }
  await typed(page, target);
  await page.waitForTimeout(250);
  writeFileSync(join(OUT, file), await page.screenshot());
  log.push(`${file.replace('.png', '')}${textSize ? ` (text size ${textSize})` : ''}: ${await measure(page, view)}`);
  await page.context().close();
}

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = ['M7-INTRO-LAYOUT capture: the whole painting above, the text plate in the band below'];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    for (const view of VIEWS) await run(browser, view, errors, log);
    for (const view of VIEWS.slice(0, 2)) await single(browser, view, 'h4-neighbours', `largest-${view.name}-h4-neighbours.png`, errors, log, 'largest');
    await single(browser, { name: 'short-640x320', viewport: { width: 640, height: 320 }, ...PHONE }, 'h4-neighbours', 'short-640x320-h4-neighbours.png', errors, log);
    await browser.close();
  } finally {
    server.kill();
  }
  log.push(`console errors: ${errors.length === 0 ? 'none' : errors.join(' | ')}`);
  writeFileSync(join(OUT, 'capture-log.txt'), log.join('\n') + '\n');
  console.log(log.join('\n'));
}

await main();
