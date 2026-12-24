import { readFileSync } from 'node:fs';
import { decodeSave } from '../../src/application/save-codec.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { applyEffects } from '../../src/domain/missions.ts';
import type { GameState } from '../../src/domain/state.ts';

/**
 * Shared set-ups for the M8-ENDGAME E1a unit tests: the v38 finale fixture (licence ending, docked at Dock Nine, a
 * colony with a shipyard at the first claim) loaded into schema 39, and the same pilot hovering over the claim.
 */
export const SITE = 'site.anchor.first-claim';
export const STATION = 'station.anchor.dock-nine';
export const FIXTURE = 'tests/fixtures/save-v38-finale-done-at-dock-nine.json';

export function finale(content: Content): GameState {
  const d = decodeSave(readFileSync(FIXTURE, 'utf8'), content);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  return d.value.state;
}

/** Undocked and still over the first claim (in reach of its yard), with no raid due. */
export function atYard(content: Content, s: GameState = finale(content)): GameState {
  const site = content.sectors.get(s.sectorId)!.claimSites.find((c) => c.id === SITE)!;
  return { ...s, dockedAt: null, docking: null, ship: { ...s.ship, x: site.x, y: site.y + 40, vx: 0, vy: 0 }, encounter: { ...s.encounter, nextSpawnTick: null } };
}

/** Goods into the first claim's storage (the giveStorage effect). */
export function giveStorage(content: Content, s: GameState, goods: Readonly<Record<string, number>>): GameState {
  let out = s;
  for (const [resource, units] of Object.entries(goods)) out = applyEffects(content, out, [{ type: 'giveStorage', resource, units, site: SITE }], []);
  return out;
}

/** The yard building's id at the first claim. */
export const yardOf = (s: GameState): string => s.colonies[0]!.buildings.find((b) => b.yard !== null)!.id;

/** Every flag a mission's start, stage, route or reward effects set (M8-SIDE-EARLY-1: what a shipped unlock may name). */
export function missionFlags(content: Content): Set<string> {
  const flags = new Set<string>();
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) for (const x of v) walk(x);
    else if (v !== null && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      if (o['type'] === 'flag' && typeof o['key'] === 'string') flags.add(o['key']);
      for (const x of Object.values(o)) walk(x);
    }
  };
  for (const m of content.missions.values()) walk([m.startEffects, m.stages, m.rewards]);
  return flags;
}

/** Ticket B1's three side quests (running beside B2) and the done flag each sets (plan §3). */
export const B1_QUESTS: Readonly<Record<string, string>> = { 'mission.ch7.broken-oath': 'side.broken-oath.done', 'mission.ch7.fleet-of-one': 'side.fleet-of-one.done', 'mission.ch8.homecoming': 'side.homecoming.done' };

/**
 * What a shipped unlock may name (M8-ENDGAME B2): a flag a mission sets, a mastery goal's own flag (set by
 * src/domain/mastery.ts when its three parts are done), or a B1 quest's done flag while that quest is not in content yet.
 * Once B1's mission lands its flag must come from the mission itself.
 */
export function reachableUnlocks(content: Content): Set<string> {
  const flags = missionFlags(content);
  for (const g of content.mastery.goals) flags.add(g.id);
  for (const [mission, flag] of Object.entries(B1_QUESTS)) if (!content.missions.has(mission)) flags.add(flag);
  return flags;
}
