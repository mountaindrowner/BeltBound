import { SIM_HZ } from './clock.ts';
import type { BerthDef, BerthKind, Content, HullClass, StationDef } from './content-types.ts';
import { headingOf, normalizeAngle, type FlownShipState } from './flight.ts';
import type { GameEvent, GameState } from './state.ts';

/**
 * The docking sequence (M7-STATION-PILOT; owner 2026-12-04: "approach → a prompt to dock → autopilot docks, or you
 * dock by hand → the ship prepares and enters a specific entrance or docking connection. 3–5 seconds at most,
 * skippable"). Rules in docs/design/stations/README.md.
 *
 * Pure: a sequence is a few numbers fixed when it starts (where the ship was, the berth it is going to, how long each
 * part takes), and the ship's pose on any tick is a function of them and the tick. stepWorld moves the real ship along
 * it, so what is drawn is the ship flying, not a cut scene over a jump. Nothing here reads the clock or a random source.
 *
 * - **Autopilot** (the DOCK command, inside the station's dock reach): line up (fly a smooth path round the hull to the
 *   berth's mouth, the nose turning onto the berth's heading), enter (slow straight in to the berth point; a clamp or
 *   bay berth is crabbed into sideways, a hangar flown into nose first), lock (held still while the clamps take it).
 *   3 to 5 seconds from anywhere in the reach. Then docked, as the old instant dock was.
 * - **By hand:** flying slowly into a berth's capture zone (inside `captureRadius` of its mouth, the nose within
 *   `HAND.alignRad` of its heading, moving at `HAND.minSpeed` to `HAND.maxSpeed` and inward, within 75 degrees of the
 *   way from the mouth to the berth) starts the same enter and lock.
 * - **Undock:** release, out to the mouth the way it came in (a hangar or apron backs out on retros, then swings round),
 *   and the helm is the pilot's again. About 2 seconds. A `lane` berth (M7-STATION-01) is left forward instead, nose
 *   first, out of the lane's far end to its `exit`.
 * - **Skip:** `SkipDocking` (and a save) puts the ship at the sequence's end at once; the end state is the same.
 * - The pilot's stick is ignored while a sequence runs (the autopilot has the helm, as at the wilds limit); every
 *   other command but a few harmless ones is refused with `docking` (`ALLOWED_WHILE_DOCKING`).
 * - A station with no berths takes ships at its apron: a berth made at the moment of docking on the side the ship
 *   comes from, just off the hull (`apronBerth`).
 */

/** Seconds of each part, and the speeds the line-up path is timed by. Ticks are whole: SIM_HZ a second. */
export const DOCKING = Object.freeze({
  /** The line-up flies its path at about this speed (world units a second), held to the bounds below. */
  lineupSpeed: 170,
  lineupMinTicks: Math.round(1.5 * SIM_HZ),
  lineupMaxTicks: Math.round(2.8 * SIM_HZ),
  /** The enter (mouth to berth) at about this speed. */
  enterSpeed: 70,
  enterMinTicks: Math.round(1.0 * SIM_HZ),
  enterMaxTicks: Math.round(1.7 * SIM_HZ),
  /** Clamps close and lock. */
  lockTicks: Math.round(0.5 * SIM_HZ),
  /** Undock: clamps open, then out at about `enterSpeed`, then (hangar, apron) the swing round. */
  releaseTicks: Math.round(0.4 * SIM_HZ),
  turnTicks: Math.round(0.7 * SIM_HZ),
  /** Moving out while it swings round, and the drift handed to the pilot at the end (world units, units a second). */
  turnDrift: 24,
  /** Margin kept clear of the hull by the line-up path, beyond the ship's own radius. */
  clearance: 14,
  /** An apron berth: this far off the hull, beyond the ship's radius; its mouth this far further out. */
  apronGap: 6,
  apronMouth: 46,
});

/** Flying in by hand (see the module note). */
export const HAND = Object.freeze({ maxSpeed: 45, minSpeed: 3, alignRad: (30 * Math.PI) / 180, inboundCos: Math.cos((75 * Math.PI) / 180) });

