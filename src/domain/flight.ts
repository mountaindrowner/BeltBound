import type { AimInput } from './aim.ts';
import { STEP_SECONDS } from './clock.ts';

export type Vec2 = Readonly<{ x: number; y: number }>;

/**
 * Per-step pilot intent. `thrust` is a vector inside the unit disc in world
 * axes (x right, y down); its direction is the desired heading and its length
 * the throttle. `brake` requests active deceleration.
 */
export interface FlightInput {
  readonly thrust: Vec2;
  readonly brake: boolean;
  /**
   * Manual aim (src/domain/aim.ts): the reticle's world point and the weapon groups held this tick. Absent or null is
   * Auto, today's auto-aim at the selected hostile. The combat step sanitises it (`sanitizeAim`).
   */
  readonly aim?: AimInput | null;
}

export const NO_INPUT: FlightInput = Object.freeze({ thrust: Object.freeze({ x: 0, y: 0 }), brake: false });

/** Tunable handling numbers. World units are logical pixels. */
export interface FlightProfile {
  readonly maxSpeed: number; // units / s
  readonly acceleration: number; // units / s^2
  readonly brakeDeceleration: number; // units / s^2
  readonly coastDeceleration: number; // units / s^2, assisted drift damping
  /** Top turn rate, rad / s. */
  readonly turnRate: number;
  /**
   * How fast the turn rate builds and dies away, rad / s^2 (M7-FLIGHT-TURN; owner 2026-12-09: "turning is too much on a
   * dime"): the nose spins up to `turnRate` and eases out as it reaches the stick's heading, not at once.
   */
  readonly turnAcceleration: number;
  /**
   * The point the ship turns about, world units behind its centre: the hull's centre of mass (M7-FLIGHT-TURN; owner
   * 2026-12-11: "it really should be the center of mass, near the center of the ship"). 0 turns about the centre.
   */
  readonly pivotAft: number;
}

/**
 * Turn-rate ramp by hull length (M7-FLIGHT-TURN): the seconds the nose takes to spin up to the top turn rate from rest
 * (and to ease out of it onto the stick's heading), `base + perPx` per pixel of hull length, within `min`..`max`. A
 * Kestrel (48 px) takes about 0.16 s, a Mule (68 px) 0.20 s, a Titan (107 px) 0.30 s and a Dominion (178 px) 0.47 s.
 * With the stick let go the spin dies away `letGo` times faster. Tuned with the clean dodge (src/domain/dodge.ts): a
 * Kestrel ramp of 0.19 s made a full stick from the charge glow too late to dodge.
 */
export const TURN_RAMP = Object.freeze({ base: 0.04, perPx: 0.0024, min: 0.12, max: 0.5, letGo: 2 });

/** The turn ramp's seconds for a hull `lengthPx` long (see `TURN_RAMP`). */
export function turnRampSeconds(lengthPx: number): number {
  const len = Number.isFinite(lengthPx) && lengthPx > 0 ? lengthPx : 0;
  return Math.min(TURN_RAMP.max, Math.max(TURN_RAMP.min, TURN_RAMP.base + TURN_RAMP.perPx * len));
}

export interface ShipState {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  /** Radians; 0 = north (negative Y), increasing clockwise. Continuous. */
  readonly heading: number;
  /** Throttle actually applied this step, 0..1 (drives exhaust presentation). */
  readonly throttle: number;
  /**
   * Turn rate now, rad / s, clockwise positive (M7-FLIGHT-TURN): the nose's angular velocity, which builds and eases at
   * the profile's `turnAcceleration`. Optional here because many ship-like states (hostiles, allies, rock pushes) are
   * built without it, and absent is read as 0; the flown ship (`FlownShipState`) always carries it.
   */
  readonly spin?: number;
}

/**
 * The player's flown ship (`GameState.ship`): `spin` always set, so every save from schema 32 writes it (a v31 save
 * without it is migrated to 0, at rest).
 */
export interface FlownShipState extends ShipState {
  readonly spin: number;
}

const TAU = Math.PI * 2;

export function normalizeAngle(a: number): number {
  let r = a % TAU;
  if (r > Math.PI) r -= TAU;
  if (r <= -Math.PI) r += TAU;
  return r;
}

/** Heading (0 = north, clockwise) of a world-axis vector. */
export function headingOf(v: Vec2): number {
  return Math.atan2(v.x, -v.y);
}

export function sanitizeInput(input: FlightInput): FlightInput {
  let { x, y } = input.thrust;
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    x = 0;
    y = 0;
  }
  const len = Math.hypot(x, y);
  if (len > 1) {
    x /= len;
    y /= len;
  }
  return { thrust: { x, y }, brake: input.brake === true };
}

/**
 * The fastest turn rate that can still ease out onto a heading `gap` radians away, when the rate can change by `step`
 * rad/s per tick of `dt` seconds: k steps of spin-down cover dt * step * k(k+1)/2, so k = (sqrt(1 + 8 gap / (step dt)) - 1) / 2
 * (the fixed-step form of v^2 = 2 a d, so the nose lands without overshooting). Never more than the gap in one tick.
 */
function easeOutRate(gap: number, step: number, dt: number): number {
  if (!Number.isFinite(step)) return gap / dt;
  return Math.min(gap / dt, (step * (Math.sqrt(1 + (8 * gap) / (step * dt)) - 1)) / 2);
}

/** The ship's turn pivot in world space: `aft` units behind `x, y` along a `heading`. */
export function turnPivot(x: number, y: number, heading: number, aft: number): Vec2 {
  return { x: x - Math.sin(heading) * aft, y: y + Math.cos(heading) * aft };
}

