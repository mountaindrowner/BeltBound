/**
 * The Worldbreaker's cradle rig (M7-SHIP-SCALE-CAPITAL; rock capture ticket 2, docs/production/NEXT.md): how far its
 * jaws stand open, its lock pins, and where the held rock sits in them, from the cradle read model
 * (src/application/cradle-views.ts selectCradle) and the ship's motion. Render-only and pure: no Phaser, no state
 * written. The flight scene moves the jaw and pin parts of the hull's ship life by these whole pixels
 * (src/render/ship-life.ts setLifeRig) and draws the rock as its own sprite under the hull.
 *
 * - Empty, nothing near: the jaws are shut (the atlas sprite, the rest pose).
 * - A rock that fits is selected and near (`jaws.open`): each jaw slides out along the rail to half the read model's
 *   width (the rock's width plus 2), so the gap shows the honest "yes, this one fits".
 * - Held: the jaws close on the rock and bite a pixel into its rim, then the lock pins slide in two pixels.
 * - Carried: braking settles the rock forward in the jaws (two pixels for a big one, one for a small one); turning it
 *   lags a pixel to the outside of the turn.
 * - Docked with a rock (the hand-over): the pins draw back, the jaws stand two pixels off the rock, and the rock is
 *   pushed slowly forward out of them toward the dock.
 * - Let go or delivered: the rock leaves the jaws (`let`): the scene sends it on its way and the jaws close.
 *
 * Under Reduce motion the jaws and pins still show the information (open, shut, locked) but jump to it, and the rock
 * does not settle or lag.
 */

export const CRADLE_RIG = {
  /** The grip line: the held rock's centre, pivot-relative (art/recipes/hulls/worldbreaker.json, the grip pads). */
  rockAt: [0, -100] as const,
  /** Jaw travel (sprite px per second). */
  jawPxPerS: 64,
  /** The pads close this far into the rock's rim. */
  bite: 1,
  /** The lock pins' travel and the time it takes once the jaws are shut on the rock. */
  pinTravel: 2,
  pinMs: 280,
  /** Settle on braking, lag in a turn (px), the turn rate that counts as turning (rad/s), and how fast the rock moves (px/s). */
  settleBigPx: 2,
  settleSmallPx: 1,
  bigRadius: 20,
  lagPx: 1,
  turningRadPerS: 0.35,
  rockPxPerS: 10,
  /** The hand-over: how far the jaws stand off the rock, how far it is pushed out, and over how long. */
  handOpenPx: 2,
  handPushPx: 6,
  handMs: 1600,
  /** A rock let go or delivered drifts on ahead at this speed (world px per second) for this long, then is gone. */
  driftPxPerS: 18,
  driftMs: 2600,
} as const;

/** What the rig reads each frame. */
export interface CradleRigInput {
  /** The held rock (selectCradle().held): its radius; null when the jaws are empty. */
  readonly held: { readonly radius: number } | null;
  /** selectCradle().jaws. */
  readonly jaws: { readonly open: boolean; readonly width: number };
  readonly docked: boolean;
  /** 0..1, how hard the ship is braking. */
  readonly braking: number;
  /** The ship's turn rate now (rad/s, + clockwise on screen). */
  readonly turnRate: number;
  /** The rock left the jaws this frame (RockReleased, RockDelivered). */
  readonly let: boolean;
  readonly dtMs: number;
  readonly reducedMotion: boolean;
}

/** The rig's memory (one per flown hull with jaws). */
export interface CradleRigState {
  jaw: number;
  pin: number;
  shutMs: number;
  rockX: number;
  rockY: number;
  handMs: number;
}

/** This frame's pose, whole sprite pixels. */
export interface CradleRigPose {
  /** How far each jaw stands out from shut (the left jaw moves -jaw, the right +jaw). */
  readonly jaw: number;
  /** How far the lock pins stand in from their jaw (toward the rock). */
  readonly pin: number;
  /** The held rock's offset from the grip line (pivot-relative, y toward the stern), or null when none is held. */
  readonly rock: { readonly x: number; readonly y: number } | null;
  /** The rock left the jaws this frame: the scene sets it drifting from where it sat. */
  readonly let: boolean;
}

