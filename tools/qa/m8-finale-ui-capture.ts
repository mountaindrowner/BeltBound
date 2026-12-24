/**
 * node tools/qa/m8-finale-ui-capture.ts   (requires `npm run art:compile`; starts its own Vite dev server)
 *
 * Focused browser evidence for M8-FINALE-UI (the final scene, docs/design/campaign-ch7-8-2026-12.md §4.3), not
 * `npm run qa:capture`. Headless Chromium at a landscape phone (844x390, touch, 3 device pixels per CSS pixel) and a PC
 * window (1280x720). Mission 8.3 is not in the content yet (T6 builds it), so this script serves the app from the Vite
 * dev server and swaps two content modules in the browser only: `content/missions.json` gains a stand-in 8.3 whose one
 * stage is "dock at Dock Nine", and `content/finale.json` gets test words (Mara's opening and closing and PIP's line
 * are the plan's own quoted lines; every other line says it is a test line). Nothing on disk changes.
 *
 * To docs/testing/evidence/m8-finale-ui/<view>/:
 * - 1-rock.png, 2-fleet.png, 3-numbers.png, 4-mara.png: a late save with 8.3 at its last stage beside Dock Nine; DOCK
 *   is tapped, the docking completes 8.3, and the scene opens from the MissionCompleted event; then Next, Next, Hear
 *   Mara.
 * - 5-back-to-the-reach.png: after Skip (out of Mara) and Back to the Reach: docked at Dock Nine, the game running.
 * - 6-journal-story.png, 7-replay-still.png: a save with 8.3 complete and Reduce motion on: Journal > Story, Watch
 *   again, the rock card as a still.
 * Checks to capture-log.txt: the scene opens on the event; the state's JSON is the same before and after every tap
 * inside the scene; Back to the Reach closes it and the clock runs again, docked at Dock Nine; Skip leaves Mara; the
 * Story tab exists after 8.3 and not before; under Reduce motion nothing animates; every card fits the screen; no page
 * errors (missing voice clips for the test lines are expected 404s and are listed apart).
 *
 * Browser emulation is not device verification (masterplan §16.1). QA_PORT picks the port (4391).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { FINALE_MISSION } from '../../src/application/finale.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import type { Content, MissionDef } from '../../src/domain/content-types.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { BuildingState, ColonyState, GameState, StoredShip } from '../../src/domain/state.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m8-finale-ui');
const PORT = Number(process.env['QA_PORT'] ?? 4391);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65534) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;

const content = bundledContent();
const DOCK_NINE = 'station.anchor.dock-nine';
const station = content.sectors.get('sector.anchor.dock-nine')!.stations.find((s) => s.id === DOCK_NINE)!;

/** The stand-in 8.3: one stage, dock at Dock Nine (the plan's last stage); browser only. */
const STAND_IN = {
  id: FINALE_MISSION,
  chapter: 8,
  code: '8.3',
  title: 'The Future of the Reach',
  giver: 'Zekk-of-Nine',
  summary: 'QA stand-in for mission 8.3 (M8-FINALE-UI capture only; T6 builds the real mission).',
  primary: true,
  start: 'auto',
  requires: { missions: ['mission.ch6.false-moon'], flags: ['qa.stand-in'] },
  minutes: [10, 20],
  stages: [{ id: 'return', text: 'Go home', objectives: [{ id: 'home', kind: 'dock', station: DOCK_NINE, text: 'Dock at Dock Nine', short: 'Dock at Dock Nine' }] }],
  rewards: [],
  rewardText: 'Nothing (QA stand-in)',
};

