import { SeededRandom } from '../../../src/domain/random.ts';
import type { Palette } from './palette.ts';
import { Raster } from './raster.ts';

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
export function generateDustTile(seed: number, size: number, palette: Palette, accent = 'industrial-ochre'): Raster {
  const low = periodicNoise(seed, 5);
  const high = periodicNoise(seed + 1, 13);
  const out = new Raster(size, size);
  const tones = [palette.colour('space-navy', 1), palette.colour('space-navy', 1), palette.colour(accent, 0)];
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
 * Amber ring giant: banded disc with a dithered terminator (light from the
 * upper-left) and a tilted ring that passes behind the upper half and in
 * front of the lower half of the planet.
 */
export function generateRingGiant(seed: number, radius: number, palette: Palette, ramp = 'industrial-ochre', withRing = true): Raster {
  const rng = new SeededRandom(seed);
  const ringOuter = Math.round(radius * 1.95);
  const w = ringOuter * 2 + 2;
  const h = radius * 2 + 2;
  const cx = w / 2;
  const cy = h / 2;
  const out = new Raster(w, h);
  const ochre = (t: number) => palette.colour(ramp, t);

  // Latitude bands: alternating tones with slightly irregular edges.
  const bands: number[] = [];
  let lat = -radius;
  let t = 2;
  while (lat < radius) {
    const thickness = 3 + rng.nextInt(Math.max(2, Math.floor(radius / 5)));
    for (let i = 0; i < thickness; i++) bands.push(t);
    lat += thickness;
    t = t === 2 ? 3 : t === 3 ? 1 : 2;
  }
  const wobble = periodicNoise(seed + 7, 6);

  const tilt = 0.3; // ring minor/major axis ratio
  const ringTone = (dx: number, dy: number): number | null => {
    if (!withRing) return null;
    const d = Math.hypot(dx, dy / tilt);
    if (d < radius * 1.28 || d > ringOuter) return null;
    const f = (d - radius * 1.28) / (ringOuter - radius * 1.28);
    if (f > 0.42 && f < 0.5) return null; // gap between ring bands
    return f < 0.42 ? 3 : 2;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const onDisc = Math.hypot(dx, dy) <= radius;
      const ring = ringTone(dx, dy);
      const ringInFront = dy > 0;

      let colour = null;
      if (onDisc) {
        const row = Math.max(0, Math.min(bands.length - 1, Math.floor(dy + radius + (wobble(x / w, y / h) - 0.5) * 3)));
        let tone = bands[row]!;
        // Terminator: darken away from the light with ordered dither.
        const lit = (-dx * 0.7071 - dy * 0.7071) / radius; // 1 = facing light
        const shade = lit + (bayer(x, y) - 0.5) * 0.35;
        if (shade < -0.55) tone = 0;
        else if (shade < -0.15) tone = Math.max(0, tone - 1);
        else if (shade > 0.62) tone = Math.min(4, tone + 1);
        colour = ochre(tone);
        // Ring shadow falling across the lower disc.
        if (ring === null && Math.abs(dy - radius * 0.34 - dx * 0.05) < 1.5) colour = ochre(Math.max(0, tone - 1));
      }
      if (ring !== null && (!onDisc || ringInFront)) {
        // Ring is dimmer where the planet's shadow falls (lower right).
        const shadowed = dx > radius * 0.2 && dy < radius * 0.5 && dy > -radius * 0.2 && !ringInFront;
        const dither = bayer(x, y) > 0.3;
        if (shadowed) colour = dither ? palette.colour(ramp, 0) : null;
        else {
          // Brighter where the ring crosses in front of the disc so it reads against the bands.
          const lift = onDisc ? 1 : 0;
          const hi = ring === 3 ? 3 : 1;
          colour = palette.colour(ramp, (dither ? hi : hi - 1) + lift);
        }
      }
      if (colour) out.set(x, y, colour);
    }
  }
  return out;
}

/**
 * A distant sun: a hard bright core, a dithered corona that thins with
 * distance in ordered-dither steps, and four short diffraction spikes.
 */
export function generateSun(seed: number, radius: number, palette: Palette, ramp: string): Raster {
  void seed;
  const size = radius * 6 + 2;
  const c = size / 2;
  const out = new Raster(size, size);
  const top = palette.rampLength(ramp) - 1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - c, y + 0.5 - c) / radius;
      if (d <= 0.6) out.set(x, y, palette.colour(ramp, top));
      else if (d <= 1) out.set(x, y, palette.colour(ramp, top - 1));
      else if (d <= 3) {
        // Corona: fewer pixels further out, on a fixed dither pattern.
        const level = (3 - d) / 2;
        if (level > bayer(x, y) * 1.4) out.set(x, y, palette.colour(ramp, d < 1.8 ? top - 2 : Math.max(0, top - 3)));
      }
    }
  }
  for (let k = Math.round(radius * 1.1); k < radius * 2.8; k++) {
    const tone = palette.colour(ramp, k < radius * 1.8 ? top - 1 : top - 2);
    for (const [dx, dy] of [[k, 0], [-k, 0], [0, k], [0, -k]] as const) out.set(Math.floor(c + dx), Math.floor(c + dy), tone);
  }
  return out;
}
