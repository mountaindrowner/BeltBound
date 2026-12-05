import type { HullMountKind } from '../../../src/domain/content-types.ts';

/**
 * The hardpoint plan (M6-HARDPOINTS-01). The owner marked every player hull on the Hardpoint Grid page (a coarse tap
 * grid over the sprite; docs/design/hardpoints/owner-marks-2026-12-05.json): `gun` a built-in gun, `extra` an extra spot
 * a shipyard could fit later, `mining` a mining laser emitter. The owner: "Simple grid, simple snap-on, like indicators,
 * and you do the hard work of aligning and organizing and figuring out the logic behind it"; and then: "I sought
 * symmetry for the most part, unless the ship wasn't symmetrical. And guns on top or in the center or on solid parts of
 * the ship and not the edges are meant to be able to shoot in any direction."
 *
 * This module turns the taps into hardpoints, deterministically, from the compiled sprites' alpha masks:
 *
 * 1. **Shift.** The page's grid was not centred on the ship, and a hull's note may say so ("Shift to the right three
 *    pixels"). The owner's intended points are the tapped square centres moved that many sprite px (+x right, −x left).
 *    "2 to 3" and "3 or 4" read as 3 (`noteShift`).
 * 2. **Mirror axis.** Each hull's axis is the vertical line that best mirrors its base art's alpha mask onto itself
 *    (`mirrorAxis`, half-pixel steps). A hull whose best mirror matches at least `SYMMETRIC_SCORE` of its opaque pixels
 *    is symmetric; the Ragline hulls are not, and keep the owner's layout as placed.
 * 3. **Pairs and the centre line** (symmetric hulls only). Two marks of the same kind whose mirror images are within
 *    about a square of each other (`PAIR_SQUARES`; closer to mirroring than they are apart) are a pair: they are placed
 *    exactly symmetric about the axis at their mean distance from it and their mean height. A lone mark within
 *    `CENTRE_SQUARES` of the axis sits on it. Any other lone mark is kept where it is and listed.
 * 4. **On the hull.** Each point is moved only as far as needed to stand on solid hull (`onHull`: the four pixels round
 *    the point opaque and most of the 4×4 block round it). Interior marks stay where the owner put them; marks in empty
 *    space (the shifted grid) move to the nearest solid pixel. Pairs move together, centre marks along the axis.
 * 5. **Mount kind** for guns and extra spots (`mountKind`): a point on top of the ship (`solidity` of the 8×8 block round
 *    it at least `INTERIOR_SOLIDITY`) is a **turret** that fires over the deck in any direction. Only points at the
 *    outline are side mounts: **fixed** forward if on the nose (front `FRONT_SHARE` of the hull's length, within
 *    `NOSE_HALF_WIDTH` of its half-width from the axis), **port** or **starboard** by side otherwise; an outline point on
 *    the centre line astern is a turret.
 * 6. **Ids**: weapon-1..N, mining-1..N, extra-1..N, each ordered front to back, then port before starboard.
 *
 * Points are pixel-edge coordinates from the hull pivot, ship facing north (content/hulls.json slot `at`; art anchors).
 */

export type MarkKind = 'gun' | 'extra' | 'mining';

export interface OwnerMark {
  readonly cx: number;
  readonly cy: number;
  readonly what: MarkKind;
  readonly at: readonly [number, number];
}

export interface OwnerHullMarks {
  readonly hull: string;
  readonly name: string;
  readonly cellPx: number;
  readonly note: string;
  readonly cells: readonly OwnerMark[];
}

/** An alpha mask: is the pixel at (x, y) (raster coordinates) opaque? Outside the raster is empty. */
export interface Mask {
  readonly width: number;
  readonly height: number;
  readonly pivot: readonly [number, number];
  opaque(x: number, y: number): boolean;
}

