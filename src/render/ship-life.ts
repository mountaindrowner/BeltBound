/**
 * Ship life (M7-SHIP-LIFE, v2 M7-SHIP-LIFE-V2): pure, render-only rules for a hull drawn as its own moving parts.
 * Owner, 2026-12-09: "Like Kestrel, when it slows, it pushes back. If it speeds up, it pushes forward. Having each part
 * of the ship kind of adjusting a little bit." Owner, 2026-12-10: "think about the feasible reasons why we would need
 * movement ... turning or accelerating, decelerating, changing shifts or like shifting to sides or propelling itself
 * ... Make it interesting." The vocabulary: docs/design/ship-life/motion-vocabulary.md.
 *
 * The compiler (tools/art/lib/ship-life.ts) cuts a hull into part layers from its tracked manifest
 * (art/recipes/ship-life/<hull>.json); each part has a hinge and a response profile. Here what the scene already knows
 * about the ship becomes four kinds of move:
 * - continuous responses (surge, brake, turn, thrust vectoring, strafe roll, heat, cargo, the Arcshell refilling, low
 *   hull, and from M7-SHIP-LIFE-03 a target lock and a boarding link): smoothed signals that each part follows on a damped spring stepped at a fixed 60 Hz from the render clock;
 * - mode shifts (warp, dock, mining, scan, combat, cruise, park): one held pose at a time, entered on an eased curve
 *   with a settle past the mark, parts arriving in turn by their lag, computed from the render clock alone;
 * - one-shot reflexes (recoil, missile launch, hit, near miss, rock shudder, spell cast, dodge snap, boost and strafe
 *   kicks, the Arcshell breaking): spring impulses;
 * - thruster puffs from vents on the parts (side thrusters, retro, venting), a small fixed pool.
 * Every shown move is a whole pixel: offsets, a row shear for a lean, a column shear for a sweep, a split for a flare.
 * Nothing rotates or resamples; nothing here touches game state.
 *
 * Reduce motion: the sway of thrust, turns and the idle breath is off; modes still change the pose (eased, no settle,
 * no pulse) and the held information (heat, cargo, Arcshell, damage) still shows; reflexes shrink to one pixel for a
 * few frames; the puffs stay (they are information).
 * Cost: the state is preallocated per ship (typed arrays); a step allocates nothing. The layer
 * (src/render/ship-fx-layer.ts) composes a pose into a texture only when a shown pixel changes, and caches it.
 */
import { LIFE_MODES, type LifeMove, type RegistryDamage, type RegistryLife, type RegistryLifePart, type RegistryLifeVent, type RegistryPose } from './asset-registry.ts';
import { decodeDamage, hash3 } from './ship-fx.ts';

/** Tuning (render-only). Times in real milliseconds. */
export const LIFE = {
  /** The fixed step the springs advance by, and the most steps one frame may take (a long stall snaps through). */
  stepMs: 1000 / 60,
  maxSteps: 8,
  /** Signals ease toward their input this fast (a time constant): a held stick reads at once, a jitter does not. */
  signalMs: 70,
  /** Measured acceleration and turn rate are smoothed over this long (they come in ticks, not frames). */
  measureMs: 120,
  /** Quiet (no thrust, brake or turn) this long before the idle breath starts, and it fades in over `idleRiseMs`. */
  idleAfterMs: 1400,
  idleRiseMs: 900,
  /** Quiet and still this long before the ship parks (settles on its mounts and breathes slowly). */
  parkAfterMs: 6000,
  /** Steps of signal history kept for the parts' lag (64 steps: about a second). */
  history: 64,
  /** Kicks (boost, shot, hit) are spring impulses that peak near the profile's pixels. */
  kickGain: 1.8,
  /** Badly damaged: the hanging part jerks every gap plus up to spread. */
  wobbleGapMs: 1300,
  wobbleSpreadMs: 1400,
  /** Modes: a wish must hold this long before the ship shifts (warp and Fold shift at once). */
  modeDwellMs: 140,
  /** Cruise above this share of top speed, out again below `cruiseOut`. */
  cruiseIn: 0.75,
  cruiseOut: 0.55,
  /** Fold: tucked through the jump and held this long before unfolding. */
  foldHoldMs: 320,
  /** Heat: radiators start opening at this share of the bar and are fully open at `heatFull`; they shimmer from `shimmerAt` (or locked out), flicking every `shimmerMs`. */
  heatFrom: 0.4,
  heatFull: 0.75,
  shimmerAt: 0.85,
  shimmerMs: 90,
  /** Cargo and the Arcshell vanes follow slowly; the vanes slam shut when the shell breaks. */
  cargoMs: 260,
  wardMs: 180,
  /** A STRAFE kick: held this long, then eased off over `strafeFallMs`. */
  strafeHoldMs: 160,
  strafeFallMs: 260,
  /** M7-ROSTER-02: a near miss on a part's side: held this long, then eased off over `flinchFallMs` (a flick, not a jolt). */
  flinchHoldMs: 180,
  flinchFallMs: 320,
  /** A spell cast: rise, hold (two pulses), settle. */
  castRiseMs: 120,
  castHoldMs: 480,
  castFallMs: 320,
  castPulseMs: 120,
  /**
   * M7-ROSTER-02-BELL: a Quor bell struck nearby is answered once by the parts that carry a `bell` move: a shiver in
   * exact steps, on and off every `bellStepMs` for `bellSteps` steps, drawn directly (no spring: a tuning fork answering).
   */
  bellStepMs: 70,
  bellSteps: 6,
  /** M7-ROSTER-02-VOW: a threat this far off the nose (radians) is pointed at with the full move. */
  aimFull: Math.PI / 4,
  /** A rock shudder (and the Arcshell breaking): impulses per 60 Hz step, alternating and shrinking. */
  shudder: [1.5, 0, 0, 0, -1.1, 0, 0, 0, 0.6] as readonly number[],
  /** Reduce motion: a reflex shows as one pixel for this many steps. */
  tinySteps: 5,
} as const;

/** Thruster puffs (v2): frames of 50 ms; a size-n puff lives n + 1 frames. */
export const PUFF = {
  frameMs: 50,
  cap: 16,
  /** A turn starts when its signal passes this; a brake when it passes `brakeAt`; hard braking at speed puffs every `retroEveryMs`, at most `retroMax` times. */
  turnAt: 0.35,
  brakeAt: 0.3,
  hardBrakeAt: 0.8,
  hardSpeed: 0.3,
  retroEveryMs: 200,
  retroMax: 3,
  /** A sideways slide (not a STRAFE kick) puffs past this share of full acceleration. */
  slideAt: 0.6,
  /** The same kind of puff waits this long before firing again. */
  gapMs: 180,
} as const;

/** Signal channels kept in the history ring. */
const SIG = { surge: 0, brake: 1, turn: 2, strafe: 3, damage: 4, idle: 5, boost: 6, recoil: 7, hitX: 8, hitY: 9, wobble: 10, heat: 11, cargo: 12, ward: 13, cast: 14, launch: 15, dodge: 16, bumpX: 17, bumpY: 18, slam: 19, strafeKick: 20, lock: 21, board: 22, bell: 23, flinch: 24, aim: 25 } as const;
const NSIG = 26;
/** Components of a part's pose: dx, dy, lean, sweep, flare. */
const NC = 5;
/** Modes, by index in LIFE_MODES. */
const NM = LIFE_MODES.length;
const MODE = Object.fromEntries(LIFE_MODES.map((m, i) => [m, i])) as Readonly<Record<(typeof LIFE_MODES)[number], number>>;
export const LIFE_MODE_INDEX = MODE;

/**
 * The v2 cues: what the scene already knows (state, the sim view and this frame's events). All optional: a ship the
 * scene knows less about (a hostile, traffic) simply never shifts into the modes it cannot tell.
 */
export interface LifeCues {
  /** Speed as a share of top speed (for cruise and the retro puffs). */
  readonly speedShare?: number;
  /** This frame: a STRAFE kick to that side (+1 right), and the side thrusters ready again. */
  readonly strafeKick?: number;
  readonly strafeReady?: boolean;
  /** The heat bar (0..1), whether the guns are locked out, and the lockout ending this frame. */
  readonly heat?: number;
  readonly heatLocked?: boolean;
  readonly heatRecovered?: boolean;
  /** The hold's fill (0..1). */
  readonly cargo?: number;
  /** The Arcshell refilling now; and breaking this frame. */
  readonly wardCharging?: boolean;
  readonly wardBroke?: boolean;
  /** Mode wishes: the mining beam on, a scan running, weapons hot, a lane jump under way. */
  readonly mining?: boolean;
  readonly scanning?: boolean;
  readonly combat?: boolean;
  readonly warp?: boolean;
  /** This frame: a Fold jump, a spell cast, a missile launched, a dodged volley (+1: slipped right). */
  readonly fold?: boolean;
  readonly cast?: boolean;
  readonly launch?: boolean;
  readonly dodge?: number;
  /**
   * M7-SHIP-LIFE-03: a hostile is locked as the target (the selected target is a hostile), and a boarding link is
   * running from this ship. Held information, like the Arcshell refilling: shown under Reduce motion too.
   */
  readonly locked?: boolean;
  readonly boarding?: boolean;
  /** M7-ROSTER-02-BELL, this frame: a Quor bell was struck near this ship (the domain's `BellStruck`). */
  readonly bell?: boolean;
  /**
   * M7-ROSTER-02-VOW: the world angle toward the threat (the hostile locked as the target, else the nearest one
   * attacking), atan2(dy, dx) as the scene measures it; null or absent: no threat. Held information, like the lock.
   */
  readonly aimAt?: number | null;
  /** This frame: a rock bump (world angle toward the rock, atan2 as `hitFrom`, and 0..1 how hard) and a near miss (world angle of the side it passed). */
  readonly bumpFrom?: number | null;
  readonly bumpPower?: number;
  readonly flinchFrom?: number | null;
}

