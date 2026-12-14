/**
 * node tools/qa/m7-combat-oomph-hits-capture.ts [out-dir]   (requires a prior `npm run build`)
 *
 * Hit feel in the running game (M7-COMBAT-OOMPH, owner 2026-12-13: "i want it to feel more meaningful with each hit"),
 * focused (not `npm run qa:capture`): the production build in headless Chromium, a real save put on the page's
 * IndexedDB, then title, Combat tester, at two sizes: a phone in landscape (844x390 CSS px at 2 device px; mouse and
 * keyboard, not touch) and a PC window (1280x720). For each:
 * - each of the six guns on its own (two of it, else one, on a Helix Wasp or Bastion) firing on two Red Wake skirmishers: a burst
 *   of crops round the target 33 ms apart on a paused clock from a hit that lands inside the view (`hits-<size>-<gun>.png`, a frame strip), its best frame at
 *   3x, and one full frame showing the damage numbers and the target card's chip bar (`full-<size>-<gun>.png`);
 * - a contact sheet: one row per gun, the four frames with the most going on (`sheet-<size>.png`);
 * - a Helix patrol corvette worn below 15% hull (smoke, sparks, fire), then a strip (`hurt-<size>.png`);
 * - a skirmisher shooting you with your guns quiet: full frames as the edge flash shows (`you-hit-<size>-<n>.png`);
 * - frame cost: the scene update and our hit-feel drawing over a busy fight (two railguns on three corvettes is not a
 *   fit the tester allows on one hull; three skirmishers and four guns on the Bastion instead).
 * Logs probe counters and any console errors to `log.txt`. Read-only: the save is built with the game's own pure
 * functions; the page is watched through ?e2e=1 probes (`beltbornTester`, `beltbornJuice`, `beltbornTiming`,
 * `beltbornWorldToScreen`). QA_PORT picks the preview port (4197). Browser emulation is not device verification.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { Raster } from '../art/lib/raster.ts';
import { FEEL_CAPS } from '../../src/render/hit-feel-fx.ts';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-combat-oomph-hits'));
const PORT = Number(process.env['QA_PORT'] ?? 4197);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist is missing; run `npm run build` first');
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
const GUNS = [
  ['autocannon', 'module.weapon.autocannon-mk1'],
  ['pulse', 'module.weapon.pulse-laser-mk1'],
  ['ion', 'module.weapon.ion-cannon-mk1'],
  ['railgun', 'module.weapon.railgun-mk1'],
  ['missile', 'module.weapon.missile-rack-mk1'],
  ['plasma', 'module.weapon.plasma-lance-mk1'],
] as const;
const SIZES = [
  { name: 'phone', width: 844, height: 390, dpr: 2, half: 64 },
  { name: 'pc', width: 1280, height: 720, dpr: 1, half: 110 },
] as const;
type Size = (typeof SIZES)[number];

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
interface Feel {
  readonly impacts: Record<string, number>;
  readonly ricochets: number;
  readonly flashes: number;
  readonly staggers: number;
  readonly numbers: number;
  readonly numbersPeak: number;
  readonly particlesPeak: number;
  readonly particlesNow: number;
  readonly numbersNow: number;
  readonly dropped: number;
  readonly edgeFlashes: number;
  readonly burning: number;
  readonly sparking: number;
  readonly drawMs: number;
  readonly drawFrames: number;
  readonly drawMsPeak: number;
  readonly numbersShown: readonly { target: string; kind: string; text: string; crit: boolean }[];
}
interface Juice {
  readonly hitstops: number;
  readonly frozenFrames: number;
  readonly kills: number;
  readonly feel: Feel;
}
const tester = (page: Page): Promise<TesterProbe> => page.evaluate(() => (window as unknown as { beltbornTester: () => TesterProbe }).beltbornTester());
const juice = (page: Page): Promise<Juice> => page.evaluate(() => (window as unknown as { beltbornJuice: () => Juice }).beltbornJuice());
const toScreen = (page: Page, x: number, y: number): Promise<{ x: number; y: number }> =>
  page.evaluate(([a, b]) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }).beltbornWorldToScreen(a!, b!), [x, y]);
const timing = (page: Page, since: number): Promise<{ n: number; update: number[]; interval: number[] }> =>
  page.evaluate((s) => (window as unknown as { beltbornTiming: (s: number) => { n: number; update: number[]; interval: number[] } }).beltbornTiming(s), since);
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

function realSave(): string {
  const r = applyCommand(content, createNewGame(content), { type: 'SkipTutorial', id: 'qa.m7-combat-oomph.0' });
  if (!r.ok) throw new Error(r.detail);
  return encodeSave({ ...r.value.state, wallClockMs: Date.UTC(2026, 11, 13) }, 3, Date.UTC(2026, 11, 13), content);
}

async function waitForServer(server: ReturnType<typeof spawn>): Promise<void> {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw new Error(`vite preview exited (code ${server.exitCode}); is port ${PORT} in use?`);
    try {
      if ((await fetch(BASE)).ok) return;
    } catch {
      // not up yet
    }
    await wait(250);
  }
  throw new Error(`vite preview did not start on ${BASE}`);
}

async function seed(page: Page, value: string): Promise<void> {
  await page.goto(`${BASE}?e2e=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  await page.evaluate(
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
}

/** Opens a tester fight: `guns` modules on the first hull that takes them all without a power blocker. */
async function openFight(browser: Browser, size: Size, foe: string, count: number, guns: readonly string[], errors: string[], name: string, log: string[], fakeClock = true): Promise<Page | null> {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.dpr });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (c) => {
    if (c.type() === 'error') errors.push(`${name}: ${c.text()}`);
  });
  // The fake clock lets a burst step the game frame by frame; the frame-cost run keeps the real clock.
  if (fakeClock) await page.clock.install();
  await seed(page, realSave());
  await page.goto(`${BASE}?e2e=1&intro=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  await page.waitForSelector('#title-press:not([hidden])', { timeout: 30_000 });
  await page.click('#title-press');
  await page.waitForSelector('#title-tester', { timeout: 10_000 });
  await page.click('#title-tester');
  await page.waitForSelector('#tester-start', { timeout: 10_000 });
  for (const hull of ['hull.helix.wasp', 'hull.helix.bastion', 'hull.union.titan']) {
    await page.selectOption('#tester-hull', hull);
    await wait(100);
    // Every gun slot, the main mounts included (a hull's default fit can hold a gun there).
    const slots = await page.$$eval('select[id^="tester-slot-weapon-"], select[id^="tester-slot-main-"]', (els) => els.map((e) => ({ id: e.id, options: Array.from((e as HTMLSelectElement).options).map((o) => o.value) })));
    for (const s of slots) await page.selectOption(`#${s.id}`, '');
    let placed = 0;
    // Turrets first (they bear anywhere), then the rest.
    const order = [...slots].sort((a, b) => Number(b.id.endsWith('-4') || b.id.endsWith('-5') || b.id.endsWith('-1')) - Number(a.id.endsWith('-4') || a.id.endsWith('-5') || a.id.endsWith('-1')));
    for (const g of guns) {
      const s = order.find((x) => x.options.includes(g));
      if (!s) continue;
      order.splice(order.indexOf(s), 1);
      await page.selectOption(`#${s.id}`, g);
      placed++;
    }
    const blocked = (await page.locator('#tester-blocker').count()) > 0;
    if (placed === guns.length && !blocked) {
      // Every gun on Auto, so X fires them all at the reticle's target (missiles default to Manual).
      for (let k = 0; k < 8; k++) {
        const manual = page.locator('button.tester-mode.manual').first();
        if ((await manual.count()) === 0) break;
        await manual.click();
      }
      log.push(`  ${name}: ${hull}, ${guns.join(' + ')}`);
      await page.selectOption('#tester-foe-0', foe);
      for (let i = 1; i < count; i++) await page.click('#tester-more-0');
      await page.click('#tester-distance-200').catch(() => undefined);
      if ((await page.locator('#tester-keep-hull').getAttribute('aria-checked')) !== 'true') await page.click('#tester-keep-hull');
      if ((await page.locator('#tester-no-heat').getAttribute('aria-checked')) !== 'true') await page.click('#tester-no-heat');
      await page.click('#tester-start');
      await page.waitForFunction(() => (window as unknown as { beltbornTester: () => { open: boolean } }).beltbornTester().open, null, { timeout: 10_000 });
      const fitted = await page.evaluate(() => {
        const t = (window as unknown as { beltbornTester: () => { fit?: Record<string, string>; fireModes?: unknown } }).beltbornTester();
        return { fit: t.fit, modes: t.fireModes };
      });
      log.push(`  ${name}: fitted ${JSON.stringify(Object.fromEntries(Object.entries(fitted.fit ?? {}).filter(([slot]) => !slot.startsWith('utility'))))}, modes ${JSON.stringify(fitted.modes)}`);
      return page;
    }
  }
  log.push(`  ${name}: no hull took ${guns.join(' + ')}`);
  await context.close();
  return null;
}

