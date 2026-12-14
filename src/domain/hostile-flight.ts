import { SIM_HZ, STEP_SECONDS } from './clock.ts';
import type { Content, EnemyDef, HullDef, SectorDef, StrafeDef } from './content-types.ts';
import { edgeBounds } from './edge.ts';
import { driftSide, headingOf, normalizeAngle, sideKick, stepShip, type FlightProfile } from './flight.ts';
import { obstaclesOf } from './hostiles.ts';
import { resolveCollisions, type CollisionWorld } from './sector.ts';
import type { EnemyState, GameState } from './state.ts';
import { hullProfile } from './stats.ts';
import { CHARGE } from './volley.ts';

/**
 * Hostile ships fly like a player would (M7-AI-FLIGHT; owner, 2026-12-13: "ai ships shouldnt be able to strafe unless
 * they have special equipment to do so, they should fly like a player would"). Pure and deterministic.
 *
 * - **The same flight step as yours.** A hostile flying a hull (its sprite is a hull's) is moved by `stepShip`
 *   (src/domain/flight.ts) with that hull's handling at the hostile's own top speed (`hullProfile`, src/domain/stats.ts):
 *   the hull's turn rate and turn ramp, thrust along the nose only, the brake, momentum kept through a turn. Its pilot
 *   (`steer`) only picks a heading, a throttle and the brake each tick, as your stick does. It moves sideways only by
 *   drifting, never by direct lateral thrust.
 * - **Side thrusters only with the equipment.** A hostile whose hull has side thrusters (`HullDef.strafe`) or whose
 *   definition gives it its own (`EnemyDef.strafe`) kicks across its nose like your STRAFE (`sideKick`: same kick, held
 *   to its top speed, then the same cooldown), and only for a reason (`strafeChoice`): your charged volley is about to go,
 *   your nose is on it while you fire, or it slips aside as it breaks off an attack run. Never a continuous slide.
 * - **What it flies.** Closing: nose on the target, full thrust. Attacking with guns that swing (turret, broadside, side,
 *   all round): a circle round the target at 70% of its gun range, nose leading, so a broadside shows its flank and a
 *   turret fires across. Attacking with a fixed forward gun: attack runs (`runPhase`), nose on the target to fire, break
 *   off past it, extend, come about. A ram lines up while braking in its charge, then drives down its nose. Fleeing: nose
 *   away, at its flee speed. Disabled: dead in space where it was knocked out (as before: a boarding prize holds still). Rocks ahead are steered round (`avoid`); a collision
 *   still slides it along the rock as before (`resolveCollisions`).
 * - **Exempt.** Creatures, fauna and constructs (the Glassmother and its limbs, beacons, vault sentries) have no hull and
 *   keep their own movement (src/domain/combat.ts, fauna.ts, falserocks.ts, parts.ts, vaults.ts).
 */

/** How fast a ram run builds to its ram speed: seconds (a hard burn, so the run keeps its old reach). */
export const RAM_SPOOL_SECONDS = 0.25;

