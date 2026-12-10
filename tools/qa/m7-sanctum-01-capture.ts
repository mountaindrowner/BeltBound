/**
 * node tools/qa/m7-sanctum-01-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * M7-SANCTUM-01 evidence, focused (not `npm run qa:capture`; adapted from tools/qa/m7-sigils-capture.ts): prepared
 * saves loaded into the production build in headless Chromium at a landscape phone (844x390, touch, 2 device pixels
 * per CSS pixel) and a PC window (1280x720), buttons pressed as a player would. To docs/testing/evidence/m7-sanctum-01/
 * (or `out-dir`):
 * - approach: flying below the Ninth in the Glass Shoal, the sanctum in view; again 15 s of game time later (a quarter
 *   turn of the rock, the ring and bubble fixed, the motes moved on);
 * - hail: crossing into the dock ring: Held-Chord's hail as a toast;
 * - sigils: docked: the Sigils tab (sigil sockets only, the four for sale), a socket and Arc chain picked;
 * - bought: Buy & fit pressed: the socket filled;
 * - keeper: the Keeper tab;
 * - freeport-sky: flying at the Drift Freeport: the Ninth's bubble far off in the sky;
 * - freeport-pointer: docked at the Freeport: the Workshop's line pointing to the Ninth;
 * - reduce-motion: the device asks for less motion: the Ninth upright and still (two shots 15 s of game time apart);
 * - old-save: the schema 31 fixture that bought sigils at the Freeport (tests/fixtures/save-v31-freeport-sigils-bought.json)
 *   loads, docked at the Freeport;
 * - owner-sheet.png: a labelled summary of the above.
 * Read-only: the saves are built through the same pure functions the game uses; the page is only watched (?e2e=1 probes).
 * QA_PORT picks the preview port (4196). Browser emulation is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { Raster } from '../art/lib/raster.ts';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-sanctum-01'));
const PORT = Number(process.env['QA_PORT'] ?? 4196);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
const NINTH = 'station.drift.ninth';
const FREEPORT = 'station.drift.freeport';
const JACKAL = 'hull.ragline.jackal';
const AC = 'module.weapon.autocannon-mk1';
const FIXTURE = join(ROOT, 'tests/fixtures/save-v31-freeport-sigils-bought.json');

if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
let cmdId = 0;

type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;

function must(s: GameState, body: Body): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.m7-sanctum.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${body.type}: ${r.code} ${r.detail}`);
  return r.value.state;
}

const lessonsDone = (s: GameState): GameState => ({ ...s, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } });

function stationOf(id: string): { sector: string; x: number; y: number; dockRadius: number; collisionRadius: number } {
  const sector = [...content.sectors.values()].find((x) => x.stations.some((st) => st.id === id))!;
  const st = sector.stations.find((x) => x.id === id)!;
  return { sector: sector.id, x: st.x, y: st.y, dockRadius: st.dockRadius, collisionRadius: st.collisionRadius };
}

/**
 * A Jackal with an autocannon past onboarding, `dy` below and `dx` east of station `id` (north is -y), still, no
 * spawns; the Ninth charted. The view at rest is 270 world pixels tall, so a ship beside the Ninth (dx 150) keeps the
 * whole bubble in view on both screens.
 */
function near(id: string, dy: number, vy = 0, dx = 0): GameState {
  const st = stationOf(id);
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  s = enterSector(content, s, st.sector, st.x + dx, st.y + dy, 0, []);
  s = { ...s, flags: { ...s.flags, 'seen.station.drift.ninth': true }, hullId: JACKAL, modules: { 'module-instance.900': AC }, fit: { 'weapon-1': 'module-instance.900' }, nextInstance: 950, fitVersion: s.fitVersion + 1, credits: 20_000, target: id, encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(content, s);
  return lessonsDone({ ...s, ship: { ...s.ship, vx: 0, vy }, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } });
}

function dockedAt(id: string): GameState {
  return must(must(near(id, stationOf(id).dockRadius - 20), { type: 'Dock', station: id }), { type: 'SkipDocking' });
}

type Focus = 'ninth' | 'ship';
interface Shot {
  readonly at: number;
  readonly focus?: Focus;
  /** Half the zoom box, in world pixels (the view at rest is 270 world pixels tall). */
  readonly half?: number;
  readonly crops?: readonly string[];
  readonly tag: string;
}
interface Press {
  readonly selector: string;
  readonly wait?: number;
}
interface Scenario {
  readonly name: string;
  readonly save: () => string;
  readonly presses?: readonly Press[];
  readonly reveal?: string;
  readonly reduce?: boolean;
  readonly settle?: number;
  /** The page's clock is stopped after the settle and moved on only by the script (Playwright's fake clock). */
  readonly frozen?: boolean;
  readonly shots: readonly Shot[];
}