/** Test words: the plan's quoted lines where it has them (§4.3), and lines that say they are tests everywhere else. */
const TEST_WORDS = {
  firstRock: { site: 'site.anchor.first-claim', pip: { text: 'This is where you started. It is still yours.', voice: 'finale.pip-first-rock' } },
  endings: { open: 'Test sentence for the open ending (the words arrive with T4).', license: 'Test sentence for the licence ending.', seal: 'Test sentence for the seal ending.' },
  retrospective: [
    { id: 'opening', slot: 'opening', text: 'When we first met, you were trying to register a rock.', voice: 'finale.mara-opening' },
    { id: 'crown-hold', slot: 'crown', requires: ['crown.by-hold'], text: 'Test line for the Crown held (the words arrive with T4).', voice: 'finale.mara-crown-hold' },
    { id: 'ship-kept', slot: 'first-ship', requires: ['yard.first-kept'], text: 'Test line for the first ship kept.', voice: 'finale.mara-ship-kept' },
    { id: 'glass-calmed', slot: 'glassmother', requires: ['glass.calmed'], text: 'Test line for the Glassmother calmed.', voice: 'finale.mara-glass-calmed' },
    { id: 'ending-open', slot: 'ending', requires: ['ending.open'], text: 'Test line for the open ending.', voice: 'finale.mara-ending-open' },
    { id: 'closing', slot: 'closing', text: 'Remember when all you wanted was a decent mining claim?', voice: 'finale.mara-closing' },
  ],
};

const log: string[] = [];
const say = (line: string): void => {
  log.push(line);
  console.log(line);
};
const problems: string[] = [];
const check = (ok: boolean, what: string): void => {
  say(`${ok ? 'PASS' : 'FAIL'} ${what}`);
  if (!ok) problems.push(what);
};

/** The game's content with the stand-in 8.3 (to check the saves in Node exactly as the browser will). */
const patched: Content = (() => {
  const base = content.missions.get('mission.ch6.false-moon')!;
  const def = { ...base, id: FINALE_MISSION, chapter: 8, code: '8.3', title: STAND_IN.title, startEffects: [], stages: [{ ...base.stages[0]!, id: 'return', text: 'Go home', objectives: [{ ...STAND_IN.stages[0]!.objectives[0]!, optional: false, route: null, at: null }] }], rewards: [] } as unknown as MissionDef;
  return { ...content, missions: new Map([...content.missions, [FINALE_MISSION, def]]) };
})();

let cmdId = 0;
function must(s: GameState, body: Record<string, unknown>): GameState {
  const r = applyCommand(patched, s, { ...body, id: `qa.finale.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}

const building = (id: string, def: string, socket: number): BuildingState => ({ id, def, socket, recipe: null, reserved: null, progress: 0, route: null, yard: null });
const stored = (id: string, hullId: string, name: string): StoredShip => ({ id, hullId, name, fit: {}, fitVersion: 0, openedSpots: [], spotFees: {}, fireModes: {}, livery: 'livery.standard', hull: content.hulls.get(hullId)!.base.hull * 1000, station: DOCK_NINE, job: null });

/** A late save beside Dock Nine: chapters 1 to 6 done, three ships parked (one a capital), the home rock built up, the open ending. */
function lateState(eightThree: 'active' | 'done'): GameState {
  const s = must(createNewGame(content), { type: 'SkipTutorial' });
  const done = [...content.missions.values()].map((m) => m.id);
  const colony: ColonyState = {
    id: 'colony.1',
    site: 'site.anchor.first-claim',
    buildings: [building('building.1', 'building.industry.refinery', 0), building('building.2', 'building.power.solar-array', 1), building('building.3', 'building.storage.depot', 2), building('building.4', 'building.industry.smelter', 4), building('building.5', 'building.power.solar-array', 6)],
    storage: {},
    grants: {},
    nextBuilding: 6,
    drones: [],
    nextDrone: 1,
  };
  const landmarks = [...content.sectors.values()].flatMap((x) => x.landmarks.map((l) => l.id)).slice(0, 23);
  const flags = ['deed.first-claim', 'unlock.cinder', 'unlock.drift', 'unlock.kepler', 'unlock.pale', 'unlock.nacre', 'crown.by-hold', 'yard.first-kept', 'glass.calmed', 'ending.open', 'reach.decided', ...landmarks.map((l) => `seen.${l}`)];
  return {
    ...s,
    credits: 184_250,
    flags: { ...s.flags, ...Object.fromEntries(flags.map((f) => [f, true as const])) },
    tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) },
    hangar: [stored('ship.2', 'hull.union.mule', 'Old Faithful'), stored('ship.3', 'hull.union.forge-ark', 'Long Promise'), stored('ship.4', 'hull.helix.tern', 'Second Opinion'), stored('ship.5', 'hull.vela.needle', 'Pin')],
    nextShip: 6,
    colonies: [colony],
    nextColony: 2,
    missions: eightThree === 'done' ? { active: {}, completed: [...done, FINALE_MISSION], pinned: null } : { active: { [FINALE_MISSION]: { stage: 0, counts: {}, done: [], missed: [], startedTick: 0 } }, completed: done, pinned: FINALE_MISSION },
    ship: { ...s.ship, x: station.x - station.dockRadius + 60, y: station.y, vx: 0, vy: 0 },
  };
}
function approachState(): GameState {
  const s = lateState('active');
  return must({ ...s, flags: { ...s.flags, [`seen.${DOCK_NINE}`]: true } }, { type: 'SelectTarget', target: DOCK_NINE });
}

const VIEWS = [
  { name: 'phone-844x390', width: 844, height: 390, dpr: 3, touch: true },
  { name: 'pc-1280x720', width: 1280, height: 720, dpr: 1, touch: false },
] as const;
type View = (typeof VIEWS)[number];

async function waitFor(server: ChildProcess): Promise<void> {
  for (let i = 0; i < 120; i++) {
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

/** Swap the two content modules in this context (browser only). */
async function routeContent(ctx: BrowserContext): Promise<void> {
  const missions = JSON.parse(readFileSync(join(ROOT, 'content/missions.json'), 'utf8')) as { missions: unknown[] };
  missions.missions.push(STAND_IN);
  const js = (data: unknown): string => `export default ${JSON.stringify(data)};\n`;
  await ctx.route(/\/content\/missions\.json(\?.*)?$/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: js(missions) }));
  await ctx.route(/\/content\/finale\.json(\?.*)?$/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: js(TEST_WORDS) }));
}

async function open(ctx: BrowserContext, state: GameState, errors: string[], missing: string[], reduce = false): Promise<Page> {
  const checked = decodeSave(encodeSave(state, 1000, Date.now(), content), patched);
  if (!checked.ok) throw new Error(`the QA save does not load: ${checked.code} ${checked.detail}`);
  await routeContent(ctx);
  const first = await ctx.newPage();
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 120_000 });
  const save = encodeSave(state, 1000, Date.now(), content);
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
    if (r.status() >= 400) (/\/voice\/finale\./.test(r.url()) ? missing : errors).push(`${r.status()} ${r.url()}`);
  });
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text());
  });
  await page.goto(`${BASE}?e2e=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 120_000 });
  await page.waitForFunction(() => document.body.dataset['monitorFx'] === undefined, null, { timeout: 10_000 }).catch(() => undefined);
  await page.waitForTimeout(800);
  return page;
}

