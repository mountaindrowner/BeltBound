import { describe, expect, it } from 'vitest';
import { NO_INPUT, normalizeAngle, stepShip, type FlightInput, type ShipState } from '../../src/domain/flight.ts';
import { SeededRandom } from '../../src/domain/random.ts';
import { generateSector, resolveCollisions } from '../../src/domain/sector.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { SectorSpec } from '../../src/domain/sector.ts';
import { flightProfile, shipStats } from '../../src/domain/stats.ts';
import { visibleContacts } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';

const content = bundledContent();
const KESTREL_M0_PROFILE = flightProfile(shipStats(content, createNewGame(content)));
const KESTREL_COLLISION_RADIUS = content.hulls.get('hull.union.kestrel')!.collisionRadius;
const M0_SECTOR_SPEC: SectorSpec = { halfWidth: 900, halfHeight: 600, asteroidCount: 34, clearRadius: 70 };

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
    expect(bad).toEqual({ ...REST, spin: 0 });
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

describe('world step determinism', () => {
  it('same content + same command stream => identical state history', () => {
    const commands = commandStream(1234, 1800);
    const run = (): string[] => {
      let state = createNewGame(content);
      return commands.map((c) => {
        state = stepWorld(content, state, c).state;
        return JSON.stringify(state.ship);
      });
    };
    expect(run()).toEqual(run());
  });

  it('advances one tick per step', () => {
    let state = createNewGame(content);
    state = stepWorld(content, state, { thrust: { x: 0, y: -1 }, brake: false }).state;
    state = stepWorld(content, state, { thrust: { x: 0, y: -1 }, brake: false }).state;
    expect(state.tick).toBe(2);
  });

  it('random command streams never produce invalid or out-of-world state, or enter solid objects', () => {
    const sector = content.sectors.get('sector.anchor.dock-nine')!;
    for (const seed of [3, 17, 2026]) {
      let state = createNewGame(content);
      for (const c of commandStream(seed * 31, 3000)) {
        state = stepWorld(content, state, c).state;
        const { ship } = state;
        for (const v of Object.values(ship)) expect(Number.isFinite(v)).toBe(true);
        expect(Math.abs(ship.x)).toBeLessThanOrEqual(sector.halfWidth);
        expect(Math.abs(ship.y)).toBeLessThanOrEqual(sector.halfHeight);
        // A docking sequence (M7-STATION-PILOT: a slow pass through a berth's capture zone starts one) flies the ship on
        // the station's autopilot, 3 to 5 seconds whatever the hull's top speed; the cap is the pilot's own flying.
        if (state.docking === null) expect(Math.hypot(ship.vx, ship.vy)).toBeLessThanOrEqual(KESTREL_M0_PROFILE.maxSpeed + 1e-9);
        // Contacts that stand in the sector now, as the step itself counts them (`visibleContacts`): one that is not out
        // yet is not there (Homecoming's guests stand by Dock Nine's bays, near the start, only once the party is on;
        // M8-ENDGAME Z1). A new game shows none of them.
        for (const a of [...state.asteroids, ...sector.stations.map((s) => ({ x: s.x, y: s.y, radius: s.collisionRadius })), ...visibleContacts(sector, state).map((k) => ({ x: k.x, y: k.y, radius: k.collisionRadius }))]) {
          expect(Math.hypot(ship.x - a.x, ship.y - a.y)).toBeGreaterThanOrEqual(a.radius + KESTREL_COLLISION_RADIUS - 1e-6);
        }
      }
    }
  }, 60_000);
});
