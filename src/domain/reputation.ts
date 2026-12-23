import { SIM_HZ } from './clock.ts';
import type { Content, SectorDef, StationDef } from './content-types.ts';
import { raidIntervalPermille } from './endings.ts';
import type { GameEvent, GameState } from './state.ts';

/**
 * Faction standing and what it does (masterplan v1.0 "Factions and
 * consequences", Part II §5). Standing runs -100..+100 from 0. The bands are
 * the masterplan's: hostile <= -60, restricted -59..-25, neutral -24..+24,
 * trusted +25..+59, allied >= +60. Factions change prices, access and patrols,
 * never hidden stat bonuses. Neutral baseline services (docking, the commodity
 * market, repairs) are always reachable, and a station's owner always accepts
 * restitution, so no standing can lock the player out of the game.
 */

export type Band = 'hostile' | 'restricted' | 'neutral' | 'trusted' | 'allied';

export function bandOf(standing: number): Band {
  if (standing <= -60) return 'hostile';
  if (standing <= -25) return 'restricted';
  if (standing < 25) return 'neutral';
  if (standing < 60) return 'trusted';
  return 'allied';
}

export const BAND_NAMES: Readonly<Record<Band, string>> = { hostile: 'Hostile', restricted: 'Restricted', neutral: 'Neutral', trusted: 'Trusted', allied: 'Allied' };

/** Price for modules, hulls and repairs at a station, by its owner's band. */
const PRICE_PERMILLE: Readonly<Record<Band, number>> = { hostile: 1250, restricted: 1100, neutral: 1000, trusted: 950, allied: 900 };
/** Restitution per standing point to bring a restricted or hostile standing back to neutral. */
export const RESTITUTION_PER_POINT = 40;
/** Standing lost with a pirate's faction for destroying one of its ships (captures cost more: see boarding). */
export const KILL_REPUTATION = -2;

export const standingWith = (state: GameState, faction: string): number => state.reputation[faction] ?? 0;

/** Change standing with a faction, clamped, with events for the change and for crossing into another band. */
export function changeReputation(state: GameState, faction: string, delta: number, events: GameEvent[]): GameState {
  const before = standingWith(state, faction);
  const after = Math.max(-100, Math.min(100, before + delta));
  if (after === before) return state;
  events.push({ type: 'ReputationChanged', faction, delta: after - before, standing: after });
  if (bandOf(after) !== bandOf(before)) events.push({ type: 'ReputationBandChanged', faction, from: bandOf(before), to: bandOf(after) });
  return { ...state, reputation: { ...state.reputation, [faction]: after } };
}

export function stationBand(state: GameState, station: StationDef): Band {
  return bandOf(standingWith(state, station.faction));
}

/** What something listed at `base` costs at this station today. Rounded up to whole credits. */
export function priceAt(state: GameState, station: StationDef, base: number): number {
  return Math.ceil((base * PRICE_PERMILLE[stationBand(state, station)]) / 1000);
}

/** Price change at this station as a signed percentage, e.g. -5 or +10. */
export function priceChangePercent(state: GameState, station: StationDef): number {
  return (PRICE_PERMILLE[stationBand(state, station)] - 1000) / 10;
}

/** Why the station's owner will not offer work, or null. */
export function contractRefusal(content: Content, state: GameState, station: StationDef): string | null {
  return stationBand(state, station) === 'hostile' ? `The ${content.factions.get(station.faction)?.name ?? 'owners'} will not hire you: make amends first` : null;
}

/** Trusted and allied pilots see one more job on the board ("supply contracts"). */
export function boardBonus(state: GameState, station: StationDef): number {
  const band = stationBand(state, station);
  return band === 'trusted' || band === 'allied' ? 1 : 0;
}

/**
 * Patrol pressure ("ambushes"): raiders come a quarter sooner when the player
 * is hostile with any faction that raids this sector.
 */
/** When the next raid comes after one ends: raiders keep coming only once there is a claim to raid (a mission can call a single one earlier). */
export function nextRaidTick(content: Content, state: GameState, sector: SectorDef): number | null {
  if (!sector.threat || state.colonies.length === 0) return null;
  return state.tick + raidIntervalTicks(content, state, sector, sector.threat.intervalSeconds * SIM_HZ);
}

export function raidIntervalTicks(content: Content, state: GameState, sector: SectorDef, baseTicks: number): number {
  const threat = sector.threat;
  if (!threat) return baseTicks;
  const hunted = threat.enemies.some((e) => bandOf(standingWith(state, content.enemies.get(e)!.faction)) === 'hostile');
  const ticks = hunted ? Math.floor((baseTicks * 3) / 4) : baseTicks;
  // The ending (M8-ENGINE, src/domain/endings.ts): sealed, raids come slower in Nacre and Terminus. 1,000 otherwise: unchanged.
  const slow = raidIntervalPermille(state, sector.system);
  return slow === 1000 ? ticks : Math.floor((ticks * slow) / 1000);
}

/** Credits to pay this station's owner to bring a restricted or hostile standing back to neutral (-24); null when not needed. */
export function restitutionCost(state: GameState, station: StationDef): number | null {
  const standing = standingWith(state, station.faction);
  if (standing > -25) return null;
  return (-24 - standing) * RESTITUTION_PER_POINT;
}