const press = async (page: Page, v: View, selector: string): Promise<void> => (v.touch ? page.tap(selector) : page.click(selector));
const newContext = (browser: Browser, v: View): Promise<BrowserContext> => browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.dpr, hasTouch: v.touch, isMobile: v.touch });
type Probe = { tick: number; dockedAt: string | null; missions: { completed: string[] } };
const stateJson = (page: Page): Promise<string> => page.evaluate(() => JSON.stringify((window as unknown as { beltbornState: () => unknown }).beltbornState()));
const probe = async (page: Page): Promise<Probe> => JSON.parse(await stateJson(page)) as Probe;
const card = (page: Page): Promise<string | null> => page.evaluate(() => {
  const n = document.getElementById('finale');
  return n && !n.hidden ? (n.dataset['card'] ?? null) : null;
});

/** Every visible part of the scene inside the screen (nothing cut off at the edges). */
async function fits(page: Page, v: View, what: string): Promise<void> {
  const out = await page.evaluate(([w, h]) => {
    const bad: string[] = [];
    for (const n of document.querySelectorAll<HTMLElement>('#finale .fn-top button, #finale .fn-card > *, #finale .fn-card button, #finale .fn-stats, #finale .fn-caption, #finale .fn-line')) {
      if (n.closest('[hidden]')) continue;
      const r = n.getBoundingClientRect();
      if (r.width === 0) continue;
      if (r.left < -0.5 || r.top < -0.5 || r.right > w! + 0.5 || r.bottom > h! + 0.5) bad.push(`${n.className || n.tagName} ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.right)}x${Math.round(r.bottom)}`);
    }
    return bad;
  }, [v.width, v.height]);
  check(out.length === 0, `${v.name}: ${what} fits the screen${out.length ? ` (${out.join('; ')})` : ''}`);
}

