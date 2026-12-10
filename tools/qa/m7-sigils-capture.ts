/**
 * node tools/qa/m7-sigils-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * M7-SIGILS-01 evidence, focused (not `npm run qa:capture`): prepared saves loaded into the production build in headless
 * Chromium at a landscape phone (844x390, touch, 2 device pixels per CSS pixel) and a PC window (1280x720), buttons
 * pressed as a player would. To docs/testing/evidence/m7-sigils-01/ (or `out-dir`):
 * - workshop-offer / workshop-socketed: docked at the Drift Freeport on a Jackal, the sigil socket picked, the Arc chain
 *   offer (price, what it does), then Buy & fit pressed and the socket filled;
 * - ship-sockets: the ship menu's Ship page on a Specter (three sockets: Arc chain, Sunseed, Ripple ward), a socket picked;
 * - buttons: in a fight on a Jackal with Arc chain and Fold: the two spell buttons (icon, Shield cost, cooldown ring);
 *   on the PC the Q and R keys show;
 * - arc: Arc chain cast at a Red Wake skirmisher with two wingmen close: the bolts mid-cast, then the button recharging;
 * - sunseed: thrown at a raider ahead: in flight, collapsing (the pull), the burst;
 * - fold: Fold cast: the cube left behind and the one opening where the ship lands;
 * - ward: the Ripple ward round a Specter in a fight, and ringing on the frame after a hit;
 * - disabled: the Shield nearly empty: the cost shown red, the button greyed; tapped, the reason as a toast;
 * - reduce-motion: the device asks for less motion: the ward and a Sunseed hold one pose (two shots 300 ms apart);
 * - owner-sheet.png: a labelled summary of the above.
 * Read-only: the saves are built through the same pure functions the game uses; the page is only watched (?e2e=1 probes).
 * QA_PORT picks the preview port (4194). Browser emulation is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { Raster } from '../art/lib/raster.ts';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { freshEnemy } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-sigils-01'));
const PORT = Number(process.env['QA_PORT'] ?? 4194);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
const SHALE = 'sector.anchor.shale-belt';
const FREEPORT = 'station.drift.freeport';
const JACKAL = 'hull.ragline.jackal';
const SPECTER = 'hull.helix.specter';
const AC = 'module.weapon.autocannon-mk1';
const ARC = 'module.sigil.arc-chain';
const SEED = 'module.sigil.sunseed';
const FOLD = 'module.sigil.fold';
const WARD = 'module.sigil.ripple-ward';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const RAIDER = 'enemy.red-wake.missile-raider';

if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
let cmdId = 0;

type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;

function must(s: GameState, body: Body): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.m7-sigils.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${body.type}: ${r.code} ${r.detail}`);
  return r.value.state;
}

const lessonsDone = (s: GameState): GameState => ({ ...s, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } });

/** A pilot past onboarding in the Shale Belt facing `heading` (0 north) on `hull`, an autocannon and `sigils` (socket to module); no spawns. */
function pilot(hull: string, sigils: Readonly<Record<string, string>>, heading = 0): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  s = enterSector(content, s, SHALE, -1500, 1350, heading, []);
  const modules: Record<string, string> = { 'module-instance.900': AC };
  const fit: Record<string, string> = { 'weapon-1': 'module-instance.900' };
  Object.entries(sigils).forEach(([slot, module], i) => {
    modules[`module-instance.${910 + i}`] = module;
    fit[slot] = `module-instance.${910 + i}`;
  });
  s = { ...s, hullId: hull, modules, fit, nextInstance: 950, fitVersion: s.fitVersion + 1, target: null, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(content, s);
  return lessonsDone({ ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } });
}

