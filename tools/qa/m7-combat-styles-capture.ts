/**
 * node tools/qa/m7-combat-styles-capture.ts   (with the dev server running: `npm run dev`, or QA_BASE=<url>)
 *
 * Combat styles play-test (M7-COMBAT-STYLES, owner 2026-12-09) in headless Chromium, in the combat tester: a Helix Wasp
 * with an autocannon on its fixed, port and starboard mounts, one Red Wake skirmisher 200 ahead, Can't die. Each style is
 * picked in the tester's setup and flown at phone size (844x390, touch, two fingers through CDP) and on PC (1280x720,
 * mouse and keys):
 *
 * - B. Aim stick: a tap on FIRE fires a short burst; then, with the move stick held by one finger, a second finger drags
 *   FIRE to aim (the guns fire that way), and sliding back to the middle stops them. PC: the left button fires as before.
 * - F. Let go to shoot: off the stick the guns fire; a push holds them; let go and they fire again. FIRE is the small
 *   HOLD switch. PC: no steering key held fires; a steering key held stops it.
 * - E. Charge and release: FIRE held about 1.1 s and let go (a full volley), held 1.8 s (held too long: locked out), and
 *   a quick tap (a light shot), read from the tester's readout. PC: the left button held and let go.
 *
 * Reads the game through the ?e2e=1 probes only. Two stills per style and the log go to
 * docs/testing/evidence/m7-combat-styles/. Browser emulation is not device verification (masterplan §16.1).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type CDPSession, type Page } from 'playwright';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = process.env['QA_OUT'] ?? join(ROOT, 'docs/testing/evidence/m7-combat-styles');
const BASE = process.env['QA_BASE'] ?? 'http://127.0.0.1:5173/';
const content = bundledContent();
mkdirSync(OUT, { recursive: true });

function realSave(): string {
  const must = (s: GameState, c: Parameters<typeof applyCommand>[2]): GameState => {
    const r = applyCommand(content, s, c);
    if (!r.ok) throw new Error(r.detail);
    return r.value.state;
  };
  let s = must(createNewGame(content), { type: 'SkipTutorial', id: 'qa.styles.0' });
  const dock = content.sectors.get(s.sectorId)!.stations[0]!;
  s = { ...s, ship: { ...s.ship, x: dock.x, y: dock.y + dock.dockRadius - 20, vx: 0, vy: 0 } };
  s = must(must(s, { type: 'Dock', station: dock.id, id: 'qa.styles.1' }), { type: 'SkipDocking', id: 'qa.styles.1s' });
  return encodeSave({ ...s, wallClockMs: Date.UTC(2026, 11, 9) }, 3, Date.UTC(2026, 11, 9), content);
}

interface TesterProbe {
  open: boolean;
  tick?: number;
  ship?: { x: number; y: number; vx: number; vy: number; heading: number };
  foes?: { id: string; x: number; y: number; hull: number }[];
  log?: string[];
  guns?: string[];
  shots?: Record<string, number>;
  heat?: number;
  volley?: { chargeTick: number | null; charging: string[]; ready: Record<string, number>; pending: unknown };
}
const tester = (page: Page): Promise<TesterProbe> => page.evaluate(() => (window as unknown as { beltbornTester: () => TesterProbe }).beltbornTester());
const aim = (page: Page): Promise<{ x: number; y: number; held: string[] } | null> => page.evaluate(() => (window as unknown as { beltbornAim: () => { x: number; y: number; held: string[] } | null }).beltbornAim());
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const total = (p: TesterProbe): number => Object.values(p.shots ?? {}).reduce((n, v) => n + v, 0);
const speed = (p: TesterProbe): number => Math.round(Math.hypot(p.ship?.vx ?? 0, p.ship?.vy ?? 0));
const lastLines = (p: TesterProbe, n = 3): string => JSON.stringify(p.log?.slice(-n));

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
const touch = (cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', points: Point[]): Promise<unknown> => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p) => ({ x: p.x, y: p.y, id: p.id, radiusX: 6, radiusY: 6, force: 1 })) });
const centre = async (page: Page, selector: string): Promise<{ x: number; y: number } | null> => {
  if ((await page.locator(selector).count()) === 0) return null;
  const box = await page.locator(selector).first().boundingBox({ timeout: 2000 }).catch(() => null);
  return box === null ? null : { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
};
/** The visible FIRE button (the context button showing attack or cease). */
const FIRE = '#action-cluster .act[data-kind="attack"]:not([hidden]), #action-cluster .act[data-kind="cease"]:not([hidden])';