const save = (s: () => GameState) => (): string => encodeSave(s(), 1000, Date.now());
const SOCKET = [{ selector: '#panel [data-socket="sigil-1"]' }, { selector: '#panel [data-offer="module.sigil.arc-chain"]' }];
const SCENARIOS: readonly Scenario[] = [
  { name: 'approach', frozen: true, save: save(() => near(NINTH, 0, 0, 150)), settle: 900, shots: [{ at: 0, focus: 'ninth', half: 100, tag: 'a' }, { at: 15_250, focus: 'ninth', half: 100, tag: 'b' }] },
  // Just outside the dock ring, drifting in: the keeper's hail as the ring is crossed.
  { name: 'hail', save: save(() => near(NINTH, stationOf(NINTH).dockRadius + 6, -60)), settle: 1400, shots: [{ at: 0, crops: ['#toast'], tag: 'toast' }] },
  { name: 'sigils', save: save(() => dockedAt(NINTH)), presses: SOCKET, reveal: '#panel button.primary[data-module]', shots: [{ at: 0, crops: ['#panel'], tag: 'offer' }] },
  { name: 'sigils-tab', save: save(() => dockedAt(NINTH)), shots: [{ at: 0, crops: ['#panel'], tag: 'open' }] },
  { name: 'bought', save: save(() => dockedAt(NINTH)), presses: [...SOCKET, { selector: '#panel button.primary[data-module="module.sigil.arc-chain"]', wait: 700 }], shots: [{ at: 0, crops: ['#panel'], tag: 'fitted' }] },
  { name: 'keeper', save: save(() => dockedAt(NINTH)), presses: [{ selector: '#tab-keeper' }], shots: [{ at: 0, crops: ['#panel'], tag: 'page' }] },
  { name: 'freeport-sky', save: save(() => near(FREEPORT, 260)), settle: 1200, shots: [{ at: 0, tag: 'sky' }] },
  { name: 'freeport-pointer', save: save(() => dockedAt(FREEPORT)), presses: [{ selector: '#tab-workshop' }], reveal: '#sigil-pointer', shots: [{ at: 0, crops: ['#panel', '#sigil-pointer'], tag: 'workshop' }] },
  { name: 'reduce-motion', frozen: true, reduce: true, save: save(() => near(NINTH, 0, 0, 150)), settle: 900, shots: [{ at: 0, focus: 'ninth', half: 100, tag: 'still' }, { at: 15_250, focus: 'ninth', half: 100, tag: 'still-b' }] },
  { name: 'old-save', save: () => readFileSync(FIXTURE, 'utf8').trim(), shots: [{ at: 0, tag: 'loaded' }] },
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

async function openWith(context: BrowserContext, text: string, errors: string[], clock: boolean): Promise<Page> {
  const first = await context.newPage();
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
  await injectSave(first, text);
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
  readonly sectorId: string;
  readonly dockedAt: string | null;
  readonly credits: number;
  readonly ship: Pos;
  readonly fit: Readonly<Record<string, string>>;
  readonly modules: Readonly<Record<string, string>>;
  readonly flags: Readonly<Record<string, boolean>>;
}

function cut(full: Raster, box: { x: number; y: number; width: number; height: number }, dpr: number): Raster {
  const out = new Raster(box.width * dpr, box.height * dpr);
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) out.set(x, y, full.get(box.x * dpr + x, box.y * dpr + y));
  return out;
}

interface Tile {
  readonly file: string;
  readonly label: string;
}

