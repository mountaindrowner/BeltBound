/**
 * node tools/qa/m7-ship-life-capture.ts [out-dir] [hull-id]   (requires a prior `npm run build`)
 *
 * Ship life evidence in the running game (M7-SHIP-LIFE), focused (not `npm run qa:capture`): a prepared save loaded
 * into the production build in headless Chromium at a PC window (1280x720, one device pixel per CSS pixel), the
 * Kestrel in open Shale space. The keyboard flies it as a player would: idle (no keys), W held (accelerating),
 * Space after a run (braking), D after a run north (turning right). Per moment a full still and a 1x and 3x crop of
 * the ship to docs/testing/evidence/m7-ship-life/ (or `out-dir`), and a log with console errors. Read-only: the save is
 * built through the game's own pure functions and put in its IndexedDB; the page is only watched through ?e2e=1.
 * With a hull id (M7-SHIP-LIFE-02) the pilot flies that hull instead, with the starting fit moved over as it is
 * (the autocannon on `extra-2` and the mining laser on `mining-1`), so the hull must have both slots, `extra-2` being
 * its main mount (the Jackal does). QA_PORT picks the preview port (4193). Browser emulation is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Page } from 'playwright';
import { Raster } from '../art/lib/raster.ts';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-ship-life'));
const HULL = process.argv[3];
const PORT = Number(process.env['QA_PORT'] ?? 4193);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();

/** A pilot past onboarding in open Shale space, heading north, in the starting Kestrel (or HULL); no spawns. */
function pilot(): GameState {
  const r = applyCommand(content, createNewGame(content), { type: 'SkipTutorial', id: 'qa.m7-ship-life.0' });
  if (!r.ok) throw new Error(`SkipTutorial failed: ${r.code}`);
  let s: GameState = { ...r.value.state, flags: { ...r.value.state.flags, 'deed.first-claim': true, 'unlock.cinder': true } };
  if (HULL !== undefined) {
    const hull = content.hulls.get(HULL);
    if (!hull) throw new Error(`unknown hull ${HULL}`);
    for (const slot of Object.keys(s.fit)) if (!hull.slots.some((h) => h.id === slot)) throw new Error(`${HULL} has no ${slot} slot`);
    if (hull.slots.find((h) => h.id === 'extra-2')?.mount !== 'main') throw new Error(`${HULL}: extra-2 is not its main mount`);
    s = { ...s, hullId: HULL };
  }
  return { ...enterSector(content, s, 'sector.anchor.shale-belt', -1500, 1350, 0, []), asteroids: [], target: null };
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

interface Probe {
  readonly tick: number;
  readonly ship: { readonly x: number; readonly y: number; readonly heading: number; readonly vx: number; readonly vy: number };
}
const probe = (page: Page): Promise<Probe> => page.evaluate(() => (window as unknown as { beltbornState: () => Probe }).beltbornState());

/** Moments: keys held for a while before the still (and released after). */
const MOMENTS: readonly { name: string; steps: readonly { keys: readonly string[]; ms: number }[] }[] = [
  { name: 'idle', steps: [{ keys: [], ms: 3000 }] },
  { name: 'accelerating', steps: [{ keys: ['KeyW'], ms: 260 }] },
  { name: 'braking', steps: [{ keys: ['KeyW'], ms: 1600 }, { keys: ['Space'], ms: 240 }] },
  { name: 'turning', steps: [{ keys: ['KeyW'], ms: 900 }, { keys: ['KeyD'], ms: 220 }] },
];

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    for (const m of MOMENTS) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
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
        encodeSave(pilot(), 1000, Date.UTC(2026, 11, 9), content),
      );
      await first.close();
      const page = await context.newPage();
      page.on('pageerror', (e) => errors.push(`${m.name}: ${e.message}`));
      page.on('console', (c) => {
        if (c.type() === 'error') errors.push(`${m.name}: ${c.text()}`);
      });
      await page.goto(`${BASE}?e2e=1`);
      await page.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
      await page.waitForTimeout(1500);
      const held: string[] = [];
      for (const step of m.steps) {
        for (const k of held.splice(0)) await page.keyboard.up(k);
        for (const k of step.keys) {
          await page.keyboard.down(k);
          held.push(k);
        }
        await page.waitForTimeout(step.ms);
      }
      const p = await probe(page);
      const c = await page.evaluate((s) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(s.x, s.y), p.ship);
      const half = 72;
      const clip = { x: Math.round(c.x - half), y: Math.round(c.y - half), width: half * 2, height: half * 2 };
      writeFileSync(join(OUT, `ingame-${m.name}.png`), await page.screenshot());
      const crop = Raster.fromPng(await page.screenshot({ clip }));
      writeFileSync(join(OUT, `ingame-${m.name}-1x.png`), crop.toPng());
      writeFileSync(join(OUT, `ingame-${m.name}-3x.png`), crop.scaled(3).toPng());
      for (const k of held) await page.keyboard.up(k);
      log.push(`${m.name}: tick ${p.tick}, heading ${p.ship.heading.toFixed(2)} rad, speed ${Math.hypot(p.ship.vx, p.ship.vy).toFixed(1)}`);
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
