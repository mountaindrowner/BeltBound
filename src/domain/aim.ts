import { arcsContain } from './arc-set.ts';
import { relativeBearing, slotHardpoint } from './arcs.ts';
import type { Content } from './content-types.ts';
import { firesOn } from './damage.ts';
import { gunFireMode, mainGunFitted, type FireMode } from './fire-modes.ts';
import { hostiles } from './hostiles.ts';
import { aimedAt, coreGuarded } from './parts.ts';
import { engages } from './patrols.ts';
import { SIM_HZ } from './clock.ts';
import type { EnemyState, GameState, ShipSystemsState } from './state.ts';
import type { FittedWeapon, ShipStats } from './stats.ts';

/**
 * Manual aim (M7-COMBAT-ACTIVE, owner 2026-12-08: "the mouse becomes the targeting reticle ... right, left, for the
 * right guns or the left guns, and you can press both"). The pilot holds a point in the world (the reticle) and a set
 * of weapon groups; each held gun fires toward the point when the point is inside the gun's own arcs
 * (src/domain/arcs.ts), and only then. The hostile it hits is the one under the reticle, else the first one on the line
 * from the ship through it. Accuracy, misses, shields, armour and limbs stay the combat step's own rules: aiming only
 * replaces the auto-aim's choice of what each gun shoots at, never whether a shot lands.
 *
 * The aim is per-tick input, like the stick (`FlightInput.aim`): the application holds it (src/application/game.ts
 * `Game.aim`, validated by `aimProblem`) and passes it into every tick. Nothing here is saved, nothing keeps state,
 * and with no aim (Auto, the default) combat is exactly what it was.
 *
 * Fire modes (M7-COMBAT-FIREMODES, src/domain/fire-modes.ts): with an aim (Aim per gun), only the guns set to Manual
 * answer the reticle and the group buttons. The guns set to Auto fire on their own at the auto-aim's hostile
 * (`autoFireHostile`: the selected one, or the limb guarding it) while it is in their range and arc, as gunners do.
 */

/** A gun's group: its side of the hull, the guns on the centre line, or the missile racks. */
export type WeaponGroup = 'left' | 'right' | 'centre' | 'missiles';
export const WEAPON_GROUPS: readonly WeaponGroup[] = ['left', 'right', 'centre', 'missiles'];

/** The pilot's aim for one tick: the reticle's world point and the groups held down. */
export interface AimInput {
  readonly x: number;
  readonly y: number;
  readonly held: readonly WeaponGroup[];
}

/** A world coordinate a reticle may name: well past any sector's edge, never NaN or infinite. */
export const AIM_LIMIT = 1_000_000;
/** The reticle's own size in world units: a point this close to a hostile's hull is on it. */
export const RETICLE_SLACK = 4;
/** A hardpoint this close to the hull's centre line counts as on it (whole world units). */
const CENTRE_LINE = 0.5;

/** Why an aim cannot be taken, or null when it can (the application's command check and the tick's guard share it). */
export function aimProblem(aim: unknown): string | null {
  if (aim === null || typeof aim !== 'object') return 'the aim must be a point and a list of groups';
  const a = aim as Partial<Record<keyof AimInput, unknown>>;
  if (typeof a.x !== 'number' || typeof a.y !== 'number' || !Number.isFinite(a.x) || !Number.isFinite(a.y)) return 'the aim point must be finite numbers';
  if (Math.abs(a.x) > AIM_LIMIT || Math.abs(a.y) > AIM_LIMIT) return 'the aim point is out of bounds';
  return groupsProblem(a.held);
}

/** Why a held set cannot be taken, or null: known groups, each at most once. */
export function groupsProblem(held: unknown): string | null {
  if (!Array.isArray(held)) return 'the held groups must be a list';
  if (held.length > WEAPON_GROUPS.length) return 'too many groups';
  for (const g of held) if (!WEAPON_GROUPS.includes(g as WeaponGroup)) return `unknown weapon group ${String(g)}`;
  if (new Set(held).size !== held.length) return 'a group is held twice';
  return null;
}

/** The aim a tick may act on: a valid one as given, anything else as no aim (Auto). The tick never throws on input. */
export function sanitizeAim(aim: unknown): AimInput | null {
  if (aim === null || aim === undefined) return null;
  return aimProblem(aim) === null ? (aim as AimInput) : null;
}

/**
 * A hull's main mounts (M7-MAIN-GUNS), fore to aft: the slot ids of its `main` weapon slots, ordered by where they sit
 * on the spine (the fore one first). Empty for an unknown hull.
 */
