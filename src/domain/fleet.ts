import { SIM_HZ } from './clock.ts';
import { addUnits, colonyAt, withColony } from './colony.ts';
import type { Content, SectorDef, StationDef } from './content-types.ts';
import { quoteSell } from './market.ts';
import { brokerage, restrictedBlocker, tradeBuyQuote, tradeSellQuote } from './trade.ts';
import { unitBuyPrice, unitSellPrice } from './market.ts';
import { campaignChapter } from './missions.ts';
import { buyMarkupPermille } from './endings.ts';
import { MAX_CREDITS, type FleetOrder, type GameEvent, type GameState, type StoredShip } from './state.ts';
import { evaluateFit, type ShipStats } from './stats.ts';
import { gateRoute } from './world.ts';
import { boosted, specialistPermille } from './specialists.ts';

/**
 * Fleet orders (masterplan v1.0 §7 "Fleet automation"). Parked ships with a
 * hired captain take remote jobs that run as abstract trips: out, work, back,
 * unload at their home station. Jobs use command points (1 in chapter one;
 * light hulls cost 1, medium 2, heavy 4, capitals 6), persist until recalled,
 * and show rate, risk, cargo and the expected take before you commit. Remote
 * mining draws on the sector's regional pool rather than visible rocks; sales
 * move the station market exactly as the player's do. Sectors with raiders
 * wear the hull a little each trip; below 30% the captain brings the ship
 * home. Nothing runs while the game is closed (masterplan: no remote trade
 * offline).
 *
 * Trade routes (masterplan v1.0 §7 "trade route"; 4.2 "establish a trade route"): a captained ship buys a hold
 * of one good at its home station and sells it at another station in the same system, then flies home and goes
 * again. Both ends price through `tradeBuyQuote`/`tradeSellQuote` (brokerage and standing included) against the
 * live markets, which move as for the player. The captain buys only while the far end pays more than the load
 * costs here, fees included, and never spends more credits than you have; otherwise the ship waits at home and
 * checks again each loading cycle. Routes through a lane (fuel) are not flown. Order of a loop: working (buying
 * at home), outbound, unloading (selling at the far end), returning.
 */

/**
 * Command points grow with the campaign chapter (masterplan: 1 in chapter one, 3 in chapter two, ...), plus what every
 * standing building with `commandPoints` adds (M8-ENGINE: the command center).
 */
export function commandPoints(content: Content, state: GameState): number {
  const table = content.fleet.commandPointsByChapter;
  return table[Math.min(campaignChapter(content, state), table.length) - 1]! + buildingCommandPoints(content, state);
}

/** Command points added by buildings standing at your claims (M8-ENGINE). */
export function buildingCommandPoints(content: Content, state: GameState): number {
  let n = 0;
  for (const c of state.colonies) for (const b of c.buildings) n += content.buildings.get(b.def)?.commandPoints ?? 0;
  return n;
}

export function commandCost(content: Content, hullId: string): number {
  return content.fleet.commandCost[content.hulls.get(hullId)!.class];
}

export function commandUsed(content: Content, state: GameState): number {
  return state.hangar.filter((sh) => sh.job !== null).reduce((n, sh) => n + commandCost(content, sh.hullId), 0);
}

export const hasCaptain = (state: GameState, shipId: string): boolean => state.flags[`captain.${shipId}`] === true;

export function captainFee(content: Content, hullId: string): number {
  return content.fleet.captainFee[content.hulls.get(hullId)!.class];
}

function stationById(content: Content, id: string): { station: StationDef; sector: SectorDef } {
  for (const sector of content.sectors.values()) {
    const station = sector.stations.find((s) => s.id === id);
    if (station) return { station, sector };
  }
  throw new Error(`unknown station ${id}`);
}

function shipStatsOf(content: Content, state: GameState, ship: StoredShip): ShipStats {
  return evaluateFit(content, ship.hullId, Object.values(ship.fit).map((i) => state.modules[i]!), Object.keys(ship.fit), ship.openedSpots);
}

/** Resources a remote miner can work in a sector: its field and its rich clusters. */
export function mineableIn(sector: SectorDef): string[] {
  return [...new Set([...sector.field.resources.map((r) => r.resource), ...sector.field.clusters.flatMap((c) => c.resources.map((r) => r.resource))])];
}

