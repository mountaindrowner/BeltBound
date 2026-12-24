/**
 * node tools/qa/m8-side-early-2-capture.ts   (requires `npm run art:compile`; starts its own Vite dev server)
 *
 * Focused browser evidence for M8-ENDGAME C2 (the side quests of chapters 4 to 6), not `npm run qa:capture`. Headless
 * Chromium at a landscape phone (844x390, touch, 3 device pixels per CSS pixel) and a PC window (1280x720). Each shot
 * loads a dev save written here: the v37 fixture (chapter 6 closed, every lead open), moved into the sector and driven
 * to the moment with the game's own commands and ticks (raiders held off). Nothing on disk changes but the captures.
 *
 * To docs/testing/evidence/m8-side-early-2/<view>/ (QA_OUT: another folder under the repository):
 * - 44-1-offer: Pell Achterberg's convoy inquiry open by Crossing Customs (the offer).
 * - 44-2-hauler: beside the hauler Paid in Full, north of Customs, targeted.
 * - 44-3-chase: Clean Receipt's crew (a stock scavenger skiff, named only in the words) engaged behind the Toll Scree.
 * - 45-1-count: Zekk-of-Nine's count after the third filing is measured (MEDIATE or STAKE).
 * - 54-1-clock: Winter Stock launched, out in the Tail Field beside the Rime Veil pod (the HUD's clock line).
 * - 54-2-late: the tail turned; Auntie Ool's late page.
 * - 55-1-fragment: The Cold Bit, past Brief Optimism, targeted.
 * - 65-1-floor: the new spore ray on the grazing floor, targeted from 240 (inside its guard), the follow stage pinned.
 * - 66-1-cases: the specimen cases by the toppled pylon.
 * - 66-2-give: Prism-Under-Rain with three specimens aboard (GIVE offered).
 * Checks to capture-log.txt. Browser emulation is not device verification (masterplan §16.1). QA_PORT (4394).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import type { GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, process.env['QA_OUT'] ?? 'docs/testing/evidence/m8-side-early-2');
const PORT = Number(process.env['QA_PORT'] ?? 4394);
const BASE = `http://127.0.0.1:${PORT}/`;
const content = bundledContent();
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
const CROSSING = 'sector.kepler.narrow-crossing';
const CROWN = 'sector.kepler.ore-crown';
const APPROACH = 'sector.pale.comet-approach';
const TAIL_FIELD = 'sector.pale.tail-field';
const NURSERY = 'sector.nacre.nursery';
const VAULT = 'sector.nacre.silent-vault';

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
  const r = applyCommand(content, s, { ...body, id: `qa.m8-c2.${n++}` } as unknown as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}
const calm = (s: GameState): GameState => ({ ...s, encounter: { ...s.encounter, nextSpawnTick: null } });
const tick = (s: GameState, k = 1): GameState => {
  let t = s;
  for (let i = 0; i < k; i++) t = stepWorld(content, calm(t), HOLD).state;
  return t;
};
const contact = (sec: string, id: string) => content.sectors.get(sec)!.contacts.find((c) => c.id === id)!;
const landmark = (sec: string, id: string) => content.sectors.get(sec)!.landmarks.find((l) => l.id === id)!;

/** The v37 save, one tick on: chapter 6 closed, every lead open, its waiting calls cleared. */
function v37(): GameState {
  const d = decodeSave(readFileSync(join(ROOT, 'tests/fixtures/save-v37-chapter-six-done-at-farwatch.json'), 'utf8').trim(), content);
  if (!d.ok) throw new Error(`v37: ${d.code}`);
  return { ...tick(calm(d.value.state)), comms: [] };
}
/** Undocked and placed at rest at (x, y) in a sector (a jump the tests make through gates), a few ticks on. */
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
const target = (s: GameState, id: string): GameState => must(s, { type: 'SelectTarget', target: id });

