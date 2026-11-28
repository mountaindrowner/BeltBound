import { SeededRandom } from '../../../src/domain/random.ts';
import type { Palette } from './palette.ts';
import { Raster } from './raster.ts';
import { renderSkyFrame, type SkyBodySpec } from '../../../src/render/sky-body.ts';

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
] as const;

function bayer(x: number, y: number): number {
  return (BAYER4[y & 3]![x & 3]! + 0.5) / 16;
}

/** Tileable star tile. Sparse single pixels plus a few small cross stars. */
export function generateStarTile(seed: number, size: number, count: number, bright: number, palette: Palette): Raster {
  const rng = new SeededRandom(seed);
  const out = new Raster(size, size);
  const dim = [palette.colour('space-navy', 2), palette.colour('space-navy', 3), palette.colour('steel', 2)];
  for (let i = 0; i < count; i++) {
    out.set(rng.nextInt(size), rng.nextInt(size), dim[rng.nextInt(dim.length)]!);
  }
  const hues = [palette.colour('steel', 4), palette.colour('industrial-ochre', 4), palette.colour('coolant-teal', 4)];
  for (let i = 0; i < bright; i++) {
    const x = 2 + rng.nextInt(size - 4);
    const y = 2 + rng.nextInt(size - 4);
    const hue = hues[rng.nextInt(hues.length)]!;
    out.set(x, y, hue);
    if (rng.nextInt(3) === 0) {
      const arm = palette.colour('space-navy', 3);
      out.set(x - 1, y, arm);
      out.set(x + 1, y, arm);
      out.set(x, y - 1, arm);
      out.set(x, y + 1, arm);
    }
  }
  return out;
}

/** Periodic value noise so the dust tile wraps seamlessly in both axes. */
function periodicNoise(seed: number, cells: number): (u: number, v: number) => number {
  const rng = new SeededRandom(seed);
  const grid = Array.from({ length: cells * cells }, () => rng.nextFloat());
  const g = (x: number, y: number): number => grid[(((y % cells) + cells) % cells) * cells + (((x % cells) + cells) % cells)]!;
  const smooth = (t: number): number => t * t * (3 - 2 * t);
  return (u, v) => {
    const x = u * cells;
    const y = v * cells;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = smooth(x - x0);
    const fy = smooth(y - y0);
    const top = g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx;
    const bottom = g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx;
    return top * (1 - fy) + bottom * fy;
  };
}

/**
 * Tileable warm dust band: two octaves of periodic noise shaped into a
 * diagonal drift, quantised into hard clusters with ordered dither between
 * tones (no blurred gradients). Mostly transparent so stars show through.
 */
export function generateDustTile(seed: number, size: number, palette: Palette, accent = 'industrial-ochre', base = 'space-navy'): Raster {
  const low = periodicNoise(seed, 5);
  const high = periodicNoise(seed + 1, 13);
  const out = new Raster(size, size);
  const tones = [palette.colour(base, 1), palette.colour(base, 1), palette.colour(accent, 0)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      // Periodic diagonal band so density drifts across the tile.
      const band = 0.5 + 0.5 * Math.cos((u + v) * Math.PI * 2);
      const value = (low(u, v) * 0.65 + high(u, v) * 0.35) * (0.45 + 0.55 * band);
      const level = (value - 0.4) * 9 + (bayer(x, y) - 0.5) * 0.9;
      if (level < 0) continue;
      out.set(x, y, tones[Math.min(tones.length - 1, Math.floor(level))]!);
    }
  }
  return out;
}

/**
 * A living sky body (giant, moon or sun) at frame t = 0, from the same pure
 * model the flight scene animates (src/render/sky-body.ts). Native size,
 * palette ramps only, hard alpha, ordered dither; nothing is scaled.
 */
