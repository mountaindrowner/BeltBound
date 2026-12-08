/**
 * node tools/qa/m7-combat-tester-capture.ts   (with the dev server running: `npm run dev`, or QA_BASE=<url>)
 *
 * Combat tester play-test (owner, 2026-12-08) in headless Chromium. A real save is put on the page's IndexedDB first,
 * and the saves and the settings store are read before and after. The script goes title, Combat tester, picks a
 * Helix Wasp (not a starter) with a railgun and a precision pulse laser in place of the Standard guns, two Helix patrol
 * corvettes (not the default enemy), Manual aim and "Can't die"; fights with the mouse as the reticle and X (all guns),
 * then Respawn enemies, Reset fight, Back to setup, Start again, Exit to title; then checks the save and settings are
 * byte-identical and the title still offers Continue. A phone-sized pass shows the setup sheet on a touch screen.
 * Reads the game through the ?e2e=1 probes only. Stills and the log go to docs/testing/evidence/m7-combat-tester/.
 * Browser emulation is not device verification (masterplan §16.1).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m7-combat-tester');
const BASE = process.env['QA_BASE'] ?? 'http://127.0.0.1:5173/';
const content = bundledContent();
mkdirSync(OUT, { recursive: true });

/** A real save: a new game past the tutorial, 900 credits, at Dock Nine. */
function realSave(): string {
  const r = applyCommand(content, createNewGame(content), { type: 'SkipTutorial', id: 'qa.tester.0' });
  if (!r.ok) throw new Error(r.detail);
  return encodeSave({ ...r.value.state, wallClockMs: Date.UTC(2026, 11, 8) }, 3, Date.UTC(2026, 11, 8), content);
}

interface Snapshot {
  readonly saves: Record<string, string | null>;
  readonly settings: Record<string, string>;
}

const snapshot = (page: Page): Promise<Snapshot> =>
  page.evaluate(
    () =>
      new Promise<Snapshot>((done, fail) => {
        const settings: Record<string, string> = {};
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i)!;
          settings[k] = localStorage.getItem(k)!;
        }
        const req = indexedDB.open('beltborn', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('saves');
        req.onsuccess = () => {
          const tx = req.result.transaction('saves', 'readonly');
          const store = tx.objectStore('saves');
          const a = store.get('save.slot-a');
          const b = store.get('save.slot-b');
          tx.oncomplete = () => {
            req.result.close();
            done({ saves: { 'save.slot-a': (a.result as string | undefined) ?? null, 'save.slot-b': (b.result as string | undefined) ?? null }, settings });
          };
          tx.onerror = () => fail(tx.error);
        };
        req.onerror = () => fail(req.error);
      }),
  );

interface TesterProbe {
  open: boolean;
  lost?: boolean;
  posts?: number;
  tick?: number;
  hullId?: string;
  fit?: Record<string, string>;
  ship?: { x: number; y: number; heading: number };
  combat?: { hull: number; shield: number };
  foes?: { id: string; def: string; x: number; y: number; hull: number; shield: number }[];
  rocks?: number;
  log?: string[];
}
const tester = (page: Page): Promise<TesterProbe> => page.evaluate(() => (window as unknown as { beltbornTester: () => TesterProbe }).beltbornTester());
const toScreen = (page: Page, x: number, y: number): Promise<{ x: number; y: number }> => page.evaluate(([a, b]) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(a!, b!), [x, y]);
const aim = (page: Page): Promise<unknown> => page.evaluate(() => (window as unknown as { beltbornAim: () => unknown }).beltbornAim());
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const foeSum = (p: TesterProbe): number => (p.foes ?? []).reduce((n, f) => n + f.hull + f.shield, 0);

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

