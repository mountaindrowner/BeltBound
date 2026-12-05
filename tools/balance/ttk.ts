import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { enemyIntent } from '../../src/domain/combat.ts';
import { strafeBlocker } from '../../src/domain/systems.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { enemyWeapon, LEASH_MARGIN } from '../../src/domain/encounters.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { freshEnemy } from '../../src/domain/hostiles.ts';
import { guardingLimb, nodulesHere } from '../../src/domain/parts.ts';
import { applyEffects } from '../../src/domain/missions.ts';
import { openSpotQuote } from '../../src/domain/extra-spots.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';

/**
 * Time-to-kill harness (M4-13): each chapter's standard loadouts against every enemy, in the real simulation.
 * An ordinary fight is a duel in open Shale space: the hostile spawns 260 units away and closes; the pilot
 * selects it, opens fire and holds just inside its own shortest gun range, steering its nose onto the target with a
 * light touch on the stick (turning is fully manual, M6-COMBAT-01b: `aim`). Bosses are fought by a pilot that
 * reads telegraphs (breaks away from heavy charges, sidesteps rams, clears escorts first) and retreats to
 * repair below 30% hull, as the integration tests do. Game time only; it proves nothing about fun.
 *
 * Misses (M6-COMBAT-04): every duel and boss fight counts rolled shots (ShotLanded, ShotMissed), so the tables show your
 * guns' hit rate on it and its hit rate on you. Two pilots fly the duels: **holds** (above; never dodges, the worst case)
 * and **strafes** (the same, plus STRAFE across their line whenever it charges or fires and the thrusters are ready,
 * coasting a moment on the kick before braking again). Only hulls with side thrusters can strafe.
 *
 * Usage: node tools/balance/ttk.ts [--markdown]
 */

type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;
let serial = 0;
function must(content: Content, state: GameState, body: Body): GameState {
  const r = applyCommand(content, state, { ...body, id: `ttk.${serial++}` } as Command);
  if (!r.ok) throw new Error(`${body.type}: ${r.detail}`);
  return r.value.state;
}

const SHALE = 'sector.anchor.shale-belt';
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };

/**
 * Holding station and steering to aim (M6-COMBAT-01b, no turn assist): a light touch on the stick toward (dx, dy),
 * braking, turns the nose at the hull's own rate without surging; turning is the pilot's job, as in play.
 */
export function aim(dx: number, dy: number): FlightInput {
  const d = Math.hypot(dx, dy);
  return d === 0 ? HOLD : { thrust: { x: (dx / d) * 0.2, y: (dy / d) * 0.2 }, brake: true };
}

export interface Loadout {
  readonly id: string;
  readonly chapter: number;
  readonly hull: string;
  /** slot id -> module id */
  readonly fit: Readonly<Record<string, string>>;
  /**
   * Extra spots (content/hulls.json `extraMounts`) this pilot has opened at a yard before the fight: bought with the
   * real OpenExtraSpot command (M6-HARDPOINTS-02) at Dock Nine, the fee given first so the fight starts with the same credits.
   */
  readonly extraSpots?: readonly string[];
}

/** The Jackal fits as written before M6-HARDPOINTS-01, when the Jackal had three gun mounts (the owner's marks give it two). */
const AS_WRITTEN: readonly Loadout[] = [
  { id: 'ch1 Kestrel AC', chapter: 1, hull: 'hull.union.kestrel', fit: { 'weapon-1': 'module.weapon.autocannon-mk1', 'mining-1': 'module.mining.laser-mk1' } },
  { id: 'ch2 Kestrel PL', chapter: 2, hull: 'hull.union.kestrel', fit: { 'weapon-1': 'module.weapon.pulse-laser-mk1', 'mining-1': 'module.mining.laser-mk2' } },
  { id: 'ch2 Needle AC+PL', chapter: 2, hull: 'hull.vela.needle', fit: { 'weapon-1': 'module.weapon.autocannon-mk1', 'weapon-2': 'module.weapon.pulse-laser-mk1' } },
  { id: 'ch3 Jackal AC', chapter: 3, hull: 'hull.ragline.jackal', fit: { 'weapon-1': 'module.weapon.autocannon-mk1' } },
  { id: 'ch3 Jackal AC+ION', chapter: 3, hull: 'hull.ragline.jackal', fit: { 'weapon-1': 'module.weapon.autocannon-mk1', 'weapon-2': 'module.weapon.ion-cannon-mk1' } },
  { id: 'ch3 Jackal AC+PL+PL', chapter: 3, hull: 'hull.ragline.jackal', fit: { 'weapon-1': 'module.weapon.autocannon-mk1', 'weapon-2': 'module.weapon.pulse-laser-mk1', 'weapon-3': 'module.weapon.pulse-laser-mk1' } },
  { id: 'ch4 Jackal AC+PL+ION', chapter: 4, hull: 'hull.ragline.jackal', fit: { 'weapon-1': 'module.weapon.autocannon-mk1', 'weapon-2': 'module.weapon.pulse-laser-mk1', 'weapon-3': 'module.weapon.ion-cannon-mk1' } },
];

