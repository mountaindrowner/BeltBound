/**
 * node tools/qa/m8-endgame-ui-board-capture.ts   (requires `npm run art:compile`; starts its own Vite dev server)
 *
 * Focused browser evidence for ticket U2 M8-ENDGAME-UI-BOARD (not `npm run qa:capture`): headless Chromium at a
 * landscape phone (844x390, touch, 3 device pixels per CSS pixel) and a PC window (1280x720). Every shot starts from
 * the v38 finale fixture (`tests/fixtures/save-v38-finale-done-at-dock-nine.json`, schema 39 on load: licence ending,
 * charter signed, docked at Dock Nine, one claim) with U2's test content (`tests/unit/elective-fixtures.ts`: five
 * electives with W1's words, §4.3's tiers, A1's three liveries, two module plans), because the shipped electives, cosmetics and
 * module plans are empty until B2. The page gets the same content by a QA-only rewrite of `src/content/bundled.ts` as
 * the dev server serves it (Playwright route; nothing on disk changes), so the save written here loads unchanged.
 *
 * To docs/testing/evidence/m8-endgame-ui-board/<view>/:
 * - 01-board-slag: Station > Charter at Dock Nine, Slag Blockade at tier 3 with Pacifist and Low cost picked by taps;
 *   the Pay line is checked against the quote (53,130 Cr on the licence's first clear); Start is enabled.
 * - 02-board-two-fronts: Two Fronts, locked (one claim) with both options needing their claims.
 * - 03-board-range-trial: Range Trial, the Aegis picked, Escort only (it has a wing) and Maximum threat (tier 5).
 * - 04-run-hud: flying a Slag Blockade run at tier 1 started by StartElective, with Low cost broken by a real purchase
 *   (thirty fuel cells, over the 1,000 Cr limit) and Pacifist kept: the box under the objective, the "broken" line said
 *   once as a toast (its first sentence; the whole line in the toast's title).
 * - 05-board-started: Slag Blockade at tier 1 with Pacifist, Start tapped (StartElective): the board shows the run
 *   under way and offers Abandon.
 * - 05b-board-abandoned: the same, then Abandon tapped twice (AbandonElective): Start is back, the record counts the run.
 * - 06-hangar-livery: Hangar, the flown ship's livery picker with each livery's swatch; Ragline black unlocked and
 *   tapped (SetLivery): the ship's picture repainted in it (A1's repaint).
 * - 07-hangar-livery-parked: a ship parked at the Charter Ring: the picker says so.
 * - 08-market-history: Market > Price history (The Empty Convoy's reward flag set), a good picked.
 * - 09-yard-modules: the first claim's yard with its module plans shown and one queued (QueueModule): its own row.
 * - 10-board-empty-content: the shipped (empty) content: no Charter tab at Dock Nine.
 * Checks to capture-log.txt. Browser emulation is not device verification (masterplan §16.1). QA_PORT (4394).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page, type Route } from 'playwright';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { electiveQuote, startElectiveCommand } from '../../src/application/elective-views.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import type { Content } from '../../src/domain/content-types.ts';
import type { GameState } from '../../src/domain/state.ts';
import { atYard, finale, giveStorage } from '../../tests/unit/endgame-helpers.ts';
import { TEST_ELECTIVES, TEST_PLANS, TEST_RULES, withU2TestContent } from '../../tests/unit/elective-fixtures.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m8-endgame-ui-board');
const PORT = Number(process.env['QA_PORT'] ?? 4394);
const BASE = `http://127.0.0.1:${PORT}/`;
const shipped = bundledContent();
const content = withU2TestContent(shipped);
const SLAG = 'elective.cinder.slag-blockade';

const log: string[] = [];
const problems: string[] = [];
const say = (line: string): void => {
  log.push(line);
  console.log(line);
};
const check = (ok: boolean, what: string): void => {
  say(`${ok ? 'PASS' : 'FAIL'} ${what}`);
  if (!ok) problems.push(what);
};

let n = 0;
function must(c: Content, s: GameState, body: Record<string, unknown>): GameState {
  const r = applyCommand(c, s, { ...body, id: `qa.u2.${n++}` } as unknown as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}

/** The finale save with every lesson done and no raid due. */
function base(c: Content = content, flags: readonly string[] = []): GameState {
  const s = finale(c);
  return { ...s, tutorial: { ...s.tutorial, lessons: c.lessons.map((l) => l.id) }, encounter: { ...s.encounter, nextSpawnTick: null }, flags: { ...s.flags, ...Object.fromEntries(flags.map((f) => [f, true])) } };
}

