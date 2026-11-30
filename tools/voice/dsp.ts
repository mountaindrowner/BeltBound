/**
 * Small DSP helpers shared by the translator chain (chain.ts), the voice motion stages (motion.ts) and the
 * species stims (stims.ts): a seeded random source, a stable string seed, biquads, an RMS envelope, peak
 * and joining. Pure functions on mono Float32 PCM.
 */

export interface Rng {
  next(): number;
}

/** mulberry32: small, fast, deterministic. */
export function rng(seed: number): Rng {
  let a = seed >>> 0;
  return {
    next(): number {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

/** A stable 32-bit seed from a string (FNV-1a). */
export function seedOf(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}

/** RBJ cookbook biquad, applied in place. */
export function biquad(x: Float32Array, rate: number, type: 'lowpass' | 'highpass' | 'bandpass', freq: number, q: number): Float32Array {
  const w = (2 * Math.PI * Math.min(freq, rate * 0.45)) / rate;
  const alpha = Math.sin(w) / (2 * q);
  const cos = Math.cos(w);
  let b0: number, b1: number, b2: number;
  if (type === 'lowpass') [b0, b1, b2] = [(1 - cos) / 2, 1 - cos, (1 - cos) / 2];
  else if (type === 'highpass') [b0, b1, b2] = [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2];
  else [b0, b1, b2] = [alpha, 0, -alpha];
  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i]!;
    const y = (b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = v;
    y2 = y1;
    y1 = y;
    x[i] = y;
  }
  return x;
}

/** Short-window RMS envelope (one value per sample, via a running sum). */
export function envelope(x: Float32Array, rate: number, windowMs = 20): Float32Array {
  const n = Math.max(1, Math.round((rate * windowMs) / 1000));
  const out = new Float32Array(x.length);
  let sum = 0;
  for (let i = 0; i < x.length; i++) {
    sum += x[i]! * x[i]!;
    if (i >= n) sum -= x[i - n]! * x[i - n]!;
    out[i] = Math.sqrt(Math.max(0, sum) / n);
  }
  return out;
}

export function peak(x: Float32Array): number {
  let p = 0;
  for (const v of x) p = Math.max(p, Math.abs(v));
  return p;
}

/** Concatenate pieces with silent gaps (seconds). */
export function join(pieces: readonly Float32Array[], rate: number, gap: number): Float32Array {
  const g = Math.round(rate * gap);
  const out = new Float32Array(pieces.reduce((n, p) => n + p.length, 0) + g * Math.max(0, pieces.length - 1));
  let at = 0;
  pieces.forEach((p, i) => {
    out.set(p, at);
    at += p.length + (i < pieces.length - 1 ? g : 0);
  });
  return out;
}
