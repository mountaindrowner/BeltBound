/**
 * node tools/qa/m7-station-01-capture.ts [out-dir] [frames-dir]   (requires a prior `npm run build`)
 *
 * M7-STATION-01 evidence: Crown Watch and Crossing Customs as ports, in the running game (not `npm run qa:capture`),
 * the same way as tools/qa/m7-station-pilot-capture.ts: the production build in headless Chromium on a free port, a
 * real save put on the page's IndexedDB first. Two windows: a phone (844x390, touch, 2x pixels) and a PC (1280x720,
 * mouse and keys). For each station, in each window:
 *   1 the approach: a Kestrel out of reach, the station selected (DOCK greyed, "Fly closer");
 *   2 the prompt in reach: DOCK live, the card line names the berth;
 *   3 DOCK (tap / E): frames of the autopilot until docked (line-up, enter, lock); 4 docked;
 *   5 UNDOCK: frames of the ship leaving (out of a bay, or on through a lane's exit); 6 clear;
 *   7 SKIP while docking, 8 SKIP while leaving;
 *   9 a Titan (class H) at its berth, its frame in the lock;
 *  10 a Dominion (class C) at its external clamp, its frame in the lock (and a frame moored, the parts working);
 *  11 a hand dock: a Kestrel creeping nose-first into a mouth, caught by the capture zone.
 * Crown Watch is also shown with its marks (mission 4.1 and 4.2 done): the shelves full and the hoist working, the
 * beacon's plain blink (12-marks).
 * Then, offline from the art build (tools/art/lib/build.ts, as `art:compile` makes it), per station:
 *  - `<station>-old-new-1x.png` and `-2x.png`: the old sprite at its old in-game scale 2 beside the port at scale 1;
 *  - `<station>-scale-1x.png` and `-2x.png`: the port with an S, an H and a C hull at their berth poses.
 * Frames for the GIFs go to `frames-dir` (default: a temp folder) as `<station>-<device>-<run>/NNN.png` with
 * `times.json`; then `python3 -I tools/qa/station-pilot-gif.py <frames-dir> <out-dir>`. Logs the card line, actions,
 * phases and console errors to `capture-log.txt`. Read-only: saves are built through the game's own pure functions;
 * the page is watched through ?e2e=1 (`beltbornState`). QA_PORT overrides the free port; QA_ONLY (phone|pc),
 * QA_STATION (crown-watch|crossing-customs) and QA_STEP narrow a run. Browser emulation is not device verification
 * (masterplan §16.1).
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
import { CROWN_MARKS } from '../../src/render/ports/crown-watch.ts';
import { STATION_KITS, type StationKit } from '../../src/render/station-life.ts';
import { buildArt } from '../art/lib/build.ts';
import { drawText } from '../art/lib/pixel-font.ts';
import { Raster, type Rgba } from '../art/lib/raster.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-station-01'));
const FRAMES = resolve(process.argv[3] ?? mkdtempSync(join(tmpdir(), 'station-01-')));
if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const VITE = join(dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin/vite.js');
const content = bundledContent();
const KESTREL = 'hull.union.kestrel';
const TITAN = 'hull.union.titan';
const DOMINION = 'hull.helix.dominion';
const STAMP = Date.UTC(2026, 11, 10);

interface Port {
  readonly key: 'crown-watch' | 'crossing-customs';
  readonly sector: string;
  readonly st: StationDef;
  readonly kit: StationKit;
  readonly old: string;
  /** Where the Kestrel waits in reach for the prompt (offset from the centre) and the heading it faces. */
  readonly prompt: readonly [number, number, number];
  /** Bearings (screen degrees, 0 east, 90 south) for the heavy and the capital. */
  readonly heavy: number;
  readonly capital: number;
  /** The hand dock: the berth, the offset back from its mouth, and the key that keeps it creeping in. */
  readonly hand: { readonly berth: string; readonly key: 'KeyW' | 'KeyD'; readonly back: readonly [number, number]; readonly v: readonly [number, number]; readonly heading: number };
  /** The scale sheet: hull, where (a berth id, or a station-local point), heading in quarter turns. */
  readonly sheet: readonly { readonly hull: string; readonly berth?: string; readonly at?: readonly [number, number]; readonly q?: number; readonly label: string }[];
}

