/**
 * node tools/qa/m7-roster-02-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * The Murmur in the running game for M7-ROSTER-02, focused (not `npm run qa:capture`): prepared saves in the production
 * build in headless Chromium at a PC window (1280x720, one device pixel per CSS pixel), in open Shale space, no rocks,
 * no spawns. Moments, each a burst of crops of the ship (a strip at the screen's own size, one crop at 3x) plus a full
 * still:
 * - scan: the SCAN button pressed: the horns rise and spread, then turn toward each other and back while the pulse runs;
 * - cruise: a long run north, W held: the horns fold flat along the hull;
 * - near-miss: a Red Wake skirmisher attacking from the starboard side; its misses flick the starboard horn flat (shots
 *   are rolled, so the log marks which crops show a flick; the 3x crop is the first one that does);
 * - parked: nothing pressed for eight seconds: the intake lids close and the horns lie down;
 * - hangar: docked at the Freeport with 20,000 Cr, the Hangar tab open on the Murmur's row (its name, price and
 *   description in the real box; it is sold there only).
 * Each crop logs the raider's offset from the ship, the life probe (`beltbornLife`: mode, live puffs, pose key: five
 * letters a part, dx dy lean sweep flare, P for 0, Q +1, R +2, O -1, N -2; parts in registry order core, rootL, rootR,
 * hornL, hornR, lid1L, lid1R, lid2L, lid2R, lid3L, lid3R) and console errors. Read-only: the saves are
 * built through the game's own pure functions and put in its IndexedDB; the page is only watched through ?e2e=1 (W and
 * the SCAN button are the only inputs). QA_PORT picks the preview port (4196). Browser emulation is not device
 * verification (masterplan §16.1).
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
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-roster-02'));
const PORT = Number(process.env['QA_PORT'] ?? 4196);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
const MURMUR = 'hull.morrow.murmur';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const FREEPORT = 'station.drift.freeport';
let cmdId = 0;

/** A pilot past onboarding in open Shale space, heading north, flying the Murmur (no fit), no rocks and no spawns. */
function pilot(): GameState {
  const r = applyCommand(content, createNewGame(content), { type: 'SkipTutorial', id: `qa.m7-roster-02.${cmdId++}` });
  if (!r.ok) throw new Error(`SkipTutorial failed: ${r.code}`);
  let s: GameState = { ...r.value.state, flags: { ...r.value.state.flags, 'deed.first-claim': true, 'unlock.cinder': true } };
  s = enterSector(content, s, 'sector.anchor.shale-belt', -1500, 1350, 0, []);
  s = { ...s, asteroids: [], target: null, hullId: MURMUR, fit: {}, fitVersion: s.fitVersion + 1, encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(content, s);
  return { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
}

/** The pilot (in the Murmur) with 20,000 Cr docked at the Freeport (chapter 3's neutral market, the Murmur's only hangar). */
function atFreeport(): GameState {
  const port = content.sectors.get('sector.drift.freeport')!.stations.find((x) => x.id === FREEPORT)!;
  const p = pilot();
  let s: GameState = { ...p, credits: 20_000, sectorId: 'sector.drift.freeport', asteroids: [], ship: { ...p.ship, x: port.x, y: port.y + port.dockRadius - 20, vx: 0, vy: 0, throttle: 0 } };
  for (const body of [{ type: 'Dock', station: FREEPORT }, { type: 'SkipDocking' }] as const) {
    const r = applyCommand(content, s, { ...body, id: `qa.m7-roster-02.${cmdId++}` });
    if (!r.ok) throw new Error(`${body.type} failed: ${r.code} ${r.detail}`);
    s = r.value.state;
  }
  return s;
}

/** A skirmisher `dx`,`dy` from the ship (north is -y), facing it, on the attack. */
function attacker(s: GameState, dx: number, dy: number): GameState {
  const d = content.enemies.get(SKIRMISHER)!;
  const enemy: EnemyState = { id: 'enemy.instance.70', def: SKIRMISHER, x: s.ship.x + dx, y: s.ship.y + dy, heading: Math.atan2(-dx, dy), hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
  return { ...s, encounter: { ...s.encounter, enemy, wing: [], nextEnemy: 71 } };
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
  readonly ship: { readonly x: number; readonly y: number; readonly heading: number; readonly vx: number; readonly vy: number };
  readonly combat: { readonly hull: number; readonly shield: number };
  readonly encounter: { readonly enemy: { readonly x: number; readonly y: number } | null };
}
interface LifeProbe {
  readonly mode: string | null;
  readonly puffs: number;
  readonly pose: string;
}
const probe = (page: Page): Promise<Probe> => page.evaluate(() => (window as unknown as { beltbornState: () => Probe }).beltbornState());
const lifeProbe = (page: Page): Promise<LifeProbe | null> => page.evaluate(() => (window as unknown as { beltbornLife: () => LifeProbe | null }).beltbornLife());

interface Moment {
  readonly name: string;
  readonly state: () => GameState;
  readonly keys: readonly string[];
  /** Wait before the burst (keys held). */
  readonly ms: number;
  /** Pressed once the wait is over, just before the burst. */
  readonly click?: string;
  readonly burst: number;
  readonly gapMs: number;
  /** The crop shown at 3x: the first whose pose this picks (given the pose at the burst's start), else the first. */
  readonly pick?: (pose: string, start: string) => boolean;
}

/** The near-miss pick needs only "differs from the fight pose the burst starts in", so it compares whole pose keys. */
const MOMENTS: readonly Moment[] = [
  { name: 'scan', state: pilot, keys: [], ms: 900, click: '#btn-scan', burst: 16, gapMs: 0 },
  { name: 'cruise', state: pilot, keys: ['KeyW'], ms: 2600, burst: 10, gapMs: 60 },
  { name: 'near-miss', state: () => attacker(pilot(), 190, -60), keys: [], ms: 600, burst: 60, gapMs: 70, pick: (pose, start) => pose !== start },
  { name: 'parked', state: pilot, keys: [], ms: 8000, burst: 10, gapMs: 60 },
];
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
        encodeSave(m.state(), 1000, Date.UTC(2026, 11, 11), content),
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
      if (m.click) await page.click(m.click);
      // The burst: crops around the ship as the camera has it.
      const crops: Raster[] = [];
      const lines: string[] = [];
      let picked = -1;
      let start = '';
      for (let i = 0; i < m.burst; i++) {
        const p = await probe(page);
        const life = await lifeProbe(page);
        const c = await page.evaluate((s) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(s.x, s.y), p.ship);
        const clip = { x: Math.round(c.x - HALF), y: Math.round(c.y - HALF), width: HALF * 2, height: HALF * 2 };
        if (i === 0) writeFileSync(join(OUT, `ingame-${m.name}.png`), await page.screenshot());
        crops.push(Raster.fromPng(await page.screenshot({ clip })));
        if (i === 0) start = life?.pose ?? '';
        const hit = m.pick !== undefined && life !== null && m.pick(life.pose, start);
        const foe = p.encounter.enemy;
        if (hit && picked < 0) picked = i;
        lines.push(`  ${i}: tick ${p.tick}, ${p.hullId}, speed ${Math.hypot(p.ship.vx, p.ship.vy).toFixed(1)}, hull ${Math.round(p.combat.hull / 1000)}, shield ${Math.round(p.combat.shield / 1000)}${foe ? `, raider at ${Math.round(foe.x - p.ship.x)},${Math.round(foe.y - p.ship.y)}` : ''}, life ${life === null ? 'none' : `mode ${life.mode ?? '-'}, puffs ${life.puffs}, pose ${life.pose}`}${hit ? '  <- moved' : ''}`);
        await page.waitForTimeout(m.gapMs);
      }
      for (const k of m.keys) await page.keyboard.up(k);
      // Strips of at most 12 crops a row.
      const per = 12;
      const rows = Math.ceil(crops.length / per);
      const strip = new Raster(Math.min(per, crops.length) * (HALF * 2 + 2) - 2, rows * (HALF * 2 + 2) - 2);
      crops.forEach((r, i) => strip.blit(r, (i % per) * (HALF * 2 + 2), Math.floor(i / per) * (HALF * 2 + 2)));
      writeFileSync(join(OUT, `ingame-${m.name}-1x.png`), strip.toPng());
      writeFileSync(join(OUT, `ingame-${m.name}-3x.png`), crops[Math.max(0, picked)]!.scaled(3).toPng());
      log.push(`${m.name}: (3x crop is ${Math.max(0, picked)})`, ...lines);
      await context.close();
    }
    // The hangar: the Murmur's row in the Freeport's Hangar tab.
    {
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
        encodeSave(atFreeport(), 1000, Date.UTC(2026, 11, 11), content),
      );
      await first.close();
      const page = await context.newPage();
      page.on('pageerror', (e) => errors.push(`hangar: ${e.message}`));
      page.on('console', (c) => {
        if (c.type() === 'error') errors.push(`hangar: ${c.text()}`);
      });
      await page.goto(`${BASE}?e2e=1`);
      await page.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
      await page.waitForSelector('#tab-hangar', { timeout: 20_000 });
      await page.locator('#tab-hangar').click();
      await page.locator('#panel [data-row="hull:hull.morrow.murmur"]').first().click();
      await page.waitForTimeout(400);
      writeFileSync(join(OUT, 'ingame-hangar.png'), await page.screenshot());
      const panel = (await page.locator('#panel').innerText()).replace(/\s+/g, ' ');
      log.push(`hangar: Murmur row ${panel.includes('Murmur') ? 'shown' : 'MISSING'}; description ${panel.includes('Morrow quiet-hull scout') ? 'shown' : 'MISSING'}; price ${panel.includes('10,500') ? '10,500 shown' : 'MISSING'}`);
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
