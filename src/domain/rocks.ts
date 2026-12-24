import { STEP_SECONDS } from './clock.ts';
import type { ShipState } from './flight.ts';
import { resolveCollisions } from './sector.ts';
import type { AsteroidState, GameEvent } from './state.ts';

/**
 * Meteoroids knock loose (M6-WORLD-01, docs/design/world-edges-and-rocks.md). The smallest size class is light
 * enough for a ship to shove: a contact gives it an impulse from the closing speed (the ship, far heavier, loses a
 * little of its own), then it drifts, damped, on a spring back to its home in orbit and settles there. Boulders and
 * rocks stay put, as before. Fixed 30 Hz steps, no randomness; the drift is saved (`AsteroidState.loose`) because
 * where a rock is decides mining range, targeting and collisions.
 */

/** The size class that knocks loose. */
export const LOOSE_KIND: AsteroidState['kind'] = 'small';
/**
 * Spring back home (1/s², a natural frequency of 0.6 rad/s) and damping (1/s): a little under critical, so a knocked
 * meteoroid floats out ahead of the ship, eases back and settles with at most a small overshoot.
 */
export const HOME_SPRING = 0.36;
export const DRIFT_DAMPING = 0.8;
/** Bounciness of a contact (0 dead, 1 elastic) and the share of the impulse the meteoroid takes (the ship is heavier). */
export const RESTITUTION = 0.6;
export const ROCK_SHARE = 0.88;
/** Caps: drift speed (units/s) and distance from home (units). */
export const MAX_DRIFT_SPEED = 140;
export const MAX_DRIFT = 200;
/** Settled: this close to home and this slow, it is home again. */
export const SETTLE_DISTANCE = 1.5;
export const SETTLE_SPEED = 2;
/**
 * A meteoroid only meets a hull that is driving into it at least this fast (units/s). Anything slower (a ship at
 * rest, or one drifting while the meteoroid floats home) lets it pass beneath the hull, so it always gets home.
 */
export const PUSH_SPEED = 4;
/** Contacts slower than this nudge without an event (no sound for leaning on one). */
export const BUMP_EVENT_SPEED = 6;

type Circle = { readonly x: number; readonly y: number; readonly radius: number };
const fin = (v: number): number => v + 0;

/** Whether this rock is the kind a ship can knock loose. */
export const knocksLoose = (a: Pick<AsteroidState, 'kind'>): boolean => a.kind === LOOSE_KIND;

/** The rock back at home, at rest (on refresh, when its sector is parked, or once it has settled). */
export function settled(a: AsteroidState): AsteroidState {
  if (a.loose === undefined) return a;
  return { id: a.id, kind: a.kind, x: a.loose.hx, y: a.loose.hy, radius: a.radius, resource: a.resource, initialYield: a.initialYield, remaining: a.remaining };
}

/** Where a rock lives when nothing has knocked it: its saved home while loose, else where it is. */
export function homeOf(a: AsteroidState): { readonly x: number; readonly y: number } {
  return a.loose === undefined ? { x: a.x, y: a.y } : { x: a.loose.hx, y: a.loose.hy };
}

/** One step of a loose rock's drift: spring home, damping, the caps, pushed out of anything solid; home again once settled. */
function drift(a: AsteroidState, solid: readonly Circle[]): AsteroidState {
  const l = a.loose!;
  let vx = l.vx + (-HOME_SPRING * (a.x - l.hx) - DRIFT_DAMPING * l.vx) * STEP_SECONDS;
  let vy = l.vy + (-HOME_SPRING * (a.y - l.hy) - DRIFT_DAMPING * l.vy) * STEP_SECONDS;
  const speed = Math.hypot(vx, vy);
  if (speed > MAX_DRIFT_SPEED) {
    vx *= MAX_DRIFT_SPEED / speed;
    vy *= MAX_DRIFT_SPEED / speed;
  }
  let x = a.x + vx * STEP_SECONDS;
  let y = a.y + vy * STEP_SECONDS;
  const away = Math.hypot(x - l.hx, y - l.hy);
  if (away > MAX_DRIFT) {
    const ux = (x - l.hx) / away;
    const uy = (y - l.hy) / away;
    x = l.hx + ux * MAX_DRIFT;
    y = l.hy + uy * MAX_DRIFT;
    const out = vx * ux + vy * uy;
    if (out > 0) {
      vx -= out * ux;
      vy -= out * uy;
    }
  }
  // Something solid in the way (a boulder, a station): it slides off, like the ship does.
  const pushed = resolveCollisions({ x, y, vx, vy, heading: 0, throttle: 0 }, a.radius, { halfWidth: Number.MAX_SAFE_INTEGER, halfHeight: Number.MAX_SAFE_INTEGER, asteroids: solid });
  if (Math.hypot(pushed.x - l.hx, pushed.y - l.hy) <= SETTLE_DISTANCE && Math.hypot(pushed.vx, pushed.vy) <= SETTLE_SPEED) return settled(a);
  return { ...a, x: fin(pushed.x), y: fin(pushed.y), loose: { hx: l.hx, hy: l.hy, vx: fin(pushed.vx), vy: fin(pushed.vy) } };
}

