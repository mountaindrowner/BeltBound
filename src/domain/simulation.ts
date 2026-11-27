import { STEP_MS, type DomainClock } from './clock.ts';
import { stepShip, type FlightInput, type FlightProfile, type ShipState } from './flight.ts';
import { SeededRandom } from './random.ts';
import { generateSector, resolveCollisions, type Sector, type SectorSpec } from './sector.ts';

/**
 * Provisional Kestrel handling for the M0 flight spike. World units are
 * logical pixels. Not yet derived from the v1.0 stat table (speed 190); the
 * mapping from catalog stats to handling is an M1 balance decision.
 */
export const KESTREL_M0_PROFILE: FlightProfile = Object.freeze({
  maxSpeed: 110,
  acceleration: 150,
  brakeDeceleration: 220,
  coastDeceleration: 28,
  turnRate: 4.2,
});

export const KESTREL_COLLISION_RADIUS = 14;

export const M0_SECTOR_SPEC: SectorSpec = Object.freeze({
  halfWidth: 900,
  halfHeight: 600,
  asteroidCount: 34,
  clearRadius: 70,
});

export interface SimulationState {
  readonly clock: DomainClock;
  readonly ship: ShipState;
  readonly sector: Sector;
}

/** M0 simulation: one ship in one deterministic sector. No Phaser/DOM here. */
export class Simulation {
  private current: SimulationState;
  private previousShip: ShipState;
  private readonly profile: FlightProfile;
  private shipRadius: number;

  constructor(seed: number, profile: FlightProfile = KESTREL_M0_PROFILE, spec: SectorSpec = M0_SECTOR_SPEC) {
    const rng = new SeededRandom(seed);
    const ship: ShipState = { x: 0, y: 0, vx: 0, vy: 0, heading: 0, throttle: 0 };
    this.profile = profile;
    this.shipRadius = KESTREL_COLLISION_RADIUS;
    this.current = { clock: { tick: 0, activeMs: 0 }, ship, sector: generateSector(spec, rng) };
    this.previousShip = ship;
  }

  get state(): SimulationState {
    return this.current;
  }

  /** Ship state before the most recent step, for render interpolation only. */
  get previous(): ShipState {
    return this.previousShip;
  }

  /** Collision radius of the hull currently flown (comes from the hull definition). */
  setShipCollisionRadius(radius: number): void {
    if (!Number.isFinite(radius) || radius <= 0) throw new RangeError(`invalid collision radius ${String(radius)}`);
    this.shipRadius = radius;
  }

  step(input: FlightInput): void {
    const { clock, ship, sector } = this.current;
    const moved = resolveCollisions(stepShip(ship, input, this.profile), this.shipRadius, sector);
    this.previousShip = ship;
    this.current = {
      clock: { tick: clock.tick + 1, activeMs: (clock.tick + 1) * STEP_MS },
      ship: moved,
      sector,
    };
  }
}
