/**
 * node tools/qa/m7-ship-life-03-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * Ship life evidence in the running game for M7-SHIP-LIFE-03, focused (not `npm run qa:capture`): prepared saves in
 * the production build in headless Chromium at a PC window (1280x720, one device pixel per CSS pixel), in open Shale
 * space, no spawns. Moments, each a burst of crops of the ship 60 ms apart (a strip at the screen's own size, the
 * first crop at 3x) plus a full still:
 * - lock-gnat: the Gnat with a Red Wake skirmisher selected as the target, well ahead and disabled (so the fight does
 *   not move the ship): its armour plate hackles up (the target lock cue);
 * - lock-tern: the Tern, the same lock: its two gun heads converge;
 * - board-jackal: the Jackal with a boarding link running on a disabled skirmisher, shields down, alongside: the claw
 *   lunges and the jaws clamp (the boarding cue; the link holds for five seconds, longer than the burst);
 * - cruise-shade: the Shade on a long run north, W held: at cruise only the original nacelle folds in.
 * Each crop logs the life probe (`beltbornLife`: mode, live puffs, pose key), the selected target and whether a
 * boarding link is running, and console errors. Read-only: the saves are built through the game's own pure functions
 * and put in its IndexedDB; the page is only watched through ?e2e=1 (W is the only key pressed).
 * QA_PORT picks the preview port (4195). Browser emulation is not device verification (masterplan §16.1).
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
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-ship-life-03'));
const PORT = Number(process.env['QA_PORT'] ?? 4195);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
const SKIRMISHER = 'enemy.red-wake.skirmisher';
let cmdId = 0;

/** A pilot past onboarding in open Shale space, heading north, flying `hull` (no fit), no rocks and no spawns. */
function pilot(hull: string): GameState {
  const r = applyCommand(content, createNewGame(content), { type: 'SkipTutorial', id: `qa.m7-ship-life-03.${cmdId++}` });
  if (!r.ok) throw new Error(`SkipTutorial failed: ${r.code}`);
  let s: GameState = { ...r.value.state, flags: { ...r.value.state.flags, 'deed.first-claim': true, 'unlock.cinder': true } };
  s = enterSector(content, s, 'sector.anchor.shale-belt', -1500, 1350, 0, []);
  s = { ...s, asteroids: [], target: null, hullId: hull, fit: {}, fitVersion: s.fitVersion + 1, encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(content, s);
  return { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
}

/** A skirmisher `dx`,`dy` from the ship (north is -y), facing it, disabled for the whole capture (it neither moves nor fires). */
function raider(s: GameState, dx: number, dy: number, patch: Partial<EnemyState> = {}): EnemyState {
  const d = content.enemies.get(SKIRMISHER)!;
  return { id: 'enemy.instance.70', def: SKIRMISHER, x: s.ship.x + dx, y: s.ship.y + dy, heading: Math.atan2(-dx, dy), hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: 'approach', cycle: 0, disable: 0, disabledUntilTick: s.tick + 30 * 60, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS, ...patch };
}

/** `s` with `enemy` the lead hostile, selected as the target; with `board`, a boarding link running on it. */
function locked(s: GameState, enemy: EnemyState, board = false): GameState {
  return { ...s, target: enemy.id, boarding: board ? { enemy: enemy.id, ticks: 0 } : null, encounter: { ...s.encounter, enemy, wing: [], nextEnemy: 71 } };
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
  readonly boarding: unknown;
  readonly ship: { readonly x: number; readonly y: number; readonly heading: number; readonly vx: number; readonly vy: number };
}
interface LifeProbe {
  readonly mode: string | null;
  readonly puffs: number;
  readonly pose: string;
}
const probe = (page: Page): Promise<Probe> => page.evaluate(() => (window as unknown as { beltbornState: () => Probe }).beltbornState());
const lifeProbe = (page: Page): Promise<LifeProbe | null> => page.evaluate(() => (window as unknown as { beltbornLife: () => LifeProbe | null }).beltbornLife());

/** Moments: the save, then keys held for `ms` before the burst (which runs while they stay held). */
const MOMENTS: readonly { name: string; state: () => GameState; keys: readonly string[]; ms: number }[] = [
  { name: 'lock-gnat', state: () => { const s = pilot('hull.ragline.gnat'); return locked(s, raider(s, 0, -260)); }, keys: [], ms: 1200 },
  { name: 'lock-tern', state: () => { const s = pilot('hull.helix.tern'); return locked(s, raider(s, 0, -260)); }, keys: [], ms: 1200 },
  { name: 'board-jackal', state: () => { const s = pilot('hull.ragline.jackal'); return locked(s, raider(s, 0, -40, { shield: 0 }), true); }, keys: [], ms: 1200 },
  { name: 'cruise-shade', state: () => pilot('hull.ragline.shade'), keys: ['KeyW'], ms: 2600 },
];
const BURST = 10;
const BURST_GAP_MS = 60;
/** Half the crop, in CSS pixels (the canvas draws one game pixel as about 2.7 CSS pixels at 1280x720). */
const HALF = 80;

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
        encodeSave(m.state(), 1000, Date.UTC(2026, 11, 10), content),
      );
      await first.close();
      const page = await context.newPage();
      page.on('pageerror', (e) => errors.push(`${m.name}: ${e.message}`));
      page.on('console', (c) => {
        if (c.type() === 'error') errors.push(`${m.name}: ${c.text()}`);
      });
      await page.goto(`${BASE}?e2e=1`);
      await page.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
      for (const k of m.keys) await page.keyboard.down(k);
      await page.waitForTimeout(m.ms);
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
        lines.push(`  ${i}: tick ${p.tick}, ${p.hullId}, speed ${Math.hypot(p.ship.vx, p.ship.vy).toFixed(1)}, target ${p.target ?? '-'}, boarding ${p.boarding === null ? 'no' : 'yes'}, life ${life === null ? 'none' : `mode ${life.mode ?? '-'}, puffs ${life.puffs}, pose ${life.pose}`}`);
        await page.waitForTimeout(BURST_GAP_MS);
      }
      for (const k of m.keys) await page.keyboard.up(k);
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
