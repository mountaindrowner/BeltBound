/**
 * node tools/qa/combat-clarity-capture.ts   (requires a prior `npm run build`)
 *
 * M6-COMBAT-03 evidence: prepared saves in a fight, loaded into the production build in headless Chromium at a
 * landscape phone (844x390, touch) and a PC window (1600x900). Stills of each scenario and a frame strip of a fight
 * starting go to docs/testing/evidence/<ticket>/<label>/, and the offline render of the combat cues to
 * <label>/audio.json. M6-COMBAT-03b added the FIRE button scenarios (fire-*), a strip of the button's glow, and a
 * check that the big button and its glow overlap no other visible HUD part (logged as "overlap"). Read-only: the saves are built here through the same pure functions the game uses and put in the
 * game's IndexedDB; the page is only watched (?e2e=1 probe), never driven.
 *
 * M6-COMBAT-04 (QA_TICKET=m6-combat-04 takes only its own scenarios): misses drawn passing by (frame strips round the
 * ship of a raider's fire at a Needle, and of a Jackal's own guns at a raider, each frame labelled with the shots that
 * missed and their pass), and the STRAFE button: stills, a layout check of the action cluster, and a strip of one
 * kick (the scenario taps STRAFE on the phone and presses Shift on the PC: these few scenarios drive the page).
 *
 * QA_LABEL names the output folder (default "after"); QA_TICKET the evidence folder it goes in (default "m6-combat-03";
 * "m6-combat-03c" for PIP's combat barks, whose scenario "hull" and the bark stills were added for it); QA_ROOT is the project folder whose dist/ is served (default this
 * one), so the same script can capture a build of the base commit as "before". QA_PORT picks the preview port (4183).
 * QA_VIEWS=phone,pc,laptop picks the windows (laptop is 1280x720; default phone,pc); QA_AUDIO=0 skips the audio render.
 * M6-SHIELD-01 added the shield-* scenarios (QA_TICKET=m6-shield-01 QA_ONLY=shield-*): shields at rest, impacts on
 * yours and a hostile's, low-shield flicker, collapse, recharge, a boss's shield wall, plating glances, Reduce motion and
 * Screen effects off, each as a full still and a zoomed frame strip round the ship or the hostile (`<view>-<name>-strip.png`).
 * QA_ONLY entries ending in `*` match by prefix; QA_DPR=4 captures the phone at four device pixels per CSS pixel.
 * M6-COMBAT-05 (QA_TICKET=m6-combat-05) adds the wide-arc and cannon-blast scenarios: a fixed gun swung round to
 * starboard and parked where the hull blocks it, the Jackal's turret firing back over its hull, a railgun's blast and
 * kick, and the mining emitter's head swivelling (and parked) toward a rock; each with a burst strip.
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
if (!/^[a-z0-9-]+$/.test(TICKET)) throw new Error(`QA_TICKET must be lowercase letters, digits and dashes, got ${TICKET}`);
const OUT = join(ROOT, 'docs/testing/evidence', TICKET, LABEL);
const VIEWS = process.env['QA_VIEWS']?.split(',') ?? ['phone', 'pc'];
const AUDIO = process.env['QA_AUDIO'] !== '0';
const PORT = Number(process.env['QA_PORT'] ?? 4183);
/** QA_DPR overrides the phone's device pixel ratio (e.g. 4 for close-up strips of pixel work). */
const DPR = process.env['QA_DPR'] === undefined ? null : Number(process.env['QA_DPR']);
if (DPR !== null && !(DPR >= 1 && DPR <= 6)) throw new Error(`QA_DPR must be 1..6, got ${process.env['QA_DPR']}`);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
const SHALE = 'sector.anchor.shale-belt';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const AC = 'module.weapon.autocannon-mk1';
const SHARDLING = 'enemy.fauna.shardling';
const RAIL = 'module.weapon.railgun-mk1';
const ION = 'module.weapon.ion-cannon-mk1';
const MOTION_KEY = 'beltborn.settings.reduce-motion';
const SCREEN_FX_KEY = 'beltborn.settings.screen-effects';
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

