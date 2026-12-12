/**
 * node tools/qa/m7-phys-haptics-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * M7-PHYS-02-HAPTICS evidence, focused (not `npm run qa:capture`): the production build in headless Chromium at a
 * landscape phone (844x390, touch, 2 device pixels per CSS pixel), with `navigator.vibrate` replaced by a stub that
 * records each call (haptics cannot be felt here). A new game (?e2e=1), then:
 * 1. Pause, Settings: the Haptics row, on by default (still and crop);
 * 2. the menu's tabs tapped: each tap's `ui.select` sound also asks for the selection tick (8 ms);
 * 3. Haptics switched off (no call), and back on (one medium tap, 24 ms, so the player feels it);
 * 4. off again, the page reloaded: the switch is still off (kept on this device, not in the save); the tabs tapped
 *    again: no call;
 * 5. a browser without the Vibration API (as every iPhone browser): the row says "Not on this device", no switch.
 * Read-only for the game: no save is written by this script, and each run starts from a clean context.
 * QA_PORT picks the preview port (4197). Browser emulation is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { Raster } from '../art/lib/raster.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-phys-haptics'));
const PORT = Number(process.env['QA_PORT'] ?? 4197);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
const PHONE = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } as const;

if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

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

/** A context whose pages record every navigator.vibrate call (or, `vibrate: false`, have no Vibration API at all). */
async function phone(browser: Browser, vibrate: boolean): Promise<BrowserContext> {
  const context = await browser.newContext({ ...PHONE, reducedMotion: 'no-preference' });
  await context.addInitScript((withApi: boolean) => {
    const w = window as unknown as { __vibrate: unknown[] };
    w.__vibrate = [];
    if (withApi) {
      Object.defineProperty(Navigator.prototype, 'vibrate', {
        configurable: true,
        writable: true,
        value: function (pattern: unknown) {
          w.__vibrate.push(pattern);
          return true;
        },
      });
    } else {
      // As an iPhone browser: no usable navigator.vibrate.
      Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, writable: true, value: undefined });
    }
  }, vibrate);
  return context;
}