const station = (sector: string, id: string): StationDef => content.sectors.get(sector)!.stations.find((s) => s.id === id)!;
const CW = station('sector.kepler.ore-crown', 'station.kepler.crown-watch');
const CC = station('sector.kepler.narrow-crossing', 'station.kepler.crossing-customs');
const PORTS: readonly Port[] = [
  {
    key: 'crown-watch',
    sector: 'sector.kepler.ore-crown',
    st: CW,
    kit: STATION_KITS[CW.sprite]!,
    old: 'station.union.dock-nine',
    prompt: [47, 250, 0],
    heavy: 30,
    capital: 250,
    hand: { berth: 'berth.crown-watch.bay-one', key: 'KeyW', back: [0, 60], v: [0, -20], heading: 0 },
    sheet: [
      { hull: KESTREL, berth: 'berth.crown-watch.bay-one', label: 'KESTREL IN BAY ONE' },
      { hull: TITAN, berth: 'berth.crown-watch.shelf-berth', label: 'TITAN AT THE SHELF BERTH' },
      { hull: DOMINION, berth: 'berth.crown-watch.far-clamp', label: 'DOMINION AT THE FAR CLAMP' },
    ],
  },
  {
    key: 'crossing-customs',
    sector: 'sector.kepler.narrow-crossing',
    st: CC,
    kit: STATION_KITS[CC.sprite]!,
    old: 'station.helix.checkpoint',
    prompt: [-330, 120, Math.PI / 2],
    heavy: 180,
    capital: 90,
    hand: { berth: 'berth.crossing-customs.lane', key: 'KeyD', back: [-60, 0], v: [20, 0], heading: Math.PI / 2 },
    sheet: [
      { hull: TITAN, berth: 'berth.crossing-customs.lane', label: 'TITAN IN THE LANE' },
      { hull: KESTREL, at: [-198, 120], q: 1, label: 'KESTREL IN THE QUEUE' },
      { hull: DOMINION, berth: 'berth.crossing-customs.boom', label: 'DOMINION AT THE BOOM' },
    ],
  },
];