async function nearestFoe(page: Page): Promise<{ probe: TesterProbe; foe: Foe | undefined }> {
  const probe = await tester(page);
  const ship = probe.ship;
  const foe = ship ? [...(probe.foes ?? [])].sort((a, b) => Math.hypot(a.x - ship.x, a.y - ship.y) - Math.hypot(b.x - ship.x, b.y - ship.y))[0] : undefined;
  return { probe, foe };
}

/** Keep the reticle on the nearest foe for `ms`, X held when `fire`; stop early when `until` says so. */
async function aimAt(page: Page, ms: number, fire: boolean, until: (f: Foe) => boolean = () => false): Promise<void> {
  if (fire) await page.keyboard.down('KeyX');
  for (let t = 0; t < ms; t += 80) {
    const { foe } = await nearestFoe(page);
    if (foe) {
      if (until(foe)) break;
      const c = await toScreen(page, foe.x, foe.y);
      await page.mouse.move(c.x, c.y);
    }
    await wait(80);
  }
  if (fire) await page.keyboard.up('KeyX');
}

/** Pauses the page's fake clock a moment ahead (the page's clock keeps running while we ask it the time). */
async function freeze(page: Page): Promise<void> {
  for (let k = 0; ; k++) {
    try {
      await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 40 + k * 40);
      return;
    } catch (e) {
      if (k >= 4) throw e;
    }
  }
}