/** What the scene knows about the ship this frame (everything it already reads for the engines, and the v2 cues). */
export interface LifeInput extends LifeCues {
  /** 0..1 forward thrust and whether the brake is held. */
  readonly throttle: number;
  readonly braking: boolean;
  /** World velocity (units/s) and the ship's heading (radians, 0 = north, clockwise), as smooth as the scene has it. */
  readonly vx: number;
  readonly vy: number;
  readonly heading: number;
  /** Docking target: 1 folded for the dock (the dock mode). */
  readonly dock: number;
  /** Damage stage by hull share (2 below 30%), and a disabled ship. */
  readonly stage: 0 | 1 | 2;
  readonly dead: boolean;
  /** This frame: a hull hit (world angle toward its source, atan2(dy, dx) as the scene measures it), one of its guns firing, a boost start. */
  readonly hitFrom: number | null;
  readonly shotAt: number | null;
  readonly boost: boolean;
  readonly dtMs: number;
  readonly seed: number;
  readonly reducedMotion: boolean;
}

/** One ship's life memory: all preallocated. */
export interface LifeState {
  readonly parts: readonly RegistryLifePart[];
  readonly feel: RegistryLife['feel'];
  /** Signal history: `history` steps of NSIG channels. */
  readonly hist: Float32Array;
  head: number;
  /** Spring position and velocity per part and component, and the pixel shown. */
  readonly x: Float32Array;
  readonly v: Float32Array;
  readonly shown: Int8Array;
  /**
   * Rigged moves (M7-SHIP-SCALE-CAPITAL): whole-pixel dx, dy per part set from outside (setLifeRig: the Worldbreaker's
   * jaws and lock pins, src/render/cradle-rig.ts), added after the spring's pixel and not held to the part's `max`.
   * Not sprung and not touched by restLife; all zero leaves the pose to the springs alone.
   */
  readonly rig: Int8Array;
  /** Steps until each part may redraw its pixel (drawn on ones, twos or fours). */
  readonly holdLeft: Int8Array;
  readonly lagSteps: Int16Array;
  /** Each part's mode poses and pulses (part, mode, component), pulse periods (part, mode), and mode weights now and at the shift. */
  readonly modePose: Float32Array;
  readonly modePulse: Float32Array;
  readonly modePeriod: Float32Array;
  /** M7-ROSTER-02-BELL: each pulse's phase (0..1) and its step duty (0: the top of a sine). */
  readonly modePhase: Float32Array;
  readonly modeDuty: Float32Array;
  readonly modeW: Float32Array;
  readonly modeFrom: Float32Array;
  /** Reduce motion: a reflex's pixel per part and component, and steps it has left. */
  readonly tiny: Int8Array;
  readonly tinyLeft: Int8Array;
  /** Vents (for the puffs) with their part's index; the puff pool (vent, age in ms (<0 free), size). */
  readonly vents: readonly RegistryLifeVent[];
  readonly ventPart: Int16Array;
  readonly puffVent: Int16Array;
  readonly puffAge: Float32Array;
  readonly puffSize: Int8Array;
  puffNext: number;
  /** The ship's pivot row (sprite pixels): vents ahead of it are its nose. */
  readonly pivotY: number;
  /** M7-ROSTER-02: the ship's pivot column (sprite pixels): a part whose hinge is left of it is on the port side. */
  readonly pivotX: number;
  /** Bumped whenever a shown pixel changes. */
  version: number;
  acc: number;
  clockMs: number;
  /** Smoothed signals and what they were measured from; whether the radiators shimmer (near the lockout). */
  shimmer: boolean;
  surge: number;
  brake: number;
  turn: number;
  strafe: number;
  heat: number;
  cargo: number;
  ward: number;
  lock: number;
  board: number;
  aim: number;
  accLong: number;
  accLat: number;
  rate: number;
  prevHeading: number | null;
  prevVx: number;
  prevVy: number;
  quietMs: number;
  idle: number;
  wobbleClock: number;
  wobbles: number;
  /** Kicks and envelopes waiting for (or running on) the steps. */
  boostKick: number;
  shot: number;
  hitX: number;
  hitY: number;
  launchKick: number;
  dodgeKick: number;
  strafeSide: number;
  strafeAge: number;
  /** M7-ROSTER-02: the side a near miss passed (+1 starboard) and how long ago (ms; -1: none). */
  flinchSide: number;
  flinchAge: number;
  castAge: number;
  /** A struck bell's answer: real ms since it began (-1: none). */
  bellAge: number;
  bumpX: number;
  bumpY: number;
  bumpStep: number;
  slamKick: number;
  shudders: number;
  /** Modes: the one shifted to (-1: none), the wish and how long it has held, the shift's start and length, whether it settles. */
  mode: number;
  wish: number;
  wishMs: number;
  modeStart: number;
  modeMs: number;
  modeSettle: boolean;
  foldHold: number;
  cruising: boolean;
  /** Puff triggers: the last turn and brake signals, the last puff of each kind, retro puffs this brake. */
  lastTurn: number;
  lastBrake: number;
  lastSlide: number;
  puffClock: Float32Array;
  retroLeft: number;
  retroMs: number;
}

/** Puff kinds, for their rate limits. */
const PK = { strafe: 0, turn: 1, brake: 2, retro: 3, slide: 4, vent: 5, ready: 6 } as const;

export function createLife(life: RegistryLife): LifeState {
  const n = life.parts.length;
  const lagSteps = new Int16Array(n);
  life.parts.forEach((p, i) => (lagSteps[i] = Math.min(LIFE.history - 1, Math.round(p.lagMs / LIFE.stepMs))));
  const modePose = new Float32Array(n * NM * NC);
  const modePulse = new Float32Array(n * NM * NC);
  const modePeriod = new Float32Array(n * NM);
  const modePhase = new Float32Array(n * NM);
  const modeDuty = new Float32Array(n * NM);
  life.parts.forEach((p, i) => {
    p.modes.forEach((pose, m) => {
      if (!pose) return;
      for (let k = 0; k < NC; k++) modePose[(i * NM + m) * NC + k] = pose.move[k]!;
      if (pose.pulse) {
        for (let k = 0; k < NC; k++) modePulse[(i * NM + m) * NC + k] = pose.pulse.move[k]!;
        modePeriod[i * NM + m] = pose.pulse.periodMs;
        modePhase[i * NM + m] = pose.pulse.phase ?? 0;
        modeDuty[i * NM + m] = pose.pulse.duty ?? 0;
      }
    });
  });
  const vents = life.vents;
  const ventPart = new Int16Array(vents.length);
  vents.forEach((v, k) => (ventPart[k] = life.parts.findIndex((p) => p.id === v.part)));
  const core = life.parts.find((p) => p.id === 'core');
  return {
    parts: life.parts,
    feel: life.feel,
    hist: new Float32Array(LIFE.history * NSIG),
    head: 0,
    x: new Float32Array(n * NC),
    v: new Float32Array(n * NC),
    shown: new Int8Array(n * NC),
    rig: new Int8Array(n * 2),
    holdLeft: new Int8Array(n),
    lagSteps,
    modePose,
    modePulse,
    modePeriod,
    modePhase,
    modeDuty,
    modeW: new Float32Array(n * NM),
    modeFrom: new Float32Array(n * NM),
    tiny: new Int8Array(n * NC),
    tinyLeft: new Int8Array(n),
    vents,
    ventPart,
    puffVent: new Int16Array(PUFF.cap),
    puffAge: new Float32Array(PUFF.cap).fill(-1),
    puffSize: new Int8Array(PUFF.cap),
    puffNext: 0,
    pivotY: core ? core.pivot[1] : 0,
    pivotX: core ? core.pivot[0] : 0,
    version: 0,
    acc: 0,
    clockMs: 0,
    shimmer: false,
    surge: 0,
    brake: 0,
    turn: 0,
    strafe: 0,
    heat: 0,
    cargo: 0,
    ward: 0,
    lock: 0,
    board: 0,
    aim: 0,
    accLong: 0,
    accLat: 0,
    rate: 0,
    prevHeading: null,
    prevVx: 0,
    prevVy: 0,
    quietMs: 0,
    idle: 0,
    wobbleClock: 0,
    wobbles: 0,
    boostKick: 0,
    shot: 0,
    hitX: 0,
    hitY: 0,
    launchKick: 0,
    dodgeKick: 0,
    strafeSide: 0,
    strafeAge: -1,
    flinchSide: 0,
    flinchAge: -1,
    castAge: -1,
    bellAge: -1,
    bumpX: 0,
    bumpY: 0,
    bumpStep: -1,
    slamKick: 0,
    shudders: 0,
    mode: -1,
    wish: -1,
    wishMs: 0,
    modeStart: 0,
    modeMs: 0,
    modeSettle: true,
    foldHold: 0,
    cruising: false,
    lastTurn: 0,
    lastBrake: 0,
    lastSlide: 0,
    puffClock: new Float32Array(7).fill(-1e9),
    retroLeft: 0,
    retroMs: 0,
  };
}

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const ease = (v: number, target: number, dt: number, tau: number): number => v + (target - v) * (1 - Math.exp(-dt / tau));
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Back to the rest pose at once (off screen, a new ship, a jump): springs, modes, kicks and puffs all cleared. */
export function restLife(s: LifeState): void {
  let changed = false;
  for (let i = 0; i < s.shown.length; i++) if (s.shown[i] !== 0) changed = true;
  s.x.fill(0);
  s.v.fill(0);
  s.shown.fill(0);
  s.hist.fill(0);
  s.modeW.fill(0);
  s.modeFrom.fill(0);
  s.tiny.fill(0);
  s.tinyLeft.fill(0);
  s.puffAge.fill(-1);
  s.surge = s.brake = s.turn = s.strafe = s.heat = s.cargo = s.ward = s.lock = s.board = s.aim = s.accLong = s.accLat = s.rate = s.idle = 0;
  s.boostKick = s.shot = s.hitX = s.hitY = s.launchKick = s.dodgeKick = s.bumpX = s.bumpY = s.slamKick = 0;
  s.strafeAge = s.castAge = s.bellAge = s.bumpStep = s.flinchAge = -1;
  s.flinchSide = 0;
  s.mode = s.wish = -1;
  s.wishMs = s.foldHold = 0;
  s.cruising = false;
  s.shimmer = false;
  s.quietMs = 0;
  if (changed) s.version++;
}

