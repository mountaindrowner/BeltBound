/**
 * node tools/qa/m7-phys-rocks-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * Rocks that crack and break (M7-PHYS-01-ROCKS) in the running game: not `npm run qa:capture` (adapted from
 * tools/qa/m7-roster-bell-capture.ts). Prepared saves in the production build in headless Chromium at 480x270 (the
 * game's own logical size, so one game pixel is one screen pixel: true 1x), flying the Bell with two mining lasers in
 * Shale space, a rock just north of the nose, targeted; MINE is clicked and the rock is watched from full to broken.
 * Moments, each in normal and Reduce motion (the stored setting, `beltborn.settings.reduce-motion`):
 * - meteoroid: a plain ferrite meteoroid (22 px), 12 units, from whole to gone;
 * - rock: a plain ferrite rock (38 px), 42 units, from whole to gone;
 * - rich: a rich ferrite rock (38 px, bright lode), 90 units with 22 left (it starts part-cracked; the lode must show
 *   through the cracks), to gone.
 * Every ~70 ms: a crop round the rock (64x64 at 1x), the rock's remaining units and the scene's rock counters
 * (`beltbornJuice().rocks`: crack steps, breaks, pieces now and peak, chips now). From those it writes, per moment:
 * `<moment>[-still]-strip-1x.png` and `-strip-3x.png` (one frame per crack stage, then every frame of the break),
 * `-all-1x.png` (every crop in order), a full still of the screen mid-way, and `log.txt`. Read-only: the saves are built
 * through the game's pure functions; the page is watched through ?e2e=1. QA_PORT picks the preview port (4201).
 * Browser emulation is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Page } from 'playwright';
import { Raster } from '../art/lib/raster.ts';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import type { AsteroidState, GameState } from '../../src/domain/state.ts';
import { crackStage } from '../../src/render/rock-break.ts';
import { pilot as fitPilot, type Loadout } from '../balance/ttk.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-phys-rocks'));
const PORT = Number(process.env['QA_PORT'] ?? 4201);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
const BELL: Loadout = { id: 'Bell AC + 2 mk2', chapter: 3, hull: 'hull.quor.bell', fit: { 'main-1': 'module.weapon.autocannon-mk1', 'mining-1': 'module.mining.laser-mk2', 'mining-2': 'module.mining.laser-mk2' } };

/** The Bell in Shale space, lessons learned, no spawns, an empty hold, with `rock` `gap` past the nose, targeted. */
function withRock(rock: Omit<AsteroidState, 'x' | 'y' | 'radius'> & { radius: number }, gap: number): GameState {
  const p = fitPilot(content, BELL);
  if (p === null) throw new Error('the Bell fit is over its power budget');
  const ship = { ...p.ship, vx: 0, vy: 0, heading: 0 };
  const placed: AsteroidState = { ...rock, x: Math.round(ship.x), y: Math.round(ship.y - (rock.radius + gap)) };
  return { ...p, ship, cargo: {}, asteroids: [placed], target: placed.id, encounter: { ...p.encounter, nextSpawnTick: null }, tutorial: { ...p.tutorial, lessons: content.lessons.map((l) => l.id) } };
}

const MOMENTS: readonly { name: string; state: GameState }[] = [
  { name: 'meteoroid', state: withRock({ id: 'asteroid.950', kind: 'small', radius: 11, resource: 'resource.ferrite-ore', initialYield: 12, remaining: 12 }, 44) },
  { name: 'rock', state: withRock({ id: 'asteroid.952', kind: 'medium', radius: 18, resource: 'resource.ferrite-ore', initialYield: 42, remaining: 42 }, 44) },
  { name: 'rich', state: withRock({ id: 'asteroid.951', kind: 'medium', radius: 18, resource: 'resource.ferrite-ore', initialYield: 90, remaining: 22 }, 44) },
];
const HALF = 32;
const GAP_MS = 70;
const MAX_MS = 40_000;

interface Probe {
  readonly tick: number;
  readonly asteroids: readonly AsteroidState[];
  readonly mining: { readonly active: boolean };
}
interface Rocks {
  readonly steps: number;
  readonly breaks: number;
  readonly piecesPeak: number;
  readonly lastPieces: number;
  readonly cracked: number;
  readonly breaksNow: number;
  readonly piecesNow: number;
  readonly chipsNow: number;
}
const probe = (page: Page): Promise<Probe> => page.evaluate(() => (window as unknown as { beltbornState: () => Probe }).beltbornState());
const rocks = (page: Page): Promise<Rocks> => page.evaluate(() => (window as unknown as { beltbornJuice: () => { rocks: Rocks } }).beltbornJuice().rocks);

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

