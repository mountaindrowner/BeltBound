import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import type { GameState } from '../../src/domain/state.ts';
import { flightProfile, shipStats } from '../../src/domain/stats.ts';
import { brakingChase, duel, pilot, STRAFE_LOADOUTS } from '../../tools/balance/ttk.ts';

/**
 * The balance harness's strafing pilot (M7-COMBAT-FIXES): it holds anywhere inside its guns' full-damage range and
 * brakes into it, instead of flooring it whenever it is outside its hold ring (hostiles fly like ships since
 * M7-AI-FLIGHT, so that pilot chased circling targets round outside its own range).
 */
const content = bundledContent();
const needle = pilot(content, STRAFE_LOADOUTS[0]!)!;
const range = shipStats(content, needle).weaponMinRange;
const hold = range - 15;
const at = (vx: number): GameState => ({ ...needle, ship: { ...needle.ship, x: 0, y: 0, vx, vy: 0 } });
const target = (x: number, vx = 0) => ({ x, y: 0, vx, vy: 0 });

describe('the strafing pilot brakes and holds near its guns (M7-COMBAT-FIXES)', () => {
  it('holds and aims (braking) anywhere inside its full-damage range, not only inside its hold ring', () => {
    expect(range).toBeGreaterThan(100);
    for (const d of [hold - 40, hold, hold + 5, range]) {
      const input = brakingChase(content, at(30), target(d), hold, range);
      expect(input.brake).toBe(true);
      expect(input.thrust.x).toBeGreaterThan(0);
      expect(Math.hypot(input.thrust.x, input.thrust.y)).toBeLessThanOrEqual(0.2 + 1e-9);
    }
  });

  it('closes at full throttle when far out and slow', () => {
    const input = brakingChase(content, at(0), target(range + 300), hold, range);
    expect(input).toEqual({ thrust: { x: 1, y: 0 }, brake: false });
  });

  it('brakes before the ring when its closing speed would carry it past', () => {
    const brake = flightProfile(shipStats(content, needle)).brakeDeceleration;
    const v = 120;
    const stopping = (v * v) / (2 * brake);
    // Just inside its stopping distance from the hold ring: brake. Well outside it: keep closing.
    expect(brakingChase(content, at(v), target(hold + stopping - 5), hold, range).brake).toBe(true);
    expect(brakingChase(content, at(v), target(hold + stopping + 60), hold, range).brake).toBe(false);
    // The target's own motion counts: one running away as fast is not closed on any faster, so no brake.
    expect(brakingChase(content, at(v), target(hold + stopping - 5, v), hold, range).brake).toBe(false);
  });

  it('is deterministic and wins its duel with the missile raider (the Sifter) as the holding pilot does', () => {
    const a = duel(content, needle, 'enemy.red-wake.missile-raider', 120, 'strafes');
    const b = duel(content, needle, 'enemy.red-wake.missile-raider', 120, 'strafes');
    expect(a).toEqual(b);
    expect(a.outcome).toBe('killed');
    const holds = duel(content, needle, 'enemy.red-wake.missile-raider', 120, 'holds');
    expect(holds.outcome).toBe('killed');
    // Within a second of the holding pilot (it chased at full throttle and took 1.5 s longer before).
    expect(Math.abs(a.seconds! - holds.seconds!)).toBeLessThan(1);
  });
});
