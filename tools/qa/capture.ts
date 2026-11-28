/**
 * npm run qa:capture   (requires a prior `npm run build`; QA_PORT=<port> to serve somewhere other than 4173)
 *
 * Browser play-through of the production build in headless Chromium at a
 * landscape phone viewport, using real touch events only: fly, tap-select,
 * mine, dock, sell, buy and fit a module, undock, talk, choose — then reload
 * and confirm the save restored everything, and play on through the rest of
 * chapter 1 and all of chapter 2. Prepared-save scenarios run alongside the
 * campaign. Screenshots go to docs/testing/evidence/m1/. A last pass flies
 * every candidate hull in art-review mode (captures in artifacts/qa/hulls/, ignored).
 *
 * The first section plays the front end (?e2e=1&intro=1): the title, its menu, the whole story intro, Continue and
 * a skipped New game over a save; every other section opens with plain ?e2e=1, which goes straight to the game.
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
import { quoteSell } from '../../src/domain/market.ts';
import { gateRoute } from '../../src/domain/world.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m1');
/** Override with QA_PORT when another preview server already holds 4173 (for example, parallel worktrees). */
const PORT = Number(process.env['QA_PORT'] ?? 4173);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) {
  console.error(`QA_PORT must be a port number from 1024 to 65535, got ${process.env['QA_PORT']}`);
  process.exit(1);
}
const BASE = `http://127.0.0.1:${PORT}/`;
const VIEW = { width: 844, height: 390 };
const STICK = { x: 150, y: 285 };

if (!existsSync(join(ROOT, 'dist/index.html'))) {
  console.error('dist/ is missing; run `npm run build` first');
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });
mkdirSync(join(ROOT, 'artifacts/qa/hulls'), { recursive: true });

const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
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
  let last = '';
  for (let i = 0; i < 50; i++) {
    // A preview that exits at once (port taken: strictPort) must not let another process's server answer for it.
    if (server.exitCode !== null) throw new Error(`vite preview exited (code ${server.exitCode}); is port ${PORT} in use?`);
    try {
      if ((await fetch(BASE)).ok) return;
    } catch (error) {
      // Not up yet, or a port browsers refuse outright (the fetch "bad port" list, e.g. 4190): say which.
      last = String((error as { cause?: unknown }).cause ?? error);
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`vite preview did not start on ${BASE} (${last})`);
}

class Player {
  private readonly page: Page;
  private readonly cdp: CDPSession;
  private nextId = 1;
  private stickDown = 0;
  /** Raiders driven off by `repel`, for the log. */
  raiders = 0;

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

  /**
   * Steer with the thumbstick until within `distance` of a world point, then hold BRAKE to a stop.
   * With `yieldToEnemy`, a raider arriving on the way lets go of the stick and returns 'enemy' so the caller can fight first.
   */
  async flyTo(wx: number, wy: number, distance: number, retries = 2, yieldToEnemy = false): Promise<'arrived' | 'enemy'> {
    // Already there: touching the stick for an instant would read as a tap on empty space and clear the target.
    const at = await this.state();
    const atSpeed = Math.hypot(at.ship.vx, at.ship.vy);
    if (Math.hypot(wx - at.ship.x, wy - at.ship.y) - distance < (atSpeed * atSpeed) / (2 * 200) + 12) {
      // Still coasting (after a chase, say): hold BRAKE, which never touches the stick, and look again from rest.
      if (atSpeed === 0) return 'arrived';
      await this.brakeToStop();
      const rest = await this.state();
      if (retries <= 0 || Math.hypot(wx - rest.ship.x, wy - rest.ship.y) <= distance + 20) return 'arrived';
      return this.flyTo(wx, wy, distance, retries - 1, yieldToEnemy);
    }
    const id = this.nextId++;
    await this.touch('touchStart', [{ ...STICK, id }]);
    let arrived = false;
    // Long legs between gates take a while: 20 s plus about three times the straight flight of a Kestrel (110 units/s).
    const until = Date.now() + 20_000 + Math.hypot(wx - at.ship.x, wy - at.ship.y) * 25;
    while (Date.now() < until) {
      const s = (await this.state()) as Probe & { encounter: { enemy: unknown } };
      if (yieldToEnemy && s.encounter.enemy !== null) {
        await this.touch('touchEnd', []);
        return 'enemy';
      }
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
    const caller = arrived ? '' : ((new Error().stack ?? '').split('\n')[2]?.trim() ?? '');
    const stuck = arrived ? null : await this.state();
    check(arrived, `never arrived near ${wx},${wy}${stuck ? ` (ship at ${Math.round(stuck.ship.x)},${Math.round(stuck.ship.y)}; ${caller})` : ''}`);
    await this.brakeToStop();
    // Fast hulls brake harder than the stopping estimate assumes and can stop short; close the gap from rest.
    const end = await this.state();
    if (retries > 0 && Math.hypot(wx - end.ship.x, wy - end.ship.y) > distance + 20) return this.flyTo(wx, wy, distance, retries - 1, yieldToEnemy);
    return 'arrived';
  }

  /** Hold the BRAKE button until the ship is at rest. */
  async brakeToStop(): Promise<void> {
    const brake = await this.page.locator('#btn-brake').boundingBox();
    const bid = this.nextId++;
    await this.touch('touchStart', [{ x: brake!.x + brake!.width / 2, y: brake!.y + brake!.height / 2, id: bid }]);
    await this.page.waitForFunction(() => {
      const s = (window as unknown as { beltbornState: () => { ship: { vx: number; vy: number } } }).beltbornState();
      return Math.hypot(s.ship.vx, s.ship.vy) === 0;
    }, undefined, { timeout: 8000 });
    await this.touch('touchEnd', []);
  }

  /** Fly a list of waypoints (chosen to keep clear of vents and dense fields), fighting off any raider that turns up on the way. */
  async travel(points: readonly (readonly [number, number])[], distance = 30): Promise<void> {
    for (const [x, y] of points) {
      for (let attempt = 0; attempt < 5; attempt++) {
        await this.repel();
        if ((await this.flyTo(x, y, distance, 2, true)) === 'arrived') break;
      }
    }
    await this.repel();
  }

  /** If a raider is here: make sure it is selected, tap ATTACK, and chase it until it is destroyed or gone. */
  async repel(): Promise<void> {
    for (let round = 0; round < 4; round++) {
      const s = (await this.state()) as Probe & { encounter: { enemy: { id: string; x: number; y: number } | null }; combat: { firing: boolean } };
      const e = s.encounter.enemy;
      if (e === null || s.dockedAt !== null) return;
      if (s.target !== e.id) {
        // It spawns out of sight; close in until it is on screen, then tap it.
        const sid = this.nextId++;
        const until = Date.now() + 15_000;
        for (;;) {
          const t = (await this.state()) as typeof s;
          const en = t.encounter.enemy;
          if (en === null || Date.now() > until) break;
          const dx = en.x - t.ship.x;
          const dy = en.y - t.ship.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < 150) break;
          await this.touchStick(dx / d, dy / d, 42, sid);
          await this.page.waitForTimeout(60);
        }
        await this.releaseStick();
        const t = (await this.state()) as typeof s;
        if (t.encounter.enemy !== null && t.target !== t.encounter.enemy.id) await this.tapWorld(t.encounter.enemy.x, t.encounter.enemy.y);
        continue;
      }
      if (!s.combat.firing && (await this.actionText()) === 'ATTACK') await this.page.locator('#btn-action').tap();
      const gone = await this.chaseEnemy(90_000);
      if (gone) this.raiders++;
      check(gone, `a raider (${e.id}) was not driven off within 90 s`);
      if (gone) return;
    }
  }

  actionText(): Promise<string> {
    return this.page.locator('#btn-action').textContent().then((t) => t ?? '');
  }

