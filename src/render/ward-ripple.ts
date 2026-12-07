/**
 * Ward ripples (Magitech R1b; owner 2026-12-07: "the shield auras, almost like a ripple. Like it's like a shield that
 * creates rippling"). Presentation only: driven by the hits ShieldFx already hears (src/render/shield-fx.ts) and the
 * shares it already reads; nothing here touches game state.
 *
 * The 3D model (art/style/depth-and-shapes.md §1, §2 and §4):
 * - The ward is a shell: a unit sphere in view space (x right, y down, z toward the camera), seen from above with a
 *   slight perspective (camera RIPPLE.camera radii away) and stretched onto the bubble's ellipse (half-axes rx across
 *   the hull, ry along it, turned with the heading), so its silhouette is the bubble's rim.
 * - A shot strikes the shell's upper (near) face just inside the rim on the shooter's side: the unit point `p` at disk
 *   radius RIPPLE.strike in the hit's direction, lifted onto the near hemisphere.
 * - The ripple's front is the circle of points at angle θ from `p` on the sphere; θ grows with age, so the ring opens
 *   out from the point struck, runs over the near face (solid, drawn over the hull), wraps over the rim and onto the
 *   far face (z < 0: a tone darker, every other pixel, drawn behind the hull) and closes toward the far pole.
 * - Behind the one-pixel light front the trail steps down the ramp (light, mid, dark) a pixel apart, and it fades in a
 *   few hundred milliseconds. Our ward carries one prism pixel at the front's nearest point; the Red Wake's and the
 *   scavengers' rings are broken (two gaps) and never glint.
 * - A hit that breaks the ward sends a bigger ripple round the whole shell that shatters, half way, into a few small
 *   hexagon facets (shaded light, mid and dark; far ones darker and behind the hull) that tumble, drift and fade.
 * - Reduce motion: a hit is one short flash ring that does not travel; facets fade where they break.
 * Everything moves in whole steps and whole pixels, in palette tones; the pools are made once, and drawing allocates
 * nothing per frame.
 */
import { PRISM } from './magic-palette.ts';

/** Ripple timings and sizes. */
export const RIPPLE = {
  /** One ripple step (ms): the front moves in whole steps, about 28 a second. */
  stepMs: 35,
  /** A hit's ripple lasts this long (ms) and its front reaches this far round the shell (radians from the point struck). */
  lifeMs: 420,
  reach: Math.PI * 0.86,
  /** The breaking ripple: longer, round the whole shell, a wider trail. */
  breakLifeMs: 560,
  breakReach: Math.PI,
  /** It shatters into facets at this age (ms). */
  shatterMs: 280,
  /** Disk radius (0..1 of the rim) of the point struck on the near face. */
  strike: 0.82,
  /** Perspective: the camera's distance in shell radii (slight, per the style sheet). */
  camera: 6,
  /** Reduce motion: a flash ring at a fixed angle, held this long (ms); the break's ring is wider and held longer. */
  stillMs: 140,
  stillAngle: Math.PI * 0.42,
  stillBreakMs: 210,
  stillBreakAngle: Math.PI * 0.6,
  /** Pool: at most this many ripples at once, and per ward. */
  cap: 12,
  perBody: 4,
} as const;

/** The facets a breaking ward shatters into. */
export const FACETS = { perBreak: 6, cap: 24, stepMs: 70, lifeMs: 700, speed: 34 } as const;

/** One ripple's look at an age: front angle, front tone (ramp index) and how many trail rings step down behind it. */
export interface RippleLook {
  theta: number;
  front: number;
  trail: number;
}

/** A fresh look record, to reuse across frames. */
export const emptyLook = (): RippleLook => ({ theta: 0, front: 0, trail: 0 });

/** A ripple's whole life (ms). */
export function rippleLife(big: boolean, still: boolean): number {
  if (still) return big ? RIPPLE.stillBreakMs : RIPPLE.stillMs;
  return big ? RIPPLE.breakLifeMs : RIPPLE.lifeMs;
}

/**
 * The ripple `age` ms old into `out`; false once it is over (or for a bad age). Travelling: the front angle eases out
 * from the point struck to the ripple's reach in whole steps, the front is the light tone (3) with two trail rings (mid,
 * dark; three on the break) and steps down the ramp in its last third. `still` (Reduce motion): one ring at a fixed
 * angle, light then mid, no trail (the break one dark ring behind), gone in 140 ms (210 ms).
 */
