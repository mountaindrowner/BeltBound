/**
 * node tools/qa/m7-roster-bell-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * The Bell in the running game (M7-ROSTER-02-BELL), focused (not `npm run qa:capture`; adapted from
 * tools/qa/m7-ship-life-v2-capture.ts and tools/qa/m7-alien-01-capture.ts): prepared saves in the production build in
 * headless Chromium at a PC window (1280x720, one device pixel per CSS pixel), flying the Bell (autocannon on the main
 * mount, two mining lasers). Moments, each a burst of crops round the ship 50 ms apart (a strip at the screen's own
 * size, the first crop at 3x) plus a full still:
 * - mining: Shale space, a rock just ahead and targeted, MINE clicked: the tines spread and shiver, the ring steps round;
 * - scanning: Shale space, a rock 600 off, a deep scan of it already running in the save: the slower beat, and the
 *   DEEP SCAN progress (half the usual time: the Bell's own rule);
 * - warp: in the ring of the Cinder Lane gate with a fuel cell, the gate targeted, JUMP clicked: the ship should come out
 *   of the lane in Cinder tucked for the jump and unfold (M7-SHIP-LIFE-V2 `startLifeMode('warp')`). Found on
 *   2026-12-11: it does not, on any ship (the trace shows the rest pose from the first frame); see the evidence README;
 * - bell: Glass Shoal, 110 north of the Tuning Fork bell, facing it, selected, STRIKE clicked: the domain's
 *   `BellStruck` and the tines shiver once in answer.
 * From the click on, the page also records the life probe every animation frame for 1.5 s (`trace`, logged as each
 * change of pose with its game tick), so a move quicker than the crops (the bell's 0.4 s shiver) is on record whole.
 * Each crop logs the life probe (`beltbornLife`: mode, live puffs, pose key), the scan's progress and console errors.
 * Read-only: the saves are built through the game's own pure functions and put in its IndexedDB; the page is only
 * watched through ?e2e=1. QA_PORT picks the preview port (4199). Browser emulation is not device verification
 * (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Page } from 'playwright';
import { Raster } from '../art/lib/raster.ts';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { bellsIn } from '../../src/domain/chord.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { shoalPilot } from '../balance/chord.ts';
import { pilot as fitPilot, type Loadout } from '../balance/ttk.ts';
import { enterSector } from '../../src/domain/world.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-roster-bell'));
const PORT = Number(process.env['QA_PORT'] ?? 4199);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
const SHALE = 'sector.anchor.shale-belt';
const SHOAL = 'sector.drift.glass-shoal';
const BELL: Loadout = { id: 'Bell AC + 2 mk2', chapter: 3, hull: 'hull.quor.bell', fit: { 'main-1': 'module.weapon.autocannon-mk1', 'mining-1': 'module.mining.laser-mk2', 'mining-2': 'module.mining.laser-mk2' } };

/** The Bell past onboarding, lessons learned, no spawns, in `sector` at (x, y) heading `heading`. */
function bellAt(sector: string, x: number, y: number, heading: number): GameState {
  const p = sector === SHOAL ? shoalPilot(content, BELL, x, y, 30 * 600) : fitPilot(content, BELL);
  if (p === null) throw new Error('the Bell fit is over its power budget');
  // The TTK pilot is in Shale space already (entering the sector it is in changes nothing): put the ship where wanted.
  const s = sector === SHOAL || sector === p.sectorId ? p : enterSector(content, p, sector, x, y, heading, []);
  return { ...s, ship: { ...s.ship, x, y, vx: 0, vy: 0, heading }, encounter: { ...s.encounter, nextSpawnTick: null }, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
}

/** Shale space with one big rock `gap` past the nose (north), targeted. */
function withRock(gap: number): GameState {
  const s = bellAt(SHALE, -1500, 1350, 0);
  // A rock of the belt as a new pilot finds it (the TTK pilot clears the field).
  const there = enterSector(content, createNewGame(content), SHALE, -1500, 1350, 0, []);
  const first = there.asteroids.find((a) => a.kind !== 'small' && a.loose === undefined);
  if (!first) throw new Error('no rock in the Shale belt');
  const rock = { ...first, x: s.ship.x, y: s.ship.y - (first.radius + gap) };
  return { ...s, asteroids: [rock], target: rock.id };
}

const mining = withRock(34);
const scanning = ((): GameState => {
  const s = withRock(600);
  return { ...s, scanner: { ...s.scanner, deep: { target: s.target!, ticks: 0 } } };
})();
const gate = content.sectors.get(SHALE)!.gates.find((g) => g.id === 'gate.shale.cinder-lane')!;
const warp: GameState = ((): GameState => {
  const s = bellAt(SHALE, gate.x, gate.y + 30, 0);
  return { ...s, target: gate.id, cargo: { ...s.cargo, 'resource.fuel-cell': 2 } };
})();
const fork = bellsIn(content.sectors.get(SHOAL)!)[0]!;
const bell: GameState = { ...bellAt(SHOAL, fork.x, fork.y - 110, Math.PI), target: fork.landmark.id };

interface Probe {
  readonly tick: number;
  readonly sectorId: string;
  readonly ship: { readonly x: number; readonly y: number; readonly vx: number; readonly vy: number };
  readonly mining: { readonly active: boolean };
  readonly scanner: { readonly deep: { readonly ticks: number } | null };
  readonly flags: Record<string, boolean>;
}
interface LifeProbe {
  readonly mode: string | null;
  readonly puffs: number;
  readonly pose: string;
}
const probe = (page: Page): Promise<Probe> => page.evaluate(() => (window as unknown as { beltbornState: () => Probe }).beltbornState());
const lifeProbe = (page: Page): Promise<LifeProbe | null> => page.evaluate(() => (window as unknown as { beltbornLife: () => LifeProbe | null }).beltbornLife());

const MOMENTS: readonly { name: string; state: GameState; settle: number; press?: string; after: number; burst: number }[] = [
  { name: 'mining', state: mining, settle: 1500, press: '#btn-action', after: 700, burst: 16 },
  { name: 'scanning', state: scanning, settle: 300, after: 150, burst: 14 },
  { name: 'warp', state: warp, settle: 1500, press: '#btn-action', after: 0, burst: 12 },
  { name: 'bell', state: bell, settle: 1500, press: '#btn-action', after: 0, burst: 12 },
];
const BURST_GAP_MS = 50;
/** Half the crop, in CSS pixels (the canvas draws one game pixel as about 2.7 CSS pixels at 1280x720). */
const HALF = 80;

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
        encodeSave(m.state, 1000, Date.UTC(2026, 11, 11), content),
      );
      await first.close();
      const page = await context.newPage();
      page.on('pageerror', (e) => errors.push(`${m.name}: ${e.message}`));
      page.on('console', (c) => {
        if (c.type() === 'error') errors.push(`${m.name}: ${c.text()}`);
      });
      await page.goto(`${BASE}?e2e=1`);
      await page.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
      await page.waitForTimeout(m.settle);
      const button = m.press ? ((await page.locator(m.press).textContent()) ?? '').replace(/\s+/g, ' ').trim() : '';
      // The pose every animation frame from here (render only, read only).
      await page.evaluate(() => {
        const w = window as unknown as { beltbornLife: () => { mode: string | null; pose: string } | null; beltbornState: () => { tick: number }; lifeTrace: string[] };
        w.lifeTrace = [];
        const until = performance.now() + 1500;
        const frame = (): void => {
          try {
            // A sector change restarts the scene: the probes may be missing for a frame or two.
            const life = w.beltbornLife();
            const line = `tick ${w.beltbornState().tick}: mode ${life?.mode ?? '-'}, pose ${life?.pose ?? 'none'}`;
            if (w.lifeTrace.at(-1)?.replace(/^tick \d+: /, '') !== line.replace(/^tick \d+: /, '')) w.lifeTrace.push(line);
          } catch (e) {
            w.lifeTrace.push(`probe failed: ${String(e)}`);
          }
          if (performance.now() < until) requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      });
      if (m.press) await page.locator(m.press).click();
      await page.waitForTimeout(m.after);
      const crops: Raster[] = [];
      const lines: string[] = [m.press ? `  clicked ${m.press} ("${button}")` : '  no click'];
      for (let i = 0; i < m.burst; i++) {
        const p = await probe(page);
        const life = await lifeProbe(page);
        const c = await page.evaluate((s) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(s.x, s.y), p.ship);
        const clip = { x: Math.round(c.x - HALF), y: Math.round(c.y - HALF), width: HALF * 2, height: HALF * 2 };
        if (i === 0 || i === Math.floor(m.burst / 2)) writeFileSync(join(OUT, `ingame-${m.name}${i === 0 ? '' : '-later'}.png`), await page.screenshot());
        crops.push(Raster.fromPng(await page.screenshot({ clip })));
        const struck = Object.keys(p.flags).filter((k) => k.startsWith('chord.struck.') && p.flags[k]).length;
        lines.push(`  ${i}: tick ${p.tick}, ${p.sectorId}, mining ${p.mining.active}, deep scan ${p.scanner.deep === null ? 'none' : `${p.scanner.deep.ticks} ticks`}, bells struck ${struck}, life ${life === null ? 'none' : `mode ${life.mode ?? '-'}, puffs ${life.puffs}, pose ${life.pose}`}`);
        await page.waitForTimeout(BURST_GAP_MS);
      }
      const strip = new Raster(crops.length * (HALF * 2 + 2) - 2, HALF * 2);
      crops.forEach((r, i) => strip.blit(r, i * (HALF * 2 + 2), 0));
      writeFileSync(join(OUT, `ingame-${m.name}-1x.png`), strip.toPng());
      writeFileSync(join(OUT, `ingame-${m.name}-3x.png`), crops[0]!.scaled(3).toPng());
      const trace = await page.evaluate(() => (window as unknown as { lifeTrace: string[] }).lifeTrace);
      log.push(`${m.name}:`, ...lines, '  trace (each change of pose, 1.5 s from the click):', ...trace.map((t) => `    ${t}`));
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
