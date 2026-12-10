import type { FlightInput } from '../../domain/flight.ts';
import { GRIP_KEY, PHASE_KEY } from '../../application/bindings.ts';
import { KeyboardControls, mergeInputs, TouchControls, type StickView, type Tap } from './touch-controls.ts';

/** `MouseEvent.buttons` bits and the codes the fire bindings name them by (src/application/bindings.ts). */
const BUTTON_CODES: readonly (readonly [number, string])[] = [[1, 'Mouse0'], [4, 'Mouse1'], [2, 'Mouse2'], [8, 'Mouse3'], [16, 'Mouse4']];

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
  /** The phase screen's key (M7-COMBAT-HANDSON): V. */
  private phaseRequested = false;
  private gripRequested = false;
  /**
   * Manual aim (M7-COMBAT-ACTIVE): the mouse is a reticle and its buttons fire, instead of steering the stick and
   * tapping to select. Touch is untouched either way.
   */
  private manualMouse = false;
  /** The mouse's last place on screen (CSS pixels, viewport), or null before it has moved. */
  private mouseAt: { x: number; y: number } | null = null;
  /** Mouse buttons held down since a press on the play surface (`MouseEvent.buttons` bits), under manual aim. */
  private mouseButtons = 0;
  private mouseCaptured = false;
  /** Mouse presses on the play surface under manual aim, since the last `takeMousePresses`. */
  private readonly presses: { code: string; x: number; y: number }[] = [];

  constructor(surface: HTMLElement, brakeButton: HTMLElement, mirrored: boolean) {
    this.surface = surface;
    this.mirrored = mirrored;
    this.touch = new TouchControls(this.layout());

    surface.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && this.manualMouse) {
        // Manual aim: a press fires (or selects a thing that is not a hostile; the app decides), never steers.
        e.preventDefault();
        surface.setPointerCapture(e.pointerId);
        this.mouseCaptured = true;
        this.mouseAt = { x: e.clientX, y: e.clientY };
        this.pressChanged(e.buttons, e.clientX, e.clientY);
        return;
      }
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      surface.setPointerCapture(e.pointerId);
      const p = this.local(e);
      this.touch.pointerDown(e.pointerId, p.x, p.y, e.timeStamp);
    });
    surface.addEventListener('pointermove', (e) => {
      // Under manual aim a second button pressed while one is held arrives as a move (pointer events chord buttons).
      if (e.pointerType === 'mouse' && this.manualMouse) {
        if (this.mouseCaptured) this.pressChanged(e.buttons, e.clientX, e.clientY);
        return;
      }
      const p = this.local(e);
      this.touch.pointerMove(e.pointerId, p.x, p.y);
    });
    surface.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'mouse' && this.manualMouse) {
        this.pressChanged(e.buttons, e.clientX, e.clientY);
        return;
      }
      this.touch.pointerUp(e.pointerId, e.timeStamp);
    });
    const end = (e: PointerEvent): void => {
      if (e.pointerType === 'mouse' && this.manualMouse) {
        this.mouseButtons = 0;
        this.mouseCaptured = false;
        return;
      }
      this.touch.pointerEnd(e.pointerId);
    };
    surface.addEventListener('pointercancel', end);
    surface.addEventListener('lostpointercapture', end);
    surface.addEventListener('contextmenu', (e) => e.preventDefault());
    // The middle button's autoscroll and the browser's menu never open over the game (any aim mode).
    surface.addEventListener('mousedown', (e) => {
      if (e.button === 1) e.preventDefault();
    });
    surface.addEventListener('auxclick', (e) => e.preventDefault());
    window.addEventListener('contextmenu', (e) => {
      if (e.target instanceof Element && e.target.closest('#game, #surface')) e.preventDefault();
    });
    // The reticle follows the mouse anywhere over the page (over the HUD too); only presses on the play surface fire.
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') this.mouseAt = { x: e.clientX, y: e.clientY };
    });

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
      if (e.code === PHASE_KEY) this.phaseRequested = true;
      if (e.code === GRIP_KEY) this.gripRequested = true;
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

  /** Turn manual aim's mouse on or off (the Aim setting, on a device with a mouse). */
  setManualMouse(on: boolean): void {
    if (on === this.manualMouse) return;
    this.cancelAll();
    this.manualMouse = on;
    // The pixel reticle is the pointer over the play surface.
    this.surface.style.cursor = on ? 'none' : '';
  }

  get manualMouseOn(): boolean {
    return this.manualMouse;
  }

  /** The mouse's place on screen (CSS pixels), or null before it has moved over the page. */
  get mouseClient(): { x: number; y: number } | null {
    return this.mouseAt;
  }

  /** The controls held now for the fire bindings: mouse buttons (`Mouse0` left, `Mouse1` middle, `Mouse2` right, ...) and keys. */
  heldCodes(): Set<string> {
    const codes = new Set(this.keys.heldCodes());
    for (const [bit, code] of BUTTON_CODES) if ((this.mouseButtons & bit) !== 0) codes.add(code);
    return codes;
  }

  /** Mouse buttons pressed on the play surface since the last call (each with where), under manual aim. */
  takeMousePresses(): { code: string; x: number; y: number }[] {
    return this.presses.splice(0, this.presses.length);
  }

  private pressChanged(buttons: number, x: number, y: number): void {
    const added = buttons & ~this.mouseButtons;
    for (const [bit, code] of BUTTON_CODES) if ((added & bit) !== 0) this.presses.push({ code, x, y });
    this.mouseButtons = buttons;
    if (buttons === 0) this.mouseCaptured = false;
  }

  cancelAll(): void {
    this.mouseButtons = 0;
    this.mouseCaptured = false;
    this.presses.length = 0;
    this.touch.cancelAll();
    this.keys.cancelAll();
    this.brakeHeld = false;
    this.actionRequested = false;
    this.strafeRequested = false;
    this.spellRequested = 0;
    this.phaseRequested = false;
    this.gripRequested = false;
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

  /** Desktop shortcut (V) for the phase screen. */
  takePhaseRequest(): boolean {
    const v = this.phaseRequested;
    this.phaseRequested = false;
    return v;
  }

  /**
   * G went down since the last frame (GRAB / LET GO, M7-WORLDBREAKER-03): a quick press can go down and up between two
   * frames, so it is latched like V; whether G is still held is `heldCodes()`.
   */
  takeGripRequest(): boolean {
    const v = this.gripRequested;
    this.gripRequested = false;
    return v;
  }

  read(): FlightInput {
    const merged = mergeInputs(this.touch.read(), this.keys.read());
    return { thrust: merged.thrust, brake: merged.brake || this.brakeHeld };
  }
}
