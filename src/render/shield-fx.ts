import {
  bayer4,
  bubbleAxes,
  bubbleShape,
  crescentThreshold,
  flashAllowed,
  glintLength,
  impactFrame,
  knitProgress,
  keySeed,
  latticeCell,
  latticeOn,
  lightDirection,
  loopDistance,
  PLATE_RAMP,
  PLATE_SPARKS,
  rimIndex,
  segmentAt,
  segmentCount,
  segmentLit,
  segmentOrder,
  SHATTER_MS,
  shatterTone,
  SHIELD_RAMP,
  shieldMode,
  standingSegments,
  STEP_MS,
  type BubbleShape,
  type ImpactSize,
  type ShieldPattern,
  type ShieldSide,
  WARD_GLINT,
} from './shield-look.ts';
import { RIPPLE, shimmerFront, WardRipples, type RingSinks, type WardGeometry } from './ward-ripple.ts';

/**
 * Shields on screen (M6-SHIELD-01), the impure half: per-ship memory of impacts and charge, pooled collapse pieces
 * and plating sparks, drawn as whole palette pixels into a sink (the flight scene's overlay graphics; a raster in
 * tests and tools). Render memory only: it reads shares and hits the scene hands it and never touches game state.
 * The rules it draws by are in src/render/shield-look.ts.
 */

/** Where pixels go: one solid palette rectangle at a time (Phaser: `fillStyle(c, 1).fillRect(x, y, w, h)`). */
export interface PixelSink {
  fill(colour: number, x: number, y: number, w: number, h: number): void;
}

/** A local light for the sprite-light pipeline (src/render/sprite-light.ts). */
export type LightSink = (x: number, y: number, radius: number, strength: number) => void;

/** One shielded thing this frame. */
export interface ShieldBody {
  /** Stable id: 'player', an enemy or ally id, or `<enemy>#wall` for a boss's shield wall. */
  readonly key: string;
  /** The hull's centre on screen, whole world pixels. */
  readonly x: number;
  readonly y: number;
  /** Its sprite's size (facing north) and heading (0 = north, clockwise). */
  readonly w: number;
  readonly h: number;
  readonly heading: number;
  /** Shield share 0..1 (a wall: 1 while it holds). */
  readonly share: number;
  readonly side: ShieldSide;
  readonly pattern: ShieldPattern;
  /** Pixels between the sprite's edge and the bubble (used when `axes` is not given). */
  readonly margin: number;
  /**
   * The bubble's half-axes fitted to the ship's real extents (src/render/ship-extents.ts `wardEllipse`: every opaque
   * pixel of the hull, its kits and guns, plus 10%); `x`, `y` are then the extents' centre. Absent: the sprite's box plus
   * `margin` (a boss's shield wall, tools).
   */
  readonly axes?: { readonly rx: number; readonly ry: number } | undefined;
  /** Show the resting look (in a fight; with the idle shimmer). Impacts, ripples, collapse and knitting show regardless. */
  readonly rest: boolean;
  /** A boss's shield wall: drawn whole while it holds. */
  readonly wall?: boolean;
}

export interface ShieldFrameOptions {
  /** Reduce motion: no ripple travel, steady patches, nothing flies or blinks. */
  readonly still: boolean;
  /** Screen effects off: the minimal version (short patches, no ripple, no glint, no knitting sweep, no shards). */
  readonly minimal: boolean;
  /** Toward the sector's star (src/render/sprite-light.ts `sunVector`). */
  readonly sun: readonly [number, number];
}

interface Impact {
  readonly angle: number;
  readonly size: ImpactSize;
  readonly born: number;
  readonly bright: boolean;
}

interface Memo {
  share: number;
  standing: number;
  impacts: Impact[];
  knitAt: number | null;
  collapseAt: number | null;
  collapseBright: boolean;
  /** When the broken ward's rim flies apart (Magitech R1b: after its breaking ripple has run half way); null if not pending. */
  shatterAt: number | null;
  seen: number;
  /** When this ward was first seen (the idle shimmer's clock). */
  readonly born: number;
  /** The last hit's direction (the breaking ripple starts there); null before any. */
  lastAngle: number | null;
  lastImpact: number;
  lastGlance: number;
  /** Segments that just knitted back, and when. */
  readonly knitted: Map<number, number>;
  readonly seed: number;
}