  /**
   * Select an object by tapping it and press its context action. A raider arriving in between takes the selection
   * (and the action button), so fight it off first and select again. If the action is there but out of range
   * (where a flight stopped a little short), close in on `near` = [x, y, distance] first.
   */
  async act(target: string, wx: number, wy: number, label: string, near?: readonly [number, number, number]): Promise<void> {
    let seen = '';
    for (let attempt = 0; attempt < 5; attempt++) {
      await this.repel();
      if ((await this.state()).target !== target) await this.tapWorld(wx, wy);
      const s = (await this.state()) as Probe & { encounter: { enemy: unknown } };
      const text = await this.actionText();
      const disabled = await this.page.locator('#btn-action').isDisabled();
      seen = `target ${s.target}, action "${text}"${disabled ? ' (disabled)' : ''}`;
      if (s.encounter.enemy === null && s.target === target && text === label) {
        if (!disabled) {
          await this.page.locator('#btn-action').tap();
          return;
        }
        if (near) await this.flyTo(near[0], near[1], near[2] - attempt * 8);
        continue;
      }
      await this.page.waitForTimeout(200);
    }
    check(false, `could not ${label} ${target} (${seen})`);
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
  // Automated runs skip the boot beat, title and story intro unless they ask for them (&intro=1).
  const front = await page.evaluate(() => document.body.dataset['front']);
  if (new URLSearchParams(query).get('intro') !== '1') check(front === undefined, `?e2e=1 should go straight to the game (front end: ${front})`);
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
  s = { ...s, colonies: [{ ...s.colonies[0]!, storage: { 'resource.ferrite-ore': 60, 'resource.ferrite-plates': 12 } }] };
  run({ type: 'SetRecipe', building: s.colonies[0]!.buildings[0]!.id, recipe: 'recipe.ferrite-plates' });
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

/** What the campaign scenes read from the probe. */
type Campaign = Probe & {
  missions: { completed: string[]; active: Record<string, { stage: number; done: string[] }>; pinned: string | null };
  comms: string[];
  colonies: { storage: Record<string, number>; grants: Record<string, number>; buildings: { def: string }[]; drones: { id: string; def: string; task: unknown }[] }[];
  markets: Record<string, { stock: Record<string, number> }>;
  reputation: Record<string, number>;
  resolvedChoices: Record<string, string>;
  sectorId: string;
  combat: { hull: number; shield: number; firing: boolean };
  encounter: { enemy: { id: string; x: number; y: number } | null; defeated: number };
  hangar: { id: string; hullId: string; station: string; fit: Record<string, string>; job: unknown }[];
  activeShipId: string;
  hullId: string;
  supplies: Record<string, number>;
};

/**
 * Record the probe state on the frame before and the frame after a mission completes, so a reward can be checked
 * exactly even when a drone or fleet sale lands on the same tick. Start it before the step that finishes the mission.
 */
async function watchMission(page: Page, mission: string): Promise<(timeout: number) => Promise<{ before: Campaign; after: Campaign }>> {
  await page.evaluate((m) => {
    type W = { mission: string; last: unknown; hit: unknown };
    const w: W = { mission: m, last: null, hit: null };
    (window as unknown as { beltbornWatch: W }).beltbornWatch = w;
    const state = (): { missions: { completed: string[] } } => (window as unknown as { beltbornState: () => { missions: { completed: string[] } } }).beltbornState();
    const loop = (): void => {
      const s = state();
      const last = w.last as { missions: { completed: string[] } } | null;
      if (last !== null && !last.missions.completed.includes(w.mission) && s.missions.completed.includes(w.mission)) {
        w.hit = { before: last, after: s };
        return;
      }
      w.last = s;
      requestAnimationFrame(loop);
    };
    loop();
  }, mission);
  return async (timeout) => {
    await page.waitForFunction(() => (window as unknown as { beltbornWatch: { hit: unknown } }).beltbornWatch.hit !== null, undefined, { timeout });
    return (await page.evaluate(() => (window as unknown as { beltbornWatch: { hit: unknown } }).beltbornWatch.hit)) as { before: Campaign; after: Campaign };
  };
}

/** Credits paid by station markets between two states: each sale priced exactly as the game quotes it, from the stock it met. */
function salesBetween(before: Campaign, after: Campaign): number {
  const content = bundledContent();
  let total = 0;
  for (const [station, market] of Object.entries(after.markets)) {
    const def = [...content.sectors.values()].flatMap((s) => s.stations).find((st) => st.id === station)!;
    for (const [resource, stock] of Object.entries(market.stock)) {
      const was = before.markets[station]?.stock[resource] ?? stock;
      if (stock <= was) continue;
      const quote = quoteSell(content.resources.get(resource)!, { target: def.market[resource]!.target, stock: was }, stock - was);
      total += quote.total;
    }
  }
  return total;
}

/** Open the pause menu's journal, take a picture, and come back to the flight screen. */
async function journalShot(page: Page, player: Player, name: string, showText?: string): Promise<string> {
  await page.locator('#btn-pause').tap();
  await page.locator('#btn-journal').tap();
  await page.waitForSelector('[data-mission], .role-head');
  if (showText) await page.locator('#panel .row', { hasText: showText }).first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await player.shot(name);
  const text = (await page.locator('#panel').textContent()) ?? '';
  await page.locator('#btn-journal-back').tap();
  await page.locator('#btn-resume').tap();
  await page.waitForSelector('#panel', { state: 'hidden' });
  return text;
}

/** Answer a waiting transmission from the flight screen, choice by choice. */
async function answerComms(page: Page, choices: readonly string[], shot?: string): Promise<void> {
  // The HUD lights the button on its next frame after a panel closes.
  const lit = await page.locator('#btn-comms').waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false);
  check(lit, `COMMS should be lit for a waiting call (answering ${choices.join(' → ')})`);
  await page.locator('#btn-comms').tap();
  for (const [i, choice] of choices.entries()) {
    await page.waitForSelector(`button[data-choice="${choice}"]`);
    if (i === 0 && shot) await page.screenshot({ path: join(OUT, shot) });
    await page.locator(`button[data-choice="${choice}"]`).tap();
  }
  await page.waitForSelector('#panel', { state: 'hidden' });
}

/** The portrait in `scope` is `id` and its image has loaded at its full art size (M5-ART-01). */
async function portraitShown(page: Page, scope: string, id: string, width: number): Promise<void> {
  const got = await page
    .waitForFunction(
      ([sc, i, w]) => {
        const frame = document.querySelector(`${sc} [data-portrait]`);
        const img = frame?.querySelector('img');
        return frame?.getAttribute('data-portrait') === i && img !== null && img !== undefined && img.complete && img.naturalWidth === w;
      },
      [scope, id, width] as const,
      { timeout: 4000 },
    )
    .then(
      () => '',
      async () => page.evaluate((sc) => document.querySelector(`${sc} [data-portrait]`)?.getAttribute('data-portrait') ?? 'none', scope),
    );
  check(got === '', `${scope}: portrait ${id} should be shown (got ${got})`);
}

/** Tap through a conversation that is already open. */
async function answer(page: Page, choices: readonly string[]): Promise<void> {
  for (const choice of choices) {
    await page.waitForSelector(`button[data-choice="${choice}"]`);
    await page.locator(`button[data-choice="${choice}"]`).tap();
  }
  await page.waitForSelector('#panel', { state: 'hidden' });
}

/** Jump the gate the ship is next to (fly into its ring first) and wait for the next sector. */
async function jumpGate(page: Page, player: Player, gateId: string, label: string): Promise<void> {
  const content = bundledContent();
  const from = (await player.state()) as Campaign;
  const gate = content.sectors.get(from.sectorId)!.gates.find((g) => g.id === gateId)!;
  await player.travel([[gate.x, gate.y]], 20);
  await player.act(gateId, gate.x, gate.y, label, [gate.x, gate.y, 15]);
  await page.waitForFunction((to) => document.body.dataset['sector'] === to, gate.to.sector, { timeout: 8000 });
}

const objectiveOf = async (page: Page): Promise<string> => (await page.locator('#objective').textContent()) ?? '';

/**
 * PIP's coaching: the card showing is `id`, its highlight is on `target` ("element:<selector>", "world:<id>",
 * "stick:<side>"), the frame really sits on that element, and the card covers neither the highlight, the
 * stick hint nor the action buttons (in a panel: nor the sheet).
 */
async function coachOn(page: Page, id: string, target: string, timeout = 4000): Promise<void> {
  const ok = await page.waitForFunction(([i, t]) => document.body.dataset['coach'] === i && document.body.dataset['coachTarget'] === t, [id, target] as const, { timeout }).then(() => true, () => false);
  if (!ok) {
    const got = await page.evaluate(() => `"${document.body.dataset['coach']}" on ${document.body.dataset['coachTarget']}`);
    check(false, `PIP should coach "${id}" on ${target}, got ${got}`);
    return;
  }
  const g = await page.evaluate((t) => {
    type R = { l: number; t: number; r: number; b: number };
    const rect = (n: Element | null): R | null => {
      if (!n || n.closest('[hidden]')) return null;
      const b = n.getBoundingClientRect();
      return b.width > 0 ? { l: b.left, t: b.top, r: b.right, b: b.bottom } : null;
    };
    const sel = t.startsWith('element:') ? t.slice('element:'.length) : null;
    return {
      card: rect(document.getElementById('coach')),
      frame: rect(document.getElementById(sel ? 'coach-spot' : t.startsWith('world:') ? (document.getElementById('coach-bracket')?.hidden ? 'coach-edge' : 'coach-bracket') : 'coach-stick')),
      el: sel ? rect(document.querySelector(sel)) : null,
      clip: sel ? rect(document.querySelector(sel)?.closest('.body') ?? null) : null,
      actions: document.body.dataset['panel'] === 'none' ? rect(document.getElementById('action-cluster')) : null,
      sheet: rect(document.querySelector('#panel .sheet')),
      side: window.innerWidth / 2,
    };
  }, target);
  const hit = (a: { l: number; t: number; r: number; b: number } | null, b: { l: number; t: number; r: number; b: number } | null): boolean => a !== null && b !== null && a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
  check(g.card !== null && g.frame !== null, `coach "${id}": the card and its highlight should both be on screen`);
  if (g.el && g.frame) {
    // The frame hugs the element (clipped to its panel's scroll area, if any).
    const want = g.clip ? { l: Math.max(g.el.l, g.clip.l), t: Math.max(g.el.t, g.clip.t), r: Math.min(g.el.r, g.clip.r), b: Math.min(g.el.b, g.clip.b) } : g.el;
    const off = Math.max(Math.abs(g.frame.l - want.l), Math.abs(g.frame.t - want.t), Math.abs(g.frame.r - want.r), Math.abs(g.frame.b - want.b));
    check(off <= 6, `coach "${id}": the highlight should frame ${target} (off by ${Math.round(off)} px)`);
  }
  if (target.startsWith('stick:') && g.frame) check(target === 'stick:right' ? g.frame.l > g.side : g.frame.r < g.side, `coach "${id}": the drag hint should be on the ${target.slice(6)} half`);
  check(!hit(g.card, g.frame), `coach "${id}": the card covers what it points at`);
  check(!hit(g.card, g.actions), `coach "${id}": the card covers the action buttons`);
  check(!hit(g.card, g.sheet), `coach "${id}": the card covers the open panel`);
}

/**
 * Chapter 2, "Let the Machines Work", played by touch on from the end of chapter 1 (same page, same save):
 * 2.1 drones, 2.2 the Ember Run (Dory rescued; the recon route), 2.3 Second Seat (Mara's Burro lease).
 * The other outcomes are covered by tests/integration/chapter2.test.ts.
 */
async function chapterTwo(page: Page, player: Player): Promise<void> {
  const content = bundledContent();
  const dockNine = content.sectors.get('sector.anchor.dock-nine')!;
  const dock = dockNine.stations[0]!;
  const site = dockNine.claimSites[0]!;
  const mara = dockNine.contacts.find((c) => c.id === 'contact.mara-venn')!;
  const foundry = content.sectors.get('sector.cinder.foundry-exchange')!;
  const tikk = foundry.contacts.find((c) => c.id === 'contact.tikk-of-two')!;
  const ember = content.sectors.get('sector.cinder.ember-ring')!;
  const dory = ember.contacts.find((c) => c.id === 'contact.dory-kask')!;
  const hauler = ember.landmarks.find((l) => l.id === 'landmark.scorched-hauler')!;
  const HANDS = 'mission.ch2.more-hands';
  const EMBER = 'mission.ch2.ember-run';
  const SEAT = 'mission.ch2.second-seat';
  const PLATES = 'resource.ferrite-plates';
  const state = async (): Promise<Campaign> => (await player.state()) as Campaign;
  const started2 = Date.now();

  // ---------- 2.1 More Than One Pair of Hands: the granted bay, two Union drones, one delivery ----------
  await answerComms(page, ['drones', 'ok']);
  check((await objectiveOf(page)) === 'More Than One Pair of Hands: Build the drone bay at your rock: the Union sent the parts', `2.1 should start at the bay, got "${await objectiveOf(page)}"`);
  check(await page.locator('#btn-comms').isHidden(), 'COMMS should go dark after Ivo explains the drones');
  await player.travel([[site.x, site.y + 95]], 20);
  await player.act(site.id, site.x, site.y + 35, 'MANAGE', [site.x, site.y, site.manageRadius - 40]);
  await page.waitForSelector('button[data-build="building.industry.drone-bay"]');
  const bay = page.locator('button[data-build="building.industry.drone-bay"]');
  check(((await bay.textContent()) ?? '') === 'Place', `the granted bay should be placed free, the button says "${await bay.textContent()}"`);
  const beforeBay = await state();
  await bay.tap();
  await page.waitForFunction(() => ((window as unknown as { beltbornState: () => { colonies: { drones: unknown[] }[] } }).beltbornState().colonies[0]!.drones.length === 2), undefined, { timeout: 3000 });
  const withBay = await state();
  check(withBay.credits === beforeBay.credits && (withBay.colonies[0]!.storage[PLATES] ?? 0) >= (beforeBay.colonies[0]!.storage[PLATES] ?? 0), `the granted bay should cost nothing (credits ${beforeBay.credits} → ${withBay.credits})`);
  check(JSON.stringify(withBay.colonies[0]!.drones.map((d) => d.def)) === JSON.stringify(['drone.mining.mk1', 'drone.cargo.mk1']), `the Union should deliver a mining and a cargo drone, got ${withBay.colonies[0]!.drones.map((d) => d.def).join(', ')}`);
  check((withBay.colonies[0]!.grants['building.industry.drone-bay'] ?? 0) === 0, 'the bay grant should be used up');
  await page.evaluate(() => document.getElementById('colony-drones')?.scrollIntoView());
  await page.waitForTimeout(300);
  await player.shot('52-union-drones.png');
  const miner = withBay.colonies[0]!.drones.find((d) => d.def === 'drone.mining.mk1')!.id;
  const cargoDrone = withBay.colonies[0]!.drones.find((d) => d.def === 'drone.cargo.mk1')!.id;
  await page.locator(`button[data-drone="${miner}"][data-job="mine:resource.ferrite-ore"]`).tap();
  await page.locator(`button[data-drone="${cargoDrone}"][data-job="sell:${PLATES}"]`).tap();
  const assigned = await state();
  check(assigned.missions.active[HANDS]?.stage === 2, `both drones at work should leave only the delivery, stage ${assigned.missions.active[HANDS]?.stage}`);
  await page.evaluate(() => document.getElementById('colony-drones')?.scrollIntoView());
  await page.waitForTimeout(300);
  await player.shot('53-drones-assigned.png');
  await page.locator('#btn-colony-close').tap();
  await page.waitForSelector('#panel', { state: 'hidden' });
  check((await objectiveOf(page)) === 'More Than One Pair of Hands: Wait for a cargo drone to sell its first load', `the HUD should say to wait for the delivery, got "${await objectiveOf(page)}"`);
  // Wait at Dock Nine, where raiders cannot reach, and shop for the Ember Run meanwhile: fuel for the lane both ways, coolant for whoever needs it.
  const handsDone = await watchMission(page, HANDS);
  await player.travel([[dock.x, dock.y + 95]], 20);
  await player.act(dock.id, dock.x, dock.y, 'DOCK', [dock.x, dock.y, dock.dockRadius - 40]);
  await page.waitForSelector('button[data-buy="resource.fuel-cell"]');
  for (const [resource, taps] of [['resource.fuel-cell', 1], ['resource.coolant', 2]] as const) {
    for (let i = 0; i < taps; i++) {
      const button = page.locator(`button[data-buy="${resource}"]`);
      const label = (await button.textContent()) ?? '';
      const price = Number(label.match(/−([\d,]+)/)?.[1]?.replace(/,/g, ''));
      const was = await state();
      await button.tap();
      await page.waitForFunction(([r, n]) => ((window as unknown as { beltbornState: () => { cargo: Record<string, number> } }).beltbornState().cargo[r as string] ?? 0) === n, [resource, (was.cargo[resource] ?? 0) + 5] as const, { timeout: 3000 });
      const now = await state();
      // The drone may sell while we shop; count only what the market took from us.
      check(now.credits - salesBetween(was, now) === was.credits - price, `${label} should cost exactly ${price} Cr (credits ${was.credits} → ${now.credits})`);
    }
  }
  const hands = await handsDone(120_000);
  const handsSale = salesBetween(hands.before, hands.after);
  check(handsSale > 0 && hands.after.credits === hands.before.credits + handsSale + 1200, `the first drone load (${handsSale} Cr) should pay 1,200 Cr on top, once (credits ${hands.before.credits} → ${hands.after.credits})`);
  await page.waitForTimeout(500);
  await player.shot('54-first-drone-load.png');
  log.push(`chapter 2.1: Ivo's drone-bay call; placed the granted bay free from the colony sheet; the Union's mining and cargo drones assigned from the colony UI; bought 5 fuel cells and 10 coolant at Dock Nine; the first drone load sold for ${handsSale} Cr and the mission paid exactly 1,200 Cr on top`);

  // ---------- 2.2 The Ember Run: Brrk's call, Tikk-of-Two, Dory, the recon route ----------
  await page.locator('#btn-undock').tap();
  await page.waitForSelector('#panel', { state: 'hidden' });
  let s = await state();
  check(JSON.stringify(s.comms.slice(0, 2)) === JSON.stringify(['dialogue.ivo.drones-working', 'dialogue.brrk.ember-run']), `Ivo and Brrk should be calling, got ${s.comms.join(', ')}`);
  check(s.missions.completed.filter((m) => m === HANDS).length === 1 && s.missions.active[EMBER] !== undefined, '2.1 should be done once and the Ember Run open');
  await answerComms(page, ['next', 'brrk']);
  // Brrk opens by how he was paid in chapter 1: the main flow helped him for free.
  await answerComms(page, ['uncle', 'go'], '55-brrk-ember-run.png');
  s = await state();
  check(s.resolvedChoices['dialogue.brrk.ember-run/favour'] === 'uncle', `Brrk should remember the free help (favour opening), got ${JSON.stringify(s.resolvedChoices)}`);
  check(s.missions.pinned === EMBER, `the Ember Run should be pinned, got ${s.missions.pinned}`);
  check((await objectiveOf(page)) === 'The Ember Run: Find Tikk-of-Two by the Foundry Exchange, in Cinder', `HUD: ${await objectiveOf(page)}`);
  check(await page.locator('#btn-comms').isHidden(), 'COMMS should go dark after Brrk');
  await jumpGate(page, player, 'gate.dock-nine.shale', 'JUMP');
  await player.travel([[-1800, -1300], [1000, -1450]], 40);
  await jumpGate(page, player, 'gate.shale.cinder-lane', 'JUMP · 1 FUEL');
  check(((await state()).cargo['resource.fuel-cell'] ?? 0) === 4, 'the Cinder lane should burn exactly one fuel cell');
  await player.travel([[tikk.x - 40, tikk.y + 50]], 20);
  await player.act(tikk.id, tikk.x, tikk.y, 'TALK', [tikk.x, tikk.y, tikk.talkRadius - 35]);
  await page.waitForSelector('button[data-choice="options"]');
  await player.shot('56-tikk-of-two.png');
  await answer(page, ['options', 'heat', 'ok']);
  s = await state();
  check(s.flags['tikk.met'] === true && s.flags['ember.distress'] === true, 'meeting Tikk should send the distress tick');
  check((await objectiveOf(page)) === 'The Ember Run: Find the stranded miner by the west vent in the Ember Ring', `HUD: ${await objectiveOf(page)}`);
  await jumpGate(page, player, 'gate.foundry.ember', 'JUMP');
  // Keep clear of the west vent: come at Dory from the south-west.
  await player.travel([[-1700, -150], [dory.x - 40, dory.y + 60]], 15);
  check((await objectiveOf(page)) === 'The Ember Run: Talk to Dory Kask: rescue her, or claim her ore', `reaching Dory should leave the talk, HUD: ${await objectiveOf(page)}`);
  await player.act(dory.id, dory.x, dory.y, 'TALK', [dory.x, dory.y, dory.talkRadius - 35]);
  await page.waitForSelector('button[data-choice="rescue"]');
  check(!(await page.locator('button[data-choice="rescue"]').isDisabled()) && !(await page.locator('button[data-choice="claim"]').isDisabled()), 'with 10 coolant and room in the hold, both Dory choices should be open');
  await portraitShown(page, '#panel .speaker', 'portrait.human.dory.neutral', 96);
  await player.shot('57-dory-stranded.png');
  const beforeDory = await state();
  await page.locator('button[data-choice="rescue"]').tap();
  // Her line after the rescue is tagged relieved: the portrait changes expression with the line.
  await portraitShown(page, '#panel .speaker', 'portrait.human.dory.relieved', 96);
  await answer(page, ['bye']);
  s = await state();
  check(s.flags['dory.rescued'] === true && (s.cargo['resource.coolant'] ?? 0) === 0, 'the rescue should take exactly the 10 coolant');
  check((s.reputation['faction.belt-union'] ?? 0) === (beforeDory.reputation['faction.belt-union'] ?? 0) + 10, 'rescuing Dory should earn exactly +10 Union standing');
  check((await objectiveOf(page)) === 'The Ember Run: Deliver 80 copper ore, or recon the vents instead', `before a route is started the HUD should name both, got "${await objectiveOf(page)}"`);
  const journal = await journalShot(page, player, '58-journal-routes.png');
  check(journal.includes('EITHER · Deliver 80 copper ore') && journal.includes('OR · Recon the vents instead'), 'the journal should list both routes');
  // The recon route: the scorched hauler's beacon, then both vent rims, in and out.
  await player.travel([[-300, 150], [1350, 50], [hauler.x, hauler.y + 30]], 15);
  await player.act(hauler.id, hauler.x, hauler.y, 'SALVAGE', [hauler.x, hauler.y, 35]);
  await page.waitForFunction((h) => (window as unknown as { beltbornState: () => { flags: Record<string, true> } }).beltbornState().flags[`salvaged.${h}`] === true, hauler.id, { timeout: 5000 });
  await page.waitForTimeout(300);
  await player.shot('59-scorched-hauler.png');
  check((await objectiveOf(page)) === "The Ember Run: Chart the north vent's rim (it burns: in and out)", `HUD after the beacon: ${await objectiveOf(page)}`);
  const rims: [string, number, number, string, readonly (readonly [number, number])[], string][] = [
    ['north-rim', 650, -870, 'hazard.ember.vent-2', [[900, -150], [650, -650]], '60-north-rim.png'],
    ['great-rim', 1800, 610, 'hazard.ember.vent-4', [[650, -600], [1300, 150], [1800, 330]], '61-great-rim.png'],
  ];
  for (const [objective, x, y, vent, approach, shot] of rims) {
    await player.travel(approach, 30);
    // Top up the hull first if the trip has been rough (the repair kit from chapter 1).
    const here = await state();
    const hullMax = content.hulls.get(here.hullId)!.base.hull * 1000;
    if (here.combat.hull < hullMax * 0.6 && (here.supplies['supply.repair-kit'] ?? 0) > 0) {
      await page.locator('#btn-pause').tap();
      await page.locator('#btn-use-repair-kit').tap();
      await page.locator('#btn-resume').tap();
      await page.waitForSelector('#panel', { state: 'hidden' });
      log.push(`chapter 2.2: used the repair kit before ${objective} (hull ${Math.ceil(here.combat.hull / 1000)})`);
    }
    // Watch the shield from the frame the ship crosses into the vent: a shield still recharging from an earlier
    // hit (a raider on the way) climbs during the approach, so the reading before the flight is no baseline.
    const heat = ember.hazards.find((hz) => hz.id === vent)!;
    await page.evaluate(([vx, vy, vr]) => {
      type S = { combat: { shield: number }; ship: { x: number; y: number } };
      const w = { entry: -1, min: Number.POSITIVE_INFINITY, stop: false };
      (window as unknown as { beltbornRim: typeof w }).beltbornRim = w;
      const frame = (): void => {
        if (w.stop) return;
        const st = (window as unknown as { beltbornState: () => S }).beltbornState();
        if (Math.hypot(st.ship.x - vx, st.ship.y - vy) <= vr) {
          if (w.entry < 0) w.entry = st.combat.shield;
          w.min = Math.min(w.min, st.combat.shield);
        }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }, [heat.x, heat.y, heat.radius] as const);
    await player.flyTo(x, y, 8);
    await page.waitForFunction(([m, o]) => ((window as unknown as { beltbornState: () => { missions: { active: Record<string, { done: string[]; stage: number }> } } }).beltbornState().missions.active[m as string]?.done.includes(o as string) ?? false) || ((window as unknown as { beltbornState: () => { missions: { active: Record<string, { stage: number }> } } }).beltbornState().missions.active[m as string]?.stage ?? 0) >= 3, [EMBER, objective] as const, { timeout: 4000 }).catch(() => undefined);
    await page.waitForTimeout(250);
    const rim = await page.evaluate(() => {
      const w = (window as unknown as { beltbornRim: { entry: number; min: number; stop: boolean } }).beltbornRim;
      w.stop = true;
      return { entry: w.entry, min: w.min };
    });
    check(rim.entry >= 0 && rim.min < rim.entry, `the ${vent} rim should burn while it is charted (shield on entering the heat ${rim.entry} → lowest inside ${rim.min})`);
    await player.shot(shot);
    await player.travel([approach.at(-1)!], 30);
  }
  s = await state();
  check(s.missions.active[EMBER]?.stage === 3 && s.flags['ember.recon-in'] === true, `both rims charted should finish the recon route (stage ${s.missions.active[EMBER]?.stage}, done ${s.missions.active[EMBER]?.done.join(',')})`);
  check(s.sectorId === ember.id, 'the heat should burn but never tow');
  check((await objectiveOf(page)) === 'The Ember Run: Collect your fee from Tikk-of-Two and choose a tool', `HUD after recon: ${await objectiveOf(page)}`);
  const afterRims = s;
  await jumpGate(page, player, 'gate.ember.foundry', 'JUMP');
  await player.travel([[tikk.x + 50, tikk.y - 50]], 20);
  await player.act(tikk.id, tikk.x, tikk.y, 'TALK', [tikk.x, tikk.y, tikk.talkRadius - 35]);
  await page.waitForSelector('button[data-choice="fee"]');
  await page.locator('button[data-choice="fee"]').tap();
  await page.waitForSelector('button[data-choice="scanner"]');
  await player.shot('62-tikk-fee.png');
  const emberDone = await watchMission(page, EMBER);
  await answer(page, ['scanner', 'klik']);
  const emberPaid = await emberDone(5000);
  check(emberPaid.after.credits === emberPaid.before.credits + 2000 + salesBetween(emberPaid.before, emberPaid.after), `the Ember Run should pay exactly 2,000 Cr (credits ${emberPaid.before.credits} → ${emberPaid.after.credits})`);
  check((emberPaid.after.reputation['faction.klykk-mutual'] ?? 0) === (emberPaid.before.reputation['faction.klykk-mutual'] ?? 0) + 5, 'the Ember Run should earn exactly +5 Klykk Mutual standing');
  s = await state();
  check(Object.values(s.modules).filter((m) => m === 'module.utility.survey-scanner').length === 1, 'the survey scanner should be in spare storage');
  check(s.missions.completed.filter((m) => m === EMBER).length === 1 && s.missions.pinned === SEAT, `the Ember Run should be done once and Second Seat pinned (pinned ${s.missions.pinned})`);
  log.push(`chapter 2.2: Brrk's call opened on his chapter 1 favour; jumped the Cinder lane (one fuel cell); Tikk-of-Two at the Foundry Exchange; Dory rescued with 10 coolant (+10 Union); the recon route: salvaged the scorched hauler's beacon and charted both vent rims inside the heat (hull ${Math.ceil(afterRims.combat.hull / 1000)} after); Tikk paid exactly 2,000 Cr (+5 Klykk Mutual) and a survey scanner`);

  // ---------- 2.3 Second Seat: Mara's Burro lease, a laser, a captain, a mining job, one load sold ----------
  await answerComms(page, ['where', 'ok'], '63-mara-second-seat.png');
  check((await objectiveOf(page)) === "Second Seat: Own a second ship: hangar broker, a captured raider, or Mara's lease (1/2)", `HUD: ${await objectiveOf(page)}`);
  await jumpGate(page, player, 'gate.foundry.anchor-lane', 'JUMP · 1 FUEL');
  check(((await state()).cargo['resource.fuel-cell'] ?? 0) === 3, 'the lane home should burn exactly one more fuel cell');
  await player.travel([[1000, -1450], [-1800, -1300]], 40);
  await jumpGate(page, player, 'gate.shale.anchor', 'JUMP');
  await player.travel([[mara.x + 60, mara.y - 60]], 20);
  await player.act(mara.id, mara.x, mara.y, 'TALK', [mara.x, mara.y, mara.talkRadius - 35]);
  await page.waitForSelector('button[data-choice="lease"]');
  check(!(await page.locator('button[data-choice="lease"]').isDisabled()), 'chapter 2 should have earned the 1,500 Cr for the lease');
  await player.shot('64-mara-lease.png');
  const beforeLease = await state();
  await page.locator('button[data-choice="lease"]').tap();
  await answer(page, ['thanks']);
  s = await state();
  const burro = s.hangar.find((h) => h.hullId === 'hull.union.burro');
  check(burro !== undefined && burro.station === dock.id && Object.keys(burro.fit).length === 0, 'a bare Burro should be parked at Dock Nine');
  check(s.credits === beforeLease.credits - 1500, `the lease should cost exactly 1,500 Cr (credits ${beforeLease.credits} → ${s.credits})`);
  check((await objectiveOf(page)) === 'Second Seat: Hire a captain for your parked ship (Hangar)', `HUD: ${await objectiveOf(page)}`);
  const burroId = burro!.id;
  const kestrelId = s.activeShipId;
  await player.travel([[dock.x, dock.y + 95]], 20);
  await player.act(dock.id, dock.x, dock.y, 'DOCK', [dock.x, dock.y, dock.dockRadius - 40]);
  await page.waitForSelector('#tab-hangar');
  // She comes bare: fly her for a moment, bolt Mara's spare Mk II laser on, then back into the Kestrel.
  await page.locator('#tab-hangar').tap();
  await page.locator(`button[data-fly="${burroId}"]`).tap();
  await page.waitForFunction((id) => (window as unknown as { beltbornState: () => { activeShipId: string } }).beltbornState().activeShipId === id, burroId, { timeout: 3000 });
  await page.locator('#tab-workshop').tap();
  const laser = page.locator('button[data-module="module.mining.laser-mk2"][data-slot="mining-1"]');
  check(((await laser.textContent()) ?? '') === 'Fit (owned)', `Mara's spare laser should be offered as owned, got "${await laser.textContent()}"`);
  const beforeFit = await state();
  await laser.tap();
  await page.waitForFunction(() => Object.keys((window as unknown as { beltbornState: () => { fit: Record<string, string> } }).beltbornState().fit).includes('mining-1'), undefined, { timeout: 3000 });
  await player.shot('65-burro-laser.png');
  check((await state()).credits === beforeFit.credits, 'fitting an owned laser should cost nothing');
  await page.locator('#tab-hangar').tap();
  await page.locator(`button[data-fly="${kestrelId}"]`).tap();
  await page.waitForFunction((id) => (window as unknown as { beltbornState: () => { activeShipId: string } }).beltbornState().activeShipId === id, kestrelId, { timeout: 3000 });
  const fee = content.fleet.captainFee[content.hulls.get('hull.union.burro')!.class];
  const beforeHire = await state();
  await page.locator(`button[data-hire="${burroId}"]`).tap();
  await page.waitForSelector(`button[data-jobs="${burroId}"]`);
  check((await state()).credits === beforeHire.credits - fee, `a captain for the Burro should cost exactly ${fee} Cr`);
  await page.locator(`button[data-jobs="${burroId}"]`).tap();
  const mine = page.locator(`button[data-assign^="${burroId}|"][data-assign*='"kind":"mine"']:not([disabled])`).first();
  await mine.waitFor();
  await player.shot('66-burro-jobs.png');
  const seatDone = await watchMission(page, SEAT);
  await mine.tap();
  await page.locator(`[data-fleet="${burroId}"]`).waitFor();
  s = await state();
  check(s.missions.active[SEAT]?.stage === 2, `crewed and working, Second Seat should wait for the load (stage ${s.missions.active[SEAT]?.stage})`);
  const seat = await seatDone(240_000);
  const seatSale = salesBetween(seat.before, seat.after);
  check(seatSale > 0 && seat.after.credits === seat.before.credits + seatSale + 2500, `the Burro's first load (${seatSale} Cr) should pay 2,500 Cr on top, once (credits ${seat.before.credits} → ${seat.after.credits})`);
  await page.locator('#btn-undock').tap();
  await page.waitForSelector('#panel', { state: 'hidden' });
  await answerComms(page, ['now', 'ready'], '67-mara-first-shipment.png');
  s = await state();
  check(['mission.ch2.more-hands', EMBER, SEAT].every((m) => s.missions.completed.filter((x) => x === m).length === 1), `chapter 2 missions should each be complete once: ${s.missions.completed.join(', ')}`);
  // Chapter 3 begins at once: Freeport Passage is pinned, the Drift lane is open, and Mara calls about it.
  check(JSON.stringify(Object.keys(s.missions.active)) === JSON.stringify(['mission.ch3.freeport-passage']) && s.missions.pinned === 'mission.ch3.freeport-passage', `after chapter 2 only Freeport Passage should be open and pinned (active: ${Object.keys(s.missions.active).join(', ')})`);
  check(s.flags['unlock.drift'] === true && s.comms.includes('dialogue.mara.drift-lane') && (await page.locator('#btn-comms').isVisible()), 'after chapter 2 the Drift lane should be open with Mara calling about it');
  const finalJournal = await journalShot(page, player, '68-chapter-two-journal.png', '2.3 Second Seat · done');
  check(finalJournal.includes('2.3 Second Seat · done'), 'the journal should list Second Seat as done');
  log.push(`chapter 2.3: Mara's call; the lane home (one more fuel cell); leased a Burro from Mara for exactly 1,500 Cr; flew it, fitted Mara's spare Mk II laser, back into the Kestrel; hired a captain (${fee} Cr); sent it mining; its first load sold for ${seatSale} Cr and the mission paid exactly 2,500 Cr on top; Mara's report answered`);
  log.push(`chapter 2 by touch took ${Math.round((Date.now() - started2) / 1000)} s; ${player.raiders} raider(s) driven off on the way`);
}

const started = Date.now();
try {
  await waitForServer();
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 3, hasTouch: true, isMobile: true });

