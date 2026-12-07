/**
 * node tools/qa/m7-alien-01-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * M7-ALIEN-01 evidence (the Quor chord field), focused (not `npm run qa:capture`; adapted from
 * tools/qa/magitech-ripple-capture.ts): prepared saves loaded into the production build in headless Chromium at a
 * landscape phone (844x390, touch, 2 device pixels per CSS pixel) and a PC window (1280x720), the STRIKE button pressed
 * as a player would. Each shot is a full still plus a nearest-pixel zoom round the ship. To
 * docs/testing/evidence/m7-alien-01/ (or `out-dir`):
 * - rings: parked between the Tuning Fork and the Overtone: rings sweeping out (far halves dark and behind the bells),
 *   nodes, the next node bracketed, the NODE countdown by the Arcshell bar;
 * - node: a Red Wake skirmisher attacking while the ship sits in a node: RECHARGE x3 (caught when the tag shows);
 * - bell-info: the Tuning Fork selected, its details opened (the scanner lines: BEAT 4S, PITCH: OFF SCALE) (`readout`);
 * - bell: the Tuning Fork selected: the scanner readout (BEAT 4S, PITCH: OFF SCALE) and the STRIKE button; then
 *   STRIKE pressed: the strike rings (`strike`);
 * - seam: the Tuning Fork struck already, the Overtone selected, STRIKE pressed: the standing node over the humstone seam
 *   and PIP's line (`seam`, then `seam-later`); `seam-selected`: both struck, parked by the seam with it selected (its
 *   target card, the standing node marker, the slower, wider rings);
 * - reduced: the node fight with Reduce motion (prefers-reduced-motion): two stills 400 ms apart, the rings in one pose,
 *   nodes as still markers.
 * Read-only: the saves are built through the same pure functions the game uses and put in the game's IndexedDB; the
 * page is only watched (?e2e=1 probes). QA_PORT picks the preview port (4197). Browser emulation is not device
 * verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { Raster } from '../art/lib/raster.ts';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { bellsIn, CHORD, nodesInto, standingPoint, struckFlag } from '../../src/domain/chord.ts';
import { seamId } from '../../src/domain/chord-bells.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { freshEnemy } from '../../src/domain/hostiles.ts';
import type { GameState } from '../../src/domain/state.ts';
import { shoalPilot } from '../balance/chord.ts';
import { LOADOUTS, NEW_LOADOUTS } from '../balance/ttk.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-alien-01'));
const PORT = Number(process.env['QA_PORT'] ?? 4197);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
const SHOAL = 'sector.drift.glass-shoal';
const SKIRMISHER = 'enemy.red-wake.skirmisher';

if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
const bells = bellsIn(content.sectors.get(SHOAL)!);
const [fork, overtone] = [bells[0]!, bells[1]!];
const mid = standingPoint(bells);
const KESTREL = [...LOADOUTS, ...NEW_LOADOUTS].find((l) => l.id === 'ch2 Kestrel AC+shield')!;
/** A node beat well into the game. */
const T = CHORD.nodeEveryTicks * 900;

