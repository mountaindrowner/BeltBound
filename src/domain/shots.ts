import { SIM_HZ } from './clock.ts';
import type { CombatRulesDef, WeaponDef } from './content-types.ts';
import { HOSTILE_GUN_BEAT } from './arcs.ts';
import type { MissPass } from './accuracy.ts';
import type { ShipSystemsState, ShotState } from './state.ts';

/**
 * Projectiles (M7-COMBAT-PROJECTILES; owner, 2026-12-13: "projectiles should have longer more obvious framerates and not
 * fly to fast, thy should all travel far and lose damage the farther it is near the edges").
 *
 * Every gun shot is a projectile in the simulation. Its hit or miss and its damage are decided when it is fired, by the
 * same stateless roll and accuracy model as before (src/domain/accuracy.ts), so a dodge through a telegraph, a phase
 * screen or a strafe across the line works exactly as it did; the shot is then kept in flight (`ShipSystemsState.shots`)
 * and lands when it arrives: `arriveTick`, from the distance and the gun's `shotSpeed` (content/modules.json; hostile
 * guns at content/combat.json `projectiles.hostileSpeed`). A hit is aimed where the target will be, led by its velocity
 * when fired, so a slow shot meets a moving ship; a miss is aimed beside it (`MissPass`) and flies on. A miss, or a hit
 * whose target is gone (destroyed, jumped, docked), flies on in a straight line to its gun's reach and is gone.
 *
 * Reach and falloff: a gun's `range` is its full-damage range; it fires out to `reachPermille` of it (its reach) and its
 * damage falls in a straight line from full at `range` to `falloffFloorPermille` at the reach, judged on the distance
 * when it is fired. Missile racks keep their own flight (src/domain/combat.ts) and their range.
 *
 * A gun with no cadence (the plasma lance, and hostile beams as since M6-COMBAT-04) fires one shot a beat
 * (`HOSTILE_GUN_BEAT` ticks) at the same damage per second, so every drawn shot is a real one.
 *
 * Pure: integer maths where it decides anything, no randomness.
 */

/** Shots kept in flight in a sector at once (oldest flying-on shots go first, then the oldest of all). */
export const MAX_SHOTS = 128;

/** Ticks between a gun's shots: its cadence, or one beat for a gun with none (a lance). */
export function shotEvery(weapon: Pick<WeaponDef, 'cadenceTicks'>): number {
  return weapon.cadenceTicks > 1 ? weapon.cadenceTicks : HOSTILE_GUN_BEAT;
}

/** Does this gun put a shot out on `tick`? `offset` staggers several guns of one ship (the combat step's GUN_STAGGER). */
export function shotOn(weapon: Pick<WeaponDef, 'cadenceTicks'>, tick: number, offset = 0): boolean {
  return (tick + offset) % shotEvery(weapon) === 0;
}

/** How fast a gun's shots fly, units a second: its own `shotSpeed`, else the hostile shot speed. */
export function shotSpeedOf(rules: Pick<CombatRulesDef, 'projectiles'>, weapon: Pick<WeaponDef, 'shotSpeed'>): number {
  return weapon.shotSpeed ?? rules.projectiles.hostileSpeed;
}

/** How far a gun fires: its reach past its full-damage range (a missile rack: its range). */
export function gunReach(rules: Pick<CombatRulesDef, 'projectiles'>, weapon: Pick<WeaponDef, 'range' | 'missile'>): number {
  if (weapon.missile !== null) return weapon.range;
  return Math.floor((weapon.range * rules.projectiles.reachPermille) / 1000);
}

/**
 * The share of a shot's damage kept at `distance`, permille: full to the gun's range, then falling in a straight line to
 * the floor at its reach (and held at the floor past it). Non-finite distances read as point-blank.
 */
export function falloffPermille(rules: Pick<CombatRulesDef, 'projectiles'>, weapon: Pick<WeaponDef, 'range' | 'missile'>, distance: number): number {
  if (!Number.isFinite(distance) || distance <= weapon.range) return 1000;
  const reach = gunReach(rules, weapon);
  const floor = rules.projectiles.falloffFloorPermille;
  if (reach <= weapon.range || distance >= reach) return floor;
  return 1000 - Math.floor(((1000 - floor) * (distance - weapon.range)) / (reach - weapon.range));
}

