import type { RandomEncounterDef } from './content-types.ts';
import type { GameState } from './state.ts';

/**
 * What the campaign's ending changes after the finale (M8-ENGINE; docs/design/campaign-ch7-8-2026-12.md §4.2). Pure:
 * it reads only the ending flag (`ending.open`, `ending.license` or `ending.seal`, set by the Heart decision) and is
 * called where each rule already lives. Nothing is stored but the flag. With no ending flag every number here is the
 * game's ordinary one, so nothing changes before the decision.
 *
 * | Rule | Open | License | Seal | Where |
 * |---|---|---|---|---|
 * | Buy markup (a station selling to you) | 1,080 | 1,120 | 1,120 | src/domain/trade.ts `tradeBuyQuote`, src/domain/fleet.ts |
 * | Contract pay (new offers) | ×1,000 | ×1,150 | ×1,000 | src/domain/contracts.ts `makeTerms` |
 * | Random encounter weights | distress ×2, salvage ×1.5 | (the checkpoint entry `requires` the flag) | creature and machine ×0.5 | src/domain/random-encounters.ts `entryFor` |
 * | Raid interval in Nacre and Terminus | ×1,000 | ×1,000 | ×1,500 | src/domain/reputation.ts `raidIntervalTicks` |
 *
 * None of them closes a gate, sector, station, plan, recipe, claim or mission (masterplan 8.3).
 */

export type Ending = 'open' | 'license' | 'seal';

/** The station buy markup (permille) with no ending: the market's own (src/domain/market.ts). */
export const BASE_BUY_MARKUP = 1120;
const OPEN_BUY_MARKUP = 1080;
const LICENSE_CONTRACT_PAY = 1150;
/** Systems whose sector raids come slower once the Heart is sealed (its agitation drew creatures and machines in). */
const SEALED_QUIET_SYSTEMS: readonly string[] = ['system.nacre', 'system.terminus'];
const SEALED_RAID_INTERVAL = 1500;

/** The ending chosen at the Heart, from its flag, or null before the decision (open first, then license, then seal). */
export function endingOf(state: Pick<GameState, 'flags'>): Ending | null {
  if (state.flags['ending.open'] === true) return 'open';
  if (state.flags['ending.license'] === true) return 'license';
  if (state.flags['ending.seal'] === true) return 'seal';
  return null;
}

/** What a station charges over the base price when it sells to you, permille (1,120 normally; 1,080 in an open Reach). */
export function buyMarkupPermille(state: Pick<GameState, 'flags'>): number {
  return endingOf(state) === 'open' ? OPEN_BUY_MARKUP : BASE_BUY_MARKUP;
}

/** A new contract offer's pay, permille of its terms (1,150 under the coalition's charter; old offers keep theirs). */
export function contractPayPermille(state: Pick<GameState, 'flags'>): number {
  return endingOf(state) === 'license' ? LICENSE_CONTRACT_PAY : 1000;
}

/** A random encounter entry's weight, permille of its listed weight. */
export function encounterWeightPermille(state: Pick<GameState, 'flags'>, entry: Pick<RandomEncounterDef, 'kind'>): number {
  const ending = endingOf(state);
  if (ending === 'open') return entry.kind === 'distress' ? 2000 : entry.kind === 'salvage' ? 1500 : 1000;
  if (ending === 'seal') return entry.kind === 'creature' || entry.kind === 'machine' ? 500 : 1000;
  return 1000;
}

/** The sector raid interval in `system`, permille of its listed interval (sealed: slower in Nacre and Terminus). */
export function raidIntervalPermille(state: Pick<GameState, 'flags'>, system: string): number {
  return endingOf(state) === 'seal' && SEALED_QUIET_SYSTEMS.includes(system) ? SEALED_RAID_INTERVAL : 1000;
}

/** An elective's reward stream (M8-ENDGAME E1a, docs/design/endgame-side-quests-2026-12.md §4.3). */
export type ElectiveRewardStream = 'credits' | 'goods' | 'relic';

/**
 * An elective reward stream's share under the ending, permille: open Reach goods ×1.25 (salvage everywhere), the
 * coalition's charter credits ×1.15 (the same 1,150 as contracts), a sealed Heart relic cores ×1.5 (research); 1,000
 * otherwise. E1b's electives read it.
 */
export function electiveRewardPermille(state: Pick<GameState, 'flags'>, stream: ElectiveRewardStream): number {
  const ending = endingOf(state);
  if (ending === 'open' && stream === 'goods') return 1250;
  if (ending === 'license' && stream === 'credits') return LICENSE_CONTRACT_PAY;
  if (ending === 'seal' && stream === 'relic') return 1500;
  return 1000;
}