/**
 * Start in a mode already reached (a ship arriving through a lane starts tucked and unfolds; one undocking starts
 * folded). The next step shifts out of it if the ship no longer wishes it.
 */
export function startMode(s: LifeState, mode: (typeof LIFE_MODES)[number]): void {
  const m = MODE[mode];
  s.mode = m;
  s.wish = m;
  s.wishMs = 0;
  s.modeFrom.fill(0);
  for (let i = 0; i < s.parts.length; i++) s.modeFrom[i * NM + m] = 1;
  s.modeStart = s.clockMs - 10_000;
  s.modeMs = s.feel.modeMs;
}

/** Which mode the ship wishes now (highest first), or -1. */
function wishOf(s: LifeState, input: LifeInput): number {
  if (input.dead) return -1;
  if (s.foldHold > 0 || input.warp) return MODE.warp;
  if (input.dock > 0.5) return MODE.dock;
  if (input.mining) return MODE.mining;
  if (input.scanning) return MODE.scan;
  if (input.combat) return MODE.combat;
  if (s.cruising) return MODE.cruise;
  if (s.quietMs > LIFE.parkAfterMs && (input.speedShare ?? 0) < 0.05) return MODE.park;
  return -1;
}

/** Shift to mode `m` now: every part's weights from where it is, over `ms`. */
function shift(s: LifeState, m: number, ms: number, settle: boolean): void {
  s.modeFrom.set(s.modeW);
  s.mode = m;
  s.modeStart = s.clockMs;
  s.modeMs = ms;
  s.modeSettle = settle;
}

/** Fire every vent that matches (a puff each, sized by the vent unless `size` is given). */
function puff(s: LifeState, kind: number, match: (v: RegistryLifeVent) => boolean, size = 0): void {
  if (s.clockMs - s.puffClock[kind]! < PUFF.gapMs) return;
  let fired = false;
  for (let k = 0; k < s.vents.length; k++) {
    const v = s.vents[k]!;
    if (!match(v)) continue;
    const slot = s.puffNext;
    s.puffNext = (slot + 1) % PUFF.cap;
    s.puffVent[slot] = k;
    s.puffAge[slot] = 0;
    s.puffSize[slot] = size > 0 ? size : v.size;
    fired = true;
  }
  if (fired) s.puffClock[kind] = s.clockMs;
}

/**
 * Advance one frame: read the signals and cues, then step every part's springs and the mode at the fixed rate.
 * Returns whether any shown pixel changed (the layer then composes a new texture, or finds it cached).
 */
