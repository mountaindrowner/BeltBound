import { SIM_HZ } from '../domain/clock.ts';
import { bellBeat, bellsIn, chordTouch, isStruck, nextNode, standingNode } from '../domain/chord.ts';
import { STRIKE_REFUSALS, strikeBlocker } from '../domain/chord-bells.ts';
import type { Content } from '../domain/content-types.ts';
import type { GameState } from '../domain/state.ts';

/**
 * What the HUD and the scanner say about the Quor chord field (M7-ALIEN-01, src/domain/chord.ts). Read-only views
 * over the same rules the simulation runs: the touch (`chordTouch`), the next node (`nextNode`) and the strike's
 * blocker (`strikeBlocker`). Words: instrument readouts in capitals, dry and measured (art/style/depth-and-shapes.md
 * §7; DECISIONS 2026-12-07 "poetry held in disdain"). The pass that chose them:
 * narrative/passes/2026-12-07-quor-chord/words.md.
 */

export const CHORD_WORDS = {
  /** The vitals tag while the ship sits in a node. */
  recharge: 'RECHARGE x3',
  /** The vitals tag while a lone ring passes over the ship. */
  held: 'RECHARGE ON HOLD',
  /** The scanner on a bell: it gives up on the pitch. */
  pitch: 'PITCH: OFF SCALE',
  /** The scanner once every bell is struck. */
  standing: 'STANDING NODE: SEAM',
  /** The target card's name for the seam under the standing node. */
  seamName: 'Humstone seam',
  /** The STRIKE button's reason when it is ready. */
  strikeReady: 'One shot: it answers at half the beat',
} as const;

/** "1.5S": seconds to the half second, rounded up, as the instruments print them. */
export function chordSeconds(ticks: number): string {
  const halves = Math.max(1, Math.ceil((ticks * 2) / SIM_HZ));
  return `${halves % 2 === 0 ? halves / 2 : (halves / 2).toFixed(1)}S`;
}

export const nodeIn = (ticks: number): string => `NODE ${chordSeconds(ticks)}`;

/** The vitals tag beside the Arcshell bar: in a node, under a lone ring, the next node charted, or nothing. */
export interface ChordTagView {
  readonly kind: 'node' | 'ring' | 'next';
  readonly text: string;
}

export function chordTag(content: Content, state: GameState): ChordTagView | null {
  if (state.dockedAt !== null) return null;
  const sector = content.sectors.get(state.sectorId);
  if (!sector || bellsIn(sector).length === 0) return null;
  const touch = chordTouch(content, state);
  if (touch === 'node') return { kind: 'node', text: CHORD_WORDS.recharge };
  if (touch === 'ring') return { kind: 'ring', text: CHORD_WORDS.held };
  const next = nextNode(sector, state.flags, state.tick, state.ship.x, state.ship.y);
  return next === null ? null : { kind: 'next', text: nodeIn(next.inTicks) };
}

/**
 * The scanner's readout on a Quor bell (the target card's lines): its beat, measured (`BEAT 4S`, or `BEAT 2:1` once
 * struck: struck twice, it answers once), the pitch it cannot read, and the standing node once every bell is struck.
 * Null for anything that is not a bell.
 */
export function bellReadout(content: Content, state: GameState, landmark: string): readonly string[] | null {
  const sector = content.sectors.get(state.sectorId);
  const bell = sector ? bellsIn(sector).find((b) => b.landmark.id === landmark) : undefined;
  if (!sector || !bell) return null;
  const struck = isStruck(state.flags, bell);
  const lines = [struck ? 'BEAT 2:1' : `BEAT ${chordSeconds(bellBeat(bell, false))}`, CHORD_WORDS.pitch];
  if (standingNode(sector, state.flags) !== null) lines.push(CHORD_WORDS.standing);
  return lines;
}

/** The STRIKE action on a bell not yet struck this visit (null otherwise): enabled when one shot can land. */
export function strikeAction(content: Content, state: GameState, landmark: string): { readonly kind: 'strike'; readonly label: string; readonly enabled: boolean; readonly reason: string } | null {
  const blocker = strikeBlocker(content, state, landmark);
  if (blocker === 'not-a-bell' || blocker === 'struck' || blocker === 'docked') return null;
  const reason = blocker === null ? CHORD_WORDS.strikeReady : STRIKE_REFUSALS[blocker];
  return { kind: 'strike', label: 'STRIKE', enabled: blocker === null, reason: reason.charAt(0).toUpperCase() + reason.slice(1) };
}
