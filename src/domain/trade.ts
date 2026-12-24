import type { Content, StationDef } from './content-types.ts';
import { buyMarkupPermille } from './endings.ts';
import { quoteBuy, quoteSell } from './market.ts';
import { stationBand, standingWith } from './reputation.ts';
import { discounted, FUEL_CELL_RESOURCE, specialistPermille } from './specialists.ts';
import type { GameState, MarketMemory } from './state.ts';

/**
 * Trade between stations (masterplan v1.0 §6 Markets and 3.1 "learn spreads
 * and cargo limits"). The Sell and Buy commands, the Trade tab and the trade
 * objectives all price through `tradeSellQuote`/`tradeBuyQuote`, so the total
 * a button shows is the total the command pays or charges.
 *
 * Brokerage: a station may charge a fee on each trade's total (content
 * `brokerage.permille`). A flag (a registration, a permit) can lower it; the
 * lowest rate whose flag is set applies. Restricted standing with the owners
 * raises it by a quarter and hostile standing by half (the masterplan's
 * Freeport "cost of opposition: higher brokerage fees"). Fees are rounded up
 * and never exceed half a trade, so a sale always pays something.
 *
 * Memory: docking (and undocking, and being towed in) records the station's
 * stock and the tick. Prices follow from stock, so the remembered stock gives
 * back exactly the prices you saw, with the same slippage for a full hold.
 */

const MAX_FEE_PERMILLE = 500;
const OPPOSITION_PERMILLE = { hostile: 1500, restricted: 1250, neutral: 1000, trusted: 1000, allied: 1000 } as const;

export interface TradeQuote {
  readonly units: number;
  /** Before the fee. */
  readonly gross: number;
  readonly fee: number;
  /** Sale: what reaches you. Purchase: what you pay. */
  readonly total: number;
  readonly stockAfter: number;
}

/**
 * The brokerage this station charges you today, in permille, with the reduction that applies (if any). A brokerage
 * specialist (M8-ENDGAME E1a, src/domain/specialists.ts) takes its share off the result.
 */
export function brokerage(content: Content, state: GameState, station: StationDef): { readonly permille: number; readonly reduction: string | null } {
  let permille = station.brokerage.permille;
  let reduction: string | null = null;
  for (const r of station.brokerage.reductions) {
    if (state.flags[r.flag] === true && r.permille < permille) {
      permille = r.permille;
      reduction = r.label;
    }
  }
  if (permille === 0) return { permille: 0, reduction };
  const standing = Math.min(MAX_FEE_PERMILLE, Math.ceil((permille * OPPOSITION_PERMILLE[stationBand(state, station)]) / 1000));
  return { permille: discounted(standing, specialistPermille(content, state, 'brokerage')), reduction };
}

const feeOn = (gross: number, permille: number): number => Math.min(Math.floor(gross / 2), Math.ceil((gross * permille) / 1000));

/** Selling `units` here, against the live stock or a remembered one. */
export function tradeSellQuote(content: Content, state: GameState, station: StationDef, resource: string, units: number, stock = state.markets[station.id]?.stock[resource] ?? 0): TradeQuote {
  const def = content.resources.get(resource)!;
  const entry = station.market[resource]!;
  const q = quoteSell(def, { target: entry.target, stock }, units);
  const fee = feeOn(q.total, brokerage(content, state, station).permille);
  return { units: q.units, gross: q.total, fee, total: q.total - fee, stockAfter: q.stockAfter };
}

/**
 * Buying up to `units` here (limited by stock), against the live stock or a remembered one, at the ending's markup
 * (src/domain/endings.ts). Fuel cells take a fuel specialist's share off their price (M8-ENDGAME E1a).
 */
export function tradeBuyQuote(content: Content, state: GameState, station: StationDef, resource: string, units: number, stock = state.markets[station.id]?.stock[resource] ?? 0): TradeQuote {
  const def = content.resources.get(resource)!;
  const entry = station.market[resource]!;
  const q = quoteBuy(def, { target: entry.target, stock }, units, buyMarkupPermille(state));
  const gross = resource === FUEL_CELL_RESOURCE ? discounted(q.total, specialistPermille(content, state, 'fuelPrice')) : q.total;
  const fee = feeOn(gross, brokerage(content, state, station).permille);
  return { units: q.units, gross, fee, total: gross + fee, stockAfter: q.stockAfter };
}