async function open(page: Page, errors: string[]): Promise<void> {
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(`${BASE}?e2e=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
  await page.waitForTimeout(500);
}

const calls = (page: Page): Promise<unknown[]> => page.evaluate(() => [...(window as unknown as { __vibrate: unknown[] }).__vibrate]);
const clearCalls = (page: Page): Promise<void> => page.evaluate(() => void ((window as unknown as { __vibrate: unknown[] }).__vibrate.length = 0));

async function openSettings(page: Page): Promise<void> {
  await page.locator('#btn-pause').tap();
  await page.waitForTimeout(400);
  await page.locator('#btn-settings').tap();
  await page.waitForTimeout(400);
  await page.waitForFunction(() => !document.body.hasAttribute('data-monitor-fx'), undefined, { timeout: 5_000 }).catch(() => undefined);
}

async function crop(page: Page, selector: string): Promise<Buffer | null> {
  const vp = page.viewportSize()!;
  const box = await page.locator(selector).first().boundingBox().catch(() => null);
  if (box === null) return null;
  const pad = 6;
  const x = Math.max(0, Math.floor(box.x - pad));
  const y = Math.max(0, Math.floor(box.y - pad));
  const clip = { x, y, width: Math.min(vp.width - x, Math.ceil(box.width + 2 * pad)), height: Math.min(vp.height - y, Math.ceil(box.height + 2 * pad)) };
  return Raster.fromPng(await page.screenshot({ clip })).scaled(2).toPng();
}

/** The Haptics row's state as a player sees it: its words and the switch's aria-checked (null: no switch). */
const rowState = (page: Page): Promise<{ text: string; checked: string | null; visible: boolean }> =>
  page.evaluate(() => {
    const el = document.querySelector('#btn-haptics');
    const row = el?.closest('.set-row') as HTMLElement | null;
    return { text: row?.innerText.replace(/\s+/g, ' ').trim() ?? '', checked: el?.getAttribute('aria-checked') ?? null, visible: row !== null && row.getBoundingClientRect().height > 0 };
  });

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [];
  const failures: string[] = [];
  const errors: string[] = [];
  const check = (ok: boolean, what: string): void => {
    log.push(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
    if (!ok) failures.push(what);
  };
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    try {
      // 1-4: an Android-like phone (the Vibration API present, stubbed).
      const context = await phone(browser, true);
      const page = await context.newPage();
      await open(page, errors);
      await openSettings(page);
      await page.locator('#btn-haptics').scrollIntoViewIfNeeded();
      await page.waitForTimeout(250);
      let row = await rowState(page);
      check(row.visible && row.checked === 'true' && row.text === 'Haptics On', `1. Settings shows the Haptics switch, on by default: ${JSON.stringify(row)}`);
      writeFileSync(join(OUT, 'phone-settings-haptics-on.png'), await page.screenshot());
      const c1 = await crop(page, '#btn-haptics >> xpath=ancestor::div[contains(@class,"set-row")]');
      if (c1 !== null) writeFileSync(join(OUT, 'phone-settings-haptics-on-crop.png'), c1);

      // 2. Menu tabs: each tap plays ui.select and asks for the selection tick.
      await clearCalls(page);
      for (const id of ['#btn-journal', '#btn-ship', '#btn-settings']) {
        await page.locator(id).tap();
        await page.waitForTimeout(300);
      }
      const tabCalls = await calls(page);
      log.push(`     2. three menu tabs tapped: navigator.vibrate calls ${JSON.stringify(tabCalls)}`);
      check(tabCalls.length === 3 && tabCalls.every((c) => c === 8), '2. each menu tab tap asks for one 8 ms selection tick');

      // 3. Off: no call. On: one medium tap.
      await page.locator('#btn-haptics').scrollIntoViewIfNeeded();
      await clearCalls(page);
      await page.locator('#btn-haptics').tap();
      await page.waitForTimeout(250);
      row = await rowState(page);
      const offCalls = await calls(page);
      check(row.checked === 'false' && row.text === 'Haptics Off' && offCalls.length === 0, `3. switched off: ${JSON.stringify(row)}, calls ${JSON.stringify(offCalls)}`);
      writeFileSync(join(OUT, 'phone-settings-haptics-off.png'), await page.screenshot());
      await page.locator('#btn-haptics').tap();
      await page.waitForTimeout(250);
      const onCalls = await calls(page);
      check((await rowState(page)).checked === 'true' && JSON.stringify(onCalls) === '[24]', `3. switched back on: one medium tap, calls ${JSON.stringify(onCalls)}`);

      // 4. Off again, reload: still off; menu taps make no calls.
      await page.locator('#btn-haptics').tap();
      await page.waitForTimeout(250);
      const stored = await page.evaluate(() => localStorage.getItem('beltborn.settings.haptics'));
      check(stored === '0', `4. stored on this device as beltborn.settings.haptics = ${JSON.stringify(stored)}`);
      await page.reload();
      await page.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
      await page.waitForTimeout(500);
      await openSettings(page);
      await page.locator('#btn-haptics').scrollIntoViewIfNeeded();
      row = await rowState(page);
      check(row.checked === 'false', `4. after a reload the switch is still off: ${JSON.stringify(row)}`);
      await clearCalls(page);
      for (const id of ['#btn-journal', '#btn-ship', '#btn-settings']) {
        await page.locator(id).tap();
        await page.waitForTimeout(300);
      }
      const offTabCalls = await calls(page);
      check(offTabCalls.length === 0, `4. menu tabs tapped with Haptics off: calls ${JSON.stringify(offTabCalls)}`);
      await context.close();

      // 5. No Vibration API (every iPhone browser): the row says so and has no switch.
      const ios = await phone(browser, false);
      const page2 = await ios.newPage();
      await open(page2, errors);
      const hasApi = await page2.evaluate(() => typeof (navigator as { vibrate?: unknown }).vibrate === 'function');
      await openSettings(page2);
      await page2.locator('#btn-haptics').scrollIntoViewIfNeeded();
      await page2.waitForTimeout(250);
      row = await rowState(page2);
      check(!hasApi && row.visible && row.checked === null && row.text === 'Haptics Not on this device', `5. without the Vibration API: ${JSON.stringify(row)} (navigator.vibrate is a function: ${hasApi})`);
      writeFileSync(join(OUT, 'phone-settings-haptics-unavailable.png'), await page2.screenshot());
      const c5 = await crop(page2, '#btn-haptics >> xpath=ancestor::div[contains(@class,"set-row")]');
      if (c5 !== null) writeFileSync(join(OUT, 'phone-settings-haptics-unavailable-crop.png'), c5);
      // No sideways scroll at phone size.
      const overflow = await page2.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check(overflow <= 0, `5. no sideways scroll at 844x390 (overflow ${overflow} px)`);
      await ios.close();
    } finally {
      await browser.close();
    }
  } finally {
    server.kill();
  }
  check(errors.length === 0, `no page errors${errors.length > 0 ? `: ${errors.join(' | ')}` : ''}`);
  const text = `# M7-PHYS-02-HAPTICS browser capture (node tools/qa/m7-phys-haptics-capture.ts), ${new Date().toISOString()}\n# Headless Chromium, 844x390 touch, navigator.vibrate stubbed to record calls. Not device verification.\n${log.join('\n')}\n`;
  writeFileSync(join(OUT, 'capture-log.txt'), text);
  console.log(text);
  if (failures.length > 0) {
    console.error(`${failures.length} check(s) failed`);
    process.exitCode = 1;
  }
}

await main();
