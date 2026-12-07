/**
 * node tools/qa/magitech-ripple-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * Magitech R1b evidence (the rippling ward; docs/adr/0003-magitech-direction.md, art/style/depth-and-shapes.md §4),
 * focused (not `npm run qa:capture`): prepared saves loaded into the production build in headless Chromium at a
 * landscape phone (844x390, touch, 2 device pixels per CSS pixel) and a PC window (1280x720). Per scenario a full still
 * at the moment of the hit and nearest-pixel zooms of the ward taken as fast as the browser allows after it, each named
 * with its milliseconds after the hit was seen, to docs/testing/evidence/magitech-ripple/ (or `out-dir`):
 * - ward: a Red Wake skirmisher's bolt landing on our violet ward; one ripple travelling (three or four frames);
 * - multi: a skirmisher's burst (a bolt about every 100 ms; the scene starts a ripple at most every 180 ms), caught from
 *   its second bolt on, so ripples overlap;
 * - break: our ward nearly spent, the next hit breaks it: the bigger ripple, then the hexagon facets;
 * - red: our autocannon on the skirmisher's ward: the Red Wake ward rippling red, broken, no glint;
 * - reduced: Reduce motion (prefers-reduced-motion): a hit is one short flash ring that does not travel.
 * Read-only: the saves are built through the same pure functions the game uses and put in the game's IndexedDB; the
 * page is only watched (?e2e=1 probes). QA_PORT picks the preview port (4195). Browser emulation is not device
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
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/magitech-ripple'));
const PORT = Number(process.env['QA_PORT'] ?? 4195);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
const SHALE = 'sector.anchor.shale-belt';
const KESTREL = 'hull.union.kestrel';
const AC = 'module.weapon.autocannon-mk1';
const SKIRMISHER = 'enemy.red-wake.skirmisher';

if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
let cmdId = 0;

/** A pilot past onboarding in open Shale space, heading north, flying the Kestrel with an autocannon; no spawns. */
function pilot(): GameState {
  const r = applyCommand(content, createNewGame(content), { type: 'SkipTutorial', id: `qa.magitech-ripple.${cmdId++}` });
  if (!r.ok) throw new Error(`SkipTutorial failed: ${r.code}`);
  let s: GameState = { ...r.value.state, flags: { ...r.value.state.flags, 'deed.first-claim': true, 'unlock.cinder': true } };
  s = enterSector(content, s, SHALE, -1500, 1350, 0, []);
  s = { ...s, hullId: KESTREL, modules: { ...s.modules, 'module-instance.900': AC }, fit: { 'weapon-1': 'module-instance.900' }, fitVersion: s.fitVersion + 1, target: null, encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(content, s);
  return { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false }, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
}

/** A skirmisher `dx`,`dy` from the ship (north is -y), facing it, `lead` ticks from its next shot. */
function skirmisher(s: GameState, id: number, dx: number, dy: number, lead: number): EnemyState {
  const d = content.enemies.get(SKIRMISHER)!;
  const base: EnemyState = { id: `enemy.instance.${id}`, def: d.id, x: s.ship.x + dx, y: s.ship.y + dy, heading: Math.atan2(-dx, dy), hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS, provokedTick: s.tick };
  const r = enemyRhythm(d, base);
  return { ...base, cycle: Math.max(0, r.charge + r.fire - lead) };
}

/** A skirmisher at this offset attacking, selected; our guns on or off. */
function fight(s: GameState, [dx, dy]: readonly [number, number], guns: boolean): GameState {
  const enemy = skirmisher(s, 70, dx, dy, 0);
  return { ...s, asteroids: [], target: enemy.id, combat: { ...s.combat, firing: guns }, encounter: { ...s.encounter, enemy, wing: [], nextEnemy: 71 } };
}

/** `s` with the ward nearly spent: the next bolt breaks it. */
const spent = (s: GameState): GameState => ({ ...s, combat: { ...s.combat, shield: 600 } });

type Watch = 'ward' | 'break' | 'hostile';
interface Scenario {
  readonly name: string;
  readonly state: GameState;
  readonly reduced?: boolean;
  /** What to wait for: our ward dropping, our ward reaching zero, or the lead hostile's ward dropping. */
  readonly watch: Watch;
  /** Earliest wait (ms after load) and how many zoom frames to take after the hit; `again` waits for a second hit. */
  readonly at: number;
  readonly frames: number;
  readonly again?: boolean;
  /** Wait this long (ms) after the hit before the first zoom. */
  readonly delay?: number;
}

const SCENARIOS: readonly Scenario[] = [
  { name: 'ward', state: fight(pilot(), [140, -40], false), watch: 'ward', at: 1200, frames: 5, again: true },
  { name: 'multi', state: fight(pilot(), [-120, -60], false), watch: 'ward', at: 1200, frames: 6, delay: 150 },
  { name: 'break', state: spent(fight(pilot(), [140, -40], false)), watch: 'break', at: 900, frames: 8 },
  { name: 'red', state: fight(pilot(), [110, 90], true), watch: 'hostile', at: 900, frames: 5, again: true },
  { name: 'reduced', state: fight(pilot(), [140, -40], false), reduced: true, watch: 'ward', at: 1200, frames: 3, again: true },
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
  readonly ship: { readonly x: number; readonly y: number };
  readonly combat: { readonly shield: number; readonly hull: number };
  readonly encounter: { readonly enemy: { readonly x: number; readonly y: number; readonly shield: number } | null };
}

const probe = (page: Page): Promise<Probe> => page.evaluate(() => (window as unknown as { beltbornState: () => Probe }).beltbornState());

/** Poll until the watched ward drops (or reaches zero); returns the probe from the first frame after. */
async function waitForHit(page: Page, watch: Watch): Promise<Probe | null> {
  let p = await probe(page);
  const level = (q: Probe): number => (watch === 'hostile' ? (q.encounter.enemy?.shield ?? 0) : q.combat.shield);
  let before = level(p);
  for (let i = 0; i < 400; i++) {
    await page.waitForTimeout(10);
    p = await probe(page);
    const now = level(p);
    if (watch === 'break' ? before > 0 && now === 0 : now < before) return p;
    before = now;
  }
  return null;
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
        await page.waitForTimeout(sc.at);
        for (let pass = 0; pass < (sc.again === true ? 2 : 1); pass++) {
          const p = await waitForHit(page, sc.watch);
          const seen = Date.now();
          if (p === null) {
            log.push(`${view.name}-${sc.name}: no hit seen`);
            continue;
          }
          const world = sc.watch === 'hostile' && p.encounter.enemy !== null ? p.encounter.enemy : p.ship;
          const c = await page.evaluate((s) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(s.x, s.y), world);
          const vp = page.viewportSize()!;
          // A 100-CSS-px box round the ward (phone) or 160 (PC, where the game draws bigger), scaled up nearest-pixel.
          const half = view.name === 'phone' ? 50 : 80;
          const zoom = { x: Math.max(0, Math.min(vp.width - 2 * half, Math.round(c.x - half))), y: Math.max(0, Math.min(vp.height - 2 * half, Math.round(c.y - half))), width: 2 * half, height: 2 * half };
          const scale = 3;
          const prefix = `${view.name}-${sc.name}${pass === 0 ? '' : '-b'}`;
          // Zooms as fast as the browser gives them (each named with ms since the hit was seen); the full still after them
          // on the first pass and before them on the second (`-b`), so one still shows a ripple at full-screen scale.
          const full = pass === 1 ? await page.screenshot() : null;
          const fullMs = Date.now() - seen;
          const shots: { ms: number; png: Buffer }[] = [];
          if (sc.delay !== undefined) await page.waitForTimeout(sc.delay);
          for (let f = 0; f < sc.frames; f++) {
            const ms = Date.now() - seen;
            shots.push({ ms, png: await page.screenshot({ clip: zoom }) });
            await page.waitForTimeout(sc.watch === 'break' ? 45 : 30);
          }
          shots.forEach((s, f) => writeFileSync(join(OUT, `${prefix}-zoom-${f}-${String(s.ms).padStart(3, '0')}ms.png`), Raster.fromPng(s.png).scaled(scale).toPng()));
          writeFileSync(join(OUT, `${prefix}.png`), full ?? (await page.screenshot()));
          const enemy = p.encounter.enemy;
          log.push(`${prefix}: hit seen at tick ${p.tick}; full still ${full === null ? 'after the zooms' : `at ${fullMs} ms`}; zooms at ${shots.map((s) => `${s.ms}`).join(', ')} ms; ship shield ${p.combat.shield} hull ${p.combat.hull}${enemy === null ? '' : `, lead hostile shield ${enemy.shield}`}`);
          await page.waitForTimeout(300);
        }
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
