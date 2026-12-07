/**
 * The Quor chord field, drawn (M7-ALIEN-01; src/domain/chord.ts has the rules). Presentation only: everything here is
 * read from the tick, the sector's bells and the struck flags, through the same functions the simulation runs
 * (`ringRadius`, `nodesInto`, `nextNode`, `standingNode`); nothing touches game state.
 *
 * The 3D model (art/style/depth-and-shapes.md): each ring is a circle on the tilted plane (y squashed by FIELD_TILT),
 * so it is an ellipse round the bell. Its far half (the upper arc) is a tone darker, broken every other segment and
 * drawn on the back layer, behind the bell-ships; its near half is drawn on the front layer, over them and under the
 * ship. Rings are one pixel thin, in the Quor lilac ramp (`quor-violet`, never our magic violet), with two gaps that
 * turn slowly; young rings are bright and they dim as they spread, and they fade with distance from the player's ship
 * (a tone darker past 180 units, dotted past 360), so in a fight the field reads round you and stays quiet elsewhere.
 * Nodes are bright points with four short arms (the node the ship sits in throws long dotted arms past the hull, so it
 * reads under the ship); the next node is bracketed in the HUD's teal; the standing node (every
 * bell struck) carries an instrument marker; a bell struck sends two small dotted rings out from it.
 *
 * Reduce motion: a still pose. The rings stand at fixed radii (half the reach, and the full reach dotted) with fixed
 * gaps, fewer lines than the live field so a fight stays readable; nodes appear and go with the rule as before, drawn
 * as a still diamond with a bright core (the one the ship sits in keeps its long arms, which do not move); the
 * bracket, the standing node marker and the strike ring are drawn the same, without growing. The rule itself
 * (recharge, heat, the HUD tag) does not change.
 *
 * Pooled: the node buffers, the struck list and the strike pool are made once, and a frame allocates nothing (the next
 * node is read once per tick, not per frame).
 */
import { SIM_HZ } from '../domain/clock.ts';
import { beatIndex, FIELD_TILT, planeDistance } from '../domain/alien-field.ts';
import { bellBeat, bellOffset, bellReach, bellsIn, CHORD, isStruck, nextNode, nodesInto, ringRadius, ringsOut, standingNode } from '../domain/chord.ts';
import type { SectorDef } from '../domain/content-types.ts';

/** The Quor lilac ramp (art/style/palette.json `quor-violet`), dark to light. */
export const QUOR_LILAC = [0x352b54, 0x59458a, 0x8770c1, 0xbba5e5, 0xf1d9ff] as const;
/** The next node's brackets: the HUD's teal (`coolant-teal` 3). */
export const NODE_BRACKET = 0x74c5b3;

export const CHORD_FX = {
  /** Ring segment length (world pixels): a ring is drawn as straight steps this long. */
  segment: 4,
  /** The two gaps in every ring: their width (radians) and how fast they turn (radians a second). */
  gapWidth: 0.5,
  gapSpin: 0.35,
  /** Distance fade (plane units from the ship): a tone darker past `fadeNear`, dotted past `fadeFar`. */
  fadeNear: 180,
  fadeFar: 360,
  /** A node's arms (pixels), shortened in its last half second; the node the ship sits in reaches out past the hull. */
  arm: 5,
  heldArm: 30,
  /** A bell struck: two dotted rings out from it over this long (ms), from `strikeFrom` to `strikeTo` pixels. */
  strikeMs: 700,
  strikeFrom: 8,
  strikeTo: 42,
  /** At most this many strike rings at once (the pool). */
  strikes: 4,
  /** The most bells a sector can have for the struck list (more are drawn as not struck). */
  maxBells: 8,
} as const;

/** Where the drawing goes: two layers (behind the bells, and over them under the ship). */
export interface ChordSink {
  line(colour: number, x0: number, y0: number, x1: number, y1: number): void;
  fill(colour: number, x: number, y: number, w: number, h: number): void;
}

export interface ChordFrameInput {
  readonly sector: SectorDef;
  readonly flags: Readonly<Record<string, true>>;
  readonly tick: number;
  /** The share of the next tick already shown (0..1): rings grow smoothly between ticks. */
  readonly alpha: number;
  readonly shipX: number;
  readonly shipY: number;
  /** The camera's world view. */
  readonly viewX: number;
  readonly viewY: number;
  readonly viewW: number;
  readonly viewH: number;
  readonly still: boolean;
  readonly docked: boolean;
  readonly nowMs: number;
}

