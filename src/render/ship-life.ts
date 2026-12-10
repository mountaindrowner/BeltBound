/**
 * Ship life (M7-SHIP-LIFE): pure, render-only rules for a hull drawn as its own moving parts. Owner, 2026-12-09:
 * "Like Kestrel, when it slows, it pushes back. If it speeds up, it pushes forward. Having each part of the ship kind
 * of adjusting a little bit. And the ship's being animated as it moves."
 *
 * The compiler (tools/art/lib/ship-life.ts) cuts a hull into part layers from its tracked manifest
 * (art/recipes/ship-life/<hull>.json); each part has a hinge and a response profile. Here the scene's own view of the
 * ship (throttle, brake, velocity, heading, hits, shots, boost, docking, hull share) becomes a few smoothed signals,
 * each part follows them on a damped spring stepped at a fixed 60 Hz from the render clock (so the same frames give
 * the same pixels on every device), and the springs are shown as whole-pixel moves: offsets, a row shear for a lean,
 * a column shear for a sweep, a split for a flare. Nothing rotates or resamples; nothing here touches game state.
 *
 * Reduce motion: every part holds its rest pose (the hull reads exactly as its sprite).
 * Cost: the state is preallocated per ship (typed arrays); a step allocates nothing. The layer
 * (src/render/ship-fx-layer.ts) composes a pose into a texture only when it changes, and caches it.
 */
import type { LifeMove, RegistryDamage, RegistryLife, RegistryLifePart, RegistryPose } from './asset-registry.ts';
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
  /** Steps of signal history kept for the parts' lag (64 steps: about a second). */
  history: 64,
  /** Kicks (boost, shot, hit) are spring impulses that peak near the profile's pixels. */
  kickGain: 1.8,
  /** Badly damaged: the hanging part jerks every gap plus up to spread. */
  wobbleGapMs: 1300,
  wobbleSpreadMs: 1400,
} as const;

/** Signal channels kept in the history ring. */
const SIG = { surge: 0, brake: 1, turn: 2, strafe: 3, dock: 4, damage: 5, idle: 6, boost: 7, recoil: 8, hitX: 9, hitY: 10, wobble: 11 } as const;
const NSIG = 12;
/** Components of a part's pose: dx, dy, lean, sweep, flare. */
const NC = 5;

/** What the scene knows about the ship this frame (everything it already reads for the engines). */
export interface LifeInput {
  /** 0..1 forward thrust and whether the brake is held. */
  readonly throttle: number;
  readonly braking: boolean;
  /** World velocity (units/s) and the ship's heading (radians, 0 = north, clockwise), as smooth as the scene has it. */
  readonly vx: number;
  readonly vy: number;
  readonly heading: number;
  /** Docking target: 1 folded for the dock. */
  readonly dock: number;
  /** Damage stage by hull share (2 below 30%), and a disabled ship. */
  readonly stage: 0 | 1 | 2;
  readonly dead: boolean;
  /** This frame: a hull hit (world angle toward its source), one of its guns firing (world angle of the barrel), a boost start. */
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
  /** Steps until each part may redraw its pixel (drawn on ones, twos or fours). */
  readonly holdLeft: Int8Array;
  readonly lagSteps: Int16Array;
  /** Bumped whenever a shown pixel changes. */
  version: number;
  acc: number;
  clockMs: number;
  /** Smoothed signals and what they were measured from. */
  surge: number;
  brake: number;
  turn: number;
  strafe: number;
  dock: number;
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
  /** Kicks waiting for the next step. */
  boostKick: number;
  shot: number;
  hitX: number;
  hitY: number;
}