/**
 * Advance one fixed step. Pure: returns a new state.
 *
 * Turning (M7-FLIGHT-TURN): the stick's heading sets a wanted turn rate, the fastest that can still ease out onto that
 * heading at `turnAcceleration` (and no more than `turnRate`); the actual rate `spin` moves toward it by at most
 * `turnAcceleration` a second. With the stick let go the spin eases to a stop. The ship turns about a point `pivotAft`
 * behind its centre: the centre is shifted so that point stays put while the nose swings. Momentum is kept through a
 * turn (thrust is only along the nose), so a hard turn at speed carries the ship wide.
 */
export function stepShip(ship: ShipState, rawInput: FlightInput, profile: FlightProfile): FlownShipState {
  const input = sanitizeInput(rawInput);
  const dt = STEP_SECONDS;
  const throttle = Math.hypot(input.thrust.x, input.thrust.y);
  let { vx, vy, heading } = ship;
  let applied = 0;
  const cap = profile.turnRate;
  const ease = profile.turnAcceleration;
  let spin = ship.spin !== undefined && Number.isFinite(ship.spin) ? Math.max(-cap, Math.min(cap, ship.spin)) : 0;

  let want = 0;
  let desired = heading;
  if (throttle > 0.05) {
    desired = headingOf(input.thrust);
    const diff = normalizeAngle(desired - heading);
    if (diff !== 0) want = Math.sign(diff) * Math.min(cap, easeOutRate(Math.abs(diff), ease * dt, dt));
  }
  // Let go, the spin dies away `TURN_RAMP.letGo` times faster than it builds, so the nose settles near where it was left.
  const most = ease * dt * (throttle > 0.05 ? 1 : TURN_RAMP.letGo);
  spin += Math.max(-most, Math.min(most, want - spin));
  const turned = heading + spin * dt;
  // The pivot stays put: the centre moves by the pivot's offset before the turn less its offset after.
  const aft = profile.pivotAft;
  const shiftX = aft === 0 ? 0 : Math.sin(turned) * aft - Math.sin(heading) * aft;
  const shiftY = aft === 0 ? 0 : Math.cos(heading) * aft - Math.cos(turned) * aft;
  if (spin !== 0) heading = normalizeAngle(turned);

  if (throttle > 0.05) {
    // Thrust along the nose; reduced while the nose is far off the request so
    // the ship visibly turns before it surges.
    const alignment = Math.max(0, Math.cos(normalizeAngle(desired - heading)));
    applied = throttle * alignment;
    const a = profile.acceleration * applied * dt;
    vx += Math.sin(heading) * a;
    vy += -Math.cos(heading) * a;
  }

  const speed = Math.hypot(vx, vy);
  if (speed > 0) {
    let decel = 0;
    if (input.brake) decel = profile.brakeDeceleration;
    else if (throttle <= 0.05) decel = profile.coastDeceleration;
    if (decel > 0) {
      const next = Math.max(0, speed - decel * dt);
      vx *= next / speed;
      vy *= next / speed;
    }
  }

  const clamped = Math.hypot(vx, vy);
  if (clamped > profile.maxSpeed) {
    vx *= profile.maxSpeed / clamped;
    vy *= profile.maxSpeed / clamped;
  }

  // `+ 0` turns -0 into 0 so state survives a JSON save round-trip exactly.
  return { x: ship.x + shiftX + vx * dt + 0, y: ship.y + shiftY + vy * dt + 0, vx: vx + 0, vy: vy + 0, heading: heading + 0, throttle: applied + 0, spin: spin + 0 };
}

/**
 * Side thrusters (M6-COMBAT-04, STRAFE): `kick` units a second straight across the nose to `side`, the heading untouched
 * so fixed guns stay on target; the result is held to `cap` (the hull's top speed, which the flight step keeps anyway).
 * Pure: returns a new state.
 */
export function sideKick<T extends ShipState>(ship: T, side: 'left' | 'right', kick: number, cap: number): T {
  const s = side === 'right' ? 1 : -1;
  let vx = ship.vx + Math.cos(ship.heading) * kick * s;
  let vy = ship.vy + Math.sin(ship.heading) * kick * s;
  const speed = Math.hypot(vx, vy);
  if (speed > cap && speed > 0) {
    vx *= cap / speed;
    vy *= cap / speed;
  }
  return { ...ship, vx: vx + 0, vy: vy + 0 };
}

/** The side the ship drifts across its nose, at 20 units a second or more (null below that). */
export function driftSide(ship: Pick<ShipState, 'vx' | 'vy' | 'heading'>): 'left' | 'right' | null {
  const across = ship.vx * Math.cos(ship.heading) + ship.vy * Math.sin(ship.heading);
  return across >= 20 ? 'right' : across <= -20 ? 'left' : null;
}

/**
 * Which side a STRAFE goes when the stick is held (M6-COMBAT-04): the stick's push across the nose, if it is a clear
 * one (a third of a full push or more); null otherwise (the Strafe command then alternates sides).
 */
export function strafeSideFor(thrust: { readonly x: number; readonly y: number }, heading: number): 'left' | 'right' | null {
  const across = (Number.isFinite(thrust.x) ? thrust.x : 0) * Math.cos(heading) + (Number.isFinite(thrust.y) ? thrust.y : 0) * Math.sin(heading);
  return across >= 0.33 ? 'right' : across <= -0.33 ? 'left' : null;
}
