/**
 * Near-field space dust (M6-FEEL-01): specks fixed in the world on a hashed grid, so flying past them shows that the
 * ship moves even with nothing else in view. They thicken with speed, and past `streakFrom` of top speed each one is
 * drawn as a short streak trailing back along the ship's motion, longer the faster you go (masterplan §10.3: speed
 * streaks only at high speed). Pure and deterministic (no randomness, no allocation beyond the output list): the
 * same view and speed always give the same specks. Render-only; drawn behind the play layer.
 */

export interface DustTuning {
  /** Grid cell (world units); each cell holds at most one speck. */
  readonly cell: number;
  /** Share of cells with a speck at rest, and at top speed. */
  readonly densityRest: number;
  readonly densityFast: number;
  /** Streaks from this share of top speed; at top speed a streak is `streakMax` pixels long. */
  readonly streakFrom: number;
  readonly streakMax: number;
  /** Two depths: specks at `farParallax` move a little slower than the play layer (and are dimmer). */
  readonly farParallax: number;
  /** With Reduce motion: this share of the rest density, and no streaks. */
  readonly reducedDensity: number;
}

export const DUST_TUNING: DustTuning = {
  cell: 40,
  densityRest: 0.16,
  densityFast: 0.42,
  streakFrom: 0.4,
  streakMax: 14,
  farParallax: 0.8,
  reducedDensity: 0.6,
};

export interface Speck {
  /** World position of the head (where it is drawn from), whole pixels. */
  readonly x: number;
  readonly y: number;
  /** The tail's offset from the head in pixels (0, 0 for a plain speck), along the ship's motion. */
  readonly tx: number;
  readonly ty: number;
  /** 0 = far (dim), 1 = near (bright). */
  readonly near: 0 | 1;
}

/** A small integer hash of a cell, in [0, 1). */
export function cellHash(cx: number, cy: number, salt: number): number {
  let h = (Math.imul(cx | 0, 374761393) + Math.imul(cy | 0, 668265263) + Math.imul(salt | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export interface DustView {
  /** The camera's world scroll and the view size (logical pixels). */
  readonly scrollX: number;
  readonly scrollY: number;
  readonly width: number;
  readonly height: number;
  /** Ship velocity (world units per second) and its share of top speed. */
  readonly vx: number;
  readonly vy: number;
  readonly share: number;
  readonly reducedMotion: boolean;
}

/** The specks in view this frame. */
export function dustSpecks(view: DustView, tuning: DustTuning = DUST_TUNING): Speck[] {
  const out: Speck[] = [];
  const share = Number.isFinite(view.share) ? Math.max(0, Math.min(1, view.share)) : 0;
  const density = view.reducedMotion ? tuning.densityRest * tuning.reducedDensity : tuning.densityRest + (tuning.densityFast - tuning.densityRest) * share;
  const speed = Math.hypot(view.vx, view.vy);
  const streak = view.reducedMotion || share <= tuning.streakFrom || !(speed > 0) ? 0 : (tuning.streakMax * (share - tuning.streakFrom)) / (1 - tuning.streakFrom);
  const ux = speed > 0 ? view.vx / speed : 0;
  const uy = speed > 0 ? view.vy / speed : 0;
  for (const near of [0, 1] as const) {
    const p = near ? 1 : tuning.farParallax;
    // A layer at parallax p is laid out in its own space: world = layer + scroll·(1 − p).
    const ox = view.scrollX * (1 - p);
    const oy = view.scrollY * (1 - p);
    const x0 = Math.floor((view.scrollX - ox - tuning.cell) / tuning.cell);
    const x1 = Math.floor((view.scrollX - ox + view.width + tuning.cell) / tuning.cell);
    const y0 = Math.floor((view.scrollY - oy - tuning.cell) / tuning.cell);
    const y1 = Math.floor((view.scrollY - oy + view.height + tuning.cell) / tuning.cell);
    // It moves across the screen at p times the ship's speed, so its streak is that much shorter.
    const len = Math.round(streak * p);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        if (cellHash(cx, cy, near) >= density * (near ? 0.55 : 0.45)) continue;
        const x = Math.round(cx * tuning.cell + cellHash(cx, cy, near + 7) * tuning.cell + ox);
        const y = Math.round(cy * tuning.cell + cellHash(cx, cy, near + 13) * tuning.cell + oy);
        // On screen a speck rushes back past the ship; its tail lies where it just was, along the ship's motion.
        out.push({ x, y, tx: Math.round(ux * len), ty: Math.round(uy * len), near });
      }
    }
  }
  return out;
}
