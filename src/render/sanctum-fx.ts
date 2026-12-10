/**
 * A sigil sanctum in flight (M7-SANCTUM-01; docs/design/magitech/sanctums/README.md, art/style/depth-and-shapes.md).
 * Presentation only: it reads a station's place and the render clock, never game state.
 *
 * - The body (rock and tower, `station.sanctum.ninth`, a recipe sprite) turns flat about once a minute, clockwise, in
 *   SANCTUM.steps whole steps; the sprite-light shader lights the turned sprite, so the light stays at the upper left.
 * - The gimbal ring is a real 3D ring tilted most of the way out of the screen: its far half is drawn before the body
 *   (darker), its near half after (lighter, with teal scale ticks and two bearings with violet emitter stones). It does
 *   not turn.
 * - The bubble (an Arcshell the size of a house) is a shell, projected with the ward ripples' slight perspective
 *   (src/render/ward-ripple.ts `perspective`): a lit rim at the upper left, a darker broken rim at the lower right, two
 *   seams on tilted great circles drifting slowly, the far seam broken and behind the rock; one prism glint (ours).
 * - The dock collar is a steel arch through the bottom of the bubble with two ochre lamps and a teal guide light.
 * - A few violet motes and loose stones orbit on tilted ellipses, a tone darker and behind the rock on the far side.
 * - Reduce motion: the body holds its upright pose, seams and orbits stop, the collar lamps stay lit.
 *
 * The ring, rim and collar are drawn once into their own layers; the seams, orbiters and lamps are redrawn only when
 * their step changes. Points go through preallocated arrays: nothing is allocated per frame.
 */
import { perspective } from './ward-ripple.ts';
import { MAGIC_VIOLET, PRISM } from './magic-palette.ts';

export const SANCTUM = {
  /** One turn of the rock (ms): the reference reads at a 61 s period (README instrument readout). */
  periodMs: 61_000,
  /** Whole steps a turn: the body jumps 1/64 of a turn (just under a second) at a time, which keeps windows steady. */
  steps: 64,
  /** The bubble's radius (the station's collision radius) and the gimbal ring's. */
  bubble: 88,
  ring: 78,
  /** The ring's attitude: its axis turned this far in the screen plane, tilted this far out of it (radians). */
  ringTurn: (-28 * Math.PI) / 180,
  ringTilt: (72 * Math.PI) / 180,
  /** The seams drift at this share of the rock's turn. */
  seamDrift: 0.18,
  /** The live layers (seams, orbiters, lamps) redraw at most this often (ms). */
  liveStepMs: 50,
  /** The collar lamps blink on this period (ms); lit throughout under Reduce motion. */
  lampMs: 1400,
} as const;

/**
 * A sanctum's size (M7-STATION-03): the bubble's and the ring's radii, how far out the orbiters ride (a share of their
 * own radii) and whether the old dock collar is drawn. The Ninth as a port is twice the first sanctum and has a ward
 * gate (its fixture sprite) where the collar was; left out, the first sanctum's.
 */
export interface SanctumGeom {
  readonly bubble: number;
  readonly ring: number;
  readonly orbit: number;
  readonly collar: boolean;
}
export const SANCTUM_GEOM: SanctumGeom = { bubble: SANCTUM.bubble, ring: SANCTUM.ring, orbit: 1, collar: true };

/** Seams: great circles of the bubble, [tilt, phase] (the Ninth's, from the concept sheet). */
export const SEAMS: readonly (readonly [number, number])[] = [[0.95, 0.4], [1.25, 2.3]];

/** Orbiters: radius, tilt, phase, speed (turns per rock turn) and kind (a violet mote, or a stone of the old house). */
export const ORBITERS: readonly { readonly r: number; readonly tilt: number; readonly phase: number; readonly speed: number; readonly stone: boolean }[] = [
  { r: 46, tilt: 1.1, phase: 0.3, speed: 1.4, stone: false },
  { r: 58, tilt: 0.7, phase: 2.0, speed: 1.1, stone: false },
  { r: 40, tilt: 1.3, phase: 4.1, speed: 1.7, stone: false },
  { r: 64, tilt: 0.9, phase: 5.2, speed: 0.8, stone: true },
  { r: 52, tilt: 1.2, phase: 1.2, speed: 0.6, stone: true },
];

