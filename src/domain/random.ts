/**
 * Seeded deterministic random source (sfc32). Integer-only state so that it
 * can be persisted in a save snapshot and restored exactly.
 */
export interface RandomSource {
  /** Uniform integer in [0, exclusiveMax). */
  nextInt(exclusiveMax: number): number;
  /** Uniform float in [0, 1). */
  nextFloat(): number;
}

export type RandomState = readonly [number, number, number, number];

export class SeededRandom implements RandomSource {
  private a: number;
  private b: number;
  private c: number;
  private d: number;

  constructor(seed: number) {
    if (!Number.isSafeInteger(seed)) {
      throw new RangeError(`seed must be a safe integer, got ${String(seed)}`);
    }
    // splitmix32 expansion of the seed into four state words.
    let s = seed >>> 0;
    const next = (): number => {
      s = (s + 0x9e3779b9) >>> 0;
      let z = s;
      z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
      z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
      return (z ^ (z >>> 16)) >>> 0;
    };
    this.a = next();
    this.b = next();
    this.c = next();
    this.d = 1;
    for (let i = 0; i < 12; i++) this.nextUint32();
  }

  static fromState(state: RandomState): SeededRandom {
    const r = new SeededRandom(0);
    [r.a, r.b, r.c, r.d] = state.map((v) => v >>> 0) as [number, number, number, number];
    return r;
  }

  getState(): RandomState {
    return [this.a, this.b, this.c, this.d];
  }

  nextUint32(): number {
    const t = (((this.a + this.b) >>> 0) + this.d) >>> 0;
    this.d = (this.d + 1) >>> 0;
    this.a = (this.b ^ (this.b >>> 9)) >>> 0;
    this.b = (this.c + (this.c << 3)) >>> 0;
    this.c = ((this.c << 21) | (this.c >>> 11)) >>> 0;
    this.c = (this.c + t) >>> 0;
    return t;
  }

  nextFloat(): number {
    return this.nextUint32() / 0x100000000;
  }

  nextInt(exclusiveMax: number): number {
    if (!Number.isSafeInteger(exclusiveMax) || exclusiveMax <= 0 || exclusiveMax > 0x100000000) {
      throw new RangeError(`exclusiveMax must be an integer in [1, 2^32], got ${String(exclusiveMax)}`);
    }
    // Rejection sampling to avoid modulo bias.
    const limit = 0x100000000 - (0x100000000 % exclusiveMax);
    let v = this.nextUint32();
    while (v >= limit) v = this.nextUint32();
    return v % exclusiveMax;
  }
}