/** A shot's damage at `distance`: `base` milli-points times the falloff share. */
export function fallenOff(rules: Pick<CombatRulesDef, 'projectiles'>, weapon: Pick<WeaponDef, 'range' | 'missile'>, base: number, distance: number): number {
  const share = falloffPermille(rules, weapon, distance);
  return share === 1000 ? base : Math.floor((base * share) / 1000);
}

/**
 * Seconds until a shot at `speed` from (ox, oy) meets a target at (x, y) moving at (vx, vy): the first positive time it
 * can, else the time to where the target is now (a target running faster than the shot). Never negative or non-finite.
 */
export function interceptSeconds(ox: number, oy: number, target: { readonly x: number; readonly y: number; readonly vx: number; readonly vy: number }, speed: number): number {
  const dx = target.x - ox;
  const dy = target.y - oy;
  const vx = Number.isFinite(target.vx) ? target.vx : 0;
  const vy = Number.isFinite(target.vy) ? target.vy : 0;
  const s = Math.max(1, Number.isFinite(speed) ? speed : 1);
  const straight = Math.hypot(dx, dy) / s;
  const a = vx * vx + vy * vy - s * s;
  const b = 2 * (dx * vx + dy * vy);
  const c = dx * dx + dy * dy;
  let t: number;
  if (Math.abs(a) < 1e-9) t = b < 0 ? -c / b : -1;
  else {
    const disc = b * b - 4 * a * c;
    if (disc < 0) t = -1;
    else {
      const r = Math.sqrt(disc);
      const t1 = (-b - r) / (2 * a);
      const t2 = (-b + r) / (2 * a);
      t = Math.min(t1, t2) > 0 ? Math.min(t1, t2) : Math.max(t1, t2);
    }
  }
  // Never lead further than three times the straight flight: a near-miss of the maths should not send a shot astray.
  return Number.isFinite(t) && t > 0 ? Math.min(t, straight * 3 + 1) : straight;
}

/**
 * How far from `from` (the firing ship's middle) a shot at `speed` leaving `origin` meets the target, led by its velocity:
 * the distance its damage falls off over (`fallenOff`). A target running from the gun is struck farther out than it was
 * fired at, so a shot sent at the edge of a gun's range at a ship opening it lands weaker.
 */
export function ledDistance(from: { readonly x: number; readonly y: number }, origin: { readonly x: number; readonly y: number }, at: { readonly x: number; readonly y: number; readonly vx: number; readonly vy: number }, speed: number): number {
  const t = interceptSeconds(origin.x, origin.y, at, speed);
  const vx = Number.isFinite(at.vx) ? at.vx : 0;
  const vy = Number.isFinite(at.vy) ? at.vy : 0;
  return Math.hypot(at.x + vx * t - from.x, at.y + vy * t - from.y);
}

/** Ticks a shot at `speed` takes to fly `distance`, at least one. */
export function flightTicksOf(distance: number, speed: number): number {
  return Math.max(1, Math.ceil((Math.max(0, distance) / Math.max(1, speed)) * SIM_HZ));
}

/** A shot being fired: everything but its id. */
export type ShotOut = Omit<ShotState, 'id'>;

/** What a shot is fired with. */
export interface ShotSpec {
  readonly from: string;
  readonly target: string;
  readonly gun: number;
  readonly weapon: string;
  /** Where it leaves (the gun's hardpoint). */
  readonly origin: { readonly x: number; readonly y: number };
  /** The target as fired at: where it is, how it moves (units a second), its collision radius. */
  readonly at: { readonly x: number; readonly y: number; readonly vx: number; readonly vy: number; readonly radius: number };
  readonly speed: number;
  /** How far it flies before it is gone (its gun's reach), from where it leaves. */
  readonly reach: number;
  readonly tick: number;
  /** Null: a hit. Else the way it misses. */
  readonly miss: MissPass | null;
  readonly damage: number;
  readonly profile: Pick<WeaponDef, 'type' | 'hullPermille' | 'shieldPermille' | 'disablePermille'>;
}

/**
 * A shot leaving its gun: aimed at where the target will be (led by its velocity), at its near edge for a hit, or beside
 * it for a miss (its collision radius plus 6 to the left or right of the line of fire, or just across it going over or
 * under, as the renderer draws a miss since M6-COMBAT-04). It arrives as it reaches that point, and is gone at its gun's
 * reach (a miss flies at least 24 past the point it passes).
 */
