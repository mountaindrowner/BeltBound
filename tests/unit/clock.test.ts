import { describe, expect, it } from 'vitest';
import { FixedStepAccumulator, STEP_MS } from '../../src/domain/clock.ts';

describe('FixedStepAccumulator', () => {
  it('emits whole steps and carries the remainder', () => {
    const acc = new FixedStepAccumulator();
    expect(acc.advance(STEP_MS * 0.5).steps).toBe(0);
    const frame = acc.advance(STEP_MS * 0.75);
    expect(frame.steps).toBe(1);
    expect(frame.alpha).toBeCloseTo(0.25, 6);
  });

  it('runs the same number of steps regardless of frame slicing', () => {
    const total = STEP_MS * 90;
    const count = (slice: number): number => {
      const acc = new FixedStepAccumulator(1000);
      let steps = 0;
      for (let t = 0; t < total - 1e-6; t += slice) steps += acc.advance(Math.min(slice, total - t)).steps;
      return steps;
    };
    expect(Math.abs(count(1000 / 60) - 90)).toBeLessThanOrEqual(1);
    expect(Math.abs(count(1000 / 144) - 90)).toBeLessThanOrEqual(1);
    expect(Math.abs(count(1000 / 24) - 90)).toBeLessThanOrEqual(1);
  });

  it('clamps long gaps instead of fast-forwarding', () => {
    const acc = new FixedStepAccumulator(5);
    const frame = acc.advance(60_000);
    expect(frame.steps).toBe(5);
    expect(acc.advance(0).steps).toBe(0);
  });

  it('ignores negative and non-finite elapsed time', () => {
    const acc = new FixedStepAccumulator();
    expect(acc.advance(-50).steps).toBe(0);
    expect(acc.advance(Number.NaN).steps).toBe(0);
    expect(acc.advance(Number.POSITIVE_INFINITY).steps).toBe(0);
  });

  it('reset drops the partial step', () => {
    const acc = new FixedStepAccumulator();
    acc.advance(STEP_MS * 0.9);
    acc.reset();
    expect(acc.advance(STEP_MS * 0.2).steps).toBe(0);
  });
});
