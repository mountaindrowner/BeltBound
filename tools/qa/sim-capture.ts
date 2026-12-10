/**
 * node tools/qa/sim-capture.ts   (requires a prior `npm run build`)
 *
 * M6-SIM-01 evidence, focused (not `npm run qa:capture`): the production build in headless Chromium at a landscape
 * phone (844x390, touch, 2 device pixels per CSS pixel) and a PC window (1280x720). To docs/testing/evidence/m6-sim-01/:
 * - trial: a Jackal (autocannon and pulse laser) docked at Dock Nine with a gnat, a skirmisher, a patrol corvette and
 *   Kade's Breaker in PIP's log. The Workshop with SIM; weapon-2's ion cannon offer and its "Try in sim"; the tier pick
 *   with the trial line; Basic; the round flying (SIM tag, guns on through the HUD's fire button); the result card with
 *   the trial note and Buy & fit; then Buy & fit tapped. A contact sheet per view (`<view>-trial-sheet.png`).
 *   The real game state is read before Start and after the card, and compared key by key (logged).
 * - hardest: the same Jackal, the Hardest tier (the Breaker at its real stats) flown a few seconds, then ended with
 *   the SIM tag; the card that follows.
 * - locked: the same Jackal with nothing in the log: SIM disabled with its reason.
 * - lesson: every other lesson learned: PIP's lesson card pointing at SIM, then its "Why?".
 * Read-only: saves go into the game's IndexedDB and the page is only watched (?e2e=1 probes beltbornState and
 * beltbornSim); every action is a tap. QA_PORT picks the preview port (4187). Browser emulation is not device
 * verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m6-sim-01');
const PORT = Number(process.env['QA_PORT'] ?? 4187);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
const AC = 'module.weapon.autocannon-mk1';
const PL = 'module.weapon.pulse-laser-mk1';
const ION = 'module.weapon.ion-cannon-mk1';
const LOG = ['enemy.scavenger.gnat', 'enemy.red-wake.skirmisher', 'enemy.helix.patrol-corvette', 'enemy.red-wake.breaker'];

if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
let cmdId = 0;
type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;
function must(s: GameState, body: Body): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.sim.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${body.type}: ${r.code} ${r.detail}`);
  return r.value.state;
}

/** Every lesson learned but `except`, so no card covers the Workshop unless asked for. */
function lessons(s: GameState, except: string | null): GameState {
  return { ...s, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id).filter((id) => id !== except) } };
}