/** Hostiles on the attack at offsets from the ship (north is -y): the first is the lead and selected, guns on. */
function fight(s: GameState, foes: readonly (readonly [string, number, number])[]): GameState {
  const make = ([def, dx, dy]: readonly [string, number, number], i: number): EnemyState => ({ ...freshEnemy(content.enemies.get(def)!, `enemy.instance.${70 + i}`, s.ship.x + dx, s.ship.y + dy, Math.atan2(-dx, dy), null, i === 0 ? null : 'escort:enemy.instance.70', null), mode: 'attack' });
  const [lead, ...wing] = foes.map(make);
  return { ...s, target: lead!.id, combat: { ...s.combat, firing: true }, encounter: { ...s.encounter, enemy: lead!, wing, nextEnemy: 90 } };
}

/** Docked at the Drift Freeport (sigils for sale) on a Jackal, with credits. */
function freeport(): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  const sector = [...content.sectors.values()].find((x) => x.stations.some((st) => st.id === FREEPORT))!;
  const st = sector.stations.find((x) => x.id === FREEPORT)!;
  s = enterSector(content, s, sector.id, st.x, st.y + st.dockRadius - 20, 0, []);
  s = { ...s, hullId: JACKAL, fitVersion: s.fitVersion + 1, credits: 20_000, ship: { ...s.ship, vx: 0, vy: 0 } };
  s = must(must(s, { type: 'Dock', station: FREEPORT }), { type: 'SkipDocking' });
  return lessonsDone(s);
}

type Focus = 'ship' | 'enemy' | 'seed';
interface Shot {
  /** Ms after the last press; `onHit` then waits for the Shield to drop (a hit landing). */
  readonly at: number;
  readonly onHit?: boolean;
  readonly focus?: Focus;
  readonly half?: number;
  readonly crops?: readonly string[];
  readonly tag: string;
}
interface Press {
  readonly selector: string;
  /** Ms to wait after it (default 350). */
  readonly wait?: number;
  /** A key instead of a tap or click (the PC). */
  readonly key?: string;
  /** Tap a greyed (aria-disabled) button anyway, as a player would, to see its reason. */
  readonly force?: boolean;
}
interface Scenario {
  readonly name: string;
  readonly state: () => GameState;
  readonly presses?: readonly Press[];
  readonly reveal?: string;
  readonly reduce?: boolean;
  /** Ms to let the scene settle before the presses. */
  readonly settle?: number;
  /**
   * The page's clock is stopped after the settle (Playwright's fake clock) and moved on only by the script, so a shot
   * lands exactly `at` ms of game time after the cast however slow a screenshot is. Presses are then a key (PC) or a
   * dispatched click (phone), which need no animation frame.
   */
  readonly frozen?: boolean;
  readonly shots: readonly Shot[];
}

