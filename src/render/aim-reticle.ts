import type { AutoMark, ReticleMark } from '../application/aim-views.ts';
import type { WeaponGroup } from '../domain/aim.ts';
import { MAGIC_VIOLET } from './magic-palette.ts';

/**
 * The manual-aim reticle (M7-COMBAT-ACTIVE): the mouse's mark in the flight scene. Geometry only, whole pixels around
 * the aim point; flight-scene.ts fills the rectangles. Palette colours only (hud.css and the magic ramp).
 *
 * - A crosshair with a five-pixel gap and a centre pixel (eight-pixel arms since M7-COMBAT-FEEL: the six-pixel ones read
 *   small at 1280x720). Each arm is one weapon group, where it sits on the ship: the
 *   left arm the left guns, the right arm the right guns, the top arm the nose (centre) guns, the bottom arm the
 *   missiles. So a glance says which guns can reach the mark.
 * - An arm is violet when a gun of its group can bear on the mark, slate when none can, coral when it is held but none
 *   can bear (you are pressing and nothing fires), and pale and two pixels longer while its guns fire. A group the
 *   ship has no guns in has no arm, only its dark stub.
 * - The centre pixel is coral when the mark is on a hostile in reach, pale otherwise.
 * - Every lit pixel sits on a dark rim, so the mark reads over a bright moon or a nebula. Nothing moves under Reduce
 *   motion except the firing length, which is a state, not an animation.
 * - The arms count Manual guns only (M7-COMBAT-FIREMODES). Guns set to Auto get one small square off the lower right
 *   of the crosshair: teal (the HUD palette teal, apart from the violet arms) while any of them fires on its own,
 *   slate while they hold.
 *   No square when every gun is on Manual.
 */

export interface ReticleRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly colour: number;
}

export const RETICLE_COLOURS = {
  rim: 0x080d19,
  stub: 0x253651,
  bears: MAGIC_VIOLET[3],
  cannot: 0x435a73,
  blocked: 0xef8269,
  firing: MAGIC_VIOLET[5],
  centre: 0xd7e0de,
  onHostile: 0xef8269,
  autoFiring: 0x74c5b3,
  autoHolding: 0x435a73,
} as const;

/** Where each group's arm points: unit steps from the centre. */
const ARMS: Readonly<Record<WeaponGroup, readonly [number, number]>> = { left: [-1, 0], right: [1, 0], centre: [0, -1], missiles: [0, 1] };
/** The gap between the centre and an arm, and an arm's length. */
const GAP = 5;
const ARM = 8;
const FIRING_EXTRA = 2;
/** The Auto guns' square: its size and where its top left sits (down and right of the centre). */
const AUTO_SIZE = 3;
const AUTO_AT = GAP + 2;

/** How far the reticle reaches from its centre (gap, arm and firing length), for keeping other marks off it. */
export const RETICLE_REACH = GAP + 1 + ARM + FIRING_EXTRA;

/** The colour of one group's arm, or null for a group the ship has no guns in. */
export function armColour(mark: ReticleMark | undefined): number | null {
  if (mark === undefined) return null;
  if (mark.firing) return RETICLE_COLOURS.firing;
  if (mark.bearing > 0) return RETICLE_COLOURS.bears;
  return mark.held ? RETICLE_COLOURS.blocked : RETICLE_COLOURS.cannot;
}

/** The reticle's rectangles, relative to the aim point (dark rims first, then the lit pixels). */
export function reticleRects(marks: readonly ReticleMark[], onHostile: boolean, auto: AutoMark | null = null): ReticleRect[] {
  const rims: ReticleRect[] = [];
  const lit: ReticleRect[] = [];
  const line = (dx: number, dy: number, from: number, length: number, colour: number): void => {
    // A horizontal or vertical run of `length` pixels starting `from` pixels out.
    const x = dx === 0 ? 0 : dx > 0 ? from : -from - length + 1;
    const y = dy === 0 ? 0 : dy > 0 ? from : -from - length + 1;
    const w = dx === 0 ? 1 : length;
    const h = dy === 0 ? 1 : length;
    rims.push({ x: x - 1, y: y - 1, w: w + 2, h: h + 2, colour: RETICLE_COLOURS.rim });
    lit.push({ x, y, w, h, colour });
  };
  for (const group of Object.keys(ARMS) as WeaponGroup[]) {
    const [dx, dy] = ARMS[group];
    const mark = marks.find((m) => m.group === group);
    const colour = armColour(mark);
    if (colour === null) line(dx, dy, GAP + 1, 2, RETICLE_COLOURS.stub);
    else line(dx, dy, GAP + 1, ARM + (mark?.firing ? FIRING_EXTRA : 0), colour);
  }
  rims.push({ x: -1, y: -1, w: 3, h: 3, colour: RETICLE_COLOURS.rim });
  lit.push({ x: 0, y: 0, w: 1, h: 1, colour: onHostile ? RETICLE_COLOURS.onHostile : RETICLE_COLOURS.centre });
  if (auto !== null && auto.guns > 0) {
    // The Auto guns' square, in the quarter between the right and bottom arms, clear of both.
    rims.push({ x: AUTO_AT - 1, y: AUTO_AT - 1, w: AUTO_SIZE + 2, h: AUTO_SIZE + 2, colour: RETICLE_COLOURS.rim });
    lit.push({ x: AUTO_AT, y: AUTO_AT, w: AUTO_SIZE, h: AUTO_SIZE, colour: auto.firing > 0 ? RETICLE_COLOURS.autoFiring : RETICLE_COLOURS.autoHolding });
  }
  return [...rims, ...lit];
}

/** B. Aim stick's line (M7-COMBAT-STYLES): one dot every this many pixels, starting this far out from the ship. */
export const AIM_LINE_STEP = 5;
const AIM_LINE_START = 14;

/**
 * The aim line's dots from the ship at (sx, sy) toward the aim point, whole pixels, stopping short of the reticle's own
 * reach so the line never runs into its arms. Empty when the point is too close.
 */
export function aimLineDots(sx: number, sy: number, tx: number, ty: number): { x: number; y: number }[] {
  const dx = tx - sx;
  const dy = ty - sy;
  const len = Math.hypot(dx, dy);
  const end = len - RETICLE_REACH - 2;
  if (!Number.isFinite(len) || end <= AIM_LINE_START) return [];
  const out: { x: number; y: number }[] = [];
  for (let t = AIM_LINE_START; t <= end; t += AIM_LINE_STEP) out.push({ x: Math.round(sx + (dx * t) / len), y: Math.round(sy + (dy * t) / len) });
  return out;
}