/** Commands that still go through while a sequence runs; every other is refused with `docking`. */
export const ALLOWED_WHILE_DOCKING: ReadonlySet<string> = new Set(['SkipDocking', 'SelectTarget', 'SetFiring', 'ResolveChoice', 'SetPilot', 'SetGunFireMode', 'PinMission', 'DismissLesson', 'SkipTutorial', 'ReplayTutorial', 'EndTutorialReplay', 'OpenComms']);

export type DockKind = BerthKind | 'apron';

/** A berth as the sequence uses it: world coordinates, fixed when the sequence starts. */
export interface DockBerth {
  /** The berth's content id, or null for an apron berth. */
  readonly id: string | null;
  readonly kind: DockKind;
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly mouthX: number;
  readonly mouthY: number;
  /** Where an undock takes the ship: the mouth, or a lane berth's exit (M7-STATION-01). */
  readonly outX: number;
  readonly outY: number;
}

/** A point of the line-up path and the tick it is passed (ticks from the sequence's start). */
interface PathKnot {
  readonly x: number;
  readonly y: number;
  /** Velocity there, world units per tick. */
  readonly vx: number;
  readonly vy: number;
  readonly t: number;
}

/**
 * A docking or undocking sequence under way (`GameState.docking`). Never saved: a save puts the ship at its end
 * (`settleDocking`), so the save format does not change.
 */
export interface DockSequence {
  readonly kind: 'dock' | 'undock';
  readonly station: string;
  /** `auto` from the DOCK command, `hand` flown into a capture zone; an undock is `auto`. */
  readonly mode: 'auto' | 'hand';
  readonly berth: DockBerth;
  readonly startTick: number;
  /** The ship's heading when it started (the line-up turns from it). */
  readonly fromHeading: number;
  /** The line-up path, mouth last (empty for a hand dock and an undock). */
  readonly path: readonly PathKnot[];
  /** Tick counts from the start at which each part ends. */
  readonly lineupEnd: number;
  readonly enterEnd: number;
  readonly lockEnd: number;
  /** Undock only: the ship's heading after it swung round (the berth's own heading when it does not). */
  readonly outHeading: number;
}

export type DockPhase = 'lineup' | 'enter' | 'lock' | 'release' | 'out' | 'turn' | 'done';

/** The ship's pose on a tick of a sequence. */
export interface DockPose {
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly phase: DockPhase;
  /** 0..1 through the current phase. */
  readonly u: number;
}

const TAU = Math.PI * 2;
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (v: number): number => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const lerpAngle = (a: number, b: number, t: number): number => normalizeAngle(a + normalizeAngle(b - a) * t);
const ticksFor = (distance: number, speed: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, Math.round((distance / speed) * SIM_HZ)));

/** Every circle of a station's hull in world coordinates: the main one first. */
export function stationCircles(st: Pick<StationDef, 'x' | 'y' | 'collisionRadius' | 'hull'>): { x: number; y: number; radius: number }[] {
  return [{ x: st.x, y: st.y, radius: st.collisionRadius }, ...st.hull.map((c) => ({ x: st.x + c.x, y: st.y + c.y, radius: c.r }))];
}

/**
 * The nearest open spot to a ship that lies inside a station's solid parts, or null when it is clear of them (touching
 * one is clear). Nothing in play puts a ship there: only a save from before that station was built out
 * (M7-STATION-PILOT), where the walls would close it in for good.
 */
export function clearOfStation(st: Pick<StationDef, 'x' | 'y' | 'collisionRadius' | 'hull'>, x: number, y: number, radius: number): { x: number; y: number } | null {
  const circles = stationCircles(st);
  const free = (px: number, py: number, gap: number): boolean => circles.every((c) => Math.hypot(px - c.x, py - c.y) >= c.radius + radius + gap);
  if (free(x, y, -4)) return null;
  // Rings of points, nearest first; the hull is finite, so one of them is open.
  for (let r = 10; ; r += 10)
    for (let i = 0; i < 32; i++) {
      const a = (i * Math.PI) / 16;
      const px = Math.round(x + Math.sin(a) * r);
      const py = Math.round(y + Math.cos(a) * r);
      if (free(px, py, 12)) return { x: px, y: py };
    }
}

