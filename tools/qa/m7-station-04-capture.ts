/**
 * node tools/qa/m7-station-04-capture.ts [out-dir] [frames-dir]   (requires a prior `npm run build`)
 *
 * M7-STATION-04 evidence: Helix Gate as a port, in the running game (not `npm run qa:capture`), the same way as
 * tools/qa/m7-station-02-capture.ts: the production build in headless Chromium on a free port, a real save put on the
 * page's IndexedDB first. Two windows: a phone (844x390, touch, 2x pixels) and a PC (1280x720, mouse and keys). In each:
 *   1 the approach: a Kestrel south of the station, out of reach, the station selected (DOCK greyed, "Fly closer");
 *   2 the prompt in reach on the south apron: DOCK live, the card line names the slot;
 *   3 DOCK: frames of the autopilot every ~110 ms until docked (line-up, the status strip running to the slot, enter,
 *     the door opening and the collar reaching out, lock); 4 docked; 5 UNDOCK (out backwards, then round); 6 clear;
 *   7 SKIP part way in; 8 UNDOCK then SKIP;
 *   9 a Titan (class H) into a north bay: its frame in the enter, the lock and docked;
 *  10 a Dominion (class C) into Slip B beside the Leviathan for sale in Slip A: enter, lock and docked;
 *  11 a hand dock: a Kestrel creeping nose-first (west) into Slot S3's mouth, caught by the capture zone.
 * Then, offline from the art build: `helix-gate-old-new-1x.png` / `-2x.png` (the old Helix Gate at its in-game scale 2
 * beside the port at 1x, with its doors and the Leviathan in Slip A) and `helix-gate-scale-1x.png` / `-2x.png` (a Kestrel
 * in Slot S3, a Mule in Slot S2, a Titan in Bay N1, a Dominion in Slip B and the Leviathan in Slip A at their berth
 * poses; ships turned only in whole quarter turns). Frames go to `frames-dir` as `<tag>/NNN.png` with `times.json`; then
 * `python3 -I tools/qa/station-pilot-gif.py <frames-dir> <out-dir>`. Logs card lines, phases and console errors to
 * `capture-log.txt`. Read-only. QA_PORT overrides the free port; QA_ONLY (phone|pc) and QA_STEP narrow the run; QA_NOFILM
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
import { HELIX_GATE_KIT } from '../../src/render/ports/helix-gate.ts';
import { buildArt } from '../art/lib/build.ts';
import { drawText } from '../art/lib/pixel-font.ts';
import { Raster, type Rgba } from '../art/lib/raster.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-station-04'));
const FRAMES = resolve(process.argv[3] ?? mkdtempSync(join(tmpdir(), 'station-04-')));
if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const VITE = join(dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin/vite.js');
const content = bundledContent();
const SECTOR = 'sector.kepler.helix-gate';
const FX: StationDef = content.sectors.get(SECTOR)!.stations.find((s) => s.id === 'station.kepler.helix-gate')!;
const KESTREL = 'hull.union.kestrel';
const MULE = 'hull.union.mule';
const TITAN = 'hull.union.titan';
const DOMINION = 'hull.helix.dominion';
const LEVIATHAN = 'hull.helix.leviathan';
const STAMP = Date.UTC(2026, 11, 10);

let n = 0;
function must(s: GameState, body: Record<string, unknown>): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.m7-station-04.${n++}` } as unknown as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}

/** Past the tutorial (every lesson learned), Kepler open, in Helix Gate's sector, flying `hull`, raids held off. */
function flying(hullId: string): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  s = { ...s, flags: { ...s.flags, 'deed.first-claim': true, 'unlock.cinder': true, 'unlock.kepler': true }, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
  s = enterSector(content, s, SECTOR, 0, 0, 0, []);
  const hull = content.hulls.get(hullId)!;
  return { ...s, hullId, shipName: hull.name, fit: {}, fitVersion: s.fitVersion + 1, combat: { ...s.combat, hull: hull.base.hull * 1000, shield: hull.base.shield * 1000 }, encounter: { ...s.encounter, nextSpawnTick: null } };
}

