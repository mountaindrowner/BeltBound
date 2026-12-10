/**
 * node tools/qa/m7-station-pilot-capture.ts [out-dir] [frames-dir]   (requires a prior `npm run build`)
 *
 * M7-STATION-PILOT evidence: Dock Nine as a port and docking as a sequence, in the running game (not `npm run
 * qa:capture`), the same way as tools/qa/m7-worldbreaker-controls-capture.ts: the production build in headless Chromium
 * on a free port, a real save put on the page's IndexedDB first. Two windows: a phone (844x390, touch, 2x pixels) and a
 * PC (1280x720, mouse and keys). In each:
 *   1 the approach: a Kestrel out of reach, the station selected (DOCK greyed, "Fly closer");
 *   2 the prompt in reach: DOCK live, the card line names the berth;
 *   3 DOCK (tap / E): frames of the autopilot every ~150 ms until docked (line-up, the door rolling up, enter, lock);
 *   4 docked; 5 UNDOCK: frames of the ship backing out; 6 clear;
 *   7 SKIP: DOCK, then SKIP part way (the SKIP button with its ring, then docked at once); 8 UNDOCK then SKIP;
 *   9 a Titan (class H) docked at the Long Arm, its frame in the lock;
 *  10 a Dominion (class C) at the Breakwater Pier's external clamps, its frame in the lock;
 *  11 a hand dock: a Kestrel drifting nose-first into Bay One's mouth, caught by the capture zone.
 * Then, offline from the art build (tools/art/lib/build.ts, as `art:compile` makes it):
 *  - `dock-nine-old-new-1x.png` and `-2x.png`: the old Dock Nine (station.union.dock-nine, still Crown Watch's, drawn at
 *    its in-game scale 2) beside the new port at its in-game scale 1, doors closed and roof on, then both doubled;
 *  - `dock-nine-scale-1x.png` and `-2x.png`: the port with the hangar roof lifted, a Kestrel in Bay One, a Titan at the
 *    Long Arm and a Dominion at the Breakwater Pier, at their berth poses (whole quarter turns only).
 * Frames for the GIF go to `frames-dir` (default: a temp folder) as `<device>-dock/NNN.png` with `times.json`; then
 * `python3 -I tools/qa/station-pilot-gif.py <frames-dir> <out-dir>`. Logs the card line, actions, the sequence's phases
 * and console errors to `capture-log.txt`. Read-only: saves are built through the game's own pure functions; the page is
 * watched through ?e2e=1 (`beltbornState`). QA_PORT overrides the free port. Browser emulation is not device
 * verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Command } from '../../src/domain/commands.ts';
import type { StationDef } from '../../src/domain/content-types.ts';
import { dockingPhase, hullReach, stationCircles } from '../../src/domain/docking.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';
import { DOCK_NINE_KIT } from '../../src/render/station-life.ts';
import { buildArt } from '../art/lib/build.ts';
import { drawText } from '../art/lib/pixel-font.ts';
import { Raster, type Rgba } from '../art/lib/raster.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-station-pilot'));
const FRAMES = resolve(process.argv[3] ?? mkdtempSync(join(tmpdir(), 'station-pilot-')));
if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const VITE = join(dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin/vite.js');
const content = bundledContent();
const SECTOR = 'sector.anchor.dock-nine';
const NINE: StationDef = content.sectors.get(SECTOR)!.stations.find((s) => s.id === 'station.anchor.dock-nine')!;
const KESTREL = 'hull.union.kestrel';
const TITAN = 'hull.union.titan';
const DOMINION = 'hull.helix.dominion';
const STAMP = Date.UTC(2026, 11, 10);

let n = 0;
function must(s: GameState, body: Record<string, unknown>): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.m7-station-pilot.${n++}` } as unknown as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}

/** A real save: past the tutorial (every lesson learned), in Dock Nine's sector, flying `hull` at a spot, raids held off. */
function flightSave(hullId: string, ship: { x: number; y: number; vx?: number; vy?: number; heading?: number }, target: string | null): string {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  s = { ...s, flags: { ...s.flags, 'deed.first-claim': true, 'unlock.cinder': true }, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
  if (s.sectorId !== SECTOR) s = enterSector(content, s, SECTOR, 0, 0, 0, []);
  const hull = content.hulls.get(hullId)!;
  if (s.hullId !== hullId) s = { ...s, hullId, shipName: hull.name, fit: {}, fitVersion: s.fitVersion + 1 };
  s = {
    ...s,
    combat: { ...s.combat, hull: hull.base.hull * 1000, shield: hull.base.shield * 1000 },
    encounter: { ...s.encounter, nextSpawnTick: null },
    ship: { x: ship.x, y: ship.y, vx: ship.vx ?? 0, vy: ship.vy ?? 0, heading: ship.heading ?? 0, throttle: 0, spin: 0 },
    target,
  };
  return encodeSave({ ...s, wallClockMs: STAMP }, 3, STAMP, content);
}

/** A point in the dock reach, clear of every hull circle by the ship's radius, nearest the given bearing (screen degrees, 0 = east, 90 = south). */
function openPoint(hullId: string, bearingDeg: number): { x: number; y: number } {
  const radius = content.hulls.get(hullId)!.collisionRadius;
  for (const d of [NINE.dockRadius - 20, NINE.dockRadius - 50, hullReach(NINE) + radius + 10])
    for (let k = 0; k < 36; k++) {
      const a = ((bearingDeg + (k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * 5) * Math.PI) / 180;
      const p = { x: NINE.x + Math.cos(a) * d, y: NINE.y + Math.sin(a) * d };
      if (stationCircles(NINE).every((c) => Math.hypot(p.x - c.x, p.y - c.y) > c.radius + radius + 4)) return { x: Math.round(p.x), y: Math.round(p.y) };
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

type Live = Pick<GameState, 'docking' | 'tick' | 'dockedAt' | 'ship' | 'target'>;
const live = (page: Page): Promise<Live> =>
  page.evaluate(() => {
    const s = (window as unknown as { beltbornState: () => Live }).beltbornState();
    return { docking: s.docking, tick: s.tick, dockedAt: s.dockedAt, ship: s.ship, target: s.target };
  });
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const phaseOf = (s: Live): string => {
  const p = dockingPhase(s);
  return p === null ? (s.dockedAt !== null ? 'docked' : 'free') : `${s.docking!.kind}:${p.phase}`;
};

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

interface Session {
  readonly context: BrowserContext;
  readonly page: Page;
  readonly shot: (name: string) => Promise<void>;
  readonly press: (sel: string) => Promise<void>;
  /** The context button (DOCK, SKIP): a finger on it, or E. */
  readonly act: (kind: string) => Promise<void>;
  readonly card: () => Promise<string>;
}

async function open(browser: Browser, d: Device, save: string, errors: string[], tag: string): Promise<Session> {
  const context = await browser.newContext(d.touch ? { viewport: { width: d.width, height: d.height }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: d.width, height: d.height } });
  await seed(context, save);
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
    card: async () =>
      page.evaluate(() => {
        const line = document.getElementById('target-cradle');
        const acts = [...document.querySelectorAll<HTMLElement>('#action-cluster .act:not([hidden])')].map((b) => `${b.dataset['kind']}${(b as HTMLButtonElement).disabled || b.getAttribute('aria-disabled') === 'true' ? '(off)' : ''} "${b.querySelector('.word')?.textContent ?? ''}" title="${b.title}"`);
        return `line "${line === null || line.hidden ? '' : (line.textContent ?? '')}"; actions ${acts.join(' | ')}`;
      }),
  };
}

/** Frames until `done` or `maxMs`: each a screenshot at CSS size (for the GIF) when `folder` is given; returns the phases seen with wall time. */
async function film(page: Page, folder: string | null, maxMs: number, done: (s: Live) => boolean, onFrame?: (s: Live, i: number) => Promise<void>): Promise<{ phases: string[]; ms: number; ticks: number }> {
  if (folder !== null) mkdirSync(folder, { recursive: true });
  const t0 = Date.now();
  const first = await live(page);
  const phases: string[] = [];
  const times: number[] = [];
  let s = first;
  for (let i = 0; Date.now() - t0 < maxMs; i++) {
    s = await live(page);
    const ph = phaseOf(s);
    if (phases[phases.length - 1] !== ph) phases.push(ph);
    if (onFrame) await onFrame(s, i);
    if (folder !== null) {
      await page.screenshot({ path: join(folder, `${String(i).padStart(3, '0')}.png`), scale: 'css' });
      times.push(Date.now() - t0);
    }
    if (done(s)) break;
    await wait(folder === null ? 60 : 110);
  }
  if (folder !== null) writeFileSync(join(folder, 'times.json'), JSON.stringify(times));
  return { phases, ms: Date.now() - t0, ticks: s.tick - first.tick };
}

async function dockAndUndock(browser: Browser, d: Device, log: string[], errors: string[]): Promise<void> {
  // 1. The approach: out of reach.
  {
    const at = { x: NINE.x + 60, y: NINE.y + NINE.dockRadius + 150 };
    const s = await open(browser, d, flightSave(KESTREL, at, NINE.id), errors, `${d.name} approach`);
    await wait(600);
    await s.shot('1-approach');
    log.push(`${d.name} 1 approach at ${at.x},${at.y}: ${await s.card()}`);
    await s.context.close();
  }
  // 2-6. In reach: the prompt, DOCK, docked, UNDOCK.
  // In reach and near enough that the hangar block is in view on the phone too (the reach itself is wider than a phone screen).
  const at = { x: NINE.x + 60, y: NINE.y + 300 };
  const s = await open(browser, d, flightSave(KESTREL, at, NINE.id), errors, `${d.name} dock`);
  await wait(500);
  await s.shot('2-prompt');
  log.push(`${d.name} 2 prompt at ${at.x},${at.y}: ${await s.card()}`);
  await s.act('dock');
  const quarter = new Set<string>();
  const dock = await film(s.page, join(FRAMES, `${d.name}-dock`), 9000, (x) => x.dockedAt !== null, async (x) => {
    const ph = phaseOf(x);
    if (!quarter.has(ph) && ph.startsWith('dock:')) {
      quarter.add(ph);
      await s.shot(`3-auto-${ph.slice(5)}`);
      if (ph === 'dock:lineup') log.push(`${d.name} 3 SKIP while docking: ${await s.card()}`);
    }
  });
  log.push(`${d.name} 3 autopilot: phases ${dock.phases.join(' > ')}; ${dock.ticks} ticks (${(dock.ticks / 30).toFixed(2)} s of game), ${(dock.ms / 1000).toFixed(2)} s of wall time`);
  await wait(700);
  await s.shot('4-docked');
  const docked = await live(s.page);
  log.push(`${d.name} 4 docked at ${docked.dockedAt}`);
  await s.press('#btn-undock');
  let mid = false;
  const out = await film(s.page, join(FRAMES, `${d.name}-undock`), 6000, (x) => x.docking === null && x.dockedAt === null, async (x) => {
    if (!mid && dockingPhase(x)?.phase === 'out') {
      mid = true;
      await s.shot('5-undock');
    }
  });
  await wait(400);
  await s.shot('6-clear');
  const free = await live(s.page);
  log.push(`${d.name} 5-6 undock: phases ${out.phases.join(' > ')}; ${out.ticks} ticks; ship at ${Math.round(free.ship.x)},${Math.round(free.ship.y)} heading ${free.ship.heading.toFixed(2)}`);
  await s.context.close();
}

async function skips(browser: Browser, d: Device, log: string[], errors: string[]): Promise<void> {
  const at = openPoint(KESTREL, 100);
  const s = await open(browser, d, flightSave(KESTREL, at, NINE.id), errors, `${d.name} skip`);
  await wait(400);
  await s.act('dock');
  await wait(800);
  await s.shot('7a-skip-button');
  const before = await live(s.page);
  log.push(`${d.name} 7a docking ${phaseOf(before)}: ${await s.card()}`);
  await s.act('skip-dock');
  await wait(500);
  await s.shot('7b-skipped');
  const after = await live(s.page);
  log.push(`${d.name} 7b after SKIP: ${phaseOf(after)} (docked ${after.dockedAt})`);
  await s.press('#btn-undock');
  await wait(400);
  const leaving = await live(s.page);
  await s.shot('8a-undock-skip-button');
  log.push(`${d.name} 8a undocking ${phaseOf(leaving)}: ${await s.card()}`);
  await s.act('skip-dock');
  await wait(400);
  await s.shot('8b-undock-skipped');
  const gone = await live(s.page);
  log.push(`${d.name} 8b after SKIP: ${phaseOf(gone)} at ${Math.round(gone.ship.x)},${Math.round(gone.ship.y)}`);
  await s.context.close();
}

async function bigShip(browser: Browser, d: Device, hullId: string, bearing: number, tag: string, log: string[], errors: string[]): Promise<void> {
  const at = openPoint(hullId, bearing);
  const s = await open(browser, d, flightSave(hullId, at, NINE.id), errors, `${d.name} ${tag}`);
  await wait(500);
  log.push(`${d.name} ${tag} prompt at ${at.x},${at.y}: ${await s.card()}`);
  await s.act('dock');
  let locked = false;
  const run = await film(s.page, d.name === 'phone' ? join(FRAMES, `${d.name}-${tag}`) : null, 9000, (x) => x.dockedAt !== null, async (x) => {
    const p = dockingPhase(x);
    if (!locked && p !== null && p.phase === 'lock' && p.u > 0.3) {
      locked = true;
      await s.shot(`${tag}-lock`);
    }
  });
  log.push(`${d.name} ${tag}: phases ${run.phases.join(' > ')}; ${run.ticks} ticks (${(run.ticks / 30).toFixed(2)} s of game); lock frame ${locked ? 'taken' : 'MISSED'}`);
  await s.context.close();
}

async function byHand(browser: Browser, d: Device, log: string[], errors: string[]): Promise<void> {
  const bay = NINE.berths.find((b) => b.id === 'berth.dock-nine.bay-one')!;
  const mouth = { x: NINE.x + bay.mouthX, y: NINE.y + bay.mouthY };
  const s = await open(browser, d, flightSave(KESTREL, { x: mouth.x, y: mouth.y + 60, vy: -20, heading: 0 }, null), errors, `${d.name} hand`);
  let started = '';
  let shotStart = false;
  let burning = false;
  const run = await film(s.page, null, 9000, (x) => x.dockedAt !== null, async (x) => {
    // The pilot's hand: short burns north (W) to keep a slow creep, nose on, until the capture zone takes the helm.
    const slow = Math.hypot(x.ship.vx, x.ship.vy) < 16;
    if (x.docking === null && slow !== burning) {
      burning = slow;
      if (slow) await s.page.keyboard.down('KeyW');
      else await s.page.keyboard.up('KeyW');
    }
    if (x.docking !== null && burning) {
      burning = false;
      await s.page.keyboard.up('KeyW');
    }
    if (!shotStart && x.docking !== null) {
      shotStart = true;
      started = `${x.docking.kind}/${x.docking.mode} into ${x.docking.berth.id}`;
      await s.shot('11a-hand-caught');
    }
  });
  await wait(400);
  await s.shot('11b-hand-docked');
  const end = await live(s.page);
  log.push(`${d.name} 11 hand dock (short burns north from 60 below Bay One's mouth): ${started || 'NOT CAUGHT'}; phases ${run.phases.join(' > ')}; ${run.ticks} ticks; ship at ${Math.round(end.ship.x)},${Math.round(end.ship.y)}`);
  await s.context.close();
}

// ---- Static sheets from the art build ----

const BG: Rgba = [8, 13, 25, 255];
const INK: Rgba = [167, 187, 196, 255];

function over(dst: Raster, src: Raster, dx: number, dy: number): void {
  for (let y = 0; y < src.height; y++)
    for (let x = 0; x < src.width; x++) if (src.alpha(x, y) !== 0 && dst.inBounds(dx + x, dy + y)) dst.set(dx + x, dy + y, src.get(x, y));
}
/** A quarter turn clockwise `q` times (whole pixels, nothing resampled); the pivot turns with it. */
function turn(r: Raster, pivot: readonly [number, number], q: number): { r: Raster; pivot: [number, number] } {
  let out = r;
  let p: [number, number] = [pivot[0], pivot[1]];
  for (let k = 0; k < ((q % 4) + 4) % 4; k++) {
    const t = new Raster(out.height, out.width);
    for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) t.set(out.height - 1 - y, x, out.get(x, y));
    p = [out.height - p[1], p[0]];
    out = t;
  }
  return { r: out, pivot: p };
}

function sheets(log: string[]): void {
  const art = buildArt();
  if (art.errors.length > 0) throw new Error(art.errors.slice(0, 5).join('\n'));
  const sprite = (id: string): { raster: Raster; pivot: readonly [number, number] } => {
    const s = art.sprites.get(id);
    if (!s) throw new Error(`no sprite ${id}`);
    return s;
  };
  const port = sprite(DOCK_NINE_KIT.sprite);
  const old = sprite('station.union.dock-nine');
  const oldBig = old.raster.scaled(2);
  /** The port at 1x with its fixed parts (doors closed, roof on unless lifted). */
  const drawPort = (dst: Raster, cx: number, cy: number, roof: boolean): void => {
    over(dst, port.raster, cx - port.pivot[0], cy - port.pivot[1]);
    const place = (id: string, x: number, y: number): void => {
      const p = sprite(id);
      over(dst, p.raster, cx + x - p.pivot[0], cy + y - p.pivot[1]);
    };
    for (const d of DOCK_NINE_KIT.doors) place(d.sprite, d.at[0], d.at[1]);
    for (const r of DOCK_NINE_KIT.radars) place(r.sprite, r.at[0], r.at[1]);
    if (roof && DOCK_NINE_KIT.roof) place(DOCK_NINE_KIT.roof.sprite, DOCK_NINE_KIT.roof.at[0], DOCK_NINE_KIT.roof.at[1]);
  };

  // Old beside new, as each sits in the game (old at scale 2, the port at 1).
  const pad = 24;
  const w = oldBig.width + port.raster.width + pad * 3;
  const h = Math.max(oldBig.height, port.raster.height) + pad * 2 + 12;
  const pair = new Raster(w, h);
  pair.fill(BG);
  over(pair, oldBig, pad, pad + 12 + (port.raster.height - oldBig.height));
  drawPort(pair, pad * 2 + oldBig.width + port.pivot[0], pad + 12 + port.pivot[1], true);
  drawText(pair, 'OLD DOCK NINE - CROWN WATCH - SCALE 2', pad, 8, INK);
  drawText(pair, 'NEW DOCK NINE PORT - SCALE 1', pad * 2 + oldBig.width, 8, INK);
  writeFileSync(join(OUT, 'dock-nine-old-new-1x.png'), pair.toPng());
  writeFileSync(join(OUT, 'dock-nine-old-new-2x.png'), pair.scaled(2).toPng());

  // Scale: a small, a heavy and a capital at their berths, the hangar roof lifted to show the Kestrel.
  // The Dominion at the pier reaches 190 px past the port's left edge.
  const margin = 210;
  const scale = new Raster(port.raster.width + margin + 40, port.raster.height + 60);
  scale.fill(BG);
  const cx = margin + port.pivot[0];
  const cy = 30 + port.pivot[1];
  drawPort(scale, cx, cy, false);
  const ships: [string, string][] = [
    [KESTREL, 'berth.dock-nine.bay-one'],
    [TITAN, 'berth.dock-nine.long-arm'],
    [DOMINION, 'berth.dock-nine.breakwater'],
  ];
  for (const [hullId, berthId] of ships) {
    const b = NINE.berths.find((x) => x.id === berthId)!;
    const hull = content.hulls.get(hullId)!;
    const sp = sprite(hull.sprite);
    const q = Math.round(b.heading / (Math.PI / 2));
    const t = turn(sp.raster, sp.pivot, q);
    over(scale, t.r, cx + Math.round(b.x) - t.pivot[0], cy + Math.round(b.y) - t.pivot[1]);
    log.push(`scale sheet: ${hull.name} (${hull.class}, ${sp.raster.width}x${sp.raster.height}) at ${b.name} (${b.x},${b.y}) turned ${q} quarter(s)`);
  }
  drawText(scale, 'DOCK NINE PORT - ROOF LIFTED - KESTREL IN BAY ONE - TITAN AT THE LONG ARM - DOMINION AT BREAKWATER PIER', 8, 8, INK);
  writeFileSync(join(OUT, 'dock-nine-scale-1x.png'), scale.toPng());
  writeFileSync(join(OUT, 'dock-nine-scale-2x.png'), scale.scaled(2).toPng());
  log.push(`sheets: old ${old.raster.width}x${old.raster.height} (x2 = ${oldBig.width}x${oldBig.height}), port ${port.raster.width}x${port.raster.height}`);
}

async function main(): Promise<void> {
  const log: string[] = [];
  const errors: string[] = [];
  const port = await freePort();
  BASE = `http://127.0.0.1:${port}/`;
  const server = spawn(process.execPath, [VITE, 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    const only = process.env['QA_ONLY'];
    for (const d of DEVICES) {
      if (only !== undefined && only !== d.name) continue;
      const steps: [string, () => Promise<void>][] = [
        ['dock', () => dockAndUndock(browser, d, log, errors)],
        ['skip', () => skips(browser, d, log, errors)],
        ['heavy', () => bigShip(browser, d, TITAN, 40, '9-heavy-arm', log, errors)],
        ['capital', () => bigShip(browser, d, DOMINION, 160, '10-capital-clamp', log, errors)],
        ['hand', () => byHand(browser, d, log, errors)],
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
  sheets(log);
  log.push(errors.length === 0 ? 'console errors: none' : `console errors: ${errors.join(' | ')}`);
  writeFileSync(join(OUT, 'capture-log.txt'), log.join('\n') + '\n');
  console.log(log.join('\n'));
}

await main();
