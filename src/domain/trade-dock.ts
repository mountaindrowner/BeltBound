import { SIM_HZ } from './clock.ts';
import { addUnits, powerReport, storageCapacity, storageUsed, sumUnits, withColony } from './colony.ts';
import type { BuildingDef, Content, StationDef } from './content-types.ts';
import { tradeBuyQuote, tradeSellQuote } from './trade.ts';
import { gateRoute, sectorOfSite } from './world.ts';
import { MAX_CREDITS, type BuildingState, type ColonyState, type GameEvent, type GameState, type TradeOrder } from './state.ts';

/**
 * Trade docks (masterplan v1.0 §7 buildings: "automated trade"; §6 "automated route UI: pick source,
 * destination, item ... reserve stock"; chapter 4.2 "establish a trade route"). A dock owns one shuttle
 * that runs one standing order between its colony and a station in the same system:
 *
 * - sell: load up to `cargo` units of a good from colony storage, keeping `keep` back, fly to the
 *   station, sell at the live price (brokerage included, the market moves as for the player), fly home;
 * - buy: fly out, buy what storage lacks below `keep` (as far as credits, the station's stock and the
 *   colony's free room allow), fly home and unload.
 *
 * A trip is `loadSeconds` at home, then the flight each way: `sameSector` seconds inside the colony's
 * sector, `perGate` seconds for every gate crossed. Lanes to other systems are not flown. The shuttle
 * works only while the dock has power, and never while the game is closed (masterplan: no remote trade
 * offline). Goods aboard are the shuttle's, not storage's; a load that cannot be unloaded waits aboard.
 */

/** Goods named as a quantity in a sentence: "ferrite plates", "fuel cells" (countable names take an s). */
export function goodsName(content: Content, resource: string): string {
  const name = content.resources.get(resource)!.name.toLowerCase();
  // Countable goods take a plural ("4 comet specimens", "2 power cores"); bulk goods (ore, ice, glass, lattice) do not.
  return /(cell|charge|specimen|circuit|core|coil|fragment)$/.test(name) ? `${name}s` : name;
}

/** A sell trip waits for at least this share of a full load (as cargo drones do). */
const MIN_LOAD_DIVISOR = 3;

export interface DockStation {
  readonly station: StationDef;
  readonly sector: string;
  /** Gates crossed from the colony's sector. */
  readonly gates: number;
}

/** Stations a dock at this colony can reach: every station in the colony's system, nearest first. */
export function dockStations(content: Content, colony: ColonyState): DockStation[] {
  const home = sectorOfSite(content, colony.site);
  const system = content.sectors.get(home)!.system;
  const out: DockStation[] = [];
  for (const sector of content.sectors.values()) {
    if (sector.system !== system) continue;
    const route = gateRoute(content, home, sector.id);
    // Lanes between systems cost fuel and are not part of a dock's beat; a route through one is not offered.
    if (route === null || route.some((g) => [...content.sectors.values()].some((x) => x.gates.some((gate) => gate.id === g && gate.fuel > 0)))) continue;
    for (const station of sector.stations) out.push({ station, sector: sector.id, gates: route.length });
  }
  return out.sort((a, b) => a.gates - b.gates || a.station.id.localeCompare(b.station.id));
}

/** One leg of the shuttle's trip, in ticks. */
export function legTicks(def: BuildingDef, gates: number): number {
  const t = def.trade!;
  return (gates === 0 ? t.sameSector : t.perGate * gates) * SIM_HZ;
}

export function loadTicks(def: BuildingDef): number {
  return def.trade!.loadSeconds * SIM_HZ;
}

export function minimumSellLoad(def: BuildingDef): number {
  return Math.ceil(def.trade!.cargo / MIN_LOAD_DIVISOR);
}

/** Why this order cannot be set on this dock, or null. The SetRoute command and the colony sheet share it. */
export function routeBlocker(content: Content, colony: ColonyState, building: BuildingState, order: TradeOrder): string | null {
  const def = content.buildings.get(building.def)!;
  if (def.trade === null) return 'Only a trade dock runs routes';
  if (order.kind !== 'sell' && order.kind !== 'buy') return 'A route sells or buys';
  if (!Number.isSafeInteger(order.keep) || order.keep < 0 || order.keep > 10_000) return 'Keep a whole number of units, 0 to 10,000';
  const resource = content.resources.get(order.resource);
  if (!resource) return 'Unknown goods';
  const reach = dockStations(content, colony).find((x) => x.station.id === order.station);
  if (!reach) return 'That station is outside this system';
  if (!reach.station.market[order.resource]) return `${reach.station.name} does not trade ${resource.name.toLowerCase()}`;
  return null;
}

