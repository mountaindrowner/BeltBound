import { SeededRandom } from '../../../src/domain/random.ts';
import type { Palette } from './palette.ts';
import { Raster } from './raster.ts';

/**
 * Kepler's background layers (masterplan §8 Kepler: "corporate orbital
 * skyline; beige ring giant; patrol corridor; reflective manufacturing arrays;
 * green shipping nebula"; §10.1 "industrial orbital structures"). Seeded,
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
 * Tileable shipping nebula: a dim cloud in the two darkest tones of `ramp`,
 * threaded with the long straight wakes of freight traffic in `accent`. Wakes
 * run at a shallow slope and wrap on the torus, so the tile stays seamless;
 * they break into dashes (convoys) and show only inside the cloud, where the
 * gas holds the exhaust. `cover` is the density the cloud starts at (higher:
 * less cloud); `wakeTone` the accent tone of a wake's body (its head is one
 * brighter). Mostly transparent so stars show through.
 */
export function generateLanesTile(seed: number, size: number, palette: Palette, ramp: string, accent: string, cover = 0.47, wakeTone = 0): Raster {
  const cloud = periodicNoise(seed, 4);
  const fine = periodicNoise(seed + 5, 11);
  const rng = new SeededRandom(seed + 17);
  const out = new Raster(size, size);
  const density = (x: number, y: number): number => cloud(x / size, y / size) * 0.72 + fine(x / size, y / size) * 0.28;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const level = (density(x, y) - cover) * 8 + (bayer(x, y) - 0.5) * 0.9;
      if (level < 0) continue;
      out.set(x, y, palette.colour(ramp, level < 1.4 ? 0 : 1));
    }
  }
  // Freight wakes: y = t / run + offset over t in [0, size * run), so each wake closes on itself across the tile.
  const run = 4;
  const wakes = 2 + rng.nextInt(3);
  for (let i = 0; i < wakes; i++) {
    const offset = rng.nextInt(size);
    const dash = 10 + rng.nextInt(26);
    const gap = 6 + rng.nextInt(30);
    for (let t = 0; t < size * run; t++) {
      const phase = t % (dash + gap);
      if (phase >= dash) continue;
      const x = t % size;
      const y = (Math.floor(t / run) + offset) % size;
      if (density(x, y) < cover + 0.08) continue;
      // The head of each convoy dash is the bright exhaust; the rest is its fading wake.
      out.set(x, y, palette.colour(accent, phase < 2 ? wakeTone + 1 : wakeTone));
    }
  }
  return out;
}

/**
 * Distant orbital works for a landmark layer. `skyline`: a long, slightly
 * bowed orbital spar carrying stepped, chamfered towers in the Helix Forge
 * language, rows of amber and white window slits and a few spires with red
 * beacons. `arrays`: a truss with rows of flat mirror panels hung above and
 * below it, each tilted its own way; panels facing the light are bright with
 * a glint, the rest dark. Body in `ramp` with one lit edge toward the
 * upper-left.
 */