/** A Slag Blockade run at tier 1 with Pacifist and Low cost, started by StartElective; Low cost broken by a purchase. */
function running(s: GameState): GameState {
  const started = must(content, s, startElectiveCommand({ elective: SLAG, tier: 1, option: null, conditions: ['pacifist', 'low-cost'] }));
  const after = must(content, started, { type: 'Buy', resource: 'resource.fuel-cell', units: 30, quoteVersion: started.markets[started.dockedAt!]!.version });
  if (!after.electives.active?.broken.includes('low-cost')) throw new Error('thirty fuel cells did not break Low cost');
  return after;
}

/** Undocked a little south of Dock Nine, flying free. */
function flying(s: GameState): GameState {
  const dock = content.sectors.get(s.sectorId)!.stations.find((x) => x.id === s.dockedAt)!;
  return { ...s, dockedAt: null, docking: null, ship: { ...s.ship, x: dock.x, y: dock.y + dock.dockRadius + 260, vx: 0, vy: 0, heading: 0 } };
}

/** Over the first claim with goods for both module plans in storage, the claim targeted (MANAGE). */
function atClaimYard(): GameState {
  const s = giveStorage(content, atYard(content, base()), { 'resource.ferrite-plates': 12, 'resource.glass': 4 });
  return must(content, s, { type: 'SelectTarget', target: 'site.anchor.first-claim' });
}

type View = (typeof VIEWS)[number];
interface Shot {
  readonly name: string;
  readonly state: () => GameState;
  readonly patched?: boolean;
  readonly act?: (page: Page, v: View) => Promise<void>;
  readonly verify?: (page: Page, v: View) => Promise<void>;
}

const press = async (page: Page, v: View, selector: string): Promise<void> => {
  await page.waitForSelector(selector, { timeout: 15_000 });
  await (v.touch ? page.locator(selector).first().tap() : page.locator(selector).first().click());
  await page.waitForTimeout(250);
};
const text = (page: Page, selector: string): Promise<string> => page.locator(selector).first().innerText();

/** Station > Charter, Slag Blockade at tier 1 with Pacifist, Start tapped. */
const startFromBoard = async (page: Page, v: View): Promise<void> => {
  await press(page, v, '#tab-charter');
  await press(page, v, `[data-elective="${SLAG}"]`);
  await press(page, v, '[data-tier="1"]');
  await press(page, v, '[data-condition="pacifist"] button');
  check(!(await page.locator('#btn-elective-start').isDisabled()), `${v.name}: Start is enabled`);
  await press(page, v, '#btn-elective-start');
};

const slagPay = electiveQuote(content, base(), { elective: SLAG, tier: 3, option: null, conditions: ['pacifist', 'low-cost'] })!.credits;

