/**
 * node tools/qa/m8-endgame-ui-journal-capture.ts   (requires `npm run art:compile`; starts its own Vite dev server)
 *
 * Focused browser evidence for M8-ENDGAME U1 (the endgame's Journal, Fleet, Pilot and Codex screens and the ship
 * exhibition), not `npm run qa:capture`. Headless Chromium at a landscape phone (844x390, touch, 3 device pixels per CSS
 * pixel) and a PC window (1280x720). Each shot loads a save made here from the v38 finale fixture
 * (tests/fixtures/save-v38-finale-done-at-dock-nine.json, migrated to schema 39), undocked by the first claim. The
 * shipped mastery, specialists and cosmetics files are empty until B2 and no side job is wired until B1/C1, so the
 * filled shots serve the test content of tests/unit/charter-test-content.ts to the page (the plan's ids, the passes'
 * words) by answering the browser's requests for those content files; "empty" shots use the shipped files. Nothing on
 * disk changes but the captures.
 *
 * To docs/testing/evidence/m8-endgame-ui-journal/<view>/:
 * - 01-leads: Journal > Missions with seven Leads, three shown and "Show all leads (7)".
 * - 02-leads-all, 03-lead-detail: after Show all; Last Shift's lead (its offer stage and Pin).
 * - 04-charter: Journal > Charter, Commerce focused (turnover 412,300 / 1,000,000; routes; a bulk contract).
 * - 05-charter-goal-done: Industrial done, its rewards listed; an elective record.
 * - 06-charter-empty: the shipped (empty) content: every section says it is empty.
 * - 07-specialists: Fleet > Specialists with two working and six still to earn.
 * - 08-pilot-card, 09-title-picker: the Ship page's Pilot card with a title, then the title picker (locked ones).
 * - 10-codex-ships: Codex > Ships, three Bastions grouped in one row with their liveries and first source.
 * - 11-exhibition: Homecoming's stand-in completed by docking at Dock Nine: Dock Nine's board opens.
 * - 12-story, 13-exhibition-replay: Journal > Story's "The homecoming" and Watch again (Reduce motion on).
 * - 14-mastery-summary: the first step after the charter with parts done: the summary toast on the flight screen.
 * Checks to capture-log.txt. Browser emulation is not device verification (masterplan §16.1). QA_PORT (4395).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { stepMissions } from '../../src/domain/missions.ts';
import type { GameState, StoredShip } from '../../src/domain/state.ts';
import { rawContent } from '../../tests/integration/helpers.ts';
import { withEndgameTest } from '../../tests/unit/charter-test-content.ts';

const ROOT = resolve(import.meta.dirname, '../..');
process.chdir(ROOT);
const OUT = join(ROOT, 'docs/testing/evidence/m8-endgame-ui-journal');
const PORT = Number(process.env['QA_PORT'] ?? 4395);
const BASE = `http://127.0.0.1:${PORT}/`;
const FIXTURE = join(ROOT, 'tests/fixtures/save-v38-finale-done-at-dock-nine.json');
const shipped = bundledContent();
const raw = withEndgameTest(rawContent());
const test = loadContent(raw);
const DOCK = 'station.anchor.dock-nine';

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
  const r = applyCommand(c, s, { ...body, id: `qa.u1.${n++}` } as unknown as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}
const flags = (s: GameState, ...keys: string[]): GameState => ({ ...s, flags: { ...s.flags, ...Object.fromEntries(keys.map((k) => [k, true as const])) } });
const parked = (id: string, hullId: string, name: string, livery: string): StoredShip => ({ id, hullId, name, fit: {}, fitVersion: 1, openedSpots: [], spotFees: {}, fireModes: {}, livery, hull: 1000, station: DOCK, job: null });

/** The fixture in `c`, undocked by Dock Nine's station (no raid due), its auto side jobs started on their lead stage. */
function base(c: Content): GameState {
  const d = decodeSave(readFileSync(FIXTURE, 'utf8'), c);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  const s0 = d.value.state;
  const station = c.sectors.get(s0.sectorId)!.stations.find((x) => x.id === DOCK)!;
  // Every lesson already learned, so PIP's cards stay out of the pictures.
  const s = { ...s0, tutorial: { ...s0.tutorial, lessons: c.lessons.map((l) => l.id) }, dockedAt: null, docking: null, comms: [], ship: { ...s0.ship, x: station.x - station.dockRadius - 160, y: station.y + 40, vx: 0, vy: 0 }, encounter: { ...s0.encounter, nextSpawnTick: null } };
  return stepMissions(c, s, []);
}

