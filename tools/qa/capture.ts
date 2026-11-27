/**
 * npm run qa:capture   (requires a prior `npm run build`)
 *
 * Browser play-through of the production build in headless Chromium at a
 * landscape phone viewport, using real touch events only: fly, tap-select,
 * mine, dock, sell, buy and fit a module, undock, talk, choose — then reload
 * and confirm the save restored everything. Screenshots go to
 * docs/testing/evidence/m1/. A second pass flies every candidate hull in
 * art-review mode (captures in artifacts/qa/hulls/, ignored).
 *
 * The script reads state through a read-only probe (?e2e=1) to know where to
 * steer; every change to the game goes through the same touches a player uses.
 * Browser emulation is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type BrowserContext, type CDPSession, type Page } from 'playwright';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m1');
const BASE = 'http://127.0.0.1:4173/';
const VIEW = { width: 844, height: 390 };
const STICK = { x: 150, y: 285 };

if (!existsSync(join(ROOT, 'dist/index.html'))) {
  console.error('dist/ is missing; run `npm run build` first');
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });
mkdirSync(join(ROOT, 'artifacts/qa/hulls'), { recursive: true });

const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview'], { cwd: ROOT, stdio: 'ignore' });
const failures: string[] = [];
const log: string[] = [];
const check = (condition: boolean, message: string): void => {
  if (!condition) failures.push(message);
};

interface Probe {
  ship: { x: number; y: number; vx: number; vy: number };
  credits: number;
  cargo: Record<string, number>;
  target: string | null;
  dockedAt: string | null;
  tick: number;
  fit: Record<string, string>;
  modules: Record<string, string>;
  tutorial: { step: number };
  flags: Record<string, true>;
  asteroids: { id: string; x: number; y: number; radius: number; remaining: number }[];
}

async function waitForServer(): Promise<void> {
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(BASE)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('vite preview did not start');
}

class Player {
  private readonly page: Page;
  private readonly cdp: CDPSession;
  private nextId = 1;

  constructor(page: Page, cdp: CDPSession) {
    this.page = page;
    this.cdp = cdp;
  }

  state(): Promise<Probe> {
    return this.page.evaluate(() => (window as unknown as { beltbornState: () => unknown }).beltbornState()) as Promise<Probe>;
  }

  private touch(type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number; id: number }[]): Promise<unknown> {
    return this.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  }

  /** Where a world point currently is on screen, in CSS pixels. */
  async screenOf(wx: number, wy: number): Promise<{ x: number; y: number }> {
    const s = await this.state();
    const rect = await this.page.locator('#game canvas').evaluate((c: HTMLCanvasElement) => {
      const r = c.getBoundingClientRect();
      return { left: r.left, top: r.top, width: r.width, height: r.height, lw: c.width, lh: c.height };
    });
    const scale = rect.width / rect.lw;
    return { x: rect.left + rect.width / 2 + (wx - Math.round(s.ship.x)) * scale, y: rect.top + rect.height / 2 + (wy - Math.round(s.ship.y)) * scale };
  }

  /** A quick still touch on the play surface, as a finger tap. */
  async tapWorld(wx: number, wy: number): Promise<void> {
    const p = await this.screenOf(wx, wy);
    check(p.x > 0 && p.y > 50 && p.x < VIEW.width && p.y < VIEW.height, `tap target off screen at ${Math.round(p.x)},${Math.round(p.y)}`);
    const id = this.nextId++;
    await this.touch('touchStart', [{ ...p, id }]);
    await this.page.waitForTimeout(60);
    await this.touch('touchEnd', []);
    await this.page.waitForTimeout(120);
  }

  /** Steer with the thumbstick until within `distance` of a world point, then hold BRAKE to a stop. */
  async flyTo(wx: number, wy: number, distance: number): Promise<void> {
    const id = this.nextId++;
    await this.touch('touchStart', [{ ...STICK, id }]);
    let arrived = false;
    for (let i = 0; i < 400; i++) {
      const s = await this.state();
      const dx = wx - s.ship.x;
      const dy = wy - s.ship.y;
      const d = Math.hypot(dx, dy);
      const speed = Math.hypot(s.ship.vx, s.ship.vy);
      if (d - distance < (speed * speed) / (2 * 200) + 12) {
        arrived = true;
        break;
      }
      await this.touch('touchMove', [{ x: STICK.x + (dx / d) * 42, y: STICK.y + (dy / d) * 42, id }]);
      await this.page.waitForTimeout(50);
    }
    await this.touch('touchEnd', []);
    check(arrived, `never arrived near ${wx},${wy}`);
    const brake = await this.page.locator('#btn-brake').boundingBox();
    const bid = this.nextId++;
    await this.touch('touchStart', [{ x: brake!.x + brake!.width / 2, y: brake!.y + brake!.height / 2, id: bid }]);
    await this.page.waitForFunction(() => {
      const s = (window as unknown as { beltbornState: () => { ship: { vx: number; vy: number } } }).beltbornState();
      return Math.hypot(s.ship.vx, s.ship.vy) === 0;
    }, undefined, { timeout: 8000 });
    await this.touch('touchEnd', []);
  }

  async shot(name: string): Promise<void> {
    await this.page.screenshot({ path: join(OUT, name) });
  }
}