const SHOTS: readonly Shot[] = [
  {
    name: '01-board-slag',
    state: () => base(),
    act: async (page, v) => {
      await press(page, v, '#tab-charter');
      await press(page, v, `[data-elective="${SLAG}"]`);
      await press(page, v, '[data-tier="3"]');
      await press(page, v, '[data-condition="pacifist"] button');
      await press(page, v, '[data-condition="low-cost"] button');
    },
    verify: async (page, v) => {
      const pay = await text(page, '[data-fact="Pay"]');
      check(pay.startsWith(`${slagPay.toLocaleString('en-US')} Cr`) && slagPay === 53_130, `${v.name}: Slag Blockade tier 3, Pacifist and Low cost pays the quote (${pay})`);
      check((await page.locator('#btn-elective-start').getAttribute('data-pay')) === String(slagPay), `${v.name}: Start carries the same pay`);
      check(await page.locator('#elective-first-clear').isVisible(), `${v.name}: the first-clear line shows`);
      check(!(await page.locator('#btn-elective-start').isDisabled()), `${v.name}: Start is enabled (StartElective exists)`);
      check((await text(page, '[data-condition="escort-only"]')).includes("That condition isn't offered on this elective."), `${v.name}: a condition not offered says so`);
    },
  },
  {
    name: '02-board-two-fronts',
    state: () => base(),
    act: async (page, v) => {
      await press(page, v, '#tab-charter');
      await press(page, v, '[data-elective="elective.anchor.two-fronts"]');
    },
    verify: async (page, v) => {
      check((await text(page, '#elective-blocked')).startsWith('Not open yet: Needs two claims'), `${v.name}: Two Fronts says why it is not open`);
      check((await page.locator('[data-option]:disabled').count()) === 2, `${v.name}: both second-front options need their claims`);
    },
  },
  {
    name: '03-board-range-trial',
    state: () => base(),
    act: async (page, v) => {
      await press(page, v, '#tab-charter');
      await press(page, v, '[data-elective="elective.red-meridian.range-trial"]');
      await press(page, v, '[data-option="aegis"]');
      await press(page, v, '[data-condition="escort-only"] button');
      await press(page, v, '[data-condition="max-threat"] button');
    },
    verify: async (page, v) => {
      check((await page.locator('[data-tier="5"]').getAttribute('aria-pressed')) === 'true', `${v.name}: Maximum threat moves the pick to tier 5`);
      const q = electiveQuote(content, base(), { elective: 'elective.red-meridian.range-trial', tier: 5, option: 'aegis', conditions: ['max-threat', 'escort-only'] })!;
      check((await text(page, '[data-fact="Pay"]')).startsWith(`${q.credits.toLocaleString('en-US')} Cr`), `${v.name}: Range Trial tier 5, Aegis, Escort only pays the quote (${q.credits})`);
    },
  },
  {
    name: '04-run-hud',
    state: () => flying(running(base())),
    verify: async (page, v) => {
      check(await page.locator('#elective-run').isVisible(), `${v.name}: the run's box shows in flight`);
      const box = await text(page, '#elective-run');
      check(box.includes('T1') && box.includes('Slag Blockade') && box.includes('Break the toll line'), `${v.name}: the box names tier, elective and objective (${box.replace(/\s+/g, ' ')})`);
      check((await page.locator('[data-run-condition="low-cost"].broken').count()) === 1 && (await page.locator('[data-run-condition="pacifist"].kept').count()) === 1, `${v.name}: Low cost broken, Pacifist kept`);
      const toast = page.locator('#toast');
      check((await toast.innerText()).trim() === 'Low cost broken' && (await toast.getAttribute('title')) === 'Low cost broken. Its bonus is gone; the run goes on.', `${v.name}: the broken condition is said as a toast, whole in its title`);
    },
  },
  {
    name: '05-board-started',
    state: () => base(),
    act: async (page, v) => {
      await startFromBoard(page, v);
    },
    verify: async (page, v) => {
      check(await page.locator('#btn-elective-abandon').isVisible(), `${v.name}: after Start the running elective offers Abandon`);
      check((await page.locator('#btn-elective-start').count()) === 0, `${v.name}: no second Start while it runs`);
    },
  },
  {
    name: '05b-board-abandoned',
    state: () => base(),
    act: async (page, v) => {
      await startFromBoard(page, v);
      await press(page, v, '#btn-elective-abandon');
      await press(page, v, '#btn-elective-abandon');
    },
    verify: async (page, v) => {
      check(await page.locator('#btn-elective-start').isVisible(), `${v.name}: after Abandon, Start is back`);
      check((await page.evaluate(() => document.body.innerText)).includes('Your record: 1 run, 0 won'), `${v.name}: the record counts the abandoned run`);
    },
  },
  {
    name: '06-hangar-livery',
    state: () => base(content, ['side.broken-oath.done']),
    act: async (page, v) => {
      await press(page, v, '#tab-hangar');
      await press(page, v, '[data-active="yes"]');
      await press(page, v, '[data-livery="livery.ragline"]');
    },
    verify: async (page, v) => {
      check((await page.locator('[data-livery="livery.ragline"]').getAttribute('aria-pressed')) === 'true', `${v.name}: Ragline black is worn after the tap (SetLivery)`);
      check((await text(page, '.el-livery .li-head')).includes('RAGLINE BLACK'), `${v.name}: the heading names the livery worn`);
      check(await page.locator('[data-livery="livery.founder"]').isDisabled(), `${v.name}: Founder's colours stay locked`);
      check((await page.locator('.el-livery .el-swatch').count()) === 4, `${v.name}: every livery shows its swatch`);
      check((await page.locator('canvas[data-livery-picture="livery.ragline"]').count()) === 1, `${v.name}: the ship's picture is painted in Ragline black`);
    },
  },
  {
    name: '07-hangar-livery-parked',
    state: () => base(),
    act: async (page, v) => {
      await press(page, v, '#tab-hangar');
      await press(page, v, '[data-ship="ship.instance.2"]');
    },
    verify: async (page, v) => {
      check((await text(page, '.el-livery')).includes('parked at another station'), `${v.name}: a ship parked elsewhere cannot be repainted here, and says so`);
    },
  },
  {
    name: '08-market-history',
    state: () => base(content, ['tool.market-history']),
    act: async (page, v) => {
      await press(page, v, '#tab-trade');
      await press(page, v, '#btn-price-history');
      await press(page, v, '[data-history="resource.ferrite-plates"], [data-history]');
    },
    verify: async (page, v) => {
      const rows = await page.locator('#price-history tbody tr').count();
      check(rows >= 2, `${v.name}: the history lists ${rows} stations for the good`);
    },
  },
  {
    name: '09-yard-modules',
    state: () => atClaimYard(),
    act: async (page, v) => {
      await press(page, v, '#btn-action');
      await press(page, v, '#colony-tab-yard');
      await press(page, v, '#btn-yard-modules');
      await press(page, v, `[data-queue-module="${TEST_PLANS[0]!.id}"]`);
    },
    verify: async (page, v) => {
      const job = await page.locator('[data-yard-job]').first().innerText();
      check(job.startsWith('Building '), `${v.name}: the module job has its own row (${job.replace(/\s+/g, ' ').slice(0, 80)})`);
      check((await page.locator(`[data-module-plan="${TEST_PLANS[1]!.id}"] .warn`).count()) === 1, `${v.name}: the locked plan says how to get it`);
    },
  },
  {
    name: '10-board-empty-content',
    patched: false,
    state: () => base(shipped),
    verify: async (page, v) => {
      check((await page.locator('#tab-charter').count()) === 0, `${v.name}: no Charter tab with the shipped (empty) electives`);
    },
  },
];

