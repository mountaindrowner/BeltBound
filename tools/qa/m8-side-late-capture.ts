/**
 * node tools/qa/m8-side-late-capture.ts   (requires `npm run art:compile`; starts its own Vite dev server)
 *
 * Focused browser evidence for M8-ENDGAME B1 (the late side jobs: 7.4 Broken Oath, 7.5 Fleet of One, 8.4 Ghost in the
 * Gate, 8.5 Homecoming), not `npm run qa:capture`. Headless Chromium at a landscape phone (844x390, touch, 3 device
 * pixels per CSS pixel) and a PC window (1280x720). Each shot loads a dev save written here: the v38 fixture (the finale
 * done at Dock Nine, all four leads open on its first tick), moved into the sector and driven to the moment with the
 * game's own commands and ticks (raiders held off). Nothing on disk changes but the captures.
 *
 * To docs/testing/evidence/m8-side-late/<view>/ (QA_OUT: another folder under the repository):
 * - 74-1-offer: Dory Kask's Lantern Row desk at the Siege Line, her offer.
 * - 74-2-kade: Captain Kade at the Den, the escort found by asking: CLOSE THE ENTRY offered.
 * - 74-3-escort: the Fair Share out at its anchorage in the Den, targeted (the track route's fight).
 * - 75-1-vess: Vess Nine beside the range with the parts given: ESCORT, WRIT (and Kade's word, locked).
 * - 75-2-tow: flying cover beside the Iron Vigil's tow through the Forge Graveyard (the quiet tow, bought with the writ).
 * - 84-1-rill: Rill's ghost watch at the Broken Gate, her offer.
 * - 84-2-console: inside the ring's last handshake by the east mast console, targeted (no sentry awake).
 * - 84-3-archivist: Archivist-7 with the three pieces read: ENTER IT or KEEP IT BESIDE.
 * - 85-1-mara: Mara Venn's offer at Dock Nine.
 * - 85-2-party: Dock Nine with the party on: the guests out front, the port's lamps in party colours.
 * - 85-3-toast: Mara at the party, the toast.
 * - 85-4-exhibition: DRINK pressed in the game: Homecoming completes and Dock Nine's board opens.
 * Checks to capture-log.txt. Browser emulation is not device verification (masterplan §16.1). QA_PORT (4395).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import type { GameState } from '../../src/domain/state.ts';
import { enterSector, visibleContacts } from '../../src/domain/world.ts';
import { consoleTarget } from '../../src/domain/vaults.ts';
import { stepWorld } from '../../src/domain/world-step.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, process.env['QA_OUT'] ?? 'docs/testing/evidence/m8-side-late');
const PORT = Number(process.env['QA_PORT'] ?? 4395);
const BASE = `http://127.0.0.1:${PORT}/`;
const content = bundledContent();
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
const SIEGE = 'sector.red-meridian.siege-line';
const DEN = 'sector.red-meridian.red-wake-den';
const GRAVE = 'sector.red-meridian.forge-graveyard';
const BROKEN = 'sector.terminus.broken-gate';
const ARCHIVE = 'sector.terminus.archive';
const NINE = 'sector.anchor.dock-nine';
const HOLLOW = 'sector.anchor.hollow-17';
const DOCK = 'station.anchor.dock-nine';
const ECHO = 'vault.terminus.ring-echo';
const HOME = 'mission.ch8.homecoming';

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
  const r = applyCommand(content, s, { ...body, id: `qa.m8-b1.${n++}` } as unknown as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}
const calm = (s: GameState): GameState => ({ ...s, encounter: { ...s.encounter, nextSpawnTick: null } });
const tick = (s: GameState, k = 1, input: (t: GameState) => FlightInput = () => HOLD): GameState => {
  let t = s;
  for (let i = 0; i < k; i++) t = stepWorld(content, calm(t), input(t)).state;
  return t;
};
const toward = (s: GameState, x: number, y: number): FlightInput => {
  const d = Math.hypot(x - s.ship.x, y - s.ship.y) || 1;
  return d < 40 ? HOLD : { thrust: { x: (x - s.ship.x) / d, y: (y - s.ship.y) / d }, brake: false };
};
const contact = (sec: string, id: string) => content.sectors.get(sec)!.contacts.find((c) => c.id === id)!;
const landmark = (sec: string, id: string) => content.sectors.get(sec)!.landmarks.find((l) => l.id === id)!;
const target = (s: GameState, id: string): GameState => must(s, { type: 'SelectTarget', target: id });

/** The v38 save, one tick on: the finale done at Dock Nine, the four late leads open, its waiting calls cleared. */
function v38(): GameState {
  const d = decodeSave(readFileSync(join(ROOT, 'tests/fixtures/save-v38-finale-done-at-dock-nine.json'), 'utf8').trim(), content);
  if (!d.ok) throw new Error(`v38: ${d.code}`);
  return { ...tick(calm(d.value.state)), comms: [] };
}
/** Undocked and placed at rest at (x, y) in a sector, a few ticks on. */
function placed(s0: GameState, sector: string, x: number, y: number, heading = 0, pin: string | null = null): GameState {
  let s = s0.dockedAt === null ? s0 : must(must(s0, { type: 'Undock' }), { type: 'SkipDocking' });
  if (s.sectorId !== sector) s = enterSector(content, s, sector, x, y, heading, []);
  s = tick(calm({ ...s, ship: { ...s.ship, x, y, vx: 0, vy: 0, heading } }), 3);
  return pin === null ? s : { ...s, missions: { ...s.missions, pinned: pin } };
}
const talkTo = (s0: GameState, sec: string, id: string, answers: readonly string[] = []): GameState => {
  const c = contact(sec, id);
  let s = placed(s0, sec, c.x - 60, c.y + 40, 0);
  s = must(s, { type: 'Talk', contact: id });
  for (const a of answers) s = must(s, { type: 'ResolveChoice', dialogue: s.dialogue!.id, node: s.dialogue!.node, choice: a });
  return s;
};
/** Docked at Dock Nine (the save's port), from wherever. */
function atNine(s0: GameState): GameState {
  const st = content.sectors.get(NINE)!.stations.find((x) => x.id === DOCK)!;
  const s = placed(s0, NINE, st.x, st.y + st.dockRadius - 60);
  return must(must(s, { type: 'Dock', station: DOCK }), { type: 'SkipDocking' });
}

