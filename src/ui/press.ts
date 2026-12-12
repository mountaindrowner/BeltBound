import { PressRouter, type PressEvent, type PressKind } from '../platform/input/press-router.ts';

/** What a bound control does on each of its router events (src/platform/input/press-router.ts). */
export interface PressHandlers {
  readonly press?: () => void;
  readonly tap?: () => void;
  readonly holdStart?: () => void;
  readonly holdEnd?: () => void;
}

/** Every router event, for presentation only (the haptics director's tick on a tap, M7-PHYS-02-HAPTICS). */
let feedback: ((e: PressEvent) => void) | null = null;

/** Set (or clear, null) the one listener told of every HUD button event. It never changes what the button does. */
export function setPressFeedback(listener: ((e: PressEvent) => void) | null): void {
  feedback = listener;
}

/**
 * The DOM side of the HUD's button router (M7-COMBAT-HANDSON): each bound button answers its own pointer events, by
 * pointer id, so a finger on the stick never stops another finger pressing FIRE or an ability (the iPhone bug: `click`
 * needs a lone tap). Keyboard activation (Enter or Space on a focused button: a `click` with `detail` 0) still works.
 */
export class PressButtons {
  private readonly router = new PressRouter();
  private readonly handlers = new Map<string, PressHandlers>();

  /** Bind `el` as `control`. `kind` is read on each press, so a button can change kind (the context button). */
  bind(el: HTMLElement, control: string, kind: () => PressKind, h: PressHandlers): void {
    this.handlers.set(control, h);
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (el instanceof HTMLButtonElement && el.disabled) return;
      // No synthetic mouse events, no focus ring, no text selection; the press is the button's alone.
      e.preventDefault();
      e.stopPropagation();
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // A pointer that is already gone: the router still has its down, and its cancel follows.
      }
      this.emit(this.router.down(e.pointerId, control, kind()));
    });
    el.addEventListener('pointerup', (e) => {
      const under = document.elementFromPoint(e.clientX, e.clientY);
      this.emit(this.router.up(e.pointerId, under !== null && el.contains(under) ? control : null));
    });
    const cancel = (e: PointerEvent): void => this.emit(this.router.cancel(e.pointerId));
    el.addEventListener('pointercancel', cancel);
    el.addEventListener('lostpointercapture', cancel);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    // A touch makes the browser's own click after it, at the same spot, on whatever is there by then: a screen this
    // press opened (DOCK opens the station, its Undock right under the finger; M7-WORLDBREAKER-03 found it on a phone).
    // The press is the button's alone, so that click is not made.
    el.addEventListener('touchend', (e) => {
      if (e.cancelable) e.preventDefault();
    });
    el.addEventListener('click', (e) => {
      // A pointer's click was already handled on down or up; only the keyboard's (detail 0) acts here.
      if (e.detail !== 0) return;
      const k = kind();
      if (k === 'press') h.press?.();
      else if (k === 'tap') h.tap?.();
    });
  }

  /** End any hold on `control` (it was hidden, or is no longer a hold). */
  release(control: string): void {
    this.emit(this.router.release(control));
  }

  /** Drop every press in progress (a panel opened, the window lost focus). */
  cancelAll(): void {
    this.emit(this.router.cancelAll());
  }

  held(control: string): boolean {
    return this.router.held(control);
  }

  private emit(events: readonly PressEvent[]): void {
    for (const e of events) {
      feedback?.(e);
      const h = this.handlers.get(e.control);
      if (e.type === 'press') h?.press?.();
      else if (e.type === 'tap') h?.tap?.();
      else if (e.type === 'hold-start') h?.holdStart?.();
      else h?.holdEnd?.();
    }
  }
}
