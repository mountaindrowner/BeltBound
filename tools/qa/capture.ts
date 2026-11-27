/**
 * npm run qa:capture   (requires a prior `npm run build`)
 *
 * Serves the production build with `vite preview`, drives it with real
 * pointer/touch events in headless Chromium at landscape phone and desktop
 * viewports, checks that input moves the ship and that nothing errors, and
 * saves evidence screenshots to docs/testing/evidence/m0/.
 *
 * Browser emulation is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Page } from 'playwright';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m0');
const URL = 'http://127.0.0.1:4173/';

if (!existsSync(join(ROOT, 'dist/index.html'))) {
  console.error('dist/ is missing; run `npm run build` first');
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });

const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview'], { cwd: ROOT, stdio: 'ignore' });
const failures: string[] = [];

async function waitForServer(): Promise<void> {
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(URL)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('vite preview did not start');
}

async function speed(page: Page): Promise<number> {
  return Number((await page.locator('#readout').textContent())?.replace(/\D/g, '') ?? '0');
}

async function waitForSpeed(page: Page, predicate: 'moving' | 'stopped'): Promise<void> {
  await page.waitForFunction(
    (want) => {
      const v = Number(document.getElementById('readout')?.textContent?.replace(/\D/g, '') ?? '0');
      return want === 'moving' ? v >= 60 : v === 0;
    },
    predicate,
    { timeout: 15_000 },
  );
}

try {
  await waitForServer();
  const browser = await chromium.launch();

  // --- Landscape phone, touch, DPR 3 ---
  {
    const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.goto(URL);
    await page.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
    const canvas = await page.locator('#game canvas').evaluate((c: HTMLCanvasElement) => ({ w: c.width, h: c.height, cssH: c.getBoundingClientRect().height, dpr: devicePixelRatio }));
    const perPixel = (canvas.cssH * canvas.dpr) / canvas.h;
    if (canvas.h !== 270 || !Number.isInteger(perPixel)) failures.push(`phone: logical ${canvas.w}x${canvas.h}, ${perPixel} device px per logical px (expected integer)`);
    console.log(`phone canvas ${canvas.w}x${canvas.h} logical, ${perPixel} device px per logical px`);
    await page.screenshot({ path: join(OUT, 'phone-844x390-idle.png') });

    const cdp = await context.newCDPSession(page);
    const touch = (type: string, points: { x: number; y: number; id: number }[]): Promise<unknown> =>
      cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: points });
    // Thumb down on the left, push up-right: ship should turn and accelerate.
    await touch('touchStart', [{ x: 150, y: 280, id: 1 }]);
    await touch('touchMove', [{ x: 185, y: 245, id: 1 }]);
    await waitForSpeed(page, 'moving');
    await page.screenshot({ path: join(OUT, 'phone-844x390-thrust.png') });
    // Second finger on the right brakes while the first is still held (multitouch).
    await touch('touchMove', [{ x: 150, y: 280, id: 1 }]);
    await touch('touchStart', [{ x: 150, y: 280, id: 1 }, { x: 700, y: 300, id: 2 }]);
    await waitForSpeed(page, 'stopped');
    await touch('touchEnd', []);
    // touchcancel mid-thrust must not leave the ship thrusting.
    await touch('touchStart', [{ x: 150, y: 280, id: 3 }]);
    await touch('touchMove', [{ x: 150, y: 236, id: 3 }]);
    await waitForSpeed(page, 'moving');
    await touch('touchCancel', []);
    // The HUD reflects input on the next rendered frame.
    await page.waitForSelector('#stick-base', { state: 'hidden', timeout: 2000 }).catch(() => failures.push('phone: stick still active after touchcancel'));
    await waitForSpeed(page, 'stopped');
    // Pause via the HUD button: must not steer, and must freeze the simulation.
    await page.locator('#btn-pause').tap();
    if (!(await page.locator('#pause-panel').isVisible())) failures.push('phone: pause panel not shown');
    if ((await speed(page)) !== 0) failures.push('phone: tapping a HUD button moved the ship');
    await page.screenshot({ path: join(OUT, 'phone-844x390-paused.png') });
    await page.locator('#btn-resume').tap();

    // Art review: fly every candidate hull in turn and capture each at phone scale.
    const total = Number((await page.locator('#hull-label').textContent())?.match(/\/(\d+)/)?.[1] ?? '0');
    if (total < 1) failures.push('phone: hull label missing');
    for (let i = 0; i < total; i++) {
      const labelText = (await page.locator('#hull-label').textContent()) ?? '';
      const slug = labelText.split('·')[0]!.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
      await touch('touchStart', [{ x: 150, y: 280, id: 10 + i }]);
      await touch('touchMove', [{ x: 150 + (i % 2 === 0 ? 30 : -30), y: 245, id: 10 + i }]);
      await waitForSpeed(page, 'moving');
      await page.screenshot({ path: join(ROOT, 'artifacts/qa/hulls', `${String(i + 1).padStart(2, '0')}-${slug}.png`), clip: { x: 272, y: 45, width: 300, height: 300 } });
      await touch('touchEnd', []);
      await page.locator('#btn-hull').tap();
    }
    if (errors.length) failures.push(`phone console errors: ${errors.join(' | ')}`);
    await context.close();
  }

  // --- Desktop, keyboard ---
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(URL);
    await page.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
    await page.keyboard.down('KeyD');
    await waitForSpeed(page, 'moving');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: join(OUT, 'desktop-1280x720-flight.png') });
    await page.keyboard.up('KeyD');
    await page.keyboard.down('Space');
    await waitForSpeed(page, 'stopped');
    await page.keyboard.up('Space');
    // Window blur while thrusting must clear held keys.
    await page.keyboard.down('KeyW');
    await waitForSpeed(page, 'moving');
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await waitForSpeed(page, 'stopped');
    if (errors.length) failures.push(`desktop errors: ${errors.join(' | ')}`);
    await context.close();
  }

  await browser.close();
} catch (error) {
  failures.push(String(error));
} finally {
  server.kill();
}

if (failures.length > 0) {
  console.error(`qa:capture FAILED:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`qa:capture ok — screenshots in ${OUT}`);
