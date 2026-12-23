/**
 * node tools/qa/m8-world-red-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * M8-WORLD-RED evidence in the running game (not `npm run qa:capture`), the way tools/qa/m7-station-05-capture.ts does
 * it: the production build in headless Chromium on a free port, a real save put on the page's IndexedDB first (every
 * lesson learned, `unlock.red-meridian` set). Two windows: a phone (844x390, touch, 2x pixels) and a PC (1280x720).
 * In each window:
 *   sector-<tag>-<view>: each Red Meridian sector at its start and at the places that matter (the Charter Ring, the
 *     relay, Lantern Row and the standoff; the Den and the prize row; the derelicts, the shelf and the reactor bloom);
 *   <port>-approach: the port from outside its reach, selected;
 *   <port>-<class>-enter / -lock / -docked: a Kestrel (S), a Mule (M), a Titan (H) and a Dominion (C) each docked by
 *     the autopilot from the open water nearest its berth, the enter and lock frames and the docked screen.
 * Logs berths, phases, the atlas check and console errors to `capture-log.txt`. Read-only. QA_ONLY (phone|pc) narrows
 * the run. Browser emulation is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Command } from '../../src/domain/commands.ts';
import type { StationDef } from '../../src/domain/content-types.ts';
import { dockingPhase, hullReach, stationCircles } from '../../src/domain/docking.ts';
import { applyEffects } from '../../src/domain/missions.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m8-world-red'));
if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const VITE = join(dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin/vite.js');
const content = bundledContent();
const STAMP = Date.UTC(2026, 11, 23);
const SIEGE = 'sector.red-meridian.siege-line';
const DEN = 'sector.red-meridian.red-wake-den';
const GRAVE = 'sector.red-meridian.forge-graveyard';
const HULLS = { S: 'hull.union.kestrel', M: 'hull.union.mule', H: 'hull.union.titan', C: 'hull.helix.dominion' } as const;
type Cls = keyof typeof HULLS;

let n = 0;
function must(s: GameState, body: Record<string, unknown>): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.m8-world-red.${n++}` } as unknown as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}

/** Past the tutorial, the Reach open to Red Meridian, in `sector` at a point, flying `hullId`, raids held off. */
function save(sector: string, hullId: string, ship: { x: number; y: number; heading?: number }, target: string | null, vault?: string): string {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  const open = ['deed.first-claim', 'unlock.cinder', 'unlock.drift', 'unlock.kepler', 'unlock.pale', 'unlock.nacre', 'unlock.red-meridian'];
  s = { ...s, flags: { ...s.flags, ...Object.fromEntries(open.map((f) => [f, true])) }, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
  s = enterSector(content, s, sector, ship.x, ship.y, ship.heading ?? 0, []);
  // The relay's vault is armed by chapter 7.3's mission (a later ticket); armed here to show the relay and its buoys.
  if (vault !== undefined) s = applyEffects(content, s, [{ type: 'vault', vault, action: 'arm' }], []);
  const hull = content.hulls.get(hullId)!;
  s = { ...s, hullId, shipName: hull.name, fit: {}, fitVersion: s.fitVersion + 1, combat: { ...s.combat, hull: hull.base.hull * 1000, shield: hull.base.shield * 1000 }, encounter: { ...s.encounter, nextSpawnTick: null } };
  const out = { ...s, ship: { x: ship.x, y: ship.y, vx: 0, vy: 0, heading: ship.heading ?? 0, throttle: 0, spin: 0 }, target };
  return encodeSave({ ...out, wallClockMs: STAMP }, 3, STAMP, content);
}

/** The open point in a station's reach nearest a berth's mouth, clear of the hull by the ship's radius. */
function nearMouth(st: StationDef, hullId: string, berth: StationDef['berths'][number]): { x: number; y: number } {
  const radius = content.hulls.get(hullId)!.collisionRadius;
  const mx = st.x + berth.mouthX;
  const my = st.y + berth.mouthY;
  const ox = berth.mouthX - berth.x;
  const oy = berth.mouthY - berth.y;
  const ol = Math.hypot(ox, oy);
  for (let d = 60; d < 400; d += 10) {
    const p = { x: Math.round(mx + (ox / ol) * d), y: Math.round(my + (oy / ol) * d) };
    if (Math.hypot(p.x - st.x, p.y - st.y) > st.dockRadius - 10) break;
    if (stationCircles(st).every((c) => Math.hypot(p.x - c.x, p.y - c.y) > c.radius + radius + 6)) return p;
  }
  return { x: Math.round(mx + (ox / ol) * 20), y: Math.round(my + (oy / ol) * 20) };
}

async function freePort(): Promise<number> {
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
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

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

type Live = Pick<GameState, 'docking' | 'tick' | 'dockedAt' | 'ship' | 'sectorId'>;
const live = (page: Page): Promise<Live> =>
  page.evaluate(() => {
    const s = (window as unknown as { beltbornState: () => GameState }).beltbornState();
    return { docking: s.docking, tick: s.tick, dockedAt: s.dockedAt, ship: s.ship, sectorId: s.sectorId };
  });

async function open(browser: Browser, d: Device, saved: string, errors: string[], tag: string): Promise<{ page: Page; close: () => Promise<void>; press: (sel: string) => Promise<void> }> {
  const context = await browser.newContext(d.touch ? { viewport: { width: d.width, height: d.height }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: d.width, height: d.height } });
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
    saved,
  );
  await first.close();
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`));
  page.on('console', (c) => {
    if (c.type() === 'error') errors.push(`${tag}: ${c.text()}`);
  });
  await page.goto(`${BASE}?e2e=1&intro=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  await page.waitForSelector('#title-press:not([hidden])', { timeout: 30_000 });
  const press = async (sel: string): Promise<void> => (d.touch ? page.tap(sel) : page.click(sel));
  await press('#title-press');
  await page.waitForSelector('#title-continue', { timeout: 10_000 });
  await press('#title-continue');
  await page.waitForFunction(() => (window as unknown as { beltbornState?: () => unknown }).beltbornState !== undefined, null, { timeout: 10_000 });
  await wait(1200);
  for (let i = 0; i < 8; i++) {
    if (await page.locator('#coach-ok').isVisible()) {
      await press('#coach-ok');
      await wait(500);
    } else await wait(150);
  }
  return { page, press, close: () => context.close() };
}

