/**
 * node tools/qa/m8-endgame-art-capture.ts   (requires `npm run art:compile`; starts its own Vite dev server)
 *
 * Focused browser evidence for M8-ENDGAME A1 (liveries, decals, monuments, party lights), not `npm run qa:capture`.
 * Headless Chromium at a landscape phone (844x390, touch, 3 device pixels per CSS pixel) and a PC window (1280x720).
 * Each shot loads a dev save written here. The save schema that stores a livery and a decal (39, ticket E1a) is not
 * merged yet, so the livery and decal are shown through the renderer's QA preview (`?e2e=1&livery=<id>&decal=<id>`,
 * src/render/livery.ts, render only); the monuments and the party lights are shown by their real unlock flags in the
 * save. Nothing on disk changes but the captures.
 *
 * To docs/testing/evidence/m8-endgame-art/<view>/:
 * - 1-kestrel-ragline-fleet: the starting Kestrel in the Ragline livery with the fleet decal, in open space.
 * - 2-specter-founder-industrial: a Helix Specter in the founder livery with the industrial decal.
 * - 3-kestrel-registry-explorer: the Kestrel in the registry livery with the explorer decal.
 * - 4-monuments: all five mastery monuments and the founder's trophy by the home rock (the arc below it).
 * - 4b-collector: the Collector's plinth on its pad east of the rock, carrying the rarest hull owned (a Specter here).
 * - 5-party-lights: Dock Nine with Homecoming's party on; 5b-dock-nine-no-party: the same without it.
 * - 0-kestrel-standard: the same Kestrel as shot 1 with nothing worn (the look is unchanged).
 * Each shot is also saved cropped round the ship at 4x (`-zoom`), so the pixels can be read. Checks to
 * capture-log.txt. Browser emulation is not device verification (masterplan §16.1). QA_PORT (4421); it refuses a port already in use.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, FUEL_CELL, type Command } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { MONUMENTS } from '../../src/render/monuments.ts';
import { PARTY_MARK } from '../../src/render/station-life.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m8-endgame-art');
const PORT = Number(process.env['QA_PORT'] ?? 4421);
const BASE = `http://127.0.0.1:${PORT}/`;
const content = bundledContent();
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
const DOCK_NINE = 'sector.anchor.dock-nine';
const W = (m: string): string => `module.weapon.${m}`;
const D = (m: string): string => `module.defence.${m}`;
const SPECTER_FIT = { 'weapon-1': W('autocannon-mk1'), 'weapon-2': W('autocannon-mk1'), 'weapon-3': W('railgun-mk1'), 'weapon-4': W('railgun-mk1'), 'utility-1': D('thermal-sink'), 'utility-2': D('shield-booster'), 'utility-3': D('armour-tile'), 'utility-4': D('thermal-sink') };
const site = content.sectors.get(DOCK_NINE)!.claimSites.find((s) => s.id === 'site.anchor.first-claim')!;
const dock = content.sectors.get(DOCK_NINE)!.stations.find((s) => s.id === 'station.anchor.dock-nine')!;

const log: string[] = [];
const problems: string[] = [];
const say = (line: string): void => {
  log.push(line);
  console.log(line);
};
const check = (ok: boolean, what: string): void => {
  say(`${ok ? 'PASS' : 'FAIL'} ${what}`);
  if (!ok) problems.push(what);
};

let n = 0;
function must(s: GameState, body: Record<string, unknown>): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.m8-endgame-art.${n++}` } as unknown as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}
const tick = (s: GameState, k = 1): GameState => {
  let t = s;
  for (let i = 0; i < k; i++) t = stepWorld(content, { ...t, encounter: { ...t.encounter, nextSpawnTick: null } }, HOLD).state;
  return t;
};

/** A fresh game past the tutorial with the home rock claimed, at (x, y) in Dock Nine; a Specter when asked. */
function base(x: number, y: number, heading: number, flags: readonly string[] = [], specter = false): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  const set: Record<string, true> = { 'deed.first-claim': true };
  for (const f of flags) set[f] = true;
  s = { ...s, credits: 20_000, flags: { ...s.flags, ...set }, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
  if (specter) {
    const modules: Record<string, string> = {};
    const fit: Record<string, string> = {};
    Object.entries(SPECTER_FIT).forEach(([slot, m], i) => {
      modules[`module-instance.${300 + i}`] = m;
      fit[slot] = `module-instance.${300 + i}`;
    });
    s = { ...s, hullId: 'hull.helix.specter', shipName: 'Specter', modules, fit, fitVersion: s.fitVersion + 1 };
  }
  const stats = shipStats(content, s);
  s = { ...s, cargo: { [FUEL_CELL]: 6 }, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
  s = enterSector(content, s, DOCK_NINE, x, y, heading, []);
  return tick({ ...s, comms: [], encounter: { ...s.encounter, nextSpawnTick: null }, ship: { ...s.ship, x, y, vx: 0, vy: 0, heading } }, 2);
}

interface Shot {
  readonly name: string;
  readonly state: () => GameState;
  readonly livery?: string;
  readonly decal?: string;
  /** The world point the zoomed crop is centred on, and its half-size in world units. */
  readonly focus: () => { x: number; y: number; half: number };
  readonly waitMs?: number;
}
const OPEN = { x: site.x - 420, y: site.y - 260 };
const SHOTS: readonly Shot[] = [
  { name: '0-kestrel-standard', state: () => base(OPEN.x, OPEN.y, 0), focus: () => ({ ...OPEN, half: 30 }) },
  { name: '1-kestrel-ragline-fleet', state: () => base(OPEN.x, OPEN.y, 0), livery: 'livery.ragline', decal: 'decal.fleet', focus: () => ({ ...OPEN, half: 30 }) },
  { name: '2-specter-founder-industrial', state: () => base(OPEN.x, OPEN.y, 0, [], true), livery: 'livery.founder', decal: 'decal.industrial', focus: () => ({ ...OPEN, half: 44 }) },
  { name: '3-kestrel-registry-explorer', state: () => base(OPEN.x, OPEN.y, 0), livery: 'livery.registry', decal: 'decal.explorer', focus: () => ({ ...OPEN, half: 30 }) },
  {
    name: '4-monuments',
    state: () => base(site.x - 170, site.y + 40, 0, MONUMENTS.map((m) => m.unlockedBy), true),
    livery: 'livery.founder',
    decal: 'decal.collector',
    focus: () => ({ x: site.x, y: site.y + 30, half: 130 }),
  },
  { name: '4b-collector', state: () => base(site.x + 330, site.y + 60, 0, MONUMENTS.map((m) => m.unlockedBy), true), focus: () => ({ x: site.x + 170, y: site.y, half: 110 }) },
  { name: '5-party-lights', state: () => base(dock.x + 170, dock.y + 250, 0, [PARTY_MARK]), focus: () => ({ x: dock.x, y: dock.y + 170, half: 120 }), waitMs: 1500 },
  { name: '5b-dock-nine-no-party', state: () => base(dock.x + 170, dock.y + 250, 0), focus: () => ({ x: dock.x, y: dock.y + 170, half: 120 }), waitMs: 1500 },
];
const shotState = new Map<string, GameState>();

const VIEWS = [
  { name: 'phone-844x390', width: 844, height: 390, dpr: 3, touch: true },
  { name: 'pc-1280x720', width: 1280, height: 720, dpr: 1, touch: false },
] as const;
type View = (typeof VIEWS)[number];

async function waitFor(server: ChildProcess): Promise<void> {
  for (let i = 0; i < 160; i++) {
    if (server.exitCode !== null) throw new Error(`vite exited (code ${server.exitCode})`);
    try {
      if ((await fetch(BASE)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`vite did not start on ${BASE}`);
}

const newContext = (browser: Browser, v: View): Promise<BrowserContext> => browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.dpr, hasTouch: v.touch, isMobile: v.touch });

async function open(ctx: BrowserContext, state: GameState, query: string, errors: string[]): Promise<Page> {
  const save = encodeSave(state, 1000, Date.now(), content);
  const checked = decodeSave(save, content);
  if (!checked.ok) throw new Error(`the QA save does not load: ${checked.code} ${checked.detail}`);
  const first = await ctx.newPage();
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 120_000 });
  await first.evaluate(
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
    save,
  );
  await first.close();
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
  });
  await page.goto(`${BASE}?e2e=1${query}`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 120_000 });
  await page.waitForTimeout(1200);
  return page;
}