export const SYMMETRIC_SCORE = 0.92;
export const PAIR_SQUARES = 1.25;
export const CENTRE_SQUARES = 0.75;
/** A lone mark this close to the axis (px) is on it even on a fine grid. */
export const CENTRE_MIN_PX = 3;
/** Two kits side by side need this many px between their points (a gun kit is 7 px wide); mining heads need less. */
export const MIN_PAIR_GAP_PX = 8;
export const MIN_MINING_GAP_PX = 4;
export const INTERIOR_SOLIDITY = 0.9;
export const FRONT_SHARE = 0.4;
export const NOSE_HALF_WIDTH = 0.3;
/** The furthest a mark may be moved onto the hull, in squares (beyond it the mark cannot be honoured). */
export const MAX_SNAP_SQUARES = 3;

/** The sprite-pixel shift a hull's note asks for (+ right, − left); 0 when it asks none. */
export function noteShift(note: string): number {
  const text = note.toLowerCase();
  const dir = /\bright\b/.test(text) ? 1 : /\bleft\b/.test(text) ? -1 : 0;
  if (dir === 0 || !/\b(shift|shifted|nudge|move)\b/.test(text)) return 0;
  const words: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5 };
  const nums = [...text.matchAll(/\b(\d+|one|two|three|four|five)\b/g)].map((m) => words[m[1]!] ?? Number(m[1]));
  if (nums.length === 0) return 0;
  // "2 to 3" and "three or four": 3 (the owner's guidance); otherwise the first number.
  const pick = nums.includes(3) ? 3 : nums[0]!;
  return dir * pick;
}

/** Mask builder from any raster with an alpha channel. */
export function maskOf(raster: { readonly width: number; readonly height: number; alpha(x: number, y: number): number }, pivot: readonly [number, number]): Mask {
  return {
    width: raster.width,
    height: raster.height,
    pivot,
    opaque: (x, y) => x >= 0 && y >= 0 && x < raster.width && y < raster.height && raster.alpha(x, y) !== 0,
  };
}

/** The union of several masks sharing a pivot convention (a hull and its composites). */
export function unionMask(masks: readonly Mask[]): Mask {
  const first = masks[0]!;
  return {
    width: first.width,
    height: first.height,
    pivot: first.pivot,
    opaque: (x, y) => masks.some((m) => m.opaque(x - first.pivot[0] + m.pivot[0], y - first.pivot[1] + m.pivot[1])),
  };
}

/**
 * The vertical mirror axis that best maps the mask onto itself: `axis` in pixel-edge coordinates from the pivot (a
 * multiple of 0.5), `score` the share of opaque pixels whose mirror image is opaque.
 */
export function mirrorAxis(mask: Mask): { axis: number; score: number } {
  let opaque = 0;
  for (let y = 0; y < mask.height; y++) for (let x = 0; x < mask.width; x++) if (mask.opaque(x, y)) opaque++;
  let best = { twice: mask.width, score: -1 };
  // 2a runs over integers: pixel column c mirrors to 2a − 1 − c.
  for (let twice = Math.floor(mask.width / 2); twice <= Math.ceil((mask.width * 3) / 2); twice++) {
    let match = 0;
    for (let y = 0; y < mask.height; y++) for (let x = 0; x < mask.width; x++) if (mask.opaque(x, y) && mask.opaque(twice - 1 - x, y)) match++;
    const score = opaque === 0 ? 0 : match / opaque;
    const closer = Math.abs(twice - mask.width) < Math.abs(best.twice - mask.width);
    if (score > best.score + 1e-9 || (Math.abs(score - best.score) <= 1e-9 && closer)) best = { twice, score };
  }
  return { axis: best.twice / 2 - mask.pivot[0], score: Math.round(best.score * 10000) / 10000 };
}

