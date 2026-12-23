import { bandAt } from '../domain/bands.ts';
import type { Content } from '../domain/content-types.ts';
import { sporesBurning } from '../domain/fauna.ts';
import { hostiles } from '../domain/hostiles.ts';
import type { GameEvent, GameState } from '../domain/state.ts';

/**
 * Losing your ship explained (M6-FEEL-01; owner feedback 2026-11-30: "You beat me, and it immediately took me to Dock 9
 * without telling me a reason why"). When the hull is breached the domain tows the ship home (src/domain/combat.ts
 * `disableShip`, event `ShipDisabled`: the station, the fee it charged and the raw cargo it lost) and docks it, so the
 * station sheet opens at once. This view says what happened in a short card shown over it, and the same words go to the
 * message log. Pure and read-only: the fee and the losses are the event's own numbers, never re-derived here.
 */

export type DefeatCause =
  | { readonly kind: 'foe'; readonly name: string; readonly creature: boolean }
  | { readonly kind: 'vent'; readonly name: string }
  | { readonly kind: 'band'; readonly name: string }
  | { readonly kind: 'spores' }
  | { readonly kind: 'unknown' };

export interface DefeatLoss {
  readonly resource: string;
  readonly name: string;
  readonly units: number;
}

export interface DefeatView {
  /** The card's heading. */
  readonly title: string;
  /** What did it, in a few words ("Beaten by Red Wake Skirmisher"). */
  readonly cause: string;
  readonly causeKind: DefeatCause['kind'];
  /** Where the tow took you: the station and its sector. */
  readonly station: string;
  readonly sector: string;
  /** The tow fee charged (credits), and its line ("Tow fee 300 Cr" or why there was none). */
  readonly fee: number;
  readonly feeLine: string;
  /** Raw cargo lost to the tow, and its line ("Lost 2 ferrite ore" or "Nothing lost"). */
  readonly lost: readonly DefeatLoss[];
  readonly lostLine: string;
  /** The hull as it arrives, and where to fix it. */
  readonly hullLine: string;
  /** The whole story in one line, for the message log and screen readers. */
  readonly log: string;
}

type ShipDisabled = Extract<GameEvent, { type: 'ShipDisabled' }>;

const fmt = (n: number): string => n.toLocaleString('en-US');

/** What breached the hull, read from the state just before the batch that did it: the nearest hostile, else the place. */
export function defeatCause(content: Content, before: GameState | null): DefeatCause {
  if (before === null) return { kind: 'unknown' };
  const ship = before.ship;
  const near = hostiles(before)
    .map((h) => ({ h, d: Math.hypot(h.x - ship.x, h.y - ship.y) }))
    .sort((a, b) => a.d - b.d)[0];
  if (near) {
    const def = content.enemies.get(near.h.def);
    if (def) return { kind: 'foe', name: def.name, creature: def.creature };
  }
  const sector = content.sectors.get(before.sectorId);
  const vent = sector?.hazards.find((hz) => Math.hypot(hz.x - ship.x, hz.y - ship.y) <= hz.radius);
  if (vent) return { kind: 'vent', name: vent.name };
  const band = bandAt(content, before.sectorId, before.tick, ship.x, ship.y, before.flags);
  if (band) return { kind: 'band', name: band.name };
  if (sporesBurning(before)) return { kind: 'spores' };
  return { kind: 'unknown' };
}

function causeWords(cause: DefeatCause): string {
  switch (cause.kind) {
    case 'foe':
      return cause.creature ? `Brought down by ${cause.name}` : `Beaten by ${cause.name}`;
    case 'vent':
      return `Burned out in ${cause.name}`;
    case 'band':
      return `Caught in ${cause.name}`;
    case 'spores':
      return 'Eaten through by spores';
    case 'unknown':
      return 'Your hull gave out';
  }
}

/**
 * The card for one `ShipDisabled` event. `before` is the state before the batch that breached the hull (for the
 * cause); `after` is the state after the tow (the ship's name and its patched hull).
 */
export function defeatView(content: Content, before: GameState | null, after: GameState, e: ShipDisabled): DefeatView {
  const where = [...content.sectors.values()].find((s) => s.stations.some((st) => st.id === e.station));
  const station = where?.stations.find((st) => st.id === e.station)?.name ?? 'the nearest station';
  const sector = where?.name ?? '';
  const cause = defeatCause(content, before);
  const lost = Object.entries(e.lost)
    .filter(([, n]) => n > 0)
    .map(([id, units]) => ({ resource: id, name: content.resources.get(id)?.name.toLowerCase() ?? id, units }))
    .sort((a, b) => b.units - a.units || a.resource.localeCompare(b.resource));
  // The fee is the event's: none when there was nothing to pay with (broke), never more than its cap.
  const feeLine = e.fee > 0 ? `Tow fee ${fmt(e.fee)} Cr` : 'No tow fee: you had too few credits to charge';
  const lostLine = lost.length > 0 ? `Lost ${lost.map((l) => `${fmt(l.units)} ${l.name}`).join(', ')}` : 'Cargo kept: nothing lost';
  const hullLine = 'Hull patched to 30%: repair in the Workshop';
  const what = causeWords(cause);
  return {
    title: 'Hull breached',
    cause: what,
    causeKind: cause.kind,
    station,
    sector,
    fee: e.fee,
    feeLine,
    lost,
    lostLine,
    hullLine,
    log: `Hull breached. ${what}. ${after.shipName} was towed to ${station}${sector && sector !== station ? ` (${sector})` : ''}. ${feeLine}. ${lostLine}. ${hullLine}.`,
  };
}