/** A piece of a broken shield: rim pixels that fly out from where it broke and fade. */
interface Piece {
  readonly px: readonly { readonly x: number; readonly y: number }[];
  readonly ox: number;
  readonly oy: number;
  readonly vx: number;
  readonly vy: number;
  readonly born: number;
  readonly side: ShieldSide;
}

interface Spark {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly born: number;
  readonly life: number;
  readonly colour: number;
}

interface Glance {
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  readonly born: number;
}

/** Pools and caps (phone first). */
export const SHIELD_CAPS = { impactsPerBody: 3, impacts: 18, pieces: 56, sparks: 32, glances: 8 } as const;
/** A body takes a new impact patch at most this often (ms); beams and fast guns refresh it instead of stacking. */
export const IMPACT_GAP_MS = 110;
const GLANCE_GAP_MS = 120;
/** The glint moves two rim pixels a step this long (ms). */
const GLINT_STEP_MS = 90;

export class ShieldFx {
  private now = 0;
  private lastFlash = -Infinity;
  private readonly memos = new Map<string, Memo>();
  private pieces: Piece[] = [];
  private sparks: Spark[] = [];
  private glances: Glance[] = [];
  /** Ward ripples and the facets a breaking ward shatters into (Magitech R1b, src/render/ward-ripple.ts): pooled. */
  private readonly ripples = new WardRipples();
  /** This frame's sinks: over the hulls, and under them (the far side of a ward). */
  private front: PixelSink = { fill: () => undefined };
  private back: PixelSink = { fill: () => undefined };
  private readonly rings: RingSinks = {
    near: (colour, x, y) => this.front.fill(colour, x, y, 1, 1),
    far: (colour, x, y) => this.back.fill(colour, x, y, 1, 1),
  };
  /** One ward's geometry for the ripples, refilled per body (no per-frame allocation). */
  private readonly geo: { -readonly [K in keyof WardGeometry]: WardGeometry[K] } = { x: 0, y: 0, rx: 1, ry: 1, heading: 0, ramp: SHIELD_RAMP.ours, broken: false, glint: false };

  /** Forget everything (a sector change). */
  clear(): void {
    this.memos.clear();
    this.pieces = [];
    this.sparks = [];
    this.glances = [];
    this.ripples.clear();
  }

  /** Is a shield with this key up (or collapsing) in memory? (A wall whose phase ended still needs its collapse drawn.) */
  knows(key: string): boolean {
    const m = this.memos.get(key);
    return m !== undefined && (m.share > 0 || m.collapseAt !== null || m.shatterAt !== null);
  }

  /** Live ripples and facets (Magitech R1b), for tests and the frame budget. */
  rippleCounts(): { readonly ripples: number; readonly facets: number } {
    return { ripples: this.ripples.count(), facets: this.ripples.facets.count() };
  }

  /** Live effect counts, for tests and the frame budget. */
  counts(): { readonly bodies: number; readonly impacts: number; readonly pieces: number; readonly sparks: number } {
    let impacts = 0;
    for (const m of this.memos.values()) impacts += m.impacts.length;
    return { bodies: this.memos.size, impacts, pieces: this.pieces.length, sparks: this.sparks.length };
  }

  private memo(key: string): Memo {
    let m = this.memos.get(key);
    if (!m) {
      m = { share: Number.NaN, standing: 0, impacts: [], knitAt: null, collapseAt: null, collapseBright: false, shatterAt: null, seen: this.now, born: this.now, lastAngle: null, lastImpact: -Infinity, lastGlance: -Infinity, knitted: new Map(), seed: keySeed(key) };
      this.memos.set(key, m);
    }
    return m;
  }

  /** May this effect take the top tone? Claims the flash if so (at most three a second anywhere). */
  private claimFlash(): boolean {
    if (!flashAllowed(this.lastFlash, this.now)) return false;
    this.lastFlash = this.now;
    return true;
  }

  /** A shield took a hit from direction `angle` (radians, screen axes, from the hull toward the shooter). */
  impact(key: string, angle: number, size: ImpactSize): void {
    if (!Number.isFinite(angle)) return;
    const m = this.memo(key);
    if (this.now - m.lastImpact < IMPACT_GAP_MS) return;
    let total = 0;
    for (const x of this.memos.values()) total += x.impacts.length;
    if (total >= SHIELD_CAPS.impacts) return;
    m.lastImpact = this.now;
    if (m.impacts.length >= SHIELD_CAPS.impactsPerBody) m.impacts.shift();
    m.impacts.push({ angle, size, born: this.now, bright: this.claimFlash() });
    m.lastAngle = angle;
    // Magitech R1b: the hit sends a ripple across the ward's shell (drawn unless Screen effects are off).
    this.ripples.spawn(key, angle, false, this.now);
  }