function strip(frames: readonly Raster[]): Raster {
  const w = HALF * 2;
  const out = new Raster(Math.max(1, frames.length) * (w + 2) - 2, w);
  out.fill([255, 255, 255, 255]);
  frames.forEach((r, i) => out.blit(r, i * (w + 2), 0));
  return out;
}

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    for (const m of MOMENTS) {
      for (const still of [false, true]) {
        const name = `${m.name}${still ? '-still' : ''}`;
        const context = await browser.newContext({ viewport: { width: 480, height: 270 }, deviceScaleFactor: 1 });
        const first = await context.newPage();
        await first.goto(`${BASE}?e2e=1`);
        await first.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
        await first.evaluate(
          ({ value, still }) =>
            new Promise<void>((done, fail) => {
              localStorage.setItem('beltborn.settings.reduce-motion', still ? '1' : '0');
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
          { value: encodeSave(m.state, 1000, Date.UTC(2026, 11, 12), content), still },
        );
        await first.close();
        const page = await context.newPage();
        page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
        page.on('console', (c) => {
          if (c.type() === 'error') errors.push(`${name}: ${c.text()}`);
        });
        await page.goto(`${BASE}?e2e=1`);
        await page.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
        await page.waitForTimeout(4500);
        const rock = m.state.asteroids[0]!;
        const at = await page.evaluate((r) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(r.x, r.y), rock);
        const clip = { x: Math.round(at.x - HALF), y: Math.round(at.y - HALF), width: HALF * 2, height: HALF * 2 };
        const button = ((await page.locator('#btn-action').textContent()) ?? '').replace(/\s+/g, ' ').trim();
        const frames: { raster: Raster; ms: number; left: number; stage: number; r: Rocks }[] = [];
        frames.push({ raster: Raster.fromPng(await page.screenshot({ clip })), ms: 0, left: rock.remaining, stage: crackStage(rock.remaining, rock.initialYield, rock.kind), r: await rocks(page) });
        await page.locator('#btn-action').click();
        const t0 = Date.now();
        let goneAt: number | null = null;
        let stillShot = false;
        while (Date.now() - t0 < MAX_MS) {
          const p = await probe(page);
          const r = await rocks(page);
          const left = p.asteroids.find((a) => a.id === rock.id)?.remaining ?? 0;
          const ms = Date.now() - t0;
          frames.push({ raster: Raster.fromPng(await page.screenshot({ clip })), ms, left, stage: crackStage(left, rock.initialYield, rock.kind), r });
          if (!stillShot && left <= rock.remaining / 2) {
            writeFileSync(join(OUT, `${name}-screen.png`), await page.screenshot());
            stillShot = true;
          }
          if (left <= 0 && goneAt === null) goneAt = ms;
          if (goneAt !== null && ms - goneAt > 1400) break;
          await page.waitForTimeout(GAP_MS);
        }
        // The strip: the first frame of each stage while it cracks, then every frame from the break on (until empty).
        const chosen: typeof frames = [];
        let lastStage = -1;
        for (const f of frames) {
          if (f.left > 0 && f.stage !== lastStage) {
            chosen.push(f);
            lastStage = f.stage;
          }
        }
        // The last frame before the break (fully cracked), then the break as it plays.
        const lastWhole = [...frames].reverse().find((f) => f.left > 0);
        if (lastWhole && !chosen.includes(lastWhole)) chosen.push(lastWhole);
        for (const f of frames) if (f.left <= 0 && (f.r.breaksNow > 0 || chosen.filter((c) => c.left <= 0).length === 0)) chosen.push(f);
        const end = frames.find((f) => f.left <= 0 && f.r.breaksNow === 0 && f.r.breaks > 0);
        if (end && !chosen.includes(end)) chosen.push(end);
        writeFileSync(join(OUT, `${name}-strip-1x.png`), strip(chosen.map((f) => f.raster)).toPng());
        writeFileSync(join(OUT, `${name}-strip-3x.png`), strip(chosen.map((f) => f.raster)).scaled(3).toPng());
        writeFileSync(join(OUT, `${name}-all-1x.png`), strip(frames.map((f) => f.raster)).toPng());
        log.push(`${name}: clicked #btn-action ("${button}"), ${frames.length} crops ${GAP_MS} ms apart, rock gone at ${goneAt ?? 'never'} ms`);
        log.push(`  strip frames: ${chosen.map((f) => `${f.ms}ms left ${f.left} stage ${f.stage}${f.r.breaksNow > 0 ? ` breaking (pieces ${f.r.piecesNow})` : ''}`).join(' | ')}`);
        const last = frames.at(-1)!.r;
        log.push(`  counters at the end: crack steps ${last.steps}, breaks ${last.breaks}, pieces in the break ${last.lastPieces}, pieces peak ${last.piecesPeak}, chips seen ${Math.max(...frames.map((f) => f.r.chipsNow))} at most at once`);
        await context.close();
      }
    }
    await browser.close();
  } finally {
    server.kill();
  }
  log.push(errors.length === 0 ? 'console errors: none' : `console errors: ${errors.join(' | ')}`);
  writeFileSync(join(OUT, 'log.txt'), log.join('\n') + '\n');
  console.log(log.join('\n'));
}

await main();
