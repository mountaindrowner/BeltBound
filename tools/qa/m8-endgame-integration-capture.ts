/**
 * node tools/qa/m8-endgame-integration-capture.ts   (requires `npm run art:compile`; starts its own Vite dev server)
 *
 * Focused browser evidence for ticket Z1 M8-ENDGAME-INTEGRATION (not `npm run qa:capture`): headless Chromium at a
 * landscape phone (844x390, touch, 3 device pixels per CSS pixel) and a PC window (1280x720), on the SHIPPED content.
 * Every state starts from the v38 finale fixture (`tests/fixtures/save-v38-finale-done-at-dock-nine.json`, schema 39
 * on load: licence ending, charter signed, docked at Dock Nine) and is driven by commands, with these QA shortcuts
 * (named in capture-log.txt): the Homecoming showcase's 20 plates put in the first claim's storage (as B1's capture);
 * relics put in the hold for the restore and the cutter's goods in the claim's storage (as B2's); for the livery and
 * decal shots only, the unlock flags of the liveries and decals not earned on this route (Broken Oath, A Name on the
 * Hull, the five mastery goals) set in the state before SetLivery and SetDecal are sent.
 *
 * To docs/testing/evidence/m8-endgame-integration/<view>/:
 * - 01-board: Station > Charter at Dock Nine after Homecoming, the licence's eight electives, The Licensed Lane at tier 1.
 * - 02-run: The Licensed Lane at tier 1 three flown minutes in (tools/balance/electives.ts's pilot): the run's box.
 * - 03-result: the same run won, docked at Dock Nine: the board's record and the first clear gone for tier 1.
 * - 04-restore: Archivist-7 at the first damaged copy, relics and credits aboard: Restore offered.
 * - 05-module-job: the first claim's yard after the restore, the resonance cutter queued (QueueModule).
 * - 06-charter: Journal > Charter after the run and the restore: the five mastery goals with true numbers.
 * - 07-exhibition: Journal > Story > The homecoming > Watch again: every ship painted in the livery it wears.
 * - 08-party, 08b-party-middle: Dock Nine with the party on, the toast to come: just out of the Long Arm (the save's
 *   heavy hull's berth), then in the party's open middle; the guests in a horseshoe below the bays, the lights on the lip.
 * - 09-pilot-card: the Ship page's Pilot card with the founder's title.
 * - 10-save-summary: the title screen's Continue with the pilot's title.
 * - 11-monument: the founder's trophy below the first claim's rock.
 * - 12-livery-<id> (and -zoom): the flown Jackal in each livery with a decal.
 * Checks to capture-log.txt. Browser emulation is not device verification (masterplan §16.1).
 *
 * The port: QA_PORT, else the first free one from 4410. A port that answers before the server starts is refused
 * (another worktree's capture server may hold it), and the server is confirmed to be this worktree's by serving back a
 * one-off token this run writes (`OWNER_FILE`, removed at the end).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { electiveQuote } from '../../src/domain/electives.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import type { GameState } from '../../src/domain/state.ts';
import { enterSector, visibleContacts } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { atArchivist, atClaim, giveStorage, withRelics } from '../../tests/integration/endgame-helpers.ts';
import { dockedAt, playElective } from '../balance/electives.ts';

const OWNER_FILE = 'docs/testing/evidence/m8-endgame-integration/capture-owner.txt';
const OWNER_TOKEN = `m8-endgame-integration ${process.pid} ${randomUUID()}`;
const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m8-endgame-integration');
const content = bundledContent();
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const NINE = 'sector.anchor.dock-nine';
const HOLLOW = 'sector.anchor.hollow-17';
const DOCK = 'station.anchor.dock-nine';
const HOME = 'mission.ch8.homecoming';
const LANE = 'elective.terminus.licensed-lane';
const CUTTER = 'plan.module.resonance-cutter';
/** The open middle of the party (content/sectors.json, M8-ENDGAME Z1). */
const PARTY = { x: 0, y: 70 } as const;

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