/**
 * One tick of the meteoroids: every loose one drifts (`solid` is everything it cannot pass through: the larger rocks,
 * stations, contacts, claims, landmarks), then, if the ship is flying (`ship` not null), each meteoroid it touches is
 * knocked: pushed clear, given the impulse, and the ship's own velocity loses its share. Returns the same array when
 * nothing moved, so a quiet sector costs nothing.
 */
export function stepMeteoroids<T extends ShipState>(asteroids: readonly AsteroidState[], solid: readonly Circle[], ship: T | null, shipRadius: number, events: GameEvent[]): { asteroids: readonly AsteroidState[]; ship: T | null } {
  let rocks: AsteroidState[] | null = null;
  const put = (i: number, a: AsteroidState): void => {
    rocks ??= asteroids.slice();
    rocks[i] = a;
  };
  // Index loops: this runs over every rock of the sector twice a tick.
  for (let i = 0; i < asteroids.length; i++) {
    const a = asteroids[i]!;
    if (a.loose === undefined) continue;
    put(i, a.remaining > 0 ? drift(a, solid) : settled(a));
  }
  let out: T | null = ship;
  if (ship !== null) {
    let s: T = ship;
    const list: readonly AsteroidState[] = rocks ?? asteroids;
    for (let i = 0; i < list.length; i++) {
      const a = list[i]!;
      if (!knocksLoose(a) || a.remaining <= 0) continue;
      const touch = a.radius + shipRadius;
      const dx = a.x - s.x;
      const dy = a.y - s.y;
      if (Math.abs(dx) >= touch || Math.abs(dy) >= touch) continue;
      const dist = Math.hypot(dx, dy);
      if (dist >= touch) continue;
      const nx = dist > 1e-6 ? dx / dist : 0;
      const ny = dist > 1e-6 ? dy / dist : -1;
      if (s.vx * nx + s.vy * ny < PUSH_SPEED) continue;
      const home = homeOf(a);
      let vx = a.loose?.vx ?? 0;
      let vy = a.loose?.vy ?? 0;
      // Closing speed along the line between them: the ship's velocity into the rock less the rock's toward the ship.
      const closing = (s.vx - vx) * nx + (s.vy - vy) * ny;
      if (closing > 0) {
        const j = (1 + RESTITUTION) * closing;
        vx += nx * j * ROCK_SHARE;
        vy += ny * j * ROCK_SHARE;
        s = { ...s, vx: fin(s.vx - nx * j * (1 - ROCK_SHARE)), vy: fin(s.vy - ny * j * (1 - ROCK_SHARE)) };
        if (closing >= BUMP_EVENT_SPEED) events.push({ type: 'RockBumped', asteroid: a.id, speed: Math.round(closing) });
      }
      const speed = Math.hypot(vx, vy);
      if (speed > MAX_DRIFT_SPEED) {
        vx *= MAX_DRIFT_SPEED / speed;
        vy *= MAX_DRIFT_SPEED / speed;
      }
      // The meteoroid gives way: it is put just clear of the hull (the ship keeps its line). At the end of its tether
      // it gives no further: it holds where it is and the ship slides off it like off a boulder.
      const px = s.x + nx * touch;
      const py = s.y + ny * touch;
      if (Math.hypot(px - home.x, py - home.y) > MAX_DRIFT) {
        s = resolveCollisions(s, shipRadius, { halfWidth: Number.MAX_SAFE_INTEGER, halfHeight: Number.MAX_SAFE_INTEGER, asteroids: [a] });
        put(i, { ...a, loose: { hx: home.x, hy: home.y, vx: fin(vx), vy: fin(vy) } });
        continue;
      }
      put(i, { ...a, x: fin(px), y: fin(py), loose: { hx: home.x, hy: home.y, vx: fin(vx), vy: fin(vy) } });
    }
    out = s;
  }
  return { asteroids: rocks ?? asteroids, ship: out };
}
