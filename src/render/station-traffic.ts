import type { SectorDef, StationDef } from '../domain/content-types.ts';
import { hullReach, stationCircles } from '../domain/docking.ts';

/**
 * Life round the stations (M6-WORLD-02; owner, 2026-11-30: "more life around them: traffic, drones and ships that
 * drift a little rather than being locked in place"). Render only: none of this is game state, none of it collides
 * or can be selected, and all of it is a pure function of the sector and the time, so it looks the same on every
 * visit and costs a few sums per sprite a frame.
 *
 * - **Lanes:** shuttles and haulers fly between each station and the sector's gates (the nearest three), one
 *   outbound and one inbound per lane, fading in at the gate (a jump) and out at the station (docking), with a slight
 *   sway across the lane. At a port (a station with berths, M7-STATION-PILOT) a lane starts inside a hangar bay: the
 *   shuttle comes out of the mouth (its door goes up for it), straight out over the apron, round the port's arms if
 *   the gate is behind them, and away; inbound the other way, into the bay under the roof. No fade at the port end.
 * - **Depth (M7-STATION-PILOT; owner, 2026-12-10: ships that "look like they're on the same surface"):** a lane ship
 *   far from its station is far below the play plane, coming up as it nears: `depth` 1 far to 0 near. The flight
 *   scene draws depth as a darker shade, a slower drift against the view and, past half, under the stations.
 * - **Drones:** small work drones circle each station just outside its hull. At a port they work instead (its own work,
 *   `PORT_WORK`, M7-STATION-02, or else the pilot's): shuttling
 *   between the tank farm and the container yard, and a tug runs between the heavy bay and the capital pier.
 * - **Berths:** two or three ships sit at berths round the station, bobbing and turning a little at anchor. The south
 *   side is left clear: it is the player's apron (docking, tows). At a port one heavy hull is moored under the heavy
 *   bay's arm (`berth` names it, so the scene can clear it for the player and close the clamps on it).
 *
 * Reduce motion: a still picture (the clock held at 0): everything is where it was, nothing moves or bobs.
 */

export interface TrafficSprite {
  readonly sprite: string;
  readonly x: number;
  readonly y: number;
  /** Radians, 0 = north (the sprites face north), as the ship's heading. */
  readonly heading: number;
  readonly alpha: number;
  /** 0 on the play plane, up to 1 far below it (lane ships far from their station). */
  readonly depth: number;
  /** A moored ship's berth (content id), when it sits in one. */
  readonly berth?: string;
  /** A lane ship at a port: the hangar it flies in and out of, and how far it is from that hangar's mouth now. */
  readonly bay?: { readonly id: string; readonly fromMouth: number };
}

interface Lane {
  readonly sprite: string;
  /** The station end and the gate end. */
  readonly ax: number;
  readonly ay: number;
  readonly bx: number;
  readonly by: number;
  /** The whole path, a first and b last (a port's lane bends out of its hangar and round its arms). */
  readonly pts: readonly (readonly [number, number])[];
  /** Seconds for one trip, and where in it this ship starts (0-1). */
  readonly seconds: number;
  readonly offset: number;
  /** Outbound flies a to b; inbound b to a. */
  readonly inbound: boolean;
  /** Whether it fades at the station end (it does not at a port: it goes in under the roof). */
  readonly fadeAtStation: boolean;
  /** Where depth starts (near the station) and is full (far), world units from the station's centre. */
  readonly cx: number;
  readonly cy: number;
  readonly near: number;
  /** At a port: the hangar berth the lane starts in, and its mouth in world units. */
  readonly bay?: { readonly id: string; readonly x: number; readonly y: number };
}

interface Orbit {
  readonly sprite: string;
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  readonly angle: number;
  /** Radians a second (negative: anticlockwise). */
  readonly rate: number;
}

interface Berth {
  readonly sprite: string;
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly phase: number;
  readonly berth?: string;
}

/** A work craft's run at a port: there and back along a path, no fading (it never leaves). */
interface Run {
  readonly sprite: string;
  readonly pts: readonly (readonly [number, number])[];
  readonly seconds: number;
  readonly offset: number;
}