/**
 * A burst of crops round the nearest foe: firing (when `fire`) until a hit lands, then the page's clock is paused
 * (Playwright's fake clock drives the game's frames) and stepped `stepMs` at a time, a crop after each step, so the
 * strip shows one hit frame by frame. Returns each crop with how much hit feel was live.
 */
async function burst(page: Page, size: Size, frames: number, fire: boolean, stepMs = 33): Promise<{ crop: Raster; score: number; line: string; burning: number; sparking: number }[]> {
  const out: { crop: Raster; score: number; line: string; burning: number; sparking: number }[] = [];
  if (fire) await page.keyboard.down('KeyX');
  const half = size.half;
  if (fire) {
    // Wait for a hit that lands while the foe is well inside the game view (so the crop is not under the HUD).
    const view = await page.$eval('canvas', (c) => c.getBoundingClientRect().toJSON() as { x: number; y: number; width: number; height: number });
    const margin = half * 0.7;
    const landed = (f: Feel): number => Object.values(f.impacts).reduce((n, v) => n + v, 0);
    let seen = landed((await juice(page)).feel);
    for (let k = 0; k < 400; k++) {
      const { foe } = await nearestFoe(page);
      let inside = false;
      if (foe) {
        const c = await toScreen(page, foe.x, foe.y);
        await page.mouse.move(c.x, c.y);
        inside = c.x > view.x + margin && c.x < view.x + view.width - margin && c.y > view.y + margin && c.y < view.y + view.height - margin;
      }
      const now = landed((await juice(page)).feel);
      if (now > seen && (inside || k > 300)) break;
      seen = now;
      await wait(20);
    }
  }
  await freeze(page);
  for (let i = 0; i < frames; i++) {
    const { foe } = await nearestFoe(page);
    if (!foe) break;
    const c = await toScreen(page, foe.x, foe.y);
    const clip = { x: Math.round(Math.max(0, Math.min(size.width - half * 2, c.x - half))), y: Math.round(Math.max(0, Math.min(size.height - half * 2, c.y - half))), width: half * 2, height: half * 2 };
    const j = await juice(page);
    const crop = Raster.fromPng(await page.screenshot({ clip }));
    out.push({ burning: j.feel.burning, sparking: j.feel.sparking, crop, score: j.feel.particlesNow + j.feel.numbersNow * 4, line: `+${i * stepMs} ms: particles ${j.feel.particlesNow}, numbers ${JSON.stringify(j.feel.numbersShown.map((n) => `${n.kind}:${n.text}${n.crit ? '!' : ''}`))}, foe hull ${foe.hull} shield ${foe.shield}` });
    await page.clock.runFor(stepMs);
  }
  await page.clock.resume();
  if (fire) await page.keyboard.up('KeyX');
  return out;
}

function strip(crops: readonly Raster[]): Raster {
  const w = crops[0]!.width;
  const h = crops[0]!.height;
  const r = new Raster(crops.length * (w + 2) - 2, h);
  r.fill([8, 13, 25, 255]);
  crops.forEach((c, i) => r.blit(c, i * (w + 2), 0));
  return r;
}