/** How far a station's hull reaches from its centre (the farthest edge of any of its circles). */
export function hullReach(st: Pick<StationDef, 'collisionRadius' | 'hull'>): number {
  return Math.max(st.collisionRadius, ...st.hull.map((c) => Math.hypot(c.x, c.y) + c.r));
}

/** A content berth in world coordinates. */
export function worldBerth(st: Pick<StationDef, 'x' | 'y'>, b: BerthDef): DockBerth {
  const out = b.exit ?? { x: b.mouthX, y: b.mouthY };
  return { id: b.id, kind: b.kind, x: st.x + b.x, y: st.y + b.y, heading: b.heading, mouthX: st.x + b.mouthX, mouthY: st.y + b.mouthY, outX: st.x + out.x, outY: st.y + out.y };
}

/**
 * The berth a station gives a ship of `hullClass` at (x, y): of the berths that take its class, the one whose mouth is
 * nearest (ties: content order). A ship holding a rock (`holding`) is given a berth that takes rocks whole when the
 * station has one for its class (M7-STATION-02, the Foundry's Hopper); every other ship never is. Null when the station
 * has berths but none for this class (content forbids that).
 */
export function assignBerth(st: StationDef, hullClass: HullClass, x: number, y: number, holding = false): BerthDef | null {
  const takes = st.berths.filter((b) => b.classes.includes(hullClass));
  const rock = holding && takes.some((b) => b.takesRock);
  let best: BerthDef | null = null;
  let bestD = Infinity;
  for (const b of takes) {
    if (b.takesRock !== rock) continue;
    const d = Math.hypot(st.x + b.mouthX - x, st.y + b.mouthY - y);
    if (d < bestD) {
      best = b;
      bestD = d;
    }
  }
  return best;
}

/**
 * A berthless station's apron berth for a ship of radius `shipRadius` at (x, y): on the line from the station's centre
 * through the ship, just off the hull, the nose to the station; the mouth further out on the same line.
 */
export function apronBerth(st: Pick<StationDef, 'x' | 'y' | 'collisionRadius' | 'hull'>, shipRadius: number, x: number, y: number): DockBerth {
  const d = Math.hypot(x - st.x, y - st.y);
  // Straight below when the ship sits on the centre (never in play: the hull is solid).
  const ux = d > 1e-6 ? (x - st.x) / d : 0;
  const uy = d > 1e-6 ? (y - st.y) / d : 1;
  const r = hullReach(st) + shipRadius + DOCKING.apronGap;
  const heading = headingOf({ x: -ux, y: -uy });
  const mouthX = st.x + ux * (r + DOCKING.apronMouth);
  const mouthY = st.y + uy * (r + DOCKING.apronMouth);
  return { id: null, kind: 'apron', x: st.x + ux * r, y: st.y + uy * r, heading, mouthX, mouthY, outX: mouthX, outY: mouthY };
}

/**
 * The berth a sequence would use for this ship at this station now. Docked there and sitting in one of its berths, the
 * ship leaves by that berth (it may hold no rock now, having sold it in the berth that takes rocks).
 */
export function berthFor(content: Content, state: GameState, st: StationDef): DockBerth | null {
  const hull = content.hulls.get(state.hullId)!;
  if (st.berths.length === 0) return apronBerth(st, hull.collisionRadius, state.ship.x, state.ship.y);
  if (state.dockedAt === st.id) {
    const sits = st.berths.find((b) => b.classes.includes(hull.class) && Math.hypot(st.x + b.x - state.ship.x, st.y + b.y - state.ship.y) < 1);
    if (sits !== undefined) return worldBerth(st, sits);
  }
  const b = assignBerth(st, hull.class, state.ship.x, state.ship.y, state.systems.cradle !== null);
  return b === null ? null : worldBerth(st, b);
}

