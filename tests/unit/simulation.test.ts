import { describe, expect, it } from 'vitest';
import { NO_INPUT, normalizeAngle, stepShip, type FlightInput, type ShipState } from '../../src/domain/flight.ts';
import { SeededRandom } from '../../src/domain/random.ts';
import { generateSector, resolveCollisions } from '../../src/domain/sector.ts';
import { KESTREL_COLLISION_RADIUS, KESTREL_M0_PROFILE, M0_SECTOR_SPEC, Simulation } from '../../src/domain/simulation.ts';

const REST: ShipState = { x: 0, y: 0, vx: 0, vy: 0, heading: 0, throttle: 0 };

/** Seeded pseudo-player: a reproducible command stream. */
function commandStream(seed: number, length: number): FlightInput[] {
  const rng = new SeededRandom(seed);
  return Array.from({ length }, () => {
    const a = rng.nextFloat() * Math.PI * 2;
    const m = rng.nextInt(4) === 0 ? 0 : rng.nextFloat();
    return { thrust: { x: Math.cos(a) * m, y: Math.sin(a) * m }, brake: rng.nextInt(9) === 0 };
  });
}

describe('flight model', () => {
  it('accelerates forward (north) and never exceeds max speed', () => {
    let ship = REST;
    for (let i = 0; i < 300; i++) {
      ship = stepShip(ship, { thrust: { x: 0, y: -1 }, brake: false }, KESTREL_M0_PROFILE);
      expect(Math.hypot(ship.vx, ship.vy)).toBeLessThanOrEqual(KESTREL_M0_PROFILE.maxSpeed + 1e-9);
    }
    expect(ship.y).toBeLessThan(-100);
    expect(Math.abs(ship.x)).toBeLessThan(1e-6);
    expect(Math.hypot(ship.vx, ship.vy)).toBeCloseTo(KESTREL_M0_PROFILE.maxSpeed, 6);
  });

  it('turns toward the requested heading at a bounded rate', () => {
    const next = stepShip(REST, { thrust: { x: 1, y: 0 }, brake: false }, KESTREL_M0_PROFILE);
    expect(next.heading).toBeGreaterThan(0);
    expect(next.heading).toBeLessThanOrEqual(KESTREL_M0_PROFILE.turnRate / 30 + 1e-9);
    let ship = REST;
    for (let i = 0; i < 60; i++) ship = stepShip(ship, { thrust: { x: 1, y: 0 }, brake: false }, KESTREL_M0_PROFILE);
    expect(normalizeAngle(ship.heading - Math.PI / 2)).toBeCloseTo(0, 6);
  });

  it('brakes to a complete stop and coasts down without input', () => {
    const moving: ShipState = { ...REST, vx: 80, vy: -40 };
    let braked = moving;
    for (let i = 0; i < 30; i++) braked = stepShip(braked, { thrust: { x: 0, y: 0 }, brake: true }, KESTREL_M0_PROFILE);
    expect(Math.hypot(braked.vx, braked.vy)).toBe(0);
    const coasted = stepShip(moving, NO_INPUT, KESTREL_M0_PROFILE);
    expect(Math.hypot(coasted.vx, coasted.vy)).toBeLessThan(Math.hypot(moving.vx, moving.vy));
  });

  it('treats NaN/Infinity/oversized input safely', () => {
    const bad = stepShip(REST, { thrust: { x: Number.NaN, y: Number.POSITIVE_INFINITY }, brake: false }, KESTREL_M0_PROFILE);
    expect(bad).toEqual({ ...REST });
    const huge = stepShip(REST, { thrust: { x: 0, y: -500 }, brake: false }, KESTREL_M0_PROFILE);
    const unit = stepShip(REST, { thrust: { x: 0, y: -1 }, brake: false }, KESTREL_M0_PROFILE);
    expect(huge).toEqual(unit);
  });
});