/** The Charter's numbers: turnover, a throughput streak, the elective record, Industrial done, a hull or two more. */
function charterState(): GameState {
  const s0 = flags(base(test), 'mastery.industrial', 'mastery.industrial.throughput', 'mastery.industrial.capital', 'mastery.industrial.chain', 'side.homecoming.done');
  return {
    ...s0,
    legacy: { ...s0.legacy, turnover: 412_300, throughput: { ...s0.legacy.throughput, streak: 2, units: 64 } },
    electives: { ...s0.electives, record: { 'elective.anchor.two-fronts': { runs: 4, wins: 2, bestTier: 3, firstClears: [1, 3] } } },
  };
}

/** Three Bastions (one flown, two parked at Dock Nine), two in the founder's colours; a title held. */
function collectionState(): GameState {
  const s0 = flags(base(test), 'side.homecoming.done', 'mastery.fleet', 'side.fleet-of-one.done');
  return { ...s0, livery: 'livery.founder', hangar: [...s0.hangar, parked('ship.instance.7', 'hull.helix.bastion', 'Second Bastion', 'livery.founder'), parked('ship.instance.8', 'hull.helix.bastion', 'Old Faithful', 'livery.standard')], nextShip: Math.max(s0.nextShip, 9) };
}

const VIEWS = [
  { name: 'phone-844x390', width: 844, height: 390, dpr: 3, touch: true },
  { name: 'pc-1280x720', width: 1280, height: 720, dpr: 1, touch: false },
] as const;
type View = (typeof VIEWS)[number];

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

/** Serve the test content files in place of the shipped ones (counted, so a capture shows it really was served). */
async function routeTest(ctx: BrowserContext, served: string[]): Promise<void> {
  const files: Record<string, unknown> = { missions: (raw as unknown as Record<string, unknown>)['missions'], mastery: raw.mastery, specialists: raw.specialists, cosmetics: raw.cosmetics };
  await ctx.route(/\/content\/(missions|mastery|specialists|cosmetics)\.json(\?.*)?$/, (r) => {
    const file = /\/content\/([a-z]+)\.json/.exec(r.request().url())![1]!;
    served.push(file);
    return r.fulfill({ status: 200, contentType: 'text/javascript', body: `export default ${JSON.stringify(files[file])};\n` });
  });
}

