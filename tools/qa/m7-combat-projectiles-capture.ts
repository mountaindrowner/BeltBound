/**
 * node tools/qa/m7-combat-projectiles-capture.ts   (with the dev server running: `npm run dev`, or QA_BASE=<url>)
 *
 * Projectiles play-test (M7-COMBAT-PROJECTILES; owner, 2026-12-13: "projectiles should have longer more obvious
 * framerates and not fly to fast, thy should all travel far and lose damage the farther it is near the edges") in
 * headless Chromium, at phone size (844x390, device pixel ratio 2) and on PC (1280x720). Each scene is a real save
 * loaded through the title's Continue: a Helix Wasp in open Shale space, every gun on Auto, firing on a Red Wake
 * skirmisher straight ahead (east: a landscape screen has more room across than up).
 *
 * - battery: an autocannon (fixed nose), a pulse laser and an ion cannon (the two turrets) and a railgun (the main
 *   mount), the skirmisher 150 ahead with its engines and guns knocked out so it barely moves: each gun's projectile in
 *   flight, and a miss flying on past the hull.
 * - lance: the plasma lance's blob a beat, beside an autocannon, at 140.
 * - long: a railgun alone at 330, past its full-damage range (280) and inside its reach (392): the long shot.
 * - hostile: a skirmisher live at 130 (inside its range of 150, where it opens fire) trading fire with an autocannon:
 *   its diamond shots flying in.
 *
 * Reads the game through the ?e2e=1 probes only (beltbornState, beltbornWorldToScreen). Stills, a weapon table and the
 * log go to docs/testing/evidence/m7-combat-projectiles/. Browser emulation is not device verification (masterplan §16.1).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { playerGunsOn } from '../../src/domain/combat.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { falloffPermille, gunReach, shotSpeedOf } from '../../src/domain/shots.ts';
import type { EnemyState, GameState, ShotState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = process.env['QA_OUT'] ?? join(ROOT, 'docs/testing/evidence/m7-combat-projectiles');
const BASE = process.env['QA_BASE'] ?? 'http://127.0.0.1:5173/';
const content = bundledContent();
mkdirSync(OUT, { recursive: true });

const SHALE = 'sector.anchor.shale-belt';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const WASP = 'hull.helix.wasp';
const AC = 'module.weapon.autocannon-mk1';
const PL = 'module.weapon.pulse-laser-mk1';
const ION = 'module.weapon.ion-cannon-mk1';
const RAIL = 'module.weapon.railgun-mk1';
const LANCE = 'module.weapon.plasma-lance-mk1';

interface Scene {
  readonly name: string;
  readonly fit: Readonly<Record<string, string>>;
  /** Hostiles: distance ahead (east, the ship's nose: a phone's screen is wider than tall) and sideways; `live` ones fly and fire, else their engines and guns are knocked out (they crawl and hold fire). */
  readonly foes: readonly { readonly ahead: number; readonly side: number; readonly live: boolean }[];
}

const SCENES: readonly Scene[] = [
  { name: 'battery', fit: { 'weapon-1': AC, 'weapon-4': PL, 'weapon-5': ION, 'main-1': RAIL }, foes: [{ ahead: 150, side: 0, live: false }] },
  { name: 'lance', fit: { 'weapon-1': LANCE, 'weapon-4': AC }, foes: [{ ahead: 140, side: 0, live: false }] },
  { name: 'long', fit: { 'main-1': RAIL }, foes: [{ ahead: 330, side: 0, live: false }] },
  { name: 'hostile', fit: { 'weapon-1': AC }, foes: [{ ahead: 130, side: -30, live: true }] },
];

