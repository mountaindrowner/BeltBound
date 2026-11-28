import { SeededRandom } from '../../../src/domain/random.ts';
import type { Palette } from './palette.ts';
import { Raster } from './raster.ts';

/**
 * Nacre's tile and horizon layers (masterplan §10.1 Nacre: "luminous emerald spores; violet living reef; soft
 * bioluminescent ribbon; dark leviathan silhouette; nacreous gas shell"). The gas shell (a giant) and the
 * leviathan are living sky bodies (src/render/sky-body.ts). Seeded, deterministic, palette ramps only, hard
 * alpha, ordered dither; no blur.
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

const wrap = (v: number, size: number): number => ((v % size) + size) % size;

/**
 * Luminous emerald spores for a near decorative layer: drifting clumps of tiny motes. Most are one dim pixel; a
 * few in each clump glow, with a plus of the darker tone round a bright core, the way a spore lights when it
 * catches the shell's glow. Clumps follow a slow noise so the field has drifts and gaps, never an even scatter.
 * Far too small to be mistaken for anything you can hit. Wraps in both axes.
 */
export function generateSporeTile(seed: number, size: number, count: number, palette: Palette, ramp: string): Raster {
  const rng = new SeededRandom(seed);
  const field = periodicNoise(seed + 3, 5);
  const out = new Raster(size, size);
  const top = palette.rampLength(ramp) - 1;
  const clumps = Math.max(3, Math.round(count / 18));
  const centres = Array.from({ length: clumps }, () => [rng.nextFloat() * size, rng.nextFloat() * size, 10 + rng.nextFloat() * size * 0.12] as const);
  for (let i = 0; i < count; i++) {
    const [cx, cy, r] = centres[rng.nextInt(clumps)]!;
    const a = rng.nextFloat() * Math.PI * 2;
    const d = Math.sqrt(rng.nextFloat()) * r;
    const x = Math.floor(wrap(cx + Math.cos(a) * d, size));
    const y = Math.floor(wrap(cy + Math.sin(a) * d, size));
    // Thin the clump where the drift noise is low.
    if (field(x / size, y / size) < 0.32 && rng.nextInt(3) !== 0) continue;
    const roll = rng.nextInt(12);
    if (roll < 9) {
      out.set(x, y, palette.colour(ramp, Math.min(top, roll < 6 ? 1 : 2)));
    } else {
      for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) out.set(wrap(x + ox, size), wrap(y + oy, size), palette.colour(ramp, Math.min(top, 2)));
      out.set(x, y, palette.colour(ramp, Math.min(top, roll === 11 ? 4 : 3)));
    }
  }
  return out;
}

/**
 * A soft bioluminescent ribbon: one long band of living light that winds across the tile and wraps left to right,
 * its edges frayed by ordered dither, brightest along a thin core that waxes and wanes along its length, with a
 * fainter second strand braided round it. Tones 0–2 only away from the core, so it stays a backdrop.
 */
export function generateRibbonTile(seed: number, size: number, palette: Palette, ramp: string, accent: string, width: number): Raster {
  const rng = new SeededRandom(seed);
  const out = new Raster(size, size);
  const top = palette.rampLength(ramp) - 1;
  const p1 = rng.nextFloat() * Math.PI * 2;
  const p2 = rng.nextFloat() * Math.PI * 2;
  // High in the tile, so a view that starts at its top sees the ribbon; one slow wave and a gentler second per tile.
  const base = size * (0.2 + rng.nextFloat() * 0.12);
  const centre = (x: number, k: number): number => base + Math.sin((x / size) * Math.PI * 2 + p1) * size * 0.07 + Math.sin((x / size) * Math.PI * 4 * k + p2) * size * 0.025;
  const thick = (x: number): number => width * (0.7 + 0.3 * Math.sin((x / size) * Math.PI * 6 + p2));
  for (let x = 0; x < size; x++) {
    const c = centre(x, 1);
    const c2 = centre(x, 1) + Math.sin((x / size) * Math.PI * 8 + p1) * width * 0.9;
    const w = thick(x);
    for (let y = 0; y < size; y++) {
      const b = bayer(x, y);
      const d = Math.abs(y - c) / w;
      const d2 = Math.abs(y - c2) / (w * 0.35);
      if (d < 1) {
        const glow = 1 - d;
        const level = glow * 3 + (b - 0.5) * 1.1;
        if (level < 0.35) continue;
        // Soft: the core reaches tone 2 only along its thickest stretches; the rest stays in tones 0-1.
        const tone = level > 2.75 && w > width * 0.85 && b < 0.4 ? Math.min(top, 2) : level > 1.9 ? 1 : 0;
        out.set(x, y, palette.colour(ramp, Math.min(top, tone)));
      } else if (d2 < 1 && (1 - d2) * 2 + (b - 0.5) > 0.8) {
        out.set(x, y, palette.colour(accent, 0));
      }
    }
  }
  return out;
}