  // ---------- Title, menu and story intro (?e2e=1&intro=1): first launch → New game → the whole story → PIP's hand-off;
  // a save → Continue → back to the title → New game over it → Skip ----------
  {
    const fresh = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    const content = bundledContent();
    const sectionStart = Date.now();
    const { page, player, errors } = await open(fresh, '?e2e=1&intro=1');
    const front = (p: Page): Promise<string | undefined> => p.evaluate(() => document.body.dataset['front']);
    const frontIs = (p: Page, mode: string, timeout = 10_000): Promise<unknown> => p.waitForFunction((m) => document.body.dataset['front'] === m, mode, { timeout });
    const audioOn = (p: Page): Promise<boolean> => p.evaluate(() => (window as unknown as { beltbornAudioRunning: () => boolean }).beltbornAudioRunning());
    const tapScreen = (p: Page): Promise<void> => p.locator('#front').tap({ position: { x: VIEW.width * 0.7, y: VIEW.height * 0.45 } });
    await frontIs(page, 'press');
    check(!(await audioOn(page)), 'title: audio must stay off until the first tap');
    const onTitle = (await player.state()).tick;
    await page.waitForTimeout(1000);
    check((await player.state()).tick === onTitle, 'title: the game must not run under the title screen');
    await page.screenshot({ path: join(OUT, '80-title.png') });
    await tapScreen(page);
    await frontIs(page, 'menu');
    check(await audioOn(page), 'title: the first tap should start the audio (title music and menu sounds)');
    check((await page.locator('#title-continue').count()) === 0 && (await page.locator('#title-new').isVisible()), 'title: a first launch offers New game and no Continue');
    await page.waitForTimeout(700);
    await page.screenshot({ path: join(OUT, '81-title-menu.png') });
    await page.locator('#title-settings').tap();
    await page.waitForSelector('#title-text-size');
    await page.screenshot({ path: join(OUT, '82-title-settings.png') });
    await page.locator('#title-settings-back').tap();
    await page.locator('#title-credits').tap();
    const credits = (await page.locator('#front-sheet').textContent()) ?? '';
    check(/candidate/i.test(credits) && /synthesis/i.test(credits) && /(PixelLab|composed live)/.test(credits), 'title: credits should mark candidate art, synthesised sound and how the story scenes were made');
    await page.locator('#title-credits-back').tap();

    // New game, then the story untouched from the first beat to PIP's hand-off.
    await page.locator('#title-new').tap();
    await frontIs(page, 'intro');
    const watchStart = Date.now();
    const seen: string[] = [];
    while (Date.now() - watchStart < 120_000 && (await front(page)) === 'intro') {
      const beat = await page.evaluate(() => document.body.dataset['introBeat']);
      if (beat !== undefined && !seen.includes(beat)) {
        seen.push(beat);
        if ((await player.state()).tick !== onTitle) check(false, `intro: the game ran during beat ${beat}`);
        await page.waitForTimeout(3200);
        await page.screenshot({ path: join(OUT, `83-intro-beat-${Number(beat) + 1}.png`) });
      }
      await page.waitForTimeout(200);
    }
    const watched = Math.round((Date.now() - watchStart) / 1000);
    check(seen.join() === '0,1,2,3,4,5', `intro: expected six beats in order, saw ${seen.join() || 'none'}`);
    const plate = (await page.locator('#intro-plate').textContent()) ?? '';
    check((await front(page)) === 'handoff' && plate.includes('I am PIP'), `intro: the story should hand over to the game with PIP's line on screen (front end: ${await front(page)}, plate: ${plate})`);
    await page.screenshot({ path: join(OUT, '89-intro-handoff.png') });
    await frontIs(page, 'off');
    let s = await player.state();
    check(s.credits === 900 && (await page.evaluate(() => document.body.dataset['tutorial'])) === 'move', 'intro: the new game should start at 900 Cr on the "move" step, as before the intro');
    await page.waitForTimeout(600);
    check((await player.state()).tick > s.tick, 'intro: the game should be running after the hand-off');
    check(errors.length === 0, `title/intro console errors: ${errors.join(' | ')}`);

    // A save on the device: Continue shows it; back to the title from the pause menu; New game over it, skipped.
    await injectSave(page, encodeSave({ ...createNewGame(content), credits: 4321, tick: 30 * 60 * 12 }, 50, Date.now() - 5 * 60_000));
    await page.close();
    const second = await open(fresh, '?e2e=1&intro=1');
    await frontIs(second.page, 'press');
    await tapScreen(second.page);
    await frontIs(second.page, 'menu');
    const summary = (await second.page.locator('#title-continue').textContent()) ?? '';
    check(summary.includes('Kestrel') && summary.includes('4,321 Cr') && summary.includes('12 min') && summary.includes('Dock Nine'), `title: Continue should summarise the save (got "${summary}")`);
    await second.page.waitForTimeout(500);
    await second.page.screenshot({ path: join(OUT, '90-title-continue.png') });
    await second.page.locator('#title-continue').tap();
    await frontIs(second.page, 'off');
    check((await second.player.state()).credits === 4321, 'title: Continue should resume the saved game');
    await second.page.locator('#btn-pause').tap();
    await second.page.locator('#btn-title').tap();
    await frontIs(second.page, 'menu');
    const parked = (await second.player.state()).tick;
    await second.page.locator('#title-new').tap();
    await second.page.waitForSelector('#title-new-confirm');
    await second.page.screenshot({ path: join(OUT, '91-title-confirm-new.png') });
    await second.page.locator('#title-new-confirm').tap();
    await frontIs(second.page, 'intro');
    await second.page.waitForTimeout(1500);
    await tapScreen(second.page); // finish the line
    await tapScreen(second.page); // next beat
    await second.page.waitForFunction(() => document.body.dataset['introBeat'] === '1', undefined, { timeout: 5000 });
    s = await second.player.state();
    check(s.credits === 4321 && s.tick === parked, 'intro: the old game must stay untouched (and asleep) until the new one begins');
    await second.page.locator('#intro-skip').tap();
    await frontIs(second.page, 'handoff', 3000);
    check(((await second.page.locator('#intro-plate').textContent()) ?? '').includes('I am PIP'), 'intro: Skip should still hand over with PIP\'s line on screen');
    s = await second.player.state();
    check(s.credits === 900 && s.tick < 90, `intro: New game over a save should start a fresh game at the hand-off (credits ${s.credits}, tick ${s.tick})`);
    await frontIs(second.page, 'off');
    check(second.errors.length === 0, `title/intro console errors: ${second.errors.join(' | ')}`);
    log.push(`title and intro: boot → title (audio off, game asleep) → first tap (audio on) → menu, settings, credits → New game → all six beats watched untouched in ${watched} s → PIP's hand-off → 900 Cr on "move"; a save → Continue (summary checked) → pause → Title screen → New game over it → tap, tap, Skip → fresh game (${Math.round((Date.now() - sectionStart) / 1000)} s)`);
    await fresh.close();
  }

