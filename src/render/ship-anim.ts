/**
 * Ship part animation (M6-SHIP-ANIM-01): pure, render-only rules. The scene feeds in what it already reads from the
 * simulation (throttle, the brake input, docking, hull share, hull hits); this picks one of the sprite's
 * pre-rendered pose frames (compiled from the recipes by tools/art/lib/ship-anim.ts), a whole-pixel recoil offset
 * and the running lamp. Nothing here changes game state, rotates pixel art or moves anything by a sub-pixel.
 *
 * Motion is modest and readable (the owner found the earlier speed effects jarring): parts travel one or two pixels,
 * ease over a few frames on real time and settle back. Reduce motion: poses still follow thrust, braking and docking
 * (they are the ship's state, shown) but snap instead of easing; no recoil, no hit jolt, no loose rattle, no idle
 * cycle, and the lamp burns steady.
 */
import type { LampBlink, RegistryAnim, RegistryPose } from './asset-registry.ts';
import { hash3 } from './ship-fx.ts';

/** Tuning (render-only). Times in real milliseconds. */
export const SHIP_ANIM = {
  /** Thrust level eases up this fast and back more slowly ("pushed back, then returning after"). */
  thrustAttackMs: 160,
  thrustReleaseMs: 360,
  brakeMs: 120,
  /** Docking poses open or close over this long. */
  dockMs: 380,
  /** After the Docked event the ship stays in view this long, folded, before the station takes it. */
  dockHoldMs: 360,
  /** A hull hit: the knock-back lasts `recoilMs`, the parts' jolt `hitMs`. */
  recoilMs: 90,
  hitMs: 180,
  /** Below 30% hull a loose part rattles for `looseMs` every `looseGapMs` plus up to `looseSpreadMs`. */
  looseMs: 140,
  looseGapMs: 1100,
  looseSpreadMs: 1300,
  /** Within a station's dock radius and slower than this (units/s), the ship readies to dock. */
  dockReadySpeed: 40,
} as const;

export interface AnimMemory {
  /** Eased levels 0..1. */
  readonly thrust: number;
  readonly brake: number;
  readonly dock: number;
  /** Real ms since the last hull hit (null: none recent) and the knock-back direction in the world (unit). */
  readonly hitAge: number | null;
  readonly hitX: number;
  readonly hitY: number;
  /** Counts toward the next loose rattle. */
  readonly looseClock: number;
  readonly looseAge: number | null;
  readonly rattles: number;
}

export const REST_ANIM: AnimMemory = { thrust: 0, brake: 0, dock: 0, hitAge: null, hitX: 0, hitY: 0, looseClock: 0, looseAge: null, rattles: 0 };

export interface AnimInput {
  readonly throttle: number;
  readonly braking: boolean;
  /** Docking target: 1 folds the ship for the dock, 0 opens it for flight. */
  readonly dock: number;
  /** A hull hit this frame: the world angle from the ship toward the shot's source (radians), or null. */
  readonly hitFrom: number | null;
  /** Damage stage (0, 1 or 2 below 30% hull) and whether the ship is disabled. */
  readonly stage: 0 | 1 | 2;
  readonly dead: boolean;
  readonly dtMs: number;
  readonly seed: number;
  readonly reducedMotion: boolean;
}

const toward = (v: number, target: number, rate: number): number => (v < target ? Math.min(target, v + rate) : Math.max(target, v - rate));

