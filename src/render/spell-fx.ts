import { MAGIC_FLASH, MAGIC_TONES, PRISM } from './magic-palette.ts';
import { drawConjure, FAR_Z, plotLine, type PixelPlot } from './magic-shapes.ts';

/**
 * Spell and aura visuals (M7-SIGILS-01), drawn by the rules of art/style/depth-and-shapes.md: every shape is modelled
 * in 3D, turned, projected with a slight perspective (a camera 4 units away) and joined with whole-pixel lines; far
 * edges come first in a darker tone (broken every other pixel), near edges over them in the light tone; whatever wraps
 * the hull draws its far side in the back layer, under the hull. Only magic-violet tones and one prism glint (ours).
 * Shapes follow their job: the weapon spells (Arc chain, Sunseed) are tetrahedra, Fold a cube (flight), the Ripple ward
 * a hexagonal prism (wards).
 *
 * - Arc chain: each link a jagged bolt (white core, then light, then mid as it fades) that lands one after another, a
 *   turning tetrahedron flaring where it strikes.
 * - Sunseed: a small turning tetrahedron with two motes on a tilted orbit, growing on its fuse; collapsing, a sphere
 *   shell (two tilted great circles) closing on it with motes drawn in; then the burst, a shell opening to its radius.
 * - Fold: a turning cube left where the ship was, fading, a cube opening where it arrived, a measured dotted line
 *   between.
 * - Ripple ward: a hexagonal prism round the hull, turning slowly; out of a fight faint and broken, in a fight solid,
 *   a tone brighter with a glint while it rings (its window after a hit).
 *
 * Reduce motion: every shape holds one three-quarter pose, bolts keep one shape, nothing travels or grows (the burst and
 * the collapse are one ring each, the fold no line drawn out). Presentation only: driven by events and state passed in;
 * nothing here reads or changes game state. The pools are made once and drawing allocates nothing per frame.
 */

/** Timings (ms) and sizes (px). */
export const SPELL_FX = {
  /** An Arc link lasts this long; each link lands this long after the one before. */
  arcMs: 450,
  arcStaggerMs: 55,
  /** The bolt re-jags this often; how far it strays from the straight line at most; the strike flare's size. */
  arcJagMs: 45,
  arcStray: 5,
  arcFlare: 3,
  /** The Sunseed: its size when thrown and when its fuse runs out, its motes' orbit. */
  seedSize: 3.5,
  seedGrown: 6,
  seedOrbit: 3,
  /** The burst opens over this long and then fades over `burstFadeMs`. */
  burstMs: 260,
  burstFadeMs: 160,
  /** Fold: the cubes' size and how long they last. */
  foldSize: 8,
  foldMs: 450,
  /** Ripple ward: the prism's clearance round the hull, its half-height and its turn rate (rad per ms). */
  wardGap: 5,
  wardHeight: 2,
  wardSpin: 0.0007,
  /**
   * The ward prism's own tilt toward the camera (rad). Since 2026-12-08 (owner: the ward "should cover the whole ship")
   * it wraps the whole hull, so it is seen nearer face-on than the rings (0.95): at that tilt a prism round the ship
   * would be more than twice its width.
   */
  wardTilt: 0.45,
  /** Reduce motion: how long a still burst, fold or bolt holds. */
  stillMs: 160,
  /** Turn rates (rad per ms) about two axes, unrelated, so a shape keeps showing new faces. */
  spinX: 0.0023,
  spinY: 0.0037,
  /** The tilt (rad) of rings and the ward's prism toward the camera: their far side is the upper one. */
  tilt: 0.95,
  /** Pools. */
  arcCap: 4,
  linkCap: 4,
  burstCap: 4,
  foldCap: 2,
} as const;

/** The still pose (Reduce motion) for turning solids: three-quarter. */
const STILL_AX = 0.6;
const STILL_AY = 0.9;

interface ArcFx {
  live: boolean;
  born: number;
  seed: number;
  count: number;
  /** fromX, fromY, x, y per link. */
  readonly pts: Float64Array;
}
interface BurstFx {
  live: boolean;
  born: number;
  x: number;
  y: number;
  radius: number;
}
interface FoldFx {
  live: boolean;
  born: number;
  fromX: number;
  fromY: number;
  x: number;
  y: number;
}