  // ---------- Audio: mastering check of every cue and music layer, and unlock on first touch ----------
  {
    const fresh = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    const { page, player, errors } = await open(fresh, '?e2e=1');
    type Stat = { id: string; group: string; source: 'synth' | 'sample'; seconds: number; peakDb: number; rmsDb: number; seam?: { correlation: number; jumpRatio: number } };
    const result = (await page.evaluate(() => (window as unknown as { beltbornAudioCheck: (w: boolean) => Promise<unknown> }).beltbornAudioCheck(true))) as { stats: Stat[]; wav: Record<string, string> };
    const reviewDir = join(ROOT, 'artifacts/audio-review');
    mkdirSync(reviewDir, { recursive: true });
    for (const [id, b64] of Object.entries(result.wav)) writeFileSync(join(reviewDir, `${id}.wav`), Buffer.from(b64, 'base64'));
    const row = (s: Stat): string => `| \`${s.id}\` | ${s.seconds.toFixed(2)} | ${s.peakDb.toFixed(1)} | ${s.rmsDb.toFixed(1)} |${s.source === 'sample' ? ` ${s.seam ? `${s.seam.correlation.toFixed(3)} / ${s.seam.jumpRatio.toFixed(1)}×` : '—'} |` : ''}`;
    const synthRows = result.stats.filter((s) => s.source === 'synth').map(row);
    const samples = result.stats.filter((s) => s.source === 'sample');
    // Loudness per group for the samples: the mean RMS of what plays in that group (music: whole loop bodies).
    const groups = [...new Set(samples.map((s) => s.group))].map((g) => {
      const of = samples.filter((s) => s.group === g);
      return `| ${g} | ${of.length} | ${(10 * Math.log10(of.reduce((a, s) => a + 10 ** (s.rmsDb / 10), 0) / of.length)).toFixed(1)} | ${Math.max(...of.map((s) => s.peakDb)).toFixed(1)} |`;
    });
    writeFileSync(join(ROOT, 'docs/testing/evidence/audio-levels.md'), `# Audio levels (prototype synthesis and recorded samples)\n\nRendered offline in Chromium through the game's own mix chain (group level, master, limiter) by \`npm run qa:capture\`. Masterplan §11 reference: peaks below -1 dBFS; nothing silent. WAV files of the synthesised sounds for a listening review are written to \`artifacts/audio-review/\` (not tracked); the recorded samples' own files are in \`audio/pixellab/clean/\`, their spectrograms in \`audio/review/\`.\n\n## Recorded samples (PixelLab batch M5-AUDIO-01, candidate)\n\nDecoded by the browser the way the game decodes them; effects at their cue's sample gain, loops and music takes over their whole loop body. Seam: correlation of the 50 ms before the loop end with the 50 ms before the loop start (1 = identical), and the jump at the seam against a typical sample step.\n\n| Group | Samples | Mean RMS dBFS | Loudest peak dBFS |\n|---|---|---|---|\n${groups.join('\n')}\n\n| Sample | Seconds | Peak dBFS | RMS dBFS | Seam |\n|---|---|---|---|---|\n${samples.map(row).join('\n')}\n\n## Prototype synthesis (the fallback for every cue, loop and theme)\n\n| Cue | Seconds | Peak dBFS | RMS dBFS |\n|---|---|---|---|\n${synthRows.join('\n')}\n`);
    const loud = result.stats.filter((s) => s.peakDb > -1);
    const silent = result.stats.filter((s) => s.rmsDb < -60);
    const seams = samples.filter((s) => s.seam && (s.seam.correlation < 0.8 || s.seam.jumpRatio >= 8));
    check(loud.length === 0, `cues peaking above -1 dBFS: ${loud.map((s) => `${s.id} ${s.peakDb.toFixed(1)}`).join(', ')}`);
    check(silent.length === 0, `silent cues: ${silent.map((s) => s.id).join(', ')}`);
    check(samples.length > 30, `only ${samples.length} recorded samples were rendered`);
    check(seams.length === 0, `loop seams that may click after decoding: ${seams.map((s) => `${s.id} r=${s.seam!.correlation.toFixed(3)} jump ${s.seam!.jumpRatio.toFixed(1)}`).join(', ')}`);
    check(!(await page.evaluate(() => (window as unknown as { beltbornAudioRunning: () => boolean }).beltbornAudioRunning())), 'audio must not start before a gesture');
    await player.tapWorld(-40, 120);
    await page.waitForTimeout(300);
    const running = await page.evaluate(() => (window as unknown as { beltbornAudioRunning: () => boolean }).beltbornAudioRunning());
    check(running, 'audio should start on the first touch');
    // The region's recorded theme loads after the touch and takes over from silence (or from the sequencer, if slow).
    let music: string | null = null;
    for (let i = 0; i < 40 && !(music ?? '').startsWith('sample:'); i++) {
      await page.waitForTimeout(250);
      music = await page.evaluate(() => (window as unknown as { beltbornAudioMusic: () => string | null }).beltbornAudioMusic());
    }
    check((music ?? '').startsWith('sample:music.anchor-of-home:'), `the Anchor's recorded theme should be playing after the first touch (got ${music})`);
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
    log.push(`audio: ${result.stats.length} cues, loops, music layers and recorded samples rendered (${samples.length} samples, every loop seam continuous); loudest peak ${worst.toFixed(1)} dBFS, none silent; audio stayed off until the first touch, then started; music after the touch: ${music}`);
    check(errors.length === 0, `audio console errors: ${errors.join(' | ')}`);
    await fresh.close();
  }

