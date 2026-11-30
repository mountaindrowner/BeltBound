/**
 * Depth of field for the far background (M6-FEEL-01; owner: "the background … a little blurry, like the focus is on
 * the ship"). The far layers' pixels are softened once, on the CPU, when a sector's background is first shown (the
 * result is kept as its own texture), so it costs nothing per frame: a GPU blur pass measured about twice the frame
 * time in the software-WebGL QA browser (docs/testing/evidence/m6-feel-01/). Pure: RGBA bytes in, RGBA bytes out.
 *
 * The kernel is the binomial [1 2 1]/4 run `passes` times along each axis (about a Gaussian of sigma 0.7 per pass),
 * on premultiplied colour so transparent edges do not darken, then mixed with the original by `mix`. Tiles wrap
 * around (they repeat seamlessly afterwards); landmarks clamp at their edges.
 */

export interface DepthBlurTuning {
  readonly passes: number;
  /** 0 = untouched, 1 = fully blurred. */
  readonly mix: number;
}

export const DEPTH_BLUR: DepthBlurTuning = { passes: 1, mix: 0.6 };

/** Blur `src` (width×height RGBA, row-major) into a new array. */
export function depthBlur(src: Uint8ClampedArray | Uint8Array, width: number, height: number, wrap: boolean, tuning: DepthBlurTuning = DEPTH_BLUR): Uint8ClampedArray {
  const n = width * height;
  if (!(width > 0 && height > 0) || src.length < n * 4) throw new Error('depthBlur: size does not match the pixels');
  const out = new Uint8ClampedArray(n * 4);
  const passes = Math.max(0, Math.floor(tuning.passes));
  const mix = Math.max(0, Math.min(1, tuning.mix));
  if (passes === 0 || mix === 0) {
    out.set(src.subarray(0, n * 4));
    return out;
  }
  // Premultiplied working copy (floats: four passes of rounding would band the gradients).
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const al = src[i * 4 + 3]! / 255;
    a[i * 4] = src[i * 4]! * al;
    a[i * 4 + 1] = src[i * 4 + 1]! * al;
    a[i * 4 + 2] = src[i * 4 + 2]! * al;
    a[i * 4 + 3] = src[i * 4 + 3]!;
  }
  const b = new Float32Array(n * 4);
  const at = (v: number, size: number): number => (wrap ? (v + size) % size : Math.max(0, Math.min(size - 1, v)));
  for (let p = 0; p < passes; p++) {
    // Along x.
    for (let y = 0; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        const l = (row + at(x - 1, width)) * 4;
        const c = (row + x) * 4;
        const r = (row + at(x + 1, width)) * 4;
        for (let k = 0; k < 4; k++) b[c + k] = (a[l + k]! + 2 * a[c + k]! + a[r + k]!) / 4;
      }
    }
    // Along y.
    for (let y = 0; y < height; y++) {
      const up = at(y - 1, height) * width;
      const row = y * width;
      const down = at(y + 1, height) * width;
      for (let x = 0; x < width; x++) {
        const u = (up + x) * 4;
        const c = (row + x) * 4;
        const d = (down + x) * 4;
        for (let k = 0; k < 4; k++) a[c + k] = (b[u + k]! + 2 * b[c + k]! + b[d + k]!) / 4;
      }
    }
  }
  // The result is back in `a` after each pass's second half.
  for (let i = 0; i < n; i++) {
    const al = a[i * 4 + 3]!;
    const k = al > 0 ? 255 / al : 0;
    // A pixel that was transparent takes the blurred colour outright (its own colour was never seen).
    const m = src[i * 4 + 3] === 0 ? 1 : mix;
    for (let c = 0; c < 3; c++) {
      const blurred = a[i * 4 + c]! * k;
      out[i * 4 + c] = Math.round(src[i * 4 + c]! + (blurred - src[i * 4 + c]!) * m);
    }
    out[i * 4 + 3] = Math.round(src[i * 4 + 3]! + (al - src[i * 4 + 3]!) * mix);
  }
  return out;
}
