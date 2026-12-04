/**
 * node tools/qa/combat-clarity-capture.ts   (requires a prior `npm run build`)
 *
 * M6-COMBAT-03 evidence: prepared saves in a fight, loaded into the production build in headless Chromium at a
 * landscape phone (844x390, touch) and a PC window (1600x900). Stills of each scenario and a frame strip of a fight
 * starting go to docs/testing/evidence/m6-combat-03/<label>/, and the offline render of the combat cues to
 * <label>/audio.json. Read-only: the saves are built here through the same pure functions the game uses and put in the
 * game's IndexedDB; the page is only watched (?e2e=1 probe), never driven.
 *
 * QA_LABEL names the output folder (default "after"); QA_TICKET the evidence folder it goes in (default "m6-combat-03";
 * "m6-combat-03c" for PIP's combat barks, whose scenario "hull" and the bark stills were added for it); QA_ROOT is the project folder whose dist/ is served (default this
 * one), so the same script can capture a build of the base commit as "before". QA_PORT picks the preview port (4183).
 * Browser emulation is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { enemyRhythm } from '../../src/domain/encounters.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const LABEL = process.env['QA_LABEL'] ?? 'after';
if (!/^[a-z0-9-]+$/.test(LABEL)) throw new Error(`QA_LABEL must be lowercase letters, digits and dashes, got ${LABEL}`);
const SERVE = resolve(process.env['QA_ROOT'] ?? ROOT);
const TICKET = process.env['QA_TICKET'] ?? 'm6-combat-03';
if (!/^m\d+-[a-z0-9-]+$/.test(TICKET)) throw new Error(`QA_TICKET must be a ticket folder like m6-combat-03c, got ${TICKET}`);
const OUT = join(ROOT, 'docs/testing/evidence', TICKET, LABEL);
const PORT = Number(process.env['QA_PORT'] ?? 4183);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
const SHALE = 'sector.anchor.shale-belt';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const AC = 'module.weapon.autocannon-mk1';
const MOTION_KEY = 'beltborn.settings.reduce-motion';
/** QA_ONLY=firing,behind: only these scenarios (a quick look while fixing; evidence runs take them all). */
const ONLY = process.env['QA_ONLY']?.split(',') ?? null;

if (!existsSync(join(SERVE, 'dist/index.html'))) throw new Error(`${SERVE}/dist is missing; run \`npm run build\` there first`);
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
let cmdId = 0;