/** Whether the straight segment a-b passes within `r` of (cx, cy). */
function segmentNear(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, r: number): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : clamp01(((cx - ax) * dx + (cy - ay) * dy) / len2);
  return Math.hypot(ax + dx * t - cx, ay + dy * t - cy) < r;
}

/**
 * The line-up's waypoints from (x, y) to the mouth: straight when that clears the hull, else round it on a ring clear
 * of every circle, the shorter way, at most 50 degrees between waypoints.
 */
export function lineupWaypoints(st: Pick<StationDef, 'x' | 'y' | 'collisionRadius' | 'hull'>, shipRadius: number, x: number, y: number, mouthX: number, mouthY: number): { x: number; y: number }[] {
  const circles = stationCircles(st);
  const pad = shipRadius + DOCKING.clearance;
  const blocked = (ax: number, ay: number, bx: number, by: number): boolean => circles.some((c) => segmentNear(ax, ay, bx, by, c.x, c.y, c.radius + pad));
  if (!blocked(x, y, mouthX, mouthY)) return [{ x, y }, { x: mouthX, y: mouthY }];
  const ring = hullReach(st) + pad;
  const a0 = Math.atan2(y - st.y, x - st.x);
  const a1 = Math.atan2(mouthY - st.y, mouthX - st.x);
  const span = normalizeAngle(a1 - a0);
  const steps = Math.max(1, Math.ceil(Math.abs(span) / ((50 * Math.PI) / 180)));
  const points = [{ x, y }];
  // From the ring point beside the ship round to the one beside the mouth; the ship is never inside the ring's reach
  // of the hull, so each leg out to the ring and in to the mouth is radial and clear.
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (span * i) / steps;
    const r = Math.max(ring, i === 0 ? Math.hypot(x - st.x, y - st.y) : i === steps ? Math.hypot(mouthX - st.x, mouthY - st.y) : ring);
    const p = { x: st.x + Math.cos(a) * r, y: st.y + Math.sin(a) * r };
    const last = points[points.length - 1]!;
    if (Math.hypot(p.x - last.x, p.y - last.y) > 4) points.push(p);
  }
  const end = points[points.length - 1]!;
  if (Math.hypot(end.x - mouthX, end.y - mouthY) > 4) points.push({ x: mouthX, y: mouthY });
  else points[points.length - 1] = { x: mouthX, y: mouthY };
  return points;
}

/** Hermite point and velocity (per tick) between two knots at tick t. */
function hermite(a: PathKnot, b: PathKnot, t: number): { x: number; y: number; vx: number; vy: number } {
  const T = b.t - a.t;
  const s = T <= 0 ? 1 : clamp01((t - a.t) / T);
  const s2 = s * s;
  const s3 = s2 * s;
  const h00 = 2 * s3 - 3 * s2 + 1;
  const h10 = s3 - 2 * s2 + s;
  const h01 = -2 * s3 + 3 * s2;
  const h11 = s3 - s2;
  const x = h00 * a.x + h10 * a.vx * T + h01 * b.x + h11 * b.vx * T;
  const y = h00 * a.y + h10 * a.vy * T + h01 * b.y + h11 * b.vy * T;
  const d00 = 6 * s2 - 6 * s;
  const d10 = 3 * s2 - 4 * s + 1;
  const d01 = -6 * s2 + 6 * s;
  const d11 = 3 * s2 - 2 * s;
  const vx = T <= 0 ? 0 : (d00 * a.x + d10 * a.vx * T + d01 * b.x + d11 * b.vx * T) / T;
  const vy = T <= 0 ? 0 : (d00 * a.y + d10 * a.vy * T + d01 * b.y + d11 * b.vy * T) / T;
  return { x, y, vx, vy };
}

