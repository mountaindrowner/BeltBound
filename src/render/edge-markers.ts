/**
 * Edge markers (M4-12): where a marker for an off-screen place sits on the screen's edge band, kept out from under
 * the HUD. Pure geometry in view (logical canvas) pixels; the scene draws, the HUD says where its boxes are.
 */

export interface Rect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** Half the size of the largest marker shape, plus a pixel of air. */
export const MARKER_HALF = 7;

const hits = (x: number, y: number, r: Rect, half: number): boolean => x + half > r.left && x - half < r.right && y + half > r.top && y - half < r.bottom;

/**
 * Where on the band (inset `margin` from the view's edges) a marker for the view point (lx, ly) goes, or null when
 * the point is on screen. It starts where the point clamps to the band; if that is under a HUD box it slides along
 * the band, either way round, to the nearest place clear of every box (so it stays on the same edge or turns the
 * nearest corner). If the whole band is covered it stays where it clamped.
 */
export function edgeMarkerPoint(lx: number, ly: number, width: number, height: number, margin: number, avoid: readonly Rect[], half = MARKER_HALF): { x: number; y: number } | null {
  if (!Number.isFinite(lx) || !Number.isFinite(ly)) return null;
  if (lx >= 0 && ly >= 0 && lx <= width && ly <= height) return null;
  const x0 = margin;
  const y0 = margin;
  const x1 = width - margin;
  const y1 = height - margin;
  const cx = Math.max(x0, Math.min(x1, lx));
  const cy = Math.max(y0, Math.min(y1, ly));
  const clear = (x: number, y: number): boolean => avoid.every((r) => !hits(x, y, r, half));
  if (clear(cx, cy)) return { x: Math.round(cx), y: Math.round(cy) };
  // The band as one loop: top edge left to right, right edge down, bottom edge right to left, left edge up.
  const w = x1 - x0;
  const h = y1 - y0;
  const length = 2 * (w + h);
  if (length <= 0) return { x: Math.round(cx), y: Math.round(cy) };
  const at = (t: number): { x: number; y: number } => {
    const u = ((t % length) + length) % length;
    if (u < w) return { x: x0 + u, y: y0 };
    if (u < w + h) return { x: x1, y: y0 + (u - w) };
    if (u < 2 * w + h) return { x: x1 - (u - w - h), y: y1 };
    return { x: x0, y: y1 - (u - 2 * w - h) };
  };
  const start = cy === y0 ? cx - x0 : cx === x1 ? w + (cy - y0) : cy === y1 ? w + h + (x1 - cx) : 2 * w + h + (y1 - cy);
  for (let d = 1; d <= length / 2; d++) {
    for (const t of [start + d, start - d]) {
      const p = at(t);
      if (clear(p.x, p.y)) return { x: Math.round(p.x), y: Math.round(p.y) };
    }
  }
  return { x: Math.round(cx), y: Math.round(cy) };
}

/** CSS-pixel boxes (from getBoundingClientRect) as view pixels of a canvas drawn at `canvas` (its CSS box) with `viewWidth` logical pixels across. */
export function toViewRects(boxes: readonly Rect[], canvas: Rect, viewWidth: number): Rect[] {
  const cssWidth = canvas.right - canvas.left;
  if (!(cssWidth > 0) || !(viewWidth > 0)) return [];
  const k = viewWidth / cssWidth;
  return boxes.map((b) => ({ left: (b.left - canvas.left) * k, top: (b.top - canvas.top) * k, right: (b.right - canvas.left) * k, bottom: (b.bottom - canvas.top) * k }));
}
