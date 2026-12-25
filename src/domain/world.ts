import { SIM_HZ } from './clock.ts';
import { hullReach } from './docking.ts';
import type { ContactDef, Content, GateDef, LandmarkDef, SectorDef, StationDef } from './content-types.ts';
import { withdrawn } from './encounters.ts';
import { generateSectorRocks } from './new-game.ts';
import { settled } from './rocks.ts';
import { forgetChord } from './chord-bells.ts';
import type { AsteroidState, GameEvent, GameState } from './state.ts';

/**
 * The world is a set of sectors. The sector the player is in keeps its rocks
 * in `state.asteroids`; every other visited sector keeps them in
 * `state.sectorRocks` so drones can keep mining there and nothing resets
 * when the player comes back. Never-visited sectors are generated from
 * content on first arrival.
 */

/** A sector left this long is refreshed: its rocks grow back (masterplan: seeded sector refresh). */
export const SECTOR_REFRESH_TICKS = 15 * 60 * SIM_HZ;

/**
 * The point on a station's apron, below it: halfway between its hull and the edge of its dock reach. A tow leaves
 * the ship here and colony drones wait here (M6-WORLD-02: stations drawn larger, so not a share of the dock radius;
 * M7-STATION-PILOT: the hull is its farthest part, so a port's piers and booms are behind it).
 */
export function stationApron(station: Pick<StationDef, 'y' | 'collisionRadius' | 'dockRadius' | 'hull'>): number {
  return station.y + Math.round((hullReach(station) + station.dockRadius) / 2);
}

export function sectorDef(content: Content, id: string): SectorDef {
  const s = content.sectors.get(id);
  if (!s) throw new Error(`unknown sector ${id}`);
  return s;
}

export function rocksIn(content: Content, state: GameState, sectorId: string): readonly AsteroidState[] {
  if (state.sectorId === sectorId) return state.asteroids;
  return state.sectorRocks[sectorId]?.asteroids ?? generateSectorRocks(content, sectorId);
}

export function withRocks(state: GameState, sectorId: string, asteroids: readonly AsteroidState[]): GameState {
  if (state.sectorId === sectorId) return { ...state, asteroids };
  const leftTick = state.sectorRocks[sectorId]?.leftTick ?? state.tick;
  return { ...state, sectorRocks: { ...state.sectorRocks, [sectorId]: { asteroids, leftTick } } };
}

/** The sector a claim site belongs to. */
export function sectorOfSite(content: Content, siteId: string): string {
  for (const s of content.sectors.values()) if (s.claimSites.some((c) => c.id === siteId)) return s.id;
  throw new Error(`unknown claim site ${siteId}`);
}

/**
 * Move the ship to another sector: park the current rocks, load (or create,
 * or refresh) the destination's, clear anything tied to the old sector.
 */
export function enterSector(content: Content, state: GameState, to: string, x: number, y: number, heading: number, events: GameEvent[]): GameState {
  const from = state.sectorId;
  if (from === to) return state;
  sectorDef(content, to);
  // The Quor bells left behind stop answering for you, and their seam closes (src/domain/chord-bells.ts): once per visit.
  state = forgetChord(content.sectors.get(from), state);
  // Knocked meteoroids are back in orbit by the time anyone returns (src/domain/rocks.ts).
  const left = state.asteroids.some((a) => a.loose !== undefined) ? state.asteroids.map(settled) : state.asteroids;
  const parked = { ...state.sectorRocks, [from]: { asteroids: left, leftTick: state.tick } };
  const stored = parked[to];
  let asteroids: readonly AsteroidState[];
  if (!stored) asteroids = generateSectorRocks(content, to);
  else if (state.tick - stored.leftTick >= SECTOR_REFRESH_TICKS) asteroids = stored.asteroids.map((a) => ({ ...a, remaining: a.initialYield }));
  else asteroids = stored.asteroids;
  const sectorRocks = Object.fromEntries(Object.entries(parked).filter(([id]) => id !== to));
  if (state.mining.active) events.push({ type: 'MiningStopped', reason: 'manual' });
  if (state.boarding) events.push({ type: 'BoardingBroken', enemy: state.boarding.enemy, reason: 'gone' });
  if (state.encounter.enemy) {
    events.push({ type: 'EnemyLeft', enemy: state.encounter.enemy.id, reason: 'broke-off' });
    withdrawn(state.encounter.enemy, events);
  }
  // The wing breaks off too; set pieces in the old sector pause (src/domain/scenarios.ts).
  for (const e of state.encounter.wing) events.push({ type: 'EnemyLeft', enemy: e.id, reason: 'broke-off' });
  if (state.target !== null) events.push({ type: 'TargetChanged', target: null });
  events.push({ type: 'SectorChanged', from, to });
  return {
    ...state,
    sectorId: to,
    asteroids,
    sectorRocks,
    target: null,
    mining: { active: false, accumulator: 0 },
    combat: { ...state.combat, firing: false },
    // Shots in flight stay behind in the old sector (M7-COMBAT-PROJECTILES): none follows a ship through a gate.
    systems: { ...state.systems, shots: [] },
    encounter: { ...state.encounter, enemy: null, wing: [] },
    boarding: null,
    scanner: { ...state.scanner, deep: null, knownRocks: [], organisms: [] },
    ship: { x, y, vx: 0, vy: 0, heading: heading + 0, throttle: 0, spin: 0 },
    edgeRecall: null,
    docking: null,
    flags: { ...state.flags, [`visited.${to}`]: true },
  };
}

