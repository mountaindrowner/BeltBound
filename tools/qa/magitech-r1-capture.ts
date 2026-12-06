/**
 * node tools/qa/magitech-r1-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * Magitech retrofit R1 evidence (docs/adr/0003-magitech-direction.md), focused (not `npm run qa:capture`): prepared
 * saves loaded into the production build in headless Chromium at a landscape phone (844x390, touch, 2 device pixels
 * per CSS pixel) and a PC window (1280x720). Per scenario a full still and a nearest-pixel zoom of the effect, to
 * docs/testing/evidence/magitech-r1/ (or `out-dir`):
 * - thrust: the Kestrel thrusting north (W held): violet fire and the Union wake (triangles and diamonds); thrust-reduced:
 *   the same with Reduce motion (prefers-reduced-motion), fewer facets that do not turn;
 * - firing: the Kestrel's autocannon on a Red Wake skirmisher off the starboard bow: the conjured pyramid on the muzzle,
 *   violet-white tracers; the skirmisher's red fire, red bolts, broken red pyramid and its red wake;
 * - ward: the Kestrel's shield taking the skirmisher's fire, caught on the frame the shield drops (violet hex ward,
 *   prism glint); the firing and scavenger sets also catch the hostile mid-burst that way (its conjured pyramid);
 * - mining: the Kestrel cutting a rock ahead: violet beam, the split-circle sigil, motes;
 * - scavenger: a scavenger gnat attacking: green fire and wake, green bolts, broken green pyramid.
 * Read-only: the saves are built through the same pure functions the game uses and put in the game's IndexedDB; the
 * page is only watched (?e2e=1 probes) and W is held through the keyboard. QA_PORT picks the preview port (4191).
 * Browser emulation is not device verification (masterplan §16.1).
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
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/magitech-r1'));
const PORT = Number(process.env['QA_PORT'] ?? 4191);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
const SHALE = 'sector.anchor.shale-belt';
const KESTREL = 'hull.union.kestrel';
const AC = 'module.weapon.autocannon-mk1';
const LASER = 'module.mining.laser-mk1';

if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
let cmdId = 0;

/** A pilot past onboarding in open Shale space, heading north, flying `hull` with `fit` (slot -> module); no spawns. */
function pilot(hull: string, fit: Readonly<Record<string, string>>): GameState {
  const r = applyCommand(content, createNewGame(content), { type: 'SkipTutorial', id: `qa.magitech.${cmdId++}` });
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
  return { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false }, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
}

/** `s` cutting a medium rock whose face is `gap` units beyond the hull's collision radius, dead ahead, selected. */
function mining(s: GameState, gap: number): GameState {
  const rock = s.asteroids.find((a) => a.kind === 'medium' && a.loose === undefined) ?? s.asteroids[0]!;
  const ahead = content.hulls.get(s.hullId)!.collisionRadius + gap + rock.radius;
  const moved = { ...rock, x: s.ship.x + 6, y: s.ship.y - ahead };
  return { ...s, asteroids: [moved], target: moved.id, mining: { active: true, accumulator: 0 } };
}

