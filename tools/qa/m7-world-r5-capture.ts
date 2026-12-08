/**
 * node tools/qa/m7-world-r5-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * Magitech retrofit R5 World evidence (measured magic on the world's recipe-built art), focused (not `npm run
 * qa:capture`): the production build in headless Chromium at a landscape phone (844x390, touch, 2 device pixels per
 * CSS pixel) and a PC window (1280x720). Per scenario a full still and a wide nearest-pixel crop round the subject (the whole object and its neighbours), to
 * docs/testing/evidence/m7-world-r5/game/ (or `out-dir`):
 * - dock-nine: beside Dock Nine (the humstone core and its gauge);
 * - freeport: beside the Freeport (the cell bank and gauge on the spine);
 * - humstone: in a field among humstone rocks (violet crystal and seams) and other ores;
 * - home: the home rock with a colony of buildings on every socket.
 * Read-only: the saves are built through the same pure functions the game uses and put in the game's IndexedDB; the
 * page is only watched (?e2e=1 probes). QA_PORT picks the preview port (4196). Browser emulation is not device
 * verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { Raster } from '../art/lib/raster.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-world-r5/game'));
const PORT = Number(process.env['QA_PORT'] ?? 4196);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
const QUARTZ = 'resource.quartz-crystal';

if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
let cmdId = 0;
type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;
function must(s: GameState, body: Body): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.m7-world-r5.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${body.type}: ${r.code}`);
  return r.value.state;
}

/** A pilot past onboarding with every lesson seen and no raiders due. */
function pilot(): GameState {
  const s = must(createNewGame(content), { type: 'SkipTutorial' });
  return { ...s, flags: { ...s.flags, 'deed.first-claim': true, 'unlock.cinder': true }, encounter: { ...s.encounter, nextSpawnTick: null }, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
}

/** Flying in `sector` at (x, y), still, no target. */
function at(sector: string, x: number, y: number): GameState {
  let s = pilot();
  s = enterSector(content, s, sector, x, y, 0, []);
  return { ...s, ship: { ...s.ship, x, y, vx: 0, vy: 0 }, target: null, encounter: { ...s.encounter, nextSpawnTick: null } };
}

function nearStation(stationId: string, dx: number, dy: number): { state: GameState; focus: { x: number; y: number } } {
  for (const sec of content.sectors.values()) {
    const st = sec.stations.find((x) => x.id === stationId);
    if (st) return { state: at(sec.id, st.x + dx, st.y + dy), focus: { x: st.x, y: st.y } };
  }
  throw new Error(`no station ${stationId}`);
}

/** Among humstone rocks: the sector with the most humstone in its field, the ship beside its richest humstone cluster. */
function humstone(): { state: GameState; focus: { x: number; y: number } } {
  let best: { id: string; n: number } | null = null;
  for (const sec of content.sectors.values()) {
    const s = enterSector(content, pilot(), sec.id, 0, 0, 0, []);
    const n = s.asteroids.filter((a) => a.resource === QUARTZ).length;
    if (n > 0 && (best === null || n > best.n)) best = { id: sec.id, n };
  }
  if (!best) throw new Error('no humstone field');
  const s = enterSector(content, pilot(), best.id, 0, 0, 0, []);
  const rocks = s.asteroids.filter((a) => a.resource === QUARTZ);
  // The humstone rock with the most humstone neighbours within 260 units.
  const score = (a: { x: number; y: number }): number => rocks.filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < 260).length;
  const pick = [...rocks].sort((a, b) => score(b) - score(a))[0]!;
  const st = at(best.id, pick.x - 60, pick.y + 30);
  return { state: st, focus: { x: pick.x, y: pick.y } };
}

