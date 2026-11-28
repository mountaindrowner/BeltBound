import { SIM_HZ } from './clock.ts';
import { addUnits, colonyAt, withColony } from './colony.ts';
import type { Content, SectorDef, StationDef } from './content-types.ts';
import { quoteSell } from './market.ts';
import { campaignChapter } from './missions.ts';
import { MAX_CREDITS, type FleetOrder, type GameEvent, type GameState, type StoredShip } from './state.ts';
import { evaluateFit, type ShipStats } from './stats.ts';
import { gateRoute } from './world.ts';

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
 */

/** Command points grow with the campaign chapter (masterplan: 1 in chapter one, 3 in chapter two, ...). */
export function commandPoints(content: Content, state: GameState): number {
  const table = content.fleet.commandPointsByChapter;
  return table[Math.min(campaignChapter(content, state), table.length) - 1]!;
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
  return evaluateFit(content, ship.hullId, Object.values(ship.fit).map((i) => state.modules[i]!));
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
  readonly blocked: string | null;
}

/** Everything a job would do, shared by the command (validation) and the Hangar (preview). */
export function planJob(content: Content, state: GameState, ship: StoredShip, order: FleetOrder): JobPlan {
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
    else workTicks = Math.ceil((units * 1000 * SIM_HZ) / stats.miningRateMilli);
  } else {
    if (colony === null) blocked = 'You have no colony there';
    else {
      units = Math.min(units, colony.storage[order.resource] ?? 0);
      workTicks = f.unloadSeconds * SIM_HZ;
      if ((colony.storage[order.resource] ?? 0) === 0) blocked = `No ${resource.name.toLowerCase()} in colony storage`;
    }
  }
  const credits = resource && entry && units > 0 ? quoteSell(resource, { target: entry.target, stock: state.markets[station.id]?.stock[order.resource] ?? entry.stock }, units).total : 0;
  return { outTicks: travel, workTicks, backTicks: travel, unloadTicks: f.unloadSeconds * SIM_HZ, unitsPerTrip: Math.max(0, units), wearPermille: wear, creditsPerTrip: credits, blocked };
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
        events.push({ type: 'FleetSold', ship: ship.id, site: job.order.kind === 'haul' ? job.order.site : null, resource: id, units, credits: quote.total });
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