/** A Sunseed in flight or collapsing, as the scene reads it from state (positions in world pixels). */
export interface SeedView {
  readonly x: number;
  readonly y: number;
  /** In flight: how far through its fuse (0..1); collapsing: null. */
  readonly fuse: number | null;
  /** Collapsing: how far through the collapse (0..1), and the pull radius; else null and 0. */
  readonly collapse: number | null;
  readonly pullRadius: number;
}

/** The ship's Ripple ward to draw, or null: its centre, its hull's size, and whether it is in a fight and ringing. */
export interface WardView {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly fight: boolean;
  readonly ringing: boolean;
  /**
   * The prism's corner radius fitted to the ship's real extents (src/render/ship-extents.ts `wardHexRadius`: the disc the
   * hull, its guns and parts sweep, plus 10%), so no part pokes through it. Absent: the sprite's box plus `wardGap`.
   */
  readonly r?: number | undefined;
}

/** A small integer hash of a string (a cast id), with no allocation. */
export function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** How far (whole pixels, signed) the bolt's k-th bend strays at re-jag `step`, tapering to nothing at both ends. */
export function boltStray(seed: number, k: number, step: number, t: number): number {
  const h = Math.imul((seed ^ (k * 977)) + step * 7919, 0x9e3779b1) >>> 0;
  return Math.round(((h % (2 * SPELL_FX.arcStray + 1)) - SPELL_FX.arcStray) * Math.sin(Math.PI * t));
}

/** The cube: eight corners (|x| = |y| = |z| = 1) and twelve edges. */
const CUBE_V = [-1, -1, -1, 1, -1, -1, 1, 1, -1, -1, 1, -1, -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1] as const;
const CUBE_EDGES: readonly (readonly [number, number])[] = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];

/** Corners turned `ax` about x then `ay` about y, a slight perspective, `size` px, centred on (cx, cy): x, y, depth (larger is farther) each. */
export function projectCorners(verts: readonly number[], cx: number, cy: number, size: number, ax: number, ay: number, out: Float64Array): Float64Array {
  const cxs = Math.cos(ax);
  const sxs = Math.sin(ax);
  const cys = Math.cos(ay);
  const sys = Math.sin(ay);
  const n = verts.length / 3;
  for (let i = 0; i < n; i++) {
    const a = verts[i * 3]!;
    const b = verts[i * 3 + 1]!;
    const c = verts[i * 3 + 2]!;
    const y1 = b * cxs - c * sxs;
    const z1 = b * sxs + c * cxs;
    const x2 = a * cys + z1 * sys;
    const z2 = -a * sys + z1 * cys;
    const f = 4 / (4 + z2);
    out[i * 3] = cx + x2 * size * f;
    out[i * 3 + 1] = cy + y1 * size * f;
    out[i * 3 + 2] = z2;
  }
  return out;
}

/** A 1-px line (Bresenham, whole pixels) with only every `every`-th pixel drawn: a far edge (2) or a measured line (3). */
export function plotDotted(plot: PixelPlot, x0: number, y0: number, x1: number, y1: number, colour: number, alpha: number, every: number): void {
  let x = Math.round(x0);
  let y = Math.round(y0);
  const xe = Math.round(x1);
  const ye = Math.round(y1);
  const dx = Math.abs(xe - x);
  const dy = -Math.abs(ye - y);
  const sx = x < xe ? 1 : -1;
  const sy = y < ye ? 1 : -1;
  let e = dx + dy;
  for (let i = 0; i < 1024; i++) {
    if (i % every === 0) plot(colour, alpha, x, y);
    if (x === xe && y === ye) return;
    const e2 = 2 * e;
    if (e2 >= dy) {
      e += dy;
      x += sx;
    }
    if (e2 <= dx) {
      e += dx;
      y += sy;
    }
  }
}

