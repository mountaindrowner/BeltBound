/**
 * How far a ship really reaches, and the wards fitted round it (owner, 2026-12-08: "the ward should be bigger than the
 * ship … like 10% bigger than the ship … so that it's not clipping with the ship. It should cover the whole ship").
 *
 * The extents come from the pixels, never from hand-tuned numbers: every opaque pixel of the composed ship (the hull
 * sprite, its snap-on kits on their anchors, each gun at every angle it may be drawn at inside its arcs, and the
 * signature magic piece over all its frames), as the corners of its pixel square, in the hull's own frame (pivot at
 * 0,0, facing north). Two wards are fitted to them, each with WARD_MARGIN (10%) on every side and a little more for the
 * whole-pixel rounding:
 * - the Arcshell bubble (src/render/shield-fx.ts): an ellipse that turns with the hull, centred on the extents' box,
 *   the smallest of its shape that holds every corner, then grown by the margin;
 * - the ripple ward (src/render/spell-fx.ts): a hexagonal prism that spins on its own and is seen at a tilt, so it is
 *   fitted to the disc the ship sweeps as it turns: its squashed, lifted hexagons hold that disc plus the margin.
 *
 * Pure: masks in (a Phaser texture read once in the scene, an art raster in tests), numbers out. The scene keeps one
 * result per sprite and fit.
 */
import type { MagicSheet } from './ship-magic.ts';

/** A sprite's alpha as 1 (opaque) or 0, row by row. */
export interface AlphaMask {
  readonly w: number;
  readonly h: number;
  readonly opaque: Uint8Array;
}

/** One drawn part of a ship. */
export interface ExtentPart {
  readonly mask: AlphaMask;
  /** The part's pivot inside its frame (pixel edges): what it turns about. */
  readonly pivot: readonly [number, number];
  /** Where that pivot sits from the hull's pivot (the hull facing north). The hull itself: 0, 0. */
  readonly x: number;
  readonly y: number;
  /** Angles (radians, clockwise from the nose) the part may be drawn at; a part that never turns: [0]. */
  readonly angles: readonly number[];
}

/** The margin every ward keeps from the ship's farthest pixel, as a share of its reach. */
export const WARD_MARGIN = 0.1;
/** At least this many pixels of margin (a small hull's 10% is under a pixel), and the rounding of the centre. */
export const WARD_MIN_GAP = 2;

export interface ShipExtents {
  /** The box of every opaque corner, from the hull's pivot (pixel edges). */
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
  /** Every opaque corner from the hull's pivot, x then y. */
  readonly points: Float64Array;
  /** The corners' convex outline (what any convex ward must hold), x then y, from the pivot. */
  readonly outline: Float64Array;
}

/**
 * The composed ship's opaque corners, their box and their convex outline. A turning part's corners are taken at each of
 * its angles; each pixel square's four corners are used, so a ward that holds them holds the whole pixel.
 */
export function shipExtents(parts: readonly ExtentPart[]): ShipExtents {
  const seen = new Set<string>();
  const xs: number[] = [];
  const ys: number[] = [];
  const add = (x: number, y: number): void => {
    // Quarter-pixel keys: rotated corners land off the grid, and the same corner is kept once.
    const key = `${Math.round(x * 4)},${Math.round(y * 4)}`;
    if (seen.has(key)) return;
    seen.add(key);
    xs.push(x);
    ys.push(y);
  };
  for (const part of parts) {
    const { mask } = part;
    // The part's edge pixels are enough: an inside pixel's corners are all shared with its neighbours'.
    const opaque = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < mask.w && y < mask.h && mask.opaque[y * mask.w + x] === 1;
    const corners: [number, number][] = [];
    const keep = new Set<string>();
    for (let y = 0; y < mask.h; y++) {
      for (let x = 0; x < mask.w; x++) {
        if (!opaque(x, y) || (opaque(x - 1, y) && opaque(x + 1, y) && opaque(x, y - 1) && opaque(x, y + 1))) continue;
        for (const [cx, cy] of [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]] as const) {
          const k = `${cx},${cy}`;
          if (keep.has(k)) continue;
          keep.add(k);
          corners.push([cx - part.pivot[0], cy - part.pivot[1]]);
        }
      }
    }
    for (const a of part.angles.length > 0 ? part.angles : [0]) {
      const c = Math.cos(a);
      const s = Math.sin(a);
      for (const [px, py] of corners) add(part.x + px * c - py * s, part.y + px * s + py * c);
    }
  }
  const points = new Float64Array(xs.length * 2);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < xs.length; i++) {
    points[i * 2] = xs[i]!;
    points[i * 2 + 1] = ys[i]!;
    minX = Math.min(minX, xs[i]!);
    maxX = Math.max(maxX, xs[i]!);
    minY = Math.min(minY, ys[i]!);
    maxY = Math.max(maxY, ys[i]!);
  }
  if (xs.length === 0) return { minX: 0, minY: 0, maxX: 0, maxY: 0, points, outline: points };
  return { minX, minY, maxX, maxY, points, outline: convexOutline(xs, ys) };
}