export interface TrafficPlan {
  readonly lanes: readonly Lane[];
  readonly drones: readonly Orbit[];
  readonly berths: readonly Berth[];
  readonly runs: readonly Run[];
}

/** Lane ships cruise at this speed (world units a second): slower than the player, unhurried. */
export const LANE_SPEED = 46;
/** Lanes per station: to its nearest gates. */
export const MAX_LANES = 3;
/** Depth grows over this far past the near edge (world units). */
export const DEPTH_SPAN = 900;

const SHUTTLES = ['hull.vela.pipit', 'hull.union.burro', 'hull.vela.needle', 'hull.union.mule'] as const;
const DRONES = ['drone.union.hauler', 'drone.union.miner'] as const;
const BERTHED = ['hull.union.mole', 'hull.union.mule', 'hull.ragline.sifter', 'hull.union.burro'] as const;
/** A port's moored heavy and its tug. */
const PORT_HEAVY = 'hull.union.dredger';
const PORT_TUG = 'hull.union.burro';

/**
 * A port's own work (M7-STATION-02), by its sprite, where it is not the pilot's (Dock Nine's tank farm, yard and pier):
 * the hull moored in its first heavy berth, and its work craft's runs (station-local points, seconds a trip, start).
 * Every port has three runs and one moored hull.
 */
interface PortWork {
  readonly heavy: string;
  readonly runs: readonly { readonly sprite: string; readonly pts: readonly (readonly [number, number])[]; readonly seconds: number; readonly offset: number }[];
}
const PORT_WORK: Readonly<Record<string, PortWork>> = {
  // The Foundry: a Klykk heavy in Cradle One; drones carry ingots from the racks on the apron up to it, watch the
  // crusher's rollers, and run between the Third Arm's knuckle and Cradle Two.
  'station.klykk.foundry-port': {
    heavy: 'hull.klykk.atlas',
    runs: [
      { sprite: DRONES[0], pts: [[40, 112], [118, -36], [104, -150]], seconds: 16, offset: 0.2 },
      { sprite: DRONES[1], pts: [[136, 60], [198, 52], [214, 96]], seconds: 12, offset: 0.65 },
      { sprite: DRONES[0], pts: [[-6, -252], [-58, -236], [-96, -176]], seconds: 18, offset: 0.4 },
    ],
  },
};

/** Random encounters' props (M6-WORLD-02), drawn by the flight scene: the hauler in a distress call, the drifting cargo pod. */
export const ENCOUNTER_PROPS = { trader: 'hull.union.burro', pod: 'kit.union.cargo-rack' } as const;

/** Every sprite the traffic may use (the renderer skips any the atlas lacks; the content check lists them). */
export const TRAFFIC_SPRITES: readonly string[] = [...new Set([...SHUTTLES, ...DRONES, ...BERTHED, PORT_HEAVY, PORT_TUG, ...Object.values(PORT_WORK).flatMap((w) => [w.heavy, ...w.runs.map((r) => r.sprite)])])];

/** FNV-1a: a stable small number per name, so each station gets its own mix. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** The length of a path. */
export function pathLength(pts: readonly (readonly [number, number])[]): number {
  let n = 0;
  for (let i = 1; i < pts.length; i++) n += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
  return n;
}

/** The point `along` (0..1 of the length) a path, and the way it runs there. */
function along(pts: readonly (readonly [number, number])[], u: number): { x: number; y: number; dx: number; dy: number } {
  const total = pathLength(pts) || 1;
  let left = Math.max(0, Math.min(1, u)) * total;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1]!;
    const [bx, by] = pts[i]!;
    const l = Math.hypot(bx - ax, by - ay);
    if (left <= l || i === pts.length - 1) {
      const t = l > 0 ? Math.min(1, left / l) : 0;
      return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, dx: bx - ax, dy: by - ay };
    }
    left -= l;
  }
  const [x, y] = pts[0]!;
  return { x, y, dx: 0, dy: -1 };
}