// ---------- 7.4 Broken Oath ----------
const oathTaken = (): GameState => tick(talkTo(v38(), SIEGE, 'contact.dory-oath', ['take', 'bye']), 2);
function kadeClose(): GameState {
  const s = tick(talkTo(oathTaken(), DEN, 'contact.kade-oath', ['where', 'bye']), 2);
  return talkTo(s, DEN, 'contact.kade-oath');
}
function escort(): GameState {
  let s = placed(oathTaken(), DEN, 3600 - 700, -1000, 1.57, 'mission.ch7.broken-oath');
  s = tick(s, 20 * 30, (t) => (t.encounter.enemy ? HOLD : toward(t, 3600 - 360, -1000)));
  for (let i = 0; i < 30 * 30 && s.encounter.enemy === null; i++) s = tick(s);
  return s.encounter.enemy ? target(s, s.encounter.enemy.id) : s;
}

// ---------- 7.5 Fleet of One ----------
function vessPatched(): GameState {
  let s = tick(talkTo(v38(), GRAVE, 'contact.vess-vigil', ['take', 'bye']), 2);
  s = { ...s, flags: { ...s.flags, 'scanned.landmark.graveyard.range-hulk': true } };
  s = tick(s, 2);
  s = { ...s, cargo: { ...s.cargo, 'resource.armour-tile': 12, 'resource.power-core': 4 } };
  s = tick(talkTo(s, GRAVE, 'contact.vess-vigil', ['give']), 1);
  return s;
}
function tow(): GameState {
  let s = vessPatched();
  s = must(s, { type: 'ResolveChoice', dialogue: s.dialogue!.id, node: s.dialogue!.node, choice: 'writ' });
  // Read out what Vess says next (first choices) until the conversation closes.
  while (s.dialogue !== null) s = must(s, { type: 'ResolveChoice', dialogue: s.dialogue.id, node: s.dialogue.node, choice: content.dialogues.get(s.dialogue.id)!.nodes[s.dialogue.node]!.choices[0]!.id });
  s = placed(tick(s, 2), GRAVE, -1700, -500, 4.3, 'mission.ch7.fleet-of-one');
  s = tick(s, 50 * 30, (t) => {
    const l = t.scenarios.convoys[0]?.ships[0];
    return l ? toward(t, l.x - 260, l.y - 10) : HOLD;
  });
  return s;
}

