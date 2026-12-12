/**
 * The haptics adapter (M7-PHYS-02-HAPTICS; paper `docs/design/interactive-physicality-2026-12.md` §5 proposal 2): a
 * few named taps the game may ask the phone for, and the device's way of giving them. Platform only: nothing here
 * reads or writes game state, and the game runs the same with every adapter.
 *
 * Two adapters today:
 * - `WebVibrationHaptics`: the browser's Vibration API (`navigator.vibrate`), one short pattern per cue. Android Chrome
 *   and most Android browsers have it.
 * - `NoopHaptics`: where there is no Vibration API. iPhone browsers have none (Safari never shipped it), so an iPhone
 *   runs this one and feels nothing until there is a native app.
 *
 * NATIVE SEAM (not built; needs the owner's approval). When the game ships as a native app (ADR 0001: no native project
 * yet), a third adapter implements `Haptics` here with the platform's own feedback (on Capacitor, the official
 * `@capacitor/haptics` plugin: impact light/medium/heavy, selection, notification success/warning), and `selectHaptics`
 * picks it first when the native bridge is present. Adding that package needs the owner's approval and the package check
 * in `.claude/rules/security.md`. Nothing else changes: the director and the Settings switch only see `Haptics`.
 */

/** The named taps. Keep the list short: "less is more" (Android haptics guidance). */
export type HapticCue = 'light' | 'medium' | 'heavy' | 'selection' | 'success' | 'warning';

export const HAPTIC_CUES: readonly HapticCue[] = ['light', 'medium', 'heavy', 'selection', 'success', 'warning'];

/**
 * Vibration API patterns per cue, in milliseconds (a number: one buzz; a list: buzz, pause, buzz). Short on purpose:
 * discrete events get crisp taps, never a long rumble. The two-part cues (success, warning) are told apart from a
 * single tap by their rhythm.
 */
export const VIBRATION_PATTERNS: Readonly<Record<HapticCue, number | readonly number[]>> = {
  selection: 8,
  light: 12,
  medium: 24,
  heavy: 45,
  success: [16, 60, 24],
  warning: [32, 70, 32],
};

/** What the game asks of the device. */
export interface Haptics {
  /** The device can tap at all (false: the Settings switch shows as unavailable). */
  readonly supported: boolean;
  /** Tap once with this cue. Never throws; a tap the device refuses is simply not felt. */
  play(cue: HapticCue): void;
}

/** No haptics on this device (iPhone browsers, desktop browsers without the API, tests). */
export class NoopHaptics implements Haptics {
  readonly supported = false;
  play(): void {
    // Nothing to tap with.
  }
}

/** `navigator.vibrate`'s shape, so tests can hand in a stub. */
export type VibrateFn = (pattern: number | number[]) => boolean;

/** The Vibration API. The browser may refuse a tap before the first touch (user activation); that is harmless. */
export class WebVibrationHaptics implements Haptics {
  readonly supported = true;
  private readonly vibrate: VibrateFn;

  constructor(vibrate: VibrateFn) {
    this.vibrate = vibrate;
  }

  play(cue: HapticCue): void {
    const pattern = VIBRATION_PATTERNS[cue];
    if (pattern === undefined) return;
    try {
      this.vibrate(typeof pattern === 'number' ? pattern : [...pattern]);
    } catch {
      // A browser that throws (a sandboxed frame, a policy) just does not tap.
    }
  }
}

/**
 * The adapter for this device: the Vibration API when `nav.vibrate` is a function, else no-op. Feature-detected only:
 * no user-agent sniffing, so a browser that adds the API later just starts working.
 */
export function selectHaptics(nav: { readonly vibrate?: unknown } | null | undefined): Haptics {
  const vibrate = nav?.vibrate;
  if (typeof vibrate !== 'function') return new NoopHaptics();
  // Called with the navigator as `this` (a detached `navigator.vibrate` throws "Illegal invocation").
  return new WebVibrationHaptics((pattern) => Boolean((vibrate as (p: number | number[]) => unknown).call(nav, pattern)));
}