export function generateSkyBody(spec: SkyBodySpec): Raster {
  const frame = renderSkyFrame(spec, 0);
  const out = new Raster(frame.width, frame.height);
  out.data.set(new Uint8Array(frame.pixels.buffer, frame.pixels.byteOffset, frame.pixels.byteLength));
  return out;
}

/**
 * Tileable static nebula: a cloud of horizontal streaks, like a sky full of
 * radio noise. Periodic noise stretched sideways sets the density; each row
 * is cut into dashes of different lengths, so it reads as interference, not
 * fog. Hard pixels in three dim tones of one ramp, mostly transparent.
 */
export function generateStaticTile(seed: number, size: number, palette: Palette, ramp: string): Raster {
  const cloud = periodicNoise(seed, 4);
  const wisp = periodicNoise(seed + 3, 9);
  const rng = new SeededRandom(seed + 11);
  const out = new Raster(size, size);
  const tones = [palette.colour(ramp, 0), palette.colour(ramp, 0), palette.colour(ramp, 0), palette.colour(ramp, 1), palette.colour(ramp, 2)];
  for (let y = 0; y < size; y++) {
    // Each row has its own dash rhythm: run lengths and gaps from the seed.
    let x = 0;
    const rowShift = rng.nextInt(size);
    while (x < size) {
      const run = 2 + rng.nextInt(8);
      const gap = 2 + rng.nextInt(9);
      for (let k = 0; k < run && x + k < size; k++) {
        const px = (x + k + rowShift) % size;
        const u = px / size;
        const v = y / size;
        // Stretched: horizontal detail runs across, vertical bands are thin.
        const value = cloud(u, v) * 0.7 + wisp((u * 0.5 + v) % 1, v) * 0.3;
        // Interference comes in horizontal bands with clear sky between them.
        const band = Math.max(0, Math.cos(v * Math.PI * 6 + cloud(u, 0.5) * 2.5));
        const level = (value * (0.35 + 0.65 * band) - 0.5) * 7 + (bayer(px, y) - 0.5) * 0.8;
        if (level < 0) continue;
        out.set(px, y, tones[Math.min(tones.length - 1, Math.floor(level))]!);
      }
      x += run + gap;
    }
  }
  return out;
}

/**
 * Distant derelict silhouettes for a landmark layer (masterplan §10.1:
 * "derelict wreck silhouettes"). `arches`: the broken rib cage of a giant
 * hull, ribs standing up from a sagging keel, some snapped. `antennae`: a
 * field of dead masts and dishes on a ragged spar, a few bent, one or two
 * still lit. Dark body with a single lit edge toward the upper-left.
 */
