/**
 * node tools/qa/station-menus-capture.ts [view ...]   (requires a prior `npm run build`, or QA_BASE for a dev server)
 *
 * M6-UI-STATION evidence, focused (not `npm run qa:capture`): the docked Workshop and Hangar driven by taps, as a player
 * does, at Dock Nine in a Jackal with a Kestrel parked beside it. For each view it opens the Workshop, a gun's tray, looks
 * at a part, buys and fits it (one picture with the part in the air, one as it lands), presses a refused button, undoes
 * nothing it should not, then the Hangar: your ships, the yard's, buying one and flying it. It measures, and fails on:
 * the six key stats and the Buy & fit button wholly on screen, targets at least 44 px, nothing wider than its page, and
 * the state after each tap (credits, fit, ship flown). Pictures and `capture-log.txt` go to
 * docs/testing/evidence/m6-ui-station/. The save goes into the game's IndexedDB; everything else is a tap.
 * Browser emulation is not device verification (masterplan §16.1). QA_PORT picks the preview port (4193).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { enterSector } from '../../src/domain/world.ts';
import type { GameState } from '../../src/domain/state.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(ROOT, process.env['QA_OUT'] ?? 'docs/testing/evidence/m6-ui-station');
const PORT = Number(process.env['QA_PORT'] ?? 4193);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const DEV = process.env['QA_BASE'];
const BASE = DEV ?? `http://127.0.0.1:${PORT}/`;
if (DEV === undefined && !existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

interface View {
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly dpr: number;
  readonly touch: boolean;
  readonly settings?: Readonly<Record<string, string>>;
}
const VIEWS: readonly View[] = [
  { name: 'phone', width: 844, height: 390, dpr: 2, touch: true },
  { name: 'pc', width: 1280, height: 720, dpr: 1, touch: false },
  { name: 'small', width: 667, height: 375, dpr: 2, touch: true },
  { name: 'largest', width: 844, height: 390, dpr: 2, touch: true, settings: { 'beltborn.settings.text-size': 'largest' } },
  { name: 'mirrored', width: 844, height: 390, dpr: 2, touch: true, settings: { 'beltborn.settings.mirror-controls': '1' } },
  { name: 'desktop', width: 1920, height: 1080, dpr: 1, touch: false },
];

const content = bundledContent();
let cmdId = 0;
type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;
function must(s: GameState, body: Body): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.station.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${body.type}: ${r.code} ${r.detail}`);
  return r.value.state;
}

/** Docked at Dock Nine in a Jackal with its guns on, the Kestrel parked, and enough for one gun and one small ship. */
function dockedInJackal(credits: number): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  const dock = content.sectors.get(s.sectorId)!.stations[0]!;
  s = { ...s, credits: 60_000, ship: { ...s.ship, x: dock.x, y: dock.y + dock.dockRadius - 20, vx: 0, vy: 0 } };
  s = must(must(s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
  s = must(s, { type: 'BuyHull', hull: 'hull.ragline.jackal' });
  s = must(s, { type: 'SwitchShip', ship: s.hangar[0]!.id });
  for (const [slot, module] of [['weapon-1', 'module.weapon.autocannon-mk1'], ['mining-1', 'module.mining.laser-mk2'], ['utility-1', 'module.utility.cargo-rack']] as const) {
    s = must(s, { type: 'BuyModule', module });
    const instance = Object.keys(s.modules).filter((i) => s.modules[i] === module && !Object.values(s.fit).includes(i) && !s.hangar.some((h) => Object.values(h.fit).includes(i)))[0]!;
    s = must(s, { type: 'Install', slot, instance, expectedFitVersion: s.fitVersion });
  }
  return { ...s, credits, hostileLog: ['enemy.scavenger.gnat'], tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
}

/** Docked at the first station of a sector, with these flags set (who is about), this in the hold and this much money. */
function dockedIn(sector: string, o: { readonly credits: number; readonly cargo?: Readonly<Record<string, number>>; readonly flags?: GameState['flags']; readonly standing?: Readonly<Record<string, number>> }): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  // Prices remembered from two other ports, so the counter has something to compare with.
  const seen = [...content.sectors.values()].flatMap((x) => x.stations).filter((x) => ['station.drift.freeport', 'station.pale.procession-watch'].includes(x.id));
  s = { ...s, marketMemory: Object.fromEntries(seen.map((x) => [x.id, { tick: 0, stock: s.markets[x.id]!.stock }])), flags: { ...s.flags, ...o.flags }, reputation: { ...s.reputation, ...o.standing } };
  const def = content.sectors.get(sector)!;
  const dock = def.stations[0]!;
  if (s.sectorId !== sector) s = enterSector(content, s, sector, dock.x, dock.y + dock.dockRadius - 20, 0, []);
  s = { ...s, ship: { ...s.ship, x: dock.x, y: dock.y + dock.dockRadius - 20, vx: 0, vy: 0 } };
  s = must(must(s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
  return { ...s, credits: o.credits, cargo: { ...o.cargo }, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
}

/** Everyone who ever comes to a sector, all there at once: the People page at its fullest. */
const everyone = (sector: string): GameState['flags'] => Object.fromEntries(content.sectors.get(sector)!.contacts.flatMap((c) => (c.appearsWith === null ? [] : [[c.appearsWith, true as const]])));

const log: string[] = [];
const problems: string[] = [];

async function open(context: BrowserContext, view: View, save: string, errors: string[]): Promise<Page> {
  if (view.settings) await context.addInitScript((all: Record<string, string>) => { for (const [k, v] of Object.entries(all)) localStorage.setItem(k, v); }, { ...view.settings });
  const first = await context.newPage();
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 40_000 });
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
    save,
  );
  await first.close();
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(`${BASE}?e2e=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 40_000 });
  await page.waitForSelector('#btn-undock');
  // The monitor's boot is over.
  await page.waitForTimeout(900);
  return page;
}

const stateOf = (page: Page): Promise<GameState> => page.evaluate(() => (window as unknown as { beltbornState: () => unknown }).beltbornState()) as Promise<GameState>;

/** What must hold on every still: key things wholly on screen, targets big enough, nothing sticking out of the page. */
async function measure(page: Page, view: View, step: string, need: readonly string[]): Promise<void> {
  const bad = await page.evaluate((selectors) => {
    const out: string[] = [];
    const vis = (n: Element): DOMRect | null => {
      const r = n.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(n).visibility !== 'hidden' ? r : null;
    };
    const body = document.querySelector('#panel .fr-body')!.getBoundingClientRect();
    for (const s of selectors) {
      const found = Array.from(document.querySelectorAll(s));
      if (found.length === 0) out.push(`${s} is missing`);
      for (const n of found) {
        const r = vis(n);
        if (r === null) out.push(`${s} is hidden`);
        else if (r.left < body.left - 1 || r.right > body.right + 1 || r.top < body.top - 1 || r.bottom > body.bottom + 1) out.push(`${s} is cut off (${Math.round(r.left - body.left)},${Math.round(r.top - body.top)} to ${Math.round(r.right - body.left)},${Math.round(r.bottom - body.top)} in ${Math.round(body.width)}x${Math.round(body.height)})`);
        else {
          const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          if (top !== null && !n.contains(top) && !top.contains(n) && !top.closest('.bay-say, .fit-stamp')) out.push(`${s} is covered by .${top.className}`);
        }
      }
    }
    for (const n of Array.from(document.querySelectorAll('#panel button'))) {
      const r = vis(n);
      if (r !== null && (r.width < 43.5 || r.height < 43.5)) out.push(`button "${(n.textContent || n.getAttribute('aria-label') || '').trim().slice(0, 20)}" is ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    for (const n of Array.from(document.querySelectorAll('.ws-go, .ws-alt, .st p, .hg-role, .hg-tile b, .hg-vs b, .ws-part b, .fr-bottom-item .lbl, .hg-tag b, .ws-name b, .mk-crate em, .mk-n, .mk-shelf > header b, .mk-shelf > header small, .slip h3, .slip-go, .slip-back, .slip-pay b, .pp-card h3, .pp-words > button'))) {
      if (vis(n) !== null && n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).display !== 'inline') out.push(`text does not fit: "${(n.textContent ?? '').slice(0, 30)}" ${n.scrollWidth}>${n.clientWidth}`);
    }
    if (document.documentElement.scrollWidth > innerWidth) out.push('the page scrolls sideways');
    return [...new Set(out)];
  }, need);
  for (const b of bad) problems.push(`${view.name} ${step}: ${b}`);
  log.push(`${view.name} ${step}: ${bad.length === 0 ? 'ok' : `${bad.length} problem(s)`}`);
}

