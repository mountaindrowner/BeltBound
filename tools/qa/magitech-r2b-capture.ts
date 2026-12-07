/**
 * node tools/qa/magitech-r2b-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * Magitech retrofit R2b evidence (the signature magic piece, docs/design/magitech/r2b/README.md), focused (not `npm
 * run qa:capture`): four ships in flight in the production build, headless Chromium at a landscape phone (844x390,
 * touch, 2 device pixels per CSS pixel) and a PC window (1280x720). Per scenario a full still and two nearest-pixel
 * zooms on the ship 0.6 s apart (the piece moves: bob, pulse, turn), to docs/testing/evidence/magitech-r2b/ (or
 * `out-dir`), plus `owner-sheet.png` (the PC zooms side by side) and one Reduce motion zoom of the Kestrel:
 * - kestrel: our Kestrel cruising (Union: one floating violet stone between the tool forks, the prism glint);
 * - tern: a Helix patrol corvette (a pulsing hex seam down the spine; another faction, so no glint);
 * - jackal: a Red Wake skirmisher (Ragline Jackal: a cracked red stone that sputters), selected, off the beam;
 * - meridian: our Meridian One, a capital (a tilted meridian ring turning round the core, its far half behind).
 * Read-only: the saves are built through the same pure functions the game uses and put in the game's IndexedDB; the
 * page is only watched (?e2e=1 probes). QA_PORT picks the preview port (4194). Browser emulation is not device
 * verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { drawText, textWidth } from '../art/lib/pixel-font.ts';
import { Raster, type Rgba } from '../art/lib/raster.ts';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { enemyRhythm } from '../../src/domain/encounters.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/magitech-r2b'));
const PORT = Number(process.env['QA_PORT'] ?? 4194);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
const SHALE = 'sector.anchor.shale-belt';
const KESTREL = 'hull.union.kestrel';
const AC = 'module.weapon.autocannon-mk1';

if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
let cmdId = 0;

type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;

function must(s: GameState, body: Body): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.magitech-r2b.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${body.type}: ${r.code}`);
  return r.value.state;
}

/** A pilot past onboarding in the Shale Belt, facing north, flying `hull` (the Kestrel) with an autocannon; no spawns. */
function pilot(hull = KESTREL): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  s = { ...s, flags: { ...s.flags, 'deed.first-claim': true, 'unlock.cinder': true } };
  s = enterSector(content, s, SHALE, -1500, 1350, 0, []);
  s = { ...s, hullId: hull, modules: { ...s.modules, 'module-instance.900': AC }, fit: { 'weapon-1': 'module-instance.900' }, fitVersion: s.fitVersion + 1, target: null, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(content, s);
  return { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false }, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
}

