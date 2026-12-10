/**
 * node tools/qa/spot-resale-capture.ts   (requires a prior `npm run build`)
 *
 * M6-HARDPOINTS-03 evidence, focused (not `npm run qa:capture`): the production build in headless Chromium at a
 * landscape phone (844x390, touch, 2 device pixels per CSS pixel) and a PC window (1280x720). A Jackal bought at Dock
 * Nine, its extra-1 opened through the OpenExtraSpot command (1,700 Cr at list), then parked: the player flies the
 * Kestrel again. In the Hangar the Jackal's row is tapped; the detail shows the sale price with the refund line
 * ("Includes half the yard fee for 1 extra spot (850 Cr)"), then Sell and Confirm sell it by taps, and the credits
 * are checked against the bare hull price plus 850. To docs/testing/evidence/m6-hardpoints-03/:
 * `<view>-hangar-1-jackal.png`, `<view>-hangar-2-confirm.png`, `<view>-hangar-3-sold.png`, `capture-log.txt`.
 * Read-only: the save goes into the game's IndexedDB and the page is only watched (?e2e=1 probe); the sale is a tap.
 * QA_PORT picks the preview port (4187). Browser emulation is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, brokerOffer, type Command } from '../../src/domain/commands.ts';
import { openSpotQuote } from '../../src/domain/extra-spots.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m6-hardpoints-03');
const PORT = Number(process.env['QA_PORT'] ?? 4187);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
const JACKAL = 'hull.ragline.jackal';

if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
let cmdId = 0;
type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;
function must(s: GameState, body: Body): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.spot-resale.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${body.type}: ${r.code} ${r.detail}`);
  return r.value.state;
}

/** Docked at Dock Nine in the Kestrel, with a Jackal parked beside it that has its extra-1 opened (every lesson learned). */
function upgradedJackalParked(): { state: GameState; jackal: string; bare: number; fee: number } {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  const dock = content.sectors.get(s.sectorId)!.stations[0]!;
  s = { ...s, credits: 30_000, ship: { ...s.ship, x: dock.x, y: dock.y + dock.dockRadius - 20, vx: 0, vy: 0 } };
  s = must(must(s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
  s = must(s, { type: 'BuyHull', hull: JACKAL });
  const jackal = s.hangar.find((h) => h.hullId === JACKAL)!.id;
  const fee = openSpotQuote(content, s, jackal, 'extra-1').price!;
  s = must(s, { type: 'OpenExtraSpot', ship: jackal, spot: 'extra-1', expectedFitVersion: s.hangar.find((h) => h.id === jackal)!.fitVersion, quotedPrice: fee });
  s = { ...s, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
  const parked = s.hangar.find((h) => h.id === jackal)!;
  return { state: s, jackal, bare: brokerOffer(content, dock.brokerPercent, JACKAL, parked.hull), fee };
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

async function openWith(context: BrowserContext, save: string, errors: string[]): Promise<Page> {
  const first = await context.newPage();
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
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
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(`${BASE}?e2e=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
  return page;
}

const probe = (page: Page): Promise<GameState> => page.evaluate(() => (window as unknown as { beltbornState: () => GameState }).beltbornState());

async function run(context: BrowserContext, view: string, log: string[], errors: string[]): Promise<void> {
  const { state, jackal, bare, fee } = upgradedJackalParked();
  const page = await openWith(context, encodeSave(state, 1000, Date.now(), content), errors);
  const shot = async (name: string): Promise<void> => {
    await page.waitForTimeout(250);
    writeFileSync(join(OUT, `${view}-hangar-${name}.png`), await page.screenshot());
  };
  await page.waitForSelector('#tab-hangar');
  await page.locator('#tab-hangar').tap();
  await page.locator(`#panel [data-row="own:${jackal}"]`).first().tap();
  const line = page.locator('#panel [data-spot-refund]');
  await line.waitFor({ timeout: 3000 });
  const lineText = (await line.innerText()).trim();
  const sellBtn = page.locator(`button[data-sell-ship="${jackal}"]`);
  const sellText = (await sellBtn.innerText()).trim();
  log.push(`${view}: Jackal opened extra-1 for ${fee} Cr; bare hull offer ${bare} Cr`);
  log.push(`${view}: refund line "${lineText}" (data-spot-refund=${await line.getAttribute('data-spot-refund')}); sell button "${sellText}"`);
  await shot('1-jackal');
  const before = await probe(page);
  await sellBtn.tap();
  log.push(`${view}: confirm button "${(await sellBtn.innerText()).trim()}"`);
  await shot('2-confirm');
  await sellBtn.tap();
  await page.waitForFunction((id) => !(window as unknown as { beltbornState: () => GameState }).beltbornState().hangar.some((h) => h.id === id), jackal, { timeout: 3000 });
  const after = await probe(page);
  await shot('3-sold');
  const gained = after.credits - before.credits;
  log.push(`${view}: credits ${before.credits} -> ${after.credits} (+${gained}; expected ${bare} + ${fee / 2} = ${bare + fee / 2})`);
  const problems: string[] = [];
  if (lineText !== `Includes half the yard fee for 1 extra spot (${(fee / 2).toLocaleString('en-US')}\u00a0Cr)`) problems.push(`refund line reads "${lineText}"`);
  if (!sellText.includes((bare + fee / 2).toLocaleString('en-US'))) problems.push(`sell button "${sellText}" lacks ${bare + fee / 2}`);
  if (gained !== bare + fee / 2) problems.push(`sale paid ${gained}, expected ${bare + fee / 2}`);
  log.push(`${view}: ${problems.length === 0 ? 'OK' : `PROBLEMS: ${problems.join('; ')}`}`);
  await page.close();
  if (problems.length > 0) throw new Error(problems.join('; '));
}

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    try {
      for (const view of [
        { name: 'phone', options: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } },
        { name: 'pc', options: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, hasTouch: true } },
      ]) {
        const context = await browser.newContext(view.options);
        await run(context, view.name, log, errors);
        await context.close();
      }
    } finally {
      await browser.close();
    }
  } finally {
    server.kill();
    log.push(`console errors: ${errors.length === 0 ? 'none' : errors.join(' | ')}`);
    writeFileSync(join(OUT, 'capture-log.txt'), `${log.join('\n')}\n`);
    console.log(log.join('\n'));
  }
  if (errors.length > 0) process.exitCode = 1;
}

await main();
