import { gunsToBear } from './arcs.ts';
import { bellsIn, isStruck, standingNode, struckFlag } from './chord.ts';
import type { Content, SectorDef } from './content-types.ts';
import type { AsteroidState, GameEvent, GameState } from './state.ts';
import { shipStats } from './stats.ts';
import { subsystemDown } from './systems.ts';

/**
 * Striking the Quor bells (M7-ALIEN-01; docs/design/magitech/alien-magic/v2/README.md, "Strike the bell"): one shot
 * from your guns sets a bell answering at half the beat (src/domain/chord.ts); strike every bell of the sector and
 * their answers meet at a standing node between them, where a humstone seam shows: a rock added to the sector's field
 * at the node, to deep scan and mine like any other.
 *
 * Once per visit: a struck bell stays struck, and the seam stays where it showed, until the ship leaves the sector;
 * leaving forgets both (`forgetChord`, called by src/domain/world.ts `enterSector`), so the next visit strikes again
 * for a fresh seam. Within a visit a seam shows once. Everything is kept in existing state (the struck flags and the
 * rock list), so no save field is added.
 */

/** The seam's yield (humstone units) and its size class. */
export const SEAM_YIELD = 90;
export const SEAM_KIND: AsteroidState['kind'] = 'large';
export const SEAM_RADIUS = 27;
export const SEAM_RESOURCE = 'resource.quartz-crystal';

/** The seam's rock id in a sector. */
export const seamId = (sectorId: string): string => `asteroid.quor-seam.${sectorId.replace(/^sector\./, '')}`;

export type StrikeBlocker = 'docked' | 'not-a-bell' | 'struck' | 'no-weapon' | 'guns-down' | 'out-of-range' | 'no-arc';

/** Why a strike was refused, in the words the toast shows. */
export const STRIKE_REFUSALS: Readonly<Record<StrikeBlocker, string>> = {
  docked: 'undock first',
  'not-a-bell': 'select a Quor bell',
  struck: 'struck already; it is still answering',
  'no-weapon': 'fit a weapon at a station workshop first',
  'guns-down': 'guns are down',
  'out-of-range': 'out of range: fly closer',
  'no-arc': 'out of arc: turn to bring guns to bear',
};

/** Whether `landmark` can be struck now, and if not, why. Shared by the command and the HUD. */
export function strikeBlocker(content: Content, state: GameState, landmark: string): StrikeBlocker | null {
  if (state.dockedAt !== null) return 'docked';
  const sector = content.sectors.get(state.sectorId);
  const bell = sector ? bellsIn(sector).find((b) => b.landmark.id === landmark) : undefined;
  if (!bell || state.flags[`recovered.${landmark}`] === true) return 'not-a-bell';
  if (isStruck(state.flags, bell)) return 'struck';
  const stats = shipStats(content, state);
  if (stats.weapons.length === 0) return 'no-weapon';
  if (state.systems.overheatedTick !== null || subsystemDown(state.systems.subsystems, 'weapons', state.tick)) return 'guns-down';
  const d = Math.hypot(bell.x - state.ship.x, bell.y - state.ship.y);
  if (!stats.weapons.some((w) => d <= w.def.range)) return 'out-of-range';
  if (gunsToBear(content, stats, state.ship, bell.x, bell.y, d).length === 0) return 'no-arc';
  return null;
}

/**
 * Strike a bell (the command has checked `strikeBlocker`): its flag set, `BellStruck`; with every bell of the sector
 * struck, `StandingNode` and the seam shown at the node (`SeamShown`) unless one already showed this visit.
 */
export function strikeBell(content: Content, state: GameState, landmark: string, events: GameEvent[]): GameState {
  const sector = content.sectors.get(state.sectorId)!;
  const bell = bellsIn(sector).find((b) => b.landmark.id === landmark)!;
  let s: GameState = { ...state, flags: { ...state.flags, [struckFlag(landmark)]: true } };
  events.push({ type: 'BellStruck', landmark, x: bell.x, y: bell.y });
  const node = standingNode(sector, s.flags);
  if (node === null) return s;
  events.push({ type: 'StandingNode', sector: sector.id, x: node.x, y: node.y });
  const id = seamId(sector.id);
  if (s.asteroids.some((a) => a.id === id)) return s;
  const seam: AsteroidState = { id, kind: SEAM_KIND, x: node.x, y: node.y, radius: SEAM_RADIUS, resource: SEAM_RESOURCE, initialYield: SEAM_YIELD, remaining: SEAM_YIELD };
  s = { ...s, asteroids: [...s.asteroids, seam] };
  events.push({ type: 'SeamShown', asteroid: id, x: node.x, y: node.y });
  return s;
}

/** Leaving a sector: its bells stop answering for you and its seam closes (the struck flags and the seam rock go). */
export function forgetChord(sector: SectorDef | undefined, state: GameState): GameState {
  if (!sector) return state;
  const bells = bellsIn(sector);
  if (bells.length === 0) return state;
  const struck = bells.filter((b) => isStruck(state.flags, b));
  const id = seamId(sector.id);
  const seam = state.asteroids.some((a) => a.id === id);
  if (struck.length === 0 && !seam) return state;
  const gone = new Set(struck.map((b) => struckFlag(b.landmark.id)));
  const flags = Object.fromEntries(Object.entries(state.flags).filter(([k]) => !gone.has(k))) as Record<string, true>;
  return { ...state, flags, ...(seam ? { asteroids: state.asteroids.filter((a) => a.id !== id) } : {}) };
}
