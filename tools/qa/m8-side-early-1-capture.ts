/**
 * node tools/qa/m8-side-early-1-capture.ts   (requires `npm run art:compile`; starts its own Vite dev server)
 *
 * Focused browser evidence for M8-SIDE-EARLY-1 (ticket C1, the six early side quests), not `npm run qa:capture`.
 * Headless Chromium at a landscape phone (844x390, touch, 3 device pixels per CSS pixel) and a PC window (1280x720).
 * Each shot loads a dev save made here from the chapter 6 fixture (tests/fixtures/save-v37-chapter-six-done-at-farwatch.json,
 * one tick on, so all six quests are leads), with the quest set at the stage shown and the ship put where the moment
 * happens; conversations are opened with the game's own commands before the save is written. The quests themselves
 * are played through by tests/integration/side-quests-early-1.test.ts. Nothing on disk changes but the captures.
 *
 * To docs/testing/evidence/m8-side-early-1/<view>/ (QA_OUT: another folder under the repository):
 * - 00-journal-leads: the Journal with the six new leads (none pinned).
 * - 14-1-pod: Last Shift, the search stage, beside Agnes Tull's lifepod in the Shale Belt.
 * - 14-2-home: Mara with Agnes brought home: the logs' two routes (Union, Brrk).
 * - 15-1-reading: Brrk's fortune read out, the translator's clarification.
 * - 24-1-great-vent: A Better Beam's hot stage at the great vent in the Ember Ring.
 * - 24-2-verdict: Tikk asking for the verdict (cool or hot).
 * - 25-1-deliver: Debt of Steel, the wire sold: Tikk closing the debt.
 * - 34-1-names: Sorrel reading the freighter's three names (claim, sister, buy).
 * - 35-1-run: A Quiet Crossing's run, twenty seconds in, a corvette out.
 * - 35-2-declare: Inspector Varga's declaration with the crates aboard.
 * Checks to capture-log.txt. Browser emulation is not device verification (masterplan §16.1). QA_PORT (4397); it stops if the port is
 * already taken, so it never photographs another checkout's game.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import type { GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, process.env['QA_OUT'] ?? 'docs/testing/evidence/m8-side-early-1');
const PORT = Number(process.env['QA_PORT'] ?? 4397);
const BASE = `http://127.0.0.1:${PORT}/`;
const content = bundledContent();
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const V37 = join(ROOT, 'tests/fixtures/save-v37-chapter-six-done-at-farwatch.json');
const DOCK_NINE = 'sector.anchor.dock-nine';
const SHALE = 'sector.anchor.shale-belt';
const FOUNDRY = 'sector.cinder.foundry-exchange';
const EMBER = 'sector.cinder.ember-ring';
const FREEPORT = 'sector.drift.freeport';
const CROSSING = 'sector.kepler.narrow-crossing';
const RUN = 'run.kepler.quiet-crossing';
const BELLS = 'resource.bell-crate';
const SIX = ['mission.ch1.last-shift', 'mission.ch1.tiny-fortune', 'mission.ch2.better-beam', 'mission.ch2.debt-of-steel', 'mission.ch3.name-on-hull', 'mission.ch3.quiet-crossing'];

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
  const r = applyCommand(content, s, { ...body, id: `qa.m8-side-early-1.${n++}` } as unknown as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}
const calm = (s: GameState): GameState => ({ ...s, encounter: { ...s.encounter, nextSpawnTick: null } });
const tick = (s: GameState, k = 1, input: (x: GameState) => FlightInput = () => HOLD): GameState => {
  let t = s;
  for (let i = 0; i < k; i++) t = stepWorld(content, calm(t), input(t)).state;
  return t;
};
const contact = (sec: string, id: string) => content.sectors.get(sec)!.contacts.find((c) => c.id === id)!;
const landmark = (sec: string, id: string) => content.sectors.get(sec)!.landmarks.find((l) => l.id === id)!;

/** The chapter 6 save one tick on, its waiting calls set aside (all six quests are leads). Built once. */
let fixture: GameState | null = null;
function base(): GameState {
  if (fixture !== null) return fixture;
  const d = decodeSave(readFileSync(V37, 'utf8').trim(), content);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  fixture = { ...tick(d.value.state), comms: [] };
  return fixture;
}
/** In a sector at (x, y), undocked, the quest at the named stage (and pinned), with these flags set. */
function placed(sector: string, x: number, y: number, mission: string | null, stage: string | null, flags: readonly string[] = [], heading = 0): GameState {
  let s = base();
  s = { ...s, flags: { ...s.flags, ...Object.fromEntries(flags.map((f) => [f, true])) } };
  s = enterSector(content, { ...s, dockedAt: null }, sector, x, y, heading, []);
  s = { ...s, comms: [], ship: { ...s.ship, x, y, vx: 0, vy: 0, heading } };
  if (mission !== null && stage !== null) {
    const index = content.missions.get(mission)!.stages.findIndex((st) => st.id === stage);
    const active = s.missions.active[mission]!;
    s = { ...s, missions: { ...s.missions, pinned: mission, active: { ...s.missions.active, [mission]: { ...active, stage: index } } } };
  }
  return tick(s, 2);
}
const talkTo = (s: GameState, sec: string, id: string, answers: readonly string[] = []): GameState => {
  const c = contact(sec, id);
  let t = { ...s, ship: { ...s.ship, x: c.x - 60, y: c.y + 40, vx: 0, vy: 0 } };
  t = must(t, { type: 'Talk', contact: id });
  for (const a of answers) t = must(t, { type: 'ResolveChoice', dialogue: t.dialogue!.id, node: t.dialogue!.node, choice: a });
  return t;
};
/** Pages before a node's last (where its choices are). */
const pagesOf = (dialogue: string, node: string): number => content.dialogues.get(dialogue)!.nodes[node]!.text.split('\n\n').length - 1;