/** What one trip of this order looks like now: legs, units and credits (a preview, from the same rules as the step). */
export interface TradePlan {
  readonly station: StationDef;
  readonly legTicks: number;
  readonly loadTicks: number;
  /** Units the next trip would carry now (0: it waits). */
  readonly units: number;
  /** Credits the next trip would earn (sell) or cost (buy) at today's prices. */
  readonly credits: number;
  /** Why the shuttle waits at home, or null when it can go. */
  readonly waiting: string | null;
}

export function planTrade(content: Content, state: GameState, colony: ColonyState, building: BuildingState, order: TradeOrder): TradePlan {
  const def = content.buildings.get(building.def)!;
  const reach = dockStations(content, colony).find((x) => x.station.id === order.station)!;
  const station = reach.station;
  const name = goodsName(content, order.resource);
  const have = colony.storage[order.resource] ?? 0;
  let units: number;
  let credits = 0;
  let waiting: string | null = null;
  if (order.kind === 'sell') {
    units = Math.min(def.trade!.cargo, Math.max(0, have - order.keep));
    if (units < minimumSellLoad(def)) {
      waiting = `Waiting for ${minimumSellLoad(def)}+ ${name} above the ${order.keep} kept`;
      units = 0;
    } else credits = tradeSellQuote(content, state, station, order.resource, units).total;
  } else {
    const room = storageCapacity(content, colony) - storageUsed(colony);
    const want = Math.min(def.trade!.cargo, Math.max(0, order.keep - have), Math.max(0, room));
    units = affordable(content, state, station, order.resource, want);
    if (order.keep - have <= 0) waiting = `Stocked: ${have}/${order.keep} ${name}`;
    else if (room <= 0) waiting = 'Waiting: colony storage is full';
    else if (units === 0) waiting = (state.markets[station.id]?.stock[order.resource] ?? 0) === 0 ? `${station.name} has no ${name}` : `Waiting: not enough credits for ${name}`;
    if (units > 0) credits = tradeBuyQuote(content, state, station, order.resource, units).total;
  }
  return { station, legTicks: legTicks(def, reach.gates), loadTicks: loadTicks(def), units, credits, waiting };
}

/** The most of `want` units that the station stocks and the player can pay for. */
function affordable(content: Content, state: GameState, station: StationDef, resource: string, want: number): number {
  let units = Math.min(want, state.markets[station.id]?.stock[resource] ?? 0);
  while (units > 0 && tradeBuyQuote(content, state, station, resource, units).total > state.credits) units--;
  return units;
}

/** Per tick, after the colonies: every powered dock with a route moves its shuttle one tick. */
export function stepTradeDocks(content: Content, state: GameState, events: GameEvent[]): GameState {
  let s = state;
  for (const start of state.colonies) {
    if (!start.buildings.some((b) => b.route !== null)) continue;
    const power = powerReport(content, start);
    for (const original of start.buildings) {
      if (original.route === null || !power.powered.has(original.id)) continue;
      s = stepDock(content, s, start.id, original.id, events);
    }
  }
  return s;
}

