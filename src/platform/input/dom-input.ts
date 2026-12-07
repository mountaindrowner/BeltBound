import type { FlightInput } from '../../domain/flight.ts';
import { KeyboardControls, mergeInputs, TouchControls, type StickView, type Tap } from './touch-controls.ts';

/** Binds DOM pointer/keyboard/lifecycle events to the pure control routers. */
export class DomInput {
  private readonly touch: TouchControls;
  private readonly keys = new KeyboardControls();
  private readonly surface: HTMLElement;
  private mirrored: boolean;
  private brakeHeld = false;
  private actionRequested = false;
  private strafeRequested = false;
  /** Spell buttons 1 and 2 (M7-SIGILS-01): Q and R. */
  private spellRequested = 0;

  constructor(surface: HTMLElement, brakeButton: HTMLElement, mirrored: boolean) {
    this.surface = surface;
    this.mirrored = mirrored;
    this.touch = new TouchControls(this.layout());

    surface.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      surface.setPointerCapture(e.pointerId);
      const p = this.local(e);
      this.touch.pointerDown(e.pointerId, p.x, p.y, e.timeStamp);
    });
    surface.addEventListener('pointermove', (e) => {
      const p = this.local(e);
      this.touch.pointerMove(e.pointerId, p.x, p.y);
    });
    surface.addEventListener('pointerup', (e) => this.touch.pointerUp(e.pointerId, e.timeStamp));
    const end = (e: PointerEvent): void => this.touch.pointerEnd(e.pointerId);
    surface.addEventListener('pointercancel', end);
    surface.addEventListener('lostpointercapture', end);
    surface.addEventListener('contextmenu', (e) => e.preventDefault());

    // Brake is a held HUD button with its own pointer; it can never steer.
    brakeButton.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      brakeButton.setPointerCapture(e.pointerId);
      this.brakeHeld = true;
    });
    const release = (): void => {
      this.brakeHeld = false;
    };
    brakeButton.addEventListener('pointerup', release);
    brakeButton.addEventListener('pointercancel', release);
    brakeButton.addEventListener('lostpointercapture', release);
    brakeButton.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      // Typing in a text field (the pilot's name) is not flying.
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'KeyE' || e.code === 'Enter') this.actionRequested = true;
      // STRAFE (M6-COMBAT-04): Shift, toward the side the stick or keys push across the nose.
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.strafeRequested = true;
      // The spell buttons (M7-SIGILS-01): Q casts button 1, R button 2.
      if (e.code === 'KeyQ') this.spellRequested = 1;
      if (e.code === 'KeyR') this.spellRequested = 2;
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
    this.brakeHeld = false;
    this.actionRequested = false;
    this.strafeRequested = false;
    this.spellRequested = 0;
  }

  get stick(): StickView {
    return this.touch.stick;
  }

  get braking(): boolean {
    return this.brakeHeld || this.keys.read().brake;
  }

  /** Taps on the play surface, in CSS pixels relative to the viewport. */
  takeTaps(): Tap[] {
    const r = this.surface.getBoundingClientRect();
    return this.touch.takeTaps().map((t) => ({ x: t.x + r.left, y: t.y + r.top, stickZone: t.stickZone }));
  }

  /** Desktop shortcut (E / Enter) for the context action. */
  takeActionRequest(): boolean {
    const v = this.actionRequested;
    this.actionRequested = false;
    return v;
  }

  /** Desktop shortcut (Shift) for STRAFE. */
  takeStrafeRequest(): boolean {
    const v = this.strafeRequested;
    this.strafeRequested = false;
    return v;
  }

  /** Desktop shortcut (Q / R) for spell button 1 or 2; 0 when none was pressed. */
  takeSpellRequest(): number {
    const v = this.spellRequested;
    this.spellRequested = 0;
    return v;
  }

  read(): FlightInput {
    const merged = mergeInputs(this.touch.read(), this.keys.read());
    return { thrust: merged.thrust, brake: merged.brake || this.brakeHeld };
  }
}
