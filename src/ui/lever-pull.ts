/**
 * The Undock lever, the pure half (M7-PHYS-03-STAMP; docs/design/interactive-physicality-2026-12.md §5 proposal 3). No
 * DOM here. A tap pulls it (the button's own click, as before); a finger or mouse can also drag the handle down, and it
 * catches past a detent and fires once. Dragging is never required, and the keyboard's Enter or Space (a click with
 * `detail` 0) always pulls it, exactly as the plain button did.
 *
 * Forgiveness (paper §3 principle 9): a short wobble is still a tap; a drag let go before the detent springs back and
 * does nothing; a drag that caught does not also fire again on the click that follows it.
 */

/** What the lever sends: exactly the plain Undock button's command. */
export const UNDOCK_COMMAND = Object.freeze({ type: 'Undock' as const });

/** The handle's travel in art pixels (the lever icon's slot, art/recipes/icons/lever-handle-24.json). */
export const LEVER_TRAVEL_PX = 11;
/** How far a pointer must move down for the handle to reach the bottom of its slot, in CSS pixels. */
export const LEVER_DRAG_PX = 22;
/** The detent: the share of the drag at which the lever catches and the ship releases. */
export const LEVER_CATCH = 0.6;
/** Movement under this (CSS pixels, either way) is a tap, not a drag. */
export const LEVER_SLOP_PX = 6;
/**
 * How long the closing screen stays lit with the lever down before it powers off (src/ui/monitor.ts, menus.css). The
 * ship has already been released: this only delays the picture's close, never a command or the next tap.
 */
export const LEVER_HOLD_MS = 120;

export type LeverUp = 'none' | 'tap' | 'caught' | 'spring';

export class LeverPull {
  private pointer: number | null = null;
  private startY = 0;
  private dragged = false;
  private caught = false;
  /** The last pointer press ended as a drag (caught or sprung): its click must not pull the lever again. */
  private swallowClick = false;
  /** How far down the handle is, 0 (up) to 1 (in the bottom detent). */
  share = 0;

  down(pointer: number, y: number): void {
    if (this.pointer !== null) return;
    this.pointer = pointer;
    this.startY = y;
    this.dragged = false;
    this.caught = false;
    this.swallowClick = false;
    this.share = 0;
  }

  /** The pointer moved: returns true exactly once, when the handle passes the detent (the caller pulls the lever). */
  move(pointer: number, y: number): boolean {
    if (pointer !== this.pointer || this.caught) return false;
    const dy = y - this.startY;
    if (Math.abs(dy) >= LEVER_SLOP_PX) this.dragged = true;
    if (!this.dragged) return false;
    this.share = Math.max(0, Math.min(1, dy / LEVER_DRAG_PX));
    if (this.share < LEVER_CATCH) return false;
    this.caught = true;
    this.share = 1;
    return true;
  }

  /** The pointer lifted (or was cancelled): a tap, a drag that caught, or one that springs back. */
  up(pointer: number): LeverUp {
    if (pointer !== this.pointer) return 'none';
    this.pointer = null;
    const outcome: LeverUp = this.caught ? 'caught' : this.dragged ? 'spring' : 'tap';
    this.swallowClick = outcome !== 'tap';
    if (outcome === 'spring') this.share = 0;
    return outcome;
  }

  /** Whether a click on the lever pulls it: the keyboard's always; a pointer's unless that press was a drag. */
  clickPulls(detail: number): boolean {
    if (detail === 0) return true;
    const swallow = this.swallowClick;
    this.swallowClick = false;
    return !swallow;
  }

  /** The handle's offset in whole art pixels for the current share. */
  offsetPx(): number {
    return leverOffset(this.share);
  }
}

/** Whole art pixels down the slot for a share of the pull. */
export function leverOffset(share: number): number {
  return Math.round(Math.max(0, Math.min(1, share)) * LEVER_TRAVEL_PX);
}

/** How the lever's catch is drawn: under Reduce motion it snaps down with no flicker and no travel. */
export function leverPose(still: boolean): { readonly flicker: boolean; readonly travel: boolean } {
  return still ? { flicker: false, travel: false } : { flicker: true, travel: true };
}