/** A skirmisher (or `def`) `dx`,`dy` from the ship (north is -y), facing it. */
function raider(s: GameState, dx: number, dy: number, stage: Stage, def = SKIRMISHER, patch: Partial<EnemyState> = {}): EnemyState {
  const d = content.enemies.get(def)!;
  const base: EnemyState = { id: 'enemy.instance.70', def, x: s.ship.x + dx, y: s.ship.y + dy, heading: Math.atan2(-dx, dy), hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: stage === 'approach' ? 'approach' : 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS, ...patch };
  const r = enemyRhythm(d, base);
  return { ...base, cycle: stage === 'firing' ? r.charge : stage === 'repositioning' ? r.charge + r.fire : 0 };
}

function fight(s: GameState, enemy: EnemyState, opts: { target?: boolean; firing?: boolean } = {}): GameState {
  return { ...s, target: opts.target === false ? null : enemy.id, combat: { ...s.combat, firing: opts.firing ?? false }, encounter: { ...s.encounter, enemy, wing: [], nextEnemy: 71 } };
}

/** PIP's raider lesson already learned, so its card and pointer stay off the FIRE button (M6-COMBAT-03b stills). */
function learned(s: GameState): GameState {
  return { ...s, tutorial: { ...s.tutorial, lessons: [...s.tutorial.lessons, 'lesson.raider'] } };
}

/** The pilot (new-game Kestrel, its mining laser fitted) mining a rock `dx`,`dy` from the ship (M6-COMBAT-05). */
function miner(dx: number, dy: number): GameState {
  const r = applyCommand(content, createNewGame(content), { type: 'SkipTutorial', id: `qa.combat-clarity.${cmdId++}` });
  if (!r.ok) throw new Error(`SkipTutorial failed: ${r.code}`);
  let s: GameState = { ...r.value.state, flags: { ...r.value.state.flags, 'deed.first-claim': true, 'unlock.cinder': true } };
  s = enterSector(content, s, SHALE, -1500, 1350, 0, []);
  const rock = s.asteroids.find((a) => a.kind === 'medium' && a.loose === undefined) ?? s.asteroids[0]!;
  const moved = { ...rock, x: s.ship.x + dx, y: s.ship.y + dy };
  return { ...s, asteroids: [moved], target: moved.id, mining: { active: true, accumulator: 0 }, encounter: { ...s.encounter, nextSpawnTick: null } };
}

interface Scenario {
  readonly name: string;
  readonly state: GameState;
  /** Milliseconds after load for each still. */
  readonly at: readonly number[];
  readonly reduceMotion?: boolean;
  /** Screen effects off (M6-UI-CRT-01 setting; the shields' minimal version). */
  readonly screenFxOff?: boolean;
  /**
   * M6-SHIELD-01: a frame strip cropped round the player's ship or the lead hostile, `box` world pixels square, from
   * `from` ms after load, `frames` frames as fast as the browser gives them (each labelled with its time).
   */
  readonly strip?: { readonly who: 'ship' | 'enemy'; readonly from: number; readonly frames: number; readonly box: number };
  /** M6-COMBAT-04: a frame strip round the ship (`frames` every `every` ms from load), STRAFE pressed at `strafeAt` ms. */
  readonly missStrip?: { readonly frames: number; readonly every: number; readonly strafeAt?: number };
}

/** M6-COMBAT-04 scenarios: misses drawn passing by, and STRAFE. */
function missScenarios(): Scenario[] {
  const needle = pilot('hull.vela.needle', { 'weapon-1': AC, 'weapon-2': AC });
  const jackal = pilot('hull.ragline.jackal', { 'weapon-1': AC, 'weapon-2': AC, 'weapon-3': AC });
  // The raider's whole fire window from load: it shoots at the Needle once a beat; about one in four misses.
  const incoming = learned(fight(needle, raider(needle, 30, -150, 'firing'), { target: false }));
  return [
    { name: 'miss-incoming', state: incoming, at: [], missStrip: { frames: 30, every: 90 } },
    { name: 'miss-incoming-pass', state: learned(fight(needle, raider(needle, -120, -90, 'firing'), { target: false })), at: [], missStrip: { frames: 30, every: 90 } },
    // Your own guns at a raider crossing ahead: misses fly on past it.
    { name: 'miss-own', state: learned(fight(jackal, raider(jackal, 40, -170, 'repositioning'), { firing: true })), at: [], missStrip: { frames: 30, every: 90 } },
    // STRAFE: shown on the Needle in a fight (stills and a cluster layout check), and one kick (strip).
    { name: 'strafe-button', state: learned(fight(needle, raider(needle, 45, -150, 'repositioning'))), at: [300, 1500] },
    { name: 'strafe-kick', state: learned(fight(needle, raider(needle, 45, -150, 'charging'))), at: [], missStrip: { frames: 16, every: 100, strafeAt: 300 } },
    { name: 'miss-reduce-motion', state: incoming, at: [], missStrip: { frames: 20, every: 100 }, reduceMotion: true },
  ];
}

