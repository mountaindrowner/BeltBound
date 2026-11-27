import { describe, expect, it } from 'vitest';
import { SeededRandom } from '../../src/domain/random.ts';

describe('SeededRandom', () => {
  it('produces the same stream for the same seed', () => {
    const a = new SeededRandom(42);
    const b = new SeededRandom(42);
    for (let i = 0; i < 500; i++) expect(a.nextUint32()).toBe(b.nextUint32());
  });

  it('produces different streams for different seeds', () => {
    const a = new SeededRandom(1);
    const b = new SeededRandom(2);
    const same = Array.from({ length: 32 }, () => a.nextUint32() === b.nextUint32()).filter(Boolean).length;
    expect(same).toBeLessThan(4);
  });

  it('restores exactly from saved state', () => {
    const a = new SeededRandom(7);
    for (let i = 0; i < 17; i++) a.nextUint32();
    const b = SeededRandom.fromState(a.getState());
    for (let i = 0; i < 100; i++) expect(b.nextInt(1000)).toBe(a.nextInt(1000));
  });

  it('keeps nextInt and nextFloat in range', () => {
    const r = new SeededRandom(99);
    for (let i = 0; i < 2000; i++) {
      const n = r.nextInt(7);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(7);
      const f = r.nextFloat();
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(1);
    }
  });

  it('rejects invalid arguments', () => {
    expect(() => new SeededRandom(Number.NaN)).toThrow(RangeError);
    const r = new SeededRandom(1);
    expect(() => r.nextInt(0)).toThrow(RangeError);
    expect(() => r.nextInt(1.5)).toThrow(RangeError);
    expect(() => r.nextInt(-3)).toThrow(RangeError);
  });
});
