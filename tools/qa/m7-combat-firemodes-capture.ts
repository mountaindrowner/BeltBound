/**
 * node tools/qa/m7-combat-firemodes-capture.ts   (with the dev server running: `npm run dev`, or QA_BASE=<url>)
 *
 * Fire modes play-test (M7-COMBAT-FIREMODES, owner 2026-12-08) in headless Chromium with a mouse, built from
 * tools/qa/m7-combat-tester-capture.ts. Combat tester: a Helix Wasp with autocannons on its port and starboard mounts
 * and one turret, Aim set to Per gun, one Red Wake skirmisher 200 ahead, Can't die. With no button held the turret
 * (Auto by default) fires by itself and the side guns stay silent; a left click on the hostile (it swings to port)
 * fires the left gun, a right click cannot bear; then the modes are flipped in the setup (turret Manual, left gun
 * Auto) and the round is flown again. Then the
 * real game, docked at Dock Nine: the Workshop's fire mode switch on the Kestrel's nose gun, flipped and saved.
 * Reads the game through the ?e2e=1 probes only. Stills and the log go to docs/testing/evidence/m7-combat-firemodes/.
 * Browser emulation is not device verification (masterplan §16.1).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m7-combat-firemodes');
const BASE = process.env['QA_BASE'] ?? 'http://127.0.0.1:5173/';
const content = bundledContent();
mkdirSync(OUT, { recursive: true });

/** A real save: a new game past the tutorial, docked at Dock Nine (the Kestrel, its autocannon on the nose). */
function realSave(): string {
  const must = (s: GameState, c: Parameters<typeof applyCommand>[2]): GameState => {
    const r = applyCommand(content, s, c);
    if (!r.ok) throw new Error(r.detail);
    return r.value.state;
  };
  let s = must(createNewGame(content), { type: 'SkipTutorial', id: 'qa.firemodes.0' });
  const dock = content.sectors.get(s.sectorId)!.stations[0]!;
  s = { ...s, ship: { ...s.ship, x: dock.x, y: dock.y + dock.dockRadius - 20, vx: 0, vy: 0 } };
  s = must(must(s, { type: 'Dock', station: dock.id, id: 'qa.firemodes.1' }), { type: 'SkipDocking', id: 'qa.firemodes.1s' });
  return encodeSave({ ...s, wallClockMs: Date.UTC(2026, 11, 8) }, 3, Date.UTC(2026, 11, 8), content);
}