// ---------- 8.4 Ghost in the Gate ----------
const ghostTaken = (): GameState => tick(talkTo(v38(), BROKEN, 'contact.rill-ghost', ['take', 'bye']), 2);
function inVault(): GameState {
  const v = content.vaults.get(ECHO)!;
  const east = v.consoles.find((c) => c.id === 'east')!;
  const s = placed(ghostTaken(), BROKEN, east.x - 220, east.y + 40, 1.57, 'mission.ch8.ghost-in-the-gate');
  return target(tick(s, 3 * 30), consoleTarget(ECHO, 'east'));
}
function pieces(): GameState {
  let s = ghostTaken();
  const v = content.vaults.get(ECHO)!;
  for (const id of v.sequence) {
    const c = v.consoles.find((x) => x.id === id)!;
    s = tick(must(placed(s, BROKEN, c.x, c.y + 60), { type: 'RouteVaultPower', vault: ECHO, console: id }), 1);
  }
  s = { ...s, comms: [] };
  s = { ...s, flags: { ...s.flags, 'scanned.landmark.broken-gate.first-camp': true, 'scanned.landmark.archive.reading-room': true, 'scanned.landmark.heart.first-console': true } };
  return talkTo(tick(s, 2), ARCHIVE, 'contact.archivist-7-ghost');
}

// ---------- 8.5 Homecoming ----------
const homeTaken = (): GameState => tick(talkTo(v38(), NINE, 'contact.mara-homecoming', ['yes', 'bye']), 2);
/** Hollow-17 seen, the fleet on the board, home to Dock Nine: the party is on. */
function party(): GameState {
  let s: GameState = { ...placed(homeTaken(), HOLLOW, 0, 120), comms: [] };
  s = { ...tick(s, 2), comms: [] };
  s = atNine(s);
  for (const hull of ['hull.union.kestrel', 'hull.vela.needle']) s = must(s, { type: 'BuyHull', hull });
  const kestrel = s.hangar.find((x) => x.hullId === 'hull.union.kestrel')!;
  const site = s.colonies[0]!.site;
  s = { ...s, colonies: s.colonies.map((c) => (c.site === site ? { ...c, storage: { ...c.storage, 'resource.ferrite-plates': (c.storage['resource.ferrite-plates'] ?? 0) + 20 } } : c)) };
  s = must(s, { type: 'HireCaptain', ship: kestrel.id });
  s = must(s, { type: 'AssignJob', ship: kestrel.id, order: { kind: 'haul', resource: 'resource.ferrite-plates', site } });
  return { ...tick(s, 3), comms: [] };
}
const partyOutside = (): GameState => ({ ...placed(party(), NINE, 180, 470, 0), missions: { ...party().missions, pinned: HOME } });
const toast = (): GameState => talkTo(party(), NINE, 'contact.mara-party', ['ready']);

/** `pages`: Continue taps before the shot; `choose`: a choice pressed in the game after them (Continue until it shows). */
interface Shot { readonly name: string; readonly state: () => GameState; readonly waitMs?: number; readonly expect?: RegExp; readonly pages?: number; readonly choose?: string }

