import { arcsContain } from './arc-set.ts';
import { relativeBearing, slotHardpoint } from './arcs.ts';
import type { Content } from './content-types.ts';
import { firesOn } from './damage.ts';
import { hostiles } from './hostiles.ts';
import type { EnemyState, GameState } from './state.ts';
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
 * The group a fitted weapon fires with: a missile rack is a missile; a port mount fires left and a starboard mount
 * right; a fixed forward mount is a nose gun on the centre line (it fires along the keel, wherever its barrel sits); a
 * turret takes the side its hardpoint is on (its x on the hull, the ship facing north), or the centre on the line.
 */
export function weaponGroup(content: Content, state: Pick<GameState, 'hullId' | 'openedSpots'>, weapon: FittedWeapon): WeaponGroup {
  if (weapon.def.missile !== null) return 'missiles';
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

/** One fitted gun under manual aim this tick. */
export interface ManualGun {
  readonly weapon: FittedWeapon;
  /** Fitting index (the combat step's stagger and the battle sim's tally use it). */
  readonly index: number;
  readonly group: WeaponGroup;
  /** Its group is held down. */
  readonly held: boolean;
  /** The reticle is inside the gun's own arcs: it can bear on it. */
  readonly bears: boolean;
  /** The hostile its shots go to (the aimed one, inside this gun's range), or null: it fires into open space. */
  readonly target: EnemyState | null;
  /** It is firing this tick: held, bearing, guns live, in flight; a missile rack also needs a hostile to lock. */
  readonly firing: boolean;
}

/**
 * Every fitted gun under the pilot's aim, in slot order: its group, whether it is held and bears on the reticle, what it
 * would hit, and whether it fires. `live`: the guns may fire at all (src/domain/combat.ts `gunsLive`, passed in so
 * this module does not import the combat step). The combat step, the renderer and the audio all read this.
 */
export function manualGuns(content: Content, state: Pick<GameState, 'ship' | 'encounter' | 'hullId' | 'openedSpots' | 'dockedAt'>, stats: ShipStats, aim: AimInput, live: boolean, aimed: EnemyState | null = aimedHostile(content, state, aim)): ManualGun[] {
  const bearing = relativeBearing(state.ship.heading, state.ship.x, state.ship.y, aim.x, aim.y);
  const distance = aimed === null ? Infinity : Math.hypot(aimed.x - state.ship.x, aimed.y - state.ship.y);
  return stats.weapons.map((weapon, index) => {
    const group = weaponGroup(content, state, weapon);
    const held = aim.held.includes(group);
    const bears = arcsContain(weapon.arcs, bearing);
    const target = aimed !== null && distance <= weapon.def.range ? aimed : null;
    const firing = held && bears && live && state.dockedAt === null && (weapon.def.missile === null || target !== null);
    return { weapon, index, group, held, bears, target, firing };
  });
}

/** The guns firing on one hostile this tick (in slot order), out of `manualGuns`. */
export function manualGunsOn(guns: readonly ManualGun[], enemyId: string): FittedWeapon[] {
  return guns.filter((g) => g.firing && g.target?.id === enemyId).map((g) => g.weapon);
}

/** Does a manual gun put a round out on this tick (its cadence and the combat step's stagger)? */
export function manualShot(g: ManualGun, tick: number, stagger: number): boolean {
  return g.firing && firesOn(g.weapon.def, tick, g.index * stagger);
}