export function generateDerelicts(seed: number, width: number, height: number, palette: Palette, ramp: string, kind: 'arches' | 'antennae'): Raster {
  const rng = new SeededRandom(seed);
  const mask = new Uint8Array(width * height);
  const put = (x: number, y: number): void => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix >= 0 && iy >= 0 && ix < width && iy < height) mask[iy * width + ix] = 1;
  };
  const line = (x0: number, y0: number, x1: number, y1: number, thick: number): void => {
    const steps = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) + 1;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      for (let k = 0; k < thick; k++) put(x0 + (x1 - x0) * t + k * 0.0, y0 + (y1 - y0) * t + k);
    }
  };
  const lights: [number, number][] = [];
  const base = height - 4;
  if (kind === 'arches') {
    // Keel: a long beam that sags in the middle and breaks once.
    const breakAt = 0.35 + rng.nextFloat() * 0.3;
    for (let x = 2; x < width - 2; x++) {
      const t = x / width;
      if (Math.abs(t - breakAt) < 0.025) continue;
      const sag = Math.sin(t * Math.PI) * 3;
      put(x, base - sag);
      put(x, base - sag - 1);
      put(x, base - sag - 2);
    }
    const ribs = Math.max(4, Math.floor(width / 22));
    const tops: { x: number; y: number }[] = [];
    for (let i = 0; i < ribs; i++) {
      const cx = 10 + ((width - 20) * (i + 0.5)) / ribs + (rng.nextFloat() - 0.5) * 4;
      const t = cx / width;
      // Tallest ribs amidships, like the frames of a hull; wide enough that neighbours overlap.
      const rise = (height - 10) * (0.5 + 0.5 * Math.sin(t * Math.PI)) * (0.85 + rng.nextFloat() * 0.15);
      const half = rise * (0.24 + rng.nextFloat() * 0.08);
      const snapped = rng.nextInt(3) === 0 ? 0.35 + rng.nextFloat() * 0.4 : 1;
      const lean = (rng.nextFloat() - 0.5) * 0.3;
      const y0 = base - Math.sin(t * Math.PI) * 3;
      const n = Math.ceil(rise * 3);
      for (let k = 0; k <= n; k++) {
        const a = (k / n) * Math.PI; // 0..pi: left foot, over the top, right foot
        if (a / Math.PI > snapped) break;
        const x = cx - Math.cos(a) * half + Math.sin(a) * rise * lean;
        const y = y0 - Math.sin(a) * rise;
        put(x, y);
        put(x + 1, y);
        put(x, y + 1);
      }
      if (snapped >= 1) tops.push({ x: cx + rise * lean, y: y0 - rise });
      if (snapped < 1 && rng.nextInt(2) === 0) lights.push([Math.round(cx), Math.round(y0 - rise * 0.6)]);
    }
    // The broken spine: a stringer running over the tops of standing ribs, missing where a rib fell.
    for (let i = 0; i + 1 < tops.length; i++) {
      if (rng.nextInt(4) === 0) continue;
      const a = tops[i]!;
      const b = tops[i + 1]!;
      line(a.x, a.y + 1, b.x, b.y + 1, 2);
    }
  } else {
    // A ragged spar along the bottom carrying masts.
    for (let x = 1; x < width - 1; x++) {
      const y = base - Math.round(Math.sin(x * 0.07 + seed) * 1.5);
      put(x, y);
      put(x, y + 1);
      if (rng.nextInt(9) === 0) put(x, y - 1);
    }
    const masts = Math.max(5, Math.floor(width / 14));
    for (let i = 0; i < masts; i++) {
      const x0 = 6 + ((width - 12) * (i + rng.nextFloat() * 0.6)) / masts;
      const h = (height - 12) * (0.35 + rng.nextFloat() * 0.65);
      const bent = rng.nextInt(4) === 0;
      const lean = bent ? (rng.nextFloat() - 0.5) * 1.4 : (rng.nextFloat() - 0.5) * 0.12;
      const topX = x0 + h * lean;
      const topY = base - h;
      line(x0, base, topX, topY, 1);
      // Cross-bars or a dish near the top.
      if (rng.nextInt(2) === 0) {
        for (const f of [0.75, 0.88]) {
          const bx = x0 + (topX - x0) * f;
          const by = base + (topY - base) * f;
          const w = 2 + rng.nextInt(4);
          line(bx - w, by, bx + w, by, 1);
        }
      } else {
        const r = 2 + rng.nextInt(4);
        for (let a = 0; a <= Math.PI; a += 0.15) put(topX + Math.cos(a) * r, topY - 1 + Math.sin(a) * r * 0.5);
      }
      if (rng.nextInt(3) === 0) lights.push([Math.round(topX), Math.round(topY) - 1]);
    }
  }
  const out = new Raster(width, height);
  const at = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < width && y < height && mask[y * width + x] === 1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!at(x, y)) continue;
      const lit = !at(x, y - 1) || !at(x - 1, y);
      const shade = !at(x, y + 1) || !at(x + 1, y);
      out.set(x, y, palette.colour(ramp, lit && !shade ? 3 : 2));
    }
  }
  for (const [x, y] of lights) out.set(x, y, palette.colour('hazard-red', 3));
  return out;
}
