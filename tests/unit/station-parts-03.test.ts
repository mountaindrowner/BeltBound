import { describe, expect, it } from 'vitest';
import { FREEPORT_KIT } from '../../src/render/ports/freeport.ts';
import {
  bubblePoints,
  dishHeading,
  jibPose,
  jibTip,
  lampLit,
  lampOn,
  linePose,
  seamSparks,
  stationCues,
  type CueBerth,
  type PlayerAtStation,
  type StationCues,
} from '../../src/render/station-life.ts';

/**
 * M7-STATION-03's parts (src/render/station-life.ts): the Freeport's mooring lines, salvage jib, mast dish, tank bubbles
 * and free-spar lamps, as pure functions of the cues and the clock. Reduce motion holds each still in its rest pose.
 */

const K = FREEPORT_KIT;
const SPAR = 'berth.freeport.spar-11';
const B: CueBerth = { id: SPAR, kind: 'hangar', x: -274, y: 0, mouthX: -344, mouthY: 0 };
const st = { x: 0, y: 0, berths: [B] };
const line = K.lines!.find((l) => l.berth === SPAR)!;
const me = (kind: PlayerAtStation['kind'], phase: string | null, u: number): PlayerAtStation => ({ berth: SPAR, kind, phase, u, heading: Math.PI / 2, size: [40, 43], x: B.x, y: B.y });
const cues = (p: PlayerAtStation | null, t = 1, still = false): StationCues => stationCues(K, st, t, still, p, []);

describe('mooring lines', () => {
  it('nothing tied up: no line; locking: snaps across, then pulls tight; moored: straight to the nose', () => {
    expect(linePose(line, B, cues(null))).toBeNull();
    expect(linePose(line, B, cues(me('dock', 'enter', 0.5)))).toBeNull();
    const early = linePose(line, B, cues(me('dock', 'lock', 0.1)))!;
    expect(early.run).toBeGreaterThan(0);
    expect(early.run).toBeLessThan(1);
    const late = linePose(line, B, cues(me('dock', 'lock', 0.9)))!;
    expect(late.run).toBe(1);
    expect(Math.abs(late.bow)).toBeLessThanOrEqual(1);
    // The nose of a ship heading east (pi/2) at the berth is 21.5 east of its centre, toward the spar.
    expect(linePose(line, B, cues(me('docked', null, 1)))!.to).toEqual([B.x + 22, 0]);
    // Released: slack; backing out: cast off.
    expect(linePose(line, B, cues(me('undock', 'release', 0.5)))!.bow).toBeGreaterThan(1);
    expect(linePose(line, B, cues(me('undock', 'out', 0.5)))).toBeNull();
  });

  it('Reduce motion: a straight line, never a ripple', () => {
    for (const u of [0.05, 0.5, 0.95]) expect(linePose(line, B, cues(me('dock', 'lock', u), 1, true))).toMatchObject({ run: 1, bow: 0 });
    expect(linePose(line, B, cues(me('docked', null, 1), 1, true))!.bow).toBe(0);
  });

  it('traffic moored at a spar is tied up too', () => {
    const c = stationCues(K, st, 1, false, null, [], [{ berth: SPAR, heading: Math.PI / 2, size: [72, 88] }]);
    expect(linePose(line, B, c)).toMatchObject({ to: [B.x + 44, 0], run: 1 });
  });
});

describe('the salvage crane', () => {
  const jib = K.jibs![0]!;
  it('swings the section in, holds it while the seam is welded, checks the fit and goes back; still: in the gap', () => {
    const at = (u: number) => jibPose(jib, u * jib.seconds, false);
    expect(at(0).angle).toBeCloseTo(jib.from, 6);
    expect(at(0.4)).toEqual({ angle: jib.to, welding: true });
    expect(at(0.62).welding).toBe(false);
    expect(seamSparks(jib, 3, true).length).toBe(3);
    expect(seamSparks(jib, 3, false)).toEqual([]);
    expect(jibPose(jib, 123, true)).toEqual({ angle: jib.to, welding: false });
    const [x, y] = jibTip(jib, jib.to);
    expect(Math.round(Math.hypot(x - jib.base[0], y - jib.base[1]))).toBe(jib.length);
  });
});

describe('the mast dish, the tank, the free-spar lamps', () => {
  it('the dish turns to each gate in turn; still or no gates: north', () => {
    const dish = K.dishes![0]!;
    const east: [number, number] = [dish.at[0] + 100, dish.at[1]];
    const south: [number, number] = [dish.at[0], dish.at[1] + 100];
    expect(dishHeading(dish, [east, south], 0, false)).toBeCloseTo(Math.PI / 2, 6);
    expect(dishHeading(dish, [east, south], dish.seconds + 0.1, false)).toBeCloseTo(Math.PI, 6);
    expect(dishHeading(dish, [east, south], 5, true)).toBe(0);
    expect(dishHeading(dish, [], 5, false)).toBe(0);
  });

  it('bubbles rise inside the glass; still: none', () => {
    const tank = K.bubbles![0]!;
    for (const t of [0, 0.7, 2.9, 11]) {
      const pts = bubblePoints(tank, t, false);
      expect(pts).toHaveLength(5);
      for (const [x, y] of pts) {
        expect(x).toBeGreaterThanOrEqual(tank.x0);
        expect(x).toBeLessThanOrEqual(tank.x1);
        expect(y).toBeGreaterThanOrEqual(tank.y0);
        expect(y).toBeLessThanOrEqual(tank.y1);
      }
    }
    expect(bubblePoints(tank, 3, true)).toEqual([]);
  });

  it('a spar lamp is dark until its spar is offered or in use, then steady, Reduce motion too', () => {
    const lamp = K.lamps.find((l) => l.berth === SPAR && l.onlyInUse === true)!;
    for (const still of [false, true]) {
      expect(lampLit(lamp, 0.1, still)).toBe(false);
      expect(lampOn(lamp, cues(null, 1, still))).toBe(false);
      expect(lampOn(lamp, { ...cues(null, 1, still), offered: SPAR })).toBe(true);
      expect(lampOn(lamp, { ...cues(null, 1, still), offered: 'berth.freeport.spar-1' })).toBe(false);
      expect(lampOn(lamp, cues(me('docked', null, 1), 1, still))).toBe(true);
    }
    // The market lamps flicker by pattern and never all go out at once; still: all lit.
    const market = K.lamps.filter((l) => l.pattern !== undefined);
    expect(market.length).toBeGreaterThanOrEqual(6);
    for (let t = 0; t < 4; t += 0.05) expect(market.some((l) => lampLit(l, t, false))).toBe(true);
    for (const l of market) expect(lampLit(l, 0.33, true)).toBe(true);
  });
});
