import type { PressEvent } from '../platform/input/press-router.ts';
import type { HapticCue, Haptics } from '../platform/haptics/haptics.ts';

/**
 * Phone haptics tied to the sounds (M7-PHYS-02-HAPTICS; paper `docs/design/interactive-physicality-2026-12.md` §5
 * proposal 2). The audio director tells this one each cue it actually plays (after the sound's own rate limit), and a
 * few of those cues also tap. So a tap lands on the same frame as its sound, never without it, and never more often
 * than it. Presentation only: it reads cue ids and press events, never game state.
 *
 * The list is short on purpose ("less is more"): the moments that are physical in the hand. Never a gunshot (weapon
 * cadence plays straight to the engine, not through a cue), never an ore unit, never a shield hit.
 */

/** One sound cue's tap: which cue, the least time between two of its taps, and a shared limit key (default: its own). */
export interface HapticRoute {
  readonly cue: HapticCue;
  readonly gapMs: number;
  /** Cues with the same key share one rate limit (the clamps and the dock's lock thunk are one moment). */
  readonly key?: string;
}

/**
 * Sound cue id to tap. Ids from other tickets in flight are listed now (they tap once their sound exists; until then
 * the id is never played, so nothing happens): `mining.seam-crack`, `mining.rock-break` (rocks that crack, proposal 1)
 * and `ui.stamp`, `ui.lever`, `ui.fit` (the monitor's stamp and lever, proposal 3; a part slamming onto the ship).
 */
export const HAPTIC_FOR_SOUND: Readonly<Record<string, HapticRoute>> = {
  // Docking: the clamps lock (`DockingPhase` lock). The dock's own thunk (`Docked`) half a second later shares the
  // limit, so a sequence taps once, and a skipped dock or a dock with no sequence still taps on the thunk.
  'dock.clamp': { cue: 'medium', gapMs: 1500, key: 'dock' },
  'ship.dock': { cue: 'medium', gapMs: 1500, key: 'dock' },
  // The Worldbreaker's jaws close and the lock pins run in on a rock (`RockGrabbed`).
  'mining.jaws-clamp': { cue: 'medium', gapMs: 800 },
  // A shot that gets through to your hull (`ShipHit` with hull damage: the shields are down). Shield hits do not tap.
  // The sound may repeat every 0.22 s under sustained fire; the tap at most once in 1.2 s.
  'combat.hull-hit': { cue: 'heavy', gapMs: 1200 },
  // Menu selections (tabs, the rail, a target picked, a choice made). Shares its limit with the HUD's taps (below).
  'ui.select': { cue: 'selection', gapMs: 80, key: 'select' },
  // In flight on other branches (exact ids agreed for M7-PHYS): a crack step is light and strongly limited; the break,
  // the stamp and the lever are single moments.
  'mining.seam-crack': { cue: 'light', gapMs: 600 },
  'mining.rock-break': { cue: 'medium', gapMs: 400 },
  'ui.stamp': { cue: 'medium', gapMs: 300 },
  'ui.lever': { cue: 'heavy', gapMs: 400 },
  // A part slams onto the ship in the Workshop (M6-UI-STATION).
  'ui.fit': { cue: 'heavy', gapMs: 400 },
};

/** A HUD button's tap (a `tap` control such as MINE or DOCK, `src/ui/press.ts`): a selection tick, the menus' limit. */
export const PRESS_TAP_ROUTE: HapticRoute = { cue: 'selection', gapMs: 80, key: 'select' };

/** The tap for a sound cue id, or null (unknown and unlisted ids are silent, including odd ones like `constructor`). */
export function hapticForSound(id: string): HapticRoute | null {
  return Object.hasOwn(HAPTIC_FOR_SOUND, id) ? HAPTIC_FOR_SOUND[id]! : null;
}

/**
 * The tap for a HUD press-router event: only a `tap` (the context button's actions). A `press` (MISSILE, STRAFE, the
 * spells: each has its own sound and some fire often) and a hold (FIRE, BRAKE) do not tap.
 */
export function hapticForPress(e: PressEvent): HapticRoute | null {
  return e.type === 'tap' ? PRESS_TAP_ROUTE : null;
}

export class HapticsDirector {
  private readonly lastTap = new Map<string, number>();
  private readonly haptics: Haptics;
  private readonly now: () => number;
  private readonly enabled: () => boolean;

  /** `enabled`: the Haptics switch (read on every tap, so turning it off stops the next one). */
  constructor(haptics: Haptics, now: () => number, enabled: () => boolean) {
    this.haptics = haptics;
    this.now = now;
    this.enabled = enabled;
  }

  /** A sound cue was just played (after its own rate limit): tap if it is one of the listed moments. */
  onSound(id: string): void {
    const route = hapticForSound(id);
    if (route !== null) this.fire(route.key ?? id, route);
  }

  /** A HUD button event from the press router. */
  onPress(e: PressEvent): void {
    const route = hapticForPress(e);
    if (route !== null) this.fire(route.key ?? 'press', route);
  }

  /** Tap once now, unlimited (the switch turned on: the player feels what it does). Still nothing when off. */
  preview(cue: HapticCue): void {
    if (this.haptics.supported && this.enabled()) this.haptics.play(cue);
  }

  private fire(key: string, route: HapticRoute): void {
    if (!this.haptics.supported || !this.enabled()) return;
    const t = this.now();
    if (t - (this.lastTap.get(key) ?? -Infinity) < route.gapMs) return;
    this.lastTap.set(key, t);
    this.haptics.play(route.cue);
  }
}
