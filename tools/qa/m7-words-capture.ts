/**
 * node tools/qa/m7-words-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * M7-WORDS-01 evidence (words styling D, "Shields that sing"; narrative/passes/2026-12-06-magitech-words/), focused
 * (not `npm run qa:capture`), in the pattern of tools/qa/magitech-r3-capture.ts: prepared saves loaded into the
 * production build in headless Chromium at a landscape phone (844x390, touch, 2 device pixels per CSS pixel) and a PC
 * window (1280x720). Per scenario a full still and crops, to docs/testing/evidence/m7-words-01/ (or `out-dir`):
 * - hud-locked: the guns pushed past the top of the heat bar, so the crystal locks: the HUD (its heat label is for
 *   screen readers and reads `LOCKED 3s`) and the Ship page's heat bar, which shows the same words;
 * - workshop-damper / workshop-booster: the docked Workshop with the Crystal damper (owned, in the locker) and the
 *   Shield booster selected, their new descriptions in the detail pane;
 * - cargo-humstone / market-humstone: humstone in the hold (the Cargo page) and on Dock Nine's market.
 * Read-only: saves are built through the game's own pure functions and put in its IndexedDB; buttons are pressed as a
 * player would. QA_PORT picks the preview port (4194). Browser emulation is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { Raster } from '../art/lib/raster.ts';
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
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-words-01'));
const PORT = Number(process.env['QA_PORT'] ?? 4194);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
const SHALE = 'sector.anchor.shale-belt';
const KESTREL = 'hull.union.kestrel';
const AC = 'module.weapon.autocannon-mk1';
const DAMPER = 'module.defence.thermal-sink';
const BOOSTER = 'module.defence.shield-booster';
const HUMSTONE = 'resource.quartz-crystal';
const SKIRMISHER = 'enemy.red-wake.skirmisher';

if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
let cmdId = 0;

type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;

function must(s: GameState, body: Body): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.m7-words.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${body.type}: ${r.code}`);
  return r.value.state;
}

const learned = (s: GameState): GameState => ({ ...s, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } });

/** A pilot past onboarding in the Shale Belt, flying the Kestrel with an autocannon; no spawns. */
function pilot(): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  s = { ...s, flags: { ...s.flags, 'deed.first-claim': true, 'unlock.cinder': true } };
  s = enterSector(content, s, SHALE, -1500, 1350, 0, []);
  s = { ...s, hullId: KESTREL, modules: { ...s.modules, 'module-instance.900': AC }, fit: { 'weapon-1': 'module-instance.900' }, fitVersion: s.fitVersion + 1, target: null, encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(content, s);
  return learned({ ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } });
}

