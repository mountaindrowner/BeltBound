/**
 * node tools/qa/m7-station-03-capture.ts [out-dir] [frames-dir]   (requires a prior `npm run build`)
 *
 * M7-STATION-03 evidence: the Freeport and the Ninth as ports, in the running game (not `npm run qa:capture`), the same
 * way as tools/qa/m7-station-02-capture.ts: the production build in headless Chromium on a free port, a real save put
 * on the page's IndexedDB first. Two windows: a phone (844x390, touch, 2x pixels) and a PC (1280x720, mouse and keys).
 * For each port (`freeport-`, `ninth-` before every file name), in each window:
 *   1 the approach: a Kestrel out of reach, the station selected (DOCK greyed);
 *   2 the prompt in reach: DOCK live, the card line names the berth (at the Freeport the free spar's lamp is lit);
 *   3 DOCK: frames of the autopilot every ~110 ms until docked (line-up, enter, lock: the mooring line at a spar, the
 *     ward opening to the hull's width at the Ninth); 4 docked; 5 UNDOCK; 6 clear;
 *   7 SKIP part way in; 8 UNDOCK then SKIP;
 *   9 a Titan (class H) to a hold door or the west clamp face, its frame in the lock;
 *  10 a Dominion (class C) to the Yoke or the east clamp face, its frame in the lock;
 *  11 a hand dock: a Kestrel creeping nose-first into a mouth (Spar 11; the Ninth's gate), caught by the capture zone.
 * Then, offline from the art build: `<port>-old-new-1x.png` / `-2x.png` (the old station at its in-game scale beside
 * the port at 1x; the Ninth's bubbles outlined, as they are drawn in code) and `<port>-scale-1x.png` / `-2x.png` (a
 * Kestrel, a Titan and a Dominion at their berth poses; ships turned only in whole quarter turns). Frames go to
 * `frames-dir` as `<tag>/NNN.png` with `times.json`; then `python3 -I tools/qa/station-pilot-gif.py <frames-dir>
 * <out-dir>`. Logs card lines, phases and console errors to `capture-log.txt`. Read-only. QA_PORT overrides the free
 * port; QA_ONLY (phone|pc), QA_STATION (freeport|ninth) and QA_STEP narrow the run. Browser emulation is not device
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
import { FREEPORT, FREEPORT_KIT } from '../../src/render/ports/freeport.ts';
import { NINTH } from '../../src/render/ports/ninth.ts';
import { buildArt } from '../art/lib/build.ts';
import { drawText } from '../art/lib/pixel-font.ts';
import { Raster, type Rgba } from '../art/lib/raster.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-station-03'));
const FRAMES = resolve(process.argv[3] ?? mkdtempSync(join(tmpdir(), 'station-03-')));
if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const VITE = join(dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin/vite.js');
const content = bundledContent();
const KESTREL = 'hull.union.kestrel';
const TITAN = 'hull.union.titan';
const DOMINION = 'hull.helix.dominion';
const STAMP = Date.UTC(2026, 11, 10);

interface Port {
  readonly tag: 'freeport' | 'ninth';
  readonly sector: string;
  readonly st: StationDef;
  /** Where the prompt and the autopilot are filmed from (world), and the hand dock's berth. */
  readonly prompt: { readonly x: number; readonly y: number };
  readonly hand: string;
  /** Bearings (screen degrees) to start the heavy and the capital from, near their berths. */
  readonly heavy: number;
  readonly capital: number;
}
const station = (sector: string, id: string): StationDef => content.sectors.get(sector)!.stations.find((s) => s.id === id)!;
const FP = station('sector.drift.freeport', 'station.drift.freeport');
const NN = station('sector.drift.glass-shoal', 'station.drift.ninth');
const PORTS: readonly Port[] = [
  // South-east of the Freeport, off the starboard spars: the spars, the ring and the carrier's hold in view.
  { tag: 'freeport', sector: 'sector.drift.freeport', st: FP, prompt: { x: FP.x + 380, y: FP.y + 220 }, hand: 'berth.freeport.spar-11', heavy: 225, capital: 245 },
  // East of the Ninth, beside the bubble: the tower, the gate and the east beam in view; the autopilot goes round to the gate.
  { tag: 'ninth', sector: 'sector.drift.glass-shoal', st: NN, prompt: { x: NN.x + 230, y: NN.y + 40 }, hand: NINTH.landing.berth, heavy: 105, capital: 45 },
];