/** The cube at (cx, cy): far edges broken in the mid tone, near edges in the light tone, a heart pixel; `alpha` fades it. */
function drawCube(plot: PixelPlot, cx: number, cy: number, size: number, ax: number, ay: number, alpha: number, flash: boolean, out: Float64Array): void {
  if (!(size >= 1) || !(alpha > 0)) return;
  const t = flash ? MAGIC_FLASH.ours : MAGIC_TONES.ours;
  const p = projectCorners(CUBE_V, cx, cy, size, ax, ay, out);
  for (let pass = 0; pass < 2; pass++) {
    const near = pass === 1;
    for (let e = 0; e < CUBE_EDGES.length; e++) {
      const i = CUBE_EDGES[e]![0];
      const j = CUBE_EDGES[e]![1];
      const z = (p[i * 3 + 2]! + p[j * 3 + 2]!) / 2;
      if (z <= FAR_Z !== near) continue;
      if (near) plotLine(plot, p[i * 3]!, p[i * 3 + 1]!, p[j * 3]!, p[j * 3 + 1]!, t.light, alpha);
      else plotDotted(plot, p[i * 3]!, p[i * 3 + 1]!, p[j * 3]!, p[j * 3 + 1]!, t.mid, alpha * 0.7, 2);
    }
  }
  plot(t.white, alpha, Math.round(cx), Math.round(cy));
}

/**
 * A ring of radius `r` about (cx, cy), lying in a plane turned `spin` about the camera's axis and tilted `tilt` toward
 * the camera: its far half (upper) goes to `back`, broken and a tone darker; its near half to `front`, whole.
 */
function drawRing(front: PixelPlot, back: PixelPlot, cx: number, cy: number, r: number, tilt: number, spin: number, near: number, far: number, alpha: number): void {
  if (!(r >= 1) || !(alpha > 0)) return;
  const n = Math.max(12, Math.round(r * 2 * Math.PI));
  const ct = Math.cos(tilt);
  const cs = Math.cos(spin);
  const ss = Math.sin(spin);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    // In the ring's plane, then turned about the view axis, then tilted: y squashes, the upper half goes far.
    const u = Math.cos(a) * r;
    const v = Math.sin(a) * r;
    const x = u * cs - v * ss;
    const y = u * ss + v * cs;
    if (y < 0) {
      if ((k & 1) === 0) back(far, alpha * 0.7, Math.round(cx + x), Math.round(cy + y * ct));
    } else front(near, alpha, Math.round(cx + x), Math.round(cy + y * ct));
  }
}

export class SpellFx {
  private readonly arcs: ArcFx[] = [];
  private readonly bursts: BurstFx[] = [];
  private readonly folds: FoldFx[] = [];
  private readonly corners = new Float64Array(36);
  private clock = 0;

  constructor() {
    for (let i = 0; i < SPELL_FX.arcCap; i++) this.arcs.push({ live: false, born: 0, seed: 0, count: 0, pts: new Float64Array(SPELL_FX.linkCap * 4) });
    for (let i = 0; i < SPELL_FX.burstCap; i++) this.bursts.push({ live: false, born: 0, x: 0, y: 0, radius: 0 });
    for (let i = 0; i < SPELL_FX.foldCap; i++) this.folds.push({ live: false, born: 0, fromX: 0, fromY: 0, x: 0, y: 0 });
  }

  /** How many effects run now (for tests and the review page). */
  get live(): number {
    let n = 0;
    for (const a of this.arcs) if (a.live) n++;
    for (const b of this.bursts) if (b.live) n++;
    for (const f of this.folds) if (f.live) n++;
    return n;
  }

  /** The oldest slot (or a free one) of a pool. */
  private static slot<T extends { live: boolean; born: number }>(pool: readonly T[]): T {
    let best = pool[0]!;
    for (const p of pool) {
      if (!p.live) return p;
      if (p.born < best.born) best = p;
    }
    return best;
  }

  /** An Arc chain landed: its links, from the ship (or the last thing struck) to each next one. */
  arc(cast: string, links: readonly { readonly fromX: number; readonly fromY: number; readonly x: number; readonly y: number }[]): void {
    if (links.length === 0) return;
    const a = SpellFx.slot(this.arcs);
    a.live = true;
    a.born = this.clock;
    a.seed = hashId(cast);
    a.count = Math.min(SPELL_FX.linkCap, links.length);
    for (let i = 0; i < a.count; i++) {
      const l = links[i]!;
      a.pts[i * 4] = l.fromX;
      a.pts[i * 4 + 1] = l.fromY;
      a.pts[i * 4 + 2] = l.x;
      a.pts[i * 4 + 3] = l.y;
    }
  }