// ---------- States (commands, with the shortcuts in the header) ----------

let n = 0;
function must(s: GameState, body: Record<string, unknown>): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.z1.${n++}` } as unknown as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}
const calm = (s: GameState): GameState => ({ ...s, encounter: { ...s.encounter, nextSpawnTick: null } });
const tick = (s: GameState, k = 1): GameState => {
  let t = s;
  for (let i = 0; i < k; i++) t = stepWorld(content, calm(t), HOLD).state;
  return t;
};
/** Every lesson learned, no raid due, no call waiting. */
const quiet = (s: GameState): GameState => calm({ ...s, comms: [], tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } });

function v38(): GameState {
  const d = decodeSave(readFileSync(join(ROOT, 'tests/fixtures/save-v38-finale-done-at-dock-nine.json'), 'utf8').trim(), content);
  if (!d.ok) throw new Error(`v38: ${d.code}`);
  return quiet(tick(calm(d.value.state)));
}
/** Undocked and at rest at (x, y) in a sector, a few ticks on. */
function placed(s0: GameState, sector: string, x: number, y: number, heading = 0): GameState {
  let s = s0.dockedAt === null ? s0 : must(must(s0, { type: 'Undock' }), { type: 'SkipDocking' });
  if (s.sectorId !== sector) s = enterSector(content, s, sector, x, y, heading, []);
  return tick(calm({ ...s, ship: { ...s.ship, x, y, vx: 0, vy: 0, heading } }), 3);
}
/**
 * Talk to a contact from where it can be reached: a party guest from the party's middle side of it (its talking reach
 * less a margin), anyone else from just south-west of it.
 */
function talkTo(s0: GameState, sec: string, id: string, answers: readonly string[] = []): GameState {
  const c = content.sectors.get(sec)!.contacts.find((x) => x.id === id)!;
  let s: GameState;
  if (id.endsWith('-party')) {
    const d = Math.hypot(PARTY.x - c.x, PARTY.y - c.y) || 1;
    const k = Math.min(1, (c.talkRadius - 15) / d);
    s = placed(s0, sec, c.x + (PARTY.x - c.x) * k, c.y + (PARTY.y - c.y) * k);
  } else s = placed(s0, sec, c.x - 60, c.y + 40, 0);
  s = must(s, { type: 'Talk', contact: id });
  for (const a of answers) s = must(s, { type: 'ResolveChoice', dialogue: s.dialogue!.id, node: s.dialogue!.node, choice: a });
  return s;
}
const nine = (s: GameState): GameState => dockedAt(content, s, DOCK);
/** Out of the dock (the hub's pause button shows only in flight): below Dock Nine, clear of Mara (she stays on). */
const out = (s: GameState): GameState => placed(s, NINE, 60, 270);

/** Homecoming to the party (B1's capture route): Mara's offer, Hollow-17, the fleet on the board, home. */
function party(): GameState {
  let s = tick(talkTo(v38(), NINE, 'contact.mara-homecoming', ['yes', 'bye']), 2);
  s = quiet(tick(placed(s, HOLLOW, 0, 120), 2));
  s = nine(s);
  for (const hull of ['hull.union.kestrel', 'hull.vela.needle']) s = must(s, { type: 'BuyHull', hull });
  const kestrel = s.hangar.find((x) => x.hullId === 'hull.union.kestrel')!;
  const site = s.colonies[0]!.site;
  s = giveStorage(content, s, { 'resource.ferrite-plates': 20 }, site);
  s = must(s, { type: 'HireCaptain', ship: kestrel.id });
  s = must(s, { type: 'AssignJob', ship: kestrel.id, order: { kind: 'haul', resource: 'resource.ferrite-plates', site } });
  s = quiet(tick(s, 3));
  if (s.flags['side.homecoming.party'] !== true) throw new Error('the party did not start');
  return s;
}
/** The toast drunk: Homecoming done, the founder's title and livery worn, docked at Dock Nine. */
function homeDone(): GameState {
  let s = talkTo(party(), NINE, 'contact.mara-party', ['ready', 'drink']);
  s = quiet(tick(s, 2));
  if (!s.missions.completed.includes(HOME)) throw new Error('Homecoming did not complete');
  s = nine(s);
  s = must(s, { type: 'SetTitle', title: 'title.founder' });
  return must(s, { type: 'SetLivery', ship: s.activeShipId, livery: 'livery.founder' });
}
const laneRun = (maxMinutes?: number) => playElective(content, homeDone(), { elective: LANE, tier: 1, ...(maxMinutes === undefined ? {} : { maxMinutes }) });
function laneWon(): GameState {
  const r = laneRun();
  if (!r.won) throw new Error(`the Licensed Lane was not won (${r.reason})`);
  return quiet(nine(r.state));
}
function atRestore(): GameState {
  const s = must(atArchivist(content, withRelics(laneWon(), 20, 2)), { type: 'Talk', contact: 'contact.archivist-7' });
  if (s.dialogue?.node !== 'restore-1') throw new Error(`the Archivist opened at ${s.dialogue?.node}`);
  return s;
}
function restored(): GameState {
  const s = must(atRestore(), { type: 'ResolveChoice', dialogue: 'dialogue.archivist.archive', node: 'restore-1', choice: 'restore' });
  return must(s, { type: 'ResolveChoice', dialogue: 'dialogue.archivist.archive', node: 'restored', choice: 'bye' });
}
function atYard(): GameState {
  const s = giveStorage(content, atClaim(content, restored()), { ...content.shipyard.modules.get(CUTTER)!.materials });
  return must(s, { type: 'SelectTarget', target: 'site.anchor.first-claim' });
}
/** The other liveries and the decals unlocked (QA shortcut: their flags set), and the hangar's ships repainted. */
function dressed(): GameState {
  const unlock = ['side.broken-oath.done', 'side.name-on-hull.done', ...content.mastery.goals.map((g) => g.id)];
  let s: GameState = { ...homeDone(), flags: { ...homeDone().flags, ...Object.fromEntries(unlock.map((f) => [f, true as const])) } };
  const paint = ['livery.ragline', 'livery.registry', 'livery.founder'];
  s.hangar.filter((h) => h.station === DOCK).forEach((h, i) => {
    s = must(s, { type: 'SetLivery', ship: h.id, livery: paint[i % paint.length] });
  });
  return s;
}
const LIVERY_SHOTS: readonly [string, string][] = [
  ['livery.standard', 'decal.industrial'],
  ['livery.founder', 'decal.collector'],
  ['livery.ragline', 'decal.fleet'],
  ['livery.registry', 'decal.explorer'],
];
function wearing(livery: string, decal: string): GameState {
  let s = dressed();
  s = must(s, { type: 'SetLivery', ship: s.activeShipId, livery });
  s = must(s, { type: 'SetDecal', decal });
  // Open water north-west of the port, nose up.
  return placed(s, NINE, -700, -900);
}

// ---------- The shots ----------

type View = (typeof VIEWS)[number];
interface Shot {
  readonly name: string;
  readonly state: () => GameState;
  readonly title?: boolean;
  readonly waitMs?: number;
  readonly zoom?: boolean;
  readonly act?: (page: Page, v: View) => Promise<void>;
  readonly verify?: (page: Page, v: View) => Promise<void>;
}

const press = async (page: Page, v: View, selector: string): Promise<void> => {
  await page.waitForSelector(selector, { timeout: 15_000 });
  await (v.touch ? page.locator(selector).first().tap() : page.locator(selector).first().click());
  await page.waitForTimeout(350);
};
const body = (page: Page): Promise<string> => page.evaluate(() => document.body.innerText);
async function hub(page: Page, v: View, tab: string): Promise<void> {
  await press(page, v, '#btn-pause');
  await press(page, v, tab);
}
const lanePay = (): number => electiveQuote(content, homeDone(), LANE, 1, null, [])!.credits;

const SHOTS: readonly Shot[] = [
  {
    name: '01-board',
    state: homeDone,
    act: async (page, v) => {
      await press(page, v, '#tab-charter');
      await press(page, v, `[data-elective="${LANE}"]`);
      await press(page, v, '[data-tier="1"]');
    },
    verify: async (page, v) => {
      const listed = await page.locator('[data-elective]').count();
      check(listed === 8, `${v.name}: Dock Nine's board lists the licence's eight electives (${listed})`);
      const pay = await page.locator('[data-fact="Pay"]').first().innerText();
      check(pay.startsWith(`${lanePay().toLocaleString('en-US')} Cr`), `${v.name}: The Licensed Lane tier 1 pays the quote (${pay})`);
    },
  },
  {
    name: '02-run',
    state: () => quiet(laneRun(3).state),
    waitMs: 1500,
    verify: async (page, v) => {
      check((await page.locator('#elective-run').count()) === 1 && (await page.locator('#elective-run').isVisible()), `${v.name}: the run's box is on the HUD`);
      check(/Licensed Lane/i.test(await body(page)), `${v.name}: the box names The Licensed Lane`);
    },
  },
  {
    name: '03-result',
    state: laneWon,
    act: async (page, v) => {
      await press(page, v, '#tab-charter');
      await press(page, v, `[data-elective="${LANE}"]`);
      await press(page, v, '[data-tier="1"]');
    },
    verify: async (page, v) => {
      check(/won/i.test(await body(page)), `${v.name}: the board records the win`);
    },
  },
  {
    name: '04-restore',
    state: atRestore,
    act: async (page, v) => {
      for (let i = 0; i < 3 && (await page.locator('[data-choice="restore"]').count()) === 0; i++) await press(page, v, '#btn-continue');
    },
    verify: async (page, v) => {
      check((await page.locator('[data-choice="restore"]').count()) === 1, `${v.name}: Restore is offered at the first damaged copy`);
    },
  },
  {
    name: '05-module-job',
    state: atYard,
    act: async (page, v) => {
      await press(page, v, '#btn-action');
      await press(page, v, '#colony-tab-yard');
      await press(page, v, '#btn-yard-modules');
      await press(page, v, `[data-queue-module="${CUTTER}"]`);
    },
    verify: async (page, v) => {
      const job = await page.locator('[data-yard-job]').first().innerText();
      check(job.startsWith('Building '), `${v.name}: the cutter's job has its own row (${job.replace(/\s+/g, ' ').slice(0, 80)})`);
    },
  },
  {
    name: '06-charter',
    state: restored,
    act: async (page, v) => {
      await hub(page, v, '#btn-journal');
      await press(page, v, '#journal-tab-charter');
    },
    verify: async (page, v) => {
      const t = await body(page);
      check(content.mastery.goals.every((g) => t.includes(g.name)), `${v.name}: the five mastery goals are listed`);
    },
  },
  {
    name: '07-exhibition',
    state: () => out(dressed()),
    act: async (page, v) => {
      await hub(page, v, '#btn-journal');
      await press(page, v, '#journal-tab-story');
      await press(page, v, '[data-story="homecoming"]');
      await press(page, v, '#btn-exhibition-replay');
      await page.waitForTimeout(1500);
    },
    verify: async (page, v) => {
      const painted = await page.evaluate(() => [...document.querySelectorAll('#exhibition [data-livery-picture]')].map((x) => x.getAttribute('data-livery-picture')));
      check(painted.length >= 3 && new Set(painted).size >= 3, `${v.name}: the board paints its ships in their liveries (${painted.join(', ')})`);
    },
  },
  {
    name: '08-party',
    state: () => {
      // Just out of the Long Arm (where the save's heavy hull berths), as after an undock: the toast to come.
      const s = party();
      const st = content.sectors.get(NINE)!.stations.find((x) => x.id === DOCK)!;
      const arm = st.berths.find((b) => b.id === 'berth.dock-nine.long-arm')!;
      return { ...placed(s, NINE, st.x + arm.mouthX, st.y + arm.mouthY + 30, Math.PI), missions: { ...s.missions, pinned: HOME } };
    },
    waitMs: 2500,
    verify: async (page, v) => {
      check(/Hear Mara's toast/.test(await body(page)), `${v.name}: the toast is the objective`);
      const s = JSON.parse(await page.evaluate(() => JSON.stringify((window as unknown as { beltbornState: () => unknown }).beltbornState()))) as GameState;
      const guests = visibleContacts(content.sectors.get(NINE)!, s).filter((c) => c.id.endsWith('-party')).length;
      check(guests === 8, `${v.name}: Mara and the seven guests are out (${guests})`);
    },
  },
  {
    name: '08b-party-middle',
    state: () => {
      const s = party();
      return { ...placed(s, NINE, PARTY.x, PARTY.y), missions: { ...s.missions, pinned: HOME } };
    },
    waitMs: 2500,
  },
  {
    name: '09-pilot-card',
    state: () => out(homeDone()),
    act: async (page, v) => {
      await hub(page, v, '#btn-ship');
    },
    verify: async (page, v) => {
      check((await page.locator('#pilot-card-title').textContent()) === 'Founder', `${v.name}: the Pilot card shows the title`);
    },
  },
  {
    name: '10-save-summary',
    state: homeDone,
    title: true,
    verify: async (page, v) => {
      const t = await page.locator('#title-continue').innerText();
      check(t.includes('· Founder'), `${v.name}: Continue names the pilot's title (${t.replace(/\s+/g, ' ')})`);
    },
  },
  {
    name: '11-monument',
    state: () => {
      const s = homeDone();
      const site = content.sectors.get(NINE)!.claimSites.find((c) => c.id === 'site.anchor.first-claim')!;
      // West of the home rock, so the rock, the trophy below it and the ship share the view.
      return placed(s, NINE, site.x - 190, site.y + 50);
    },
    waitMs: 1500,
  },
  ...LIVERY_SHOTS.map(([livery, decal]): Shot => ({
    name: `12-${livery.replace('livery.', 'livery-')}`,
    state: () => wearing(livery, decal),
    waitMs: 1500,
    zoom: true,
    verify: async (page, v) => {
      const s = JSON.parse(await page.evaluate(() => JSON.stringify((window as unknown as { beltbornState: () => unknown }).beltbornState()))) as GameState;
      check(s.livery === livery && s.pilot.decal === decal, `${v.name}: the flown ship wears ${livery} with ${decal}`);
    },
  })),
];