async function eventPath(browser: Browser, v: View, dir: string, errors: string[], missing: string[]): Promise<void> {
  const ctx = await newContext(browser, v);
  const page = await open(ctx, approachState(), errors, missing);
  const label = await page.evaluate(() => (document.getElementById('btn-action') as HTMLElement | null)?.innerText.trim() ?? '');
  check(/DOCK/i.test(label), `${v.name}: DOCK offered beside Dock Nine (${label})`);
  check((await card(page)) === null, `${v.name}: no scene before 8.3 completes`);
  await press(page, v, '#btn-action');
  await page.waitForFunction(() => { const n = document.getElementById('finale'); return n !== null && !n.hidden; }, null, { timeout: 20_000 });
  const opened = await probe(page);
  check(opened.missions.completed.includes('mission.ch8.future-of-the-reach'), `${v.name}: docking completed 8.3 and the scene opened on MissionCompleted`);
  await page.waitForTimeout(700);
  const before = await stateJson(page);
  check((await card(page)) === 'rock', `${v.name}: the scene opens on the first rock`);
  const parts = await page.locator('#finale .fn-rock-art canvas').count();
  check(parts >= 7, `${v.name}: the rock card draws the rock, the beacon and the five buildings (${parts} sprites)`);
  const caption = await page.evaluate(() => document.querySelector('#finale .fn-caption')?.textContent ?? '');
  check(/This is where you started/.test(caption), `${v.name}: PIP's line shows over the rock`);
  await fits(page, v, 'the rock card');
  const drift = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#finale .fn-tile, #finale .fn-rock-art')].map((n) => getComputedStyle(n).animationName));
  check(drift.length > 0 && drift.every((a) => a === 'fn-drift' || a === 'fn-bob'), `${v.name}: with motion on, the sky drifts and the rock bobs (${[...new Set(drift)].join(', ')})`);
  await page.screenshot({ path: join(dir, '1-rock.png') });
  await press(page, v, '#finale-next');
  await page.waitForTimeout(1300);
  check((await card(page)) === 'fleet', `${v.name}: Next shows the fleet`);
  const ships = await page.evaluate(() => [...document.querySelectorAll('#finale .fn-ship b')].map((b) => b.textContent));
  say(`  fleet: ${ships.join(', ')}`);
  check(ships.length === 5 && ships[1] === 'Long Promise', `${v.name}: five ships, the flown one first, then the capital`);
  await fits(page, v, 'the fleet card');
  await page.screenshot({ path: join(dir, '2-fleet.png') });
  await press(page, v, '#finale-next');
  await page.waitForTimeout(600);
  check((await card(page)) === 'numbers', `${v.name}: Next shows the numbers`);
  const focus = await page.evaluate(() => document.activeElement?.id ?? '');
  check(focus === 'finale-back', `${v.name}: Back to the Reach has the default focus (${focus})`);
  const skipHidden = await page.evaluate(() => (document.getElementById('finale-skip') as HTMLElement).hidden);
  check(skipHidden, `${v.name}: Skip gives way to Back to the Reach on the numbers`);
  const rows = await page.evaluate(() => [...document.querySelectorAll('#finale .fn-stats dt')].map((d) => `${d.textContent}: ${d.nextElementSibling?.textContent}`));
  say(`  numbers: ${rows.join(' | ')}`);
  check(rows.some((r) => r === 'Credits: 184,250 Cr') && rows.some((r) => r.startsWith('Ships: 5 (1 capital)')), `${v.name}: the numbers come from the save`);
  await fits(page, v, 'the numbers card');
  await page.screenshot({ path: join(dir, '3-numbers.png') });
  await press(page, v, '#finale-hear');
  await page.waitForTimeout(500);
  check((await card(page)) === 'mara', `${v.name}: Hear Mara plays her retrospective`);
  const line = await page.evaluate(() => document.querySelector('#finale .fn-line')?.textContent ?? '');
  check(line === 'When we first met, you were trying to register a rock.', `${v.name}: her first line is the opening`);
  await fits(page, v, "Mara's card");
  await page.screenshot({ path: join(dir, '4-mara.png') });
  await press(page, v, '#finale-next');
  await page.waitForTimeout(300);
  const second = await page.evaluate(() => document.querySelector('#finale .fn-mara')?.getAttribute('data-line'));
  check(second === 'crown-hold', `${v.name}: Next moves to her next line for this save (${second})`);
  await press(page, v, '#finale-skip');
  await page.waitForTimeout(300);
  check((await card(page)) === 'numbers', `${v.name}: Skip leaves Mara for the numbers`);
  const after = await stateJson(page);
  check(after === before, `${v.name}: the state is the same before and after every tap in the scene`);
  await press(page, v, '#finale-back');
  await page.waitForTimeout(400);
  check((await card(page)) === null, `${v.name}: Back to the Reach closes the scene`);
  const t0 = (await probe(page)).tick;
  await page.waitForTimeout(1200);
  const back = await probe(page);
  check(back.tick > t0 && back.dockedAt === 'station.anchor.dock-nine', `${v.name}: the game runs on, docked at Dock Nine (tick ${t0} to ${back.tick})`);
  await page.screenshot({ path: join(dir, '5-back-to-the-reach.png') });
  await ctx.close();
}