/** Palette tones used here (art/style/palette.json). */
const STEEL = [0x26313e, 0x47596b, 0x70889a, 0xa7bbc4, 0xd7e0de] as const;
const TEAL = [0x12383e, 0x235f67, 0x398b89, 0x74c5b3, 0xc2f1da] as const;
const OCHRE = [0x483022, 0x81502e, 0xba7b38, 0xe2ad58, 0xffe1a0] as const;
const NAVY = [0x080d19, 0x152137, 0x253651, 0x435a73] as const;
const BELT = [0x2a2530, 0x463b44, 0x6a5650, 0x927862, 0xbfa583] as const;

/** The rock's turn (radians, clockwise on screen) at `nowMs`: whole steps of a turn, 0 (upright) under Reduce motion. */
export function spinAngle(nowMs: number, still: boolean): number {
  if (still || !Number.isFinite(nowMs)) return 0;
  const step = Math.floor((((nowMs % SANCTUM.periodMs) + SANCTUM.periodMs) % SANCTUM.periodMs) / (SANCTUM.periodMs / SANCTUM.steps));
  return (step / SANCTUM.steps) * Math.PI * 2;
}

/** The smooth turn (radians) that drives the orbiters and seams, held at 0 under Reduce motion. */
export function orbitPhase(nowMs: number, still: boolean): number {
  if (still || !Number.isFinite(nowMs)) return 0;
  return ((Math.floor(nowMs / SANCTUM.liveStepMs) * SANCTUM.liveStepMs) / SANCTUM.periodMs) * Math.PI * 2;
}

/**
 * A point of the sanctum's 3D frame (x right, y down, z toward the camera, in pixels about its centre) to a screen
 * offset, into `out` [x, y]: the ward ripples' slight perspective on a shell of radius `radius` (near points a little
 * larger, never past the rim). Pure.
 */
export function projectPoint(x: number, y: number, z: number, radius: number, out: Float64Array): Float64Array {
  const f = perspective(Math.max(-1, Math.min(1, z / radius)));
  out[0] = x * f;
  out[1] = y * f;
  return out;
}

/** Ring point `t` (radians round the ring) of radius `r`, into `out` [x, y, z]. */
export function ringPoint(t: number, r: number, out: Float64Array): Float64Array {
  const a = SANCTUM.ringTurn;
  const ct = Math.cos(SANCTUM.ringTilt);
  const st = Math.sin(SANCTUM.ringTilt);
  const c = Math.cos(t);
  const s = Math.sin(t);
  out[0] = r * (Math.cos(a) * c - Math.sin(a) * ct * s);
  out[1] = r * (Math.sin(a) * c + Math.cos(a) * ct * s);
  out[2] = r * st * s;
  return out;
}

/** Orbiter `i` at orbit phase `phase` into `out` [x, y, z]. */
export function orbiterPoint(i: number, phase: number, out: Float64Array, scale = 1): Float64Array {
  const o = ORBITERS[i]!;
  const a = o.phase + phase * o.speed;
  out[0] = o.r * scale * Math.cos(a);
  out[1] = o.r * scale * Math.sin(a) * Math.cos(o.tilt);
  out[2] = o.r * scale * Math.sin(a) * Math.sin(o.tilt);
  return out;
}

/** Where pixels go: one whole pixel in a palette colour at a screen offset from the sanctum's centre. */
export interface SanctumSink {
  px(colour: number, x: number, y: number): void;
  clear(): void;
}

const p3 = new Float64Array(3);
const p2 = new Float64Array(2);

