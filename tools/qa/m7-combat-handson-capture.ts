/**
 * node tools/qa/m7-combat-handson-capture.ts   (with the dev server running: `npm run dev`, or QA_BASE=<url>)
 *
 * Hands-on combat play-test (M7-COMBAT-HANDSON, owner 2026-12-09) in headless Chromium at phone size (844x390, touch,
 * no mouse). Combat tester: a Helix Wasp with autocannons on port and starboard, one turret, a missile rack and a Fold
 * sigil if the setup offers them; one Red Wake skirmisher 200 ahead; Can't die; Aim at its default (Hands-on).
 *
 * 1. Nothing held: the hostile attacks, the turret stays silent.
 * 2. Two fingers at once, sent through CDP `Input.dispatchTouchEvent` with two touch points: the first holds and drags
 *    the move stick, the second holds FIRE. Both must register: the ship moves on the stick while the guns fire, and the
 *    turret joins in once the pilot has fired.
 * 3. FIRE lifted, stick still held: the turret keeps on for about 4 s, then stops.
 * 4. MISSILE tapped with a second finger while steering: the count drops and the reload ring shows.
 * 5. STRAFE and Fold shown on a hull that has them.
 *
 * Reads the game through the ?e2e=1 probes only. Five stills and the log go to docs/testing/evidence/m7-combat-handson/.
 * Browser emulation is not device verification (masterplan §16.1): an iPhone was not used.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type BrowserContext, type CDPSession, type Page } from 'playwright';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = process.env['QA_OUT'] ?? join(ROOT, 'docs/testing/evidence/m7-combat-handson');
const BASE = process.env['QA_BASE'] ?? 'http://127.0.0.1:5173/';
const content = bundledContent();
mkdirSync(OUT, { recursive: true });

function realSave(): string {
  const must = (s: GameState, c: Parameters<typeof applyCommand>[2]): GameState => {
    const r = applyCommand(content, s, c);
    if (!r.ok) throw new Error(r.detail);
    return r.value.state;
  };
  let s = must(createNewGame(content), { type: 'SkipTutorial', id: 'qa.handson.0' });
  const dock = content.sectors.get(s.sectorId)!.stations[0]!;
  s = { ...s, ship: { ...s.ship, x: dock.x, y: dock.y + dock.dockRadius - 20, vx: 0, vy: 0 } };
  s = must(must(s, { type: 'Dock', station: dock.id, id: 'qa.handson.1' }), { type: 'SkipDocking', id: 'qa.handson.1s' });
  return encodeSave({ ...s, wallClockMs: Date.UTC(2026, 11, 9) }, 3, Date.UTC(2026, 11, 9), content);
}

interface TesterProbe {
  open: boolean;
  tick?: number;
  ship?: { x: number; y: number; vx: number; vy: number; heading: number };
  foes?: { id: string; def: string; x: number; y: number; hull: number; shield: number }[];
  log?: string[];
  guns?: string[];
  shots?: Record<string, number>;
  target?: string | null;
  racks?: Record<string, { spent: number; readyTick: number; rearmTick: number }>;
  pilotFire?: { enemy: string | null; tick: number };
  fit?: Record<string, string>;
}
const tester = (page: Page): Promise<TesterProbe> => page.evaluate(() => (window as unknown as { beltbornTester: () => TesterProbe }).beltbornTester());
const aim = (page: Page): Promise<unknown> => page.evaluate(() => (window as unknown as { beltbornAim: () => unknown }).beltbornAim());
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const shotsBySlot = (p: TesterProbe, from: Record<string, number> = {}): Record<string, number> => {
  const out: Record<string, number> = {};
  (p.guns ?? []).forEach((slot, i) => {
    const n = (p.shots?.[i] ?? 0) - (from[i] ?? 0);
    if (n > 0) out[slot] = n;
  });
  return out;
};
const speed = (p: TesterProbe): number => Math.round(Math.hypot(p.ship?.vx ?? 0, p.ship?.vy ?? 0));
const distance = (p: TesterProbe): number => {
  const f = p.foes?.[0];
  return !f || !p.ship ? Number.NaN : Math.round(Math.hypot(f.x - p.ship.x, f.y - p.ship.y));
};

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

interface Point {
  x: number;
  y: number;
  id: number;
}
/** One CDP touch event: touchStart and touchMove list every finger now on the glass; touchEnd lists the fingers that lift (checked in headless Chromium: touchEnd with the stick's point lifted the stick and left FIRE down). */
const touch = (cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', points: Point[]): Promise<unknown> => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p) => ({ x: p.x, y: p.y, id: p.id, radiusX: 6, radiusY: 6, force: 1 })) });
const centre = async (page: Page, selector: string): Promise<{ x: number; y: number } | null> => {
  if ((await page.locator(selector).count()) === 0) return null;
  const box = await page.locator(selector).first().boundingBox({ timeout: 2000 }).catch(() => null);
  return box === null ? null : { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
};

/** The visible FIRE button (the context button showing attack or cease). */
const FIRE = '#action-cluster .act[data-kind="attack"]:not([hidden]), #action-cluster .act[data-kind="cease"]:not([hidden])';

async function main(): Promise<void> {
  const log: string[] = [];
  const errors: string[] = [];
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await seed(context, realSave());
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  const cdp = await context.newCDPSession(page);
  await page.goto(`${BASE}?e2e=1&intro=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  log.push(`device: 844x390, touch, mouse (any-pointer: fine) ${await page.evaluate(() => matchMedia('(any-pointer: fine)').matches)}`);
  await page.waitForSelector('#title-press:not([hidden])', { timeout: 30_000 });
  await page.tap('#title-press');
  await page.waitForSelector('#title-tester', { timeout: 10_000 });
  await page.tap('#title-tester');
  await page.waitForSelector('#tester-start', { timeout: 10_000 });

  await page.selectOption('#tester-hull', 'hull.helix.wasp');
  const options = async (sel: string): Promise<string[]> => page.$$eval(`${sel} option`, (os) => os.map((o) => (o as HTMLOptionElement).value));
  const selects = await page.$$eval('select[id^="tester-slot-"]', (ss) => ss.map((s) => s.id));
  log.push(`setup slots: ${selects.join(', ')}`);
  await page.selectOption('#tester-slot-weapon-1', '');
  await page.selectOption('#tester-slot-weapon-2', 'module.weapon.autocannon-mk1');
  await page.selectOption('#tester-slot-weapon-3', 'module.weapon.autocannon-mk1');
  await page.selectOption('#tester-slot-weapon-4', 'module.weapon.autocannon-mk1');
  const w5 = await options('#tester-slot-weapon-5');
  if (w5.includes('module.weapon.missile-rack-mk1')) await page.selectOption('#tester-slot-weapon-5', 'module.weapon.missile-rack-mk1');
  else log.push(`weapon-5 offers no missile rack: ${w5.join(' ')}`);
  // A Fold sigil, wherever the setup offers one.
  let fold = false;
  for (const id of selects) {
    if (fold) break;
    const os = await options(`#${id}`);
    if (os.includes('module.sigil.fold')) {
      await page.selectOption(`#${id}`, 'module.sigil.fold');
      fold = true;
      log.push(`Fold sigil fitted in ${id}`);
    }
  }
  if (!fold) log.push('no setup slot offers the Fold sigil');
  await page.selectOption('#tester-foe-0', 'enemy.red-wake.skirmisher');
  await page.tap('#tester-distance-200');
  await page.tap('#tester-keep-hull');
  const aimButton = page.locator('#tester-aim');
  log.push(`aim switch: "${(await aimButton.textContent())?.trim()}" (checked ${await aimButton.getAttribute('aria-checked')}), blocker ${(await page.locator('#tester-blocker').count()) > 0 ? await page.textContent('#tester-blocker') : 'none'}`);
  await page.tap('#tester-start');
  await page.waitForSelector('#tester-bar:not([hidden])', { timeout: 10_000 });
  await wait(800);
  let p = await tester(page);
  log.push(`fight: fit ${JSON.stringify(p.fit)}, guns ${JSON.stringify(p.guns)}`);

  // 1. Nothing held for 3 s: the hostile attacks; the turret waits.
  let mark = { ...(p.shots ?? {}) };
  await wait(3000);
  p = await tester(page);
  const idle = shotsBySlot(p, mark);
  log.push(`1. nothing held 3 s: shots by slot ${JSON.stringify(idle)}, target ${p.target}, readout ${JSON.stringify(p.log?.slice(-4))}`);
  log.push(`   FIRE button: kind ${await page.getAttribute(FIRE, 'data-kind')}, turrets ${await page.getAttribute(FIRE, 'data-turrets')}, aria ${await page.getAttribute(FIRE, 'aria-label')}`);

  // 2. Finger 1 holds and drags the stick; finger 2 holds FIRE. Both at once.
  const fireAt = await centre(page, FIRE);
  if (fireAt === null) throw new Error('FIRE button not shown');
  const stick: Point = { x: 170, y: 290, id: 1 };
  const fireFinger: Point = { ...fireAt, id: 2 };
  const before = await tester(page);
  await touch(cdp, 'touchStart', [stick]);
  for (let k = 1; k <= 5; k++) await touch(cdp, 'touchMove', [{ ...stick, x: stick.x + 4 * k, y: stick.y - 3 * k }]);
  const steering: Point = { ...stick, x: stick.x + 20, y: stick.y - 15 };
  await wait(400);
  const stickOnly = await tester(page);
  await touch(cdp, 'touchStart', [steering, fireFinger]);
  mark = { ...(stickOnly.shots ?? {}) };
  await wait(300);
  const heldAim = await aim(page);
  const knob = await page.evaluate(() => !document.querySelector('#stick-base')?.hasAttribute('hidden'));
  await wait(500);
  await page.screenshot({ path: join(OUT, '2-phone-stick-and-fire-held.png') });
  // Keep steering with finger 1 while finger 2 stays on FIRE.
  for (let k = 1; k <= 4; k++) {
    await touch(cdp, 'touchMove', [{ ...steering, x: steering.x - 5 * k, y: steering.y + 4 * k }, fireFinger]);
    await wait(150);
  }
  // Finger 1 back to the stick's centre (no thrust, still down), FIRE still held.
  const steering2: Point = { ...stick };
  await touch(cdp, 'touchMove', [steering2, fireFinger]);
  await wait(600);
  p = await tester(page);
  const both = shotsBySlot(p, mark);
  log.push(`2. stick held and dragged (finger 1), then FIRE held (finger 2): stick shown ${knob}, speed ${speed(before)} -> ${speed(stickOnly)} (stick alone) -> ${speed(p)} (both), heading ${before.ship?.heading.toFixed(2)} -> ${p.ship?.heading.toFixed(2)}, aim ${JSON.stringify(heldAim)}`);
  log.push(`   distance to the hostile ${distance(stickOnly)} -> ${distance(p)}`);
  log.push(`   while both held, 2 s: shots by slot ${JSON.stringify(both)}, turret cue ${JSON.stringify(p.pilotFire)}, FIRE kind ${await page.getAttribute(FIRE, 'data-kind')}, turrets ${await page.getAttribute(FIRE, 'data-turrets')}, main ${await page.getAttribute(FIRE, 'data-main')}`);

  // 3. FIRE lifted (finger 2 off), stick still held at its centre. Once the hostile is close again, a 1 s burst on FIRE,
  // lifted: the turret keeps on it for about 4 s, then stops.
  await touch(cdp, 'touchEnd', [fireFinger]);
  log.push(`3. FIRE lifted, stick still down: aim ${JSON.stringify(await aim(page))}`);
  for (let k = 0; k < 24 && distance(await tester(page)) > 200; k++) await wait(500);
  const burst = await tester(page);
  await touch(cdp, 'touchStart', [steering2, fireFinger]);
  await wait(1000);
  await touch(cdp, 'touchEnd', [fireFinger]);
  const lifted = await tester(page);
  const liftTick = lifted.tick ?? 0;
  const turretIndex = (lifted.guns ?? []).indexOf('weapon-4');
  const samples: string[] = [];
  let lastShot = { n: lifted.shots?.[turretIndex] ?? 0, at: 0 };
  let shotFollowing = false;
  for (let k = 0; k < 16; k++) {
    await wait(450);
    const q = await tester(page);
    const n = q.shots?.[turretIndex] ?? 0;
    const t = ((q.tick ?? 0) - liftTick) / 30;
    if (n > lastShot.n) lastShot = { n, at: t };
    const look = await page.getAttribute(FIRE, 'data-turrets');
    if (!shotFollowing && look === 'firing' && t > 0.5) {
      await page.screenshot({ path: join(OUT, '3-phone-turret-following.png') });
      shotFollowing = true;
    }
    samples.push(`${t.toFixed(1)}s:${n}@${distance(q)}${look === 'firing' ? '*' : ''}`);
  }
  log.push(`   hostile at ${distance(burst)}: FIRE held 1 s and lifted (turret shots ${burst.shots?.[turretIndex] ?? 0} -> ${lifted.shots?.[turretIndex] ?? 0}, cue tick ${lifted.pilotFire?.tick}, lift tick ${liftTick})`);
  log.push(`   turret shot count by time since lift (count@distance, * = FIRE shows the turrets firing): ${samples.join(' ')}`);
  log.push(`   the turret's last shot ${lastShot.at.toFixed(1)} s after the lift; FIRE turrets now ${await page.getAttribute(FIRE, 'data-turrets')}`);

  // 4. MISSILE with a second finger while steering.
  const missileShown = await page.locator('#btn-missile:not([hidden])').count();
  const missileAt = await centre(page, '#btn-missile');
  if (missileShown > 0 && missileAt !== null) {
    const count0 = await page.textContent('#btn-missile .count');
    const r0 = await tester(page);
    await touch(cdp, 'touchStart', [steering2, { ...missileAt, id: 3 }]);
    await wait(120);
    await touch(cdp, 'touchEnd', [{ ...missileAt, id: 3 }]);
    await wait(250);
    const r1 = await tester(page);
    const state1 = await page.evaluate(() => {
      const b = document.querySelector('#btn-missile') as HTMLButtonElement;
      return { count: b.querySelector('.count')?.textContent, wait: b.querySelector('.wait')?.textContent, disabled: b.disabled, ring: (b.querySelector('.ring') as HTMLElement | null)?.style.cssText ?? '', aria: b.getAttribute('aria-label'), title: b.title };
    });
    await page.screenshot({ path: join(OUT, '4-phone-missile-reloading.png') });
    await wait(1800);
    const count2 = await page.textContent('#btn-missile .count');
    log.push(`4. MISSILE tapped (finger 3) while steering: count ${count0} -> ${state1.count} -> ${count2} after the reload; button ${JSON.stringify(state1)}; racks ${JSON.stringify(r0.racks)} -> ${JSON.stringify(r1.racks)}`);
  } else log.push(`4. MISSILE button not shown (shown ${missileShown})`);

  // 5. The ability row on this hull (respawned first if the missile finished the hostile: the row shows only in a fight).
  if (((await tester(page)).foes?.length ?? 0) === 0) {
    // Lift the stick first: Playwright's own tap starts a fresh touch sequence.
    await touch(cdp, 'touchEnd', [steering2]);
    await page.tap('#tester-respawn');
    log.push('   (hostile gone: Respawn enemies; the stick finger lifted for it and put down again)');
    await wait(2500);
    await touch(cdp, 'touchStart', [steering2]);
    await wait(200);
  }
  const row = await page.$$eval('#action-cluster button:not([hidden])', (bs) => bs.map((b) => `${b.id || b.className}${(b as HTMLButtonElement).disabled ? ' (disabled)' : ''}: ${b.getAttribute('aria-label') ?? b.textContent?.trim()}`));
  const now = await tester(page);
  log.push(`5. buttons shown (hostile ${distance(now)} away, ${now.foes?.length ?? 0} left): ${row.join(' | ')}`);
  const strafeAt = await centre(page, '#btn-strafe:not([hidden])');
  if (strafeAt !== null) {
    const s0 = await tester(page);
    await touch(cdp, 'touchStart', [steering2, { ...strafeAt, id: 4 }]);
    await wait(100);
    await touch(cdp, 'touchEnd', [{ ...strafeAt, id: 4 }]);
    await wait(300);
    const s1 = await tester(page);
    log.push(`   STRAFE tapped (finger 4) while steering: readout ${JSON.stringify(s1.log?.slice(-2))}, speed ${speed(s0)} -> ${speed(s1)}, disabled after ${await page.locator('#btn-strafe').isDisabled()}, ring ${await page.getAttribute('#btn-strafe .ring', 'style')}, toast ${(await page.locator('#toast:not([hidden])').count()) > 0 ? await page.getAttribute('#toast', 'aria-label') : 'none'}`);
  }
  await page.screenshot({ path: join(OUT, '5-phone-ability-row.png') });
  await touch(cdp, 'touchEnd', [steering2]);

  // 6. PC (1280x720, mouse): the same fight; key hints on the ability row; F launches, the left button fires the left guns.
  const pc = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await seed(pc, realSave());
  const desk = await pc.newPage();
  desk.on('pageerror', (e) => errors.push(`pc: ${e.message}`));
  await desk.goto(`${BASE}?e2e=1&intro=1`);
  await desk.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  await desk.waitForSelector('#title-press:not([hidden])', { timeout: 30_000 });
  await desk.click('#title-press');
  await desk.click('#title-tester');
  await desk.waitForSelector('#tester-start', { timeout: 10_000 });
  await desk.selectOption('#tester-hull', 'hull.helix.wasp');
  await desk.selectOption('#tester-slot-weapon-1', '');
  await desk.selectOption('#tester-slot-weapon-2', 'module.weapon.autocannon-mk1');
  await desk.selectOption('#tester-slot-weapon-3', 'module.weapon.autocannon-mk1');
  await desk.selectOption('#tester-slot-weapon-4', 'module.weapon.autocannon-mk1');
  await desk.selectOption('#tester-slot-weapon-5', 'module.weapon.missile-rack-mk1');
  await desk.selectOption('#tester-slot-sigil-1', 'module.sigil.fold');
  await desk.selectOption('#tester-foe-0', 'enemy.red-wake.skirmisher');
  await desk.click('#tester-distance-200');
  await desk.click('#tester-keep-hull');
  await desk.click('#tester-start');
  await desk.waitForSelector('#tester-bar:not([hidden])', { timeout: 10_000 });
  await wait(1500);
  const foe = (await tester(desk)).foes?.[0];
  if (foe) {
    const at = await desk.evaluate(([a, b]) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(a!, b!), [foe.x, foe.y]);
    await desk.mouse.move(at.x, at.y);
  }
  const k0 = await desk.textContent('#btn-missile .count');
  await desk.keyboard.down('KeyF');
  await wait(100);
  await desk.keyboard.up('KeyF');
  await wait(300);
  const keys = await desk.$$eval('#action-cluster button:not([hidden]) .key', (ks) => ks.map((k) => `${k.closest('button')?.id}=${k.textContent}${getComputedStyle(k).display === 'none' ? ' (hidden)' : ''}`));
  const pcp = await tester(desk);
  log.push(`6. PC: key hints ${keys.join(', ')}; F pressed: missiles ${k0} -> ${await desk.textContent('#btn-missile .count')}, racks ${JSON.stringify(pcp.racks)}, turret cue ${JSON.stringify(pcp.pilotFire)}`);
  await desk.screenshot({ path: join(OUT, '6-pc-key-hints.png') });
  await browser.close();

  const turretFirstIdle = idle['weapon-4'] === undefined;
  const followed = lastShot.at > 1 && lastShot.at <= 4.5;
  const mainFired = (both['weapon-2'] ?? 0) + (both['weapon-3'] ?? 0) > 0;
  const turretJoined = (both['weapon-4'] ?? 0) > 0;
  const stickMoved = speed(stickOnly) > speed(before) && knob;
  log.push(`expected: turret silent before the pilot fires ${turretFirstIdle ? 'yes' : 'NO'}; stick registered ${stickMoved ? 'yes' : 'NO'}; FIRE registered with the stick held ${mainFired ? 'yes' : 'NO'}; turret joined ${turretJoined ? 'yes' : 'NO'}; turret kept on after the lift and stopped within 4.5 s ${followed ? 'yes' : 'NO'}`);
  log.push(`page errors: ${errors.length === 0 ? 'none' : errors.join(' | ')}`);
  writeFileSync(join(OUT, 'playtest-log.txt'), `${log.join('\n')}\n`);
  console.log(log.join('\n'));
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