function save(s: GameState, ship: { x: number; y: number; vx?: number; vy?: number; heading?: number }, target: string | null): string {
  const out = { ...s, ship: { x: ship.x, y: ship.y, vx: ship.vx ?? 0, vy: ship.vy ?? 0, heading: ship.heading ?? 0, throttle: 0, spin: 0 }, target };
  return encodeSave({ ...out, wallClockMs: STAMP }, 3, STAMP, content);
}
const flightSave = (hullId: string, ship: { x: number; y: number; vx?: number; vy?: number; heading?: number }, target: string | null): string => save(flying(hullId), ship, target);

/** A point in the dock reach, clear of every hull circle by the ship's radius, nearest the given bearing (screen degrees, 0 = east, 90 = south). */
function openPoint(hullId: string, bearingDeg: number, near = false): { x: number; y: number } {
  const radius = content.hulls.get(hullId)!.collisionRadius;
  for (const d of near ? [hullReach(FX) + radius + 30, FX.dockRadius - 60] : [FX.dockRadius - 20, FX.dockRadius - 50, hullReach(FX) + radius + 10])
    for (let k = 0; k < 36; k++) {
      const a = ((bearingDeg + (k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * 5) * Math.PI) / 180;
      const p = { x: FX.x + Math.cos(a) * d, y: FX.y + Math.sin(a) * d };
      if (Math.hypot(p.x - FX.x, p.y - FX.y) > FX.dockRadius - 4) continue;
      if (stationCircles(FX).every((c) => Math.hypot(p.x - c.x, p.y - c.y) > c.radius + radius + 4)) return { x: Math.round(p.x), y: Math.round(p.y) };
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

type Live = Pick<GameState, 'docking' | 'tick' | 'dockedAt' | 'ship' | 'target'> & { held: boolean };
const live = (page: Page): Promise<Live> =>
  page.evaluate(() => {
    const s = (window as unknown as { beltbornState: () => GameState }).beltbornState();
    return { docking: s.docking, tick: s.tick, dockedAt: s.dockedAt, ship: s.ship, target: s.target, held: s.systems.cradle !== null };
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
    // The HUD shows one toast at a time (#toast) and hides it after a few seconds; the last one stays in data-full.
    toasts: async () => page.evaluate(() => {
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

async function dockAndUndock(browser: Browser, d: Device, log: string[], errors: string[]): Promise<void> {
  {
    const at = { x: FX.x + 60, y: FX.y + FX.dockRadius + 150 };
    const s = await open(browser, d, flightSave(KESTREL, at, FX.id), errors, `${d.name} approach`);
    await wait(600);
    await s.shot('1-approach');
    log.push(`${d.name} 1 approach at ${at.x},${at.y}: ${await s.card()}`);
    await s.context.close();
  }
  // In reach, south-east on the apron, so the south pier's slots and the pyramid are in view together.
  const at = { x: FX.x + 170, y: FX.y + 340 };
  const s = await open(browser, d, flightSave(KESTREL, at, FX.id), errors, `${d.name} dock`);
  await wait(500);
  await s.shot('2-prompt');
  log.push(`${d.name} 2 prompt at ${at.x},${at.y}: ${await s.card()}`);
  await s.act('dock');
  const seen = new Set<string>();
  const dock = await film(s.page, join(FRAMES, `${d.name}-dock`), 9000, (x) => x.dockedAt !== null, async (x) => {
    const p = dockingPhase(x);
    const key = p === null ? '' : p.phase === 'lineup' ? (p.u > 0.6 ? 'lineup-late' : 'lineup') : p.phase;
    if (key !== '' && !seen.has(key)) {
      seen.add(key);
      await s.shot(`3-auto-${key}`);
      if (key === 'lineup') log.push(`${d.name} 3 while docking: ${await s.card()}; toasts: ${await s.toasts()}; berth ${x.docking?.berth.id}`);
    }
  });
  const docked = await live(s.page);
  log.push(`${d.name} 3 autopilot into ${Math.round(docked.ship.x - FX.x)},${Math.round(docked.ship.y - FX.y)} (station-local): phases ${dock.phases.join(' > ')}; ${dock.ticks} ticks (${(dock.ticks / 30).toFixed(2)} s of game), ${(dock.ms / 1000).toFixed(2)} s wall`);
  await wait(700);
  await s.shot('4-docked');
  log.push(`${d.name} 4 docked at ${(await live(s.page)).dockedAt}`);
  await s.press('#btn-undock');
  let mid = false;
  let turning = false;
  const out = await film(s.page, join(FRAMES, `${d.name}-undock`), 6000, (x) => x.docking === null && x.dockedAt === null, async (x) => {
    const ph = dockingPhase(x)?.phase;
    if (!mid && ph === 'out') {
      mid = true;
      await s.shot('5-undock');
    }
    if (!turning && ph === 'turn') {
      turning = true;
      await s.shot('5b-undock-turn');
    }
  });
  await wait(400);
  await s.shot('6-clear');
  const free = await live(s.page);
  log.push(`${d.name} 5-6 undock: phases ${out.phases.join(' > ')}; ${out.ticks} ticks; ship at ${Math.round(free.ship.x - FX.x)},${Math.round(free.ship.y - FX.y)} (station-local) heading ${free.ship.heading.toFixed(2)}`);
  await s.context.close();
}

async function skips(browser: Browser, d: Device, log: string[], errors: string[]): Promise<void> {
  const at = openPoint(KESTREL, 60);
  const s = await open(browser, d, flightSave(KESTREL, at, FX.id), errors, `${d.name} skip`);
  await wait(400);
  await s.act('dock');
  await wait(800);
  await s.shot('7a-skip-button');
  log.push(`${d.name} 7a docking ${phaseOf(await live(s.page))}: ${await s.card()}`);
  await s.act('skip-dock');
  await wait(500);
  await s.shot('7b-skipped');
  const after = await live(s.page);
  log.push(`${d.name} 7b after SKIP: ${phaseOf(after)} (docked ${after.dockedAt}) at ${Math.round(after.ship.x - FX.x)},${Math.round(after.ship.y - FX.y)}`);
  await s.press('#btn-undock');
  await wait(400);
  await s.shot('8a-undock-skip-button');
  log.push(`${d.name} 8a undocking ${phaseOf(await live(s.page))}: ${await s.card()}`);
  await s.act('skip-dock');
  await wait(400);
  await s.shot('8b-undock-skipped');
  const gone = await live(s.page);
  log.push(`${d.name} 8b after SKIP: ${phaseOf(gone)} at ${Math.round(gone.ship.x - FX.x)},${Math.round(gone.ship.y - FX.y)} (station-local) heading ${gone.ship.heading.toFixed(2)}`);
  await s.context.close();
}

async function bigShip(browser: Browser, d: Device, hullId: string, start: number | { x: number; y: number; heading: number }, tag: string, log: string[], errors: string[]): Promise<void> {
  const at = typeof start === 'number' ? { ...openPoint(hullId, start, true), heading: 0 } : { x: FX.x + start.x, y: FX.y + start.y, heading: start.heading };
  const s = await open(browser, d, flightSave(hullId, at, FX.id), errors, `${d.name} ${tag}`);
  await wait(500);
  log.push(`${d.name} ${tag} prompt at ${Math.round(at.x - FX.x)},${Math.round(at.y - FX.y)} (station-local): ${await s.card()}`);
  await s.act('dock');
  let entered = false;
  let locked = false;
  const run = await film(s.page, d.name === 'phone' && process.env['QA_NOFILM'] === undefined ? join(FRAMES, `${d.name}-${tag}`) : null, 9000, (x) => x.dockedAt !== null, async (x) => {
    const p = dockingPhase(x);
    if (!entered && p !== null && p.phase === 'enter' && p.u > 0.4) {
      entered = true;
      await s.shot(`${tag}-enter`);
    }
    if (!locked && p !== null && p.phase === 'lock') {
      locked = true;
      await s.shot(`${tag}-lock`);
    }
  });
  const end = await live(s.page);
  log.push(`${d.name} ${tag}: phases ${run.phases.join(' > ')}; ${run.ticks} ticks (${(run.ticks / 30).toFixed(2)} s of game); docked at ${end.dockedAt}, ship at ${Math.round(end.ship.x - FX.x)},${Math.round(end.ship.y - FX.y)} (station-local); lock frame ${locked ? 'taken' : 'MISSED'}`);
  await wait(600);
  await s.shot(`${tag}-docked`);
  await s.context.close();
}

async function byHand(browser: Browser, d: Device, log: string[], errors: string[]): Promise<void> {
  const slot = FX.berths.find((b) => b.id === 'berth.helix-gate.slot-s3')!;
  const mouth = { x: FX.x + slot.mouthX, y: FX.y + slot.mouthY };
  // East of Slot S3's mouth, nose west (to the pier), creeping in with short burns of A (thrust is screen-relative: A is west).
  const s = await open(browser, d, flightSave(KESTREL, { x: mouth.x + 60, y: mouth.y, vx: -20, heading: -Math.PI / 2 }, null), errors, `${d.name} hand`);
  let started = '';
  let burning = false;
  const run = await film(s.page, null, 9000, (x) => x.dockedAt !== null, async (x) => {
    const slow = Math.hypot(x.ship.vx, x.ship.vy) < 16;
    if (x.docking === null && slow !== burning) {
      burning = slow;
      if (slow) await s.page.keyboard.down('KeyA');
      else await s.page.keyboard.up('KeyA');
    }
    if (x.docking !== null && burning) {
      burning = false;
      await s.page.keyboard.up('KeyA');
    }
    if (started === '' && x.docking !== null) {
      started = `${x.docking.kind}/${x.docking.mode} into ${x.docking.berth.id}`;
      await s.shot('11a-hand-caught');
    }
  });
  await wait(400);
  await s.shot('11b-hand-docked');
  const end = await live(s.page);
  log.push(`${d.name} 11 hand dock (short burns west from 60 east of Slot S3's mouth): ${started || 'NOT CAUGHT'}; phases ${run.phases.join(' > ')}; ${run.ticks} ticks; ship at ${Math.round(end.ship.x - FX.x)},${Math.round(end.ship.y - FX.y)} (station-local), docked at ${end.dockedAt}`);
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
  const kit = HELIX_GATE_KIT;
  const port = sprite(kit.sprite);
  const old = sprite('station.helix.gate');
  const oldBig = old.raster.scaled(2);
  const place = (dst: Raster, cx: number, cy: number, hullId: string, berthId: string): string => {
    const b = FX.berths.find((x) => x.id === berthId)!;
    const hull = content.hulls.get(hullId)!;
    const sp = sprite(hull.sprite);
    const q = Math.round(b.heading / (Math.PI / 2));
    const t = turn(sp.raster, sp.pivot, q);
    over(dst, t.r, cx + Math.round(b.x) - t.pivot[0], cy + Math.round(b.y) - t.pivot[1]);
    return `${hull.name} (${hull.class}, ${sp.raster.width}x${sp.raster.height}) at ${b.name} (${b.x},${b.y}) turned ${q} quarter(s)`;
  };
  // The body, its slot doors shut, and the Leviathan for sale lying in Slip A (clamps, lamps and work craft move live).
  const drawPort = (dst: Raster, cx: number, cy: number): string => {
    over(dst, port.raster, cx - port.pivot[0], cy - port.pivot[1]);
    for (const door of kit.doors) {
      const ds = sprite(door.sprite);
      over(dst, ds.raster, cx + door.at[0] - ds.pivot[0], cy + door.at[1] - ds.pivot[1]);
    }
    return place(dst, cx, cy, LEVIATHAN, kit.moored!.berth);
  };
  const pad = 24;
  const head = 22;
  // A capital in a slip lies north of the body (past the gantry rail): room for it above the sprite.
  const slip = FX.berths.find((b) => b.id === kit.moored!.berth)!;
  const north = Math.max(0, Math.ceil(-slip.y + sprite(content.hulls.get(DOMINION)!.sprite).raster.width / 2 - port.pivot[1]) + 8);
  const portH = port.raster.height + north;
  const w = oldBig.width + port.raster.width + pad * 3;
  const h = Math.max(oldBig.height, portH) + pad * 2 + head;
  const pair = new Raster(w, h);
  pair.fill(BG);
  over(pair, oldBig, pad, pad + head + Math.floor(Math.max(0, portH - oldBig.height) / 2));
  drawPort(pair, pad * 2 + oldBig.width + port.pivot[0], pad + head + north + port.pivot[1]);
  // Each header over its own picture, the old one on two short lines so it ends before the new one starts.
  drawText(pair, 'OLD HELIX GATE', pad, 8, INK);
  drawText(pair, 'SCALE 2', pad, 18, INK);
  drawText(pair, 'NEW HELIX GATE PORT - SCALE 1 - LEVIATHAN FOR SALE IN SLIP A', pad * 2 + oldBig.width, 8, INK);
  writeFileSync(join(OUT, 'helix-gate-old-new-1x.png'), pair.toPng());
  writeFileSync(join(OUT, 'helix-gate-old-new-2x.png'), pair.scaled(2).toPng());

  const top = 44 + north;
  const scale = new Raster(port.raster.width + 120, port.raster.height + top + 30);
  scale.fill(BG);
  const cx = 60 + port.pivot[0];
  const cy = top + port.pivot[1];
  log.push(`scale sheet: ${drawPort(scale, cx, cy)} (moored, for sale)`);
  for (const [hullId, berthId] of [
    [KESTREL, 'berth.helix-gate.slot-s3'],
    [MULE, 'berth.helix-gate.slot-s2'],
    [TITAN, 'berth.helix-gate.bay-n1'],
    [DOMINION, 'berth.helix-gate.slip-b'],
  ] as const)
    log.push(`scale sheet: ${place(scale, cx, cy, hullId, berthId)}`);
  drawText(scale, 'HELIX GATE PORT - KESTREL IN S3 - MULE IN S2 - TITAN IN N1', 8, 8, INK);
  drawText(scale, 'DOMINION IN SLIP B - LEVIATHAN IN SLIP A', 8, 18, INK);
  writeFileSync(join(OUT, 'helix-gate-scale-1x.png'), scale.toPng());
  writeFileSync(join(OUT, 'helix-gate-scale-2x.png'), scale.scaled(2).toPng());
  log.push(`sheets: old ${old.raster.width}x${old.raster.height} (x2 = ${oldBig.width}x${oldBig.height}), port ${port.raster.width}x${port.raster.height}`);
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
      const only = process.env['QA_ONLY'];
      for (const d of DEVICES) {
        if (only !== undefined && only !== d.name) continue;
        const steps: [string, () => Promise<void>][] = [
          ['dock', () => dockAndUndock(browser, d, log, errors)],
          ['skip', () => skips(browser, d, log, errors)],
          ['heavy', () => bigShip(browser, d, TITAN, 320, '9-heavy-bay', log, errors)],
          // A capital's hull is longer than its collision circle is wide: it starts north-east of the gantry lying east-west
          // (as the test does), so its picture is clear of the rail from the first frame.
          ['capital', () => bigShip(browser, d, DOMINION, { x: 200, y: -470, heading: Math.PI / 2 }, '10-capital-slip', log, errors)],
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
  }
  sheets(log);
  log.push(errors.length === 0 ? 'console errors: none' : `console errors: ${errors.join(' | ')}`);
  writeFileSync(join(OUT, process.env['QA_STEP'] === undefined ? 'capture-log.txt' : `capture-log-${process.env['QA_STEP']}.txt`), log.join('\n') + '\n');
  console.log(log.join('\n'));
}

await main();
