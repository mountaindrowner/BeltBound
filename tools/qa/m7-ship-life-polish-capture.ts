/**
 * node tools/qa/m7-ship-life-polish-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * Hostile ship life cues in the running game (M7-SHIP-LIFE-POLISH), focused (not `npm run qa:capture`): the production
 * build in headless Chromium at a PC window (1280x720), a real save put on the page's IndexedDB first, then title,
 * Combat tester. Two fights:
 * - the Helix arcshell frigate (it flies the Bastion): the reticle on it and X held until its shield drops, then the
 *   guns held while its shield refills after the recharge delay; a burst of crops while the scene reports it refilling
 *   (the Bastion's projector arc sweeps on the Arcshell refill cue);
 * - the Red Wake skirmisher (it flies the Jackal): a burst while it attacks, with the recoils its parts took (the
 *   scene's count of bolts drawn leaving its gun).
 * Each fight writes a full still, a strip of crops round the foe 80 ms apart, the first crop at 3x, and logs per crop
 * the foe's distance, hull and shield, its life mode, pose key, refill state and recoil and launch counts, and any
 * console errors. Read-only: the save is built through the game's own pure functions; the page is watched through
 * ?e2e=1 (`beltbornTester`, `beltbornHostileLife`, `beltbornWorldToScreen`). QA_PORT picks the preview port (4196).
 * Browser emulation is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { Raster } from '../art/lib/raster.ts';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-ship-life-polish'));
const PORT = Number(process.env['QA_PORT'] ?? 4196);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
const BURST = 12;
const BURST_GAP_MS = 80;
const HALF = 150;

function realSave(): string {
  const r = applyCommand(content, createNewGame(content), { type: 'SkipTutorial', id: 'qa.m7-ship-life-polish.0' });
  if (!r.ok) throw new Error(r.detail);
  return encodeSave({ ...r.value.state, wallClockMs: Date.UTC(2026, 11, 10) }, 3, Date.UTC(2026, 11, 10), content);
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

async function seed(context: BrowserContext, value: string): Promise<void> {
  const first = await context.newPage();
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  await first.evaluate(
    (v) =>
      new Promise<void>((done, fail) => {
        const req = indexedDB.open('beltborn', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('saves');
        req.onsuccess = () => {
          const tx = req.result.transaction('saves', 'readwrite');
          tx.objectStore('saves').put(v, 'save.slot-a');
          tx.oncomplete = () => {
            req.result.close();
            done();
          };
          tx.onerror = () => fail(tx.error);
        };
        req.onerror = () => fail(req.error);
      }),
    value,
  );
  await first.close();
}

interface Foe {
  readonly id: string;
  readonly def: string;
  readonly x: number;
  readonly y: number;
  readonly hull: number;
  readonly shield: number;
}
interface TesterProbe {
  readonly open: boolean;
  readonly tick?: number;
  readonly ship?: { readonly x: number; readonly y: number };
  readonly foes?: readonly Foe[];
}
interface HostileLife {
  readonly id: string;
  readonly mode: string | null;
  readonly pose: string;
  readonly recoils: number;
  readonly launches: number;
  readonly charging: boolean;
}
const tester = (page: Page): Promise<TesterProbe> => page.evaluate(() => (window as unknown as { beltbornTester: () => TesterProbe }).beltbornTester());
const lives = (page: Page): Promise<readonly HostileLife[]> => page.evaluate(() => (window as unknown as { beltbornHostileLife: () => readonly HostileLife[] }).beltbornHostileLife());
const toScreen = (page: Page, x: number, y: number): Promise<{ x: number; y: number }> =>
  page.evaluate(([a, b]) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(a!, b!), [x, y]);
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function foeOf(page: Page, def: string): Promise<{ probe: TesterProbe; foe: Foe | undefined; life: HostileLife | undefined }> {
  const probe = await tester(page);
  const foe = (probe.foes ?? []).find((f) => f.def === def);
  const life = foe ? (await lives(page)).find((l) => l.id === foe.id) : undefined;
  return { probe, foe, life };
}

/** Keep the reticle on the foe for `ms`, X held when `fire`. */
async function aimAt(page: Page, def: string, ms: number, fire: boolean): Promise<void> {
  if (fire) await page.keyboard.down('KeyX');
  for (let t = 0; t < ms; t += 100) {
    const { foe } = await foeOf(page, def);
    if (foe) {
      const c = await toScreen(page, foe.x, foe.y);
      await page.mouse.move(c.x, c.y);
    }
    await wait(100);
  }
  if (fire) await page.keyboard.up('KeyX');
}