/** The pilot's numbers (the lead's, tuned on the balance harness and the boss tests; the owner may overrule). */
export const PILOT = Object.freeze({
  /** The circle it flies round a target with swinging guns, as a share of its gun range (as before). */
  orbitShare: 0.7,
  /** The most lead it gives a moving target when closing: seconds (more, and the chapter 4.3 pacifist run fills its lock). */
  leadSeconds: 1,
  /**
   * An attack run comes about at this share of gun range (or, charging or firing, once past `aboutAfterBreaks` times its
   * break distance), breaks off inside the larger of `breakShare` of range and both ships' sizes plus `breakMargin` (or, its
   * volley spent, inside `earlyBreakShare` of range), and eases off to no less than `runFloorShare` of top speed while it fires.
   */
  turnInShare: 0.85,
  /** It breaks this many seconds of its closing speed early, and brakes through the break while still closing faster than `aboutBrakeShare` of top speed, so its momentum does not carry it into you. */
  breakLeadSeconds: 0.4,
  aboutAfterBreaks: 1.6,
  breakShare: 0.35,
  breakMargin: 25,
  earlyBreakShare: 0.75,
  runFloorShare: 0.15,
  /** It starts easing off for the run this far out, as a share of gun range (it needs room to slow down). */
  easeInShare: 1,
  /** Coming about faster than this share of top speed with the target more than this many degrees off the nose: brake through the turn. */
  aboutBrakeShare: 0.5,
  aboutBrakeDegrees: 75,
  /** Inbound while the target is within this many degrees of the nose; the break turns this far off the target. */
  inboundDegrees: 100,
  breakDegrees: 115,
  /**
   * Extending slower than this share of top speed, clear of the target (pinned on a rock or the sector's edge): turn back
   * in. The same share of opening speed: flying away from a target that keeps pace on its tail, it turns and fights.
   */
  stalledShare: 0.45,
  /** Flying away: its course within this many degrees of straight away from the target (for being tailed). */
  tailedDegrees: 45,
  /** Looking ahead for rocks: this far plus a second and a fifth of its speed; passing them this far clear. */
  lookBase: 30,
  lookSeconds: 1.2,
  clearance: 10,
  /** Over the speed it wants by this much: brake; under it by this much: full thrust; between: a touch to steer by. */
  brakeOver: 6,
  thrustUnder: 2,
  steerThrottle: 0.06,
  /** Its strafe reasons: your volley charged this long, your nose this close on it (degrees) and this near, firing. */
  volleyHeldTicks: CHARGE.bandFrom - 3,
  noseDegrees: 12,
  noseRange: 350,
  volleyRange: 420,
  /** Your shot at it counts as firing on it for this long. */
  fireMemoryTicks: 15,
});

const DEG = Math.PI / 180;

/** What a hostile's pilot asks of its ship this tick, as a stick would: a heading, a throttle 0..1, the brake. */
export interface Steer {
  readonly heading: number;
  readonly throttle: number;
  readonly brake: boolean;
  /** A ram run: thrust down the nose at ram speed, the burn spooled hard. */
  readonly ram: boolean;
}

/** What the fight asks of it this tick (the mode is decided in combat.ts, as before). */
export interface FlightOrders {
  readonly mode: 'approach' | 'attack' | 'flee' | 'drift';
  /** What it flies at (approach, attack) or away from (flee). */
  readonly tx: number;
  readonly ty: number;
  /** How that target is moving (u/s), so closing in it heads where the target will be, as a pilot leads a chase. */
  readonly tvx: number;
  readonly tvy: number;
  /** How big the target is (its collision radius): an attack run breaks off before the two ships overlap. */
  readonly targetRadius: number;
  /** Its top speed now (phase, engines), its flee speed, and its gun range now. */
  readonly top: number;
  readonly fleeTop: number;
  readonly range: number;
  /** A ram phase's speed (percent of top), or null; where it is in its rhythm; a boss regrouping keeps station. */
  readonly ram: { readonly speedPercent: number } | null;
  readonly cycle: number;
  readonly rhythm: { readonly charge: number; readonly fire: number };
  readonly regrouping: boolean;
}

const HULL_OF = new WeakMap<ReadonlyMap<string, HullDef>, Map<string, HullDef | null>>();

/** The hull a hostile flies (its sprite is that hull's), or null: a creature, a construct, or art that is no hull. */
export function flownHull(content: Pick<Content, 'hulls'>, def: Pick<EnemyDef, 'id' | 'sprite' | 'creature' | 'construct'>): HullDef | null {
  if (def.creature || def.construct) return null;
  let known = HULL_OF.get(content.hulls);
  if (known === undefined) {
    known = new Map();
    HULL_OF.set(content.hulls, known);
  }
  const key = `${def.id}\u0000${def.sprite}`;
  const cached = known.get(key);
  if (cached !== undefined) return cached;
  let hull: HullDef | null = null;
  for (const h of content.hulls.values()) {
    if (h.sprite === def.sprite) {
      hull = h;
      break;
    }
  }
  known.set(key, hull);
  return hull;
}

/** Does this hostile fly like a player (a hull under it)? Creatures, fauna and constructs keep their own movement. */
export function fliesLikeAShip(content: Pick<Content, 'hulls'>, def: Pick<EnemyDef, 'id' | 'sprite' | 'creature' | 'construct'>): boolean {
  return flownHull(content, def) !== null;
}

/** Its side thrusters: its own (`EnemyDef.strafe`), else its hull's, else none. Exempt hostiles have none. */
export function hostileThrusters(content: Pick<Content, 'hulls'>, def: Pick<EnemyDef, 'id' | 'sprite' | 'creature' | 'construct' | 'strafe'>): StrafeDef | null {
  const hull = flownHull(content, def);
  if (hull === null) return null;
  return def.strafe ?? hull.strafe;
}

