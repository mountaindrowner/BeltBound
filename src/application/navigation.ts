import type { Content, SectorDef } from '../domain/content-types.ts';
import type { GameState } from '../domain/state.ts';
import { rocksIn, sectorOfSite } from '../domain/world.ts';

/** The starting sector counts as visited from the first moment; others once the ship has been there. */
export function isVisited(content: Content, state: GameState, sectorId: string): boolean {
  return sectorId === state.sectorId || sectorId === content.newGame.sector || state.flags[`visited.${sectorId}`] === true;
}

/**
 * Maps and courses. Read-only views over game state and content; a course is
 * a player intent kept by the app (not game state), so it never needs saving.
 */

export interface Course {
  readonly sector: string;
  readonly x: number;
  readonly y: number;
  readonly label: string;
}

/** Shortest gate route between two sectors (breadth-first over gates). Returns the gate ids to take, in order. */
export function gateRoute(content: Content, from: string, to: string): string[] | null {
  if (from === to) return [];
  const prev = new Map<string, { sector: string; gate: string }>();
  const queue = [from];
  const seen = new Set([from]);
  while (queue.length > 0) {
    const here = queue.shift()!;
    for (const g of content.sectors.get(here)!.gates) {
      if (seen.has(g.to.sector)) continue;
      seen.add(g.to.sector);
      prev.set(g.to.sector, { sector: here, gate: g.id });
      if (g.to.sector === to) {
        const route: string[] = [];
        let at = to;
        while (at !== from) {
          const p = prev.get(at)!;
          route.unshift(p.gate);
          at = p.sector;
        }
        return route;
      }
      queue.push(g.to.sector);
    }
  }
  return null;
}

/** Where to fly right now to follow a course: the target itself, or the next gate on the route. */
export function courseWaypoint(content: Content, state: GameState, course: Course): { x: number; y: number; label: string; distance: number; viaGate: boolean } | null {
  const here = content.sectors.get(state.sectorId)!;
  let x = course.x;
  let y = course.y;
  let label = course.label;
  let viaGate = false;
  if (course.sector !== state.sectorId) {
    const route = gateRoute(content, state.sectorId, course.sector);
    if (!route || route.length === 0) return null;
    const gate = here.gates.find((g) => g.id === route[0])!;
    x = gate.x;
    y = gate.y;
    label = `${course.label} via ${gate.name}`;
    viaGate = true;
  }
  return { x, y, label, distance: Math.round(Math.hypot(state.ship.x - x, state.ship.y - y)), viaGate };
}

export type PlaceKind = 'station' | 'colony' | 'claim' | 'gate' | 'wreck' | 'ruin' | 'contact' | 'field' | 'signal';