async function toTesterSheet(page: Page): Promise<void> {
  await page.goto(`${BASE}?e2e=1&intro=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  await page.waitForSelector('#title-press:not([hidden])', { timeout: 30_000 });
  await page.click('#title-press');
  await page.waitForSelector('#title-tester', { timeout: 10_000 });
  await page.click('#title-tester');
  await page.waitForSelector('#tester-start', { timeout: 10_000 });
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
  await toTesterSheet(page);
  const before = await snapshot(page);
  log.push(`before: slot-a ${before.saves['save.slot-a']?.length ?? 0} bytes, slot-b ${before.saves['save.slot-b'] === null ? 'empty' : `${before.saves['save.slot-b']!.length} bytes`}, settings keys [${Object.keys(before.settings).sort().join(', ')}], aim setting ${before.settings['beltborn.settings.aim-mode'] ?? '(unset: Auto)'}`);
  log.push(`title menu: Continue shown ${await page.locator('#title-continue').count()}, Combat tester shown ${await page.locator('#title-tester').count()}`);
  log.push(`setup defaults: hull ${await page.inputValue('#tester-hull')}, gun 1 ${await page.inputValue('#tester-slot-weapon-1')}, enemy ${await page.inputValue('#tester-foe-0')}, power ${await page.textContent('#tester-power')}`);
  const hulls = await page.locator('#tester-hull option').count();
  const guns = await page.locator('#tester-foe-0 option').count();
  log.push(`setup lists: ${hulls} ships, ${guns} enemy kinds`);

  // A non-starter hull and non-default guns; two of a different enemy; Manual aim, Can't die.
  await page.selectOption('#tester-hull', 'hull.helix.wasp');
  await page.selectOption('#tester-slot-weapon-1', 'module.weapon.railgun-mk1');
  await page.selectOption('#tester-slot-weapon-3', 'module.weapon.pulse-laser-mk1.precision');
  const gunOptions = await page.locator('#tester-slot-weapon-1 option').count();
  await page.selectOption('#tester-foe-0', 'enemy.helix.patrol-corvette');
  await page.click('#tester-more-0');
  const aimButton = page.locator('#tester-aim');
  if ((await aimButton.count()) > 0) await aimButton.click();
  await page.click('#tester-keep-hull');
  log.push(`setup picked: hull ${await page.inputValue('#tester-hull')}, gun 1 ${await page.inputValue('#tester-slot-weapon-1')} (${gunOptions - 1} guns offered for it), gun 3 ${await page.inputValue('#tester-slot-weapon-3')}, enemy ${await page.inputValue('#tester-foe-0')} x${await page.textContent('#tester-count-0')}, aim ${(await aimButton.count()) > 0 ? await aimButton.getAttribute('aria-checked') : 'no mouse'}, can't die ${await page.getAttribute('#tester-keep-hull', 'aria-checked')}, power ${await page.textContent('#tester-power')}, blocker ${(await page.locator('#tester-blocker').count()) > 0 ? await page.textContent('#tester-blocker') : 'none'}`);
  await page.evaluate(() => document.querySelector('.tester-setup')!.scrollTo(0, 0));
  await wait(150);
  await page.screenshot({ path: join(OUT, 'pc-setup.png') });
  await page.evaluate(() => document.querySelector('.tester-setup')!.scrollTo(0, 99999));
  await wait(150);
  await page.screenshot({ path: join(OUT, 'pc-setup-options.png') });

  await page.click('#tester-start');
  await page.waitForFunction(() => (window as unknown as { beltbornTester: () => { open: boolean } }).beltbornTester().open, null, { timeout: 10_000 });
  await page.waitForSelector('#tester-bar:not([hidden])', { timeout: 10_000 });
  await wait(1500);
  let p = await tester(page);
  log.push(`fight: hull ${p.hullId}, fit ${JSON.stringify(p.fit)}, tick ${p.tick}, foes ${p.foes!.map((f) => f.def).join(', ')}, rocks ${p.rocks}, ship hull ${p.combat!.hull} shield ${p.combat!.shield}`);

  // Manual aim: the reticle follows the nearest corvette while X (all guns) is held.
  const sum0 = foeSum(p);
  for (let k = 0; k < 8; k++) {
    p = await tester(page);
    const f = [...p.foes!].sort((a, b) => Math.hypot(a.x - p.ship!.x, a.y - p.ship!.y) - Math.hypot(b.x - p.ship!.x, b.y - p.ship!.y))[0];
    if (!f) break;
    const at = await toScreen(page, f.x, f.y);
    await page.mouse.move(at.x, at.y, { steps: 3 });
    if (k === 0) await page.keyboard.down('KeyX');
    await wait(400);
    if (k === 3) log.push(`X held, reticle on ${f.id}: aim ${JSON.stringify(await aim(page))}`);
    if (k === 4) await page.screenshot({ path: join(OUT, 'pc-fight-manual-aim.png') });
  }
  await page.keyboard.up('KeyX');
  p = await tester(page);
  log.push(`after 3.2 s of all guns: foes' shield+hull ${sum0} -> ${foeSum(p)}, ship hull ${p.combat!.hull}, heat ${(p as { heat?: number }).heat}, foes left ${p.foes!.length}`);
  log.push(`readout: ${JSON.stringify(p.log)}`);
  const shown = await page.locator('#tester-log li').allTextContents();
  log.push(`readout on screen: ${JSON.stringify(shown)}`);

  // Respawn enemies: fresh hostiles posted ahead of where the ship is.
  const ids0 = p.foes!.map((f) => f.id);
  await page.click('#tester-respawn');
  await wait(300);
  p = await tester(page);
  log.push(`respawn: posts ${p.posts}, foes ${ids0.join(',')} -> ${p.foes!.map((f) => `${f.id}@${Math.round(f.x - p.ship!.x)},${Math.round(f.y - p.ship!.y)} hull ${f.hull}`).join(' ')}`);

  // Reset fight: a fresh round of the same setup.
  const tickBefore = p.tick!;
  await page.click('#tester-reset');
  await wait(400);
  p = await tester(page);
  log.push(`reset: tick ${tickBefore} -> ${p.tick}, posts ${p.posts}, ship hull ${p.combat!.hull}, foes ${p.foes!.length}`);

  // Back to setup keeps the picks; start again; then exit to the title.
  await page.click('#tester-setup');
  await page.waitForSelector('#tester-start', { timeout: 10_000 });
  log.push(`back to setup: hull ${await page.inputValue('#tester-hull')}, gun 1 ${await page.inputValue('#tester-slot-weapon-1')}, tester open ${(await tester(page)).open}`);
  await page.click('#tester-start');
  await page.waitForSelector('#tester-bar:not([hidden])', { timeout: 10_000 });
  await wait(800);
  log.push(`started again: tester open ${(await tester(page)).open}`);
  await page.click('#tester-exit');
  await page.waitForSelector('#title-tester', { timeout: 10_000 });
  await wait(500);
  log.push(`exit: tester open ${(await tester(page)).open}, Continue shown ${await page.locator('#title-continue').count()} (${(await page.locator('#title-continue .title-sub').first().textContent()) ?? ''})`);
  const after = await snapshot(page);
  const same = JSON.stringify(before) === JSON.stringify(after);
  log.push(`after: saves and settings byte-identical: ${same}${same ? '' : ` (before ${JSON.stringify(before).length} chars, after ${JSON.stringify(after).length})`}; aim setting ${after.settings['beltborn.settings.aim-mode'] ?? '(unset: Auto)'}`);
  await page.close();

  // Phone size: the setup sheet on a touch screen (landscape, as the game is played).
  const phone = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await seed(phone, realSave());
  const pp = await phone.newPage();
  pp.on('pageerror', (e) => errors.push(`phone: ${e.message}`));
  await pp.goto(`${BASE}?e2e=1&intro=1`);
  await pp.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  await pp.waitForSelector('#title-press:not([hidden])', { timeout: 30_000 });
  await pp.tap('#title-press');
  await pp.waitForSelector('#title-tester', { timeout: 10_000 });
  await pp.tap('#title-tester');
  await pp.waitForSelector('#tester-start', { timeout: 10_000 });
  await pp.selectOption('#tester-hull', 'hull.ragline.shade');
  log.push(`phone: aim toggle shown ${await pp.locator('#tester-aim').count()} (no mouse), sheet scrolls ${await pp.evaluate(() => { const s = document.querySelector('.tester-setup')!; return s.scrollHeight > s.clientHeight; })}, page scrolls sideways ${await pp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)}`);
  await pp.screenshot({ path: join(OUT, 'phone-setup.png') });
  await pp.tap('#tester-start');
  await pp.waitForSelector('#tester-bar:not([hidden])', { timeout: 10_000 });
  await wait(2500);
  await pp.screenshot({ path: join(OUT, 'phone-fight.png') });
  const pt = await tester(pp);
  log.push(`phone fight: hull ${pt.hullId}, foes ${pt.foes?.length}, readout ${JSON.stringify(pt.log)}`);
  await phone.close();
  await browser.close();

  log.push(`page errors: ${errors.length === 0 ? 'none' : errors.join(' | ')}`);
  writeFileSync(join(OUT, 'playtest-log.txt'), `${log.join('\n')}\n`);
  console.log(log.join('\n'));
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