  // ---------- The campaign by touch: the five-minute loop, chapter 1, chapter 2 ----------
  // The prepared-save scenarios below do not depend on it, each has its own browser context, and the campaign is
  // mostly long flights: run the two side by side. Performance and the art review run alone afterwards.
  const campaign = (async (): Promise<void> => {
    const { page, player, errors } = await open(context, '?e2e=1');
    const tutorial = (): Promise<string | undefined> => page.evaluate(() => document.body.dataset['tutorial']);
    const canvas = await page.locator('#game canvas').evaluate((c: HTMLCanvasElement) => ({ w: c.width, h: c.height, cssH: c.getBoundingClientRect().height, dpr: devicePixelRatio }));
    check(canvas.h === 270 && Number.isInteger((canvas.cssH * canvas.dpr) / canvas.h), 'canvas is not on an integer device-pixel grid');

    let s = await player.state();
    check(s.credits === 900 && (await tutorial()) === 'move', 'new game should start at 900 Cr on the "move" step');
    // The onboarding is PIP's coaching: one line, a drag hint where the stick goes, the plain strip hidden behind it.
    await coachOn(page, 'move', 'stick:left');
    await portraitShown(page, '#coach', 'portrait.ship-ai.pip.neutral', 96);
    check(((await page.locator('#coach .coach-line').textContent()) ?? '') === 'Drag on the left side of the screen to fly.', 'PIP should say which side to drag on');
    check(await page.locator('#objective').isHidden(), 'while PIP coaches, the plain objective strip stays out of the way');
    await page.locator('#coach-why').tap();
    check(((await page.locator('#coach .coach-detail').textContent()) ?? '').includes('BRAKE'), '"Why?" should open the detail');
    await page.locator('#coach-why').tap();
    await player.shot('01-start.png');

    const rock = s.asteroids[0]!;
    await player.tapWorld(rock.x, rock.y);
    s = await player.state();
    check(s.target === rock.id, 'tapping the first asteroid did not select it');
    check(await page.locator('#btn-action').isDisabled(), 'MINE should be disabled out of range');
    await player.shot('02-selected-out-of-range.png');

    await player.flyTo(rock.x, rock.y, rock.radius + 45);
    check((await tutorial()) === 'mine', `expected tutorial "mine", got ${await tutorial()}`);
    await coachOn(page, 'mine', 'element:#btn-action');
    await page.locator('#btn-action').tap();
    await coachOn(page, 'mine', 'element:#cargo');
    await page.waitForFunction(() => Number(document.body.dataset['cargo']) >= 6, undefined, { timeout: 10_000 });
    await player.shot('03-mining.png');
    await page.waitForFunction(() => Number(document.body.dataset['cargo']) >= 14, undefined, { timeout: 15_000 });
    s = await player.state();
    const mined = Object.values(s.cargo).reduce((a, b) => a + b, 0);
    check(mined + s.asteroids[0]!.remaining === rock.remaining, 'ore was not conserved between rock and hold');
    check((await tutorial()) === 'dock', `expected tutorial "dock", got ${await tutorial()}`);

    // Dock Nine: tap it, fly in, DOCK.
    await coachOn(page, 'dock', 'world:station.anchor.dock-nine');
    await player.tapWorld(0, -40);
    s = await player.state();
    check(s.target === 'station.anchor.dock-nine', 'tapping Dock Nine did not select it');
    await player.flyTo(0, -40, 100);
    await coachOn(page, 'dock', 'element:#btn-action');
    await page.locator('#btn-action').tap();
    await page.waitForSelector('#btn-sell-all');
    // Inside the station the card moves to a column beside the sheet and frames Sell all.
    await coachOn(page, 'sell', 'element:#btn-sell-all');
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

    await coachOn(page, 'fit', 'element:#tab-workshop');
    await page.locator('#tab-workshop').tap();
    await coachOn(page, 'fit', 'element:button[data-module="module.utility.cargo-rack"][data-slot="utility-1"]:not([disabled])');
    check(await page.locator('#coach-lit').isVisible(), 'the free slot the rack snaps onto should be lit');
    await player.shot('05-workshop.png');
    await page.locator('button[data-module="module.utility.cargo-rack"][data-slot="utility-1"]').tap();
    await page.waitForFunction(() => document.body.dataset['tutorial'] === 'talk');
    s = await player.state();
    check(s.credits === 900 + quoted - 450, 'cargo rack should cost exactly 450 Cr');
    check(Object.values(s.modules).filter((m) => m === 'module.utility.cargo-rack').length === 1, 'exactly one cargo rack should be owned');
    check(((await page.locator('#ship-stats').textContent()) ?? '').includes('Cargo 70'), 'workshop should show cargo 70 after fitting the rack');
    await player.shot('06-rack-fitted.png');

    await coachOn(page, 'talk', 'element:#btn-undock');
    await page.locator('#btn-undock').tap();
    await page.waitForSelector('#panel', { state: 'hidden' });
    await page.waitForTimeout(300);
    check(((await page.locator('#cargo').textContent()) ?? '').includes('/70'), 'HUD should show a 70-unit hold');
    await player.shot('07-undocked-with-rack.png');

    // Brrk: tap, fly, TALK, answer.
    await coachOn(page, 'talk', 'world:contact.brrk-of-seven');
    await player.flyTo(-120, 110, 30);
    await player.tapWorld(-230, 150);
    s = await player.state();
    check(s.target === 'contact.brrk-of-seven', 'tapping Brrk did not select the contact');
    await player.flyTo(-230, 150, 70);
    await coachOn(page, 'talk', 'element:#btn-action');
    await page.locator('#btn-action').tap();
    await page.waitForSelector('button[data-choice="help-free"]');
    check(await page.locator('#coach').isHidden(), 'PIP stays quiet during a conversation');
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
    // Onboarding over: the first just-in-time lesson is the call waiting, and the HUD strip follows the job again.
    await coachOn(page, 'lesson.comms', 'element:#btn-comms');
    check(await page.locator('#coach-ok').isVisible() && (await page.locator('#objective').isVisible()), 'a lesson can be put away, and the objective strip is back');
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
    // The refinery needs sixteen ferrite ore for its twelve plates; leftover silicate in the hold does not count.
    const ferriteIn = (): Promise<number> => player.state().then((x) => x.cargo['resource.ferrite-ore'] ?? 0);
    const enoughOrStopped = (): Promise<unknown> =>
      page.waitForFunction(() => {
        const st = (window as unknown as { beltbornState: () => { cargo: Record<string, number>; mining: { active: boolean } } }).beltbornState();
        return (st.cargo['resource.ferrite-ore'] ?? 0) >= 16 || !st.mining.active;
      }, undefined, { timeout: 40_000 });
    await enoughOrStopped();
    if (((await player.state()) as unknown as { mining: { active: boolean } }).mining.active) await page.locator('#btn-action').tap(); // STOP
    for (let tries = 0; tries < 4 && (await ferriteIn()) < 16; tries++) {
      const here = await player.state();
      const next = here.asteroids.filter((a) => a.remaining > 0 && (a as unknown as { resource: string }).resource === 'resource.ferrite-ore').sort((a, b) => Math.hypot(a.x - here.ship.x, a.y - here.ship.y) - Math.hypot(b.x - here.ship.x, b.y - here.ship.y))[0]!;
      await player.flyTo(next.x, next.y, next.radius + 45);
      await player.tapWorld(next.x, next.y);
      await page.locator('#btn-action').tap();
      await enoughOrStopped();
      if (((await player.state()) as unknown as { mining: { active: boolean } }).mining.active) await page.locator('#btn-action').tap(); // STOP
    }
    check((await ferriteIn()) >= 16, `the hold should carry 16 ferrite ore for the refinery (has ${await ferriteIn()})`);
    await player.flyTo(250, -120, 30);
    await player.tapWorld(330, -215); // the visible lower part of the big rock
    s = await player.state();
    check(s.target === 'site.anchor.first-claim', 'tapping the big rock did not select the claim site');
    await player.flyTo(330, -250, 105);
    // The first claim is a just-in-time lesson: CLAIM framed, then MANAGE once the rock is yours.
    await coachOn(page, 'lesson.claim', 'element:#btn-action');
    await player.shot('10-unclaimed-rock.png');
    check(((await page.locator('#btn-action').textContent()) ?? '') === 'CLAIM', 'context action should be CLAIM');
    await page.locator('#btn-action').tap();
    await page.waitForFunction(() => (document.getElementById('btn-action')?.textContent ?? '') === 'MANAGE');
    await coachOn(page, 'lesson.manage', 'element:#btn-action');
    await page.locator('#btn-action').tap();
    await page.waitForSelector('#colony-bottleneck');
    await coachOn(page, 'lesson.build', 'element:button[data-build="building.power.solar-array"]:not([disabled])');
    const learned = ((await player.state()) as unknown as { tutorial: { lessons: string[] } }).tutorial.lessons;
    check(learned.includes('lesson.claim') && learned.includes('lesson.manage'), `claiming and pressing MANAGE should be learned (${learned.join(', ')})`);
    check(((await page.locator('#colony-bottleneck').textContent()) ?? '').includes('starter kit'), 'colony should point at the starter kit first');
    const creditsBeforeBuild = (await player.state()).credits;
    await page.locator('button[data-build="building.industry.refinery"]').tap();
    await page.locator('button[data-build="building.power.solar-array"]').tap();
    await page.locator('button[data-build="building.storage.depot"]').tap();
    await page.waitForFunction(() => (window as unknown as { beltbornState: () => { colonies: { buildings: unknown[] }[] } }).beltbornState().colonies[0]!.buildings.length === 3);
    check((await player.state()).credits === creditsBeforeBuild - 300 - 250, 'starter refinery should be free, the solar array exactly 300 Cr and the depot 250 Cr');
    await page.locator('#btn-unload-all').tap();
    await page.waitForFunction(() => Number(document.body.dataset['cargo']) === 0);
    await page.locator('button[data-recipe="recipe.ferrite-plates"]').tap();
    await page.waitForTimeout(1500);
    await player.shot('11-colony-working.png');
    await page.waitForFunction(() => ((window as unknown as { beltbornState: () => { colonies: { storage: Record<string, number> }[] } }).beltbornState().colonies[0]!.storage['resource.ferrite-plates'] ?? 0) >= 3, undefined, { timeout: 25_000 });
    const withPlates = (await player.state()) as Probe & { colonies: { storage: Record<string, number>; buildings: unknown[] }[] };
    check((withPlates.colonies[0]!.storage['resource.ferrite-plates'] ?? 0) >= 3, 'the first batch should have produced 3 plates');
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
    check(JSON.stringify((after as unknown as { colonies: { buildings: { def: string }[] }[] }).colonies[0]!.buildings.map((b) => b.def)) === JSON.stringify(['building.industry.refinery', 'building.power.solar-array', 'building.storage.depot']), 'colony buildings lost across reload');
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

    // ---------- Chapter 1.3 finished: twelve plates, Ivo's registration call, 900 Cr, 20 plates, the Cinder lane ----------
    {
      const { page: pg, player: pl } = again;
      await pg.locator('#btn-resume').tap();
      await pg.waitForSelector('#panel', { state: 'hidden' });
      // The refinery works through the unloaded ore on its own; the job asks for twelve plates made.
      try {
        await pg.waitForFunction(() => (window as unknown as { beltbornState: () => { comms: string[] } }).beltbornState().comms.includes('dialogue.ivo.registered'), undefined, { timeout: 90_000 });
      } catch (error) {
        // Say why: what the colony holds and does, and how far game time got.
        const c = (await pl.state()) as unknown as { tick: number; colonies: { storage: Record<string, number>; buildings: { def: string; recipe: string | null; progress: number }[] }[]; missions: { active: Record<string, { stage: number; counts: Record<string, number> }> } };
        throw new Error(`Ivo's call never came: tick ${c.tick}, storage ${JSON.stringify(c.colonies[0]?.storage)}, buildings ${JSON.stringify(c.colonies[0]?.buildings)}, missions ${JSON.stringify(c.missions.active)}`, { cause: error });
      }
      check((await objectiveOf(pg)) === "Hollow-17: Answer Ivo's call (COMMS)", `twelve plates should leave Ivo's call, got "${await objectiveOf(pg)}"`);
      const hollowDone = await watchMission(pg, 'mission.ch1.hollow-17');
      await answerComms(pg, ['thanks'], '51-ivo-registered.png');
      const hollow = await hollowDone(5000);
      const plates = (c: Campaign): number => c.colonies[0]!.storage['resource.ferrite-plates'] ?? 0;
      check(hollow.after.credits === hollow.before.credits + 900, `Hollow-17 should pay exactly 900 Cr (credits ${hollow.before.credits} → ${hollow.after.credits})`);
      check(plates(hollow.after) === plates(hollow.before) + 20, `Hollow-17 should deliver exactly 20 plates to storage (${plates(hollow.before)} → ${plates(hollow.after)})`);
      const reg = (await pl.state()) as Campaign;
      check(reg.flags['unlock.cinder'] === true, 'registering the claim should open the Cinder lane');
      check(reg.missions.completed.filter((m) => m === 'mission.ch1.hollow-17').length === 1 && reg.credits === hollow.after.credits, 'Hollow-17 should complete and pay once');
      check(reg.missions.pinned === 'mission.ch2.more-hands' && reg.missions.active['mission.ch2.more-hands'] !== undefined, `2.1 should start and be pinned, got ${reg.missions.pinned}`);
      check(JSON.stringify(reg.comms) === JSON.stringify(['dialogue.ivo.drone-bay']) && (await pg.locator('#btn-comms').isVisible()), `Ivo's drone-bay call should be waiting, got ${reg.comms.join(', ')}`);
      check((reg.colonies[0]!.grants['building.industry.drone-bay'] ?? 0) === 1, 'the Union should grant one drone bay');
      log.push(`chapter 1.3 finished: the refinery made twelve plates, Ivo's registration call answered over COMMS; exactly 900 Cr and 20 plates once, the Cinder lane open, 2.1 pinned with Ivo's drone-bay call waiting`);
      await chapterTwo(pg, pl);
    }
    check([...errors, ...again.errors].length === 0, `console errors: ${[...errors, ...again.errors].join(' | ')}`);
    await again.page.close();
  })();