export function stepLife(s: LifeState, input: LifeInput): boolean {
  const reduced = input.reducedMotion;
  const dt = Math.max(0, Math.min(250, input.dtMs));
  const before = s.version;
  // Measured motion in the ship's own frame: forward is (sin h, -cos h), right is (cos h, sin h).
  if (dt > 0) {
    const h = input.heading;
    const fx = Math.sin(h);
    const fy = -Math.cos(h);
    const dvx = input.vx - s.prevVx;
    const dvy = input.vy - s.prevVy;
    const along = ((dvx * fx + dvy * fy) * 1000) / dt;
    const across = ((dvx * -fy + dvy * fx) * 1000) / dt;
    s.accLong = ease(s.accLong, along, dt, LIFE.measureMs);
    s.accLat = ease(s.accLat, across, dt, LIFE.measureMs);
    const turned = s.prevHeading === null ? 0 : wrap(h - s.prevHeading);
    // A jump (a respawn, a lane exit, a Fold) is not a turn.
    s.rate = ease(s.rate, Math.abs(turned) > 1 ? 0 : (turned * 1000) / dt, dt, LIFE.measureMs);
  }
  s.prevHeading = input.heading;
  s.prevVx = input.vx;
  s.prevVy = input.vy;

  const dead = input.dead;
  const full = s.feel.accelFull;
  // Surge: the stick's thrust, or the measured push when the ship is flown by its velocity (hostiles, traffic).
  const pushed = clamp(s.accLong / full, -1, 1);
  const thrust = dead ? 0 : Math.max(clamp(input.throttle, 0, 1), pushed);
  const slowing = dead ? 0 : Math.max(input.braking ? 1 : 0, clamp(-pushed, 0, 1));
  const turnNow = dead ? 0 : clamp(s.rate / s.feel.turnFull, -1, 1);
  const slide = dead ? 0 : clamp(s.accLat / full, -1, 1);
  // Under Reduce motion the sway (thrust, brake, turn, slide, the idle breath) holds still.
  const sway = reduced ? 0 : 1;
  s.surge = ease(s.surge, thrust * sway, dt, LIFE.signalMs);
  s.brake = ease(s.brake, slowing * sway, dt, LIFE.signalMs);
  s.turn = ease(s.turn, turnNow * sway, dt, LIFE.signalMs);
  s.strafe = ease(s.strafe, slide * sway, dt, LIFE.signalMs);
  // Held information: the radiators by the heat bar, the hold's sag, the Arcshell vanes while it refills.
  const heatLevel = dead ? 0 : clamp(((input.heat ?? 0) - LIFE.heatFrom) / (LIFE.heatFull - LIFE.heatFrom), 0, 1);
  s.shimmer = !dead && !reduced && ((input.heat ?? 0) >= LIFE.shimmerAt || input.heatLocked === true);
  s.heat = reduced ? heatLevel : ease(s.heat, heatLevel, dt, LIFE.signalMs * 3);
  const cargo = clamp(input.cargo ?? 0, 0, 1);
  s.cargo = reduced ? cargo : ease(s.cargo, cargo, dt, LIFE.cargoMs);
  const ward = !dead && input.wardCharging ? 1 : 0;
  s.ward = reduced ? ward : ease(s.ward, ward, dt, LIFE.wardMs);
  // M7-SHIP-LIFE-03: a lock and a boarding link follow at the Arcshell vanes' pace.
  const lock = !dead && input.locked ? 1 : 0;
  s.lock = reduced ? lock : ease(s.lock, lock, dt, LIFE.wardMs);
  const board = !dead && input.boarding ? 1 : 0;
  s.board = reduced ? board : ease(s.board, board, dt, LIFE.wardMs);
  // M7-ROSTER-02-VOW: where the threat is, off the nose (+ right), at the same pace; held under Reduce motion too.
  const aimAt = dead || input.aimAt === undefined || input.aimAt === null ? null : input.aimAt;
  const aim = aimAt === null ? 0 : clamp(wrap(aimAt + Math.PI / 2 - input.heading) / LIFE.aimFull, -1, 1);
  s.aim = reduced ? aim : ease(s.aim, aim, dt, LIFE.wardMs);
  const busy = thrust > 0.08 || slowing > 0.08 || Math.abs(turnNow) > 0.08 || Math.abs(slide) > 0.15 || input.dock > 0.05 || input.mining === true || input.scanning === true || input.combat === true || input.locked === true || input.boarding === true;
  s.quietMs = busy || dead ? 0 : s.quietMs + dt;
  s.idle = reduced ? 0 : ease(s.idle, s.quietMs > LIFE.idleAfterMs ? 1 : 0, dt, s.quietMs > LIFE.idleAfterMs ? LIFE.idleRiseMs : LIFE.signalMs);
  const share = input.speedShare ?? 0;
  s.cruising = !dead && thrust > 0.05 && Math.abs(turnNow) < 0.3 && slowing < 0.1 && share > (s.cruising ? LIFE.cruiseOut : LIFE.cruiseIn);

  // Kicks, in the ship's frame (x right, y toward the stern). World angles come as the scene measures them,
  // atan2(dy, dx) (0 east, y down); a quarter turn makes that an angle from north, clockwise, whose way in the ship's
  // frame is (sin a, -cos a) once the heading is taken off. (v1 read them as from north: a hit jolted a quarter turn off.)
  if (!dead) {
    if (input.hitFrom !== null) {
      // Knocked away from the shot.
      const a = input.hitFrom + Math.PI / 2 - input.heading;
      s.hitX = -Math.sin(a);
      s.hitY = Math.cos(a);
    } else if (input.flinchFrom !== undefined && input.flinchFrom !== null) {
      // A near miss: half a jolt away from the side it passed.
      const a = input.flinchFrom + Math.PI / 2 - input.heading;
      s.hitX = -Math.sin(a) * 0.5;
      s.hitY = Math.cos(a) * 0.5;
      // M7-ROSTER-02: and the side it passed, for the parts that flinch on their own side (the shooter's side, x in the ship's frame).
      const side = Math.sin(a);
      if (Math.abs(side) > 0.2) {
        s.flinchSide = Math.sign(side);
        s.flinchAge = 0;
      }
    }
    if (input.shotAt !== null) s.shot = 1;
    if (input.boost) s.boostKick = 1;
    if (input.launch) s.launchKick = 1;
    if (input.dodge) s.dodgeKick = Math.sign(input.dodge);
    if (input.strafeKick) {
      s.strafeSide = Math.sign(input.strafeKick);
      s.strafeAge = 0;
    }
    if (input.cast) s.castAge = 0;
    if (input.bell) s.bellAge = 0;
    if (input.bumpFrom !== undefined && input.bumpFrom !== null) {
      const a = input.bumpFrom + Math.PI / 2 - input.heading;
      const power = clamp(input.bumpPower ?? 1, 0.3, 1);
      s.bumpX = -Math.sin(a) * power;
      s.bumpY = Math.cos(a) * power;
      s.bumpStep = 0;
    }
    if (input.wardBroke) {
      // The shell breaks: a shudder from a side of its own, and the open vanes slam shut past closed.
      const a = (hash3(s.shudders++, input.seed, 23) % 628) / 100;
      s.bumpX = Math.sin(a);
      s.bumpY = Math.cos(a);
      s.bumpStep = 0;
      s.slamKick = s.ward;
      s.ward = 0;
    }
    if (input.fold) {
      // Through the jump already tucked; unfold after a moment.
      s.foldHold = LIFE.foldHoldMs;
      shift(s, MODE.warp, 1, false);
      s.modeW.fill(0);
      for (let i = 0; i < s.parts.length; i++) s.modeW[i * NM + MODE.warp] = 1;
      s.modeFrom.set(s.modeW);
    }
  }
  // Badly damaged: the hanging part jerks now and then.
  let wobble = 0;
  if (input.stage === 2 && !dead && !reduced) {
    s.wobbleClock += dt;
    if (s.wobbleClock >= LIFE.wobbleGapMs + (hash3(s.wobbles, input.seed, 11) % LIFE.wobbleSpreadMs)) {
      s.wobbleClock = 0;
      s.wobbles++;
      wobble = 1;
    }
  } else s.wobbleClock = 0;

  // Modes: a wish that holds shifts the ship (warp and docking at once).
  if (s.foldHold > 0) s.foldHold = Math.max(0, s.foldHold - dt);
  const wish = wishOf(s, input);
  if (wish !== s.wish) {
    s.wish = wish;
    s.wishMs = 0;
  } else s.wishMs += dt;
  if (wish !== s.mode && (s.wishMs >= LIFE.modeDwellMs || wish === MODE.warp || wish === MODE.dock)) {
    // Tucking for a jump is quick; everything else takes the maker's time.
    shift(s, wish, wish === MODE.warp ? s.feel.modeMs * 0.5 : s.feel.modeMs, !reduced);
  }

  // Puffs (information: kept under Reduce motion). A STRAFE or dodge blows from the side away from the slide.
  if (!dead) {
    const side = input.strafeKick ? Math.sign(input.strafeKick) : input.dodge ? Math.sign(input.dodge) : 0;
    if (side !== 0) puff(s, PK.strafe, (v) => v.dir === (side > 0 ? 'left' : 'right'));
    // A turn starting: the nose's vents blow out of the turn, the tail's into it.
    const turnSign = Math.abs(turnNow) > PUFF.turnAt && Math.abs(s.lastTurn) <= PUFF.turnAt ? Math.sign(turnNow) : 0;
    if (turnSign !== 0) puff(s, PK.turn, (v) => (v.y < s.pivotY ? v.dir === (turnSign > 0 ? 'left' : 'right') : v.dir === (turnSign > 0 ? 'right' : 'left')));
    // A slide that is not a kick.
    if (side === 0 && Math.abs(slide) > PUFF.slideAt && Math.abs(s.lastSlide) <= PUFF.slideAt) puff(s, PK.slide, (v) => v.dir === (slide > 0 ? 'left' : 'right'), 1);
    // Braking: the forward vents at the start, and again while braking hard at speed.
    const braking = input.braking ? 1 : clamp(-pushed, 0, 1);
    if (braking > PUFF.brakeAt && s.lastBrake <= PUFF.brakeAt) {
      puff(s, PK.brake, (v) => v.dir === 'fore');
      s.retroLeft = PUFF.retroMax;
      s.retroMs = 0;
    }
    if (braking >= PUFF.hardBrakeAt && share > PUFF.hardSpeed && s.retroLeft > 0) {
      s.retroMs += dt;
      if (s.retroMs >= PUFF.retroEveryMs) {
        s.retroMs = 0;
        s.retroLeft--;
        puff(s, PK.retro, (v) => v.dir === 'fore');
      }
    }
    if (braking <= PUFF.brakeAt) s.retroLeft = 0;
    s.lastBrake = braking;
    if (input.heatRecovered) puff(s, PK.vent, () => true, 1);
    if (input.strafeReady) puff(s, PK.ready, (v) => v.dir === 'left' || v.dir === 'right', 1);
  }
  s.lastTurn = turnNow;
  s.lastSlide = slide;

  s.acc += dt;
  let steps = 0;
  while (s.acc >= LIFE.stepMs && steps < LIFE.maxSteps) {
    s.acc -= LIFE.stepMs;
    steps++;
    s.clockMs += LIFE.stepMs;
    const row = s.head * NSIG;
    const hist = s.hist;
    hist[row + SIG.surge] = s.surge;
    hist[row + SIG.brake] = s.brake;
    hist[row + SIG.turn] = s.turn;
    hist[row + SIG.damage] = input.stage === 2 && !dead ? 1 : 0;
    hist[row + SIG.idle] = s.idle;
    hist[row + SIG.heat] = s.heat;
    hist[row + SIG.cargo] = s.cargo;
    hist[row + SIG.ward] = s.ward;
    hist[row + SIG.lock] = s.lock;
    hist[row + SIG.board] = s.board;
    hist[row + SIG.aim] = s.aim;
    // The STRAFE kick: held, then eased off; the slide adds to it.
    let kickEnv = 0;
    if (s.strafeAge >= 0) {
      const t = s.strafeAge;
      kickEnv = t < LIFE.strafeHoldMs ? 1 : Math.max(0, 1 - (t - LIFE.strafeHoldMs) / LIFE.strafeFallMs);
      hist[row + SIG.strafeKick] = t === 0 ? s.strafeSide : 0;
      s.strafeAge = kickEnv > 0 ? t + LIFE.stepMs : -1;
    } else hist[row + SIG.strafeKick] = 0;
    hist[row + SIG.strafe] = clamp(s.strafe + (reduced ? 0 : kickEnv * s.strafeSide), -1, 1);
    // M7-ROSTER-02: a near miss's flick, held then eased off; its sign is the side it passed. Under Reduce motion only its
    // first step is kept, as a reflex (one pixel for a moment, see stepParts).
    if (s.flinchAge >= 0) {
      const t = s.flinchAge;
      const env = t < LIFE.flinchHoldMs ? 1 : Math.max(0, 1 - (t - LIFE.flinchHoldMs) / LIFE.flinchFallMs);
      hist[row + SIG.flinch] = reduced ? (t === 0 ? s.flinchSide : 0) : env * s.flinchSide;
      s.flinchAge = env > 0 && !reduced ? t + LIFE.stepMs : -1;
    } else hist[row + SIG.flinch] = 0;
    // The cast: rise, hold, settle (its two pulses are drawn directly, see stepParts).
    let cast = 0;
    if (s.castAge >= 0) {
      const t = s.castAge;
      const end = LIFE.castRiseMs + LIFE.castHoldMs + LIFE.castFallMs;
      cast = t < LIFE.castRiseMs ? t / LIFE.castRiseMs : t < LIFE.castRiseMs + LIFE.castHoldMs ? 1 : Math.max(0, 1 - (t - LIFE.castRiseMs - LIFE.castHoldMs) / LIFE.castFallMs);
      s.castAge = t + LIFE.stepMs < end ? t + LIFE.stepMs : -1;
    }
    // Under Reduce motion a cast is a reflex (one pixel for a moment), not a held rise.
    hist[row + SIG.cast] = reduced ? (s.castAge === LIFE.stepMs ? 1 : 0) : cast;
    // A struck bell's answer: on and off in exact steps (under Reduce motion one pixel for a moment, as a reflex).
    let bell = 0;
    if (s.bellAge >= 0) {
      const k = Math.floor(s.bellAge / LIFE.bellStepMs);
      if (k >= LIFE.bellSteps) s.bellAge = -1;
      else {
        bell = reduced ? (s.bellAge === 0 ? 1 : 0) : k % 2 === 0 ? 1 : 0;
        s.bellAge += LIFE.stepMs;
      }
    }
    hist[row + SIG.bell] = bell;
    // A part's recoil move is its answer to any of the ship's shots (the hull's own shove is src/render/muzzle-blast.ts).
    hist[row + SIG.boost] = s.boostKick;
    hist[row + SIG.recoil] = s.shot;
    hist[row + SIG.hitX] = s.hitX;
    hist[row + SIG.hitY] = s.hitY;
    hist[row + SIG.wobble] = wobble;
    hist[row + SIG.launch] = s.launchKick;
    hist[row + SIG.dodge] = s.dodgeKick;
    hist[row + SIG.slam] = s.slamKick;
    const amp = s.bumpStep >= 0 ? (LIFE.shudder[s.bumpStep] ?? 0) : 0;
    hist[row + SIG.bumpX] = s.bumpX * amp;
    hist[row + SIG.bumpY] = s.bumpY * amp;
    s.bumpStep = s.bumpStep >= 0 && s.bumpStep + 1 < LIFE.shudder.length ? s.bumpStep + 1 : -1;
    s.boostKick = s.shot = s.hitX = s.hitY = s.launchKick = s.dodgeKick = s.slamKick = 0;
    wobble = 0;
    stepParts(s, reduced);
    s.head = (s.head + 1) % LIFE.history;
    // The puffs age on the same clock.
    for (let k = 0; k < PUFF.cap; k++) {
      if (s.puffAge[k]! < 0) continue;
      const age = s.puffAge[k]! + LIFE.stepMs;
      s.puffAge[k] = age >= (s.puffSize[k]! + 1) * PUFF.frameMs ? -1 : age;
    }
  }
  if (steps === LIFE.maxSteps) s.acc = 0;
  return s.version !== before;
}

