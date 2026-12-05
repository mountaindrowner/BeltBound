import { aimWithin, arcsContain, swingWay } from '../domain/arc-set.ts';
import type { ArcDef } from '../domain/content-types.ts';
import { normalizeAngle } from '../domain/flight.ts';
import { HEADING_STEPS } from './pixel-math.ts';

/**
 * How a gun's art shows what it can reach (M6-COMBAT-03; owner: "when an enemy is behind you and a gun can't fire, the
 * gun's movement should show it … make this a design and functionality rule"). Pure; the scene draws it.
 *
 * - Every gun aims at the selected hostile inside its own arcs (the domain's `aimWithin`): a turret or side mount swivels
 *   on its ring, a fixed forward mount gimbals. Since M6-COMBAT-05 a gun's arcs are its hardpoint's, cast from the hull
 *   (content/hull-arcs.json): it swings wherever its line of fire clears the ship, inside its mount's cap, and turns the
 *   long way round rather than sweep its barrel across the hull (`easeWithin`).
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
 * A gun's drawn angle relative to the hull: `angle` (radians) to the nearest whole step, kept inside the gun's arcs
 * (the step toward the arc's middle when the nearest one would cross the edge).
 */
export function quantizeAim(arcs: readonly ArcDef[], angle: number, steps: number): number {
  const step = (Math.PI * 2) / steps;
  // An eased angle can be on its way through the blind arc: it is drawn at the edge it would stop at.
  const a = aimWithin(arcs, angle);
  const k = Math.round(a / step);
  for (const n of [k, k - 1, k + 1]) {
    const q = normalizeAngle(n * step) + 0;
    if (arcsContain(arcs, q)) return q;
  }
  // An arc narrower than a step: the edge itself.
  return a;
}

/**
 * Ease a drawn gun's angle toward `target` (radians per frame at most `maxStep`), turning the way that keeps its barrel
 * inside its arcs: a wide gun swinging from one flank to the other goes round by the nose, never across the hull.
 */
export function easeWithin(arcs: readonly ArcDef[], current: number, target: number, maxStep: number): number {
  const d = normalizeAngle(target - current);
  const way = swingWay(arcs, current, target);
  if (way === 0) return current + d;
  const span = way === Math.sign(d) ? Math.abs(d) : Math.PI * 2 - Math.abs(d);
  return normalizeAngle(current + way * Math.min(maxStep, span));
}

export interface GunPose {
  /** Where the gun should point, relative to the hull (radians, before easing and quantizing). */
  readonly aim: number;
  /** The target is inside the gun's arcs: it can fire (when in range). */
  readonly bears: boolean;
}

/**
 * Where a gun with these arcs points for a target at `bearing` (relative to the hull), or at rest (forward, or the
 * nearest it gets to forward) with nothing to aim at (`bearing` null).
 */
export function gunPose(arcs: readonly ArcDef[], bearing: number | null): GunPose {
  if (bearing === null) return { aim: aimWithin(arcs, 0), bears: true };
  return { aim: aimWithin(arcs, bearing), bears: arcsContain(arcs, bearing) };
}

/** One pixel of the mining emitter's head, relative to its anchor; `tip` is the lens the beam leaves from. */
export interface CutterPixel {
  readonly x: number;
  readonly y: number;
  readonly tip: boolean;
}

/**
 * The mining emitter's head (M6-COMBAT-05: the cutter swivels like a gun, as far as its beam clears the hull): its
 * anchor rotated onto the hull at `heading`, the head's pixels (a 3-pixel stalk, its last pixel the lens) turned to
 * the rock's `bearing` inside the cutter's arcs in gimbal steps, and the lens point the beam leaves from. At rest (no
 * rock, `bearing` null) it points forward; with the rock outside its arcs it parks at its limit (`bears` false).
 */
export function cutterHead(cutter: { readonly at: readonly [number, number]; readonly arcs: readonly ArcDef[] }, heading: number, bearing: number | null): { base: { x: number; y: number }; pixels: CutterPixel[]; tip: { x: number; y: number }; bears: boolean } {
  const pose = gunPose(cutter.arcs, bearing);
  const a = heading + quantizeAim(cutter.arcs, pose.aim, GIMBAL_STEPS);
  const cos = Math.cos(heading);
  const sin = Math.sin(heading);
  const base = { x: Math.round(cutter.at[0] * cos - cutter.at[1] * sin) + 0, y: Math.round(cutter.at[0] * sin + cutter.at[1] * cos) + 0 };
  const pixels: CutterPixel[] = [];
  for (let t = 0; t <= 2; t++) {
    const p = { x: Math.round(Math.sin(a) * t) + 0, y: Math.round(-Math.cos(a) * t) + 0, tip: t === 2 };
    if (!pixels.some((q) => q.x === p.x && q.y === p.y)) pixels.push(p);
  }
  const lens = pixels[pixels.length - 1]!;
  return { base, pixels, tip: { x: lens.x, y: lens.y }, bears: pose.bears };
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