/** A Jackal docked at Dock Nine, bought and fitted through the commands (AC and PL), with this log of fights. */
function dockedJackal(hostileLog: readonly string[]): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  const dock = content.sectors.get(s.sectorId)!.stations[0]!;
  s = { ...s, credits: 60_000, ship: { ...s.ship, x: dock.x, y: dock.y + dock.dockRadius - 20, vx: 0, vy: 0 } };
  s = must(must(s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
  s = must(s, { type: 'BuyHull', hull: 'hull.ragline.jackal' });
  s = must(s, { type: 'SwitchShip', ship: s.hangar.find((h) => h.hullId === 'hull.ragline.jackal')!.id });
  for (const [slot, module] of [['weapon-1', AC], ['weapon-2', PL]] as const) {
    s = must(s, { type: 'BuyModule', module });
    s = must(s, { type: 'Install', slot, instance: `module-instance.${s.nextInstance - 1}`, expectedFitVersion: s.fitVersion });
  }
  return { ...s, credits: 20_000, hostileLog };
}

async function waitForServer(server: ReturnType<typeof spawn>): Promise<void> {
  for (let i = 0; i < 60; i++) {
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

async function injectSave(page: Page, text: string): Promise<void> {
  await page.evaluate(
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
    text,
  );
}

async function openWith(context: BrowserContext, state: GameState, errors: string[]): Promise<Page> {
  const first = await context.newPage();
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
  await injectSave(first, encodeSave(state, 1000, Date.now(), content));
  await first.close();
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(`${BASE}?e2e=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
  return page;
}

/** Images side by side in rows of `cols`, each scaled by `scale` and labelled (as tools/qa/extra-spots-capture.ts). */
async function sheet(browser: Browser, shots: readonly Buffer[], cols: number, scale: number, labels: readonly string[]): Promise<Buffer> {
  const page = await browser.newPage();
  const data = await page.evaluate(
    async ([images, c, k, names]) => {
      const loaded = await Promise.all(
        images.map(
          (src) =>
            new Promise<HTMLImageElement>((done) => {
              const img = new Image();
              img.onload = () => done(img);
              img.src = `data:image/png;base64,${src}`;
            }),
        ),
      );
      const w = Math.round(loaded[0]!.width * k);
      const h = Math.round(loaded[0]!.height * k);
      const canvas = document.createElement('canvas');
      canvas.width = w * c + (c - 1) * 4;
      canvas.height = (h + 18) * Math.ceil(loaded.length / c);
      const g = canvas.getContext('2d')!;
      g.fillStyle = '#080d19';
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.imageSmoothingEnabled = false;
      g.font = '12px monospace';
      loaded.forEach((img, i) => {
        const x = (i % c) * (w + 4);
        const y = Math.floor(i / c) * (h + 18);
        g.fillStyle = '#c8d4e0';
        g.fillText(names[i] ?? '', x + 2, y + 13);
        g.drawImage(img, x, y + 18, w, h);
      });
      return canvas.toDataURL('image/png').slice('data:image/png;base64,'.length);
    },
    [shots.map((b) => b.toString('base64')), cols, scale, labels] as const,
  );
  await page.close();
  return Buffer.from(data, 'base64');
}

type SimProbe = { open: boolean; round: { opponent: { tier: string; enemies: string[] }; outcome: string | null; ticks: number; sector: string; hull: number; foes: string[] } | null; report: { result: Record<string, unknown>; previous: unknown } | null };
const probe = (page: Page): Promise<GameState> => page.evaluate(() => (window as unknown as { beltbornState: () => GameState }).beltbornState());
const simProbe = (page: Page): Promise<SimProbe> => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { beltbornSim: () => unknown }).beltbornSim())) as SimProbe);
const hash = (s: unknown): string => createHash('sha256').update(JSON.stringify(s)).digest('hex').slice(0, 16);
/** The top-level keys whose values differ between two states. */
function changed(a: GameState, b: GameState): string[] {
  const x = a as unknown as Record<string, unknown>;
  const y = b as unknown as Record<string, unknown>;
  return [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((k) => JSON.stringify(x[k]) !== JSON.stringify(y[k]));
}
const text = async (page: Page, sel: string): Promise<string> => ((await page.locator(sel).first().innerText().catch(() => '')) || '').replace(/\s+/g, ' ').trim();

/** Wait (in page time) until the probe says the round is over or `ms` have passed. */
async function untilOver(page: Page, ms: number): Promise<SimProbe> {
  const t0 = Date.now();
  let p = await simProbe(page);
  while (p.open && p.round?.outcome == null && Date.now() - t0 < ms) {
    await page.waitForTimeout(200);
    p = await simProbe(page);
  }
  return p;
}

/** The trial run: Workshop, Try in sim, Basic, the round, the card, Buy & fit. */
async function trialRun(browser: Browser, context: BrowserContext, view: string, errors: string[], log: string[]): Promise<void> {
  const page = await openWith(context, lessons(dockedJackal(LOG), null), errors);
  const shots: Buffer[] = [];
  const labels: string[] = [];
  const shot = async (name: string, wait = 250): Promise<void> => {
    await page.waitForTimeout(wait);
    const b = await page.screenshot();
    writeFileSync(join(OUT, `${view}-trial-${shots.length + 1}-${name}.png`), b);
    shots.push(b);
    labels.push(`${shots.length}. ${name}`);
  };
  await page.locator('#tab-workshop').tap();
  await shot('workshop-sim-button');
  const simBtn = page.locator('#btn-sim');
  const fit = await page.evaluate(() => {
    const b = document.getElementById('btn-sim')!.getBoundingClientRect();
    const col = document.querySelector('#panel .ws-ship')!;
    const c = col.getBoundingClientRect();
    return `button y ${Math.round(b.top)}-${Math.round(b.bottom)}, ship column y ${Math.round(c.top)}-${Math.round(c.bottom)} (scrolls ${col.scrollHeight > col.clientHeight ? `${col.scrollHeight - col.clientHeight}px` : 'no'})`;
  });
  log.push(`${view} workshop: SIM button visible ${await simBtn.isVisible()}, disabled ${await simBtn.isDisabled()}; ${fit}`);
  await page.locator('#panel [data-socket="weapon-2"]').tap();
  await page.locator(`#panel [data-offer="${ION}"][data-offer-slot="weapon-2"]`).tap();
  await page.locator(`#panel button[data-try="${ION}"][data-slot="weapon-2"]`).scrollIntoViewIfNeeded();
  await shot('ion-offer-try-in-sim');
  log.push(`${view} offer buttons: ${(await page.locator('#panel .dt-actions button, #panel button[data-try], #panel button[data-module]').allInnerTexts()).map((t) => t.trim()).join(' | ')}`);
  await page.locator(`#panel button[data-try="${ION}"][data-slot="weapon-2"]`).tap();
  await shot('tier-pick-with-trial');
  log.push(`${view} tiers: ${(await page.locator('#panel [data-sim-tier]').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim()).join(' | ')}`);
  await page.locator('#panel [data-sim-tier="basic"]').tap();
  await shot('basic-detail');
  log.push(`${view} basic detail: "${await text(page, '#sim-fit')}"; start "${await text(page, '#btn-sim-start')}"`);
  const before = await probe(page);
  await page.locator('#btn-sim-start').tap();
  await page.waitForTimeout(400);
  const fire = page.locator('#action-cluster [data-fire]');
  if (await fire.count()) await fire.first().tap();
  await shot('flying-sim-tag', 500);
  const flying = await simProbe(page);
  const realDuring = (await probe(page)).tick;
  log.push(`${view} flying: open ${flying.open}, sector ${flying.round?.sector}, opponent ${JSON.stringify(flying.round?.opponent.enemies)}, SIM tag "${await text(page, '#sim-tag')}" visible ${await page.locator('#sim-tag').isVisible()}, station sheet open ${await page.locator('#panel').isVisible()}`);
  const over = await untilOver(page, 20_000);
  const realOver = (await probe(page)).tick;
  log.push(`${view} real tick while the round flew: ${before.tick} at Start, ${realDuring} flying, ${realOver} at the round's end (arena ticks ${over.round?.ticks ?? '?'})`);
  await shot('round-over', 100);
  log.push(`${view} round over: outcome ${over.round?.outcome ?? 'closed'}, toast "${await text(page, '#toast-text')}"`);
  await page.waitForSelector('#sim-card', { timeout: 10_000 });
  await shot('result-card');
  const after = await probe(page);
  const sim = await simProbe(page);
  log.push(`${view} card: "${await text(page, '#panel .dt')}"`.slice(0, 900));
  log.push(`${view} report: ${JSON.stringify(sim.report?.result)}`.slice(0, 900));
  log.push(`${view} real state before Start vs after the card: hash ${hash(before)} vs ${hash(after)}; keys changed: ${JSON.stringify(changed(before, after))}; credits ${before.credits} -> ${after.credits}; weapon-2 ${before.modules[before.fit['weapon-2']!]} -> ${after.modules[after.fit['weapon-2']!]}; sector ${after.sectorId}, docked ${after.dockedAt}, tick ${before.tick} -> ${after.tick}`);
  const buy = page.locator('#btn-sim-buy');
  await buy.scrollIntoViewIfNeeded();
  await shot('result-card-buy-and-fit');
  log.push(`${view} Buy & fit button: "${(await buy.innerText()).trim()}" disabled ${await buy.isDisabled()}`);
  await buy.tap();
  await shot('after-buy-and-fit');
  const bought = await probe(page);
  log.push(`${view} after Buy & fit: credits ${after.credits} -> ${bought.credits} (paid ${after.credits - bought.credits}); weapon-2 ${bought.modules[bought.fit['weapon-2']!]}; keys changed: ${JSON.stringify(changed(after, bought))}`);
  writeFileSync(join(OUT, `${view}-trial-sheet.png`), await sheet(browser, shots, 3, 0.5, labels));
  await page.close();
}

/** Hardest: the Breaker at its real stats, a few seconds, ended with the SIM tag; the card. */
async function hardestRun(context: BrowserContext, view: string, errors: string[], log: string[]): Promise<void> {
  const page = await openWith(context, lessons(dockedJackal(LOG), null), errors);
  await page.locator('#tab-workshop').tap();
  await page.locator('#btn-sim').tap();
  await page.locator('#panel [data-sim-tier="hardest"]').tap();
  await page.waitForTimeout(250);
  writeFileSync(join(OUT, `${view}-hardest-1-detail.png`), await page.screenshot());
  log.push(`${view} hardest detail: "${await text(page, '#panel .dt')}"`.slice(0, 500));
  const before = await probe(page);
  await page.locator('#btn-sim-start').tap();
  await page.waitForTimeout(400);
  const fire = page.locator('#action-cluster [data-fire]');
  if (await fire.count()) await fire.first().tap();
  await page.waitForTimeout(3000);
  writeFileSync(join(OUT, `${view}-hardest-2-flying.png`), await page.screenshot());
  const p = await simProbe(page);
  log.push(`${view} hardest flying: opponent ${JSON.stringify(p.round?.opponent)}, ticks ${p.round?.ticks}, toast "${await text(page, '#toast-text')}", boss bar "${await text(page, '#boss-bar')}", tag "${await text(page, '#sim-tag')}"`);
  await page.locator('#sim-tag').tap();
  await page.waitForSelector('#sim-card', { timeout: 10_000 });
  await page.waitForTimeout(300);
  writeFileSync(join(OUT, `${view}-hardest-3-stopped-card.png`), await page.screenshot());
  const after = await probe(page);
  log.push(`${view} hardest card: "${await text(page, '#panel .dt')}"`.slice(0, 700));
  log.push(`${view} hardest real state: keys changed ${JSON.stringify(changed(before, after))}, hash ${hash(before)} vs ${hash(after)}`);
  // Real commands are refused while a round runs: start another, try to undock through the page's own controls.
  await page.locator('#btn-sim-again').tap();
  await page.waitForTimeout(500);
  const refused = await page.evaluate(() => {
    const undock = document.getElementById('btn-undock');
    return { undockVisible: undock !== null && !(undock as HTMLElement).hidden && (undock as HTMLElement).offsetParent !== null, panelOpen: document.getElementById('panel')?.offsetParent !== null };
  });
  log.push(`${view} during a round: station sheet open ${refused.panelOpen}, Undock reachable ${refused.undockVisible}`);
  await page.locator('#sim-tag').tap();
  await page.waitForSelector('#sim-card', { timeout: 10_000 });
  await page.close();
}

async function still(context: BrowserContext, state: GameState, file: string, prepare: (page: Page) => Promise<void>, errors: string[]): Promise<Page> {
  const page = await openWith(context, state, errors);
  await prepare(page);
  await page.waitForTimeout(400);
  writeFileSync(join(OUT, file), await page.screenshot());
  return page;
}

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    const views = [
      { name: 'phone', options: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } },
      { name: 'pc', options: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, hasTouch: true } },
    ];
    for (const view of views) {
      let context = await browser.newContext(view.options);
      await trialRun(browser, context, view.name, errors, log);
      await context.close();

      context = await browser.newContext(view.options);
      await hardestRun(context, view.name, errors, log);
      await context.close();

      context = await browser.newContext(view.options);
      const locked = await still(context, lessons(dockedJackal([]), null), `${view.name}-locked.png`, async (page) => {
        await page.locator('#tab-workshop').tap();
      }, errors);
      log.push(`${view.name} locked: SIM disabled ${await locked.locator('#btn-sim').isDisabled()}, note "${await text(locked, '#sim-locked')}"`);
      await context.close();

      context = await browser.newContext(view.options);
      const lesson = await still(context, lessons(dockedJackal(LOG), 'lesson.sim'), `${view.name}-lesson.png`, async (page) => {
        await page.locator('#tab-workshop').tap();
        await page.waitForTimeout(800);
      }, errors);
      log.push(`${view.name} lesson card: "${await text(lesson, '#coach')}"`);
      await lesson.locator('#coach-why').tap();
      await lesson.waitForTimeout(300);
      writeFileSync(join(OUT, `${view.name}-lesson-why.png`), await lesson.screenshot());
      log.push(`${view.name} lesson why: "${await text(lesson, '#coach')}"`);
      await context.close();
    }
    await browser.close();
  } finally {
    server.kill();
  }
  log.push(errors.length === 0 ? 'console errors: none' : `console errors: ${errors.join(' | ')}`);
  writeFileSync(join(OUT, 'capture-log.txt'), log.join('\n') + '\n');
  console.log(log.join('\n'));
}

await main();
