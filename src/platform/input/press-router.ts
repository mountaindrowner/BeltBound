/**
 * Pure pointer router for the HUD's buttons (M7-COMBAT-HANDSON; no DOM types). The owner found on an iPhone that while
 * one finger held the move stick, a second finger could not press FIRE: the buttons answered `click`, and a browser
 * makes a click only from a lone tap (iOS Safari does not make one while another finger is down), and `touch-action:
 * manipulation` let a second finger start a page pinch. Every button now answers its own pointer events instead, and
 * each pointer is tracked by its id, so the stick's finger, FIRE's finger and an ability's finger never mix.
 *
 * Three kinds of control:
 * - `press`: acts the moment its finger lands (the combat buttons: MISSILE, STRAFE, the phase screen, the spells, SCAN).
 * - `hold`: on while any finger is down on it, off when the last lifts or is cancelled (FIRE under Hands-on, BRAKE).
 * - `tap`: acts when the same finger lifts on the same control (the context button's other actions: MINE, DOCK...).
 *   Lifting elsewhere, or a cancel, is not a tap.
 */
export type PressKind = 'press' | 'hold' | 'tap';

export type PressEvent =
  | { readonly type: 'press'; readonly control: string }
  | { readonly type: 'tap'; readonly control: string }
  | { readonly type: 'hold-start'; readonly control: string }
  | { readonly type: 'hold-end'; readonly control: string };

export class PressRouter {
  /** Each pointer down on a control: which control and how it answers. */
  private readonly owners = new Map<number, { readonly control: string; readonly kind: PressKind }>();

  /** A finger (or mouse button, or pen) lands on `control`. A second down for a pointer already owned is ignored. */
  down(pointerId: number, control: string, kind: PressKind): PressEvent[] {
    if (this.owners.has(pointerId)) return [];
    const holding = kind === 'hold' && this.held(control);
    this.owners.set(pointerId, { control, kind });
    if (kind === 'press') return [{ type: 'press', control }];
    if (kind === 'hold' && !holding) return [{ type: 'hold-start', control }];
    return [];
  }

  /** The pointer lifts; `over` is the control under it now (null: none). */
  up(pointerId: number, over: string | null): PressEvent[] {
    const own = this.owners.get(pointerId);
    if (own === undefined) return [];
    this.owners.delete(pointerId);
    if (own.kind === 'tap') return over === own.control ? [{ type: 'tap', control: own.control }] : [];
    if (own.kind === 'hold' && !this.held(own.control)) return [{ type: 'hold-end', control: own.control }];
    return [];
  }

  /** The pointer is cancelled (pointercancel, lost capture, the button hidden): a hold ends, a tap does not happen. */
  cancel(pointerId: number): PressEvent[] {
    const own = this.owners.get(pointerId);
    if (own === undefined) return [];
    this.owners.delete(pointerId);
    if (own.kind === 'hold' && !this.held(own.control)) return [{ type: 'hold-end', control: own.control }];
    return [];
  }

  /** Blur, a panel opening, the app hidden: every hold ends, every tap in progress is dropped. */
  cancelAll(): PressEvent[] {
    const holds = new Set([...this.owners.values()].filter((o) => o.kind === 'hold').map((o) => o.control));
    this.owners.clear();
    return [...holds].map((control) => ({ type: 'hold-end', control }) as const);
  }

  /** End every hold on one control (it changed into something else under the finger, or was hidden). */
  release(control: string): PressEvent[] {
    let had = false;
    for (const [id, o] of [...this.owners]) {
      if (o.control !== control) continue;
      this.owners.delete(id);
      had ||= o.kind === 'hold';
    }
    return had ? [{ type: 'hold-end', control }] : [];
  }

  /** Is any pointer holding `control` down now? */
  held(control: string): boolean {
    for (const o of this.owners.values()) if (o.control === control && o.kind === 'hold') return true;
    return false;
  }

  /** How many pointers are down on controls (the stick's finger is not one: it is the play surface's). */
  get active(): number {
    return this.owners.size;
  }
}