export function createLife(life: RegistryLife): LifeState {
  const n = life.parts.length;
  const lagSteps = new Int16Array(n);
  life.parts.forEach((p, i) => (lagSteps[i] = Math.min(LIFE.history - 1, Math.round(p.lagMs / LIFE.stepMs))));
  return {
    parts: life.parts,
    feel: life.feel,
    hist: new Float32Array(LIFE.history * NSIG),
    head: 0,
    x: new Float32Array(n * NC),
    v: new Float32Array(n * NC),
    shown: new Int8Array(n * NC),
    holdLeft: new Int8Array(n),
    lagSteps,
    version: 0,
    acc: 0,
    clockMs: 0,
    surge: 0,
    brake: 0,
    turn: 0,
    strafe: 0,
    dock: 0,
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
  };
}

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const ease = (v: number, target: number, dt: number, tau: number): number => v + (target - v) * (1 - Math.exp(-dt / tau));
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Back to the rest pose at once (Reduce motion, a new ship, a jump). */
export function restLife(s: LifeState): void {
  let changed = false;
  for (let i = 0; i < s.shown.length; i++) if (s.shown[i] !== 0) changed = true;
  s.x.fill(0);
  s.v.fill(0);
  s.shown.fill(0);
  s.hist.fill(0);
  s.surge = s.brake = s.turn = s.strafe = s.dock = s.accLong = s.accLat = s.rate = s.idle = 0;
  s.boostKick = s.shot = s.hitX = s.hitY = 0;
  s.quietMs = 0;
  if (changed) s.version++;
}

/**
 * Advance one frame: read the signals, then step every part's springs at the fixed rate. Returns whether any shown
 * pixel changed (the layer then composes a new texture, or finds it cached).
 */
export function stepLife(s: LifeState, input: LifeInput): boolean {
  if (input.reducedMotion) {
    const before = s.version;
    restLife(s);
    s.prevHeading = input.heading;
    s.prevVx = input.vx;
    s.prevVy = input.vy;
    return s.version !== before;
  }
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
    // A jump (a respawn, a lane exit) is not a turn.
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
  s.surge = ease(s.surge, thrust, dt, LIFE.signalMs);
  s.brake = ease(s.brake, slowing, dt, LIFE.signalMs);
  s.turn = ease(s.turn, dead ? 0 : clamp(s.rate / s.feel.turnFull, -1, 1), dt, LIFE.signalMs);
  s.strafe = ease(s.strafe, dead ? 0 : clamp(s.accLat / full, -1, 1), dt, LIFE.signalMs);
  s.dock = ease(s.dock, clamp(input.dock, 0, 1), dt, LIFE.signalMs * 3);
  const busy = s.surge > 0.08 || s.brake > 0.08 || Math.abs(s.turn) > 0.08 || Math.abs(s.strafe) > 0.15 || s.dock > 0.05;
  s.quietMs = busy || dead ? 0 : s.quietMs + dt;
  s.idle = ease(s.idle, s.quietMs > LIFE.idleAfterMs ? 1 : 0, dt, s.quietMs > LIFE.idleAfterMs ? LIFE.idleRiseMs : LIFE.signalMs);

  // Kicks, in the ship's frame (x right, y toward the stern): a world angle a from north, clockwise, is
  // (sin a, -cos a) there once the heading is taken off.
  if (!dead && input.hitFrom !== null) {
    // Knocked away from the shot.
    const a = input.hitFrom - input.heading;
    s.hitX = -Math.sin(a);
    s.hitY = Math.cos(a);
  }
  if (!dead && input.shotAt !== null) s.shot = 1;
  if (!dead && input.boost) s.boostKick = 1;
  // Badly damaged: the hanging part jerks now and then.
  let wobble = 0;
  if (input.stage === 2 && !dead) {
    s.wobbleClock += dt;
    if (s.wobbleClock >= LIFE.wobbleGapMs + (hash3(s.wobbles, input.seed, 11) % LIFE.wobbleSpreadMs)) {
      s.wobbleClock = 0;
      s.wobbles++;
      wobble = 1;
    }
  } else s.wobbleClock = 0;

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
    hist[row + SIG.strafe] = s.strafe;
    hist[row + SIG.dock] = s.dock;
    hist[row + SIG.damage] = input.stage === 2 && !dead ? 1 : 0;
    hist[row + SIG.idle] = s.idle;
    hist[row + SIG.boost] = s.boostKick;
    // A part's recoil move is its answer to any of the ship's shots (the hull's own shove is src/render/muzzle-blast.ts).
    hist[row + SIG.recoil] = s.shot;
    hist[row + SIG.hitX] = s.hitX;
    hist[row + SIG.hitY] = s.hitY;
    hist[row + SIG.wobble] = wobble;
    s.boostKick = s.shot = s.hitX = s.hitY = 0;
    wobble = 0;
    stepParts(s);
    s.head = (s.head + 1) % LIFE.history;
  }
  if (steps === LIFE.maxSteps) s.acc = 0;
  return s.version !== before;
}

