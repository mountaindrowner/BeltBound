import { SIM_HZ } from './clock.ts';
import type { ContactDef, Content, LandmarkDef, SectorDef } from './content-types.ts';
import { withdrawn } from './encounters.ts';
import { generateSectorRocks } from './new-game.ts';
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
  const parked = { ...state.sectorRocks, [from]: { asteroids: state.asteroids, leftTick: state.tick } };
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
    encounter: { ...state.encounter, enemy: null, wing: [] },
    boarding: null,
    scanner: { ...state.scanner, deep: null, knownRocks: [], organisms: [] },
    ship: { x, y, vx: 0, vy: 0, heading: heading + 0, throttle: 0 },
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

/** Gates to take from one sector to another (breadth-first), [] when already there, null when unreachable. */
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

/** Landmarks still in the world: a wreck towed home whole has gone (its hull is in your hangar). */
export function presentLandmarks(sector: SectorDef, state: GameState): readonly LandmarkDef[] {
  return sector.landmarks.filter((l) => state.flags[`recovered.${l.id}`] !== true);
}

/** Contacts present in the world now: some characters only arrive with their mission. */
export function visibleContacts(sector: SectorDef, state: GameState): readonly ContactDef[] {
  return sector.contacts.filter((c) => (c.appearsWith === null || state.flags[c.appearsWith] === true) && (c.leavesWith === null || state.flags[c.leavesWith] !== true));
}