/** What the last frame drew (tests and the capture read it). */
export interface ChordStats {
  rings: number;
  segments: number;
  nodes: number;
  bracket: boolean;
  standing: boolean;
  strikes: number;
}

interface Strike {
  active: boolean;
  x: number;
  y: number;
  startMs: number;
}

export class ChordFx {
  readonly stats: ChordStats = { rings: 0, segments: 0, nodes: 0, bracket: false, standing: false, strikes: 0 };
  private readonly nodes = new Float64Array(CHORD.maxNodes * 3);
  private readonly struckNow: boolean[] = new Array<boolean>(CHORD_FX.maxBells).fill(false);
  private readonly struckOf = (i: number): boolean => this.struckNow[i] === true;
  private readonly pool: Strike[] = Array.from({ length: CHORD_FX.strikes }, () => ({ active: false, x: 0, y: 0, startMs: 0 }));
  /** The next node, read once per tick. */
  private nextTick = Number.NaN;
  private nextSector: SectorDef | null = null;
  private hasNext = false;
  private nextX = 0;
  private nextY = 0;
  /** The standing node, read when the flags change. */
  private standingFlags: Readonly<Record<string, true>> | null = null;
  private standingSector: SectorDef | null = null;
  private hasStanding = false;
  private standingX = 0;
  private standingY = 0;

  /** A bell was struck at (x, y): two small dotted rings go out from it. */
  strike(x: number, y: number, nowMs: number): void {
    let slot = this.pool.find((s) => !s.active);
    if (!slot) slot = this.pool.reduce((a, b) => (a.startMs <= b.startMs ? a : b));
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.startMs = nowMs;
  }

  /** Forget the strikes (a new sector). */
  reset(): void {
    for (const s of this.pool) s.active = false;
    this.nextTick = Number.NaN;
    this.standingFlags = null;
  }

  frame(f: ChordFrameInput, back: ChordSink, front: ChordSink): void {
    const st = this.stats;
    st.rings = 0;
    st.segments = 0;
    st.nodes = 0;
    st.bracket = false;
    st.standing = false;
    st.strikes = 0;
    if (f.docked) return;
    const bells = bellsIn(f.sector);
    if (bells.length === 0) return;
    for (let i = 0; i < CHORD_FX.maxBells; i++) this.struckNow[i] = i < bells.length && isStruck(f.flags, bells[i]!);
    const time = (f.tick + f.alpha) / SIM_HZ;
    // Rings.
    for (let bi = 0; bi < bells.length; bi++) {
      const b = bells[bi]!;
      const struck = this.struckOf(bi);
      if (f.still) {
        const reach = bellReach(b, struck);
        for (let j = 1; j <= 2; j++) this.ring(f, back, front, b.x, b.y, (reach * j) / 2, bi * 2 + j * 2.1, j === 2, false);
        continue;
      }
      const beat = bellBeat(b, struck);
      const newest = beatIndex(f.tick, beat, bellOffset(b));
      const grow = (f.alpha * CHORD.ringSpeed) / SIM_HZ;
      for (let k = 0; k < ringsOut(b, struck); k++) {
        const r = ringRadius(b, struck, f.tick, k);
        if (r < 0) continue;
        // Each ring keeps its own gaps as it grows (its beat number seeds them), turning slowly.
        const gap = bi * 2 + (newest - k) * 2.1 + time * CHORD_FX.gapSpin * (bi % 2 === 0 ? 1 : -1);
        this.ring(f, back, front, b.x, b.y, Math.min(bellReach(b, struck), r + grow), gap, false, true);
      }
    }
    // Nodes.
    const n = nodesInto(bells, this.struckOf, f.tick, this.nodes);
    for (let i = 0; i < n; i++) {
      const x = Math.round(this.nodes[i * 3]!);
      const y = Math.round(this.nodes[i * 3 + 1]!);
      const held = planeDistance(this.nodes[i * 3]! - f.shipX, this.nodes[i * 3 + 1]! - f.shipY) <= CHORD.nodeRadius;
      if (!this.inView(f, x, y, held ? CHORD_FX.heldArm : 12)) continue;
      const left = CHORD.nodeHoldTicks - (f.tick - this.nodes[i * 3 + 2]!);
      this.node(front, x, y, f.still, left, held);
      st.nodes++;
    }
    // The next node, bracketed.
    if (this.nextTick !== f.tick || this.nextSector !== f.sector) {
      this.nextTick = f.tick;
      this.nextSector = f.sector;
      const next = nextNode(f.sector, f.flags, f.tick, f.shipX, f.shipY);
      this.hasNext = next !== null;
      this.nextX = next?.x ?? 0;
      this.nextY = next?.y ?? 0;
    }
    if (this.hasNext && this.inView(f, this.nextX, this.nextY, 12)) {
      this.bracket(front, this.nextX, this.nextY);
      st.bracket = true;
    }
    // The standing node.
    if (this.standingFlags !== f.flags || this.standingSector !== f.sector) {
      this.standingFlags = f.flags;
      this.standingSector = f.sector;
      const s = standingNode(f.sector, f.flags);
      this.hasStanding = s !== null;
      this.standingX = s?.x ?? 0;
      this.standingY = s?.y ?? 0;
    }
    if (this.hasStanding && this.inView(f, this.standingX, this.standingY, 60)) {
      this.standing(front, this.standingX, this.standingY);
      st.standing = true;
    }
    // Strikes.
    for (const s of this.pool) {
      if (!s.active) continue;
      const age = f.nowMs - s.startMs;
      if (age < 0 || age > CHORD_FX.strikeMs) {
        s.active = false;
        continue;
      }
      const k = age / CHORD_FX.strikeMs;
      const tone = k < 0.4 ? 4 : k < 0.75 ? 3 : 2;
      if (f.still) this.dotted(front, s.x, s.y, 20, tone);
      else {
        const r = CHORD_FX.strikeFrom + (CHORD_FX.strikeTo - CHORD_FX.strikeFrom) * k;
        this.dotted(front, s.x, s.y, r, tone);
        this.dotted(front, s.x, s.y, Math.max(CHORD_FX.strikeFrom, r * 0.6), Math.max(1, tone - 1));
      }
      st.strikes++;
    }
  }

