import { SIM_HZ } from './clock.ts';
import type { SectorDef } from './content-types.ts';
import type { FlightInput, ShipState } from './flight.ts';
import type { GameEvent, GameState } from './state.ts';

/**
 * The edge of a sector (M6-WORLD-01, docs/design/world-edges-and-rocks.md). A sector's `halfWidth` x `halfHeight`
 * is the Reach's beacon net: charted, in comms range, where everything in content sits. Past it lies the wilds
 * band, `edge.depth` units deep, which a ship may enter (PIP warns it the first time in each sector). At the far
 * side of the band, the limit, the autopilot takes the helm: it brakes, turns the ship round and flies it back
 * until it is halfway into the band again, then hands the helm back. Pure functions of the state and the tick.
 */

/** A solid wall this far past the limit, only ever reached by something the autopilot cannot steer (a safety net). */
export const EDGE_WALL = 140;
/** The autopilot's throttle while it flies the ship back in. */
export const RECALL_THROTTLE = 0.7;
/** It hands the helm back once the ship is no deeper than this share of the band (permille of `edge.depth`). */
export const RELEASE_PERMILLE = 500;
/** And in any case after this long (it always gets there sooner; nothing may hold the helm for ever). */
export const RECALL_MAX_TICKS = 20 * SIM_HZ;

type Bounds = Pick<SectorDef, 'halfWidth' | 'halfHeight'>;
type EdgeSector = Bounds & Pick<SectorDef, 'edge'>;

/** How far past the beacon net a point is (the larger of the two axes): <= 0 inside the net, > 0 in the band or beyond. */
export function edgeDepth(sector: Bounds, x: number, y: number): number {
  return Math.max(Math.abs(x) - sector.halfWidth, Math.abs(y) - sector.halfHeight);
}

export type EdgeZone = 'net' | 'band' | 'limit';

/** Inside the net, in the wilds band, or at (or past) the limit where the autopilot takes over. */
export function edgeZone(sector: EdgeSector, x: number, y: number): EdgeZone {
  const d = edgeDepth(sector, x, y);
  return d <= 0 ? 'net' : d < sector.edge.depth ? 'band' : 'limit';
}

/** Whether a circle lies wholly inside the beacon net (content may only sit there: the loader checks). */
export function insideNet(sector: Bounds, x: number, y: number, radius: number): boolean {
  return Math.abs(x) + radius <= sector.halfWidth && Math.abs(y) + radius <= sector.halfHeight;
}

/** The hard bounds ships move in: the net, the band and the wall behind the limit. */
export function edgeBounds(sector: EdgeSector): Bounds {
  const out = sector.edge.depth + EDGE_WALL;
  return { halfWidth: sector.halfWidth + out, halfHeight: sector.halfHeight + out };
}

/**
 * The unit direction back toward the net from a point: toward the nearest point a band's depth inside the net, so
 * from a side it points straight in and from a corner diagonally. (0, 0) inside that inner box.
 */
export function inwardOf(sector: EdgeSector, x: number, y: number): { x: number; y: number } {
  const ix = Math.max(0, sector.halfWidth - sector.edge.depth);
  const iy = Math.max(0, sector.halfHeight - sector.edge.depth);
  const dx = Math.max(-ix, Math.min(ix, x)) - x;
  const dy = Math.max(-iy, Math.min(iy, y)) - y;
  const len = Math.hypot(dx, dy);
  return len < 1e-9 ? { x: 0, y: 0 } : { x: dx / len + 0, y: dy / len + 0 };
}

/** The autopilot's stick while it has the helm: thrust back toward the net, braking while still moving outward. */
export function recallInput(sector: EdgeSector, ship: ShipState): FlightInput {
  const n = inwardOf(sector, ship.x, ship.y);
  const outward = -(ship.vx * n.x + ship.vy * n.y);
  return { thrust: { x: n.x * RECALL_THROTTLE, y: n.y * RECALL_THROTTLE }, brake: outward > 5 };
}

/** The flag that remembers PIP's first warning in a sector. */
export const warnedFlag = (sectorId: string): string => `edge.warned.${sectorId}`;

/**
 * One tick of the edge rule, after the ship has moved (`before` is the state the tick began from). Crossing out of
 * the net says `EdgeEntered` (`first` the first time in this sector, which is remembered in a flag); reaching the
 * limit gives the autopilot the helm (`EdgeRecall`); back halfway in, it hands it back (`EdgeReleased`).
 */
export function stepEdge(sector: SectorDef, before: GameState, next: GameState, events: GameEvent[]): GameState {
  let s = next;
  const was = edgeDepth(sector, before.ship.x, before.ship.y);
  const now = edgeDepth(sector, s.ship.x, s.ship.y);
  if (was <= 0 && now > 0) {
    const flag = warnedFlag(sector.id);
    const first = s.flags[flag] !== true;
    if (first) s = { ...s, flags: { ...s.flags, [flag]: true } };
    events.push({ type: 'EdgeEntered', sector: sector.id, first });
  }
  if (s.edgeRecall === null) {
    if (now >= sector.edge.depth) {
      s = { ...s, edgeRecall: s.tick };
      events.push({ type: 'EdgeRecall', sector: sector.id });
    }
  } else if (now * 1000 <= sector.edge.depth * RELEASE_PERMILLE || s.tick - s.edgeRecall >= RECALL_MAX_TICKS) {
    s = { ...s, edgeRecall: null };
    events.push({ type: 'EdgeReleased', sector: sector.id });
  }
  return s;
}
