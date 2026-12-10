/**
 * node tools/qa/magitech-r3-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * Magitech retrofit R3 evidence (HUD and menus, plus the R1 leftovers; docs/adr/0003-magitech-direction.md), focused
 * (not `npm run qa:capture`): prepared saves loaded into the production build in headless Chromium at a landscape
 * phone (844x390, touch, 2 device pixels per CSS pixel) and a PC window (1280x720). Per scenario a full still and
 * nearest-pixel zooms, to docs/testing/evidence/magitech-r3/ (or `out-dir`):
 * - ward-full: cruising, the violet ward bar full (hexagon icon, crest line, prism glint) beside the teal hull bar;
 * - ward-hit: a Red Wake skirmisher's fire landing, caught on the frame the ward drops (the bar's hit flash);
 * - heat-warm / heat-hot: the guns on with the crystal ringing (violet-to-hot ramp, comb), and hot (warn icon, red);
 * - lock: the violet lock notches and pip on a selected hostile (its own coral brackets stay);
 * - blast: the Kestrel's autocannon muzzle blast in our violet tones; blast-red: the skirmisher's in red, off the beam
 *   (caught early in its 9-tick gun beat);
 * - convoy: a Union convoy's freighters (allies) burning our violet fire with their maker's wake;
 * - traffic: a station lane shuttle near the Crossing customs station: violet fire, a plain wake (no prism glint);
 * - menus: the ship menu's Ship page (ward and crystal stat bars, the monitor's accent line and bezel gem) and the
 *   docked Workshop with a weapon offer selected (the triangle sigil on "Buy & fit"), and with a mining tool (the
 *   split circle).
 * Read-only: the saves are built through the same pure functions the game uses and put in the game's IndexedDB; the
 * page is only watched (?e2e=1 probes) and buttons are pressed as a player would. QA_PORT picks the preview port
 * (4193). Browser emulation is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { Raster } from '../art/lib/raster.ts';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { SIM_HZ } from '../../src/domain/clock.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { enemyRhythm } from '../../src/domain/encounters.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { formConvoy } from '../../src/domain/scenarios.ts';
import type { EnemyState, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { trafficAt, trafficPlan } from '../../src/render/station-traffic.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/magitech-r3'));
const PORT = Number(process.env['QA_PORT'] ?? 4193);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
const SHALE = 'sector.anchor.shale-belt';
const CROSSING = 'sector.kepler.narrow-crossing';
const CONVOY = 'convoy.kepler.crown-supply';
const KESTREL = 'hull.union.kestrel';
const AC = 'module.weapon.autocannon-mk1';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
/** The hostile gun beat (ticks) the scene paces the Red Wake muzzle blast by (flight-scene HOSTILE_BOLT_EVERY). */
const HOSTILE_BEAT = 9;

if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
let cmdId = 0;

type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;

