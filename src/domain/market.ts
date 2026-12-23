import type { ResourceDef } from './content-types.ts';

/**
 * Station pricing (masterplan Part IV §6, Markets). All results are whole
 * credits. Starter raw resources quote their reference as the typical *sell*
 * price, so the internal base is reference / 0.88.
 *
 *   scarcity = clamp(0.70, 1.55, 1 + 0.45 * (target - stock) / target)
 *   player sells at floor(base * scarcity * 0.88)
 *   player buys  at ceil (base * scarcity * 1.12)
 *
 * Prices are computed unit by unit as stock moves, so large trades feel their
 * own price impact and a buy/sell round trip at one station always loses.
 */
export interface MarketEntry {
  readonly target: number;
  readonly stock: number;
}

function scarcityPermille(target: number, stock: number): number {
  const raw = 1000 + Math.round((450 * (target - stock)) / target);
  return Math.max(700, Math.min(1550, raw));
}

/** Credits the station pays for one unit when it holds `stock`. */
export function unitSellPrice(resource: ResourceDef, target: number, stock: number): number {
  // base * scarcity * 0.88 with base = reference / 0.88  ->  reference * scarcity
  return Math.max(1, Math.floor((resource.referencePrice * scarcityPermille(target, stock)) / 1000));
}

/**
 * Credits the station charges for one unit when it holds `stock`, at `markupPermille` over the base (1,120 = the
 * masterplan's 1.12; an ending can lower it, src/domain/endings.ts `buyMarkupPermille`).
 */
export function unitBuyPrice(resource: ResourceDef, target: number, stock: number, markupPermille = 1120): number {
  // reference / 0.88 * scarcity * markup (at 1,120 exactly the old reference * scarcity * 112 / 88, to the credit)
  return Math.ceil((resource.referencePrice * scarcityPermille(target, stock) * markupPermille) / (1000 * 880));
}

export interface Quote {
  readonly units: number;
  readonly total: number;
  readonly stockAfter: number;
}

export function quoteSell(resource: ResourceDef, entry: MarketEntry, units: number): Quote {
  let total = 0;
  let stock = entry.stock;
  for (let i = 0; i < units; i++) {
    total += unitSellPrice(resource, entry.target, stock);
    stock += 1;
  }
  return { units, total, stockAfter: stock };
}

/** Quote buying up to `units` at `markupPermille` (see `unitBuyPrice`); limited by station stock. */
export function quoteBuy(resource: ResourceDef, entry: MarketEntry, units: number, markupPermille = 1120): Quote {
  let total = 0;
  let stock = entry.stock;
  let bought = 0;
  while (bought < units && stock > 0) {
    total += unitBuyPrice(resource, entry.target, stock, markupPermille);
    stock -= 1;
    bought += 1;
  }
  return { units: bought, total, stockAfter: stock };
}
