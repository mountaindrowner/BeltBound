/**
 * node tools/qa/m7-roster-vow-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * The Vow in the running game (M7-ROSTER-02-VOW), focused (not `npm run qa:capture`): prepared saves in the production
 * build in headless Chromium at a PC window (1280x720, one device pixel per CSS pixel), the Vow in open Shale space
 * with a mining laser on its trident and an autocannon on its main mount, no spawns. Moments, each a burst of crops of
 * the ship 60 ms of game time apart (the page's clock is stopped and moved on by the script), as a strip at the
 * screen's own size and the first crop at 3x, plus a full still:
 * - fly: W held on a run north (both pods back a notch, plumes straight);
 * - turn-right and turn-left: a run north, then D (or A) held (the ship turns a quarter to face east, or west, in about
 *   three seconds): the engine arms swing to the outside of the turn a notch at a time, then back as it lines up;
 * - brake: a run north, then Space held: both arms ratchet forward;
 * - mining: a rock set just ahead and targeted in the save, MINE clicked: the tines open and close on it;
 * - fight-right and fight-left: a Red Wake skirmisher ahead to the right (or left), selected and disabled, the guns
 *   firing: the trident lifts and points at it.
 * Each crop logs the ship (heading, speed), the life probe (`beltbornLife`: mode, live puffs, pose key) and console
 * errors. Read-only: the saves are built through the game's own pure functions and put in its IndexedDB; the page is
 * only watched through ?e2e=1 (W, A, D, Space and the MINE button are the only inputs). QA_PORT picks the preview port
 * (4197). Browser emulation is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Page } from 'playwright';
import { Raster } from '../art/lib/raster.ts';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-roster-vow'));
const PORT = Number(process.env['QA_PORT'] ?? 4197);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
const VOW = 'hull.klykk.vow';
const SKIRMISHER = 'enemy.red-wake.skirmisher';

/** A pilot past onboarding in open Shale space, heading north, flying the fitted Vow, no spawns (no rocks unless asked). */
function pilot(rocks = false): GameState {
  const r = applyCommand(content, createNewGame(content), { type: 'SkipTutorial', id: 'qa.m7-roster-vow.0' });
  if (!r.ok) throw new Error(`SkipTutorial failed: ${r.code}`);
  let s: GameState = { ...r.value.state, flags: { ...r.value.state.flags, 'deed.first-claim': true, 'unlock.cinder': true } };
  s = enterSector(content, s, 'sector.anchor.shale-belt', -1500, 1350, 0, []);
  const modules = { 'module-instance.900': 'module.mining.laser-mk1', 'module-instance.901': 'module.weapon.autocannon-mk1' };
  const fit = { 'mining-1': 'module-instance.900', 'weapon-2': 'module-instance.901' };
  s = { ...s, asteroids: rocks ? s.asteroids : [], target: null, hullId: VOW, modules, fit, fitVersion: s.fitVersion + 1, encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(content, s);
  return { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
}

/** The pilot with one rock just ahead, targeted. */
function miner(): GameState {
  const s = pilot(true);
  const first = s.asteroids.find((a) => a.kind !== 'small' && a.loose === undefined);
  if (!first) throw new Error('no rock in the Shale belt to mine');
  const near = { ...first, x: s.ship.x, y: s.ship.y - (first.radius + 44) };
  return { ...s, asteroids: [near], target: near.id };
}

/** The pilot with a skirmisher `dx`,`dy` from the ship (north is -y), selected, disabled for the capture, guns firing. */
function fighter(dx: number, dy: number): GameState {
  const s = pilot();
  const d = content.enemies.get(SKIRMISHER)!;
  const enemy: EnemyState = { id: 'enemy.instance.70', def: SKIRMISHER, x: s.ship.x + dx, y: s.ship.y + dy, heading: Math.atan2(-dx, dy), hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: 'approach', cycle: 0, disable: 0, disabledUntilTick: s.tick + 30 * 60, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
  return { ...s, target: enemy.id, combat: { ...s.combat, firing: true }, encounter: { ...s.encounter, enemy, wing: [], nextEnemy: 71 } };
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
  readonly hullId: string;
  readonly target: string | null;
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

/** Moments: the save, then steps of keys held (or MINE clicked) before the burst, which runs while the last keys stay held. */
const MOMENTS: readonly { name: string; state: () => GameState; steps: readonly { keys: readonly string[]; ms: number; mine?: boolean }[] }[] = [
  { name: 'fly', state: () => pilot(), steps: [{ keys: ['KeyW'], ms: 1500 }] },
  { name: 'turn-right', state: () => pilot(), steps: [{ keys: ['KeyW'], ms: 1200 }, { keys: ['KeyD'], ms: 150 }] },
  { name: 'turn-left', state: () => pilot(), steps: [{ keys: ['KeyW'], ms: 1200 }, { keys: ['KeyA'], ms: 150 }] },
  { name: 'brake', state: () => pilot(), steps: [{ keys: ['KeyW'], ms: 1800 }, { keys: ['Space'], ms: 120 }] },
  { name: 'mining', state: miner, steps: [{ keys: [], ms: 1200, mine: true }] },
  { name: 'fight-right', state: () => fighter(220, -180), steps: [{ keys: [], ms: 1500 }] },
  { name: 'fight-left', state: () => fighter(-220, -180), steps: [{ keys: [], ms: 1500 }] },
];
const BURST = 12;
const BURST_GAP_MS = 60;
/** Half the crop, in CSS pixels (the canvas draws one game pixel as about 2.7 CSS pixels at 1280x720; the Vow is 78 px long). */
const HALF = 120;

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
      await first.waitForSelector('body[data-ready="true"]', { timeout: 30_000 });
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
        encodeSave(m.state(), 1000, Date.UTC(2026, 11, 11), content),
      );
      await first.close();
      const page = await context.newPage();
      page.on('pageerror', (e) => errors.push(`${m.name}: ${e.message}`));
      page.on('console', (c) => {
        if (c.type() === 'error') errors.push(`${m.name}: ${c.text()}`);
      });
      await page.clock.install();
      await page.goto(`${BASE}?e2e=1`);
      await page.waitForSelector('body[data-ready="true"]', { timeout: 30_000 });
      // The page's clock stops two seconds on (Playwright's fake clock; the scene settles meanwhile) and only the
      // script moves it on after, so the steps and the burst are exact game time however slow a screenshot is (as
      // tools/qa/m7-sigils-capture.ts does).
      await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 2000);
      const held: string[] = [];
      for (const step of m.steps) {
        for (const k of held.splice(0)) if (!step.keys.includes(k)) await page.keyboard.up(k);
        for (const k of step.keys) {
          await page.keyboard.down(k);
          held.push(k);
        }
        if (step.mine) await page.locator('#btn-action').dispatchEvent('click');
        await page.clock.runFor(step.ms);
      }
      // The burst: crops around the ship as the camera has it, 60 ms apart.
      const crops: Raster[] = [];
      const lines: string[] = [];
      for (let i = 0; i < BURST; i++) {
        const p = await probe(page);
        const life = await lifeProbe(page);
        const c = await page.evaluate((s) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(s.x, s.y), p.ship);
        const clip = { x: Math.round(c.x - HALF), y: Math.round(c.y - HALF), width: HALF * 2, height: HALF * 2 };
        crops.push(Raster.fromPng(await page.screenshot({ clip })));
        // The full still after the first crop, so the burst starts at once.
        if (i === 0) writeFileSync(join(OUT, `ingame-${m.name}.png`), await page.screenshot());
        lines.push(`  ${i}: tick ${p.tick}, ${p.hullId}, heading ${p.ship.heading.toFixed(2)}, speed ${Math.hypot(p.ship.vx, p.ship.vy).toFixed(1)}, target ${p.target ?? '-'}, mining ${p.mining.active}, life ${life === null ? 'none' : `mode ${life.mode ?? '-'}, puffs ${life.puffs}, pose ${life.pose}`}`);
        await page.clock.runFor(BURST_GAP_MS);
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