function scenarios(): Scenario[] {
  if (TICKET === 'm6-combat-04') return missScenarios();
  const k = pilot();
  const jackal = pilot('hull.ragline.jackal', { 'weapon-1': AC, 'weapon-2': AC, 'weapon-3': AC });
  const jammedBase = fight(k, raider(k, 0, -150, 'repositioning'), { firing: true });
  const boarder = pilot('hull.union.kestrel', { 'mining-1': 'module.mining.laser-mk1', 'weapon-1': AC, 'utility-1': 'module.utility.boarding-pod' });
  return [
    // A raider closing with nothing selected: it charges, fires, and the fight starts (strip).
    { name: 'start', state: fight(k, raider(k, 60, -300, 'approach'), { target: false }), at: [] },
    // Selected, FIRE on, the raider ahead in the fixed gun's cone: lock reticle, muzzle flash, firing state.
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
    // M6-COMBAT-03b, the FIRE button. A raider selected ahead, guns not on: the big red glowing FIRE (with a glow strip).
    { name: 'fire-ready', state: fight(k, raider(k, 45, -150, 'repositioning')), at: [300, 1600] },
    // The same once PIP's raider lesson is learned (no lesson card or pointer round the button): the glow on its own.
    { name: 'fire-glow', state: learned(fight(k, raider(k, 45, -150, 'repositioning'))), at: [300] },
    // Out of range, not firing: still FIRE and glowing (arming is the useful tap).
    { name: 'fire-far', state: learned(fight(k, raider(k, 60, -420, 'approach'))), at: [300] },
    // Firing on it: FIRING, lit and steady, with the dashed ring (and the badge with how many guns bear on the Jackal).
    { name: 'fire-firing', state: learned(fight(k, raider(k, 45, -150, 'repositioning'), { firing: true })), at: [300, 1600] },
    { name: 'fire-jackal', state: learned(fight(jackal, raider(jackal, 150, 70, 'repositioning'), { firing: true })), at: [300] },
    // Blocked: firing with the raider behind (NO ARC), and knocked out before pressing FIRE: dimmed and dashed.
    { name: 'fire-no-arc', state: learned(fight(k, raider(k, 40, 160, 'repositioning'), { firing: true })), at: [300] },
    { name: 'fire-offline', state: learned({ ...fight(k, raider(k, 45, -150, 'repositioning')), systems: { ...k.systems, subsystems: { engines: 0, weapons: k.tick + 6 * 30, shields: 0 } } }), at: [400] },
    // A boarding pod: BOARD beside the big button, the widest cluster.
    { name: 'fire-board', state: learned(fight(boarder, raider(boarder, 45, -150, 'repositioning'))), at: [300] },
    // A calm creature: FIRE, plain (no glow); SCAN may come first while it is new to the catalogue.
    { name: 'fire-calm', state: learned(fight(k, raider(k, 40, -170, 'repositioning', SHARDLING, { mode: 'idle' }))), at: [300] },
    // Reduce motion: the glow is steady.
    { name: 'fire-reduce-motion', state: learned(fight(k, raider(k, 45, -150, 'repositioning'))), at: [300], reduceMotion: true },
    ...shieldScenarios(k),
    ...(TICKET === 'm6-combat-05' ? combat05() : []),
  ];
}

