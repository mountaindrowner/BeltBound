import type { Content } from './content-types.ts';
import { addUnits } from './colony.ts';
import type { GameEvent, GameState } from './state.ts';

/**
 * Rescues (M4-17b; masterplan 6.1 "rescue stranded probe"). A landmark with a `rescue` holds one unit of quest
 * cargo: SALVAGE takes it aboard like any salvage (it needs a free cargo space), it is protected cargo (kept through a
 * tow, never sold: no market lists it), and docking at the rescue's station hands it over (`rescued.<landmark>`).
 * Docking, and a tow that ends at that station, both deliver it.
 */
export const rescuedFlag = (landmark: string): string => `rescued.${landmark}`;

export function handOverRescues(content: Content, state: GameState, station: string, events: GameEvent[]): GameState {
  let s = state;
  for (const sector of content.sectors.values()) {
    for (const l of sector.landmarks) {
      if (l.rescue === null || l.rescue.station !== station || s.flags[rescuedFlag(l.id)] || (s.cargo[l.rescue.item] ?? 0) < 1) continue;
      s = { ...s, cargo: addUnits(s.cargo, { [l.rescue.item]: 1 }, -1), flags: { ...s.flags, [rescuedFlag(l.id)]: true } };
      events.push({ type: 'Rescued', landmark: l.id, station, item: l.rescue.item });
    }
  }
  return s;
}