/** Loadouts that only exist with the M4-13 catalogue (skipped when a module is missing), as written before M6-HARDPOINTS-01. */
const NEW_AS_WRITTEN: readonly Loadout[] = [
  { id: 'ch2 Kestrel AC+shield', chapter: 2, hull: 'hull.union.kestrel', fit: { 'weapon-1': 'module.weapon.autocannon-mk1', 'mining-1': 'module.mining.laser-mk2', 'utility-1': 'module.defence.shield-booster', 'utility-2': 'module.defence.thermal-sink' } },
  { id: 'ch3 Jackal AC+PL+PL sink+shield', chapter: 3, hull: 'hull.ragline.jackal', fit: { 'weapon-1': 'module.weapon.autocannon-mk1', 'weapon-2': 'module.weapon.pulse-laser-mk1', 'weapon-3': 'module.weapon.pulse-laser-mk1', 'utility-1': 'module.defence.thermal-sink', 'utility-2': 'module.defence.shield-booster' } },
  { id: 'ch4 Jackal AC+PL+ION sink+shield+armour', chapter: 4, hull: 'hull.ragline.jackal', fit: { 'weapon-1': 'module.weapon.autocannon-mk1', 'weapon-2': 'module.weapon.pulse-laser-mk1', 'weapon-3': 'module.weapon.ion-cannon-mk1', 'utility-1': 'module.defence.thermal-sink', 'utility-2': 'module.defence.shield-booster', 'utility-3': 'module.defence.armour-tile' } },
  { id: 'ch3 Jackal AC+ION sink+shield', chapter: 3, hull: 'hull.ragline.jackal', fit: { 'weapon-1': 'module.weapon.autocannon-mk1', 'weapon-2': 'module.weapon.ion-cannon-mk1', 'utility-1': 'module.defence.thermal-sink', 'utility-2': 'module.defence.shield-booster' } },
  { id: 'ch4 Jackal RAIL+PL+MSL sink+PD+armour', chapter: 4, hull: 'hull.ragline.jackal', fit: { 'weapon-1': 'module.weapon.railgun-mk1', 'weapon-2': 'module.weapon.pulse-laser-mk1', 'weapon-3': 'module.weapon.missile-rack-mk1', 'utility-1': 'module.defence.thermal-sink', 'utility-2': 'module.defence.point-defence', 'utility-3': 'module.defence.armour-tile' } },
  // Chapter 6 (M4-17b): the chapter 5 kinetic fit is the chapter 6 baseline (no new guns arrive before Nacre); an ion fit for the pacify route.
  { id: 'ch6 Jackal AC+RAIL+ION sink+shield+armour', chapter: 6, hull: 'hull.ragline.jackal', fit: { 'weapon-1': 'module.weapon.autocannon-mk1', 'weapon-2': 'module.weapon.railgun-mk1', 'weapon-3': 'module.weapon.ion-cannon-mk1', 'utility-1': 'module.defence.thermal-sink', 'utility-2': 'module.defence.shield-booster', 'utility-3': 'module.defence.armour-tile' } },
  { id: 'ch6 Jackal ION+ION+AC sink+shield+armour', chapter: 6, hull: 'hull.ragline.jackal', fit: { 'weapon-1': 'module.weapon.ion-cannon-mk1', 'weapon-2': 'module.weapon.ion-cannon-mk1', 'weapon-3': 'module.weapon.autocannon-mk1', 'utility-1': 'module.defence.thermal-sink', 'utility-2': 'module.defence.shield-booster', 'utility-3': 'module.defence.armour-tile' } },
  // Chapter 5 (M4-15b): kinetic fits for the comet (the Maw's ice plates crack best under kinetic and explosive fire), and the energy fit it punishes.
  { id: 'ch5 Jackal AC+RAIL+ION sink+shield+armour', chapter: 5, hull: 'hull.ragline.jackal', fit: { 'weapon-1': 'module.weapon.autocannon-mk1', 'weapon-2': 'module.weapon.railgun-mk1', 'weapon-3': 'module.weapon.ion-cannon-mk1', 'utility-1': 'module.defence.thermal-sink', 'utility-2': 'module.defence.shield-booster', 'utility-3': 'module.defence.armour-tile' } },
  { id: 'ch5 Jackal AC+AC+MSL sink+shield+armour', chapter: 5, hull: 'hull.ragline.jackal', fit: { 'weapon-1': 'module.weapon.autocannon-mk1', 'weapon-2': 'module.weapon.autocannon-mk1', 'weapon-3': 'module.weapon.missile-rack-mk1', 'utility-1': 'module.defence.thermal-sink', 'utility-2': 'module.defence.shield-booster', 'utility-3': 'module.defence.armour-tile' } },
  { id: 'ch5 Jackal PL+PL+PL sink+shield+armour', chapter: 5, hull: 'hull.ragline.jackal', fit: { 'weapon-1': 'module.weapon.pulse-laser-mk1', 'weapon-2': 'module.weapon.pulse-laser-mk1', 'weapon-3': 'module.weapon.pulse-laser-mk1', 'utility-1': 'module.defence.thermal-sink', 'utility-2': 'module.defence.shield-booster', 'utility-3': 'module.defence.armour-tile' } },
];