/** The Kestrel at (x, y) in the Shoal at `tick`, heading `heading`, lessons learned, no spawns. */
function pilot(x: number, y: number, tick: number, heading = 0): GameState {
  const s = shoalPilot(content, KESTREL, x, y, tick);
  if (s === null) throw new Error('the Kestrel fit is over its power budget');
  return { ...s, ship: { ...s.ship, heading }, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
}

/** The node laid at `tick` nearest (x, y). */
function nodeNear(tick: number, x: number, y: number): { x: number; y: number } {
  const buf = new Float64Array(CHORD.maxNodes * 3);
  const n = nodesInto(bells, () => false, tick, buf);
  let best = { x: 0, y: 0 };
  let d = Infinity;
  for (let i = 0; i < n; i++) {
    if (buf[i * 3 + 2] !== tick) continue;
    const e = Math.hypot(buf[i * 3]! - x, buf[i * 3 + 1]! - y);
    if (e < d) {
      d = e;
      best = { x: buf[i * 3]!, y: buf[i * 3 + 1]! };
    }
  }
  return best;
}

/** A Red Wake skirmisher `dx`, `dy` off the ship, attacking, selected, our guns on. */
function fight(s: GameState, dx: number, dy: number): GameState {
  const enemy = { ...freshEnemy(content.enemies.get(SKIRMISHER)!, 'enemy.instance.70', s.ship.x + dx, s.ship.y + dy, Math.atan2(-dx, dy), null, null, null), mode: 'attack' as const };
  return { ...s, target: enemy.id, combat: { ...s.combat, firing: true }, encounter: { ...s.encounter, enemy, wing: [], nextEnemy: 71 } };
}

// The node fight: the ship parked where a node will be laid in 1.5 s.
const NODE_AT = nodeNear(T, mid.x, mid.y + 60);
const nodeFight = fight(pilot(NODE_AT.x, NODE_AT.y, T - 45), 150, -90);
// The bell: 110 north of the Tuning Fork, facing it (so it sits clear of the HUD's top), selected.
const atFork: GameState = { ...pilot(fork.x, fork.y - 110, T + 11, Math.PI), target: fork.landmark.id };
// The second bell: the Tuning Fork struck already, 110 north of the Overtone, facing it, selected.
const forkStruck: GameState = { ...pilot(overtone.x, overtone.y - 110, T + 23, Math.PI), target: overtone.landmark.id };
const secondBell: GameState = { ...forkStruck, flags: { ...forkStruck.flags, [struckFlag(fork.landmark.id)]: true } };
// Both struck through the real command, then parked 110 north of the standing node with the seam selected.
const struckBoth = ((): GameState => {
  let s: GameState = { ...pilot(fork.x, fork.y + 120, T + 40), target: fork.landmark.id };
  for (const [i, b] of [fork, overtone].entries()) {
    s = { ...s, ship: { ...s.ship, x: b.x, y: b.y + 120, heading: 0 } };
    const r = applyCommand(content, s, { type: 'StrikeBell', landmark: b.landmark.id, id: `qa.m7-alien-01.${i}` });
    if (!r.ok) throw new Error(`StrikeBell: ${r.detail}`);
    s = r.value.state;
  }
  return s;
})();
const seamOut: GameState = { ...struckBoth, ship: { ...struckBoth.ship, x: mid.x, y: mid.y - 110, heading: Math.PI, vx: 0, vy: 0 }, target: seamId(SHOAL) };

interface Scenario {
  readonly name: string;
  readonly state: GameState;
  readonly reduced?: boolean;
  /** Wait for this selector before the first shot (else `at` ms). */
  readonly waitFor?: string;
  readonly at: number;
  /** Press this button after the first shot, then take the shots in `after` (ms after the press). */
  readonly press?: string;
  readonly after?: readonly { readonly name: string; readonly ms: number }[];
  /** Extra stills `gap` ms apart after the first (Reduce motion). */
  readonly again?: number;
  /** Centre the zoom here (world) instead of on the ship. */
  readonly zoomAt?: { readonly x: number; readonly y: number };
}

const SCENARIOS: readonly Scenario[] = [
  { name: 'rings', state: pilot(mid.x, mid.y + 40, T + 20), at: 1400, zoomAt: mid },
  { name: 'bell-info', state: atFork, at: 1200, press: '#btn-info', after: [{ name: 'readout', ms: 400 }] },
  { name: 'node', state: nodeFight, waitFor: '#chord-tag[data-kind="node"]:not([hidden])', at: 600 },
  { name: 'bell', state: atFork, at: 1200, press: '#btn-action', after: [{ name: 'strike', ms: 180 }] },
  { name: 'seam-strike', state: secondBell, at: 1000, press: '#btn-action', after: [{ name: 'seam', ms: 450 }, { name: 'seam-later', ms: 2600 }] },
  { name: 'seam-selected', state: seamOut, at: 1500, zoomAt: mid },
  { name: 'reduced', state: nodeFight, reduced: true, waitFor: '#chord-tag[data-kind="node"]:not([hidden])', at: 600, again: 400 },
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
  readonly flags: Readonly<Record<string, true>>;
  readonly asteroids: readonly { readonly id: string }[];
  readonly target: string | null;
}

const probe = (page: Page): Promise<Probe> => page.evaluate(() => (window as unknown as { beltbornState: () => Probe }).beltbornState());
const tagText = (page: Page): Promise<string> => page.evaluate(() => {
  const t = document.getElementById('chord-tag');
  return t === null || t.hidden ? '(none)' : `${t.dataset['kind'] ?? ''}: ${t.textContent ?? ''}`;
});

/** A full still and a zoom round the ship (or `at`) (300x180 CSS px on the phone, 420x250 on the PC, scaled 2 nearest-pixel). */
async function shoot(page: Page, view: (typeof VIEWS)[number], name: string, log: string[], at?: { readonly x: number; readonly y: number }): Promise<void> {
  const p = await probe(page);
  const full = await page.screenshot();
  const c = await page.evaluate((s) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(s.x, s.y), at ?? p.ship);
  const vp = page.viewportSize()!;
  const [w, h] = view.name === 'phone' ? [300, 180] : [420, 250];
  const clip = { x: Math.max(0, Math.min(vp.width - w, Math.round(c.x - w / 2))), y: Math.max(0, Math.min(vp.height - h, Math.round(c.y - h / 2))), width: w, height: h };
  const zoom = await page.screenshot({ clip });
  writeFileSync(join(OUT, `${view.name}-${name}.png`), full);
  writeFileSync(join(OUT, `${view.name}-${name}-zoom.png`), Raster.fromPng(zoom).scaled(view.name === 'phone' ? 1 : 2).toPng());
  const struck = Object.keys(p.flags).filter((k) => k.startsWith('chord.struck.')).map((k) => k.replace('chord.struck.landmark.', ''));
  log.push(`${view.name}-${name}: tick ${p.tick}; tag ${await tagText(page)}; Arcshell ${p.combat.shield} hull ${p.combat.hull}; struck [${struck.join(', ')}]; seam ${p.asteroids.some((a) => a.id === seamId(SHOAL)) ? 'shown' : 'none'}; target ${p.target ?? 'none'}`);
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
        if (sc.waitFor !== undefined) {
          const seen = await page.waitForSelector(sc.waitFor, { timeout: 6_000 }).then(() => true, () => false);
          if (!seen) log.push(`${view.name}-${sc.name}: ${sc.waitFor} never showed`);
        } else await page.waitForTimeout(sc.at);
        await shoot(page, view, sc.name, log, sc.zoomAt);
        if (sc.again !== undefined) {
          await page.waitForTimeout(sc.again);
          await shoot(page, view, `${sc.name}-b`, log);
        }
        if (sc.press !== undefined) {
          const button = page.locator(sc.press).first();
          const label = (await button.textContent().catch(() => null)) ?? '(none)';
          log.push(`${view.name}-${sc.name}: pressing ${sc.press} "${label.trim()}"`);
          const pressed = Date.now();
          await (view.hasTouch ? button.tap() : button.click());
          for (const shot of sc.after ?? []) {
            const wait = shot.ms - (Date.now() - pressed);
            if (wait > 0) await page.waitForTimeout(wait);
            await shoot(page, view, shot.name, log, sc.zoomAt);
          }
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