  /** A Sunseed burst at (x, y). */
  burst(x: number, y: number, radius: number): void {
    const b = SpellFx.slot(this.bursts);
    b.live = true;
    b.born = this.clock;
    b.x = x;
    b.y = y;
    b.radius = radius;
  }

  /** The ship folded from one place to another. */
  fold(fromX: number, fromY: number, x: number, y: number): void {
    const f = SpellFx.slot(this.folds);
    f.live = true;
    f.born = this.clock;
    f.fromX = fromX;
    f.fromY = fromY;
    f.x = x;
    f.y = y;
  }

  /** Forget everything (a sector change, docking). */
  clear(): void {
    for (const a of this.arcs) a.live = false;
    for (const b of this.bursts) b.live = false;
    for (const f of this.folds) f.live = false;
  }

  /**
   * One frame at `nowMs` (the scene's effect clock, which stops while paused): the Ripple ward (far side to `back`),
   * Sunseeds from state, then the bolts, bursts and folds still running.
   */
  frame(front: PixelPlot, back: PixelPlot, nowMs: number, still: boolean, ward: WardView | null, seeds: readonly SeedView[]): void {
    this.clock = nowMs;
    const ax = still ? STILL_AX : nowMs * SPELL_FX.spinX;
    const ay = still ? STILL_AY : nowMs * SPELL_FX.spinY;
    if (ward !== null) this.drawWard(front, back, ward, nowMs, still);
    for (let i = 0; i < seeds.length; i++) this.drawSeed(front, back, seeds[i]!, nowMs, still, ax, ay);
    for (let i = 0; i < this.arcs.length; i++) {
      const a = this.arcs[i]!;
      if (a.live) a.live = this.drawArc(front, a, nowMs, still, ax, ay);
    }
    for (let i = 0; i < this.bursts.length; i++) {
      const b = this.bursts[i]!;
      if (b.live) b.live = this.drawBurst(front, back, b, nowMs, still, ax, ay);
    }
    for (let i = 0; i < this.folds.length; i++) {
      const f = this.folds[i]!;
      if (f.live) f.live = this.drawFold(front, f, nowMs, still, ax, ay);
    }
  }

