import type { Rect } from '../render/edge-markers.ts';

/**
 * Where the HUD's floating boxes go: never on top of the thing they describe (M4-12; M5-HUD-01's target chip and boss
 * bar). Pure geometry in CSS pixels; the HUD measures, this decides.
 */

export interface Circle {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

/** Air kept between the card and its target. */
export const CARD_CLEARANCE = 10;

export function circleHitsRect(c: Circle, r: Rect, pad = 0): boolean {
  const nx = Math.max(r.left, Math.min(c.x, r.right));
  const ny = Math.max(r.top, Math.min(c.y, r.bottom));
  return Math.hypot(c.x - nx, c.y - ny) < c.r + pad;
}

/**
 * Which of the candidate places (in order of preference; the first is the card's home) the card takes. The place it
 * is in now is kept while it stays clear, so the card does not hop as a target weaves along a border; otherwise the
 * first clear place, in order. When none is clear it goes home and shrinks to the name and warning lines.
 */
export function placeTargetCard(candidates: readonly Rect[], target: Circle | null, current: number): { readonly index: number; readonly compact: boolean } {
  if (target === null || candidates.length === 0) return { index: 0, compact: false };
  const clear = (i: number): boolean => !circleHitsRect(target, candidates[i]!, CARD_CLEARANCE);
  if (current >= 0 && current < candidates.length && clear(current)) return { index: current, compact: false };
  for (let i = 0; i < candidates.length; i++) if (clear(i)) return { index: i, compact: false };
  return { index: 0, compact: true };
}

/** Air between a target chip and its target, and between the chip and the HUD boxes. */
export const CHIP_GAP = 8;

const overlaps = (a: Rect, b: Rect): boolean => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/**
 * Where a target chip of `w`×`h` can sit beside its target (M5-HUD-01), in order of preference: to the right, to
 * the left, below, above, each kept inside `screen` (the usable area inside the safe-area insets). A place pushed
 * back onto its target by the screen edge is still offered; the picker refuses it.
 */
export function chipCandidates(target: Circle, w: number, h: number, screen: Rect, gap = CHIP_GAP): Rect[] {
  const clampX = (left: number): number => Math.max(screen.left, Math.min(screen.right - w, left));
  const clampY = (top: number): number => Math.max(screen.top, Math.min(screen.bottom - h, top));
  const box = (left: number, top: number): Rect => {
    const l = Math.round(clampX(left));
    const t = Math.round(clampY(top));
    return { left: l, top: t, right: l + w, bottom: t + h };
  };
  return [box(target.x + target.r + gap, target.y - h / 2), box(target.x - target.r - gap - w, target.y - h / 2), box(target.x - w / 2, target.y + target.r + gap), box(target.x - w / 2, target.y - target.r - gap - h)];
}

/**
 * Which candidate the chip takes: the one it is in while that stays clear of its target and of every HUD box, else
 * the first clear one in order; when none is, the first that at least keeps off the target; else the first (`covered`).
 */
export function placeChip(candidates: readonly Rect[], target: Circle, avoid: readonly Rect[], current: number, clearance = CHIP_GAP - 2): { readonly index: number; readonly covered: boolean } {
  if (candidates.length === 0) return { index: 0, covered: true };
  const offTarget = (i: number): boolean => !circleHitsRect(target, candidates[i]!, clearance);
  const clear = (i: number): boolean => offTarget(i) && avoid.every((a) => !overlaps(candidates[i]!, a));
  if (current >= 0 && current < candidates.length && clear(current)) return { index: current, covered: false };
  for (let i = 0; i < candidates.length; i++) if (clear(i)) return { index: i, covered: false };
  for (let i = 0; i < candidates.length; i++) if (offTarget(i)) return { index: i, covered: false };
  return { index: 0, covered: true };
}
