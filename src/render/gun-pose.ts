import { bearingInArc, mountAim } from '../domain/arcs.ts';
import type { CombatRulesDef, MountKind } from '../domain/content-types.ts';
import { normalizeAngle } from '../domain/flight.ts';
import { HEADING_STEPS } from './pixel-math.ts';

/**
 * How a gun's art shows what it can reach (M6-COMBAT-03; owner: "when an enemy is behind you and a gun can't fire, the
 * gun's movement should show it … make this a design and functionality rule"). Pure; the scene draws it.
 *
 * - Every gun aims at the selected hostile inside its own arcs (the domain's `mountAim`): a turret or side mount swivels
 *   on its ring, a fixed forward mount gimbals inside its narrow cone.
 * - Outside its arcs the gun parks on the arc's edge (its limit) and shows it cannot bear: the kit is drawn in a dark
 *   palette shade and a short tick marks the edge it stopped at, bright for a moment and then dim while it stays parked.
 * - Poses are whole steps of a turn (a swivel in the hull's 32 headings, a gimbal in 64 finer steps so a 40° cone shows
 *   seven poses) and never step past the arc: a gun is never drawn pointing where it cannot fire.
 * - Each shot kicks the gun back a pixel (two for a heavy gun) for a tick, the player's guns only; Reduce motion keeps it still.
 */

/**
 * The shade a parked gun is drawn in: steel tone 2 as a multiply tint (the way a disabled hostile's kits darken), so the
 * gun keeps its shape and pixels but reads switched off beside the lit hull.
 */
export const GUN_PARKED_TINT = 0x70889a;

/** The arc-edge tick's colour while the gun stays parked: industrial ochre 3, the HUD's caution colour. */
export const EDGE_TICK_COLOUR = 0xe2ad58;
/** Its colour for the first moment after the gun parks: industrial ochre 4. */
export const EDGE_TICK_BRIGHT = 0xffe1a0;
/** The dark rim under the tick (space navy 0), so it reads on any sky, planet or nebula behind it. Hard alpha throughout. */
export const EDGE_TICK_RIM = 0x080d19;

/** A gimbal's steps a turn: finer than the hull's headings so a fixed gun's small sweep reads. */
export const GIMBAL_STEPS = HEADING_STEPS * 2;

/** The steps a gun on this mount poses in: a swivel (on a ring) in the hull's headings, a gimbal in finer steps. */
export function aimSteps(swivels: boolean): number {
  return swivels ? HEADING_STEPS : GIMBAL_STEPS;
}

/**
 * A gun's drawn angle relative to the hull: `angle` (radians) to the nearest whole step, kept inside the mount's arcs
 * (the step toward the arc's middle when the nearest one would cross the edge).
 */
export function quantizeAim(rules: CombatRulesDef, kind: MountKind, angle: number, steps: number): number {
  const step = (Math.PI * 2) / steps;
  // An eased angle can be on its way through the blind arc: it is drawn at the edge it would stop at.
  const a = mountAim(rules, kind, angle);
  const k = Math.round(a / step);
  for (const n of [k, k - 1, k + 1]) {
    const q = normalizeAngle(n * step) + 0;
    if (bearingInArc(rules, kind, q)) return q;
  }
  // An arc narrower than a step (none today): the edge itself.
  return a;
}

export interface GunPose {
  /** Where the gun should point, relative to the hull (radians, before easing and quantizing). */
  readonly aim: number;
  /** The target is inside the gun's arcs: it can fire (when in range). */
  readonly bears: boolean;
}

/**
 * Where a gun points for a target at `bearing` (relative to the hull), or at rest (straight along its mount's first arc
 * centre for a fixed gun, forward for the rest) with nothing to aim at (`bearing` null).
 */
export function gunPose(rules: CombatRulesDef, kind: MountKind, bearing: number | null): GunPose {
  if (bearing === null) return { aim: rules.mounts[kind].tracks ? 0 : rules.mounts[kind].arcs[0]!.centre * (Math.PI / 180), bears: true };
  return { aim: mountAim(rules, kind, bearing), bears: bearingInArc(rules, kind, bearing) };
}

/** Pixels a player's gun kicks back `ticksSince` ticks after it fired (null: no recent shot). */
export function recoilPixels(ticksSince: number | null, heavy: boolean, reducedMotion: boolean): number {
  if (reducedMotion || ticksSince === null || ticksSince < 0) return 0;
  if (ticksSince === 0) return heavy ? 2 : 1;
  return ticksSince === 1 ? 1 : 0;
}

/** How long the arc-edge tick shows bright after a gun parks (ms); afterwards it stays a step darker while the gun is parked. */
export const EDGE_TICK_BRIGHT_MS = 450;

/**
 * The arc-edge tick's colour `ms` after the gun parked, or null when it is not parked. One bright beat, then steady: it
 * never blinks. Always opaque on a dark rim (a 0.45-alpha version was lost over a pale moon in the first captures).
 */
export function edgeTickColour(msParked: number | null): number | null {
  if (msParked === null) return null;
  return msParked < EDGE_TICK_BRIGHT_MS ? EDGE_TICK_BRIGHT : EDGE_TICK_COLOUR;
}