export function createCradleRig(): CradleRigState {
  return { jaw: 0, pin: 0, shutMs: 0, rockX: 0, rockY: 0, handMs: 0 };
}

const toward = (v: number, target: number, step: number): number => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));

/** Step the rig one frame and return its pose. */
export function stepCradleRig(s: CradleRigState, input: CradleRigInput): CradleRigPose {
  const R = CRADLE_RIG;
  const dt = Math.max(0, Math.min(250, input.dtMs));
  const held = input.held;
  const handOver = held !== null && input.docked;
  // Where the jaws want to stand.
  let jawTarget = 0;
  if (held !== null) jawTarget = handOver ? Math.ceil(held.radius) + R.handOpenPx : Math.max(0, Math.ceil(held.radius) - R.bite);
  else if (input.jaws.open) jawTarget = Math.ceil(input.jaws.width / 2);
  // A rock caught with the jaws narrower than it: they spring to it at once, so the rock never shows inside a jaw.
  if (held !== null && !handOver && s.jaw < jawTarget) s.jaw = jawTarget;
  s.jaw = input.reducedMotion ? jawTarget : toward(s.jaw, jawTarget, (R.jawPxPerS * dt) / 1000);
  const shut = held !== null && !handOver && Math.abs(s.jaw - jawTarget) < 0.5;
  s.shutMs = shut ? s.shutMs + dt : 0;
  const pinTarget = shut ? Math.min(R.pinTravel, Math.floor((s.shutMs * R.pinTravel) / R.pinMs)) : 0;
  s.pin = input.reducedMotion ? (shut ? R.pinTravel : 0) : toward(s.pin, pinTarget, (R.pinTravel * dt) / R.pinMs);
  // The rock in the jaws: pushed out at a dock, settled by braking, lagging in a turn.
  let rx = 0;
  let ry = 0;
  if (held !== null) {
    s.handMs = handOver ? Math.min(R.handMs, s.handMs + dt) : 0;
    if (handOver) ry = -Math.round((R.handPushPx * s.handMs) / R.handMs);
    else if (!input.reducedMotion) {
      const settle = held.radius >= R.bigRadius ? R.settleBigPx : R.settleSmallPx;
      ry = -Math.round(settle * Math.max(0, Math.min(1, input.braking)));
      if (Math.abs(input.turnRate) >= R.turningRadPerS) rx = -Math.sign(input.turnRate) * R.lagPx;
    }
  } else s.handMs = 0;
  if (handOver || input.reducedMotion) {
    s.rockX = rx;
    s.rockY = ry;
  } else {
    const step = (R.rockPxPerS * dt) / 1000;
    s.rockX = toward(s.rockX, rx, step);
    s.rockY = toward(s.rockY, ry, step);
  }
  if (held === null) {
    s.rockX = 0;
    s.rockY = 0;
  }
  return {
    jaw: Math.round(s.jaw) + 0,
    pin: Math.round(s.pin) + 0,
    // + 0: never a negative zero.
    rock: held === null ? null : { x: Math.round(s.rockX) + 0, y: Math.round(s.rockY) + 0 },
    let: input.let,
  };
}

/** The ship-life moves for a pose: each jaw part and its lock pin (part ids of art/recipes/ship-life/worldbreaker.json). */
export function cradleRigMoves(pose: CradleRigPose): readonly { readonly part: string; readonly dx: number }[] {
  return [
    { part: 'clawL', dx: -pose.jaw + 0 },
    { part: 'clawR', dx: pose.jaw + 0 },
    { part: 'pinL', dx: -pose.jaw + pose.pin + 0 },
    { part: 'pinR', dx: pose.jaw - pose.pin + 0 },
  ];
}