export interface JobPlan {
  readonly outTicks: number;
  readonly workTicks: number;
  readonly backTicks: number;
  readonly unloadTicks: number;
  readonly unitsPerTrip: number;
  /** Raiders along the way wear the hull by this much per trip (permille of max), 0 when safe. */
  readonly wearPermille: number;
  /** What a full trip would sell for right now. */
  readonly creditsPerTrip: number;
  /** Trade routes: what the load costs at home now, fees included (0 for other jobs). Profit = credits - cost. */
  readonly costPerTrip: number;
  readonly blocked: string | null;
}

export function stationOf(content: Content, id: string): { station: StationDef; sector: SectorDef } | null {
  for (const sector of content.sectors.values()) {
    const station = sector.stations.find((s) => s.id === id);
    if (station) return { station, sector };
  }
  return null;
}

/** A route between two sectors of one system that needs no lane fuel, as gates crossed; null otherwise. */
export function laneFreeRoute(content: Content, from: string, to: string): number | null {
  if (content.sectors.get(from)!.system !== content.sectors.get(to)!.system) return null;
  const route = gateRoute(content, from, to);
  if (route === null) return null;
  const fuelled = route.some((g) => [...content.sectors.values()].some((x) => x.gates.some((gate) => gate.id === g && gate.fuel > 0)));
  return fuelled ? null : route.length;
}

/** A trade route's numbers now: travel, what a hold costs here and fetches there. Shared by planJob and the loop itself. */
function planTrade(content: Content, state: GameState, ship: StoredShip, order: Extract<FleetOrder, { kind: 'trade' }>): JobPlan {
  const f = content.fleet;
  const { station, sector: home } = stationById(content, ship.station);
  const stats = shipStatsOf(content, state, ship);
  const far = stationOf(content, order.to);
  const resource = content.resources.get(order.resource);
  const gates = far === null ? null : laneFreeRoute(content, home.id, far.sector.id);
  const travel = gates === null ? 0 : (gates === 0 ? f.travelSeconds.sameSector : f.travelSeconds.perGate * gates) * SIM_HZ;
  const wear = far !== null && (far.sector.threat !== null || home.threat !== null) ? f.raidWearPermille : 0;
  const base = { outTicks: travel, workTicks: f.unloadSeconds * SIM_HZ, backTicks: travel, unloadTicks: f.unloadSeconds * SIM_HZ, wearPermille: wear };
  const none = (blocked: string): JobPlan => ({ ...base, unitsPerTrip: 0, creditsPerTrip: 0, costPerTrip: 0, blocked });
  if (far === null || !resource) return none('No route there');
  if (far.station.id === station.id) return none('Sell somewhere other than where it buys');
  if (gates === null) return none('Trade routes stay inside one system: no lanes');
  if (!station.market[order.resource]) return none(`${station.name} does not sell ${resource.name.toLowerCase()}`);
  if (!far.station.market[order.resource]) return none(`${far.station.name} does not buy ${resource.name.toLowerCase()}`);
  const restricted = restrictedBlocker(content, state, station, order.resource);
  if (restricted !== null) return none(restricted);
  if (stats.cargoCapacity <= 0) return none('No cargo space');
  // The captain buys unit by unit while the next unit still sells there for more than it costs here (both
  // stations' fees included, prices moving with each unit), up to the hold, the stock and your credits.
  const homeEntry = station.market[order.resource]!;
  const farEntry = far.station.market[order.resource]!;
  const homeStock = state.markets[station.id]?.stock[order.resource] ?? 0;
  const farStock = state.markets[far.station.id]?.stock[order.resource] ?? 0;
  const feeHere = brokerage(content, state, station).permille;
  const feeThere = brokerage(content, state, far.station).permille;
  const markup = buyMarkupPermille(state);
  let units = 0;
  let spent = 0;
  while (units < stats.cargoCapacity && units < homeStock) {
    const cost = unitBuyPrice(resource, homeEntry.target, homeStock - units, markup);
    const fetch = unitSellPrice(resource, farEntry.target, farStock + units);
    if (fetch * (1000 - feeThere) <= cost * (1000 + feeHere)) break;
    if (spent + Math.ceil((cost * (1000 + feeHere)) / 1000) > state.credits) break;
    spent += Math.ceil((cost * (1000 + feeHere)) / 1000);
    units++;
  }
  let buy = tradeBuyQuote(content, state, station, order.resource, units);
  // Fees round up per trade: trim the load if the exact total would overdraw.
  while (buy.units > 0 && buy.total > state.credits) buy = tradeBuyQuote(content, state, station, order.resource, buy.units - 1);
  const sale = buy.units > 0 ? tradeSellQuote(content, state, far.station, order.resource, buy.units).total : 0;
  const plan: JobPlan = { ...base, unitsPerTrip: buy.units, creditsPerTrip: sale, costPerTrip: buy.total, blocked: null };
  if (buy.units === 0) {
    if (homeStock === 0) return { ...plan, blocked: `${station.name} has none to sell` };
    const first = unitBuyPrice(resource, homeEntry.target, homeStock, markup);
    const fetch = unitSellPrice(resource, farEntry.target, farStock);
    if (fetch * (1000 - feeThere) <= first * (1000 + feeHere)) return { ...plan, blocked: `No margin now: ${resource.name.toLowerCase()} costs ${first.toLocaleString('en-US')} Cr here and fetches ${fetch.toLocaleString('en-US')} Cr at ${far.station.name}` };
    return { ...plan, blocked: 'Not enough credits for a load' };
  }
  if (sale <= buy.total) return { ...plan, blocked: `No margin now: a hold costs ${buy.total.toLocaleString('en-US')} Cr here and fetches ${sale.toLocaleString('en-US')} Cr at ${far.station.name}` };
  return plan;
}

