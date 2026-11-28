import { SIM_HZ } from './clock.ts';
import type { Content, HazardDef } from './content-types.ts';
import type { GameEvent, GameState } from './state.ts';

/**
 * Environmental hazards (masterplan §3: Cinder's heat vents). Inside a vent
 * the ship burns: shields first, then hull, at the vent's rate, and shields do
 * not recharge while it burns. A docked ship is safe. Losing the hull here is
 * handled like any other loss (tow, never game over). Pure, per tick.
 */

export function hazardAt(content: Content, state: GameState, x: number, y: number): HazardDef | null {
  return content.sectors.get(state.sectorId)!.hazards.find((h) => Math.hypot(h.x - x, h.y - y) <= h.radius) ?? null;
}

/** `before` is the state at the start of the tick, so entering a vent is reported once. */
export function stepHazards(content: Content, before: GameState, state: GameState, events: GameEvent[]): GameState {
  if (state.dockedAt !== null) return state;
  const hazard = hazardAt(content, state, state.ship.x, state.ship.y);
  if (!hazard) return state;
  if (before.sectorId !== state.sectorId || hazardAt(content, before, before.ship.x, before.ship.y)?.id !== hazard.id) events.push({ type: 'HazardEntered', hazard: hazard.id });
  let burn = Math.max(1, Math.floor((hazard.damagePerSecond * 1000) / SIM_HZ));
  let { shield, hull } = state.combat;
  const fromShield = Math.min(shield, burn);
  shield -= fromShield;
  burn -= fromShield;
  hull = Math.max(0, hull - burn);
  return { ...state, combat: { ...state.combat, shield, hull, lastHitTick: state.tick } };
}