const expect = (view: View, step: string, ok: boolean, what: string): void => {
  if (!ok) problems.push(`${view.name} ${step}: ${what}`);
};

type Tools = { readonly page: Page; readonly tap: (sel: string, force?: boolean) => Promise<void>; readonly shot: (name: string) => Promise<void> };

/** One save, opened docked, and what to do with it. Anything thrown is a problem with its own picture. */
async function visit(browser: Browser, view: View, name: string, start: GameState, act: (t: Tools) => Promise<void>): Promise<void> {
  const errors: string[] = [];
  const context = await browser.newContext({ viewport: { width: view.width, height: view.height }, deviceScaleFactor: view.dpr, hasTouch: view.touch, isMobile: view.touch });
  const page = await open(context, view, encodeSave(start, 1000, Date.now(), content), errors);
  const tap = async (sel: string, force = false): Promise<void> => {
    const at = page.locator(sel).first();
    if (view.touch) await at.tap({ force });
    else await at.click({ force });
  };
  const shot = async (n: string): Promise<void> => {
    await page.screenshot({ path: join(OUT, `${view.name}-${n}.png`) });
  };
  try {
    await act({ page, tap, shot });
  } catch (e) {
    problems.push(`${view.name} ${name}: ${e instanceof Error ? e.message.split('\n').slice(0, 3).join(' ') : String(e)}`);
    await shot(`error-${name}`).catch(() => undefined);
  }
  for (const e of errors) problems.push(`${view.name} ${name}: console: ${e}`);
  await context.close();
}