let n = 0;
function must(s: GameState, body: Record<string, unknown>): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.m7-station-03.${n++}` } as unknown as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}

/** Past the tutorial (every lesson learned), the Drift open and the Ninth charted, in the port's sector, flying `hull`. */
function flying(p: Port, hullId: string): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  s = { ...s, flags: { ...s.flags, 'deed.first-claim': true, 'unlock.cinder': true, 'unlock.drift': true, 'seen.station.drift.ninth': true }, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
  s = enterSector(content, s, p.sector, p.st.x, p.st.y + p.st.dockRadius + 200, 0, []);
  const hull = content.hulls.get(hullId)!;
  return { ...s, hullId, shipName: hull.name, fit: {}, fitVersion: s.fitVersion + 1, combat: { ...s.combat, hull: hull.base.hull * 1000, shield: hull.base.shield * 1000 }, encounter: { ...s.encounter, nextSpawnTick: null } };
}

function flightSave(p: Port, hullId: string, ship: { x: number; y: number; vx?: number; vy?: number; heading?: number }, target: string | null): string {
  const s = flying(p, hullId);
  const out = { ...s, ship: { x: ship.x, y: ship.y, vx: ship.vx ?? 0, vy: ship.vy ?? 0, heading: ship.heading ?? 0, throttle: 0, spin: 0 }, target };
  return encodeSave({ ...out, wallClockMs: STAMP }, 3, STAMP, content);
}

/** A point in the dock reach, clear of every hull circle by the ship's radius, nearest the given bearing (screen degrees). */
function openPoint(st: StationDef, hullId: string, bearingDeg: number, near = false): { x: number; y: number } {
  const radius = content.hulls.get(hullId)!.collisionRadius;
  for (const d of near ? [hullReach(st) + radius + 30, st.dockRadius - 60] : [st.dockRadius - 20, st.dockRadius - 50, hullReach(st) + radius + 10])
    for (let k = 0; k < 36; k++) {
      const a = ((bearingDeg + (k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * 5) * Math.PI) / 180;
      const p = { x: st.x + Math.cos(a) * d, y: st.y + Math.sin(a) * d };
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

type Live = Pick<GameState, 'docking' | 'tick' | 'dockedAt' | 'ship' | 'target'>;
const live = (page: Page): Promise<Live> =>
  page.evaluate(() => {
    const s = (window as unknown as { beltbornState: () => GameState }).beltbornState();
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
  readonly act: (kind: string) => Promise<void>;
  readonly card: () => Promise<string>;
  readonly toasts: () => Promise<string>;
}

async function open(browser: Browser, p: Port, d: Device, saved: string, errors: string[], tag: string): Promise<Session> {
  const context = await browser.newContext(d.touch ? { viewport: { width: d.width, height: d.height }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: d.width, height: d.height } });
  await seed(context, saved);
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
      await page.screenshot({ path: join(OUT, `${p.tag}-${name}-${d.name}.png`) });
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
    toasts: async () =>
      page.evaluate(() => {
        const t = document.getElementById('toast');
        if (t === null) return '(no toast element)';
        const shown = (document.getElementById('toast-text')?.textContent ?? '').trim();
        return `last "${t.dataset['full'] ?? ''}" shown as "${shown}"${t.hidden ? ' (now hidden)' : ''}`;
      }),
  };
}

/** Frames until `done` or `maxMs`: each a screenshot at CSS size (for the GIF) when `folder` is given; returns the phases seen. */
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

async function dockAndUndock(browser: Browser, p: Port, d: Device, log: string[], errors: string[]): Promise<void> {
  const st = p.st;
  {
    const at = { x: st.x - 60, y: st.y + st.dockRadius + 150 };
    const s = await open(browser, p, d, flightSave(p, KESTREL, at, st.id), errors, `${p.tag} ${d.name} approach`);
    await wait(600);
    await s.shot('1-approach');
    log.push(`${p.tag} ${d.name} 1 approach at ${at.x},${at.y}: ${await s.card()}`);
    await s.context.close();
  }
  const s = await open(browser, p, d, flightSave(p, KESTREL, p.prompt, st.id), errors, `${p.tag} ${d.name} dock`);
  await wait(500);
  await s.shot('2-prompt');
  log.push(`${p.tag} ${d.name} 2 prompt at ${p.prompt.x},${p.prompt.y}: ${await s.card()}`);
  await s.act('dock');
  const seen = new Set<string>();
  const dock = await film(s.page, d.name === 'phone' ? join(FRAMES, `${p.tag}-dock-${d.name}`) : null, 9000, (x) => x.dockedAt !== null, async (x) => {
    const ph = dockingPhase(x);
    const key = ph === null ? '' : ph.phase === 'lineup' ? (ph.u > 0.7 ? 'lineup-late' : 'lineup') : ph.phase === 'enter' ? (ph.u > 0.5 ? 'enter-late' : 'enter') : ph.phase;
    if (key !== '' && !seen.has(key)) {
      seen.add(key);
      await s.shot(`3-auto-${key}`);
      if (key === 'lineup') log.push(`${p.tag} ${d.name} 3 berth ${x.docking?.berth.id}; SKIP while docking: ${await s.card()}; toasts: ${await s.toasts()}`);
    }
  });
  log.push(`${p.tag} ${d.name} 3 autopilot: phases ${dock.phases.join(' > ')}; ${dock.ticks} ticks (${(dock.ticks / 30).toFixed(2)} s of game), ${(dock.ms / 1000).toFixed(2)} s wall`);
  await wait(900);
  await s.shot('4-docked');
  log.push(`${p.tag} ${d.name} 4 docked at ${(await live(s.page)).dockedAt}`);
  await s.press('#btn-undock');
  let mid = false;
  const out = await film(s.page, d.name === 'phone' ? join(FRAMES, `${p.tag}-undock-${d.name}`) : null, 6000, (x) => x.docking === null && x.dockedAt === null, async (x) => {
    if (!mid && dockingPhase(x)?.phase === 'out') {
      mid = true;
      await s.shot('5-undock');
    }
  });
  await wait(400);
  await s.shot('6-clear');
  const free = await live(s.page);
  log.push(`${p.tag} ${d.name} 5-6 undock: phases ${out.phases.join(' > ')}; ${out.ticks} ticks; ship at ${Math.round(free.ship.x)},${Math.round(free.ship.y)} heading ${free.ship.heading.toFixed(2)}`);
  await s.context.close();
}

async function skips(browser: Browser, p: Port, d: Device, log: string[], errors: string[]): Promise<void> {
  const at = openPoint(p.st, KESTREL, 120);
  const s = await open(browser, p, d, flightSave(p, KESTREL, at, p.st.id), errors, `${p.tag} ${d.name} skip`);
  await wait(400);
  await s.act('dock');
  await wait(800);
  await s.shot('7a-skip-button');
  log.push(`${p.tag} ${d.name} 7a docking ${phaseOf(await live(s.page))}: ${await s.card()}`);
  await s.act('skip-dock');
  await wait(500);
  await s.shot('7b-skipped');
  const after = await live(s.page);
  log.push(`${p.tag} ${d.name} 7b after SKIP: ${phaseOf(after)} (docked ${after.dockedAt})`);
  await s.press('#btn-undock');
  await wait(400);
  await s.shot('8a-undock-skip-button');
  log.push(`${p.tag} ${d.name} 8a undocking ${phaseOf(await live(s.page))}: ${await s.card()}`);
  await s.act('skip-dock');
  await wait(400);
  await s.shot('8b-undock-skipped');
  const gone = await live(s.page);
  log.push(`${p.tag} ${d.name} 8b after SKIP: ${phaseOf(gone)} at ${Math.round(gone.ship.x)},${Math.round(gone.ship.y)}`);
  await s.context.close();
}

async function bigShip(browser: Browser, p: Port, d: Device, hullId: string, bearing: number, tag: string, log: string[], errors: string[]): Promise<void> {
  const at = openPoint(p.st, hullId, bearing, true);
  const s = await open(browser, p, d, flightSave(p, hullId, at, p.st.id), errors, `${p.tag} ${d.name} ${tag}`);
  await wait(500);
  log.push(`${p.tag} ${d.name} ${tag} prompt at ${at.x},${at.y}: ${await s.card()}`);
  await s.act('dock');
  let entered = false;
  let locked = false;
  const run = await film(s.page, d.name === 'phone' ? join(FRAMES, `${p.tag}-${tag}-${d.name}`) : null, 9000, (x) => x.dockedAt !== null, async (x) => {
    const ph = dockingPhase(x);
    if (!entered && ph !== null && ph.phase === 'enter' && ph.u > 0.3) {
      entered = true;
      await s.shot(`${tag}-enter`);
    }
    if (!locked && ph !== null && ph.phase === 'lock' && ph.u > 0.05) {
      locked = true;
      await s.shot(`${tag}-lock`);
    }
  });
  log.push(`${p.tag} ${d.name} ${tag}: berth ${(await live(s.page)).dockedAt === null ? '?' : 'docked'}; phases ${run.phases.join(' > ')}; ${run.ticks} ticks (${(run.ticks / 30).toFixed(2)} s of game); lock frame ${locked ? 'taken' : 'MISSED'}`);
  await s.context.close();
}

async function byHand(browser: Browser, p: Port, d: Device, log: string[], errors: string[]): Promise<void> {
  const b = p.st.berths.find((x) => x.id === p.hand)!;
  const len = Math.hypot(b.x - b.mouthX, b.y - b.mouthY);
  const ux = (b.x - b.mouthX) / len;
  const uy = (b.y - b.mouthY) / len;
  const mouth = { x: p.st.x + b.mouthX, y: p.st.y + b.mouthY };
  const s = await open(browser, p, d, flightSave(p, KESTREL, { x: mouth.x - ux * 60, y: mouth.y - uy * 60, vx: ux * 20, vy: uy * 20, heading: b.heading }, null), errors, `${p.tag} ${d.name} hand`);
  // The keys steer in screen directions (touch-controls.ts): burn toward the berth along its line.
  const key = Math.abs(ux) > Math.abs(uy) ? (ux > 0 ? 'KeyD' : 'KeyA') : uy > 0 ? 'KeyS' : 'KeyW';
  let started = '';
  let burning = false;
  const run = await film(s.page, null, 9000, (x) => x.dockedAt !== null, async (x) => {
    const slow = Math.hypot(x.ship.vx, x.ship.vy) < 16;
    if (x.docking === null && slow !== burning) {
      burning = slow;
      if (slow) await s.page.keyboard.down(key);
      else await s.page.keyboard.up(key);
    }
    if (x.docking !== null && burning) {
      burning = false;
      await s.page.keyboard.up(key);
    }
    if (started === '' && x.docking !== null) {
      started = `${x.docking.kind}/${x.docking.mode} into ${x.docking.berth.id}`;
      await s.shot('11a-hand-caught');
    }
  });
  await wait(500);
  await s.shot('11b-hand-docked');
  const end = await live(s.page);
  log.push(`${p.tag} ${d.name} 11 hand dock (short burns along the berth's line from 60 out of ${b.name}'s mouth): ${started || 'NOT CAUGHT'}; phases ${run.phases.join(' > ')}; ${run.ticks} ticks; ship at ${Math.round(end.ship.x)},${Math.round(end.ship.y)}`);
  await s.context.close();
}

// ---- Static sheets from the art build ----

const BG: Rgba = [8, 13, 25, 255];
const INK: Rgba = [167, 187, 196, 255];
const RIM: Rgba = [90, 74, 224, 255];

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
/** A circle outline of whole pixels (a sanctum's bubble, which the game draws in code). */
function rim(dst: Raster, cx: number, cy: number, r: number): void {
  for (let i = 0; i < 2000; i++) {
    const a = (i / 2000) * Math.PI * 2;
    const x = Math.round(cx + Math.cos(a) * r);
    const y = Math.round(cy + Math.sin(a) * r);
    if (dst.inBounds(x, y)) dst.set(x, y, RIM);
  }
}

function sheets(log: string[]): void {
  const art = buildArt();
  if (art.errors.length > 0) throw new Error(art.errors.slice(0, 5).join('\n'));
  const sprite = (id: string): { raster: Raster; pivot: readonly [number, number] } => {
    const s = art.sprites.get(id);
    if (!s) throw new Error(`no sprite ${id}`);
    return s;
  };
  // The ports as the game draws them: the Freeport's body with its yoke and bollards; the Ninth's body, its bubble and
  // the gate.
  const drawFreeport = (dst: Raster, cx: number, cy: number): void => {
    const body = sprite(FREEPORT.sprite);
    over(dst, body.raster, cx - body.pivot[0], cy - body.pivot[1]);
    for (const s of FREEPORT_KIT.shows ?? []) {
      const part = sprite(s.sprite);
      over(dst, part.raster, cx + s.at[0] - part.pivot[0], cy + s.at[1] - part.pivot[1]);
    }
  };
  const drawNinth = (dst: Raster, cx: number, cy: number): void => {
    const body = sprite(NINTH.body);
    over(dst, body.raster, cx - body.pivot[0], cy - body.pivot[1]);
    rim(dst, cx, cy, NINTH.bubble);
    const fix = sprite(NINTH.sprite);
    over(dst, fix.raster, cx + NINTH.gate.x - fix.pivot[0], cy + NINTH.gate.y - fix.pivot[1]);
  };
  const pad = 24;
  // Freeport: the old station at scale 2 beside the port at 1x.
  {
    const old = sprite('station.compact.freeport');
    const oldBig = old.raster.scaled(2);
    const portW = 560;
    const portH = 660;
    const pair = new Raster(oldBig.width + portW + pad * 3, Math.max(oldBig.height, portH) + pad * 2 + 12);
    pair.fill(BG);
    over(pair, oldBig, pad, pad + 12 + Math.floor((portH - oldBig.height) / 2));
    drawFreeport(pair, pad * 2 + oldBig.width + portW / 2, pad + 12 + portH / 2);
    drawText(pair, 'OLD FREEPORT - SCALE 2', pad, 8, INK);
    drawText(pair, 'NEW FREEPORT PORT - SCALE 1', pad * 2 + oldBig.width, 8, INK);
    writeFileSync(join(OUT, 'freeport-old-new-1x.png'), pair.toPng());
    writeFileSync(join(OUT, 'freeport-old-new-2x.png'), pair.scaled(2).toPng());
    log.push(`sheets: old Freeport ${old.raster.width}x${old.raster.height} (x2 = ${oldBig.width}x${oldBig.height}), port body ${sprite(FREEPORT.sprite).raster.width}x${sprite(FREEPORT.sprite).raster.height} plus yoke and bollards`);
  }
  // The Ninth: the old sanctum (bubble 88) beside the port (bubble 176), both at 1x as drawn.
  {
    const old = sprite('station.sanctum.ninth');
    const w = 88 * 2 + 400 + pad * 3 + 40;
    const h = 176 * 2 + 140 + pad * 2 + 12;
    const pair = new Raster(w, h);
    pair.fill(BG);
    const ocx = pad + 88;
    const cy = pad + 12 + 190;
    over(pair, old.raster, ocx - old.pivot[0], cy - old.pivot[1]);
    rim(pair, ocx, cy, 88);
    drawNinth(pair, pad * 2 + 176 + 220, cy);
    drawText(pair, 'OLD NINTH - BUBBLE 176', pad, 8, INK);
    drawText(pair, 'NEW NINTH PORT - BUBBLE 352', pad * 2 + 176 + 20, 8, INK);
    writeFileSync(join(OUT, 'ninth-old-new-1x.png'), pair.toPng());
    writeFileSync(join(OUT, 'ninth-old-new-2x.png'), pair.scaled(2).toPng());
  }
  // Scale: a Kestrel, a Titan and a Dominion at their berths (whole quarter turns).
  const scaleSheet = (tag: string, st: StationDef, draw: (dst: Raster, cx: number, cy: number) => void, berths: [string, string][], w: number, h: number, cx: number, cy: number, title: string): void => {
    const sheet = new Raster(w, h);
    sheet.fill(BG);
    draw(sheet, cx, cy);
    for (const [hullId, berthId] of berths) {
      const b = st.berths.find((x) => x.id === berthId)!;
      const hull = content.hulls.get(hullId)!;
      const sp = sprite(hull.sprite);
      const q = Math.round(b.heading / (Math.PI / 2));
      const t = turn(sp.raster, sp.pivot, q);
      over(sheet, t.r, cx + Math.round(b.x) - t.pivot[0], cy + Math.round(b.y) - t.pivot[1]);
      log.push(`scale sheet ${tag}: ${hull.name} (${hull.class}, ${sp.raster.width}x${sp.raster.height}) at ${b.name} (${b.x},${b.y}) turned ${q} quarter(s)`);
    }
    drawText(sheet, title, 8, 8, INK);
    writeFileSync(join(OUT, `${tag}-scale-1x.png`), sheet.toPng());
    writeFileSync(join(OUT, `${tag}-scale-2x.png`), sheet.scaled(2).toPng());
  };
  scaleSheet('freeport', FP, drawFreeport, [[KESTREL, 'berth.freeport.spar-11'], [TITAN, FREEPORT.portHold.berth], [DOMINION, FREEPORT.yoke.berth]], 640, 1240, 320, 660, 'FREEPORT - KESTREL AT SPAR 11 - TITAN AT PORT HOLD - DOMINION AT THE YOKE');
  scaleSheet('ninth', NN, drawNinth, [[KESTREL, NINTH.landing.berth], [TITAN, NINTH.westFace.berth], [DOMINION, NINTH.eastFace.berth]], 640, 820, 260, 230, 'NINTH - KESTREL AT THE LANDING - TITAN WEST FACE - DOMINION EAST FACE');
}

async function main(): Promise<void> {
  const log: string[] = [];
  const errors: string[] = [];
  if (process.env['QA_STEP'] !== 'sheets') {
    const port = await freePort();
    BASE = `http://127.0.0.1:${port}/`;
    const server = spawn(process.execPath, [VITE, 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
    try {
      await waitForServer(server);
      const browser = await chromium.launch();
      for (const p of PORTS) {
        if (process.env['QA_STATION'] !== undefined && process.env['QA_STATION'] !== p.tag) continue;
        for (const d of DEVICES) {
          if (process.env['QA_ONLY'] !== undefined && process.env['QA_ONLY'] !== d.name) continue;
          const steps: [string, () => Promise<void>][] = [
            ['dock', () => dockAndUndock(browser, p, d, log, errors)],
            ['skip', () => skips(browser, p, d, log, errors)],
            ['heavy', () => bigShip(browser, p, d, TITAN, p.heavy, '9-heavy', log, errors)],
            ['capital', () => bigShip(browser, p, d, DOMINION, p.capital, '10-capital', log, errors)],
            ['hand', () => byHand(browser, p, d, log, errors)],
          ];
          for (const [name, step] of steps) {
            if (process.env['QA_STEP'] !== undefined && process.env['QA_STEP'] !== name) continue;
            try {
              await step();
            } catch (e) {
              log.push(`${p.tag} ${d.name} ${name}: FAILED ${(e as Error).message.split('\n')[0]}`);
            }
          }
        }
      }
      await browser.close();
    } finally {
      server.kill();
    }
  }
  sheets(log);
  log.push(errors.length === 0 ? 'console errors: none' : `console errors: ${errors.join(' | ')}`);
  writeFileSync(join(OUT, process.env['QA_STEP'] === undefined ? 'capture-log.txt' : `capture-log-${process.env['QA_STEP']}.txt`), log.join('\n') + '\n');
  console.log(log.join('\n'));
}

await main();