  const scenarioLog: string[] = [];
  const scenarios = (async (): Promise<void> => {
    // Their log lines follow the campaign's rather than interleaving with it.
    const log = scenarioLog;
    // ---------- PIP's coaching: mirrored controls, the Hints setting, a replay, the Lessons page ----------
    {
      const fresh = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
      await fresh.addInitScript(() => localStorage.setItem('beltborn.settings.mirror-controls', '1'));
      const { page, player, errors } = await open(fresh, '?e2e=1');
      type Coached = Probe & { tutorial: { step: number; skipped: boolean; lessons: string[]; replay: number | null } };
      const coached = (): Promise<Coached> => player.state() as Promise<Coached>;
      await coachOn(page, 'move', 'stick:right');
      check(((await page.locator('#coach .coach-line').textContent()) ?? '') === 'Drag on the right side of the screen to fly.', 'mirrored: PIP should name the right side');
      await player.shot('70-coach-mirrored.png');
      // Hints off: no card, no highlight; the plain objective strip says the step.
      await page.locator('#btn-pause').tap();
      await page.locator('#btn-hints').tap();
      check((await page.evaluate(() => localStorage.getItem('beltborn.settings.hints'))) === '0', 'Hints off should be remembered on the device');
      await page.locator('#btn-resume').tap();
      await page.waitForFunction(() => document.body.dataset['coach'] === '', undefined, { timeout: 3000 }).catch(() => undefined);
      check((await page.locator('#coach').isHidden()) && (await page.locator('#coach-stick').isHidden()), 'hints off should hide the coach card and its highlight');
      check((await page.locator('#objective').isVisible()) && (await objectiveOf(page)) === 'Drag on the right side of the screen to fly.', `hints off should keep the objective strip (got "${await objectiveOf(page)}")`);
      // Back on, skip, then replay: coaching only, progress untouched.
      await page.locator('#btn-pause').tap();
      await page.locator('#btn-hints').tap();
      await page.locator('#btn-skip-tutorial').tap();
      const skippedAt = await coached();
      check(skippedAt.tutorial.skipped && skippedAt.credits === 900, 'skipping should keep the starting credits');
      await page.locator('#btn-replay-tutorial').tap();
      await page.waitForSelector('#panel', { state: 'hidden' });
      await coachOn(page, 'replay.move', 'stick:right');
      const replaying = await coached();
      check(replaying.tutorial.replay === 0 && replaying.tutorial.step === skippedAt.tutorial.step && replaying.credits === 900, 'a replay should only coach: the onboarding stays finished');
      check(((await page.locator('#coach .coach-speaker').textContent()) ?? '').includes('REPLAY'), 'the replay card should say it is a replay');
      await page.locator('#coach-end').tap();
      await page.waitForFunction(() => !(document.body.dataset['coach'] ?? '').startsWith('replay.'), undefined, { timeout: 3000 }).catch(() => undefined);
      check((await coached()).tutorial.replay === null, 'End should stop the replay');
      // After the onboarding (skipped or not) lessons come up: the uncharted wrecks here make SCAN the first.
      await coachOn(page, 'lesson.scan', 'element:#btn-scan');
      await page.locator('#coach-ok').tap();
      await page.waitForFunction(() => document.body.dataset['coach'] !== 'lesson.scan', undefined, { timeout: 3000 }).catch(() => undefined);
      check((await coached()).tutorial.lessons.includes('lesson.scan'), '"Got it" should put the lesson away for good');
      // The journal's Lessons page: the basics, and what has been learned, to read again.
      await page.locator('#btn-pause').tap();
      await page.locator('#btn-journal').tap();
      await page.locator('#btn-lessons').tap();
      await page.locator('[data-lesson="basics.move"] summary').tap();
      check(((await page.locator('[data-lesson="basics.move"]').textContent()) ?? '').includes('BRAKE'), 'a lesson should open to its "why"');
      check(await page.locator('[data-lesson="lesson.scan"]').isVisible(), 'a lesson put away should be listed to read again');
      await player.shot('71-lessons-page.png');
      check(errors.length === 0, `coaching console errors: ${errors.join(' | ')}`);
      log.push('coaching: mirrored drag hint on the right; Hints off hides the card and keeps the strip; a replay after skipping coaches without changing progress and can be ended; "Got it" puts a lesson away; the journal lists lessons to read again');
      await fresh.close();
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
      let s = (await player.state()) as Probe & { colonies: { storage: Record<string, number>; drones: { id: string; status: string; phase: string }[] }[] };
      // 10 minutes = 50 batches of 12 s, but 60 ore only feeds 15 batches: exactly 45 plates, then the refinery waits.
      check((s.colonies[0]!.storage['resource.ferrite-plates'] ?? 0) === 12 + 45 && (s.colonies[0]!.storage['resource.ferrite-ore'] ?? 0) === 0, `offline credit should turn all 60 ore into 45 plates (got ${JSON.stringify(s.colonies[0]!.storage)})`);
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
      check(s.colonies[0]!.drones.length === 2, 'two drones should be owned');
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
          const st = (window as unknown as { beltbornState: () => { colonies: { drones: { status: string }[] }[] } }).beltbornState();
          return st.colonies[0]!.drones[0]!.status === 'mining';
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
  })();
  for (const result of await Promise.allSettled([campaign, scenarios])) if (result.status === 'rejected') failures.push(String(result.reason));
  log.push(...scenarioLog);
  // A section that failed part-way leaves its page running; close everything so the frame timing below runs alone.
  for (const page of context.pages()) await page.close();
  for (const other of browser.contexts()) if (other !== context) await other.close();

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