/** Everything a job would do, shared by the command (validation) and the Hangar (preview). */
export function planJob(content: Content, state: GameState, ship: StoredShip, order: FleetOrder): JobPlan {
  if (order.kind === 'trade') return planTrade(content, state, ship, order);
  const f = content.fleet;
  const { station, sector: home } = stationById(content, ship.station);
  const stats = shipStatsOf(content, state, ship);
  const colony = order.kind === 'haul' ? colonyAt(state, order.site) : null;
  const where = order.kind === 'mine' ? content.sectors.get(order.sector) : content.sectors.get(siteSector(content, order.site));
  const route = where ? gateRoute(content, home.id, where.id) : null;
  const travel = route === null ? 0 : (route.length === 0 ? f.travelSeconds.sameSector : f.travelSeconds.perGate * route.length) * SIM_HZ;
  const resource = content.resources.get(order.resource);
  const entry = station.market[order.resource];
  const wear = where && (where.threat !== null || home.threat !== null) ? f.raidWearPermille : 0;
  let units = stats.cargoCapacity;
  let workTicks = 0;
  let blocked: string | null = null;
  if (!where || route === null) blocked = 'No route there';
  else if (!resource || !entry) blocked = `${station.name} does not buy that`;
  else if (stats.cargoCapacity <= 0) blocked = 'No cargo space';
  else if (order.kind === 'mine') {
    if (!(state.flags[`visited.${where.id}`] || where.id === home.id || where.id === state.sectorId || state.sectorRocks[where.id])) blocked = 'Chart the sector first';
    else if (!mineableIn(where).includes(order.resource)) blocked = `No ${resource.name.toLowerCase()} there`;
    else if (stats.miningRateMilli <= 0) blocked = 'Fit a mining laser first';
    else {
      workTicks = Math.ceil((units * 1000 * SIM_HZ) / stats.miningRateMilli);
      // A fleet mining specialist (M8-ENDGAME E1a) brings home more from the same trip.
      units = boosted(units, specialistPermille(content, state, 'fleetMining'));
    }
  } else {
    if (colony === null) blocked = 'You have no colony there';
    else {
      units = Math.min(units, colony.storage[order.resource] ?? 0);
      workTicks = f.unloadSeconds * SIM_HZ;
      if ((colony.storage[order.resource] ?? 0) === 0) blocked = `No ${resource.name.toLowerCase()} in colony storage`;
    }
  }
  const credits = resource && entry && units > 0 ? quoteSell(resource, { target: entry.target, stock: state.markets[station.id]?.stock[order.resource] ?? entry.stock }, units).total : 0;
  return { outTicks: travel, workTicks, backTicks: travel, unloadTicks: f.unloadSeconds * SIM_HZ, unitsPerTrip: Math.max(0, units), wearPermille: wear, creditsPerTrip: credits, costPerTrip: 0, blocked };
}

function siteSector(content: Content, siteId: string): string {
  for (const s of content.sectors.values()) if (s.claimSites.some((c) => c.id === siteId)) return s.id;
  return '';
}