/** The convex hull of the points (monotone chain), x then y. */
function convexOutline(xs: readonly number[], ys: readonly number[]): Float64Array {
  const order = xs.map((_, i) => i).sort((a, b) => xs[a]! - xs[b]! || ys[a]! - ys[b]!);
  const cross = (o: number, a: number, b: number): number => (xs[a]! - xs[o]!) * (ys[b]! - ys[o]!) - (ys[a]! - ys[o]!) * (xs[b]! - xs[o]!);
  const lower: number[] = [];
  for (const i of order) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, i) <= 0) lower.pop();
    lower.push(i);
  }
  const upper: number[] = [];
  for (let k = order.length - 1; k >= 0; k--) {
    const i = order[k]!;
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, i) <= 0) upper.pop();
    upper.push(i);
  }
  const hull = [...lower.slice(0, -1), ...upper.slice(0, -1)];
  const out = new Float64Array(hull.length * 2);
  hull.forEach((i, k) => {
    out[k * 2] = xs[i]!;
    out[k * 2 + 1] = ys[i]!;
  });
  return out;
}

/** The most a bubble may be stretched (long hulls still wear a bubble, not a sleeve: src/render/shield-look.ts). */
const MAX_ASPECT = 1.5;

/** Grow a fitted size by the margin: WARD_MARGIN of it, at least WARD_MIN_GAP px, whole pixels. */
function grown(v: number): number {
  return Math.ceil(Math.max(v * (1 + WARD_MARGIN), v + WARD_MIN_GAP));
}

/**
 * Search centres round the box's centre (a quarter of the box each way, 1 px then 0.25 px steps) for the one where
 * `cost` is least. `cost` returns Infinity for a centre it cannot use.
 */
function bestCentre(ext: ShipExtents, cost: (cx: number, cy: number) => number): { readonly cx: number; readonly cy: number } {
  let bx = (ext.minX + ext.maxX) / 2;
  let by = (ext.minY + ext.maxY) / 2;
  let best = cost(bx, by);
  const qx = Math.ceil((ext.maxX - ext.minX) / 4);
  const qy = Math.ceil((ext.maxY - ext.minY) / 4);
  const ox = bx;
  const oy = by;
  for (let dy = -qy; dy <= qy; dy++) {
    for (let dx = -qx; dx <= qx; dx++) {
      const c = cost(ox + dx, oy + dy);
      if (c < best) [best, bx, by] = [c, ox + dx, oy + dy];
    }
  }
  const cx0 = bx;
  const cy0 = by;
  for (let dy = -1; dy <= 1; dy += 0.25) {
    for (let dx = -1; dx <= 1; dx += 0.25) {
      const c = cost(cx0 + dx, cy0 + dy);
      if (c < best) [best, bx, by] = [c, cx0 + dx, cy0 + dy];
    }
  }
  return { cx: bx, cy: by };
}

/** The Arcshell bubble fitted to a ship: its centre from the pivot (ship facing north) and half-axes. */
export interface WardEllipse {
  readonly cx: number;
  readonly cy: number;
  /** Half-axes across the hull and along it (px). */
  readonly rx: number;
  readonly ry: number;
}

/**
 * The Arcshell bubble for these extents: centred on their box (rounded to whole pixels, as the scene draws it), the
 * smallest-area ellipse no more than 1.5:1 that holds every opaque corner, grown by WARD_MARGIN on every side (at least
 * WARD_MIN_GAP px), in whole pixels.
 */