/** The enter's length, mouth to berth. */
const enterLength = (b: DockBerth): number => Math.hypot(b.x - b.mouthX, b.y - b.mouthY);
/** The way out's length, berth to the mouth (or a lane's exit), and its unit direction. */
const outLength = (b: DockBerth): number => Math.hypot(b.outX - b.x, b.outY - b.y);
const outDir = (b: DockBerth): { x: number; y: number } => {
  const len = outLength(b);
  return len > 0 ? { x: (b.outX - b.x) / len, y: (b.outY - b.y) / len } : { x: 0, y: 0 };
};

/**
 * Start a docking sequence. `auto`: from the ship's pose along the line-up, the enter and the lock. `hand`: the ship is
 * already at the mouth; the enter starts where it is. Pure; the caller has checked range and berth.
 */
export function dockSequence(st: StationDef, berth: DockBerth, ship: FlownShipState, shipRadius: number, tick: number, mode: 'auto' | 'hand'): DockSequence {
  const len = enterLength(berth);
  if (mode === 'hand') {
    const from = Math.hypot(berth.x - ship.x, berth.y - ship.y);
    const enterEnd = ticksFor(from, DOCKING.enterSpeed, DOCKING.enterMinTicks, DOCKING.enterMaxTicks);
    const start: PathKnot = { x: ship.x, y: ship.y, vx: 0, vy: 0, t: 0 };
    return { kind: 'dock', station: st.id, mode, berth, startTick: tick, fromHeading: ship.heading, path: [start], lineupEnd: 0, enterEnd, lockEnd: enterEnd + DOCKING.lockTicks, outHeading: berth.heading };
  }
  const points = lineupWaypoints(st, shipRadius, ship.x, ship.y, berth.mouthX, berth.mouthY);
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i]!.x, p.y - points[i]!.y));
  const total = lengths.reduce((a, b) => a + b, 0);
  const lineupEnd = ticksFor(total, DOCKING.lineupSpeed, DOCKING.lineupMinTicks, DOCKING.lineupMaxTicks);
  const enterTicks = ticksFor(len, DOCKING.enterSpeed, DOCKING.enterMinTicks, DOCKING.enterMaxTicks);
  // Knot times by share of the path's length; velocities per tick.
  const times: number[] = [0];
  let run = 0;
  for (const l of lengths) {
    run += l;
    times.push(total > 0 ? (run / total) * lineupEnd : lineupEnd);
  }
  // The enter eases out from the speed it arrives at: 2 x its length over its time (the start slope of 1 - (1 - u)^2).
  const inSpeed = len > 0 ? (2 * len) / enterTicks : 0;
  const ex = len > 0 ? (berth.x - berth.mouthX) / len : 0;
  const ey = len > 0 ? (berth.y - berth.mouthY) / len : 0;
  // The ship's own drift carries into the path at first (held to the path's own pace, so a fast ship does not loop).
  const pace = total / Math.max(1, lineupEnd);
  const v0 = Math.hypot(ship.vx, ship.vy) / SIM_HZ;
  const k0 = v0 > pace * 1.2 && v0 > 0 ? (pace * 1.2) / v0 : 1;
  const path: PathKnot[] = points.map((p, i) => {
    if (i === 0) return { x: p.x, y: p.y, vx: (ship.vx / SIM_HZ) * k0, vy: (ship.vy / SIM_HZ) * k0, t: 0 };
    if (i === points.length - 1) return { x: p.x, y: p.y, vx: ex * inSpeed, vy: ey * inSpeed, t: times[i]! };
    const prev = points[i - 1]!;
    const next = points[i + 1]!;
    const dt = times[i + 1]! - times[i - 1]!;
    return { x: p.x, y: p.y, vx: dt > 0 ? (next.x - prev.x) / dt : 0, vy: dt > 0 ? (next.y - prev.y) / dt : 0, t: times[i]! };
  });
  const enterEnd = lineupEnd + enterTicks;
  return { kind: 'dock', station: st.id, mode, berth, startTick: tick, fromHeading: ship.heading, path, lineupEnd, enterEnd, lockEnd: enterEnd + DOCKING.lockTicks, outHeading: berth.heading };
}

