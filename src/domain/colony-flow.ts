import { SIM_HZ } from './clock.ts';
import { burnTicks, firstColony, machineStatus, powerReport, siteOf, storageCapacity, storageUsed, type MachineStatus } from './colony.ts';
import type { Content } from './content-types.ts';
import { haulerCycleTicks, minerCycleTicks, minimumLoad, nearestRock } from './drones.ts';
import type { ColonyState, GameState } from './state.ts';
import { planTrade } from './trade-dock.ts';
import { rocksIn, sectorOfSite } from './world.ts';

/**
 * A forecast of what the colony moves in the next minute, built only from the
 * rules the tick functions use (machineStatus, powerReport, the drone trip
 * timings). It reads state and never changes it. Rates are units per minute
 * and may be fractional; they are a display forecast, never applied to state.
 */

export const TICKS_PER_MINUTE = 60 * SIM_HZ;

export type FlowSource = { readonly kind: 'building'; readonly id: string } | { readonly kind: 'drone'; readonly id: string };

export interface FlowEntry {
  readonly source: FlowSource;
  readonly resource: string;
  /** Units per minute: positive into colony storage, negative out of it. */
  readonly perMinute: number;
}

export interface MachineFlow {
  readonly building: string;
  readonly status: MachineStatus;
  /** Share of full speed the machine can keep up: 1 flat out, 0 stopped. */
  readonly pace: number;
  /** Batches per minute at full speed. */
  readonly batchesPerMinute: number;
  /** For a machine waiting on inputs: the input that holds it back most. */
  readonly limitedBy: string | null;
}

export interface DroneFlow {
  readonly drone: string;
  /** Units per minute this drone moves (into storage for a miner, out of it for a cargo drone). */
  readonly perMinute: number;
  /** What it could move flat out with nothing in the way; 0 when it has no workable job. */
  readonly capacityPerMinute: number;
}

export interface ColonyFlow {
  readonly entries: readonly FlowEntry[];
  readonly machines: readonly MachineFlow[];
  readonly drones: readonly DroneFlow[];
  /** Net change of used storage per minute (reserved inputs count as used, as in storageUsed). */
  readonly storageNetPerMinute: number;
}

/** Units per minute a mining drone of `defId` would bring home from the nearest rock of `resource`, or 0 if there is none. */
export function minerRatePerMinute(content: Content, state: GameState, defId: string, resource: string, rockId: string | null = null, colony: ColonyState | null = firstColony(state)): number {
  if (colony === null) return 0;
  const def = content.drones.get(defId)!;
  const site = siteOf(content, colony);
  const rocks = rocksIn(content, state, sectorOfSite(content, colony.site));
  // A drone already heading for a live rock keeps it; otherwise it takes the nearest, as stepDrones does.
  const current = rockId === null ? undefined : rocks.find((a) => a.id === rockId && a.remaining > 0 && a.resource === resource);
  const rock = current ?? nearestRock({ asteroids: rocks }, resource, site.x, site.y);
  if (rock === null) return 0;
  const cycle = minerCycleTicks(content, def, site, rock);
  return cycle === null ? 0 : (def.cargo * TICKS_PER_MINUTE) / cycle;
}

