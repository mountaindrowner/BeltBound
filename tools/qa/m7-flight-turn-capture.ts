/**
 * node tools/qa/m7-flight-turn-capture.ts   (with the dev server running: `npm run dev`, or QA_BASE=<url>)
 *
 * M7-FLIGHT-TURN in the running game, headless Chromium with a keyboard: a new game past the tutorial, the Kestrel at
 * rest in the Shale Belt start. Hold S with the brake (Space) to turn 180° in place, then from cruise north hold S
 * alone. Each sequence is a strip of crops round a fixed world point (the stern pivot at the start), every 0.1 s or so, so
 * the tail is seen to stay put while the nose swings. Reads the game through the ?e2e=1 probes only. Stills and the
 * log go to docs/testing/evidence/m7-flight-turn/. Browser emulation is not device verification (masterplan §16.1).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PNG } from 'pngjs';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m7-flight-turn');
const BASE = process.env['QA_BASE'] ?? 'http://127.0.0.1:5173/';
const content = bundledContent();
mkdirSync(OUT, { recursive: true });

/** A real save: a new game past the tutorial, in flight at the sector start, facing north. */
function realSave(): string {
  const r = applyCommand(content, createNewGame(content), { type: 'SkipTutorial', id: 'qa.flight-turn.0' });
  if (!r.ok) throw new Error(r.detail);
  const s: GameState = r.value.state;
  return encodeSave({ ...s, wallClockMs: Date.UTC(2026, 11, 9) }, 3, Date.UTC(2026, 11, 9), content);
}

interface Ship {
  x: number;
  y: number;
  vx: number;
  vy: number;
  heading: number;
  spin?: number;
}
const ship = (page: Page): Promise<Ship> => page.evaluate(() => (window as unknown as { beltbornState: () => { ship: Ship } }).beltbornState().ship);
const toScreen = (page: Page, x: number, y: number): Promise<{ x: number; y: number }> => page.evaluate(([a, b]) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(a!, b!), [x, y]);
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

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

/** Crops round a fixed world point while `keys` are held, every 0.1 s or as fast as the browser allows, for 1.5 s; a strip PNG and the headings. */
async function sequence(page: Page, name: string, keys: readonly string[], log: string[], ahead = 0): Promise<void> {
  const s0 = await ship(page);
  // The Kestrel's stern pivot (content/hull-turning.json): 16 units behind the centre.
  const aft = content.hulls.get('hull.union.kestrel')!.turning.pivotAftPx;
  const pivot = { x: s0.x - Math.sin(s0.heading) * aft, y: s0.y + Math.cos(s0.heading) * aft };
  const frames: PNG[] = [];
  const lines: string[] = [];
  for (const k of keys) await page.keyboard.down(k);
  const t0 = Date.now();
  for (let i = 0; i < 14 && Date.now() - t0 < 1500; i++) {
    const due = t0 + i * 100;
    if (Date.now() < due) await wait(due - Date.now());
    // The crop is centred `ahead` units in front of the start's pivot (at cruise the ship carries on through the turn).
    const at = await toScreen(page, pivot.x + Math.sin(s0.heading) * ahead, pivot.y - Math.cos(s0.heading) * ahead);
    const s = await ship(page);
    const shot = PNG.sync.read(await page.screenshot({ clip: { x: Math.round(at.x - 110), y: Math.round(at.y - 110), width: 220, height: 220 } }));
    frames.push(shot);
    const now = { x: s.x - Math.sin(s.heading) * aft, y: s.y + Math.cos(s.heading) * aft };
    lines.push(`${((Date.now() - t0) / 1000).toFixed(2)}s heading ${((s.heading * 180) / Math.PI).toFixed(0)}° spin ${(s.spin ?? 0).toFixed(2)} speed ${Math.hypot(s.vx, s.vy).toFixed(0)} pivot moved ${Math.hypot(now.x - pivot.x, now.y - pivot.y).toFixed(1)}`);
  }
  for (const k of keys) await page.keyboard.up(k);
  const strip = new PNG({ width: frames.reduce((n, f) => n + f.width, 0), height: frames[0]!.height });
  let x = 0;
  for (const f of frames) {
    PNG.bitblt(f, strip, 0, 0, f.width, f.height, x, 0);
    x += f.width;
  }
  writeFileSync(join(OUT, `in-game-${name}.png`), PNG.sync.write(strip));
  log.push(`${name} (keys ${keys.join('+')}), crops centred ${ahead} units ahead of the start's stern pivot:`, ...lines.map((l) => `  ${l}`));
}

async function main(): Promise<void> {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await seed(context, realSave());
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${BASE}?e2e=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  await wait(2500);
  const log: string[] = [];
  const s = await ship(page);
  log.push(`start: ${JSON.stringify(s)}`);
  // From rest: full stick astern with the brake held, a turn in place.
  await sequence(page, 'rest-180', ['KeyS', 'Space'], log);
  await wait(1000);
  // Get going north for 4 s, then full stick astern at cruise.
  await page.keyboard.down('KeyW');
  await wait(4000);
  await page.keyboard.up('KeyW');
  log.push(`at cruise: ${JSON.stringify(await ship(page))}`);
  await sequence(page, 'cruise-180', ['KeyS'], log, 60);
  await page.screenshot({ path: join(OUT, 'in-game-after.png') });
  log.push(`page errors: ${errors.length === 0 ? 'none' : errors.join(' | ')}`);
  writeFileSync(join(OUT, 'in-game-log.txt'), `${log.join('\n')}\n`);
  console.log(log.join('\n'));
  await browser.close();
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