const JACKAL = 'hull.ragline.jackal';
const THIRD_GUN = 'weapon-3';
const threeGunJackal = (l: Loadout): boolean => l.hull === JACKAL && l.fit[THIRD_GUN] !== undefined;
const without = (fit: Readonly<Record<string, string>>, slot: string): Record<string, string> => Object.fromEntries(Object.entries(fit).filter(([k]) => k !== slot));
const guns = (id: string): string => id.split(' ')[2]!;

/**
 * M6-HARDPOINTS-01: the owner's marks give the Jackal two gun mounts (weapon-1 and weapon-2, both starboard) and two
 * planned extra spots. Each fit written with a third gun is flown three ways, so the change shows rather than hides:
 * - the Jackal as it now is, the third gun dropped (named for the guns it really carries, e.g. `ch4 Jackal AC+PL sink+shield+armour`);
 * - the Jackal with its first extra spot (a turret amidships) bought at a yard and filled by the old third gun (`... +spot ION`);
 * - the Shade (the other Ragline raider, three gun mounts) with the same three guns and utilities (`ch4 Shade AC+PL+ION ...`).
 */
export function twoGunJackal(l: Loadout): Loadout {
  const g = guns(l.id).split('+');
  return { ...l, id: l.id.replace(guns(l.id), g.slice(0, 2).join('+')), fit: without(l.fit, THIRD_GUN) };
}
export function spotJackal(l: Loadout): Loadout {
  const g = guns(l.id).split('+');
  return { ...l, id: l.id.replace(guns(l.id), `${g.slice(0, 2).join('+')}+spot ${g[2]}`), fit: { ...without(l.fit, THIRD_GUN), 'extra-1': l.fit[THIRD_GUN]! }, extraSpots: ['extra-1'] };
}
export function shadeCopy(l: Loadout): Loadout {
  return { ...l, id: l.id.replace('Jackal', 'Shade'), hull: 'hull.ragline.shade' };
}
/** Each pre-M6-HARDPOINTS-01 three-gun Jackal fit id, with the ids of the rows that now stand for it. */
export const RENAMED: readonly { was: string; jackal: string; spot: string; shade: string }[] = [...AS_WRITTEN, ...NEW_AS_WRITTEN].filter(threeGunJackal).map((l) => ({ was: l.id, jackal: twoGunJackal(l).id, spot: spotJackal(l).id, shade: shadeCopy(l).id }));

export const LOADOUTS: readonly Loadout[] = AS_WRITTEN.map((l) => (threeGunJackal(l) ? twoGunJackal(l) : l));
export const NEW_LOADOUTS: readonly Loadout[] = NEW_AS_WRITTEN.map((l) => (threeGunJackal(l) ? twoGunJackal(l) : l));
/** The comparison rows (M6-HARDPOINTS-01): the Jackal with a bought extra spot, and the Shade, for each three-gun fit. */
export const SPOT_LOADOUTS: readonly Loadout[] = [...AS_WRITTEN, ...NEW_AS_WRITTEN].filter(threeGunJackal).map(spotJackal);
export const SHADE_LOADOUTS: readonly Loadout[] = [...AS_WRITTEN, ...NEW_AS_WRITTEN].filter(threeGunJackal).map(shadeCopy);

/**
 * Open `spot` on the flown ship through the real command at Dock Nine's yard (M6-HARDPOINTS-02). The fee is given
 * first, so credits are unchanged; sector and dock are put back. Throws if the yard refuses.
 */
export function openSpot(content: Content, s0: GameState, spot: string): GameState {
  const yard = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!;
  const atYard: GameState = { ...s0, sectorId: 'sector.anchor.dock-nine', dockedAt: yard.id };
  const price = openSpotQuote(content, { ...atYard, credits: Number.MAX_SAFE_INTEGER }, s0.activeShipId, spot).price;
  if (price === null) throw new Error(`no yard fee for ${spot}`);
  const paid = must(content, { ...atYard, credits: s0.credits + price }, { type: 'OpenExtraSpot', ship: s0.activeShipId, spot, expectedFitVersion: s0.fitVersion, quotedPrice: price });
  return { ...paid, sectorId: s0.sectorId, dockedAt: s0.dockedAt };
}

