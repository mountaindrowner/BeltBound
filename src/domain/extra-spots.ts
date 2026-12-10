import { withOpenedSpots } from './arcs.ts';
import type { Content, ExtraMountDef, ExtraSpotRulesDef, HullDef, HullSlotDef, ModuleDef, StationDef } from './content-types.ts';
import { priceAt } from './reputation.ts';
import type { GameState, StoredShip } from './state.ts';

/**
 * Extra spots bought at a shipyard (M6-HARDPOINTS-02; owner 2026-12-05 on the Jackal losing its third gun: "That's
 * fine. We should be able to upgrade it. With fists.", meaning fees: confirmed by the owner, M6-HARDPOINTS-03). A
 * hull's `extraMounts` are hardpoints it does not come with; a station shipyard's Workshop opens one on a ship for a yard fee, and from then on that ship has an
 * ordinary weapon slot there (`withOpenedSpots`). Each ship keeps its own list of opened spots (`GameState.openedSpots`
 * for the ship being flown, `StoredShip.openedSpots` in the hangar); it moves with the ship and is never undone.
 * Pure: the fee rule is content (content/shipyard.json `extraSpots`), the command is `OpenExtraSpot`
 * (src/domain/commands.ts) and the Workshop previews with the same functions (src/application/selectors.ts).
 *
 * Resale (M6-HARDPOINTS-03; owner 2026-12-05: "Selling an upgraded ship: get half the extra-spot fees back"): each ship
 * also keeps what was actually paid for each opened spot (`spotFees`, standing included), and the broker adds
 * `resalePermille` of their sum to its offer for the hull (`spotRefund`; `saleOffer` in src/domain/commands.ts).
 */

/** A ship as far as its hardpoints go: its hull and the spots opened on it. */
export interface SpotShip {
  readonly hullId: string;
  readonly openedSpots?: readonly string[] | undefined;
}

/**
 * The hull a ship flies: its hull with its opened spots as weapon slots, each taking the extra modules the yard rules
 * list for its mount. Throws on an unknown hull, or on opened spots the hull does not have (a save or state that
 * breaks this is refused on load and by the command).
 */
export function hullOf(content: Content, hullId: string, opened: readonly string[] = []): HullDef {
  const hull = content.hulls.get(hullId);
  if (!hull) throw new Error(`unknown hull ${hullId}`);
  if (opened.length === 0) return hull;
  const resolved = withOpenedSpots(hull, opened, content.shipyard.extraSpots);
  if (resolved === null) throw new Error(`${hullId} has no extra spots ${opened.join(', ')}`);
  return resolved;
}

/** The flown ship's (or a parked ship's) hull with its opened spots. */
export function shipHull(content: Content, ship: SpotShip): HullDef {
  return hullOf(content, ship.hullId, ship.openedSpots ?? []);
}

/** Can this module go in this slot by kind: the slot's own type, or a family an opened spot also takes. */
export function slotTakes(slot: Pick<HullSlotDef, 'type' | 'alsoTakes'>, def: Pick<ModuleDef, 'slotType' | 'family'>): boolean {
  return def.slotType === slot.type || (slot.alsoTakes?.includes(def.family) ?? false);
}

/** A station shipyard: a station that sells hulls (content/sectors.json `hangar`; menu text "Sold at shipyards"). */
export function hasShipyard(station: Pick<StationDef, 'hangar'>): boolean {
  return station.hangar.length > 0;
}

/**
 * The list fee for opening a spot on a hull that already has `alreadyOpened` spots opened (before standing):
 * max(class floor, `listPermille` of the list price) × (`stepPermille`/1000)^alreadyOpened, to the nearest `roundTo`.
 * Exact integer arithmetic, so the same hull and count always cost the same.
 */
export function extraSpotPrice(rules: ExtraSpotRulesDef, hull: Pick<HullDef, 'class' | 'price'>, alreadyOpened: number): number {
  if (!Number.isSafeInteger(alreadyOpened) || alreadyOpened < 0) throw new Error(`bad spot count ${alreadyOpened}`);
  const base = BigInt(Math.max(rules.floors[hull.class], Math.floor((hull.price * rules.listPermille) / 1000)));
  const num = base * BigInt(rules.stepPermille) ** BigInt(alreadyOpened);
  const den = 1000n ** BigInt(alreadyOpened) * BigInt(rules.roundTo);
  // Round half up to the nearest `roundTo`.
  const steps = (num * 2n + den) / (den * 2n);
  return Number(steps * BigInt(rules.roundTo));
}