/** A pilot past onboarding in open Shale space, heading north, flying `hull` with `fit` (slot -> module); no spawns. */
function pilot(hull: string | null = null, fit: Readonly<Record<string, string>> = {}): GameState {
  const r = applyCommand(content, createNewGame(content), { type: 'SkipTutorial', id: `qa.combat-clarity.${cmdId++}` });
  if (!r.ok) throw new Error(`SkipTutorial failed: ${r.code}`);
  let s: GameState = { ...r.value.state, flags: { ...r.value.state.flags, 'deed.first-claim': true, 'unlock.cinder': true } };
  s = enterSector(content, s, SHALE, -1500, 1350, 0, []);
  s = { ...s, asteroids: [], target: null, encounter: { ...s.encounter, nextSpawnTick: null } };
  if (hull !== null) {
    const modules: Record<string, string> = {};
    const f: Record<string, string> = {};
    Object.entries(fit).forEach(([slot, m], i) => {
      modules[`module-instance.${900 + i}`] = m;
      f[slot] = `module-instance.${900 + i}`;
    });
    s = { ...s, hullId: hull, modules: { ...s.modules, ...modules }, fit: f, fitVersion: s.fitVersion + 1 };
  }
  const stats = shipStats(content, s);
  return { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
}

type Stage = 'approach' | 'charging' | 'firing' | 'repositioning';

/** A skirmisher `dx`,`dy` from the ship (north is -y), facing it. */
function raider(s: GameState, dx: number, dy: number, stage: Stage): EnemyState {
  const d = content.enemies.get(SKIRMISHER)!;
  const base: EnemyState = { id: 'enemy.instance.70', def: SKIRMISHER, x: s.ship.x + dx, y: s.ship.y + dy, heading: Math.atan2(-dx, dy), hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: stage === 'approach' ? 'approach' : 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
  const r = enemyRhythm(d, base);
  return { ...base, cycle: stage === 'firing' ? r.charge : stage === 'repositioning' ? r.charge + r.fire : 0 };
}

function fight(s: GameState, enemy: EnemyState, opts: { target?: boolean; firing?: boolean } = {}): GameState {
  return { ...s, target: opts.target === false ? null : enemy.id, combat: { ...s.combat, firing: opts.firing ?? false }, encounter: { ...s.encounter, enemy, wing: [], nextEnemy: 71 } };
}

interface Scenario {
  readonly name: string;
  readonly state: GameState;
  /** Milliseconds after load for each still. */
  readonly at: readonly number[];
  readonly reduceMotion?: boolean;
}

function scenarios(): Scenario[] {
  const k = pilot();
  const jackal = pilot('hull.ragline.jackal', { 'weapon-1': AC, 'weapon-2': AC, 'weapon-3': AC });
  const jammedBase = fight(k, raider(k, 0, -150, 'repositioning'), { firing: true });
  return [
    // A raider closing with nothing selected: it charges, fires, and the fight starts (strip).
    { name: 'start', state: fight(k, raider(k, 60, -300, 'approach'), { target: false }), at: [] },
    // Selected, ATTACK on, the raider ahead in the fixed gun's cone: lock reticle, muzzle flash, firing state.
    { name: 'firing', state: fight(k, raider(k, 45, -150, 'repositioning'), { firing: true }), at: [150, 1400] },
    // The raider behind: the fixed gun parks at the edge of its cone, dimmed, with the arc-edge tick.
    { name: 'behind', state: fight(k, raider(k, 40, 160, 'repositioning'), { firing: true }), at: [300, 900] },
    // The Jackal (turret, port and starboard mounts), the raider off the starboard quarter: two bear, the port gun parks.
    { name: 'jackal', state: fight(jackal, raider(jackal, 150, 70, 'repositioning'), { firing: true }), at: [150, 1400] },
    // Guns knocked out: icon, countdown, reason.
    { name: 'outage', state: { ...jammedBase, systems: { ...jammedBase.systems, subsystems: { engines: 0, weapons: jammedBase.tick + 5 * 30, shields: 0 } } }, at: [400, 2400] },
    // Hull at 25% as a raider starts its charge: the fight starts and PIP says the hull reading (M6-COMBAT-03c).
    { name: 'hull', state: (() => { const s = fight(k, raider(k, 60, -170, 'charging'), { target: false }); return { ...s, combat: { ...s.combat, hull: Math.floor(s.combat.hull / 4) } }; })(), at: [500, 1500] },
    // Reduce motion: no recoil, no reticle snap, static banner and edge.
    { name: 'reduce-motion', state: fight(k, raider(k, 45, -150, 'firing'), { firing: true }), at: [150, 700], reduceMotion: true },
  ];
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

/** Lay PNG stills out in a grid (scaled by `scale`) in the browser and return one PNG. */
async function strip(browser: Browser, shots: readonly Buffer[], cols: number, scale: number, labels: readonly string[]): Promise<Buffer> {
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

interface Probe {
  tick: number;
  target: string | null;
  combat: { firing: boolean };
  encounter: { enemy: { mode: string; cycle: number } | null };
}

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: SERVE, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    const views = [
      { name: 'phone', options: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } },
      { name: 'pc', options: { viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 } },
    ] as const;
    for (const view of views) {
      for (const sc of scenarios().filter((x) => ONLY === null || ONLY.includes(x.name))) {
        if (sc.reduceMotion === true && view.name === 'pc') continue;
        const context = await browser.newContext(view.options);
        if (sc.reduceMotion === true) await context.addInitScript((key) => localStorage.setItem(key, '1'), MOTION_KEY);
        const page = await openWith(context, encodeSave(sc.state, 1000, Date.now()), errors);
        const t0 = Date.now();
        if (sc.name === 'start') {
          // The fight starting: a frame every 200 ms for 4.8 s from load.
          const shots: Buffer[] = [];
          const labels: string[] = [];
          const barks: string[] = [];
          for (let i = 0; i < 24; i++) {
            const wait = t0 + i * 200 - Date.now();
            if (wait > 0) await page.waitForTimeout(wait);
            shots.push(await page.screenshot());
            const p = await page.evaluate(() => (window as unknown as { beltbornState: () => Probe }).beltbornState());
            const alert = await page.evaluate(() => !(document.getElementById('combat-alert')?.hidden ?? true));
            const bark = await page.evaluate(() => (document.getElementById('pip-bark')?.hidden ?? true ? '' : (document.getElementById('pip-bark-text')?.textContent ?? '')));
            labels.push(`${((Date.now() - t0) / 1000).toFixed(1)}s ${p.encounter.enemy?.mode ?? '-'}${alert ? ' ALERT' : ''}${p.target !== null ? ' tgt' : ''}${bark ? ' PIP' : ''}`);
            if (bark && !barks.some((b) => b.endsWith(`"${bark}"`))) barks.push(`${labels.at(-1)} "${bark}"`);
            if (i % 4 === 0) log.push(`${view.name} start ${labels.at(-1)}`);
          }
          writeFileSync(join(OUT, `${view.name}-start-strip.png`), await strip(browser, shots, 4, view.name === 'phone' ? 0.25 : 0.25, labels));
          const firstAlert = labels.findIndex((l) => l.includes('ALERT'));
          if (firstAlert >= 0) writeFileSync(join(OUT, `${view.name}-start-alert.png`), shots[firstAlert]!);
          // PIP's bark (M6-COMBAT-03c): the frame after it was first seen (each probe runs just after its screenshot), and what it said.
          const firstBark = labels.findIndex((l, i) => i > 0 && l.includes(' PIP') && labels[i - 1]!.includes(' PIP'));
          if (firstBark >= 0) writeFileSync(join(OUT, `${view.name}-start-bark.png`), shots[firstBark]!);
          log.push(...barks.map((b) => `${view.name} start bark ${b}`));
          writeFileSync(join(OUT, `${view.name}-start-last.png`), shots.at(-1)!);
        } else {
          for (const [i, at] of sc.at.entries()) {
            const wait = t0 + at - Date.now();
            if (wait > 0) await page.waitForTimeout(wait);
            writeFileSync(join(OUT, `${view.name}-${sc.name}-${i + 1}.png`), await page.screenshot());
            const p = await page.evaluate(() => (window as unknown as { beltbornState: () => Probe }).beltbornState());
            const hud = await page.evaluate(() => ({ bark: document.getElementById('pip-bark')?.hidden ?? true ? '' : `${document.getElementById('pip-bark')?.dataset['line'] ?? ''} "${document.getElementById('pip-bark-text')?.textContent ?? ''}" at ${document.getElementById('pip-bark')?.dataset['place'] ?? ''}`, outages: document.getElementById('outages')?.innerText ?? '', fire: document.querySelector<HTMLElement>('#action-cluster [data-fire]')?.dataset['fire'] ?? null, guns: JSON.stringify((window as unknown as { beltbornGuns?: () => unknown }).beltbornGuns?.() ?? null) }));
            log.push(`${view.name} ${sc.name}-${i + 1}: +${Date.now() - t0}ms tick ${p.tick} target ${p.target} firing ${p.combat.firing} outages "${hud.outages.replace(/\s+/g, ' ').trim()}" fire ${hud.fire} guns ${hud.guns} bark ${hud.bark || '-'}`);
            // Right after the first still, a burst of a firing gun (muzzle flash, recoil, reticle beat) around the ship.
            if (i === 0 && (sc.name === 'firing' || sc.name === 'jackal')) {
              const shots: Buffer[] = [];
              const b0 = Date.now();
              const when: string[] = [];
              const clip = view.name === 'phone' ? { x: 272, y: 45, width: 300, height: 260 } : { x: 600, y: 200, width: 400, height: 400 };
              for (let n = 0; n < 8; n++) {
                when.push(`+${Date.now() - b0}ms`);
                shots.push(await page.screenshot({ clip }));
              }
              writeFileSync(join(OUT, `${view.name}-${sc.name}-burst.png`), await strip(browser, shots, 4, 1, when));
            }
          }
        }
        await context.close();
      }
    }
    // The combat cues rendered offline (synthesis layers; recorded samples are measured in audio/pixellab/clean/index.json).
    const context = await browser.newContext();
    const page = await openWith(context, encodeSave(pilot(), 1000, Date.now()), errors);
    const audio = (await page.evaluate(() => (window as unknown as { beltbornAudioCheck: (wav: boolean) => Promise<{ stats: { id: string; source: string; peakDb: number; rmsDb: number }[] }> }).beltbornAudioCheck(false))) as { stats: { id: string; source: string; peakDb: number; rmsDb: number }[] };
    writeFileSync(join(OUT, 'audio.json'), `${JSON.stringify(audio.stats.filter((s) => s.id.startsWith('combat.')), null, 2)}\n`);
    await context.close();
    await browser.close();
  } finally {
    server.kill();
  }
  writeFileSync(join(OUT, 'log.txt'), `${[...log, ...errors.map((e) => `console error: ${e}`)].join('\n')}\n`);
  console.log(log.join('\n'));
  if (errors.length > 0) {
    console.error(`console errors:\n${errors.join('\n')}`);
    process.exitCode = 1;
  }
}

await main();