function sheet(rows: readonly (readonly Raster[])[]): Raster {
  const w = rows.find((r) => r.length > 0)?.[0]?.width ?? 1;
  const h = rows.find((r) => r.length > 0)?.[0]?.height ?? 1;
  const cols = Math.max(1, ...rows.map((r) => r.length));
  const out = new Raster(cols * (w + 4) - 4, rows.length * (h + 4) - 4);
  out.fill([8, 13, 25, 255]);
  rows.forEach((row, y) => row.forEach((c, x) => out.blit(c, x * (w + 4), y * (h + 4))));
  return out;
}

const pct = (xs: readonly number[], p: number): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length === 0 ? Number.NaN : s[Math.min(s.length - 1, Math.floor((s.length - 1) * p))]!;
};

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [`M7-COMBAT-OOMPH hit feel capture, ${new Date().toISOString()}`];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    for (const size of SIZES) {
      log.push(`\n== ${size.name} ${size.width}x${size.height} @${size.dpr}`);
      const rows: Raster[][] = [];
      for (const [gun, module] of GUNS) {
        const name = `${size.name}-${gun}`;
        // Two of the gun (one where no hull takes two), so the strip catches more hits.
        // A pair of railguns can kill two skirmishers before the strip starts: four of them for it.
        const foes = gun === 'railgun' ? 4 : 2;
        const page = (await openFight(browser, size, 'enemy.red-wake.skirmisher', foes, [module, module], errors, name, log)) ?? (await openFight(browser, size, 'enemy.red-wake.skirmisher', foes, [module], errors, name, log));
        if (!page) {
          rows.push([]);
          continue;
        }
        await wait(1500);
        // Close in, then fire until its shield is down, so the burst shows hull hits (and a shield hit or two first).
        await page.keyboard.down('KeyW');
        await wait(500);
        await page.keyboard.up('KeyW');
        await aimAt(page, 6000, true, (f) => f.shield <= 0);
        const shots = await burst(page, size, 16, true);
        const j = await juice(page);
        // A full frame with the numbers and the target card: fire until a number is up.
        await page.keyboard.down('KeyX');
        for (let k = 0; k < 40; k++) {
          const { foe } = await nearestFoe(page);
          if (foe) {
            const c = await toScreen(page, foe.x, foe.y);
            await page.mouse.move(c.x, c.y);
          }
          if ((await juice(page)).feel.numbersNow > 0) break;
          await wait(50);
        }
        await freeze(page);
        writeFileSync(join(OUT, `full-${name}.png`), await page.screenshot());
        await page.clock.resume();
        await page.keyboard.up('KeyX');
        log.push(`  ${name}: impacts ${JSON.stringify(j.feel.impacts)}, flashes ${j.feel.flashes}, staggers ${j.feel.staggers}, ricochets ${j.feel.ricochets}, hitstops ${j.hitstops} (${j.frozenFrames} frames), kills ${j.kills}, particles peak ${j.feel.particlesPeak}, numbers peak ${j.feel.numbersPeak}, dropped ${j.feel.dropped}`);
        shots.forEach((s, i) => log.push(`    ${i}: ${s.line}`));
        if (shots.length > 0) {
          writeFileSync(join(OUT, `hits-${name}.png`), strip(shots.map((s) => s.crop)).toPng());
          const best = [...shots].sort((a, b) => b.score - a.score);
          writeFileSync(join(OUT, `hits-${name}-3x.png`), best[0]!.crop.scaled(3).toPng());
          rows.push(best.slice(0, 4).map((s) => s.crop));
        } else rows.push([]);
        await page.context().close();
      }
      writeFileSync(join(OUT, `sheet-${size.name}.png`), sheet(rows).toPng());
      log.push(`  sheet rows: ${GUNS.map(([g]) => g).join(', ')}`);

      // The hurt hull: a corvette worn below 15% hull, then watched.
      {
        const name = `${size.name}-hurt`;
        const page = await openFight(browser, size, 'enemy.helix.patrol-corvette', 1, ['module.weapon.autocannon-mk1', 'module.weapon.autocannon-mk1'], errors, name, log);
        if (page) {
          await wait(1200);
          const hullMax = (content.enemies.get('enemy.helix.patrol-corvette')?.hull ?? 260) * 1000;
          await aimAt(page, 40_000, true, (f) => f.hull < hullMax * 0.13);
          const { foe } = await nearestFoe(page);
          // Wait (guns quiet) until the corvette is well inside the game view, so the crop holds all of it.
          const view = await page.$eval('canvas', (c) => c.getBoundingClientRect().toJSON() as { x: number; y: number; width: number; height: number });
          const margin = size.half * 0.6;
          for (let k = 0; k < 30; k++) {
            const near = (await nearestFoe(page)).foe;
            if (!near) break;
            const c = await toScreen(page, near.x, near.y);
            if (c.x > view.x + margin && c.x < view.x + view.width - margin && c.y > view.y + margin && c.y < view.y + view.height - margin) break;
            await wait(100);
          }
          const shots = await burst(page, size, 10, false);
          const after = (await nearestFoe(page)).foe;
          // Hull shares as the strip starts and ends; burning and sparking are the hulls drawn on fire / sparking in the strip's frames.
          log.push(`  ${name}: corvette hull ${foe ? Math.round((foe.hull / hullMax) * 100) : '?'}% then ${after ? Math.round((after.hull / hullMax) * 100) : 'gone'}%; burning per frame ${JSON.stringify(shots.map((x) => x.burning))}, sparking per frame ${JSON.stringify(shots.map((x) => x.sparking))}`);
          if (shots.length > 0) {
            writeFileSync(join(OUT, `hurt-${size.name}.png`), strip(shots.map((s) => s.crop)).toPng());
            writeFileSync(join(OUT, `hurt-${size.name}-3x.png`), shots[0]!.crop.scaled(3).toPng());
          }
          writeFileSync(join(OUT, `full-${name}.png`), await page.screenshot());
          await page.context().close();
        }
      }

      // Hits on you: guns quiet, a skirmisher shooting; full frames as the edge flash shows.
      {
        const name = `${size.name}-you`;
        const page = await openFight(browser, size, 'enemy.red-wake.skirmisher', 2, ['module.weapon.autocannon-mk1'], errors, name, log);
        if (page) {
          await wait(800);
          let seen = (await juice(page)).feel.edgeFlashes;
          let shots = 0;
          for (let k = 0; k < 400 && shots < 3; k++) {
            const now = (await juice(page)).feel.edgeFlashes;
            if (now > seen) {
              seen = now;
              shots++;
              await freeze(page);
              writeFileSync(join(OUT, `you-hit-${size.name}-${shots}.png`), await page.screenshot());
              await page.clock.resume();
            } else await wait(15);
          }
          log.push(`  ${name}: edge flashes ${seen}, frames caught ${shots}`);
          await page.context().close();
        }
      }

      // Frame cost in a busy fight: five guns on four skirmishers, firing, on the real clock.
      {
        const name = `${size.name}-busy`;
        const page = await openFight(browser, size, 'enemy.red-wake.skirmisher', 4, ['module.weapon.autocannon-mk1', 'module.weapon.railgun-mk1', 'module.weapon.missile-rack-mk1', 'module.weapon.ion-cannon-mk1', 'module.weapon.plasma-lance-mk1'], errors, name, log, false);
        if (page) {
          await wait(1500);
          const before = await juice(page);
          const t0 = (await timing(page, 0)).n;
          await aimAt(page, 8000, true);
          const t = await timing(page, t0);
          const after = await juice(page);
          const drawFrames = after.feel.drawFrames - before.feel.drawFrames;
          const drawMean = drawFrames > 0 ? (after.feel.drawMs - before.feel.drawMs) / drawFrames : Number.NaN;
          log.push(`  ${name}: ${t.update.length} frames; scene update ms p50 ${pct(t.update, 0.5).toFixed(2)} p95 ${pct(t.update, 0.95).toFixed(2)} p99 ${pct(t.update, 0.99).toFixed(2)} max ${Math.max(...t.update).toFixed(2)}; interval p50 ${pct(t.interval, 0.5).toFixed(1)} p95 ${pct(t.interval, 0.95).toFixed(1)}; hit feel drawing mean ${drawMean.toFixed(3)} ms, peak ${after.feel.drawMsPeak.toFixed(2)} ms; particles peak ${after.feel.particlesPeak} (cap ${FEEL_CAPS.particles}), dropped ${after.feel.dropped}, numbers peak ${after.feel.numbersPeak}; impacts ${JSON.stringify(after.feel.impacts)}`);
          writeFileSync(join(OUT, `full-${name}.png`), await page.screenshot());
          await page.context().close();
        }
      }
    }
    await browser.close();
  } finally {
    server.kill();
  }
  log.push(`\nconsole errors: ${errors.length === 0 ? 'none' : ''}`, ...errors);
  writeFileSync(join(OUT, 'log.txt'), `${log.join('\n')}\n`);
  console.log(log.join('\n'));
}

await main();