function must(s: GameState, body: Body): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.magitech-r3.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${body.type}: ${r.code}`);
  return r.value.state;
}

/** A pilot past onboarding at `x`,`y` in `sector`, facing `heading`, flying the Kestrel with an autocannon; no spawns. */
function pilot(sector = SHALE, x = -1500, y = 1350, heading = 0): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  s = { ...s, flags: { ...s.flags, 'deed.first-claim': true, 'unlock.cinder': true } };
  s = enterSector(content, s, sector, x, y, heading, []);
  s = { ...s, hullId: KESTREL, modules: { ...s.modules, 'module-instance.900': AC }, fit: { 'weapon-1': 'module-instance.900' }, fitVersion: s.fitVersion + 1, target: null, encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(content, s);
  return { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false }, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
}

/** A hostile `def` `dx`,`dy` from the ship (north is -y), facing it, between its shots; selected, guns on. */
function fighting(s: GameState, def: string, dx: number, dy: number): GameState {
  const d = content.enemies.get(def)!;
  const base: EnemyState = { id: 'enemy.instance.70', def: d.id, x: s.ship.x + dx, y: s.ship.y + dy, heading: Math.atan2(-dx, dy), hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
  const r = enemyRhythm(d, base);
  const enemy = { ...base, cycle: r.charge + r.fire };
  return { ...s, asteroids: [], target: enemy.id, combat: { ...s.combat, firing: true }, encounter: { ...s.encounter, enemy, wing: [], nextEnemy: 71 } };
}

/** `s` with the crystal already this hot (milli-points of the 0-100 budget). */
const heated = (s: GameState, milli: number): GameState => ({ ...s, systems: { ...s.systems, heat: milli, heatedTick: s.tick } });

/** The Crown supply convoy formed at the start of its road, the pilot just ahead of the column and off its flank. */
function convoy(): GameState {
  const def = content.scenarios.convoys.get(CONVOY)!;
  const p0 = def.path[0]!;
  const s = pilot(CROSSING, p0.x + 40, p0.y - 70, Math.PI / 2);
  return { ...s, asteroids: [], scenarios: { ...s.scenarios, convoys: [formConvoy(def, s.tick)] } };
}

/** The lane shuttle the traffic shots follow: a trafficAt index well along its trip 1.5 s after the save's tick. */
let trafficIndex = 0;
function traffic(): GameState {
  const probe = pilot(CROSSING, 0, 0);
  const plan = trafficPlan(content.sectors.get(CROSSING)!);
  const t = probe.tick / SIM_HZ + 1.5;
  const now = trafficAt(plan, t, false);
  // Fully faded in and clear of the station's hull, but not yet far down the lane.
  const station = content.sectors.get(CROSSING)!.stations[0]!;
  const out = (i: number): number => Math.hypot(now[i]!.x - station.x, now[i]!.y - station.y);
  let best = 0;
  for (let i = 0; i < plan.lanes.length; i++) if (now[i]!.alpha === 1 && out(i) < 900 && (now[best]!.alpha < 1 || out(i) > out(best))) best = i;
  trafficIndex = best;
  const ship = now[best]!;
  // Off to its side, so it passes through the middle of the screen.
  return { ...pilot(CROSSING, ship.x + Math.cos(ship.heading) * 70, ship.y + Math.sin(ship.heading) * 70, ship.heading), asteroids: [] };
}

/** A pilot docked at the start station's dock, every lesson learned so no card covers the Workshop. */
function docked(): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  const dock = content.sectors.get(s.sectorId)!.stations[0]!;
  s = { ...s, credits: 60_000, ship: { ...s.ship, x: dock.x, y: dock.y + dock.dockRadius - 20, vx: 0, vy: 0 } };
  s = must(must(s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
  return { ...s, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
}

type Focus = 'ship' | 'enemy' | 'muzzle' | 'ahead' | 'ally' | 'traffic';
interface Shot {
  /** Ms after load; `onHit` then waits for the ward to drop, `beat` for the hostile's gun beat (its blast). */
  readonly at: number;
  readonly onHit?: boolean;
  /** Wait for this tick of the hostile's 9-tick gun beat (0: a bolt leaves; its blast lasts 4). */
  readonly beat?: number;
  /** World zoom: centred on `focus`, half-size `half` CSS px (default 48). None for menu shots. */
  readonly focus?: Focus;
  readonly ahead?: number;
  readonly half?: number;
  /** Element zooms: CSS selectors whose box (padded) is cut out and scaled up. */
  readonly crops?: readonly string[];
  readonly tag: string;
}
/** A press of a button before the shots, in order (tap on the phone, click on the PC); `optional` steps may be absent. */
interface Press {
  readonly selector: string;
  readonly optional?: boolean;
}
interface Scenario {
  readonly name: string;
  readonly state: () => GameState;
  readonly presses?: readonly Press[];
  /** Scrolled into view after the presses (the phone's detail pane scrolls). */
  readonly reveal?: string;
  readonly shots: readonly Shot[];
}

const HUD = ['#status'];
const SCENARIOS: readonly Scenario[] = [
  { name: 'ward-full', state: () => pilot(), shots: [{ at: 900, crops: HUD, tag: 'hud' }] },
  { name: 'ward-hit', state: () => fighting(pilot(), SKIRMISHER, 140, -40), shots: [{ at: 1300, onHit: true, focus: 'ship', crops: HUD, tag: 'hit' }, { at: 2600, onHit: true, crops: HUD, tag: 'hit-b' }] },
  { name: 'heat-warm', state: () => heated(fighting(pilot(), SKIRMISHER, 150, -90), 62_000), shots: [{ at: 700, crops: HUD, tag: 'ring' }, { at: 960, crops: HUD, tag: 'ring-b' }] },
  { name: 'heat-hot', state: () => heated(fighting(pilot(), SKIRMISHER, 150, -90), 86_000), shots: [{ at: 700, crops: HUD, tag: 'hot' }] },
  { name: 'lock', state: () => fighting(pilot(), SKIRMISHER, 150, -80), shots: [{ at: 800, focus: 'enemy', half: 56, crops: ['#target-card'], tag: 'reticle' }] },
  { name: 'blast', state: () => fighting(pilot(), SKIRMISHER, 140, -60), shots: [{ at: 700, focus: 'ahead', ahead: 24, half: 40, tag: 'ours' }, { at: 1000, focus: 'ahead', ahead: 24, half: 40, tag: 'ours-b' }, { at: 1250, focus: 'ahead', ahead: 24, half: 40, tag: 'ours-c' }] },
  // The skirmisher off the beam, level with the ship, so its guns (and their blast) face the middle of the screen.
  { name: 'blast-red', state: () => fighting(pilot(), SKIRMISHER, 120, 0), shots: [{ at: 1300, beat: 1, focus: 'muzzle', half: 36, tag: 'red' }, { at: 1700, beat: 2, focus: 'muzzle', half: 36, tag: 'red-b' }, { at: 2100, beat: 3, focus: 'muzzle', half: 36, tag: 'red-c' }] },
  { name: 'convoy', state: convoy, shots: [{ at: 1000, focus: 'ally', half: 72, tag: 'allies' }, { at: 1900, focus: 'ally', half: 72, tag: 'allies-b' }] },
  { name: 'traffic', state: traffic, shots: [{ at: 1200, focus: 'traffic', half: 72, tag: 'lane' }, { at: 1800, focus: 'traffic', half: 72, tag: 'lane-b' }] },
  { name: 'menu-ship', state: () => heated(pilot(), 58_000), presses: [{ selector: '#btn-pause' }, { selector: '#btn-ship' }], shots: [{ at: 0, crops: ['#panel .stat-bars', '#panel .mon-gem', '#panel .fr-head'], tag: 'status' }] },
  { name: 'menu-workshop', state: docked, presses: [{ selector: '#tab-workshop' }, { selector: '#panel [data-socket="weapon-1"]', optional: true }, { selector: '#panel [data-offer="module.weapon.pulse-laser-mk1"]', optional: true }], reveal: '#panel button.primary[data-sigil]', shots: [{ at: 0, crops: ['#panel button.primary[data-sigil]', '#panel .fr-head'], tag: 'buy-fit' }] },
  { name: 'menu-workshop-mining', state: docked, presses: [{ selector: '#tab-workshop' }, { selector: '#panel [data-socket="mining-1"]', optional: true }, { selector: '#panel [data-offer-slot="mining-1"]:not([data-offer="module.mining.laser-mk1"])', optional: true }], reveal: '#panel button.primary[data-sigil]', shots: [{ at: 0, crops: ['#panel button.primary[data-sigil]'], tag: 'buy-fit' }] },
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
  const early: string[] = [];
  first.on('pageerror', (e) => early.push(e.message));
  first.on('console', (m) => early.push(`${m.type()}: ${m.text()}`));
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 20_000 }).catch(async (e: unknown) => {
    writeFileSync(join(OUT, 'debug-first.png'), await first.screenshot());
    errors.push(...early, `body: ${await first.evaluate(() => [...document.body.attributes].map((a) => `${a.name}=${a.value}`).join(' '))}`);
    throw e;
  });
  await injectSave(first, save);
  await first.close();
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(`${BASE}?e2e=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 20_000 }).catch(async (e: unknown) => {
    writeFileSync(join(OUT, 'debug-load.png'), await page.screenshot());
    errors.push(`body: ${await page.evaluate(() => [...document.body.attributes].map((a) => `${a.name}=${a.value}`).join(' '))}`);
    throw e;
  });
  return page;
}

