/**
 * node tools/qa/m7-worldbreaker-controls-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * Rock capture's controls in the running game (M7-WORLDBREAKER-03), focused (not `npm run qa:capture`), the same way as
 * tools/qa/m7-ship-scale-capital-capture.ts: the production build in headless Chromium, a real save put on the page's
 * IndexedDB first. Two windows: a phone (844x390, touch, 2x pixels) and a PC (1280x720, mouse and keys). In each:
 *   - the Combat tester with the Worldbreaker on its Standard fit, the Rock field on, no enemies, "Can't die" on;
 *   - 1 the boulder selected (out of reach): GRAB greyed and pressed, its refusal toast; the card line says it fits;
 *   - 2 the near meteoroid selected: the card line ("Fits the jaws · units ore"), GRAB live;
 *   - 3 GRAB (the button on the phone, G on the PC): the jaws close, LET GO and CRUSH show;
 *   - 4 the held rock in flight (a short burn), with a crop around the ship at 2x;
 *   - 5 CRUSH (the context button on the phone, E on the PC): ore runs into the hold, STOP shows;
 *   - 6 LET GO lifted early (the hint to hold it), then held: the ring filling; 7 let go: the jaws empty;
 *   - 8 a second save, docked-ready at the Ore Crown's station with a boulder in the jaws: DOCK, the Market's sell-whole
 *     row with its quote; 9 SELL WHOLE pressed: paid, the row gone.
 * On the phone the buttons are pressed by touch (a CDP touch held for LET GO) and the short burn and brake are keys
 * (the stick is not driven here). Logs the button states, the card line, toasts, the hold, the jaws and console errors.
 * Read-only: the saves are built through the game's own pure functions; the page is watched through ?e2e=1
 * (`beltbornTester`, `beltbornState`, `beltbornWorldToScreen`). QA_PORT picks the preview port (4237). Browser emulation
 * is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type CDPSession, type Page } from 'playwright';
import { Raster } from '../art/lib/raster.ts';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Command } from '../../src/domain/commands.ts';
import { MOON_ROCK } from '../../src/domain/falserocks.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { SIM_START } from '../../src/domain/sim.ts';
import type { GameState } from '../../src/domain/state.ts';
import { TESTER_FIELD } from '../../src/domain/tester.ts';
import { enterSector } from '../../src/domain/world.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-worldbreaker-controls'));
const PORT = Number(process.env['QA_PORT'] ?? 4237);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

/** Vite's CLI wherever Node resolves the package (a worktree may share the checkout's node_modules). */
const VITE = join(dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin/vite.js');
const content = bundledContent();
const WB = 'hull.union.worldbreaker';
const CROWN = 'sector.kepler.ore-crown';
const STAMP = Date.UTC(2026, 11, 10);

let n = 0;
function must(s: GameState, body: Record<string, unknown>): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.m7-worldbreaker-controls.${n++}` } as unknown as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}

/** A real save: a new game past the tutorial. */
function titleSave(): string {
  return encodeSave({ ...must(createNewGame(content), { type: 'SkipTutorial' }), wallClockMs: STAMP }, 3, STAMP, content);
}

/**
 * A real save for the sale: past the tutorial, in the Ore Crown, flying a Worldbreaker (four Mk II cutters, an
 * autocannon), a whole boulder of an ore the station buys caught in the jaws, then stopped beside the station with it
 * selected (DOCK on the context button). Raids held off.
 */
function saleSave(): { save: string; station: string; rock: string } {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  s = { ...s, flags: { ...s.flags, 'deed.first-claim': true, 'unlock.cinder': true } };
  // Every PIP lesson as learned: their cards would hold the buttons in a new sector (this still is about the sale).
  s = { ...s, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
  s = enterSector(content, s, CROWN, 0, 0, 0, []);
  const hull = content.hulls.get(WB)!;
  const cutter = 'module.mining.laser-mk2';
  s = {
    ...s,
    hullId: WB,
    shipName: hull.name,
    modules: { 'module-instance.601': cutter, 'module-instance.602': cutter, 'module-instance.603': cutter, 'module-instance.604': cutter, 'module-instance.605': 'module.weapon.autocannon-mk1' },
    fit: { 'mining-1': 'module-instance.601', 'mining-2': 'module-instance.602', 'mining-3': 'module-instance.603', 'mining-4': 'module-instance.604', 'weapon-1': 'module-instance.605' },
    fitVersion: s.fitVersion + 1,
    nextInstance: 606,
    openedSpots: [],
    spotFees: {},
    fireModes: {},
    combat: { ...s.combat, hull: hull.base.hull * 1000, shield: hull.base.shield * 1000 },
    encounter: { ...s.encounter, nextSpawnTick: null },
  };
  const st = content.sectors.get(CROWN)!.stations[0]!;
  const rock = [...s.asteroids].filter((a) => a.kind === 'large' && a.remaining === a.initialYield && a.id !== MOON_ROCK && st.market[a.resource] !== undefined).sort((a, b) => (a.id < b.id ? -1 : 1))[0]!;
  s = { ...s, ship: { x: rock.x, y: rock.y + rock.radius + hull.collisionRadius + 10, vx: 0, vy: 0, heading: 0, throttle: 0, spin: 0 }, target: rock.id };
  s = must(s, { type: 'GrabRock', rock: rock.id });
  const off = Math.min(st.collisionRadius + 70, st.dockRadius - 40);
  s = { ...s, ship: { x: st.x, y: st.y + off, vx: 0, vy: 0, heading: 0, throttle: 0, spin: 0 }, target: st.id };
  return { save: encodeSave({ ...s, wallClockMs: STAMP }, 3, STAMP, content), station: st.id, rock: rock.id };
}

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

interface Rock {
  readonly id: string;
  readonly kind: string;
  readonly x: number;
  readonly y: number;
  readonly remaining: number;
}
interface TesterProbe {
  readonly open: boolean;
  readonly ship?: { readonly x: number; readonly y: number; readonly vx: number; readonly vy: number; readonly heading: number };
  readonly target?: string | null;
  readonly cargo?: Readonly<Record<string, number>>;
  readonly cradle?: { readonly rock: string; readonly units: number; readonly crushing: boolean } | null;
  readonly asteroids?: readonly Rock[];
  readonly fit?: Readonly<Record<string, string>>;
}
const tester = (page: Page): Promise<TesterProbe> => page.evaluate(() => (window as unknown as { beltbornTester: () => TesterProbe }).beltbornTester());
const gameState = (page: Page): Promise<{ credits: number; cargo: Record<string, number>; dockedAt: string | null; systems: { cradle: unknown } }> =>
  page.evaluate(() => (window as unknown as { beltbornState: () => { credits: number; cargo: Record<string, number>; dockedAt: string | null; systems: { cradle: unknown } } }).beltbornState());
const toScreen = (page: Page, x: number, y: number): Promise<{ x: number; y: number }> =>
  page.evaluate(([a, b]) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(a!, b!), [x, y]);
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

interface Point {
  x: number;
  y: number;
  id: number;
}
const touch = (cdp: CDPSession, type: 'touchStart' | 'touchEnd', points: Point[]): Promise<unknown> => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p) => ({ x: p.x, y: p.y, id: p.id, radiusX: 6, radiusY: 6, force: 1 })) });
const centre = async (page: Page, selector: string): Promise<{ x: number; y: number } | null> => {
  if ((await page.locator(selector).count()) === 0) return null;
  const box = await page.locator(selector).first().boundingBox({ timeout: 2000 }).catch(() => null);
  return box === null ? null : { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
};

/** One window: a phone (touch) or a PC (mouse and keys). */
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

async function open(browser: Browser, d: Device, save: string, errors: string[], tag: string): Promise<{ context: BrowserContext; page: Page; cdp: CDPSession }> {
  const context = await browser.newContext(d.touch ? { viewport: { width: d.width, height: d.height }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: d.width, height: d.height } });
  await seed(context, save);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`));
  page.on('console', (c) => {
    if (c.type() === 'error') errors.push(`${tag}: ${c.text()}`);
  });
  const cdp = await context.newCDPSession(page);
  await page.goto(`${BASE}?e2e=1&intro=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  await page.waitForSelector('#title-press:not([hidden])', { timeout: 30_000 });
  return { context, page, cdp };
}

async function controls(browser: Browser, d: Device, log: string[], errors: string[]): Promise<void> {
  const { context, page, cdp } = await open(browser, d, titleSave(), errors, `${d.name} tester`);
  const press = async (sel: string): Promise<void> => (d.touch ? page.tap(sel) : page.click(sel));
  const shot = async (name: string): Promise<void> => {
    await page.screenshot({ path: join(OUT, `${name}-${d.name}.png`) });
  };
  const grip = async (): Promise<string> =>
    page.evaluate(() => {
      const b = document.getElementById('btn-grip');
      if (b === null || b.hidden) return 'hidden';
      return `${b.querySelector('.word')?.textContent ?? ''} kind=${b.dataset['kind']} disabled=${b.getAttribute('aria-disabled')} blocked=${b.dataset['blocked'] ?? ''} title="${b.title}"`;
    });
  const card = async (): Promise<string> => page.evaluate(() => { const c = document.getElementById('target-cradle'); return c === null || c.hidden ? '(none)' : (c.textContent ?? ''); });
  const toast = async (): Promise<string> => page.evaluate(() => { const t = document.getElementById('toast'); return t === null || t.hidden ? '(none)' : `"${t.querySelector('#toast-text')?.textContent ?? ''}" / ${t.dataset['full'] ?? ''}`; });
  const actions = async (): Promise<string> => page.$$eval('#action-cluster .act:not([hidden])', (bs) => bs.map((b) => `${(b as HTMLElement).dataset['kind']}${(b as HTMLButtonElement).disabled || b.getAttribute('aria-disabled') === 'true' ? '(off)' : ''}`).join(' '));
  /** GRAB: a finger on the button (greyed is aria-disabled, still pressable: it says why) or G. */
  const pressGrip = async (): Promise<void> => {
    const c = await centre(page, '#btn-grip');
    if (d.touch && c !== null) await page.touchscreen.tap(c.x, c.y);
    else if (!d.touch) await page.keyboard.press('KeyG');
  };
  const select = async (x: number, y: number): Promise<void> => {
    const at = await toScreen(page, x, y);
    if (d.touch) await page.touchscreen.tap(at.x, at.y);
    else await page.mouse.click(at.x, at.y);
  };

  await press('#title-press');
  await page.waitForSelector('#title-tester', { timeout: 10_000 });
  await press('#title-tester');
  await page.waitForSelector('#tester-start', { timeout: 10_000 });
  await page.selectOption('#tester-hull', WB);
  await press('#tester-standard');
  await press('#tester-rock-field');
  await page.waitForSelector('#tester-rock-field-line', { timeout: 5000 });
  await press('#tester-less-0');
  await press('#tester-keep-hull');
  const head = await page.$$eval('.tester-sheet h3, .tester-sheet .list-head', (hs) => hs.map((h) => h.textContent ?? '').join(' | ')).catch(() => '');
  const blocker = (await page.locator('#tester-blocker').count()) > 0 ? await page.textContent('#tester-blocker') : 'none';
  await page.evaluate(() => document.getElementById('tester-rock-field')?.scrollIntoView());
  await shot('0-setup');
  log.push(`${d.name} setup: heads ${head}; field line "${await page.textContent('#tester-rock-field-line')}"; blocker ${blocker}`);
  await press('#tester-start');
  await page.waitForFunction(() => (window as unknown as { beltbornTester: () => { open: boolean } }).beltbornTester().open, null, { timeout: 10_000 });
  await wait(1200);
  let p = await tester(page);
  log.push(`${d.name} round: fit ${JSON.stringify(p.fit)}; rocks ${p.asteroids?.length}`);
  const at = (i: number): Rock => {
    const f = TESTER_FIELD[i]!;
    const r = p.asteroids!.find((a) => Math.round(a.x - SIM_START.x) === f.dx && Math.round(a.y - SIM_START.y) === f.dy);
    if (r === undefined) throw new Error(`no field rock at ${f.dx},${f.dy}`);
    return r;
  };
  const meteoroid = at(0);
  const boulder = at(TESTER_FIELD.findIndex((f) => f.kind === 'large'));
  const shown: string[] = [];
  for (let i = 0; i < TESTER_FIELD.length; i++) {
    const r = at(i);
    const c = await toScreen(page, r.x, r.y);
    shown.push(`${r.kind}@${Math.round(c.x)},${Math.round(c.y)}${c.x < 0 || c.y < 0 || c.x > d.width || c.y > d.height ? '(OFF)' : ''}`);
  }
  log.push(`${d.name} field on screen: ${shown.join(' ')}`);

  // 1. The boulder: out of reach. GRAB greyed; pressed, it says why.
  await select(boulder.x, boulder.y);
  await wait(400);
  const greyed = await grip();
  const boulderCard = await card();
  await pressGrip();
  await wait(250);
  await shot('1-grab-refused');
  log.push(`${d.name} 1 boulder ${boulder.id} selected (target ${(await tester(page)).target}): grip ${greyed}; card "${boulderCard}"; after press toast ${await toast()}`);

  // 2. The meteoroid in reach: the card line and GRAB live.
  await select(meteoroid.x, meteoroid.y);
  await wait(500);
  await shot('2-card-line');
  log.push(`${d.name} 2 meteoroid ${meteoroid.id} selected (target ${(await tester(page)).target}): grip ${await grip()}; card "${await card()}"; actions ${await actions()}`);

  // 3. GRAB.
  await pressGrip();
  await wait(500);
  p = await tester(page);
  await shot('3-grab');
  log.push(`${d.name} 3 grab: jaws ${JSON.stringify(p.cradle)}; grip ${await grip()}; actions ${await actions()}; toast ${await toast()}`);

  // 4. In flight with the rock (a short burn ahead).
  await page.keyboard.down('KeyD');
  await wait(1200);
  p = await tester(page);
  await page.keyboard.up('KeyD');
  await shot('4-held-in-flight');
  if (p.ship) {
    // Centred on the jaws, ahead of the hull's middle (the Worldbreaker's centre sits far behind its nose).
    const c = await toScreen(page, p.ship.x + Math.sin(p.ship.heading) * 60, p.ship.y - Math.cos(p.ship.heading) * 60);
    const half = d.touch ? 110 : 160;
    const clip = { x: Math.min(d.width - half * 2, Math.max(0, Math.round(c.x - half))), y: Math.min(d.height - half * 2, Math.max(0, Math.round(c.y - half))), width: half * 2, height: half * 2 };
    const r = Raster.fromPng(await page.screenshot({ clip }));
    writeFileSync(join(OUT, `4-held-in-flight-crop-${d.name}.png`), r.scaled(d.touch ? 1 : 2).toPng());
  }
  log.push(`${d.name} 4 in flight: speed ${p.ship ? Math.round(Math.hypot(p.ship.vx, p.ship.vy)) : '?'}; jaws ${JSON.stringify(p.cradle)}`);
  await page.keyboard.down('Space');
  await wait(1500);
  await page.keyboard.up('Space');

  // 5. CRUSH (the context button / E): ore runs into the hold.
  const before = await tester(page);
  if (d.touch) await page.tap('#action-cluster .act[data-kind="crush"]:not([hidden])');
  else await page.keyboard.press('KeyE');
  await wait(300);
  const crushToast = await toast();
  await wait(900);
  p = await tester(page);
  await shot('5-crush');
  log.push(`${d.name} 5 crush: hold ${JSON.stringify(before.cargo)} -> ${JSON.stringify(p.cargo)}; jaws ${JSON.stringify(p.cradle)}; actions ${await actions()}; toast at 0.3 s ${crushToast}`);
  if (d.touch) await page.tap('#action-cluster .act[data-kind="uncrush"]:not([hidden])');
  else await page.keyboard.press('KeyE');
  await wait(300);
  p = await tester(page);
  log.push(`${d.name} 5b stop: jaws ${JSON.stringify(p.cradle)}; actions ${await actions()}`);

  // 6. LET GO: a quick press only says to hold it; held, the ring fills; 7. then the jaws open.
  const gripAt = await centre(page, '#btn-grip');
  const down = async (): Promise<void> => (d.touch ? void (await touch(cdp, 'touchStart', [{ ...gripAt!, id: 1 }])) : page.keyboard.down('KeyG'));
  const up = async (): Promise<void> => (d.touch ? void (await touch(cdp, 'touchEnd', [{ ...gripAt!, id: 1 }])) : page.keyboard.up('KeyG'));
  await down();
  await wait(200);
  await up();
  await wait(150);
  await shot('6a-let-go-early');
  log.push(`${d.name} 6a let go lifted at 0.2 s: jaws ${(await tester(page)).cradle ? 'still holding' : 'EMPTY'}; toast ${await toast()}`);
  await wait(1700);
  await down();
  await wait(450);
  const ring = await page.evaluate(() => { const b = document.getElementById('btn-grip'); return `arming=${b?.dataset['arming'] ?? ''} ring=${b?.querySelector<HTMLElement>('.ring')?.style.getPropertyValue('--p') ?? ''}`; });
  await shot('6b-let-go-holding');
  await wait(700);
  await up();
  await wait(300);
  p = await tester(page);
  await shot('7-let-go');
  log.push(`${d.name} 6b holding 0.45 s: ${ring}; 7 after 1.15 s: jaws ${JSON.stringify(p.cradle)}; meteoroid left ${p.asteroids?.find((a) => a.id === meteoroid.id)?.remaining}; grip ${await grip()}; toast ${await toast()}`);
  await context.close();
}

async function sale(browser: Browser, d: Device, log: string[], errors: string[]): Promise<void> {
  const built = saleSave();
  const { context, page } = await open(browser, d, built.save, errors, `${d.name} sale`);
  const press = async (sel: string): Promise<void> => (d.touch ? page.tap(sel) : page.click(sel));
  await press('#title-press');
  await page.waitForSelector('#title-continue', { timeout: 10_000 });
  await press('#title-continue');
  await page.waitForFunction(() => (window as unknown as { beltbornState?: () => unknown }).beltbornState !== undefined, null, { timeout: 10_000 });
  await wait(1500);
  // PIP's lesson for a new sector (pulse for signals) may be up and holds the other buttons: put it away first.
  for (let i = 0; i < 12; i++) {
    if (await page.locator('#coach-ok').isVisible()) {
      await press('#coach-ok');
      await wait(600);
    } else await wait(250);
  }
  const actions = await page.$$eval('#action-cluster .act:not([hidden])', (bs) => bs.map((b) => (b as HTMLElement).dataset['kind']).join(' '));
  if (d.touch) {
    const at = await centre(page, '#action-cluster .act[data-kind="dock"]:not([hidden])');
    const hit = at === null ? 'no DOCK button' : await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x!, y!); return e === null ? 'nothing' : `${e.tagName}#${e.id}.${e.className}`; }, [at.x, at.y]);
    if (at !== null) await page.touchscreen.tap(at.x, at.y);
    await wait(1500);
    log.push(`${d.name} 8 DOCK tapped at ${JSON.stringify(at)} over ${hit}: docked ${(await gameState(page)).dockedAt}`);
  } else await page.keyboard.press('KeyE');
  await page.waitForSelector('#tab-trade', { timeout: 10_000 }).catch(async (e: unknown) => {
    await page.screenshot({ path: join(OUT, `debug-sale-${d.name}.png`) });
    throw e;
  });
  if ((await page.locator('#btn-sell-rock').count()) === 0) await press('#tab-trade');
  await page.waitForSelector('#btn-sell-rock', { timeout: 5000 });
  await page.evaluate(() => document.getElementById('btn-sell-rock')?.scrollIntoView({ block: 'center' }));
  await wait(300);
  const s0 = await gameState(page);
  const label = await page.textContent('#btn-sell-rock');
  const line = await page.textContent('#rock-sale-line');
  await page.screenshot({ path: join(OUT, `8-dock-sale-${d.name}.png`) });
  await press('#btn-sell-rock');
  await wait(600);
  const s1 = await gameState(page);
  await page.screenshot({ path: join(OUT, `9-sold-${d.name}.png`) });
  const toastText = await page.evaluate(() => { const t = document.getElementById('toast'); return t === null || t.hidden ? '(none)' : `"${t.querySelector('#toast-text')?.textContent ?? ''}" / ${t.dataset['full'] ?? ''}`; });
  const told = await page.evaluate(() => (window as unknown as { beltbornState: () => { messageLog: readonly { text: string }[] } }).beltbornState().messageLog.slice(-3).map((m) => m.text).join(' / '));
  log.push(`${d.name} 8 sale: in flight actions ${actions}; docked ${s0.dockedAt}; row "${line}", button "${label}"; credits ${s0.credits}; 9 after SELL WHOLE: credits ${s1.credits} (+${s1.credits - s0.credits}), jaws ${s1.systems.cradle === null ? 'empty' : 'STILL HELD'}, row shown ${await page.locator('#btn-sell-rock').count()}; toast ${toastText}; message log (last 3) ${told}`);
  await context.close();
}

async function main(): Promise<void> {
  const server = spawn(process.execPath, [VITE, 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    const only = process.env['QA_ONLY'];
    for (const d of DEVICES) {
      if (only !== undefined && only !== d.name && only !== 'sale') continue;
      try {
        if (only !== 'sale') await controls(browser, d, log, errors);
      } catch (e) {
        log.push(`${d.name} controls: FAILED ${(e as Error).message}`);
      }
      try {
        await sale(browser, d, log, errors);
      } catch (e) {
        log.push(`${d.name} sale: FAILED ${(e as Error).message}`);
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