export function mainSlots(content: Content, hullId: string): readonly string[] {
  const hull = content.hulls.get(hullId);
  if (hull === undefined) return [];
  return hull.slots.filter((s) => s.type === 'weapon' && s.mount === 'main').sort((a, b) => (a.at?.[1] ?? 0) - (b.at?.[1] ?? 0)).map((s) => s.id);
}

/**
 * The group a fitted weapon fires with: a missile rack is a missile; a port mount fires left and a starboard mount
 * right; a fixed forward mount is a nose gun on the centre line (it fires along the keel, wherever its barrel sits); a
 * turret takes the side its hardpoint is on (its x on the hull, the ship facing north), or the centre on the line.
 *
 * A main mount (M7-MAIN-GUNS; the lead's PC bindings, DECISIONS 2026-12-10): the only main gun of a one-main hull is
 * centre, so the left button, the right button and the all-guns button each fire it; on a two-main hull the fore main
 * is left and the aft main right, so the left button fires the first main gun, the right button the second, and the
 * all-guns button both (src/application/bindings.ts `groupsFor`: left holds left and centre, right holds right and
 * centre, all holds every gun group). Hands-on FIRE on a phone holds every group, so it fires every main gun.
 */
export function weaponGroup(content: Content, state: Pick<GameState, 'hullId' | 'openedSpots'>, weapon: FittedWeapon): WeaponGroup {
  if (weapon.def.missile !== null) return 'missiles';
  if (weapon.mount === 'main') {
    const mains = mainSlots(content, state.hullId);
    if (mains.length < 2) return 'centre';
    return mains[0] === weapon.slot ? 'left' : 'right';
  }
  if (weapon.mount === 'port') return 'left';
  if (weapon.mount === 'starboard') return 'right';
  if (weapon.mount === 'fixed') return 'centre';
  const at = slotHardpoint(content, state.hullId, weapon.slot, state.openedSpots);
  if (at === null || Math.abs(at[0]) < CENTRE_LINE) return 'centre';
  return at[0] < 0 ? 'left' : 'right';
}

/**
 * The hostile the reticle is on: the one whose hull (plus the reticle's slack) holds the point, the nearest centre
 * first, so a limb on a body wins over the body; else the first one the line from the ship through the point crosses
 * beyond the ship. Null when nothing is in that direction.
 */
export function aimedHostile(content: Content, state: Pick<GameState, 'ship' | 'encounter'>, aim: Pick<AimInput, 'x' | 'y'>): EnemyState | null {
  const all = hostiles(state as GameState);
  let under: EnemyState | null = null;
  let underD = Infinity;
  for (const e of all) {
    const r = content.enemies.get(e.def)?.collisionRadius ?? 0;
    const d = Math.hypot(e.x - aim.x, e.y - aim.y);
    if (d <= r + RETICLE_SLACK && d < underD) {
      under = e;
      underD = d;
    }
  }
  if (under !== null) return under;
  const dx = aim.x - state.ship.x;
  const dy = aim.y - state.ship.y;
  const len = Math.hypot(dx, dy);
  if (len === 0) return null;
  const ux = dx / len;
  const uy = dy / len;
  let first: EnemyState | null = null;
  let firstT = Infinity;
  for (const e of all) {
    const r = (content.enemies.get(e.def)?.collisionRadius ?? 0) + RETICLE_SLACK;
    const ex = e.x - state.ship.x;
    const ey = e.y - state.ship.y;
    const along = ex * ux + ey * uy;
    if (along <= 0) continue;
    const across = Math.abs(ex * uy - ey * ux);
    if (across > r) continue;
    // Where the line enters its circle.
    const t = along - Math.sqrt(r * r - across * across);
    if (t < firstT) {
      first = e;
      firstT = t;
    }
  }
  return first;
}

/**
 * May the Auto guns fire on this hostile now, under Aim per gun? It is the selected one (or the limb guarding the
 * selected core: `aimedAt`), not a core its limbs still guard, still flying, not knocked out (a disabled prize is not
 * shot to pieces; a Manual gun can finish it), and not a patrol that is not fighting you (opening fire on one stays the
 * pilot's choice, with a Manual gun). In flight, out of conversation.
 */
export function autoMayFire(content: Content, state: GameState, enemy: EnemyState): boolean {
  if (state.dockedAt !== null || state.dialogue !== null || enemy.hull <= 0 || state.tick < enemy.disabledUntilTick || !aimedAt(state, enemy)) return false;
  // Hands-on (M7-COMBAT-HANDSON): the Auto guns wait for the pilot's own first shot at it.
  if (!turretsFollow(state, enemy.id)) return false;
  const def = content.enemies.get(enemy.def);
  if (def === undefined) return false;
  if (state.encounter.enemy?.id === enemy.id && coreGuarded(def, state, enemy)) return false;
  return engages(def, enemy, state);
}

