/**
 * node tools/qa/magitech-r2-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * Magitech retrofit R2 evidence (the hull layer, docs/design/magitech/r2/README.md), focused (not `npm run
 * qa:capture`): a few ships in flight in the production build, headless Chromium at a landscape phone (844x390, touch,
 * 2 device pixels per CSS pixel) and a PC window (1280x720). Per scenario a full still and a nearest-pixel zoom on the
 * ship, to docs/testing/evidence/magitech-r2/ (or `out-dir`):
 * - kestrel: our Kestrel cruising (Union: violet canopy, the big ward stone on the rear deck, tool-fork crystals);
 * - jackal: a Red Wake skirmisher (Ragline Jackal: red glass, cracked red stones), selected, off the beam;
 * - gnat: a scavenger Gnat (chipped green stones);
 * - tern: a Helix patrol corvette (violet slit, hex stones, no prism glint).
 * Read-only: the saves are built through the same pure functions the game uses and put in the game's IndexedDB; the
 * page is only watched (?e2e=1 probes). QA_PORT picks the preview port (4194). Browser emulation is not device
 * verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { Raster } from '../art/lib/raster.ts';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { enemyRhythm } from '../../src/domain/encounters.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/magitech-r2'));
const PORT = Number(process.env['QA_PORT'] ?? 4194);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
const SHALE = 'sector.anchor.shale-belt';
const KESTREL = 'hull.union.kestrel';
const AC = 'module.weapon.autocannon-mk1';

if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
let cmdId = 0;

type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;

function must(s: GameState, body: Body): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.magitech-r2.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${body.type}: ${r.code}`);
  return r.value.state;
}

/** A pilot past onboarding in the Shale Belt, facing north, flying the Kestrel with an autocannon; no spawns. */
function pilot(): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  s = { ...s, flags: { ...s.flags, 'deed.first-claim': true, 'unlock.cinder': true } };
  s = enterSector(content, s, SHALE, -1500, 1350, 0, []);
  s = { ...s, hullId: KESTREL, modules: { ...s.modules, 'module-instance.900': AC }, fit: { 'weapon-1': 'module-instance.900' }, fitVersion: s.fitVersion + 1, target: null, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(content, s);
  return { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false }, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
}

/** A hostile `def` `dx`,`dy` from the ship (north is -y), facing it, between its shots, selected; our guns off. */
function hostile(def: string, dx: number, dy: number): GameState {
  const s = pilot();
  const d = content.enemies.get(def)!;
  const base: EnemyState = { id: 'enemy.instance.70', def: d.id, x: s.ship.x + dx, y: s.ship.y + dy, heading: Math.atan2(-dx, dy), hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
  const r = enemyRhythm(d, base);
  const enemy = { ...base, cycle: r.charge + r.fire };
  return { ...s, target: enemy.id, encounter: { ...s.encounter, enemy, wing: [], nextEnemy: 71 } };
}

interface Scenario {
  readonly name: string;
  readonly state: () => GameState;
  readonly focus: 'ship' | 'enemy';
  readonly half: number;
}
const SCENARIOS: readonly Scenario[] = [
  { name: 'kestrel', state: pilot, focus: 'ship', half: 40 },
  { name: 'jackal', state: () => hostile('enemy.red-wake.skirmisher', 130, -50), focus: 'enemy', half: 48 },
  { name: 'gnat', state: () => hostile('enemy.scavenger.gnat', 110, -50), focus: 'enemy', half: 36 },
  { name: 'tern', state: () => hostile('enemy.helix.patrol-corvette', 140, -60), focus: 'enemy', half: 48 },
];

const VIEWS = [
  { name: 'phone', viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  { name: 'pc', viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, hasTouch: false, isMobile: false },
] as const;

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

async function injectSave(page: Page, text: string): Promise<void> {
  await page.evaluate(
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
    text,
  );
}

async function openWith(context: BrowserContext, save: string, errors: string[]): Promise<Page> {
  const first = await context.newPage();
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
  await injectSave(first, save);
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

interface Pos {
  readonly x: number;
  readonly y: number;
}
interface Probe {
  readonly tick: number;
  readonly ship: Pos;
  readonly encounter: { readonly enemy: Pos | null };
}

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    for (const view of VIEWS) {
      const big = view.name === 'phone' ? 320 : 480;
      for (const sc of SCENARIOS) {
        const context = await browser.newContext({ viewport: view.viewport, deviceScaleFactor: view.deviceScaleFactor, hasTouch: view.hasTouch, isMobile: view.isMobile, reducedMotion: 'no-preference' });
        const page = await openWith(context, encodeSave(sc.state(), 1000, Date.now()), errors);
        await page.waitForTimeout(900);
        const p = await page.evaluate(() => (window as unknown as { beltbornState: () => Probe }).beltbornState());
        const prefix = `${view.name}-${sc.name}`;
        writeFileSync(join(OUT, `${prefix}.png`), await page.screenshot());
        const at = sc.focus === 'enemy' ? (p.encounter.enemy ?? p.ship) : p.ship;
        const c = await page.evaluate((s) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => Pos }).beltbornWorldToScreen(s.x, s.y), at);
        const vp = page.viewportSize()!;
        const half = sc.half;
        const zoom = { x: Math.max(0, Math.min(vp.width - 2 * half, Math.round(c.x - half))), y: Math.max(0, Math.min(vp.height - 2 * half, Math.round(c.y - half))), width: 2 * half, height: 2 * half };
        writeFileSync(join(OUT, `${prefix}-zoom.png`), Raster.fromPng(await page.screenshot({ clip: zoom })).scaled(Math.max(1, Math.round(big / (2 * half * view.deviceScaleFactor)))).toPng());
        log.push(`${prefix}: tick ${p.tick}, ${sc.focus} at ${Math.round(at.x)},${Math.round(at.y)} (screen ${Math.round(c.x)},${Math.round(c.y)})${p.encounter.enemy === null ? '' : ', hostile present'}`);
        await context.close();
      }
    }
    await browser.close();
  } finally {
    server.kill();
  }
  log.push(errors.length === 0 ? 'console errors: none' : `console errors: ${errors.join(' | ')}`);
  writeFileSync(join(OUT, 'capture-log.txt'), log.join('\n') + '\n');
  console.log(log.join('\n'));
}

await main();