const station = (sector: string, id: string): StationDef => content.sectors.get(sector)!.stations.find((s) => s.id === id)!;
const CR = station(SIEGE, 'station.red-meridian.charter-ring');
const DN = station(DEN, 'station.red-meridian.den');
const lm = (sector: string, id: string): { x: number; y: number } => content.sectors.get(sector)!.landmarks.find((l) => l.id === id)!;
const grave = content.sectors.get(GRAVE)!;

/** Sector views: where the ship sits (it is the camera), what it is aimed at. */
const VIEWS: readonly { sector: string; tag: string; at: { x: number; y: number }; target?: string; vault?: string }[] = [
  { sector: SIEGE, tag: 'siege-start', at: content.sectors.get(SIEGE)!.start },
  { sector: SIEGE, tag: 'siege-charter-ring', at: { x: CR.x + 40, y: CR.y + CR.dockRadius + 60 }, target: CR.id },
  { sector: SIEGE, tag: 'siege-relay', at: { x: 1400 + 150, y: -300 + 40 }, vault: 'vault.red-meridian.line-relay' },
  { sector: SIEGE, tag: 'siege-relay-buoy', at: { x: 1400 + 120, y: 1200 + 30 }, vault: 'vault.red-meridian.line-relay' },
  { sector: SIEGE, tag: 'siege-lantern-row', at: lm(SIEGE, 'landmark.lantern-row.pod-b') },
  { sector: SIEGE, tag: 'siege-standoff', at: { x: 3800, y: 800 } },
  { sector: DEN, tag: 'den-start', at: content.sectors.get(DEN)!.start },
  { sector: DEN, tag: 'den-harbour', at: { x: DN.x, y: DN.y + DN.dockRadius + 40 }, target: DN.id },
  { sector: DEN, tag: 'den-prize-row', at: lm(DEN, 'landmark.den.prize-row') },
  { sector: GRAVE, tag: 'graveyard-start', at: grave.start },
  { sector: GRAVE, tag: 'graveyard-final-word', at: { x: lm(GRAVE, 'landmark.graveyard.final-word').x + 200, y: lm(GRAVE, 'landmark.graveyard.final-word').y + 80 } },
  { sector: GRAVE, tag: 'graveyard-open-hand', at: { x: lm(GRAVE, 'landmark.graveyard.open-hand').x - 220, y: lm(GRAVE, 'landmark.graveyard.open-hand').y } },
  { sector: GRAVE, tag: 'graveyard-shelf', at: { x: 3400, y: 2600 + 220 } },
];

const PORTS: readonly { tag: string; sector: string; st: StationDef }[] = [
  { tag: 'charter-ring', sector: SIEGE, st: CR },
  { tag: 'den', sector: DEN, st: DN },
];
const KINDS: Record<Cls, string> = { S: 'hangar', M: 'hangar', H: 'bay', C: 'clamp' };