/**
 * Hands-on (M7-COMBAT-HANDSON; owner, 2026-12-09: "auto fire should probably be as soon as I select and start firing
 * with manual fire"): the Auto guns (turrets) never open fire by themselves. They join in once the pilot has fired on a
 * hostile with a main gun or a missile (`ShipSystemsState.pilotFire`), and keep at it until it dies, is deselected, or
 * this long passes with no shot of the pilot's at it. A hostile already shooting at you does not wake them on its own.
 * The lead's number: 4 s (DECISIONS 2026-12-09, the owner may overrule).
 */
export const TURRET_FOLLOW_TICKS = 4 * SIM_HZ;

/** Are the Auto guns following the pilot's fire on this hostile now? */
export function turretsFollow(state: Pick<GameState, 'systems' | 'tick'>, enemyId: string): boolean {
  const p = state.systems.pilotFire;
  return p.enemy === enemyId && state.tick - p.tick <= TURRET_FOLLOW_TICKS;
}

/** The pilot fired on `enemyId` this tick with a main gun or a missile. */
export function notePilotFire(systems: ShipSystemsState, enemyId: string, tick: number): ShipSystemsState {
  const p = systems.pilotFire;
  return p.enemy === enemyId && p.tick === tick ? systems : { ...systems, pilotFire: { enemy: enemyId, tick } };
}

/** How near an unselected hostile on the attack must be for hands-on FIRE and MISSILE to pick it (world units). */
export const HANDS_ON_PICK_WITHIN = 700;

/**
 * What hands-on FIRE and MISSILE shoot at (M7-COMBAT-HANDSON): the selected hostile, else the auto-target pick, the
 * nearest hostile that is fighting you within `HANDS_ON_PICK_WITHIN`. Null when there is none (FIRE then shoots ahead).
 */
export function handsOnHostile(content: Content, state: GameState): EnemyState | null {
  const selected = hostiles(state).find((e) => e.id === state.target) ?? null;
  if (selected !== null) return selected;
  let best: EnemyState | null = null;
  let bestD = Infinity;
  for (const e of hostiles(state)) {
    const def = content.enemies.get(e.def);
    if (def === undefined || e.hull <= 0 || (e.mode !== 'attack' && e.mode !== 'approach') || !engages(def, e, state)) continue;
    const d = Math.hypot(e.x - state.ship.x, e.y - state.ship.y);
    if (d <= HANDS_ON_PICK_WITHIN && d < bestD) {
      best = e;
      bestD = d;
    }
  }
  return best;
}

/** The weapon groups hands-on FIRE holds on a phone: every gun group; the missiles have their own button. */
export const HANDS_ON_GROUPS: readonly WeaponGroup[] = ['left', 'right', 'centre'];

/** The hostile the Auto guns fire on under Aim per gun (`autoMayFire`), or null. */
export function autoFireHostile(content: Content, state: GameState): EnemyState | null {
  return hostiles(state).find((e) => autoMayFire(content, state, e)) ?? null;
}

/** One fitted gun under manual aim this tick. */
export interface ManualGun {
  readonly weapon: FittedWeapon;
  /** Fitting index (the combat step's stagger and the battle sim's tally use it). */
  readonly index: number;
  readonly group: WeaponGroup;
  /** Its fire mode (src/domain/fire-modes.ts): Manual answers the reticle and its group; Auto fires on its own. */
  readonly mode: FireMode;
  /** Its group is held down (always false for an Auto gun: the buttons do not reach it). */
  readonly held: boolean;
  /** It can bear: a Manual gun on the reticle, an Auto gun on its hostile (inside the gun's own arcs). */
  readonly bears: boolean;
  /**
   * The hostile its shots go to, inside this gun's range: for a Manual gun the aimed one, or null when it fires into
   * open space; for an Auto gun the auto-aim's hostile, or null when it holds.
   */
  readonly target: EnemyState | null;
  /**
   * It is firing this tick, guns live and in flight. Manual: held and bearing (a missile rack also needs a hostile to
   * lock). Auto: bearing on its hostile, in range.
   */
  readonly firing: boolean;
}