/** Extra fits for the strafe pilot (hulls with side thrusters; the Needle is the chapter 2 fighter). */
export const STRAFE_LOADOUTS: readonly Loadout[] = [{ id: 'ch2 Needle AC+AC', chapter: 2, hull: 'hull.vela.needle', fit: { 'weapon-1': 'module.weapon.autocannon-mk1', 'weapon-2': 'module.weapon.autocannon-mk1' } }];

export const ORDINARY = ['enemy.scavenger.gnat', 'enemy.red-wake.skirmisher', 'enemy.red-wake.runner', 'enemy.red-wake.missile-raider', 'enemy.helix.patrol-corvette', 'enemy.helix.shield-frigate'] as const;

/** A pilot past onboarding in open Shale space flying `l` at full hull and shield. Null if this build lacks a module. */
export function pilot(content: Content, l: Loadout): GameState | null {
  if (Object.values(l.fit).some((m) => !content.modules.has(m)) || !content.hulls.has(l.hull)) return null;
  let s = must(content, { ...createNewGame(content), flags: { ...createNewGame(content).flags, 'deed.first-claim': true, 'unlock.cinder': true } }, { type: 'SkipTutorial' });
  s = { ...s, hullId: l.hull, modules: {}, fit: {}, fitVersion: s.fitVersion + 1 };
  for (const spot of l.extraSpots ?? []) s = openSpot(content, s, spot);
  // Open Shale space 1,100 west of the boss post below (both doubled with the sector in M6-WORLD-SCALE: -2300, 300 and
  // -1200, 300 before), so a boss fight starts the same flight away from its post as before.
  s = enterSector(content, s, SHALE, -3500, 600, Math.PI / 2, []);
  const modules: Record<string, string> = {};
  const fit: Record<string, string> = {};
  Object.entries(l.fit).forEach(([slot, m], i) => {
    modules[`module-instance.${300 + i}`] = m;
    fit[slot] = `module-instance.${300 + i}`;
  });
  s = { ...s, hullId: l.hull, modules, fit, fitVersion: s.fitVersion + 1, asteroids: [], sectorRocks: {}, encounter: { ...s.encounter, nextSpawnTick: null }, reputation: { ...s.reputation, 'faction.helix-consortium': -100 } };
  const stats = shipStats(content, s);
  if (stats.powerUsed > stats.powerBudget) return null;
  return { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
}

/** Rolled shots seen in a fight (M6-COMBAT-04): yours at it, and its at you. */
export interface HitCount {
  mine: number;
  mineHit: number;
  theirs: number;
  theirsHit: number;
}

export const noHits = (): HitCount => ({ mine: 0, mineHit: 0, theirs: 0, theirsHit: 0 });

/** Add this tick's rolled shots to `n`. */
export function countShots(n: HitCount, events: readonly GameEvent[]): void {
  for (const e of events) {
    if (e.type !== 'ShotLanded' && e.type !== 'ShotMissed') continue;
    const hit = e.type === 'ShotLanded' ? 1 : 0;
    if (e.shooter === 'player') {
      n.mine++;
      n.mineHit += hit;
    } else if (e.target === 'player') {
      n.theirs++;
      n.theirsHit += hit;
    }
  }
}

/** "84%/76%": your hit rate on it, then its on you ("-" with no shots). */
export const rates = (n: HitCount): string => `${n.mine === 0 ? '-' : `${Math.round((n.mineHit * 100) / n.mine)}%`}/${n.theirs === 0 ? '-' : `${Math.round((n.theirsHit * 100) / n.theirs)}%`}`;

export interface Duel {
  readonly seconds: number | null;
  readonly outcome: 'killed' | 'fled' | 'lost' | 'timeout';
  /** Share of the player's hull + shield lost, percent. */
  readonly damagePercent: number;
  readonly overheats: number;
  readonly shots: HitCount;
}

export type Pilot = 'holds' | 'strafes';

/** Strafe pilot: coast this many ticks on a kick (light steering, no brake) before braking to aim again. */
const STRAFE_COAST = 36;

export function duel(content: Content, start: GameState, enemyId: string, maxSeconds = 120, flier: Pilot = 'holds'): Duel {
  const def = content.enemies.get(enemyId);
  const shots = noHits();
  if (!def) return { seconds: null, outcome: 'timeout', damagePercent: 0, overheats: 0, shots };
  const enemy = { ...freshEnemy(def, 'enemy.instance.900', start.ship.x + 260, start.ship.y, -Math.PI / 2, null, null, null), mode: 'approach' as const };
  let s: GameState = { ...start, encounter: { ...start.encounter, enemy, nextEnemy: 901 } };
  s = must(content, s, { type: 'SelectTarget', target: enemy.id });
  s = must(content, s, { type: 'SetFiring', firing: true });
  const stats = shipStats(content, s);
  const full = stats.hullMax * 1000 + stats.shieldMax * 1000;
  let overheats = 0;
  let kicked = -1_000;
  for (let t = 0; t < maxSeconds * 30; t++) {
    const e = s.encounter.enemy;
    let input = HOLD;
    if (e !== null) {
      if (!s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: true });
      const dx = e.x - s.ship.x;
      const dy = e.y - s.ship.y;
      const d = Math.hypot(dx, dy) || 1;
      const closing = d > shipStats(content, s).weaponMinRange - 15;
      input = closing ? { thrust: { x: dx / d, y: dy / d }, brake: false } : aim(dx, dy);
      if (flier === 'strafes' && !closing) {
        // Across their line as they charge or fire, whenever the thrusters are ready; coast on the kick, nose on target.
        const intent = enemyIntent(e, def, s.tick);
        if ((intent === 'charging' || intent === 'firing') && strafeBlocker(content, s) === null) {
          s = must(content, s, { type: 'Strafe', side: null });
          kicked = t;
        }
        if (t - kicked < STRAFE_COAST) input = { thrust: { x: (dx / d) * 0.1, y: (dy / d) * 0.1 }, brake: false };
      }
    }
    const out = stepWorld(content, s, input);
    s = out.state;
    countShots(shots, out.events);
    overheats += out.events.filter((x) => (x.type as string) === 'Overheated').length;
    const lost = out.events.find((x) => x.type === 'ShipDisabled');
    if (lost) return { seconds: (t + 1) / 30, outcome: 'lost', damagePercent: 100, overheats, shots };
    const dead = out.events.find((x) => x.type === 'EnemyDestroyed');
    const left = out.events.find((x) => x.type === 'EnemyLeft');
    const dmg = Math.round(((full - s.combat.hull - s.combat.shield) * 100) / full);
    if (dead) return { seconds: (t + 1) / 30, outcome: 'killed', damagePercent: dmg, overheats, shots };
    if (left) return { seconds: (t + 1) / 30, outcome: 'fled', damagePercent: dmg, overheats, shots };
  }
  return { seconds: null, outcome: 'timeout', damagePercent: Math.round(((full - s.combat.hull - s.combat.shield) * 100) / full), overheats, shots };
}