  private inView(f: ChordFrameInput, x: number, y: number, margin: number): boolean {
    return x >= f.viewX - margin && x <= f.viewX + f.viewW + margin && y >= f.viewY - margin && y <= f.viewY + f.viewH + margin;
  }

  /** One ring round (cx, cy) of plane radius r: near half on the front, far half darker and broken on the back. */
  private ring(f: ChordFrameInput, back: ChordSink, front: ChordSink, cx: number, cy: number, r: number, gap: number, dotted: boolean, live: boolean): void {
    const st = this.stats;
    // Quick cull: the ring's bounding box against the view.
    if (cx + r < f.viewX || cx - r > f.viewX + f.viewW || cy + r * FIELD_TILT < f.viewY || cy - r * FIELD_TILT > f.viewY + f.viewH) return;
    st.rings++;
    const steps = Math.max(16, Math.min(900, Math.ceil((2 * Math.PI * r) / CHORD_FX.segment)));
    const base = live ? (r < 60 ? 4 : r < 160 ? 3 : 2) : 2;
    const tau = 2 * Math.PI;
    const g0 = ((gap % tau) + tau) % tau;
    const g1 = (g0 + Math.PI) % tau;
    let px = Math.round(cx + r);
    let py = Math.round(cy);
    for (let i = 1; i <= steps; i++) {
      const a = (tau * i) / steps;
      const x = Math.round(cx + r * Math.cos(a));
      const y = Math.round(cy + r * FIELD_TILT * Math.sin(a));
      const am = (tau * (i - 0.5)) / steps;
      const x0 = px;
      const y0 = py;
      px = x;
      py = y;
      if (((am - g0 + tau) % tau) < CHORD_FX.gapWidth || ((am - g1 + tau) % tau) < CHORD_FX.gapWidth) continue;
      const mx = (x0 + x) / 2;
      const my = (y0 + y) / 2;
      if (!this.inView(f, mx, my, CHORD_FX.segment)) continue;
      const d = planeDistance(mx - f.shipX, my - f.shipY);
      const fade = d < CHORD_FX.fadeNear ? 0 : d < CHORD_FX.fadeFar ? 1 : 2;
      const far = Math.sin(am) < 0;
      if ((far || fade === 2 || dotted) && i % 2 === 1) continue;
      const tone = base - fade - (far ? 1 : 0);
      if (tone < (far ? 0 : 1)) continue;
      (far ? back : front).line(QUOR_LILAC[tone]!, x0 + 0.5, y0 + 0.5, x + 0.5, y + 0.5);
      st.segments++;
    }
  }