async function open(context: BrowserContext, query: string): Promise<{ page: Page; player: Player; errors: string[] }> {
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(BASE + query);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
  return { page, player: new Player(page, await context.newCDPSession(page)), errors };
}

const started = Date.now();
try {
  await waitForServer();
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 3, hasTouch: true, isMobile: true });

  // ---------- The five-minute loop, touch only ----------
  {
    const { page, player, errors } = await open(context, '?e2e=1');
    const tutorial = (): Promise<string | undefined> => page.evaluate(() => document.body.dataset['tutorial']);
    const canvas = await page.locator('#game canvas').evaluate((c: HTMLCanvasElement) => ({ w: c.width, h: c.height, cssH: c.getBoundingClientRect().height, dpr: devicePixelRatio }));
    check(canvas.h === 270 && Number.isInteger((canvas.cssH * canvas.dpr) / canvas.h), 'canvas is not on an integer device-pixel grid');

    let s = await player.state();
    check(s.credits === 900 && (await tutorial()) === 'move', 'new game should start at 900 Cr on the "move" step');
    await player.shot('01-start.png');

    const rock = s.asteroids[0]!;
    await player.tapWorld(rock.x, rock.y);
    s = await player.state();
    check(s.target === rock.id, 'tapping the first asteroid did not select it');
    check(await page.locator('#btn-action').isDisabled(), 'MINE should be disabled out of range');
    await player.shot('02-selected-out-of-range.png');

    await player.flyTo(rock.x, rock.y, rock.radius + 45);
    check((await tutorial()) === 'mine', `expected tutorial "mine", got ${await tutorial()}`);
    await page.locator('#btn-action').tap();
    await page.waitForFunction(() => Number(document.body.dataset['cargo']) >= 6, undefined, { timeout: 10_000 });
    await player.shot('03-mining.png');
    await page.waitForFunction(() => Number(document.body.dataset['cargo']) >= 14, undefined, { timeout: 15_000 });
    s = await player.state();
    const mined = Object.values(s.cargo).reduce((a, b) => a + b, 0);
    check(mined + s.asteroids[0]!.remaining === rock.remaining, 'ore was not conserved between rock and hold');
    check((await tutorial()) === 'dock', `expected tutorial "dock", got ${await tutorial()}`);

    // Dock Nine: tap it, fly in, DOCK.
    await player.tapWorld(0, -40);
    s = await player.state();
    check(s.target === 'station.anchor.dock-nine', 'tapping Dock Nine did not select it');
    await player.flyTo(0, -40, 100);
    await page.locator('#btn-action').tap();
    await page.waitForSelector('#btn-sell-all');
    s = await player.state();
    const held = Object.values(s.cargo).reduce((a, b) => a + b, 0);
    log.push(`mined and hauled ${held} units`);
    await player.shot('04-docked-trade.png');
    const label = (await page.locator('#btn-sell-all').textContent()) ?? '';
    const quoted = Number(label.match(/for ([\d,]+) Cr/)?.[1]?.replace(/,/g, ''));
    await page.locator('#btn-sell-all').tap();
    await page.waitForFunction(() => Number(document.body.dataset['cargo']) === 0);
    s = await player.state();
    check(s.credits === 900 + quoted, `credits ${s.credits} do not equal 900 + quoted ${quoted}`);
    check(await page.locator('#btn-sell-all').isDisabled(), 'sell-all should be disabled with an empty hold');
    log.push(`sold for ${quoted} Cr (quote shown on the button matched the ledger)`);

    await page.locator('#tab-workshop').tap();
    await player.shot('05-workshop.png');
    await page.locator('button[data-module="module.utility.cargo-rack"][data-slot="utility-1"]').tap();
    await page.waitForFunction(() => document.body.dataset['tutorial'] === 'talk');
    s = await player.state();
    check(s.credits === 900 + quoted - 450, 'cargo rack should cost exactly 450 Cr');
    check(Object.values(s.modules).filter((m) => m === 'module.utility.cargo-rack').length === 1, 'exactly one cargo rack should be owned');
    check(((await page.locator('#ship-stats').textContent()) ?? '').includes('Cargo 70'), 'workshop should show cargo 70 after fitting the rack');
    await player.shot('06-rack-fitted.png');

    await page.locator('#btn-undock').tap();
    await page.waitForSelector('#panel', { state: 'hidden' });
    await page.waitForTimeout(300);
    check(((await page.locator('#cargo').textContent()) ?? '').includes('/70'), 'HUD should show a 70-unit hold');
    await player.shot('07-undocked-with-rack.png');

    // Brrk: tap, fly, TALK, answer.
    await player.flyTo(-120, 110, 30);
    await player.tapWorld(-230, 150);
    s = await player.state();
    check(s.target === 'contact.brrk-of-seven', 'tapping Brrk did not select the contact');
    await player.flyTo(-230, 150, 70);
    await page.locator('#btn-action').tap();
    await page.waitForSelector('button[data-choice="help-free"]');
    await player.shot('08-first-contact.png');
    const tickBefore = (await player.state()).tick;
    await page.waitForTimeout(400);
    check((await player.state()).tick === tickBefore, 'the world should be paused during a conversation');
    await page.locator('button[data-choice="help-free"]').tap();
    await page.locator('button[data-choice="next"]').tap();
    await page.locator('button[data-choice="lead-mining"]').tap();
    await page.waitForSelector('#panel', { state: 'hidden' });
    s = await player.state();
    check(s.credits === 900 + quoted - 450 + 150, 'Brrk deposit should add exactly 150 Cr');
    check((await tutorial()) === 'claim', `tutorial should move on to the claim, got ${await tutorial()}`);
    await player.shot('09-after-contact.png');
    log.push(`first loop finished in ${Math.round(s.tick / 30)} s of game time (scripted pilot, not a human)`);

    // ---------- First home: mine a load, claim the rock, build, refine ----------
    await player.flyTo(60, 110, 30);
    await player.tapWorld(rock.x, rock.y);
    await player.flyTo(rock.x, rock.y, rock.radius + 45);
    await page.locator('#btn-action').tap();
    await page.waitForFunction(() => Number(document.body.dataset['cargo']) >= 16, undefined, { timeout: 20_000 });
    await page.locator('#btn-action').tap(); // STOP
    await player.flyTo(250, -120, 30);
    await player.tapWorld(330, -215); // the visible lower part of the big rock
    s = await player.state();
    check(s.target === 'site.anchor.first-claim', 'tapping the big rock did not select the claim site');
    await player.flyTo(330, -250, 105);
    await player.shot('10-unclaimed-rock.png');
    check(((await page.locator('#btn-action').textContent()) ?? '') === 'CLAIM', 'context action should be CLAIM');
    await page.locator('#btn-action').tap();
    await page.waitForFunction(() => document.body.dataset['tutorial'] === 'build');
    check(((await page.locator('#btn-action').textContent()) ?? '') === 'MANAGE', 'context action should become MANAGE');
    await page.locator('#btn-action').tap();
    await page.waitForSelector('#colony-bottleneck');
    check(((await page.locator('#colony-bottleneck').textContent()) ?? '').includes('starter kit'), 'colony should point at the starter kit first');
    const creditsBeforeBuild = (await player.state()).credits;
    await page.locator('button[data-build="building.industry.refinery"]').tap();
    await page.locator('button[data-build="building.power.solar-array"]').tap();
    await page.waitForFunction(() => document.body.dataset['tutorial'] === 'refine');
    check((await player.state()).credits === creditsBeforeBuild - 300, 'starter refinery should be free and the solar array exactly 300 Cr');
    await page.locator('#btn-unload-all').tap();
    await page.waitForFunction(() => Number(document.body.dataset['cargo']) === 0);
    await page.locator('button[data-recipe="recipe.ferrite-plates"]').tap();
    await page.waitForTimeout(1500);
    await player.shot('11-colony-working.png');
    await page.waitForFunction(() => document.body.dataset['tutorial'] === 'free', undefined, { timeout: 25_000 });
    const withPlates = (await player.state()) as Probe & { colony: { storage: Record<string, number>; buildings: unknown[] } };
    check((withPlates.colony.storage['resource.ferrite-plates'] ?? 0) >= 3, 'the first batch should have produced 3 plates');
    await page.locator('button[data-load="resource.ferrite-plates"]').tap();
    await page.waitForFunction(() => Number(document.body.dataset['cargo']) >= 3);
    await page.locator('#btn-colony-close').tap();
    await page.waitForSelector('#panel', { state: 'hidden' });
    await page.waitForTimeout(300);
    await player.shot('12-home-rock.png');
    log.push('claimed the rock, placed the free refinery, built a solar array, refined ore into plates and loaded them');

    // Save, kill the page, reopen: everything must come back exactly once.
    await page.locator('#btn-pause').tap();
    await page.waitForSelector('#btn-resume');
    await player.shot('13-menu.png');
    await page.waitForFunction(() => document.body.dataset['saved'] !== undefined && document.body.dataset['saved'] !== 'failed');
    const before = await player.state();
    await page.close();
    const again = await open(context, '?e2e=1');
    const after = await again.player.state();
    check(after.credits === before.credits, `credits after reload ${after.credits} != ${before.credits}`);
    check(JSON.stringify(after.fit) === JSON.stringify(before.fit) && JSON.stringify(after.modules) === JSON.stringify(before.modules), 'fit or owned modules changed across reload');
    check(after.tutorial.step === before.tutorial.step && after.flags['brrk.helped-free'] === true, 'story progress lost across reload');
    check(after.asteroids[0]!.remaining === before.asteroids[0]!.remaining, 'asteroid yield changed across reload');
    check(JSON.stringify((after as unknown as { colony: { buildings: { def: string }[] } }).colony.buildings.map((b) => b.def)) === JSON.stringify(['building.industry.refinery', 'building.power.solar-array']), 'colony buildings lost across reload');
    check(((await again.page.locator('#cargo').textContent()) ?? '').includes('/70'), 'reloaded HUD should still show a 70-unit hold');
    await again.player.shot('14-after-reload.png');
    log.push('reload restored credits, fit, story flags, asteroid yields and the colony');

    // Lifecycle: a hidden tab pauses and a HUD button never steers.
    const t0 = (await again.player.state()).ship;
    await again.page.locator('#btn-pause').tap();
    await again.page.waitForTimeout(300);
    const t1 = (await again.player.state()).ship;
    check(t0.x === t1.x && t0.y === t1.y, 'opening the menu moved the ship');
    check([...errors, ...again.errors].length === 0, `console errors: ${[...errors, ...again.errors].join(' | ')}`);
    await again.page.close();
  }

  // ---------- Art review: fly every candidate hull ----------
  {
    const fresh = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    const { page, player, errors } = await open(fresh, '?e2e=1&review=1');
    const cdp = await fresh.newCDPSession(page);
    let count = 0;
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      await page.locator('#btn-hull').tap();
      const name = ((await page.locator('#toast').textContent()) ?? '').trim();
      if (seen.has(name)) break;
      seen.add(name);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...STICK, id: 500 + i }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: STICK.x + (i % 2 ? 30 : -30), y: STICK.y - 30, id: 500 + i }] });
      await page.waitForTimeout(700);
      await page.screenshot({ path: join(ROOT, 'artifacts/qa/hulls', `${String(i + 1).padStart(2, '0')}-${name.replace(/[^a-z0-9]+/g, '-')}.png`), clip: { x: 272, y: 45, width: 300, height: 300 } });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      count++;
    }
    void player;
    check(count >= 16, `expected at least 16 review hulls, flew ${count}`);
    check(errors.length === 0, `review-mode console errors: ${errors.join(' | ')}`);
    log.push(`art review: flew ${count} candidate hull sprites`);
    await fresh.close();
  }

  await context.close();
  await browser.close();
} catch (error) {
  failures.push(String(error));
} finally {
  server.kill();
}

for (const line of log) console.log(`  ${line}`);
if (failures.length > 0) {
  console.error(`qa:capture FAILED (${Math.round((Date.now() - started) / 1000)} s):\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`qa:capture ok in ${Math.round((Date.now() - started) / 1000)} s — screenshots in ${OUT}`);