export function wardEllipse(ext: ShipExtents): WardEllipse {
  const p = ext.outline;
  if (p.length === 0) return { cx: 0, cy: 0, rx: 6, ry: 6 };
  const ASPECTS = 24;
  const fit = (cx: number, cy: number): { a: number; t: number } => {
    let best = { a: Infinity, t: 1, area: Infinity };
    for (let k = 0; k <= ASPECTS; k++) {
      const t = MAX_ASPECT ** ((2 * k) / ASPECTS - 1);
      let a = 0;
      for (let i = 0; i < p.length; i += 2) a = Math.max(a, Math.hypot(p[i]! - cx, (p[i + 1]! - cy) / t));
      if (a * a * t < best.area) best = { a, t, area: a * a * t };
    }
    return best;
  };
  // Centred on the box, so the margin reads even on both ends: the least-area centre sits toward a hull's wide end and
  // leaves a long empty bubble behind it (the Kestrel: 5 px over the nose, 17 px past the engines).
  const cx = Math.round((ext.minX + ext.maxX) / 2);
  const cy = Math.round((ext.minY + ext.maxY) / 2);
  const f = fit(cx, cy);
  return { cx, cy, rx: Math.max(6, grown(f.a)), ry: Math.max(6, grown(f.a * f.t)) };
}

/** The ripple ward fitted to a ship: its centre from the pivot, the disc the ship sweeps, and the prism's corner radius. */
export interface WardHex {
  readonly cx: number;
  readonly cy: number;
  /** The farthest opaque corner from the centre (px). */
  readonly reach: number;
  /** The hexagon's corner radius (px). */
  readonly r: number;
}

/**
 * The ripple ward for these extents, a hexagonal prism tilted `tilt` toward the camera with lids `height` px above and
 * below the hull's plane. It spins freely and the hull turns under it, so it holds the disc the ship sweeps (centred
 * where that disc is smallest): each lid's hexagon, squashed by cos(tilt) and lifted by height·sin(tilt), contains the
 * ellipse inscribed in it, and that ellipse holds the disc plus WARD_MARGIN (at least WARD_MIN_GAP px).
 */
export function wardHex(ext: ShipExtents, tilt: number, height: number): WardHex {
  const p = ext.outline;
  const reachFrom = (cx: number, cy: number): number => {
    let r = 0;
    for (let i = 0; i < p.length; i += 2) r = Math.max(r, Math.hypot(p[i]! - cx, p[i + 1]! - cy));
    return r;
  };
  const centre = bestCentre(ext, (cx, cy) => reachFrom(Math.round(cx), Math.round(cy)));
  const cx = Math.round(centre.cx);
  const cy = Math.round(centre.cy);
  const reach = reachFrom(cx, cy);
  const lift = Math.abs(height * Math.sin(tilt));
  const r = Math.ceil((Math.max(reach * (1 + WARD_MARGIN), reach + WARD_MIN_GAP) + lift) / (Math.cos(Math.PI / 6) * Math.max(0.2, Math.cos(tilt))));
  return { cx, cy, reach, r };
}

/**
 * Angles a gun may be drawn at inside its arcs, for the extents: every whole step of `steps` round the circle that its
 * arcs contain (`contains`), plus its rest angle. A part that does not turn passes [0] instead.
 */
export function sweepAngles(contains: (a: number) => boolean, rest: number, steps = 32): number[] {
  const out = [rest];
  for (let k = 0; k < steps; k++) {
    const a = (k / steps) * Math.PI * 2;
    const n = a > Math.PI ? a - Math.PI * 2 : a;
    if (contains(n)) out.push(n);
  }
  return out;
}

/** A signature magic piece (src/render/ship-magic.ts) as a part: every cell set in any frame, near or far. */
export function sheetPart(sheet: MagicSheet): ExtentPart {
  const opaque = new Uint8Array(sheet.w * sheet.h);
  for (const layer of [sheet.far, sheet.near]) for (const frame of layer) for (let i = 0; i < frame.length; i++) if (frame[i] !== 0) opaque[i] = 1;
  return { mask: { w: sheet.w, h: sheet.h, opaque }, pivot: [-sheet.x, -sheet.y], x: 0, y: 0, angles: [0] };
}