async function replayPath(browser: Browser, v: View, dir: string, errors: string[], missing: string[]): Promise<void> {
  // Before 8.3: no Story tab.
  {
    const ctx = await newContext(browser, v);
    const page = await open(ctx, approachState(), errors, missing);
    await press(page, v, '#btn-pause');
    await page.waitForTimeout(400);
    await press(page, v, '#btn-journal');
    await page.waitForTimeout(400);
    check((await page.locator('#journal-tab-story').count()) === 0, `${v.name}: no Story tab in the Journal before 8.3`);
    await ctx.close();
  }
  const ctx = await newContext(browser, v);
  const page = await open(ctx, lateState('done'), errors, missing, true);
  check(await page.evaluate(() => document.body.classList.contains('reduce-motion')), `${v.name}: Reduce motion is on`);
  await press(page, v, '#btn-pause');
  await page.waitForTimeout(400);
  await press(page, v, '#btn-journal');
  await page.waitForTimeout(400);
  check((await page.locator('#journal-tab-story').count()) === 1, `${v.name}: the Journal has a Story tab after 8.3`);
  await press(page, v, '#journal-tab-story');
  await page.waitForTimeout(400);
  if (v.touch && (await page.locator('#btn-finale-replay').isHidden())) {
    await press(page, v, '[data-story="finale"]');
    await page.waitForTimeout(300);
  }
  await page.screenshot({ path: join(dir, '6-journal-story.png') });
  const before = await stateJson(page);
  await press(page, v, '#btn-finale-replay');
  await page.waitForTimeout(900);
  check((await card(page)) === 'rock', `${v.name}: Watch again replays the scene`);
  const moving = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#finale *')].filter((n) => getComputedStyle(n).animationName !== 'none').map((n) => n.className));
  check(moving.length === 0, `${v.name}: under Reduce motion nothing animates${moving.length ? ` (${moving.join(', ')})` : ''}`);
  await page.screenshot({ path: join(dir, '7-replay-still.png') });
  await press(page, v, '#finale-skip');
  await page.waitForTimeout(200);
  await press(page, v, '#finale-back');
  await page.waitForTimeout(300);
  check((await card(page)) === null && (await page.locator('#journal-tab-story').count()) === 1, `${v.name}: Back to the Reach returns to the Journal`);
  check((await stateJson(page)) === before, `${v.name}: the replay changed nothing`);
  await ctx.close();
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const server = spawn(join(ROOT, 'node_modules/.bin/vite'), ['--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore' });
  const browser = await chromium.launch();
  try {
    await waitFor(server);
    for (const v of VIEWS) {
      const dir = join(OUT, v.name);
      mkdirSync(dir, { recursive: true });
      const errors: string[] = [];
      const missing: string[] = [];
      say(`== ${v.name}`);
      await eventPath(browser, v, dir, errors, missing);
      await replayPath(browser, v, dir, errors, missing);
      check(errors.length === 0, `${v.name}: no page errors${errors.length ? ` (${[...new Set(errors)].join(' | ')})` : ''}`);
      say(`  missing voice clips for the test lines (expected until T6 renders them): ${[...new Set(missing.map((m) => m.replace(/^.*\/voice\//, '')))].join(', ') || 'none requested'}`);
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
