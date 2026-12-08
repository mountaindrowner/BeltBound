import type { FlightInput } from '../../domain/flight.ts';

/**
 * Pure pointer router for the flight surface (no DOM types). The DOM adapter
 * feeds it pointer events in CSS pixels; HUD buttons live outside the flight
 * surface and never reach this router, so they cannot steer the ship.
 *
 * One pointer on the stick side owns the floating thumbstick. Any pointer
 * that goes down and up quickly without travelling is reported as a tap
 * (world selection), marked with whether it started in the stick zone so a
 * brush of the stick never clears the target (see `resolveTap`). Any
 * cancel/blur clears held state so input never sticks.
 */
export interface ControlLayout {
  readonly width: number;
  readonly height: number;
  /** When true the stick is on the right half instead of the left. */
  readonly mirrored: boolean;
}

export interface StickView {
  readonly active: boolean;
  readonly originX: number;
  readonly originY: number;
  readonly knobX: number;
  readonly knobY: number;
}

export interface Tap {
  readonly x: number;
  readonly y: number;
  /** The touch started in the stick zone (left half, or right half when mirrored). */
  readonly stickZone: boolean;
}

/** The half of the surface the stick owns: the left half, or the right half when controls are mirrored. */
export function inStickZone(layout: ControlLayout, x: number): boolean {
  const left = x < layout.width / 2;
  return layout.mirrored ? !left : left;
}

/**
 * What a tap does to the selection (masterplan §06.2: tap a target to highlight it, tap empty space to
 * clear; gesture ownership is distinct). `picked` is the entity under the tap or null for empty space.
 * Returns the new target, or `undefined` for "leave the selection alone".
 *
 * A touch that starts in the stick zone belongs to the stick: if it lands on nothing it is a brush of
 * the stick, not a tap on empty space, so it never clears the target. It still selects an object it
 * lands on, because the camera keeps the ship centred and half the world is on the stick side.
 */
export function resolveTap(tap: Pick<Tap, 'stickZone'>, picked: string | null, current: string | null): string | null | undefined {
  if (picked === null && tap.stickZone) return undefined;
  return picked === current ? undefined : picked;
}

export const STICK_RADIUS_CSS = 44;
export const STICK_DEADZONE = 0.14;
export const TAP_MAX_TRAVEL_CSS = 10;
export const TAP_MAX_MS = 350;

export class TouchControls {
  private layout: ControlLayout;
  private stickPointer: number | null = null;
  private originX = 0;
  private originY = 0;
  private knobX = 0;
  private knobY = 0;
  private readonly downs = new Map<number, { x: number; y: number; t: number; travelled: boolean; stickZone: boolean }>();
  private readonly taps: Tap[] = [];

  constructor(layout: ControlLayout) {
    this.layout = layout;
  }

  setLayout(layout: ControlLayout): void {
    const sideChanged = layout.mirrored !== this.layout.mirrored;
    this.layout = layout;
    if (sideChanged) this.cancelAll();
  }

  pointerDown(id: number, x: number, y: number, timeMs: number): void {
    const stickZone = inStickZone(this.layout, x);
    this.downs.set(id, { x, y, t: timeMs, travelled: false, stickZone });
    if (stickZone && this.stickPointer === null) {
      this.stickPointer = id;
      this.originX = this.knobX = x;
      this.originY = this.knobY = y;
    }
  }

  pointerMove(id: number, x: number, y: number): void {
    const down = this.downs.get(id);
    if (down && Math.hypot(x - down.x, y - down.y) > TAP_MAX_TRAVEL_CSS) down.travelled = true;
    if (id !== this.stickPointer) return;
    const dx = x - this.originX;
    const dy = y - this.originY;
    const len = Math.hypot(dx, dy);
    const k = len > STICK_RADIUS_CSS ? STICK_RADIUS_CSS / len : 1;
    this.knobX = this.originX + dx * k;
    this.knobY = this.originY + dy * k;
  }

  /** pointerup: may complete a tap. */
  pointerUp(id: number, timeMs: number): void {
    const down = this.downs.get(id);
    if (down && !down.travelled && timeMs - down.t <= TAP_MAX_MS) this.taps.push({ x: down.x, y: down.y, stickZone: down.stickZone });
    this.pointerEnd(id);
  }

  /** pointercancel / lost capture: never a tap. */
  pointerEnd(id: number): void {
    this.downs.delete(id);
    if (id === this.stickPointer) this.stickPointer = null;
  }

  /** Blur, visibility loss, orientation change, pause, panel opening. */
  cancelAll(): void {
    this.stickPointer = null;
    this.downs.clear();
    this.taps.length = 0;
  }

  /** Taps completed since the last call. */
  takeTaps(): Tap[] {
    return this.taps.splice(0, this.taps.length);
  }

  get stick(): StickView {
    return { active: this.stickPointer !== null, originX: this.originX, originY: this.originY, knobX: this.knobX, knobY: this.knobY };
  }

  read(): FlightInput {
    let x = 0;
    let y = 0;
    if (this.stickPointer !== null) {
      x = (this.knobX - this.originX) / STICK_RADIUS_CSS;
      y = (this.knobY - this.originY) / STICK_RADIUS_CSS;
      const len = Math.hypot(x, y);
      if (len < STICK_DEADZONE) {
        x = 0;
        y = 0;
      } else {
        // Rescale so throttle ramps from 0 at the deadzone edge to 1 at the rim.
        const scaled = (len - STICK_DEADZONE) / (1 - STICK_DEADZONE);
        x = (x / len) * scaled;
        y = (y / len) * scaled;
      }
    }
    return { thrust: { x, y }, brake: false };
  }
}

/** Desktop dev-build keyboard state; merged with touch by the adapter. */
export class KeyboardControls {
  private readonly held = new Set<string>();

  keyDown(code: string): void {
    this.held.add(code);
  }

  keyUp(code: string): void {
    this.held.delete(code);
  }

  cancelAll(): void {
    this.held.clear();
  }

  /** The key codes held now (manual aim's fire bindings read them). */
  heldCodes(): ReadonlySet<string> {
    return this.held;
  }

  read(): FlightInput {
    const has = (...codes: string[]): boolean => codes.some((c) => this.held.has(c));
    let x = (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0);
    let y = (has('KeyS', 'ArrowDown') ? 1 : 0) - (has('KeyW', 'ArrowUp') ? 1 : 0);
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { thrust: { x, y }, brake: has('Space') };
  }
}

export function mergeInputs(a: FlightInput, b: FlightInput): FlightInput {
  const useA = Math.hypot(a.thrust.x, a.thrust.y) >= Math.hypot(b.thrust.x, b.thrust.y);
  return { thrust: useA ? a.thrust : b.thrust, brake: a.brake || b.brake };
}
