import { SeededRandom } from '../../../src/domain/random.ts';
import type { Palette } from './palette.ts';
import { Raster } from './raster.ts';

export interface AsteroidSpec {
  readonly id: string;
  readonly seed: number;
  /** Raster is size x size; the rock fills most of it. */
  readonly size: number;
  readonly vertices: number;
  readonly facets: number;
  readonly craters: number;
  readonly oreFlecks: number;
  /** Rock body ramp and the ramp of its exposed seams. */
  readonly ramp: string;
  readonly fleckRamp: string;
}

function pointInPolygon(px: number, py: number, poly: readonly (readonly [number, number])[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Angular rock: irregular polygon silhouette, faceted (Voronoi) planes lit
 * from the upper-left, crater pits with a lit far rim, ochre ore flecks and a
 * dark outline. Fully determined by the spec's seed.
 */
export function generateAsteroid(spec: AsteroidSpec, palette: Palette): Raster {
  const rng = new SeededRandom(spec.seed);
  const n = spec.size;
  const c = n / 2;
  const maxR = n / 2 - 1.5;

  const poly: [number, number][] = [];
  for (let i = 0; i < spec.vertices; i++) {
    const angle = ((i + (rng.nextFloat() - 0.5) * 0.7) / spec.vertices) * Math.PI * 2;
    const r = maxR * (0.68 + rng.nextFloat() * 0.32);
    poly.push([c + Math.cos(angle) * r, c + Math.sin(angle) * r]);
  }

  const light = [-0.7071, -0.7071] as const;
  const facets = Array.from({ length: spec.facets }, () => {
    const a = rng.nextFloat() * Math.PI * 2;
    const r = Math.sqrt(rng.nextFloat()) * maxR * 0.85;
    const x = c + Math.cos(a) * r;
    const y = c + Math.sin(a) * r;
    // Facet normal leans outward from the centre, with some tilt of its own.
    let nx = (x - c) / maxR + (rng.nextFloat() - 0.5) * 0.9;
    let ny = (y - c) / maxR + (rng.nextFloat() - 0.5) * 0.9;
    const len = Math.hypot(nx, ny) || 1;
    nx /= len;
    ny /= len;
    const steep = 0.35 + rng.nextFloat() * 0.65;
    return { x, y, lit: (nx * light[0] + ny * light[1]) * steep };
  });

  const inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < n && y < n && pointInPolygon(x + 0.5, y + 0.5, poly);
  const tone = new Int8Array(n * n).fill(-1);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!inside(x, y)) continue;
      let best = facets[0]!;
      let bestD = Infinity;
      for (const f of facets) {
        const d = (f.x - x) ** 2 + (f.y - y) ** 2;
        if (d < bestD) {
          bestD = d;
          best = f;
        }
      }
      // Global form shading plus per-facet plane shading.
      const form = ((x - c) * light[0] + (y - c) * light[1]) / maxR;
      const v = best.lit * 0.75 + form * 0.6;
      tone[y * n + x] = v > 0.55 ? 4 : v > 0.15 ? 3 : v > -0.3 ? 2 : 1;
    }
  }

  for (let i = 0; i < spec.craters; i++) {
    const a = rng.nextFloat() * Math.PI * 2;
    const r = Math.sqrt(rng.nextFloat()) * maxR * 0.6;
    const cx = Math.round(c + Math.cos(a) * r);
    const cy = Math.round(c + Math.sin(a) * r);
    const cr = 1 + rng.nextInt(Math.max(1, Math.floor(n / 14)));
    for (let y = cy - cr - 1; y <= cy + cr + 1; y++) {
      for (let x = cx - cr - 1; x <= cx + cr + 1; x++) {
        if (!inside(x, y)) continue;
        const d = Math.hypot(x - cx, y - cy);
        const idx = y * n + x;
        if (d <= cr) tone[idx] = Math.max(0, tone[idx]! - (x - cx + (y - cy) < 0 ? 2 : 1));
        else if (d <= cr + 1 && x - cx + (y - cy) > 0) tone[idx] = Math.min(4, tone[idx]! + 1);
      }
    }
  }

  const out = new Raster(n, n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let t = tone[y * n + x]!;
      if (t < 0) continue;
      // Consistent lit rim on the light side, shaded rim on the far side.
      if (!inside(x - 1, y) || !inside(x, y - 1)) t = Math.min(4, t + 1);
      else if (!inside(x + 1, y) || !inside(x, y + 1)) t = Math.max(0, t - 1);
      out.set(x, y, palette.colour(spec.ramp, t));
    }
  }

  // Exposed ferrite seams: short ochre streaks, never on the outer rim.
  for (let i = 0; i < spec.oreFlecks; i++) {
    const a = rng.nextFloat() * Math.PI * 2;
    const r = Math.sqrt(rng.nextFloat()) * maxR * 0.7;
    let x = Math.round(c + Math.cos(a) * r);
    let y = Math.round(c + Math.sin(a) * r);
    const len = 2 + rng.nextInt(3);
    const dx = rng.nextInt(2) === 0 ? 1 : -1;
    for (let k = 0; k < len; k++) {
      if (inside(x, y) && inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1)) {
        out.set(x, y, palette.colour(spec.fleckRamp, k === 0 ? 4 : 3));
      }
      x += dx;
      if (rng.nextInt(2) === 0) y += 1;
    }
  }

  const outline = palette.colour('space-navy', 0);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (inside(x, y)) continue;
      if (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1)) out.set(x, y, outline);
    }
  }
  return out;
}
