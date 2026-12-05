/**
 * node tools/qa/hardpoint-capture.ts [m6-hardpoints-01 | m6-hardpoints-04]   (requires a prior `npm run build`)
 *
 * M6-HARDPOINTS-01 evidence, focused (not `npm run qa:capture`): prepared saves loaded into the production build in
 * headless Chromium at a landscape phone (844x390, touch, 2 device pixels per CSS pixel). Each scenario gets full
 * stills and a close crop round the ship, to docs/testing/evidence/m6-hardpoints-01/capture/:
 * - mining-hammerhead / mining-titan: a hull with four mining lasers fitted cutting a rock ahead, one beam and head per
 *   fitted module, each from its own emitter;
 * - mining-hammerhead-two: the same hull with only two of its four lasers fitted (two heads, two beams);
 * - guns-jackal: the Jackal's two starboard guns (the owner's marks) firing at a raider off the starboard bow;
 * - guns-bastion-astern: the Bastion's turret (all round since M6-HARDPOINTS-01) and side guns firing at a raider astern.
 * `m6-hardpoints-04` (guns docked on the hull, to docs/testing/evidence/m6-hardpoints-04/capture/):
 * - kestrel-rest: the Kestrel's autocannon at rest, its base beside the starboard nub, the barrel forward;
 * - kestrel-aimed / kestrel-aimed-port: the same gun turned on its hinge toward a raider off the starboard bow and off
 *   the port bow, the base fixed;
 * - hostile-skirmisher: a raider flying the Jackal, its autocannon docked on the Jackal's starboard flank, aiming at you.
 * Read-only: the saves are built through the same pure functions the game uses and put in the game's IndexedDB; the
 * page is only watched (?e2e=1 probe). QA_PORT picks the preview port (4184). Browser emulation is not device
 * verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { Raster } from '../art/lib/raster.ts';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { enemyRhythm } from '../../src/domain/encounters.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const SET = process.argv[2] ?? 'm6-hardpoints-01';
if (SET !== 'm6-hardpoints-01' && SET !== 'm6-hardpoints-04') throw new Error(`unknown capture set ${SET}`);
const OUT = join(ROOT, `docs/testing/evidence/${SET}/capture`);
const PORT = Number(process.env['QA_PORT'] ?? 4184);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
const SHALE = 'sector.anchor.shale-belt';
const AC = 'module.weapon.autocannon-mk1';
const PL = 'module.weapon.pulse-laser-mk1';
const LASER = 'module.mining.laser-mk1';

if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
let cmdId = 0;

/** A pilot past onboarding in open Shale space, heading north, flying `hull` with `fit` (slot -> module); no spawns. */
function pilot(hull: string, fit: Readonly<Record<string, string>>): GameState {
  const r = applyCommand(content, createNewGame(content), { type: 'SkipTutorial', id: `qa.hardpoints.${cmdId++}` });
  if (!r.ok) throw new Error(`SkipTutorial failed: ${r.code}`);
  let s: GameState = { ...r.value.state, flags: { ...r.value.state.flags, 'deed.first-claim': true, 'unlock.cinder': true } };
  s = enterSector(content, s, SHALE, -1500, 1350, 0, []);
  const modules: Record<string, string> = {};
  const f: Record<string, string> = {};
  Object.entries(fit).forEach(([slot, m], i) => {
    modules[`module-instance.${900 + i}`] = m;
    f[slot] = `module-instance.${900 + i}`;
  });
  s = { ...s, hullId: hull, modules: { ...s.modules, ...modules }, fit: f, fitVersion: s.fitVersion + 1, target: null, encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(content, s);
  return { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false }, tutorial: { ...s.tutorial, lessons: [...s.tutorial.lessons, 'lesson.raider'] } };
}

/** `s` cutting a medium rock whose face is `gap` units beyond the hull's collision radius, dead ahead, selected. */
function mining(s: GameState, gap: number): GameState {
  const rock = s.asteroids.find((a) => a.kind === 'medium' && a.loose === undefined) ?? s.asteroids[0]!;
  const ahead = content.hulls.get(s.hullId)!.collisionRadius + gap + rock.radius;
  const moved = { ...rock, x: s.ship.x + 6, y: s.ship.y - ahead };
  return { ...s, asteroids: [moved], target: moved.id, mining: { active: true, accumulator: 0 } };
}