/** Share of opaque pixels in the 8×8 block centred on the edge point `at` (symmetric under mirroring). */
export function solidity(mask: Mask, at: readonly [number, number], half = 4): number {
  const px = at[0] + mask.pivot[0];
  const py = at[1] + mask.pivot[1];
  let n = 0;
  for (let y = py - half; y < py + half; y++) for (let x = px - half; x < px + half; x++) if (mask.opaque(x, y)) n++;
  return n / (4 * half * half);
}

/** Does the edge point stand on solid hull: its four pixels opaque, and at least 12 of the 16 round them? */
export function onHull(mask: Mask, at: readonly [number, number]): boolean {
  const px = at[0] + mask.pivot[0];
  const py = at[1] + mask.pivot[1];
  for (const [dx, dy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]] as const) if (!mask.opaque(px + dx, py + dy)) return false;
  return solidity(mask, at, 2) >= 0.75;
}

/** Integer offsets in rings of growing distance, deterministic order (distance, then |dy|, then dy, then dx). */
function offsets(radius: number): [number, number][] {
  const out: [number, number][] = [];
  const r = Math.ceil(radius);
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.hypot(dx, dy) <= radius) out.push([dx, dy]);
  return out.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]) || Math.abs(a[1]) - Math.abs(b[1]) || a[1] - b[1] || a[0] - b[0]);
}

/** The nearest point to `at` (itself if it qualifies) for which `ok` holds, within `radius` px; null if none. */
export function nearest(at: readonly [number, number], radius: number, ok: (p: [number, number]) => boolean): [number, number] | null {
  for (const [dx, dy] of offsets(radius)) {
    const p: [number, number] = [at[0] + dx, at[1] + dy];
    if (ok(p)) return p;
  }
  return null;
}

export interface PlannedPoint {
  readonly id: string;
  readonly what: MarkKind;
  readonly at: readonly [number, number];
  /** Guns and extra spots: where it can fire (see `mountKind`). */
  readonly mount?: HullMountKind;
  /** The owner's tap, after the note's shift. */
  readonly marked: readonly [number, number];
  /** How the point was placed. */
  readonly placed: 'pair' | 'centre' | 'lone' | 'as-placed' | 'kept';
  /** Px moved from the shifted tap. */
  readonly moved: number;
  readonly solidity: number;
}

export interface HullPlan {
  readonly hull: string;
  readonly name: string;
  readonly cellPx: number;
  readonly shift: number;
  readonly axis: number;
  readonly mirrorScore: number;
  readonly symmetric: boolean;
  /** The front and back of the hull's opaque art (pivot y coordinates), for the mount rule. */
  readonly extent: { readonly top: number; readonly bottom: number; readonly halfWidth: number };
  readonly guns: readonly PlannedPoint[];
  readonly mining: readonly PlannedPoint[];
  readonly extras: readonly PlannedPoint[];
  /** Marks moved more than a square, lone marks on a symmetric hull, marks that could not be honoured. */
  readonly remarks: readonly string[];
}

/** The mount kind of a gun or extra spot at `at` (see the module comment). */
export function mountKind(mask: Mask, at: readonly [number, number], axis: number, extent: HullPlan['extent']): HullMountKind {
  const off = at[0] - axis;
  if (solidity(mask, at) >= INTERIOR_SOLIDITY) return 'turret';
  const front = at[1] - extent.top <= FRONT_SHARE * (extent.bottom - extent.top);
  const nearAxis = Math.abs(off) <= Math.max(1, NOSE_HALF_WIDTH * extent.halfWidth);
  if (front && nearAxis) return 'fixed';
  if (Math.abs(off) <= 1) return 'turret';
  return off < 0 ? 'port' : 'starboard';
}

function extentOf(mask: Mask, axis: number): HullPlan['extent'] {
  let top = Infinity;
  let bottom = -Infinity;
  let half = 0;
  for (let y = 0; y < mask.height; y++) {
    for (let x = 0; x < mask.width; x++) {
      if (!mask.opaque(x, y)) continue;
      top = Math.min(top, y - mask.pivot[1]);
      bottom = Math.max(bottom, y + 1 - mask.pivot[1]);
      half = Math.max(half, Math.abs(x + 0.5 - mask.pivot[0] - axis) + 0.5);
    }
  }
  return { top, bottom, halfWidth: half };
}