const SHOTS: readonly Shot[] = [
  { name: '74-1-offer', state: () => talkTo(v38(), SIEGE, 'contact.dory-oath'), expect: /Dory/ },
  { name: '74-2-kade', state: kadeClose, pages: 3, expect: /Kade/ },
  { name: '74-3-escort', state: escort, waitMs: 1500, expect: /Fair Share/ },
  { name: '75-1-vess', state: vessPatched, pages: 3, expect: /Vess/ },
  { name: '75-2-tow', state: tow, waitMs: 1500, expect: /Escort the convoy/ },
  { name: '84-1-rill', state: () => talkTo(v38(), BROKEN, 'contact.rill-ghost'), expect: /Rill/ },
  { name: '84-2-console', state: inVault, waitMs: 1200, expect: /East mast console/ },
  { name: '84-3-archivist', state: pieces, pages: 3, expect: /Archivist/ },
  { name: '85-1-mara', state: () => talkTo(v38(), NINE, 'contact.mara-homecoming'), expect: /Mara/ },
  { name: '85-2-party', state: partyOutside, waitMs: 2500, expect: /Hear Mara's toast/ },
  { name: '85-3-toast', state: toast, pages: 3, expect: /Mara/ },
  { name: '85-4-exhibition', state: toast, choose: 'drink', waitMs: 1500 },
];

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
const shown = (page: Page, selector: string): Promise<boolean> => page.evaluate((sel) => {
  const x = document.querySelector<HTMLElement>(sel);
  return x !== null && x.offsetParent !== null && !x.hidden;
}, selector);

/** The quests in the domain, before any picture. */
function domainChecks(): void {
  const e = escort();
  check(e.encounter.enemy?.def === 'enemy.red-wake.oath-escort', 'domain: the Fair Share is out at its anchorage');
  const t = tow();
  check(t.scenarios.convoys[0]?.id === 'convoy.red-meridian.vigil-tow-quiet' && t.scenarios.convoys[0].ships[0]!.leg >= 1, 'domain: the quiet tow is under way');
  const v = inVault();
  check(v.encounter.wing.every((x) => !x.group?.startsWith(`vault:${ECHO}:`)), 'domain: inside the ring\'s last handshake, no sentry awake');
  const p = party();
  check(p.flags['side.homecoming.party'] === true && p.missions.active[HOME] !== undefined, 'domain: the party is on and Homecoming waits on the toast');
  const guests = visibleContacts(content.sectors.get(NINE)!, p).filter((c) => c.id.endsWith('-party')).map((c) => c.id);
  check(guests.length === 8, `domain: Mara and seven guests out front (${guests.join(', ')})`);
  void landmark;
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  domainChecks();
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
        const ctx = await newContext(browser, v);
        const page = await open(ctx, shot.state(), errors);
        await page.waitForTimeout(shot.waitMs ?? 600);
        for (let k = 0; k < (shot.pages ?? 0) && (await shown(page, '#btn-continue')); k++) {
          await press(page, v, '#btn-continue');
          await page.waitForTimeout(400);
        }
        if (shot.choose) {
          const button = `button[data-choice="${shot.choose}"]`;
          for (let k = 0; k < 8 && !(await shown(page, button)); k++) {
            await press(page, v, '#btn-continue');
            await page.waitForTimeout(400);
          }
          await press(page, v, button);
          await page.waitForFunction(() => { const x = document.getElementById('exhibition'); return x !== null && !x.hidden; }, null, { timeout: 30_000 }).catch(() => undefined);
          await page.waitForTimeout(shot.waitMs ?? 600);
          check(await page.evaluate(() => { const x = document.getElementById('exhibition'); return x !== null && !x.hidden; }), `${v.name}: ${shot.name}: DRINK completes Homecoming and the exhibition opens`);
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
