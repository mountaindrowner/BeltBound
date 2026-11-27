import type { StickView } from '../platform/input/touch-controls.ts';

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`missing #${id}`);
  return node as T;
}

export interface HudCallbacks {
  readonly onPauseChange: (paused: boolean) => void;
  readonly onMirrorChange: (mirrored: boolean) => void;
  /** Art-review control: fly the next candidate hull. */
  readonly onNextHull: () => void;
}

/** DOM overlay. Shows state it is given; owns no game state of its own. */
export class Hud {
  private readonly stage = el('stage');
  private readonly stickBase = el('stick-base');
  private readonly stickKnob = el('stick-knob');
  private readonly brake = el('brake-hint');
  private readonly readout = el('readout');
  private readonly pausePanel = el('pause-panel');
  private readonly pauseButton = el<HTMLButtonElement>('btn-pause');
  private readonly mirrorButton = el<HTMLButtonElement>('btn-mirror');
  private readonly hullLabel = el('hull-label');
  private lastReadout = '';
  private paused = false;
  private mirrored: boolean;

  constructor(callbacks: HudCallbacks, mirrored: boolean) {
    this.mirrored = mirrored;
    this.applyMirror();
    this.pauseButton.addEventListener('click', () => {
      this.setPaused(!this.paused);
      callbacks.onPauseChange(this.paused);
    });
    el('btn-resume').addEventListener('click', () => {
      this.setPaused(false);
      callbacks.onPauseChange(false);
    });
    el('btn-hull').addEventListener('click', () => callbacks.onNextHull());
    this.mirrorButton.addEventListener('click', () => {
      this.mirrored = !this.mirrored;
      this.applyMirror();
      callbacks.onMirrorChange(this.mirrored);
    });
  }

  private applyMirror(): void {
    this.stage.classList.toggle('mirrored', this.mirrored);
    this.mirrorButton.setAttribute('aria-pressed', String(this.mirrored));
  }

  setHullLabel(name: string, index: number, total: number): void {
    this.hullLabel.textContent = `${name.toUpperCase()}  ${index}/${total}`;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.pausePanel.hidden = !paused;
    this.pauseButton.setAttribute('aria-pressed', String(paused));
  }

  /** Called once per rendered frame; touches the DOM only when values change. */
  update(stick: StickView, braking: boolean, speed: number): void {
    this.stickBase.hidden = !stick.active;
    if (stick.active) {
      this.stickBase.style.left = `${stick.originX}px`;
      this.stickBase.style.top = `${stick.originY}px`;
      this.stickKnob.style.transform = `translate(${stick.knobX - stick.originX}px, ${stick.knobY - stick.originY}px)`;
    }
    this.brake.classList.toggle('active', braking);
    const text = `SPD ${String(Math.round(speed)).padStart(3, '0')}`;
    if (text !== this.lastReadout) {
      this.lastReadout = text;
      this.readout.textContent = text;
    }
  }

  showFatal(message: string): void {
    const fatal = el('fatal');
    fatal.textContent = message;
    fatal.hidden = false;
  }
}