let n = 0;
function must(s: GameState, body: Record<string, unknown>): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.m7-station-01.${n++}` } as unknown as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}

/** A real save: past the tutorial, in the port's sector, flying `hull` at a spot, raids held off; `marks` completes missions (render marks only). */
function flightSave(p: Port, hullId: string, ship: { x: number; y: number; vx?: number; vy?: number; heading?: number }, target: string | null, marks: readonly string[] = []): string {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  s = { ...s, flags: { ...s.flags, 'deed.first-claim': true, 'unlock.cinder': true }, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
  if (s.sectorId !== p.sector) s = enterSector(content, s, p.sector, ship.x, ship.y, 0, []);
  const hull = content.hulls.get(hullId)!;
  if (s.hullId !== hullId) s = { ...s, hullId, shipName: hull.name, fit: {}, fitVersion: s.fitVersion + 1 };
  if (marks.length > 0) s = { ...s, missions: { ...s.missions, completed: [...new Set([...s.missions.completed, ...marks])] } };
  s = {
    ...s,
    combat: { ...s.combat, hull: hull.base.hull * 1000, shield: hull.base.shield * 1000 },
    encounter: { ...s.encounter, nextSpawnTick: null },
    ship: { x: ship.x, y: ship.y, vx: ship.vx ?? 0, vy: ship.vy ?? 0, heading: ship.heading ?? 0, throttle: 0, spin: 0 },
    target,
  };
  return encodeSave({ ...s, wallClockMs: STAMP }, 3, STAMP, content);
}

/** A point in the dock reach, clear of every hull circle by the ship's radius, nearest the given bearing. */
function openPoint(st: StationDef, hullId: string, bearingDeg: number): { x: number; y: number } {
  const radius = content.hulls.get(hullId)!.collisionRadius;
  for (const d of [st.dockRadius - 20, st.dockRadius - 50, hullReach(st) + radius + 10])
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
  readonly act: (kind: string) => Promise<void>;
  readonly card: () => Promise<string>;
}

async function open(browser: Browser, p: Port, d: Device, save: string, errors: string[], tag: string): Promise<Session> {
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
      await page.screenshot({ path: join(OUT, `${p.key}-${name}-${d.name}.png`) });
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
    const at = { x: st.x + p.prompt[0], y: st.y + st.dockRadius + 150 };
    const s = await open(browser, p, d, flightSave(p, KESTREL, at, st.id), errors, `${p.key} ${d.name} approach`);
    await wait(600);
    await s.shot('1-approach');
    log.push(`${p.key} ${d.name} 1 approach at ${at.x},${at.y}: ${await s.card()}`);
    await s.context.close();
  }
  const at = { x: st.x + p.prompt[0], y: st.y + p.prompt[1], heading: p.prompt[2] };
  const s = await open(browser, p, d, flightSave(p, KESTREL, at, st.id), errors, `${p.key} ${d.name} dock`);
  await wait(500);
  await s.shot('2-prompt');
  log.push(`${p.key} ${d.name} 2 prompt at ${at.x},${at.y}: ${await s.card()}`);
  await s.act('dock');
  const seen = new Set<string>();
  const dock = await film(s.page, join(FRAMES, `${p.key}-${d.name}-dock`), 9000, (x) => x.dockedAt !== null, async (x) => {
    const ph = phaseOf(x);
    if (!seen.has(ph) && ph.startsWith('dock:')) {
      seen.add(ph);
      await s.shot(`3-auto-${ph.slice(5)}`);
    }
  });
  log.push(`${p.key} ${d.name} 3 autopilot: phases ${dock.phases.join(' > ')}; ${dock.ticks} ticks (${(dock.ticks / 30).toFixed(2)} s of game), ${(dock.ms / 1000).toFixed(2)} s of wall time`);
  await wait(900);
  await s.shot('4-docked');
  const docked = await live(s.page);
  log.push(`${p.key} ${d.name} 4 docked at ${docked.dockedAt}, ship ${Math.round(docked.ship.x)},${Math.round(docked.ship.y)}`);
  await s.press('#btn-undock');
  let mid = false;
  const out = await film(s.page, join(FRAMES, `${p.key}-${d.name}-undock`), 6000, (x) => x.docking === null && x.dockedAt === null, async (x) => {
    if (!mid && dockingPhase(x)?.phase === 'out' && (dockingPhase(x)?.u ?? 0) > 0.4) {
      mid = true;
      await s.shot('5-undock');
    }
  });
  await wait(400);
  await s.shot('6-clear');
  const free = await live(s.page);
  log.push(`${p.key} ${d.name} 5-6 undock: phases ${out.phases.join(' > ')}; ${out.ticks} ticks; ship at ${Math.round(free.ship.x)},${Math.round(free.ship.y)} heading ${free.ship.heading.toFixed(2)}`);
  await s.context.close();
}

async function skips(browser: Browser, p: Port, d: Device, log: string[], errors: string[]): Promise<void> {
  const at = openPoint(p.st, KESTREL, 100);
  const s = await open(browser, p, d, flightSave(p, KESTREL, at, p.st.id), errors, `${p.key} ${d.name} skip`);
  await wait(400);
  await s.act('dock');
  await wait(800);
  await s.shot('7a-skip-button');
  log.push(`${p.key} ${d.name} 7a docking ${phaseOf(await live(s.page))}: ${await s.card()}`);
  await s.act('skip-dock');
  await wait(500);
  await s.shot('7b-skipped');
  const after = await live(s.page);
  log.push(`${p.key} ${d.name} 7b after SKIP: ${phaseOf(after)} (docked ${after.dockedAt})`);
  await s.press('#btn-undock');
  await wait(400);
  await s.shot('8a-undock-skip-button');
  log.push(`${p.key} ${d.name} 8a undocking ${phaseOf(await live(s.page))}: ${await s.card()}`);
  await s.act('skip-dock');
  await wait(400);
  await s.shot('8b-undock-skipped');
  const gone = await live(s.page);
  log.push(`${p.key} ${d.name} 8b after SKIP: ${phaseOf(gone)} at ${Math.round(gone.ship.x)},${Math.round(gone.ship.y)}`);
  await s.context.close();
}

async function bigShip(browser: Browser, p: Port, d: Device, hullId: string, bearing: number, tag: string, log: string[], errors: string[]): Promise<void> {
  const at = openPoint(p.st, hullId, bearing);
  const s = await open(browser, p, d, flightSave(p, hullId, at, p.st.id), errors, `${p.key} ${d.name} ${tag}`);
  await wait(500);
  log.push(`${p.key} ${d.name} ${tag} prompt at ${at.x},${at.y}: ${await s.card()}`);
  await s.act('dock');
  // The end of the enter and the start of the lock (the station screen opens once docked, over the view).
  let entering = false;
  let locked = false;
  const run = await film(s.page, d.name === 'phone' ? join(FRAMES, `${p.key}-${d.name}-${tag}`) : null, 9000, (x) => x.dockedAt !== null, async (x) => {
    const ph = dockingPhase(x);
    if (!entering && ph !== null && ph.phase === 'enter' && ph.u > 0.6) {
      entering = true;
      await s.shot(`${tag}-enter`);
    }
    if (!locked && ph !== null && ph.phase === 'lock') {
      locked = true;
      await s.shot(`${tag}-lock`);
    }
  });
  log.push(`${p.key} ${d.name} ${tag}: phases ${run.phases.join(' > ')}; ${run.ticks} ticks (${(run.ticks / 30).toFixed(2)} s of game); lock frame ${locked ? 'taken' : 'MISSED'}`);
  await s.context.close();
}

async function byHand(browser: Browser, p: Port, d: Device, log: string[], errors: string[]): Promise<void> {
  const b = p.st.berths.find((x) => x.id === p.hand.berth)!;
  const mouth = { x: p.st.x + b.mouthX, y: p.st.y + b.mouthY };
  const start = { x: mouth.x + p.hand.back[0], y: mouth.y + p.hand.back[1], vx: p.hand.v[0], vy: p.hand.v[1], heading: p.hand.heading };
  const s = await open(browser, p, d, flightSave(p, KESTREL, start, null), errors, `${p.key} ${d.name} hand`);
  let started = '';
  let burning = false;
  const run = await film(s.page, null, 9000, (x) => x.dockedAt !== null, async (x) => {
    const slow = Math.hypot(x.ship.vx, x.ship.vy) < 16;
    if (x.docking === null && slow !== burning) {
      burning = slow;
      if (slow) await s.page.keyboard.down(p.hand.key);
      else await s.page.keyboard.up(p.hand.key);
    }
    if (x.docking !== null && burning) {
      burning = false;
      await s.page.keyboard.up(p.hand.key);
    }
    if (started === '' && x.docking !== null) {
      started = `${x.docking.kind}/${x.docking.mode} into ${x.docking.berth.id}`;
      await s.shot('11a-hand-caught');
    }
  });
  await wait(400);
  await s.shot('11b-hand-docked');
  const end = await live(s.page);
  log.push(`${p.key} ${d.name} 11 hand dock (short burns from ${Math.hypot(...p.hand.back)} back of ${b.name}'s mouth): ${started || 'NOT CAUGHT'}; phases ${run.phases.join(' > ')}; ${run.ticks} ticks; ship at ${Math.round(end.ship.x)},${Math.round(end.ship.y)}`);
  await s.context.close();
}

