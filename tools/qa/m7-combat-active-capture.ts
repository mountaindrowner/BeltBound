/**
 * node tools/qa/m7-combat-active-capture.ts   (with the dev server running: `npm run dev`, or QA_BASE=<url>)
 *
 * M7-COMBAT-ACTIVE play-test of manual aim in headless Chromium at a PC window (1280x720, mouse): a Helix Wasp (a nose
 * gun, a gun on each side, a missile rack and a pulse turret) beside a Red Wake skirmisher in the Shale Belt, Aim set
 * to Manual in the settings store. The script drives the page as a player would: moves the mouse onto the hostile,
 * holds the right button (right guns), the left button (the left guns cannot bear on a hostile off the starboard
 * side), presses F (missiles), holds X with the reticle in open space, then opens Settings for the Controls list. It
 * reads the game through the ?e2e=1 probes only and logs what happened; stills go to
 * docs/testing/evidence/m7-combat-active/. Browser emulation is not device verification (masterplan §16.1).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Page } from 'playwright';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m7-combat-active');
const BASE = process.env['QA_BASE'] ?? 'http://127.0.0.1:5173/';
const content = bundledContent();
mkdirSync(OUT, { recursive: true });

function save(): string {
  const r = applyCommand(content, createNewGame(content), { type: 'SkipTutorial', id: 'qa.m7-combat-active.0' });
  if (!r.ok) throw new Error(r.detail);
  let s: GameState = { ...r.value.state, flags: { ...r.value.state.flags, 'deed.first-claim': true, 'unlock.cinder': true } };
  s = enterSector(content, s, 'sector.anchor.shale-belt', -1500, 1350, 0, []);
  const fit = { 'weapon-1': 'module.weapon.autocannon-mk1', 'weapon-2': 'module.weapon.autocannon-mk1', 'weapon-3': 'module.weapon.autocannon-mk1', 'weapon-4': 'module.weapon.missile-rack-mk1', 'weapon-5': 'module.weapon.pulse-laser-mk1' };
  const modules: Record<string, string> = {};
  const slots: Record<string, string> = {};
  Object.entries(fit).forEach(([slot, m], i) => {
    modules[`module-instance.${900 + i}`] = m;
    slots[slot] = `module-instance.${900 + i}`;
  });
  s = { ...s, hullId: 'hull.helix.wasp', modules: { ...s.modules, ...modules }, fit: slots, fitVersion: s.fitVersion + 1, asteroids: [], target: null, tutorial: { ...s.tutorial, lessons: [...s.tutorial.lessons, 'lesson.raider'] } };
  const d = content.enemies.get('enemy.red-wake.skirmisher')!;
  // Off the starboard side, held dark for the test's first minute (engines and guns down) so it stays on that side.
  const enemy: EnemyState = { id: 'enemy.instance.70', def: d.id, x: s.ship.x + 130, y: s.ship.y - 10, heading: -Math.PI / 2, hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: s.tick + 60 * 30, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
  const stats = shipStats(content, s);
  s = { ...s, combat: { hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false }, encounter: { ...s.encounter, enemy, wing: [], nextEnemy: 71, nextSpawnTick: null } };
  return encodeSave(s, 1, Date.UTC(2026, 11, 8), content);
}

interface Probe {
  tick: number;
  ship: { x: number; y: number; heading: number };
  systems: { heat: number; missiles: { from: string }[] };
  encounter: { enemy: { id: string; x: number; y: number; hull: number; shield: number } | null };
}
const probe = (page: Page): Promise<Probe> => page.evaluate(() => (window as unknown as { beltbornState: () => Probe }).beltbornState());
const toScreen = (page: Page, x: number, y: number): Promise<{ x: number; y: number }> => page.evaluate(([a, b]) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(a!, b!), [x, y]);
const aim = (page: Page): Promise<unknown> => page.evaluate(() => (window as unknown as { beltbornAim: () => unknown }).beltbornAim());
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function onHostile(page: Page): Promise<{ x: number; y: number }> {
  const p = await probe(page);
  const e = p.encounter.enemy!;
  const at = await toScreen(page, e.x, e.y);
  await page.mouse.move(at.x, at.y, { steps: 4 });
  await wait(120);
  return at;
}
const under = (page: Page, at: { x: number; y: number }): Promise<string> =>
  page.evaluate(([x, y]) => {
    const e = document.elementFromPoint(x!, y!);
    return e === null ? 'nothing' : `${e.tagName.toLowerCase()}${e.id === '' ? '' : `#${e.id}`}`;
  }, [at.x, at.y]);

async function main(): Promise<void> {
  const log: string[] = [];
  const errors: string[] = [];
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await context.addInitScript(() => localStorage.setItem('beltborn.settings.aim-mode', 'manual'));
  const first = await context.newPage();
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  await first.evaluate(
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
    save(),
  );
  await first.close();
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(`${BASE}?e2e=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  await wait(1500);
  // Count browser context menus that were not prevented (none should be, over the game).
  await page.evaluate(() => window.addEventListener('contextmenu', (e) => { if (!e.defaultPrevented) (window as unknown as { qaMenus: number }).qaMenus = ((window as unknown as { qaMenus?: number }).qaMenus ?? 0) + 1; }));

  // 1. Left button on the hostile: the left gun cannot bear on a target off the starboard side. Only the nose gun
  //    can (centre guns fire with either side), so the hostile takes the nose gun's hits and nothing from the left.
  const at = await onHostile(page);
  let p0 = await probe(page);
  log.push(`start: tick ${p0.tick}, under the mouse ${await under(page, at)}, aim ${JSON.stringify(await aim(page))}, hostile hull ${p0.encounter.enemy!.hull} shield ${p0.encounter.enemy!.shield}, heat ${p0.systems.heat}`);
  await page.mouse.down({ button: 'left' });
  await wait(500);
  await onHostile(page);
  log.push(`left held: aim ${JSON.stringify(await aim(page))}`);
  await page.screenshot({ path: join(OUT, 'pc-left-guns-blocked.png') });
  await wait(500);
  await page.mouse.up({ button: 'left' });
  let p1 = await probe(page);
  log.push(`left held 1 s: hostile hull ${p1.encounter.enemy?.hull} shield ${p1.encounter.enemy?.shield} (was ${p0.encounter.enemy!.hull}/${p0.encounter.enemy!.shield}), heat ${p0.systems.heat} -> ${p1.systems.heat}`);

  // 2. F on the hostile: missiles.
  await wait(300);
  await onHostile(page);
  p0 = await probe(page);
  await page.keyboard.down('KeyF');
  let launched = 0;
  for (let k = 0; k < 20; k++) {
    await wait(100);
    launched = Math.max(launched, (await probe(page)).systems.missiles.filter((m) => m.from === 'player').length);
  }
  log.push(`F held 2 s: aim ${JSON.stringify(await aim(page))}, most player missiles in flight at once ${launched}`);
  await page.keyboard.up('KeyF');
  await wait(800);
  p1 = await probe(page);
  log.push(`after the missiles: hostile hull ${p1.encounter.enemy?.hull} shield ${p1.encounter.enemy?.shield} (was ${p0.encounter.enemy?.hull}/${p0.encounter.enemy?.shield})`);

  // 3. Right button on the hostile: the right gun, the pulse turret and the nose gun fire and hit.
  await wait(300);
  await onHostile(page);
  p0 = await probe(page);
  await page.mouse.down({ button: 'right' });
  await wait(500);
  await onHostile(page);
  log.push(`right held: aim ${JSON.stringify(await aim(page))}`);
  await page.screenshot({ path: join(OUT, 'pc-right-guns-on-hostile.png') });
  await wait(500);
  await page.mouse.up({ button: 'right' });
  p1 = await probe(page);
  log.push(`right held 1 s: hostile hull ${p1.encounter.enemy?.hull} shield ${p1.encounter.enemy?.shield} (was ${p0.encounter.enemy?.hull}/${p0.encounter.enemy?.shield}), heat ${p0.systems.heat} -> ${p1.systems.heat}`);

  // 4. Both buttons with the reticle in open space ahead: guns fire into space and heat, no hit.
  const ship = (await probe(page)).ship;
  const ahead = await toScreen(page, ship.x - 20, ship.y - 120);
  await page.mouse.move(ahead.x, ahead.y, { steps: 4 });
  p0 = await probe(page);
  await page.mouse.down({ button: 'left' });
  await page.mouse.down({ button: 'right' });
  await wait(600);
  log.push(`both held, open space: aim ${JSON.stringify(await aim(page))}`);
  await page.screenshot({ path: join(OUT, 'pc-both-into-open-space.png') });
  await page.mouse.up({ button: 'right' });
  await page.mouse.up({ button: 'left' });
  p1 = await probe(page);
  log.push(`open space 0.6 s: heat ${p0.systems.heat} -> ${p1.systems.heat}; hostile hull ${p0.encounter.enemy?.hull} -> ${p1.encounter.enemy?.hull}`);
  log.push(`browser context menus not prevented: ${await page.evaluate(() => (window as unknown as { qaMenus?: number }).qaMenus ?? 0)}`);

  // 5. Settings: the Controls list.
  await page.keyboard.press('Escape');
  await wait(400);
  await page.click('#btn-settings');
  await wait(400);
  const list = page.locator('#bind-fire-left-0');
  await list.scrollIntoViewIfNeeded();
  await wait(200);
  await page.screenshot({ path: join(OUT, 'pc-settings-controls.png') });
  // Rebind missiles to G and check it persisted in the settings store.
  await page.click('#bind-fire-missiles-1');
  await page.keyboard.press('KeyG');
  await wait(200);
  const stored = await page.evaluate(() => localStorage.getItem('beltborn.settings.fire-bindings'));
  log.push(`rebound missiles slot 2 to G: stored ${stored}`);
  await page.click('#bind-fire-missiles-1');
  await page.keyboard.press('Space');
  await wait(200);
  log.push(`tried Space (the brake): ${await page.locator('.set-note .warn').textContent().catch(() => '(no refusal shown)')}`);
  await page.click('#btn-bind-reset');
  log.push(`errors: ${errors.length === 0 ? 'none' : errors.join(' | ')}`);
  await browser.close();
  writeFileSync(join(OUT, 'playtest-log.txt'), `${log.join('\n')}\n`);
  console.log(log.join('\n'));
}

await main();