/** A boss fight from its post: telegraph-reading pilot with retreats (see the file comment). */
export function bossFight(content: Content, start: GameState, enemyId: string, maxMinutes = 14, retreatBelow = 0.3, log: (t: number, s: GameState, events: readonly GameEvent[]) => void = () => {}): { minutes: number | null; retreats: number; phases: number; overheats: number; shots: HitCount } {
  const post = { id: 'encounter.ttk-boss', enemy: enemyId, sector: SHALE, x: -2400, y: 600, radius: 600, hullPermille: 1000 };
  let s = applyEffects(content, start, [{ type: 'encounter', ...post }], []);
  let retreats = 0;
  let retreating = false;
  let overheats = 0;
  let phases = 0;
  const shots = noHits();
  const events: GameEvent[] = [];
  for (let t = 0; t < maxMinutes * 1800; t++) {
    const boss = s.encounter.enemy;
    const stats = shipStats(content, s);
    let input: FlightInput = HOLD;
    if (retreating) {
      const dx = s.ship.x - post.x;
      const dy = s.ship.y - post.y;
      const d = Math.hypot(dx, dy) || 1;
      if (boss === null && d > post.radius + LEASH_MARGIN + 50) {
        s = { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
        retreating = false;
      } else input = { thrust: { x: dx / d, y: dy / d }, brake: false };
    } else if (boss !== null) {
      if (s.combat.hull < stats.hullMax * 1000 * retreatBelow) {
        retreating = true;
        retreats++;
        continue;
      }
      const def = content.enemies.get(boss.def)!;
      const escorts = s.encounter.wing.filter((e) => e.group === `escort:${boss.id}` && e.mode !== 'flee');
      const nearest = [...escorts].sort((a, b) => Math.hypot(a.x - s.ship.x, a.y - s.ship.y) - Math.hypot(b.x - s.ship.x, b.y - s.ship.y))[0];
      const target = nearest ?? boss;
      if (s.target !== target.id) s = must(content, s, { type: 'SelectTarget', target: target.id });
      // A core behind armoured limbs (the Glassmother): the guns strike the nearest limb, so the pilot closes on that limb.
      const limb = target === boss ? guardingLimb(s, boss.id) : null;
      if (!s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: true });
      const bx = boss.x - s.ship.x;
      const by = boss.y - s.ship.y;
      const bd = Math.hypot(bx, by) || 1;
      const tx = (limb ?? target).x - s.ship.x;
      const ty = (limb ?? target).y - s.ship.y;
      const td = Math.hypot(tx, ty) || 1;
      const intent = enemyIntent(boss, def, s.tick);
      const phase = def.boss?.phases[boss.phase];
      const gun = enemyWeapon(def, boss);
      if (phase?.ram && (intent === 'charging' || intent === 'firing') && bd < gun.range + 120) {
        input = { thrust: { x: Math.cos(boss.heading) * 0.9 - (bx / bd) * 0.3, y: Math.sin(boss.heading) * 0.9 - (by / bd) * 0.3 }, brake: false };
      } else if (gun.dps >= 20 && !phase?.ram && (intent === 'charging' || intent === 'firing') && bd < gun.range + 25) {
        input = { thrust: { x: -bx / bd, y: -by / bd }, brake: false };
      } else input = td > stats.weaponMinRange - 12 ? { thrust: { x: tx / td, y: ty / td }, brake: false } : aim(tx, ty);
    } else if (s.dockedAt === null && s.encounter.scripted.length > 0) {
      const dx = post.x - s.ship.x;
      const dy = post.y - s.ship.y;
      const d = Math.hypot(dx, dy) || 1;
      input = { thrust: { x: dx / d, y: dy / d }, brake: false };
    } else break;
    const out = stepWorld(content, s, input);
    s = out.state;
    events.push(...out.events);
    log(t, s, out.events);
    countShots(shots, out.events);
    overheats += out.events.filter((x) => (x.type as string) === 'Overheated').length;
    phases += out.events.filter((x) => x.type === 'BossPhaseChanged').length;
    if (out.events.some((e) => e.type === 'EncounterResolved')) return { minutes: (t + 1) / 1800, retreats, phases, overheats, shots };
    if (out.events.some((e) => e.type === 'ShipDisabled')) return { minutes: null, retreats, phases, overheats, shots };
  }
  return { minutes: null, retreats, phases, overheats, shots };
}

