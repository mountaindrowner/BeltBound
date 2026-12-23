/**
 * node tools/qa/m8-campaign-ch7-capture.ts   (requires a prior `npm run build`)
 *
 * Focused browser evidence for M8-CAMPAIGN-CH7 (chapter 7: 7.1 The Vote of Captains, 7.2 Shipwright's Promise, 7.3 The
 * Siege Line), not `npm run qa:capture`. Built on tools/qa/m7-world-07-capture.ts: the production build (vite preview of
 * dist/) in headless Chromium at a landscape phone (844x390, touch, 3 device pixels per CSS pixel) and a PC window
 * (1280x720). Each moment is a dev save made from the v37 fixture that closed chapter 6
 * (tests/fixtures/save-v37-chapter-six-done-at-farwatch.json): the chapter's missions set to the stage, with the
 * stages' own start and route effects applied through the domain (`applyEffects`), the ship placed and the contact or
 * landmark targeted. tests/integration/chapter7.test.ts plays the same stages by commands; this only looks at them.
 * To docs/testing/evidence/m8-campaign-ch7/<view>/:
 * - 71-arrive.png: in flight at the Siege Line, the Charter Ring ahead, Zekk's call waiting.
 * - 71-vote.png, 71-pledge.png, 71-file.png: TALK tapped beside Zekk (the vote), Ivo (8 arc coils aboard: the pledge),
 *   Zekk again (the pledge filed).
 * - 72-offer.png, 72-shares.png, 72-hangar.png: Ivo's offer, Brrk's shares, and the Hangar with the new Mothership.
 * - 73-muster.png, 73-relay.png, 73-clue.png, 73-clue-message.png, 73-convoy.png, 73-standoff.png, 73-truce.png,
 *   73-debrief.png: Rook's muster, the relay's pickets with the lance flying, clue M7's toast after SALVAGE at the
 *   relay's log and the clue in Journal > Messages, Dory's convoy, the flagship with the wing, Varga's truce table and
 *   Zekk's debrief.
 * Checks to capture-log.txt: each dialogue opens on its node with its choice, the wing and the encounter are in the
 * state, the clue toast and the saved log, every panel inside the screen, and no page errors.
 *
 * The game's clock is not frozen. Browser emulation is not device verification (masterplan §16.1). QA_PORT picks the
 * port (4217).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { RELAY_CLUE } from '../../src/application/event-news.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { plainText } from '../../src/application/text-layout.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import type { Effect } from '../../src/domain/content-types.ts';
import { applyEffects } from '../../src/domain/missions.ts';
import type { GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m8-campaign-ch7');
const DIST = join(ROOT, 'dist');
const PORT = Number(process.env['QA_PORT'] ?? 4217);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65534) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
if (!existsSync(join(DIST, 'index.html'))) throw new Error('dist/ has no build; run `npm run build` first');
const BASE = `http://127.0.0.1:${PORT}/`;
const VITE = join(dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin/vite.js');

const content = bundledContent();
const VOTE = 'mission.ch7.vote-of-captains';
const PROMISE = 'mission.ch7.shipwrights-promise';
const SIEGE_M = 'mission.ch7.siege-line';
const SIEGE = 'sector.red-meridian.siege-line';
const RING = 'station.red-meridian.charter-ring';
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;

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

let cmdId = 0;
function must(s: GameState, body: Record<string, unknown>): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.ch7.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}

// ---------- Dev saves ----------

/** The v37 save, one tick on: 7.1 started (the charter flag and Zekk's call), lessons all done. */
function base(): GameState {
  const d = decodeSave(readFileSync(join(ROOT, 'tests/fixtures/save-v37-chapter-six-done-at-farwatch.json'), 'utf8').trim(), content);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  const s = stepWorld(content, d.value.state, HOLD).state;
  return { ...s, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) } };
}
const flags = (s: GameState, keys: readonly string[]): GameState => ({ ...s, flags: { ...s.flags, ...Object.fromEntries(keys.map((k) => [k, true as const])) } });
const effects = (s: GameState, list: readonly Effect[]): GameState => applyEffects(content, s, list, []);
const mission = (id: string) => content.missions.get(id)!;
const stageIndex = (id: string, stage: string): number => mission(id).stages.findIndex((x) => x.id === stage);
/** A mission at a stage (earlier stages' effects applied, as they would have been). */
function atStage(s0: GameState, id: string, stage: string, route: (stage: string) => string | null = () => null): GameState {
  const m = mission(id);
  let s = s0.missions.active[id] === undefined && !s0.missions.completed.includes(id) ? effects(s0, m.startEffects) : s0;
  const upto = stageIndex(id, stage);
  for (const st of m.stages.slice(0, upto)) {
    const r = route(st.id);
    const taken = st.routes?.find((x) => x.id === r);
    if (taken) s = effects(s, taken.effects);
    s = effects(s, st.effects);
  }
  return { ...s, missions: { ...s.missions, active: { ...s.missions.active, [id]: { stage: upto, counts: {}, done: [], missed: [], startedTick: s.tick } } } };
}
function completed(s0: GameState, id: string, route: (stage: string) => string | null = () => null): GameState {
  const m = mission(id);
  let s = atStage(s0, id, m.stages[m.stages.length - 1]!.id, route);
  s = effects(s, m.stages[m.stages.length - 1]!.effects);
  s = effects(s, m.rewards);
  const { [id]: _done, ...active } = s.missions.active;
  void _done;
  return { ...s, comms: [], missions: { ...s.missions, active, completed: [...s.missions.completed, id], pinned: s.missions.pinned === id ? null : s.missions.pinned } };
}
/** In flight in a sector at rest at (x, y), raiders held off, nothing waiting on comms. */
function place(s0: GameState, sector: string, x: number, y: number): GameState {
  const s = enterSector(content, { ...s0, dockedAt: null }, sector, x, y, 0, []);
  return { ...s, comms: [], ship: { ...s.ship, x, y, vx: 0, vy: 0, throttle: 0 }, encounter: { ...s.encounter, nextSpawnTick: null } };
}
const contactOf = (id: string) => [...content.sectors.values()].flatMap((x) => x.contacts.map((c) => ({ ...c, sector: x.id }))).find((c) => c.id === id)!;
/** Beside a contact with it targeted, ready for TALK. */
function beside(s: GameState, contact: string): GameState {
  const c = contactOf(contact);
  const t = place(s, c.sector, c.x - c.talkRadius + 50, c.y);
  return must({ ...t, flags: { ...t.flags, [`seen.${c.id}`]: true } }, { type: 'SelectTarget', target: c.id });
}
const voteRoute = (side: string) => (st: string): string | null => (st === 'pledge' ? side : null);
const vote = (side: string): GameState => completed(flags(base(), [`pledge.${side}`, 'war.pledged', 'war.vote-heard', 'war.pledge-filed']), VOTE, voteRoute(side));
/** 7.2 done by the shares route (the Mothership at the Ring), and 7.3 at `stage` by these routes. */
function siege(side: string, stage: string, routes: Record<string, string> = {}): GameState {
  let s = flags(vote(side), ['capital.offered', 'capital.mothership', 'capital.chosen', 'capital.shares-bought']);
  s = effects(s, [{ type: 'giveHull', hull: 'hull.tessel.mothership', station: RING, price: 0 }]);
  s = completed(s, PROMISE, (st) => (st === 'promise' ? 'shares' : null));
  return atStage(flags(s, ['siege.mustered']), SIEGE_M, stage, (st) => routes[st] ?? null);
}
const wing = (s: GameState, id: string): GameState => effects(s, [{ type: 'wing', wing: id, action: 'join' }]);
const standoffBrief = (enemy: string): Effect => ({ type: 'encounter', id: 'encounter.siege-flagship', enemy, sector: SIEGE, x: 3800, y: 800, radius: 1400, hullPermille: 1000 });