const CLUSTER = ['#action-cluster'];
const SCENARIOS: readonly Scenario[] = [
  {
    name: 'workshop',
    state: freeport,
    presses: [{ selector: '#tab-workshop' }, { selector: '#panel [data-socket="sigil-1"]' }, { selector: '#panel [data-offer="module.sigil.arc-chain"]' }],
    reveal: '#panel button.primary[data-module]',
    shots: [{ at: 0, crops: ['#panel'], tag: 'offer' }],
  },
  {
    name: 'workshop-socketed',
    state: freeport,
    presses: [{ selector: '#tab-workshop' }, { selector: '#panel [data-socket="sigil-1"]' }, { selector: '#panel [data-offer="module.sigil.arc-chain"]' }, { selector: '#panel button.primary[data-module="module.sigil.arc-chain"]', wait: 700 }],
    shots: [{ at: 0, crops: ['#panel'], tag: 'fitted' }],
  },
  {
    name: 'ship-sockets',
    state: () => pilot(SPECTER, { 'sigil-1': ARC, 'sigil-2': SEED, 'sigil-3': WARD }),
    presses: [{ selector: '#btn-pause' }, { selector: '#btn-ship' }, { selector: '#panel [data-socket="sigil-1"]' }],
    shots: [{ at: 0, crops: ['#panel'], tag: 'page' }],
  },
  { name: 'buttons', state: () => fight(pilot(JACKAL, { 'sigil-1': ARC, 'sigil-2': FOLD }), [[SKIRMISHER, 60, -190]]), settle: 900, shots: [{ at: 0, crops: CLUSTER, tag: 'ready' }] },
  {
    name: 'arc',
    frozen: true,
    state: () => fight(pilot(JACKAL, { 'sigil-1': ARC, 'sigil-2': FOLD }), [[SKIRMISHER, 0, -170], [SKIRMISHER, -110, -210], [SKIRMISHER, 120, -230]]),
    settle: 600,
    presses: [{ selector: '#btn-spell-1', key: 'KeyQ', wait: 0 }],
    shots: [{ at: 70, focus: 'ship', half: 150, tag: 'bolts' }, { at: 160, focus: 'ship', half: 150, tag: 'bolts-b' }, { at: 1400, crops: CLUSTER, tag: 'recharging' }],
  },
  {
    name: 'sunseed',
    frozen: true,
    // Thrown east, across the wide side of a landscape screen, so the collapse and the burst stay in view.
    state: () => fight(pilot(SPECTER, { 'sigil-1': SEED, 'sigil-2': FOLD, 'sigil-3': WARD }, Math.PI / 2), [[RAIDER, 250, 0], [SKIRMISHER, 260, 70]]),
    settle: 500,
    presses: [{ selector: '#btn-spell-1', key: 'KeyQ', wait: 0 }],
    shots: [{ at: 450, focus: 'seed', half: 120, tag: 'flight' }, { at: 1250, focus: 'seed', half: 120, tag: 'collapse' }, { at: 1560, focus: 'seed', half: 120, tag: 'burst' }],
  },
  {
    name: 'fold',
    frozen: true,
    // Facing east: the fold runs along the wide side of the screen, the cube left behind clear of the combat banner.
    state: () => fight(pilot(JACKAL, { 'sigil-1': ARC, 'sigil-2': FOLD }, Math.PI / 2), [[SKIRMISHER, 220, -90]]),
    settle: 600,
    presses: [{ selector: '#btn-spell-2', key: 'KeyR', wait: 0 }],
    shots: [{ at: 60, focus: 'ship', half: 150, tag: 'folding' }, { at: 200, focus: 'ship', half: 150, tag: 'folding-b' }],
  },
  {
    name: 'ward',
    frozen: true,
    state: () => fight(pilot(SPECTER, { 'sigil-1': ARC, 'sigil-2': FOLD, 'sigil-3': WARD }), [[SKIRMISHER, 140, -120]]),
    settle: 300,
    shots: [{ at: 400, focus: 'ship', half: 60, crops: CLUSTER, tag: 'aura' }, { at: 600, onHit: true, focus: 'ship', half: 60, tag: 'ringing' }],
  },
  {
    name: 'disabled',
    state: () => {
      const s = fight(pilot(JACKAL, { 'sigil-1': ARC, 'sigil-2': FOLD }), [[SKIRMISHER, 60, -190]]);
      return { ...s, combat: { ...s.combat, shield: 1000, lastHitTick: s.tick } };
    },
    settle: 400,
    presses: [{ selector: '#btn-spell-1', key: 'KeyQ', wait: 150, force: true }],
    shots: [{ at: 0, crops: [...CLUSTER, '#toast'], tag: 'reason' }],
  },
  {
    name: 'reduce-motion',
    frozen: true,
    reduce: true,
    state: () => fight(pilot(SPECTER, { 'sigil-1': SEED, 'sigil-2': FOLD, 'sigil-3': WARD }, Math.PI / 2), [[RAIDER, 280, 0]]),
    settle: 400,
    presses: [{ selector: '#btn-spell-1', key: 'KeyQ', wait: 0 }],
    shots: [{ at: 250, focus: 'ship', half: 110, tag: 'still' }, { at: 550, focus: 'ship', half: 110, tag: 'still-b' }],
  },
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

async function openWith(context: BrowserContext, save: string, errors: string[], clock: boolean): Promise<Page> {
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
  if (clock) await page.clock.install();
  await page.goto(`${BASE}?e2e=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 20_000 }).catch(async (e: unknown) => {
    writeFileSync(join(OUT, 'debug-load.png'), await page.screenshot());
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
  readonly encounter: { readonly enemy: (Pos & { readonly hull: number }) | null };
  readonly systems: { readonly sigils: { readonly casts: readonly (Pos & { readonly kind: string; readonly collapseTick: number | null })[]; readonly wardUntilTick: number; readonly foldUntilTick: number } };
}

/** The last Sunseed seen, so the burst shot stays where the seed was. */
let lastSeed: Pos | null = null;

function focusAt(p: Probe, shot: Shot): Pos {
  if (shot.focus === 'enemy') return p.encounter.enemy ?? p.ship;
  if (shot.focus === 'seed') {
    const seed = p.systems.sigils.casts.find((c) => c.kind === 'sunseed');
    if (seed) lastSeed = seed;
    return seed ?? lastSeed ?? p.ship;
  }
  return p.ship;
}

/** A box (CSS pixels) cut from a screenshot taken at `dpr` device pixels per CSS pixel. */
function cut(full: Raster, box: { x: number; y: number; width: number; height: number }, dpr: number): Raster {
  const out = new Raster(box.width * dpr, box.height * dpr);
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) out.set(x, y, full.get(box.x * dpr + x, box.y * dpr + y));
  return out;
}

interface Tile {
  readonly file: string;
  readonly label: string;
}

/** The owner sheet's pictures (phone unless marked PC), in the order the ticket asks for them. */
const SHEET: readonly Tile[] = [
  { file: 'phone-workshop-offer-crop1.png', label: '1. Workshop: the sigil socket, the four for sale, Arc chain picked (price, what it does)' },
  { file: 'phone-workshop-socketed-fitted-crop1.png', label: '2. Workshop: Buy & fit pressed, Arc chain in the socket' },
  { file: 'phone-ship-sockets-page-crop1.png', label: '3. Ship page: three sigil sockets on a Specter (crystal icons)' },
  { file: 'phone-buttons-ready-crop1.png', label: '4. Two spell buttons in a fight: icon, Shield cost' },
  { file: 'pc-buttons-ready-crop1.png', label: '5. PC: the same, with Q and R' },
  { file: 'phone-arc-bolts-zoom.png', label: '6. Arc chain mid-cast: the bolt to the lock, jumping on' },
  { file: 'phone-arc-recharging-crop1.png', label: '7. Arc chain recharging: countdown and ring' },
  { file: 'phone-sunseed-flight-zoom.png', label: '8. Sunseed thrown' },
  { file: 'pc-sunseed-collapse-zoom.png', label: '9. Sunseed collapsing, pulling (PC)' },
  { file: 'pc-sunseed-burst-zoom.png', label: '10. Sunseed bursting (PC)' },
  { file: 'phone-fold-folding-zoom.png', label: '11. Fold: the cube left behind, the measured line' },
  { file: 'phone-ward-aura-zoom.png', label: '12. Ripple ward round the hull in a fight' },
  { file: 'phone-ward-ringing-zoom.png', label: '13. Ripple ward ringing after a hit' },
  { file: 'phone-disabled-reason-crop1.png', label: '14. Shield too low: greyed, cost in red' },
  { file: 'phone-disabled-reason-crop2.png', label: '15. Tapped anyway: the reason' },
  { file: 'phone-reduce-motion-still-zoom.png', label: '16. Reduce motion: the ward and the seed hold one pose' },
  { file: 'phone-reduce-motion-still-b-zoom.png', label: '17. Reduce motion, 300 ms later: the ward unchanged' },
];

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    for (const view of VIEWS) {
      const big = view.name === 'phone' ? 360 : 384;
      for (const sc of SCENARIOS) {
        lastSeed = null;
        const context = await browser.newContext({ viewport: view.viewport, deviceScaleFactor: view.deviceScaleFactor, hasTouch: view.hasTouch, isMobile: view.isMobile, reducedMotion: sc.reduce === true ? 'reduce' : 'no-preference' });
        const page = await openWith(context, encodeSave(sc.state(), 1000, Date.now()), errors, sc.frozen === true).catch((e: unknown) => {
          throw new Error(`${view.name}-${sc.name}: the save did not load (${String(e)}); page errors: ${errors.join(' | ')}`);
        });
        if (sc.settle !== undefined) await page.waitForTimeout(sc.settle);
        const frozen = sc.frozen === true;
        if (frozen) await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 20);
        /** Time passes: the stopped clock is moved on, or the script waits. */
        const pass = (ms: number): Promise<void> => (frozen ? page.clock.runFor(ms) : page.waitForTimeout(ms));
        for (const press of sc.presses ?? []) {
          if (press.key !== undefined && !view.hasTouch) await page.keyboard.press(press.key);
          else {
            const target = page.locator(press.selector).first();
            if ((await target.count()) === 0) throw new Error(`${view.name}-${sc.name}: ${press.selector} is missing`);
            if (frozen) await target.dispatchEvent('click');
            else await (view.hasTouch ? target.tap({ force: press.force === true }) : target.click({ force: press.force === true }));
          }
          // A key is read on the next frame.
          await pass(press.wait ?? (frozen ? 0 : 350));
          if (frozen && press.key !== undefined && !view.hasTouch) await pass(34);
        }
        if (sc.reveal !== undefined) await page.locator(sc.reveal).first().scrollIntoViewIfNeeded({ timeout: 3_000 }).catch(() => log.push(`${view.name}-${sc.name}: no ${sc.reveal} to reveal`));
        if (!frozen) await page.waitForFunction(() => !document.body.hasAttribute('data-monitor-fx'), undefined, { timeout: 5_000 }).catch(() => undefined);
        const t0 = Date.now();
        let ran = 0;
        for (const shot of sc.shots) {
          if (frozen) {
            if (shot.at > ran) await pass(shot.at - ran);
            ran = Math.max(ran, shot.at);
          } else {
            const wait = t0 + shot.at - Date.now();
            if (wait > 0) await page.waitForTimeout(wait);
          }
          const probe = (): Promise<Probe> => page.evaluate(() => (window as unknown as { beltbornState: () => Probe }).beltbornState());
          let p = await probe();
          if (shot.onHit === true) {
            const before = p.combat.shield;
            for (let i = 0; i < 150 && p.combat.shield >= before; i++) {
              await pass(17);
              if (frozen) ran += 17;
              p = await probe();
            }
          }
          const prefix = `${view.name}-${sc.name}-${shot.tag}`;
          // Where the zoom goes is read with the state, before the picture; the zoom is cut from that same picture.
          const vp = page.viewportSize()!;
          const centre = shot.focus === undefined ? null : await page.evaluate((s) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => Pos }).beltbornWorldToScreen(s.x, s.y), focusAt(p, shot));
          const fullPng = await page.screenshot();
          writeFileSync(join(OUT, `${prefix}.png`), fullPng);
          if (centre !== null) {
            const half = shot.half ?? 48;
            const zoom = { x: Math.max(0, Math.min(vp.width - 2 * half, Math.round(centre.x - half))), y: Math.max(0, Math.min(vp.height - 2 * half, Math.round(centre.y - half))), width: 2 * half, height: 2 * half };
            writeFileSync(join(OUT, `${prefix}-zoom.png`), cut(Raster.fromPng(fullPng), zoom, view.deviceScaleFactor).scaled(Math.max(1, Math.round(big / (2 * half * view.deviceScaleFactor)))).toPng());
          }
          for (const [i, selector] of (shot.crops ?? []).entries()) {
            const box = await page.locator(selector).first().boundingBox().catch(() => null);
            if (box === null) {
              log.push(`${prefix}: no ${selector} on screen (crop skipped)`);
              continue;
            }
            const pad = 6;
            const x = Math.max(0, Math.floor(box.x - pad));
            const y = Math.max(0, Math.floor(box.y - pad));
            const clip = { x, y, width: Math.min(vp.width - x, Math.ceil(box.width + 2 * pad)), height: Math.min(vp.height - y, Math.ceil(box.height + 2 * pad)) };
            const scale = Math.max(1, Math.min(4, Math.floor(640 / (clip.width * view.deviceScaleFactor))));
            writeFileSync(join(OUT, `${prefix}-crop${i + 1}.png`), Raster.fromPng(await page.screenshot({ clip })).scaled(scale).toPng());
          }
          const ui = await page.evaluate(() => {
            const b = (id: string): string => {
              const n = document.getElementById(id) as HTMLButtonElement | null;
              return n === null || n.hidden ? '-' : `${n.getAttribute('aria-label') ?? ''}${n.getAttribute('aria-disabled') === 'true' ? ' [greyed]' : ''}`;
            };
            const shown = ['btn-brake', 'btn-scan', 'btn-phase', 'btn-strafe', 'btn-spell-1', 'btn-spell-2', 'btn-action3', 'btn-action2', 'btn-action'].filter((id) => {
              const n = document.getElementById(id);
              return n !== null && !n.hidden && n.getBoundingClientRect().width > 0;
            });
            return { spell1: b('btn-spell-1'), spell2: b('btn-spell-2'), toast: (document.getElementById('toast')?.hidden ?? true) ? '' : (document.getElementById('toast-text')?.textContent ?? ''), cluster: shown.join(','), motion: document.body.classList.contains('reduce-motion') };
          });
          const sig = p.systems.sigils;
          log.push(`${prefix} +${frozen ? `${ran} ms game time` : `${Date.now() - t0}ms`}: tick ${p.tick}, shield ${p.combat.shield} hull ${p.combat.hull}, casts [${sig.casts.map((c) => `${c.kind}${c.collapseTick === null ? '' : ' collapsing'}`).join(', ')}], ward until ${sig.wardUntilTick}, fold until ${sig.foldUntilTick}, spell 1 "${ui.spell1}", spell 2 "${ui.spell2}", toast "${ui.toast}", cluster [${ui.cluster}], reduce-motion class ${ui.motion}`);
        }
        await context.close();
      }
    }
    // The owner sheet: one labelled picture per thing to judge, on one page.
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    const tiles = SHEET.filter((t) => existsSync(join(OUT, t.file))).map((t) => `<figure><img src="data:image/png;base64,${readFileSync(join(OUT, t.file)).toString('base64')}"><figcaption>${t.label}</figcaption></figure>`).join('');
    await page.setContent(`<!doctype html><html><head><style>body{margin:0;padding:16px;background:#0b1020;color:#c8d3e0;font:14px system-ui,sans-serif}h1{font-size:18px;margin:0 0 12px}main{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start}figure{margin:0;background:#141b30;padding:6px;border:1px solid #26314f}img{display:block;image-rendering:pixelated;max-width:372px;max-height:300px}figcaption{margin-top:4px;font-size:12px}</style></head><body><h1>M7-SIGILS-01: sigil sockets, spell buttons and the four first sigils (candidate)</h1><main>${tiles}</main></body></html>`);
    await page.waitForTimeout(200);
    writeFileSync(join(OUT, 'owner-sheet.png'), await page.screenshot({ fullPage: true }));
    await browser.close();
  } finally {
    server.kill();
  }
  log.push(errors.length === 0 ? 'console errors: none' : `console errors: ${errors.join(' | ')}`);
  writeFileSync(join(OUT, 'capture-log.txt'), log.join('\n') + '\n');
  console.log(log.join('\n'));
}

await main();