/** A Red Wake skirmisher close by, selected, the guns on, and the crystal at the top of the bar: locked this tick. */
function locked(): GameState {
  const s = pilot();
  const d = content.enemies.get(SKIRMISHER)!;
  const base: EnemyState = { id: 'enemy.instance.70', def: d.id, x: s.ship.x + 150, y: s.ship.y - 90, heading: Math.atan2(-150, -90), hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
  const r = enemyRhythm(d, base);
  const enemy = { ...base, cycle: r.charge + r.fire };
  return { ...s, asteroids: [], target: enemy.id, combat: { ...s.combat, firing: true }, encounter: { ...s.encounter, enemy, wing: [], nextEnemy: 71 }, systems: { ...s.systems, heat: content.combat.heat.max * 1000, heatedTick: s.tick, overheatedTick: s.tick } };
}

/** Docked at Dock Nine with credits, a Crystal damper in the locker and humstone in the hold. */
function docked(): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  const dock = content.sectors.get(s.sectorId)!.stations[0]!;
  s = { ...s, credits: 60_000, ship: { ...s.ship, x: dock.x, y: dock.y + dock.dockRadius - 20, vx: 0, vy: 0 }, modules: { ...s.modules, 'module-instance.901': DAMPER }, cargo: { ...s.cargo, [HUMSTONE]: 12 } };
  s = must(must(s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
  return learned(s);
}

/** In flight with humstone in the hold. */
const carrying = (): GameState => {
  const s = pilot();
  return { ...s, cargo: { ...s.cargo, [HUMSTONE]: 12 } };
};

interface Press {
  readonly selector: string;
  readonly optional?: boolean;
}
interface Scenario {
  readonly name: string;
  readonly state: () => GameState;
  readonly presses?: readonly Press[];
  readonly reveal?: string;
  readonly at: number;
  readonly crops: readonly string[];
  /** Words that must be on screen (in the page's text) for the shot to count. */
  readonly expect: readonly string[];
}

const SCENARIOS: readonly Scenario[] = [
  { name: 'hud-locked', state: locked, at: 500, crops: ['#status', '#hud .act.ctx[data-fire]'], expect: ['LOCKED'] },
  { name: 'ship-locked', state: locked, presses: [{ selector: '#btn-pause' }, { selector: '#btn-ship' }], at: 0, crops: ['#panel .stat-bars'], expect: ['LOCKED'] },
  { name: 'workshop-damper', state: docked, presses: [{ selector: '#tab-workshop' }, { selector: '#panel [data-socket="utility-1"]', optional: true }, { selector: `#panel [data-offer="${DAMPER}"]` }], reveal: '#panel .ld-detail', at: 0, crops: ['#panel .ld-detail'], expect: ['Crystal damper', 'humstone'] },
  { name: 'workshop-booster', state: docked, presses: [{ selector: '#tab-workshop' }, { selector: '#panel [data-socket="utility-1"]', optional: true }, { selector: `#panel [data-offer="${BOOSTER}"]` }], reveal: '#panel .ld-detail', at: 0, crops: ['#panel .ld-detail'], expect: ['Arcshell booster', 'humstone'] }, // M7-WORDS-02: the booster is the Arcshell booster now
  { name: 'cargo-humstone', state: carrying, presses: [{ selector: '#btn-pause' }, { selector: '#btn-cargo' }], at: 0, crops: ['#panel'], expect: ['Humstone'] },
  { name: 'market-humstone', state: docked, presses: [{ selector: '#tab-trade', optional: true }], at: 0, crops: ['#panel'], expect: ['Humstone'] },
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

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  const failures: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    for (const view of VIEWS) {
      for (const sc of SCENARIOS) {
        const prefix = `${view.name}-${sc.name}`;
        const context = await browser.newContext({ viewport: view.viewport, deviceScaleFactor: view.deviceScaleFactor, hasTouch: view.hasTouch, isMobile: view.isMobile, reducedMotion: 'no-preference' });
        const page = await openWith(context, encodeSave(sc.state(), 1000, Date.now()), errors);
        for (const press of sc.presses ?? []) {
          const target = page.locator(press.selector).first();
          if ((await target.count()) === 0) {
            if (press.optional === true) {
              log.push(`${prefix}: no ${press.selector} (optional, skipped)`);
              continue;
            }
            throw new Error(`${prefix}: ${press.selector} is missing`);
          }
          await (view.hasTouch ? target.tap() : target.click());
          await page.waitForTimeout(350);
        }
        if (sc.reveal !== undefined) await page.locator(sc.reveal).first().scrollIntoViewIfNeeded({ timeout: 3_000 }).catch(() => log.push(`${prefix}: no ${sc.reveal} to reveal`));
        await page.waitForFunction(() => !document.body.hasAttribute('data-monitor-fx'), undefined, { timeout: 5_000 }).catch(() => undefined);
        if (sc.at > 0) await page.waitForTimeout(sc.at);
        writeFileSync(join(OUT, `${prefix}.png`), await page.screenshot());
        const vp = page.viewportSize()!;
        for (const [i, selector] of sc.crops.entries()) {
          const box = await page.locator(selector).first().boundingBox().catch(() => null);
          if (box === null) {
            log.push(`${prefix}: no ${selector} on screen (crop skipped)`);
            continue;
          }
          const pad = 4;
          const x = Math.max(0, Math.floor(box.x - pad));
          const y = Math.max(0, Math.floor(box.y - pad));
          const clip = { x, y, width: Math.min(vp.width - x, Math.ceil(box.width + 2 * pad)), height: Math.min(vp.height - y, Math.ceil(box.height + 2 * pad)) };
          const scale = Math.max(1, Math.min(4, Math.floor(640 / (clip.width * view.deviceScaleFactor))));
          writeFileSync(join(OUT, `${prefix}-crop${i + 1}.png`), Raster.fromPng(await page.screenshot({ clip })).scaled(scale).toPng());
        }
        const seen = await page.evaluate(() => ({ heat: document.querySelector('#heat-label')?.textContent ?? '', heatClass: document.querySelector('#heatbar')?.className ?? '', text: document.body.innerText }));
        const all = `${seen.text}\n${seen.heat}`;
        const missing = sc.expect.filter((w) => !all.includes(w));
        if (missing.length > 0) failures.push(`${prefix}: not on screen: ${missing.join(', ')}`);
        const lines = seen.text.split('\n').filter((l) => sc.expect.some((w) => l.includes(w))).slice(0, 4);
        log.push(`${prefix}: heat label "${seen.heat}" [${seen.heatClass}]; lines with the words: ${lines.map((l) => JSON.stringify(l.slice(0, 160))).join(' / ') || 'none (heat label only)'}`);
        await context.close();
      }
    }
    await browser.close();
  } finally {
    server.kill();
  }
  log.push(errors.length === 0 ? 'console errors: none' : `console errors: ${errors.join(' | ')}`);
  log.push(failures.length === 0 ? 'expected words: all on screen' : `MISSING: ${failures.join(' | ')}`);
  writeFileSync(join(OUT, 'capture-log.txt'), log.join('\n') + '\n');
  console.log(log.join('\n'));
  if (failures.length > 0) process.exitCode = 1;
}

await main();