  /**
   * A node: a bright 3x3 core, four pixels round it and four short arms (a still diamond under Reduce motion). The node
   * the ship sits in also throws four long, dotted arms past the hull, so it reads under the ship.
   */
  private node(g: ChordSink, x: number, y: number, still: boolean, left: number, held: boolean): void {
    if (held) {
      for (let d = 8; d <= CHORD_FX.heldArm; d += 2) {
        const tone = d < 16 ? 4 : d < 24 ? 3 : 2;
        const dy = Math.round(d * 0.7);
        g.fill(QUOR_LILAC[tone], x - d, y, 1, 1);
        g.fill(QUOR_LILAC[tone], x + d, y, 1, 1);
        g.fill(QUOR_LILAC[tone], x, y - dy, 1, 1);
        g.fill(QUOR_LILAC[tone], x, y + dy, 1, 1);
      }
    }
    g.fill(QUOR_LILAC[4], x - 1, y - 1, 3, 3);
    g.fill(QUOR_LILAC[3], x - 2, y, 1, 1);
    g.fill(QUOR_LILAC[3], x + 2, y, 1, 1);
    g.fill(QUOR_LILAC[3], x, y - 2, 1, 1);
    g.fill(QUOR_LILAC[3], x, y + 2, 1, 1);
    if (still) {
      for (let k = 0; k <= 4; k++) {
        const dx = 4 - k;
        g.fill(QUOR_LILAC[2], x - dx, y - k, 1, 1);
        g.fill(QUOR_LILAC[2], x + dx, y - k, 1, 1);
        g.fill(QUOR_LILAC[2], x - dx, y + k, 1, 1);
        g.fill(QUOR_LILAC[2], x + dx, y + k, 1, 1);
      }
      return;
    }
    const arm = left > SIM_HZ / 2 ? CHORD_FX.arm : 3;
    for (let d = 3; d <= arm; d++) {
      const tone = d < arm ? 3 : 2;
      const dy = Math.round(d * 0.8);
      g.fill(QUOR_LILAC[tone], x - d, y, 1, 1);
      g.fill(QUOR_LILAC[tone], x + d, y, 1, 1);
      g.fill(QUOR_LILAC[tone], x, y - dy, 1, 1);
      g.fill(QUOR_LILAC[tone], x, y + dy, 1, 1);
    }
  }

  /** The next node: four teal corner brackets. */
  private bracket(g: ChordSink, x: number, y: number): void {
    const h = 9;
    const l = 4;
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sy = -1; sy <= 1; sy += 2) {
        const cx = x + sx * h;
        const cy = y + sy * h;
        g.fill(NODE_BRACKET, sx < 0 ? cx : cx - l + 1, cy, l, 1);
        g.fill(NODE_BRACKET, cx, sy < 0 ? cy : cy - l + 1, 1, l);
      }
    }
  }

  /** The standing node: an instrument marker round the seam (two dotted ellipses, four ticks and a bright core). */
  private standing(g: ChordSink, x: number, y: number): void {
    this.dotted(g, x, y, 40, 3);
    this.dotted(g, x, y, 46, 2);
    g.fill(QUOR_LILAC[4], x - 1, y - 1, 3, 3);
    for (let k = 1; k <= 2; k++) {
      g.fill(QUOR_LILAC[3], x - 1 - k, y, 1, 1);
      g.fill(QUOR_LILAC[3], x + 1 + k, y, 1, 1);
      g.fill(QUOR_LILAC[3], x, y - 1 - k, 1, 1);
      g.fill(QUOR_LILAC[3], x, y + 1 + k, 1, 1);
    }
    g.fill(QUOR_LILAC[4], x - 54, y, 6, 1);
    g.fill(QUOR_LILAC[4], x + 49, y, 6, 1);
    g.fill(QUOR_LILAC[4], x, y - 34, 1, 4);
    g.fill(QUOR_LILAC[4], x, y + 31, 1, 4);
  }

  /** A small dotted ring on the plane (every third step), for strikes and the standing node. */
  private dotted(g: ChordSink, x: number, y: number, r: number, tone: number): void {
    const steps = Math.max(12, Math.ceil((2 * Math.PI * r) / 3));
    for (let i = 0; i < steps; i++) {
      const a = (2 * Math.PI * i) / steps;
      g.fill(QUOR_LILAC[Math.max(0, Math.min(4, tone - (Math.sin(a) < 0 ? 1 : 0)))]!, Math.round(x + r * Math.cos(a)), Math.round(y + r * FIELD_TILT * Math.sin(a)), 1, 1);
    }
  }
}