/**
 * Why this station will not sell you `item` (a resource, module or hull id) from its restricted list,
 * or null (masterplan v1.0 Helix "cost of opposition: restricted corporate markets"). A permit flag or
 * standing with the owners of at least the list's minimum opens it; restricted or hostile standing
 * closes it whatever papers you hold. Shared by Buy, BuyModule, BuyHull and the docked views.
 */
export function restrictedBlocker(content: Content, state: GameState, station: StationDef, item: string): string | null {
  const list = station.restricted;
  if (list === null || !(list.goods.includes(item) || list.modules.includes(item) || list.hulls.includes(item))) return null;
  const band = stationBand(state, station);
  if (band === 'hostile' || band === 'restricted') return `Restricted list closed to you: make amends with the ${content.factions.get(station.faction)?.name ?? 'owners'} first`;
  if (state.flags[list.permit] === true || standingWith(state, station.faction) >= list.minStanding) return null;
  return list.lockedText;
}

/** Remember what this station's market looks like now. */
export function notePrices(state: GameState, stationId: string): GameState {
  const market = state.markets[stationId];
  if (!market) return state;
  const memory: MarketMemory = { tick: state.tick, stock: market.stock };
  return { ...state, marketMemory: { ...state.marketMemory, [stationId]: memory } };
}

export function allStations(content: Content): { readonly sector: string; readonly station: StationDef }[] {
  return [...content.sectors.values()].flatMap((sector) => sector.stations.map((station) => ({ sector: sector.id, station })));
}

export interface KnownPrice {
  readonly station: StationDef;
  readonly sector: string;
  /** Active ticks since you saw it. */
  readonly ageTicks: number;
  /** What one unit fetched there (after its fee) and cost there (with its fee). */
  readonly unitSell: number;
  readonly unitBuy: number;
  readonly stock: number;
}

/** What you remember about `resource` at every other station that trades it, best sale first. */
export function knownPrices(content: Content, state: GameState, resource: string, except: string | null): KnownPrice[] {
  const out: KnownPrice[] = [];
  for (const { sector, station } of allStations(content)) {
    if (station.id === except || !station.market[resource]) continue;
    const memory = state.marketMemory[station.id];
    const stock = memory?.stock[resource];
    if (memory === undefined || stock === undefined) continue;
    out.push({
      station,
      sector,
      ageTicks: Math.max(0, state.tick - memory.tick),
      unitSell: tradeSellQuote(content, state, station, resource, 1, stock).total,
      unitBuy: tradeBuyQuote(content, state, station, resource, 1, stock).total,
      stock,
    });
  }
  return out.sort((a, b) => b.unitSell - a.unitSell || a.station.id.localeCompare(b.station.id));
}

export interface HoldRun {
  readonly units: number;
  /** Buying the hold here, fee included. */
  readonly cost: number;
  readonly to: KnownPrice;
  /** Selling it there at the prices you saw, slippage and their fee included. */
  readonly sale: number;
  readonly profit: number;
}

/**
 * The best run for one hold of `resource`: buy `capacity` units here (or what the station has) and sell
 * them at the remembered station that pays most for the whole load. Null when nothing is known elsewhere.
 */
export function bestHoldRun(content: Content, state: GameState, station: StationDef, resource: string, capacity: number): HoldRun | null {
  const buy = tradeBuyQuote(content, state, station, resource, capacity);
  if (buy.units === 0) return null;
  let best: HoldRun | null = null;
  for (const known of knownPrices(content, state, resource, station.id)) {
    const sale = tradeSellQuote(content, state, known.station, resource, buy.units, known.stock).total;
    const run: HoldRun = { units: buy.units, cost: buy.total, to: known, sale, profit: sale - buy.total };
    if (best === null || run.profit > best.profit) best = run;
  }
  return best;
}
