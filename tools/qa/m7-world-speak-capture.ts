/**
 * node tools/qa/m7-world-speak-capture.ts [--cast speak02|speak03] [out-dir]   (requires a prior `npm run build`)
 *
 * `--cast speak02` (M7-WORLD-SPEAK-02) runs the same checks for the next five of the voiced cast instead: Captain Kade,
 * Ivo Serrat, Sorrel Vane, Tikk-of-Two and Dr. Lian Quill (Quill on a `fascinated` line, a face drawn with the mouth
 * open), writing to docs/testing/evidence/m7-world-speak-02/ by default. `--cast speak03` (M7-WORLD-SPEAK-03) runs them for
 * one speaker of each kind of tell among the last fourteen: Director Sable Rook (a human mouth, on a `wry` line), Vess Nine
 * (a Varkuun jaw, `fond`), Zekk-of-Nine (Klykk mandibles, `pleased`), Rill (a beak drawn open, `singing`), Tuesday (the
 * detective of a Thrum colony, `sleuthing`), Ink-in-a-Cup (a Pelagi arm web, no visible mouth) and Prism-Under-Rain (a Quor
 * crystal mouth's light), writing to docs/testing/evidence/m7-world-speak-03/ by default.
 *
 * M7-WORLD-SPEAK-01 evidence (speaking portraits), focused (not `npm run qa:capture`), in the pattern of
 * tools/qa/m7-words-capture.ts: a save with a conversation open is loaded into the production build in headless Chromium
 * at a landscape phone (844x390, touch, 2 device pixels per CSS pixel) and a PC window (1280x720, where the portrait is
 * drawn at 2x). For Mara Venn, Brrk-of-Seven and PIP, each on a two-page line:
 * - page 1 opens before any touch, so no voice can play (browsers hold audio until a gesture): the face talks only for
 *   the silent window and is sampled over time;
 * - the portrait is tapped (a gesture that does nothing in the game but lets audio start), then the text (it turns
 *   the page): page 2's clip plays and the face is caught on a
 *   talk frame (`<view>-<who>-talking.png`); after the clip ends it is caught still (`<view>-<who>-still.png`);
 * - with Reduce motion (the emulated media query): no frame swap, the static marker beside the name while the clip
 *   plays (`<view>-<who>-reduced-speaking.png`) and gone after (`-reduced-after.png`).
 * The frame on screen is read from the portrait's `data-talk` (still, talk1, talk2) and the voice from
 * `window.beltbornVoice()`. Read-only: the save is built with the game's own pure functions and put in its IndexedDB.
 * QA_PORT picks the preview port (4196). Browser emulation is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { Raster } from '../art/lib/raster.ts';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const args = process.argv.slice(2);
const castAt = args.indexOf('--cast');
const CAST = castAt >= 0 ? args.splice(castAt, 2)[1] : 'speak01';
if (CAST !== 'speak01' && CAST !== 'speak02' && CAST !== 'speak03') throw new Error(`--cast must be speak01, speak02 or speak03, got ${CAST}`);
const OUT = resolve(args[0] ?? join(ROOT, CAST === 'speak01' ? 'docs/testing/evidence/m7-world-speak' : `docs/testing/evidence/m7-world-${CAST.replace('speak', 'speak-')}`));
const PORT = Number(process.env['QA_PORT'] ?? 4196);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
/** Vite's CLI, found the way Node finds packages (a worktree may share its parent checkout's node_modules). */
const VITE = join(dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin/vite.js');

if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
let cmdId = 0;
type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;
function must(s: GameState, body: Body): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.m7-world-speak.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${body.type}: ${r.code}`);
  return r.value.state;
}

/** Docked at Dock Nine past onboarding, with the conversation on this node. */
function talking(dialogue: string, node: string): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  const dock = content.sectors.get(s.sectorId)!.stations[0]!;
  s = { ...s, ship: { ...s.ship, x: dock.x, y: dock.y + dock.dockRadius - 20, vx: 0, vy: 0 } };
  s = must(must(s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
  if (!content.dialogues.get(dialogue)?.nodes[node]) throw new Error(`no ${dialogue}/${node}`);
  return { ...s, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id) }, dialogue: { id: dialogue, node } };
}

const SPEAK01 = [
  { who: 'mara', speaker: 'Mara Venn', dialogue: 'dialogue.mara.empty-rock', node: 'brief' },
  { who: 'brrk', speaker: 'Brrk-of-Seven', dialogue: 'dialogue.brrk.ember-run', node: 'hello' },
  { who: 'pip', speaker: 'PIP', dialogue: 'dialogue.pip.next-steps', node: 'report' },
] as const;
/** M7-WORLD-SPEAK-02: each on a two-page line whose second page is voiced. */
const SPEAK02 = [
  { who: 'kade', speaker: 'Captain Kade', dialogue: 'dialogue.kade.first-call', node: 'call' },
  { who: 'ivo', speaker: 'Ivo Serrat', dialogue: 'dialogue.ivo.drone-bay', node: 'drones' },
  { who: 'sorrel', speaker: 'Sorrel Vane', dialogue: 'dialogue.sorrel.harbourmaster', node: 'rules' },
  { who: 'tikk', speaker: 'Tikk-of-Two', dialogue: 'dialogue.tikk.ember-run', node: 'meet' },
  { who: 'quill', speaker: 'Dr. Lian Quill', dialogue: 'dialogue.quill.farwatch-lab', node: 'creatures' },
] as const;
/** M7-WORLD-SPEAK-03: one of each kind of speaking tell, each on a two-page line whose second page is voiced. */
const SPEAK03 = [
  { who: 'rook', speaker: 'Director Sable Rook', dialogue: 'dialogue.rook.helix-gate', node: 'view' },
  { who: 'vess', speaker: 'Vess Nine', dialogue: 'dialogue.vess.salvage-broker', node: 'garden' },
  { who: 'zekk', speaker: 'Zekk-of-Nine', dialogue: 'dialogue.zekk.arbiter', node: 'meet' },
  { who: 'rill', speaker: 'Rill', dialogue: 'dialogue.rill.haul-song', node: 'news' },
  { who: 'tuesday', speaker: 'Tuesday', dialogue: 'dialogue.tuesday.garden', node: 'case' },
  { who: 'ink-in-a-cup', speaker: 'Ink-in-a-Cup', dialogue: 'dialogue.ink-in-a-cup.nursery', node: 'mother' },
  { who: 'prism-under-rain', speaker: 'Prism-Under-Rain', dialogue: 'dialogue.prism-under-rain.vault', node: 'order' },
] as const;
const SPEAKERS = CAST === 'speak03' ? SPEAK03 : CAST === 'speak02' ? SPEAK02 : SPEAK01;

const VIEWS = [
  { name: 'phone', viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  { name: 'pc', viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, hasTouch: false, isMobile: false },
] as const;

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

async function openWith(context: BrowserContext, save: string, errors: string[]): Promise<Page> {
  const first = await context.newPage();
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
  await injectSave(first, save);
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

interface Look {
  readonly talk: string | null;
  readonly src: string;
  readonly voice: string | null;
  readonly marker: boolean;
  readonly name: string;
  readonly page: string;
}

const look = (page: Page): Promise<Look> =>
  page.evaluate(() => {
    const frame = document.querySelector<HTMLElement>('.dialogue-frame .dlg-pic .portrait-frame');
    const marker = document.querySelector<HTMLElement>('.dialogue-frame .dlg-speaking');
    return {
      talk: frame?.dataset['talk'] ?? null,
      src: frame?.querySelector('img')?.getAttribute('src') ?? '',
      voice: (window as unknown as { beltbornVoice?: () => string | null }).beltbornVoice?.() ?? null,
      marker: marker !== null && !marker.hidden,
      name: document.querySelector('.dialogue-frame .fr-title h2')?.textContent ?? '',
      page: document.querySelector('.dialogue-frame .speech')?.getAttribute('data-page') ?? '',
    };
  });

/** Sample the face every ~40 ms for `ms`: the run of frames shown, collapsed ("still x3, talk2 x4, ..."). */
async function sample(page: Page, ms: number): Promise<{ runs: string; frames: Set<string>; voiced: boolean }> {
  const seen: string[] = [];
  let voiced = false;
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const l = await look(page);
    seen.push(l.talk ?? 'none');
    voiced ||= l.voice !== null;
    await page.waitForTimeout(40);
  }
  const runs: string[] = [];
  let last = '';
  let n = 0;
  for (const f of [...seen, '']) {
    if (f === last) n++;
    else {
      if (last) runs.push(`${last} x${n}`);
      last = f;
      n = 1;
    }
  }
  return { runs: runs.join(', '), frames: new Set(seen), voiced };
}

async function shot(page: Page, file: string, scale: number): Promise<void> {
  const box = await page.locator('.dialogue-frame').first().boundingBox();
  if (!box) throw new Error(`${file}: no conversation on screen`);
  const vp = page.viewportSize()!;
  const x = Math.max(0, Math.floor(box.x));
  const y = Math.max(0, Math.floor(box.y));
  const clip = { x, y, width: Math.min(vp.width - x, Math.ceil(box.width)), height: Math.min(vp.height - y, Math.ceil(box.height)) };
  writeFileSync(join(OUT, file), await page.screenshot({ clip }));
  const pic = await page.locator('.dialogue-frame .dlg-pic').first().boundingBox();
  if (pic) writeFileSync(join(OUT, file.replace(/\.png$/, '-face.png')), Raster.fromPng(await page.screenshot({ clip: { x: pic.x, y: pic.y, width: pic.width, height: pic.height } })).scaled(scale).toPng());
}

/** Wait until `test` holds for the face (polled), or give up after `ms`; returns the last look. */
async function until(page: Page, test: (l: Look) => boolean, ms: number): Promise<Look | null> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const l = await look(page);
    if (test(l)) return l;
    await page.waitForTimeout(15);
  }
  return null;
}

async function main(): Promise<void> {
  const server = spawn(process.execPath, [VITE, 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  const failures: string[] = [];
  const fail = (m: string): void => {
    failures.push(m);
    log.push(`FAIL ${m}`);
  };
  try {
    await waitForServer(server);
    const browser = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] });
    for (const view of VIEWS) {
      for (const sp of SPEAKERS) {
        for (const reduced of [false, true]) {
          const prefix = `${view.name}-${sp.who}${reduced ? '-reduced' : ''}`;
          const context = await browser.newContext({ viewport: view.viewport, deviceScaleFactor: view.deviceScaleFactor, hasTouch: view.hasTouch, isMobile: view.isMobile, reducedMotion: reduced ? 'reduce' : 'no-preference' });
          const page = await openWith(context, encodeSave(talking(sp.dialogue, sp.node), 1000, Date.now()), errors);
          await page.waitForSelector('.dialogue-frame .speech[data-page="1"]', { timeout: 10_000 });
          const first = await look(page);
          if (first.name !== sp.speaker) fail(`${prefix}: the panel names ${JSON.stringify(first.name)}, not ${sp.speaker}`);
          // Page 1, before any gesture: silent window only.
          const silent = await sample(page, 2200);
          log.push(`${prefix}: page 1, no voice yet (no gesture): ${silent.runs}${silent.voiced ? ' [a voice played?]' : ''}`);
          if (!reduced && !silent.frames.has('talk2') && !silent.frames.has('talk1')) fail(`${prefix}: no talk frame in the silent window`);
          if (reduced && [...silent.frames].some((f) => f !== 'still')) fail(`${prefix}: frames moved under Reduce motion`);
          const settled = await look(page);
          if (settled.talk !== 'still' || settled.marker) fail(`${prefix}: page 1 not still after its silent window (${settled.talk}, marker ${settled.marker})`);
          // A gesture on the portrait (it does nothing in the game) lets the browser start audio; then the text is tapped,
          // which turns to page 2, whose clip plays.
          const pic = page.locator('.dialogue-frame .dlg-pic').first();
          await (view.hasTouch ? pic.tap() : pic.click());
          await page.waitForTimeout(400);
          const speech = page.locator('.dialogue-frame .speech').first();
          await (view.hasTouch ? speech.tap() : speech.click());
          await page.waitForSelector('.dialogue-frame .speech[data-page="2"]', { timeout: 5_000 });
          const voiced = await until(page, (l) => l.voice !== null && (reduced ? l.marker : l.talk === 'talk2'), 3_000);
          if (!voiced) {
            const l = await look(page);
            log.push(`${prefix}: page 2: no voice clip caught playing with a talk frame (voice ${l.voice}, frame ${l.talk}); the silent window shows instead`);
            const any = await until(page, (x) => (reduced ? x.marker : x.talk === 'talk2' || x.talk === 'talk1'), 1_500);
            if (any) await shot(page, `${prefix}-${reduced ? 'speaking' : 'talking'}.png`, view.deviceScaleFactor === 1 ? 2 : 1);
            else fail(`${prefix}: page 2 never talked`);
          } else {
            await shot(page, `${prefix}-${reduced ? 'speaking' : 'talking'}.png`, view.deviceScaleFactor === 1 ? 2 : 1);
            log.push(`${prefix}: page 2 talking, voice ${voiced.voice}, frame ${voiced.talk}, marker ${voiced.marker}, img ${voiced.src.split('/').pop()}`);
          }
          const during = await sample(page, 1_200);
          log.push(`${prefix}: page 2 while its clip plays: ${during.runs}`);
          if (reduced && [...during.frames].some((f) => f !== 'still')) fail(`${prefix}: frames moved under Reduce motion`);
          // After the clip: still, no marker (allow a long clip up to 15 s).
          const after = await until(page, (l) => l.voice === null && l.talk === 'still' && !l.marker, 15_000);
          if (!after) fail(`${prefix}: did not return to the still face after the clip`);
          else {
            await page.waitForTimeout(300);
            const l = await look(page);
            if (l.talk !== 'still' || l.marker) fail(`${prefix}: moved again after the clip ended (${l.talk}, marker ${l.marker})`);
            await shot(page, `${prefix}-${reduced ? 'after' : 'still'}.png`, view.deviceScaleFactor === 1 ? 2 : 1);
            log.push(`${prefix}: after the clip: frame ${l.talk}, marker ${l.marker}, img ${l.src.split('/').pop()}`);
          }
          await context.close();
        }
      }
    }
    await browser.close();
  } finally {
    server.kill();
  }
  log.push(errors.length === 0 ? 'console errors: none' : `console errors: ${errors.join(' | ')}`);
  log.push(failures.length === 0 ? 'checks: all passed' : `FAILED: ${failures.length}`);
  writeFileSync(join(OUT, 'capture-log.txt'), log.join('\n') + '\n');
  console.log(log.join('\n'));
  if (failures.length > 0) process.exitCode = 1;
}

await main();