/** The forecast for one colony (the first claim unless another is named). */
export function colonyFlow(content: Content, state: GameState, colony: ColonyState | null = firstColony(state)): ColonyFlow {
  if (colony === null) return { entries: [], machines: [], drones: [], storageNetPerMinute: 0 };
  const site = siteOf(content, colony);
  const sector = content.sectors.get(sectorOfSite(content, colony.site))!;
  const power = powerReport(content, colony);
  const full = storageUsed(colony) >= storageCapacity(content, colony);
  const entries: FlowEntry[] = [];
  const net: Record<string, number> = {};
  const add = (source: FlowSource, resource: string, perMinute: number): void => {
    if (perMinute === 0) return;
    entries.push({ source, resource, perMinute });
    net[resource] = (net[resource] ?? 0) + perMinute;
  };
  const droneFlows = new Map<string, DroneFlow>();

  // 1. Mining drones bring raw goods in (nothing lands while storage is full).
  for (const d of colony.drones) {
    const def = content.drones.get(d.def)!;
    if (def.role !== 'miner') continue;
    const capacity = d.task?.kind === 'mine' ? minerRatePerMinute(content, state, d.def, d.task.resource, d.rock, colony) : 0;
    const rate = full ? 0 : capacity;
    if (d.task?.kind === 'mine') add({ kind: 'drone', id: d.id }, d.task.resource, rate);
    droneFlows.set(d.id, { drone: d.id, perMinute: rate, capacityPerMinute: capacity });
  }

  // 2. Machines. A running one works flat out; one waiting for inputs keeps
  // the pace its inputs arrive at, after running machines have taken theirs.
  const machines: MachineFlow[] = [];
  const spare: Record<string, number> = { ...net };
  const paces = new Map<string, { pace: number; limitedBy: string | null }>();
  for (const b of colony.buildings) {
    if (b.recipe === null || machineStatus(content, colony, b, power) !== 'running') continue;
    const recipe = content.recipes.get(b.recipe)!;
    const perMinute = TICKS_PER_MINUTE / (recipe.seconds * SIM_HZ);
    for (const [id, units] of Object.entries(recipe.inputs)) spare[id] = (spare[id] ?? 0) - units * perMinute;
    paces.set(b.id, { pace: 1, limitedBy: null });
  }
  for (const b of colony.buildings) {
    if (b.recipe === null || machineStatus(content, colony, b, power) !== 'waiting-inputs') continue;
    const recipe = content.recipes.get(b.recipe)!;
    const perMinute = TICKS_PER_MINUTE / (recipe.seconds * SIM_HZ);
    let pace = 1;
    let limitedBy: string | null = null;
    for (const [id, units] of Object.entries(recipe.inputs).sort(([a], [z]) => a.localeCompare(z))) {
      const share = Math.max(0, Math.min(1, (spare[id] ?? 0) / (units * perMinute)));
      if (share < pace) {
        pace = share;
        limitedBy = id;
      }
    }
    for (const [id, units] of Object.entries(recipe.inputs)) spare[id] = (spare[id] ?? 0) - units * perMinute * pace;
    paces.set(b.id, { pace, limitedBy });
  }
  for (const b of colony.buildings) {
    const def = content.buildings.get(b.def)!;
    if (def.machine === null) continue;
    const status = machineStatus(content, colony, b, power);
    const recipe = b.recipe === null ? null : content.recipes.get(b.recipe)!;
    const batches = recipe === null ? 0 : TICKS_PER_MINUTE / (recipe.seconds * SIM_HZ);
    const { pace, limitedBy } = paces.get(b.id) ?? { pace: 0, limitedBy: null };
    machines.push({ building: b.id, status, pace, batchesPerMinute: batches, limitedBy });
    if (recipe === null || pace === 0) continue;
    for (const [id, units] of Object.entries(recipe.inputs)) add({ kind: 'building', id: b.id }, id, -units * batches * pace);
    for (const [id, units] of Object.entries(recipe.outputs)) add({ kind: 'building', id: b.id }, id, units * batches * pace);
  }

  // 3. Cargo drones take goods out: as much as is on hand plus what arrives, up to what their trips carry.
  for (const d of colony.drones) {
    const def = content.drones.get(d.def)!;
    if (def.role !== 'hauler') continue;
    const task = d.task;
    const station = task?.kind === 'sell' ? sector.stations.find((s) => s.id === task.station) : undefined;
    if (task?.kind !== 'sell' || station === undefined || !station.market[task.resource]) {
      droneFlows.set(d.id, { drone: d.id, perMinute: 0, capacityPerMinute: 0 });
      continue;
    }
    const capacity = (def.cargo * TICKS_PER_MINUTE) / haulerCycleTicks(def, site, station);
    const stock = colony.storage[task.resource] ?? 0;
    const onHand = stock >= minimumLoad(def) ? stock : 0;
    // What earlier cargo drones already take from the same stock is not there for this one.
    const taken = entries.filter((e) => e.resource === task.resource && e.source.kind === 'drone' && e.perMinute < 0).reduce((n, e) => n - e.perMinute, 0);
    const produced = entries.filter((e) => e.resource === task.resource && e.perMinute > 0).reduce((n, e) => n + e.perMinute, 0);
    const consumed = entries.filter((e) => e.resource === task.resource && e.source.kind === 'building' && e.perMinute < 0).reduce((n, e) => n - e.perMinute, 0);
    const rate = Math.max(0, Math.min(capacity, onHand + produced - consumed - taken));
    add({ kind: 'drone', id: d.id }, task.resource, -rate);
    droneFlows.set(d.id, { drone: d.id, perMinute: rate, capacityPerMinute: capacity });
  }

  // 4. Fuel burners: a lit one burns its load over its burn time.
  for (const b of colony.buildings) {
    const def = content.buildings.get(b.def)!;
    if (def.fuel === null || !power.lit.has(b.id)) continue;
    add({ kind: 'building', id: b.id }, def.fuel.resource, -(def.fuel.units * TICKS_PER_MINUTE) / burnTicks(def));
  }

  // 5. Trade docks: a powered dock with a route moves one load per round trip (a forecast from today's stock).
  for (const b of colony.buildings) {
    if (b.route === null || !power.powered.has(b.id)) continue;
    const plan = planTrade(content, state, colony, b, b.route.order);
    const trip = plan.loadTicks + 2 * plan.legTicks;
    const load = Math.min(content.buildings.get(b.def)!.trade!.cargo, plan.units);
    if (trip > 0 && load > 0) add({ kind: 'building', id: b.id }, b.route.order.resource, ((b.route.order.kind === 'sell' ? -1 : 1) * load * TICKS_PER_MINUTE) / trip);
  }

  const storageNetPerMinute = entries.reduce((n, e) => n + e.perMinute, 0);
  return { entries, machines, drones: colony.drones.map((d) => droneFlows.get(d.id) ?? { drone: d.id, perMinute: 0, capacityPerMinute: 0 }), storageNetPerMinute };
}