/** Where a jump through `gateId` leaves the ship: just inside the far gate, facing into the sector. */
export function arrivalAt(content: Content, gateSector: string, gateId: string): { x: number; y: number; heading: number } {
  const sector = sectorDef(content, gateSector);
  const gate = sector.gates.find((g) => g.id === gateId)!;
  const d = Math.hypot(gate.x, gate.y) || 1;
  const x = gate.x - (gate.x / d) * 90;
  const y = gate.y - (gate.y / d) * 90;
  return { x, y, heading: Math.atan2(-gate.x, gate.y) + 0 };
}

/** The flags a gate lock checks (the player's `state.flags`). */
export type GateFlags = Readonly<Record<string, boolean>>;

/** Whether a jump through `gate` is open to a pilot holding these flags: no lock, or its flag is set (the Jump rule). */
export function gateOpen(gate: GateDef, flags: GateFlags): boolean {
  return gate.requires === null || flags[gate.requires.flag] === true;
}

/** True while a building with `travelPerk` stands at one of your claims (M8-ENGINE: the gate relay). */
export function travelPerkStands(content: Content, state: Pick<GameState, 'colonies'>): boolean {
  return state.colonies.some((c) => c.buildings.some((b) => content.buildings.get(b.def)?.travelPerk === true));
}

/** Fuel cells a jump through `gate` burns now: its lane's fuel, or none while a travel perk stands (the Jump rule). */
export function laneFuel(content: Content, state: Pick<GameState, 'colonies'>, gate: Pick<GateDef, 'fuel'>): number {
  return gate.fuel > 0 && travelPerkStands(content, state) ? 0 : gate.fuel;
}

/** What a trip costs: jumps first, then lane fuel. */
type RouteCost = readonly [jumps: number, fuel: number];
const cheaper = (a: RouteCost, b: RouteCost): boolean => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);

/**
 * Gates to take from one sector to another, [] when already there, null when unreachable.
 *
 * With the player's `flags` (M4-21), a gate whose lock is not open is never on the route: the course planner routes
 * by the same rule the Jump command enforces. Without flags it plans over every gate, locked or not (the chart's
 * shape, for the lane-free in-system routes of shuttles and fleet ships, and for saying which lock is in the way).
 *
 * The route is the same whatever order the content lists its sectors and gates in: fewest jumps, then least lane
 * fuel, then, between routes that tie, the gate whose id sorts first at each step.
 */
