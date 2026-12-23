/**
 * node tools/qa/m8-world-terminus-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * M8-WORLD-TERMINUS evidence, in the running game (not `npm run qa:capture`): the production build under `vite preview`
 * on a free port in headless Chromium, a dev save (unlock.terminus and unlock.heart-chamber set, every lesson learned)
 * put on the page's IndexedDB first. Two windows: a phone (844x390, touch, 2x pixels) and a PC (1280x720). In each:
 *   sector-*   the Broken Gate (Gatewatch; the ring and its masts; the Choir buoys and the first camp), the Archive (the
 *              stacks; a cache), the Heart Chamber (the core and the first console);
 *   port-*     Gatewatch: a Kestrel (S), a Mule (M), a Titan (H) and a Dominion (C) each docked by the autopilot from
 *              inside the dock reach, a shot in the lock and one docked;
 *   guardian-* the Heart Guardian posted at the core (its encounter as T6 will post it), in each phase: warden at full,
 *              ward below 650 (the ward and escorts), unbound below 300; with its vanes and the three emitters;
 *   portrait-* Archivist-7's compiled faces and speaking frames as the build ships them (read from dist), at 1x and 4x.
 * Logs each step, the sector, the docking berth and phases, the boss phase and console errors to `capture-log.txt`.
 * Read-only. QA_PORT overrides the free port; QA_ONLY (phone|pc) and QA_STEP (sectors|port|guardian|portrait) narrow the
 * run. Browser emulation is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import type { StationDef } from '../../src/domain/content-types.ts';
import { dockingPhase, hullReach, stationCircles } from '../../src/domain/docking.ts';
import { advancePhase, nextPhaseDue } from '../../src/domain/encounters.ts';
import { applyEffects } from '../../src/domain/missions.ts';
import { createNewGame, generateSectorRocks } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m8-world-terminus'));
if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const VITE = join(dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin/vite.js');
const content = bundledContent();
const STAMP = Date.UTC(2026, 11, 23);
const BROKEN = 'sector.terminus.broken-gate';
const ARCHIVE = 'sector.terminus.archive';
const HEART = 'sector.terminus.heart-chamber';
const GW = content.sectors.get(BROKEN)!.stations.find((s) => s.id === 'station.terminus.gatewatch')!;
const GUARDIAN = 'enemy.meridian.guardian';
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;

let n = 0;
function must(s: GameState, body: Record<string, unknown>): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.m8-terminus.${n++}` } as unknown as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}

/** The dev save: past the tutorial, every system open through Terminus and the Heart, in `sector` at (x, y), flying `hullId`. */
function devState(sector: string, hullId: string, x: number, y: number, heading = 0): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  const open = ['deed.first-claim', 'unlock.cinder', 'unlock.drift', 'unlock.kepler', 'unlock.pale', 'unlock.nacre', 'unlock.terminus', 'unlock.heart-chamber'];
  s = { ...s, flags: { ...s.flags, ...Object.fromEntries(open.map((f) => [f, true])) }, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
  s = enterSector(content, s, sector, x, y, heading, []);
  const hull = content.hulls.get(hullId)!;
  return { ...s, hullId, shipName: hull.name, fit: {}, fitVersion: s.fitVersion + 1, combat: { ...s.combat, hull: hull.base.hull * 1000, shield: hull.base.shield * 1000 }, encounter: { ...s.encounter, nextSpawnTick: null }, ship: { x, y, vx: 0, vy: 0, heading, throttle: 0, spin: 0 } };
}
const save = (s: GameState): string => encodeSave({ ...s, wallClockMs: STAMP }, 3, STAMP, content);