/** Why a ship cannot take this job now, or null. */
export function assignBlocker(content: Content, state: GameState, ship: StoredShip, order: FleetOrder): string | null {
  if (state.dockedAt !== ship.station) return 'Dock where the ship is parked';
  if (!hasCaptain(state, ship.id)) return 'Hire a captain first';
  if (ship.job !== null) return 'Already on a job';
  const hullMax = content.hulls.get(ship.hullId)!.base.hull;
  if (ship.hull * 1000 < hullMax * 1000 * content.fleet.returnBelowPermille) return 'Too damaged: fly it and repair it first';
  const free = commandPoints(content, state) - commandUsed(content, state);
  if (commandCost(content, ship.hullId) > free) return `Needs ${commandCost(content, ship.hullId)} command point${commandCost(content, ship.hullId) === 1 ? '' : 's'}; ${free} free`;
  return planJob(content, state, ship, order).blocked;
}

/** Per tick: every ship on a job moves one tick through its trip. */
export function stepFleet(content: Content, state: GameState, events: GameEvent[]): GameState {
  if (!state.hangar.some((sh) => sh.job !== null)) return state;
  let s = state;
  for (const original of state.hangar) {
    if (original.job === null) continue;
    let ship = s.hangar.find((x) => x.id === original.id)!;
    const job = ship.job!;
    if (job.order.kind === 'trade') {
      s = stepTradeRoute(content, s, ship, events);
      continue;
    }
    const plan = planJob(content, s, ship, job.order);
    const ticks = job.ticks + 1;
    if (job.phase === 'outbound') {
      ship = { ...ship, job: ticks >= plan.outTicks ? { ...job, phase: 'working', ticks: 0 } : { ...job, ticks } };
    } else if (job.phase === 'working') {
      if (ticks < plan.workTicks) ship = { ...ship, job: { ...job, ticks } };
      else if (job.order.kind === 'mine') {
        ship = { ...ship, job: { ...job, phase: 'returning', ticks: 0, cargo: { [job.order.resource]: plan.unitsPerTrip } } };
      } else {
        // Hauling: load what the colony has, up to the hold; wait if there is nothing yet.
        const from = colonyAt(s, job.order.site);
        const have = from?.storage[job.order.resource] ?? 0;
        const units = Math.min(have, plan.unitsPerTrip);
        if (units <= 0) ship = { ...ship, job: { ...job, ticks: plan.workTicks } };
        else {
          s = withColony(s, { ...from!, storage: addUnits(from!.storage, { [job.order.resource]: units }, -1) });
          ship = { ...ship, job: { ...job, phase: 'returning', ticks: 0, cargo: { [job.order.resource]: units } } };
        }
      }
    } else if (job.phase === 'returning') {
      ship = { ...ship, job: ticks >= plan.backTicks ? { ...job, phase: 'unloading', ticks: 0 } : { ...job, ticks } };
    } else if (ticks < plan.unloadTicks) {
      ship = { ...ship, job: { ...job, ticks } };
    } else {
      // Unload: sell at the home station at the live price, take the trip's wear, then go again or stand down.
      const { station } = stationById(content, ship.station);
      const market = s.markets[station.id]!;
      const stock = { ...market.stock };
      let credits = s.credits;
      for (const [id, units] of Object.entries(job.cargo)) {
        const res = content.resources.get(id)!;
        const entry = station.market[id]!;
        const quote = quoteSell(res, { target: entry.target, stock: stock[id] ?? 0 }, units);
        if (credits + quote.total > MAX_CREDITS) continue;
        credits += quote.total;
        stock[id] = quote.stockAfter;
        events.push({ type: 'FleetSold', ship: ship.id, station: station.id, site: job.order.kind === 'haul' ? job.order.site : null, resource: id, units, credits: quote.total });
      }
      s = { ...s, credits, markets: { ...s.markets, [station.id]: { version: market.version + 1, stock } } };
      const hullMax = content.hulls.get(ship.hullId)!.base.hull * 1000;
      const hull = Math.max(1000, ship.hull - Math.floor((hullMax * plan.wearPermille) / 1000));
      const worn = hull < Math.floor((hullMax * content.fleet.returnBelowPermille) / 1000);
      if (job.recalled || worn) {
        events.push({ type: 'FleetJobEnded', ship: ship.id, reason: worn ? 'damaged' : 'recalled' });
        ship = { ...ship, hull, job: null };
      } else ship = { ...ship, hull, job: { ...job, phase: 'outbound', ticks: 0, cargo: {} } };
    }
    const updated = ship;
    s = { ...s, hangar: s.hangar.map((x) => (x.id === updated.id ? updated : x)) };
  }
  return s;
}