export interface Place {
  readonly id: string;
  readonly kind: PlaceKind;
  readonly name: string;
  readonly note: string;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

export interface SectorMapView {
  readonly id: string;
  readonly name: string;
  readonly halfWidth: number;
  readonly halfHeight: number;
  readonly here: boolean;
  readonly ship: { readonly x: number; readonly y: number; readonly heading: number } | null;
  readonly rocks: readonly { readonly x: number; readonly y: number; readonly r: number; readonly resource: string; readonly empty: boolean }[];
  readonly places: readonly Place[];
  readonly uncharted: number;
  readonly enemy: { readonly x: number; readonly y: number } | null;
}

/** Everything known about a sector, for the minimap and the full map. */
export function selectSectorMap(content: Content, state: GameState, sectorId = state.sectorId): SectorMapView {
  const sector: SectorDef = content.sectors.get(sectorId)!;
  const visited = isVisited(content, state, sectorId);
  const colonyHere = state.colony !== null && sectorOfSite(content, state.colony.site) === sectorId;
  const places: Place[] = [];
  for (const s of sector.stations) places.push({ id: s.id, kind: 'station', name: s.name, note: 'Trade, workshop, hangar, repairs', x: s.x, y: s.y, radius: s.collisionRadius });
  for (const c of sector.claimSites) {
    const mine = colonyHere && state.colony!.site === c.id;
    places.push({ id: c.id, kind: mine ? 'colony' : 'claim', name: mine ? c.claimedName : c.name, note: mine ? `Your colony · ${state.colony!.buildings.length} buildings, ${state.colony!.drones.length} drones` : state.colony ? 'Claimed by nobody' : 'Unclaimed: your transponder can claim it', x: c.x, y: c.y, radius: c.collisionRadius });
  }
  for (const g of sector.gates) {
    const dest = content.sectors.get(g.to.sector)!;
    places.push({ id: g.id, kind: 'gate', name: g.name, note: `To ${dest.name}${isVisited(content, state, dest.id) ? '' : ' (uncharted)'}`, x: g.x, y: g.y, radius: 24 });
  }
  for (const c of sector.contacts) places.push({ id: c.id, kind: 'contact', name: c.name, note: state.flags[`dialogue.done.${c.dialogue}`] ? 'Met' : 'Signalling', x: c.x, y: c.y, radius: c.collisionRadius });
  if (visited) for (const f of sector.field.clusters) places.push({ id: f.id, kind: 'field', name: f.name, note: `Rich field: ${[...new Set(f.resources.map((r) => content.resources.get(r.resource)!.name.toLowerCase()))].join(', ')}`, x: f.x, y: f.y, radius: f.radius });
  let uncharted = 0;
  for (const l of sector.landmarks) {
    if (!state.flags[`seen.${l.id}`]) {
      uncharted++;
      // A pulse found it: its place is known, not what it is.
      if (state.flags[`signal.${l.id}`]) places.push({ id: l.id, kind: 'signal', name: `Unknown ${l.kind} signal`, note: 'Fly within 600 or deep scan it to chart it', x: l.x, y: l.y, radius: 14 });
      continue;
    }
    const stripped = state.flags[`salvaged.${l.id}`] === true;
    places.push({ id: l.id, kind: l.kind, name: l.name, note: stripped ? 'Stripped' : l.salvage ? 'Salvage aboard' : l.description, x: l.x, y: l.y, radius: Math.max(14, l.collisionRadius) });
  }
  const rocks = visited ? rocksIn(content, state, sectorId).map((a) => ({ x: a.x, y: a.y, r: a.radius, resource: a.resource, empty: a.remaining <= 0 })) : [];
  const here = sectorId === state.sectorId;
  const enemy = here && state.encounter.enemy ? { x: state.encounter.enemy.x, y: state.encounter.enemy.y } : null;
  return { id: sectorId, name: sector.name, halfWidth: sector.halfWidth, halfHeight: sector.halfHeight, here, ship: here ? { x: state.ship.x, y: state.ship.y, heading: state.ship.heading } : null, rocks, places, uncharted, enemy };
}

export interface SystemMapView {
  readonly id: string;
  readonly name: string;
  readonly star: string;
  readonly description: string;
  readonly sectors: readonly {
    readonly id: string;
    readonly name: string;
    readonly orbit: number;
    readonly angle: number;
    readonly here: boolean;
    readonly visited: boolean;
    readonly colony: boolean;
    readonly description: string;
    readonly resourcesNote: string;
    readonly threatNote: string;
    readonly charted: number;
    readonly landmarks: number;
  }[];
  readonly lanes: readonly (readonly [string, string])[];
}

export function selectSystemMap(content: Content, state: GameState): SystemMapView {
  const here = content.sectors.get(state.sectorId)!;
  const system = content.systems.get(here.system)!;
  const colonySector = state.colony ? sectorOfSite(content, state.colony.site) : null;
  const sectors = system.sectors.map((p) => {
    const s = content.sectors.get(p.sector)!;
    return {
      id: s.id, name: s.name, orbit: p.orbit, angle: p.angle, here: s.id === state.sectorId, visited: isVisited(content, state, s.id), colony: colonySector === s.id,
      description: s.description, resourcesNote: s.resourcesNote, threatNote: s.threatNote,
      charted: s.landmarks.filter((l) => state.flags[`seen.${l.id}`]).length, landmarks: s.landmarks.length,
    };
  });
  const lanes: (readonly [string, string])[] = [];
  for (const p of system.sectors) for (const g of content.sectors.get(p.sector)!.gates) if (p.sector < g.to.sector) lanes.push([p.sector, g.to.sector]);
  return { id: system.id, name: system.name, star: system.star, description: system.description, sectors, lanes };
}

export interface ReachMapView {
  readonly systems: readonly { readonly id: string; readonly name: string; readonly star: string; readonly x: number; readonly y: number; readonly chapter: number; readonly here: boolean; readonly open: boolean; readonly zones: readonly string[]; readonly description: string }[];
  readonly links: readonly (readonly [string, string])[];
}

export function selectReachMap(content: Content, state: GameState): ReachMapView {
  const current = content.sectors.get(state.sectorId)!.system;
  return {
    systems: [...content.systems.values()].map((s) => ({ id: s.id, name: s.name, star: s.star, x: s.map.x, y: s.map.y, chapter: s.chapter, here: s.id === current, open: s.sectors.length > 0, zones: s.zones, description: s.description })),
    links: content.systemLinks,
  };
}