describe('sector', () => {
  it('generates identical asteroids for the same seed', () => {
    const a = generateSector(M0_SECTOR_SPEC, new SeededRandom(5));
    const b = generateSector(M0_SECTOR_SPEC, new SeededRandom(5));
    expect(a).toEqual(b);
    expect(generateSector(M0_SECTOR_SPEC, new SeededRandom(6))).not.toEqual(a);
  });

  it('keeps asteroids in bounds, apart, uniquely identified and off the spawn point', () => {
    const s = generateSector(M0_SECTOR_SPEC, new SeededRandom(11));
    expect(s.asteroids.length).toBe(M0_SECTOR_SPEC.asteroidCount);
    expect(new Set(s.asteroids.map((a) => a.id)).size).toBe(s.asteroids.length);
    for (const a of s.asteroids) {
      expect(Math.abs(a.x) + a.radius).toBeLessThanOrEqual(s.halfWidth);
      expect(Math.abs(a.y) + a.radius).toBeLessThanOrEqual(s.halfHeight);
      expect(Math.hypot(a.x, a.y)).toBeGreaterThanOrEqual(M0_SECTOR_SPEC.clearRadius + a.radius);
      for (const b of s.asteroids) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.radius + b.radius);
    }
  });

  it('pushes the ship out of rock and cancels inward velocity', () => {
    const sector = { halfWidth: 500, halfHeight: 500, asteroids: [{ id: 'a', kind: 'medium' as const, x: 100, y: 0, radius: 16 }] };
    const out = resolveCollisions({ ...REST, x: 90, y: 0, vx: 50, vy: 5 }, 14, sector);
    expect(Math.hypot(out.x - 100, out.y)).toBeCloseTo(30, 6);
    expect(out.vx).toBeCloseTo(0, 6);
    expect(out.vy).toBe(5);
  });

  it('holds the ship inside the sector boundary', () => {
    const sector = { halfWidth: 100, halfHeight: 100, asteroids: [] };
    const out = resolveCollisions({ ...REST, x: 400, y: -400, vx: 30, vy: -30 }, 14, sector);
    expect(out).toMatchObject({ x: 86, y: -86, vx: 0, vy: 0 });
  });
});

describe('Simulation determinism', () => {
  it('same seed + same command stream => identical state history', () => {
    const commands = commandStream(1234, 1800);
    const run = (): string[] => {
      const sim = new Simulation(777);
      return commands.map((c) => {
        sim.step(c);
        return JSON.stringify(sim.state.ship);
      });
    };
    expect(run()).toEqual(run());
  });

  it('advances the clock one tick per step and keeps previous state for interpolation', () => {
    const sim = new Simulation(1);
    sim.step({ thrust: { x: 0, y: -1 }, brake: false });
    const first = sim.state.ship;
    sim.step({ thrust: { x: 0, y: -1 }, brake: false });
    expect(sim.state.clock.tick).toBe(2);
    expect(sim.state.clock.activeMs).toBeCloseTo(2000 / 30, 9);
    expect(sim.previous).toEqual(first);
  });

  it('random command streams never produce invalid or out-of-world state', () => {
    for (const seed of [3, 17, 2026]) {
      const sim = new Simulation(seed);
      for (const c of commandStream(seed * 31, 3000)) {
        sim.step(c);
        const { ship, sector } = sim.state;
        for (const v of Object.values(ship)) expect(Number.isFinite(v)).toBe(true);
        expect(Math.abs(ship.x)).toBeLessThanOrEqual(sector.halfWidth);
        expect(Math.abs(ship.y)).toBeLessThanOrEqual(sector.halfHeight);
        expect(Math.hypot(ship.vx, ship.vy)).toBeLessThanOrEqual(KESTREL_M0_PROFILE.maxSpeed + 1e-9);
        for (const a of sector.asteroids) {
          expect(Math.hypot(ship.x - a.x, ship.y - a.y)).toBeGreaterThanOrEqual(a.radius + KESTREL_COLLISION_RADIUS - 1e-6);
        }
      }
    }
  });
});
