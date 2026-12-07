import { describe, expect, it } from 'vitest';
import { drawLamps, drawLive, drawStatic, orbitPhase, orbiterPoint, projectPoint, ringPoint, SANCTUM, SanctumView, spinAngle, type SanctumSink } from '../../src/render/sanctum-fx.ts';
import { MAGIC_VIOLET } from '../../src/render/magic-palette.ts';

/** A sink that records pixels (colour, x, y) and counts clears. */
function recorder(): SanctumSink & { px3: [number, number, number][]; clears: number } {
  const r = {
    px3: [] as [number, number, number][],
    clears: 0,
    px(colour: number, x: number, y: number) {
      r.px3.push([colour, x, y]);
    },
    clear() {
      r.clears++;
      r.px3.length = 0;
    },
  };
  return r;
}

describe('sanctum turn (M7-SANCTUM-01)', () => {
  it('turns clockwise in whole 1/64 steps about once a minute, and holds upright under Reduce motion', () => {
    expect(spinAngle(0, false)).toBe(0);
    const step = SANCTUM.periodMs / SANCTUM.steps;
    expect(spinAngle(step - 1, false)).toBe(0);
    expect(spinAngle(step, false)).toBeCloseTo((Math.PI * 2) / 64);
    expect(spinAngle(SANCTUM.periodMs / 2, false)).toBeCloseTo(Math.PI);
    expect(spinAngle(SANCTUM.periodMs, false)).toBe(0);
    expect(spinAngle(SANCTUM.periodMs / 2, true)).toBe(0);
    expect(spinAngle(Number.NaN, false)).toBe(0);
    expect(spinAngle(-step, false)).toBeCloseTo((Math.PI * 2 * 63) / 64);
    expect(orbitPhase(12_345, true)).toBe(0);
    expect(orbitPhase(Number.POSITIVE_INFINITY, false)).toBe(0);
    expect(orbitPhase(SANCTUM.periodMs, false)).toBeCloseTo(Math.PI * 2);
  });

  it('projects with slight perspective: near points a little larger, never past the shell', () => {
    const out = new Float64Array(2);
    projectPoint(40, 0, 30, 50, out);
    const near = out[0]!;
    projectPoint(40, 0, -30, 50, out);
    const far = out[0]!;
    expect(near).toBeGreaterThan(far);
    // Any point on the shell lands inside its rim.
    for (let z = -50; z <= 50; z += 5) {
      projectPoint(Math.sqrt(50 * 50 - z * z), 0, z, 50, out);
      expect(out[0]).toBeLessThanOrEqual(50);
    }
    projectPoint(10, 0, 5000, 50, out);
    const clamped = out[0]!;
    projectPoint(10, 0, 50, 50, out);
    expect(clamped).toBe(out[0]);
  });

  it('the ring is tilted: its far and near halves split by depth, at its radius', () => {
    const p = new Float64Array(3);
    let near = 0;
    for (let i = 0; i < 64; i++) {
      ringPoint((i / 64) * Math.PI * 2, SANCTUM.ring, p);
      expect(Math.hypot(p[0]!, p[1]!, p[2]!)).toBeCloseTo(SANCTUM.ring);
      if (p[2]! > 0) near++;
    }
    expect(near).toBeGreaterThan(20);
    expect(near).toBeLessThan(44);
    orbiterPoint(0, 0, p);
    expect(Math.hypot(p[0]!, p[1]!, p[2]!)).toBeCloseTo(46);
  });
});

describe('sanctum drawing', () => {
  it('draws the ring both sides of the body, a lit rim, the glint, the collar mouth; whole pixels only', () => {
    const back = recorder();
    const front = recorder();
    drawStatic(back, front);
    expect(back.px3.length).toBeGreaterThan(50);
    expect(front.px3.length).toBeGreaterThan(back.px3.length);
    for (const [, x, y] of [...back.px3, ...front.px3]) {
      expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true);
      expect(Math.hypot(x, y)).toBeLessThanOrEqual(SANCTUM.bubble + 6);
    }
    // The lit part of the rim is at the upper left; the dim part at the lower right.
    const lit = front.px3.filter(([c, x, y]) => c === MAGIC_VIOLET[4] && Math.hypot(x, y) > SANCTUM.bubble - 0.6);
    expect(lit.length).toBeGreaterThan(10);
    for (const [, x, y] of lit) expect(x + y).toBeLessThan(0);
  });

  it('the far seam and far orbiters go behind; lamps blink, and the view redraws only when its step changes', () => {
    const back = recorder();
    const front = recorder();
    drawLive(back, front, 0);
    expect(back.px3.some(([c]) => c === MAGIC_VIOLET[0])).toBe(true);
    expect(front.px3.some(([c]) => c === MAGIC_VIOLET[1])).toBe(true);
    const on = recorder();
    const off = recorder();
    drawLamps(on, true);
    drawLamps(off, false);
    expect(on.px3.map(([c]) => c)).not.toEqual(off.px3.map(([c]) => c));

    let rotation = -1;
    let turns = 0;
    const body = {
      setRotation(r: number) {
        rotation = r;
        turns++;
      },
    };
    const lb = recorder();
    const lf = recorder();
    const view = new SanctumView(body, recorder(), recorder(), lb, lf);
    view.frame(0, false);
    expect(rotation).toBe(0);
    expect(lf.clears).toBe(1);
    view.frame(SANCTUM.liveStepMs - 1, false);
    expect(lf.clears).toBe(1);
    view.frame(SANCTUM.liveStepMs, false);
    expect(lf.clears).toBe(2);
    view.frame(SANCTUM.periodMs / 4, false);
    expect(rotation).toBeCloseTo(Math.PI / 2);
    // Reduce motion: upright, drawn once, lamps lit.
    const still = turns;
    view.frame(SANCTUM.periodMs / 3, true);
    view.frame(SANCTUM.periodMs / 2, true);
    expect(rotation).toBe(0);
    expect(turns).toBe(still + 1);
    const clears = lf.clears;
    view.frame(SANCTUM.periodMs, true);
    expect(lf.clears).toBe(clears);
  });
});
