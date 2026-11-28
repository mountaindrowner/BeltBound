import { SeededRandom } from '../../../src/domain/random.ts';
import type { Palette } from './palette.ts';
import { Raster } from './raster.ts';

/**
 * Pale's tile layers (masterplan §8 Pale: "pale blue comet tail; ice
 * fragments; cold star cluster; opalescent cloud; frozen derelict horizon").
 * The comet itself is a living sky body (src/render/sky-body.ts). Seeded,
 * deterministic, palette ramps only, hard alpha, ordered dither; no blur.
 */

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
] as const;

function bayer(x: number, y: number): number {
  return (BAYER4[y & 3]![x & 3]! + 0.5) / 16;
}

/** Periodic value noise so a tile wraps seamlessly in both axes. */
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
 * Tileable ice fragments for a near decorative layer: small angular shards,
 * two to six pixels across, each a dim body with one lit edge toward the
 * upper-left and, on the larger ones, a single glint. Far too small and dim
 * to be mistaken for a minable rock. Wraps: shards near an edge continue on
 * the other side.
 */
export function generateShardTile(seed: number, size: number, count: number, palette: Palette, ramp: string): Raster {
  const rng = new SeededRandom(seed);
  const out = new Raster(size, size);
  const top = palette.rampLength(ramp) - 1;
  for (let i = 0; i < count; i++) {
    const cx = rng.nextFloat() * size;
    const cy = rng.nextFloat() * size;
    const r = 1 + rng.nextFloat() * (rng.nextInt(5) === 0 ? 2.6 : 1.4);
    const a0 = rng.nextFloat() * Math.PI * 2;
    // An elongated splinter: long axis, short axis.
    const ux = Math.cos(a0);
    const uy = Math.sin(a0);
    const thin = 0.45 + rng.nextFloat() * 0.3;
    const pixels: [number, number][] = [];
    for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++) {
      for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        const along = dx * ux + dy * uy;
        const across = -dx * uy + dy * ux;
        // A diamond: sharp at both ends.
        if (Math.abs(along) / r + Math.abs(across) / (r * thin) <= 1) pixels.push([x, y]);
      }
    }
    if (pixels.length === 0) pixels.push([Math.floor(cx), Math.floor(cy)]);
    const wrap = (v: number): number => ((v % size) + size) % size;
    const set = new Set(pixels.map(([x, y]) => `${wrap(x)},${wrap(y)}`));
    const has = (x: number, y: number): boolean => set.has(`${wrap(x)},${wrap(y)}`);
    for (const [x, y] of pixels) {
      const lit = !has(x - 1, y) || !has(x, y - 1);
      out.set(wrap(x), wrap(y), palette.colour(ramp, lit ? Math.min(top, 2) : 1));
    }
    if (pixels.length >= 5) {
      const [gx, gy] = pixels[0]!;
      out.set(wrap(gx), wrap(gy), palette.colour(ramp, Math.min(top, 3)));
    }
  }
  return out;
}

/**
 * Tileable opalescent cloud: one cloud shape whose colour shifts across it
 * between several ramps (lavender, ice blue, rose), the way opal changes
 * with the angle of the light. A slow noise picks the ramp, a cloud noise
 * the density; tones 0–1 only, with ordered dither at every boundary, so it
 * stays a backdrop. Mostly transparent where the cloud thins.
 */
export function generateOpalTile(seed: number, size: number, palette: Palette, ramps: readonly string[], cover: number): Raster {
  const cloud = periodicNoise(seed, 4);
  const fine = periodicNoise(seed + 7, 13);
  const hue = periodicNoise(seed + 13, 3);
  const out = new Raster(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const b = bayer(x, y);
      const density = cloud(u, v) * 0.7 + fine(u, v) * 0.3;
      const level = (density - cover) * 8 + (b - 0.5) * 0.9;
      if (level < 0) continue;
      // Which colour of the opal: banded by a slow noise, dithered across each band edge.
      const h = hue(u, v) * ramps.length + (b - 0.5) * 0.8;
      const ramp = ramps[Math.max(0, Math.min(ramps.length - 1, Math.floor(h)))]!;
      out.set(x, y, palette.colour(ramp, level < 2.4 ? 0 : 1));
    }
  }
  return out;
}