/** Whether the segment p-q passes within `r` of (cx, cy). */
function passesNear(p: readonly [number, number], q: readonly [number, number], cx: number, cy: number, r: number): boolean {
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((cx - p[0]) * dx + (cy - p[1]) * dy) / len2));
  return Math.hypot(p[0] + dx * t - cx, p[1] + dy * t - cy) < r;
}

/** A port's lane from inside hangar `i % hangars` out over the apron and, if the gate is behind the port, round it. */
function portPath(st: StationDef, i: number, gx: number, gy: number): (readonly [number, number])[] {
  const hangars = st.berths.filter((b) => b.kind === 'hangar');
  const b = hangars[i % hangars.length]!;
  const mouth: [number, number] = [st.x + b.mouthX, st.y + b.mouthY];
  const ox = b.mouthX - b.x;
  const oy = b.mouthY - b.y;
  const ol = Math.hypot(ox, oy) || 1;
  const apron: [number, number] = [mouth[0] + (ox / ol) * 110, mouth[1] + (oy / ol) * 110];
  const pts: (readonly [number, number])[] = [[st.x + b.x, st.y + b.y], mouth, apron];
  const reach = hullReach(st) + 40;
  if (passesNear(apron, [gx, gy], st.x, st.y, reach)) {
    // Round the side the gate is on, level with the station's centre, clear of everything it has.
    const side = gx < st.x ? -1 : 1;
    pts.push([st.x + side * (reach + 40), apron[1]]);
    if (passesNear(pts[pts.length - 1]!, [gx, gy], st.x, st.y, reach)) pts.push([st.x + side * (reach + 40), st.y]);
  }
  // A port whose hangars do not all face its apron (M7-STATION-02, the Foundry's pods face three ways): when that way
  // round would cross its hull, out from the apron point onto a ring clear of it and round the shorter way to the gate.
  const legs = [...pts.slice(2), [gx, gy] as const];
  if (legs.some((p, k) => k > 0 && hullCrossed(st, legs[k - 1]!, p))) return [...pts.slice(0, 3), ...ringRound(st, apron, gx, gy, reach + 40)];
  return pts;
}

/** Whether the segment p-q passes within a few units of any circle of the station's hull. */
function hullCrossed(st: StationDef, p: readonly [number, number], q: readonly [number, number]): boolean {
  return stationCircles(st).some((c) => passesNear(p, q, c.x, c.y, c.radius + 4));
}

/** Points on a ring of radius `r` round the station, from beside `from` round the shorter way to the gate's bearing. */
function ringRound(st: StationDef, from: readonly [number, number], gx: number, gy: number, r: number): (readonly [number, number])[] {
  const a0 = Math.atan2(from[1] - st.y, from[0] - st.x);
  const a1 = Math.atan2(gy - st.y, gx - st.x);
  const span = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0));
  const steps = Math.max(1, Math.ceil(Math.abs(span) / (Math.PI / 4)));
  const out: (readonly [number, number])[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (span * i) / steps;
    out.push([st.x + Math.cos(a) * r, st.y + Math.sin(a) * r]);
  }
  return out;
}