/**
 * A violet living reef on the horizon (a landmark layer anchored low on the screen): a mass of rounded coral
 * heads along the bottom, branching fans and tall fronds rising out of it, lit faintly on the upper-left edges,
 * with polyp lights in the accent ramp scattered over the upper growth. Opaque below its skyline so it reads as
 * one living mass, transparent above. `foot` rows of the dark mass continue under it, so parallax in a tall sector
 * never lifts the reef's bottom edge into view.
 */
export function generateReefHorizon(seed: number, width: number, height: number, palette: Palette, ramp: string, accent: string, foot: number): Raster {
  return withFoot(reefGrowth(seed, width, height, palette, ramp, accent), foot, palette, ramp);
}

/** `foot` rows of the ramp's darkest tone under a horizon, so parallax never lifts its bottom edge into view. */
function withFoot(top: Raster, foot: number, palette: Palette, ramp: string): Raster {
  if (foot <= 0) return top;
  const out = new Raster(top.width, top.height + foot);
  out.blit(top, 0, 0);
  for (let y = top.height; y < top.height + foot; y++) for (let x = 0; x < top.width; x++) out.set(x, y, palette.colour(ramp, 0));
  return out;
}

function reefGrowth(seed: number, width: number, height: number, palette: Palette, ramp: string, accent: string): Raster {
  const rng = new SeededRandom(seed);
  const out = new Raster(width, height);
  const top = palette.rampLength(ramp) - 1;
  const accentTop = palette.rampLength(accent) - 1;
  const solid = new Uint8Array(width * height);
  const mark = (x: number, y: number): void => {
    if (x >= 0 && y >= 0 && x < width && y < height) solid[y * width + x] = 1;
  };
  // Coral heads: overlapping domes along the bottom.
  const heads = Math.max(4, Math.round(width / 14));
  for (let i = 0; i < heads; i++) {
    const cx = rng.nextFloat() * width;
    const r = height * (0.16 + rng.nextFloat() * 0.22);
    const cy = height - r * (0.2 + rng.nextFloat() * 0.4);
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) if (Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 1.25) <= r) mark(x, y);
  }
  for (let x = 0; x < width; x++) for (let y = Math.floor(height * 0.86); y < height; y++) mark(x, y);
  // Branching fans and fronds rising out of the mass.
  const tips: [number, number][] = [];
  const branch = (x0: number, y0: number, a0: number, len: number, w: number, depth: number): void => {
    let x = x0;
    let y = y0;
    let a = a0;
    for (let k = 0; k < len; k++) {
      for (let dx = -w; dx <= w; dx++) mark(Math.round(x + dx), Math.round(y));
      a += (rng.nextFloat() - 0.5) * 0.3;
      x += Math.cos(a);
      y += Math.sin(a);
      if (y < 1) break;
      if (depth > 0 && k > 3 && rng.nextInt(7) === 0) branch(x, y, a + (rng.nextInt(2) === 0 ? 0.55 : -0.55), Math.floor((len - k) * 0.7), Math.max(0, w - 1), depth - 1);
    }
    // Every branch ends in a rounded coral head (a polyp cluster), never a bare twig.
    const r = 1.6 + rng.nextFloat() * (w > 0 ? 2.4 : 1.4);
    for (let yy = Math.floor(y - r); yy <= Math.ceil(y + r); yy++) for (let xx = Math.floor(x - r); xx <= Math.ceil(x + r); xx++) if (Math.hypot(xx + 0.5 - x, yy + 0.5 - y) <= r) mark(xx, yy);
    tips.push([Math.round(x), Math.round(y - r + 1)]);
  };
  const fronds = Math.max(3, Math.round(width / 26));
  for (let i = 0; i < fronds; i++) {
    const x0 = rng.nextFloat() * width;
    const len = Math.floor(height * (0.35 + rng.nextFloat() * 0.5));
    branch(x0, height * 0.8, -Math.PI / 2 + (rng.nextFloat() - 0.5) * 0.7, Math.floor(len * 0.8), rng.nextInt(2) === 0 ? 2 : 1, 3);
  }
  // Shade: one dark tone for the mass, the lit upper-left edges a step up, a deeper tone low down.
  const at = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < width && y < height && solid[y * width + x] === 1;
  const shadeNoise = periodicNoise(seed + 9, 6);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!at(x, y)) continue;
      const b = bayer(x, y);
      const edge = !at(x - 1, y) || !at(x, y - 1);
      const depth = y / height + (shadeNoise(x / width, y / height) - 0.5) * 0.3 + (b - 0.5) * 0.18;
      // The reef stays a dark mass behind play (minable reef growths are a ramp step or two brighter): tone 0, the lit edge 1.
      let tone = depth < 0.4 && b < 0.3 ? 1 : 0;
      if (edge) tone = Math.min(top, 1);
      out.set(x, y, palette.colour(ramp, tone));
    }
  }
  // Polyp lights on the upper growth and at the frond tips.
  for (const [x, y] of tips) if (at(x, y)) out.set(x, y, palette.colour(accent, accentTop));
  const polyps = Math.round(width * 0.25);
  for (let i = 0; i < polyps; i++) {
    const x = rng.nextInt(width);
    const y = rng.nextInt(Math.max(1, Math.floor(height * 0.8)));
    if (at(x, y) && !at(x, y - 2)) out.set(x, y, palette.colour(accent, Math.min(accentTop, 2 + rng.nextInt(2))));
  }
  return out;
}