function convoyAccepted(): GameState {
  return talkTo(v37(), CROSSING, 'contact.achterberg-convoy', ['accept', 'bye']);
}
function convoyRecords(): GameState {
  const l = landmark(CROSSING, 'landmark.crossing.empty-convoy');
  return { ...tick(must(placed(convoyAccepted(), CROSSING, l.x, l.y + 60), { type: 'Salvage', landmark: l.id }), 2), comms: [] };
}
function chase(): GameState {
  let s = talkTo(convoyRecords(), CROSSING, 'contact.achterberg-convoy', ['chase', 'go']);
  const post = s.encounter.scripted.find((e) => e.id === 'encounter.empty-convoy-buyers')!;
  s = placed(s, CROSSING, post.x + post.radius - 80, post.y, 4.7, 'mission.ch4.empty-convoy');
  s = tick(s, 20);
  return s.encounter.enemy ? target(s, s.encounter.enemy.id) : s;
}
function zekkCount(): GameState {
  let s = talkTo(v37(), CROWN, 'contact.zekk-two-flags', ['walk', 'go']);
  if (s.flags['scanned.landmark.third-filing'] !== true) s = { ...s, flags: { ...s.flags, 'scanned.landmark.third-filing': true } };
  s = tick(s, 2);
  return talkTo(s, CROWN, 'contact.zekk-two-flags', ['count']);
}
function coldLaunched(): GameState {
  let s = talkTo(v37(), APPROACH, 'contact.auntie-ool-cold', ['go', 'bye']);
  const watch = content.sectors.get(APPROACH)!.stations.find((x) => x.id === 'station.pale.procession-watch')!;
  s = placed(s, APPROACH, watch.x, watch.y + watch.dockRadius - 40);
  s = must(must(s, { type: 'Dock', station: watch.id }), { type: 'SkipDocking' });
  s = must(s, { type: 'LaunchExpedition', expedition: 'expedition.pale.cold-storage' });
  const pod = landmark(TAIL_FIELD, 'landmark.tail.cold-pod-a');
  s = placed(s, TAIL_FIELD, pod.x - 220, pod.y - 20, 0, 'mission.ch5.cold-storage');
  s = tick(s, 2 * 30);
  return target(s, pod.id);
}
function coldLate(): GameState {
  let s = coldLaunched();
  s = placed(s, TAIL_FIELD, -300, -100);
  for (let i = 0; i < 601 * 30 && s.flags['side.cold-storage.late'] !== true; i++) s = stepWorld(content, calm(s), HOLD).state;
  return talkTo({ ...s, comms: [] }, APPROACH, 'contact.auntie-ool-cold');
}
function fragment(): GameState {
  const s = talkTo(v37(), APPROACH, 'contact.rill-long-tail', ['tag', 'bye']);
  const f = landmark(TAIL_FIELD, 'landmark.tail.fragment-a');
  return target(placed(s, TAIL_FIELD, f.x - 220, f.y - 20, 0, 'mission.ch5.long-tail'), f.id);
}
function floor(): GameState {
  const s = talkTo(v37(), NURSERY, 'contact.ink-nursery-song', ['go', 'bye']);
  // Close enough to frame the ray itself (it is small: a 22 radius); the follow stage's reads are taken from 650 out.
  const t = placed(s, NURSERY, -2200 - 600, -1200, 0, 'mission.ch6.nursery-song');
  const ray = t.encounter.wing.find((e) => e.def === 'enemy.fauna.spore-ray');
  return ray ? target(placed(t, NURSERY, ray.x - 240, ray.y + 20, 0, 'mission.ch6.nursery-song'), ray.id) : t;
}
function cases(): GameState {
  const s = talkTo(v37(), VAULT, 'contact.prism-collector', ['help', 'bye']);
  const c = landmark(VAULT, 'landmark.vault.specimen-case-a');
  return target(placed(s, VAULT, c.x - 220, c.y + 20, 0, 'mission.ch6.collectors-eye'), c.id);
}
function give(): GameState {
  let s = talkTo(v37(), VAULT, 'contact.prism-collector', ['help', 'bye']);
  for (const id of ['landmark.vault.specimen-case-a', 'landmark.vault.specimen-case-b', 'landmark.vault.specimen-case-c']) {
    const l = landmark(VAULT, id);
    s = must(placed(s, VAULT, l.x, l.y + 60), { type: 'Salvage', landmark: id });
  }
  return talkTo(tick(s, 2), VAULT, 'contact.prism-collector');
}

/** `pages`: Continue taps before the shot (to a conversation's last page, where its choices are). */
interface Shot { readonly name: string; readonly state: () => GameState; readonly waitMs?: number; readonly expect?: RegExp; readonly pages?: number }

const SHOTS: readonly Shot[] = [
  { name: '44-1-offer', state: () => talkTo(v37(), CROSSING, 'contact.achterberg-convoy'), expect: /Achterberg/ },
  { name: '44-2-hauler', state: () => { const l = landmark(CROSSING, 'landmark.crossing.empty-convoy'); return target(placed(convoyAccepted(), CROSSING, l.x - 200, l.y - 20, 0, 'mission.ch4.empty-convoy'), l.id); }, expect: /Paid in Full/ },
  { name: '44-3-chase', state: chase, waitMs: 1500, expect: /Ledgers or Chase[\s\S]*Scavenger swarm skiff/ },
  { name: '45-1-count', state: zekkCount, pages: 1, expect: /Zekk/ },
  { name: '54-1-clock', state: coldLaunched, waitMs: 1200, expect: /Winter Stock/ },
  { name: '54-2-late', state: coldLate, expect: /tail turned/ },
  { name: '55-1-fragment', state: fragment, expect: /Cold Bit/ },
  { name: '65-1-floor', state: floor, waitMs: 1500, expect: /shardling|spore ray|school/i },
  { name: '66-1-cases', state: cases, expect: /Specimen case/ },
  { name: '66-2-give', state: give, expect: /specimen|stones|GIVE/i },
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

/** The quests in the domain, before any picture. */
function domainChecks(): void {
  const c = chase();
  check(c.encounter.enemy?.def === 'enemy.scavenger.gnat', 'domain: Clean Receipt (a scavenger Gnat) is out behind the Toll Scree');
  const l = coldLaunched();
  check(l.flags['side.cold-storage.out'] === true, 'domain: the Winter Stock clock put the pods out');
  const f = floor();
  check(f.encounter.wing.some((e) => e.def === 'enemy.fauna.spore-ray') && f.encounter.wing.filter((e) => e.def === 'enemy.fauna.shardling').length === 3, 'domain: the grazing floor shows its three shardlings and the spore ray');
  const g = give();
  check(g.cargo['resource.relic-specimen'] === 3 && g.dialogue?.node === 'waiting', 'domain: three specimens aboard, Prism waiting with GIVE');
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
        const ctx = await newContext(browser, v);
        const page = await open(ctx, shot.state(), errors);
        await page.waitForTimeout(shot.waitMs ?? 600);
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