export function trafficPlan(sector: Pick<SectorDef, 'stations' | 'gates'>): TrafficPlan {
  const lanes: Lane[] = [];
  const drones: Orbit[] = [];
  const berths: Berth[] = [];
  const runs: Run[] = [];
  for (const st of sector.stations) {
    const h = hash(st.id);
    const port = st.berths.some((b) => b.kind === 'hangar');
    const near = hullReach(st) + 120;
    const gates = [...sector.gates].sort((a, b) => Math.hypot(a.x - st.x, a.y - st.y) - Math.hypot(b.x - st.x, b.y - st.y)).slice(0, MAX_LANES);
    gates.forEach((g, i) => {
      const d = Math.hypot(g.x - st.x, g.y - st.y) || 1;
      const ux = (g.x - st.x) / d;
      const uy = (g.y - st.y) / d;
      for (const inbound of [false, true]) {
        // From just off the station's hull (a port: from inside a hangar) to just short of the gate's ring.
        const pts: (readonly [number, number])[] = port ? portPath(st, i * 2 + (inbound ? 1 : 0), g.x, g.y) : [[st.x + ux * (st.collisionRadius + 24), st.y + uy * (st.collisionRadius + 24)]];
        const last = pts[pts.length - 1]!;
        const ld = Math.hypot(g.x - last[0], g.y - last[1]) || 1;
        pts.push([g.x - ((g.x - last[0]) / ld) * 60, g.y - ((g.y - last[1]) / ld) * 60]);
        const [ax, ay] = pts[0]!;
        const [bx, by] = pts[pts.length - 1]!;
        const seconds = Math.max(20, pathLength(pts) / LANE_SPEED);
        const k = (h >>> (i * 4 + (inbound ? 2 : 0))) % SHUTTLES.length;
        const hangar = port ? st.berths.filter((b) => b.kind === 'hangar')[(i * 2 + (inbound ? 1 : 0)) % st.berths.filter((b) => b.kind === 'hangar').length]! : null;
        const bay = hangar !== null ? { bay: { id: hangar.id, x: st.x + hangar.mouthX, y: st.y + hangar.mouthY } } : {};
        lanes.push({ sprite: SHUTTLES[k]!, ax, ay, bx, by, pts, seconds, offset: ((h >>> (i * 3 + (inbound ? 1 : 0))) % 100) / 100, inbound, fadeAtStation: !port, cx: st.x, cy: st.y, near, ...bay });
      }
    });
    if (port) {
      // Work at a port: drones between the tank farm and the yard, over the mast; a tug between the heavy bay and the
      // capital pier, round the apron. Both start from content berths and the station's own geometry.
      const heavy = st.berths.find((b) => b.kind === 'bay');
      const pier = st.berths.find((b) => b.kind === 'clamp');
      const work = PORT_WORK[st.sprite];
      if (work !== undefined) {
        for (const r of work.runs) runs.push({ ...r, pts: r.pts.map(([x, y]) => [st.x + x, st.y + y] as const) });
        if (heavy) berths.push({ sprite: work.heavy, x: st.x + heavy.x, y: st.y + heavy.y, heading: heavy.heading, phase: h % 5, berth: heavy.id });
        continue;
      }
      const top = st.y - hullReach(st) + 40;
      runs.push({ sprite: DRONES[0], pts: [[st.x - 58, st.y - 150], [st.x - 20, top], [st.x + 30, top], [st.x + 78, st.y - 150]], seconds: 14, offset: 0.1 });
      runs.push({ sprite: DRONES[1], pts: [[st.x + 110, st.y - 140], [st.x + 60, top - 10], [st.x - 40, top - 10], [st.x - 84, st.y - 150]], seconds: 17, offset: 0.55 });
      if (heavy && pier) {
        const below = st.y + hullReach(st) + 30;
        runs.push({ sprite: PORT_TUG, pts: [[st.x + heavy.mouthX, st.y + heavy.mouthY + 30], [st.x + heavy.mouthX, below], [st.x + pier.mouthX + 20, below], [st.x + pier.mouthX + 20, st.y + pier.mouthY + 70]], seconds: 40, offset: (h % 100) / 100 });
        // A heavy hull moored under the arm, its clamps on it.
        berths.push({ sprite: PORT_HEAVY, x: st.x + heavy.x, y: st.y + heavy.y, heading: heavy.heading, phase: h % 5, berth: heavy.id });
      }
      continue;
    }
    for (let i = 0; i < 3; i++) {
      drones.push({ sprite: DRONES[(h + i) % DRONES.length]!, cx: st.x, cy: st.y, r: st.collisionRadius + 18 + i * 14, angle: (i * 2.1 + (h % 7)) % (Math.PI * 2), rate: (i % 2 === 0 ? 1 : -1) * (0.22 - i * 0.04) });
    }
    // Berths on the north half (east, north-east, north-west, west), clear of the apron to the south.
    const count = 2 + (h % 2);
    const angles = [-0.35, -1.25, -1.9, -2.8];
    for (let i = 0; i < count; i++) {
      const a = angles[(h + i) % angles.length]!;
      const r = st.collisionRadius + 44;
      // Moored side-on to the station: the nose along the hull's curve.
      berths.push({ sprite: BERTHED[(h + i) % BERTHED.length]!, x: st.x + Math.cos(a) * r, y: st.y + Math.sin(a) * r, heading: Math.atan2(-Math.sin(a), -Math.cos(a)), phase: i * 1.7 + (h % 5) });
    }
  }
  return { lanes, drones, berths, runs };
}