/** The value of a move component (k) scaled into a running target. */
function addMove(t: Float32Array, m: LifeMove | null, w: number): void {
  if (!m || w === 0) return;
  for (let k = 0; k < NC; k++) t[k] = t[k]! + m[k]! * w;
}

const target = new Float32Array(NC);
const kick = new Float32Array(NC);

function stepParts(s: LifeState): void {
  const { feel } = s;
  const omega = 2 * Math.PI * feel.hz;
  // Stiff springs take a few sub-steps, so a snappy maker's kick still reaches its pixel.
  const sub = Math.max(1, Math.ceil((omega * LIFE.stepMs) / 1000 / 0.15));
  const dt = LIFE.stepMs / 1000 / sub;
  const k2 = omega * omega;
  const c = 2 * feel.damping * omega;
  for (let i = 0; i < s.parts.length; i++) {
    const p = s.parts[i]!;
    if (p.id === 'core') continue;
    const lag = s.lagSteps[i]!;
    const row = ((s.head - lag + LIFE.history) % LIFE.history) * NSIG;
    const h = s.hist;
    target.fill(0);
    kick.fill(0);
    addMove(target, p.surge, h[row + SIG.surge]!);
    addMove(target, p.brake, h[row + SIG.brake]!);
    addMove(target, p.turn, h[row + SIG.turn]!);
    addMove(target, p.strafe, h[row + SIG.strafe]!);
    addMove(target, p.dock, h[row + SIG.dock]!);
    addMove(target, p.damage, h[row + SIG.damage]!);
    if (p.idle) {
      const level = h[row + SIG.idle]!;
      if (level > 0.01) {
        // The top part of a slow wave: held a pixel out, then back (a breath, not a wobble).
        const phase = (s.clockMs - p.lagMs) / p.idle.periodMs + p.idle.phase;
        const wave = Math.sin(phase * Math.PI * 2) > 0.2 ? 1 : 0;
        addMove(target, p.idle.move, wave * level);
      }
    }
    addMove(kick, p.boost, h[row + SIG.boost]!);
    addMove(kick, p.recoil, h[row + SIG.recoil]!);
    addMove(kick, p.damage, h[row + SIG.wobble]! * 0.8);
    if (p.hit > 0) {
      kick[0] = kick[0]! + p.hit * h[row + SIG.hitX]!;
      kick[1] = kick[1]! + p.hit * h[row + SIG.hitY]!;
    }
    let redraw = false;
    if (--s.holdLeft[i]! <= 0) {
      s.holdLeft[i] = feel.hold;
      redraw = true;
    }
    for (let k = 0; k < NC; k++) {
      const j = i * NC + k;
      let x = s.x[j]!;
      let v = s.v[j]! + kick[k]! * omega * LIFE.kickGain;
      for (let n = 0; n < sub; n++) {
        v += (-k2 * (x - target[k]!) - c * v) * dt;
        x += v * dt;
      }
      s.x[j] = x;
      s.v[j] = v;
      if (!redraw) continue;
      const shown = s.shown[j]!;
      if (Math.abs(x - shown) > 0.5 + feel.stick) {
        const lo = k === 4 ? 0 : -p.max;
        const hi = k === 4 ? Math.min(2, p.max) : p.max;
        const next = clamp(Math.round(x), lo, hi);
        if (next !== shown) {
          s.shown[j] = next;
          s.version++;
        }
      }
    }
  }
}

/** Whether every part sits at rest (the plain sprite can be shown). */
export function atRest(s: LifeState): boolean {
  for (let i = 0; i < s.shown.length; i++) if (s.shown[i] !== 0) return false;
  return true;
}

/** A short text key for the pose shown (for the texture cache). */
export function poseKey(s: LifeState): string {
  let out = '';
  for (let i = 0; i < s.shown.length; i++) out += String.fromCharCode(80 + s.shown[i]!);
  return out;
}

