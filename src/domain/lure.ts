import type { Content, EnemyDef } from './content-types.ts';
import { encounterResolved } from './encounters.ts';
import type { GameState } from './state.ts';

/**
 * Decoys (masterplan 5.2 "Comet Maw optional fight or decoy"; §9 "creatures respond to emissions"). A creature
 * with a `lure` follows released cargo it wants instead of you: release the units within range of it (fighting)
 * or of its post (still waiting) and the encounter ends `decoyed`. The fight is never required: the decoy is
 * open from the moment it is armed, in any phase, and costs only the cargo. Shared by the ReleaseLure command and
 * the HUD's LURE button.
 */

export function lureOf(content: Content, state: GameState, encounter: string): EnemyDef['lure'] {
  const post = state.encounter.scripted.find((e) => e.id === encounter);
  return post ? (content.enemies.get(post.enemy)?.lure ?? null) : null;
}

export type LureBlocker = 'unknown' | 'no-lure' | 'docked' | 'elsewhere' | 'out-of-range' | 'no-cargo';

/** Why the lure cannot be released now (with the words for it), or null. */
export function lureBlocker(content: Content, state: GameState, encounter: string): { readonly code: LureBlocker; readonly text: string } | null {
  const post = state.encounter.scripted.find((e) => e.id === encounter);
  if (!post || encounterResolved(state, encounter)) return { code: 'unknown', text: 'Nothing here to lure away' };
  const def = content.enemies.get(post.enemy);
  const lure = def?.lure ?? null;
  if (!def || lure === null) return { code: 'no-lure', text: `The ${def?.name ?? 'enemy'} will not take a lure` };
  if (state.dockedAt !== null) return { code: 'docked', text: 'Undock first' };
  if (state.sectorId !== post.sector) return { code: 'elsewhere', text: `The ${def.name} is in another sector` };
  const engaged = state.encounter.enemy?.encounter === encounter ? state.encounter.enemy : null;
  const x = engaged?.x ?? post.x;
  const y = engaged?.y ?? post.y;
  const reach = lure.range + def.collisionRadius;
  if (Math.hypot(state.ship.x - x, state.ship.y - y) > reach) return { code: 'out-of-range', text: `Get within ${Math.round(reach)} of the ${def.name} to release the lure` };
  const name = content.resources.get(lure.resource)?.name.toLowerCase() ?? lure.resource;
  const have = state.cargo[lure.resource] ?? 0;
  if (have < lure.units) return { code: 'no-cargo', text: `Needs ${lure.units} ${name} in the hold to release (${have}/${lure.units})` };
  return null;
}

/** The scripted creature in this sector that a lure could turn, if any (for the HUD button). */
export function lurableHere(content: Content, state: GameState): string | null {
  for (const post of state.encounter.scripted) {
    if (post.sector !== state.sectorId) continue;
    if (content.enemies.get(post.enemy)?.lure) return post.id;
  }
  return null;
}