/** Crown Watch with its marks: the deed won and the supply line landed (shelves full, hoist at work, plain beacon). */
async function marks(browser: Browser, p: Port, d: Device, log: string[], errors: string[]): Promise<void> {
  if (p.key !== 'crown-watch') return;
  const at = { x: p.st.x + 120, y: p.st.y + 60 };
  const s = await open(browser, p, d, flightSave(p, KESTREL, at, null, [CROWN_MARKS.settled, CROWN_MARKS.supplied]), errors, `${p.key} ${d.name} marks`);
  await wait(4000);
  await s.shot('12-marks');
  log.push(`${p.key} ${d.name} 12 marks (${CROWN_MARKS.settled}, ${CROWN_MARKS.supplied} done) at ${at.x},${at.y}`);
  await s.context.close();
}

// ---- Static sheets from the art build ----

const BG: Rgba = [8, 13, 25, 255];
const INK: Rgba = [167, 187, 196, 255];

function over(dst: Raster, src: Raster, dx: number, dy: number): void {
  for (let y = 0; y < src.height; y++)
    for (let x = 0; x < src.width; x++) if (src.alpha(x, y) !== 0 && dst.inBounds(dx + x, dy + y)) dst.set(dx + x, dy + y, src.get(x, y));
}
function turn(r: Raster, pivot: readonly [number, number], q: number): { r: Raster; pivot: [number, number] } {
  let out = r;
  let pv: [number, number] = [pivot[0], pivot[1]];
  for (let k = 0; k < ((q % 4) + 4) % 4; k++) {
    const t = new Raster(out.height, out.width);
    for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) t.set(out.height - 1 - y, x, out.get(x, y));
    pv = [out.height - pv[1], pv[0]];
    out = t;
  }
  return { r: out, pivot: pv };
}

