/**
 * QA_BASE=<url> QA_TAG=<before|after> node tools/qa/m7-combat-polish-2-capture.ts
 *
 * Combat cleanup play-test (M7-COMBAT-POLISH, owner approved "combat cleanup", 2026-12-23) in headless Chromium, at
 * phone size (844x390, device pixel ratio 2) and on PC (1280x720), against a served build (`npm run build` then
 * `npx vite preview`, or the dev server). Run once on the build before the change and once after, with QA_TAG set, to
 * get the pairs. Each scene is a real save loaded through the title's Continue (the method of
 * tools/qa/m7-combat-projectiles-capture.ts): a Helix Wasp in open Shale space, guns on Auto, firing on a Red Wake
 * skirmisher straight ahead (east) with its engines and guns knocked out, so it holds still.
 *
 * - shots: a plasma lance (fixed nose) and an ion cannon (a turret) at 140: both shots in flight, a close crop of
 *   each (the lance's blob and the ion's orb looked alike before).
 * - band: an autocannon alone with the skirmisher two thirds of the way from its full-damage range to its reach (the
 *   ship closes on it as the scene loads): the target card.
 * - beyond: the same, past its reach: the target card.
 *
 * Reads the game through the ?e2e=1 probes only (beltbornState, beltbornWorldToScreen). Stills, crops and the log go
 * to docs/testing/evidence/m7-combat-polish/cleanup-2026-12-23/<QA_TAG>-*. Browser emulation is not device verification
 * (masterplan §16.1).
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { falloffPermille, gunReach } from '../../src/domain/shots.ts';
import type { EnemyState, GameState, ShotState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = process.env['QA_OUT'] ?? join(ROOT, 'docs/testing/evidence/m7-combat-polish/cleanup-2026-12-23');
const BASE = process.env['QA_BASE'] ?? 'http://127.0.0.1:5173/';
const TAG = process.env['QA_TAG'] ?? 'after';
const content = bundledContent();
mkdirSync(OUT, { recursive: true });

const SHALE = 'sector.anchor.shale-belt';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const WASP = 'hull.helix.wasp';
const AC = 'module.weapon.autocannon-mk1';
const ION = 'module.weapon.ion-cannon-mk1';
const LANCE = 'module.weapon.plasma-lance-mk1';
const acWeapon = content.modules.get(AC)!.effects.weapon!;
const AC_REACH = gunReach(content.combat, acWeapon);

interface Scene {
  readonly name: string;
  readonly fit: Readonly<Record<string, string>>;
  readonly ahead: number;
}
const SCENES: readonly Scene[] = [
  { name: 'shots', fit: { 'weapon-1': LANCE, 'weapon-5': ION }, ahead: 140 },
  { name: 'band', fit: { 'weapon-1': AC }, ahead: Math.round(acWeapon.range + ((AC_REACH - acWeapon.range) * 2) / 3) },
  { name: 'beyond', fit: { 'weapon-1': AC }, ahead: AC_REACH + 30 },
];

function sceneState(scene: Scene): GameState {
  const must = (s: GameState, c: Parameters<typeof applyCommand>[2]): GameState => {
    const r = applyCommand(content, s, c);
    if (!r.ok) throw new Error(r.detail);
    return r.value.state;
  };
  let s = must(createNewGame(content), { type: 'SkipTutorial', id: `qa.polish.${scene.name}` });
  s = enterSector(content, s, SHALE, -1500, 1350, 0, []);
  const modules: Record<string, string> = {};
  const fit: Record<string, string> = {};
  Object.entries(scene.fit).forEach(([slot, m], i) => {
    modules[`module-instance.${700 + i}`] = m;
    fit[slot] = `module-instance.${700 + i}`;
  });
  s = { ...s, hullId: WASP, shipName: content.hulls.get(WASP)!.name, modules: { ...s.modules, ...modules }, fit, fireModes: Object.fromEntries(Object.keys(fit).map((slot) => [slot, 'auto' as const])), fitVersion: s.fitVersion + 1, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null }, ship: { ...s.ship, heading: Math.PI / 2, vx: 0, vy: 0 } };
  const stats = shipStats(content, s);
  const d = content.enemies.get(SKIRMISHER)!;
  const foe: EnemyState = { id: 'enemy.instance.80', def: SKIRMISHER, x: s.ship.x + scene.ahead, y: s.ship.y, heading: -Math.PI / 2, hull: d.hull * 1000 * 4, shield: 0, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS, subsystems: { engines: s.tick + 1700, weapons: s.tick + 1700, shields: 0 } };
  s = { ...s, target: foe.id, combat: { hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: true }, encounter: { ...s.encounter, enemy: foe, wing: [], nextEnemy: 81 } };
  return { ...s, wallClockMs: Date.UTC(2026, 11, 23) };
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

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const live = (page: Page): Promise<GameState> => page.evaluate(() => (window as unknown as { beltbornState: () => GameState }).beltbornState());
const toScreen = (page: Page, x: number, y: number): Promise<{ x: number; y: number; scale: number }> => page.evaluate(([a, b]) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number; scale: number } }).beltbornWorldToScreen(a!, b!), [x, y]);
const short = (id: string): string => id.replace('module.weapon.', '').replace('-mk1', '');

/** A PNG scaled up `k` times with nearest-neighbour (so the pixels stay pixels), in place. */
function nearest(file: string, k: number): void {
  const tmp = `${file}.tmp.png`;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-vf', `scale=iw*${k}:ih*${k}:flags=neighbor`, tmp]);
  execFileSync('mv', [tmp, file]);
}

