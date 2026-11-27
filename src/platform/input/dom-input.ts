import type { FlightInput } from '../../domain/flight.ts';
import { KeyboardControls, mergeInputs, TouchControls, type StickView } from './touch-controls.ts';

/** Binds DOM pointer/keyboard/lifecycle events to the pure control routers. */
export class DomInput {
  private readonly touch: TouchControls;
  private readonly keys = new KeyboardControls();
  private readonly surface: HTMLElement;
  private mirrored: boolean;

  constructor(surface: HTMLElement, mirrored: boolean) {
    this.surface = surface;
    this.mirrored = mirrored;
    this.touch = new TouchControls(this.layout());

    surface.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      surface.setPointerCapture(e.pointerId);
      const p = this.local(e);
      this.touch.pointerDown(e.pointerId, p.x, p.y);
    });
    surface.addEventListener('pointermove', (e) => {
      const p = this.local(e);
      this.touch.pointerMove(e.pointerId, p.x, p.y);
    });
    const end = (e: PointerEvent): void => this.touch.pointerEnd(e.pointerId);
    surface.addEventListener('pointerup', end);
    surface.addEventListener('pointercancel', end);
    surface.addEventListener('lostpointercapture', end);
    surface.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.keyDown(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.keyUp(e.code));
    window.addEventListener('blur', () => this.cancelAll());
    window.addEventListener('resize', () => {
      this.touch.setLayout(this.layout());
      this.cancelAll();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.cancelAll();
    });
  }

  private layout(): { width: number; height: number; mirrored: boolean } {
    const r = this.surface.getBoundingClientRect();
    return { width: r.width, height: r.height, mirrored: this.mirrored };
  }

  private local(e: PointerEvent): { x: number; y: number } {
    const r = this.surface.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  setMirrored(mirrored: boolean): void {
    this.mirrored = mirrored;
    this.touch.setLayout(this.layout());
  }

  cancelAll(): void {
    this.touch.cancelAll();
    this.keys.cancelAll();
  }

  get stick(): StickView {
    return this.touch.stick;
  }

  get braking(): boolean {
    return this.touch.braking || this.keys.read().brake;
  }

  read(): FlightInput {
    return mergeInputs(this.touch.read(), this.keys.read());
  }
}