/** M6-COMBAT-05: wide hull-cast arcs and the cannon blast. */
function combat05(): Scenario[] {
  const k = pilot();
  const jackal = pilot('hull.ragline.jackal', { 'weapon-1': AC, 'weapon-2': AC, 'weapon-3': AC });
  const rail = pilot('hull.union.kestrel', { 'mining-1': 'module.mining.laser-mk1', 'weapon-1': RAIL });
  const ion = pilot('hull.union.kestrel', { 'mining-1': 'module.mining.laser-mk1', 'weapon-1': ION });
  return [
    // The Kestrel's fixed gun swung round to starboard (a raider 70° off the nose): before, out of its 40° cone.
    { name: 'wide-starboard', state: learned(fight(k, raider(k, 140, -50, 'repositioning'), { firing: true })), at: [300, 1400] },
    // A raider off the port bow, across the hull from the gun: it parks at its limit with the tick.
    { name: 'wide-port', state: learned(fight(k, raider(k, -140, -40, 'repositioning'), { firing: true })), at: [300, 1400] },
    // The Jackal with a raider astern: its turret fires back over the hull between its engines; the side guns too.
    { name: 'jackal-astern', state: learned(fight(jackal, raider(jackal, 10, 160, 'repositioning'), { firing: true })), at: [300, 1400] },
    // A railgun slug: the heavy blast, the hull shove and the view's one-pixel kick.
    { name: 'rail', state: learned(fight(rail, raider(rail, 30, -170, 'repositioning'), { firing: true })), at: [150, 2100] },
    // An ion cannon's heavy round.
    { name: 'ion', state: learned(fight(ion, raider(ion, 30, -170, 'repositioning'), { firing: true })), at: [150, 900] },
    // Reduce motion with a railgun: a small flash only, nothing shoved or kicked.
    { name: 'rail-reduce-motion', state: learned(fight(rail, raider(rail, 30, -170, 'repositioning'), { firing: true })), at: [150, 2100], reduceMotion: true },
    // Mining a rock off the starboard beam: the emitter's head turns to it; astern, it parks and the beam leaves the hull's edge.
    { name: 'mining-side', state: miner(50, -6), at: [300, 1200] },
    { name: 'mining-astern', state: miner(-12, 52), at: [300, 1200] },
  ];
}

/** The ship's shield at `share` of its maximum, its last hit `ago` ticks back (recharge waits 5 s after a hit). */
function shielded(s: GameState, share: number, ago = 0): GameState {
  const max = shipStats(content, s).shieldMax * 1000;
  // Far enough into the game that the last hit can be `ago` ticks back.
  const tick = Math.max(s.tick, ago);
  return { ...s, tick, combat: { ...s.combat, shield: Math.floor(max * share), lastHitTick: tick - ago } };
}

/** M6-SHIELD-01 scenarios: learned (no lesson card), a skirmisher (Ragline net shield, armour 10%) or a Crownbreaker (shield wall). */
function shieldScenarios(k: GameState): Scenario[] {
  const sk = content.enemies.get(SKIRMISHER)!;
  const crown = content.enemies.get('enemy.red-wake.crownbreaker')!;
  const strip = (who: 'ship' | 'enemy', from: number, frames = 16, box = 84) => ({ who, from, frames, box });
  // Facing east, so a hostile ahead sits right of the ship, clear of the sector name and objective at the top.
  const e: GameState = { ...k, ship: { ...k.ship, heading: Math.PI / 2 } };
  return [
    // At rest in a fight: the raider closing, nobody hit yet. Both bubbles quiet (crescent and glint).
    { name: 'shield-rest', state: learned(fight(e, raider(e, 120, -30, 'approach'))), at: [], strip: strip('ship', 400, 12, 150) },
    // A raider firing at you: impact patches and ripples on your bubble, from its side.
    { name: 'shield-ours-hit', state: learned(fight(e, raider(e, 130, -40, 'firing'))), at: [], strip: strip('ship', 150, 20) },
    // You firing at a raider that holds its fire: impacts on its bubble (coral diamond net).
    { name: 'shield-theirs-hit', state: learned(fight(e, raider(e, 140, 20, 'repositioning'), { firing: true })), at: [], strip: strip('enemy', 150, 20) },
    // Your shield at 15% with the raider charging: segments, the weakest blinking.
    { name: 'shield-low', state: shielded(learned(fight(e, raider(e, 170, -40, 'charging'))), 0.15), at: [], strip: strip('ship', 200, 12) },
    // Your shield at 4% under fire: it shatters.
    { name: 'shield-collapse', state: shielded(learned(fight(e, raider(e, 130, -40, 'firing'))), 0.04), at: [], strip: strip('ship', 100, 20) },
    // A raider's shield at 3% while you fire: it shatters, then plating glances.
    { name: 'shield-theirs-collapse', state: learned(fight(e, raider(e, 140, 20, 'repositioning', SKIRMISHER, { shield: Math.floor(sk.shield * 1000 * 0.03) }), { firing: true })), at: [], strip: strip('enemy', 100, 20) },
    // Plating: a raider with no shield left; your hits glance off its armour (no bubble).
    { name: 'shield-plating', state: learned(fight(e, raider(e, 140, 20, 'repositioning', SKIRMISHER, { shield: 0 }), { firing: true })), at: [], strip: strip('enemy', 150, 16) },
    // Recharge from zero: your shield at 0, last hit 4 s ago (it starts in 1 s), the raider far off: knitting.
    { name: 'shield-recharge', state: shielded(learned(fight(e, raider(e, 380, -60, 'approach'), { target: false })), 0, 4 * 30), at: [], strip: strip('ship', 800, 20) },
    // A Crownbreaker's shield wall (phase 2) while you fire on it: the wall, its impacts and the generator meter.
    { name: 'shield-wall', state: learned(fight(e, raider(e, 150, 0, 'repositioning', crown.id, { phase: 1, hull: Math.floor(crown.hull * 1000 * 0.8), shield: 0 }), { firing: true })), at: [], strip: strip('enemy', 300, 12, 200) },
    // Reduce motion and Screen effects off: impacts on your bubble.
    { name: 'shield-reduce-motion', state: learned(fight(e, raider(e, 130, -40, 'firing'))), at: [], reduceMotion: true, strip: strip('ship', 150, 16) },
    { name: 'shield-minimal', state: learned(fight(e, raider(e, 130, -40, 'firing'))), at: [], screenFxOff: true, strip: strip('ship', 150, 20) },
  ];
}