export function generateOrbitalWorks(seed: number, width: number, height: number, palette: Palette, ramp: string, kind: 'skyline' | 'arrays'): Raster {
  const rng = new SeededRandom(seed);
  const out = new Raster(width, height);
  const mask = new Uint8Array(width * height);
  const fill = (x0: number, y0: number, x1: number, y1: number): void => {
    for (let y = Math.max(0, Math.round(y0)); y <= Math.min(height - 1, Math.round(y1)); y++) for (let x = Math.max(0, Math.round(x0)); x <= Math.min(width - 1, Math.round(x1)); x++) mask[y * width + x] = 1;
  };
  const clear = (x: number, y: number): void => {
    if (x >= 0 && y >= 0 && x < width && y < height) mask[y * width + x] = 0;
  };
  const at = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < width && y < height && mask[y * width + x] === 1;
  const paintBody = (): void => {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (!at(x, y)) continue;
        const lit = !at(x, y - 1) || !at(x - 1, y);
        const shade = !at(x, y + 1) || !at(x + 1, y);
        out.set(x, y, palette.colour(ramp, lit && !shade ? 3 : shade && !lit ? 1 : 2));
      }
    }
  };

  if (kind === 'skyline') {
    const spar = height - 9;
    const bow = (x: number): number => Math.round(Math.sin((x / width) * Math.PI) * 3);
    for (let x = 1; x < width - 1; x++) {
      fill(x, spar - bow(x), x, spar - bow(x) + 2);
      // Under-truss: a hanger every six pixels.
      if (x % 6 === 0) fill(x, spar - bow(x) + 3, x, spar - bow(x) + 5);
    }
    const windows: [number, number][] = [];
    const beacons: [number, number][] = [];
    let x = 4 + rng.nextInt(6);
    while (x < width - 12) {
      const w = 6 + rng.nextInt(9);
      const h = Math.round((height - 16) * (0.3 + rng.nextFloat() * 0.7));
      const base = spar - bow(x + Math.floor(w / 2));
      // Stepped: each tier narrower than the one below, its top corners chamfered off.
      const tiers = 1 + rng.nextInt(3);
      let tw = w;
      let ty = base;
      for (let t = 0; t < tiers && tw >= 3; t++) {
        const th = Math.max(4, Math.round(h / tiers));
        const left = x + Math.round((w - tw) / 2);
        fill(left, ty - th, left + tw - 1, ty - 1);
        clear(left, ty - th);
        clear(left + tw - 1, ty - th);
        for (let wy = ty - th + 2; wy < ty - 1; wy += 2) for (let wx = left + 1; wx < left + tw - 1; wx++) if (rng.nextInt(5) < 2) windows.push([wx, wy]);
        ty -= th;
        tw -= 2 + rng.nextInt(2);
      }
      if (rng.nextInt(3) === 0) {
        const sx = x + Math.floor(w / 2);
        const sh = 4 + rng.nextInt(8);
        fill(sx, ty - sh, sx, ty - 1);
        beacons.push([sx, ty - sh - 1]);
      }
      x += w + 2 + rng.nextInt(7);
    }
    paintBody();
    // Window slits: Helix amber status strips and a few white ones; never all lit.
    for (const [wx, wy] of windows) if (at(wx, wy)) out.set(wx, wy, rng.nextInt(4) === 0 ? palette.colour('vela-alloy', 3) : palette.colour('klykk-brass', 3));
    for (const [bx, by] of beacons) if (by >= 0) out.set(bx, by, palette.colour('hazard-red', 3));
    return out;
  }

  // Arrays: a horizontal truss with mirror panels hung above and below it.
  const truss = Math.round(height / 2);
  for (let x = 2; x < width - 2; x++) {
    fill(x, truss, x, truss + 1);
    // A small king-post every eight pixels.
    if (x % 8 === 0) for (let k = -3; k <= 3; k++) fill(x + k, truss - 3 + Math.abs(k), x + k, truss - 3 + Math.abs(k));
  }
  const panels: { x0: number; y0: number; w: number; h: number; skew: number; bright: boolean }[] = [];
  for (let px = 4; px < width - 14; px += 13 + rng.nextInt(4)) {
    for (const side of [-1, 1]) {
      const w = 9 + rng.nextInt(3);
      const h = Math.round((height / 2 - 6) * (0.6 + rng.nextFloat() * 0.35));
      const skew = rng.nextInt(5) - 2;
      const y0 = side < 0 ? truss - 3 - h : truss + 4;
      panels.push({ x0: px, y0, w, h, skew, bright: rng.nextInt(3) !== 0 });
      // Each panel hangs on a strut from the truss.
      const sx = px + Math.floor(w / 2);
      fill(sx, Math.min(truss, y0 + h), sx, Math.max(truss, y0));
    }
  }
  paintBody();
  for (const p of panels) {
    for (let y = 0; y < p.h; y++) {
      const shift = Math.round((p.skew * y) / Math.max(1, p.h));
      for (let x = 0; x < p.w; x++) {
        const X = p.x0 + x + shift;
        const Y = p.y0 + y;
        if (X < 0 || Y < 0 || X >= width || Y >= height) continue;
        // Mirror cells in a 1-px frame grid; lit panels are brighter toward their upper-left.
        const frame = x === 0 || y === 0 || x === p.w - 1 || y === p.h - 1 || x % 3 === 0 || y % 4 === 0;
        const colour = frame ? palette.colour(ramp, 2) : p.bright ? palette.colour('vela-alloy', x + y < (p.w + p.h) / 2 ? 2 : 1) : palette.colour('steel', 1);
        out.set(X, Y, colour);
      }
    }
    if (p.bright) out.set(p.x0 + 1, p.y0 + 1, palette.colour('vela-alloy', 4));
  }
  return out;
}
