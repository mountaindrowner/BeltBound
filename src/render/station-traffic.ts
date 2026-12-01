import type { SectorDef } from '../domain/content-types.ts';

/**
 * Life round the stations (M6-WORLD-02; owner, 2026-11-30: "more life around them: traffic, drones and ships that
 * drift a little rather than being locked in place"). Render only: none of this is game state, none of it collides
 * or can be selected, and all of it is a pure function of the sector and the time, so it looks the same on every
 * visit and costs a few sums per sprite a frame.
 *
 * - **Lanes:** shuttles and haulers fly between each station and the sector's gates (the nearest three), one
 *   outbound and one inbound per lane, fading in at the gate (a jump) and out at the station (docking), with a slight
 *   sway across the lane.
 * - **Drones:** small work drones circle each station just outside its hull.
 * - **Berths:** two or three ships sit at berths round the station, bobbing and turning a little at anchor. The south
 *   side is left clear: it is the player's apron (docking, tows).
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
}

interface Lane {
  readonly sprite: string;
  readonly ax: number;
  readonly ay: number;
  readonly bx: number;
  readonly by: number;
  /** Seconds for one trip, and where in it this ship starts (0-1). */
  readonly seconds: number;
  readonly offset: number;
  /** Outbound flies a to b; inbound b to a. */
  readonly inbound: boolean;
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
}

export interface TrafficPlan {
  readonly lanes: readonly Lane[];
  readonly drones: readonly Orbit[];
  readonly berths: readonly Berth[];
}

/** Lane ships cruise at this speed (world units a second): slower than the player, unhurried. */
export const LANE_SPEED = 46;
/** Lanes per station: to its nearest gates. */
export const MAX_LANES = 3;

const SHUTTLES = ['hull.vela.pipit', 'hull.union.burro', 'hull.vela.needle', 'hull.union.mule'] as const;
const DRONES = ['drone.union.hauler', 'drone.union.miner'] as const;
const BERTHED = ['hull.union.mole', 'hull.union.mule', 'hull.ragline.sifter', 'hull.union.burro'] as const;

/** Random encounters' props (M6-WORLD-02), drawn by the flight scene: the hauler in a distress call, the drifting cargo pod. */
export const ENCOUNTER_PROPS = { trader: 'hull.union.burro', pod: 'kit.union.cargo-rack' } as const;

/** Every sprite the traffic may use (the renderer skips any the atlas lacks; the content check lists them). */
export const TRAFFIC_SPRITES: readonly string[] = [...new Set([...SHUTTLES, ...DRONES, ...BERTHED])];

/** FNV-1a: a stable small number per name, so each station gets its own mix. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

export function trafficPlan(sector: Pick<SectorDef, 'stations' | 'gates'>): TrafficPlan {
  const lanes: Lane[] = [];
  const drones: Orbit[] = [];
  const berths: Berth[] = [];
  for (const st of sector.stations) {
    const h = hash(st.id);
    const gates = [...sector.gates].sort((a, b) => Math.hypot(a.x - st.x, a.y - st.y) - Math.hypot(b.x - st.x, b.y - st.y)).slice(0, MAX_LANES);
    gates.forEach((g, i) => {
      const d = Math.hypot(g.x - st.x, g.y - st.y) || 1;
      const ux = (g.x - st.x) / d;
      const uy = (g.y - st.y) / d;
      // From just off the station's hull to just short of the gate's ring.
      const ax = st.x + ux * (st.collisionRadius + 24);
      const ay = st.y + uy * (st.collisionRadius + 24);
      const bx = g.x - ux * 60;
      const by = g.y - uy * 60;
      const seconds = Math.max(20, Math.hypot(bx - ax, by - ay) / LANE_SPEED);
      for (const inbound of [false, true]) {
        const k = (h >>> (i * 4 + (inbound ? 2 : 0))) % SHUTTLES.length;
        lanes.push({ sprite: SHUTTLES[k]!, ax, ay, bx, by, seconds, offset: ((h >>> (i * 3 + (inbound ? 1 : 0))) % 100) / 100, inbound });
      }
    });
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
  return { lanes, drones, berths };
}

/** Where everything is at time `t` (seconds of game time); `still` (Reduce motion) holds the clock at 0. */
export function trafficAt(plan: TrafficPlan, t: number, still: boolean): TrafficSprite[] {
  const now = still ? 0 : t;
  const out: TrafficSprite[] = [];
  for (const l of plan.lanes) {
    const u = (((now / l.seconds + l.offset) % 1) + 1) % 1;
    const along = l.inbound ? 1 - u : u;
    const dx = l.bx - l.ax;
    const dy = l.by - l.ay;
    const len = Math.hypot(dx, dy) || 1;
    // A slight sway across the lane, so they do not ride a ruler.
    const sway = still ? 0 : Math.sin(now * 0.35 + l.offset * 9) * 8;
    const x = l.ax + dx * along + (-dy / len) * sway;
    const y = l.ay + dy * along + (dx / len) * sway;
    const heading = l.inbound ? Math.atan2(-dx, dy) : Math.atan2(dx, -dy);
    // Fade in at the start of the trip and out at its end (out of a jump, into a docking bay).
    const alpha = Math.max(0, Math.min(1, u * 12, (1 - u) * 12));
    out.push({ sprite: l.sprite, x, y, heading, alpha });
  }
  for (const o of plan.drones) {
    const a = o.angle + now * o.rate;
    // Nose along the circle, the way it is going.
    const heading = o.rate > 0 ? Math.atan2(-Math.sin(a), -Math.cos(a)) : Math.atan2(Math.sin(a), Math.cos(a));
    out.push({ sprite: o.sprite, x: o.cx + Math.cos(a) * o.r, y: o.cy + Math.sin(a) * o.r, heading, alpha: 1 });
  }
  for (const b of plan.berths) {
    // At anchor: a pixel or two of bob and a slow swing, never still as a decal.
    const bob = still ? 0 : Math.sin(now * 0.6 + b.phase) * 2;
    const swing = still ? 0 : Math.sin(now * 0.23 + b.phase) * 0.12;
    out.push({ sprite: b.sprite, x: b.x + bob * 0.5, y: b.y + bob, heading: b.heading + swing, alpha: 1 });
  }
  return out;
}
