import { ABANDON_REPUTATION, MAX_ACCEPTED } from '../domain/contracts.ts';
import { sectorOf } from '../domain/commands.ts';
import type { ContactDef, Content, StationDef } from '../domain/content-types.ts';
import { contactReadings, type SpeciesReading } from '../domain/species.ts';
import { cargoUsed, type GameState } from '../domain/state.ts';
import { shipStats } from '../domain/stats.ts';
import { restrictedBlocker, tradeBuyQuote, tradeSellQuote } from '../domain/trade.ts';
import { atTheDock, visibleContacts } from '../domain/world.ts';
import { BUY_BATCH } from './selectors.ts';

/**
 * What the Market's counter, the Jobs board and the People page show (M6-UI-STATION; docs/design/station-menus/
 * mockup.html). Read-only: every price is the same quote function the Buy and Sell commands use, every "why not" the
 * command's own rule. The words are candidate until the owner reads them (narrative/passes/2026-12-25-dock-pages.md).
 */

const fmt = (n: number): string => n.toLocaleString('en-US');

export const DOCK_WORDS = {
  // The Market.
  hold: 'Your hold',
  sale: 'For sale',
  used: (used: number, room: number): string => `${fmt(used)} of ${fmt(room)}`,
  empty: 'Empty. Go and dig something up.',
  sellOre: 'Sell all ore',
  noOre: 'No ore',
  noBuyer: 'no buyer',
  each: (n: number): string => `${fmt(n)} Cr`,
  sell: (name: string): string => `Sell ${name.toLowerCase()}`,
  buy: (name: string): string => `Buy ${name.toLowerCase()}`,
  /** "12 of 60 at 34 Cr each"; "about" when the price moves as you trade. */
  many: (n: number, max: number, each: number, moves: boolean): string => `${fmt(n)} of ${fmt(max)} at ${moves ? 'about ' : ''}${fmt(each)} Cr each`,
  goSell: (n: number): string => `Sell ${fmt(n)}`,
  goBuy: (n: number): string => `Buy ${fmt(n)}`,
  gain: (n: number): string => `+${fmt(n)} Cr`,
  pay: (n: number): string => `−${fmt(n)} Cr`,
  all: 'All',
  fill: 'Fill',
  less: 'One less',
  more: 'One more',
  howMany: 'How many',
  protectedNote: 'Protected: Sell all never takes it.',
  bestRun: 'Best run',
  soldOut: 'Sold out',
  holdFull: 'Hold full',
  noCredits: 'Not enough credits',
  aboard: (n: number): string => `${fmt(n)} aboard`,
  inStock: (n: number): string => `${fmt(n)} in stock`,
  // The Jobs board.
  kinds: { deliver: 'Deliver', bounty: 'Fight', survey: 'Explore' },
  take: 'Take it',
  tear: 'Turn it down',
  handIn: (n: number): string => `Hand in · +${fmt(n)}`,
  handBack: 'Hand it back',
  handBackSure: `Lose ${Math.abs(ABANDON_REPUTATION)} standing?`,
  tooMany: `You hold ${MAX_ACCEPTED} jobs already`,
  handsFull: 'Hands full',
  notYou: 'Not for you',
  amends: (n: number): string => `Make amends · −${fmt(n)}`,
  bare: 'The board is bare. New slips go up when you take or turn one down, and while you are away.',
  forSale: 'For sale',
  // The People page.
  overheard: 'Overheard on the dock',
  atDock: 'At this dock',
  further: 'Out in the sector',
  fresh: 'NEW',
  spoken: 'You’ve spoken',
  talk: 'Talk',
  flyOver: 'Undock & fly over',
  nobody: 'Nobody here wants a word right now.',
} as const;

// ---------- The Market's counter ----------

export type Side = 'sell' | 'buy';

export interface CounterView {
  readonly side: Side;
  readonly resource: string;
  /** How many are on the counter now (0 when none can be traded), and the most there could be. */
  readonly units: number;
  readonly max: number;
  readonly total: number;
  /** The average price of these units, rounded; `moves` when they do not all cost the same. */
  readonly each: number;
  readonly moves: boolean;
  /** Why nothing can be traded: the button's words, the whole reason, and whether it is money. Null when it can. */
  readonly refusal: { readonly label: string; readonly text: string; readonly money: boolean } | null;
}

function dockedStation(content: Content, state: GameState): StationDef | null {
  return sectorOf(content, state).stations.find((s) => s.id === state.dockedAt) ?? null;
}

