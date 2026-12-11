/**
 * node tools/qa/m7-station-05-capture.ts [out-dir] [frames-dir]   (requires a prior `npm run build`)
 *
 * M7-STATION-05 evidence: Procession Watch and Farwatch Lab as ports, in the running game (not `npm run qa:capture`),
 * the same way as tools/qa/m7-station-03-capture.ts: the production build in headless Chromium on a free port, a real
 * save put on the page's IndexedDB first. Two windows: a phone (844x390, touch, 2x pixels) and a PC (1280x720, mouse and
 * keys). For each port (`procession-`, `farwatch-` before every file name), in each window:
 *   0 the sprite atlas as the game loaded it: both pages joined into 'sprites', no registry sprite without a frame;
 *   1 the approach: a Kestrel out of reach, the station selected (DOCK greyed);
 *   2 the prompt in reach: DOCK live, the card line names the berth;
 *   3 DOCK: frames of the autopilot every ~110 ms until docked (line-up, enter, lock); 4 docked; 5 UNDOCK; 6 clear;
 *   7 SKIP part way in; 8 UNDOCK then SKIP;
 *   9 a Titan (class H) to First in Line or the Padded Bay, its frame in the enter and the lock;
 *  10 a Dominion (class C) to the Long Line or the Standoff, its frame in the enter and the lock;
 *  11 a hand dock: a Kestrel creeping nose-first into a pier's or a cradle's mouth, caught by the capture zone.
 * And `ninth-landing-*`: a Kestrel's autopilot onto the Ninth's Inner Landing with the new docking view aim (the tower
 * stays in view), its enter and lock.
 * Then, offline from the art build: `<port>-old-new-1x.png` / `-2x.png` (the old station at its in-game scale 2 beside
 * the port at 1x, each header over its own column) and `<port>-scale-1x.png` / `-2x.png` (a Kestrel, a Mule, a Titan and
 * a Dominion at their berth poses; quarter-turn berths turned in whole quarter turns, the Padded Bay's 30 degree heavy
 * turned pixel for pixel, nearest neighbour, as the game turns it). Frames go to `frames-dir` as `<tag>/NNN.png` with
 * `times.json`; then `python3 -I tools/qa/station-pilot-gif.py <frames-dir> <out-dir>`. Logs card lines, phases, the
 * atlas check and console errors to `capture-log.txt`. Read-only. QA_PORT overrides the free port; QA_ONLY (phone|pc),
 * QA_STATION (procession|farwatch|ninth) and QA_STEP narrow the run (QA_STEP=sheets: the offline sheets only); QA_NOFILM
 * skips the big ships' GIF frames (a phone screenshot is slow, and the half-second lock can pass while one is taken). Browser
 * emulation is not device verification (masterplan §16.1).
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
import { FARWATCH_LAB, FARWATCH_LAB_KIT, bayBerth, cradleBerth, standoffBerth } from '../../src/render/ports/farwatch-lab.ts';
import { NINTH } from '../../src/render/ports/ninth.ts';
import { PROCESSION_WATCH, PROCESSION_WATCH_KIT, pierBerth } from '../../src/render/ports/procession-watch.ts';
import type { StationKit } from '../../src/render/station-life.ts';
import { buildArt } from '../art/lib/build.ts';
import { drawText, textWidth } from '../art/lib/pixel-font.ts';
import { Raster, type Rgba } from '../art/lib/raster.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-station-05'));
const FRAMES = resolve(process.argv[3] ?? mkdtempSync(join(tmpdir(), 'station-05-')));
const SHEETS_ONLY = process.env['QA_STEP'] === 'sheets';
if (!SHEETS_ONLY && !existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const VITE = join(dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin/vite.js');
const content = bundledContent();
const KESTREL = 'hull.union.kestrel';
const MULE = 'hull.union.mule';
const TITAN = 'hull.union.titan';
const DOMINION = 'hull.helix.dominion';
const STAMP = Date.UTC(2026, 11, 10);

interface Port {
  readonly tag: 'procession' | 'farwatch' | 'ninth';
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
const PW = station('sector.pale.comet-approach', 'station.pale.procession-watch');
const FW = station('sector.nacre.farwatch', 'station.nacre.farwatch-lab');
const NN = station('sector.drift.glass-shoal', 'station.drift.ninth');
const PORTS: readonly Port[] = [
  // East of the Watch, off Pier 2's mouth: the east piers, the hall, the mast and the upper sacs in view.
  { tag: 'procession', sector: 'sector.pale.comet-approach', st: PW, prompt: { x: PW.x + 360, y: PW.y + 40 }, hand: pierBerth(PROCESSION_WATCH.piers[2]!).id, heavy: 100, capital: 290 },
  // South-east of the Lab, toward the arm: the cradles, the dome and the padded bay in view.
  { tag: 'farwatch', sector: 'sector.nacre.farwatch', st: FW, prompt: { x: FW.x + 260, y: FW.y + 300 }, hand: cradleBerth(FARWATCH_LAB.cradles[0]!).id, heavy: 30, capital: 90 },
  // East of the Ninth's bubble, as batch 3's re-run: the autopilot goes round to the gate and lands; the view now aims up.
  { tag: 'ninth', sector: 'sector.drift.glass-shoal', st: NN, prompt: { x: NN.x + 230, y: NN.y + 40 }, hand: NINTH.landing.berth, heavy: 105, capital: 45 },
];

let n = 0;
function must(s: GameState, body: Record<string, unknown>): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.m7-station-05.${n++}` } as unknown as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}

/** Past the tutorial (every lesson learned), the Drift, Kepler, the Pale and Nacre open, in the port's sector, flying `hull`. */
function flying(p: Port, hullId: string): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  const open = ['deed.first-claim', 'unlock.cinder', 'unlock.drift', 'unlock.kepler', 'unlock.pale', 'unlock.nacre', 'seen.station.drift.ninth'];
  s = { ...s, flags: { ...s.flags, ...Object.fromEntries(open.map((f) => [f, true])) }, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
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

/** The sprite atlas as the game loaded it (main.ts `beltbornSprites`): every page joined, no sprite without a frame. */
async function atlasCheck(s: Session, p: Port, d: Device, log: string[]): Promise<void> {
  const a = await s.page.evaluate(() => (window as unknown as { beltbornSprites: () => { sources: number; missing: string[]; perSource: number[] } }).beltbornSprites());
  log.push(`${p.tag} ${d.name} 0 atlas: ${a.sources} source(s), frames per source ${a.perSource.join(' + ')}; registry sprites without a frame: ${a.missing.length === 0 ? 'none' : a.missing.join(', ')}`);
}

async function dockAndUndock(browser: Browser, p: Port, d: Device, log: string[], errors: string[]): Promise<void> {
  const st = p.st;
  {
    const at = { x: st.x - 60, y: st.y + st.dockRadius + 150 };
    const s = await open(browser, p, d, flightSave(p, KESTREL, at, st.id), errors, `${p.tag} ${d.name} approach`);
    await wait(600);
    await atlasCheck(s, p, d, log);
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
  let berth = '?';
  const run = await film(s.page, d.name === 'phone' && process.env['QA_NOFILM'] === undefined ? join(FRAMES, `${p.tag}-${tag}-${d.name}`) : null, 9000, (x) => x.dockedAt !== null, async (x) => {
    const ph = dockingPhase(x);
    if (x.docking !== null) berth = x.docking.berth.id ?? 'apron';
    if (!entered && ph !== null && ph.phase === 'enter' && ph.u > 0.3) {
      entered = true;
      await s.shot(`${tag}-enter`);
    }
    if (!locked && ph !== null && ph.phase === 'lock') {
      locked = true;
      await s.shot(`${tag}-lock`);
    }
  });
  log.push(`${p.tag} ${d.name} ${tag}: berth ${berth} ${(await live(s.page)).dockedAt === null ? '(not docked)' : '(docked)'}; phases ${run.phases.join(' > ')}; ${run.ticks} ticks (${(run.ticks / 30).toFixed(2)} s of game); lock frame ${locked ? 'taken' : 'MISSED'}`);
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

/** The Ninth's Inner Landing with the docking view's new aim (NINTH_KIT.dockCamera): the enter and the lock. */
async function ninthLanding(browser: Browser, p: Port, d: Device, log: string[], errors: string[]): Promise<void> {
  const s = await open(browser, p, d, flightSave(p, KESTREL, p.prompt, p.st.id), errors, `${p.tag} ${d.name} landing`);
  await wait(500);
  await s.act('dock');
  const seen = new Set<string>();
  const run = await film(s.page, d.name === 'phone' && process.env['QA_NOFILM'] === undefined ? join(FRAMES, `${p.tag}-landing-${d.name}`) : null, 9000, (x) => x.dockedAt !== null, async (x) => {
    const ph = dockingPhase(x);
    const key = ph === null ? '' : ph.phase === 'enter' && ph.u > 0.5 ? 'enter' : ph.phase === 'lock' ? 'lock' : '';
    if (key !== '' && !seen.has(key)) {
      seen.add(key);
      await s.shot(`landing-${key}`);
      const tower = await s.page.evaluate(([x, y]) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(x!, y!), [p.st.x, p.st.y]);
      log.push(`${p.tag} ${d.name} landing ${key}: the tower's foot (station centre) on screen at ${Math.round(tower.x)},${Math.round(tower.y)} of ${d.width}x${d.height}`);
    }
  });
  log.push(`${p.tag} ${d.name} landing: phases ${run.phases.join(' > ')}; ${run.ticks} ticks`);
  await s.context.close();
}

// ---- Static sheets from the art build ----

const BG: Rgba = [8, 13, 25, 255];
const INK: Rgba = [167, 187, 196, 255];

function over(dst: Raster, src: Raster, dx: number, dy: number): void {
  for (let y = 0; y < src.height; y++)
    for (let x = 0; x < src.width; x++) if (src.alpha(x, y) !== 0 && dst.inBounds(dx + x, dy + y)) dst.set(dx + x, dy + y, src.get(x, y));
}
/** A sprite turned by `heading` (radians, clockwise) about its pivot, nearest neighbour (as the game turns it), at (cx, cy). */
function overTurned(dst: Raster, src: Raster, pivot: readonly [number, number], heading: number, cx: number, cy: number): void {
  const q = Math.round(heading / (Math.PI / 2));
  const exact = Math.abs(heading - q * (Math.PI / 2)) < 1e-6;
  const a = exact ? q * (Math.PI / 2) : heading;
  const [c, s] = [Math.round(Math.cos(a) * 1e9) / 1e9, Math.round(Math.sin(a) * 1e9) / 1e9];
  const r = Math.ceil(Math.hypot(src.width, src.height));
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++) {
      // Destination pixel centre back into the sprite (inverse turn).
      const dx = x + 0.5;
      const dy = y + 0.5;
      const sx = Math.floor(dx * c + dy * s + pivot[0]);
      const sy = Math.floor(-dx * s + dy * c + pivot[1]);
      if (sx < 0 || sy < 0 || sx >= src.width || sy >= src.height || src.alpha(sx, sy) === 0) continue;
      if (dst.inBounds(cx + x, cy + y)) dst.set(cx + x, cy + y, src.get(sx, sy));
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
  // A port as the game draws it at rest: its body and its always-shown parts (Farwatch's buoy), and its moored ship.
  const drawPort = (kit: StationKit, st: StationDef) => (dst: Raster, cx: number, cy: number): void => {
    const body = sprite(kit.sprite);
    over(dst, body.raster, cx - body.pivot[0], cy - body.pivot[1]);
    for (const s of kit.shows ?? []) {
      const part = sprite(s.sprite);
      over(dst, part.raster, cx + s.at[0] - part.pivot[0], cy + s.at[1] - part.pivot[1]);
    }
    for (const dish of kit.dishes ?? []) {
      const part = sprite(dish.sprite);
      over(dst, part.raster, cx + dish.at[0] - part.pivot[0], cy + dish.at[1] - part.pivot[1]);
    }
    for (const c of kit.clamps) {
      const part = sprite(c.sprite);
      overTurned(dst, part.raster, part.pivot, c.dir, cx + Math.round(c.at[0]), cy + Math.round(c.at[1]));
    }
    if (kit.moored) {
      const b = st.berths.find((x) => x.id === kit.moored!.berth)!;
      const m = sprite(kit.moored.sprite);
      overTurned(dst, m.raster, m.pivot, b.heading, cx + Math.round(b.x), cy + Math.round(b.y));
    }
  };
  const pad = 24;
  const pair = (tag: string, oldId: string, kit: StationKit, st: StationDef, portW: number, portH: number, cx: number, cy: number, oldTitle: string, newTitle: string): void => {
    const old = sprite(oldId);
    const oldBig = old.raster.scaled(2);
    // Each header over its own column: the old column is as wide as its header if that is wider than the picture.
    const oldW = Math.max(oldBig.width, textWidth(oldTitle) + 8);
    const sheet = new Raster(oldW + portW + pad * 3, Math.max(oldBig.height, portH) + pad * 2 + 12);
    sheet.fill(BG);
    over(sheet, oldBig, pad + Math.floor((oldW - oldBig.width) / 2), pad + 12 + Math.floor((portH - oldBig.height) / 2));
    drawPort(kit, st)(sheet, pad * 2 + oldW + cx, pad + 12 + cy);
    drawText(sheet, oldTitle, pad, 8, INK);
    drawText(sheet, newTitle, pad * 2 + oldW, 8, INK);
    writeFileSync(join(OUT, `${tag}-old-new-1x.png`), sheet.toPng());
    writeFileSync(join(OUT, `${tag}-old-new-2x.png`), sheet.scaled(2).toPng());
    const body = sprite(kit.sprite);
    log.push(`sheets ${tag}: old ${oldId} ${old.raster.width}x${old.raster.height} (x2 = ${oldBig.width}x${oldBig.height}), port body ${body.raster.width}x${body.raster.height}; sheet ${sheet.width}x${sheet.height}`);
  };
  pair('procession', 'station.choir.procession-watch', PROCESSION_WATCH_KIT, PW, 440, 580, 220, 262, 'OLD PROCESSION WATCH - SCALE 2', 'NEW PROCESSION WATCH PORT - SCALE 1');
  pair('farwatch', 'station.farwatch.lab', FARWATCH_LAB_KIT, FW, 540, 560, 220, 190, 'OLD FARWATCH LAB - SCALE 2', 'NEW FARWATCH LAB PORT - SCALE 1');
  // Scale: a Kestrel, a Mule, a Titan and a Dominion at their berths, as the game turns them.
  const scaleSheet = (tag: string, st: StationDef, kit: StationKit, berths: [string, string][], w: number, h: number, cx: number, cy: number, titles: string[]): void => {
    const sheet = new Raster(w, h);
    sheet.fill(BG);
    const { moored, ...quiet } = kit; // the scale sheet leaves the berths free
    void moored;
    drawPort(quiet, st)(sheet, cx, cy);
    for (const [hullId, berthId] of berths) {
      const b = st.berths.find((x) => x.id === berthId)!;
      const hull = content.hulls.get(hullId)!;
      const sp = sprite(hull.sprite);
      overTurned(sheet, sp.raster, sp.pivot, b.heading, cx + Math.round(b.x), cy + Math.round(b.y));
      log.push(`scale sheet ${tag}: ${hull.name} (${hull.class}, ${sp.raster.width}x${sp.raster.height}) at ${b.name} (${b.x},${b.y}) heading ${b.heading.toFixed(4)}`);
    }
    titles.forEach((t, i) => drawText(sheet, t, 8, 8 + i * 10, INK));
    writeFileSync(join(OUT, `${tag}-scale-1x.png`), sheet.toPng());
    writeFileSync(join(OUT, `${tag}-scale-2x.png`), sheet.scaled(2).toPng());
  };
  const pier = (i: number): string => pierBerth(PROCESSION_WATCH.piers[i]!).id;
  scaleSheet('procession', PW, PROCESSION_WATCH_KIT, [[KESTREL, pier(1)], [MULE, pier(4)], [TITAN, PROCESSION_WATCH.first.berth], [DOMINION, PROCESSION_WATCH.line.berth]], 640, 1080, 320, 560, ['PROCESSION WATCH - KESTREL AT PIER 2 - MULE AT PIER 5', 'TITAN FIRST IN LINE - DOMINION ON THE LONG LINE']);
  const cradle = (i: number): string => cradleBerth(FARWATCH_LAB.cradles[i]!).id;
  scaleSheet('farwatch', FW, FARWATCH_LAB_KIT, [[KESTREL, cradle(0)], [MULE, cradle(3)], [TITAN, bayBerth().id], [DOMINION, standoffBerth().id]], 640, 900, 300, 240, ['FARWATCH LAB - KESTREL IN CRADLE 1 - MULE IN CRADLE 4', 'TITAN IN THE PADDED BAY - DOMINION AT THE STANDOFF']);
}

async function main(): Promise<void> {
  const log: string[] = [];
  const errors: string[] = [];
  if (!SHEETS_ONLY) {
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
          const steps: [string, () => Promise<void>][] =
            p.tag === 'ninth'
              ? [['landing', () => ninthLanding(browser, p, d, log, errors)]]
              : [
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
  if (process.env['QA_STEP'] === undefined || SHEETS_ONLY) sheets(log);
  log.push(errors.length === 0 ? 'console errors: none' : `console errors: ${errors.join(' | ')}`);
  writeFileSync(join(OUT, process.env['QA_STEP'] === undefined ? 'capture-log.txt' : `capture-log-${process.env['QA_STEP']}.txt`), log.join('\n') + '\n');
  console.log(log.join('\n'));
}

await main();
