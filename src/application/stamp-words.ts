import { SIM_HZ } from '../domain/clock.ts';
import { sectorOf } from '../domain/commands.ts';
import type { Content } from '../domain/content-types.ts';
import type { GameState } from '../domain/state.ts';

/**
 * The words on the station terminal's rubber stamp (M7-PHYS-03-STAMP, docs/design/interactive-physicality-2026-12.md
 * §5 proposal 3; words pass narrative/passes/2026-12-12-stamp-words.md). Read-only: the docked station's faction picks
 * the stamp, the game clock dates it. Nothing here decides a rule; the stamp only marks what a command already did.
 */

/** What the stamp marks: goods sold, or a contract taken from the board. */
export type StampKind = 'sell' | 'accept';

export interface StampWords {
  /** The big word, in capitals (at most 7 letters: it fits the ink box on a phone row). */
  readonly word: string;
  /** The date line under it: the ship's clock, hours and minutes of play. */
  readonly line: string;
}

/**
 * Each port stamps in its own house style. Most use the plain pair; the Belt Union files a job like a claim (Oriel's
 * stamps and staples), and the Klykk Mutual counts a sale as a settled debt and a job taken as a debt now owed, which to
 * a Klykk is the start of a friendship (species card: owing and being owed is how Klykk are close).
 */
export const STAMP_WORDS: Readonly<Record<'default' | string, Readonly<Record<StampKind, string>>>> = {
  default: { sell: 'SOLD', accept: 'SIGNED' },
  'faction.belt-union': { sell: 'SOLD', accept: 'FILED' },
  'faction.klykk-mutual': { sell: 'SETTLED', accept: 'OWED' },
};

/** A port's own pair, by whose port it is (a job's slip keeps the stamp of the board it came from). */
export function stampWordsOf(faction: string): Readonly<Record<StampKind, string>> {
  return STAMP_WORDS[faction] ?? STAMP_WORDS['default']!;
}

/** Hours and minutes of play on the ship's clock ("04:12"; past 99 hours it keeps counting). */
export function stampClock(tick: number): string {
  const minutes = Math.max(0, Math.floor(tick / SIM_HZ / 60));
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** The stamp for `kind` at the docked station (the plain stamp when not docked or the station is unknown). */
export function stampWords(content: Content, state: GameState, kind: StampKind): StampWords {
  const station = state.dockedAt === null ? undefined : sectorOf(content, state).stations.find((s) => s.id === state.dockedAt);
  const set = stampWordsOf(station?.faction ?? 'default');
  return { word: set[kind], line: stampClock(state.tick) };
}
