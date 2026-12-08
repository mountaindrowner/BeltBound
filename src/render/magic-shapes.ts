import { MAGIC_FLASH, MAGIC_TONES, PRISM, type MagicKind } from './magic-palette.ts';

/**
 * Small magic shapes drawn in whole pixels (Magitech retrofit R1, docs/adr/0003-magitech-direction.md; the approved
 * look is docs/design/magitech/motion.js and sandbox/sandbox.js): 1-px lines plotted pixel by pixel, the conjured
 * tetrahedron on a firing gun's muzzle (the weapon triangle as a turning 3D pyramid), and the mining sigil (a circle
 * split by a line) where a beam touches rock. Pure geometry plus a pixel sink; nothing here reads or changes game
 * state, allocates per pixel or keeps memory between frames (the caller keeps the conjure level).
 */

/** Where pixels go: one 1x1 pixel in a palette colour, with a render-time alpha (particles fade; sprites never do). */
export type PixelPlot = (colour: number, alpha: number, x: number, y: number) => void;

/** A 1-px line from (x0, y0) to (x1, y1) on whole pixels (Bresenham), both ends included. */
export function plotLine(plot: PixelPlot, x0: number, y0: number, x1: number, y1: number, colour: number, alpha: number): void {
  let x = Math.round(x0);
  let y = Math.round(y0);
  const xe = Math.round(x1);
  const ye = Math.round(y1);
  const dx = Math.abs(xe - x);
  const dy = -Math.abs(ye - y);
  const sx = x < xe ? 1 : -1;
  const sy = y < ye ? 1 : -1;
  let e = dx + dy;
  for (let i = 0; i < 256; i++) {
    plot(colour, alpha, x, y);
    if (x === xe && y === ye) return;
    const e2 = 2 * e;
    if (e2 >= dy) {
      e += dy;
      x += sx;
    }
    if (e2 <= dx) {
      e += dx;
      y += sy;
    }
  }
}

/** The tetrahedron: four corners of a cube (|x| = |y| = |z| = 1) and its six edges. */
const TETRA_V = [1, 1, 1, -1, -1, 1, -1, 1, -1, 1, -1, -1] as const;
export const TETRA_EDGES: readonly (readonly [number, number])[] = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]];
/** Depth (in shape units) past which an edge is a far edge, drawn darker and fainter. */
export const FAR_Z = 0.2;

/**
 * The tetrahedron's corners on screen: turned `ax` about the screen's x axis then `ay` about its y axis, a slight
 * perspective (a camera 4 units away), scaled by `size` px, centred on (cx, cy). Writes x, y and depth (larger is
 * farther) for each of the four corners into `out` (12 numbers) and returns it.
 */
export function projectTetra(cx: number, cy: number, size: number, ax: number, ay: number, out: Float64Array): Float64Array {
  const cxs = Math.cos(ax);
  const sxs = Math.sin(ax);
  const cys = Math.cos(ay);
  const sys = Math.sin(ay);
  for (let i = 0; i < 4; i++) {
    const a = TETRA_V[i * 3]!;
    const b = TETRA_V[i * 3 + 1]!;
    const c = TETRA_V[i * 3 + 2]!;
    const y1 = b * cxs - c * sxs;
    const z1 = b * sxs + c * cxs;
    const x2 = a * cys + z1 * sys;
    const z2 = -a * sys + z1 * cys;
    const f = 4 / (4 + z2);
    out[i * 3] = cx + x2 * size * f;
    out[i * 3 + 1] = cy + y1 * size * f;
    out[i * 3 + 2] = z2;
  }
  return out;
}

/** Conjure timing and size (render-only; real milliseconds). */
export const CONJURE = {
  /** It grows in over this long when a gun starts firing and shrinks out over `shrinkMs` after the burst. */
  growMs: 160,
  shrinkMs: 280,
  /**
   * Its size (px, the cube half-width the corners sit on) on a player gun and a hostile one. Owner 2026-12-08 ("a little
   * bit too big … maybe you just can't see the guns because of them"): under half of R1's 3.5 and 3, so the shape is
   * about 5 or 6 px across and the gun sprite under it reads.
   */
  size: 1.6,
  hostileSize: 1.4,
  /** How much it breathes (px) while it holds (R1: 0.5). */
  pulse: 0.2,
  /** Clear pixels between the muzzle tip and the nearest corner the shape can turn to. */
  gap: 1,
  /** Turn rates (radians per ms) about the two axes. */
  spinX: 0.0021,
  spinY: 0.0034,
} as const;

/**
 * How far a turning tetrahedron of `size` can reach from its centre on screen, at any turn: its corners sit √3·size
 * out, and the perspective (camera 4 units away) stretches a near corner by 4 / (4 + z); the most is at z = -3/4,
 * 4·√39 / 13 ≈ 1.92 sizes.
 */
export const CONJURE_REACH = (4 * Math.sqrt(39)) / 13;

/** The conjure's farthest corner from its centre (px) at `size`. */
export function conjureReach(size: number): number {
  return Math.max(0, size) * CONJURE_REACH;
}

/**
 * Where a conjure of `size` sits for a muzzle tip at (mx, my) firing along `angle` (0 = north, clockwise): just past the
 * tip, its centre far enough out that no corner, at any turn, reaches back over the gun (`CONJURE.gap` clear pixels,
 * plus a pixel for rounding the centre and the corners to whole pixels). Whole pixels.
 */