function stepDock(content: Content, state: GameState, colonyId: string, buildingId: string, events: GameEvent[]): GameState {
  let colony = state.colonies.find((c) => c.id === colonyId)!;
  const building = colony.buildings.find((b) => b.id === buildingId)!;
  const route = building.route!;
  const order = route.order;
  const def = content.buildings.get(building.def)!;
  const plan = planTrade(content, state, colony, building, order);
  const ticks = route.ticks + 1;
  let s = state;
  let next = route;
  const station = plan.station;

  if (route.phase === 'home') {
    if (ticks < plan.loadTicks) next = { ...route, ticks };
    else if (order.kind === 'sell') {
      if (plan.units === 0) next = { ...route, ticks: plan.loadTicks };
      else {
        colony = { ...colony, storage: addUnits(colony.storage, { [order.resource]: plan.units }, -1) };
        next = { ...route, phase: 'outbound', ticks: 0, cargo: { [order.resource]: plan.units } };
      }
    } else next = plan.waiting === null ? { ...route, phase: 'outbound', ticks: 0, cargo: {} } : { ...route, ticks: plan.loadTicks };
  } else if (route.phase === 'outbound') {
    if (ticks < plan.legTicks) next = { ...route, ticks };
    else {
      // At the station: trade at the live price, exactly as the player would.
      const market = s.markets[station.id]!;
      if (order.kind === 'sell') {
        const units = route.cargo[order.resource] ?? 0;
        const quote = tradeSellQuote(content, s, station, order.resource, units);
        if (units > 0 && s.credits + quote.total <= MAX_CREDITS) {
          s = { ...s, credits: s.credits + quote.total, markets: { ...s.markets, [station.id]: { version: market.version + 1, stock: { ...market.stock, [order.resource]: quote.stockAfter } } } };
          events.push({ type: 'DockTraded', site: colony.site, building: building.id, kind: 'sell', station: station.id, resource: order.resource, units, credits: quote.total });
          next = { ...route, phase: 'returning', ticks: 0, cargo: {} };
        } else next = { ...route, phase: 'returning', ticks: 0 };
      } else {
        // Buy what is still wanted now, as far as stock, credits and room at home allow.
        const room = storageCapacity(content, colony) - storageUsed(colony);
        const want = Math.min(def.trade!.cargo, Math.max(0, order.keep - (colony.storage[order.resource] ?? 0)), Math.max(0, room));
        const units = affordable(content, s, station, order.resource, want);
        if (units > 0) {
          const quote = tradeBuyQuote(content, s, station, order.resource, units);
          s = { ...s, credits: s.credits - quote.total, markets: { ...s.markets, [station.id]: { version: market.version + 1, stock: { ...market.stock, [order.resource]: quote.stockAfter } } } };
          events.push({ type: 'DockTraded', site: colony.site, building: building.id, kind: 'buy', station: station.id, resource: order.resource, units, credits: quote.total });
        }
        next = { ...route, phase: 'returning', ticks: 0, cargo: units > 0 ? { [order.resource]: units } : {} };
      }
    }
  } else if (ticks < plan.legTicks) next = { ...route, ticks };
  else {
    // Home: unload what fits; the rest waits aboard until there is room.
    let room = storageCapacity(content, colony) - storageUsed(colony);
    const moved: Record<string, number> = {};
    for (const [id, units] of Object.entries(route.cargo).sort(([a], [b]) => a.localeCompare(b))) {
      const n = Math.min(units, room);
      if (n > 0) moved[id] = n;
      room -= n;
    }
    colony = { ...colony, storage: addUnits(colony.storage, moved, 1) };
    const left = addUnits(route.cargo, moved, -1);
    next = sumUnits(left) > 0 ? { ...route, ticks: plan.legTicks, cargo: left } : { ...route, phase: 'home', ticks: 0, cargo: {} };
  }
  const updated = { ...colony, buildings: colony.buildings.map((b) => (b.id === building.id ? { ...b, route: next } : b)) };
  return withColony(s, updated);
}

/** One line for the dock's row: what the shuttle is doing. */
export function dockStatus(content: Content, state: GameState, colony: ColonyState, building: BuildingState): string {
  const route = building.route;
  if (route === null) return 'No route: pick what to sell or buy';
  const plan = planTrade(content, state, colony, building, route.order);
  const name = goodsName(content, route.order.resource);
  const pct = (n: number): number => (plan.legTicks > 0 ? Math.min(99, Math.floor((n * 100) / plan.legTicks)) : 0);
  if (!powerReport(content, colony).powered.has(building.id)) return 'Unpowered: the shuttle waits';
  if (route.phase === 'outbound') return route.order.kind === 'sell' ? `Flying ${sumUnits(route.cargo)} ${name} to ${plan.station.name} · ${pct(route.ticks)}%` : `Flying to ${plan.station.name} to buy ${name} · ${pct(route.ticks)}%`;
  if (route.phase === 'returning') return route.ticks >= plan.legTicks ? 'Home: waiting for room in storage' : `Returning${sumUnits(route.cargo) > 0 ? ` with ${sumUnits(route.cargo)} ${name}` : ''} · ${pct(route.ticks)}%`;
  return plan.waiting ?? 'Loading';
}