/** A Quiet Crossing's run, twenty seconds in: the crates aboard and the run armed (as Vess's TAKE leaves them; the
 * test plays that choice), then flown from the start ring. */
function running(): GameState {
  const def = content.scenarios.runs.get(RUN)!;
  let s = placed(CROSSING, def.start.x - 200, def.start.y, SIX[5]!, 'cross', ['side.quiet-crossing.accepted']);
  s = { ...s, cargo: { ...s.cargo, [BELLS]: 4 }, flags: { ...s.flags, 'side.quiet-crossing.accepted': true }, scenarios: { ...s.scenarios, runs: [{ id: RUN, status: 'armed', waypoint: 0, lock: 0, startedTick: 0, launched: 0 }] } };
  const toward = (x: GameState): FlightInput => {
    const r = x.scenarios.runs.find((y) => y.id === RUN);
    const wp = r === undefined || r.status === 'armed' ? def.start : def.waypoints[r.waypoint]!;
    const dx = wp.x - x.ship.x;
    const dy = wp.y - x.ship.y;
    const d = Math.hypot(dx, dy) || 1;
    return { thrust: { x: dx / d, y: dy / d }, brake: false };
  };
  return tick(s, 26 * 30, toward);
}

interface Shot { readonly name: string; readonly state: () => GameState; readonly waitMs?: number; readonly expect?: RegExp; readonly pages?: number; readonly journal?: boolean }

