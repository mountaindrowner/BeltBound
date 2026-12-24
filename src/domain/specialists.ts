import type { Content, HullClass, SpecialistKind } from './content-types.ts';
import type { GameState } from './state.ts';

/**
 * Specialists (M8-ENDGAME E1a; docs/design/endgame-side-quests-2026-12.md §4.5, §8.1): passive standing discounts and
 * bonuses from content/specialists.json, each active while its `unlockedBy` flag is set. A rule reads them through one
 * function at the place the rule already lives, so a preview and its charge always agree. Nine kinds, nine sites:
 * - `fleetMining`: units a fleet mining trip brings home (src/domain/fleet.ts `planJob`);
 * - `towFee`: a wreck's tow fee (`towFee`, src/domain/commands.ts RecoverWreck and the target card);
 * - `restoreParts`, `restoreTime`: a restoration's materials and active time (src/domain/shipyard.ts `restoreQuote`, `jobTicks`);
 * - `assembly`: a yard build's assembly fee (`buildQuote`, `moduleQuote`, and an allied yard's `contractQuote`);
 * - `hullPrice`: a hangar's hull price (`hullPrice`, src/domain/commands.ts BuyHull and the Hangar view);
 * - `repair`: credits per hull point (`repairPrice`, src/domain/commands.ts Repair and the Workshop);
 * - `fuelPrice`: fuel cells bought at a market (src/domain/trade.ts `tradeBuyQuote`);
 * - `brokerage`: a station's trade fee (src/domain/trade.ts `brokerage`).
 * With no specialist unlocked every factor is exactly 1000, so nothing changes.
 */

/** Fuel cells (the `fuelPrice` kind's good); src/domain/commands.ts `FUEL_CELL` names the same id. */
export const FUEL_CELL_RESOURCE = 'resource.fuel-cell';
/** No stack of discounts takes a rule below half. */
export const SPECIALIST_FLOOR_PERMILLE = 500;

/**
 * The product of every active specialist's effects of `kind` (those for every hull, and those for `hullClass` when it
 * is given), in permille, never below 500. Integer maths in a fixed order (content order), so it replays the same.
 */
export function specialistPermille(content: Content, state: GameState, kind: SpecialistKind, hullClass: HullClass | null = null): number {
  let p = 1000;
  for (const sp of content.specialists.values()) {
    if (state.flags[sp.unlockedBy] !== true) continue;
    for (const e of sp.effects) if (e.kind === kind && (e.hullClass === null || e.hullClass === hullClass)) p = Math.round((p * e.permille) / 1000);
  }
  return Math.max(SPECIALIST_FLOOR_PERMILLE, p);
}

/** A cost after the specialists of `kind`: rounded up, so a discount never gives more than its share (1000 = unchanged). */
export const discounted = (amount: number, permille: number): number => (permille === 1000 ? amount : Math.ceil((amount * permille) / 1000));

/** A yield after the specialists of `kind`: rounded down (1000 = unchanged). */
export const boosted = (amount: number, permille: number): number => (permille === 1000 ? amount : Math.floor((amount * permille) / 1000));

/** The specialists working for you now, in content order (Fleet > Specialists). */
export function activeSpecialists(content: Content, state: GameState): readonly string[] {
  return [...content.specialists.values()].filter((sp) => state.flags[sp.unlockedBy] === true).map((sp) => sp.id);
}