/** A point in Gatewatch's dock reach, clear of every hull circle by the ship's radius, nearest a bearing (screen degrees). */
function openPoint(st: StationDef, hullId: string, bearingDeg: number): { x: number; y: number } {
  const radius = content.hulls.get(hullId)!.collisionRadius;
  for (const d of [hullReach(st) + radius + 30, st.dockRadius - 60])
    for (let k = 0; k < 36; k++) {
      const a = ((bearingDeg + (k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * 5) * Math.PI) / 180;
      const p = { x: st.x + Math.cos(a) * d, y: st.y + Math.sin(a) * d };
      if (Math.hypot(p.x - st.x, p.y - st.y) > st.dockRadius - 4) continue;
      if (stationCircles(st).every((c) => Math.hypot(p.x - c.x, p.y - c.y) > c.radius + radius + 4)) return { x: Math.round(p.x), y: Math.round(p.y) };
    }
  throw new Error(`no open point for ${hullId}`);
}

async function freePort(): Promise<number> {
  const fixed = process.env['QA_PORT'];
  if (fixed !== undefined) {
    const p = Number(fixed);
    if (!Number.isInteger(p) || p < 1024 || p > 65535) throw new Error(`QA_PORT must be a port number, got ${fixed}`);
    return p;
  }
  return new Promise((done, fail) => {
    const srv = createServer();
    srv.once('error', fail);
    srv.listen(0, '127.0.0.1', () => {
      const a = srv.address();
      const p = typeof a === 'object' && a !== null ? a.port : 0;
      srv.close(() => done(p));
    });
  });
}

let BASE = '';
async function waitForServer(server: ReturnType<typeof spawn>): Promise<void> {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw new Error(`vite preview exited (code ${server.exitCode})`);
    try {
      if ((await fetch(BASE)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`vite preview did not start on ${BASE}`);
}

async function seed(context: BrowserContext, value: string): Promise<void> {
  const first = await context.newPage();
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  await first.evaluate(
    (v) =>
      new Promise<void>((done, fail) => {
        const req = indexedDB.open('beltborn', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('saves');
        req.onsuccess = () => {
          const tx = req.result.transaction('saves', 'readwrite');
          tx.objectStore('saves').put(v, 'save.slot-a');
          tx.oncomplete = () => {
            req.result.close();
            done();
          };
          tx.onerror = () => fail(tx.error);
        };
        req.onerror = () => fail(req.error);
      }),
    value,
  );
  await first.close();
}

interface Device {
  readonly name: 'phone' | 'pc';
  readonly width: number;
  readonly height: number;
  readonly touch: boolean;
}
const DEVICES: readonly Device[] = [
  { name: 'phone', width: 844, height: 390, touch: true },
  { name: 'pc', width: 1280, height: 720, touch: false },
];
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
type Live = Pick<GameState, 'docking' | 'tick' | 'dockedAt' | 'ship' | 'sectorId' | 'encounter'>;
const live = (page: Page): Promise<Live> =>
  page.evaluate(() => {
    const s = (window as unknown as { beltbornState: () => GameState }).beltbornState();
    return { docking: s.docking, tick: s.tick, dockedAt: s.dockedAt, ship: s.ship, sectorId: s.sectorId, encounter: s.encounter };
  });

interface Session {
  readonly context: BrowserContext;
  readonly page: Page;
  readonly shot: (name: string) => Promise<void>;
  readonly press: (sel: string) => Promise<void>;
  readonly act: (kind: string) => Promise<void>;
}

async function open(browser: Browser, d: Device, saved: string, errors: string[], tag: string): Promise<Session> {
  const context = await browser.newContext(d.touch ? { viewport: { width: d.width, height: d.height }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: d.width, height: d.height } });
  await seed(context, saved);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`));
  page.on('console', (c) => {
    if (c.type() === 'error') errors.push(`${tag}: ${c.text()}`);
  });
  await page.goto(`${BASE}?e2e=1&intro=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  const press = async (sel: string): Promise<void> => (d.touch ? page.tap(sel) : page.click(sel));
  try {
    await page.waitForSelector('#title-press:not([hidden])', { timeout: 30_000 });
    await press('#title-press');
    await page.waitForSelector('#title-continue', { timeout: 10_000 });
    await press('#title-continue');
  } catch (e) {
    await page.screenshot({ path: join(OUT, `debug-${tag.replace(/ /g, '-')}.png`) });
    throw e;
  }
  await page.waitForFunction(() => (window as unknown as { beltbornState?: () => unknown }).beltbornState !== undefined, null, { timeout: 10_000 });
  await wait(1200);
  for (let i = 0; i < 8; i++) {
    if (await page.locator('#coach-ok').isVisible()) {
      await press('#coach-ok');
      await wait(500);
    } else await wait(150);
  }
  return {
    context,
    page,
    press,
    shot: async (name) => {
      await page.screenshot({ path: join(OUT, `${name}-${d.name}.png`) });
    },
    act: async (kind) => {
      if (d.touch) await page.tap(`#action-cluster .act[data-kind="${kind}"]:not([hidden])`, { timeout: 3000 });
      else await page.keyboard.press('KeyE');
    },
  };
}

async function still(browser: Browser, d: Device, name: string, s: GameState, log: string[], errors: string[], settle = 900): Promise<void> {
  const x = await open(browser, d, save(s), errors, `${d.name} ${name}`);
  await wait(settle);
  await x.shot(name);
  const l = await live(x.page);
  log.push(`${d.name} ${name}: in ${l.sectorId} at ${Math.round(l.ship.x)},${Math.round(l.ship.y)}`);
  await x.context.close();
}

/** The sector map (the minimap tapped open), the whole sector's layout: gates, the station, landmarks. */
async function mapShot(browser: Browser, d: Device, name: string, s: GameState, log: string[], errors: string[]): Promise<void> {
  const x = await open(browser, d, save(s), errors, `${d.name} ${name}`);
  await wait(600);
  await x.press('#minimap');
  await wait(900);
  await x.shot(name);
  log.push(`${d.name} ${name}: map of ${(await live(x.page)).sectorId}`);
  await x.context.close();
}

async function sectors(browser: Browser, d: Device, log: string[], errors: string[]): Promise<void> {
  const lm = (sector: string, id: string) => content.sectors.get(sector)!.landmarks.find((l) => l.id === id)!;
  const near = (sector: string, x: number, y: number) => devState(sector, 'hull.union.kestrel', x, y);
  await mapShot(browser, d, 'sector-broken-gate-map', near(BROKEN, -5100, 1800), log, errors);
  await still(browser, d, 'sector-broken-gate-gatewatch', near(BROKEN, GW.x, GW.y + 110), log, errors);
  await still(browser, d, 'sector-broken-gate-ring', near(BROKEN, 5050, 60), log, errors);
  const mast = lm(BROKEN, 'landmark.broken-gate.mast-north');
  await still(browser, d, 'sector-broken-gate-north-mast', near(BROKEN, mast.x - 90, mast.y + 50), log, errors);
  const b2 = lm(BROKEN, 'landmark.broken-gate.beacon-2');
  await still(browser, d, 'sector-broken-gate-buoys', near(BROKEN, b2.x + 50, b2.y + 30), log, errors);
  const camp = lm(BROKEN, 'landmark.broken-gate.first-camp');
  await still(browser, d, 'sector-broken-gate-first-camp', near(BROKEN, camp.x + 90, camp.y + 20), log, errors);
  await mapShot(browser, d, 'sector-archive-map', near(ARCHIVE, -4300, 2000), log, errors);
  const stacks = lm(ARCHIVE, 'landmark.archive.stacks');
  await still(browser, d, 'sector-archive-stacks', near(ARCHIVE, stacks.x, stacks.y + 140), log, errors);
  const cache = lm(ARCHIVE, 'landmark.archive.cache-east');
  await still(browser, d, 'sector-archive-cache', near(ARCHIVE, cache.x - 80, cache.y + 40), log, errors);
  const idx = lm(ARCHIVE, 'landmark.archive.reading-room');
  await still(browser, d, 'sector-archive-reading-room', near(ARCHIVE, idx.x - 80, idx.y + 30), log, errors);
  await mapShot(browser, d, 'sector-heart-map', near(HEART, -3900, 0), log, errors);
  await still(browser, d, 'sector-heart-core', near(HEART, -230, 140), log, errors);
  const first = lm(HEART, 'landmark.heart.first-console');
  await still(browser, d, 'sector-heart-first-console', near(HEART, first.x + 80, first.y + 40), log, errors);
  // Exotic matter in the field: the nearest exotic rock to the Heart's gate, a ship beside it.
  const rock = generateSectorRocks(content, HEART).filter((r) => r.resource === 'resource.exotic-matter').sort((a, b) => Math.hypot(a.x + 3900, a.y) - Math.hypot(b.x + 3900, b.y))[0]!;
  await still(browser, d, 'sector-heart-exotic-rock', { ...near(HEART, rock.x - rock.radius - 50, rock.y + 30), target: rock.id }, log, errors);
  // The wide view a capital gets (the big-ship view): the camp, the ring, the stacks and the core whole.
  const wide = (sector: string, x: number, y: number) => devState(sector, 'hull.helix.dominion', x, y);
  await still(browser, d, 'sector-broken-gate-gatewatch-wide', wide(BROKEN, GW.x, GW.y + 260), log, errors, 1800);
  await still(browser, d, 'sector-broken-gate-ring-wide', wide(BROKEN, 5200, 300), log, errors, 1800);
  await still(browser, d, 'sector-archive-stacks-wide', wide(ARCHIVE, stacks.x, stacks.y + 260), log, errors, 1800);
  await still(browser, d, 'sector-heart-core-wide', wide(HEART, 0, 330), log, errors, 1800);
}

async function port(browser: Browser, d: Device, log: string[], errors: string[]): Promise<void> {
  const ships: [string, string, number][] = [
    ['S', 'hull.union.kestrel', 95],
    ['M', 'hull.union.mule', 80],
    ['H', 'hull.union.titan', 10],
    ['C', 'hull.helix.dominion', 280],
  ];
  for (const [cls, hullId, bearing] of ships) {
    const at = openPoint(GW, hullId, bearing);
    const s0 = { ...devState(BROKEN, hullId, at.x, at.y), target: GW.id };
    const x = await open(browser, d, save(s0), errors, `${d.name} port ${cls}`);
    await wait(500);
    await x.shot(`port-${cls}-approach`);
    await x.act('dock');
    const t0 = Date.now();
    const phases: string[] = [];
    let lockShot = false;
    let berth = '?';
    for (;;) {
      const l = await live(x.page);
      const ph = dockingPhase(l);
      const name = ph === null ? (l.dockedAt !== null ? 'docked' : 'free') : ph.phase;
      if (phases[phases.length - 1] !== name) phases.push(name);
      if (l.docking !== null) berth = l.docking.berth.id ?? 'apron';
      if (!lockShot && ph !== null && (ph.phase === 'lock' || (ph.phase === 'enter' && ph.u > 0.8))) {
        lockShot = true;
        await x.shot(`port-${cls}-berthing`);
      }
      if (l.dockedAt !== null || Date.now() - t0 > 12_000) break;
      await wait(60);
    }
    await wait(900);
    await x.shot(`port-${cls}-docked`);
    log.push(`${d.name} port ${cls} (${hullId}) from ${at.x},${at.y}: berth ${berth}; phases ${phases.join(' > ')}; ${(await live(x.page)).dockedAt === null ? 'NOT DOCKED' : 'docked'}`);
    await x.context.close();
  }
}

/** The Guardian posted at the core, engaged, its hull set into each phase (warden 100%, ward 55%, unbound 25%). */
function guardianState(fraction: number): GameState {
  // A Kestrel just off the Guardian's nose (it rests at the core; the core's heat starts at 260), so both are in view.
  let s = devState(HEART, 'hull.union.kestrel', 0, 250, 0);
  const full = s.combat;
  s = applyEffects(content, s, [{ type: 'encounter', id: 'encounter.qa-heart-guardian', enemy: GUARDIAN, sector: HEART, x: 0, y: 0, radius: 1400, hullPermille: 1000 }], []);
  for (let i = 0; i < 3; i++) s = stepWorld(content, s, HOLD).state;
  const boss = s.encounter.enemy;
  if (boss === null || boss.def !== GUARDIAN) throw new Error('the Guardian did not engage');
  const def = content.enemies.get(GUARDIAN)!;
  // Into the phase its hull is now in, as a hit there would (the domain's own advancePhase: its regroup, shield and checkpoint).
  let e = { ...boss, hull: Math.floor(def.hull * 1000 * fraction) };
  while (nextPhaseDue(def, e)) {
    const a = advancePhase(s, def, e, []);
    s = a.state;
    e = a.enemy;
  }
  s = { ...s, encounter: { ...s.encounter, enemy: e } };
  // Held at full hull and shield while the phase turns (the save must stay valid: no more than the ship's own maximum).
  for (let i = 0; i < 90; i++) s = stepWorld(content, { ...s, combat: { ...s.combat, hull: full.hull, shield: full.shield } }, HOLD).state;
  s = { ...s, combat: { ...s.combat, hull: full.hull, shield: full.shield } };
  return s;
}

async function guardian(browser: Browser, d: Device, log: string[], errors: string[]): Promise<void> {
  for (const [name, fraction] of [['warden', 1], ['ward', 0.55], ['unbound', 0.25]] as const) {
    const s = guardianState(fraction);
    const boss = s.encounter.enemy!;
    const x = await open(browser, d, save({ ...s, target: boss.id }), errors, `${d.name} guardian ${name}`);
    await wait(1500);
    await x.shot(`guardian-${name}`);
    await wait(2000);
    await x.shot(`guardian-${name}-later`);
    const l = await live(x.page);
    const b = l.encounter.enemy;
    log.push(`${d.name} guardian ${name}: saved phase ${boss.phase} (${content.enemies.get(GUARDIAN)!.boss!.phases[boss.phase]!.id}), in game phase ${b?.phase ?? 'none'} hull ${b === null ? '-' : Math.round(b.hull / 1000)}; wing ${l.encounter.wing.map((e) => e.def.split('.').pop()).join(', ')}`);
    await x.context.close();
  }
}

async function portrait(browser: Browser, d: Device, log: string[], errors: string[]): Promise<void> {
  const context = await browser.newContext(d.touch ? { viewport: { width: d.width, height: d.height }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: d.width, height: d.height } });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${d.name} portrait: ${e.message}`));
  const ids = ['neutral', 'neutral.talk1', 'neutral.talk2', 'answering', 'answering.talk1', 'answering.talk2'].map((e) => `portrait.ship-ai.archivist-7.${e}`);
  for (const scale of [1, 4]) {
    await page.setContent(`<!doctype html><body style="margin:0;background:#152137;color:#BFC5CC;font:12px monospace">
      <div style="display:flex;flex-wrap:wrap;gap:${4 * scale}px;padding:8px">${ids.map((id) => `<figure style="margin:0"><img src="data:image/png;base64,${readFileSync(join(ROOT, 'dist', 'assets', 'portraits', `${id}.png`)).toString('base64')}" style="image-rendering:pixelated;width:${96 * scale}px;height:${112 * scale}px"><figcaption>${id.replace('portrait.ship-ai.', '')}</figcaption></figure>`).join('')}</div></body>`, { waitUntil: 'load' });
    await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 10_000 }).catch(async (e: unknown) => {
      const states = await page.evaluate(() => [...document.images].map((i) => `${i.src} ${i.complete} ${i.naturalWidth}`));
      throw new Error(`${String(e)}; images: ${states.join(', ')}`);
    });
    const sizes = await page.evaluate(() => [...document.images].map((i) => `${i.naturalWidth}x${i.naturalHeight}`));
    await page.screenshot({ path: join(OUT, `portrait-archivist-7-${scale}x-${d.name}.png`), fullPage: true });
    log.push(`${d.name} portrait ${scale}x: served ${sizes.join(' ')}`);
  }
  await context.close();
}

async function main(): Promise<void> {
  const log: string[] = [];
  const errors: string[] = [];
  const port_ = await freePort();
  BASE = `http://127.0.0.1:${port_}/`;
  const server = spawn(process.execPath, [VITE, 'preview', '--port', String(port_), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    for (const d of DEVICES) {
      if (process.env['QA_ONLY'] !== undefined && process.env['QA_ONLY'] !== d.name) continue;
      const steps: [string, () => Promise<void>][] = [
        ['sectors', () => sectors(browser, d, log, errors)],
        ['port', () => port(browser, d, log, errors)],
        ['guardian', () => guardian(browser, d, log, errors)],
        ['portrait', () => portrait(browser, d, log, errors)],
      ];
      for (const [name, step] of steps) {
        if (process.env['QA_STEP'] !== undefined && process.env['QA_STEP'] !== name) continue;
        try {
          await step();
        } catch (e) {
          log.push(`${d.name} ${name}: FAILED ${(e as Error).message.split('\n')[0]}`);
        }
      }
    }
    await browser.close();
  } finally {
    server.kill();
  }
  log.push(errors.length === 0 ? 'console errors: none' : `console errors: ${errors.join(' | ')}`);
  writeFileSync(join(OUT, process.env['QA_STEP'] === undefined ? 'capture-log.txt' : `capture-log-${process.env['QA_STEP']}.txt`), log.join('\n') + '\n');
  console.log(log.join('\n'));
}

await main();
