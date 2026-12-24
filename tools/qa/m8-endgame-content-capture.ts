/**
 * node tools/qa/m8-endgame-content-capture.ts   (requires `npm run art:compile`; starts its own Vite dev server)
 *
 * Focused browser evidence for ticket B2 M8-ENDGAME-CONTENT (not `npm run qa:capture`): headless Chromium at a
 * landscape phone (844x390, touch, 3 device pixels per CSS pixel) and a PC window (1280x720), on the SHIPPED content
 * (no rewrite of bundled.ts: these are the real ten electives, legacy plans and restores). Every shot starts from the v38
 * finale fixture (`tests/fixtures/save-v38-finale-done-at-dock-nine.json`, schema 39 on load: licence ending, charter
 * signed, docked at Dock Nine, one claim with a shipyard).
 *
 * To docs/testing/evidence/m8-endgame-content/<view>/:
 * - 01-board: Station > Charter at Dock Nine, the licence's eight electives; The Maw Returns at tier 1 picked, its pay
 *   checked against the domain quote.
 * - 02-board-slot8: the licence's own elective, The Licensed Lane, at tier 5 (Maximum threat offered).
 * - 03-run: flying The Nursery Watch at tier 1 five minutes in, flown by tools/balance/electives.ts's pilot: the sled
 *   in the Nursery, the run's box under the objective.
 * - 04-result: The Maw Returns won at tier 1 (the pilot's decoy), docked at Dock Nine: the board's record line and
 *   first clear gone for tier 1.
 * - 05-restore: Archivist-7 in the Archive at the first damaged copy (restore-1, page 2), relics and credits aboard:
 *   the Restore choice offered.
 * - 06-module-job: the first claim's yard after the first restore, the resonance cutter plan queued (QueueModule):
 *   the job's own row, the plans still locked saying where they come from.
 * Checks to capture-log.txt. Browser emulation is not device verification (masterplan §16.1). QA_PORT (4396).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { electiveQuote } from '../../src/application/elective-views.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import type { GameState } from '../../src/domain/state.ts';
import { atArchivist, atClaim, giveStorage, withRelics } from '../../tests/integration/endgame-helpers.ts';
import { dockedAt, finaleSave, playElective, trialStart } from '../balance/electives.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m8-endgame-content');
const PORT = Number(process.env['QA_PORT'] ?? 4396);
const BASE = `http://127.0.0.1:${PORT}/`;
const content = bundledContent();
const MAW = 'elective.pale.maw-return';
const LANE = 'elective.terminus.licensed-lane';
const NURSERY = 'elective.nacre.nursery-watch';
const CUTTER = 'plan.module.resonance-cutter';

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
function must(s: GameState, body: Record<string, unknown>): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.b2.${n++}` } as unknown as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}

/** The finale save with every lesson done and no raid due. */
function base(s: GameState = finaleSave(content)): GameState {
  return { ...s, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) }, encounter: { ...s.encounter, nextSpawnTick: null } };
}

/** The Nursery Watch at tier 1, five flown minutes in (still running). */
function nurseryRun(): GameState {
  const r = playElective(content, trialStart(content, finaleSave(content), NURSERY, 'chapter8'), { elective: NURSERY, tier: 1, maxMinutes: 5 });
  if (r.state.electives.active?.id !== NURSERY) throw new Error(`the Nursery Watch is not running after five minutes (${r.reason})`);
  return base(r.state);
}

/** The Maw Returns won at tier 1 (decoyed), then docked at Dock Nine. */
function mawWon(): GameState {
  const r = playElective(content, trialStart(content, finaleSave(content), MAW, 'chapter8'), { elective: MAW, tier: 1, route: 'decoy' });
  if (!r.won) throw new Error(`the Maw run was not won (${r.reason})`);
  return base(dockedAt(content, r.state, 'station.anchor.dock-nine'));
}

/** Talking to Archivist-7 at the first damaged copy, with what it costs aboard. */
function atRestore(): GameState {
  const s = must(atArchivist(content, withRelics(base(), 20, 2)), { type: 'Talk', contact: 'contact.archivist-7' });
  if (s.dialogue?.node !== 'restore-1') throw new Error(`the Archivist opened at ${s.dialogue?.node}`);
  return s;
}

/** The first restore done (the cutter plan), the claim's storage holding the cutter's materials, the claim targeted. */
function atYardRestored(): GameState {
  let s = must(atRestore(), { type: 'ResolveChoice', dialogue: 'dialogue.archivist.archive', node: 'restore-1', choice: 'restore' });
  s = must(s, { type: 'ResolveChoice', dialogue: 'dialogue.archivist.archive', node: 'restored', choice: 'bye' });
  s = giveStorage(content, atClaim(content, s), { ...content.shipyard.modules.get(CUTTER)!.materials });
  return must(s, { type: 'SelectTarget', target: 'site.anchor.first-claim' });
}