export function gateRoute(content: Content, from: string, to: string, flags?: GateFlags): string[] | null {
  if (!content.sectors.has(from) || !content.sectors.has(to)) return null;
  if (from === to) return [];
  const usable = (g: GateDef): boolean => flags === undefined || gateOpen(g, flags);
  // The cheapest cost from every sector to `to` over usable gates, relaxed until stable (the Reach has a few dozen sectors).
  const cost = new Map<string, RouteCost>([[to, [0, 0]]]);
  for (let changed = true; changed; ) {
    changed = false;
    for (const [id, sector] of content.sectors) {
      for (const g of sector.gates) {
        const after = cost.get(g.to.sector);
        if (after === undefined || !usable(g)) continue;
        const c: RouteCost = [after[0] + 1, after[1] + g.fuel];
        const now = cost.get(id);
        if (now === undefined || cheaper(c, now)) {
          cost.set(id, c);
          changed = true;
        }
      }
    }
  }
  if (!cost.has(from)) return null;
  // Walk from `from`, each step taking a gate that keeps to the cheapest cost (the first id among ties).
  const route: string[] = [];
  for (let at = from; at !== to; ) {
    const want = cost.get(at)!;
    let pick: GateDef | null = null;
    for (const g of content.sectors.get(at)!.gates) {
      const after = cost.get(g.to.sector);
      if (after === undefined || !usable(g) || after[0] + 1 !== want[0] || after[1] + g.fuel !== want[1]) continue;
      if (pick === null || g.id < pick.id) pick = g;
    }
    route.push(pick!.id);
    at = pick!.to.sector;
  }
  return route;
}

/** Sectors a pilot holding these flags can reach from `from` through open gates (`from` included). */
function openReach(content: Content, from: string, flags: GateFlags): Set<string> {
  const seen = new Set([from]);
  const queue = [from];
  while (queue.length > 0) {
    for (const g of content.sectors.get(queue.shift()!)!.gates) {
      if (!gateOpen(g, flags) || seen.has(g.to.sector)) continue;
      seen.add(g.to.sector);
      queue.push(g.to.sector);
    }
  }
  return seen;
}

/**
 * Why no open route leads from `from` to `to` (M4-21), or null when one does. The reason is the locked gate's own
 * words: on the chart's route there, the first gate that leaves the space these flags can reach (it must be locked).
 */
export function routeLockText(content: Content, from: string, to: string, flags: GateFlags): string | null {
  if (!content.sectors.has(from) || !content.sectors.has(to)) return 'That sector is not on the chart.';
  if (gateRoute(content, from, to, flags) !== null) return null;
  const chart = gateRoute(content, from, to);
  if (chart === null) return 'No gate leads there.';
  const reach = openReach(content, from, flags);
  let at = from;
  for (const id of chart) {
    const gate = content.sectors.get(at)!.gates.find((g) => g.id === id)!;
    if (reach.has(at) && !reach.has(gate.to.sector) && gate.requires !== null) return gate.requires.lockedText;
    at = gate.to.sector;
  }
  return 'No open gate leads there.';
}

/**
 * Is this landmark in the world by its visibility flags (M8-ENDGAME E1a): shown once `showWith` is set (if it has
 * one), hidden once `hideWith` is set. A hidden landmark is not drawn, scanned, salvaged, rescued, targeted or counted.
 */
export function landmarkShown(landmark: LandmarkDef, state: GameState): boolean {
  return (landmark.showWith === null || state.flags[landmark.showWith] === true) && (landmark.hideWith === null || state.flags[landmark.hideWith] !== true);
}

/** Landmarks still in the world: a wreck towed home whole has gone (its hull is in your hangar), and a hidden one is not there. */
export function presentLandmarks(sector: SectorDef, state: GameState): readonly LandmarkDef[] {
  return sector.landmarks.filter((l) => state.flags[`recovered.${l.id}`] !== true && landmarkShown(l, state));
}

/** Contacts present in the world now: some characters only arrive with their mission. */
export function visibleContacts(sector: SectorDef, state: GameState): readonly ContactDef[] {
  return sector.contacts.filter((c) => (c.appearsWith === null || state.flags[c.appearsWith] === true) && (c.leavesWith === null || state.flags[c.leavesWith] !== true));
}

/**
 * How far from a station's centre someone still counts as being at the dock (owner, 2026-12-24: talking to people while
 * docked). Everyone who keeps a desk, a berth or a barge at a station is within this; the ones a story sends you out to
 * find are more than twice as far (tests/integration/docked-talk.test.ts holds the gap).
 */
export const DOCK_TALK_RANGE = 1000;

export function atTheDock(station: Pick<StationDef, 'x' | 'y'>, contact: Pick<ContactDef, 'x' | 'y'>): boolean {
  return Math.hypot(station.x - contact.x, station.y - contact.y) <= DOCK_TALK_RANGE;
}