/** Start an undocking sequence out of `berth` (the ship is placed in it first). */
export function undockSequence(stationId: string, berth: DockBerth, tick: number): DockSequence {
  const len = outLength(berth);
  const out = ticksFor(len, DOCKING.enterSpeed, DOCKING.enterMinTicks, DOCKING.enterMaxTicks);
  const swings = berth.kind === 'hangar' || berth.kind === 'apron';
  const lineupEnd = DOCKING.releaseTicks;
  const enterEnd = lineupEnd + out;
  return { kind: 'undock', station: stationId, mode: 'auto', berth, startTick: tick, fromHeading: berth.heading, path: [], lineupEnd, enterEnd, lockEnd: enterEnd + (swings ? DOCKING.turnTicks : 0), outHeading: swings ? normalizeAngle(berth.heading + Math.PI) : berth.heading };
}

/** Ticks from start to finish. */
export const sequenceTicks = (seq: DockSequence): number => seq.lockEnd;

/** The ship's pose `k` ticks into a sequence (clamped to its span). */
export function dockPose(seq: DockSequence, k: number): DockPose {
  const b = seq.berth;
  const t = Math.max(0, Math.min(seq.lockEnd, k));
  if (seq.kind === 'dock') {
    if (t < seq.lineupEnd && seq.path.length > 1) {
      let i = 0;
      while (i < seq.path.length - 2 && t > seq.path[i + 1]!.t) i++;
      const p = hermite(seq.path[i]!, seq.path[i + 1]!, t);
      const u = t / seq.lineupEnd;
      // The nose follows the path at first, then turns onto the berth's heading by the mouth.
      const moving = Math.hypot(p.vx, p.vy) > 0.05;
      const along = moving ? headingOf({ x: p.vx, y: p.vy }) : seq.fromHeading;
      const h1 = lerpAngle(seq.fromHeading, along, smooth(u / 0.3));
      return { x: p.x, y: p.y, heading: lerpAngle(h1, b.heading, smooth((u - 0.45) / 0.55)), phase: 'lineup', u };
    }
    const start = seq.path[seq.path.length - 1] ?? { x: b.mouthX, y: b.mouthY };
    const startHeading = seq.path.length > 1 ? b.heading : seq.fromHeading;
    if (t < seq.enterEnd) {
      const u = (t - seq.lineupEnd) / Math.max(1, seq.enterEnd - seq.lineupEnd);
      const e = 1 - (1 - u) * (1 - u);
      return { x: lerp(start.x, b.x, e), y: lerp(start.y, b.y, e), heading: lerpAngle(startHeading, b.heading, smooth(u / 0.6)), phase: 'enter', u };
    }
    const u = (t - seq.enterEnd) / Math.max(1, seq.lockEnd - seq.enterEnd);
    return { x: b.x, y: b.y, heading: b.heading, phase: t >= seq.lockEnd ? 'done' : 'lock', u };
  }
  if (t < seq.lineupEnd) return { x: b.x, y: b.y, heading: b.heading, phase: 'release', u: t / Math.max(1, seq.lineupEnd) };
  if (t < seq.enterEnd) {
    const u = (t - seq.lineupEnd) / Math.max(1, seq.enterEnd - seq.lineupEnd);
    const e = smooth(u);
    return { x: lerp(b.x, b.outX, e), y: lerp(b.y, b.outY, e), heading: b.heading, phase: 'out', u };
  }
  const span = seq.lockEnd - seq.enterEnd;
  const u = span > 0 ? (t - seq.enterEnd) / span : 1;
  const o = outDir(b);
  const drift = span > 0 ? DOCKING.turnDrift * u : 0;
  return { x: b.outX + o.x * drift, y: b.outY + o.y * drift, heading: lerpAngle(b.heading, seq.outHeading, smooth(u)), phase: t >= seq.lockEnd ? 'done' : 'turn', u };
}

