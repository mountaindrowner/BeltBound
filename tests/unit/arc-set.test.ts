import { describe, expect, it } from 'vitest';
import { aimWithin, arcsContain, arcsSpan, intersectArcs, swingWay, unionArcs } from '../../src/domain/arc-set.ts';

/**
 * M6-COMBAT-05: sets of firing arcs (src/domain/arc-set.ts), the arithmetic behind hull-cast gun arcs: degrees clockwise
 * from the nose, arcs that wrap across the stern, and a gun that never swings its barrel through a blind bearing.
 */

const DEG = Math.PI / 180;

describe('arc sets (M6-COMBAT-05)', () => {
  it('intersects and joins arcs, across the nose and across the stern', () => {
    // A fixed gun's 40° cone inside the port cap (-240..60): the cone.
    expect(intersectArcs([{ centre: 0, width: 40 }], [{ centre: -90, width: 300 }])).toEqual([{ centre: 0, width: 40 }]);
    // Across the stern: 150..210 and 130..170 meet at 150..170.
    expect(intersectArcs([{ centre: 180, width: 60 }], [{ centre: 150, width: 40 }])).toEqual([{ centre: 160, width: 20 }]);
    // Nothing in common.
    expect(intersectArcs([{ centre: 0, width: 40 }], [{ centre: 180, width: 40 }])).toEqual([]);
    expect(intersectArcs([], [{ centre: 0, width: 360 }])).toEqual([]);
    // A union joins pieces either side of the stern into one arc, and covering everything gives the full circle.
    expect(unionArcs([[{ centre: 170, width: 20 }], [{ centre: -170, width: 20 }]])).toEqual([{ centre: 180, width: 40 }]);
    expect(unionArcs([[{ centre: 0, width: 200 }], [{ centre: 180, width: 200 }]])).toEqual([{ centre: 0, width: 360 }]);
    // Two separate pieces stay two (one straddling the nose comes last: it is joined across 0°).
    expect(unionArcs([[{ centre: 90, width: 20 }], [{ centre: 0, width: 20 }]])).toEqual([{ centre: 90, width: 20 }, { centre: 0, width: 20 }]);
    expect(unionArcs([[{ centre: 90, width: 20 }], [{ centre: 45, width: 20 }]])).toEqual([{ centre: 45, width: 20 }, { centre: 90, width: 20 }]);
    expect(arcsSpan([{ centre: 0, width: 20 }, { centre: 90, width: 30 }])).toBe(50);
    expect(arcsSpan([])).toBe(0);
  });

  it('contains bearings to the edge, and a full circle contains every bearing', () => {
    const cone = [{ centre: 0, width: 40 }];
    expect([0, 20, -20, 21, 90, 180].map((d) => arcsContain(cone, d * DEG))).toEqual([true, true, true, false, false, false]);
    expect(arcsContain([{ centre: 180, width: 40 }], -170 * DEG)).toBe(true);
    expect(arcsContain([{ centre: 0, width: 360 }], 3)).toBe(true);
    // Invalid input: no bearing is in an empty set; a NaN bearing is in no partial arc.
    expect(arcsContain([], 0)).toBe(false);
    expect(arcsContain(cone, Number.NaN)).toBe(false);
  });

  it('aims at the target inside the arcs and parks on the nearest edge outside them', () => {
    const cone = [{ centre: 0, width: 40 }];
    expect(aimWithin(cone, 15 * DEG)).toBeCloseTo(15 * DEG);
    expect(aimWithin(cone, 90 * DEG)).toBeCloseTo(20 * DEG);
    expect(aimWithin(cone, -100 * DEG)).toBeCloseTo(-20 * DEG);
    // Two pieces: the nearer edge of either.
    expect(aimWithin([{ centre: -60, width: 40 }, { centre: 60, width: 40 }], 5 * DEG)).toBeCloseTo(40 * DEG);
    // Invalid input: an empty set or a NaN bearing points at the nose.
    expect(aimWithin([], 1)).toBe(0);
    expect(aimWithin(cone, Number.NaN)).toBe(0);
  });

  it('swings the barrel the way that never crosses a blind bearing', () => {
    // Blind astern (150..210): from 140° to -140° the short way crosses the stern, so it swings the long way round.
    const turret = [{ centre: 0, width: 300 }];
    expect(swingWay(turret, 140 * DEG, -140 * DEG)).toBe(-1);
    expect(swingWay(turret, -140 * DEG, 140 * DEG)).toBe(1);
    // Inside the arcs the short way.
    expect(swingWay(turret, 10 * DEG, 20 * DEG)).toBe(1);
    expect(swingWay(turret, 20 * DEG, 10 * DEG)).toBe(-1);
    expect(swingWay(turret, 0.5, 0.5)).toBe(0);
    // All round: always the short way.
    expect(swingWay([{ centre: 0, width: 360 }], 170 * DEG, -170 * DEG)).toBe(1);
    // Neither way is clear (an empty set): the short way.
    expect(swingWay([], 0, 30 * DEG)).toBe(1);
  });
});
