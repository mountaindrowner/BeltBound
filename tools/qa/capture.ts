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
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type BrowserContext, type CDPSession, type Page } from 'playwright';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, FUEL_CELL, type Command } from '../../src/domain/commands.ts';
import { gateRoute } from '../../src/domain/world.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';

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
  private stickDown = 0;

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
    if (!(p.x > 0 && p.y > 30 && p.x < VIEW.width && p.y < VIEW.height)) {
      const s = await this.state();
      const caller = (new Error().stack ?? '').split('\n')[2]?.trim() ?? '';
      check(false, `tap target ${wx},${wy} off screen at ${Math.round(p.x)},${Math.round(p.y)} (ship at ${Math.round(s.ship.x)},${Math.round(s.ship.y)}; ${caller})`);
    }
    const id = this.nextId++;
    await this.touch('touchStart', [{ ...p, id }]);
    await this.page.waitForTimeout(60);
    await this.touch('touchEnd', []);
    await this.page.waitForTimeout(120);
  }

  /** Steer with the thumbstick until within `distance` of a world point, then hold BRAKE to a stop. */
  async flyTo(wx: number, wy: number, distance: number, retries = 2): Promise<void> {
    // Already there: touching the stick for an instant would read as a tap on empty space and clear the target.
    const at = await this.state();
    const atSpeed = Math.hypot(at.ship.vx, at.ship.vy);
    if (Math.hypot(wx - at.ship.x, wy - at.ship.y) - distance < (atSpeed * atSpeed) / (2 * 200) + 12) return;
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
    // Fast hulls brake harder than the stopping estimate assumes and can stop short; close the gap from rest.
    const end = await this.state();
    if (retries > 0 && Math.hypot(wx - end.ship.x, wy - end.ship.y) > distance + 20) await this.flyTo(wx, wy, distance, retries - 1);
  }

  /** Hold the stick toward a moving hostile until it is gone or time runs out. */
  async chaseEnemy(timeoutMs: number): Promise<boolean> {
    const id = this.nextId++;
    await this.touch('touchStart', [{ ...STICK, id }]);
    const until = Date.now() + timeoutMs;
    let gone = false;
    while (Date.now() < until) {
      const s = (await this.state()) as Probe & { encounter: { enemy: { x: number; y: number } | null } };
      if (s.encounter.enemy === null) {
        gone = true;
        break;
      }
      const dx = s.encounter.enemy.x - s.ship.x;
      const dy = s.encounter.enemy.y - s.ship.y;
      const d = Math.hypot(dx, dy) || 1;
      const k = d > 90 ? 42 : 0;
      await this.touch('touchMove', [{ x: STICK.x + (dx / d) * k, y: STICK.y + (dy / d) * k, id }]);
      await this.page.waitForTimeout(60);
    }
    await this.touch('touchEnd', []);
    return gone;
  }

  /** Hold the stick in a direction (unit vector) at a deflection in pixels; the first call puts the thumb down. */
  async touchStick(ux: number, uy: number, k: number, id: number): Promise<void> {
    if (!this.stickDown) {
      await this.touch('touchStart', [{ ...STICK, id }]);
      this.stickDown = id;
    }
    await this.touch('touchMove', [{ x: STICK.x + ux * k, y: STICK.y + uy * k, id }]);
  }

  async releaseStick(): Promise<void> {
    if (this.stickDown) await this.touch('touchEnd', []);
    this.stickDown = 0;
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

/**
 * Prepared saves test systems, not the story: their pilot holds the chapter 1 claim deed and may use the
 * Cinder lane (the campaign itself is played by touch in the first section and tested in missions.test.ts).
 */
function pastChapterOneGates(state: GameState): GameState {
  // Unpinned too, so the HUD strip follows accepted contracts as it did before the campaign.
  return { ...state, flags: { ...state.flags, 'deed.first-claim': true, 'unlock.cinder': true }, missions: { ...state.missions, pinned: null } };
}

/** A mid-game colony built through real commands: refinery, power, ore in storage, money to spend. */
function preparedColonySave(): GameState {
  const content = bundledContent();
  const site = content.sectors.get('sector.anchor.dock-nine')!.claimSites[0]!;
  let s: GameState = pastChapterOneGates(createNewGame(content));
  s = { ...s, credits: 4000, ship: { ...s.ship, x: site.x - 20, y: site.y + site.manageRadius - 30 } };
  let n = 0;
  const run = (body: Record<string, unknown>): void => {
    const r = applyCommand(content, s, { ...body, id: `prep.${n++}` } as Command);
    if (!r.ok) throw new Error(`prepare: ${r.detail}`);
    s = r.value.state;
  };
  run({ type: 'SkipTutorial' });
  run({ type: 'Claim', site: site.id });
  run({ type: 'Build', def: 'building.industry.refinery', socket: 0 });
  run({ type: 'Build', def: 'building.power.solar-array', socket: 1 });
  s = { ...s, colony: { ...s.colony!, storage: { 'resource.ferrite-ore': 60, 'resource.ferrite-plates': 12 } } };
  run({ type: 'SetRecipe', building: s.colony!.buildings[0]!.id, recipe: 'recipe.ferrite-plates' });
  return { ...s, wallClockMs: Date.now() - 10 * 60 * 1000 };
}

/** Open space east of Dock Nine, onboarding done, a claimed rock, and a pirate due in a second. */
function preparedPirateSave(): GameState {
  const content = bundledContent();
  let s: GameState = pastChapterOneGates(createNewGame(content));
  const r = applyCommand(content, s, { type: 'SkipTutorial', id: 'prep.p0' } as Command);
  if (!r.ok) throw new Error(r.detail);
  s = r.value.state;
  s = { ...s, ship: { ...s.ship, x: 520, y: 260 }, encounter: { ...s.encounter, nextSpawnTick: s.tick + 30 } };
  return s;
}

/** A Kestrel refitted for taking ships (ion cannon, boarding pod), out east of Dock Nine with a skirmisher due. */
function preparedRaiderSave(): GameState {
  const content = bundledContent();
  const dock = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!;
  let s: GameState = pastChapterOneGates(createNewGame(content));
  s = { ...s, credits: 4000, ship: { ...s.ship, x: dock.x, y: dock.y + 90 } };
  let n = 0;
  const run = (body: Record<string, unknown>): void => {
    const r = applyCommand(content, s, { ...body, id: `prep.r${n++}` } as Command);
    if (!r.ok) throw new Error(`prepare: ${r.detail}`);
    s = r.value.state;
  };
  const owned = (def: string): string => Object.entries(s.modules).find(([, d]) => d === def)![0];
  run({ type: 'SkipTutorial' });
  run({ type: 'Dock', station: dock.id });
  run({ type: 'Uninstall', slot: 'weapon-1', expectedFitVersion: s.fitVersion });
  run({ type: 'BuyModule', module: 'module.weapon.ion-cannon-mk1' });
  run({ type: 'Install', slot: 'weapon-1', instance: owned('module.weapon.ion-cannon-mk1'), expectedFitVersion: s.fitVersion });
  run({ type: 'BuyModule', module: 'module.utility.boarding-pod' });
  run({ type: 'Install', slot: 'utility-1', instance: owned('module.utility.boarding-pod'), expectedFitVersion: s.fitVersion });
  run({ type: 'Undock' });
  return { ...s, target: null, ship: { ...s.ship, x: 520, y: 260 }, encounter: { ...s.encounter, nextSpawnTick: s.tick + 30 } };
}

/** Onboarding done, carried through the gates (by prepared jumps) into another sector, then placed at a point. */
function preparedInSector(sector: string, x: number, y: number, fuel: number): GameState {
  const content = bundledContent();
  let s: GameState = pastChapterOneGates(createNewGame(content));
  let n = 0;
  const run = (body: Record<string, unknown>): void => {
    const r = applyCommand(content, s, { ...body, id: `prep.t${n++}` } as Command);
    if (!r.ok) throw new Error(`prepare: ${r.detail}`);
    s = r.value.state;
  };
  run({ type: 'SkipTutorial' });
  s = { ...s, cargo: { [FUEL_CELL]: fuel + 4 } };
  for (const gateId of gateRoute(content, s.sectorId, sector)!) {
    const gate = content.sectors.get(s.sectorId)!.gates.find((g) => g.id === gateId)!;
    s = { ...s, ship: { ...s.ship, x: gate.x, y: gate.y, vx: 0, vy: 0 } };
    run({ type: 'Jump', gate: gateId });
  }
  return { ...s, cargo: fuel > 0 ? { [FUEL_CELL]: fuel } : {}, ship: { ...s.ship, x, y, vx: 0, vy: 0 } };
}

/** Free flight at a point in Dock Nine, onboarding done. */
function preparedOpenSpaceSave(x: number, y: number): GameState {
  const content = bundledContent();
  let s: GameState = pastChapterOneGates(createNewGame(content));
  const r = applyCommand(content, s, { type: 'SkipTutorial', id: 'prep.o0' } as Command);
  if (!r.ok) throw new Error(r.detail);
  s = r.value.state;
  return { ...s, ship: { ...s.ship, x, y } };
}

/** Docked at Dock Nine with money, onboarding done. */
function preparedDockedSave(credits: number): GameState {
  const content = bundledContent();
  const dock = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!;
  let s: GameState = pastChapterOneGates(createNewGame(content));
  s = { ...s, credits, ship: { ...s.ship, x: dock.x, y: dock.y + 90 } };
  for (const [i, body] of [{ type: 'SkipTutorial' }, { type: 'Dock', station: dock.id }].entries()) {
    const r = applyCommand(content, s, { ...body, id: `prep.d${i}` } as Command);
    if (!r.ok) throw new Error(r.detail);
    s = r.value.state;
  }
  return s;
}

/** Put a save into both of the game's IndexedDB slots, as if the game had written it (robust against a racing autosave). */
async function injectSave(page: Page, text: string): Promise<void> {
  await page.evaluate(
    (value) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('beltborn', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('saves');
        req.onsuccess = () => {
          const tx = req.result.transaction('saves', 'readwrite');
          // Both slots: if the throwaway page autosaves while closing (slot A, sequence 1), slot B still wins on load.
          tx.objectStore('saves').put(value, 'save.slot-a');
          tx.objectStore('saves').put(value, 'save.slot-b');
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
        req.onerror = () => reject(req.error);
      }),
    text,
  );
}

const started = Date.now();
try {
  await waitForServer();
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 3, hasTouch: true, isMobile: true });

  // ---------- Audio: mastering check of every cue and music layer, and unlock on first touch ----------
  {
    const fresh = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    const { page, player, errors } = await open(fresh, '?e2e=1');
    type Stat = { id: string; seconds: number; peakDb: number; rmsDb: number };
    const result = (await page.evaluate(() => (window as unknown as { beltbornAudioCheck: (w: boolean) => Promise<unknown> }).beltbornAudioCheck(true))) as { stats: Stat[]; wav: Record<string, string> };
    const reviewDir = join(ROOT, 'artifacts/audio-review');
    mkdirSync(reviewDir, { recursive: true });
    for (const [id, b64] of Object.entries(result.wav)) writeFileSync(join(reviewDir, `${id}.wav`), Buffer.from(b64, 'base64'));
    const rows = result.stats.map((s) => `| \`${s.id}\` | ${s.seconds.toFixed(2)} | ${s.peakDb.toFixed(1)} | ${s.rmsDb.toFixed(1)} |`);
    writeFileSync(join(ROOT, 'docs/testing/evidence/audio-levels.md'), `# Audio levels (prototype synthesis)\n\nRendered offline in Chromium through the game's own mix chain (group level, master, limiter) by \`npm run qa:capture\`. Masterplan §11 reference: peaks below -1 dBFS; nothing silent. WAV files for a listening review are written to \`artifacts/audio-review/\` (not tracked).\n\n| Cue | Seconds | Peak dBFS | RMS dBFS |\n|---|---|---|---|\n${rows.join('\n')}\n`);
    const loud = result.stats.filter((s) => s.peakDb > -1);
    const silent = result.stats.filter((s) => s.rmsDb < -60);
    check(loud.length === 0, `cues peaking above -1 dBFS: ${loud.map((s) => `${s.id} ${s.peakDb.toFixed(1)}`).join(', ')}`);
    check(silent.length === 0, `silent cues: ${silent.map((s) => s.id).join(', ')}`);
    check(!(await page.evaluate(() => (window as unknown as { beltbornAudioRunning: () => boolean }).beltbornAudioRunning())), 'audio must not start before a gesture');
    await player.tapWorld(-40, 120);
    await page.waitForTimeout(300);
    const running = await page.evaluate(() => (window as unknown as { beltbornAudioRunning: () => boolean }).beltbornAudioRunning());
    check(running, 'audio should start on the first touch');
    await page.locator('#btn-pause').tap();
    await page.locator('#btn-sound').tap();
    await page.waitForSelector('#vol-music');
    await page.screenshot({ path: join(OUT, '50-sound-settings.png') });
    await page.locator('#btn-mute').tap();
    const stored = await page.evaluate(() => localStorage.getItem('beltborn.settings.sound'));
    check((stored ?? '').includes('"muted":true'), 'mute should be remembered');
    await page.locator('#btn-sound-back').tap();
    await page.locator('#btn-motion').tap();
    const reduced = await page.evaluate(() => document.body.classList.contains('reduce-motion') && localStorage.getItem('beltborn.settings.reduce-motion') === '1');
    check(reduced, 'Reduce motion should apply at once and be remembered');
    const worst = Math.max(...result.stats.map((s) => s.peakDb));
    log.push(`audio: ${result.stats.length} cues, loops and music layers rendered; loudest peak ${worst.toFixed(1)} dBFS, none silent; audio stayed off until the first touch, then started`);
    check(errors.length === 0, `audio console errors: ${errors.join(' | ')}`);
    await fresh.close();
  }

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
    check(s.credits === 900 + quoted - 450 + 150 + 300, `Brrk (150 Cr) and Broken Contract (300 Cr) should each pay exactly once (credits ${s.credits})`);
    check((await tutorial()) === 'free', `onboarding should be over after Brrk, got ${await tutorial()}`);
    check(await page.locator('#btn-comms').isVisible(), 'COMMS should light up: PIP and Mara are calling');
    await player.shot('09-after-contact.png');
    log.push(`first loop finished in ${Math.round(s.tick / 30)} s of game time (scripted pilot, not a human); Broken Contract paid 300 Cr and a repair kit once`);

    // ---------- Chapter 1.2, The Empty Rock: comms, Mara, the Tallow, a raider, silicate, the deed ----------
    type Story = Probe & { missions: { completed: string[]; active: Record<string, unknown> }; encounter: { enemy: { id: string; x: number; y: number } | null; defeated: number } };
    const story = async (): Promise<Story> => (await player.state()) as Story;
    const objectiveText = async (): Promise<string> => (await page.locator('#objective').textContent()) ?? '';
    await page.locator('#btn-comms').tap();
    await page.waitForSelector('button[data-choice="mara"]');
    await player.shot('21-pip-next-steps.png');
    await page.locator('button[data-choice="mara"]').tap();
    await page.waitForSelector('#panel', { state: 'hidden' });
    await page.locator('#btn-comms').tap();
    await page.locator('button[data-choice="coming"]').tap();
    await page.waitForSelector('#panel', { state: 'hidden' });
    check((await objectiveText()).startsWith('The Empty Rock: Talk to Mara Venn'), `HUD should follow the pinned job, got "${await objectiveText()}"`);
    check(await page.locator('#btn-comms').isHidden(), 'COMMS should go dark once every call is answered');
    await player.flyTo(170, 170, 30);
    await player.tapWorld(170, 250);
    check((await player.state()).target === 'contact.mara-venn', "tapping Mara's tug did not select her");
    await player.flyTo(170, 250, 80);
    await page.locator('#btn-action').tap();
    await page.waitForSelector('button[data-choice="deal"]');
    await player.shot('22-mara.png');
    await page.locator('button[data-choice="deal"]').tap();
    await page.waitForSelector('#panel', { state: 'hidden' });
    check((await objectiveText()).includes("Tallow's last position"), `the next objective should be the Tallow, got "${await objectiveText()}"`);
    await player.shot('23-tallow-marker.png');
    await player.flyTo(-760, 720, 110);
    // A raider answers the call (masterplan 1.2: an optional warning; flee or fight). Fight it with the starter autocannon.
    await page.waitForFunction(() => (window as unknown as { beltbornState: () => { encounter: { enemy: unknown } } }).beltbornState().encounter.enemy !== null, undefined, { timeout: 15_000 });
    const raider = (await story()).encounter.enemy!;
    if ((await player.state()).target !== raider.id) await player.tapWorld(raider.x, raider.y);
    check(((await page.locator('#btn-action').textContent()) ?? '') === 'ATTACK', 'the raider should be selectable with ATTACK');
    await page.locator('#btn-action').tap();
    const drove = await player.chaseEnemy(70_000);
    check(drove && (await story()).encounter.defeated === 1, 'the raider at the Tallow should have been destroyed');
    await player.flyTo(-760, 720, 55);
    await player.tapWorld(-760, 720);
    check(((await page.locator('#btn-action').textContent()) ?? '') === 'SALVAGE', 'the Tallow should offer SALVAGE');
    await page.locator('#btn-action').tap();
    await page.waitForFunction(() => (window as unknown as { beltbornState: () => { flags: Record<string, true> } }).beltbornState().flags['salvaged.landmark.tallow'] === true);
    // Fifteen silicate: the pale rocks, nearest first.
    for (let tries = 0; tries < 6 && ((await player.state()).cargo['resource.silicate'] ?? 0) < 15; tries++) {
      const here = await player.state();
      const rock = here.asteroids.filter((a) => a.remaining > 0 && (a as unknown as { resource: string }).resource === 'resource.silicate').sort((a, b) => Math.hypot(a.x - here.ship.x, a.y - here.ship.y) - Math.hypot(b.x - here.ship.x, b.y - here.ship.y))[0]!;
      await player.flyTo(rock.x, rock.y, rock.radius + 45);
      await player.tapWorld(rock.x, rock.y);
      await page.locator('#btn-action').tap();
      await page.waitForFunction((r) => {
        const st = (window as unknown as { beltbornState: () => { cargo: Record<string, number>; mining: { active: boolean }; asteroids: { id: string; remaining: number }[] } }).beltbornState();
        return (st.cargo['resource.silicate'] ?? 0) >= 15 || !st.mining.active || (st.asteroids.find((a) => a.id === r)?.remaining ?? 0) === 0;
      }, rock.id, { timeout: 40_000 });
      if ((await player.state()).target === rock.id && ((await page.locator('#btn-action').textContent()) ?? '') === 'STOP') await page.locator('#btn-action').tap();
    }
    check(((await player.state()).cargo['resource.silicate'] ?? 0) >= 15, 'should be carrying 15 silicate');
    check((await objectiveText()).includes('Bring the silicate'), `the last step should be the hand-over, got "${await objectiveText()}"`);
    await player.flyTo(170, 170, 30);
    await player.tapWorld(170, 250);
    await player.flyTo(170, 250, 80);
    await page.locator('#btn-action').tap();
    await page.locator('button[data-choice="here"]').tap();
    await page.locator('button[data-choice="take"]').tap();
    await player.shot('24-mara-lasers.png');
    const beforeDeed = await story();
    await page.locator('button[data-choice="mining"]').tap();
    await page.locator('button[data-choice="noted"]').tap();
    await page.waitForSelector('#panel', { state: 'hidden' });
    const deeded = await story();
    check(deeded.missions.completed.includes('mission.ch1.empty-rock') && deeded.flags['deed.first-claim'] === true, 'The Empty Rock should be complete with the deed');
    check(deeded.credits === beforeDeed.credits + 450, `The Empty Rock should pay exactly 450 Cr (got ${deeded.credits - beforeDeed.credits})`);
    check(Object.values(deeded.modules).includes('module.mining.laser-mk2'), "Mara's mining laser should be in spare storage");
    log.push('chapter 1.2: COMMS from PIP and Mara, met Mara at her tug, fought the raider at the Tallow, salvaged the transponder, mined 15 silicate, handed it over (+450 Cr, a claim deed, a Mk II mining laser)');

    // ---------- Chapter 1.3, Hollow-17: Ivo's call, the survey, then the first home ----------
    await page.locator('#btn-comms').tap();
    await page.locator('button[data-choice="on-it"]').tap();
    await page.waitForSelector('#panel', { state: 'hidden' });
    for (const [x, y] of [[225, -250], [330, -145], [435, -250]] as const) await player.flyTo(x, y, 22);
    check((await objectiveText()).startsWith('Hollow-17: Select the rock and CLAIM'), `after the survey the job should say claim, got "${await objectiveText()}"`);
    await player.flyTo(60, 110, 30);
    // Close in first, then select: from (60, 110) the rock's centre sits at the top edge of the screen.
    await player.flyTo(rock.x, rock.y, rock.radius + 45);
    await player.tapWorld(rock.x, rock.y);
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
    await page.waitForFunction(() => (document.getElementById('btn-action')?.textContent ?? '') === 'MANAGE');
    await page.locator('#btn-action').tap();
    await page.waitForSelector('#colony-bottleneck');
    check(((await page.locator('#colony-bottleneck').textContent()) ?? '').includes('starter kit'), 'colony should point at the starter kit first');
    const creditsBeforeBuild = (await player.state()).credits;
    await page.locator('button[data-build="building.industry.refinery"]').tap();
    await page.locator('button[data-build="building.power.solar-array"]').tap();
    await page.locator('button[data-build="building.storage.depot"]').tap();
    await page.waitForFunction(() => (window as unknown as { beltbornState: () => { colony: { buildings: unknown[] } } }).beltbornState().colony.buildings.length === 3);
    check((await player.state()).credits === creditsBeforeBuild - 300 - 250, 'starter refinery should be free, the solar array exactly 300 Cr and the depot 250 Cr');
    await page.locator('#btn-unload-all').tap();
    await page.waitForFunction(() => Number(document.body.dataset['cargo']) === 0);
    await page.locator('button[data-recipe="recipe.ferrite-plates"]').tap();
    await page.waitForTimeout(1500);
    await player.shot('11-colony-working.png');
    await page.waitForFunction(() => ((window as unknown as { beltbornState: () => { colony: { storage: Record<string, number> } } }).beltbornState().colony.storage['resource.ferrite-plates'] ?? 0) >= 3, undefined, { timeout: 25_000 });
    const withPlates = (await player.state()) as Probe & { colony: { storage: Record<string, number>; buildings: unknown[] } };
    check((withPlates.colony.storage['resource.ferrite-plates'] ?? 0) >= 3, 'the first batch should have produced 3 plates');
    await page.locator('button[data-load="resource.ferrite-plates"]').tap();
    await page.waitForFunction(() => Number(document.body.dataset['cargo']) >= 3);
    await page.locator('#btn-colony-close').tap();
    await page.waitForSelector('#panel', { state: 'hidden' });
    await page.waitForTimeout(300);
    await player.shot('12-home-rock.png');
    check((await objectiveText()).startsWith('Hollow-17: Unload ferrite ore and refine 12 ferrite plates ('), `the job should count plates, got "${await objectiveText()}"`);
    log.push('chapter 1.3: answered Ivo, surveyed three socket sites, claimed the rock with the deed, placed the free refinery, built a solar array and a depot, refined ore into plates (the job counts them) and loaded some');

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
    check(JSON.stringify((after as unknown as { colony: { buildings: { def: string }[] } }).colony.buildings.map((b) => b.def)) === JSON.stringify(['building.industry.refinery', 'building.power.solar-array', 'building.storage.depot']), 'colony buildings lost across reload');
    check(JSON.stringify((after as unknown as { missions: unknown }).missions) === JSON.stringify((before as unknown as { missions: unknown }).missions), 'mission progress changed across reload');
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

  // ---------- Colony automation and offline credit, from a prepared save ----------
  {
    const prepared = preparedColonySave();
    const fresh = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    const first = await open(fresh, '?e2e=1');
    await injectSave(first.page, encodeSave(prepared, 1000, Date.now() - 10 * 60 * 1000));
    await first.page.close();
    const { page, player, errors } = await open(fresh, '?e2e=1');
    const toast = (await page.locator('#toast').textContent()) ?? '';
    check(toast.includes('While you were away (10 min)'), `expected an offline production toast, got "${toast}"`);
    let s = (await player.state()) as Probe & { colony: { storage: Record<string, number>; drones: { id: string; status: string; phase: string }[] } };
    // 10 minutes = 50 batches of 12 s, but 60 ore only feeds 15 batches: exactly 45 plates, then the refinery waits.
    check((s.colony.storage['resource.ferrite-plates'] ?? 0) === 12 + 45 && (s.colony.storage['resource.ferrite-ore'] ?? 0) === 0, `offline credit should turn all 60 ore into 45 plates (got ${JSON.stringify(s.colony.storage)})`);
    await player.shot('15-back-after-ten-minutes.png');
    log.push('loaded a save written 10 minutes earlier: the refinery was credited its 15 possible batches, no more');

    await player.tapWorld(330, -200);
    await page.locator('#btn-action').tap();
    await page.waitForSelector('#colony-drones');
    await page.locator('button[data-build="building.industry.drone-bay"]').tap();
    await page.locator('button[data-buy-drone="drone.mining.mk1"]').tap();
    await page.locator('button[data-drone="drone.instance.1"][data-job="mine:resource.ferrite-ore"]').tap();
    await page.locator('button[data-buy-drone="drone.cargo.mk1"]').tap();
    await page.locator('button[data-drone="drone.instance.2"][data-job="sell:resource.ferrite-plates"]').tap();
    s = (await player.state()) as typeof s;
    check(s.colony.drones.length === 2, 'two drones should be owned');
    check(s.credits === 4000 - 300 - 500 - 1250 - 900, `bay and drones should cost exactly 2,650 Cr (credits ${s.credits})`);
    await page.evaluate(() => document.getElementById('colony-drones')?.scrollIntoView());
    await page.waitForTimeout(800);
    await player.shot('16-drones-panel.png');
    await page.locator('#btn-colony-close').tap();
    await page.waitForSelector('#panel', { state: 'hidden' });
    await page.waitForTimeout(2500);
    await player.shot('17-drones-at-work.png');
    const credits0 = s.credits;
    await page.waitForFunction(
      () => {
        const st = (window as unknown as { beltbornState: () => { colony: { drones: { status: string }[] } } }).beltbornState();
        return st.colony.drones[0]!.status === 'mining';
      },
      undefined,
      { timeout: 20_000 },
    );
    await page.waitForFunction((c) => (window as unknown as { beltbornState: () => { credits: number } }).beltbornState().credits > c, credits0, { timeout: 40_000 });
    s = (await player.state()) as typeof s;
    log.push(`drones: miner reached its rock and the cargo drone sold plates at Dock Nine (+${s.credits - credits0} Cr)`);
    check(errors.length === 0, `colony automation console errors: ${errors.join(' | ')}`);
    await fresh.close();
  }

  // ---------- First pirate, from a prepared save ----------
  {
    const fresh = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    const first = await open(fresh, '?e2e=1');
    await injectSave(first.page, encodeSave(preparedPirateSave(), 1000, Date.now()));
    await first.page.close();
    const { page, player, errors } = await open(fresh, '?e2e=1');
    await page.waitForFunction(() => (window as unknown as { beltbornState: () => { encounter: { enemy: unknown } } }).beltbornState().encounter.enemy !== null, undefined, { timeout: 10_000 });
    await page.waitForTimeout(400);
    check(((await page.locator('#btn-action').textContent()) ?? '') === 'ATTACK', 'the pirate should be auto-selected with ATTACK offered');
    await player.shot('18-pirate-inbound.png');
    const before = await player.state();
    await page.locator('#btn-action').tap();
    await page.waitForTimeout(2500);
    await player.shot('19-dogfight.png');
    const killed = await player.chaseEnemy(70_000);
    const after = (await player.state()) as Probe & { encounter: { defeated: number }; combat: { hull: number; shield: number } };
    check(killed && after.encounter.defeated === 1, 'the pirate should have been destroyed');
    check(after.credits === before.credits + 350, `bounty should be exactly 350 Cr (got ${after.credits - before.credits})`);
    await page.waitForTimeout(300);
    await player.shot('20-pirate-destroyed.png');
    log.push(`first pirate: auto-selected, fought with ATTACK and the stick, destroyed for +350 Cr; Kestrel finished at hull ${Math.ceil(after.combat.hull / 1000)}, shield ${Math.ceil(after.combat.shield / 1000)}`);
    check(errors.length === 0, `combat console errors: ${errors.join(' | ')}`);
    await fresh.close();
  }

  // ---------- Taking a ship: ion cannon, boarding pod, capture, broker ----------
  {
    type EnemyProbe = { x: number; y: number; shield: number; disabledUntilTick: number } | null;
    type RaidProbe = Probe & { tick: number; encounter: { enemy: EnemyProbe }; hangar: { id: string; hullId: string; hull: number }[]; reputation: Record<string, number>; boarding: unknown };
    const fresh = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    const first = await open(fresh, '?e2e=1');
    await injectSave(first.page, encodeSave(preparedRaiderSave(), 1000, Date.now()));
    await first.page.close();
    const { page, player, errors } = await open(fresh, '?e2e=1');
    await page.waitForFunction(() => (window as unknown as { beltbornState: () => { encounter: { enemy: unknown } } }).beltbornState().encounter.enemy !== null, undefined, { timeout: 10_000 });
    await page.waitForTimeout(400);
    check(((await page.locator('#btn-action2').textContent()) ?? '') === 'BOARD', 'a boarding pod should offer BOARD beside ATTACK');
    check(await page.locator('#btn-action2').isDisabled(), 'BOARD should be unavailable while its shields are up');
    await page.locator('#btn-action').tap();
    // Hold the pirate in the stick's sights until the ion cannon knocks its engines out.
    const id = 900;
    let disabledAt: RaidProbe | null = null;
    const until = Date.now() + 60_000;
    while (Date.now() < until) {
      const s = (await player.state()) as RaidProbe;
      const e = s.encounter.enemy;
      if (e === null) break;
      if (e.disabledUntilTick > s.tick) {
        disabledAt = s;
        break;
      }
      const dx = e.x - s.ship.x;
      const dy = e.y - s.ship.y;
      const d = Math.hypot(dx, dy) || 1;
      const k = d > 110 ? 42 : 0;
      await player.touchStick(dx / d, dy / d, k, id);
      await page.waitForTimeout(60);
    }
    await player.releaseStick();
    check(disabledAt !== null, 'the ion cannon should have disabled the skirmisher');
    await page.waitForTimeout(300);
    await player.shot('30-ion-disabled.png');
    const e = disabledAt!.encounter.enemy!;
    await player.flyTo(e.x, e.y, 40);
    check(((await page.locator('#btn-action2').textContent()) ?? '') === 'BOARD' && !(await page.locator('#btn-action2').isDisabled()), 'BOARD should be available alongside a disabled ship');
    await page.locator('#btn-action2').tap();
    await page.waitForTimeout(2000);
    await player.shot('31-boarding.png');
    await page.waitForFunction(() => (window as unknown as { beltbornState: () => { hangar: unknown[] } }).beltbornState().hangar.length === 1, undefined, { timeout: 8000 });
    const won = (await player.state()) as RaidProbe;
    check(won.hangar[0]!.hullId === 'hull.ragline.jackal' && won.encounter.enemy === null && won.boarding === null, 'the Jackal should be ours and the pirate gone');
    check(won.reputation['faction.red-wake'] === -10, 'Red Wake should hold the capture against us');
    await page.waitForTimeout(300);
    await player.shot('32-captured.png');
    log.push(`capture: ion cannon disabled the skirmisher, BOARD held for five seconds, a Jackal (hull ${Math.ceil(won.hangar[0]!.hull / 1000)}/250) went to Dock Nine's hangar; Red Wake reputation -10`);
    // Home to the broker.
    const dock = bundledContent().sectors.get('sector.anchor.dock-nine')!.stations[0]!;
    await player.flyTo(dock.x, dock.y + 70, 25);
    await player.tapWorld(dock.x, dock.y);
    check(((await page.locator('#btn-action').textContent()) ?? '') === 'DOCK', 'the station should offer DOCK');
    await page.locator('#btn-action').tap();
    await page.waitForSelector('#tab-hangar');
    await page.locator('#tab-hangar').tap();
    const sell = page.locator(`button[data-sell-ship="${won.hangar[0]!.id}"]`);
    const offer = Number(((await sell.textContent()) ?? '').replace(/[^0-9]/g, ''));
    await sell.tap();
    check(((await sell.textContent()) ?? '').startsWith('Confirm sale'), 'selling should ask for confirmation');
    await player.shot('33-broker.png');
    const credits = (await player.state()).credits;
    await sell.tap();
    await page.waitForFunction(() => (window as unknown as { beltbornState: () => { hangar: unknown[] } }).beltbornState().hangar.length === 0, undefined, { timeout: 3000 });
    const sold = await player.state();
    check(sold.credits === credits + offer && offer > 0, `the broker should pay exactly the quoted ${offer} Cr`);
    log.push(`broker: sold the captured Jackal at Dock Nine for ${offer} Cr after a confirm tap`);
    check(errors.length === 0, `capture console errors: ${errors.join(' | ')}`);
    await fresh.close();
  }

  // ---------- Contracts: the Dock Nine board ----------
  {
    // Boards are deterministic: find the first delivery on a fresh board and stock the hold for it.
    const content = bundledContent();
    const dock = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!;
    const probe = applyCommand(content, preparedDockedSave(1000), { type: 'Undock', id: 'prep.c0' } as Command);
    if (!probe.ok) throw new Error(probe.detail);
    const redock = applyCommand(content, { ...probe.value.state, contracts: { boards: {}, accepted: [], nextSerial: 1, completed: {} } }, { type: 'Dock', station: dock.id, id: 'prep.c1' } as Command);
    if (!redock.ok) throw new Error(redock.detail);
    const offer = redock.value.state.contracts.boards[dock.id]!.offers.find((c) => c.terms.kind === 'deliver');
    check(offer !== undefined && offer.terms.kind === 'deliver', 'a fresh Dock Nine board should offer a delivery');
    const terms = offer!.terms as { resource: string; units: number };
    const save = { ...redock.value.state, cargo: { [terms.resource]: terms.units } };
    const fresh = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    const first = await open(fresh, '?e2e=1');
    await injectSave(first.page, encodeSave(save, 1000, Date.now()));
    await first.page.close();
    const { page, player, errors } = await open(fresh, '?e2e=1');
    await page.waitForSelector('#tab-contracts');
    await page.locator('#tab-contracts').tap();
    await player.shot('34-jobs-board.png');
    await page.locator(`button[data-accept="${offer!.id}"]`).tap();
    const credits = (await player.state()).credits;
    await page.locator(`button[data-complete="${offer!.id}"]`).tap();
    await page.waitForFunction((c) => (window as unknown as { beltbornState: () => { credits: number } }).beltbornState().credits > c, credits, { timeout: 3000 });
    const after = (await player.state()) as Probe & { reputation: Record<string, number> };
    check(after.credits === credits + offer!.reward && (after.cargo[terms.resource] ?? 0) === 0, `the delivery should pay exactly ${offer!.reward} Cr and take the goods`);
    check(after.reputation['faction.belt-union'] === offer!.reputation, `the Union should note the job (+${offer!.reputation}, got ${after.reputation['faction.belt-union']})`);
    await page.waitForTimeout(300);
    await player.shot('35-contract-done.png');
    // A second job, taken and carried out into space: the HUD shows its progress.
    const next = page.locator('button[data-accept]').first();
    await next.tap();
    await page.locator('#btn-undock').tap();
    await page.waitForSelector('#panel', { state: 'hidden' });
    const objective = (await page.locator('#objective').textContent()) ?? '';
    check(objective.includes(':'), `the HUD should show the accepted contract, got "${objective}"`);
    await player.shot('36-contract-objective.png');
    log.push(`contracts: took a ${offer!.reward} Cr delivery of ${terms.units} ${terms.resource.replace('resource.', '')} from the Dock Nine board and handed it in (+${offer!.reputation} Union standing); a second job shows on the HUD as "${objective}"`);
    check(errors.length === 0, `contract console errors: ${errors.join(' | ')}`);
    await fresh.close();
  }

  // ---------- Standing: a hostile Union, restitution, the standing sheet ----------
  {
    const hostile = { ...preparedDockedSave(4000), reputation: { 'faction.belt-union': -70, 'faction.red-wake': -40, 'faction.klykk-mutual': 5 } };
    const fresh = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    const first = await open(fresh, '?e2e=1');
    await injectSave(first.page, encodeSave(hostile, 1000, Date.now()));
    await first.page.close();
    const { page, player, errors } = await open(fresh, '?e2e=1');
    await page.waitForSelector('#tab-contracts');
    await page.locator('#tab-workshop').tap();
    check(((await page.locator('#price-note').textContent()) ?? '') === 'Belt Union: Hostile · prices +25%', 'the Workshop should say why prices are up');
    await page.locator('#tab-contracts').tap();
    check(await page.locator('button[data-accept]').first().isDisabled(), 'a hostile Union should refuse work');
    await player.shot('37-hostile-union.png');
    await page.locator('#btn-amends').tap();
    await page.waitForFunction(() => (window as unknown as { beltbornState: () => { reputation: Record<string, number> } }).beltbornState().reputation['faction.belt-union'] === -24, undefined, { timeout: 3000 });
    const paid = await player.state();
    check(paid.credits === 4000 - 46 * 40, `restitution should cost exactly 1,840 Cr (credits ${paid.credits})`);
    check(!(await page.locator('button[data-accept]').first().isDisabled()), 'work should be offered again after amends');
    await page.locator('#btn-undock').tap();
    await page.waitForSelector('#panel', { state: 'hidden' });
    await page.locator('#btn-pause').tap();
    await page.locator('#btn-standing').tap();
    await page.waitForSelector('[data-faction="faction.red-wake"]');
    await player.shot('38-standing.png');
    const names = await page.locator('[data-faction]').evaluateAll((rows) => rows.map((r) => r.getAttribute('data-faction')));
    check(names.join(',') === 'faction.belt-union,faction.klykk-mutual,faction.red-wake,faction.scavengers', `standing sheet rows: ${names.join(',')}`);
    log.push('standing: a hostile Union charged +25% and refused work; Make amends cost exactly 1,840 Cr and brought it back to neutral; the standing sheet lists the Union, Klykk Mutual, Red Wake and the scavengers');
    check(errors.length === 0, `standing console errors: ${errors.join(' | ')}`);
    await fresh.close();
  }

  // ---------- Scanning: pulse, a signal on the map, deep scan ----------
  {
    const patience = bundledContent().sectors.get('sector.anchor.dock-nine')!.landmarks.find((l) => l.id === 'landmark.patience')!;
    const fresh = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    const first = await open(fresh, '?e2e=1');
    await injectSave(first.page, encodeSave(preparedOpenSpaceSave(patience.x + 1000, patience.y), 1000, Date.now()));
    await first.page.close();
    const { page, player, errors } = await open(fresh, '?e2e=1');
    await page.waitForTimeout(400);
    await page.locator('#btn-scan').tap();
    await page.waitForFunction(() => (window as unknown as { beltbornState: () => { flags: Record<string, boolean> } }).beltbornState().flags['signal.landmark.patience'] === true, undefined, { timeout: 3000 });
    await page.waitForTimeout(900);
    await player.shot('39-pulse.png');
    check(((await page.locator('#btn-scan').textContent()) ?? '').startsWith('Scan '), 'the Scan button should count down while recharging');
    // The minimap opens this sector's chart (the Map button opens the system view).
    await page.locator('#minimap').tap();
    await page.waitForSelector('button[data-target="landmark.patience"]');
    await player.shot('40-signal-on-map.png');
    await page.locator('button[data-target="landmark.patience"]').tap();
    await page.waitForSelector('#panel', { state: 'hidden' });
    check(((await page.locator('#target-name').textContent()) ?? '') === 'Unknown wreck signal', 'the target card should not name an uncharted wreck');
    check(((await page.locator('#btn-action2').textContent()) ?? '') === 'DEEP SCAN', 'an uncharted wreck should offer DEEP SCAN');
    await page.locator('#btn-action2').tap();
    await page.waitForFunction(() => (window as unknown as { beltbornState: () => { flags: Record<string, boolean> } }).beltbornState().flags['seen.landmark.patience'] === true, undefined, { timeout: 4000 });
    await page.waitForTimeout(300);
    await player.shot('41-deep-scanned.png');
    const detail = (await page.locator('#target-detail').textContent()) ?? '';
    check(((await page.locator('#target-name').textContent()) ?? '') === patience.name && detail.startsWith('Salvage: '), `a deep scan should chart the wreck and show its contents, got "${detail}"`);
    log.push(`scanning: a pulse found the Patience 1,000 units out as an unknown wreck signal; targeted from the map, a two-second deep scan charted it and showed "${detail}"`);
    check(errors.length === 0, `scanner console errors: ${errors.join(' | ')}`);
    await fresh.close();
  }

  // ---------- Fleet: a captain, a remote haul, the first trip's sale ----------
  {
    // The v9 fixture (a Pipit with a cargo rack parked, 30 plates in the colony), migrated and docked.
    const content = bundledContent();
    const dock = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!;
    const decoded = decodeSave(readFileSync(join(ROOT, 'tests/fixtures/save-v9-fleet-and-colony.json'), 'utf8').trim(), content);
    if (!decoded.ok) throw new Error(decoded.detail);
    const docked = applyCommand(content, { ...decoded.value.state, ship: { ...decoded.value.state.ship, x: dock.x, y: dock.y + 40, vx: 0, vy: 0 } }, { type: 'Dock', station: dock.id, id: 'prep.f0' } as Command);
    if (!docked.ok) throw new Error(docked.detail);
    const fresh = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    const first = await open(fresh, '?e2e=1');
    await injectSave(first.page, encodeSave(docked.value.state, 1000, Date.now()));
    await first.page.close();
    const { page, player, errors } = await open(fresh, '?e2e=1');
    await page.waitForSelector('#tab-hangar');
    await page.locator('#tab-hangar').tap();
    await page.locator('button[data-hire="ship.instance.2"]').tap();
    await page.locator('button[data-jobs="ship.instance.2"]').tap();
    await player.shot('42-fleet-jobs.png');
    const assign = page.locator('button[data-assign^="ship.instance.2|"]:not([disabled])').first();
    const order = ((await assign.getAttribute('data-assign')) ?? '').split('|')[1] ?? '';
    check(order.includes('"haul"') && order.includes('ferrite-plates'), `the best job for a hauler should be hauling the colony's plates, got ${order}`);
    await assign.tap();
    const credits = (await player.state()).credits;
    check(credits === 8050 - 500, `a light-hull captain should cost exactly 500 Cr (credits ${credits})`);
    await page.locator('[data-fleet="ship.instance.2"]').waitFor();
    const status = (await page.locator('[data-fleet="ship.instance.2"]').textContent()) ?? '';
    check(status.startsWith('Haul ferrite plates from your colony'), `the Hangar should show the job, got "${status}"`);
    await player.shot('43-fleet-working.png');
    // One trip is 52 seconds of game time.
    await page.waitForFunction((c) => (window as unknown as { beltbornState: () => { credits: number } }).beltbornState().credits > c, credits, { timeout: 75_000 });
    const after = await player.state();
    log.push(`fleet: hired a captain for the Pipit (500 Cr), assigned it to haul colony plates from the Hangar's job list; its first trip sold 30 plates for +${after.credits - credits} Cr`);
    check(errors.length === 0, `fleet console errors: ${errors.join(' | ')}`);
    await fresh.close();
  }

  // ---------- Cinder: the lane, the Foundry Exchange, a heat vent ----------
  {
    const content = bundledContent();
    const lane = content.sectors.get('sector.anchor.shale-belt')!.gates.find((g) => g.id === 'gate.shale.cinder-lane')!;
    const fresh = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    const first = await open(fresh, '?e2e=1');
    await injectSave(first.page, encodeSave(preparedInSector('sector.anchor.shale-belt', lane.x - 150, lane.y, 2), 1000, Date.now()));
    await first.page.close();
    const { page, player, errors } = await open(fresh, '?e2e=1');
    await page.waitForTimeout(400);
    await player.flyTo(lane.x - 20, lane.y, 25);
    await player.tapWorld(lane.x, lane.y);
    check(((await page.locator('#btn-action').textContent()) ?? '') === 'JUMP · 1 FUEL', 'the lane should show its fuel cost on JUMP');
    await player.shot('44-cinder-lane.png');
    await page.locator('#btn-action').tap();
    await page.waitForFunction(() => document.body.dataset['sector'] === 'sector.cinder.foundry-exchange', undefined, { timeout: 5000 });
    await page.waitForTimeout(3200);
    const there = await player.state();
    check((there.cargo['resource.fuel-cell'] ?? 0) === 1, 'the lane should burn exactly one fuel cell');
    const station = content.sectors.get('sector.cinder.foundry-exchange')!.stations[0]!;
    await player.flyTo(station.x, station.y + 95, 20);
    await player.shot('45-foundry-exchange.png');
    await page.locator('#btn-map').tap();
    await page.waitForSelector('#map-canvas');
    await page.waitForTimeout(300);
    await player.shot('46-map-cinder.png');
    log.push('cinder: JUMP · 1 FUEL at the Cinder Lane burned one fuel cell after a long transit; flew to the Klykk Foundry Exchange; the system map shows Cinder');
    check(errors.length === 0, `cinder console errors: ${errors.join(' | ')}`);
    await fresh.close();

    // A heat vent in Ember Ring, approached from outside.
    const vent = content.sectors.get('sector.cinder.ember-ring')!.hazards[0]!;
    const ctx2 = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    const first2 = await open(ctx2, '?e2e=1');
    await injectSave(first2.page, encodeSave(preparedInSector('sector.cinder.ember-ring', vent.x - vent.radius - 120, vent.y, 1), 1000, Date.now()));
    await first2.page.close();
    const b = await open(ctx2, '?e2e=1');
    await b.page.waitForTimeout(400);
    const before = (await b.player.state()) as Probe & { combat: { shield: number } };
    await b.player.flyTo(vent.x - vent.radius + 40, vent.y, 10);
    await b.page.waitForTimeout(600);
    await b.player.shot('47-heat-vent.png');
    const burned = (await b.player.state()) as Probe & { combat: { shield: number } };
    check(burned.combat.shield < before.combat.shield, 'a heat vent should burn the shield');
    log.push(`cinder: flying into an Ember Ring heat vent burned the shield from ${Math.ceil(before.combat.shield / 1000)} to ${Math.ceil(burned.combat.shield / 1000)}`);
    check(b.errors.length === 0, `vent console errors: ${b.errors.join(' | ')}`);
    await ctx2.close();
  }

  // ---------- Language: the Klykk hail, a primer, the codex ----------
  {
    const content = bundledContent();
    const decoded = decodeSave(readFileSync(join(ROOT, 'tests/fixtures/save-v10-docked-in-cinder.json'), 'utf8').trim(), content);
    if (!decoded.ok) throw new Error(decoded.detail);
    const fresh = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    const first = await open(fresh, '?e2e=1');
    await injectSave(first.page, encodeSave({ ...decoded.value.state, credits: 3000 }, 1000, Date.now()));
    await first.page.close();
    const { page, player, errors } = await open(fresh, '?e2e=1');
    await page.waitForSelector('#tab-contracts');
    await page.locator('#tab-contracts').tap();
    await page.waitForSelector('#hail');
    const before = (await page.locator('#hail').textContent()) ?? '';
    check(before.includes('[klik-klik]') && before.includes('Clicks in pairs. A greeting, probably.'), `an unfamiliar pilot should see the glyphs and a rough guess, got "${before}"`);
    await page.locator('#btn-phrasebook').tap();
    await page.waitForFunction(() => ((window as unknown as { beltbornState: () => { lexicon: Record<string, string[]> } }).beltbornState().lexicon['language.clicktrade'] ?? []).length === 4, undefined, { timeout: 3000 });
    const after = (await page.locator('#hail').textContent()) ?? '';
    check(after.includes('Hello. This is the exchange. We have offers.'), `a conversational pilot should read the hail, got "${after}"`);
    await page.waitForTimeout(300);
    await player.shot('48-klykk-hail.png');
    await page.locator('#btn-undock').tap();
    await page.waitForSelector('#panel', { state: 'hidden' });
    await page.locator('#btn-pause').tap();
    await page.locator('#btn-codex').tap();
    await page.waitForSelector('[data-language="language.clicktrade"]');
    await player.shot('49-codex.png');
    const learned = await page.locator('[data-phrase^="language.clicktrade/"] .good').count();
    check(learned === 4, `the codex should show four learned meanings, got ${learned}`);
    log.push('language: the Foundry Exchange hailed in Clicktrade ("Clicks in pairs. A greeting, probably."); a 400 Cr primer took the pilot to conversational and the hail now reads "Hello. This is the exchange. We have offers."; the codex lists four phrases with hints for the rest');
    check(errors.length === 0, `language console errors: ${errors.join(' | ')}`);
    await fresh.close();
  }

  // ---------- Performance: frame timing in the densest field and among vents, cold load ----------
  {
    type Timing = { n: number; sim: number[]; update: number[]; render: number[]; interval: number[]; heap: number | null };
    const timing = async (page: Page, since = 0): Promise<Timing> => (await page.evaluate((k) => (window as unknown as { beltbornTiming: (since: number) => unknown }).beltbornTiming(k), since)) as Timing;
    const q = (xs: number[], p: number): number => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(p * xs.length))] ?? NaN;
    const rows: string[] = [];
    let worstP95 = 0;
    for (const [label, sector, x, y] of [['Shale Belt, centre of The Shale (40 rocks in 700 units, the densest field)', 'sector.anchor.shale-belt', 200, 300], ['Ember Ring, the Ember Seam between two heat vents', 'sector.cinder.ember-ring', 900, -700]] as const) {
      const fresh = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
      const first = await open(fresh, '?e2e=1');
      await injectSave(first.page, encodeSave(preparedInSector(sector, x, y, 1), 1000, Date.now()));
      await first.page.close();
      const coldStart = Date.now();
      const { page, player, errors } = await open(fresh, '?e2e=1');
      const cold = (Date.now() - coldStart) / 1000;
      await page.waitForTimeout(1500);
      const start = (await timing(page)).n;
      // Fly a slow figure through the field for about eight seconds, the stick held at different angles.
      for (let i = 0; i < 8; i++) {
        await player.touchStick(Math.cos(i * 0.8), Math.sin(i * 0.8), 36, 990);
        await page.waitForTimeout(1000);
      }
      await player.releaseStick();
      const t = await timing(page, start);
      const iv = t.interval;
      const max = (xs: number[]): number => xs.reduce((a, b) => Math.max(a, b), 0);
      const three = (xs: number[]): string => `${q(xs, 0.95).toFixed(1)} / ${q(xs, 0.99).toFixed(1)} / ${max(xs).toFixed(1)}`;
      worstP95 = Math.max(worstP95, q(iv, 0.95));
      check(iv.length > 300, `performance: only ${iv.length} frames recorded in ${label}`);
      rows.push(`| ${label} | ${iv.length} | ${q(iv, 0.5).toFixed(1)} / ${three(iv)} | ${three(t.sim)} | ${three(t.update)} | ${three(t.render)} | ${t.heap ? (t.heap / 1048576).toFixed(0) : '—'} MB | ${cold.toFixed(1)} s |`);
      check(errors.length === 0, `performance console errors: ${errors.join(' | ')}`);
      await fresh.close();
    }
    const doc = [
      '# Frame timing (QA run)',
      '',
      'Measured by `npm run qa:capture` in **headless Chromium with software WebGL on a shared cloud container**, at an 844×390 CSS-pixel viewport at 3× (2532×1170 device pixels). This is a regression baseline, not a phone measurement: the masterplan §14.1 budgets need real devices (an older iPhone, a midrange Android, a small phone, a tablet).',
      '',
      'Masterplan budgets at 60 fps: simulation ≤ 4 ms, rendering ≤ 9 ms, other/UI ≤ 3 ms per frame; judge p95/p99, not averages; memory ≤ 350 MB; cold load ≤ 8 s.',
      '',
      '- *Simulation*: the fixed 30 Hz game steps run in that frame (about half the frames at 60 fps run none).',
      '- *Scene update*: our per-frame render-side work before Phaser draws (sprites, overlays, effects, HUD hand-off).',
      '- *Draw*: Phaser\'s render pass, CPU side (building and submitting the WebGL batches; the GPU work itself is not timed).',
      '- *Frame interval*: time between frames, which includes everything; headless Chromium paces frames at 60 Hz, so it shows dropped frames, not headroom.',
      '- The browser rounds `performance.now()` to 0.1 ms, so values of 0.0–0.1 mean "under a tenth of a millisecond".',
      '- Each scene: a fresh page loaded from a save placed in the field, 1.5 s to settle, then about 16 s of flying a slow figure through it. Cold load is page start to the first playable frame with the save already on the device.',
      '',
      '| Scene | Frames | Frame interval ms p50 / p95 / p99 / max | Simulation ms p95 / p99 / max | Scene update ms p95 / p99 / max | Draw ms p95 / p99 / max | JS heap | Cold load |',
      '|---|---|---|---|---|---|---|---|',
      ...rows,
      '',
    ];
    writeFileSync(join(ROOT, 'docs/testing/evidence/performance.md'), doc.join('\n'));
    log.push(`performance: ${rows.length} busy scenes measured in headless Chromium (software GL); worst p95 frame interval ${worstP95.toFixed(1)} ms; details in docs/testing/evidence/performance.md`);
  }

  // ---------- A second ship: buy, fit and fly the Needle, then reload ----------
  {
    const fresh = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    const first = await open(fresh, '?e2e=1');
    await injectSave(first.page, encodeSave(preparedDockedSave(7000), 1000, Date.now()));
    await first.page.close();
    const { page, player, errors } = await open(fresh, '?e2e=1');
    await page.waitForSelector('#tab-hangar');
    await page.locator('#tab-hangar').tap();
    await player.shot('21-hangar.png');
    await page.locator('button[data-buy-hull="hull.vela.needle"]').tap();
    await page.locator('button[data-fly="ship.instance.2"]').tap();
    await page.locator('#tab-workshop').tap();
    await page.locator('button[data-module="module.weapon.pulse-laser-mk1"][data-slot="weapon-1"]').tap();
    let s = (await player.state()) as Probe & { activeShipId: string; hullId: string; hangar: { id: string; fit: Record<string, string> }[] };
    check(s.activeShipId === 'ship.instance.2' && s.hullId === 'hull.vela.needle', 'should now be flying the Needle');
    check(s.credits === 7000 - 5500 - 850, `Needle and pulse laser should cost exactly 6,350 Cr (credits ${s.credits})`);
    check(Object.keys(s.hangar[0]!.fit).length === 2, 'the Kestrel should keep its own fit in the hangar');
    await page.locator('#btn-undock').tap();
    await page.waitForSelector('#panel', { state: 'hidden' });
    await player.flyTo(160, 220, 30);
    await player.shot('22-flying-the-needle.png');
    check(((await page.locator('#hullbar').textContent()) ?? '').startsWith('Needle: hull 115/115'), 'HUD should name the Needle and its hull');
    await page.close();
    const again = await open(fresh, '?e2e=1');
    s = (await again.player.state()) as typeof s;
    check(s.activeShipId === 'ship.instance.2' && s.hangar.length === 1 && s.hangar[0]!.id === 'ship.instance.1', 'the fleet should survive a reload');
    log.push('second ship: bought the Needle, flew it, fitted a pulse laser; the Kestrel kept its fit in the hangar; the fleet survived a reload');
    check([...errors, ...again.errors].length === 0, `hangar console errors: ${[...errors, ...again.errors].join(' | ')}`);
    await fresh.close();
  }

  // ---------- Travel: map, course, gate jump, discovery, salvage ----------
  {
    const fresh = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    const first = await open(fresh, '?e2e=1');
    await injectSave(first.page, encodeSave(preparedOpenSpaceSave(1200, 200), 1000, Date.now()));
    await first.page.close();
    const { page, player, errors } = await open(fresh, '?e2e=1');
    await page.waitForTimeout(400);
    await player.shot('23-minimap.png');
    await page.locator('#btn-map').tap();
    await page.waitForSelector('#map-canvas');
    await page.waitForTimeout(300);
    await player.shot('24-map-system.png');
    await page.locator('#map-tab-reach').tap();
    await page.waitForTimeout(300);
    await player.shot('25-map-reach.png');
    await page.locator('#map-tab-system').tap();
    await page.locator('#map-canvas').waitFor();
    // Choose Shale Belt on the system chart via its list row, then set a course.
    await page.locator('.map-side .row', { hasText: 'Shale Belt' }).first().tap();
    await page.locator('button[data-course-sector="sector.anchor.shale-belt"]').tap();
    await page.waitForSelector('#panel', { state: 'hidden' });
    // The HUD fills the course line on its next frame.
    await page.waitForFunction(() => (document.querySelector('#course')?.textContent ?? '') !== '', undefined, { timeout: 3000 });
    const courseText = (await page.locator('#course').textContent()) ?? '';
    check(courseText.startsWith('Shale Belt via Shale Gate'), `HUD course should lead through Shale Gate, got "${courseText}"`);
    await player.shot('26-course-set.png');
    await player.flyTo(1680, 280, 30);
    await player.tapWorld(1680, 280);
    check(((await page.locator('#btn-action').textContent()) ?? '') === 'JUMP', 'the gate should offer JUMP');
    await page.locator('#btn-action').tap();
    await page.waitForFunction(() => document.body.dataset['sector'] === 'sector.anchor.shale-belt', undefined, { timeout: 5000 });
    await page.waitForTimeout(900);
    await player.shot('27-arrived-shale-belt.png');
    log.push('travel: set a course on the system map, followed it to Shale Gate and jumped to Shale Belt');
    // The red skiff wreck: fly there, the scanner charts it on the way, then salvage it.
    const before = await player.state();
    await player.flyTo(-600, -1100, 45);
    const seen = (await player.state()) as Probe;
    check(seen.flags['seen.landmark.red-skiff'] === true, 'the passive scanner should have charted the wreck');
    await player.tapWorld(-600, -1100);
    check(((await page.locator('#btn-action').textContent()) ?? '') === 'SALVAGE', 'the wreck should offer SALVAGE');
    await page.locator('#btn-action').tap();
    await page.waitForFunction(() => Number(document.body.dataset['cargo']) === 8, undefined, { timeout: 3000 });
    const after = await player.state();
    check(after.credits === before.credits + 220 && after.cargo['resource.copper-ore'] === 8, 'salvage should pay exactly 220 Cr and 8 copper ore');
    await player.shot('28-salvaged-wreck.png');
    await page.locator('#minimap').tap();
    await page.waitForSelector('#map-canvas');
    await page.waitForTimeout(300);
    await player.shot('29-map-sector.png');
    log.push('exploration: the scanner charted a wreck in Shale Belt; SALVAGE paid 220 Cr and 8 copper ore once');
    check(errors.length === 0, `travel console errors: ${errors.join(' | ')}`);
    await fresh.close();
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