/** The flown ship on tick `k` of a sequence: the pose, a velocity read from the tick before, a throttle for the engines. */
export function sequenceShip(seq: DockSequence, k: number, previous: FlownShipState): FlownShipState {
  const now = dockPose(seq, k);
  const was = dockPose(seq, k - 1);
  const vx = (now.x - was.x) * SIM_HZ;
  const vy = (now.y - was.y) * SIM_HZ;
  const spin = normalizeAngle(now.heading - was.heading) * SIM_HZ;
  // Engines read the push along the nose: lit through the line-up, a touch on the enter, off at lock and on retros.
  const throttle = now.phase === 'lineup' ? 0.55 : now.phase === 'enter' ? 0.12 : now.phase === 'turn' ? 0.3 : 0;
  // `+ 0` turns -0 into 0 (a save writes no -0).
  return { ...previous, x: now.x + 0, y: now.y + 0, vx: vx + 0, vy: vy + 0, heading: normalizeAngle(now.heading) + 0, throttle, spin: spin + 0 };
}

/** The pose a finished sequence leaves the ship in (docked in the berth, or just out of it with the drift). */
export function finalShip(seq: DockSequence, previous: FlownShipState): FlownShipState {
  const end = dockPose(seq, seq.lockEnd);
  if (seq.kind === 'dock') return { ...previous, x: end.x + 0, y: end.y + 0, vx: 0, vy: 0, heading: normalizeAngle(end.heading) + 0, throttle: 0, spin: 0 };
  const o = outDir(seq.berth);
  return { ...previous, x: end.x + 0, y: end.y + 0, vx: o.x * DOCKING.turnDrift + 0, vy: o.y * DOCKING.turnDrift + 0, heading: normalizeAngle(end.heading) + 0, throttle: 0, spin: 0 };
}

/**
 * Whether the ship flying by hand has just come into a berth's capture zone (the first such berth, content order), or
 * null. `from` is where the ship was a tick ago; with it, a ship already in the zone then is not caught.
 */
export function handCapture(content: Content, state: GameState, stations: readonly StationDef[], from: { readonly x: number; readonly y: number } | null = null): { station: StationDef; berth: BerthDef } | null {
  const ship = state.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed < HAND.minSpeed || speed > HAND.maxSpeed) return null;
  const cls = content.hulls.get(state.hullId)?.class;
  if (cls === undefined) return null;
  for (const st of stations) {
    for (const b of st.berths) {
      if (!b.classes.includes(cls)) continue;
      // A berth that takes rocks whole takes only a ship holding one.
      if (b.takesRock && state.systems.cradle === null) continue;
      if (Math.hypot(st.x + b.mouthX - ship.x, st.y + b.mouthY - ship.y) > b.captureRadius) continue;
      // Coming into the mouth's zone, not starting in it: a ship that has just left a berth ends its undock inside the
      // zone, and turning round to fly off past the station must not pull it back in (M7-STATION-02).
      if (from !== null && Math.hypot(st.x + b.mouthX - from.x, st.y + b.mouthY - from.y) <= b.captureRadius) continue;
      if (Math.abs(normalizeAngle(ship.heading - b.heading)) > HAND.alignRad) continue;
      // Going in, not coming out: the ship's way points from the mouth toward the berth (a ship that has just left
      // the berth sits in the mouth, nose on, moving out).
      const inX = b.x - b.mouthX;
      const inY = b.y - b.mouthY;
      if ((ship.vx * inX + ship.vy * inY) / (Math.hypot(inX, inY) * speed) < HAND.inboundCos) continue;
      return { station: st, berth: b };
    }
  }
  return null;
}

/** The phase a running sequence is in now (for views and sounds), or null. */
export function dockingPhase(state: Pick<GameState, 'docking' | 'tick'>): DockPose | null {
  return state.docking === null ? null : dockPose(state.docking, state.tick - state.docking.startTick);
}