interface TesterProbe {
  open: boolean;
  tick?: number;
  ship?: { x: number; y: number; heading: number };
  foes?: { id: string; def: string; x: number; y: number; hull: number; shield: number }[];
  heat?: number;
  log?: string[];
  fireModes?: Record<string, string>;
  guns?: string[];
  shots?: Record<string, number>;
  target?: string | null;
}
const tester = (page: Page): Promise<TesterProbe> => page.evaluate(() => (window as unknown as { beltbornTester: () => TesterProbe }).beltbornTester());
const toScreen = (page: Page, x: number, y: number): Promise<{ x: number; y: number }> => page.evaluate(([a, b]) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(a!, b!), [x, y]);
const aim = (page: Page): Promise<unknown> => page.evaluate(() => (window as unknown as { beltbornAim: () => unknown }).beltbornAim());
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
/** The hostile's bearing from the nose, degrees (negative: to port). */
const bearing = (p: TesterProbe): number => {
  const f = p.foes?.[0];
  if (!f || !p.ship) return Number.NaN;
  const d = (Math.atan2(f.x - p.ship.x, -(f.y - p.ship.y)) - p.ship.heading) * (180 / Math.PI);
  return Math.round(((d + 540) % 360) - 180);
};
const distance = (p: TesterProbe): number => {
  const f = p.foes?.[0];
  return !f || !p.ship ? Number.NaN : Math.round(Math.hypot(f.x - p.ship.x, f.y - p.ship.y));
};
const foeSum = (p: TesterProbe): number => (p.foes ?? []).reduce((n, f) => n + f.hull + f.shield, 0);
/** Shots per gun slot since `from` (the probe counts by fitting index). */
const shotsBySlot = (p: TesterProbe, from: Record<string, number> = {}): Record<string, number> => {
  const out: Record<string, number> = {};
  (p.guns ?? []).forEach((slot, i) => {
    const n = (p.shots?.[i] ?? 0) - (from[i] ?? 0);
    if (n > 0) out[slot] = n;
  });
  return out;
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

/** Keep the reticle on the hostile (or `off` world units beside it) for `ms`, `button` held throughout or none. */
async function holdOn(page: Page, ms: number, off: { x: number; y: number } | 'open' = { x: 0, y: 0 }, button: 'left' | 'right' | null = null, shot: string | null = null): Promise<void> {
  const steps = Math.ceil(ms / 250);
  for (let k = 0; k < steps; k++) {
    const p = await tester(page);
    const f = p.foes?.[0];
    if (!f || !p.ship) break;
    // 'open': open space 110 units below the ship on screen, away from the hostile's side.
    const at = off === 'open' ? await toScreen(page, p.ship.x, p.ship.y + 110) : await toScreen(page, f.x + off.x, f.y + off.y);
    await page.mouse.move(at.x, at.y, { steps: 2 });
    if (k === 0 && button !== null) await page.mouse.down({ button });
    await wait(250);
    if (k === 2 && shot !== null) await page.screenshot({ path: join(OUT, shot) });
  }
  if (button !== null) await page.mouse.up({ button });
}

async function main(): Promise<void> {
  const log: string[] = [];
  const errors: string[] = [];
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await seed(context, realSave());
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(`${BASE}?e2e=1&intro=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  await page.waitForSelector('#title-press:not([hidden])', { timeout: 30_000 });
  await page.click('#title-press');
  await page.waitForSelector('#title-tester', { timeout: 10_000 });
  await page.click('#title-tester');
  await page.waitForSelector('#tester-start', { timeout: 10_000 });

  // A hull with a turret and side guns: the Wasp; autocannons on port, starboard and one turret only.
  await page.selectOption('#tester-hull', 'hull.helix.wasp');
  await page.selectOption('#tester-slot-weapon-1', '');
  await page.selectOption('#tester-slot-weapon-5', '');
  await page.selectOption('#tester-foe-0', 'enemy.red-wake.skirmisher');
  await page.click('#tester-distance-200');
  const aimButton = page.locator('#tester-aim');
  if ((await aimButton.getAttribute('aria-checked')) !== 'true') await aimButton.click();
  await page.click('#tester-keep-hull');
  const modes = async (): Promise<string> => (await Promise.all(['weapon-2', 'weapon-3', 'weapon-4'].map(async (s) => `${s} ${await page.textContent(`#tester-mode-${s}`)}`))).join(', ');
  log.push(`setup: hull ${await page.inputValue('#tester-hull')}, aim "${(await aimButton.textContent())?.trim()}" (checked ${await aimButton.getAttribute('aria-checked')}), fire modes shown: ${await modes()}, mode switches for empty slots: ${await page.locator('#tester-mode-weapon-1, #tester-mode-weapon-5').count()}, blocker ${(await page.locator('#tester-blocker').count()) > 0 ? await page.textContent('#tester-blocker') : 'none'}`);

  // Round 1: defaults. No button held, the reticle off in open space beside the hostile: the turret fires by itself.
  await page.click('#tester-start');
  await page.waitForSelector('#tester-bar:not([hidden])', { timeout: 10_000 });
  await wait(600);
  let p = await tester(page);
  log.push(`round 1: fire modes ${JSON.stringify(p.fireModes)}, guns ${JSON.stringify(p.guns)}, foe ${p.foes?.[0]?.def} at ${Math.round((p.foes?.[0]?.x ?? 0) - p.ship!.x)},${Math.round((p.foes?.[0]?.y ?? 0) - p.ship!.y)} from the ship, heading ${p.ship!.heading.toFixed(2)}`);
  let mark = { ...(p.shots ?? {}) };
  let sum = foeSum(p);
  await holdOn(page, 2500, 'open');
  p = await tester(page);
  const idle1 = shotsBySlot(p, mark);
  log.push(`round 1, no button, reticle in open space: shots by slot ${JSON.stringify(idle1)}, foe shield+hull ${sum} -> ${foeSum(p)}, aim ${JSON.stringify(await aim(page))}`);
  await page.screenshot({ path: join(OUT, 'pc-turret-auto-no-button.png') });
  // The skirmisher swings round to port as it attacks. Left click on it: the left (port) gun joins the turret. Right
  // click: the right (starboard) gun cannot bear on a hostile to port, so it holds (its reticle arm shows it).
  mark = { ...(p.shots ?? {}) };
  sum = foeSum(p);
  log.push(`hostile bearing before the clicks: ${bearing(p)} deg`);
  await holdOn(page, 1000, { x: 0, y: 0 }, 'left');
  p = await tester(page);
  const left1 = shotsBySlot(p, mark);
  log.push(`round 1, left button on the hostile (bearing ${bearing(p)} deg): shots by slot ${JSON.stringify(left1)}, foe shield+hull ${sum} -> ${foeSum(p)}`);
  mark = { ...(p.shots ?? {}) };
  await holdOn(page, 1500, { x: 0, y: 0 }, 'right');
  p = await tester(page);
  const right1 = shotsBySlot(p, mark);
  log.push(`round 1, right button on the hostile (bearing ${bearing(p)} deg): shots by slot ${JSON.stringify(right1)}`);
  log.push(`readout: ${JSON.stringify(p.log)}`);

  // Round 2: flip the modes in the setup (turret Manual, left gun Auto) and fly again with no button.
  await page.click('#tester-setup');
  await page.waitForSelector('#tester-start', { timeout: 10_000 });
  await page.click('#tester-mode-weapon-4');
  await page.click('#tester-mode-weapon-2');
  log.push(`setup flipped: ${await modes()}; aim still "${(await aimButton.textContent())?.trim()}"`);
  await page.locator('[data-slot="weapon-4"]').scrollIntoViewIfNeeded();
  await wait(150);
  await page.screenshot({ path: join(OUT, 'pc-setup-flipped.png') });
  await page.click('#tester-start');
  await page.waitForSelector('#tester-bar:not([hidden])', { timeout: 10_000 });
  await wait(600);
  p = await tester(page);
  log.push(`round 2: fire modes ${JSON.stringify(p.fireModes)}, target ${p.target}, shots so far ${JSON.stringify(p.shots)}`);
  mark = { ...(p.shots ?? {}) };
  await holdOn(page, 3000, 'open');
  p = await tester(page);
  const idle2 = shotsBySlot(p, mark);
  log.push(`round 2, no button (hostile bearing ${bearing(p)} deg, ${distance(p)} away, target ${p.target}, heat ${p.heat}, aim ${JSON.stringify(await aim(page))}): shots by slot ${JSON.stringify(idle2)}`);
  await page.click('#tester-exit');
  await page.waitForSelector('#title-continue', { timeout: 10_000 });

  // The real game: docked at Dock Nine, the Workshop's fire mode switch on the nose gun.
  await page.click('#title-continue');
  await page.waitForSelector('#tab-workshop', { timeout: 20_000 });
  await page.click('#tab-workshop');
  await page.click('#panel [data-socket="weapon-1"]');
  await page.waitForSelector('[data-fire-mode="weapon-1"]', { timeout: 5_000 });
  const state = (): Promise<{ fireModes: Record<string, string> }> => page.evaluate(() => (window as unknown as { beltbornState: () => { fireModes: Record<string, string> } }).beltbornState());
  const pressed = async (): Promise<string> => `auto ${await page.getAttribute('#fire-mode-weapon-1-auto', 'aria-pressed')}, manual ${await page.getAttribute('#fire-mode-weapon-1-manual', 'aria-pressed')}`;
  log.push(`workshop before: ${await pressed()}, line "${await page.textContent('[data-fire-mode="weapon-1"] .fire-mode-line')}", state fireModes ${JSON.stringify((await state()).fireModes)}`);
  await page.click('#fire-mode-weapon-1-auto');
  await wait(1500);
  log.push(`workshop after Auto: ${await pressed()}, line "${await page.textContent('[data-fire-mode="weapon-1"] .fire-mode-line')}", state fireModes ${JSON.stringify((await state()).fireModes)}`);
  await page.screenshot({ path: join(OUT, 'pc-workshop-fire-mode.png') });

  // The title's Settings > Controls: the Aim row's two values fit their switch.
  const title = await context.newPage();
  await title.goto(`${BASE}?e2e=1&intro=1`);
  await title.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  await title.waitForSelector('#title-press:not([hidden])', { timeout: 30_000 });
  await title.click('#title-press');
  await title.click('#title-settings');
  await title.waitForSelector('#title-aim-mode', { timeout: 10_000 });
  const aimRow = async (): Promise<string> => {
    const fit = await title.evaluate(() => {
      const b = document.querySelector('#title-aim-mode')!;
      const row = b.closest('.set-row')!.getBoundingClientRect();
      const r = b.getBoundingClientRect();
      return { inside: r.right <= row.right + 0.5 && r.left >= row.left - 0.5, wraps: b.scrollWidth > b.clientWidth + 1, note: document.querySelector('#title-aim-mode')!.closest('.set-row')!.nextElementSibling?.textContent ?? '' };
    });
    return `"${(await title.textContent('#title-aim-mode'))?.trim()}" inside its row ${fit.inside}, clipped ${fit.wraps}, note "${fit.note}"`;
  };
  log.push(`settings, Aim: ${await aimRow()}`);
  await title.click('#title-aim-mode');
  log.push(`settings, Aim flipped: ${await aimRow()}`);
  await title.click('#title-aim-mode');
  log.push(`settings, Aim back: ${await aimRow()}`);
  await browser.close();

  const pass = (idle1['weapon-4'] ?? 0) > 0 && idle1['weapon-2'] === undefined && idle1['weapon-3'] === undefined && (left1['weapon-2'] ?? 0) > 0 && left1['weapon-3'] === undefined && right1['weapon-2'] === undefined && idle2['weapon-4'] === undefined && idle2['weapon-3'] === undefined && (idle2['weapon-2'] ?? 0) > 0;
  log.push(`expected pattern (turret alone with no button; the left gun only on its click; flipped: the left gun alone, the turret silent): ${pass ? 'yes' : 'NO'}`);
  log.push(`page errors: ${errors.length === 0 ? 'none' : errors.join(' | ')}`);
  writeFileSync(join(OUT, 'playtest-log.txt'), `${log.join('\n')}\n`);
  console.log(log.join('\n'));
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