type View = (typeof VIEWS)[number];
interface Shot {
  readonly name: string;
  readonly state: () => GameState;
  readonly waitMs?: number;
  readonly act?: (page: Page, v: View) => Promise<void>;
  readonly verify?: (page: Page, v: View) => Promise<void>;
}

const press = async (page: Page, v: View, selector: string): Promise<void> => {
  await page.waitForSelector(selector, { timeout: 15_000 });
  await (v.touch ? page.locator(selector).first().tap() : page.locator(selector).first().click());
  await page.waitForTimeout(300);
};
const text = (page: Page, selector: string): Promise<string> => page.locator(selector).first().innerText();
const mawPay = electiveQuote(content, base(), { elective: MAW, tier: 1, option: null, conditions: [] })!.credits;

const SHOTS: readonly Shot[] = [
  {
    name: '01-board',
    state: () => base(),
    act: async (page, v) => {
      await press(page, v, '#tab-charter');
      await press(page, v, `[data-elective="${MAW}"]`);
      await press(page, v, '[data-tier="1"]');
    },
    verify: async (page, v) => {
      const listed = await page.locator('[data-elective]').count();
      check(listed === 8, `${v.name}: the licence's board lists eight electives (${listed})`);
      const pay = await text(page, '[data-fact="Pay"]');
      check(pay.startsWith(`${mawPay.toLocaleString('en-US')} Cr`), `${v.name}: The Maw Returns tier 1 pays the quote (${pay})`);
    },
  },
  {
    name: '02-board-slot8',
    state: () => base(),
    act: async (page, v) => {
      await press(page, v, '#tab-charter');
      await press(page, v, `[data-elective="${LANE}"]`);
      await press(page, v, '[data-tier="5"]');
    },
    verify: async (page, v) => {
      check((await page.locator('[data-elective="elective.terminus.survey-rescue"]').count()) === 0 && (await page.locator('[data-elective="elective.terminus.quiet-survey"]').count()) === 0, `${v.name}: the other endings' electives are not listed`);
      check((await page.locator('[data-condition="max-threat"]').count()) === 1, `${v.name}: Maximum threat is offered at tier 5`);
    },
  },
  {
    name: '03-run',
    state: nurseryRun,
    waitMs: 1500,
    verify: async (page, v) => {
      const body = await page.evaluate(() => document.body.innerText);
      check(/sample sled/i.test(body), `${v.name}: the run's objective is on the HUD`);
    },
  },
  {
    name: '04-result',
    state: mawWon,
    act: async (page, v) => {
      await press(page, v, '#tab-charter');
      await press(page, v, `[data-elective="${MAW}"]`);
    },
    verify: async (page, v) => {
      const body = await page.evaluate(() => document.body.innerText);
      check(/won/i.test(body), `${v.name}: the board records the win`);
    },
  },
  {
    name: '05-restore',
    state: atRestore,
    act: async (page, v) => {
      // Page 2 of restore-1 holds the cost and the choices.
      for (let i = 0; i < 3 && (await page.locator('[data-choice="restore"]').count()) === 0; i++) await press(page, v, '#btn-continue');
    },
    verify: async (page, v) => {
      check((await page.locator('[data-choice="restore"]').count()) === 1, `${v.name}: the Restore choice is offered`);
    },
  },
  {
    name: '06-module-job',
    state: atYardRestored,
    act: async (page, v) => {
      await press(page, v, '#btn-action');
      await press(page, v, '#colony-tab-yard');
      await press(page, v, '#btn-yard-modules');
      await press(page, v, `[data-queue-module="${CUTTER}"]`);
    },
    verify: async (page, v) => {
      const job = await page.locator('[data-yard-job]').first().innerText();
      check(job.startsWith('Building '), `${v.name}: the module job has its own row (${job.replace(/\s+/g, ' ').slice(0, 80)})`);
      check((await page.locator('[data-module-plan="plan.module.meridian-plating"] .warn').count()) === 1, `${v.name}: the plating plan, not yet restored, says where it comes from`);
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

const newContext = (browser: Browser, v: View): Promise<BrowserContext> => browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.dpr, hasTouch: v.touch, isMobile: v.touch });

async function open(ctx: BrowserContext, state: GameState, errors: string[]): Promise<Page> {
  const save = encodeSave(state, 1000, Date.now(), content);
  const checked = decodeSave(save, content);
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
  // The states are built once (the pilot's runs take a while) and shared by both views.
  const states = new Map<string, GameState>();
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
        const ctx = await newContext(browser, v);
        try {
          if (!states.has(shot.name)) states.set(shot.name, shot.state());
          const page = await open(ctx, states.get(shot.name)!, errors);
          await page.waitForTimeout(shot.waitMs ?? 0);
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