const VIEWS = [
  { name: 'phone-844x390', width: 844, height: 390, dpr: 3, touch: true },
  { name: 'pc-1280x720', width: 1280, height: 720, dpr: 1, touch: false },
] as const;

// ---------- The server (a port of our own) ----------

/** Free now: nothing answers on it and we can bind it. */
async function portFree(port: number): Promise<boolean> {
  try {
    await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(800) });
    return false;
  } catch {
    // nothing answered
  }
  return new Promise((done) => {
    const srv = createServer();
    srv.once('error', () => done(false));
    srv.listen(port, '127.0.0.1', () => srv.close(() => done(true)));
  });
}
async function pickPort(): Promise<number> {
  const asked = process.env['QA_PORT'];
  if (asked !== undefined) {
    const port = Number(asked);
    if (!(await portFree(port))) throw new Error(`port ${port} is busy (another capture server?): refusing it`);
    return port;
  }
  for (let port = 4410; port < 4470; port++) if (await portFree(port)) return port;
  throw new Error('no free port from 4410 to 4469');
}
async function waitFor(server: ChildProcess, base: string): Promise<void> {
  for (let i = 0; i < 240; i++) {
    if (server.exitCode !== null) throw new Error(`vite exited (code ${server.exitCode})`);
    try {
      if ((await fetch(base)).ok) break;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  // Ours: a one-off token this run wrote into this worktree, served back by the server we started (a static file, so it
  // never joins the page's module graph and no edit elsewhere reloads the page).
  const served = await (await fetch(`${base}${OWNER_FILE}`)).text();
  if (served.trim() !== OWNER_TOKEN || server.exitCode !== null) throw new Error(`the server on ${base} is not this worktree's`);
}

const newContext = (browser: Browser, v: View): Promise<BrowserContext> => browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.dpr, hasTouch: v.touch, isMobile: v.touch });

