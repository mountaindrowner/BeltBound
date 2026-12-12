/**
 * node tools/qa/magitech-r2b-intro-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * Magitech R2b in the opening scenes (owner, 2026-12-07: the opening scenes show the signature pieces; wiring in
 * src/render/intro-magic.ts), focused (not `npm run qa:capture`): the title and the story intro in the production
 * build, headless Chromium at a landscape phone (844x390, touch, 2 device pixels per CSS pixel) and a PC window
 * (1280x720), into docs/testing/evidence/magitech-r2b-intro/ (or `out-dir`). Two passes per view:
 * - `bespoke`: the shipped scenes. The title, Meridian, rim and void are the PixelLab paintings; the transit beat's
 *   painted Kestrel wears its floating shard. Per beat a full screenshot; for the transit beat also the canvas at 1x
 *   and a nearest-pixel zoom on the Kestrel, twice 0.6 s apart (the shard bobs and turns).
 * - `procedural`: the same scenes with the bespoke images withheld (requests to assets/scenes/ aborted), so the
 *   front end draws its live fallback scenes from the sprite atlas, where every ship wears its piece: the title
 *   Kestrel, Meridian One and the Reliquary at the yard, the Burro, Mule and Red Wake Jackal on the rim, the Kestrel
 *   in the lane and coasting at Dock Nine. Per beat a full screenshot and the canvas at 1x and 3x.
 * Then Reduce motion (PC, bespoke): two zooms of the transit shard 1.2 s apart, which should match.
 * Read-only: no save is written; the page is only watched (?e2e=1&intro=1). QA_PORT picks the preview port (4195).
 * Browser emulation is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { Raster } from '../art/lib/raster.ts';
import { INTRO_BEATS } from '../../src/render/intro-script.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/magitech-r2b-intro'));
const PORT = Number(process.env['QA_PORT'] ?? 4195);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
/** Beats with ships (0-based from slide 01; `data-intro-beat` minus FIRST): Meridian, rim, transit, void. */
const BEATS: Readonly<Record<number, string>> = { 1: 'meridian', 2: 'rim', 3: 'transit', 4: 'void' };
/** Where slide 01 sits: the history montage (M7-INTRO-MONTAGE) plays first and is tapped through. */
const FIRST = INTRO_BEATS.findIndex((b) => b.id === 'scene.intro.01-reach');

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

/** The front end's pixel canvas at its true logical resolution. */
async function canvas(page: Page): Promise<Raster> {
  const url = await page.evaluate(() => (document.getElementById('front-canvas') as HTMLCanvasElement).toDataURL('image/png'));
  return Raster.fromPng(Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
}

function crop(r: Raster, x: number, y: number, w: number, h: number): Raster {
  const out = new Raster(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (r.inBounds(x + i, y + j)) out.set(i, j, r.get(x + i, y + j));
  return out;
}

/** Our violet (palette `magic-violet`), which only the shard paints in the transit beat. */
const VIOLET = new Set([0x241a5c, 0x3d2fa8, 0x5a4ae0, 0x8fa0ff, 0xc8ceff]);

/**
 * A 48 px box round the transit shard on the canvas (logical pixels), found by its violet pixels: the bespoke image is
 * lifted and pans with the beat on short screens, so its place is not fixed. Null when no violet shows.
 */
function shardBox(c: Raster): { x: number; y: number } | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) {
      const [r, g, b] = c.get(x, y);
      if (!VIOLET.has((r << 16) | (g << 8) | b)) continue;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  if (x1 < x0 || x1 - x0 > 12 || y1 - y0 > 14) return null;
  return { x: Math.round((x0 + x1) / 2) - 24, y: Math.round((y0 + y1) / 2) - 16 };
}

/** The mean x of our violet on the canvas, or null when none shows. */
function violetX(c: Raster): number | null {
  let sum = 0;
  let n = 0;
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) {
      const [r, g, b] = c.get(x, y);
      if (VIOLET.has((r << 16) | (g << 8) | b)) {
        sum += x;
        n++;
      }
    }
  return n === 0 ? null : sum / n;
}

