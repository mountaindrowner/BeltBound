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
  readonly turnRate: number; // rad / s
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

/** Advance one fixed step. Pure: returns a new state. */
export function stepShip(ship: ShipState, rawInput: FlightInput, profile: FlightProfile): ShipState {
  const input = sanitizeInput(rawInput);
  const dt = STEP_SECONDS;
  const throttle = Math.hypot(input.thrust.x, input.thrust.y);
  let { vx, vy, heading } = ship;
  let applied = 0;

  if (throttle > 0.05) {
    const desired = headingOf(input.thrust);
    const diff = normalizeAngle(desired - heading);
    const maxTurn = profile.turnRate * dt;
    heading = normalizeAngle(heading + Math.max(-maxTurn, Math.min(maxTurn, diff)));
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
  return { x: ship.x + vx * dt + 0, y: ship.y + vy * dt + 0, vx: vx + 0, vy: vy + 0, heading: heading + 0, throttle: applied + 0 };
}

/**
 * Side thrusters (M6-COMBAT-04, STRAFE): `kick` units a second straight across the nose to `side`, the heading untouched
 * so fixed guns stay on target; the result is held to `cap` (the hull's top speed, which the flight step keeps anyway).
 * Pure: returns a new state.
 */
export function sideKick(ship: ShipState, side: 'left' | 'right', kick: number, cap: number): ShipState {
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