  /**
   * Plating turned a hit aside (no bubble): a glint on the plate at the hull edge facing `angle` and a few sparks
   * glancing off along the plate. `radius` is the hull's half-size.
   */
  glance(key: string, x: number, y: number, angle: number, radius: number): void {
    if (!Number.isFinite(angle) || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const m = this.memo(key);
    if (this.now - m.lastGlance < GLANCE_GAP_MS) return;
    m.lastGlance = this.now;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (this.glances.length >= SHIELD_CAPS.glances) this.glances.shift();
    this.glances.push({ x: px, y: py, angle, born: this.now });
    // Sparks skim off sideways (a ricochet), not back at the shooter: a fixed fan per side, no randomness.
    const fan = [1.15, -1.2, 0.7, -0.6, 1.45];
    for (const [i, off] of fan.entries()) {
      if (this.sparks.length >= SHIELD_CAPS.sparks) break;
      const a = angle + off;
      const speed = 70 + ((m.seed + i * 29 + Math.floor(this.now)) % 4) * 9;
      this.sparks.push({ x: px, y: py, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, born: this.now, life: 210 + i * 35, colour: PLATE_SPARKS[i % 2]! });
    }
  }

  /**
   * Advance the clock by `dt` ms (0 while paused), draw every body, then the pieces and sparks. `back` takes what lies
   * behind the hulls (the far side of a ward's ripples, far facets, the idle shimmer); without one it all goes to `sink`.
   */
  frame(sink: PixelSink, bodies: readonly ShieldBody[], dt: number, opts: ShieldFrameOptions, light: LightSink | null = null, back: PixelSink | null = null): void {
    this.now += Math.max(0, Number.isFinite(dt) ? dt : 0);
    this.front = sink;
    this.back = back ?? sink;
    for (const b of bodies) this.body(sink, b, opts, light);
    if (!opts.minimal) this.ripples.facets.draw(this.rings, this.now, opts.still);
    this.ripples.sweep(this.now);
    this.drawPieces(sink, opts);
    this.drawSparks(sink, opts);
    this.drawGlances(sink, opts);
    // Ships gone for a while are forgotten.
    for (const [key, m] of this.memos) if (this.now - m.seen > 3000) this.memos.delete(key);
  }

  private body(sink: PixelSink, b: ShieldBody, opts: ShieldFrameOptions, light: LightSink | null): void {
    const m = this.memo(b.key);
    m.seen = this.now;
    const share = Number.isFinite(b.share) ? Math.max(0, Math.min(1, b.share)) : 0;
    const { rx, ry } = b.axes ?? bubbleAxes(b.w, b.h, b.margin);
    const shape = bubbleShape(rx, ry, b.heading);
    const n = segmentCount(bubbleShape(rx, ry, 0).rim.length);
    const standing = standingSegments(share, n);
    const ramp = SHIELD_RAMP[b.side];
    const dot = (tone: number, x: number, y: number): void => {
      if (tone >= 0) sink.fill(ramp[Math.min(4, tone)]!, b.x + x, b.y + y, 1, 1);
    };
    // Charge changes: a collapse at zero; knitting from zero; segments dropping out or knitting back in between.
    if (Number.isNaN(m.share)) {
      m.share = share;
      m.standing = standing;
    } else {
      if (m.share > 0 && share <= 0) this.collapse(b, shape, m, opts);
      else if (m.share <= 0 && share > 0) {
        m.knitAt = this.now;
        m.shatterAt = null;
        m.knitted.clear();
      } else if (share > 0 && standing !== m.standing && !b.wall) {
        const order = segmentOrder(n);
        if (standing < m.standing) for (let r = standing; r < m.standing; r++) this.breakSegment(b, shape, order[r]!, n, opts);
        else for (let r = m.standing; r < standing; r++) m.knitted.set(order[r]!, this.now);
      }
      m.share = share;
      m.standing = standing;
    }
    const mode = shieldMode(share);
    if (m.shatterAt !== null && this.now >= m.shatterAt) {
      m.shatterAt = null;
      this.shatter(b, shape, m, opts);
    }
    // The collapse's first step: the whole lattice shows at once, then breaks (the pieces fly from the next step).
    if (m.collapseAt !== null) {
      const age = this.now - m.collapseAt;
      if (age < STEP_MS) {
        const top = m.collapseBright ? 4 : 3;
        for (const p of shape.band) {
          if (p.depth === 0) dot(opts.minimal ? 3 : top, p.x, p.y);
          else if (!opts.minimal && p.depth < 3 && latticeOn(b.pattern, p.x, p.y)) dot(3, p.x, p.y);
        }
      }
      if (age < STEP_MS * 3) light?.(b.x, b.y, Math.max(rx, ry) * 2 + 16, age < STEP_MS ? 0.8 : 0.45);
      else m.collapseAt = null;
    }
    if (mode !== 'down' && (b.rest || b.wall === true)) {
      if (mode === 'up' || b.wall === true) this.drawRest(b, shape, share, opts, m, dot);
      else this.drawLow(b, shape, n, standing, opts, m, dot);
    }
    if (m.knitAt !== null) this.drawKnit(b, shape, opts, m, dot);
    // A fresh hit shows the whole bubble for a moment, dotted (so it reads as a shield round the hull, not a spark).
    let shell = -1;
    for (const imp of m.impacts) shell = Math.max(shell, impactFrame(this.now - imp.born, imp.size, { still: opts.still, minimal: opts.minimal, bright: false })?.shell ?? -1);
    if (shell >= 1 && mode !== 'down') for (let i = 0; i < shape.rim.length; i += 2) dot(shell, shape.rim[i]!.x, shape.rim[i]!.y);
    m.impacts = m.impacts.filter((imp) => this.drawImpact(b, shape, imp, opts, light, dot, sink));
    if (opts.minimal) return;
    // Magitech R1b: the idle shimmer while the ward holds (behind the hull), then each hit's ripple over the shell.
    if (mode === 'up' && b.rest && b.wall !== true) this.drawShimmer(b, shape, opts, m);
    const g = this.geo;
    g.x = b.x;
    g.y = b.y;
    g.rx = rx;
    g.ry = ry;
    g.heading = b.heading;
    g.ramp = ramp;
    g.broken = b.side === 'red' || b.side === 'green';
    g.glint = b.side === 'ours';
    this.ripples.draw(this.rings, b.key, g, this.now, opts.still);
  }

  /**
   * The idle shimmer (Magitech R1b): every few seconds a band of the light tone travels across the lattice, from the
   * light's side to the other, behind the hull (so the hull reads): light front, mid then dark behind it, lattice pixels only. Off under
   * Reduce motion.
   */
  private drawShimmer(b: ShieldBody, shape: BubbleShape, opts: ShieldFrameOptions, m: Memo): void {
    const extent = Math.max(shape.rx, shape.ry);
    const front = shimmerFront(this.now - m.born, extent, opts.still);
    if (front === null) return;
    // The light direction as lightDirection gives it, without a new array each frame.
    const sm = Math.hypot(opts.sun[0], opts.sun[1]);
    const lx = sm > 0.05 ? opts.sun[0] / sm : -Math.SQRT1_2;
    const ly = sm > 0.05 ? opts.sun[1] / sm : -Math.SQRT1_2;
    const ramp = SHIELD_RAMP[b.side];
    for (const p of shape.band) {
      if (p.depth === 0 || !latticeOn(b.pattern, p.x, p.y)) continue;
      const s = -(p.x * lx + p.y * ly);
      if (s > front || s <= front - 4) continue;
      this.back.fill(ramp[s > front - 1.5 ? 3 : s > front - 3 ? 2 : 1]!, b.x + p.x, b.y + p.y, 1, 1);
    }
  }

  /** At rest: a sparse crescent on the star's side (wider when fuller) and a short glint running round the rim. */
  private drawRest(b: ShieldBody, shape: BubbleShape, share: number, opts: ShieldFrameOptions, m: Memo, dot: (tone: number, x: number, y: number) => void): void {
    const rim = shape.rim;
    const [lx, ly] = lightDirection(opts.sun);
    const thr = crescentThreshold(share);
    const wall = b.wall === true;
    for (let i = 0; i < rim.length; i++) {
      const p = rim[i]!;
      const lit = Math.cos(p.a) * lx + Math.sin(p.a) * ly >= thr;
      // A wall holds a whole dark ring (the fight's mechanic must read); a ship's bubble only its crescent, every other pixel.
      if (wall) dot(lit && i % 2 === 0 ? 2 : 1, p.x, p.y);
      else if (lit && i % 2 === 0) dot(1, p.x, p.y);
    }
    if (opts.minimal || rim.length === 0) return;
    const len = glintLength(share) + (wall ? 2 : 0);
    const start = opts.still ? rimIndex(rim, Math.atan2(ly, lx)) : (Math.floor(this.now / GLINT_STEP_MS) * 2 + m.seed) % rim.length;
    for (let k = 0; k < len; k++) {
      const p = rim[(start - k + rim.length * 2) % rim.length]!;
      dot(k === 0 ? (wall ? 3 : 2) : k < 2 ? 2 : 1, p.x, p.y);
    }
  }

  /** Under 30%: the rim cut into segments with gaps, the missing ones dropped out, the weakest blinking; knitted ones flare. */
  private drawLow(b: ShieldBody, shape: BubbleShape, n: number, standing: number, opts: ShieldFrameOptions, m: Memo, dot: (tone: number, x: number, y: number) => void): void {
    const rim = shape.rim;
    const order = segmentOrder(n);
    const rank = new Array<number>(n);
    order.forEach((seg, r) => (rank[seg] = r));
    const segs = rim.map((p) => segmentAt(p.a, b.heading, n));
    for (let i = 0; i < rim.length; i++) {
      const seg = segs[i]!;
      const r = rank[seg]!;
      if (r >= standing) continue;
      const prev = segs[(i - 1 + rim.length) % rim.length]!;
      if (prev !== seg) continue;
      const knitAge = m.knitted.has(seg) ? this.now - m.knitted.get(seg)! : Infinity;
      if (knitAge < STEP_MS * 4) {
        // Knitted back in: a stepped flare down the ramp, then it settles.
        dot(knitAge < STEP_MS * 2 ? 3 : 2, rim[i]!.x, rim[i]!.y);
        continue;
      }
      if (knitAge !== Infinity) m.knitted.delete(seg);
      if (!segmentLit(r, standing, this.now, seg, opts.still)) continue;
      const next = segs[(i + 1) % rim.length]!;
      const prev2 = segs[(i - 2 + rim.length) % rim.length]!;
      dot(next !== seg || prev2 !== seg ? 2 : 1, rim[i]!.x, rim[i]!.y);
    }
  }

  /** From zero: a stitch runs round the hull from the star's side both ways, then the rim holds a beat and settles. */
  private drawKnit(b: ShieldBody, shape: BubbleShape, opts: ShieldFrameOptions, m: Memo, dot: (tone: number, x: number, y: number) => void): void {
    const p = knitProgress(this.now - m.knitAt!);
    if (p === null || opts.minimal) {
      m.knitAt = null;
      return;
    }
    const rim = shape.rim;
    if (opts.still) {
      // No sweep: the whole rim stitched at once, every other pixel.
      for (let i = 0; i < rim.length; i += 2) dot(p < 0.6 ? 2 : 1, rim[i]!.x, rim[i]!.y);
      return;
    }
    const [lx, ly] = lightDirection(opts.sun);
    const s0 = rimIndex(rim, Math.atan2(ly, lx));
    const front = Math.round(p * Math.ceil(rim.length / 2));
    for (let i = 0; i < rim.length; i++) {
      const d = loopDistance(i, s0, rim.length);
      const q = rim[i]!;
      if (p >= 1) {
        // Closed: one beat of the whole rim, two tones blended with ordered dither.
        dot(bayer4(b.x + q.x, b.y + q.y) < 8 ? 2 : 1, q.x, q.y);
        continue;
      }
      if (d > front) continue;
      if (d >= front - 1) dot(3, q.x, q.y);
      else if (d >= front - 4) dot(2, q.x, q.y);
      else if (i % 2 === 0) dot(1, q.x, q.y);
    }
  }

  /** One impact: the lattice patch where it struck, the core, and the ripple along the rim. False once it is over. */
  private drawImpact(b: ShieldBody, shape: BubbleShape, imp: Impact, opts: ShieldFrameOptions, light: LightSink | null, dot: (tone: number, x: number, y: number) => void, sink: PixelSink): boolean {
    const f = impactFrame(this.now - imp.born, imp.size, { still: opts.still, minimal: opts.minimal, bright: imp.bright });
    if (f === null || shape.rim.length === 0) return false;
    const rim = shape.rim;
    const i0 = rimIndex(rim, imp.angle);
    const hit = rim[i0]!;
    // Big hulls (a boss's wall) get bigger patches, so a hit reads at the same share of the bubble.
    const radius = f.radius + Math.max(0, Math.floor((Math.min(shape.rx, shape.ry) - 20) / 8));
    if (f.step <= 1) light?.(b.x + hit.x, b.y + hit.y, 14 + radius * 3, imp.size === 'large' ? 0.6 : imp.size === 'medium' ? 0.45 : 0.3);
    for (const p of shape.band) {
      const d = Math.hypot(p.x - hit.x, p.y - hit.y);
      if (d > radius + 3) continue;
      if (f.core >= 0 && d <= (f.step === 0 ? 2.3 : 1.5)) {
        dot(f.core, p.x, p.y);
        continue;
      }
      // Whole cells light (their centre inside the patch), so the patch's edge is made of cells; line patterns clip by distance.
      const cell = latticeCell(b.pattern, p.x, p.y);
      const reach = cell === null ? d : Math.hypot(cell.x - hit.x, cell.y - hit.y);
      if (reach > radius + 0.5) continue;
      const on = p.depth === 0 || latticeOn(b.pattern, p.x, p.y);
      if (!on) {
        // The cells nearest the hit glow faintly inside while it is hot.
        if (cell !== null && f.core >= 0 && reach <= radius * 0.5) dot(1, p.x, p.y);
        continue;
      }
      let tone = f.tone - (reach > radius * 0.65 ? 1 : 0);
      if (f.blend && bayer4(b.x + p.x, b.y + p.y) >= 8) tone -= 1;
      if (tone >= 1) dot(tone, p.x, p.y);
    }
    // Our ward (Magitech R1): a prism glint on the point struck while the hit is fresh (not with Screen effects off).
    if (b.side === 'ours' && !opts.minimal && f.step <= 2) sink.fill(WARD_GLINT[Math.floor(imp.born / STEP_MS + f.step) % WARD_GLINT.length]!, b.x + hit.x, b.y + hit.y, 1, 1);
    // The ripple itself runs across the shell (Magitech R1b, src/render/ward-ripple.ts), not along the rim.
    return true;
  }

  /** At zero: the lattice flashes and the breaking ripple runs round the shell (Magitech R1b); then the rim shatters. */
  private collapse(b: ShieldBody, shape: BubbleShape, m: Memo, opts: ShieldFrameOptions): void {
    m.collapseAt = this.now;
    m.collapseBright = !opts.minimal && this.claimFlash();
    m.impacts = [];
    m.knitAt = null;
    // Magitech R1b: the breaking hit's bigger ripple runs round the whole shell and shatters into hexagon facets.
    this.ripples.dropHits(b.key);
    if (opts.minimal) return;
    const [lx, ly] = lightDirection(opts.sun);
    this.ripples.spawn(b.key, m.lastAngle ?? Math.atan2(ly, lx), true, this.now);
    // The rim flies apart once the ripple has run half way round (with its facets); under Reduce motion at once.
    if (opts.still) this.shatter(b, shape, m, opts);
    else m.shatterAt = this.now + RIPPLE.shatterMs;
  }

  /** The broken ward's rim: pieces cut at the segments fly outward, step down the ramp and dissolve; motes thrown wider. */
  private shatter(b: ShieldBody, shape: BubbleShape, m: Memo, opts: ShieldFrameOptions): void {
    const rim = shape.rim;
    const n = segmentCount(rim.length) * 2;
    const groups = new Map<number, { x: number; y: number }[]>();
    for (const p of rim) {
      const seg = segmentAt(p.a, b.heading, n);
      let g = groups.get(seg);
      if (!g) groups.set(seg, (g = []));
      g.push({ x: p.x, y: p.y });
    }
    for (const [seg, px] of groups) {
      if (this.pieces.length >= SHIELD_CAPS.pieces) break;
      const mid = px[px.length >> 1]!;
      const a = Math.atan2(mid.y, mid.x);
      const speed = opts.still ? 0 : 26 + ((seg * 37 + m.seed) % 5) * 7;
      // Each piece keeps its own pixels, drawn about its middle, so it flies as one shard.
      this.pieces.push({ px: px.map((p) => ({ x: p.x - mid.x, y: p.y - mid.y })), ox: b.x + mid.x, oy: b.y + mid.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, born: this.now, side: b.side });
    }
    if (opts.still) return;
    // A few bright motes thrown wider than the shards.
    for (let k = 0; k < 8 && this.sparks.length < SHIELD_CAPS.sparks; k++) {
      const a = (k / 8) * Math.PI * 2 + (m.seed % 7) * 0.1;
      const p = rim[rimIndex(rim, a)]!;
      const speed = 70 + (k % 3) * 18;
      this.sparks.push({ x: b.x + p.x, y: b.y + p.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, born: this.now, life: 260 + (k % 2) * 80, colour: SHIELD_RAMP[b.side][k % 2 ? 4 : 3]! });
    }
  }

  /** A low shield losing a segment: that piece drops off the rim, dim and short. */
  private breakSegment(b: ShieldBody, shape: BubbleShape, seg: number, n: number, opts: ShieldFrameOptions): void {
    if (opts.minimal || this.pieces.length >= SHIELD_CAPS.pieces) return;
    const px = shape.rim.filter((p) => segmentAt(p.a, b.heading, n) === seg);
    if (px.length === 0) return;
    const mid = px[px.length >> 1]!;
    const a = Math.atan2(mid.y, mid.x);
    const speed = opts.still ? 0 : 18;
    // Born three steps in, so it starts mid-ramp: a piece falling off, not a flash.
    this.pieces.push({ px: px.map((p) => ({ x: p.x - mid.x, y: p.y - mid.y })), ox: b.x + mid.x, oy: b.y + mid.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, born: this.now - STEP_MS * 4, side: b.side });
  }

  private drawPieces(sink: PixelSink, opts: ShieldFrameOptions): void {
    this.pieces = this.pieces.filter((piece) => {
      const age = this.now - piece.born;
      if (age >= SHATTER_MS) return false;
      // The collapse's first step is the whole-lattice flash; the shards fly from the next.
      if (age < STEP_MS) return true;
      const look = shatterTone(age);
      if (look.tone < 0) return false;
      const ramp = SHIELD_RAMP[piece.side];
      // Stepped motion: whole steps of flight, whole pixels.
      const t = opts.still ? 0 : (Math.floor(age / STEP_MS) * STEP_MS) / 1000;
      const ox = Math.round(piece.ox + piece.vx * t);
      const oy = Math.round(piece.oy + piece.vy * t);
      for (const p of piece.px) {
        const th = bayer4(p.x, p.y);
        if (look.dissolve > 0 && th < look.dissolve * 16) continue;
        const tone = look.blend && th >= 8 ? look.tone - 1 : look.tone;
        if (tone >= 1) sink.fill(ramp[Math.min(3, tone)]!, ox + p.x, oy + p.y, 1, 1);
      }
      return true;
    });
  }

  private drawSparks(sink: PixelSink, opts: ShieldFrameOptions): void {
    this.sparks = this.sparks.filter((s) => {
      const age = this.now - s.born;
      if (age >= s.life) return false;
      const t = opts.still ? 0 : age / 1000;
      const x = Math.round(s.x + s.vx * t);
      const y = Math.round(s.y + s.vy * t);
      sink.fill(s.colour, x, y, 1, 1);
      // A one-pixel trail behind it while it is fast.
      if (!opts.still && age < s.life * 0.6) sink.fill(PLATE_RAMP[2]!, Math.round(x - s.vx * 0.016), Math.round(y - s.vy * 0.016), 1, 1);
      return true;
    });
  }

  /** The plate's glint: a 5-pixel tick across the hit point (brightest in the middle), stepping down the steel ramp. */
  private drawGlances(sink: PixelSink, opts: ShieldFrameOptions): void {
    this.glances = this.glances.filter((g) => {
      const step = Math.floor((this.now - g.born) / STEP_MS);
      if (step > (opts.minimal ? 1 : 2)) return false;
      const tone = 4 - step;
      const tx = -Math.sin(g.angle);
      const ty = Math.cos(g.angle);
      for (const k of [-2, -1, 0, 1, 2]) {
        const t = k === 0 ? tone : Math.abs(k) === 1 ? tone - 1 : tone - 2;
        if (t >= 1) sink.fill(PLATE_RAMP[t]!, Math.round(g.x + tx * k), Math.round(g.y + ty * k), 1, 1);
      }
      if (step === 0) sink.fill(PLATE_SPARKS[1]!, Math.round(g.x + Math.cos(g.angle)), Math.round(g.y + Math.sin(g.angle)), 1, 1);
      return true;
    });
  }
}