/** The ring, rim, glint and collar: drawn once (they do not move). `back` is under the body, `front` over it. */
export function drawStatic(back: SanctumSink, front: SanctumSink, geom: SanctumGeom = SANCTUM_GEOM): void {
  const R = geom.ring;
  const B = geom.bubble;
  // The gimbal ring: two bands; far half darker, behind; the near band's edge facing the light a tone lighter.
  const steps = 900;
  for (let band = 0; band < 2; band++) {
    let lx = Number.NaN;
    let ly = Number.NaN;
    for (let i = 0; i < steps; i++) {
      ringPoint((i / steps) * Math.PI * 2, R - band, p3);
      projectPoint(p3[0]!, p3[1]!, p3[2]!, R, p2);
      const x = Math.round(p2[0]!);
      const y = Math.round(p2[1]!);
      if (x === lx && y === ly) continue;
      lx = x;
      ly = y;
      const near = p3[2]! > 0;
      let tone = near ? (band === 0 ? 3 : 2) : band === 0 ? 2 : 1;
      if (near && band === 0 && -0.707 * x - 0.707 * y > 0.55 * Math.hypot(x, y)) tone = 4;
      (near ? front : back).px(STEEL[tone]!, x, y);
    }
  }
  // Scale ticks on the near half (the instrument reading the rock; the UI's teal: tech looking at magic).
  for (let i = 0; i < 36; i++) {
    ringPoint((i / 36) * Math.PI * 2, R + 2, p3);
    if (p3[2]! <= 0.15 * R) continue;
    projectPoint(p3[0]!, p3[1]!, p3[2]!, R, p2);
    front.px(TEAL[i % 3 === 0 ? 3 : 2]!, Math.round(p2[0]!), Math.round(p2[1]!));
  }
  // Two bearings where the ring crosses the rock's plane, each with a violet emitter stone on its outer face.
  for (const t of [0, Math.PI]) {
    ringPoint(t, R, p3);
    projectPoint(p3[0]!, p3[1]!, p3[2]!, R, p2);
    const bx = Math.round(p2[0]!);
    const by = Math.round(p2[1]!);
    for (let yy = -2; yy <= 2; yy++) for (let xx = -2; xx <= 2; xx++) front.px(STEEL[xx === -2 || yy === -2 ? 3 : xx === 2 || yy === 2 ? 1 : 2]!, bx + xx, by + yy);
    front.px(TEAL[3], bx, by);
    const ux = bx / R;
    const uy = by / R;
    const ex = Math.round(bx + ux * 4);
    const ey = Math.round(by + uy * 4);
    front.px(MAGIC_VIOLET[4], ex, ey);
    front.px(MAGIC_VIOLET[3], Math.round(ex + ux), Math.round(ey + uy));
    front.px(MAGIC_VIOLET[2], Math.round(ex - uy), Math.round(ey + ux));
    front.px(MAGIC_VIOLET[2], Math.round(ex + uy), Math.round(ey - ux));
  }
  // The bubble's rim: lit at the upper left, plain at the sides, darker and broken at the lower right.
  const ul = Math.atan2(-1, -1);
  const rimSteps = Math.round(1400 * Math.max(1, B / SANCTUM.bubble));
  let lx = Number.NaN;
  let ly = Number.NaN;
  for (let i = 0; i < rimSteps; i++) {
    const a = (i / rimSteps) * Math.PI * 2;
    const x = Math.round(B * Math.cos(a));
    const y = Math.round(B * Math.sin(a));
    const d = Math.abs(((a - ul + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (d < (32 * Math.PI) / 180) front.px(MAGIC_VIOLET[3], Math.round((B - 1) * Math.cos(a)), Math.round((B - 1) * Math.sin(a)));
    if (x === lx && y === ly) continue;
    lx = x;
    ly = y;
    if (d < (50 * Math.PI) / 180) front.px(MAGIC_VIOLET[4], x, y);
    else if (d > (128 * Math.PI) / 180) {
      if (i % 3 !== 0) front.px(MAGIC_VIOLET[1], x, y);
    } else front.px(MAGIC_VIOLET[2], x, y);
  }
  // One prism glint on the lit rim (ours).
  const gx = Math.round((B - 3) * Math.cos(ul));
  const gy = Math.round((B - 3) * Math.sin(ul));
  front.px(PRISM[1], gx, gy);
  front.px(MAGIC_VIOLET[5], gx + 1, gy + 1);
  // The dock collar: a steel arch through the bottom of the bubble, its mouth dark.
  if (geom.collar) for (let s = -5; s <= 5; s++) {
    for (let r = -4; r <= 4; r++) {
      const x = s;
      const y = B + r;
      const edge = Math.abs(s) === 5 || r === 4;
      const mouth = Math.abs(s) <= 2 && r >= -1;
      const tone = mouth ? NAVY[1] : edge ? STEEL[1] : s < -2 ? STEEL[3] : s > 2 ? STEEL[2] : r < -1 ? STEEL[3] : STEEL[2];
      front.px(tone, x, y);
    }
  }
}

/** The collar's lamps: two ochre lamps and the teal guide light; `lit` false is the dark half of the blink. */
export function drawLamps(front: SanctumSink, lit: boolean, geom: SanctumGeom = SANCTUM_GEOM): void {
  if (!geom.collar) return;
  const B = geom.bubble;
  front.px(lit ? OCHRE[4] : OCHRE[1], -4, B + 5);
  front.px(lit ? OCHRE[4] : OCHRE[1], 4, B + 5);
  front.px(lit ? TEAL[4] : TEAL[3], 0, B + 2);
}

/** The seams and orbiters at orbit phase `phase`: near parts into `front`, far parts (darker, broken) into `back`. */
export function drawLive(back: SanctumSink, front: SanctumSink, phase: number, geom: SanctumGeom = SANCTUM_GEOM): void {
  const B = geom.bubble;
  const beta = phase * SANCTUM.seamDrift;
  const steps = Math.round(700 * Math.max(1, B / SANCTUM.bubble));
  for (let k = 0; k < SEAMS.length; k++) {
    const [tilt, phi] = SEAMS[k]!;
    const ph = phi + beta * (k === 0 ? 1 : -0.7);
    const ux = Math.cos(ph);
    const uy = Math.sin(ph);
    const vx = -Math.sin(ph) * Math.cos(tilt);
    const vy = Math.cos(ph) * Math.cos(tilt);
    const vz = Math.sin(tilt);
    let lx = Number.NaN;
    let ly = Number.NaN;
    for (let i = 0; i < steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const c = Math.cos(t);
      const s = Math.sin(t);
      const x3 = (B - 1) * (ux * c + vx * s);
      const y3 = (B - 1) * (uy * c + vy * s);
      const z3 = (B - 1) * (vz * s);
      projectPoint(x3, y3, z3, B, p2);
      const x = Math.round(p2[0]!);
      const y = Math.round(p2[1]!);
      if (x === lx && y === ly) continue;
      lx = x;
      ly = y;
      if (z3 > 0.06 * B) front.px(MAGIC_VIOLET[1], x, y);
      else if (z3 < -0.06 * B && Math.floor(i / 4) % 2 === 0) back.px(MAGIC_VIOLET[0], x, y);
    }
  }
  for (let i = 0; i < ORBITERS.length; i++) {
    const o = ORBITERS[i]!;
    orbiterPoint(i, phase, p3, geom.orbit);
    projectPoint(p3[0]!, p3[1]!, p3[2]!, o.r * geom.orbit, p2);
    const near = p3[2]! > 0;
    const sink = near ? front : back;
    const x = Math.round(p2[0]!);
    const y = Math.round(p2[1]!);
    if (!o.stone) {
      sink.px(MAGIC_VIOLET[near ? 4 : 2], x, y);
      continue;
    }
    sink.px(BELT[near ? 3 : 2], x, y);
    sink.px(BELT[near ? 2 : 1], x + 1, y);
    sink.px(BELT[near ? 2 : 1], x, y + 1);
    if (near) sink.px(BELT[1], x + 1, y + 1);
  }
}

/** Minimal drawing surface (a Phaser Graphics in the game; a recorder in tests). */
export interface PixelGraphics {
  clear(): unknown;
  fillStyle(colour: number, alpha?: number): unknown;
  fillRect(x: number, y: number, w: number, h: number): unknown;
}

/** A sink drawing whole pixels at (cx, cy) + offset into a graphics layer. */
export function graphicsSink(g: PixelGraphics, cx: number, cy: number): SanctumSink {
  return {
    px: (colour, x, y) => {
      g.fillStyle(colour, 1);
      g.fillRect(cx + x, cy + y, 1, 1);
    },
    clear: () => void g.clear(),
  };
}

/** One sanctum's layers and its turning body; `frame` is called once a frame with the render clock. */
export class SanctumView {
  private readonly body: { setRotation(r: number): unknown };
  private readonly liveBack: SanctumSink;
  private readonly liveFront: SanctumSink;
  private lastKey = -1;
  private lastAngle = Number.NaN;
  private readonly geom: SanctumGeom;

  constructor(body: { setRotation(r: number): unknown }, staticBack: SanctumSink, staticFront: SanctumSink, liveBack: SanctumSink, liveFront: SanctumSink, geom: SanctumGeom = SANCTUM_GEOM) {
    this.body = body;
    this.liveBack = liveBack;
    this.liveFront = liveFront;
    this.geom = geom;
    drawStatic(staticBack, staticFront, geom);
  }

  frame(nowMs: number, still: boolean): void {
    const angle = spinAngle(nowMs, still);
    if (angle !== this.lastAngle) {
      this.lastAngle = angle;
      this.body.setRotation(angle);
    }
    const key = still ? -2 : Math.floor(nowMs / SANCTUM.liveStepMs);
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.liveBack.clear();
    this.liveFront.clear();
    drawLive(this.liveBack, this.liveFront, orbitPhase(nowMs, still), this.geom);
    drawLamps(this.liveFront, still || Math.floor(nowMs / (SANCTUM.lampMs / 2)) % 2 === 0, this.geom);
  }
}