/** A skirmisher `dx`,`dy` from the ship (north is -y), facing it, between its shots; selected, guns on. */
function fighting(s: GameState, dx: number, dy: number): GameState {
  const d = content.enemies.get('enemy.red-wake.skirmisher')!;
  const base: EnemyState = { id: 'enemy.instance.70', def: d.id, x: s.ship.x + dx, y: s.ship.y + dy, heading: Math.atan2(-dx, dy), hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
  const r = enemyRhythm(d, base);
  const enemy = { ...base, cycle: r.charge + r.fire };
  return { ...s, asteroids: [], target: enemy.id, combat: { ...s.combat, firing: true }, encounter: { ...s.encounter, enemy, wing: [], nextEnemy: 71 } };
}

interface Scenario {
  readonly name: string;
  readonly state: GameState;
  /** Crop half-size round the ship, CSS px. */
  readonly box: number;
}

function scenarios(): Scenario[] {
  if (SET === 'm6-hardpoints-04') {
    const kestrel = 'hull.union.kestrel';
    return [
      { name: 'kestrel-rest', state: pilot(kestrel, { 'weapon-1': AC }), box: 70 },
      { name: 'kestrel-aimed', state: fighting(pilot(kestrel, { 'weapon-1': AC }), 90, -110), box: 70 },
      { name: 'kestrel-aimed-port', state: fighting(pilot(kestrel, { 'weapon-1': AC }), -110, -110), box: 70 },
      { name: 'hostile-skirmisher', state: fighting(pilot(kestrel, { 'weapon-1': AC }), 150, 10), box: 90 },
    ];
  }
  const hammer = 'hull.union.hammerhead';
  const titan = 'hull.union.titan';
  const four = { 'mining-1': LASER, 'mining-2': LASER, 'mining-3': LASER, 'mining-4': LASER };
  return [
    { name: 'mining-hammerhead', state: mining(pilot(hammer, four), 20), box: 120 },
    { name: 'mining-hammerhead-two', state: mining(pilot(hammer, { 'mining-1': LASER, 'mining-4': LASER }), 20), box: 120 },
    { name: 'mining-titan', state: mining(pilot(titan, four), 20), box: 150 },
    { name: 'guns-jackal', state: fighting(pilot('hull.ragline.jackal', { 'weapon-1': AC, 'weapon-2': PL }), 110, -90), box: 120 },
    { name: 'guns-bastion-astern', state: fighting(pilot('hull.helix.bastion', { 'weapon-1': AC, 'weapon-2': AC, 'weapon-3': AC, 'weapon-4': PL, 'weapon-5': PL }), 40, 150), box: 140 },
  ];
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

interface Probe {
  readonly tick: number;
  readonly ship: { readonly x: number; readonly y: number };
  readonly encounter: { readonly enemy: { readonly x: number; readonly y: number; readonly hull: number; readonly shield: number } | null };
  readonly mining: { readonly active: boolean };
  readonly cargo: Readonly<Record<string, number>>;
}

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    for (const sc of scenarios()) {
      const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
      const start = sc.state;
      const page = await openWith(context, encodeSave(start, 1000, Date.now()), errors);
      const t0 = Date.now();
      for (const at of [400, 1500]) {
        const wait = t0 + at - Date.now();
        if (wait > 0) await page.waitForTimeout(wait);
        const p = await page.evaluate(() => (window as unknown as { beltbornState: () => Probe }).beltbornState());
        const xy = await page.evaluate((s) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(s.x, s.y), p.ship);
        const vp = page.viewportSize()!;
        const w = Math.min(vp.width, sc.box * 2);
        const h = Math.min(vp.height, sc.box * 2);
        const clip = { x: Math.max(0, Math.min(vp.width - w, Math.round(xy.x - w / 2))), y: Math.max(0, Math.min(vp.height - h, Math.round(xy.y - h / 2))), width: w, height: h };
        writeFileSync(join(OUT, `phone-${sc.name}-${at}ms.png`), await page.screenshot());
        writeFileSync(join(OUT, `phone-${sc.name}-${at}ms-ship.png`), await page.screenshot({ clip }));
        if (SET === 'm6-hardpoints-04') {
          // A tight crop scaled 4x (nearest pixel) round the ship, or the raider, so the docked base and the hinge can be judged.
          const on = sc.name.startsWith('hostile') && p.encounter.enemy !== null ? p.encounter.enemy : p.ship;
          const c = await page.evaluate((s) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(s.x, s.y), on);
          const z = sc.name.startsWith('hostile') ? 50 : 34;
          const zoom = { x: Math.max(0, Math.round(c.x - z)), y: Math.max(0, Math.round(c.y - z)), width: 2 * z, height: 2 * z };
          writeFileSync(join(OUT, `phone-${sc.name}-${at}ms-zoom.png`), Raster.fromPng(await page.screenshot({ clip: zoom })).scaled(4).toPng());
        }
        const enemy = p.encounter.enemy;
        log.push(`${sc.name} +${at}ms: tick ${p.tick}, mining ${p.mining.active}, hold ${JSON.stringify(p.cargo)}${enemy === null ? '' : `, raider shield ${enemy.shield} hull ${enemy.hull} (started ${start.encounter.enemy!.shield} / ${start.encounter.enemy!.hull})`}`);
      }
      await context.close();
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