const SHEET: readonly Tile[] = [
  { file: 'phone-approach-a-zoom.png', label: '1. The Ninth on approach: tower on its rock, ring, bubble, collar, motes' },
  { file: 'phone-approach-b-zoom.png', label: '2. 15 s later: the rock a quarter turn on, light still upper left' },
  { file: 'pc-approach-a.png', label: '3. PC: approaching the Ninth' },
  { file: 'phone-hail-toast-crop1.png', label: "4. Into the dock ring: Held-Chord's hail" },
  { file: 'phone-sigils-tab-open-crop1.png', label: '5. Docked: the Sigils tab (sigil sockets only)' },
  { file: 'phone-sigils-offer-crop1.png', label: '6. A socket and Arc chain picked' },
  { file: 'phone-bought-fitted-crop1.png', label: '7. Buy & fit: Arc chain in the socket' },
  { file: 'phone-keeper-page-crop1.png', label: '8. The Keeper tab' },
  { file: 'pc-sigils-tab-open.png', label: '9. PC: docked at the Ninth (the tuning room behind)' },
  { file: 'phone-freeport-sky-sky.png', label: "10. Drift Freeport: the Ninth's bubble far off in the sky" },
  { file: 'phone-freeport-pointer-workshop-crop2.png', label: '11. Freeport Workshop: the line pointing to the Ninth' },
  { file: 'phone-reduce-motion-still-zoom.png', label: '12. Reduce motion: upright and still' },
  { file: 'phone-reduce-motion-still-b-zoom.png', label: '13. Reduce motion, 15 s later: the same' },
  { file: 'phone-old-save-loaded.png', label: '14. A v31 save that bought sigils at the Freeport loads' },
];

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  const ninth = stationOf(NINTH);
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    for (const view of VIEWS) {
      const big = view.name === 'phone' ? 480 : 512;
      for (const sc of SCENARIOS) {
        const context = await browser.newContext({ viewport: view.viewport, deviceScaleFactor: view.deviceScaleFactor, hasTouch: view.hasTouch, isMobile: view.isMobile, reducedMotion: sc.reduce === true ? 'reduce' : 'no-preference' });
        const page = await openWith(context, sc.save(), errors, sc.frozen === true).catch((e: unknown) => {
          throw new Error(`${view.name}-${sc.name}: the save did not load (${String(e)}); page errors: ${errors.join(' | ')}`);
        });
        if (sc.settle !== undefined) await page.waitForTimeout(sc.settle);
        const frozen = sc.frozen === true;
        if (frozen) await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 300);
        const pass = (ms: number): Promise<void> => (frozen ? page.clock.runFor(ms) : page.waitForTimeout(ms));
        for (const press of sc.presses ?? []) {
          const target = page.locator(press.selector).first();
          if ((await target.count()) === 0) throw new Error(`${view.name}-${sc.name}: ${press.selector} is missing`);
          if (frozen) await target.dispatchEvent('click');
          else await (view.hasTouch ? target.tap() : target.click());
          await pass(press.wait ?? (frozen ? 0 : 350));
        }
        if (sc.reveal !== undefined) await page.locator(sc.reveal).first().scrollIntoViewIfNeeded({ timeout: 3_000 }).catch(() => log.push(`${view.name}-${sc.name}: no ${sc.reveal} to reveal`));
        if (!frozen) await page.waitForFunction(() => !document.body.hasAttribute('data-monitor-fx'), undefined, { timeout: 5_000 }).catch(() => undefined);
        const t0 = Date.now();
        let ran = 0;
        for (const shot of sc.shots) {
          if (frozen) {
            // In steps, so the game's frame loop keeps up with the stopped clock.
            while (ran < shot.at) {
              const step = Math.min(500, shot.at - ran);
              await pass(step);
              ran += step;
            }
          } else {
            const wait = t0 + shot.at - Date.now();
            if (wait > 0) await page.waitForTimeout(wait);
          }
          const p = await page.evaluate(() => (window as unknown as { beltbornState: () => Probe }).beltbornState());
          const prefix = `${view.name}-${sc.name}-${shot.tag}`;
          const vp = page.viewportSize()!;
          const centre = shot.focus === undefined ? null : await page.evaluate((s) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => Pos }).beltbornWorldToScreen(s.x, s.y), shot.focus === 'ninth' ? ninth : p.ship);
          const fullPng = await page.screenshot();
          writeFileSync(join(OUT, `${prefix}.png`), fullPng);
          if (centre !== null) {
            const half = Math.min(Math.round(((shot.half ?? 48) * vp.height) / 270), Math.floor(vp.height / 2));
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
          const ui = await page.evaluate(() => ({
            toast: (document.getElementById('toast')?.hidden ?? true) ? '' : (document.getElementById('toast-text')?.textContent ?? ''),
            tabs: [...document.querySelectorAll('#panel [role="tab"], #panel nav button')].map((n) => n.textContent?.trim() ?? '').filter((t) => t.length > 0).join('|'),
            motion: document.body.classList.contains('reduce-motion'),
          }));
          const sigils = Object.entries(p.fit).filter(([slot]) => slot.startsWith('sigil-')).map(([slot, inst]) => `${slot}=${p.modules[inst] ?? inst}`);
          log.push(`${prefix} +${frozen ? `${ran} ms game time` : `${Date.now() - t0}ms`}: tick ${p.tick}, sector ${p.sectorId}, docked ${p.dockedAt ?? '-'}, ship (${Math.round(p.ship.x)}, ${Math.round(p.ship.y)}), credits ${p.credits}, sigils [${sigils.join(', ')}], charted ${p.flags['seen.station.drift.ninth'] === true}, toast "${ui.toast}", tabs [${ui.tabs}], reduce-motion class ${ui.motion}`);
        }
        await context.close();
      }
    }
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    const tiles = SHEET.filter((t) => existsSync(join(OUT, t.file))).map((t) => `<figure><img src="data:image/png;base64,${readFileSync(join(OUT, t.file)).toString('base64')}"><figcaption>${t.label}</figcaption></figure>`).join('');
    await page.setContent(`<!doctype html><html><head><style>body{margin:0;padding:16px;background:#0b1020;color:#c8d3e0;font:14px system-ui,sans-serif}h1{font-size:18px;margin:0 0 12px}main{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start}figure{margin:0;background:#141b30;padding:6px;border:1px solid #26314f}img{display:block;image-rendering:pixelated;max-width:372px;max-height:300px}figcaption{margin-top:4px;font-size:12px;max-width:372px}</style></head><body><h1>M7-SANCTUM-01: the Ninth, the first sigil sanctum (candidate)</h1><main>${tiles}</main></body></html>`);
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