/** The fee at this station today: the list fee at the station's standing price, as every yard service is. */
export function extraSpotFee(content: Content, state: GameState, station: StationDef, hull: Pick<HullDef, 'class' | 'price'>, alreadyOpened: number): number {
  const rules = content.shipyard.extraSpots;
  if (rules === null) throw new Error('no extra spot rules');
  return priceAt(state, station, extraSpotPrice(rules, hull, alreadyOpened));
}

/** One extra spot of a ship, as the Workshop shows it. */
export interface SpotQuote {
  readonly spot: ExtraMountDef;
  readonly opened: boolean;
  /** What opening it costs here now (null once opened, or where no yard opens spots). */
  readonly price: number | null;
  /** Why it cannot be opened now (the command's own refusal), or null. */
  readonly blocker: { readonly code: string; readonly text: string } | null;
}

/** The ship a spot command names: the one being flown, or one parked in the hangar. */
export function spotShipById(state: GameState, shipId: string): (SpotShip & { readonly spotFees: Readonly<Record<string, number>>; readonly name: string; readonly fitVersion: number; readonly parked: StoredShip | null }) | null {
  if (shipId === state.activeShipId) return { hullId: state.hullId, openedSpots: state.openedSpots, spotFees: state.spotFees, name: state.shipName, fitVersion: state.fitVersion, parked: null };
  const sh = state.hangar.find((x) => x.id === shipId);
  return sh ? { hullId: sh.hullId, openedSpots: sh.openedSpots, spotFees: sh.spotFees, name: sh.name, fitVersion: sh.fitVersion, parked: sh } : null;
}

/** The yard station the player is docked at, or null. */
function dockedYard(content: Content, state: GameState): StationDef | null {
  if (state.dockedAt === null) return null;
  const station = content.sectors.get(state.sectorId)?.stations.find((s) => s.id === state.dockedAt);
  return station ?? null;
}

/**
 * Why `spotId` cannot be opened on ship `shipId` now, or null; and its price here. The OpenExtraSpot command and the
 * Workshop both use it. A parked ship must be at this station, home and out of the yard.
 */
export function openSpotQuote(content: Content, state: GameState, shipId: string, spotId: string): { readonly price: number | null; readonly blocker: { readonly code: string; readonly text: string } | null } {
  const no = (code: string, text: string, price: number | null = null) => ({ price, blocker: { code, text } });
  const rules = content.shipyard.extraSpots;
  if (rules === null) return no('no-yard', 'No yard opens extra spots');
  const ship = spotShipById(state, shipId);
  if (ship === null) return no('unknown-ship', 'You do not have that ship');
  const hull = content.hulls.get(ship.hullId)!;
  const spot = hull.extraMounts.find((e) => e.id === spotId);
  if (spot === undefined) return no('unknown-spot', `The ${hull.name} has no spot ${spotId}`);
  const opened = ship.openedSpots ?? [];
  if (opened.includes(spotId)) return no('already-open', 'That spot is already open');
  const station = dockedYard(content, state);
  if (station === null) return no('not-docked', 'Dock at a shipyard to open spots');
  if (!hasShipyard(station)) return no('no-shipyard', 'No shipyard here: try a station that sells hulls');
  const price = extraSpotFee(content, state, station, hull, opened.length);
  if (ship.parked !== null) {
    if (ship.parked.station !== station.id) return no('elsewhere', `The ${ship.name} is parked at another station`, price);
    if (ship.parked.job !== null) return no('on-a-job', `The ${ship.name} is out on a job`, price);
    // The same test as `inYard` (src/domain/shipyard.ts), kept here so stats need not import the yard.
    if (state.colonies.some((c) => c.buildings.some((b) => b.yard?.jobs.some((j) => j.ship === shipId) === true))) return no('in-yard', `The ${ship.name} is in the shipyard`, price);
  }
  if (price > state.credits) return no('insufficient-credits', `Needs ${price.toLocaleString('en-US')} Cr`, price);
  return { price, blocker: null };
}