interface Pos {
  readonly x: number;
  readonly y: number;
}
interface Probe {
  readonly tick: number;
  readonly ship: Pos & { readonly heading: number };
  readonly combat: { readonly shield: number; readonly hull: number };
  readonly systems: { readonly heat: number };
  readonly encounter: { readonly enemy: (Pos & { readonly hull: number; readonly shield: number }) | null };
  readonly scenarios: { readonly convoys: readonly { readonly ships: readonly Pos[] }[] };
}

const plan = trafficPlan(content.sectors.get(CROSSING)!);

/** Where a world zoom is centred for this probe. */
function focusAt(p: Probe, shot: Shot): Pos {
  switch (shot.focus) {
    case 'enemy':
      return p.encounter.enemy ?? p.ship;
    case 'muzzle': {
      // The hostile's guns face you: a point `ahead` units from it toward the ship.
      const e = p.encounter.enemy ?? p.ship;
      const d = Math.hypot(p.ship.x - e.x, p.ship.y - e.y) || 1;
      return { x: e.x + ((p.ship.x - e.x) / d) * (shot.ahead ?? 18), y: e.y + ((p.ship.y - e.y) / d) * (shot.ahead ?? 18) };
    }
    case 'ahead':
      return { x: p.ship.x + Math.sin(p.ship.heading) * (shot.ahead ?? 40), y: p.ship.y - Math.cos(p.ship.heading) * (shot.ahead ?? 40) };
    case 'ally':
      return p.scenarios.convoys[0]?.ships[1] ?? p.ship;
    case 'traffic':
      return trafficAt(plan, p.tick / SIM_HZ, false)[trafficIndex]!;
    default:
      return p.ship;
  }
}

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    for (const view of VIEWS) {
      const big = view.name === 'phone' ? 240 : 384;
      for (const sc of SCENARIOS) {
        const context = await browser.newContext({ viewport: view.viewport, deviceScaleFactor: view.deviceScaleFactor, hasTouch: view.hasTouch, isMobile: view.isMobile, reducedMotion: 'no-preference' });
        const page = await openWith(context, encodeSave(sc.state(), 1000, Date.now()), errors).catch((e: unknown) => {
          throw new Error(`${view.name}-${sc.name}: the save did not load (${String(e)}); page errors: ${errors.join(' | ')}`);
        });
        for (const press of sc.presses ?? []) {
          const target = page.locator(press.selector).first();
          if ((await target.count()) === 0) {
            if (press.optional === true) {
              log.push(`${view.name}-${sc.name}: no ${press.selector} (optional, skipped)`);
              continue;
            }
            throw new Error(`${view.name}-${sc.name}: ${press.selector} is missing`);
          }
          await (view.hasTouch ? target.tap() : target.click());
          await page.waitForTimeout(350);
        }
        if (sc.reveal !== undefined) await page.locator(sc.reveal).first().scrollIntoViewIfNeeded({ timeout: 3_000 }).catch(() => log.push(`${view.name}-${sc.name}: no ${sc.reveal} to reveal`));
        // Menus: let the monitor's boot finish before the picture.
        await page.waitForFunction(() => !document.body.hasAttribute('data-monitor-fx'), undefined, { timeout: 5_000 }).catch(() => undefined);
        const t0 = Date.now();
        for (const shot of sc.shots) {
          const wait = t0 + shot.at - Date.now();
          if (wait > 0) await page.waitForTimeout(wait);
          const probe = (): Promise<Probe> => page.evaluate(() => (window as unknown as { beltbornState: () => Probe }).beltbornState());
          let p = await probe();
          if (shot.onHit === true) {
            // The first frame after the ward next drops: a hostile bolt has just landed.
            const before = p.combat.shield;
            for (let i = 0; i < 120 && p.combat.shield >= before; i++) {
              await page.waitForTimeout(20);
              p = await probe();
            }
          }
          if (shot.beat !== undefined) {
            // That tick of the hostile's gun beat, while its muzzle blast is drawn (4-5 ticks after each bolt).
            for (let i = 0; i < 200 && p.tick % HOSTILE_BEAT !== shot.beat; i++) {
              await page.waitForTimeout(8);
              p = await probe();
            }
          }
          const prefix = `${view.name}-${sc.name}-${shot.tag}`;
          const full = await page.screenshot();
          writeFileSync(join(OUT, `${prefix}.png`), full);
          const vp = page.viewportSize()!;
          if (shot.focus !== undefined) {
            const c = await page.evaluate((s) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => Pos }).beltbornWorldToScreen(s.x, s.y), focusAt(p, shot));
            const half = shot.half ?? 48;
            const zoom = { x: Math.max(0, Math.min(vp.width - 2 * half, Math.round(c.x - half))), y: Math.max(0, Math.min(vp.height - 2 * half, Math.round(c.y - half))), width: 2 * half, height: 2 * half };
            writeFileSync(join(OUT, `${prefix}-zoom.png`), Raster.fromPng(await page.screenshot({ clip: zoom })).scaled(Math.max(1, Math.round(big / (2 * half)))).toPng());
          }
          for (const [i, selector] of (shot.crops ?? []).entries()) {
            const box = await page.locator(selector).first().boundingBox().catch(() => null);
            if (box === null) {
              log.push(`${prefix}: no ${selector} on screen (crop skipped)`);
              continue;
            }
            const pad = 4;
            const x = Math.max(0, Math.floor(box.x - pad));
            const y = Math.max(0, Math.floor(box.y - pad));
            const clip = { x, y, width: Math.min(vp.width - x, Math.ceil(box.width + 2 * pad)), height: Math.min(vp.height - y, Math.ceil(box.height + 2 * pad)) };
            // Up to ~640 image pixels wide, nearest-pixel, at most x8 (a bezel gem is a few pixels).
            const scale = Math.max(1, Math.min(8, Math.floor(640 / (clip.width * view.deviceScaleFactor))));
            writeFileSync(join(OUT, `${prefix}-crop${i + 1}.png`), Raster.fromPng(await page.screenshot({ clip })).scaled(scale).toPng());
          }
          const enemy = p.encounter.enemy;
          const icons = await page.evaluate(() => ({ ward: document.querySelector('#shieldbar .ico')?.getAttribute('data-icon'), heat: document.querySelector('#heat-icon')?.getAttribute('data-icon'), heatLevel: document.querySelector('#heatbar')?.className, sigils: [...document.querySelectorAll('[data-sigil]')].map((b) => b.getAttribute('data-sigil')).join(',') }));
          log.push(`${prefix} +${Date.now() - t0}ms: tick ${p.tick} (beat ${p.tick % HOSTILE_BEAT}), ward ${p.combat.shield} hull ${p.combat.hull}, heat ${p.systems.heat}, icons ward=${icons.ward} heat=${icons.heat} [${icons.heatLevel}], sigils [${icons.sigils}]${enemy === null ? '' : `, hostile ward ${enemy.shield} hull ${enemy.hull}`}, convoy ships ${p.scenarios.convoys[0]?.ships.length ?? 0}`);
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