/** A full still, then a zoomed strip round the ship or the lead hostile, then a last full still (M6-SHIELD-01). */
async function shieldStrip(page: Page, browser: Browser, view: string, sc: Scenario, t0: number, log: string[]): Promise<void> {
  const st = sc.strip!;
  const wait = t0 + st.from - Date.now();
  if (wait > 0) await page.waitForTimeout(wait);
  writeFileSync(join(OUT, `${view}-${sc.name}-1.png`), await page.screenshot());
  const size = page.viewportSize()!;
  // The crop follows the ship or the hostile frame by frame (a hostile repositions while you fire).
  const clipNow = async (): Promise<{ x: number; y: number; width: number; height: number }> => {
    const p = await page.evaluate(() => (window as unknown as { beltbornState: () => { ship: { x: number; y: number }; encounter: { enemy: { x: number; y: number } | null } } }).beltbornState());
    const at = st.who === 'ship' || p.encounter.enemy === null ? p.ship : p.encounter.enemy;
    const scr = await page.evaluate(([x, y]) => (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number; scale: number } }).beltbornWorldToScreen(x!, y!), [at.x, at.y] as const);
    const half = Math.round((st.box / 2) * scr.scale);
    const x = Math.max(0, Math.min(size.width - half * 2, Math.round(scr.x - half)));
    const y = Math.max(0, Math.min(size.height - half * 2, Math.round(scr.y - half)));
    return { x, y, width: half * 2, height: half * 2 };
  };
  const shots: Buffer[] = [];
  const when: string[] = [];
  const b0 = Date.now();
  let clip = await clipNow();
  for (let n = 0; n < st.frames; n++) {
    if (st.who === 'enemy') clip = await clipNow();
    when.push(`+${Date.now() - t0}ms`);
    shots.push(await page.screenshot({ clip }));
  }
  const p1 = await page.evaluate(() => (window as unknown as { beltbornState: () => { tick: number; combat: { shield: number; hull: number }; encounter: { enemy: { shield: number; hull: number; generator: number } | null } } }).beltbornState());
  writeFileSync(join(OUT, `${view}-${sc.name}-strip.png`), await strip(browser, shots, 5, 1, when));
  writeFileSync(join(OUT, `${view}-${sc.name}-2.png`), await page.screenshot());
  // Frame cost while the strip ran (scene update ms, the shields included): median and worst.
  const timing = await page.evaluate(() => (window as unknown as { beltbornTiming: () => { update: number[] } }).beltbornTiming());
  const up = [...timing.update].sort((a, b) => a - b);
  const cost = up.length === 0 ? '-' : `update median ${up[Math.floor(up.length / 2)]!.toFixed(2)} ms, worst ${up.at(-1)!.toFixed(2)} ms over ${up.length} frames`;
  log.push(`${view} ${sc.name}: ${cost}`);
  log.push(`${view} ${sc.name}: strip ${st.frames} frames in ${Date.now() - b0} ms round the ${st.who} (${clip.width}x${clip.height} css px), then tick ${p1.tick} ship shield ${p1.combat.shield} hull ${p1.combat.hull} enemy ${p1.encounter.enemy === null ? '-' : `shield ${p1.encounter.enemy.shield} hull ${p1.encounter.enemy.hull} generator ${p1.encounter.enemy.generator}`}`);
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

