/**
 * node tools/qa/pip-voice-check.ts   (requires a prior `npm run build`)
 *
 * M6-VOICE-PIP-01 evidence, focused (not `npm run qa:capture`): the production build in headless Chromium (1280x720).
 * A new game at the onboarding's Dock Nine Market step (docked, 10 ore in the hold; reached through the Dock command),
 * then, by taps: the first touch starts the sound and PIP's "sell" card says its clip; "Why?" plays the detail clip;
 * "Less" stops it; selling finishes the step and the next card ("fit") cuts in with its own clip. The clip on the
 * voice channel is read through the read-only ?e2e=1 probe (`beltbornVoice`). Stills of the card to
 * docs/testing/evidence/m6-voice-pip-01/headless/ and a summary (`headless.json`); fails on any console error.
 * QA_PORT picks the preview port (4188). Browser emulation is not device verification (masterplan §16.1); headless
 * Chromium plays into no speaker, so this shows the clip was asked for and started, not how it sounds.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { chromium, type Page } from 'playwright';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m6-voice-pip-01');
const SHOTS = join(OUT, 'headless');
const PORT = Number(process.env['QA_PORT'] ?? 4188);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
/** Vite's command line, wherever node_modules is (a worktree resolves it from the main checkout). */
const VITE = join(dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin/vite.js');

if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(SHOTS, { recursive: true });

const content = bundledContent();
let cmdId = 0;
type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;
function must(s: GameState, body: Body): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.pip-voice.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${body.type}: ${r.code} ${r.detail}`);
  return r.value.state;
}

/** A new game at the onboarding's dock step with 10 ore aboard, then docked at Dock Nine: the Market step. */
function marketStep(): GameState {
  let s = createNewGame(content);
  const dockStep = content.tutorialSteps.findIndex((x) => x.id === 'dock');
  const dock = content.sectors.get(s.sectorId)!.stations[0]!;
  s = { ...s, tutorial: { ...s.tutorial, step: dockStep }, cargo: { 'resource.ferrite-ore': 10 }, ship: { ...s.ship, x: dock.x, y: dock.y + dock.dockRadius - 20, vx: 0, vy: 0 } };
  s = must(must(s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
  if (content.tutorialSteps[s.tutorial.step]?.id !== 'sell') throw new Error(`expected the sell step after docking, got ${content.tutorialSteps[s.tutorial.step]?.id}`);
  return s;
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

const voiceNow = (page: Page): Promise<string | null> => page.evaluate(() => (window as unknown as { beltbornVoice: () => string | null }).beltbornVoice());

/** Poll the voice channel until `want` (a file, or null for silence) or the timeout; returns how long it took, or null. */
async function waitVoice(page: Page, want: string | null, ms = 5000): Promise<number | null> {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if ((await voiceNow(page)) === want) return Date.now() - t0;
    await page.waitForTimeout(50);
  }
  return null;
}

/** On a sheet with no room the card folds to PIP's chip: open it so its buttons can be tapped. */
async function openCard(page: Page): Promise<void> {
  if (await page.locator('#coach-chip:not([hidden])').count()) await page.click('#coach-chip');
  await page.waitForSelector('#coach:not([hidden])');
}

{
  const server = spawn(process.execPath, [VITE, 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const results: { step: string; ok: boolean; detail: string }[] = [];
  const check = (step: string, ok: boolean, detail: string): void => {
    results.push({ step, ok, detail });
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${step}: ${detail}`);
  };
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const first = await context.newPage();
    await first.goto(`${BASE}?e2e=1`);
    await first.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
    await injectSave(first, encodeSave(marketStep(), 1000, Date.now()));
    await first.close();
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.goto(`${BASE}?e2e=1`);
    await page.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
    await page.waitForFunction(() => document.body.dataset['coach'] === 'sell', undefined, { timeout: 10_000 });
    check('card before the first touch', (await voiceNow(page)) === null, `voice channel ${await voiceNow(page)} (sound cannot start before a gesture)`);
    // The first touch: a key press starts the sound without tapping anything in the game.
    await page.keyboard.press('Control');
    const said = await waitVoice(page, 'voice/pipcard.step-sell.mp3');
    check('Market step card says its line', said !== null, said !== null ? `voice/pipcard.step-sell.mp3 started ${said} ms after the first touch` : `voice channel: ${await voiceNow(page)}`);
    await page.screenshot({ path: join(SHOTS, '1-sell-card.png') });
    await openCard(page);
    await page.click('#coach-why');
    const why = await waitVoice(page, 'voice/pipcard.step-sell-why.mp3');
    check('"Why?" plays the detail clip', why !== null, why !== null ? `voice/pipcard.step-sell-why.mp3 after ${why} ms` : `voice channel: ${await voiceNow(page)}`);
    await page.screenshot({ path: join(SHOTS, '2-sell-why.png') });
    await page.click('#coach-why');
    const less = await waitVoice(page, null, 1500);
    check('"Less" stops the detail clip', less !== null, less !== null ? `silent after ${less} ms` : `voice channel: ${await voiceNow(page)}`);
    // Sell: the step is done, the next card ("fit") cuts in with its own line.
    if (!(await page.locator('#btn-sell-all:visible').count())) await page.click('#tab-trade');
    await page.click('#btn-sell-all');
    await page.waitForFunction(() => document.body.dataset['coach'] === 'fit', undefined, { timeout: 10_000 });
    const fit = await waitVoice(page, 'voice/pipcard.step-fit.mp3');
    check('the next card says its own line', fit !== null, fit !== null ? `voice/pipcard.step-fit.mp3 after ${fit} ms` : `voice channel: ${await voiceNow(page)}`);
    await page.screenshot({ path: join(SHOTS, '3-fit-card.png') });
    check('no console errors', errors.length === 0, errors.length === 0 ? 'none' : errors.join(' | '));
    await browser.close();
  } finally {
    server.kill();
  }
  writeFileSync(join(OUT, 'headless.json'), JSON.stringify({ note: 'node tools/qa/pip-voice-check.ts on the production build, headless Chromium 1280x720 (M6-VOICE-PIP-01). The clip on the voice channel as read through the ?e2e=1 probe; nothing is heard in headless Chromium.', results, errors }, null, 1) + '\n');
  if (results.some((r) => !r.ok)) process.exitCode = 1;
}