export function rippleLook(age: number, big: boolean, still: boolean, out: RippleLook): boolean {
  if (!(age >= 0) || age >= rippleLife(big, still)) return false;
  if (still) {
    out.theta = big ? RIPPLE.stillBreakAngle : RIPPLE.stillAngle;
    out.front = age < 70 ? 3 : 2;
    out.trail = big ? 1 : 0;
    return true;
  }
  const steps = Math.round(rippleLife(big, false) / RIPPLE.stepMs);
  const s = Math.floor(age / RIPPLE.stepMs);
  const u = Math.min(1, (s + 1) / steps);
  out.theta = (big ? RIPPLE.breakReach : RIPPLE.reach) * (1 - (1 - u) * (1 - u));
  const phase = s / steps;
  if (phase < 0.6) {
    out.front = 3;
    out.trail = big ? 3 : 2;
  } else if (phase < 0.84) {
    out.front = 2;
    out.trail = 1;
  } else {
    out.front = 1;
    out.trail = 0;
  }
  return true;
}

/** Ramp tone of trail ring `k` (1 = right behind the front) for a front tone: one step down each, never under dark (1). */
export function trailTone(front: number, k: number): number {
  return Math.max(1, front - k);
}

/** On the far side (behind the hull) every tone is one step darker; -1 means not drawn. */
export function farTone(tone: number): number {
  return tone - 1;
}

/** The angle (radians) between trail rings: about 1.25 px on the shell, so the steps sit a pixel apart. */
export function trailGap(rx: number, ry: number): number {
  return 1.25 / Math.max(3, (rx + ry) / 2);
}

/** The largest stretch the perspective gives any near point, so the projected shell never pokes past its rim. */
const PERSPECTIVE_MAX = (() => {
  let best = 1;
  for (let i = 0; i <= 400; i++) {
    const z = i / 400;
    best = Math.max(best, (Math.sqrt(1 - z * z) * RIPPLE.camera) / (RIPPLE.camera - z));
  }
  // A hair over the sampled peak, so no point between samples pokes out either.
  return best * 1.000001;
})();

/** The perspective factor of a shell point at depth z (toward the camera positive): near points a little bigger. */
export function perspective(z: number): number {
  return RIPPLE.camera / (RIPPLE.camera - z) / PERSPECTIVE_MAX;
}

/**
 * The point struck and the ring's frame, into `out` (9 numbers: p, e1, e2): `angle` is the hit's direction on screen
 * (radians, from the centre toward the shooter), the bubble's half-axes `rx` x `ry` turned by `heading`. `p` is a unit
 * vector on the near hemisphere (z > 0) whose disk direction is the hit's on the ellipse; e1 and e2 span the plane
 * at right angles to it (e1 flat, e2 rising toward the camera), so ring points are p cosθ + sinθ (e1 cosφ + e2 sinφ).
 */
export function strikeFrame(angle: number, heading: number, rx: number, ry: number, out: Float64Array): Float64Array {
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  // Into the bubble's own frame, then onto the unit disk (the direction rimPoint meets the rim in).
  const lx = (ca * c + sa * s) / Math.max(1, rx);
  const ly = (-ca * s + sa * c) / Math.max(1, ry);
  const m = Math.hypot(lx, ly) || 1;
  const dx = lx / m;
  const dy = ly / m;
  const k = RIPPLE.strike;
  const pz = Math.sqrt(1 - k * k);
  out[0] = k * dx;
  out[1] = k * dy;
  out[2] = pz;
  // e1: along the rim (flat); e2 = p x e1 (in the plane of p and the camera axis).
  out[3] = -dy;
  out[4] = dx;
  out[5] = 0;
  out[6] = out[1] * out[5] - out[2] * out[4];
  out[7] = out[2] * out[3] - out[0] * out[5];
  out[8] = out[0] * out[4] - out[1] * out[3];
  return out;
}

/**
 * A shell point (unit sphere, bubble frame) to a screen offset from the bubble's centre, into `out` [x, y] (not rounded):
 * perspective, the ellipse's half-axes, then the heading.
 */
export function projectShell(qx: number, qy: number, qz: number, rx: number, ry: number, heading: number, out: Float64Array): Float64Array {
  const f = perspective(qz);
  const lx = qx * f * rx;
  const ly = qy * f * ry;
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  out[0] = lx * c - ly * s;
  out[1] = lx * s + ly * c;
  return out;
}

/** Red Wake and scavenger rings leave these stretches of φ out (an edge missing, like all enemy magic). */
export function ringGap(phi: number): boolean {
  return (phi >= 0.35 && phi < 0.85) || (phi >= 3.6 && phi < 3.95);
}

