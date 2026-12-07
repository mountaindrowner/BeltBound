import type { SectorDef, StationDef } from './content-types.ts';
import type { GameEvent, GameState } from './state.ts';

/**
 * Sigil sanctums (M7-SANCTUM-01; owner 2026-12-07, docs/design/magitech/sanctums/README.md): a bubbled rock with an
 * old wizard's house, kept by a tuner who sells sigils tuned against it. It is a station entry of `kind: "sanctum"`:
 * docking, undocking, Buy & fit and Install work exactly as at a station, but only on sigil sockets; it has no market,
 * hangar, jobs or repairs, and it is never a port (towed and captured ships, yard deliveries, raider spawns and the
 * frontier test all look past it). It is charted by the passive scanner like a landmark (`seen.<station id>`), or by a
 * mission flag, and its keeper hails you each time you come into dock range. Pure: no state of its own.
 */

export function isSanctum(station: Pick<StationDef, 'kind'>): boolean {
  return station.kind === 'sanctum';
}

/** The sector's ports: its stations that are not sanctums (where ships are parked, delivered and repaired). */
export function portsOf(sector: Pick<SectorDef, 'stations'>): readonly StationDef[] {
  return sector.stations.filter((s) => !isSanctum(s));
}

/** The flag that charts a sanctum (on the map and the screen edge). */
export function sanctumSeenFlag(station: Pick<StationDef, 'id'>): string {
  return `seen.${station.id}`;
}

/** Whether a station shows on the map and the edge of the screen: every port does; a sanctum once charted. */
export function stationCharted(state: Pick<GameState, 'flags'>, station: Pick<StationDef, 'id' | 'kind'>): boolean {
  return !isSanctum(station) || state.flags[sanctumSeenFlag(station)] === true;
}

/** Why a refit command cannot touch `slotType` while docked at `station`, or null (a sanctum refits sigil sockets only). */
export function sanctumRefitBlocker(station: Pick<StationDef, 'kind'> | undefined, slotType: string): string | null {
  return station !== undefined && isSanctum(station) && slotType !== 'sigil' ? 'a sanctum refits sigil sockets only' : null;
}

/**
 * One tick of sanctums for the ship flying from `before` to `after` (both undocked, same sector): a sanctum in scanner
 * range is charted (`Discovered`), and crossing into a sanctum's dock radius brings its keeper's hail (`SanctumHailed`).
 * Returns the flags to set; the events are pushed onto `events`.
 */
export function stepSanctums(sector: Pick<SectorDef, 'stations'>, before: Pick<GameState, 'ship' | 'sectorId' | 'dockedAt'>, after: Pick<GameState, 'ship' | 'flags' | 'sectorId' | 'dockedAt'>, scannerRange: number, events: GameEvent[]): Record<string, true> {
  const flags: Record<string, true> = {};
  if (after.dockedAt !== null) return flags;
  for (const st of sector.stations) {
    if (!isSanctum(st)) continue;
    const d = Math.hypot(after.ship.x - st.x, after.ship.y - st.y);
    if (!(d <= scannerRange)) continue;
    if (after.flags[sanctumSeenFlag(st)] !== true) {
      flags[sanctumSeenFlag(st)] = true;
      events.push({ type: 'Discovered', landmark: st.id });
    }
    const was = before.sectorId === after.sectorId && before.dockedAt === null ? Math.hypot(before.ship.x - st.x, before.ship.y - st.y) : Number.POSITIVE_INFINITY;
    if (d <= st.dockRadius && !(was <= st.dockRadius)) events.push({ type: 'SanctumHailed', station: st.id });
  }
  return flags;
}