/**
 * Every fitted gun under the pilot's aim, in slot order: its mode and group, whether it is held and bears, what it would
 * hit, and whether it fires. `live`: the guns may fire at all (src/domain/combat.ts `gunsLive`, passed in so this
 * module does not import the combat step). `auto`: the hostile the Auto guns fire on (`autoFireHostile`; null: they
 * hold). The combat step, the renderer and the audio all read this.
 */
export function manualGuns(content: Content, state: Pick<GameState, 'ship' | 'encounter' | 'hullId' | 'openedSpots' | 'dockedAt' | 'fireModes'>, stats: ShipStats, aim: AimInput, live: boolean, aimed: EnemyState | null = aimedHostile(content, state, aim), auto: EnemyState | null = null): ManualGun[] {
  const bearing = relativeBearing(state.ship.heading, state.ship.x, state.ship.y, aim.x, aim.y);
  const distance = aimed === null ? Infinity : Math.hypot(aimed.x - state.ship.x, aimed.y - state.ship.y);
  const autoBearing = auto === null ? 0 : relativeBearing(state.ship.heading, state.ship.x, state.ship.y, auto.x, auto.y);
  const autoDistance = auto === null ? Infinity : Math.hypot(auto.x - state.ship.x, auto.y - state.ship.y);
  const flying = live && state.dockedAt === null;
  const mainArmed = mainGunFitted(stats.weapons);
  return stats.weapons.map((weapon, index) => {
    const group = weaponGroup(content, state, weapon);
    const mode = gunFireMode(state.fireModes, weapon, mainArmed);
    if (mode === 'auto') {
      const bears = auto !== null && arcsContain(weapon.arcs, autoBearing);
      const target = auto !== null && autoDistance <= weapon.def.range ? auto : null;
      return { weapon, index, group, mode, held: false, bears, target, firing: flying && bears && target !== null };
    }
    const held = aim.held.includes(group);
    const bears = arcsContain(weapon.arcs, bearing);
    const target = aimed !== null && distance <= weapon.def.range ? aimed : null;
    const firing = held && bears && flying && (weapon.def.missile === null || target !== null);
    return { weapon, index, group, mode, held, bears, target, firing };
  });
}

/** Every fitted gun under Aim per gun with the Auto guns on the auto-aim's hostile: what the renderer and the audio read. */
export function pilotGuns(content: Content, state: GameState, stats: ShipStats, aim: AimInput, live: boolean): ManualGun[] {
  return manualGuns(content, state, stats, aim, live, aimedHostile(content, state, aim), autoFireHostile(content, state));
}

/** The guns firing on one hostile this tick (in slot order), out of `manualGuns`. */
export function manualGunsOn(guns: readonly ManualGun[], enemyId: string): FittedWeapon[] {
  return guns.filter((g) => g.firing && g.target?.id === enemyId).map((g) => g.weapon);
}

/** Does a manual gun put a round out on this tick (its cadence and the combat step's stagger)? */
export function manualShot(g: ManualGun, tick: number, stagger: number): boolean {
  return g.firing && firesOn(g.weapon.def, tick, g.index * stagger);
}

/**
 * B. Aim stick (M7-COMBAT-STYLES, docs/design/combat-variants-2026-12.md): on a touch screen FIRE is a second stick. A
 * drag points the guns from the ship; the aim point sits on the drag's line at the reach of the longest gun, unless a
 * hostile (or a part, a limb being one) lies near that line within reach, when the aim snaps onto it. Pure: the app
 * feeds the result to the same `SetAim` and `FireGroups` commands the PC mouse uses, so the combat rules do not change.
 */

/** How far off the drag's line (radians, past the hostile's own size seen from the ship) a hostile still takes the aim: about 11 degrees. */
export const STICK_SNAP_RADIANS = 0.2;
/** The aim point's distance with no gun to measure by (a ship with only missile racks or none). */
export const STICK_REACH_DEFAULT = 200;
/** A tap on the aim stick fires this long a burst at the target, counted from the lift (0.6 s). */
export const STICK_BURST_TICKS = Math.round(0.6 * SIM_HZ);

/** Where the aim stick points: the point, and the hostile it snapped onto (null: open space along the line). */
export interface StickAim {
  readonly x: number;
  readonly y: number;
  readonly snapped: string | null;
}

/** The reach the aim stick measures by: the longest gun's range (not a missile rack's), else the default. */
export function stickReach(stats: Pick<ShipStats, 'weapons'>): number {
  let reach = 0;
  for (const w of stats.weapons) if (w.def.missile === null && w.def.range > reach) reach = w.def.range;
  return reach > 0 ? reach : STICK_REACH_DEFAULT;
}