/** Every extra spot of a ship, opened or not, with its price and blocker (the Workshop's locked sockets). */
export function spotQuotes(content: Content, state: GameState, shipId: string): SpotQuote[] {
  const ship = spotShipById(state, shipId);
  if (ship === null) return [];
  const opened = ship.openedSpots ?? [];
  return content.hulls.get(ship.hullId)!.extraMounts.map((spot) => {
    if (opened.includes(spot.id)) return { spot, opened: true, price: null, blocker: null };
    const q = openSpotQuote(content, state, shipId, spot.id);
    return { spot, opened: false, price: q.price, blocker: q.blocker };
  });
}

/** What selling a ship gives back for its opened spots: `resalePermille` of the fees paid, rounded down, and how many. */
export function spotRefund(content: Content, spotFees: Readonly<Record<string, number>>): { readonly credits: number; readonly spots: number } {
  const fees = Object.values(spotFees);
  const rules = content.shipyard.extraSpots;
  const paid = fees.reduce((sum, fee) => sum + fee, 0);
  return { credits: rules === null ? 0 : Math.floor((paid * rules.resalePermille) / 1000), spots: fees.length };
}

/**
 * The fees a save from before schema 29 is taken to have paid for its opened spots (it kept no record): the list fee
 * with no standing, the spots taken in the hull's order, so the n-th costs `extraSpotPrice(…, n − 1)`. The total is
 * what the list fee rule charges for that many spots on that hull whatever the order they were bought in.
 */
export function listSpotFees(content: Content, hullId: string, opened: readonly string[]): Record<string, number> {
  const rules = content.shipyard.extraSpots;
  const hull = content.hulls.get(hullId);
  if (rules === null || hull === undefined) return Object.fromEntries(opened.map((id) => [id, 0]));
  return Object.fromEntries(sortedSpots(hull, opened).map((id, n) => [id, extraSpotPrice(rules, hull, n)]));
}

/** The opened spot ids in the hull's own order (so slot order, and firing order, never depend on when they were bought). */
export function sortedSpots(hull: Pick<HullDef, 'extraMounts'>, ids: readonly string[]): string[] {
  return hull.extraMounts.map((e) => e.id).filter((id) => ids.includes(id));
}

/** A ship's opened spots and fees once the spots its hull no longer offers are taken off, and the fees to refund. */
export interface KeptSpots {
  readonly openedSpots: readonly string[];
  readonly spotFees: Readonly<Record<string, number>>;
  /** The full fee paid for every spot taken off (the player paid for what the hull now comes with). */
  readonly refund: number;
}

/**
 * The spots of a ship that are still extra spots of its hull, with their fees; the rest are taken off and their fees
 * refunded in full (M7-MAIN-GUNS: eight extra spots, the owner's turret marks on the spine, became main mounts every
 * ship of the hull comes with, under the same slot id, so a gun fitted there stays where it is). Used once, by the
 * v33 to v34 save migration. An unknown hull keeps its spots as written (the save is refused after migrating).
 *
 * `listFee(n)`: the list fee of the n-th spot opened on this hull, for a spot taken off with no fee on record. Only a
 * v28 save has one: the v28 to v29 migration lists fees from today's content, which no longer counts the spot, so
 * the refund is the list fee for its place in the ship's opened spots, as that migration would have recorded it.
 */
export function keptSpots(hull: Pick<HullDef, 'extraMounts'> | undefined, opened: readonly string[], fees: Readonly<Record<string, number>>, listFee: (n: number) => number = () => 0): KeptSpots {
  if (hull === undefined) return { openedSpots: opened, spotFees: fees, refund: 0 };
  const still = new Set(hull.extraMounts.map((e) => e.id));
  const openedSpots = opened.filter((id) => still.has(id));
  const spotFees = Object.fromEntries(Object.entries(fees).filter(([id]) => still.has(id)));
  const gone = [...new Set([...opened, ...Object.keys(fees)])].filter((id) => !still.has(id));
  const refund = gone.reduce((sum, id) => sum + (fees[id] ?? listFee(opened.indexOf(id))), 0);
  return { openedSpots, spotFees, refund };
}