/**
 * The big button's word, look, size and computed colours, and every other visible HUD part (and the coach card) that
 * its box or its glow (12 px round it) overlaps. "overlap none" is the pass.
 */
async function fireButtonReport(page: Page): Promise<string> {
  return page.evaluate(() => {
    const b = document.querySelector<HTMLElement>('#action-cluster .act.ctx:not([hidden])');
    if (b === null) return 'no big button';
    const r = b.getBoundingClientRect();
    const glow = 12;
    const css = getComputedStyle(b);
    const visible = (e: Element): boolean => {
      const s = getComputedStyle(e);
      const q = e.getBoundingClientRect();
      return !(e as HTMLElement).hidden && s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0.05 && q.width > 0 && q.height > 0;
    };
    const ids = ['status', 'center-top', 'objective', 'boss-bar', 'banners', 'sector-name', 'minimap', 'course', 'top-buttons', 'target-card', 'outages', 'toast', 'target-info', 'stick-base', 'combat-alert', 'coach'];
    const parts = [...ids.map((id) => document.getElementById(id)), ...document.querySelectorAll<HTMLElement>('#action-cluster > :not([hidden])')].filter((e): e is HTMLElement => e !== null && e !== b && visible(e));
    const hits = parts
      .filter((e) => {
        const q = e.getBoundingClientRect();
        const pad = e.parentElement?.id === 'action-cluster' ? 0 : glow;
        return q.left < r.right + pad && q.right > r.left - pad && q.top < r.bottom + pad && q.bottom > r.top - pad;
      })
      .map((e) => e.id || e.className);
    const edge = r.right > innerWidth || r.bottom > innerHeight || r.left < 0 || r.top < 0;
    return `button "${b.innerText.replace(/\s+/g, ' ').trim()}" look ${b.dataset['look'] ?? '-'} fire ${b.dataset['fire'] ?? '-'} ${Math.round(r.width)}x${Math.round(r.height)} at ${Math.round(r.left)},${Math.round(r.top)} bg ${css.backgroundColor} color ${css.color} anim ${css.animationName} overlap ${hits.length === 0 ? 'none' : hits.join(',')}${edge ? ' OFF-SCREEN' : ''}`;
  });
}

