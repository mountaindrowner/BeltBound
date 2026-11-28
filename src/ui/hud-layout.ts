import type { Rect } from '../render/edge-markers.ts';

/**
 * Where the target card goes (M4-12): never on top of the thing it describes. Pure geometry in CSS pixels; the
 * HUD measures, this decides.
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

/**
 * The card's candidate places for a card of `w`×`h`: home (beside the action buttons, above them), the same height
 * on the other side, then high on each side, under the boxes at the top of that side. `left`/`right` are the
 * screen's usable edges; `homeBottom` is where the card's bottom sits at home; `highTop` gives the top of the
 * free space on the home side and on the other side.
 */
export function cardCandidates(w: number, h: number, edges: { readonly left: number; readonly right: number }, homeBottom: number, highTop: { readonly home: number; readonly other: number }, mirrored: boolean): Rect[] {
  const homeLeft = mirrored ? edges.left : edges.right - w;
  const otherLeft = mirrored ? edges.right - w : edges.left;
  const box = (left: number, top: number): Rect => ({ left, top, right: left + w, bottom: top + h });
  // High places never reach below the home row.
  const high = (top: number): number => Math.min(top, homeBottom - h);
  return [box(homeLeft, homeBottom - h), box(otherLeft, homeBottom - h), box(homeLeft, high(highTop.home)), box(otherLeft, high(highTop.other))];
}