function sheets(p: Port, log: string[]): void {
  const art = buildArt();
  if (art.errors.length > 0) throw new Error(art.errors.slice(0, 5).join('\n'));
  const sprite = (id: string): { raster: Raster; pivot: readonly [number, number] } => {
    const s = art.sprites.get(id);
    if (!s) throw new Error(`no sprite ${id}`);
    return s;
  };
  const port = sprite(p.kit.sprite);
  const old = sprite(p.old);
  const oldBig = old.raster.scaled(2);
  const k = p.kit;
  /** The port at 1x with its fixed parts at rest (doors closed, clamps back, roof on unless lifted). */
  const drawPort = (dst: Raster, cx: number, cy: number, roof: boolean): void => {
    over(dst, port.raster, cx - port.pivot[0], cy - port.pivot[1]);
    const place = (id: string, x: number, y: number, q = 0): void => {
      const s = sprite(id);
      const t = turn(s.raster, s.pivot, q);
      over(dst, t.r, cx + Math.round(x) - t.pivot[0], cy + Math.round(y) - t.pivot[1]);
    };
    for (const d of k.doors) place(d.sprite, d.at[0], d.at[1]);
    for (const c of k.clamps) place(c.sprite, c.at[0] + Math.sin(c.dir) * c.rest, c.at[1] - Math.cos(c.dir) * c.rest, Math.round(c.dir / (Math.PI / 2)));
    for (const b of k.booms ?? []) place(b.sprite, b.from[0], b.from[1]);
    const crane = k.cranes[0];
    if (crane) place(crane.bridge, crane.fromX, crane.y);
    if (roof && k.roof) place(k.roof.sprite, k.roof.at[0], k.roof.at[1]);
  };
  const pad = 24;
  const w = oldBig.width + port.raster.width + pad * 3;
  const h = Math.max(oldBig.height, port.raster.height) + pad * 2 + 12;
  const pair = new Raster(w, h);
  pair.fill(BG);
  over(pair, oldBig, pad, pad + 12 + Math.max(0, port.raster.height - oldBig.height));
  drawPort(pair, pad * 2 + oldBig.width + port.pivot[0], pad + 12 + port.pivot[1], true);
  drawText(pair, `OLD ${p.st.name.toUpperCase()} - ${p.old.toUpperCase()} - SCALE 2`, pad, 8, INK);
  drawText(pair, 'NEW PORT - SCALE 1', pad * 2 + oldBig.width, 8, INK);
  writeFileSync(join(OUT, `${p.key}-old-new-1x.png`), pair.toPng());
  writeFileSync(join(OUT, `${p.key}-old-new-2x.png`), pair.scaled(2).toPng());

  // Scale: an S, an H and a C hull at their berths (whole quarter turns only), room round for the capital.
  const margin = 220;
  const scale = new Raster(port.raster.width + margin * 2, port.raster.height + margin * 2);
  scale.fill(BG);
  const cx = margin + port.pivot[0];
  const cy = margin + port.pivot[1];
  drawPort(scale, cx, cy, false);
  const labels: string[] = [];
  for (const e of p.sheet) {
    const hull = content.hulls.get(e.hull)!;
    const sp = sprite(hull.sprite);
    const b = e.berth !== undefined ? p.st.berths.find((x) => x.id === e.berth)! : undefined;
    const q = b !== undefined ? Math.round(b.heading / (Math.PI / 2)) : (e.q ?? 0);
    const [bx, by] = b !== undefined ? [b.x, b.y] : e.at!;
    const t = turn(sp.raster, sp.pivot, q);
    over(scale, t.r, cx + Math.round(bx) - t.pivot[0], cy + Math.round(by) - t.pivot[1]);
    labels.push(e.label);
    log.push(`${p.key} scale sheet: ${hull.name} (${hull.class}, ${sp.raster.width}x${sp.raster.height}) at ${b?.name ?? `${bx},${by}`} turned ${q} quarter(s)`);
  }
  drawText(scale, `${p.st.name.toUpperCase()} PORT - ${labels.join(' - ')}`, 8, 8, INK);
  writeFileSync(join(OUT, `${p.key}-scale-1x.png`), scale.toPng());
  writeFileSync(join(OUT, `${p.key}-scale-2x.png`), scale.scaled(2).toPng());
  log.push(`${p.key} sheets: old ${old.raster.width}x${old.raster.height} (x2 = ${oldBig.width}x${oldBig.height}), port ${port.raster.width}x${port.raster.height}`);
}