async function tap(page: Page, view: View): Promise<void> {
  const x = view.viewport.width * 0.7;
  const y = view.viewport.height * 0.45;
  if (view.hasTouch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

const beatOf = (page: Page): Promise<string | undefined> => page.evaluate(() => document.body.dataset['introBeat']);

async function run(browser: Browser, view: View, pass: 'bespoke' | 'procedural', reduced: boolean, errors: string[], log: string[]): Promise<void> {
  const context = await browser.newContext({ viewport: view.viewport, deviceScaleFactor: view.deviceScaleFactor, hasTouch: view.hasTouch, isMobile: view.isMobile, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${view.name}/${pass}: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`${view.name}/${pass}: ${m.text()}`);
  });
  if (pass === 'procedural') await page.route('**/assets/scenes/**', (r) => r.abort());
  await page.goto(`${BASE}?e2e=1&intro=1`);
  await page.waitForFunction(() => document.body.dataset['front'] === 'press', undefined, { timeout: 20_000 });
  const prefix = `${view.name}-${pass}${reduced ? '-reduce-motion' : ''}`;
  if (!reduced) {
    // The title. The procedural Kestrel crosses for 9 s of every 18: wait (up to 19 s) until its shard shows mid-screen.
    await page.waitForTimeout(1600);
    if (pass === 'procedural') {
      for (let i = 0; i < 38; i++) {
        const c = await canvas(page);
        const at = violetX(c);
        if (at !== null && at > c.width * 0.35 && at < c.width * 0.75) break;
        await page.waitForTimeout(500);
      }
    }
    writeFileSync(join(OUT, `${prefix}-0-title.png`), await page.screenshot());
    const c = await canvas(page);
    writeFileSync(join(OUT, `${prefix}-0-title-canvas-3x.png`), c.scaled(3).toPng());
    const vx = violetX(c);
    log.push(`${prefix}: title, canvas ${c.width}x${c.height}, our violet ${vx === null ? 'not shown' : `at x ${Math.round(vx)}`}`);
  }
  await tap(page, view);
  await page.waitForFunction(() => document.body.dataset['front'] === 'menu', undefined, { timeout: 10_000 });
  await page.locator('#title-new').click();
  await page.waitForFunction(() => document.body.dataset['front'] === 'intro', undefined, { timeout: 10_000 });
  const seen = new Set<string>();
  const start = Date.now();
  while (Date.now() - start < 120_000) {
    if ((await page.evaluate(() => document.body.dataset['front'])) !== 'intro') break;
    const beat = await beatOf(page);
    if (beat === undefined) {
      await page.waitForTimeout(150);
      continue;
    }
    const n = Number(beat) - FIRST;
    if (n > 4) break;
    if (seen.has(beat)) {
      await page.waitForTimeout(150);
      continue;
    }
    seen.add(beat);
    const name = BEATS[n];
    if (name && (!reduced || name === 'transit')) {
      // Past the fade-in; on the transit beat all three call-outs; on the rim the Red Wake Jackal in view; at the
      // Meridian yard before the gate fails (3.2 s) while the hulls are lit.
      await page.waitForTimeout(name === 'transit' ? 4600 : name === 'meridian' ? 2200 : name === 'rim' && pass === 'procedural' ? 6800 : 3200);
      if (!reduced) writeFileSync(join(OUT, `${prefix}-${n + 1}-${name}.png`), await page.screenshot());
      const a = await canvas(page);
      if (pass === 'procedural') {
        writeFileSync(join(OUT, `${prefix}-${n + 1}-${name}-canvas-3x.png`), a.scaled(3).toPng());
      } else if (name === 'transit') {
        const box = shardBox(a);
        if (!box) {
          log.push(`${prefix}: transit shard NOT FOUND on the canvas`);
          continue;
        }
        const za = crop(a, box.x, box.y, 48, 48).scaled(8);
        if (!reduced) writeFileSync(join(OUT, `${prefix}-${n + 1}-${name}-canvas-1x.png`), a.toPng());
        await page.waitForTimeout(reduced ? 1200 : 600);
        const zb = crop(await canvas(page), box.x, box.y, 48, 48).scaled(8);
        writeFileSync(join(OUT, `${prefix}-${n + 1}-${name}-zoom.png`), za.toPng());
        writeFileSync(join(OUT, `${prefix}-${n + 1}-${name}-zoom-b.png`), zb.toPng());
        const same = Buffer.compare(za.toPng(), zb.toPng()) === 0;
        log.push(`${prefix}: transit shard zooms ${reduced ? '1.2' : '0.6'} s apart ${same ? 'identical' : 'differ'} (canvas ${a.width}x${a.height}, crop at ${box.x},${box.y})`);
      }
      log.push(`${prefix}: beat ${n + 1} ${name} captured`);
    }
    // Finish the line, then move on to the next beat.
    await tap(page, view);
    await page.waitForTimeout(250);
    await tap(page, view);
  }
  await context.close();
}

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    for (const view of VIEWS) for (const pass of ['bespoke', 'procedural'] as const) await run(browser, view, pass, false, errors, log);
    await run(browser, VIEWS[1], 'bespoke', true, errors, log);
    await browser.close();
  } finally {
    server.kill();
  }
  // Withheld scene images fail to load on purpose in the procedural pass; anything else is a real error.
  const real = errors.filter((e) => !/procedural: Failed to load resource/.test(e));
  log.push(`console errors (procedural pass's aborted scene images excluded: ${errors.length - real.length}): ${real.length === 0 ? 'none' : real.join(' | ')}`);
  writeFileSync(join(OUT, 'capture-log.txt'), log.join('\n') + '\n');
  console.log(log.join('\n'));
}

await main();