async function open(base: string, ctx: BrowserContext, state: GameState, title: boolean, v: View, errors: string[]): Promise<Page> {
  const save = encodeSave(state, 1000, Date.now() - 4 * 60_000, content);
  const checked = decodeSave(save, content);
  if (!checked.ok) throw new Error(`the QA save does not load: ${checked.code} ${checked.detail}`);
  const first = await ctx.newPage();
  await first.goto(`${base}?e2e=1`);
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
  await page.goto(`${base}?e2e=1${title ? '&intro=1' : ''}`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 120_000 });
  if (title) {
    await page.waitForSelector('#title-press:not([hidden])', { timeout: 30_000 });
    await (v.touch ? page.tap('#title-press') : page.click('#title-press'));
    await page.waitForSelector('#title-continue', { timeout: 10_000 });
  }
  await page.waitForTimeout(1200);
  return page;
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(ROOT, OWNER_FILE), `${OWNER_TOKEN}\n`);
  const port = await pickPort();
  const base = `http://127.0.0.1:${port}/`;
  const vite = join(dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin/vite.js');
  const server = spawn(process.execPath, [vite, '--port', String(port), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  say(`server: vite pid ${server.pid} on ${base}`);
  const browser = await chromium.launch();
  const states = new Map<string, GameState>();
  try {
    await waitFor(server, base);
    say(`PASS the server on ${base} is this worktree's (pid ${server.pid})`);
    say('QA shortcuts: the showcase plates in storage (party), relics in the hold (04-06), the cutter goods in storage (05), the unlock flags for liveries and decals not earned on this route (07, 12)');
    for (const v of VIEWS) {
      if (process.env['QA_ONLY'] && !v.name.startsWith(process.env['QA_ONLY'])) continue;
      const dir = join(OUT, v.name);
      mkdirSync(dir, { recursive: true });
      const errors: string[] = [];
      say(`== ${v.name}`);
      for (const shot of SHOTS) {
        if (process.env['QA_SHOT'] && !process.env['QA_SHOT'].split(',').some((p) => shot.name.startsWith(p))) continue;
        const ctx = await newContext(browser, v);
        try {
          if (!states.has(shot.name)) states.set(shot.name, shot.state());
          const page = await open(base, ctx, states.get(shot.name)!, shot.title === true, v, errors);
          await page.waitForTimeout(shot.waitMs ?? 0);
          await shot.act?.(page, v);
          await page.waitForTimeout(500);
          await page.screenshot({ path: join(dir, `${shot.name}.png`) });
          if (shot.zoom) {
            const half = v.touch ? 70 : 110;
            await page.screenshot({ path: join(dir, `${shot.name}-zoom.png`), clip: { x: v.width / 2 - half, y: v.height / 2 - half, width: half * 2, height: half * 2 } });
          }
          await shot.verify?.(page, v);
          say(`  ${shot.name}: ${(await body(page)).replace(/\s+/g, ' ').slice(0, 240)}`);
        } catch (e) {
          await ctx.pages().at(-1)?.screenshot({ path: join(dir, `${shot.name}.failed.png`) }).catch(() => undefined);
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
    rmSync(join(ROOT, OWNER_FILE), { force: true });
  }
  say(problems.length === 0 ? 'ALL PASS' : `${problems.length} FAILED`);
  writeFileSync(join(OUT, process.env['QA_SHOT'] || process.env['QA_ONLY'] ? 'capture-log.partial.txt' : 'capture-log.txt'), `${log.join('\n')}\n`);
  if (problems.length > 0) process.exitCode = 1;
}

await main();