/** The value of a move component (k) scaled into a running target. */
function addMove(t: Float32Array, m: LifeMove | null | undefined, w: number): void {
  if (!m || w === 0) return;
  for (let k = 0; k < NC; k++) t[k] = t[k]! + m[k]! * w;
}

const target = new Float32Array(NC);
const kick = new Float32Array(NC);
const direct = new Float32Array(NC);
const fromPose = new Float32Array(NC);
const toPose = new Float32Array(NC);

/** A mode shift's curve: arrives at 65% of its time (ease out), and a settle bump past the mark between 50% and 100%. */
export function modeCurve(u: number): { readonly e: number; readonly bump: number } {
  const a = Math.min(1, u / 0.65);
  const e = 1 - (1 - a) * (1 - a) * (1 - a);
  const bump = u <= 0.5 || u >= 1 ? 0 : Math.sin((Math.PI * (u - 0.5)) / 0.5);
  return { e, bump };
}

function stepParts(s: LifeState, reduced: boolean): void {
  const { feel } = s;
  const omega = 2 * Math.PI * feel.hz;
  // Stiff springs take a few sub-steps, so a snappy maker's kick still reaches its pixel.
  const sub = Math.max(1, Math.ceil((omega * LIFE.stepMs) / 1000 / 0.15));
  const dt = LIFE.stepMs / 1000 / sub;
  const k2 = omega * omega;
  const c = 2 * feel.damping * omega;
  const shimmer = s.shimmer && Math.floor(s.clockMs / LIFE.shimmerMs) % 2 === 1;
  for (let i = 0; i < s.parts.length; i++) {
    const p = s.parts[i]!;
    if (p.id === 'core') continue;
    const lag = s.lagSteps[i]!;
    const row = ((s.head - lag + LIFE.history) % LIFE.history) * NSIG;
    const h = s.hist;
    target.fill(0);
    kick.fill(0);
    direct.fill(0);
    // Continuous responses.
    addMove(target, p.surge, h[row + SIG.surge]!);
    addMove(target, p.brake, h[row + SIG.brake]!);
    addMove(target, p.turn, h[row + SIG.turn]!);
    // Thrust vectoring: the turn, felt most while the engines burn.
    addMove(target, p.vector, h[row + SIG.turn]! * Math.min(1, 0.3 + h[row + SIG.surge]!));
    addMove(target, p.strafe, h[row + SIG.strafe]!);
    addMove(target, p.damage, h[row + SIG.damage]!);
    addMove(target, p.heat, h[row + SIG.heat]!);
    addMove(target, p.cargo, h[row + SIG.cargo]!);
    addMove(target, p.ward, h[row + SIG.ward]!);
    addMove(target, p.lock, h[row + SIG.lock]!);
    addMove(target, p.board, h[row + SIG.board]!);
    addMove(target, p.aim, h[row + SIG.aim]!);
    if (!reduced) addMove(target, p.cast, h[row + SIG.cast]!);
    // M7-ROSTER-02: a near miss on this part's side (its hinge left of the ship's pivot is port, -1).
    const flinch = p.flinch ? h[row + SIG.flinch]! : 0;
    const flinchHere = flinch !== 0 && Math.sign(flinch) === Math.sign(p.pivot[0] - s.pivotX) ? Math.abs(flinch) : 0;
    if (!reduced) addMove(target, p.flinch, flinchHere);
    if (p.idle) {
      const level = h[row + SIG.idle]!;
      if (level > 0.01) {
        // The top part of a slow wave: held a pixel out, then back (a breath, not a wobble).
        const phase = (s.clockMs - p.lagMs) / p.idle.periodMs + p.idle.phase;
        const wave = Math.sin(phase * Math.PI * 2) > 0.2 ? 1 : 0;
        addMove(target, p.idle.move, wave * level);
      }
    }
    // Reflexes.
    addMove(kick, p.boost, h[row + SIG.boost]!);
    addMove(kick, p.recoil, h[row + SIG.recoil]!);
    addMove(kick, p.damage, h[row + SIG.wobble]! * 0.8);
    addMove(kick, p.launch, h[row + SIG.launch]!);
    if (reduced) addMove(kick, p.cast, h[row + SIG.cast]!);
    if (reduced) addMove(kick, p.bell, h[row + SIG.bell]!);
    if (reduced) addMove(kick, p.flinch, flinchHere);
    addMove(kick, p.dodge, h[row + SIG.dodge]!);
    addMove(kick, p.strafe, h[row + SIG.strafeKick]! * 0.8);
    // The vanes slam shut past closed.
    addMove(kick, p.ward, -h[row + SIG.slam]! * 1.4);
    if (p.hit > 0) {
      kick[0] = kick[0]! + p.hit * h[row + SIG.hitX]!;
      kick[1] = kick[1]! + p.hit * h[row + SIG.hitY]!;
    }
    if (p.bump > 0) {
      kick[0] = kick[0]! + p.bump * h[row + SIG.bumpX]!;
      kick[1] = kick[1]! + p.bump * h[row + SIG.bumpY]!;
    }
    // Directly drawn (not sprung): the radiator shimmer near the lockout and the cast's two pulses.
    if (shimmer && p.heat && h[row + SIG.heat]! > 0.5) addMove(direct, p.heat, -1);
    if (!reduced && p.cast && h[row + SIG.cast]! >= 1 && Math.floor((s.clockMs - p.lagMs) / LIFE.castPulseMs) % 2 === 1) addMove(direct, p.cast, 1);
    if (!reduced && p.bell) addMove(direct, p.bell, h[row + SIG.bell]!);
    modeOffset(s, i, reduced, direct);

    let redraw = false;
    if (--s.holdLeft[i]! <= 0) {
      s.holdLeft[i] = feel.hold;
      redraw = true;
    }
    // Reduce motion: a reflex is one pixel for a few steps.
    if (reduced) {
      let any = false;
      for (let k = 0; k < NC; k++) if (Math.abs(kick[k]!) > 0.2) any = true;
      if (any) {
        for (let k = 0; k < NC; k++) s.tiny[i * NC + k] = Math.abs(kick[k]!) > 0.2 ? Math.sign(kick[k]!) : 0;
        s.tinyLeft[i] = LIFE.tinySteps;
      } else if (s.tinyLeft[i]! > 0) s.tinyLeft[i]!--;
    }
    for (let k = 0; k < NC; k++) {
      const j = i * NC + k;
      let x: number;
      if (reduced) {
        // Held, not sprung: the information, the mode, and a tiny reflex.
        x = target[k]!;
        s.v[j] = 0;
        s.x[j] = x;
        if (s.tinyLeft[i]! > 0) x += s.tiny[j]!;
      } else {
        x = s.x[j]!;
        let v = s.v[j]! + kick[k]! * omega * LIFE.kickGain;
        for (let n = 0; n < sub; n++) {
          v += (-k2 * (x - target[k]!) - c * v) * dt;
          x += v * dt;
        }
        s.x[j] = x;
        s.v[j] = v;
      }
      if (!redraw) continue;
      const total = x + direct[k]!;
      const shown = s.shown[j]!;
      if (Math.abs(total - shown) > 0.5 + feel.stick) {
        const lo = k === 4 ? 0 : -p.max;
        const hi = k === 4 ? Math.min(2, p.max) : p.max;
        const next = clamp(Math.round(total), lo, hi);
        if (next !== shown) {
          s.shown[j] = next;
          s.version++;
        }
      }
    }
  }
}

