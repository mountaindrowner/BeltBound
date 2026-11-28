import type { GameEvent } from '../domain/state.ts';

/**
 * What a batch of game events means for the open panel and the player's touch input.
 *
 * - 'reopen': a panel opens or closes (docking, undocking, a conversation): drop any touch in progress, since the
 *   surface under the thumb changes, and re-sync the panel.
 * - 'refresh': something a panel shows changed in the background (a fleet ship's trip): re-sync the panel only.
 *   The player's thumb is not touched: a crewed ship selling a load three systems away must never let go of the
 *   stick or the brake in flight (bug found by the chapter 3 play-through: every Burro trip dropped the stick).
 * - 'none': nothing for the panels.
 */
export type PanelEffect = 'none' | 'refresh' | 'reopen';

const REOPEN: ReadonlySet<GameEvent['type']> = new Set(['Docked', 'Undocked', 'DialogueOpened', 'DialogueClosed', 'ChoiceResolved']);
const REFRESH: ReadonlySet<GameEvent['type']> = new Set(['FleetSold', 'FleetJobEnded', 'FleetBought']);

export function panelEffect(events: readonly GameEvent[]): PanelEffect {
  let effect: PanelEffect = 'none';
  for (const e of events) {
    if (REOPEN.has(e.type)) return 'reopen';
    if (REFRESH.has(e.type)) effect = 'refresh';
  }
  return effect;
}