/** The home rock claimed, a building on every socket (each building kind once where sockets allow). */
function home(): { state: GameState; focus: { x: number; y: number } } {
  const sector = content.sectors.get('sector.anchor.dock-nine')!;
  const site = sector.claimSites[0]!;
  let s = pilot();
  // Every building licence (the flags the buildings' `requires` name), so the real Build command accepts them.
  const licences = Object.fromEntries([...JSON.stringify([...content.buildings.values()]).matchAll(/"(licence\.[a-z-]+)"/g)].map((m) => [m[1]!, true as const]));
  s = { ...s, flags: { ...s.flags, ...licences }, credits: 500_000, ship: { ...s.ship, x: site.x - 20, y: site.y + site.manageRadius - 30, vx: 0, vy: 0 } };
  s = must(s, { type: 'Claim', site: site.id });
  const defs = ['building.industry.refinery', 'building.power.solar-array', 'building.storage.depot', 'building.industry.drone-bay', 'building.power.fusion-reactor', 'building.defence.shield-array', 'building.industry.assembler', 'building.logistics.trade-dock'];
  // Plenty of every resource in the colony store so the builds go through the real command.
  const storage = Object.fromEntries([...content.resources.keys()].map((r) => [r, 5000]));
  s = { ...s, colonies: [{ ...s.colonies[0]!, storage }] };
  defs.forEach((def, socket) => {
    if (socket < site.sockets.length) s = must(s, { type: 'Build', def, socket });
  });
  // Then an empty store again (a save holding more than the colony can store does not load).
  s = { ...s, colonies: [{ ...s.colonies[0]!, storage: {} }], ship: { ...s.ship, x: site.x + 90, y: site.y + 30, vx: 0, vy: 0 }, target: null };
  return { state: s, focus: { x: site.x, y: site.y } };
}

interface Scenario {
  readonly name: string;
  readonly make: () => { state: GameState; focus: { x: number; y: number } };
  readonly half: number;
}
const SCENARIOS: readonly Scenario[] = [
  // The ship parks beside the subject (not below it), so the whole station sits on screen at phone size too.
  { name: 'dock-nine', make: () => nearStation('station.anchor.dock-nine', 110, 30), half: 120 },
  { name: 'freeport', make: () => nearStation('station.drift.freeport', 120, 30), half: 120 },
  { name: 'humstone', make: humstone, half: 120 },
  { name: 'home', make: home, half: 110 },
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

interface Pos {
  readonly x: number;
  readonly y: number;
}

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    for (const view of VIEWS) {
      const big = view.name === 'phone' ? 480 : 576;
      for (const sc of SCENARIOS) {
        const { state, focus } = sc.make();
        const context = await browser.newContext({ viewport: view.viewport, deviceScaleFactor: view.deviceScaleFactor, hasTouch: view.hasTouch, isMobile: view.isMobile, reducedMotion: 'no-preference' });
        const save = encodeSave(state, 1000, Date.now());
        // The game would quietly start fresh on a save it cannot read: refuse here instead.
        const back = decodeSave(save, content);
        if (!back.ok) throw new Error(`${sc.name}: the save does not load (${back.code}: ${back.detail})`);
        const page = await openWith(context, save, errors);
        await page.waitForTimeout(900);
        const prefix = `${view.name}-${sc.name}`;
        writeFileSync(join(OUT, `${prefix}.png`), await page.screenshot());
        const c = await page.evaluate((s) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => Pos }).beltbornWorldToScreen(s.x, s.y), focus);
        const vp = page.viewportSize()!;
        const half = sc.half;
        const zoom = { x: Math.max(0, Math.min(vp.width - 2 * half, Math.round(c.x - half))), y: Math.max(0, Math.min(vp.height - 2 * half, Math.round(c.y - half))), width: 2 * half, height: 2 * half };
        writeFileSync(join(OUT, `${prefix}-zoom.png`), Raster.fromPng(await page.screenshot({ clip: zoom })).scaled(Math.max(1, Math.round(big / (2 * half * view.deviceScaleFactor)))).toPng());
        log.push(`${prefix}: sector ${state.sectorId}, subject at ${Math.round(focus.x)},${Math.round(focus.y)} (screen ${Math.round(c.x)},${Math.round(c.y)})`);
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