export function stepAnim(m: AnimMemory, input: AnimInput): AnimMemory {
  const dt = Math.max(0, input.dtMs);
  const snap = input.reducedMotion;
  const want = input.dead ? 0 : Math.max(0, Math.min(1, input.throttle));
  const thrust = snap ? want : toward(m.thrust, want, dt / (want > m.thrust ? SHIP_ANIM.thrustAttackMs : SHIP_ANIM.thrustReleaseMs));
  const brakeWant = input.braking && !input.dead ? 1 : 0;
  const brake = snap ? brakeWant : toward(m.brake, brakeWant, dt / SHIP_ANIM.brakeMs);
  const dockWant = Math.max(0, Math.min(1, input.dock));
  const dock = snap ? dockWant : toward(m.dock, dockWant, dt / SHIP_ANIM.dockMs);
  let hitAge = m.hitAge === null ? null : m.hitAge + dt;
  if (hitAge !== null && hitAge > SHIP_ANIM.hitMs) hitAge = null;
  let hitX = m.hitX;
  let hitY = m.hitY;
  if (input.hitFrom !== null && !input.dead && !input.reducedMotion) {
    hitAge = 0;
    // Knocked away from the shot.
    hitX = -Math.cos(input.hitFrom);
    hitY = -Math.sin(input.hitFrom);
  }
  let looseClock = m.looseClock;
  let looseAge = m.looseAge === null ? null : m.looseAge + dt;
  if (looseAge !== null && looseAge > SHIP_ANIM.looseMs) looseAge = null;
  let rattles = m.rattles;
  if (input.stage === 2 && !input.dead && !input.reducedMotion) {
    looseClock += dt;
    const gap = SHIP_ANIM.looseGapMs + (hash3(rattles, input.seed, 5) % SHIP_ANIM.looseSpreadMs);
    if (looseClock >= gap) {
      looseClock = 0;
      looseAge = 0;
      rattles++;
    }
  } else {
    looseClock = 0;
    looseAge = null;
  }
  return { thrust, brake, dock, hitAge, hitX, hitY, looseClock, looseAge, rattles };
}

/** Step `level` (0..1) onto a channel's poses: none below a small threshold, then one per pose. */
function stepOf(list: readonly string[], level: number): string | null {
  if (list.length === 0 || level < 0.15) return null;
  const i = Math.min(list.length - 1, Math.max(0, Math.ceil(level * list.length - 0.35) - 1));
  return list[i] ?? null;
}

/**
 * The pose to show this frame ('rest' is the sprite's own frame). Priority: the hit jolt, a loose rattle, docking,
 * braking, thrust, then the idle cycle.
 */
export function choosePose(anim: RegistryAnim, m: AnimMemory, nowMs: number, reducedMotion: boolean, dead: boolean): string {
  if (dead) return anim.loose ?? 'rest';
  if (m.hitAge !== null && anim.hit) return anim.hit;
  // A rattle: loose, back, loose.
  if (m.looseAge !== null && anim.loose && Math.floor(m.looseAge / 47) % 2 === 0) return anim.loose;
  const dock = stepOf(anim.dock, m.dock);
  if (dock) return dock;
  const brake = stepOf(anim.brake, m.brake);
  if (brake) return brake;
  const thrust = stepOf(anim.thrust, m.thrust);
  if (thrust) return thrust;
  if (anim.idle && !reducedMotion) return anim.idle.poses[Math.floor(nowMs / anim.idle.stepMs) % anim.idle.poses.length] ?? 'rest';
  return 'rest';
}

/** The knock-back in whole world pixels (none with Reduce motion: stepAnim never starts one). */
export function recoilOffset(m: AnimMemory, recoil: number): { x: number; y: number } {
  if (m.hitAge === null || m.hitAge > SHIP_ANIM.recoilMs || recoil <= 0) return { x: 0, y: 0 };
  return { x: Math.round(m.hitX * recoil) || 0, y: Math.round(m.hitY * recoil) || 0 };
}

/** How far a pivot-relative point moved in this pose (edges inclusive; the first moved part containing it). */
export function shiftAt(pose: RegistryPose | undefined, x: number, y: number): { dx: number; dy: number } {
  if (!pose) return { dx: 0, dy: 0 };
  for (const [rx, ry, rw, rh, dx, dy] of pose.shifts) if (x >= rx && x <= rx + rw && y >= ry && y <= ry + rh) return { dx, dy };
  return { dx: 0, dy: 0 };
}

/** Whether the running lamp is lit (steady with Reduce motion; never on a dead ship or with blink 'none'). */
export function lampOn(blink: LampBlink, periodMs: number, seed: number, nowMs: number, reducedMotion: boolean): boolean {
  if (blink === 'none') return false;
  if (blink === 'steady' || reducedMotion) return true;
  const t = (nowMs + (seed % periodMs)) % periodMs;
  switch (blink) {
    case 'beacon':
      return t < 140;
    case 'double':
      return t < 90 || (t >= 200 && t < 290);
    case 'pulse':
      return t < periodMs / 2;
    case 'breathe':
      return t < periodMs * 0.65;
  }
}