/** The action cluster's visible buttons (M6-COMBAT-04: STRAFE among them): each one's box, and any pair that overlap or leave the screen. */
async function clusterReport(page: Page): Promise<string> {
  return page.evaluate(() => {
    const parts = [...document.querySelectorAll<HTMLElement>('#action-cluster > :not([hidden])')];
    const boxes = parts.map((e) => ({ id: e.id, r: e.getBoundingClientRect(), label: e.dataset['label'] ?? e.innerText.replace(/\s+/g, ' ').trim() }));
    const clash: string[] = [];
    for (const [i, a] of boxes.entries()) {
      for (const b of boxes.slice(i + 1)) if (a.r.left < b.r.right && a.r.right > b.r.left && a.r.top < b.r.bottom && a.r.bottom > b.r.top) clash.push(`${a.id}/${b.id}`);
      if (a.r.left < 0 || a.r.right > innerWidth || a.r.top < 0 || a.r.bottom > innerHeight) clash.push(`${a.id} off-screen`);
    }
    const others = ['target-card', 'outages', 'toast', 'stick-base', 'coach', 'pip-bark', 'minimap'].map((id) => document.getElementById(id)).filter((e): e is HTMLElement => e !== null && !e.hidden && e.getBoundingClientRect().width > 0);
    for (const a of boxes) for (const o of others) { const q = o.getBoundingClientRect(); if (a.r.left < q.right && a.r.right > q.left && a.r.top < q.bottom && a.r.bottom > q.top) clash.push(`${a.id}/${o.id}`); }
    return `cluster ${boxes.map((b) => `${b.id}"${b.label}" ${Math.round(b.r.width)}x${Math.round(b.r.height)}@${Math.round(b.r.left)},${Math.round(b.r.top)}`).join(' ')} overlap ${clash.length === 0 ? 'none' : clash.join(',')}`;
  });
}

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: SERVE, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    const views = [
      { name: 'phone', options: { viewport: { width: 844, height: 390 }, deviceScaleFactor: DPR ?? 2, hasTouch: true, isMobile: true } },
      { name: 'pc', options: { viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 } },
      { name: 'laptop', options: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 } },
    ].filter((v) => VIEWS.includes(v.name));
    for (const view of views) {
      for (const sc of scenarios().filter((x) => ONLY === null || ONLY.some((o) => (o.endsWith('*') ? x.name.startsWith(o.slice(0, -1)) : o === x.name)))) {
        if (sc.reduceMotion === true && view.name !== 'phone') continue;
        const context = await browser.newContext(view.options);
        if (sc.reduceMotion === true) await context.addInitScript((key) => localStorage.setItem(key, '1'), MOTION_KEY);
        if (sc.screenFxOff === true) await context.addInitScript((key) => localStorage.setItem(key, '0'), SCREEN_FX_KEY);
        const page = await openWith(context, encodeSave(sc.state, 1000, Date.now()), errors);
        const t0 = Date.now();
        if (sc.missStrip !== undefined) {
          // M6-COMBAT-04: frames round the ship, each labelled with the time and the misses the game reported since the last.
          // Centred on the ship as first drawn (the camera leads it), close enough to see a bolt go by.
          await page.waitForTimeout(50);
          const at = await page.evaluate(() => { const w = window as unknown as { beltbornState: () => { ship: { x: number; y: number } }; beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number } }; const sh = w.beltbornState().ship; return w.beltbornWorldToScreen(sh.x, sh.y); });
          const size = view.name === 'phone' ? { width: 240, height: 190 } : { width: 360, height: 280 };
          const vp = page.viewportSize()!;
          const clip = { x: Math.max(0, Math.min(vp.width - size.width, Math.round(at.x - size.width / 2))), y: Math.max(0, Math.min(vp.height - size.height, Math.round(at.y - size.height / 2 - 20))), ...size };
          const shots: Buffer[] = [];
          const labels: string[] = [];
          let pressed = false;
          for (let i = 0; i < sc.missStrip.frames; i++) {
            const wait = t0 + i * sc.missStrip.every - Date.now();
            if (wait > 0) await page.waitForTimeout(wait);
            if (sc.missStrip.strafeAt !== undefined && !pressed && Date.now() - t0 >= sc.missStrip.strafeAt) {
              pressed = true;
              const before = await page.evaluate(() => (window as unknown as { beltbornState: () => { ship: { vx: number; vy: number } } }).beltbornState().ship);
              if (view.name === 'phone') await page.locator('#btn-strafe').tap();
              else await page.keyboard.press('Shift');
              await page.waitForTimeout(60);
              const after = await page.evaluate(() => (window as unknown as { beltbornState: () => { ship: { vx: number; vy: number }; systems: { strafe: unknown } } }).beltbornState());
              log.push(`${view.name} ${sc.name}: STRAFE ${view.name === 'phone' ? 'tapped' : 'Shift'} at +${Date.now() - t0}ms: velocity ${before.vx.toFixed(0)},${before.vy.toFixed(0)} -> ${after.ship.vx.toFixed(0)},${after.ship.vy.toFixed(0)} strafe ${JSON.stringify(after.systems.strafe)}`);
            }
            shots.push(await page.screenshot({ clip }));
            const misses = await page.evaluate(() => (window as unknown as { beltbornMisses?: () => string[] }).beltbornMisses?.() ?? []);
            const button = await page.evaluate(() => { const b = document.getElementById('btn-strafe'); return b === null || b.hidden ? '' : ` [${b.dataset['label'] ?? ''}${(b as HTMLButtonElement).disabled ? ' off' : ''}]`; });
            labels.push(`${((Date.now() - t0) / 1000).toFixed(1)}s${misses.length > 0 ? ` miss ${misses.join(' ')}` : ''}${button}`);
          }
          writeFileSync(join(OUT, `${view.name}-${sc.name}-strip.png`), await strip(browser, shots, 6, view.name === 'phone' ? 1 : 1.5, labels));
          log.push(...labels.filter((l) => l.includes('miss')).map((l) => `${view.name} ${sc.name}: ${l}`));
        } else if (sc.name === 'start') {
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
        } else if (sc.strip !== undefined) {
          await shieldStrip(page, browser, view.name, sc, t0, log);
        } else {
          for (const [i, at] of sc.at.entries()) {
            const wait = t0 + at - Date.now();
            if (wait > 0) await page.waitForTimeout(wait);
            writeFileSync(join(OUT, `${view.name}-${sc.name}-${i + 1}.png`), await page.screenshot());
            const p = await page.evaluate(() => (window as unknown as { beltbornState: () => Probe }).beltbornState());
            const hud = await page.evaluate(() => ({ bark: document.getElementById('pip-bark')?.hidden ?? true ? '' : `${document.getElementById('pip-bark')?.dataset['line'] ?? ''} "${document.getElementById('pip-bark-text')?.textContent ?? ''}" at ${document.getElementById('pip-bark')?.dataset['place'] ?? ''}`, outages: document.getElementById('outages')?.innerText ?? '', fire: document.querySelector<HTMLElement>('#action-cluster [data-fire]')?.dataset['fire'] ?? null, guns: JSON.stringify((window as unknown as { beltbornGuns?: () => unknown }).beltbornGuns?.() ?? null) }));
            log.push(`${view.name} ${sc.name}-${i + 1}: +${Date.now() - t0}ms tick ${p.tick} target ${p.target} firing ${p.combat.firing} outages "${hud.outages.replace(/\s+/g, ' ').trim()}" fire ${hud.fire} guns ${hud.guns} bark ${hud.bark || '-'}`);
            if (sc.name.startsWith('fire-') || sc.name.startsWith('strafe-')) log.push(`${view.name} ${sc.name}-${i + 1}: ${await fireButtonReport(page)}`);
            if (sc.name.startsWith('strafe-')) log.push(`${view.name} ${sc.name}-${i + 1}: ${await clusterReport(page)}`);
            // The glow over 2.4 s, cropped round the button: stepped frames, a pulse every 2 s.
            if (i === 0 && (sc.name === 'fire-ready' || sc.name === 'fire-glow' || sc.name === 'fire-reduce-motion')) {
              const box = await page.locator('#action-cluster .act.ctx:not([hidden])').boundingBox();
              if (box !== null) {
                const pad = 28;
                const size = page.viewportSize()!;
                const x = Math.max(0, box.x - pad);
                const y = Math.max(0, box.y - pad);
                const clip = { x, y, width: Math.min(size.width, box.x + box.width + pad) - x, height: Math.min(size.height, box.y + box.height + pad) - y };
                const shots: Buffer[] = [];
                const when: string[] = [];
                const b0 = Date.now();
                for (let n = 0; n < 12; n++) {
                  const wait = b0 + n * 200 - Date.now();
                  if (wait > 0) await page.waitForTimeout(wait);
                  when.push(`+${Date.now() - b0}ms`);
                  shots.push(await page.screenshot({ clip }));
                }
                writeFileSync(join(OUT, `${view.name}-${sc.name}-glow.png`), await strip(browser, shots, 6, 1, when));
              }
            }
            // Right after the first still, a burst of a firing gun (muzzle flash, recoil, reticle beat) around the ship.
            const bursts = ['firing', 'jackal', 'wide-starboard', 'wide-port', 'jackal-astern', 'rail', 'ion', 'rail-reduce-motion', 'mining-side', 'mining-astern'];
            if (i === 0 && bursts.includes(sc.name)) {
              const shots: Buffer[] = [];
              const b0 = Date.now();
              const when: string[] = [];
              const clip = view.name === 'phone' ? { x: 272, y: 45, width: 300, height: 260 } : { x: 600, y: 200, width: 400, height: 400 };
              const frames = sc.name === 'rail' || sc.name === 'rail-reduce-motion' ? 16 : 8;
              for (let n = 0; n < frames; n++) {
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
    if (AUDIO) {
      const context = await browser.newContext();
      const page = await openWith(context, encodeSave(pilot(), 1000, Date.now()), errors);
      const audio = (await page.evaluate(() => (window as unknown as { beltbornAudioCheck: (wav: boolean) => Promise<{ stats: { id: string; source: string; peakDb: number; rmsDb: number }[] }> }).beltbornAudioCheck(false))) as { stats: { id: string; source: string; peakDb: number; rmsDb: number }[] };
      writeFileSync(join(OUT, 'audio.json'), `${JSON.stringify(audio.stats.filter((s) => s.id.startsWith('combat.')), null, 2)}\n`);
      await context.close();
    }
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
