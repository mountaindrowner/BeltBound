import { h } from './dom.ts';
import { icon } from './icons.ts';
import { LeverPull } from './lever-pull.ts';
import { inkOffset, stampPose, type InkMark } from './stamp-book.ts';

/**
 * The station terminal's hand controls on the page (M7-PHYS-03-STAMP), the DOM half of src/ui/stamp-book.ts and
 * src/ui/lever-pull.ts. Presentation only: the ink and the stamp head are decoration inside a row (`aria-hidden`,
 * `pointer-events: none`), and the lever is drawn inside the plain Undock button, which keeps its role, label, focus and
 * keyboard. Every movement is a CSS animation (src/ui/menus.css, "Stamp and lever"); nothing runs per frame in JS.
 */

/** The ink on a row, the newest mark with its falling head while it falls; null when the row has none. */
export function inkMarks(marks: readonly InkMark[], now: number, still: boolean): HTMLElement | null {
  if (marks.length === 0) return null;
  const layer = h('span', { class: 'ink-layer', 'aria-hidden': 'true' });
  marks.forEach((m, i) => {
    const pose = stampPose(m, now, still);
    const [dx, dy] = inkOffset(marks.length - 1 - i);
    const ink = h('span', { class: `ink${pose.moving ? ' falling' : ''}${i < marks.length - 1 ? ' under' : ''}`, 'data-ink': m.kind, 'data-ink-n': String(m.n) }, h('b', {}, m.word), h('small', {}, m.line));
    ink.style.setProperty('--ink-dx', `${dx}px`);
    ink.style.setProperty('--ink-dy', `${dy}px`);
    if (pose.moving) ink.style.animationDelay = `${pose.delayMs}ms`;
    if (pose.head) {
      const head = icon('stamp', 24, 'stamp-head');
      head.style.animationDelay = `${pose.delayMs}ms`;
      ink.append(head);
    }
    layer.append(ink);
  });
  return layer;
}

/** Put a row's ink on `el` (a list row, the Sell all bar, a detail's title); `el` unchanged when there is none. */
export function inkOn<T extends HTMLElement>(el: T, marks: readonly InkMark[], now: number, still: boolean): T {
  const layer = inkMarks(marks, now, still);
  if (layer) {
    el.classList.add('inked');
    el.append(layer);
  }
  return el;
}

/** The lever's art: the housing with its handle at `offset` whole art pixels down the slot. */
function leverArt(offset: number): { readonly art: HTMLElement; readonly handle: HTMLElement } {
  const handle = icon('lever-handle', 24, 'lever-handle');
  if (offset > 0) handle.style.transform = `translateY(${offset}px)`;
  return { art: h('span', { class: 'lever', 'aria-hidden': 'true' }, icon('lever', 24, 'lever-plate'), handle), handle };
}

/**
 * Turn the plain Undock button into the lever: its icon becomes the housing and handle; a press dragged down moves the
 * handle and, past the detent, calls `pull` once. A tap and the keyboard reach `pull` through the button's own click (as
 * before); a click that ends a drag does not pull it a second time.
 */
export function fitLever(button: HTMLButtonElement, pull: () => void): void {
  const lever = new LeverPull();
  const { art, handle } = leverArt(0);
  const old = button.querySelector(':scope > .ico');
  if (old) old.replaceWith(art);
  else button.prepend(art);
  button.dataset['lever'] = 'up';
  const place = (): void => {
    const px = lever.offsetPx();
    handle.style.transform = px > 0 ? `translateY(${px}px)` : '';
    button.dataset['lever'] = px > 0 ? 'pulling' : 'up';
  };
  button.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (button.disabled) return;
    lever.down(e.pointerId, e.clientY);
    try {
      button.setPointerCapture(e.pointerId);
    } catch {
      // A pointer already gone: its cancel follows.
    }
  });
  button.addEventListener('pointermove', (e) => {
    const caught = lever.move(e.pointerId, e.clientY);
    place();
    if (caught) {
      button.dataset['lever'] = 'down';
      pull();
    }
  });
  const end = (e: PointerEvent): void => {
    if (lever.up(e.pointerId) === 'spring') place();
  };
  button.addEventListener('pointerup', end);
  button.addEventListener('pointercancel', end);
  // Before the button's own click listener (the panel's pull): a click that ends a drag is swallowed.
  button.addEventListener(
    'click',
    (e) => {
      if (lever.clickPulls(e.detail)) return;
      e.stopImmediatePropagation();
      e.preventDefault();
    },
    { capture: true },
  );
}

/** A copy of the lever, handle down, for the closing screen (no id, no text, nothing to find or tap). */
export function leverDown(travelPx: number): HTMLElement {
  return leverArt(travelPx).art;
}