async function open(ctx: BrowserContext, c: Content, state: GameState, errors: string[], reduce = false): Promise<Page> {
  const save = encodeSave(state, 1000, Date.now(), c);
  const checked = decodeSave(save, c);
  if (!checked.ok) throw new Error(`the QA save does not load: ${checked.code} ${checked.detail}`);
  const first = await ctx.newPage();
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 120_000 });
  await first.evaluate(
    ([value, motion]) =>
      new Promise<void>((done, fail) => {
        localStorage.setItem('beltborn.settings.reduce-motion', motion!);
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
    [save, reduce ? '1' : '0'] as const,
  );
  await first.close();
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
  });
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text());
  });
  await page.goto(`${BASE}?e2e=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 120_000 });
  await page.waitForFunction(() => document.body.dataset['monitorFx'] === undefined, null, { timeout: 10_000 }).catch(() => undefined);
  await page.waitForTimeout(900);
  return page;
}

const press = async (page: Page, v: View, selector: string): Promise<void> => (v.touch ? page.tap(selector) : page.click(selector));
const visibleText = (page: Page): Promise<string> => page.evaluate(() => document.body.innerText);
const stateJson = (page: Page): Promise<string> => page.evaluate(() => JSON.stringify((window as unknown as { beltbornState: () => unknown }).beltbornState()));
const shot = async (page: Page, dir: string, name: string): Promise<void> => {
  await page.screenshot({ path: join(dir, `${name}.png`) });
  say(`  ${name}: ${(await visibleText(page)).replace(/\s+/g, ' ').slice(0, 240)}`);
};
async function hub(page: Page, v: View, tab: string): Promise<void> {
  await press(page, v, '#btn-pause');
  await page.waitForTimeout(400);
  await press(page, v, tab);
  await page.waitForTimeout(400);
}

async function run(browser: Browser, v: View, dir: string, errors: string[]): Promise<void> {
  // 1-3. Leads.
  {
    const ctx = await newContext(browser, v);
    const served: string[] = [];
    await routeTest(ctx, served);
    const page = await open(ctx, test, base(test), errors);
    check(served.includes('mastery') && served.includes('missions'), `${v.name}: the test content was served to the page (${[...new Set(served)].join(', ')})`);
    await hub(page, v, '#btn-journal');
    const text = await visibleText(page);
    check(/LEADS/i.test(text) && text.includes('Show all leads (7)'), `${v.name}: Journal lists Leads with "Show all leads (7)"`);
    check((await page.locator('[data-lead]').count()) === 3, `${v.name}: three Leads shown before Show all`);
    await shot(page, dir, '01-leads');
    await press(page, v, '#btn-leads-all');
    await page.waitForTimeout(300);
    check((await page.locator('[data-lead]').count()) === 7, `${v.name}: all seven Leads after Show all`);
    const order = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-lead]')].map((n) => n.dataset['lead']));
    check(order[0] === 'mission.ch1.last-shift' && order[6] === 'mission.ch8.homecoming', `${v.name}: Leads earliest chapter first (${order.join(', ')})`);
    await shot(page, dir, '02-leads-all');
    await press(page, v, '[data-lead="mission.ch1.last-shift"]');
    await page.waitForTimeout(300);
    check((await visibleText(page)).includes('Talk to Mara Venn at Dock Nine about Agnes Tull'), `${v.name}: the lead's detail shows its offer objective`);
    await shot(page, dir, '03-lead-detail');
    const pinned = (JSON.parse(await stateJson(page)) as { missions: { pinned: string | null } }).missions.pinned;
    check(pinned === null || !order.includes(pinned), `${v.name}: no Lead was pinned by itself (pinned: ${pinned})`);
    await ctx.close();
  }
  // 4-5. Charter, filled.
  {
    const ctx = await newContext(browser, v);
    await routeTest(ctx, []);
    const page = await open(ctx, test, charterState(), errors);
    await hub(page, v, '#btn-journal');
    await press(page, v, '#journal-tab-charter');
    await page.waitForTimeout(300);
    const before = await stateJson(page);
    await press(page, v, '[data-goal="mastery.commerce"]');
    await page.waitForTimeout(300);
    check((await visibleText(page)).includes('Turnover 412,300 / 1,000,000 Cr'), `${v.name}: Commerce shows "Turnover 412,300 / 1,000,000 Cr"`);
    await shot(page, dir, '04-charter');
    if (await page.locator('.ld-back').isVisible()) {
      await press(page, v, '.ld-back');
      await page.waitForTimeout(250);
    }
    await press(page, v, '[data-goal="mastery.industrial"]');
    await page.waitForTimeout(300);
    const t = await visibleText(page);
    check(t.includes('Title: Master of Works') && t.includes('Monument at your first claim: Crucible tower') && t.includes('Steady output: 5 of 5 minutes'), `${v.name}: Industrial done with its rewards`);
    await shot(page, dir, '05-charter-goal-done');
    const after = JSON.parse(await stateJson(page)) as Record<string, unknown>;
    const was = JSON.parse(before) as Record<string, unknown>;
    check(JSON.stringify({ ...after, tick: 0 }) === JSON.stringify({ ...was, tick: 0 }), `${v.name}: reading the Charter changed nothing (the menu pauses the game)`);
    await ctx.close();
  }
  // 6. Charter, shipped (empty) content.
  {
    const ctx = await newContext(browser, v);
    const page = await open(ctx, shipped, base(shipped), errors);
    await hub(page, v, '#btn-journal');
    await press(page, v, '#journal-tab-charter');
    await page.waitForTimeout(300);
    const t = await visibleText(page);
    check(t.includes('No mastery goals in this build yet.') && t.includes('No elective runs yet.'), `${v.name}: the empty Charter says so`);
    check(!/LEADS/.test(t), `${v.name}: no Leads block without side jobs in content`);
    await shot(page, dir, '06-charter-empty');
    await ctx.close();
  }
  // 7-10. Specialists, Pilot card, Codex > Ships.
  {
    const ctx = await newContext(browser, v);
    await routeTest(ctx, []);
    let s = collectionState();
    s = must(test, s, { type: 'SetTitle', title: 'title.founder' });
    const page = await open(ctx, test, s, errors);
    await hub(page, v, '#btn-fleet');
    await press(page, v, '#fleet-tab-specialists');
    await page.waitForTimeout(300);
    await press(page, v, '[data-specialist="specialist.vigil-yard-crew"]');
    await page.waitForTimeout(300);
    check((await visibleText(page)).includes('Tow fees −50% (heavy hulls)'), `${v.name}: Vess's yard crew with its true numbers`);
    await shot(page, dir, '07-specialists');
    await press(page, v, '#btn-ship');
    await page.waitForTimeout(500);
    check((await page.locator('#pilot-card-title').textContent()) === 'Founder', `${v.name}: the Pilot card shows the title`);
    await shot(page, dir, '08-pilot-card');
    await press(page, v, '#btn-pilot-title');
    await page.waitForTimeout(300);
    check((await page.locator('[data-look="title:title.collector"]').isDisabled()) && (await visibleText(page)).includes("That title isn't earned yet."), `${v.name}: a locked title says why and cannot be picked`);
    await shot(page, dir, '09-title-picker');
    await press(page, v, '[data-look="title:title.fleet"]');
    await page.waitForTimeout(300);
    check((JSON.parse(await stateJson(page)) as { pilot: { title: string | null } }).pilot.title === 'title.fleet', `${v.name}: picking a title sends SetTitle`);
    await press(page, v, '#btn-codex');
    await page.waitForTimeout(300);
    await press(page, v, '#codex-tab-ships');
    await page.waitForTimeout(300);
    await press(page, v, '[data-codex="hull.helix.bastion"]');
    await page.waitForTimeout(400);
    const t = await visibleText(page);
    check(t.includes("Wearing: Founder's colours ×2, Yard colours") && t.includes('×3'), `${v.name}: three Bastions in one row, with their liveries`);
    await shot(page, dir, '10-codex-ships');
    await ctx.close();
  }
  // 11. The exhibition, live: dock at Dock Nine with Homecoming's last stage.
  {
    const ctx = await newContext(browser, v);
    await routeTest(ctx, []);
    let s = collectionState();
    const hc = s.missions.active['mission.ch8.homecoming']!;
    s = { ...s, missions: { ...s.missions, active: { ...s.missions.active, 'mission.ch8.homecoming': { ...hc, stage: 1 } }, pinned: 'mission.ch8.homecoming' } };
    const station = test.sectors.get(s.sectorId)!.stations.find((x) => x.id === DOCK)!;
    s = { ...s, ship: { ...s.ship, x: station.x - station.dockRadius + 60, y: station.y } };
    s = must(test, flags(s, `seen.${DOCK}`), { type: 'SelectTarget', target: DOCK });
    const page = await open(ctx, test, s, errors);
    await press(page, v, '#btn-action');
    await page.waitForFunction(() => { const x = document.getElementById('exhibition'); return x !== null && !x.hidden; }, null, { timeout: 30_000 }).catch(() => undefined);
    await page.waitForTimeout(1500);
    const open1 = await page.evaluate(() => { const x = document.getElementById('exhibition'); return x !== null && !x.hidden; });
    check(open1, `${v.name}: docking completes Homecoming and the exhibition opens`);
    const labels = await page.evaluate(() => [...document.querySelectorAll('#exhibition .ex-livery')].map((x) => x.textContent));
    check(labels.length === 5 && labels.filter((l) => l === "Livery: Founder's colours").length === 2, `${v.name}: five ships on the board, two in the founder's colours (${labels.join(' | ')})`);
    await shot(page, dir, '11-exhibition');
    const before = await stateJson(page);
    await page.waitForTimeout(600);
    check((await stateJson(page)) === before, `${v.name}: the game waits under the board`);
    await press(page, v, '#exhibition-close');
    await page.waitForTimeout(300);
    check(await page.evaluate(() => document.getElementById('exhibition')?.hidden === true), `${v.name}: Back to the party closes the board`);
    await ctx.close();
  }
  // 12-13. Journal > Story and Watch again (Reduce motion).
  {
    const ctx = await newContext(browser, v);
    await routeTest(ctx, []);
    const s0 = collectionState();
    const done = { ...s0, missions: { ...s0.missions, active: Object.fromEntries(Object.entries(s0.missions.active).filter(([id]) => id !== 'mission.ch8.homecoming')), completed: [...s0.missions.completed, 'mission.ch8.homecoming'] } };
    const page = await open(ctx, test, done, errors, true);
    await hub(page, v, '#btn-journal');
    await press(page, v, '#journal-tab-story');
    await page.waitForTimeout(300);
    await press(page, v, '[data-story="homecoming"]');
    await page.waitForTimeout(300);
    check((await visibleText(page)).includes('The homecoming'), `${v.name}: Journal > Story lists The homecoming`);
    await shot(page, dir, '12-story');
    const before = await stateJson(page);
    await press(page, v, '#btn-exhibition-replay');
    await page.waitForTimeout(700);
    const moving = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#exhibition *')].filter((x) => getComputedStyle(x).animationName !== 'none').length);
    check(moving === 0, `${v.name}: under Reduce motion nothing on the board animates`);
    await shot(page, dir, '13-exhibition-replay');
    await press(page, v, '#exhibition-close');
    await page.waitForTimeout(300);
    check((await stateJson(page)) === before, `${v.name}: Watch again changed nothing`);
    await ctx.close();
  }
  // 14. The mastery summary toast: the first step after the charter with parts already latched.
  {
    const ctx = await newContext(browser, v);
    await routeTest(ctx, []);
    const s0 = base(test);
    const rest = Object.fromEntries(Object.entries(s0.flags).filter(([k]) => k !== 'mastery.summary'));
    const s = flags({ ...s0, flags: rest as GameState['flags'] }, 'mastery.collector.known', 'mastery.collector.half', 'mastery.industrial.capital');
    const page = await open(ctx, test, s, errors);
    const t = await visibleText(page);
    const logged = (JSON.parse(await stateJson(page)) as { messageLog: { text: string }[] }).messageLog.some((m) => /^Mastery so far: \d+ parts done$/.test(m.text));
    check(logged, `${v.name}: the summary is told once and logged`);
    say(`  toast text seen: ${/Mastery[^\n]*/.exec(t)?.[0] ?? '(none visible)'}`);
    await shot(page, dir, '14-mastery-summary');
    await ctx.close();
  }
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
      await run(browser, v, dir, errors);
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