/** Where ring pixels go: the near sink is drawn over the hull, the far one under it. */
export interface RingSinks {
  near(colour: number, x: number, y: number): void;
  far(colour: number, x: number, y: number): void;
}

/** Ripple drawing inputs per ward. */
export interface WardGeometry {
  readonly x: number;
  readonly y: number;
  readonly rx: number;
  readonly ry: number;
  readonly heading: number;
  /** Its ramp, dark to light (5 tones). */
  readonly ramp: readonly number[];
  /** Broken rings, no glint (Red Wake, scavengers). */
  readonly broken: boolean;
  /** Our prism glint at the front's nearest point. */
  readonly glint: boolean;
}

const frame9 = new Float64Array(9);
const proj = new Float64Array(2);
/** The last ring drawn's nearest pixel (for the glint), and its depth. */
const nearest = { x: 0, y: 0, z: -2 };

/**
 * Draw one ring at angle `theta` from the point struck in ramp tone `tone` (far side a tone darker, every other pixel).
 * Returns the number of pixels drawn. Pixels are whole; a ring never draws the same pixel twice in a row.
 */
export function drawRing(sinks: RingSinks, g: WardGeometry, basis: Float64Array, theta: number, tone: number): number {
  if (!(theta > 0) || tone < 0) return 0;
  const ct = Math.cos(theta);
  const st = Math.sin(theta);
  const n = Math.max(12, Math.min(720, Math.ceil(Math.PI * 2 * st * Math.max(g.rx, g.ry) * 1.6)));
  let lastX = Number.NaN;
  let lastY = Number.NaN;
  let farCount = 0;
  let drawn = 0;
  nearest.z = -2;
  const ft = farTone(tone);
  for (let i = 0; i < n; i++) {
    const phi = (i / n) * Math.PI * 2;
    if (g.broken && ringGap(phi)) continue;
    const cp = Math.cos(phi);
    const sp = Math.sin(phi);
    const qx = basis[0]! * ct + st * (basis[3]! * cp + basis[6]! * sp);
    const qy = basis[1]! * ct + st * (basis[4]! * cp + basis[7]! * sp);
    const qz = basis[2]! * ct + st * (basis[5]! * cp + basis[8]! * sp);
    projectShell(qx, qy, qz, g.rx, g.ry, g.heading, proj);
    const x = g.x + Math.round(proj[0]!);
    const y = g.y + Math.round(proj[1]!);
    if (x === lastX && y === lastY) continue;
    lastX = x;
    lastY = y;
    if (qz >= 0) {
      sinks.near(g.ramp[Math.min(4, tone)]!, x, y);
      drawn++;
      if (qz > nearest.z) {
        nearest.z = qz;
        nearest.x = x;
        nearest.y = y;
      }
    } else if (ft >= 0 && (farCount++ & 1) === 0) {
      sinks.far(g.ramp[Math.min(4, ft)]!, x, y);
      drawn++;
    }
  }
  return drawn;
}

/** One pool slot. A `key` of '' is free. */
interface RippleSlot {
  key: string;
  angle: number;
  born: number;
  big: boolean;
  shattered: boolean;
}

const look = emptyLook();

/**
 * The ripple pool: RIPPLE.cap slots made once. A new hit takes a free slot, else its ward's oldest when that ward
 * already has RIPPLE.perBody, else the oldest anywhere (the newest hit always shows).
 */
export class WardRipples {
  private readonly slots: RippleSlot[] = Array.from({ length: RIPPLE.cap }, () => ({ key: '', angle: 0, born: 0, big: false, shattered: false }));
  readonly facets = new WardFacets();

  /** Live ripples (for tests and the frame budget). */
  count(key?: string): number {
    let n = 0;
    for (const s of this.slots) if (s.key !== '' && (key === undefined || s.key === key)) n++;
    return n;
  }

  clear(): void {
    for (const s of this.slots) s.key = '';
    this.facets.clear();
  }

  /** Drop a ward's ordinary ripples (it broke: only the breaking one runs on). */
  dropHits(key: string): void {
    for (const s of this.slots) if (s.key === key && !s.big) s.key = '';
  }

  /** A hit on ward `key` from screen direction `angle` at time `now`; `big` for the hit that breaks it. */
  spawn(key: string, angle: number, big: boolean, now: number): void {
    if (key === '' || !Number.isFinite(angle) || !Number.isFinite(now)) return;
    let free: RippleSlot | null = null;
    let mineOldest: RippleSlot | null = null;
    let mine = 0;
    let oldest: RippleSlot | null = null;
    for (const s of this.slots) {
      if (s.key === '') {
        free ??= s;
        continue;
      }
      if (s.key === key) {
        mine++;
        if (mineOldest === null || s.born < mineOldest.born) mineOldest = s;
      }
      if (oldest === null || s.born < oldest.born) oldest = s;
    }
    const slot = mine >= RIPPLE.perBody ? mineOldest! : (free ?? oldest!);
    slot.key = key;
    slot.angle = angle;
    slot.born = now;
    slot.big = big;
    slot.shattered = false;
  }

