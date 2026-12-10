/**
 * node tools/qa/m7-ship-life-v2-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * Ship life v2 evidence in the running game (M7-SHIP-LIFE-V2), focused (not `npm run qa:capture`): a prepared save in
 * the production build in headless Chromium at a PC window (1280x720, one device pixel per CSS pixel), the starting
 * Kestrel in Shale space. Moments, each a burst of crops of the ship 60 ms apart (a strip at the screen's own size, the
 * first crop at 3x) plus a full still:
 * - mining: a rock set just ahead and targeted in the save, MINE clicked: the forks lift into their clamp and chatter;
 * - slide: a run north, then D held (a hard turn at speed slides the ship sideways: the Kestrel has no STRAFE): the
 *   strafe roll, thrust vectoring and the turn puffs from its pod vents;
 * - retro: a run north, then Space (brake): the pods swing back and the forward cap vents puff retro.
 * Each crop logs the life probe (`beltbornLife`: mode, live puffs, pose key) and console errors. Read-only: the save
 * is built through the game's own pure functions and put in its IndexedDB; the page is only watched through ?e2e=1.
 * QA_PORT picks the preview port (4194). Browser emulation is not device verification (masterplan §16.1).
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
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-ship-life-v2'));
const PORT = Number(process.env['QA_PORT'] ?? 4194);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();

/** A pilot past onboarding in open Shale space, heading north, in the starting Kestrel; with `rock`, one rock just ahead, targeted. */
function pilot(rock: boolean): GameState {
  const r = applyCommand(content, createNewGame(content), { type: 'SkipTutorial', id: 'qa.m7-ship-life-v2.0' });
  if (!r.ok) throw new Error(`SkipTutorial failed: ${r.code}`);
  const s: GameState = { ...r.value.state, flags: { ...r.value.state.flags, 'deed.first-claim': true, 'unlock.cinder': true } };
  const there = enterSector(content, s, 'sector.anchor.shale-belt', -1500, 1350, 0, []);
  if (!rock) return { ...there, asteroids: [], target: null };
  const first = there.asteroids.find((a) => a.kind !== 'small' && a.loose === undefined);
  if (!first) throw new Error('no rock in the Shale belt to mine');
  const near = { ...first, x: there.ship.x, y: there.ship.y - (first.radius + 34) };
  return { ...there, asteroids: [near], target: near.id };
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
  readonly mining: { readonly active: boolean };
}
interface LifeProbe {
  readonly mode: string | null;
  readonly puffs: number;
  readonly pose: string;
}
const probe = (page: Page): Promise<Probe> => page.evaluate(() => (window as unknown as { beltbornState: () => Probe }).beltbornState());
const lifeProbe = (page: Page): Promise<LifeProbe | null> => page.evaluate(() => (window as unknown as { beltbornLife: () => LifeProbe | null }).beltbornLife());

/** Moments: keys held (or MINE clicked) before the burst, which runs while the last step's keys stay held. */
const MOMENTS: readonly { name: string; rock: boolean; steps: readonly { keys: readonly string[]; ms: number; mine?: boolean }[] }[] = [
  { name: 'mining', rock: true, steps: [{ keys: [], ms: 800, mine: true }, { keys: [], ms: 700 }] },
  { name: 'slide', rock: false, steps: [{ keys: ['KeyW'], ms: 1400 }, { keys: ['KeyW', 'KeyD'], ms: 90 }] },
  { name: 'retro', rock: false, steps: [{ keys: ['KeyW'], ms: 1800 }, { keys: ['Space'], ms: 30 }] },
];
const BURST = 10;
const BURST_GAP_MS = 60;
/** Half the crop, in CSS pixels (the canvas draws one game pixel as about 2.7 CSS pixels at 1280x720). */
const HALF = 72;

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
        encodeSave(pilot(m.rock), 1000, Date.UTC(2026, 11, 10), content),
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
        for (const k of held.splice(0)) if (!step.keys.includes(k)) await page.keyboard.up(k);
        for (const k of step.keys) {
          await page.keyboard.down(k);
          held.push(k);
        }
        if (step.mine) await page.locator('#btn-action').click();
        await page.waitForTimeout(step.ms);
      }
      // The burst: crops around the ship as the camera has it, 60 ms apart.
      const crops: Raster[] = [];
      const lines: string[] = [];
      for (let i = 0; i < BURST; i++) {
        const p = await probe(page);
        const life = await lifeProbe(page);
        const c = await page.evaluate((s) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(s.x, s.y), p.ship);
        const clip = { x: Math.round(c.x - HALF), y: Math.round(c.y - HALF), width: HALF * 2, height: HALF * 2 };
        if (i === 0) writeFileSync(join(OUT, `ingame-${m.name}.png`), await page.screenshot());
        crops.push(Raster.fromPng(await page.screenshot({ clip })));
        lines.push(`  ${i}: tick ${p.tick}, speed ${Math.hypot(p.ship.vx, p.ship.vy).toFixed(1)}, mining ${p.mining.active}, life ${life === null ? 'none' : `mode ${life.mode ?? '-'}, puffs ${life.puffs}, pose ${life.pose}`}`);
        await page.waitForTimeout(BURST_GAP_MS);
      }
      for (const k of held) await page.keyboard.up(k);
      const strip = new Raster(crops.length * (HALF * 2 + 2) - 2, HALF * 2);
      crops.forEach((r, i) => strip.blit(r, i * (HALF * 2 + 2), 0));
      writeFileSync(join(OUT, `ingame-${m.name}-1x.png`), strip.toPng());
      writeFileSync(join(OUT, `ingame-${m.name}-3x.png`), crops[0]!.scaled(3).toPng());
      log.push(`${m.name}:`, ...lines);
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
