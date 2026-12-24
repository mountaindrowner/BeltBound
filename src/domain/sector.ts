import type { RandomSource } from './random.ts';
import type { ShipState } from './flight.ts';

/** Variants of asteroid art/size available to the M0 spike. */
export const ASTEROID_KINDS = [
  { kind: 'small', radius: 9 },
  { kind: 'medium', radius: 16 },
  { kind: 'large', radius: 27 },
] as const;
export type AsteroidKind = (typeof ASTEROID_KINDS)[number]['kind'];

export interface Asteroid {
  readonly id: string;
  readonly kind: AsteroidKind;
  readonly x: number;
  readonly y: number;
  /** Collision radius in world units; independent of sprite rectangle. */
  readonly radius: number;
}

export interface Sector {
  readonly halfWidth: number;
  readonly halfHeight: number;
  readonly asteroids: readonly Asteroid[];
}

export interface SectorSpec {
  readonly halfWidth: number;
  readonly halfHeight: number;
  readonly asteroidCount: number;
  /** Radius around the origin kept free so the ship never spawns inside rock. */
  readonly clearRadius: number;
}

/** Deterministic asteroid placement: same RNG state -> same sector. */
export function generateSector(spec: SectorSpec, rng: RandomSource): Sector {
  const asteroids: Asteroid[] = [];
  let attempts = 0;
  while (asteroids.length < spec.asteroidCount && attempts < spec.asteroidCount * 40) {
    attempts++;
    const def = ASTEROID_KINDS[rng.nextInt(ASTEROID_KINDS.length)]!;
    const margin = def.radius + 8;
    const x = Math.round((rng.nextFloat() * 2 - 1) * (spec.halfWidth - margin));
    const y = Math.round((rng.nextFloat() * 2 - 1) * (spec.halfHeight - margin));
    if (Math.hypot(x, y) < spec.clearRadius + def.radius) continue;
    if (asteroids.some((a) => Math.hypot(a.x - x, a.y - y) < a.radius + def.radius + 14)) continue;
    asteroids.push({ id: `asteroid.m0.${String(asteroids.length).padStart(3, '0')}`, kind: def.kind, x, y, radius: def.radius });
  }
  return { halfWidth: spec.halfWidth, halfHeight: spec.halfHeight, asteroids };
}

/**
 * Keep the ship inside the sector and outside asteroid collision circles.
 * Removes the velocity component pointing into the obstacle (no bounce).
 */
export interface CollisionWorld {
  readonly halfWidth: number;
  readonly halfHeight: number;
  /** Circular obstacles (named for the M0 sector; any circle works). */
  readonly asteroids: readonly { readonly x: number; readonly y: number; readonly radius: number }[];
}

export function resolveCollisions<T extends ShipState>(ship: T, shipRadius: number, sector: CollisionWorld): T {
  let { x, y, vx, vy } = ship;

  for (const a of sector.asteroids) {
    const dx = x - a.x;
    const dy = y - a.y;
    const minDist = a.radius + shipRadius;
    // Clear on either axis is clear (the hypotenuse is never shorter than a side): no square root for far rocks.
    if (Math.abs(dx) >= minDist || Math.abs(dy) >= minDist) continue;
    const dist = Math.hypot(dx, dy);
    if (dist >= minDist) continue;
    const nx = dist > 1e-6 ? dx / dist : 0;
    const ny = dist > 1e-6 ? dy / dist : -1;
    x = a.x + nx * minDist;
    y = a.y + ny * minDist;
    const vn = vx * nx + vy * ny;
    if (vn < 0) {
      vx -= vn * nx;
      vy -= vn * ny;
    }
  }

  const maxX = sector.halfWidth - shipRadius;
  const maxY = sector.halfHeight - shipRadius;
  if (x < -maxX) { x = -maxX; if (vx < 0) vx = 0; }
  if (x > maxX) { x = maxX; if (vx > 0) vx = 0; }
  if (y < -maxY) { y = -maxY; if (vy < 0) vy = 0; }
  if (y > maxY) { y = maxY; if (vy > 0) vy = 0; }

  return { ...ship, x: x + 0, y: y + 0, vx: vx + 0, vy: vy + 0 };
}