/** Its handling at `top` speed: its hull's (the player's numbers), or a ram run's hard burn. */
export function hostileProfile(hull: HullDef, top: number, ram: { readonly speedPercent: number } | null = null): FlightProfile {
  const base = hullProfile(hull.turning, top);
  if (ram === null) return base;
  const runSpeed = (top * ram.speedPercent) / 100;
  return { ...base, maxSpeed: runSpeed, acceleration: Math.max(base.acceleration, runSpeed / RAM_SPOOL_SECONDS) };
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** Heading (0 = north, clockwise) from (x, y) to (tx, ty). */
function bearingTo(x: number, y: number, tx: number, ty: number): number {
  return Math.atan2(tx - x, -(ty - y));
}

/**
 * Throttle and brake to hold `want` u/s with a top speed of `top`: brake over it; full thrust under it, or at its top
 * speed (the flight step holds it there, as it holds yours with the stick pushed full); a touch to steer by between.
 */
export function cruise(speed: number, want: number, top: number): { throttle: number; brake: boolean } {
  if (speed > want + PILOT.brakeOver) return { throttle: PILOT.steerThrottle, brake: true };
  if (speed < want - PILOT.thrustUnder || want >= top) return { throttle: 1, brake: false };
  return { throttle: PILOT.steerThrottle, brake: false };
}

/**
 * A heading that clears the nearest rock (or station, contact, claim) on the way: unchanged when nothing within its
 * look-ahead lies across the line, else the nearer of the two headings that pass it `PILOT.clearance` clear. Nothing
 * beyond `reach` (the target is nearer) counts.
 */
export function avoid(x: number, y: number, heading: number, radius: number, speed: number, obstacles: readonly { readonly x: number; readonly y: number; readonly radius: number }[], reach: number): number {
  const look = PILOT.lookBase + Math.max(0, speed) * PILOT.lookSeconds;
  const dx = Math.sin(heading);
  const dy = -Math.cos(heading);
  let best: { ox: number; oy: number; clear: number } | null = null;
  let bestT = Infinity;
  for (const o of obstacles) {
    const ox = o.x - x;
    const oy = o.y - y;
    const t = ox * dx + oy * dy;
    if (t <= 0 || t > look + o.radius || t > reach) continue;
    const clear = o.radius + radius + PILOT.clearance;
    if (Math.abs(ox * dy - oy * dx) >= clear) continue;
    if (t < bestT) {
      bestT = t;
      best = { ox, oy, clear };
    }
  }
  if (best === null) return heading;
  const d = Math.hypot(best.ox, best.oy);
  const centre = Math.atan2(best.ox, -best.oy);
  const off = d <= best.clear ? Math.PI / 2 : Math.asin(best.clear / d);
  const a = normalizeAngle(centre + off);
  const b = normalizeAngle(centre - off);
  return Math.abs(normalizeAngle(a - heading)) <= Math.abs(normalizeAngle(b - heading)) ? a : b;
}

/** Where a fixed-gun hostile is in its attack run: running in on the target, breaking off past it, extending, coming about. */
export type RunPhase = 'run' | 'break' | 'extend' | 'about';

/**
 * The attack run (a fixed forward gun: the nose must be on the target to fire), from where the target sits off the nose,
 * how far it is and where the hostile is in its rhythm. No saved state: the heading is the memory.
 * - **Inbound** (target within `inboundDegrees` of the nose): run in; inside the break distance, or once its volley is
 *   spent (repositioning) inside `earlyBreakShare` of its range, break off.
 * - **Outbound:** extend on the same course, and come about (turn back in) at the turn-in distance, or once clear of the
 *   target while it charges or fires (so the nose is back on for the volley), or when stalled (pinned on a rock or the
 *   sector's edge), or when tailed (flying away, the target keeps pace behind it, so extending gains nothing).
 */
export function runPhase(enemy: Pick<EnemyState, 'x' | 'y' | 'heading' | 'vx' | 'vy'>, def: Pick<EnemyDef, 'collisionRadius'>, o: Pick<FlightOrders, 'tx' | 'ty' | 'tvx' | 'tvy' | 'range' | 'top' | 'cycle' | 'rhythm' | 'targetRadius'>): RunPhase {
  const dist = Math.hypot(o.tx - enemy.x, o.ty - enemy.y);
  const rel = normalizeAngle(bearingTo(enemy.x, enemy.y, o.tx, o.ty) - enemy.heading);
  const closing = dist > 0 ? Math.max(0, (enemy.vx * (o.tx - enemy.x) + enemy.vy * (o.ty - enemy.y)) / dist) : 0;
  const breakAt = breakDistance(def, o) + closing * PILOT.breakLeadSeconds;
  const repositioning = o.cycle >= o.rhythm.charge + o.rhythm.fire;
  if (Math.abs(rel) < PILOT.inboundDegrees * DEG) return dist < breakAt || (repositioning && dist < o.range * PILOT.earlyBreakShare) ? 'break' : 'run';
  if (dist >= o.range * PILOT.turnInShare) return 'about';
  if (tailed(enemy, o, dist)) return 'about';
  if (dist <= breakAt * PILOT.aboutAfterBreaks) return 'extend';
  return !repositioning || Math.hypot(enemy.vx, enemy.vy) < o.top * PILOT.stalledShare ? 'about' : 'extend';
}

/**
 * Tailed: its course is straight away from the target (within `tailedDegrees`) and yet the gap opens slower than
 * `stalledShare` of its top speed, because the target follows (or its engines are knocked out). Extending gains nothing.
 */
function tailed(enemy: Pick<EnemyState, 'x' | 'y' | 'vx' | 'vy'>, o: Pick<FlightOrders, 'tx' | 'ty' | 'tvx' | 'tvy' | 'top'>, dist: number): boolean {
  const speed = Math.hypot(enemy.vx, enemy.vy);
  if (dist <= 0 || speed <= 0) return false;
  const ax = (enemy.x - o.tx) / dist;
  const ay = (enemy.y - o.ty) / dist;
  if ((enemy.vx * ax + enemy.vy * ay) / speed < Math.cos(PILOT.tailedDegrees * DEG)) return false;
  const tvx = Number.isFinite(o.tvx) ? o.tvx : 0;
  const tvy = Number.isFinite(o.tvy) ? o.tvy : 0;
  return (enemy.vx - tvx) * ax + (enemy.vy - tvy) * ay < o.top * PILOT.stalledShare;
}

/** How close an attack run comes before it breaks off: the larger of `breakShare` of its range and both sizes plus `breakMargin`. */
function breakDistance(def: Pick<EnemyDef, 'collisionRadius'>, o: Pick<FlightOrders, 'range' | 'targetRadius'>): number {
  const size = Number.isFinite(o.targetRadius) ? Math.max(0, o.targetRadius) : 0;
  return Math.max(def.collisionRadius + size + PILOT.breakMargin, o.range * PILOT.breakShare);
}

/**
 * The speed an attack run wants: through its charge and volley, from `easeInShare` of its range, it eases off so the closing takes the
 * rest of the volley (the guns stay on longer), never under `runFloorShare` of its top speed; otherwise flat out.
 */
function runSpeed(def: Pick<EnemyDef, 'collisionRadius'>, o: Pick<FlightOrders, 'range' | 'top' | 'cycle' | 'rhythm' | 'targetRadius'>, dist: number): number {
  const fireEnd = o.rhythm.charge + o.rhythm.fire;
  if (o.cycle >= fireEnd || dist >= o.range * PILOT.easeInShare) return o.top;
  const left = Math.max(1, fireEnd - o.cycle);
  return clamp(((dist - breakDistance(def, o)) / left) * SIM_HZ, o.top * PILOT.runFloorShare, o.top);
}

/** The side a break turns to: away from the side the target is on (target to starboard: break to port, -1). */
function breakSide(enemy: Pick<EnemyState, 'x' | 'y' | 'heading'>, tx: number, ty: number): -1 | 1 {
  return normalizeAngle(bearingTo(enemy.x, enemy.y, tx, ty) - enemy.heading) >= 0 ? -1 : 1;
}

/**
 * The circle round a target (guns that swing): the tangent plus a pull toward the ring at `orbitShare` of gun range, as
 * the old orbit; the way round follows its own motion (a side mount keeps its gun side in). The heading of that course.
 */
export function orbitHeading(enemy: Pick<EnemyState, 'x' | 'y' | 'vx' | 'vy'>, mount: string, tx: number, ty: number, range: number): number {
  const dx = tx - enemy.x;
  const dy = ty - enemy.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  // Toward the ring, undamped as before: a damped pull holds a boss tighter on the player and the boss fights run to their
  // twelve-minute cap (tried and measured, 2026-12-13), so the swing round the ring stays.
  const radial = clamp((dist - range * PILOT.orbitShare) / 40, -1, 1);
  // +1 flies with the target on its port side, -1 on its starboard side.
  const tangential = enemy.vx * -uy + enemy.vy * ux;
  const dir = mount === 'port' ? 1 : mount === 'starboard' ? -1 : tangential < -15 ? -1 : 1;
  return headingOf({ x: dir * -uy * 0.8 + ux * radial, y: dir * ux * 0.8 + uy * radial });
}

/**
 * Seconds until a chaser at `speed` can meet a target `rx, ry` away moving at `vx, vy` (the lead a pilot gives a chase),
 * capped at `PILOT.leadSeconds`; 0 for a still target, bad numbers or no speed. Pure.
 */
export function interceptSeconds(rx: number, ry: number, vx: number, vy: number, speed: number): number {
  if (![rx, ry, vx, vy, speed].every(Number.isFinite) || !(speed > 0)) return 0;
  const a = vx * vx + vy * vy - speed * speed;
  const b = 2 * (rx * vx + ry * vy);
  const c = rx * rx + ry * ry;
  if (c === 0 || vx * vx + vy * vy === 0) return 0;
  let t: number;
  if (Math.abs(a) < 1e-9) t = b < 0 ? -c / b : PILOT.leadSeconds;
  else {
    const disc = b * b - 4 * a * c;
    if (disc < 0) return PILOT.leadSeconds; // it cannot catch up: lead it as far as the cap
    const r1 = (-b - Math.sqrt(disc)) / (2 * a);
    const r2 = (-b + Math.sqrt(disc)) / (2 * a);
    const roots = [r1, r2].filter((r) => r > 0);
    t = roots.length === 0 ? PILOT.leadSeconds : Math.min(...roots);
  }
  return Math.max(0, Math.min(PILOT.leadSeconds, t));
}

/**
 * The pilot: what a hostile flying a hull asks of its ship this tick. `obstacles` are what it steers round. Pure.
 */
export function steer(def: Pick<EnemyDef, 'collisionRadius' | 'mount'>, enemy: Pick<EnemyState, 'x' | 'y' | 'heading' | 'vx' | 'vy'>, o: FlightOrders, obstacles: readonly { readonly x: number; readonly y: number; readonly radius: number }[]): Steer {
  const speed = Math.hypot(enemy.vx, enemy.vy);
  const dist = Math.hypot(o.tx - enemy.x, o.ty - enemy.y);
  const toward = bearingTo(enemy.x, enemy.y, o.tx, o.ty);
  const fly = (heading: number, want: number, reach = dist): Steer => ({ heading: avoid(enemy.x, enemy.y, heading, def.collisionRadius, speed, obstacles, reach), ...cruise(speed, want, want === o.fleeTop && o.mode === 'flee' ? o.fleeTop : o.top), ram: false });
  if (o.mode === 'drift') return { heading: enemy.heading, throttle: 0, brake: false, ram: false };
  if (o.mode === 'flee') return fly(normalizeAngle(toward + Math.PI), o.fleeTop, Infinity);
  if (o.mode === 'approach') {
    const t = interceptSeconds(o.tx - enemy.x, o.ty - enemy.y, o.tvx, o.tvy, Math.max(o.top, speed));
    return fly(bearingTo(enemy.x, enemy.y, o.tx + o.tvx * t, o.ty + o.tvy * t), o.top);
  }
  if (o.ram !== null && !o.regrouping) {
    // Lining up through its charge (the telegraph): braking, nose onto you. Then down that line at ram speed.
    if (o.cycle < o.rhythm.charge) return { heading: toward, throttle: PILOT.steerThrottle, brake: true, ram: false };
    if (o.cycle < o.rhythm.charge + o.rhythm.fire) return { heading: enemy.heading, throttle: 1, brake: false, ram: true };
    return fly(orbitHeading(enemy, def.mount.kind, o.tx, o.ty, o.range), o.top);
  }
  if (def.mount.kind !== 'fixed' || o.regrouping) return fly(orbitHeading(enemy, def.mount.kind, o.tx, o.ty, o.range), o.top);
  const phase = runPhase(enemy, def, o);
  if (phase === 'run') return fly(toward, runSpeed(def, o, dist));
  // Coming about with the target well behind: brake through the turn, as a pilot would, so it does not swing wide.
  if (phase === 'about') return speed > o.top * PILOT.aboutBrakeShare && Math.abs(normalizeAngle(toward - enemy.heading)) > PILOT.aboutBrakeDegrees * DEG ? { ...fly(toward, o.top), throttle: PILOT.steerThrottle, brake: true } : fly(toward, o.top);
  if (phase === 'break') {
    const away = fly(normalizeAngle(toward + breakSide(enemy, o.tx, o.ty) * PILOT.breakDegrees * DEG), o.top, Infinity);
    const closing = dist > 0 ? (enemy.vx * (o.tx - enemy.x) + enemy.vy * (o.ty - enemy.y)) / dist : 0;
    return closing > o.top * PILOT.aboutBrakeShare ? { ...away, throttle: PILOT.steerThrottle, brake: true } : away;
  }
  return fly(enemy.heading, o.top, Infinity);
}

/** The ship-like view of a hostile that the flight step takes. */
function asShip(enemy: EnemyState): { x: number; y: number; vx: number; vy: number; heading: number; throttle: number; spin: number } {
  return { x: enemy.x, y: enemy.y, vx: enemy.vx, vy: enemy.vy, heading: enemy.heading, throttle: enemy.throttle, spin: enemy.spin };
}

/**
 * One tick of flight for a hostile flying `hull`: an optional strafe kick first (as your STRAFE command lands before the
 * step), then the flight step with its pilot's stick, then collisions with rocks and the sector's edge. Above its top
 * speed (a ram run spent, a slower phase, engines knocked out) it brakes back down instead of losing speed at once.
 * Returns the hostile with its new position, velocity, heading, spin, throttle and thrusters.
 */
export function flyHostile(enemy: EnemyState, hull: HullDef, s: Steer, top: number, ram: { readonly speedPercent: number } | null, kick: { readonly side: 'left' | 'right'; readonly speed: number; readonly readyTick: number } | null, radius: number, world: CollisionWorld): EnemyState {
  let ship = asShip(enemy);
  let strafe = enemy.strafe;
  if (kick !== null) {
    ship = sideKick(ship, kick.side, kick.speed, Math.max(top, Math.hypot(ship.vx, ship.vy)));
    strafe = { readyTick: kick.readyTick, side: kick.side };
  }
  const base = hostileProfile(hull, top, s.ram ? ram : null);
  const speed = Math.hypot(ship.vx, ship.vy);
  const over = speed > base.maxSpeed + 1e-9;
  const profile: FlightProfile = over ? { ...base, maxSpeed: speed } : base;
  // Over its top speed it brakes back down (off the throttle, a touch left to steer by), unless it is coasting
  // (throttle 0) or on a ram run.
  const slowing = over && !s.ram && s.throttle > 0;
  const brake = s.brake || slowing;
  const asked = clamp(Number.isFinite(s.throttle) ? s.throttle : 0, 0, 1);
  const throttle = slowing ? Math.min(asked, PILOT.steerThrottle) : asked;
  const heading = Number.isFinite(s.heading) ? s.heading : enemy.heading;
  const next = stepShip(ship, { thrust: { x: Math.sin(heading) * throttle, y: -Math.cos(heading) * throttle }, brake }, profile);
  const moved = resolveCollisions(next, radius, world);
  return { ...enemy, x: moved.x, y: moved.y, vx: moved.vx, vy: moved.vy, heading: moved.heading, spin: moved.spin, throttle: moved.throttle, strafe };
}

/**
 * Why a hostile with side thrusters kicks now, and to which side, or null (never without thrusters, never recharging,
 * never with its engines knocked out). Only for a reason, so it never slides continuously:
 * - **your volley:** you have held a charged volley `volleyHeldTicks` or more with it as your target, within reach;
 * - **your nose:** your nose is within `noseDegrees` of it, within `noseRange`, while you fire on it;
 * - **its break:** a fixed-gun hostile breaking off its attack run slips toward its break side.
 * Against you it kicks away from your nose's line; on a break, to the side it turns.
 */
export function strafeChoice(state: Pick<GameState, 'ship' | 'target' | 'tick' | 'combat' | 'systems'>, def: Pick<EnemyDef, 'collisionRadius' | 'mount'>, enemy: EnemyState, thrusters: StrafeDef | null, orders: FlightOrders, enginesDown: boolean, againstYou: boolean): 'left' | 'right' | null {
  if (thrusters === null || enginesDown || state.tick < enemy.strafe.readyTick || orders.mode !== 'attack') return null;
  const ship = state.ship;
  const px = enemy.x - ship.x;
  const py = enemy.y - ship.y;
  const dist = Math.hypot(px, py);
  if (againstYou && state.target === enemy.id) {
    const volley = state.systems.volley;
    const charged = volley.chargeTick !== null && state.tick - volley.chargeTick >= PILOT.volleyHeldTicks && dist <= PILOT.volleyRange;
    const firing = state.combat.firing || (state.systems.pilotFire.enemy === enemy.id && state.tick - state.systems.pilotFire.tick <= PILOT.fireMemoryTicks);
    const nose = Math.abs(normalizeAngle(Math.atan2(px, -py) - ship.heading)) <= PILOT.noseDegrees * DEG && dist <= PILOT.noseRange;
    if (charged || (firing && nose)) return awayFromNose(enemy, ship);
  }
  if (def.mount.kind === 'fixed' && orders.ram === null && !orders.regrouping && runPhase(enemy, def, orders) === 'break') {
    return breakSide(enemy, orders.tx, orders.ty) > 0 ? 'right' : 'left';
  }
  return null;
}

/** The kick side that carries the hostile away from the line of your nose (its drift side, or right, when on it). */
function awayFromNose(enemy: Pick<EnemyState, 'x' | 'y' | 'heading' | 'vx' | 'vy'>, ship: { readonly x: number; readonly y: number; readonly heading: number }): 'left' | 'right' {
  const nx = Math.sin(ship.heading);
  const ny = -Math.cos(ship.heading);
  const px = enemy.x - ship.x;
  const py = enemy.y - ship.y;
  const along = px * nx + py * ny;
  const lx = px - along * nx;
  const ly = py - along * ny;
  const dot = lx * Math.cos(enemy.heading) + ly * Math.sin(enemy.heading);
  if (Math.abs(dot) < 1) return driftSide(enemy) ?? 'right';
  return dot > 0 ? 'right' : 'left';
}

/** The tick its thrusters are ready again after a kick now. */
export function strafeReadyAt(thrusters: StrafeDef, tick: number): number {
  return tick + Math.round(thrusters.cooldownSeconds * SIM_HZ);
}

/** A whole tick of a hostile's thrust in u/s (for tests and the readout): its hull's acceleration at `top` over one step. */
export function thrustPerTick(hull: HullDef, top: number): number {
  return hullProfile(hull.turning, top).acceleration * STEP_SECONDS;
}

/**
 * One tick for a hostile flying a hull, as combat.ts calls it: steer round what is in the way, kick sideways if it has
 * thrusters and a reason, fly, collide. `againstYou`: it is attacking your ship (not a freighter or a structure).
 */
export function hostileFlightTick(content: Content, sector: SectorDef, state: GameState, def: EnemyDef, enemy: EnemyState, orders: FlightOrders, againstYou: boolean, enginesDown: boolean): EnemyState {
  const hull = flownHull(content, def);
  if (hull === null) return enemy;
  // Disabled, it is held where it was knocked out, as every hostile always was (boarding needs the prize still).
  if (orders.mode === 'drift') return { ...enemy, vx: 0, vy: 0, spin: 0, throttle: 0 };
  const obstacles = obstaclesOf(sector, state);
  const s = steer(def, enemy, orders, obstacles);
  const thrusters = hostileThrusters(content, def);
  const side = strafeChoice(state, def, enemy, thrusters, orders, enginesDown, againstYou);
  const kick = side === null || thrusters === null ? null : { side, speed: thrusters.kick, readyTick: strafeReadyAt(thrusters, state.tick) };
  return flyHostile(enemy, hull, s, orders.top, orders.ram, kick, def.collisionRadius, { ...edgeBounds(sector), asteroids: obstacles });
}
