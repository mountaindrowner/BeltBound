/**
 * The Worldbreaker's cradle rig (M7-SHIP-SCALE-CAPITAL; rock capture ticket 2, docs/production/NEXT.md; refitted to
 * the redrawn field-holder arms in M7-WORLDBREAKER-LOOK): how far its arms stand out or in, its lock pins, the stasis
 * field's strength and where the held rock sits between the arms, from the cradle read model
 * (src/application/cradle-views.ts selectCradle) and the ship's motion. Render-only and pure: no Phaser, no state
 * written. The flight scene moves the arm and pin parts of the hull's ship life by these whole pixels
 * (src/render/ship-life.ts setLifeRig), draws the rock as its own sprite under the hull, and draws the field between
 * them (src/render/stasis-field.ts).
 *
 * The arms are two open arcs (owner, 2026-12-10: "the large mandibles that were really just like status fields
 * holders"): at rest they stand open round an empty ring wider than any rock, and what holds a rock is the field from
 * their emitter nodes, not the steel.
 * - Empty, nothing near: the arms stand at rest (the atlas sprite, the rest pose), the field off.
 * - A rock that fits is selected and near (`jaws.open`): each arm spreads out along its rail by an eighth of the read
 *   model's width (the rock's width plus 2), so a boulder spreads them wider than a pebble: the honest "yes, this one
 *   fits".
 * - Held: the arms come in round the rock until the grip-line emitters stand the field's gap off its rim (as far as
 *   the tips allow), the lock pins (those emitters) run in two pixels, and the field comes up a step with each pixel.
 * - Carried: braking settles the rock forward in the field (two pixels for a big one, one for a small one); turning it
 *   lags a pixel to the outside of the turn.
 * - Docked with a rock (the hand-over): the pins draw back, the arms stand two pixels wider than rest, the field fades
 *   step by step and the rock is pushed slowly forward out of the ring toward the dock.
 * - Let go or delivered: the rock leaves (`let`): the scene sends it on its way and the arms return to rest.
 *
 * Under Reduce motion the arms, pins and field still show the information (open, held, locked) but jump to it, and the
 * rock does not settle or lag.
 */

export const CRADLE_RIG = {
  /** The grip point: the held rock's centre, pivot-relative, the middle of the ring (art/recipes/hulls/worldbreaker.json). */
  rockAt: [0, -81] as const,
  /** How far the grip-line emitters' faces stand from the centre line at rest (the pin heads' faces with their outline). */
  emitterReach: 48,
  /** The least field (px) between a lock pin's face and the held rock's rim. */
  fieldGap: 4,
  /** The most the arms come in from rest (the tips stand 36 px apart at rest; this leaves 12). */
  closeMax: 12,
  /** Toward a rock that fits, each arm spreads out by the read model's width over this. */
  openDivisor: 8,
  /** Arm travel (sprite px per second). */
  jawPxPerS: 64,
  /** The lock pins' travel and the time it takes once the arms are in. */
  pinTravel: 2,
  pinMs: 280,
  /** The field's full strength: 1 while the arms come in, one step more with each pixel of the lock. */
  fieldFull: 3,
  /** Settle on braking, lag in a turn (px), the turn rate that counts as turning (rad/s), and how fast the rock moves (px/s). */
  settleBigPx: 2,
  settleSmallPx: 1,
  bigRadius: 20,
  lagPx: 1,
  turningRadPerS: 0.35,
  rockPxPerS: 10,
  /** The hand-over: how far the arms stand out past rest, how far the rock is pushed out, and over how long. */
  handOpenPx: 2,
  handPushPx: 6,
  handMs: 1600,
  /** A rock let go or delivered drifts on ahead at this speed (world px per second) for this long, then is gone. */
  driftPxPerS: 18,
  driftMs: 2600,
} as const;

/** A held rock's drawn rim (px from its centre) for its collision radius: the rock sprites are 22, 38 and 62 px wide for 9, 16 and 27. */
export function rockRim(radius: number): number {
  return Math.ceil(radius * 1.15);
}

