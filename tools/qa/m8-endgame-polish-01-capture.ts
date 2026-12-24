/**
 * node tools/qa/m8-endgame-polish-01-capture.ts   (requires `npm run art:compile`; starts its own Vite dev server)
 *
 * Focused browser evidence for ticket M8-ENDGAME-POLISH-01 (not `npm run qa:capture`), copied from Z1's
 * tools/qa/m8-endgame-integration-capture.ts: headless Chromium at a landscape phone (844x390, touch, 3 device pixels
 * per CSS pixel) and a PC window (1280x720), on the SHIPPED content. Every state starts from the v38 finale fixture
 * (`tests/fixtures/save-v38-finale-done-at-dock-nine.json`) and is driven by commands, with Z1's QA shortcuts (the
 * showcase plates in storage for the party; the unlock flags of liveries not earned on this route set before
 * SetLivery) and one of this ticket's: the Tiny Fortune lead's flag set on the party save (06), so the fortunes desk is
 * open while the party is on.
 *
 * To docs/testing/evidence/m8-endgame-polish-01/<view>/:
 * - 01-board-haul: Station > Charter at Dock Nine after Homecoming, The Procession Haul at tier 1: the fit line.
 * - 02-run: The Licensed Lane at tier 1 three flown minutes in (the balance pilot): the escort clear of the convoy.
 * - 03-ship-page-ragline: the Ship page with the flown ship (the save's Bastion) in Ragline black.
 * - 04-workshop-ragline: Station > Workshop, the same ship in its livery.
 * - 05-party, 05b-party-middle: the party on, from just out of the Long Arm and from the open middle.
 * - 06-fortune-desk, 06b-party-with-fortune: the Tiny Fortune lead open during the party: the desk west of the party,
 *   and the party's middle with the lead open (the desk not at the circle).
 * - 07-after-toast: after the toast, just south of the party's middle: the guests gone, Mara back at her own spot.
 * - 08-title-continue: the title screen's Continue on the after-toast save.
 * - 09-livery-ragline (and -zoom): the flown Bastion in Ragline black in open space.
 * Checks to capture-log.txt. Browser emulation is not device verification (masterplan §16.1).
 *
 * The port: QA_PORT, else the first free one from 4410; the server is confirmed to be this worktree's by a one-off
 * token (`OWNER_FILE`, removed at the end).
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
import type { FlightInput } from '../../src/domain/flight.ts';
import type { GameState } from '../../src/domain/state.ts';
import { allyDef } from '../../src/domain/scenarios.ts';
import { enterSector, visibleContacts } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { giveStorage } from '../../tests/integration/endgame-helpers.ts';
import { dockedAt, playElective } from '../balance/electives.ts';

const OWNER_FILE = 'docs/testing/evidence/m8-endgame-polish-01/capture-owner.txt';
const OWNER_TOKEN = `m8-endgame-polish-01 ${process.pid} ${randomUUID()}`;
const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m8-endgame-polish-01');
const content = bundledContent();
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const NINE = 'sector.anchor.dock-nine';
const HOLLOW = 'sector.anchor.hollow-17';
const DOCK = 'station.anchor.dock-nine';
const HOME = 'mission.ch8.homecoming';
const LANE = 'elective.terminus.licensed-lane';
const HAUL = 'elective.pale.procession-haul';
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
  const r = applyCommand(content, s, { ...body, id: `qa.polish01.${n++}` } as unknown as Command);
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

const stateOf = async (page: Page): Promise<GameState> => JSON.parse(await page.evaluate(() => JSON.stringify((window as unknown as { beltbornState: () => unknown }).beltbornState()))) as GameState;
/** The party on, the Tiny Fortune lead open (QA shortcut: its flag set), as on a save that never took Brrk's job. */
const partyWithFortune = (): GameState => {
  const s = party();
  return { ...s, flags: { ...s.flags, 'side.tiny-fortune.lead': true } };
};
/** Ragline black on the flown ship (and the hangar dressed as Z1's shots). */
const ragline = (): GameState => {
  const s = dressed();
  return must(s, { type: 'SetLivery', ship: s.activeShipId, livery: 'livery.ragline' });
};
/** Closest the ship's hull comes to a convoy freighter's, edge to edge, in this state. */
function convoyGap(s: GameState): number | null {
  let gap: number | null = null;
  const mine = content.hulls.get(s.hullId)!.collisionRadius;
  for (const c of s.scenarios.convoys) {
    const def = content.scenarios.convoys.get(c.id)!;
    for (const ship of c.ships) {
      const r = allyDef(def, ship.id)?.collisionRadius ?? 0;
      const g = Math.hypot(ship.x - s.ship.x, ship.y - s.ship.y) - mine - r;
      gap = gap === null ? g : Math.min(gap, g);
    }
  }
  return gap;
}