/** The event that marks a phase starting, for sounds and the render (door, clamps, lock). */
export function phaseEvents(seq: DockSequence, k: number, events: GameEvent[]): void {
  if (seq.kind === 'dock') {
    if (k === Math.max(1, seq.lineupEnd)) events.push({ type: 'DockingPhase', station: seq.station, berth: seq.berth.id, phase: 'enter' });
    if (k === seq.enterEnd) events.push({ type: 'DockingPhase', station: seq.station, berth: seq.berth.id, phase: 'lock' });
  } else {
    if (k === seq.lineupEnd) events.push({ type: 'DockingPhase', station: seq.station, berth: seq.berth.id, phase: 'out' });
    if (k === seq.enterEnd && seq.lockEnd > seq.enterEnd) events.push({ type: 'DockingPhase', station: seq.station, berth: seq.berth.id, phase: 'turn' });
  }
}

/**
 * Content checks for a station's berths (src/content/load.ts): ids, every flown class taken (a berth that takes rocks
 * whole does not count), the mouth and berth inside the dock reach, and each mouth clear of the hull by the widest ship
 * of its classes, so it can be flown into by hand.
 */
export function berthProblems(st: StationDef, widestByClass: Readonly<Partial<Record<HullClass, number>>>): string[] {
  const out: string[] = [];
  if (st.berths.length === 0) return out;
  const seen = new Set<string>();
  for (const b of st.berths) {
    if (seen.has(b.id)) out.push(`${st.id}: berth ${b.id} twice`);
    seen.add(b.id);
    if (new Set(b.classes).size !== b.classes.length) out.push(`${b.id}: a class listed twice`);
    if (Math.hypot(b.mouthX, b.mouthY) > st.dockRadius) out.push(`${b.id}: its mouth is outside the dock reach of ${st.id}`);
    if (Math.hypot(b.x, b.y) > st.dockRadius) out.push(`${b.id}: it lies outside the dock reach of ${st.id}`);
    if (Math.hypot(b.mouthX - b.x, b.mouthY - b.y) < 10) out.push(`${b.id}: its mouth is on the berth`);
    if (!Number.isFinite(b.heading) || Math.abs(b.heading) > Math.PI + 1e-9 || Math.abs(b.heading) > TAU) out.push(`${b.id}: bad heading`);
    const widest = Math.max(0, ...b.classes.map((c) => widestByClass[c] ?? 0));
    const circles = stationCircles({ x: 0, y: 0, collisionRadius: st.collisionRadius, hull: st.hull });
    for (const c of circles) {
      if (Math.hypot(b.mouthX - c.x, b.mouthY - c.y) < c.radius + widest) out.push(`${b.id}: its mouth is not clear of the hull for a ship of radius ${widest}`);
    }
    // A lane berth (M7-STATION-01) is left forward: its exit lies past the berth on the far side from the mouth, in
    // reach and clear of the hull. No other kind has one.
    if ((b.kind === 'lane') !== (b.exit !== null)) out.push(`${b.id}: ${b.kind === 'lane' ? 'a lane berth needs an exit' : 'only a lane berth has an exit'}`);
    if (b.exit !== null) {
      const ex = b.exit;
      if (Math.hypot(ex.x, ex.y) > st.dockRadius) out.push(`${b.id}: its exit is outside the dock reach of ${st.id}`);
      if (Math.hypot(ex.x - b.x, ex.y - b.y) < 10) out.push(`${b.id}: its exit is on the berth`);
      if ((ex.x - b.x) * (b.x - b.mouthX) + (ex.y - b.y) * (b.y - b.mouthY) <= 0) out.push(`${b.id}: its exit is not past the berth from the mouth`);
      for (const c of circles) if (Math.hypot(ex.x - c.x, ex.y - c.y) < c.radius + widest) out.push(`${b.id}: its exit is not clear of the hull for a ship of radius ${widest}`);
    }
  }
  // A berth that takes rocks whole is given only to a ship holding one: every class needs another berth.
  for (const c of Object.keys(widestByClass) as HullClass[]) if (!st.berths.some((b) => !b.takesRock && b.classes.includes(c))) out.push(`${st.id}: no berth takes class ${c} ships`);
  return out;
}