/** Part i's mode pose now (added to `out`): its weights eased from where it was, a settle past the mark, a pulse while in. */
function modeOffset(s: LifeState, i: number, reduced: boolean, out: Float32Array): void {
  const p = s.parts[i]!;
  const base = i * NM;
  const t = s.clockMs - s.modeStart - p.lagMs;
  const u = s.modeMs <= 1 ? 1 : clamp(t / s.modeMs, 0, 1);
  // No mode, and shifted out of the last one (or never in one): nothing held.
  if (s.mode < 0 && (u >= 1 || !anyWeight(s.modeFrom, base))) {
    for (let m = 0; m < NM; m++) s.modeW[base + m] = 0;
    return;
  }
  const { e, bump } = modeCurve(u);
  fromPose.fill(0);
  toPose.fill(0);
  for (let m = 0; m < NM; m++) {
    const from = s.modeFrom[base + m]!;
    const w = from * (1 - e) + (m === s.mode ? e : 0);
    s.modeW[base + m] = w;
    const at = (base + m) * NC;
    for (let k = 0; k < NC; k++) {
      const pose = s.modePose[at + k]!;
      if (pose === 0) continue;
      out[k] = out[k]! + pose * w;
      fromPose[k] = fromPose[k]! + pose * from;
      if (m === s.mode) toPose[k] = pose;
    }
    // The mode's pulse, while it is in.
    const period = s.modePeriod[base + m]!;
    if (!reduced && period > 0 && w > 0.5) {
      // M7-ROSTER-02-BELL: a phased step (on for `duty` of each period) when the pulse has a duty, else the top of a sine.
      const wave = (s.clockMs - p.lagMs) / period + s.modePhase[base + m]!;
      const duty = s.modeDuty[base + m]!;
      const on = (duty > 0 ? wave - Math.floor(wave) < duty : Math.sin(wave * Math.PI * 2) > 0.2) ? 1 : 0;
      if (on) for (let k = 0; k < NC; k++) out[k] = out[k]! + s.modePulse[at + k]! * w;
    }
  }
  // The settle: a little past the mark, the way the move went, then back.
  if (s.modeSettle && !reduced && bump > 0) {
    for (let k = 0; k < NC; k++) {
      const d = toPose[k]! - fromPose[k]!;
      if (Math.abs(d) >= 0.5) out[k] = out[k]! + Math.sign(d) * s.feel.settle * bump;
    }
  }
}

function anyWeight(w: Float32Array, base: number): boolean {
  for (let m = 0; m < NM; m++) if (w[base + m] !== 0) return true;
  return false;
}

/** The mode the ship has shifted to (null: none). */
export function lifeMode(s: LifeState): (typeof LIFE_MODES)[number] | null {
  return s.mode < 0 ? null : LIFE_MODES[s.mode]!;
}

/** Whether every part sits at rest (the plain sprite can be shown). */
export function atRest(s: LifeState): boolean {
  for (let i = 0; i < s.shown.length; i++) if (s.shown[i] !== 0) return false;
  for (let i = 0; i < s.rig.length; i++) if (s.rig[i] !== 0) return false;
  return true;
}

/** A short text key for the pose shown (for the texture cache); a rigged pose adds its moves. */
export function poseKey(s: LifeState): string {
  let out = '';
  for (let i = 0; i < s.shown.length; i++) out += String.fromCharCode(80 + s.shown[i]!);
  let rigged = false;
  for (let i = 0; i < s.rig.length; i++) if (s.rig[i] !== 0) rigged = true;
  if (rigged) {
    out += '|';
    for (let i = 0; i < s.rig.length; i++) out += String.fromCharCode(200 + s.rig[i]!);
  }
  return out;
}

/** The most a rigged move may carry a part (sprite pixels), either way. */
export const RIG_REACH = 40;

/**
 * Set part `id`'s rigged move (M7-SHIP-SCALE-CAPITAL; render-only, from src/render/cradle-rig.ts): whole pixels,
 * clamped to RIG_REACH. A pose change bumps the version so the scene composes it. False when the hull has no such part.
 */
export function setLifeRig(s: LifeState, id: string, dx: number, dy: number): boolean {
  const i = s.parts.findIndex((p) => p.id === id);
  if (i < 0) return false;
  const x = clamp(Math.round(dx), -RIG_REACH, RIG_REACH);
  const y = clamp(Math.round(dy), -RIG_REACH, RIG_REACH);
  if (s.rig[i * 2] !== x || s.rig[i * 2 + 1] !== y) {
    s.rig[i * 2] = x;
    s.rig[i * 2 + 1] = y;
    s.version++;
  }
  return true;
}

/** Where one pixel of a part lands in this pose (sprite pixels), as an offset; `rig` adds the part's rigged move. */
export function pixelShift(p: RegistryLifePart, shown: Int8Array | readonly number[], i: number, sx: number, sy: number, rig: Int8Array | readonly number[] | null = null): [number, number] {
  const b = i * NC;
  const dx = shown[b]!;
  const dy = shown[b + 1]!;
  const lean = shown[b + 2]!;
  const sweep = shown[b + 3]!;
  const flare = shown[b + 4]!;
  let ox = dx;
  let oy = dy;
  if (lean !== 0) ox += Math.round(lean * clamp((sy + 0.5 - p.pivot[1]) / p.reach[1], -1, 1));
  if (sweep !== 0) oy += Math.round(sweep * clamp(Math.abs(sx + 0.5 - p.pivot[0]) / p.reach[0], 0, 1));
  // A flare splits the part about its hinge; with `flareRows` only its mouth (the last rows) opens.
  if (flare !== 0 && (!p.flareRows || sy >= p.y + p.h - p.flareRows)) ox += sx + 0.5 < p.pivot[0] ? -flare : flare;
  const rx = rig === null ? 0 : rig[i * 2]!;
  const ry = rig === null ? 0 : rig[i * 2 + 1]!;
  return [clamp(ox, -p.max, p.max) + rx + 0, clamp(oy, -p.max, p.max) + ry + 0];
}

/** A part layer's pixels: RGBA colour and light data, frame-sized (p.w x p.h). */
export interface LifeLayer {
  readonly part: RegistryLifePart;
  readonly colour: Uint8Array;
  readonly light: Uint8Array;
}

/** A damage look painted onto the moving parts: sprite pixel (x, y) and its RGB (packed), unlit. */
export type LifePaint = Int32Array;

/**
 * Compose a pose into `colour` and `light` (RGBA, (w + 2 pad) x (h + 2 pad), the sprite at (pad, pad)): every layer
 * in draw order at its whole-pixel shift; a lean, sweep or flare that pulls two pixels of a part apart is filled with
 * their own colours (the part stretches, it never tears); a 'stretch' part is also drawn along its move. A leaning
 * part stretches across its joint, and single-pixel holes between parts are closed (fillJoints, fillPinholes,
 * M7-SHIP-LIFE-POLISH). Then the damage paint, moved with the part each
 * pixel belongs to (`owner`: sprite pixel to layer index, -1 for none; made and kept per layer list when not given).
 */
export function composeLife(layers: readonly LifeLayer[], size: readonly [number, number], pad: number, shown: Int8Array | readonly number[], colour: Uint8Array, light: Uint8Array, paint: LifePaint | null = null, owner: Int16Array | null = null, rig: Int8Array | readonly number[] | null = null): void {
  const W = size[0] + pad * 2;
  const H = size[1] + pad * 2;
  colour.fill(0);
  light.fill(0);
  const put = (layer: LifeLayer, li: number, tx: number, ty: number): void => {
    if (tx < 0 || ty < 0 || tx >= W || ty >= H) return;
    const o = (ty * W + tx) * 4;
    const s = li * 4;
    colour[o] = layer.colour[s]!;
    colour[o + 1] = layer.colour[s + 1]!;
    colour[o + 2] = layer.colour[s + 2]!;
    colour[o + 3] = 255;
    light[o] = layer.light[s]!;
    light[o + 1] = layer.light[s + 1]!;
    light[o + 2] = layer.light[s + 2]!;
    light[o + 3] = 255;
  };
  for (let n = 0; n < layers.length; n++) {
    const layer = layers[n]!;
    const p = layer.part;
    const b = n * NC;
    const moved = shown[b] !== 0 || shown[b + 1] !== 0 || shown[b + 2] !== 0 || shown[b + 3] !== 0 || shown[b + 4] !== 0 || (rig !== null && (rig[n * 2] !== 0 || rig[n * 2 + 1] !== 0));
    const opaque = (lx: number, ly: number): boolean => lx >= 0 && ly >= 0 && lx < p.w && ly < p.h && layer.colour[(ly * p.w + lx) * 4 + 3] !== 0;
    // A stretching part is drawn along its move first, so it reaches from where it sat.
    if (moved && p.gap === 'stretch') {
      const dx = shown[b]!;
      const dy = shown[b + 1]!;
      const steps = Math.max(Math.abs(dx), Math.abs(dy));
      for (let t = 0; t < steps; t++) {
        const ox = Math.round((dx * t) / steps);
        const oy = Math.round((dy * t) / steps);
        for (let ly = 0; ly < p.h; ly++) {
          for (let lx = 0; lx < p.w; lx++) {
            if (!opaque(lx, ly)) continue;
            const [sx, sy] = pixelShift(p, shown, n, p.x + lx, p.y + ly, rig);
            put(layer, ly * p.w + lx, p.x + lx + pad + sx - dx + ox, p.y + ly + pad + sy - dy + oy);
          }
        }
      }
    }
    for (let ly = 0; ly < p.h; ly++) {
      for (let lx = 0; lx < p.w; lx++) {
        if (!opaque(lx, ly)) continue;
        const x = p.x + lx;
        const y = p.y + ly;
        let ox = 0;
        let oy = 0;
        if (moved) [ox, oy] = pixelShift(p, shown, n, x, y, rig);
        const tx = x + pad + ox;
        const ty = y + pad + oy;
        put(layer, ly * p.w + lx, tx, ty);
        if (!moved) continue;
        // Fill what a shear or flare pulled open between this pixel and its left or upper neighbour: `gap` pixels
        // (M7-SHIP-LIFE-02: all of them; the first cut left the last one open, so a flared bell read as two lobes).
        if (opaque(lx - 1, ly)) {
          const [lox, loy] = pixelShift(p, shown, n, x - 1, y, rig);
          const gap = ox - lox;
          if (loy === oy && gap >= 1 && gap <= 4) for (let k = 1; k <= gap; k++) put(layer, k <= gap / 2 ? ly * p.w + lx - 1 : ly * p.w + lx, x - 1 + pad + lox + k, ty);
        }
        if (opaque(lx, ly - 1)) {
          const [uox, uoy] = pixelShift(p, shown, n, x, y - 1, rig);
          const gap = oy - uoy;
          if (uox === ox && gap >= 1 && gap <= 4) for (let k = 1; k <= gap; k++) put(layer, (ly - 1) * p.w + lx, tx, y - 1 + pad + uoy + k);
        }
      }
    }
  }
  const rest = owner ?? restOwners(layers, size);
  fillJoints(layers, size, pad, shown, colour, light, rest, rig);
  fillPinholes(layers, size, pad, shown, colour, light, rest, rig);
  if (!paint || !owner) return;
  for (let k = 0; k < paint.length; k += 3) {
    const x = paint[k]!;
    const y = paint[k + 1]!;
    if (x < 0 || y < 0 || x >= size[0] || y >= size[1]) continue;
    const n = owner[y * size[0] + x]!;
    if (n < 0) continue;
    const [ox, oy] = pixelShift(layers[n]!.part, shown, n, x, y, rig);
    const tx = x + pad + ox;
    const ty = y + pad + oy;
    if (tx < 0 || ty < 0 || tx >= W || ty >= H) continue;
    const o = (ty * W + tx) * 4;
    if (colour[o + 3] === 0) continue;
    const rgb = paint[k + 2]!;
    colour[o] = (rgb >> 16) & 255;
    colour[o + 1] = (rgb >> 8) & 255;
    colour[o + 2] = rgb & 255;
    // Unlit: the light shader must not shade scorch back into the hull's own ramp.
    light[o] = 128;
    light[o + 1] = 128;
    light[o + 2] = 0;
  }
}