/** A route's running profit after `delta` credits, kept within ±MAX_CREDITS. */
const withProfit = (profit: number, delta: number): number => Math.max(-MAX_CREDITS, Math.min(MAX_CREDITS, profit + delta));

/** One tick of a trade-route loop: buy at home, fly out, sell, fly back (see the header). */
function stepTradeRoute(content: Content, state: GameState, original: StoredShip, events: GameEvent[]): GameState {
  let s = state;
  let ship = original;
  const job = ship.job!;
  const order = job.order as Extract<FleetOrder, { kind: 'trade' }>;
  const plan = planTrade(content, s, ship, order);
  const ticks = job.ticks + 1;
  const put = (next: StoredShip): GameState => ({ ...s, hangar: s.hangar.map((x) => (x.id === next.id ? next : x)) });
  if (job.phase === 'working') {
    if (ticks < plan.workTicks) return put({ ...ship, job: { ...job, ticks } });
    // Loading time is up: buy if the far end still pays for it; otherwise wait a loading cycle and look again.
    if (plan.blocked !== null || plan.unitsPerTrip === 0) return put({ ...ship, job: { ...job, ticks: 0 } });
    const { station } = stationById(content, ship.station);
    const quote = tradeBuyQuote(content, s, station, order.resource, plan.unitsPerTrip);
    const market = s.markets[station.id]!;
    s = { ...s, credits: s.credits - quote.total, markets: { ...s.markets, [station.id]: { version: market.version + 1, stock: { ...market.stock, [order.resource]: quote.stockAfter } } } };
    events.push({ type: 'FleetBought', ship: ship.id, station: station.id, resource: order.resource, units: quote.units, credits: quote.total });
    // `profit` (M8-ENDGAME E1a): a trade route's sales minus its purchases since it was assigned.
    return put({ ...ship, job: { ...job, phase: 'outbound', ticks: 0, cargo: { [order.resource]: quote.units }, profit: withProfit(job.profit, -quote.total) } });
  }
  if (job.phase === 'outbound') return put({ ...ship, job: ticks >= plan.outTicks ? { ...job, phase: 'unloading', ticks: 0 } : { ...job, ticks } });
  if (job.phase === 'unloading') {
    if (ticks < plan.unloadTicks) return put({ ...ship, job: { ...job, ticks } });
    const far = stationOf(content, order.to)!;
    const market = s.markets[far.station.id]!;
    const stock = { ...market.stock };
    let credits = s.credits;
    let sold = 0;
    for (const [id, units] of Object.entries(job.cargo)) {
      const quote = tradeSellQuote(content, s, far.station, id, units, stock[id] ?? 0);
      if (credits + quote.total > MAX_CREDITS) continue;
      credits += quote.total;
      sold += quote.total;
      stock[id] = quote.stockAfter;
      events.push({ type: 'FleetSold', ship: ship.id, station: far.station.id, site: null, resource: id, units, credits: quote.total });
    }
    s = { ...s, credits, markets: { ...s.markets, [far.station.id]: { version: market.version + 1, stock } } };
    const hullMax = content.hulls.get(ship.hullId)!.base.hull * 1000;
    const hull = Math.max(1000, ship.hull - Math.floor((hullMax * plan.wearPermille) / 1000));
    ship = { ...ship, hull };
    return put({ ...ship, job: { ...job, phase: 'returning', ticks: 0, cargo: {}, profit: withProfit(job.profit, sold) } });
  }
  // Returning home: stand down if recalled or worn, else load again.
  if (ticks < plan.backTicks) return put({ ...ship, job: { ...job, ticks } });
  const hullMax = content.hulls.get(ship.hullId)!.base.hull * 1000;
  const worn = ship.hull < Math.floor((hullMax * content.fleet.returnBelowPermille) / 1000);
  if (job.recalled || worn) {
    events.push({ type: 'FleetJobEnded', ship: ship.id, reason: worn ? 'damaged' : 'recalled' });
    return put({ ...ship, job: null });
  }
  return put({ ...ship, job: { ...job, phase: 'working', ticks: 0 } });
}
