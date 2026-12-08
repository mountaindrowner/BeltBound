/**
 * node tools/qa/m7-combat-polish-capture.ts <tag> [out-dir]   (requires a prior `npm run build` in the checkout served)
 *
 * Combat polish evidence (owner, 2026-12-08: smaller conjured shapes at the muzzles, the ward round the whole ship, the
 * Kestrel's crystal between its prongs removed), focused (not `npm run qa:capture`): the production build in headless
 * Chromium at 1280x720, four ships in a fight with every gun firing on a Red Wake skirmisher ahead:
 * - <ship>-arcshell: the Arcshell bubble up (the fight shows it) and the guns' conjured shapes;
 * - <ship>-ward: the same with the Ripple ward socketed (its prism round the hull);
 * - hostile: the skirmisher itself firing back (its red conjure on its muzzle and its red bubble);
 * - kestrel-calm: the Kestrel cruising, no fight (its nose: the crystal between the tool forks, before, and none after).
 * Each as a 1x crop round the ship and the same crop at 3x, named `<tag>-<scenario>-1x.png` / `-3x.png`, to
 * docs/testing/evidence/m7-combat-polish/ (or `out-dir`); once both runs are there, `compare-<scenario>.png` puts the
 * two 3x crops side by side. Run it once on the old build (`before`) and once on the new
 * (`after`); QA_ROOT picks the checkout whose `dist/` is served (default this one), QA_PORT the preview port (4197).
 * The saves are built through the same pure functions the game uses and put in the game's IndexedDB; the page is only
 * watched (?e2e=1 probes). A ship with no sigil socket is given the Ripple ward straight in its fit (evidence only: the
 * game would not sell it one). Browser emulation is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { drawText, textWidth } from '../art/lib/pixel-font.ts';
import { Raster, type Rgba } from '../art/lib/raster.ts';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { freshEnemy } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';

const HERE = resolve(import.meta.dirname, '../..');
const TAG = process.argv[2];
if (TAG !== 'before' && TAG !== 'after') throw new Error('usage: node tools/qa/m7-combat-polish-capture.ts before|after [out-dir]');
const OUT = resolve(process.argv[3] ?? join(HERE, 'docs/testing/evidence/m7-combat-polish'));
const SERVED = resolve(process.env['QA_ROOT'] ?? HERE);
const PORT = Number(process.env['QA_PORT'] ?? 4197);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
const SHALE = 'sector.anchor.shale-belt';
const AC = 'module.weapon.autocannon-mk1';
const WARD = 'module.sigil.ripple-ward';
const SKIRMISHER = 'enemy.red-wake.skirmisher';

if (!existsSync(join(SERVED, 'dist/index.html'))) throw new Error(`${SERVED}/dist is missing; run \`npm run build\` there first`);
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
let cmdId = 0;
type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;
function must(s: GameState, body: Body): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.m7-combat-polish.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${body.type}: ${r.code}`);
  return r.value.state;
}

/** A pilot in the Shale Belt facing north on `hull`, an autocannon on every weapon slot, the Ripple ward if `ward`; no spawns. */
function pilot(hull: string, ward: boolean): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  s = { ...s, flags: { ...s.flags, 'deed.first-claim': true, 'unlock.cinder': true } };
  s = enterSector(content, s, SHALE, -1500, 1350, 0, []);
  const modules: Record<string, string> = {};
  const fit: Record<string, string> = {};
  content.hulls.get(hull)!.slots.filter((x) => x.type === 'weapon').forEach((slot, i) => {
    modules[`module-instance.${900 + i}`] = AC;
    fit[slot.id] = `module-instance.${900 + i}`;
  });
  if (ward) {
    modules['module-instance.940'] = WARD;
    fit['sigil-1'] = 'module-instance.940';
  }
  s = { ...s, hullId: hull, modules, fit, nextInstance: 950, fitVersion: s.fitVersion + 1, target: null, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(content, s);
  return { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false }, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
}

/** A Red Wake skirmisher `dy` ahead (north is -y) and a little to the side, on the attack, selected; our guns firing. */
function fight(s: GameState, dx = 30, dy = -150): GameState {
  const enemy: EnemyState = { ...freshEnemy(content.enemies.get(SKIRMISHER)!, 'enemy.instance.70', s.ship.x + dx, s.ship.y + dy, Math.atan2(-dx, dy), null, null, null), mode: 'attack' };
  return { ...s, target: enemy.id, combat: { ...s.combat, firing: true }, encounter: { ...s.encounter, enemy, wing: [], nextEnemy: 90 } };
}