/** The most of a good you can buy now: the hold, the station's stock and your credits. The total only grows with units, so halving finds it. */
function mostYouCanBuy(content: Content, state: GameState, station: StationDef, resource: string): number {
  let lo = 0;
  let hi = Math.min(Math.max(0, shipStats(content, state).cargoCapacity - cargoUsed(state.cargo)), state.markets[station.id]?.stock[resource] ?? 0);
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (tradeBuyQuote(content, state, station, resource, mid).total <= state.credits) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/**
 * `wanted` units of a good on the counter (null: everything held when selling, the usual five when buying), kept inside
 * what can be traded, with the exact total the command will pay or charge.
 */
export function counterView(content: Content, state: GameState, side: Side, resource: string, wanted: number | null): CounterView | null {
  const station = dockedStation(content, state);
  if (station === null) return null;
  const W = DOCK_WORDS;
  const name = content.resources.get(resource)?.name ?? resource;
  const none = (label: string, text: string, money = false): CounterView => ({ side, resource, units: 0, max: 0, total: 0, each: 0, moves: false, refusal: { label, text, money } });
  if (station.market[resource] === undefined) return none('No buyer', `${station.name} does not trade ${name.toLowerCase()}`);
  if (side === 'buy') {
    const locked = restrictedBlocker(content, state, station, resource);
    if (locked !== null) return none(W.notYou, locked);
    if ((state.markets[station.id]?.stock[resource] ?? 0) === 0) return none(W.soldOut, `${name}: ${W.soldOut.toLowerCase()}`);
    if (cargoUsed(state.cargo) >= shipStats(content, state).cargoCapacity) return none(W.holdFull, 'Hold full. Sell something first.');
  }
  const max = side === 'sell' ? (state.cargo[resource] ?? 0) : mostYouCanBuy(content, state, station, resource);
  if (max === 0) return side === 'sell' ? none(W.soldOut, `No ${name.toLowerCase()} in the hold`) : none(W.noCredits, `${W.noCredits}: one costs ${fmt(tradeBuyQuote(content, state, station, resource, 1).total)} Cr`, true);
  const units = Math.max(1, Math.min(max, Math.round(wanted ?? (side === 'sell' ? max : BUY_BATCH))));
  const quote = side === 'sell' ? tradeSellQuote : tradeBuyQuote;
  const total = quote(content, state, station, resource, units).total;
  return { side, resource, units, max, total, each: Math.round(total / units), moves: total !== units * quote(content, state, station, resource, 1).total, refusal: null };
}

// ---------- The People page ----------

export interface PersonView {
  readonly id: string;
  /** Who answers, and the rest of their sign ("crucible office"), if any. */
  readonly name: string;
  readonly at: string | null;
  readonly speaker: string;
  readonly readings: readonly SpeciesReading[];
  readonly spoken: boolean;
  /** Talks at your berth; the others are out in the sector. */
  readonly here: boolean;
  /** What a job in the Journal wants with them, in its own short words. */
  readonly job: string | null;
  readonly x: number;
  readonly y: number;
}

/** What an open job wants from talking to this contact: the first objective their conversation settles. */
function jobWith(content: Content, state: GameState, contact: ContactDef): string | null {
  const dialogue = content.dialogues.get(contact.dialogue);
  const sets = new Set(dialogue === undefined ? [] : Object.values(dialogue.nodes).flatMap((n) => n.choices.flatMap((c) => c.effects.flatMap((e) => (e.type === 'flag' ? [e.key] : [])))));
  const active = Object.entries(state.missions.active).sort(([a], [b]) => Number(b === state.missions.pinned) - Number(a === state.missions.pinned));
  for (const [id, progress] of active) {
    for (const o of content.missions.get(id)?.stages[progress.stage]?.objectives ?? []) {
      if (o.kind !== 'flag' || progress.done.includes(o.id) || state.flags[o.key] === true) continue;
      if (o.at === contact.id || o.key === `dialogue.done.${contact.dialogue}` || (o.at === null && sets.has(o.key))) return o.short;
    }
  }
  return null;
}

/** Everyone in this sector you could speak to: those at the dock first, a job's people before the rest. */
export function selectPeople(content: Content, state: GameState): PersonView[] {
  const sector = sectorOf(content, state);
  const station = dockedStation(content, state);
  const people = visibleContacts(sector, state).map((c): PersonView => {
    const dialogue = content.dialogues.get(c.dialogue);
    const [name, ...rest] = c.name.split(' · ');
    return {
      id: c.id,
      name: name!,
      at: rest.length === 0 ? null : rest.join(' · '),
      speaker: dialogue === undefined ? name! : dialogue.nodes[dialogue.start]!.speaker,
      readings: contactReadings(content, c),
      spoken: state.flags[`dialogue.done.${c.dialogue}`] === true,
      here: station !== null && atTheDock(station, c),
      job: jobWith(content, state, c),
      x: c.x,
      y: c.y,
    };
  });
  const rank = (p: PersonView): number => (p.here ? 0 : 4) + (p.job !== null ? 0 : p.spoken ? 2 : 1);
  return people.map((p, i) => ({ p, i })).sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i).map(({ p }) => p);
}