/**
 * The pacify route (M4-17b, the Glassmother): a pilot that never shoots the creature. It knocks out each Meridian
 * beacon in the arena (guns on the beacon, ion fits fastest), then reads each resonant nodule with a focused scan from
 * close by, breaking away from heavy telegraphs and retreating to repair below 30% hull like `bossFight`.
 */
export function pacifyFight(content: Content, start: GameState, enemyId: string, maxMinutes = 14, retreatBelow = 0.3): { minutes: number | null; retreats: number; outcome: string | null } {
  const post = { id: 'encounter.ttk-pacify', enemy: enemyId, sector: SHALE, x: -2400, y: 600, radius: 600, hullPermille: 1000 };
  let s = applyEffects(content, start, [{ type: 'encounter', ...post }], []);
  let retreats = 0;
  let retreating = false;
  for (let t = 0; t < maxMinutes * 1800; t++) {
    const boss = s.encounter.enemy;
    const stats = shipStats(content, s);
    let input: FlightInput = HOLD;
    if (retreating) {
      const dx = s.ship.x - post.x;
      const dy = s.ship.y - post.y;
      const d = Math.hypot(dx, dy) || 1;
      if (boss === null && d > post.radius + LEASH_MARGIN + 50) {
        s = { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
        retreating = false;
      } else input = { thrust: { x: dx / d, y: dy / d }, brake: false };
    } else if (boss !== null) {
      if (s.combat.hull < stats.hullMax * 1000 * retreatBelow) {
        retreating = true;
        retreats++;
        continue;
      }
      const def = content.enemies.get(boss.def)!;
      const beacon = s.encounter.wing.filter((e) => e.group?.startsWith(`beacon:${boss.id}:`)).sort((a, b) => Math.hypot(a.x - s.ship.x, a.y - s.ship.y) - Math.hypot(b.x - s.ship.x, b.y - s.ship.y))[0];
      const nodule = beacon ? null : nodulesHere(content, s).find((n) => !n.known) ?? null;
      const bx = boss.x - s.ship.x;
      const by = boss.y - s.ship.y;
      const bd = Math.hypot(bx, by) || 1;
      const intent = enemyIntent(boss, def, s.tick);
      const phase = def.boss?.phases[boss.phase];
      const gun = enemyWeapon(def, boss);
      if (beacon) {
        if (s.target !== beacon.id) s = must(content, s, { type: 'SelectTarget', target: beacon.id });
        if (!s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: true });
        const dx = beacon.x - s.ship.x;
        const dy = beacon.y - s.ship.y;
        const d = Math.hypot(dx, dy) || 1;
        input = d > stats.weaponMinRange - 12 ? { thrust: { x: dx / d, y: dy / d }, brake: false } : aim(dx, dy);
      } else if (nodule) {
        if (s.target !== nodule.id) s = must(content, s, { type: 'SelectTarget', target: nodule.id });
        if (s.scanner.deep === null && applyCommand(content, s, { type: 'StartDeepScan', id: `ttk.${serial}` }).ok) s = must(content, s, { type: 'StartDeepScan' });
        const dx = nodule.x - s.ship.x;
        const dy = nodule.y - s.ship.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > 300) input = { thrust: { x: dx / d, y: dy / d }, brake: false };
      }
      // Heavy telegraphs: break away (rams sideways, a pulse straight out), as in bossFight.
      if (phase?.ram && (intent === 'charging' || intent === 'firing') && bd < gun.range + 120) input = { thrust: { x: Math.cos(boss.heading) * 0.9 - (bx / bd) * 0.3, y: Math.sin(boss.heading) * 0.9 - (by / bd) * 0.3 }, brake: false };
      else if (gun.dps >= 20 && !phase?.ram && (intent === 'charging' || intent === 'firing') && bd < gun.range + 25) input = { thrust: { x: -bx / bd, y: -by / bd }, brake: false };
    } else if (s.dockedAt === null && s.encounter.scripted.length > 0) {
      const dx = post.x - s.ship.x;
      const dy = post.y - s.ship.y;
      const d = Math.hypot(dx, dy) || 1;
      input = { thrust: { x: dx / d, y: dy / d }, brake: false };
    } else break;
    const out = stepWorld(content, s, input);
    s = out.state;
    const resolved = out.events.find((e) => e.type === 'EncounterResolved');
    if (resolved && resolved.type === 'EncounterResolved') return { minutes: (t + 1) / 1800, retreats, outcome: resolved.outcome };
    if (out.events.some((e) => e.type === 'ShipDisabled')) return { minutes: null, retreats, outcome: null };
  }
  return { minutes: null, retreats, outcome: null };
}