interface Talk { readonly file: string; readonly state: () => GameState; readonly contact: string; readonly dialogue: string; readonly node: string; readonly choice: string }
const TALKS: readonly Talk[] = [
  { file: '71-vote.png', contact: 'contact.zekk-charter', dialogue: 'dialogue.zekk.charter-ring', node: 'open', choice: 'hear', state: () => beside(atStage(base(), VOTE, 'vote'), 'contact.zekk-charter') },
  { file: '71-pledge.png', contact: 'contact.ivo-slip', dialogue: 'dialogue.ivo.long-slip', node: 'meet', choice: 'pledge', state: () => { const s = beside(atStage(flags(base(), ['war.vote-heard']), VOTE, 'pledge'), 'contact.ivo-slip'); return { ...s, cargo: { ...s.cargo, 'resource.shield-coil': 8 } }; } },
  { file: '71-file.png', contact: 'contact.zekk-charter', dialogue: 'dialogue.zekk.charter-ring', node: 'file', choice: 'file', state: () => beside(atStage(flags(base(), ['war.vote-heard', 'pledge.union', 'war.pledged']), VOTE, 'charter', voteRoute('union')), 'contact.zekk-charter') },
  { file: '72-offer.png', contact: 'contact.ivo-slip', dialogue: 'dialogue.ivo.long-slip', node: 'pledged', choice: 'capital', state: () => beside(atStage(vote('union'), PROMISE, 'choose'), 'contact.ivo-slip') },
  { file: '72-shares.png', contact: 'contact.brrk-shares', dialogue: 'dialogue.brrk.capital-shares', node: 'shares-mothership', choice: 'buy', state: () => beside(atStage(flags(vote('charter'), ['capital.mothership', 'capital.chosen']), PROMISE, 'promise'), 'contact.brrk-shares') },
  { file: '73-muster.png', contact: 'contact.rook-war-table', dialogue: 'dialogue.rook.war-table', node: 'siege', choice: 'muster', state: () => beside(atStage(siege('helix', 'muster'), SIEGE_M, 'muster'), 'contact.rook-war-table') },
  { file: '73-truce.png', contact: 'contact.varga-truce', dialogue: 'dialogue.varga.truce-table', node: 'evidence-drive', choice: 'enter', state: () => beside(effects(siege('charter', 'standoff', { relay: 'log', civilians: 'evacuate' }), [standoffBrief('enemy.red-wake.siege-ark')]), 'contact.varga-truce') },
  { file: '73-debrief.png', contact: 'contact.zekk-charter', dialogue: 'dialogue.zekk.charter-ring', node: 'debrief', choice: 'report', state: () => beside(flags(siege('union', 'debrief', { relay: 'strike', civilians: 'convoy', standoff: 'fight' }), ['siege.by-fight']), 'contact.zekk-charter') },
];