const POD = landmark(SHALE, 'landmark.shale.last-shift-pod');
const SHOTS: readonly Shot[] = [
  { name: '00-journal-leads', state: () => placed(DOCK_NINE, 300, 420, null, null), journal: true, expect: /Last Shift/ },
  { name: '14-1-pod', state: () => must(placed(SHALE, POD.x - 220, POD.y + 40, SIX[0]!, 'search', ['side.last-shift.accepted'], 0.2), { type: 'SelectTarget', target: POD.id }), waitMs: 1200, expect: /Find her pod|lifepod/ },
  { name: '14-2-home', state: () => talkTo(placed(DOCK_NINE, 300, 420, SIX[0]!, 'logs', ['side.last-shift.accepted', 'scanned.landmark.shale.last-shift-pod', 'rescued.landmark.shale.last-shift-pod']), DOCK_NINE, 'contact.mara-last-shift'), pages: pagesOf('dialogue.mara.last-shift', 'home'), expect: /Union/ },
  { name: '15-1-reading', state: () => talkTo(placed(DOCK_NINE, -300, 300, null, null), DOCK_NINE, 'contact.brrk-fortune', ['buy']), expect: /TRANSLATOR/ },
  { name: '24-1-great-vent', state: () => placed(EMBER, 3600, 2230, SIX[2]!, 'hot', ['side.better-beam.accepted'], 0), waitMs: 1500, expect: /great vent/i },
  { name: '24-2-verdict', state: () => talkTo(placed(FOUNDRY, 300, 450, SIX[2]!, 'verdict', ['side.better-beam.accepted', 'side.better-beam.tested']), FOUNDRY, 'contact.tikk-beam'), pages: pagesOf('dialogue.tikk.better-beam', 'verdict'), expect: /Tikk/ },
  { name: '25-1-deliver', state: () => talkTo(placed(FOUNDRY, 520, 260, SIX[3]!, 'deliver', ['side.debt-of-steel.accepted', 'side.debt-of-steel.sourced']), FOUNDRY, 'contact.tikk-steel'), pages: pagesOf('dialogue.tikk.debt-of-steel', 'deliver'), expect: /Tikk/ },
  { name: '34-1-names', state: () => talkTo(placed(FREEPORT, -480, 320, SIX[4]!, 'claim', ['side.name-on-hull.accepted', 'scanned.landmark.impound-row', 'side.name-on-hull.read']), FREEPORT, 'contact.sorrel-registry'), pages: pagesOf('dialogue.sorrel.name-on-hull', 'names'), expect: /Other Sock|Odd Socks/ },
  { name: '35-1-run', state: running, waitMs: 1500, expect: /Run · lock/ },
  { name: '35-2-declare', state: () => { const s = placed(CROSSING, -500, 600, SIX[5]!, 'cross', ['side.quiet-crossing.accepted']); return talkTo({ ...s, cargo: { ...s.cargo, [BELLS]: 4 } }, CROSSING, 'contact.varga-crossing'); }, pages: pagesOf('dialogue.varga.quiet-crossing', 'declare'), expect: /3,000/ },
];

const VIEWS = [
  { name: 'phone-844x390', width: 844, height: 390, dpr: 3, touch: true },
  { name: 'pc-1280x720', width: 1280, height: 720, dpr: 1, touch: false },
] as const;
type View = (typeof VIEWS)[number];

/** Refuses a port something else already serves: that would be another checkout's game, not this one. */
function portFree(port: number): Promise<boolean> {
  return new Promise((done) => {
    const probe = createServer();
    probe.once('error', () => done(false));
    probe.listen(port, '127.0.0.1', () => probe.close(() => done(true)));
  });
}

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
const press = async (page: Page, v: View, selector: string): Promise<void> => (v.touch ? page.tap(selector) : page.click(selector));
const visibleText = (page: Page): Promise<string> => page.evaluate(() => document.body.innerText);

/** The quests in the domain, before any picture. */
function domainChecks(): void {
  const s = base();
  check(SIX.every((id) => s.missions.active[id] !== undefined && content.missions.get(id)!.stages[s.missions.active[id]!.stage]!.lead), 'domain: the chapter 6 save has all six quests as leads');
  check(!SIX.includes(s.missions.pinned ?? ''), 'domain: no lead is pinned');
  const r = running();
  const run = r.scenarios.runs.find((x) => x.id === RUN);
  check(run?.status === 'running' && run.launched >= 1, `domain: the quiet crossing is running with a corvette out (${run ? `${run.status}, waypoint ${run.waypoint}, ${run.launched} out, lock ${run.lock}` : 'none'})`);
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  domainChecks();
  if (!(await portFree(PORT))) throw new Error(`port ${PORT} is already in use; set QA_PORT to a free port`);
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
        const ctx = await newContext(browser, v);
        const page = await open(ctx, shot.state(), errors);
        await page.waitForTimeout(shot.waitMs ?? 600);
        if (shot.journal) {
          // The menu (pause), then its Journal tab.
          await press(page, v, '#btn-pause');
          await page.waitForTimeout(400);
          await press(page, v, '#btn-journal');
          await page.waitForTimeout(700);
        }
        for (let k = 0; k < (shot.pages ?? 0); k++) {
          await press(page, v, '#btn-continue');
          await page.waitForTimeout(400);
        }
        const text = await visibleText(page);
        if (shot.expect) check(shot.expect.test(text), `${v.name}: ${shot.name} shows ${shot.expect}`);
        await page.screenshot({ path: join(dir, `${shot.name}.png`) });
        say(`  ${shot.name}: ${text.replace(/\s+/g, ' ').slice(0, 220)}`);
        await ctx.close();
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