  /**
   * Draw ward `key`'s ripples at `now` (breaking ones shatter into facets half way). Returns pixels drawn. Slots past
   * their life are freed here and in `sweep`.
   */
  draw(sinks: RingSinks, key: string, g: WardGeometry, now: number, still: boolean): number {
    let drawn = 0;
    for (const s of this.slots) {
      if (s.key !== key) continue;
      const age = now - s.born;
      if (!rippleLook(age, s.big, still, look)) {
        if (age >= 0) s.key = '';
        continue;
      }
      strikeFrame(s.angle, g.heading, g.rx, g.ry, frame9);
      drawn += drawRing(sinks, g, frame9, look.theta, look.front);
      if (g.glint && nearest.z > 0 && look.front >= 2) sinks.near(PRISM[Math.floor(age / RIPPLE.stepMs / 2) % PRISM.length]!, nearest.x, nearest.y);
      const gap = trailGap(g.rx, g.ry);
      for (let k = 1; k <= look.trail; k++) drawn += drawRing(sinks, g, frame9, look.theta - gap * k, trailTone(look.front, k));
      if (s.big && !s.shattered && (still || age >= RIPPLE.shatterMs)) {
        s.shattered = true;
        this.facets.burst(g, frame9, still ? RIPPLE.stillBreakAngle : look.theta, now, still);
      }
    }
    return drawn;
  }

  /** Free every ripple older than any life (wards no longer drawn). */
  sweep(now: number): void {
    for (const s of this.slots) if (s.key !== '' && now - s.born >= RIPPLE.breakLifeMs) s.key = '';
  }
}

/** Facet masks, small to large (hexagons, the wards' shape; the largest pointy-top like the lattice): 1 outline, 2 inside. */
export const HEX_MASKS: readonly (readonly string[])[] = [
  ['.111.', '12221', '.111.'],
  ['..111..', '.12221.', '1222221', '.12221.', '..111..'],
  ['...11...', '.112211.', '12222221', '12222221', '12222221', '.112211.', '...11...'],
];

/** A facet's faces: light, mid and dark ramp tones, and how much of it has dissolved (0..1). */
export interface FacetLook {
  light: number;
  mid: number;
  dark: number;
  dissolve: number;
}

/** A facet's look `age` ms after it breaks off, into `out` (stepping down the ramp, then dissolving); false once gone. */
export function facetLook(age: number, out: FacetLook): boolean {
  if (!(age >= 0) || age >= FACETS.lifeMs) return false;
  const step = Math.floor(age / FACETS.stepMs);
  const down = step < 3 ? 0 : step < 6 ? 1 : 2;
  out.light = 4 - down;
  out.mid = 3 - down;
  out.dark = Math.max(1, 2 - down);
  out.dissolve = step >= 7 ? (step - 6) / 4 : 0;
  return true;
}

const facetTones: FacetLook = { light: 0, mid: 0, dark: 0, dissolve: 0 };

/** Is the facet pixel (dx, dy) on its upper-left (lit) side? Light comes from the upper-left. */
export const litSide = (dx: number, dy: number): boolean => dx + dy < 0;

interface FacetSlot {
  live: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  far: boolean;
  big: boolean;
  spin: number;
  ramp: readonly number[];
}

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** The facet pool: FACETS.cap slots made once; a burst takes free slots only. */
export class WardFacets {
  private readonly slots: FacetSlot[] = Array.from({ length: FACETS.cap }, () => ({ live: false, x: 0, y: 0, vx: 0, vy: 0, born: 0, far: false, big: false, spin: 0, ramp: [] }));

  count(): number {
    let n = 0;
    for (const s of this.slots) if (s.live) n++;
    return n;
  }

  clear(): void {
    for (const s of this.slots) s.live = false;
  }

