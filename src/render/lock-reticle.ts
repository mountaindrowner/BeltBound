/**
 * The lock-on reticle on a selected hostile (M6-COMBAT-03; owner: "you see that you're targeting the enemy and
 * firing"). Geometry only, in whole pixels around the target's centre; flight-scene.ts strokes it.
 *
 * - Locked: the corner brackets every selection has, plus four lock notches pointing in from the brackets' sides and a
 *   pip over the top (the shape says "locked", not only the colour).
 * - Firing: each shot your guns fire snaps the brackets in by two pixels for a tick, so the reticle beats with your guns
 *   (no more often than they fire). Reduce motion keeps it still and shows the firing state as a solid inner ring
 *   segment set instead (`firingMarks`).
 */

export interface Segment {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** Pixels the brackets close in on a shot. */
export const SHOT_SNAP = 2;

/** The four corner brackets at radius `r` (arms a third of it, at least three pixels), `snap` pixels in. */
export function brackets(r: number, snap = 0): Segment[] {
  const rr = Math.max(4, r - snap);
  const arm = Math.max(3, Math.round(rr / 3));
  const out: Segment[] = [];
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    out.push({ x0: dx * rr, y0: dy * rr, x1: dx * (rr - arm), y1: dy * rr });
    out.push({ x0: dx * rr, y0: dy * rr, x1: dx * rr, y1: dy * (rr - arm) });
  }
  return out;
}

/** The lock notches: a three-pixel tick in from the middle of each side, at radius `r`. */
export function lockNotches(r: number): Segment[] {
  const a = Math.max(4, r) + 2;
  const b = a - 4;
  return [
    { x0: 0, y0: -a, x1: 0, y1: -b },
    { x0: 0, y0: a, x1: 0, y1: b },
    { x0: -a, y0: 0, x1: -b, y1: 0 },
    { x0: a, y0: 0, x1: b, y1: 0 },
  ];
}

/** The firing marks for Reduce motion: short solid strokes along each side inside the brackets. */
export function firingMarks(r: number): Segment[] {
  const s = Math.max(4, r) - 2;
  const h = Math.max(2, Math.round(s / 4));
  return [
    { x0: -h, y0: -s, x1: h, y1: -s },
    { x0: -h, y0: s, x1: h, y1: s },
    { x0: -s, y0: -h, x1: -s, y1: h },
    { x0: s, y0: -h, x1: s, y1: h },
  ];
}

/**
 * Whether the lock notches and the pip over the top are drawn (M7-COMBAT-FEEL): under manual aim the reticle's arms run
 * on the same axes, so while the reticle sits on or near the locked hostile (within the brackets plus its reach) the
 * notches give way and only the corner brackets stay, which the arms never cross. Auto aim: always drawn.
 */
export function notchesShown(aim: { readonly x: number; readonly y: number } | null, tx: number, ty: number, r: number, reach: number): boolean {
  if (aim === null || !Number.isFinite(aim.x) || !Number.isFinite(aim.y)) return true;
  const near = Math.max(4, r) + 2 + reach;
  return Math.abs(aim.x - tx) > near || Math.abs(aim.y - ty) > near;
}

/** How far in the brackets sit `ticksSinceShot` after your last shot on it (null: not firing). */
export function snapFor(ticksSinceShot: number | null, reducedMotion: boolean): number {
  if (reducedMotion || ticksSinceShot === null) return 0;
  return ticksSinceShot <= 1 ? SHOT_SNAP : 0;
}