/** Where everything is at time `t` (seconds of game time); `still` (Reduce motion) holds the clock at 0. */
export function trafficAt(plan: TrafficPlan, t: number, still: boolean): TrafficSprite[] {
  const now = still ? 0 : t;
  const out: TrafficSprite[] = [];
  for (const l of plan.lanes) {
    const u = (((now / l.seconds + l.offset) % 1) + 1) % 1;
    const at = along(l.pts, l.inbound ? 1 - u : u);
    const len = Math.hypot(at.dx, at.dy) || 1;
    // A slight sway across the lane, so they do not ride a ruler; none inside the first stretch at a port (the bay).
    const fromStation = Math.hypot(at.x - l.cx, at.y - l.cy);
    const swayK = l.fadeAtStation ? 1 : Math.max(0, Math.min(1, (fromStation - l.near + 120) / 200));
    const sway = still ? 0 : Math.sin(now * 0.35 + l.offset * 9) * 8 * swayK;
    const x = at.x + (-at.dy / len) * sway;
    const y = at.y + (at.dx / len) * sway;
    const heading = l.inbound ? Math.atan2(-at.dx, at.dy) : Math.atan2(at.dx, -at.dy);
    // Fade in at the gate (out of a jump) and, unless it goes into a bay, out at the station (docking).
    const gateEnd = l.inbound ? u : 1 - u;
    const stationEnd = l.inbound ? 1 - u : u;
    const alpha = Math.max(0, Math.min(1, gateEnd * 12, l.fadeAtStation ? stationEnd * 12 : 1));
    const depth = Math.max(0, Math.min(1, (fromStation - l.near) / DEPTH_SPAN));
    out.push({ sprite: l.sprite, x, y, heading, alpha, depth, ...(l.bay !== undefined ? { bay: { id: l.bay.id, fromMouth: Math.hypot(at.x - l.bay.x, at.y - l.bay.y) } } : {}) });
  }
  for (const o of plan.drones) {
    const a = o.angle + now * o.rate;
    // Nose along the circle, the way it is going.
    const heading = o.rate > 0 ? Math.atan2(-Math.sin(a), -Math.cos(a)) : Math.atan2(Math.sin(a), Math.cos(a));
    out.push({ sprite: o.sprite, x: o.cx + Math.cos(a) * o.r, y: o.cy + Math.sin(a) * o.r, heading, alpha: 1, depth: 0 });
  }
  for (const b of plan.berths) {
    // At anchor: a pixel or two of bob and a slow swing, never still as a decal (a clamped hull does not swing).
    const held = b.berth !== undefined;
    const bob = still || held ? 0 : Math.sin(now * 0.6 + b.phase) * 2;
    const swing = still || held ? 0 : Math.sin(now * 0.23 + b.phase) * 0.12;
    out.push({ sprite: b.sprite, x: b.x + bob * 0.5, y: b.y + bob, heading: b.heading + swing, alpha: 1, depth: 0, ...(b.berth !== undefined ? { berth: b.berth } : {}) });
  }
  for (const r of plan.runs) {
    // There and back, easing at each end (it stops to load).
    const u = (((now / r.seconds + r.offset) % 1) + 1) % 1;
    const leg = u < 0.5 ? u * 2 : 2 - u * 2;
    const s = leg * leg * (3 - 2 * leg);
    const at = along(r.pts, s);
    const back = u >= 0.5;
    out.push({ sprite: r.sprite, x: at.x, y: at.y, heading: back ? Math.atan2(-at.dx, at.dy) : Math.atan2(at.dx, -at.dy), alpha: 1, depth: 0 });
  }
  return out;
}