/** Market, Jobs and People: the counter worked by taps and by the slider, a slip taken and handed in, a talk at the berth. */
async function runCounter(browser: Browser, view: View): Promise<void> {
  const nine = 'sector.anchor.dock-nine';
  const start = dockedIn(nine, { credits: 900, cargo: { 'resource.ferrite-ore': 23, 'resource.silicate': 8, 'resource.copper-ore': 5, 'resource.relic-core': 1 }, flags: { ...everyone(nine), 'dialogue.done.dialogue.brrk.first-contact': true } });
  const market = visit(browser, view, 'market', start, async ({ page, tap, shot }) => {
    const COUNTER = ['.mk-go', '.mk-range', '.mk-top', '#btn-sell-all', '[data-step="less"]'];
    await measure(page, view, 'market', COUNTER);
    await shot('20-market');
    // The slider, by the keyboard and by a drag; then one less, one more.
    const units = async (): Promise<number> => Number(await page.locator('.mk-go').getAttribute('data-units'));
    const box = (await page.locator('.mk-range').boundingBox())!;
    await page.mouse.move(box.x + box.width - 14, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height / 2, { steps: 6 });
    await page.mouse.up();
    const half = await units();
    expect(view, 'slider', half > 8 && half < 16, `a drag to the middle of 23 should be about 12, is ${half}`);
    await tap('[data-step="more"]');
    await tap('[data-step="more"]');
    await tap('[data-step="less"]');
    expect(view, 'slider', (await units()) === half + 1, `two more and one less should be ${half + 1}, is ${await units()}`);
    const said = (await page.locator('.mk-go small').textContent())!;
    const before = await stateOf(page);
    await tap('.mk-go');
    await page.waitForTimeout(60);
    await shot('21-stamp-falling');
    await page.waitForTimeout(500);
    const after = await stateOf(page);
    expect(view, 'sell', `+${(after.credits - before.credits).toLocaleString('en-US')} Cr` === said, `the button said ${said}, the sale paid ${after.credits - before.credits}`);
    expect(view, 'sell', (after.cargo['resource.ferrite-ore'] ?? 0) === 23 - half - 1, 'the ore should have left the hold');
    await measure(page, view, 'sold some', COUNTER);
    await shot('22-sold-some');
    await tap('[data-hold="resource.relic-core"]');
    await measure(page, view, 'one of a thing', ['.mk-go']);
    await shot('23-protected');
    // Buying: a crate from the station's side, filled, then the best run.
    await tap('[data-goods="resource.fuel-cell"]');
    await measure(page, view, 'buying', ['.mk-go', '.mk-top', '.mk-counter .facts, .mk-line']);
    await shot('24-buying');
    const poor = await stateOf(page);
    await tap('.mk-go');
    await page.waitForTimeout(200);
    const richer = await stateOf(page);
    expect(view, 'buy', (richer.cargo['resource.fuel-cell'] ?? 0) - (poor.cargo['resource.fuel-cell'] ?? 0) === 5, 'five fuel cells should be aboard');
    await shot('25-bought');
    await tap('#btn-sell-all');
    await page.waitForTimeout(500);
    await measure(page, view, 'sold all', ['.mk-go']);
    await shot('28-sold-all');

    // Jobs, at the same dock.
    await tap('#tab-contracts');
    await page.waitForTimeout(200);
    await measure(page, view, 'jobs', ['.jb-sign']);
    await shot('30-jobs');
    const offers = await page.locator('[data-offer-contract]').evaluateAll((all) => all.map((n) => n.getAttribute('data-offer-contract')));
    const places = async (): Promise<(string | null)[]> => page.locator('.slip[data-row]').evaluateAll((all) => all.map((n) => n.getAttribute('data-row')));
    const hung = await places();
    await tap(`button[data-accept="${offers[1]}"]`);
    await page.waitForTimeout(60);
    await shot('31-taking');
    await page.waitForTimeout(500);
    expect(view, 'take', (await stateOf(page)).contracts.accepted.length === 1, 'one job should be taken');
    expect(view, 'take', JSON.stringify(await places()) === JSON.stringify(hung), 'the slips should hang where they did');
    await page.locator(`[data-abandon="${offers[1]}"]`).scrollIntoViewIfNeeded();
    await measure(page, view, 'taken', [`[data-abandon="${offers[1]}"]`]);
    await shot('32-taken');
    await tap(`[data-decline="${offers[0]}"]`);
    await page.waitForTimeout(300);
    await shot('33-turned-down');
    await tap(`[data-abandon="${offers[1]}"]`);
    await shot('34-hand-back');
    await tap(`[data-abandon="${offers[1]}"]`);
    await page.waitForTimeout(200);
    expect(view, 'hand back', (await stateOf(page)).contracts.accepted.length === 0, 'the job should be handed back');

    // People: talk at the berth, and come back to the same page.
    await tap('#tab-people');
    await page.waitForTimeout(200);
    await measure(page, view, 'people, a crowd', ['.pp']);
    await shot('40-people-crowd');
    const who = (await page.locator('[data-talk]').first().getAttribute('data-talk'))!;
    await tap(`[data-talk="${who}"]`);
    await page.waitForTimeout(700);
    const talking = await stateOf(page);
    expect(view, 'talk', talking.dialogue !== null && talking.dockedAt !== null, `${who} should be talking, still docked`);
    await shot('41-talking');
    for (let i = 0; i < 40 && (await stateOf(page)).dialogue !== null; i++) {
      await tap((await page.locator('.dlg-continue').count()) > 0 ? '.dlg-continue' : '.choices button:not([disabled])', true);
      await page.waitForTimeout(80);
    }
    await page.waitForTimeout(300);
    expect(view, 'talk', (await page.locator('.pp').count()) === 1, 'the talk should end back on the People page');
    await shot('42-back');
  });
  // The first dock: two people, as a new player meets it, with a job ready to hand in.
  let first = dockedIn(nine, { credits: 900, cargo: {} });
  const job = first.contracts.boards['station.anchor.dock-nine']!.offers.find((c) => c.terms.kind === 'deliver')!;
  first = must(first, { type: 'AcceptContract', contract: job.id });
  if (job.terms.kind === 'deliver') first = { ...first, cargo: { [job.terms.resource]: job.terms.units } };
  await Promise.all([market, visit(browser, view, 'first', first, async ({ page, tap, shot }) => {
    await tap('#tab-people');
    await page.waitForTimeout(200);
    await measure(page, view, 'people', ['.pp-card', '[data-talk]']);
    await shot('43-people-first');
    await tap('#tab-contracts');
    await page.waitForTimeout(200);
    await measure(page, view, 'job ready', ['[data-complete]']);
    await shot('35-ready');
    const before = (await stateOf(page)).credits;
    await tap('[data-complete]');
    await page.waitForTimeout(200);
    expect(view, 'hand in', (await stateOf(page)).credits > before, 'handing in should pay');
    await shot('36-handed-in');
  })]);
  const free = [...content.sectors.values()].find((x) => x.stations.some((st) => st.id === 'station.drift.freeport'))!;
  const ring = 'sector.red-meridian.siege-line';
  const run = visit(browser, view, 'run', dockedIn(free.id, { credits: 1500 }), async ({ page, tap, shot }) => {
    // The best run you know: one tap puts it on the counter, as many as you can take. Again, with no money left: refused.
    await tap('#btn-best-run');
    await page.waitForTimeout(150);
    await measure(page, view, 'best run', ['.mk-go', '.mk-crate.on']);
    await shot('26-best-run');
    const want = Number(await page.locator('.mk-go').getAttribute('data-units'));
    await tap('.mk-go');
    await page.waitForTimeout(300);
    const s = await stateOf(page);
    const got = Object.values(s.cargo).reduce((a, b) => a + b, 0);
    expect(view, 'best run', want > 5 && got === want, `the button said ${want}, ${got} came aboard`);
    await tap('.mk-go', true);
    await page.waitForTimeout(250);
    expect(view, 'refused trade', (await page.locator('.bay-say.bad').count()) === 1, 'a refused trade should say why');
    await measure(page, view, 'refused trade', ['.mk-go', '.mk-what']);
    await shot('27-refused-trade');
  });
  const crowd = visit(browser, view, 'ring', dockedIn(ring, { credits: 40, flags: everyone(ring) }), async ({ page, tap, shot }) => {
    await shot('29-empty-hold');
    await tap('#tab-people');
    await page.waitForTimeout(200);
    await measure(page, view, 'people, someone away', ['.pp']);
    await page.locator('[data-person-go]').scrollIntoViewIfNeeded();
    await shot('44-people-away');
  });
  const cinder = 'sector.cinder.foundry-exchange';
  await Promise.all([crowd, run]);
  const slips = visit(browser, view, 'cinder', dockedIn(cinder, { credits: 5000, cargo: { 'resource.copper-ore': 4 }, standing: { 'faction.klykk-mutual': -40 } }), async ({ page, tap, shot }) => {
    await tap('#tab-contracts');
    await page.waitForTimeout(200);
    await measure(page, view, 'jobs refused', ['#hail', '#btn-amends']);
    await shot('37-jobs-refused');
    await tap('#btn-amends');
    await page.waitForTimeout(200);
    await page.locator('#btn-phrasebook').scrollIntoViewIfNeeded();
    await measure(page, view, 'jobs, a phrasebook', ['#hail', '#btn-phrasebook']);
    await shot('38-phrasebook');
  });
  const ninth = [...content.sectors.values()].find((x) => x.stations.some((st) => st.sanctum))!;
  await Promise.all([slips, visit(browser, view, 'ninth', dockedIn(ninth.id, { credits: 5000 }), async ({ page, tap, shot }) => {
    await tap('#tab-keeper');
    await page.waitForTimeout(200);
    await measure(page, view, 'keeper', ['#btn-keeper-sigils']);
    await shot('45-keeper');
  })]);
}