export function conjureSeat(mx: number, my: number, angle: number, size: number): { readonly x: number; readonly y: number } {
  const d = conjureReach(size) + CONJURE.gap + 1;
  return { x: Math.round(mx + Math.sin(angle) * d), y: Math.round(my - Math.cos(angle) * d) };
}

/** The conjure's level (0 gone .. 1 whole) `dtMs` later, growing while its gun fires and shrinking after. */
export function stepConjure(level: number, firing: boolean, dtMs: number): number {
  const l = Number.isFinite(level) ? Math.max(0, Math.min(1, level)) : 0;
  const dt = Math.max(0, Number.isFinite(dtMs) ? dtMs : 0);
  return firing ? Math.min(1, l + dt / CONJURE.growMs) : Math.max(0, l - dt / CONJURE.shrinkMs);
}

/** Its drawn size (px) at a level: grown with the level and breathing a little; still (Reduce motion) it does not breathe. */
export function conjureSize(level: number, nowMs: number, still: boolean, base: number): number {
  if (!(level > 0)) return 0;
  return base * level + (still ? 0 : Math.sin(nowMs / 150) * CONJURE.pulse * level);
}

const scratch = new Float64Array(12);

/**
 * The conjured tetrahedron at (cx, cy): far edges first in the mid tone (fainter), near edges over them in the light
 * tone, the centre a pixel of light. `flash` (the beat a shot leaves) lifts every tone a step. `broken` (enemy magic)
 * leaves one edge out and never glints; ours puts a prism glint on its nearest corner while `glint`.
 */
export function drawConjure(plot: PixelPlot, cx: number, cy: number, size: number, ax: number, ay: number, kind: MagicKind, flash: boolean, glint: boolean): void {
  if (!(size >= 0.6)) return;
  const tones = flash ? MAGIC_FLASH[kind] : MAGIC_TONES[kind];
  const broken = kind !== 'ours';
  const p = projectTetra(cx, cy, size, ax, ay, scratch);
  for (let pass = 0; pass < 2; pass++) {
    const near = pass === 1;
    for (let e = broken ? 1 : 0; e < TETRA_EDGES.length; e++) {
      const [i, j] = TETRA_EDGES[e]!;
      const z = (p[i * 3 + 2]! + p[j * 3 + 2]!) / 2;
      if (z <= FAR_Z !== near) continue;
      plotLine(plot, p[i * 3]!, p[i * 3 + 1]!, p[j * 3]!, p[j * 3 + 1]!, near ? tones.light : tones.mid, near ? 1 : 0.7);
    }
  }
  plot(flash ? tones.white : tones.light, 1, Math.round(cx), Math.round(cy));
  if (glint && !broken) {
    let best = 0;
    for (let i = 1; i < 4; i++) if (p[i * 3 + 2]! < p[best * 3 + 2]!) best = i;
    plot(PRISM[Math.floor(Math.abs(ax) * 3) % 3]!, 1, Math.round(p[best * 3]!), Math.round(p[best * 3 + 1]!));
  }
}

/** The mining sigil: radius (5..7 px, breathing) and the turn of its splitting line at `nowMs`; still: fixed. */
export function sigilPose(nowMs: number, still: boolean): { readonly r: number; readonly turn: number } {
  if (still) return { r: 6, turn: Math.PI / 4 };
  return { r: 6 + Math.round(Math.sin(nowMs / 160)), turn: nowMs / 420 };
}

/**
 * The mining sigil at (cx, cy): a whole circle of radius `r` (five glint ticks riding round it as it turns) split by a
 * line through its centre at angle `turn`, the line reaching a little past the rim.
 */
export function drawSigil(plot: PixelPlot, cx: number, cy: number, r: number, turn: number): void {
  const t = MAGIC_TONES.ours;
  // A whole ring (about one point per pixel of rim), with a glint tick every few points that rides round with the turn.
  const n = Math.max(16, Math.round(r * 2 * Math.PI));
  const tick = Math.max(4, Math.round(n / 5));
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + turn * 0.25;
    plot(k % tick === 0 ? t.white : t.light, 1, Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r));
  }
  const ux = Math.cos(turn) * (r + 2);
  const uy = Math.sin(turn) * (r + 2);
  plotLine(plot, cx - ux, cy - uy, cx + ux, cy + uy, t.white, 1);
}

/**
 * Motes drifting off the cut: `count` pixels, each on its own loop (`periodMs`) out from (cx, cy) along a direction
 * fixed per mote and loop, fading as it goes; the first mote of every third loop is a prism glint. Still: none.
 */
export function drawMotes(plot: PixelPlot, cx: number, cy: number, nowMs: number, still: boolean, count = 5, periodMs = 900): void {
  if (still) return;
  const t = MAGIC_TONES.ours;
  for (let k = 0; k < count; k++) {
    const phase = nowMs / periodMs + k / count;
    const loop = Math.floor(phase);
    const p = phase - loop;
    // A direction per mote and loop from a cheap integer hash, so they scatter without randomness.
    const h = Math.imul(loop * 31 + k * 977, 0x9e3779b1) >>> 0;
    const a = ((h % 360) * Math.PI) / 180;
    const d = 3 + p * 11;
    const colour = k === 0 && loop % 3 === 0 ? PRISM[(loop >> 2) % 3]! : p < 0.35 ? t.white : t.light;
    plot(colour, 1 - p, Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d - p * 3));
  }
}
