/**
 * B. Aim stick (M7-COMBAT-STYLES; paper docs/design/combat-variants-2026-12.md): under that combat style the FIRE button
 * on a touch screen is a second stick. Pure (no DOM types): the HUD feeds it the pointer events of the finger that
 * landed on FIRE, by pointer id, so the move stick's finger (the play surface's) and any other button's never mix with
 * it. It only starts on FIRE, so taps elsewhere on the right half still pick targets.
 *
 * - **pressing**: the finger is down and has not left the start ring. FIRE is held as in Hold to fire (auto-aimed).
 * - **aiming**: the finger has dragged past the start ring. The drag's direction is the aim (`dx`, `dy`, clamped to the
 *   stick's radius).
 * - **cancelled**: after aiming, the finger came back inside the cancel ring. Nothing fires until it lifts.
 * - A quick lift that never aimed is a **tap**: the app fires a short burst at the target.
 */
export type AimStickPhase = 'idle' | 'pressing' | 'aiming' | 'cancelled';

export interface AimStickView {
  readonly phase: AimStickPhase;
  /** The drag from where the finger landed, in CSS pixels, clamped to `AIM_STICK_RADIUS_CSS` (0, 0 unless aiming). */
  readonly dx: number;
  readonly dy: number;
}

/** The stick's reach in CSS pixels, as the move stick's. */
export const AIM_STICK_RADIUS_CSS = 44;
/** A drag past this from the landing point starts aiming. */
export const AIM_STICK_START_CSS = 14;
/** Back inside this after aiming cancels. */
export const AIM_STICK_CANCEL_CSS = 9;
/** A lift this soon after landing, never having aimed, is a tap. */
export const AIM_STICK_TAP_MS = 300;

export const AIM_STICK_IDLE: AimStickView = Object.freeze({ phase: 'idle', dx: 0, dy: 0 });

export class AimStick {
  private pointer: number | null = null;
  private originX = 0;
  private originY = 0;
  private downAt = 0;
  private phase: AimStickPhase = 'idle';
  private dx = 0;
  private dy = 0;
  private taps = 0;

  /** A finger lands on FIRE. A second finger while one owns the stick is ignored. */
  down(id: number, x: number, y: number, timeMs: number): void {
    if (this.pointer !== null || !Number.isFinite(x) || !Number.isFinite(y)) return;
    this.pointer = id;
    this.originX = x;
    this.originY = y;
    this.downAt = timeMs;
    this.phase = 'pressing';
    this.dx = 0;
    this.dy = 0;
  }

  move(id: number, x: number, y: number): void {
    if (id !== this.pointer || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const rx = x - this.originX;
    const ry = y - this.originY;
    const len = Math.hypot(rx, ry);
    if (this.phase === 'pressing' && len > AIM_STICK_START_CSS) this.phase = 'aiming';
    else if (this.phase === 'aiming' && len < AIM_STICK_CANCEL_CSS) this.phase = 'cancelled';
    if (this.phase !== 'aiming') {
      this.dx = 0;
      this.dy = 0;
      return;
    }
    const k = len > AIM_STICK_RADIUS_CSS ? AIM_STICK_RADIUS_CSS / len : 1;
    this.dx = rx * k;
    this.dy = ry * k;
  }

  /** The finger lifts: a tap when it was quick and never aimed. */
  up(id: number, timeMs: number): void {
    if (id !== this.pointer) return;
    if (this.phase === 'pressing' && timeMs - this.downAt <= AIM_STICK_TAP_MS) this.taps++;
    this.reset();
  }

  /** pointercancel, lost capture: never a tap. */
  cancel(id: number): void {
    if (id === this.pointer) this.reset();
  }

  /** A panel opened, the window lost focus, FIRE changed into another button. */
  cancelAll(): void {
    this.reset();
    this.taps = 0;
  }

  /** Taps since the last call. */
  takeTaps(): number {
    const n = this.taps;
    this.taps = 0;
    return n;
  }

  get view(): AimStickView {
    return this.phase === 'idle' ? AIM_STICK_IDLE : { phase: this.phase, dx: this.dx, dy: this.dy };
  }

  private reset(): void {
    this.pointer = null;
    this.phase = 'idle';
    this.dx = 0;
    this.dy = 0;
  }
}