/**
 * The Silent Vault's fallen outer works on the horizon (a landmark layer anchored low): a row of black Meridian
 * monoliths, some standing, some leaning, some broken off at an angle, lit faintly along their upper-left edges,
 * with a few seams of dead Meridian light running up their faces. Transparent above the skyline.
 */
export function generateMonolithHorizon(seed: number, width: number, height: number, palette: Palette, ramp: string, accent: string, foot: number): Raster {
  return withFoot(monoliths(seed, width, height, palette, ramp, accent), foot, palette, ramp);
}

function monoliths(seed: number, width: number, height: number, palette: Palette, ramp: string, accent: string): Raster {
  const rng = new SeededRandom(seed);
  const out = new Raster(width, height);
  const solid = new Uint8Array(width * height);
  const seam = new Uint8Array(width * height);
  const count = Math.max(4, Math.round(width / 18));
  for (let i = 0; i < count; i++) {
    const cx = (i + 0.5 + (rng.nextFloat() - 0.5) * 0.6) * (width / count);
    const w = 5 + rng.nextFloat() * 9;
    const h = height * (0.3 + rng.nextFloat() * 0.65);
    const lean = (rng.nextFloat() - 0.5) * 0.5;
    const broken = rng.nextInt(3) === 0;
    const cut = (rng.nextFloat() - 0.5) * 1.2;
    const seamAt = rng.nextInt(3) === 0 ? (rng.nextFloat() - 0.5) * w * 0.6 : null;
    for (let y = 0; y < height; y++) {
      const up = height - y;
      if (up > h) continue;
      const mx = cx + lean * up;
      for (let x = Math.floor(mx - w / 2); x <= Math.ceil(mx + w / 2); x++) {
        if (x < 0 || x >= width) continue;
        const dx = x + 0.5 - mx;
        if (Math.abs(dx) > w / 2) continue;
        // A broken top is cut at an angle; a whole one is chamfered.
        const topY = broken ? h - (dx + w / 2) * cut : h - Math.max(0, Math.abs(dx) - w / 2 + 2);
        if (up > topY) continue;
        solid[y * width + x] = 1;
        if (seamAt !== null && Math.abs(dx - seamAt) < 0.5 && up < topY * 0.85 && up > topY * 0.25) seam[y * width + x] = 1;
      }
    }
  }
  const at = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < width && y < height && solid[y * width + x] === 1;
  const top = palette.rampLength(ramp) - 1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!at(x, y)) continue;
      const edge = !at(x - 1, y) || !at(x, y - 1);
      out.set(x, y, palette.colour(ramp, edge ? Math.min(top, 2) : y > height * 0.8 ? 0 : 1));
      if (seam[y * width + x]) out.set(x, y, palette.colour(accent, 0));
    }
  }
  return out;
}