  /** The Ripple ward: a hexagonal prism round the whole hull, its upper (far) half under the hull. */
  private drawWard(front: PixelPlot, back: PixelPlot, w: WardView, nowMs: number, still: boolean): void {
    const t = MAGIC_TONES.ours;
    const r = w.r ?? Math.max(w.w, w.h) / 2 + SPELL_FX.wardGap;
    const ct = Math.cos(SPELL_FX.wardTilt);
    const st = Math.sin(SPELL_FX.wardTilt);
    const spin = still ? Math.PI / 12 : nowMs * SPELL_FX.wardSpin;
    const near = w.ringing ? t.white : w.fight ? t.light : t.mid;
    const far = w.ringing ? t.light : w.fight ? t.mid : t.dark;
    const nearAlpha = w.fight || w.ringing ? 1 : 0.6;
    const p = this.corners;
    // Twelve corners: the top hexagon (lifted toward the camera) then the bottom one.
    for (let i = 0; i < 6; i++) {
      const a = spin + (i * Math.PI) / 3;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      for (let lid = 0; lid < 2; lid++) {
        const k = (lid * 6 + i) * 3;
        const hgt = lid === 0 ? SPELL_FX.wardHeight : -SPELL_FX.wardHeight;
        p[k] = w.x + x;
        p[k + 1] = w.y + y * ct - hgt * st;
        // Depth: the upper half of the ring is far.
        p[k + 2] = -y;
      }
    }
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      for (let lid = 0; lid < 2; lid++) {
        // The near lid's edges are whole on the near side; the bottom lid shows only on the near side (it is under the hull).
        const a = (lid * 6 + i) * 3;
        const b = (lid * 6 + j) * 3;
        const z = (p[a + 2]! + p[b + 2]!) / 2;
        if (z > 0) {
          if (lid === 0) plotDotted(back, p[a]!, p[a + 1]!, p[b]!, p[b + 1]!, far, 0.7, 2);
        } else plotLine(front, p[a]!, p[a + 1]!, p[b]!, p[b + 1]!, lid === 0 ? near : far, nearAlpha);
      }
      // The prism's upright edges, on the near side only.
      const top = i * 3;
      if (p[top + 2]! <= 0) plotLine(front, p[top]!, p[top + 1]!, p[top + 18]!, p[top + 19]!, far, nearAlpha);
    }
    if (w.ringing) {
      let best = 0;
      for (let i = 1; i < 6; i++) if (p[i * 3 + 2]! < p[best * 3 + 2]!) best = i;
      front(PRISM[Math.floor(nowMs / 120) % 3]!, 1, Math.round(p[best * 3]!), Math.round(p[best * 3 + 1]!));
    }
  }

  /** A Sunseed: in flight a growing tetrahedron with two orbiting motes; collapsing, a shell closing in with motes drawn after it. */
  private drawSeed(front: PixelPlot, back: PixelPlot, s: SeedView, nowMs: number, still: boolean, ax: number, ay: number): void {
    const t = MAGIC_TONES.ours;
    const x = Math.round(s.x);
    const y = Math.round(s.y);
    if (s.collapse === null) {
      const grown = Math.max(0, Math.min(1, s.fuse ?? 0));
      const size = SPELL_FX.seedSize + (SPELL_FX.seedGrown - SPELL_FX.seedSize) * grown;
      // Two motes on a tilted orbit: the far one is drawn first, darker; the near one after the seed.
      const orbit = size + SPELL_FX.seedOrbit;
      const a = still ? 0.8 : nowMs / 140;
      const ct = Math.cos(SPELL_FX.tilt);
      for (let m = 0; m < 2; m++) {
        const ang = a + m * Math.PI;
        const farSide = Math.sin(ang) < 0;
        if (farSide) back(t.mid, 1, Math.round(x + Math.cos(ang) * orbit), Math.round(y + Math.sin(ang) * orbit * ct));
      }
      drawConjure(front, x, y, size, ax * 2, ay * 2, 'ours', grown > 0.8, true);
      for (let m = 0; m < 2; m++) {
        const ang = a + m * Math.PI;
        if (Math.sin(ang) >= 0) front(t.white, 1, Math.round(x + Math.cos(ang) * orbit), Math.round(y + Math.sin(ang) * orbit * ct));
      }
      return;
    }
    const c = Math.max(0, Math.min(1, s.collapse));
    const r = still ? s.pullRadius / 2 : Math.max(4, s.pullRadius * (1 - c));
    // The closing shell: two great circles at different turns.
    const spin = still ? 0.4 : nowMs * 0.002;
    drawRing(front, back, x, y, r, SPELL_FX.tilt, spin, t.light, t.mid, 1);
    drawRing(front, back, x, y, r, SPELL_FX.tilt * 0.45, spin + Math.PI / 2, t.mid, t.dark, 1);
    // Motes drawn in along fixed spokes, each on its own loop.
    if (!still) {
      for (let k = 0; k < 8; k++) {
        const loop = (c * 2 + k / 8) % 1;
        const d = s.pullRadius * (1 - loop);
        const ang = (k * Math.PI) / 4 + loop * 0.9;
        front(loop > 0.7 ? t.white : t.light, 1 - loop * 0.5, Math.round(x + Math.cos(ang) * d), Math.round(y + Math.sin(ang) * d));
      }
    }
    drawConjure(front, x, y, SPELL_FX.seedGrown, ax * 3, ay * 3, 'ours', true, true);
  }

  /** The Arc's bolts: false once every link has faded. */
  private drawArc(front: PixelPlot, a: ArcFx, nowMs: number, still: boolean, ax: number, ay: number): boolean {
    const age = nowMs - a.born;
    if (!(age >= 0)) return false;
    const life = still ? SPELL_FX.stillMs : SPELL_FX.arcMs;
    const stagger = still ? 0 : SPELL_FX.arcStaggerMs;
    if (age >= life + stagger * (a.count - 1)) return false;
    const t = MAGIC_TONES.ours;
    const step = still ? 0 : Math.floor(age / SPELL_FX.arcJagMs);
    for (let i = 0; i < a.count; i++) {
      const own = age - i * stagger;
      if (own < 0 || own >= life) continue;
      const k = own / life;
      const core = k < 0.45 ? t.white : k < 0.75 ? t.light : t.mid;
      const x0 = a.pts[i * 4]!;
      const y0 = a.pts[i * 4 + 1]!;
      const x1 = a.pts[i * 4 + 2]!;
      const y1 = a.pts[i * 4 + 3]!;
      const len = Math.hypot(x1 - x0, y1 - y0);
      if (len < 1) continue;
      const nx = -(y1 - y0) / len;
      const ny = (x1 - x0) / len;
      const segs = Math.max(3, Math.round(len / 10));
      let px = x0;
      let py = y0;
      for (let s = 1; s <= segs; s++) {
        const f = s / segs;
        const off = s === segs ? 0 : boltStray(a.seed + i, s, step, f);
        const qx = x0 + (x1 - x0) * f + nx * off;
        const qy = y0 + (y1 - y0) * f + ny * off;
        // A dim echo a pixel below (the bolt's depth), a light sheath a pixel to the left while it is fresh, then the core.
        plotLine(front, px, py + 1, qx, qy + 1, t.dark, 0.8);
        if (k < 0.6) plotLine(front, px - 1, py, qx - 1, qy, t.light, 1);
        plotLine(front, px, py, qx, qy, core, 1);
        px = qx;
        py = qy;
      }
      drawConjure(front, Math.round(x1), Math.round(y1), SPELL_FX.arcFlare * (1 - k * 0.4), ax * 2, ay * 2, 'ours', k < 0.45, k < 0.6);
    }
    return true;
  }

  /** The Sunseed's burst: a shell opening to its radius (two tilted great circles), then fading by tone. */
  private drawBurst(front: PixelPlot, back: PixelPlot, b: BurstFx, nowMs: number, still: boolean, ax: number, ay: number): boolean {
    const age = nowMs - b.born;
    const life = still ? SPELL_FX.stillMs : SPELL_FX.burstMs + SPELL_FX.burstFadeMs;
    if (!(age >= 0) || age >= life) return false;
    const t = MAGIC_TONES.ours;
    const open = still ? 1 : Math.min(1, age / SPELL_FX.burstMs);
    const r = Math.max(2, Math.round(b.radius * (1 - (1 - open) * (1 - open))));
    const fade = still || age < SPELL_FX.burstMs ? 0 : (age - SPELL_FX.burstMs) / SPELL_FX.burstFadeMs;
    const near = fade < 0.34 ? t.white : fade < 0.67 ? t.light : t.mid;
    const far = fade < 0.34 ? t.light : t.mid;
    const spin = still ? 0.4 : b.born * 0.001;
    drawRing(front, back, b.x, b.y, r, SPELL_FX.tilt, spin, near, far, 1);
    drawRing(front, back, b.x, b.y, r, SPELL_FX.tilt * 0.45, spin + Math.PI / 2, far, t.dark, 1);
    if (age < 120) drawConjure(front, Math.round(b.x), Math.round(b.y), SPELL_FX.seedGrown + 1, ax * 3, ay * 3, 'ours', true, true);
    return true;
  }

  /** Fold: a cube fading where the ship was, a cube opening where it is, a dotted line between. */
  private drawFold(front: PixelPlot, f: FoldFx, nowMs: number, still: boolean, ax: number, ay: number): boolean {
    const age = nowMs - f.born;
    const life = still ? SPELL_FX.stillMs : SPELL_FX.foldMs;
    if (!(age >= 0) || age >= life) return false;
    const t = MAGIC_TONES.ours;
    const k = age / life;
    // The measured line: every third pixel, a tick at each end.
    plotDotted(front, f.fromX, f.fromY, f.x, f.y, t.mid, 1 - k, 3);
    const p = this.corners;
    drawCube(front, Math.round(f.fromX), Math.round(f.fromY), SPELL_FX.foldSize, ax, ay, 1 - k, false, p);
    const grow = still ? 1 : Math.min(1, age / 150);
    drawCube(front, Math.round(f.x), Math.round(f.y), SPELL_FX.foldSize * grow + 2, -ax, ay, 1 - k * k, k < 0.3, p);
    return true;
  }
}