async function play(browser: Browser, scene: Scene, phone: boolean, log: string[], errors: string[]): Promise<void> {
  const tag = `${TAG}-${phone ? 'phone' : 'pc'}-${scene.name}`;
  const context = await browser.newContext(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 } });
  const text = encodeSave(sceneState(scene), 3, Date.UTC(2026, 11, 23), content);
  const check = decodeSave(text, content);
  if (!check.ok) throw new Error(`${scene.name}: the save does not load: ${check.code} ${check.detail}`);
  await seed(context, text);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`${tag}: ${m.text()}`);
  });
  await page.goto(`${BASE}?e2e=1&intro=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  await page.waitForSelector('#title-press:not([hidden])', { timeout: 30_000 });
  const press = (sel: string): Promise<void> => (phone ? page.tap(sel) : page.click(sel));
  await press('#title-press');
  await page.waitForSelector('#title-settings', { timeout: 10_000 });
  await press('#title-settings');
  await page.waitForSelector('#title-aim-mode', { timeout: 10_000 });
  if ((await page.getAttribute('#title-aim-mode', 'aria-checked')) === 'true') await press('#title-aim-mode');
  await press('#title-settings-back');
  await page.waitForSelector('#title-continue', { timeout: 10_000 });
  await press('#title-continue');
  await page.waitForFunction(() => (window as unknown as { beltbornState?: () => { tick: number } }).beltbornState?.() !== undefined, undefined, { timeout: 20_000 });
  await wait(900);
  const s0 = await live(page);
  const foe0 = s0.encounter.enemy!;
  log.push(`${tag}: loaded at tick ${s0.tick}, target ${s0.target} at ${Math.round(Math.hypot(foe0.x - s0.ship.x, foe0.y - s0.ship.y))}`);
  if (scene.name === 'shots') {
    // A strip from the ship's nose to the hostile, every few frames: whatever is in flight between them, both guns'
    // shots side by side (a crop at one shot's position lags the screen by the screenshot's own time).
    for (let k = 0; k < 10; k++) {
      const s = await live(page);
      const e = s.encounter.enemy!;
      const a = await toScreen(page, s.ship.x, s.ship.y);
      const b = await toScreen(page, e.x, e.y);
      const h = phone ? 70 : 110;
      const x0 = Math.min(a.x, b.x) + 8 * a.scale;
      const width = Math.max(40, Math.abs(b.x - a.x) - 16 * a.scale);
      const file = join(OUT, `${tag}-strip-${k}.png`);
      await page.screenshot({ path: file, clip: { x: x0, y: (a.y + b.y) / 2 - h / 2, width, height: h } });
      nearest(file, phone ? 2 : 3);
      const flying = s.systems.shots.filter((x: ShotState) => x.from === 'player' && x.arriveTick > s.tick).map((x) => `${short(x.weapon)} ${s.tick - x.firedTick}/${x.arriveTick - x.firedTick}`);
      log.push(`${tag}-strip-${k}.png: tick ${s.tick}, in flight (ticks flown/flight): ${flying.join(', ') || 'none'}`);
      await wait(70);
    }
    await page.screenshot({ path: join(OUT, `${tag}.png`) });
  } else {
    const card = page.locator('#target-card');
    const shown = await card.isVisible();
    if (shown) {
      const file = join(OUT, `${tag}-card.png`);
      await card.screenshot({ path: file });
      nearest(file, phone ? 2 : 3);
    }
    // The line and the state in one read, so the distance is the one the line was drawn from (the HUD redraws each frame).
    const read = await page.evaluate(() => {
      const f = document.getElementById('target-falloff');
      const st = (window as unknown as { beltbornState: () => GameState }).beltbornState();
      const e = st.encounter.enemy!;
      return { d: Math.hypot(e.x - st.ship.x, e.y - st.ship.y), line: f === null ? 'no falloff line in this build' : f.hidden ? 'falloff line hidden' : `"${f.textContent}" (${f.dataset['band']})` };
    });
    const d = read.d;
    const falloff = read.line;
    await page.screenshot({ path: join(OUT, `${tag}.png`) });
    const label = await card.getAttribute('aria-label');
    const box = await card.boundingBox();
    log.push(`${tag}: at ${d.toFixed(1)} (the domain's autocannon falloff there ${falloffPermille(content.combat, acWeapon, d) / 10}%, reach ${AC_REACH}), card ${shown ? 'shown' : 'hidden'} ${box ? `${Math.round(box.width)}x${Math.round(box.height)} at ${Math.round(box.x)},${Math.round(box.y)}` : ''}; ${falloff}; aria-label "${label ?? ''}"`);
  }
  await context.close();
}

async function main(): Promise<void> {
  const log: string[] = [`${TAG} at ${BASE}; autocannon full damage to ${acWeapon.range}, reach ${AC_REACH}`];
  const errors: string[] = [];
  const browser = await chromium.launch();
  for (const phone of [true, false]) for (const scene of SCENES.filter((x) => process.env['QA_SCENE'] === undefined || x.name === process.env['QA_SCENE'])) await play(browser, scene, phone, log, errors);
  await browser.close();
  log.push(`page errors: ${errors.length === 0 ? 'none' : errors.join(' | ')}`);
  rmSync(join(OUT, `${TAG}-capture-log.txt`), { force: true });
  writeFileSync(join(OUT, `${TAG}-capture-log.txt`), `${log.join('\n')}\n`);
  console.log(log.join('\n'));
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