const mirrorX = (x: number, axis: number): number => 2 * axis - x;

interface Working {
  readonly what: MarkKind;
  readonly marked: [number, number];
  /** The tap before the note's shift (a uniform shift cannot make two taps less of a mirror pair). */
  readonly raw: [number, number];
  at: [number, number];
  placed: PlannedPoint['placed'];
  partner: Working | null;
}

/**
 * Plan one hull from the owner's marks. `mask` is what the hull shows (its base sprite with any composite); `shape` is
 * the bare hull art the mirror axis is found on (a composite's bolt-on kit does not make a hull asymmetric).
 */
export function planHull(marks: OwnerHullMarks, mask: Mask, shape: Mask = mask): HullPlan {
  const shift = noteShift(marks.note);
  const { axis, score } = mirrorAxis(shape);
  const symmetric = score >= SYMMETRIC_SCORE;
  const extent = extentOf(mask, symmetric ? axis : 0);
  const sideAxis = symmetric ? axis : 0;
  const cell = marks.cellPx;
  const remarks: string[] = [];
  const work: Working[] = marks.cells.map((c) => ({ what: c.what, marked: [c.at[0] + shift, c.at[1]], raw: [c.at[0], c.at[1]], at: [c.at[0] + shift, c.at[1]], placed: 'as-placed', partner: null }));
  const radius = Math.max(8, MAX_SNAP_SQUARES * cell);
  const label = (w: Working): string => `${w.what} marked at ${w.marked.join(',')}`;

  if (symmetric) {
    // Pairs: greedy by how far from mirroring, among same-kind marks.
    const cands: { a: Working; b: Working; miss: number }[] = [];
    for (let i = 0; i < work.length; i++) {
      for (let j = 0; j < work.length; j++) {
        const a = work[i]!;
        const b = work[j]!;
        if (i === j || a.what !== b.what || a.marked[0] >= b.marked[0]) continue;
        const miss = Math.min(Math.abs(a.marked[0] + b.marked[0] - 2 * axis), Math.abs(a.raw[0] + b.raw[0] - 2 * axis));
        const dy = Math.abs(a.marked[1] - b.marked[1]);
        const apart = b.marked[0] - a.marked[0];
        if (miss <= PAIR_SQUARES * cell && dy <= PAIR_SQUARES * cell && miss < apart) cands.push({ a, b, miss: miss + dy });
      }
    }
    cands.sort((p, q) => p.miss - q.miss || p.a.marked[1] - q.a.marked[1] || p.a.marked[0] - q.a.marked[0]);
    for (const c of cands) {
      if (c.a.partner || c.b.partner) continue;
      c.a.partner = c.b;
      c.b.partner = c.a;
      if (Math.min(Math.abs(c.a.marked[0] + c.b.marked[0] - 2 * axis), Math.abs(c.a.raw[0] + c.b.raw[0] - 2 * axis)) > cell / 2 || Math.abs(c.a.marked[1] - c.b.marked[1]) > cell / 2) remarks.push(`${label(c.a)} and ${label(c.b)} were a square or so off mirroring: paired`);
    }
    for (const w of work) {
      if (w.partner) {
        if (w.marked[0] > w.partner.marked[0]) continue; // placed with its left partner
        const p = w.partner;
        // Mean distance from the axis, on a point the axis allows (whole pixels both sides).
        const d0 = (p.marked[0] - w.marked[0]) / 2;
        const frac = Math.abs(axis % 1) === 0.5 ? 0.5 : 0;
        const gap = w.what === 'mining' ? MIN_MINING_GAP_PX : MIN_PAIR_GAP_PX;
        const d = Math.max(Math.ceil(gap / 2 - frac) + frac, Math.round(d0 - frac) + frac);
        if (d > d0 + 1) remarks.push(`${label(w)} and ${label(p)} sat ${2 * d0} px apart: spread to ${2 * d} so their kits do not overlap`);
        const y = Math.round((w.marked[1] + p.marked[1]) / 2);
        const start: [number, number] = [axis - d, y];
        const pairOk = (q: [number, number]): boolean => q[0] < axis && onHull(mask, q) && onHull(mask, [mirrorX(q[0], axis), q[1]]);
        const spot = nearest(start, radius, pairOk);
        if (spot === null) {
          remarks.push(`${label(w)} and ${label(p)}: no symmetric solid spot within ${radius} px; kept as placed`);
          w.placed = p.placed = 'lone';
          w.partner = p.partner = null;
          continue;
        }
        w.at = spot;
        p.at = [mirrorX(spot[0], axis), spot[1]];
        w.placed = p.placed = 'pair';
      } else if (Math.min(Math.abs(w.marked[0] - axis), Math.abs(w.raw[0] - axis)) <= Math.max(CENTRE_MIN_PX, CENTRE_SQUARES * cell)) {
        const x = axis % 1 === 0 ? axis : Math.floor(axis);
        const spot = nearest([x, w.marked[1]], radius, (q) => q[0] === x && onHull(mask, q));
        if (spot === null) remarks.push(`${label(w)}: nothing solid on the centre line nearby; snapped off it`);
        else {
          w.at = spot;
          w.placed = 'centre';
        }
      } else {
        w.placed = 'lone';
        remarks.push(`${label(w)} has no mirror partner on a symmetric hull: kept on its side`);
      }
    }
  }
  for (const w of work) {
    if (w.placed === 'pair' || w.placed === 'centre') continue;
    const spot = nearest(w.at, radius, (q) => onHull(mask, q));
    if (spot === null) remarks.push(`${label(w)}: no solid hull within ${radius} px; could not be honoured`);
    else w.at = spot;
  }

  const counters: Record<MarkKind, string> = { gun: 'weapon', mining: 'mining', extra: 'extra' };
  const ordered = (what: MarkKind): PlannedPoint[] =>
    work
      .filter((w) => w.what === what)
      .sort((a, b) => a.at[1] - b.at[1] || a.at[0] - b.at[0])
      .map((w, i): PlannedPoint => {
        const moved = Math.round(Math.hypot(w.at[0] - w.marked[0], w.at[1] - w.marked[1]) * 10) / 10;
        if (moved > cell) remarks.push(`${label(w)} moved ${moved} px (more than a square) to ${w.at.join(',')}`);
        let mount: HullMountKind | undefined;
        if (what !== 'mining') {
          // A pair shares one rule: its kind is decided on the port point and mirrored.
          const port = w.placed === 'pair' && w.partner && w.at[0] > axis ? w.partner.at : w.at;
          const k = mountKind(mask, port, sideAxis, extent);
          mount = port === w.at ? k : k === 'port' ? 'starboard' : k;
        }
        return { id: `${counters[what]}-${i + 1}`, what, at: [w.at[0], w.at[1]], ...(mount ? { mount } : {}), marked: w.marked, placed: w.placed, moved, solidity: Math.round(solidity(mask, w.at) * 1000) / 1000 };
      });
  const guns = ordered('gun');
  const mining = ordered('mining');
  const extras = ordered('extra');
  const all = [...guns, ...mining, ...extras];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (all[i]!.at[0] === all[j]!.at[0] && all[i]!.at[1] === all[j]!.at[1]) remarks.push(`${all[i]!.id} and ${all[j]!.id} landed on the same point ${all[i]!.at.join(',')}`);
  return { hull: marks.hull, name: marks.name, cellPx: cell, shift, axis, mirrorScore: score, symmetric, extent, guns, mining, extras, remarks };
}