/**
 * The damage look of `variant` (src/render/ship-fx.ts hullVariant: `s1`, `s2x` ...) as paint for composeLife: the
 * scorch up to that stage and, for an `x` variant, the lights out. Sprite pixels, RGB packed.
 */
export function lifePaint(damage: RegistryDamage, variant: string): LifePaint {
  const map = decodeDamage(damage);
  const stage = Number(variant[1]);
  const out: number[] = [];
  const hex = (c: string): number => parseInt(c.slice(1), 16);
  if (variant.endsWith('x')) for (const [x, y, c] of map.lights) out.push(x, y, hex(c));
  for (const [x, y, s, c] of map.scorch) if (s <= stage) out.push(x, y, hex(c));
  return Int32Array.from(out);
}

/** lifeOwners per layer list, for composeLife callers that pass no `owner` (made once per list). */
const REST_OWNERS = new WeakMap<readonly LifeLayer[], Int16Array>();
function restOwners(layers: readonly LifeLayer[], size: readonly [number, number]): Int16Array {
  let out = REST_OWNERS.get(layers);
  if (!out) {
    out = lifeOwners(layers, size);
    REST_OWNERS.set(layers, out);
  }
  return out;
}

/** The most open pixels a leaning part's joint is stretched across (fillJoints). */
const JOINT_GAP = 2;

/**
 * M7-SHIP-LIFE-POLISH: a part that leans (or sweeps) pulls its edge away from the part it is joined to; the row shear
 * opens a crack along the joint (the Wasp's mandibles, the Gnat's boom, a damaged engine hanging crooked). Where a
 * pixel of a leaning part touched another part at rest on the side the shear works along (left and right for a lean,
 * up and down for a sweep), and the pose leaves 1 to JOINT_GAP open pixels between it and drawn hull that way, the
 * part stretches across them in its own colour, as a shear inside a part already does. Plain slides (dx, dy) are not
 * touched, so designed seams (the Osprey's Tessel seams, the Reliquary's floating slabs) still open.
 */
function fillJoints(layers: readonly LifeLayer[], size: readonly [number, number], pad: number, shown: Int8Array | readonly number[], colour: Uint8Array, light: Uint8Array, rest: Int16Array, rig: Int8Array | readonly number[] | null): void {
  const W = size[0] + pad * 2;
  const H = size[1] + pad * 2;
  const drawn = (tx: number, ty: number): boolean => tx >= 0 && ty >= 0 && tx < W && ty < H && colour[(ty * W + tx) * 4 + 3] !== 0;
  const joined = (n: number, x: number, y: number): boolean => x >= 0 && y >= 0 && x < size[0] && y < size[1] && rest[y * size[0] + x]! >= 0 && rest[y * size[0] + x] !== n;
  for (let n = 0; n < layers.length; n++) {
    const b = n * NC;
    const lean = shown[b + 2] !== 0;
    const sweep = shown[b + 3] !== 0;
    if (!lean && !sweep) continue;
    const layer = layers[n]!;
    const p = layer.part;
    for (let ly = 0; ly < p.h; ly++) {
      for (let lx = 0; lx < p.w; lx++) {
        const s = ly * p.w + lx;
        if (layer.colour[s * 4 + 3] === 0) continue;
        const x = p.x + lx;
        const y = p.y + ly;
        if (rest[y * size[0] + x] !== n) continue;
        const [ox, oy] = pixelShift(p, shown, n, x, y, rig);
        const tx = x + pad + ox;
        const ty = y + pad + oy;
        for (let k = 0; k < 4; k++) {
          if (k < 2 ? !lean : !sweep) continue;
          const dx = k === 0 ? -1 : k === 1 ? 1 : 0;
          const dy = k === 2 ? -1 : k === 3 ? 1 : 0;
          if (!joined(n, x + dx, y + dy)) continue;
          let open = 0;
          while (open <= JOINT_GAP && !drawn(tx + dx * (open + 1), ty + dy * (open + 1))) open++;
          if (open === 0 || open > JOINT_GAP) continue;
          for (let j = 1; j <= open; j++) {
            const o = ((ty + dy * j) * W + tx + dx * j) * 4;
            colour[o] = layer.colour[s * 4]!;
            colour[o + 1] = layer.colour[s * 4 + 1]!;
            colour[o + 2] = layer.colour[s * 4 + 2]!;
            colour[o + 3] = 255;
            light[o] = layer.light[s * 4]!;
            light[o + 1] = layer.light[s * 4 + 1]!;
            light[o + 2] = layer.light[s * 4 + 2]!;
            light[o + 3] = 255;
          }
        }
      }
    }
  }
}

/** Pinholes found by fillPinholes before any is filled: pose pixel index and rest owner pixel, in pairs. */
const pinholes: number[] = [];

/**
 * M7-SHIP-LIFE-POLISH: close the single-pixel holes a pose leaves where parts lean or slide past each other. A hull
 * pixel (opaque at rest, `rest` = lifeOwners) that the pose left open is filled with its own rest colour and light when
 * all four of its neighbours are drawn, or three are (and were hull at rest, so a notch the art already has, moved along
 * with its parts, stays) and the open neighbour is not a seam pixel (hull at rest with hull drawn on two opposite
 * sides of it now): a pinhole, or a notch a shear bit into the outline. An opening that runs on between
 * pieces of hull (a seam, a slab parting, the Osprey's Tessel seams) is left as it is, so designed gaps stay. Nothing
 * moves at rest, so the rest pose is unchanged.
 */
function fillPinholes(layers: readonly LifeLayer[], size: readonly [number, number], pad: number, shown: Int8Array | readonly number[], colour: Uint8Array, light: Uint8Array, rest: Int16Array, rig: Int8Array | readonly number[] | null): void {
  let any = false;
  for (let i = 0; i < shown.length && !any; i++) any = shown[i] !== 0;
  for (let i = 0; rig !== null && i < rig.length && !any; i++) any = rig[i] !== 0;
  if (!any) return;
  const W = size[0] + pad * 2;
  const H = size[1] + pad * 2;
  const drawn = (tx: number, ty: number): boolean => tx >= 0 && ty >= 0 && tx < W && ty < H && colour[(ty * W + tx) * 4 + 3] !== 0;
  const wasHull = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < size[0] && y < size[1] && rest[y * size[0] + x]! >= 0;
  // An open pixel with hull drawn on two opposite sides is inside a seam: the opening runs on through it.
  const bracketed = (tx: number, ty: number): boolean => (drawn(tx - 1, ty) && drawn(tx + 1, ty)) || (drawn(tx, ty - 1) && drawn(tx, ty + 1));
  pinholes.length = 0;
  for (let y = 0; y < size[1]; y++) {
    for (let x = 0; x < size[0]; x++) {
      if (rest[y * size[0] + x]! < 0) continue;
      const tx = x + pad;
      const ty = y + pad;
      if (drawn(tx, ty)) continue;
      let on = 0;
      let was = 0;
      let runsOn = false;
      for (let k = 0; k < 4; k++) {
        const dx = k === 0 ? -1 : k === 1 ? 1 : 0;
        const dy = k === 2 ? -1 : k === 3 ? 1 : 0;
        if (wasHull(x + dx, y + dy)) was++;
        if (drawn(tx + dx, ty + dy)) on++;
        else if (wasHull(x + dx, y + dy) && bracketed(tx + dx, ty + dy)) runsOn = true;
      }
      // Shut in on all four sides it is a pinhole whatever it was; with one side open, a pixel beside a notch the hull
      // already had at rest (two open sides) is left: the notch has moved along, not opened.
      if (on === 4 || (on === 3 && was >= 3 && !runsOn)) pinholes.push(ty * W + tx, y * size[0] + x);
    }
  }
  for (let k = 0; k < pinholes.length; k += 2) {
    const o = pinholes[k]! * 4;
    const at = pinholes[k + 1]!;
    const n = rest[at]!;
    const p = layers[n]!.part;
    const s = (((at / size[0]) | 0) - p.y) * p.w + (at % size[0]) - p.x;
    const layer = layers[n]!;
    colour[o] = layer.colour[s * 4]!;
    colour[o + 1] = layer.colour[s * 4 + 1]!;
    colour[o + 2] = layer.colour[s * 4 + 2]!;
    colour[o + 3] = 255;
    light[o] = layer.light[s * 4]!;
    light[o + 1] = layer.light[s * 4 + 1]!;
    light[o + 2] = layer.light[s * 4 + 2]!;
    light[o + 3] = 255;
  }
}