async function main(): Promise<void> {
  const log: string[] = [];
  const errors: string[] = [];
  const port = await freePort();
  BASE = `http://127.0.0.1:${port}/`;
  const server = spawn(process.execPath, [VITE, 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  try {
    for (let i = 0; i < 80; i++) {
      try {
        if ((await fetch(BASE)).ok) break;
      } catch {
        // not up yet
      }
      await wait(250);
    }
    const browser = await chromium.launch();
    try {
      for (const d of DEVICES) {
        if (process.env['QA_ONLY'] !== undefined && process.env['QA_ONLY'] !== d.name) continue;
        for (const v of VIEWS) {
          const s = await open(browser, d, save(v.sector, HULLS.S, v.at, v.target ?? null, v.vault), errors, `${v.tag} ${d.name}`);
          await wait(900);
          if (v.tag === 'siege-start') {
            const a = await s.page.evaluate(() => (window as unknown as { beltbornSprites: () => { sources: number; missing: string[]; perSource: number[] } }).beltbornSprites());
            log.push(`${d.name} atlas: ${a.sources} source(s), frames per source ${a.perSource.join(' + ')}; registry sprites without a frame: ${a.missing.length === 0 ? 'none' : a.missing.join(', ')}`);
          }
          const l = await live(s.page);
          log.push(`${d.name} sector-${v.tag}: in ${l.sectorId} at ${Math.round(l.ship.x)},${Math.round(l.ship.y)}`);
          await s.page.screenshot({ path: join(OUT, `sector-${v.tag}-${d.name}.png`) });
          await s.close();
        }
        for (const p of PORTS) {
          {
            const s = await open(browser, d, save(p.sector, HULLS.S, { x: p.st.x - 80, y: p.st.y + p.st.dockRadius + 160 }, p.st.id), errors, `${p.tag} ${d.name} approach`);
            await wait(800);
            await s.page.screenshot({ path: join(OUT, `${p.tag}-approach-${d.name}.png`) });
            await s.close();
          }
          for (const cls of ['S', 'M', 'H', 'C'] as const) {
            const berth = p.st.berths.find((b) => b.kind === KINDS[cls] && b.classes.includes(cls))!;
            const at = nearMouth(p.st, HULLS[cls], berth);
            const s = await open(browser, d, save(p.sector, HULLS[cls], at, p.st.id), errors, `${p.tag} ${d.name} ${cls}`);
            await wait(500);
            if (d.touch) await s.page.tap('#action-cluster .act[data-kind="dock"]:not([hidden])', { timeout: 3000 });
            else await s.page.keyboard.press('KeyE');
            let entered = false;
            let locked = false;
            let got = '?';
            const phases: string[] = [];
            const t0 = Date.now();
            const first = await live(s.page);
            let x = first;
            while (Date.now() - t0 < 12_000) {
              x = await live(s.page);
              const ph = dockingPhase(x);
              const name = ph === null ? (x.dockedAt !== null ? 'docked' : 'free') : `${x.docking!.kind}:${ph.phase}`;
              if (phases.at(-1) !== name) phases.push(name);
              if (x.docking !== null) got = x.docking.berth.id ?? 'apron';
              if (!entered && ph !== null && ph.phase === 'enter' && ph.u > 0.3) {
                entered = true;
                await s.page.screenshot({ path: join(OUT, `${p.tag}-${cls}-enter-${d.name}.png`) });
              }
              if (!locked && ph !== null && ph.phase === 'lock') {
                locked = true;
                await s.page.screenshot({ path: join(OUT, `${p.tag}-${cls}-lock-${d.name}.png`) });
              }
              if (x.dockedAt !== null) break;
              await wait(60);
            }
            await wait(900);
            await s.page.screenshot({ path: join(OUT, `${p.tag}-${cls}-docked-${d.name}.png`) });
            log.push(`${d.name} ${p.tag} ${cls} (${HULLS[cls]}) from ${at.x},${at.y}: berth ${got} (want ${berth.id}); ${x.dockedAt === null ? 'NOT DOCKED' : `docked at ${x.dockedAt}`}; phases ${phases.join(' > ')}; ${((x.tick - first.tick) / 30).toFixed(2)} s of game; enter frame ${entered ? 'taken' : 'missed'}, lock frame ${locked ? 'taken' : 'missed'}`);
            await s.close();
          }
        }
      }
    } finally {
      await browser.close();
    }
  } finally {
    server.kill();
  }
  log.push(`console errors: ${errors.length === 0 ? 'none' : ''}`, ...errors);
  log.push(`dock reach past the hull: Charter Ring ${CR.dockRadius - hullReach(CR)}, Den ${DN.dockRadius - hullReach(DN)}`);
  writeFileSync(join(OUT, 'capture-log.txt'), `${log.join('\n')}\n`);
  console.log(log.join('\n'));
}

await main();
