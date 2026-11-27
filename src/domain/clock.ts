/**
 * Fixed-step simulation clock. The simulation advances only in whole ticks;
 * frame time is accumulated and never used directly as a source of game
 * quantities (masterplan §05.1).
 */
export const SIM_HZ = 30;
export const STEP_MS = 1000 / SIM_HZ;
export const STEP_SECONDS = 1 / SIM_HZ;

export interface DomainClock {
  readonly tick: number;
  readonly activeMs: number;
}

export interface FrameAdvance {
  /** Number of whole simulation steps to run this frame. */
  readonly steps: number;
  /** Interpolation factor in [0, 1) between the previous and current state. */
  readonly alpha: number;
}

export class FixedStepAccumulator {
  private accumulatorMs = 0;
  private readonly maxStepsPerFrame: number;

  constructor(maxStepsPerFrame = 5) {
    this.maxStepsPerFrame = maxStepsPerFrame;
  }

  /**
   * Feed elapsed real milliseconds; returns how many fixed steps to run.
   * Long gaps (tab switch, suspend) are clamped instead of fast-forwarded so
   * that a returning player never finds the simulation far ahead.
   */
  advance(elapsedMs: number): FrameAdvance {
    if (!Number.isFinite(elapsedMs) || elapsedMs < 0) elapsedMs = 0;
    this.accumulatorMs += elapsedMs;
    let steps = Math.floor(this.accumulatorMs / STEP_MS);
    if (steps > this.maxStepsPerFrame) {
      steps = this.maxStepsPerFrame;
      this.accumulatorMs = 0;
    } else {
      this.accumulatorMs -= steps * STEP_MS;
    }
    return { steps, alpha: this.accumulatorMs / STEP_MS };
  }

  /** Drop any partial step, e.g. on pause, blur or app suspend. */
  reset(): void {
    this.accumulatorMs = 0;
  }
}