export function aimShot(spec: ShotSpec): ShotOut {
  const { origin, at, speed } = spec;
  const t = interceptSeconds(origin.x, origin.y, at, speed);
  const vx = Number.isFinite(at.vx) ? at.vx : 0;
  const vy = Number.isFinite(at.vy) ? at.vy : 0;
  const px = at.x + vx * t;
  const py = at.y + vy * t;
  const d = Math.hypot(px - origin.x, py - origin.y);
  const ux = d > 0 ? (px - origin.x) / d : 0;
  const uy = d > 0 ? (py - origin.y) / d : -1;
  const radius = Math.max(0, Number.isFinite(at.radius) ? at.radius : 0);
  let ax: number;
  let ay: number;
  if (spec.miss === null) {
    // The near edge of the target where it will be.
    const run = Math.max(0, d - radius);
    ax = origin.x + ux * run;
    ay = origin.y + uy * run;
  } else {
    // Left of the line of fire as the shooter looks down it (y grows down the screen); over and under cross near the middle.
    const level = spec.miss === 'left' || spec.miss === 'right';
    const side = spec.miss === 'left' || spec.miss === 'over' ? 1 : -1;
    const clearance = radius + 6;
    const off = level ? Math.max(4, clearance) : Math.max(2, Math.round(clearance * 0.2));
    ax = px + uy * off * side;
    ay = py - ux * off * side;
  }
  const run = Math.hypot(ax - origin.x, ay - origin.y);
  const arriveTick = spec.tick + flightTicksOf(run, speed);
  const flown = Math.max(spec.reach, spec.miss === null ? run : run + 24);
  const endTick = Math.max(arriveTick + 1, spec.tick + flightTicksOf(flown, speed));
  return {
    from: spec.from,
    target: spec.target,
    gun: spec.gun,
    weapon: spec.weapon,
    x: origin.x,
    y: origin.y,
    ax,
    ay,
    tx: at.x,
    ty: at.y,
    speed,
    firedTick: spec.tick,
    arriveTick,
    endTick,
    hit: spec.miss === null,
    pass: spec.miss,
    passed: false,
    damage: spec.damage,
    type: spec.profile.type,
    hullPermille: spec.profile.hullPermille,
    shieldPermille: spec.profile.shieldPermille,
    disablePermille: spec.profile.disablePermille,
  };
}

/**
 * Where a shot is at `tick` (fractional for a drawn frame): along its straight line from where it left through its aim
 * point, at its speed, held at the point it is gone at. For a renderer and tests; the simulation needs only the ticks.
 */
export function shotPoint(shot: Pick<ShotState, 'x' | 'y' | 'ax' | 'ay' | 'speed' | 'firedTick' | 'endTick'>, tick: number): { x: number; y: number } {
  const d = Math.hypot(shot.ax - shot.x, shot.ay - shot.y);
  if (!(d > 0)) return { x: shot.x, y: shot.y };
  const age = Math.max(0, Math.min(shot.endTick, tick) - shot.firedTick);
  const along = (shot.speed * age) / SIM_HZ;
  return { x: shot.x + ((shot.ax - shot.x) / d) * along, y: shot.y + ((shot.ay - shot.y) / d) * along };
}

/** Put shots into the air, each with the next serial; past MAX_SHOTS the oldest shots flying on give way first, then the oldest. */
export function addShots(systems: ShipSystemsState, shots: readonly ShotOut[]): ShipSystemsState {
  if (shots.length === 0) return systems;
  let next = systems.nextShot;
  const added: ShotState[] = shots.map((s) => ({ id: `shot.${next++}`, ...s }));
  let all = [...systems.shots, ...added];
  while (all.length > MAX_SHOTS) {
    const spent = all.findIndex((s) => !s.hit);
    all = spent >= 0 ? [...all.slice(0, spent), ...all.slice(spent + 1)] : all.slice(1);
  }
  return { ...systems, shots: all, nextShot: next };
}

/** A hit that cannot land (its target is gone), or a shot at nothing: it flies on to its reach, with no event. */
export function flyOn<T extends ShotOut>(shot: T): T {
  return { ...shot, hit: false, pass: null, passed: true };
}
