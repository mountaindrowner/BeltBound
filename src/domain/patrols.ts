import type { EnemyDef } from './content-types.ts';
import { standingWith } from './reputation.ts';
import type { EnemyState, GameState } from './state.ts';

/**
 * Security patrols (masterplan Part IV §9 "Helix security"; v1.0 factions,
 * Helix "cost of opposition: checkpoints"). A patrol is an ordinary sector
 * threat with papers to check: unless your standing with its faction is at
 * or below the line it engages at, it closes, hails you (a warning when your
 * standing is low) and moves on. A ship you have fired on fights back; the
 * mark is its `lastHitTick` (0 until the player's guns first hit it), so a
 * provoked patrol needs no new saved state. Scripted encounters are never
 * patrols: a blockade armed by a mission always fights.
 */

/** True once the player has hit this ship. */
export const provoked = (enemy: EnemyState): boolean => enemy.lastHitTick > 0;

/** Whether this enemy fights you now. Ordinary raiders always do; a patrol only when you are wanted or have fired on it. */
export function engages(def: EnemyDef, enemy: EnemyState, state: GameState): boolean {
  if (def.patrol === null || enemy.encounter !== null) return true;
  return provoked(enemy) || standingWith(state, def.faction) <= def.patrol.engagesAtOrBelow;
}

/** A patrol that will not fight you: it checks your transponder and moves on. */
export const passing = (def: EnemyDef, enemy: EnemyState, state: GameState): boolean => !engages(def, enemy, state);

/** What a passing patrol says when it hails, and whether it is a warning. */
export function hailOf(def: EnemyDef, state: GameState): { readonly text: string; readonly warning: boolean } | null {
  if (def.patrol === null) return null;
  const warning = standingWith(state, def.faction) <= def.patrol.warnsAtOrBelow;
  return { text: warning ? def.patrol.warning : def.patrol.hail, warning };
}