  /**
   * Shatter a ward whose breaking ripple has reached `theta` into FACETS.perBreak facets: spread round the ring and over
   * the shell it has crossed (between 0.4 and 1 of `theta` from the point struck), flying outward from the centre (not
   * under Reduce motion). Far ones are a tone darker and drawn behind the hull.
   */
  burst(g: WardGeometry, basis: Float64Array, theta: number, now: number, still: boolean): void {
    for (let k = 0; k < FACETS.perBreak; k++) {
      const slot = this.slots.find((s) => !s.live);
      if (!slot) return;
      const at = theta * (0.4 + 0.3 * ((k * 2) % 3));
      const ct = Math.cos(at);
      const st = Math.sin(at);
      const phi = ((k + 0.5) / FACETS.perBreak) * Math.PI * 2;
      const qx = basis[0]! * ct + st * (basis[3]! * Math.cos(phi) + basis[6]! * Math.sin(phi));
      const qy = basis[1]! * ct + st * (basis[4]! * Math.cos(phi) + basis[7]! * Math.sin(phi));
      const qz = basis[2]! * ct + st * (basis[5]! * Math.cos(phi) + basis[8]! * Math.sin(phi));
      projectShell(qx, qy, qz, g.rx, g.ry, g.heading, proj);
      const m = Math.hypot(proj[0]!, proj[1]!) || 1;
      const speed = still ? 0 : FACETS.speed * (0.75 + (k % 3) * 0.2);
      slot.live = true;
      slot.x = g.x + Math.round(proj[0]!);
      slot.y = g.y + Math.round(proj[1]!);
      slot.vx = (proj[0]! / m) * speed;
      slot.vy = (proj[1]! / m) * speed;
      slot.born = now;
      slot.far = qz < 0;
      slot.big = k % 2 === 0;
      slot.spin = k * 1.1;
      slot.ramp = g.ramp;
    }
  }

  /** Draw every facet at `now` (near ones over the hulls, far ones under), freeing the finished. Returns pixels drawn. */
  draw(sinks: RingSinks, now: number, still: boolean): number {
    let drawn = 0;
    for (const s of this.slots) {
      if (!s.live) continue;
      const age = now - s.born;
      const t = facetTones;
      if (!facetLook(age, t)) {
        if (age >= 0) s.live = false;
        continue;
      }
      const step = Math.floor(age / FACETS.stepMs);
      const secs = still ? 0 : (step * FACETS.stepMs) / 1000;
      const ox = Math.round(s.x + s.vx * secs);
      const oy = Math.round(s.y + s.vy * secs);
      // Shrinks a size at half life; tumbles about its vertical axis (whole-column steps), not under Reduce motion.
      const mask = HEX_MASKS[(s.big ? 1 : 0) + (step < 5 ? 1 : 0)]!;
      const squash = still ? 1 : Math.max(0.4, Math.abs(Math.cos(s.spin + step * 0.55)));
      const h = mask.length >> 1;
      const w = mask[0]!.length >> 1;
      const shift = s.far ? 1 : 0;
      for (let j = 0; j < mask.length; j++) {
        const row = mask[j]!;
        for (let i = 0; i < row.length; i++) {
          const cell = row.charCodeAt(i);
          if (cell === 46) continue;
          const dx = i - w;
          const dy = j - h;
          if (t.dissolve > 0 && BAYER4[((dy & 3) << 2) | (dx & 3)]! < t.dissolve * 16) continue;
          const tone = (cell === 49 ? (litSide(dx, dy) ? t.light : t.dark) : t.mid) - shift;
          if (tone < 0) continue;
          const x = ox + Math.round(dx * squash);
          const y = oy + dy;
          if (s.far) sinks.far(s.ramp[Math.min(4, tone)]!, x, y);
          else sinks.near(s.ramp[Math.min(4, tone)]!, x, y);
          drawn++;
        }
      }
    }
    return drawn;
  }
}

/** The idle shimmer: one sweep of the light band across the lattice every this long (ms), lasting the last SWEEP of it. */
export const SHIMMER = { cycleMs: 4200, sweepMs: 1800, stepMs: 60 } as const;

/**
 * Where the idle shimmer's band front is (px along its travel, -extent..extent) for a ward held `age` ms, or null
 * between sweeps and under Reduce motion. Stepped; the first sweep comes a while after the ward is first seen.
 */
export function shimmerFront(age: number, extent: number, still: boolean): number | null {
  if (still || !(age >= 0) || !(extent > 0)) return null;
  const t = age % SHIMMER.cycleMs;
  const start = SHIMMER.cycleMs - SHIMMER.sweepMs;
  if (t < start) return null;
  const steps = Math.floor(SHIMMER.sweepMs / SHIMMER.stepMs);
  const s = Math.floor((t - start) / SHIMMER.stepMs);
  return -extent - 2 + ((2 * extent + 4) * s) / (steps - 1);
}