/** A hostile `def` `dx`,`dy` from the ship (north is -y), facing it, between its shots; selected, guns on. */
function fighting(s: GameState, def: string, dx: number, dy: number): GameState {
  const d = content.enemies.get(def)!;
  const base: EnemyState = { id: 'enemy.instance.70', def: d.id, x: s.ship.x + dx, y: s.ship.y + dy, heading: Math.atan2(-dx, dy), hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
  const r = enemyRhythm(d, base);
  const enemy = { ...base, cycle: r.charge + r.fire };
  return { ...s, asteroids: [], target: enemy.id, combat: { ...s.combat, firing: true }, encounter: { ...s.encounter, enemy, wing: [], nextEnemy: 71 } };
}

type Focus = 'ship' | 'enemy' | 'ahead';
interface Shot {
  /** Ms after load; with `onHit`, the earliest moment, then the first frame after your shield next drops (a hostile is firing). */
  readonly at: number;
  readonly onHit?: boolean;
  /** Zoom box half-size (CSS px) and nearest-pixel scale; defaults 60 x2 (phone) and 48 x4 (PC). */
  readonly half?: number;
  /** What the zoom is centred on: the ship, the hostile, or the point `ahead` px in front of the ship (the cut). */
  readonly focus: Focus;
  /** How far ahead of the ship (px) an `ahead` focus sits (default 40: a rock's face; ~26: the Kestrel's muzzle). */
  readonly ahead?: number;
  readonly tag: string;
}
interface Scenario {
  readonly name: string;
  readonly state: GameState;
  readonly thrust: boolean;
  readonly reduced?: boolean;
  readonly shots: readonly Shot[];
}

const SCENARIOS: readonly Scenario[] = [
  { name: 'thrust', state: pilot(KESTREL, { 'weapon-1': AC }), thrust: true, shots: [{ at: 900, focus: 'ship', tag: 'wake' }, { at: 1600, focus: 'ship', tag: 'wake-late' }] },
  { name: 'thrust-reduced', state: pilot(KESTREL, { 'weapon-1': AC }), thrust: true, reduced: true, shots: [{ at: 1600, focus: 'ship', tag: 'wake' }] },
  { name: 'firing', state: fighting(pilot(KESTREL, { 'weapon-1': AC }), 'enemy.red-wake.skirmisher', 140, -60), thrust: false, shots: [{ at: 700, focus: 'ahead', ahead: 24, tag: 'conjure', half: 30 }, { at: 1150, focus: 'ahead', ahead: 24, tag: 'conjure-b', half: 30 }, { at: 1300, onHit: true, focus: 'enemy', tag: 'red-wake', half: 36 }] },
  { name: 'ward', state: fighting(pilot(KESTREL, { 'weapon-1': AC }), 'enemy.red-wake.skirmisher', 140, -40), thrust: false, shots: [{ at: 1300, onHit: true, focus: 'ship', tag: 'ward' }, { at: 2600, onHit: true, focus: 'ship', tag: 'ward-b' }] },
  { name: 'mining', state: mining(pilot(KESTREL, { 'mining-1': LASER, 'weapon-1': AC }), 30), thrust: false, shots: [{ at: 800, focus: 'ahead', tag: 'sigil', half: 36 }, { at: 1300, focus: 'ahead', tag: 'sigil-b', half: 36 }] },
  { name: 'scavenger', state: fighting(pilot(KESTREL, { 'weapon-1': AC }), 'enemy.scavenger.gnat', 140, -50), thrust: false, shots: [{ at: 900, focus: 'enemy', tag: 'green' }, { at: 1000, onHit: true, focus: 'enemy', tag: 'green-firing', half: 30 }] },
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

interface Probe {
  readonly tick: number;
  readonly ship: { readonly x: number; readonly y: number; readonly heading: number };
  readonly combat: { readonly shield: number; readonly hull: number };
  readonly encounter: { readonly enemy: { readonly x: number; readonly y: number; readonly hull: number; readonly shield: number } | null };
  readonly mining: { readonly active: boolean };
}

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    for (const view of VIEWS) {
      for (const sc of SCENARIOS) {
        const context = await browser.newContext({ viewport: view.viewport, deviceScaleFactor: view.deviceScaleFactor, hasTouch: view.hasTouch, isMobile: view.isMobile, reducedMotion: sc.reduced === true ? 'reduce' : 'no-preference' });
        const page = await openWith(context, encodeSave(sc.state, 1000, Date.now()), errors);
        if (sc.thrust) await page.keyboard.down('KeyW');
        const t0 = Date.now();
        for (const shot of sc.shots) {
          const wait = t0 + shot.at - Date.now();
          if (wait > 0) await page.waitForTimeout(wait);
          const probe = (): Promise<Probe> => page.evaluate(() => (window as unknown as { beltbornState: () => Probe }).beltbornState());
          let p = await probe();
          if (shot.onHit === true) {
            // The first frame after the shield next drops: a hostile bolt has just landed, so it is still firing.
            const before = p.combat.shield;
            for (let i = 0; i < 120 && p.combat.shield >= before; i++) {
              await page.waitForTimeout(25);
              p = await probe();
            }
          }
          const world = shot.focus === 'enemy' && p.encounter.enemy !== null ? p.encounter.enemy : shot.focus === 'ahead' ? { x: p.ship.x + Math.sin(p.ship.heading) * (shot.ahead ?? 40), y: p.ship.y - Math.cos(p.ship.heading) * (shot.ahead ?? 40) } : shot.focus === 'ship' && sc.thrust ? { x: p.ship.x - Math.sin(p.ship.heading) * 24, y: p.ship.y + Math.cos(p.ship.heading) * 24 } : p.ship;
          const c = await page.evaluate((s) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(s.x, s.y), world);
          const vp = page.viewportSize()!;
          // A 120-CSS-px box round the effect (phone) or 96 (PC, one device pixel per CSS pixel), scaled up nearest-pixel.
          const half = shot.half ?? (view.name === 'phone' ? 60 : 48);
          const zoom = { x: Math.max(0, Math.min(vp.width - 2 * half, Math.round(c.x - half))), y: Math.max(0, Math.min(vp.height - 2 * half, Math.round(c.y - half))), width: 2 * half, height: 2 * half };
          const prefix = `${view.name}-${sc.name}-${shot.tag}`;
          writeFileSync(join(OUT, `${prefix}.png`), await page.screenshot());
          writeFileSync(join(OUT, `${prefix}-zoom.png`), Raster.fromPng(await page.screenshot({ clip: zoom })).scaled(Math.round((view.name === 'phone' ? 240 : 384) / (2 * half))).toPng());
          const enemy = p.encounter.enemy;
          log.push(`${prefix} +${Date.now() - t0}ms: tick ${p.tick}, ship shield ${p.combat.shield} hull ${p.combat.hull}, mining ${p.mining.active}${enemy === null ? '' : `, hostile shield ${enemy.shield} hull ${enemy.hull}`}`);
        }
        if (sc.thrust) await page.keyboard.up('KeyW');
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