/**
 * The aim for a drag of (dx, dy) on the aim stick (screen and world share their axes: x east, y south). The hostile
 * snapped onto is the one within `reach` (plus its size) and inside the snap angle whose edge is closest to the line,
 * the nearer first on a tie, then by id, so the same drag always gives the same aim. Null for a drag with no direction
 * or a non-finite one.
 */
export function stickAim(content: Content, state: Pick<GameState, 'ship' | 'encounter'>, reach: number, dx: number, dy: number): StickAim | null {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(reach) || reach <= 0) return null;
  const len = Math.hypot(dx, dy);
  if (len === 0) return null;
  const ux = dx / len;
  const uy = dy / len;
  let best: EnemyState | null = null;
  let bestOff = Infinity;
  let bestD = Infinity;
  for (const e of hostiles(state as GameState)) {
    if (e.hull <= 0) continue;
    const r = (content.enemies.get(e.def)?.collisionRadius ?? 0) + RETICLE_SLACK;
    const ex = e.x - state.ship.x;
    const ey = e.y - state.ship.y;
    const d = Math.hypot(ex, ey);
    if (d === 0 || d > reach + r) continue;
    const angle = Math.acos(Math.max(-1, Math.min(1, (ex * ux + ey * uy) / d)));
    // Off the line by its edge, not its centre: a big hull takes a wider aim.
    const off = Math.max(0, angle - Math.asin(Math.min(1, r / d)));
    if (off > STICK_SNAP_RADIANS) continue;
    if (off < bestOff || (off === bestOff && (d < bestD || (d === bestD && best !== null && e.id < best.id)))) {
      best = e;
      bestOff = off;
      bestD = d;
    }
  }
  if (best !== null) return { x: best.x, y: best.y, snapped: best.id };
  return { x: state.ship.x + ux * reach, y: state.ship.y + uy * reach, snapped: null };
}

/**
 * F. Let go to shoot (M7-COMBAT-STYLES, docs/design/combat-variants-2026-12.md; after Archero): the guns fire on their
 * own at the target, but only while the pilot is not steering. Push the stick (or hold a steering key) and the guns hold;
 * let go and, after a short beat, they fire. Pure: the app keeps the tick of the last steer and feeds the result to
 * the same `SetAim` and `FireGroups` commands, so nothing is saved and the combat rules do not change.
 */

/** The beat after letting go before the guns open up (0.2 s): a brush of the stick between dodges does not fire. */
export const LET_GO_BEAT_TICKS = Math.round(0.2 * SIM_HZ);

/**
 * How far the stick must be pushed to count as steering under Let go to shoot (share of full). A nudge under it turns
 * the nose (with the brake on, the ship turns in place) and keeps the guns firing, so you can line up a shot; a real
 * push flies and holds them. Tuned on the balance harness (tools/balance/styles.ts): counting every touch held the
 * guns whenever the nose followed a circling raider, and F took three times as long as Hold to fire.
 */
export const STEER_PUSH = 0.35;

/** Is the pilot steering? The stick pushed past `STEER_PUSH`, or a steering key held (full push). Brake is not steering. */
export function steering(thrust: { readonly x: number; readonly y: number }): boolean {
  return Number.isFinite(thrust.x) && Number.isFinite(thrust.y) && Math.hypot(thrust.x, thrust.y) >= STEER_PUSH;
}

/**
 * May the guns fire under Let go to shoot this tick? Not steering, and the beat has passed since the last tick the
 * pilot steered (`lastSteerTick`, null when they have not steered yet). A last steer in the future (a fight restarted
 * with a new clock) counts as none.
 */
export function letGoFires(steeringNow: boolean, lastSteerTick: number | null, tick: number): boolean {
  if (steeringNow) return false;
  if (lastSteerTick === null || lastSteerTick > tick) return true;
  return tick - lastSteerTick >= LET_GO_BEAT_TICKS;
}

/**
 * What Let go to shoot fires at: the hands-on pick (`handsOnHostile`), only while it is fighting you, alive and not
 * knocked out. Opening fire on a patrol that is not after you stays a choice (Hold to fire), and a disabled prize is not
 * shot to pieces.
 */
export function letGoHostile(content: Content, state: GameState): EnemyState | null {
  const e = handsOnHostile(content, state);
  if (e === null || e.hull <= 0 || state.tick < e.disabledUntilTick || state.dockedAt !== null || state.dialogue !== null) return null;
  const def = content.enemies.get(e.def);
  return def !== undefined && engages(def, e, state) ? e : null;
}