async function main(): Promise<void> {
  const log: string[] = [];
  const errors: string[] = [];
  const portNo = await freePort();
  BASE = `http://127.0.0.1:${portNo}/`;
  const server = spawn(process.execPath, [VITE, 'preview', '--port', String(portNo), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const ports = PORTS.filter((p) => process.env['QA_STATION'] === undefined || process.env['QA_STATION'] === p.key);
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    for (const p of ports) {
      for (const d of DEVICES) {
        if (process.env['QA_ONLY'] !== undefined && process.env['QA_ONLY'] !== d.name) continue;
        const steps: [string, () => Promise<void>][] = [
          ['dock', () => dockAndUndock(browser, p, d, log, errors)],
          ['skip', () => skips(browser, p, d, log, errors)],
          ['heavy', () => bigShip(browser, p, d, TITAN, p.heavy, '9-heavy', log, errors)],
          ['capital', () => bigShip(browser, p, d, DOMINION, p.capital, '10-capital', log, errors)],
          ['hand', () => byHand(browser, p, d, log, errors)],
          ['marks', () => marks(browser, p, d, log, errors)],
        ];
        for (const [name, step] of steps) {
          if (process.env['QA_STEP'] !== undefined && process.env['QA_STEP'] !== name) continue;
          try {
            await step();
          } catch (e) {
            log.push(`${p.key} ${d.name} ${name}: FAILED ${(e as Error).message.split('\n')[0]}`);
          }
        }
      }
    }
    await browser.close();
  } finally {
    server.kill();
  }
  for (const p of ports) sheets(p, log);
  log.push(errors.length === 0 ? 'console errors: none' : `console errors: ${errors.join(' | ')}`);
  writeFileSync(join(OUT, 'capture-log.txt'), log.join('\n') + '\n');
  console.log(log.join('\n'));
}

await main();