// ---------- Browser ----------

const VIEWS = [
  { name: 'phone-844x390', width: 844, height: 390, dpr: 3, touch: true },
  { name: 'pc-1280x720', width: 1280, height: 720, dpr: 1, touch: false },
] as const;
type View = (typeof VIEWS)[number];

async function waitFor(server: ChildProcess): Promise<void> {
  for (let i = 0; i < 80; i++) {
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

async function open(ctx: BrowserContext, state: GameState, errors: string[]): Promise<Page> {
  // A save the game would refuse starts a new game instead: refuse it here first.
  const checked = decodeSave(encodeSave(state, 1000, Date.now(), content), content);
  if (!checked.ok) throw new Error(`dev save refused: ${checked.code} ${checked.detail}`);
  const first = await ctx.newPage();
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  const save = encodeSave(state, 1000, Date.now(), content);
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
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(`${BASE}?e2e=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  await page.waitForFunction(() => document.body.dataset['monitorFx'] === undefined, null, { timeout: 10_000 }).catch(() => undefined);
  await page.waitForTimeout(600);
  return page;
}

const press = async (page: Page, v: View, selector: string): Promise<void> => (v.touch ? page.tap(selector) : page.click(selector));
const newContext = (browser: Browser, v: View): Promise<BrowserContext> => browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.dpr, hasTouch: v.touch, isMobile: v.touch });
const textOf = (page: Page, selector: string): Promise<string> => page.evaluate((sel) => (document.querySelector(sel) as HTMLElement | null)?.innerText.replace(/\s+/g, ' ').trim() ?? '', selector);
type Rect = { left: number; top: number; right: number; bottom: number };
const rect = (page: Page, selector: string): Promise<Rect | null> =>
  page.evaluate((sel) => {
    const n = document.querySelector(sel) as HTMLElement | null;
    if (!n || n.hidden || n.getBoundingClientRect().width === 0) return null;
    const r = n.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  }, selector);
const inside = (r: Rect | null, v: View): boolean => r !== null && r.left >= -0.5 && r.top >= -0.5 && r.right <= v.width + 0.5 && r.bottom <= v.height + 0.5;
type Live = { dialogue: { id: string; node: string } | null; alliedWing: { wing: string; ships: unknown[] } | null; encounter: { scripted: { id: string; enemy: string }[]; enemy: unknown; wing: unknown[] }; scenarios: { convoys: { id: string }[] }; messageLog: { text: string }[]; flags: Record<string, true> };
const live = (page: Page): Promise<Live> => page.evaluate(() => (window as unknown as { beltbornState: () => Live }).beltbornState());

/** The main action button once it offers `label` (the ship is targeted and in reach). */
async function action(page: Page, v: View, label: RegExp): Promise<boolean> {
  for (let i = 0; i < 25; i++) {
    const text = await textOf(page, '#btn-action');
    if (label.test(text)) {
      await press(page, v, '#btn-action');
      return true;
    }
    await page.waitForTimeout(200);
  }
  say(`  action button: ${await textOf(page, '#btn-action')}`);
  return false;
}

async function talk(browser: Browser, v: View, dir: string, t: Talk, errors: string[]): Promise<void> {
  const ctx = await newContext(browser, v);
  const page = await open(ctx, t.state(), errors);
  check(await action(page, v, /TALK/i), `${v.name} ${t.file}: TALK offered beside ${t.contact}`);
  await page.waitForTimeout(900);
  const s = await live(page);
  check(s.dialogue?.id === t.dialogue && s.dialogue.node === t.node, `${v.name} ${t.file}: ${t.dialogue} opens on ${t.node} (${s.dialogue?.id}/${s.dialogue?.node})`);
  // Through the node's pages to its choices.
  for (let i = 0; i < 6 && (await page.locator(`.dialogue-frame [data-choice="${t.choice}"]`).count()) === 0; i++) {
    if ((await page.locator('#btn-continue:not([hidden])').count()) > 0) await press(page, v, '#btn-continue');
    await page.waitForTimeout(700);
  }
  const choice = page.locator(`.dialogue-frame [data-choice="${t.choice}"]`);
  check((await choice.count()) === 1 && (await choice.isEnabled()), `${v.name} ${t.file}: the "${t.choice}" choice is there and open`);
  check(inside(await rect(page, '.dialogue-frame'), v), `${v.name} ${t.file}: the conversation is inside the screen`);
  say(`  ${t.file}: ${(await textOf(page, '.dialogue-frame')).slice(0, 240)}`);
  await page.screenshot({ path: join(dir, t.file) });
  await ctx.close();
}

async function flight(browser: Browser, v: View, dir: string, file: string, state: GameState, wait: number, verify: (s: Live) => void, errors: string[]): Promise<void> {
  const ctx = await newContext(browser, v);
  const page = await open(ctx, state, errors);
  await page.waitForTimeout(wait);
  verify(await live(page));
  say(`  ${file}: objective ${await textOf(page, '#objective-chip')}`);
  await page.screenshot({ path: join(dir, file) });
  await ctx.close();
}

async function hangar(browser: Browser, v: View, dir: string, errors: string[]): Promise<void> {
  let s = flags(vote('charter'), ['capital.mothership', 'capital.chosen', 'capital.shares-bought']);
  s = effects(s, [{ type: 'giveHull', hull: 'hull.tessel.mothership', station: RING, price: 0 }]);
  s = atStage(s, PROMISE, 'commission', (st) => (st === 'promise' ? 'shares' : null));
  const ring = content.sectors.get(SIEGE)!.stations[0]!;
  s = place(s, SIEGE, ring.x, ring.y + ring.dockRadius - 30);
  s = must(must(s, { type: 'Dock', station: RING }), { type: 'SkipDocking' });
  const ctx = await newContext(browser, v);
  const page = await open(ctx, s, errors);
  await page.waitForSelector('#tab-hangar', { timeout: 10_000 });
  await press(page, v, '#tab-hangar');
  await page.waitForTimeout(800);
  const text = await textOf(page, '#panel, .panel, body');
  check(/Mothership/i.test(text), `${v.name} 72-hangar.png: the Hangar lists the Mothership`);
  await page.screenshot({ path: join(dir, '72-hangar.png') });
  await ctx.close();
}

async function clue(browser: Browser, v: View, dir: string, errors: string[]): Promise<void> {
  const drive = content.sectors.get(SIEGE)!.landmarks.find((l) => l.id === 'landmark.siege-line.relay-log')!;
  let s = wing(siege('charter', 'relay'), 'wing.charter.free-captains');
  s = place(s, SIEGE, drive.x - 40, drive.y);
  s = must({ ...s, flags: { ...s.flags, [`seen.${drive.id}`]: true } }, { type: 'SelectTarget', target: drive.id });
  const ctx = await newContext(browser, v);
  const page = await open(ctx, s, errors);
  check(await action(page, v, /SALVAGE/i), `${v.name}: SALVAGE offered at the relay's log`);
  await page.waitForFunction(() => (window as unknown as { beltbornState: () => { flags: Record<string, true> } }).beltbornState().flags['relay.read'] === true, null, { timeout: 15_000 });
  const logged = (await live(page)).messageLog.filter((m) => m.text === plainText(RELAY_CLUE.text)).length;
  check(logged === 1, `${v.name}: clue M7 is in the saved message log once (${logged})`);
  // The toast and voice wait for the log's transmission (RELAY_CLUE.delayMs).
  let toast = '';
  for (let i = 0; i < 120 && !toast.includes('tightened'); i++) {
    await page.waitForTimeout(500);
    toast = await textOf(page, '#toast');
  }
  say(`  toast: ${toast}`);
  check(toast.includes(RELAY_CLUE.short.split(' ·')[0]!), `${v.name}: PIP's clue toast shows after the log is read`);
  await page.screenshot({ path: join(dir, '73-clue.png') });
  await page.waitForTimeout(1500);
  await press(page, v, '#btn-pause');
  await page.waitForTimeout(400);
  await press(page, v, '#btn-journal');
  await page.waitForTimeout(400);
  await press(page, v, '#journal-tab-messages');
  await page.waitForTimeout(400);
  const row = page.locator('[data-message="discovery"]').first();
  await (v.touch ? row.tap() : row.click());
  await page.waitForSelector('#message-detail', { timeout: 5_000 });
  await page.waitForTimeout(300);
  const detail = await textOf(page, '#message-detail');
  check(detail.includes('tightened'), `${v.name}: Journal > Messages shows clue M7 in full`);
  await page.screenshot({ path: join(dir, '73-clue-message.png') });
  await ctx.close();
}

/** `--check-saves`: decode every dev save as the game would, without a browser. */
function checkSaves(): void {
  for (const t of TALKS) {
    const d = decodeSave(encodeSave(t.state(), 1000, Date.now(), content), content);
    say(`${d.ok ? 'PASS' : 'FAIL'} save for ${t.file}${d.ok ? '' : `: ${d.code} ${d.detail}`}`);
  }
}

async function main(): Promise<void> {
  if (process.argv.includes('--check-saves')) return checkSaves();
  mkdirSync(OUT, { recursive: true });
  const server = spawn(process.execPath, [VITE, 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const errors: string[] = [];
  const ring = content.sectors.get(SIEGE)!.stations[0]!;
  try {
    await waitFor(server);
    const browser = await chromium.launch();
    try {
      for (const v of VIEWS) {
        const dir = join(OUT, v.name);
        mkdirSync(dir, { recursive: true });
        say(`== ${v.name}`);
        await flight(browser, v, dir, '71-arrive.png', { ...place(base(), SIEGE, ring.x + 900, ring.y + 300), comms: ['dialogue.zekk.vote-call'] }, 1500, (s) => check(s.flags['meridian.charter'] === true, `${v.name} 71-arrive.png: 7.1 under way`), errors);
        for (const t of TALKS) await talk(browser, v, dir, t, errors);
        await hangar(browser, v, dir, errors);
        await flight(browser, v, dir, '73-relay.png', place(wing(siege('helix', 'relay'), 'wing.helix.lance'), SIEGE, 700, -300), 3500, (s) => {
          check(s.alliedWing?.wing === 'wing.helix.lance' && s.alliedWing.ships.length === 3, `${v.name} 73-relay.png: the lance flies with you`);
          check(s.encounter.scripted.some((e) => e.id === 'encounter.line-relay') || s.encounter.enemy !== null, `${v.name} 73-relay.png: the line relay is armed or engaged`);
        }, errors);
        await clue(browser, v, dir, errors);
        await flight(browser, v, dir, '73-convoy.png', place(effects(wing(siege('union', 'civilians', { relay: 'strike' }), 'wing.union.claim-guard'), [{ type: 'convoy', convoy: 'convoy.red-meridian.lantern-convoy', action: 'start' }]), SIEGE, -500, 2350), 2500, (s) => check(s.scenarios.convoys.some((c) => c.id === 'convoy.red-meridian.lantern-convoy'), `${v.name} 73-convoy.png: Dory's convoy is under way`), errors);
        await flight(browser, v, dir, '73-standoff.png', place(effects(wing(siege('union', 'standoff', { relay: 'strike', civilians: 'convoy' }), 'wing.union.claim-guard'), [standoffBrief('enemy.helix.aegis')]), SIEGE, 2500, 800), 5000, (s) => {
          check(s.encounter.scripted.some((e) => e.id === 'encounter.siege-flagship' && e.enemy === 'enemy.helix.aegis') || s.encounter.enemy !== null, `${v.name} 73-standoff.png: the Aegis holds the flagship post (Union pledge)`);
          check(s.alliedWing?.wing === 'wing.union.claim-guard', `${v.name} 73-standoff.png: the claim guard flies with you`);
        }, errors);
      }
    } finally {
      await browser.close();
    }
  } finally {
    server.kill();
  }
  check(errors.length === 0, `no page errors (${errors.length}${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''})`);
  say(problems.length === 0 ? 'ALL PASS' : `${problems.length} FAIL`);
  writeFileSync(join(OUT, 'capture-log.txt'), `${log.join('\n')}\n`);
  if (problems.length > 0) process.exitCode = 1;
}

await main();