/** Where the arms stand round a held rock of this radius (negative: in from rest). */
export function holdJaw(radius: number): number {
  const R = CRADLE_RIG;
  return -Math.min(R.closeMax, Math.max(0, R.emitterReach - R.pinTravel - R.fieldGap - rockRim(radius))) + 0;
}

/** How far the arms spread toward a selected rock that fits, from the read model's jaw width. */
export function openJaw(width: number): number {
  return Math.ceil(Math.max(0, width) / CRADLE_RIG.openDivisor);
}

/** What the rig reads each frame. */
export interface CradleRigInput {
  /** The held rock (selectCradle().held): its radius; null when the arms are empty. */
  readonly held: { readonly radius: number } | null;
  /** selectCradle().jaws. */
  readonly jaws: { readonly open: boolean; readonly width: number };
  readonly docked: boolean;
  /** 0..1, how hard the ship is braking. */
  readonly braking: number;
  /** The ship's turn rate now (rad/s, + clockwise on screen). */
  readonly turnRate: number;
  /** The rock left the arms this frame (RockReleased, RockDelivered). */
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
  /** How far each arm stands out from rest (the left arm moves -jaw, the right +jaw; negative: in toward the rock). */
  readonly jaw: number;
  /** How far the lock pins stand in from their arm (toward the rock). */
  readonly pin: number;
  /** The stasis field's strength, 0 (off) to CRADLE_RIG.fieldFull (src/render/stasis-field.ts). */
  readonly field: number;
  /** The held rock's offset from the grip point (pivot-relative, y toward the stern), or null when none is held. */
  readonly rock: { readonly x: number; readonly y: number } | null;
  /** The rock left the arms this frame: the scene sets it drifting from where it sat. */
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
  // Where the arms want to stand. They never reach into a rock: held, the lock pins stop the field's gap off its rim.
  let jawTarget = 0;
  if (held !== null) jawTarget = handOver ? R.handOpenPx : holdJaw(held.radius);
  else if (input.jaws.open) jawTarget = openJaw(input.jaws.width);
  s.jaw = input.reducedMotion ? jawTarget : toward(s.jaw, jawTarget, (R.jawPxPerS * dt) / 1000);
  const shut = held !== null && !handOver && Math.abs(s.jaw - jawTarget) < 0.5;
  s.shutMs = shut ? s.shutMs + dt : 0;
  const pinTarget = shut ? Math.min(R.pinTravel, Math.floor((s.shutMs * R.pinTravel) / R.pinMs)) : 0;
  s.pin = input.reducedMotion ? (shut ? R.pinTravel : 0) : toward(s.pin, pinTarget, (R.pinTravel * dt) / R.pinMs);
  // The rock in the field: pushed out at a dock, settled by braking, lagging in a turn.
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
  const pin = Math.round(s.pin) + 0;
  // The field: off when empty; handing over, it fades a step at a time; else one step, and one more per pixel of the lock.
  let field = 0;
  if (held !== null) field = handOver ? Math.max(0, R.fieldFull - Math.floor((R.fieldFull * s.handMs) / R.handMs)) : Math.min(R.fieldFull, 1 + pin);
  return {
    jaw: Math.round(s.jaw) + 0,
    pin,
    field,
    // + 0: never a negative zero.
    rock: held === null ? null : { x: Math.round(s.rockX) + 0, y: Math.round(s.rockY) + 0 },
    let: input.let,
  };
}

/** The ship-life moves for a pose: each arm part and its lock pin (part ids of art/recipes/ship-life/worldbreaker.json). */
export function cradleRigMoves(pose: Pick<CradleRigPose, 'jaw' | 'pin'>): readonly { readonly part: string; readonly dx: number }[] {
  return [
    { part: 'clawL', dx: -pose.jaw + 0 },
    { part: 'clawR', dx: pose.jaw + 0 },
    { part: 'pinL', dx: -pose.jaw + pose.pin + 0 },
    { part: 'pinR', dx: pose.jaw - pose.pin + 0 },
  ];
}