/** Where one pixel of a part lands in this pose (sprite pixels), as an offset. */
export function pixelShift(p: RegistryLifePart, shown: Int8Array | readonly number[], i: number, sx: number, sy: number): [number, number] {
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
  if (flare !== 0) ox += sx + 0.5 < p.pivot[0] ? -flare : flare;
  return [clamp(ox, -p.max, p.max) + 0, clamp(oy, -p.max, p.max) + 0];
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
 * their own colours (the part stretches, it never tears); a 'stretch' part is also drawn along its move. Then the
 * damage paint, moved with the part each pixel belongs to (`owner`: sprite pixel to layer index, -1 for none).
 */
export function composeLife(layers: readonly LifeLayer[], size: readonly [number, number], pad: number, shown: Int8Array | readonly number[], colour: Uint8Array, light: Uint8Array, paint: LifePaint | null = null, owner: Int16Array | null = null): void {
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
    const moved = shown[b] !== 0 || shown[b + 1] !== 0 || shown[b + 2] !== 0 || shown[b + 3] !== 0 || shown[b + 4] !== 0;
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
            const [sx, sy] = pixelShift(p, shown, n, p.x + lx, p.y + ly);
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
        if (moved) [ox, oy] = pixelShift(p, shown, n, x, y);
        const tx = x + pad + ox;
        const ty = y + pad + oy;
        put(layer, ly * p.w + lx, tx, ty);
        if (!moved) continue;
        // Fill what a shear or flare pulled open between this pixel and its left or upper neighbour: `gap` pixels
        // (M7-SHIP-LIFE-02: all of them; the first cut left the last one open, so a flared bell read as two lobes).
        if (opaque(lx - 1, ly)) {
          const [lox, loy] = pixelShift(p, shown, n, x - 1, y);
          const gap = ox - lox;
          if (loy === oy && gap >= 1 && gap <= 4) for (let k = 1; k <= gap; k++) put(layer, k <= gap / 2 ? ly * p.w + lx - 1 : ly * p.w + lx, x - 1 + pad + lox + k, ty);
        }
        if (opaque(lx, ly - 1)) {
          const [uox, uoy] = pixelShift(p, shown, n, x, y - 1);
          const gap = oy - uoy;
          if (uox === ox && gap >= 1 && gap <= 4) for (let k = 1; k <= gap; k++) put(layer, (ly - 1) * p.w + lx, tx, y - 1 + pad + uoy + k);
        }
      }
    }
  }
  if (!paint || !owner) return;
  for (let k = 0; k < paint.length; k += 3) {
    const x = paint[k]!;
    const y = paint[k + 1]!;
    if (x < 0 || y < 0 || x >= size[0] || y >= size[1]) continue;
    const n = owner[y * size[0] + x]!;
    if (n < 0) continue;
    const [ox, oy] = pixelShift(layers[n]!.part, shown, n, x, y);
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
 * This pose as the moved rectangles other drawing reads (nozzles, brake ports, lamps, guns, the magic piece ride the
 * part they sit on: src/render/ship-anim.ts shiftAt), topmost part first. Pivot-relative, edges inclusive.
 */
export function lifeShifts(s: LifeState, pivot: readonly [number, number]): RegistryPose['shifts'] {
  const out: [number, number, number, number, number, number][] = [];
  for (let n = s.parts.length - 1; n >= 0; n--) {
    const p = s.parts[n]!;
    const dx = s.shown[n * NC]!;
    const dy = s.shown[n * NC + 1]!;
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
  const [dx, dy] = pixelShift(s.parts[n]!, s.shown, n, at % size[0], Math.floor(at / size[0]));
  return { dx, dy };
}

/** The most each part can move (its max, plus a flare's split), for the ward extents. */
export function lifeReach(p: RegistryLifePart): { readonly x: number; readonly y: number } {
  const moves = [p.surge, p.brake, p.turn, p.strafe, p.dock, p.damage, p.boost, p.recoil, p.idle?.move ?? null];
  let x = 0;
  let y = 0;
  for (const m of moves) {
    if (!m) continue;
    x += Math.abs(m[0]) + Math.abs(m[2]) + m[4];
    y += Math.abs(m[1]) + Math.abs(m[3]);
  }
  x += p.hit;
  y += p.hit;
  // Springs overshoot, but every pixel's move is clamped to max.
  return { x: Math.min(x, p.max), y: Math.min(y, p.max) };
}