const SHOTS: readonly Shot[] = [
  {
    name: '01-board-haul',
    state: homeDone,
    act: async (page, v) => {
      await press(page, v, '#tab-charter');
      await press(page, v, `[data-elective="${HAUL}"]`);
      await press(page, v, '[data-tier="1"]');
      // The facts sit below the tiers and conditions on a phone: brought into view for the picture.
      await page.locator('[data-fact="Recommended fit"]').first().scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
    },
    verify: async (page, v) => {
      const fit = await page.locator('[data-fact="Recommended fit"]').first().innerText();
      check(fit.startsWith('Needs a mining hull that can cut ice'), `${v.name}: the Procession Haul's fit line says it needs a mining hull (${fit})`);
    },
  },
  {
    name: '02-run',
    state: () => quiet(laneRun(3).state),
    waitMs: 1500,
    verify: async (page, v) => {
      check((await page.locator('#elective-run').count()) === 1, `${v.name}: the run's box is on the HUD`);
      const gap = convoyGap(await stateOf(page));
      check(gap !== null && gap > 0, `${v.name}: the escort's hull is clear of every freighter's (closest ${gap?.toFixed(0)} units edge to edge)`);
    },
  },
  {
    name: '03-ship-page-ragline',
    state: () => out(ragline()),
    act: async (page, v) => {
      await hub(page, v, '#btn-ship');
    },
    verify: async (page, v) => {
      const painted = await page.evaluate(() => [...document.querySelectorAll('[data-livery-picture]')].map((x) => x.getAttribute('data-livery-picture')));
      check(painted.includes('livery.ragline'), `${v.name}: the Ship page draws the ship in its livery (${painted.join(', ')})`);
    },
  },
  {
    name: '04-workshop-ragline',
    state: () => nine(ragline()),
    act: async (page, v) => {
      await press(page, v, '#tab-workshop');
    },
    verify: async (page, v) => {
      const painted = await page.evaluate(() => [...document.querySelectorAll('[data-livery-picture]')].map((x) => x.getAttribute('data-livery-picture')));
      check(painted.includes('livery.ragline'), `${v.name}: the Workshop draws the ship in its livery (${painted.join(', ')})`);
    },
  },
  {
    name: '05-party',
    state: () => {
      const s = party();
      const st = content.sectors.get(NINE)!.stations.find((x) => x.id === DOCK)!;
      const arm = st.berths.find((b) => b.id === 'berth.dock-nine.long-arm')!;
      return { ...placed(s, NINE, st.x + arm.mouthX, st.y + arm.mouthY + 30, Math.PI), missions: { ...s.missions, pinned: HOME } };
    },
    waitMs: 2500,
    verify: async (page, v) => {
      const guests = visibleContacts(content.sectors.get(NINE)!, await stateOf(page)).filter((c) => c.id.endsWith('-party')).length;
      check(guests === 8, `${v.name}: Mara and the seven guests are out (${guests})`);
    },
  },
  {
    name: '05b-party-middle',
    state: () => {
      const s = party();
      return { ...placed(s, NINE, PARTY.x, PARTY.y), missions: { ...s.missions, pinned: HOME } };
    },
    waitMs: 2500,
  },
  {
    name: '06-fortune-desk',
    state: () => placed(partyWithFortune(), NINE, -520, 330, -Math.PI / 2),
    waitMs: 2000,
    verify: async (page, v) => {
      const shown = visibleContacts(content.sectors.get(NINE)!, await stateOf(page)).map((c) => c.id);
      check(shown.includes('contact.brrk-fortune') && shown.includes('contact.brrk-party'), `${v.name}: the fortunes desk is open beside the party`);
    },
  },
  {
    name: '06b-party-with-fortune',
    state: () => {
      const s = partyWithFortune();
      return { ...placed(s, NINE, PARTY.x, PARTY.y), missions: { ...s.missions, pinned: HOME } };
    },
    waitMs: 2500,
  },
  {
    name: '07-after-toast',
    // Between the party's middle and Mara's own spot (-40, 260), so she is in the view.
    state: () => placed(homeDone(), NINE, 40, 190),
    waitMs: 2000,
    verify: async (page, v) => {
      const shown = visibleContacts(content.sectors.get(NINE)!, await stateOf(page)).map((c) => c.id);
      check(!shown.some((c) => c.endsWith('-party')), `${v.name}: every guest has gone home, Mara's party self too`);
      check(shown.includes('contact.mara-home'), `${v.name}: Mara is back at her own spot`);
    },
  },
  {
    name: '08-title-continue',
    state: homeDone,
    title: true,
    verify: async (page, v) => {
      const t = await page.locator('#title-continue').innerText();
      check(t.includes('Charter work') && !t.includes('6.4'), `${v.name}: Continue names the endgame (${t.replace(/\s+/g, ' ')})`);
    },
  },
  {
    name: '09-livery-ragline',
    state: () => wearing('livery.ragline', 'decal.fleet'),
    waitMs: 1500,
    zoom: true,
    verify: async (page, v) => {
      check((await stateOf(page)).livery === 'livery.ragline', `${v.name}: the flown ship wears Ragline black`);
    },
  },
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
    say('QA shortcuts: the showcase plates in storage (party), the unlock flags for liveries not earned on this route (03, 04, 09), the Tiny Fortune lead flag on the party save (06)');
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