/** A hostile `def` `dx`,`dy` from the ship (north is -y), facing it, between its shots, selected; our guns off. */
function hostile(def: string, dx: number, dy: number): GameState {
  const s = pilot();
  const d = content.enemies.get(def)!;
  const base: EnemyState = { id: 'enemy.instance.70', def: d.id, x: s.ship.x + dx, y: s.ship.y + dy, heading: Math.atan2(-dx, dy), hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
  const r = enemyRhythm(d, base);
  const enemy = { ...base, cycle: r.charge + r.fire };
  return { ...s, target: enemy.id, encounter: { ...s.encounter, enemy, wing: [], nextEnemy: 71 } };
}

interface Scenario {
  readonly name: string;
  readonly state: () => GameState;
  readonly focus: 'ship' | 'enemy';
  readonly half: number;
  readonly title: string;
}
const SCENARIOS: readonly Scenario[] = [
  { name: 'kestrel', state: () => pilot(), focus: 'ship', half: 48, title: 'KESTREL - OURS - FLOATING STONE' },
  { name: 'tern', state: () => hostile('enemy.helix.patrol-corvette', 110, -30), focus: 'enemy', half: 56, title: 'HELIX TERN - HEX SEAM' },
  { name: 'jackal', state: () => hostile('enemy.red-wake.skirmisher', 120, 70), focus: 'enemy', half: 56, title: 'RED WAKE JACKAL - CRACKED STONE' },
  { name: 'meridian', state: () => pilot('hull.meridian.meridian-one'), focus: 'ship', half: 100, title: 'MERIDIAN ONE - OURS - TILTED RING' },
];

function label(text: string, colour: Rgba, scale = 2): Raster {
  const r = new Raster(textWidth(text) + 1, 6);
  drawText(r, text, 0, 0, colour);
  return r.scaled(scale);
}

/** The PC zooms, two frames per ship, side by side under their names (tool-only colours). */
function ownerSheet(rows: readonly { readonly title: string; readonly a: Raster; readonly b: Raster }[]): Raster {
  const gap = 16;
  const cell = Math.max(...rows.flatMap((r) => [r.a.width, r.a.height]));
  const colW = 2 * cell + gap * 3;
  const rowH = 24 + cell + gap;
  const sheet = new Raster(gap + 2 * colW, 40 + Math.ceil(rows.length / 2) * rowH);
  sheet.fill([12, 16, 26, 255]);
  sheet.blit(label('MAGITECH R2B IN FLIGHT - PRODUCTION BUILD AT 1280X720 - EACH SHIP TWICE, 0.6 S APART', [230, 230, 230, 255]), gap, 12);
  rows.forEach((r, i) => {
    const x = gap + (i % 2) * colW;
    const y = 40 + Math.floor(i / 2) * rowH;
    sheet.blit(label(r.title, [150, 160, 180, 255]), x, y);
    sheet.blit(r.a, x, y + 20);
    sheet.blit(r.b, x + cell + gap, y + 20);
  });
  return sheet;
}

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
interface Probe {
  readonly tick: number;
  readonly ship: Pos;
  readonly encounter: { readonly enemy: Pos | null };
}

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    const rows: { title: string; a: Raster; b: Raster }[] = [];
    for (const view of VIEWS) {
      const big = view.name === 'phone' ? 320 : 480;
      for (const sc of SCENARIOS) {
        const context = await browser.newContext({ viewport: view.viewport, deviceScaleFactor: view.deviceScaleFactor, hasTouch: view.hasTouch, isMobile: view.isMobile, reducedMotion: 'no-preference' });
        const page = await openWith(context, encodeSave(sc.state(), 1000, Date.now()), errors);
        await page.waitForTimeout(900);
        const p = await page.evaluate(() => (window as unknown as { beltbornState: () => Probe }).beltbornState());
        const prefix = `${view.name}-${sc.name}`;
        writeFileSync(join(OUT, `${prefix}.png`), await page.screenshot());
        const at = sc.focus === 'enemy' ? (p.encounter.enemy ?? p.ship) : p.ship;
        const c = await page.evaluate((s) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => Pos }).beltbornWorldToScreen(s.x, s.y), at);
        const vp = page.viewportSize()!;
        const half = sc.half;
        const zoom = { x: Math.max(0, Math.min(vp.width - 2 * half, Math.round(c.x - half))), y: Math.max(0, Math.min(vp.height - 2 * half, Math.round(c.y - half))), width: 2 * half, height: 2 * half };
        const k = Math.max(1, Math.round(big / (2 * half * view.deviceScaleFactor)));
        const a = Raster.fromPng(await page.screenshot({ clip: zoom })).scaled(k);
        await page.waitForTimeout(600);
        // A hostile flies on: find it again for the second look.
        const p2 = await page.evaluate(() => (window as unknown as { beltbornState: () => Probe }).beltbornState());
        const at2 = sc.focus === 'enemy' ? (p2.encounter.enemy ?? p2.ship) : p2.ship;
        const c2 = await page.evaluate((s) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => Pos }).beltbornWorldToScreen(s.x, s.y), at2);
        const zoom2 = { ...zoom, x: Math.max(0, Math.min(vp.width - 2 * half, Math.round(c2.x - half))), y: Math.max(0, Math.min(vp.height - 2 * half, Math.round(c2.y - half))) };
        const b = Raster.fromPng(await page.screenshot({ clip: zoom2 })).scaled(k);
        writeFileSync(join(OUT, `${prefix}-zoom.png`), a.toPng());
        writeFileSync(join(OUT, `${prefix}-zoom-b.png`), b.toPng());
        if (view.name === 'pc') rows.push({ title: sc.title, a, b });
        log.push(`${prefix}: tick ${p.tick}, ${sc.focus} at ${Math.round(at.x)},${Math.round(at.y)} (screen ${Math.round(c.x)},${Math.round(c.y)})${p.encounter.enemy === null ? '' : ', hostile present'}`);
        await context.close();
      }
    }
    // Reduce motion: the piece holds its still pose (two zooms 1.2 s apart should match on the piece).
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
    const page = await openWith(context, encodeSave(pilot(), 1000, Date.now()), errors);
    await page.waitForTimeout(900);
    const p = await page.evaluate(() => (window as unknown as { beltbornState: () => Probe }).beltbornState());
    const c = await page.evaluate((s) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => Pos }).beltbornWorldToScreen(s.x, s.y), p.ship);
    const clip = { x: Math.round(c.x - 48), y: Math.round(c.y - 48), width: 96, height: 96 };
    writeFileSync(join(OUT, 'pc-kestrel-reduce-motion-zoom.png'), Raster.fromPng(await page.screenshot({ clip })).scaled(5).toPng());
    await page.waitForTimeout(1200);
    writeFileSync(join(OUT, 'pc-kestrel-reduce-motion-zoom-b.png'), Raster.fromPng(await page.screenshot({ clip })).scaled(5).toPng());
    log.push('pc-kestrel-reduce-motion: reducedMotion "reduce", two zooms 1.2 s apart');
    await context.close();
    await browser.close();
    writeFileSync(join(OUT, 'owner-sheet.png'), ownerSheet(rows).toPng());
  } finally {
    server.kill();
  }
  log.push(errors.length === 0 ? 'console errors: none' : `console errors: ${errors.join(' | ')}`);
  writeFileSync(join(OUT, 'capture-log.txt'), log.join('\n') + '\n');
  console.log(log.join('\n'));
}

await main();