/** A crop of the page round a world point, `half` world units each way, in CSS pixels. */
async function cropAt(page: Page, x: number, y: number, half: number): Promise<{ x: number; y: number; width: number; height: number }> {
  const at = (await page.evaluate(([wx, wy]) => (window as unknown as { beltbornWorldToScreen: (a: number, b: number) => { x: number; y: number } }).beltbornWorldToScreen(wx!, wy!), [x, y])) as { x: number; y: number };
  const edge = (await page.evaluate(([wx, wy]) => (window as unknown as { beltbornWorldToScreen: (a: number, b: number) => { x: number; y: number } }).beltbornWorldToScreen(wx!, wy!), [x + half, y])) as { x: number; y: number };
  const r = Math.max(8, Math.abs(edge.x - at.x));
  const vp = page.viewportSize()!;
  const x0 = Math.max(0, Math.floor(at.x - r));
  const y0 = Math.max(0, Math.floor(at.y - r));
  return { x: x0, y: y0, width: Math.min(vp.width - x0, Math.ceil(r * 2)), height: Math.min(vp.height - y0, Math.ceil(r * 2)) };
}

/** Refuse a port something else already serves (another worktree's dev server would be captured instead of this one). */
async function portFree(): Promise<void> {
  try {
    await fetch(BASE);
  } catch {
    return;
  }
  throw new Error(`${BASE} is already served by another process; set QA_PORT to a free port`);
}