/** Which layer owns each sprite pixel (-1: none), for the damage paint. */
export function lifeOwners(layers: readonly LifeLayer[], size: readonly [number, number]): Int16Array {
  const out = new Int16Array(size[0] * size[1]).fill(-1);
  layers.forEach((layer, n) => {
    const p = layer.part;
    for (let ly = 0; ly < p.h; ly++) for (let lx = 0; lx < p.w; lx++) if (layer.colour[(ly * p.w + lx) * 4 + 3] !== 0) out[(p.y + ly) * size[0] + p.x + lx] = n;
  });
  return out;
}

/**
 * Where a mount (a gun, a plume, a vent) at sprite pixel (x, y), owned by part `n`, lands in this pose: the same
 * whole-pixel shift as the part's own pixel there, so a gun stays seated on the part it is mounted on.
 */
export function lifePixelShift(s: LifeState, n: number, x: number, y: number): { dx: number; dy: number } {
  if (n < 0) return { dx: 0, dy: 0 };
  const [dx, dy] = pixelShift(s.parts[n]!, s.shown, n, x, y, s.rig);
  return { dx, dy };
}

/**
 * M7-SHIP-LIFE-POLISH: how far part `n`'s lean tilts what leaves it (a plume, a retro jet), in radians, turned the way
 * rotateAnchor and Phaser turn (clockwise in screen space). A lean shears the part's rows by `lean` pixels over its
 * reach, so the part's line slants by atan(lean / reach); a nozzle at its end (often a rider past the reach, carried
 * over whole) points along that line. 0 for no part, no lean, or a pose at rest.
 */
export function lifeTilt(s: LifeState, n: number): number {
  if (n < 0) return 0;
  const lean = s.shown[n * NC + 2]!;
  if (lean === 0) return 0;
  return -Math.atan(lean / s.parts[n]!.reach[1]);
}

/**
 * This pose as the moved rectangles other drawing reads (nozzles, brake ports, lamps, guns, the magic piece ride the
 * part they sit on: src/render/ship-anim.ts shiftAt), topmost part first. Pivot-relative, edges inclusive.
 */
export function lifeShifts(s: LifeState, pivot: readonly [number, number]): RegistryPose['shifts'] {
  const out: [number, number, number, number, number, number][] = [];
  for (let n = s.parts.length - 1; n >= 0; n--) {
    const p = s.parts[n]!;
    const dx = s.shown[n * NC]! + s.rig[n * 2]!;
    const dy = s.shown[n * NC + 1]! + s.rig[n * 2 + 1]!;
    if (p.id === 'core' || (dx === 0 && dy === 0)) continue;
    out.push([p.x - pivot[0], p.y - pivot[1], p.w - 1, p.h - 1, dx, dy]);
  }
  return out;
}

/** How far from a hull pixel a mount may sit and still be seated on it (an edge mount sits flush outside a face). */
export const MOUNT_REACH = 3;

/**
 * The sprite pixel a mount is seated on (M7-SHIP-LIFE-02), as an index into `owner` (lifeOwners), or -1 when no
 * opaque pixel is within MOUNT_REACH. `x`, `y` are the mount's pivot-relative anchor (pixel edges): the pixel just
 * below-right of it (as shiftAt reads an anchor) when that pixel is opaque, else the nearest opaque pixel, so a
 * gun seated flush against a hull face rides the part that face belongs to. Allocates nothing.
 */
export function mountPixel(owner: Int16Array, size: readonly [number, number], pivot: readonly [number, number], x: number, y: number): number {
  const ax = Math.floor(pivot[0] + x);
  const ay = Math.floor(pivot[1] + y);
  let best = -1;
  let bestD = Infinity;
  for (let j = ay - MOUNT_REACH; j <= ay + MOUNT_REACH; j++) {
    if (j < 0 || j >= size[1]) continue;
    for (let i = ax - MOUNT_REACH; i <= ax + MOUNT_REACH; i++) {
      if (i < 0 || i >= size[0] || owner[j * size[0] + i]! < 0) continue;
      const d = (i - ax) * (i - ax) + (j - ay) * (j - ay);
      if (d < bestD) {
        bestD = d;
        best = j * size[0] + i;
      }
    }
  }
  return bestD <= MOUNT_REACH * MOUNT_REACH ? best : -1;
}

/**
 * How far a mounted gun (or tool) moves in this pose: exactly as far as the pixel of the part it is seated on
 * (mountPixel), lean, sweep and flare included, so a gun on a moving pod or wing stays seated on it. A gun on the
 * core, or off the hull, does not move. Unlike lifeShifts (a part's box), this reads which part owns the pixel.
 */
export function lifeMountShift(s: LifeState, owner: Int16Array, size: readonly [number, number], pivot: readonly [number, number], x: number, y: number): { dx: number; dy: number } {
  const at = mountPixel(owner, size, pivot, x, y);
  if (at < 0) return { dx: 0, dy: 0 };
  const n = owner[at]!;
  const [dx, dy] = pixelShift(s.parts[n]!, s.shown, n, at % size[0], Math.floor(at / size[0]), s.rig);
  return { dx, dy };
}

/** The most each part can move (its max, plus a flare's split), over every channel, reflex and mode, for the ward extents. */
export function lifeReach(p: RegistryLifePart): { readonly x: number; readonly y: number } {
  const moves: (LifeMove | null | undefined)[] = [p.surge, p.brake, p.turn, p.strafe, p.damage, p.vector, p.heat, p.cargo, p.ward, p.lock, p.board, p.bell, p.flinch, p.aim, p.boost, p.recoil, p.launch, p.cast, p.dodge, p.idle?.move ?? null];
  for (const pose of p.modes) if (pose) moves.push(pose.move, pose.pulse?.move ?? null);
  let x = 0;
  let y = 0;
  for (const m of moves) {
    if (!m) continue;
    x += Math.abs(m[0]) + Math.abs(m[2]) + m[4];
    y += Math.abs(m[1]) + Math.abs(m[3]);
  }
  x += p.hit + p.bump;
  y += p.hit + p.bump;
  // Springs overshoot, but every pixel's move is clamped to max.
  return { x: Math.min(x, p.max), y: Math.min(y, p.max) };
}

/** A puff's cells by size and frame: [along the vent's way, across it, tone (0 light, 1 mid, 2 dark)], flattened. */
const PUFF_CELLS: readonly (readonly (readonly number[])[])[] = [
  [],
  [[1, 0, 0], [1, 0, 1]],
  [[1, 0, 0], [1, 0, 0, 2, 0, 1], [2, 0, 2]],
  [[1, 0, 0], [1, 0, 0, 2, 0, 1], [2, 0, 1, 3, -1, 2, 3, 1, 2], [3, 0, 2]],
];

/** The cells of a puff of `size` at `frame` (flattened triples), or an empty list once it is gone. */
export function puffCells(size: number, frame: number): readonly number[] {
  return PUFF_CELLS[clamp(size, 1, 3)]![frame] ?? [];
}

/** The way a vent blows, in ship space (x right, y toward the stern). */
export const VENT_DIR: Readonly<Record<RegistryLifeVent['dir'], readonly [number, number]>> = { left: [-1, 0], right: [1, 0], fore: [0, -1], aft: [0, 1] };

/**
 * Every live puff: its vent, where its vent pixel sits in this pose (sprite pixels) and its cells this frame. The
 * caller draws them (src/render/ship-fx-layer.ts). Allocates nothing.
 */
export function forEachPuff(s: LifeState, fn: (vent: RegistryLifeVent, x: number, y: number, cells: readonly number[]) => void): void {
  for (let k = 0; k < PUFF.cap; k++) {
    const age = s.puffAge[k]!;
    if (age < 0) continue;
    const vi = s.puffVent[k]!;
    const vent = s.vents[vi];
    if (!vent) continue;
    const cells = puffCells(s.puffSize[k]!, Math.floor(age / PUFF.frameMs));
    if (cells.length === 0) continue;
    const at = lifePixelShift(s, s.ventPart[vi]!, vent.x, vent.y);
    fn(vent, vent.x + at.dx, vent.y + at.dy, cells);
  }
}

/** How many puffs are live now. */
export function puffCount(s: LifeState): number {
  let n = 0;
  for (let k = 0; k < PUFF.cap; k++) if (s.puffAge[k]! >= 0) n++;
  return n;
}