async function burst(page: Page, name: string, def: string, lines: string[]): Promise<number> {
  const crops: Raster[] = [];
  for (let i = 0; i < BURST; i++) {
    const { probe, foe, life } = await foeOf(page, def);
    if (!foe || !probe.ship) {
      lines.push(`  ${i}: no ${def} on the field`);
      break;
    }
    const c = await toScreen(page, foe.x, foe.y);
    await page.mouse.move(c.x, c.y);
    const clip = { x: Math.max(0, Math.round(c.x - HALF)), y: Math.max(0, Math.round(c.y - HALF)), width: HALF * 2, height: HALF * 2 };
    const inside = clip.x + clip.width <= 1280 && clip.y + clip.height <= 720;
    if (i === 0) writeFileSync(join(OUT, `ingame-${name}.png`), await page.screenshot());
    if (inside) crops.push(Raster.fromPng(await page.screenshot({ clip })));
    const l = life ? `mode ${life.mode ?? 'none'}, pose ${life.pose}, refilling ${life.charging}, recoils ${life.recoils}, launches ${life.launches}` : 'no life';
    lines.push(`  ${i}: tick ${probe.tick}, ${foe.id} ${Math.round(Math.hypot(foe.x - probe.ship.x, foe.y - probe.ship.y))} px off, hull ${foe.hull}, shield ${foe.shield}; ${l}${inside ? '' : ', off screen (no crop)'}`);
    await wait(BURST_GAP_MS);
  }
  if (crops.length > 0) {
    const strip = new Raster(crops.length * (HALF * 2 + 2) - 2, HALF * 2);
    crops.forEach((r, i) => strip.blit(r, i * (HALF * 2 + 2), 0));
    writeFileSync(join(OUT, `ingame-${name}-1x.png`), strip.toPng());
    writeFileSync(join(OUT, `ingame-${name}-3x.png`), crops[0]!.scaled(3).toPng());
  }
  return crops.length;
}

async function openFight(context: BrowserContext, def: string, errors: string[], name: string): Promise<Page> {
  await seed(context, realSave());
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (c) => {
    if (c.type() === 'error') errors.push(`${name}: ${c.text()}`);
  });
  await page.goto(`${BASE}?e2e=1&intro=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  await page.waitForSelector('#title-press:not([hidden])', { timeout: 30_000 });
  await page.click('#title-press');
  await page.waitForSelector('#title-tester', { timeout: 10_000 });
  await page.click('#title-tester');
  await page.waitForSelector('#tester-start', { timeout: 10_000 });
  await page.selectOption('#tester-foe-0', def);
  await page.click('#tester-keep-hull');
  await page.click('#tester-start');
  await page.waitForFunction(() => (window as unknown as { beltbornTester: () => { open: boolean } }).beltbornTester().open, null, { timeout: 10_000 });
  return page;
}

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    {
      // The arcshell frigate: knock its shield down, stop, and catch it refilling.
      const name = 'frigate-refill';
      const def = 'enemy.helix.shield-frigate';
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const page = await openFight(context, def, errors, name);
      await wait(3000);
      await page.keyboard.down('KeyW');
      await wait(900);
      await page.keyboard.up('KeyW');
      const before = await foeOf(page, def);
      await aimAt(page, def, 6000, true);
      const hit = await foeOf(page, def);
      const lines: string[] = [`  shield before firing ${before.foe?.shield}, after 6 s of fire ${hit.foe?.shield}`];
      // Wait (aiming, not firing) for the scene to report its Arcshell refilling, at most 15 s.
      let waited = 0;
      while (waited < 15_000 && !(await foeOf(page, def)).life?.charging) {
        await aimAt(page, def, 300, false);
        waited += 300;
      }
      lines.push(`  refilling reported after ${waited} ms`);
      const n = await burst(page, name, def, lines);
      log.push(`${name} (${def} flies hull.helix.bastion), ${n} crops:`, ...lines);
      await context.close();
    }
    {
      // The skirmisher firing: its parts take the recoil of each bolt drawn leaving its gun.
      const name = 'skirmisher-fire';
      const def = 'enemy.red-wake.skirmisher';
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const page = await openFight(context, def, errors, name);
      await wait(3000);
      await page.keyboard.down('KeyW');
      await wait(700);
      await page.keyboard.up('KeyW');
      await aimAt(page, def, 800, false);
      const lines: string[] = [];
      const n = await burst(page, name, def, lines);
      log.push(`${name} (${def} flies hull.ragline.jackal), ${n} crops:`, ...lines);
      await context.close();
    }
    await browser.close();
  } finally {
    server.kill();
  }
  log.push(errors.length === 0 ? 'console errors: none' : `console errors: ${errors.join(' | ')}`);
  writeFileSync(join(OUT, 'ingame-log.txt'), log.join('\n') + '\n');
  console.log(log.join('\n'));
}

await main();