const VIEWS = [
  { name: 'phone-844x390', width: 844, height: 390, dpr: 3, touch: true },
  { name: 'pc-1280x720', width: 1280, height: 720, dpr: 1, touch: false },
] as const;

async function waitFor(server: ChildProcess): Promise<void> {
  for (let i = 0; i < 160; i++) {
    if (server.exitCode !== null) throw new Error(`vite exited (code ${server.exitCode})`);
    try {
      if ((await fetch(BASE)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`vite did not start on ${BASE}`);
}

/** U2's test content as plain data for the page (Maps rebuilt there). */
const PAGE_DATA = JSON.stringify({ electives: TEST_ELECTIVES, rules: TEST_RULES, plans: TEST_PLANS, liveries: [...content.cosmetics.liveries.values()] });

/** The dev server's `src/content/bundled.ts`, with `bundledContent()` returning the content plus U2's test content. */
async function patchBundled(route: Route): Promise<void> {
  // A page closed mid-request (the save-writing page) drops its fetch: nothing to patch then.
  const response = await route.fetch().catch(() => null);
  if (response === null) {
    await route.abort().catch(() => undefined);
    return;
  }
  const body = await response.text();
  if (!body.includes('export function bundledContent(')) throw new Error('bundled.ts no longer exports bundledContent() as expected');
  const patched = `${body.replace('export function bundledContent(', 'function qaBaseContent(')}
let qaPatched;
export function bundledContent() {
  if (qaPatched) return qaPatched;
  const c = qaBaseContent();
  const d = JSON.parse(${JSON.stringify(PAGE_DATA)});
  qaPatched = { ...c, cosmetics: { ...c.cosmetics, liveries: new Map(d.liveries.map((l) => [l.id, l])) }, shipyard: { ...c.shipyard, modules: new Map(d.plans.map((p) => [p.id, p])) }, electives: new Map(d.electives.map((e) => [e.id, e])), electiveRules: d.rules };
  return qaPatched;
}
`;
  await route.fulfill({ response, body: patched }).catch(() => undefined);
}

const newContext = (browser: Browser, v: View): Promise<BrowserContext> => browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.dpr, hasTouch: v.touch, isMobile: v.touch });

async function open(ctx: BrowserContext, state: GameState, c: Content, patched: boolean, errors: string[]): Promise<Page> {
  if (patched) await ctx.route('**/src/content/bundled.ts*', patchBundled);
  const save = encodeSave(state, 1000, Date.now(), c);
  const checked = decodeSave(save, c);
  if (!checked.ok) throw new Error(`the QA save does not load: ${checked.code} ${checked.detail}`);
  const first = await ctx.newPage();
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 120_000 });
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
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
  });
  await page.goto(`${BASE}?e2e=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 120_000 });
  await page.waitForTimeout(1200);
  return page;
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const vite = join(dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin/vite.js');
  const server = spawn(process.execPath, [vite, '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const browser = await chromium.launch();
  try {
    await waitFor(server);
    for (const v of VIEWS) {
      if (process.env['QA_ONLY'] && !v.name.startsWith(process.env['QA_ONLY'])) continue;
      const dir = join(OUT, v.name);
      mkdirSync(dir, { recursive: true });
      const errors: string[] = [];
      say(`== ${v.name}`);
      for (const shot of SHOTS) {
        if (process.env['QA_SHOT'] && !shot.name.startsWith(process.env['QA_SHOT'])) continue;
        const patched = shot.patched ?? true;
        const ctx = await newContext(browser, v);
        try {
          const page = await open(ctx, shot.state(), patched ? content : shipped, patched, errors);
          await shot.act?.(page, v);
          await page.waitForTimeout(500);
          await page.screenshot({ path: join(dir, `${shot.name}.png`) });
          await shot.verify?.(page, v);
          say(`  ${shot.name}: ${(await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 240)}`);
        } catch (e) {
          check(false, `${v.name}: ${shot.name} ran (${(e as Error).message.split('\n')[0]})`);
        } finally {
          await ctx.close();
        }
      }
      check(errors.length === 0, `${v.name}: no page errors${errors.length ? ` (${[...new Set(errors)].join(' | ')})` : ''}`);
    }
  } finally {
    await browser.close();
    server.kill();
  }
  say(problems.length === 0 ? 'ALL PASS' : `${problems.length} FAILED`);
  writeFileSync(join(OUT, 'capture-log.txt'), `${log.join('\n')}\n`);
  if (problems.length > 0) process.exitCode = 1;
}

await main();