async function main(): Promise<void> {
  await portFree();
  mkdirSync(OUT, { recursive: true });
  const vite = join(dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin/vite.js');
  const server = spawn(process.execPath, [vite, '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const browser = await chromium.launch();
  try {
    await waitFor(server);
    check(server.exitCode === null && (await fetch(`${BASE}src/render/livery.ts`)).ok, `the dev server is this tree's (${ROOT})`);
    for (const v of VIEWS) {
      if (process.env['QA_ONLY'] && !v.name.startsWith(process.env['QA_ONLY'])) continue;
      const dir = join(OUT, v.name);
      mkdirSync(dir, { recursive: true });
      const errors: string[] = [];
      say(`== ${v.name}`);
      for (const shot of SHOTS) {
        const ctx = await newContext(browser, v);
        const state = shotState.get(shot.name) ?? shot.state();
        shotState.set(shot.name, state);
        const query = `${shot.livery ? `&livery=${shot.livery}` : ''}${shot.decal ? `&decal=${shot.decal}` : ''}`;
        const page = await open(ctx, state, query, errors);
        await page.waitForTimeout(shot.waitMs ?? 600);
        const live = (await page.evaluate(() => (window as unknown as { beltbornState: () => { hullId: string; sectorId: string; flags: Record<string, boolean> } }).beltbornState())) as { hullId: string; sectorId: string; flags: Record<string, boolean> };
        check(live.hullId === state.hullId && live.sectorId === DOCK_NINE, `${v.name}: ${shot.name} flies ${state.hullId} in Dock Nine`);
        // Render only: the preview never reaches the state (no livery or decal field is written by it).
        check(!('livery' in (live as object)), `${v.name}: ${shot.name} the livery preview leaves the state alone`);
        await page.screenshot({ path: join(dir, `${shot.name}.png`) });
        const f = shot.focus();
        const clip = await cropAt(page, f.x, f.y, f.half);
        await page.screenshot({ path: join(dir, `${shot.name}-zoom.png`), clip });
        say(`  ${shot.name}: ${state.hullId} at ${Math.round(state.ship.x)},${Math.round(state.ship.y)}${query} crop ${JSON.stringify(clip)}`);
        await ctx.close();
      }
      check(errors.length === 0, `${v.name}: no page errors${errors.length ? ` (${[...new Set(errors)].join(' | ')})` : ''}`);
    }
  } finally {
    await browser.close();
    server.kill();
  }
  say(problems.length === 0 ? 'ALL PASS' : `${problems.length} FAILED`);
  writeFileSync(join(OUT, 'capture-log.txt'), `${log.join('\n')}\n`);
  if (problems.length > 0) process.exitCode = 1;
}

await main();