function sceneState(scene: Scene): GameState {
  const must = (s: GameState, c: Parameters<typeof applyCommand>[2]): GameState => {
    const r = applyCommand(content, s, c);
    if (!r.ok) throw new Error(r.detail);
    return r.value.state;
  };
  let s = must(createNewGame(content), { type: 'SkipTutorial', id: `qa.projectiles.${scene.name}` });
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
  const foes: EnemyState[] = scene.foes.map((f, i) => ({ id: `enemy.instance.${80 + i}`, def: SKIRMISHER, x: s.ship.x + f.ahead, y: s.ship.y + f.side, heading: -Math.PI / 2, hull: d.hull * 1000, shield: 0, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS, subsystems: f.live ? ENEMY_EXTRAS.subsystems : { engines: s.tick + 1700, weapons: s.tick + 1700, shields: 0 } }));
  const [lead, ...wing] = foes;
  s = { ...s, target: lead!.id, combat: { hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: true }, encounter: { ...s.encounter, enemy: lead!, wing, nextEnemy: 80 + foes.length } };
  return { ...s, wallClockMs: Date.UTC(2026, 11, 13) };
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
const short = (id: string): string => id.replace('module.weapon.', '').replace('-mk1', '').replace('enemy.red-wake.', '');

function describeShots(s: GameState): string {
  const ship = s.ship;
  return s.systems.shots.map((x: ShotState) => `${short(x.weapon)}${x.hit ? '' : x.passed ? ' (miss, past)' : ` (miss ${x.pass})`} ${Math.round(Math.hypot(x.x - ship.x, x.y - ship.y))}->${Math.round(Math.hypot(x.ax - ship.x, x.ay - ship.y))} t${s.tick - x.firedTick}/${x.arriveTick - x.firedTick}`).join('; ');
}

async function play(browser: Browser, scene: Scene, phone: boolean, log: string[], errors: string[]): Promise<void> {
  const tag = `${phone ? 'phone' : 'pc'}-${scene.name}`;
  const context = await browser.newContext(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 } });
  const state = sceneState(scene);
  const text = encodeSave(state, 3, Date.UTC(2026, 11, 13), content);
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
  // Settings, Aim: "All automatic" (select a target and press FIRE; the guns aim themselves), so every gun fires on the
  // selected hostile with no button held.
  await page.waitForSelector('#title-settings', { timeout: 10_000 });
  await press('#title-settings');
  await page.waitForSelector('#title-aim-mode', { timeout: 10_000 });
  if ((await page.getAttribute('#title-aim-mode', 'aria-checked')) === 'true') await press('#title-aim-mode');
  log.push(`${tag}: Aim set to "${(await page.textContent('#title-aim-mode'))?.trim()}"`);
  await press('#title-settings-back');
  await page.waitForSelector('#title-continue', { timeout: 10_000 });
  await press('#title-continue');
  await page.waitForFunction(() => (window as unknown as { beltbornState?: () => { tick: number } }).beltbornState?.() !== undefined, undefined, { timeout: 20_000 });
  await wait(700);
  {
    const s = await live(page);
    const aim = await page.evaluate(() => (window as unknown as { beltbornAim?: () => unknown }).beltbornAim?.());
    log.push(`${tag}: loaded at tick ${s.tick}, firing ${s.combat.firing}, target ${s.target}, aim ${JSON.stringify(aim)}, docked ${s.dockedAt}, dialogue ${s.dialogue === null ? 'none' : 'open'}`);
  }
  // A run of frames: every shot in the air logged beside each still.
  for (let k = 0; k < 12; k++) {
    const s = await live(page);
    const file = `${tag}-${k}.png`;
    await page.screenshot({ path: join(OUT, file) });
    log.push(`${file}: tick ${s.tick}, shots ${describeShots(s) || 'none'}`);
    await wait(90);
  }
  if (scene.name !== 'long') {
    // A miss flying on: wait for one that has gone past the hull, then a still while it is beyond it.
    for (let i = 0; i < 160; i++) {
      const s = await live(page);
      const m = s.systems.shots.find((x) => x.from === 'player' && x.passed && s.tick - x.arriveTick >= 2 && s.tick - x.arriveTick <= 8);
      if (m) {
        await page.screenshot({ path: join(OUT, `${tag}-miss.png`) });
        log.push(`${tag}-miss.png: tick ${s.tick}, a ${short(m.weapon)} miss (${m.pass ?? 'flown on'}) ${s.tick - m.arriveTick} ticks past the hull; shots ${describeShots(s)}`);
        break;
      }
      await wait(40);
    }
  }
  const end = await live(page);
  const foe = end.encounter.enemy;
  log.push(`${tag}: end tick ${end.tick}, lead ${foe ? `${Math.round(foe.hull / 1000)} hull at ${Math.round(Math.hypot(foe.x - end.ship.x, foe.y - end.ship.y))}` : 'gone'}, ship hull ${Math.round(end.combat.hull / 1000)}/${Math.round(end.combat.shield / 1000)} shield`);
  await context.close();
}

function weaponTable(): string {
  const rules = content.combat;
  const rows = [AC, PL, ION, RAIL, LANCE].map((id) => {
    const w = content.modules.get(id)!.effects.weapon!;
    const reach = gunReach(rules, w);
    return `| ${content.modules.get(id)!.name} | ${shotSpeedOf(rules, w)} | ${w.range} | ${reach} | ${falloffPermille(rules, w, w.range) / 10}% | ${falloffPermille(rules, w, reach) / 10}% | ${Math.round((Math.max(1, w.range) / shotSpeedOf(rules, w)) * 100) / 100} s |`;
  });
  const hostile = content.enemies.get(SKIRMISHER)!.weapon;
  rows.push(`| Hostile guns (e.g. skirmisher) | ${shotSpeedOf(rules, hostile)} | ${hostile.range} | ${hostile.range} (its shot flies on to ${gunReach(rules, hostile)}) | 100% | ${rules.projectiles.falloffFloorPermille / 10}% | ${Math.round((hostile.range / shotSpeedOf(rules, hostile)) * 100) / 100} s |`);
  return ['| Weapon | Shot speed (u/s) | Full-damage range | Opens fire to | Damage at range | Damage at reach | Flight to range |', '|---|---|---|---|---|---|---|', ...rows].join('\n');
}

async function main(): Promise<void> {
  const log: string[] = [];
  const errors: string[] = [];
  for (const scene of SCENES) {
    const s = sceneState(scene);
    const stats = shipStats(content, s);
    const bearing = playerGunsOn(content, s, stats, s.encounter.enemy!).map((w) => short(w.module));
    log.push(`scene ${scene.name}: guns ${stats.weapons.map((w) => `${w.slot} ${short(w.module)}`).join(', ')}; bearing on the lead at ${scene.foes[0]!.ahead}: ${bearing.join(', ') || 'none'}`);
  }
  const browser = await chromium.launch();
  for (const phone of (process.env['QA_ONLY'] === 'pc' ? [false] : process.env['QA_ONLY'] === 'phone' ? [true] : [true, false])) for (const scene of SCENES.filter((x) => process.env['QA_SCENE'] === undefined || x.name === process.env['QA_SCENE'])) await play(browser, scene, phone, log, errors);
  await browser.close();
  log.push(`page errors: ${errors.length === 0 ? 'none' : errors.join(' | ')}`);
  writeFileSync(join(OUT, 'weapons.md'), `# Projectile numbers (M7-COMBAT-PROJECTILES, content/modules.json and content/combat.json)\n\n${weaponTable()}\n`);
  writeFileSync(join(OUT, 'playtest-log.txt'), `${log.join('\n')}\n`);
  console.log(log.join('\n'));
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