async function run(browser: Browser, view: View): Promise<void> {
  const errors: string[] = [];
  const start = dockedInJackal(6600);
  const context = await browser.newContext({ viewport: { width: view.width, height: view.height }, deviceScaleFactor: view.dpr, hasTouch: view.touch, isMobile: view.touch });
  const page = await open(context, view, encodeSave(start, 1000, Date.now(), content), errors);
  const tap = async (sel: string, force = false): Promise<void> => {
    const at = page.locator(sel).first();
    if (view.touch) await at.tap({ force });
    else await at.click({ force });
  };
  const shot = async (name: string): Promise<void> => {
    await page.screenshot({ path: join(OUT, `${view.name}-${name}.png`) });
  };
  const STATS = ['hull', 'arcshell', 'damage', 'speed', 'cargo', 'power'].map((k) => `#ship-stats [data-stat="${k}"]`);
  try {
    await shot('00-market');
    await tap('#tab-workshop');
    await page.waitForTimeout(500);
    await measure(page, view, 'workshop', [...STATS, '#btn-sim']);
    await shot('01-workshop');

    // A gun on the ship itself, then its tray.
    await tap('#panel [data-mark="weapon-1"]');
    await page.waitForTimeout(400);
    await measure(page, view, 'gun tray', [...STATS, '.ws-tray', '[data-remove="weapon-1"]']);
    await shot('02-gun-tray');
    await tap('[data-offer="module.weapon.pulse-laser-mk1"]');
    await page.waitForTimeout(300);
    await measure(page, view, 'part chosen', [...STATS, 'button[data-module="module.weapon.pulse-laser-mk1"]']);
    await shot('03-part-chosen');
    const before = await stateOf(page);
    await tap('button[data-module="module.weapon.pulse-laser-mk1"]');
    await page.waitForTimeout(150);
    await shot('04-in-the-air');
    await page.waitForTimeout(700);
    await shot('05-fitted');
    const after = await stateOf(page);
    expect(view, 'fit', after.modules[after.fit['weapon-1']!] === 'module.weapon.pulse-laser-mk1', 'the pulse laser should be on weapon-1');
    expect(view, 'fit', after.credits < before.credits, 'it should have been paid for');
    await page.waitForTimeout(1300);
    await measure(page, view, 'after the fit', [...STATS, '#btn-undo-fit', '#btn-sim']);
    await tap('#btn-undo-fit');
    await page.waitForTimeout(300);
    const undone = await stateOf(page);
    expect(view, 'undo', undone.modules[undone.fit['weapon-1']!] === 'module.weapon.autocannon-mk1', 'undo should put the autocannon back');

    await tap('#panel [data-socket="utility-2"]');
    await page.waitForTimeout(300);
    await measure(page, view, 'bay tray', [...STATS, '.ws-tray']);
    await shot('07-inside-bay');
    if ((await page.locator('#panel [data-extra-spot]').count()) > 0) {
      await tap('#panel [data-extra-spot]');
      await page.waitForTimeout(250);
      await measure(page, view, 'extra spot', [...STATS, '[data-open-spot]']);
      await shot('08-extra-spot');
    }
    await tap('#btn-tray-close');
    await tap('#btn-sim');
    await page.waitForTimeout(300);
    await measure(page, view, 'practice fight', [...STATS, '#btn-sim-start']);
    await shot('09-sim');

    // The Hangar.
    await tap('#tab-hangar');
    await page.waitForTimeout(400);
    await measure(page, view, 'hangar', ['.hg-tile', '.hg-vs > div', '.hg-act button', '.hg-seg button']);
    await shot('10-hangar');
    await tap('.hg-car:not(.on)');
    await page.waitForTimeout(250);
    await measure(page, view, 'parked ship', ['.hg-tile', '.hg-vs > div', '[data-fly]']);
    await shot('11-parked');
    await tap('.hg-morebtn');
    await page.waitForTimeout(250);
    await shot('12-parked-more');
    await tap('[data-list="sale"]');
    await page.waitForTimeout(300);
    await measure(page, view, 'for sale', ['.hg-tile', '[data-buy-hull]', '.hg-filters']);
    await shot('13-for-sale');
    await tap('[data-row="hull:hull.vela.needle"]');
    await page.waitForTimeout(250);
    await measure(page, view, 'needle', ['.hg-tile', '.hg-vs > div', '[data-buy-hull]']);
    await shot('14-needle');
    // One it cannot afford.
    const far = await page.evaluate(() => Array.from(document.querySelectorAll('.hg-car')).filter((n) => n.querySelector('em.dear') !== null && n.querySelector('.ico') === null).at(-1)?.getAttribute('data-row') ?? null);
    if (far !== null) {
      await tap(`[data-row="${far}"]`);
      await page.waitForTimeout(200);
      await tap('[data-buy-hull]', true);
      await page.waitForTimeout(250);
      expect(view, 'hull refused', (await page.locator('.bay-say.bad').count()) === 1, 'a hull that costs too much should say so');
      await shot('15-hull-refused');
    }
    await tap('[data-row="hull:hull.vela.needle"]');
    const rich = await stateOf(page);
    await tap('[data-buy-hull="hull.vela.needle"]');
    await page.waitForTimeout(450);
    const bought = await stateOf(page);
    expect(view, 'buy', bought.hangar.length === rich.hangar.length + 1, 'the Needle should be in the hangar');
    await measure(page, view, 'bought', ['.hg-pip p', '[data-fly-new]', '[data-later]']);
    await shot('16-bought');
    await tap('[data-fly-new]');
    await page.waitForTimeout(400);
    const flying = await stateOf(page);
    expect(view, 'fly', flying.hullId === 'hull.vela.needle', `should be flying the Needle, is in ${flying.hullId}`);
    await shot('17-flying');
    await tap('[data-open-workshop]');
    await page.waitForTimeout(400);
    await measure(page, view, 'empty ship', [...STATS]);
    await shot('18-empty-needle');

    // Something it cannot take: red, pressable, and it says what is short.
    await tap('#panel [data-socket="weapon-1"]');
    await page.waitForTimeout(300);
    const dear = await page.evaluate(() => {
      const row = Array.from(document.querySelectorAll('.ws-part')).find((n) => n.querySelector('em.dear')) ?? Array.from(document.querySelectorAll('.ws-part')).at(-1);
      return row?.getAttribute('data-offer') ?? null;
    });
    if (dear !== null) {
      await tap(`[data-offer="${dear}"]`);
      await page.waitForTimeout(200);
      await tap(`button[data-module="${dear}"]`, true);
      await page.waitForTimeout(250);
      const said = await page.locator('.bay-say.bad').textContent().catch(() => null);
      expect(view, 'refused', said !== null, `pressing a refused ${dear} should say why`);
      log.push(`${view.name} refused: ${dear}: "${await page.locator(`button[data-module="${dear}"]`).textContent()}" / "${said}"`);
      await measure(page, view, 'refused', [...STATS, `button[data-module="${dear}"]`]);
      await shot('19-refused');
    }
  } catch (e) {
    problems.push(`${view.name}: ${e instanceof Error ? e.message.split('\n').slice(0, 3).join(' ') : String(e)}`);
    await shot('error').catch(() => undefined);
  }
  for (const e of errors) problems.push(`${view.name}: console: ${e}`);
  await context.close();
}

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

// "bays" is the Workshop and the Hangar, "counter" the Market, Jobs and People; neither named: both.
const args = process.argv.slice(2);
const sets = [...(args.includes('counter') ? [] : [run]), ...(args.includes('bays') ? [] : [runCounter])];
const wanted = args.filter((a) => a !== 'bays' && a !== 'counter');
const views = wanted.length === 0 ? VIEWS : VIEWS.filter((v) => wanted.includes(v.name));
const server = DEV === undefined ? spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore' }) : null;
try {
  if (server !== null) await waitForServer(server);
  const browser = await chromium.launch();
  // Three at a time: each view is its own browser context.
  const queue = views.flatMap((view) => sets.map((set) => ({ view, set })));
  await Promise.all([0, 1, 2].map(async () => {
    for (let v = queue.shift(); v !== undefined; v = queue.shift()) await v.set(browser, v.view);
  }));
  await browser.close();
} finally {
  server?.kill();
}
const lines = [...log, '', problems.length === 0 ? 'No problems.' : `${problems.length} problem(s):`, ...problems];
writeFileSync(join(OUT, 'capture-log.txt'), `${lines.join('\n')}\n`);
console.log(lines.join('\n'));
if (problems.length > 0) process.exitCode = 1;