interface Scenario {
  readonly name: string;
  readonly state: () => GameState;
  readonly focus: 'ship' | 'enemy';
  /** Half the crop (CSS px). */
  readonly half: number;
}
const SHIPS: readonly [string, string, number][] = [
  ['kestrel', 'hull.union.kestrel', 80],
  ['needle', 'hull.vela.needle', 80],
  ['burro', 'hull.union.burro', 80],
  ['manta', 'hull.pelagi.manta', 100],
];
const SCENARIOS: readonly Scenario[] = [
  ...SHIPS.flatMap(([name, hull, half]): Scenario[] => [
    { name: `${name}-arcshell`, state: () => fight(pilot(hull, false)), focus: 'ship', half },
    { name: `${name}-ward`, state: () => fight(pilot(hull, true)), focus: 'ship', half: half + 24 },
  ]),
  { name: 'hostile', state: () => fight(pilot('hull.union.kestrel', false), 20, -110), focus: 'enemy', half: 60 },
  { name: 'kestrel-calm', state: () => pilot('hull.union.kestrel', false), focus: 'ship', half: 40 },
];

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
  readonly combat: { readonly shield: number; readonly firing: boolean };
  readonly encounter: { readonly enemy: Pos | null };
}

function label(text: string, colour: Rgba): Raster {
  const r = new Raster(textWidth(text) + 1, 6);
  drawText(r, text, 0, 0, colour);
  return r.scaled(2);
}

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(SERVED, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: SERVED, stdio: 'ignore' });
  const log: string[] = [`${TAG}: serving ${SERVED === HERE ? 'this checkout' : 'another checkout'}'s dist at 1280x720`];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    for (const sc of SCENARIOS) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
      const page = await openWith(context, encodeSave(sc.state(), 1000, Date.now()), errors);
      // Long enough for the guns to start (the conjure grows in over 160 ms) and a few rounds to land.
      await page.waitForTimeout(1300);
      const p = await page.evaluate(() => (window as unknown as { beltbornState: () => Probe }).beltbornState());
      const at = sc.focus === 'enemy' ? (p.encounter.enemy ?? p.ship) : p.ship;
      const c = await page.evaluate((s) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => Pos }).beltbornWorldToScreen(s.x, s.y), at);
      const vp = page.viewportSize()!;
      const half = sc.half;
      const clip = { x: Math.max(0, Math.min(vp.width - 2 * half, Math.round(c.x - half))), y: Math.max(0, Math.min(vp.height - 2 * half, Math.round(c.y - half))), width: 2 * half, height: 2 * half };
      const one = Raster.fromPng(await page.screenshot({ clip }));
      writeFileSync(join(OUT, `${TAG}-${sc.name}-1x.png`), one.toPng());
      writeFileSync(join(OUT, `${TAG}-${sc.name}-3x.png`), one.scaled(3).toPng());
      log.push(`${TAG}-${sc.name}: tick ${p.tick}, shield ${p.combat.shield}, firing ${p.combat.firing}, ${sc.focus} at ${Math.round(at.x)},${Math.round(at.y)}${p.encounter.enemy === null ? ', no hostile' : ', hostile present'}`);
      await context.close();
    }
    await browser.close();
  } finally {
    server.kill();
  }
  log.push(errors.length === 0 ? 'console errors: none' : `console errors: ${errors.join(' | ')}`);
  writeFileSync(join(OUT, `${TAG}-capture-log.txt`), log.join('\n') + '\n');
  // With both runs on disk: one sheet per scenario, before and after side by side at 3x (tool-only colours).
  for (const sc of SCENARIOS) {
    const files = ['before', 'after'].map((t) => join(OUT, `${t}-${sc.name}-3x.png`));
    if (!files.every((f) => existsSync(f))) continue;
    const [b, a] = files.map((f) => Raster.fromPng(readFileSync(f))) as [Raster, Raster];
    const gap = 12;
    const sheet = new Raster(b.width + a.width + gap * 3, Math.max(b.height, a.height) + 36);
    sheet.fill([12, 16, 26, 255]);
    sheet.blit(label('BEFORE', [200, 200, 200, 255]), gap, 8);
    sheet.blit(label('AFTER', [200, 200, 200, 255]), gap * 2 + b.width, 8);
    sheet.blit(b, gap, 28);
    sheet.blit(a, gap * 2 + b.width, 28);
    writeFileSync(join(OUT, `compare-${sc.name}.png`), sheet.toPng());
  }
  console.log(log.join('\n'));
}

await main();