const isMain = process.argv[1] !== undefined && import.meta.url.endsWith(process.argv[1].split('/').pop()!);
if (isMain) {
  const content = bundledContent();
  const all = [...LOADOUTS, ...NEW_LOADOUTS, ...SPOT_LOADOUTS, ...SHADE_LOADOUTS];
  console.log('M6-HARDPOINTS-01: the Jackal now has two gun mounts. Each fit written with a third gun is flown as the Jackal now is (third gun dropped), with the third gun on an extra spot bought at a yard (OpenExtraSpot, M6-HARDPOINTS-02), and on the Shade:');
  console.log('');
  console.log('| Fit as written before | Jackal now | Jackal + extra spot | Shade |');
  console.log('|---|---|---|---|');
  for (const r of RENAMED) console.log(`| ${r.was} | ${r.jackal} | ${r.spot} | ${r.shade} |`);
  console.log('');
  const fmt = (d: Duel): string => (d.outcome === 'killed' ? `${d.seconds!.toFixed(1)}s` : d.outcome === 'fled' ? `fled ${d.seconds!.toFixed(0)}s` : d.outcome === 'lost' ? `LOST ${d.seconds!.toFixed(0)}s` : 'timeout') + ` (-${d.damagePercent}%${d.overheats > 0 ? `, ${d.overheats} OH` : ''}; ${rates(d.shots)})`;
  const enemies = ORDINARY.filter((e) => content.enemies.has(e));
  console.log('Duels, pilot holds. Each cell: time to kill (hull and shield lost, overheats; your hit rate on it / its hit rate on you).');
  console.log('');
  console.log(`| Loadout | ${enemies.map((e) => e.replace('enemy.', '')).join(' | ')} |`);
  console.log(`|---|${enemies.map(() => '---').join('|')}|`);
  for (const l of all) {
    const p = pilot(content, l);
    if (p === null) {
      console.log(`| ${l.id} | ${enemies.map(() => 'over power budget').join(' | ')} |`);
      continue;
    }
    console.log(`| ${l.id} | ${enemies.map((e) => fmt(duel(content, p, e))).join(' | ')} |`);
  }
  console.log('');
  console.log('Duels, pilot strafes (hulls with side thrusters only, content/hulls.json `strafe`); the same fit holding in brackets.');
  console.log('');
  console.log(`| Loadout | ${enemies.map((e) => e.replace('enemy.', '')).join(' | ')} |`);
  console.log(`|---|${enemies.map(() => '---').join('|')}|`);
  for (const l of [...all, ...STRAFE_LOADOUTS]) {
    if ((content.hulls.get(l.hull)?.strafe ?? null) === null) continue;
    const p = pilot(content, l);
    if (p === null) continue;
    console.log(`| ${l.id} | ${enemies.map((e) => `${fmt(duel(content, p, e, 120, 'strafes'))} [holds ${fmt(duel(content, p, e))}]`).join(' | ')} |`);
  }
  console.log('');
  console.log('| Boss | Loadout | Minutes | Retreats | Phase changes | Overheats | Hit rates (yours/its) |');
  console.log('|---|---|---|---|---|---|---|');
  const bosses: [string, string][] = [
    ['enemy.red-wake.breaker', 'ch3 Jackal AC'],
    ['enemy.red-wake.breaker', 'ch3 Jackal AC+ION'],
    ['enemy.red-wake.breaker', 'ch3 Jackal AC+ION sink+shield'],
    ['enemy.red-wake.breaker', 'ch3 Jackal AC+PL+PL'],
    ['enemy.red-wake.breaker', 'ch3 Jackal AC+PL+PL sink+shield'],
    ['enemy.red-wake.crownbreaker', 'ch4 Jackal AC+PL+ION'],
    ['enemy.red-wake.crownbreaker', 'ch4 Jackal AC+PL+ION sink+shield+armour'],
    ['enemy.red-wake.crownbreaker', 'ch4 Jackal RAIL+PL+MSL sink+PD+armour'],
    // The Comet Maw (chapter 5, optional): the fight fits a chapter 4-5 kinetic ship; a pure energy fit takes far longer.
    ['enemy.creature.comet-maw', 'ch4 Jackal AC+PL+ION'],
    ['enemy.creature.comet-maw', 'ch4 Jackal AC+PL+ION sink+shield+armour'],
    ['enemy.creature.comet-maw', 'ch4 Jackal RAIL+PL+MSL sink+PD+armour'],
    ['enemy.creature.comet-maw', 'ch5 Jackal AC+RAIL+ION sink+shield+armour'],
    ['enemy.creature.comet-maw', 'ch5 Jackal AC+AC+MSL sink+shield+armour'],
    ['enemy.creature.comet-maw', 'ch5 Jackal PL+PL+PL sink+shield+armour'],
    // The Glassmother (chapter 6, mandatory, hunt route): limbs first (guns on the core strike the nearest limb), then the core.
    ['enemy.creature.glassmother', 'ch6 Jackal AC+RAIL+ION sink+shield+armour'],
    ['enemy.creature.glassmother', 'ch5 Jackal AC+AC+MSL sink+shield+armour'],
    ['enemy.creature.glassmother', 'ch5 Jackal PL+PL+PL sink+shield+armour'],
    ['enemy.creature.glassmother', 'ch4 Jackal RAIL+PL+MSL sink+PD+armour'],
    ['enemy.creature.glassmother', 'ch4 Jackal AC+PL+ION sink+shield+armour'],
  ];
  // A fit written with a third Jackal gun (M6-HARDPOINTS-01) is fought three ways: the Jackal now, with a bought spot, the Shade.
  const variants = (lid: string): string[] => {
    const r = RENAMED.find((x) => x.was === lid);
    return r === undefined ? [lid] : [r.jackal, r.spot, r.shade];
  };
  for (const [boss, written] of bosses) {
    for (const lid of variants(written)) {
      const l = all.find((x) => x.id === lid)!;
      const p = pilot(content, l);
      if (p === null) {
        console.log(`| ${boss.replace('enemy.', '')} | ${lid} | over power budget | - | - | - | - |`);
        continue;
      }
      const r = bossFight(content, p, boss);
      console.log(`| ${boss.replace('enemy.', '')} | ${lid} | ${r.minutes === null ? 'not beaten' : r.minutes.toFixed(1)} | ${r.retreats} | ${r.phases} | ${r.overheats} | ${rates(r.shots)} |`);
    }
  }
  console.log('');
  console.log('| Pacify route | Loadout | Minutes | Retreats | Outcome |');
  console.log('|---|---|---|---|---|');
  for (const lid of ['ch6 Jackal AC+RAIL+ION sink+shield+armour', 'ch6 Jackal ION+ION+AC sink+shield+armour', 'ch5 Jackal PL+PL+PL sink+shield+armour'].flatMap(variants)) {
    const l = all.find((x) => x.id === lid)!;
    const p = pilot(content, l);
    if (p === null) continue;
    const r = pacifyFight(content, p, 'enemy.creature.glassmother');
    console.log(`| creature.glassmother | ${lid} | ${r.minutes === null ? 'not calmed' : r.minutes.toFixed(1)} | ${r.retreats} | ${r.outcome ?? '-'} |`);
  }
}