/** A tester fight in `style` (tester setup ids, as the setup sheet shows them). */
async function fight(browser: Browser, phone: boolean, style: string, errors: string[]): Promise<{ page: Page; cdp: CDPSession | null }> {
  const context = await browser.newContext(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 } });
  await seed(context, realSave());
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${style}/${phone ? 'phone' : 'pc'}: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`${style}/${phone ? 'phone' : 'pc'}: ${m.text()}`);
  });
  const cdp = phone ? await context.newCDPSession(page) : null;
  await page.goto(`${BASE}?e2e=1&intro=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  await page.waitForSelector('#title-press:not([hidden])', { timeout: 30_000 });
  const press = (sel: string): Promise<void> => (phone ? page.tap(sel) : page.click(sel));
  await press('#title-press');
  await page.waitForSelector('#title-tester', { timeout: 10_000 });
  await press('#title-tester');
  await page.waitForSelector('#tester-start', { timeout: 10_000 });
  await page.selectOption('#tester-hull', 'hull.helix.wasp');
  await page.selectOption('#tester-slot-weapon-1', 'module.weapon.autocannon-mk1');
  await page.selectOption('#tester-slot-weapon-2', 'module.weapon.autocannon-mk1');
  await page.selectOption('#tester-slot-weapon-3', 'module.weapon.autocannon-mk1');
  await page.selectOption('#tester-slot-weapon-4', '');
  await page.selectOption('#tester-slot-weapon-5', '');
  await page.selectOption('#tester-foe-0', 'enemy.red-wake.skirmisher');
  await press('#tester-distance-200');
  await press('#tester-keep-hull');
  await page.selectOption('#tester-style', style);
  await press('#tester-start');
  await page.waitForSelector('#tester-bar:not([hidden])', { timeout: 10_000 });
  await wait(1200);
  return { page, cdp };
}

/** A hostile to fight: Respawn enemies when the last one died (no finger may be down). */
async function ensureFoe(page: Page, phone: boolean, log: string[]): Promise<void> {
  if (((await tester(page)).foes?.length ?? 0) > 0) return;
  await (phone ? page.tap('#tester-respawn') : page.click('#tester-respawn'));
  log.push('   (the hostile was down: Respawn enemies)');
  await wait(1500);
}

/** PC: keep the mouse (the reticle) on the hostile for `ms`; a shot into open space makes no hit or miss to count. */
async function track(page: Page, ms: number): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const foe = (await tester(page)).foes?.[0];
    if (foe) {
      const at = await page.evaluate(([a, b]) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(a!, b!), [foe.x, foe.y]);
      await page.mouse.move(at.x, at.y);
    }
    await wait(60);
  }
}

/** Shots fired in `ms` (all guns); on PC the mouse follows the hostile meanwhile. */
async function shotsOver(page: Page, ms: number, mouse = false): Promise<number> {
  const a = await tester(page);
  await (mouse ? track(page, ms) : wait(ms));
  return total(await tester(page)) - total(a);
}

async function main(): Promise<void> {
  const log: string[] = [];
  const errors: string[] = [];
  const checks: [string, boolean][] = [];
  const browser = await chromium.launch();
  const stick: Point = { x: 170, y: 290, id: 1 };

  // ---- B. Aim stick, phone.
  {
    const { page, cdp } = await fight(browser, true, 'stick', errors);
    log.push(`B phone: body style ${await page.getAttribute('body', 'data-combat-style')}, stage fire style ${await page.getAttribute('#stage', 'data-fire-style')}, FIRE reason ${await page.getAttribute(FIRE, 'aria-label')}`);
    const fireAt = (await centre(page, FIRE))!;
    const f: Point = { ...fireAt, id: 2 };
    const before = await shotsOver(page, 600);
    const t0 = await tester(page);
    await touch(cdp!, 'touchStart', [f]);
    await wait(60);
    await touch(cdp!, 'touchEnd', [f]);
    await wait(900);
    const t1 = await tester(page);
    const burst = total(t1) - total(t0);
    log.push(`B1 tap on FIRE: shots in 0.6 s before ${before}, in the 0.9 s after the tap ${burst}; readout ${lastLines(t1)}`);
    checks.push(['B tap fires a burst', burst > 0 && before === 0]);
    // Stick held and dragged (finger 1), then FIRE pressed and dragged up-left (finger 2).
    await touch(cdp!, 'touchStart', [stick]);
    for (let k = 1; k <= 4; k++) await touch(cdp!, 'touchMove', [{ ...stick, x: stick.x + 5 * k, y: stick.y - 2 * k }]);
    const steer: Point = { ...stick, x: stick.x + 20, y: stick.y - 8 };
    await wait(200);
    await touch(cdp!, 'touchStart', [steer, f]);
    for (let k = 1; k <= 6; k++) await touch(cdp!, 'touchMove', [steer, { ...f, x: f.x - 7 * k, y: f.y - 4 * k }]);
    await wait(300);
    const knob = await page.getAttribute(FIRE, 'data-stick');
    const aimed = await aim(page);
    const s0 = await tester(page);
    await page.screenshot({ path: join(OUT, 'b-phone-drag-aim-with-stick-held.png') });
    await wait(1000);
    const s1 = await tester(page);
    const dragShots = total(s1) - total(s0);
    log.push(`B2 stick held (finger 1) and FIRE dragged (finger 2): FIRE data-stick ${knob}, aim ${JSON.stringify(aimed)}, ship at ${Math.round(s0.ship!.x)},${Math.round(s0.ship!.y)} speed ${speed(s0)} -> ${speed(s1)}, shots in 1 s ${dragShots}`);
    checks.push(['B drag aims and fires with the move stick held', knob === 'aiming' && dragShots > 0 && (aimed?.held.length ?? 0) > 0 && speed(s1) > 0]);
    // Back to the middle: it cancels until the lift.
    await touch(cdp!, 'touchMove', [steer, f]);
    await wait(200);
    const cancelled = await page.getAttribute(FIRE, 'data-stick');
    const quiet = await shotsOver(page, 800);
    log.push(`B3 FIRE slid back to the middle: data-stick ${cancelled}, held ${JSON.stringify((await aim(page))?.held)}, shots in 0.8 s ${quiet}`);
    checks.push(['B back to the middle cancels', cancelled === 'cancelled' && quiet === 0]);
    await touch(cdp!, 'touchEnd', [f]);
    await touch(cdp!, 'touchEnd', [steer]);
    await wait(300);
    await page.close();
  }
  // ---- B. PC: the mouse aims, as in Hold to fire.
  {
    const { page } = await fight(browser, false, 'stick', errors);
    const foe = (await tester(page)).foes?.[0];
    if (foe) {
      const at = await page.evaluate(([a, b]) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(a!, b!), [foe.x, foe.y]);
      await page.mouse.move(at.x, at.y);
    }
    const idle = await shotsOver(page, 600, true);
    await page.mouse.down();
    await track(page, 300);
    await page.screenshot({ path: join(OUT, 'b-pc-mouse-reticle-left-held.png') });
    const held = await shotsOver(page, 1000, true);
    await page.mouse.up();
    log.push(`B PC: style line "${await page.evaluate(() => document.body.dataset['combatStyle'])}", shots idle 0.6 s ${idle}, left button held 1 s ${held}, aim ${JSON.stringify(await aim(page))}`);
    checks.push(['B PC: the left button fires toward the reticle', idle === 0 && held > 0]);
    await page.close();
  }

  // ---- F. Let go to shoot, phone.
  {
    const { page, cdp } = await fight(browser, true, 'letgo', errors);
    await wait(1500);
    await ensureFoe(page, true, log);
    const off = await shotsOver(page, 1500);
    const button = await page.$eval('#btn-action', (b) => ({ kind: b.getAttribute('data-kind'), text: b.textContent?.trim(), aria: b.getAttribute('aria-label'), hidden: (b as HTMLButtonElement).hidden, foes: 0 }));
    button.foes = (await tester(page)).foes?.length ?? 0;
    log.push(`F1 off the stick 1.5 s: shots ${off}; FIRE switch ${JSON.stringify(button)}`);
    // A real push (past a third of the stick) for 2 s.
    await ensureFoe(page, true, log);
    await touch(cdp!, 'touchStart', [stick]);
    for (let k = 1; k <= 6; k++) await touch(cdp!, 'touchMove', [{ ...stick, x: stick.x + 6 * k, y: stick.y - 3 * k }]);
    await wait(400);
    await page.screenshot({ path: join(OUT, 'f-phone-steering-guns-hold.png') });
    const t0 = await tester(page);
    const pushed = await shotsOver(page, 1500);
    const t1 = await tester(page);
    log.push(`F2 stick pushed: speed ${speed(t0)} -> ${speed(t1)}, shots in 1.5 s ${pushed}, held ${JSON.stringify((await aim(page))?.held)}`);
    await touch(cdp!, 'touchEnd', [{ ...stick, x: stick.x + 36, y: stick.y - 18 }]);
    await wait(400);
    const after = await shotsOver(page, 1500);
    await page.screenshot({ path: join(OUT, 'f-phone-let-go-guns-fire.png') });
    log.push(`F3 let go: shots in 1.5 s ${after}; readout ${lastLines(await tester(page))}`);
    checks.push(['F fires off the stick, holds while steering, fires again on release', off > 0 && pushed === 0 && after > 0 && speed(t1) > 0]);
    // The HOLD switch: guns hold on purpose.
    await ensureFoe(page, true, log);
    await page.tap(FIRE);
    await wait(300);
    const holding = await shotsOver(page, 1200);
    const label = (await page.textContent(FIRE))?.trim();
    await page.tap(FIRE);
    log.push(`F4 HOLD tapped: FIRE now "${label}", shots in 1.2 s ${holding}; tapped again`);
    checks.push(['F HOLD switch holds the guns', holding === 0]);
    await page.close();
  }
  // ---- F. PC: no steering key held fires; a steering key held stops it.
  {
    const { page } = await fight(browser, false, 'letgo', errors);
    const foe = (await tester(page)).foes?.[0];
    if (foe) {
      const at = await page.evaluate(([a, b]) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(a!, b!), [foe.x, foe.y]);
      await page.mouse.move(at.x, at.y);
    }
    await wait(1000);
    await ensureFoe(page, false, log);
    const off = await shotsOver(page, 1500, true);
    await ensureFoe(page, false, log);
    // Steer toward the hostile (W north or S south), so it is still in reach after the push.
    const here = await tester(page);
    const key = (here.foes?.[0]?.y ?? 0) < (here.ship?.y ?? 0) ? 'KeyW' : 'KeyS';
    await page.keyboard.down(key);
    await track(page, 200);
    const pushed = await shotsOver(page, 800, true);
    await page.keyboard.up(key);
    await ensureFoe(page, false, log);
    // Let go and brake (Space; the brake is not steering), as a pilot would to stop sliding past it.
    await page.keyboard.down('Space');
    await track(page, 400);
    const w = await tester(page);
    const after = await shotsOver(page, 2500, true);
    await page.keyboard.up('Space');
    await page.screenshot({ path: join(OUT, 'f-pc-let-go-braking-guns-fire.png') });
    const gap = w.foes?.[0] && w.ship ? Math.round(Math.hypot(w.foes[0].x - w.ship.x, w.foes[0].y - w.ship.y)) : null;
    log.push(`F PC: no key 1.5 s shots ${off}; ${key} held 0.8 s shots ${pushed} (speed ${speed(w)}, hostile ${gap} away); released and braking 2.5 s shots ${after}, aim ${JSON.stringify(await aim(page))}`);
    checks.push(['F PC: fires with no steering key held, holds while one is', off > 0 && pushed === 0 && after > 0]);
    await page.close();
  }

  // ---- E. Charge and release, phone.
  {
    const { page, cdp } = await fight(browser, true, 'charge', errors);
    const fireAt = (await centre(page, FIRE))!;
    const f: Point = { ...fireAt, id: 2 };
    log.push(`E phone: FIRE aria ${await page.getAttribute(FIRE, 'aria-label')}, heat bar shown ${await page.locator('#heatbar:not([hidden])').count()}, band ${await page.getAttribute('#heatbar .heat-band', 'style')}`);
    const idle = await shotsOver(page, 600);
    // Hold about 1.1 s (the band is 0.9 to 1.3 s), with the stick held too.
    await touch(cdp!, 'touchStart', [stick]);
    await touch(cdp!, 'touchMove', [{ ...stick, x: stick.x + 10, y: stick.y - 4 }]);
    const steer: Point = { ...stick, x: stick.x + 10, y: stick.y - 4 };
    await touch(cdp!, 'touchStart', [steer, f]);
    await wait(980);
    const charging = { charge: await page.getAttribute(FIRE, 'data-charge'), ring: await page.getAttribute('#btn-action .charge-ring', 'style'), heat: await page.getAttribute('#heatbar', 'data-charge'), volley: (await tester(page)).volley };
    await page.screenshot({ path: join(OUT, 'e-phone-charging-in-band.png') });
    await touch(cdp!, 'touchEnd', [f]);
    await wait(500);
    const r1 = await tester(page);
    log.push(`E1 FIRE held ~1.1 s with the stick held, let go: while held ${JSON.stringify(charging)}; readout ${lastLines(r1)}; shots idle before ${idle}`);
    checks.push(['E full volley from the band', (r1.log ?? []).some((l) => l.startsWith('Full volley')) && idle === 0]);
    await touch(cdp!, 'touchEnd', [steer]);
    // Held too long.
    await ensureFoe(page, true, log);
    await wait(400);
    await touch(cdp!, 'touchStart', [f]);
    await wait(1900);
    await page.screenshot({ path: join(OUT, 'e-phone-held-too-long-locked.png') });
    await touch(cdp!, 'touchEnd', [f]);
    await wait(300);
    const r2 = await tester(page);
    log.push(`E2 FIRE held 1.9 s: readout ${lastLines(r2)}, heat ${r2.heat}, heat bar ${await page.getAttribute('#heatbar', 'data-level')}, toast ${(await page.locator('#toast:not([hidden])').count()) > 0 ? await page.textContent('#toast') : 'none'}`);
    checks.push(['E overhold locks the guns out', (r2.log ?? []).some((l) => l.startsWith('Held too long')) && (await page.getAttribute('#heatbar', 'data-level')) === 'locked']);
    // Wait out the lockout, then a tap.
    for (let k = 0; k < 20 && (await page.getAttribute('#heatbar', 'data-level')) === 'locked'; k++) await wait(500);
    await ensureFoe(page, true, log);
    await touch(cdp!, 'touchStart', [f]);
    await wait(70);
    await touch(cdp!, 'touchEnd', [f]);
    await wait(400);
    const r3 = await tester(page);
    log.push(`E3 a tap after the lockout: readout ${lastLines(r3)}`);
    checks.push(['E tap fires a light shot', (r3.log ?? []).some((l) => l.startsWith('Light shot'))]);
    await page.close();
  }
  // ---- E. PC: the left button charges, let go fires toward the reticle.
  {
    const { page } = await fight(browser, false, 'charge', errors);
    const foe = (await tester(page)).foes?.[0];
    if (foe) {
      const at = await page.evaluate(([a, b]) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(a!, b!), [foe.x, foe.y]);
      await page.mouse.move(at.x, at.y);
    }
    await page.mouse.down();
    await track(page, 1000);
    const v = (await tester(page)).volley;
    await page.mouse.up();
    await wait(400);
    const r = await tester(page);
    log.push(`E PC: left button held ~1.1 s: charging ${JSON.stringify(v?.charging)}, let go: readout ${lastLines(r, 5)}`);
    checks.push(['E PC: the left button charges its side and the centre', JSON.stringify(v?.charging) === '["left","centre"]' && (r.log ?? []).some((l) => /^(Full|Early) volley/.test(l))]);
    await page.close();
  }
  await browser.close();
  for (const [name, ok] of checks) log.push(`expected: ${name}: ${ok ? 'yes' : 'NO'}`);
  log.push(`page errors: ${errors.length === 0 ? 'none' : errors.join(' | ')}`);
  writeFileSync(join(OUT, 'playtest-log.txt'), `${log.join('\n')}\n`);
  console.log(log.join('\n'));
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
