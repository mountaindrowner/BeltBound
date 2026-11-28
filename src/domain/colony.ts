import { SIM_HZ } from './clock.ts';
import type { BuildingDef, ClaimSiteDef, Content } from './content-types.ts';
import type { BuildingState, ColonyState, GameEvent } from './state.ts';

/** Colony rules: power, storage and repeating recipe jobs. Pure and integer-only. */

export function sumUnits(bag: Readonly<Record<string, number>>): number {
  let n = 0;
  for (const v of Object.values(bag)) n += v;
  return n;
}

export function addUnits(bag: Readonly<Record<string, number>>, delta: Readonly<Record<string, number>>, sign: 1 | -1): Record<string, number> {
  const out: Record<string, number> = { ...bag };
  for (const [id, units] of Object.entries(delta)) out[id] = (out[id] ?? 0) + sign * units;
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== 0));
}

export function hasUnits(bag: Readonly<Record<string, number>>, need: Readonly<Record<string, number>>): boolean {
  return Object.entries(need).every(([id, units]) => (bag[id] ?? 0) >= units);
}

export function siteOf(content: Content, colony: ColonyState): ClaimSiteDef {
  for (const sector of content.sectors.values()) {
    const site = sector.claimSites.find((s) => s.id === colony.site);
    if (site) return site;
  }
  throw new Error(`colony references unknown site ${colony.site}`);
}

export function storageCapacity(content: Content, colony: ColonyState): number {
  return siteOf(content, colony).baseStorage + colony.buildings.reduce((sum, b) => sum + content.buildings.get(b.def)!.storage, 0);
}

/** Units in storage plus units held by machines (reserved inputs count against capacity so cancel can always return them). */
export function storageUsed(colony: ColonyState): number {
  return sumUnits(colony.storage) + colony.buildings.reduce((sum, b) => sum + (b.reserved ? sumUnits(b.reserved) : 0), 0);
}

export type MachineStatus = 'no-recipe' | 'unpowered' | 'waiting-inputs' | 'running' | 'output-blocked';

export interface PowerReport {
  readonly supply: number;
  readonly demand: number;
  /** Building ids that have power this tick, in build order until supply runs out. */
  readonly powered: ReadonlySet<string>;
}

/**
 * Power is allocated in build order. A machine that has a recipe set asks for
 * power; machines beyond the supply are unpowered and do no work.
 */
export function powerReport(content: Content, colony: ColonyState): PowerReport {
  let supply = 0;
  for (const b of colony.buildings) supply += Math.max(0, content.buildings.get(b.def)!.power);
  let demand = 0;
  let left = supply;
  const powered = new Set<string>();
  for (const b of colony.buildings) {
    const draw = -Math.min(0, content.buildings.get(b.def)!.power);
    if (draw === 0) {
      powered.add(b.id);
      continue;
    }
    if (b.recipe === null) continue;
    demand += draw;
    if (draw <= left) {
      left -= draw;
      powered.add(b.id);
    }
  }
  return { supply, demand, powered };
}

export function batchTicks(content: Content, recipeId: string): number {
  return content.recipes.get(recipeId)!.seconds * SIM_HZ;
}

export function machineStatus(content: Content, colony: ColonyState, building: BuildingState, power: PowerReport = powerReport(content, colony)): MachineStatus {
  if (building.recipe === null) return 'no-recipe';
  if (!power.powered.has(building.id)) return 'unpowered';
  // Inputs on hand but not yet reserved means the batch starts on the next tick.
  if (building.reserved === null) return hasUnits(colony.storage, content.recipes.get(building.recipe)!.inputs) ? 'running' : 'waiting-inputs';
  if (building.progress >= batchTicks(content, building.recipe)) return 'output-blocked';
  return 'running';
}

/**
 * Advance every machine one tick. Inputs leave storage only when a batch
 * starts (reservation); outputs enter storage only when there is room; a
 * finished batch waits, holding its work, until there is.
 */
export function stepColony(content: Content, colony: ColonyState, events: GameEvent[]): ColonyState {
  if (!colony.buildings.some((b) => b.recipe !== null)) return colony;
  const power = powerReport(content, colony);
  const capacity = storageCapacity(content, colony);
  let storage = colony.storage;
  let changed = false;
  let used = storageUsed(colony);

  const buildings = colony.buildings.map((b): BuildingState => {
    if (b.recipe === null || !power.powered.has(b.id)) return b;
    const recipe = content.recipes.get(b.recipe)!;
    let next = b;
    if (next.reserved === null) {
      if (!hasUnits(storage, recipe.inputs)) return b;
      storage = addUnits(storage, recipe.inputs, -1);
      next = { ...next, reserved: recipe.inputs, progress: 0 };
      changed = true;
    }
    const total = recipe.seconds * SIM_HZ;
    if (next.progress < total) {
      next = { ...next, progress: next.progress + 1 };
      changed = true;
    }
    if (next.progress >= total) {
      const inputUnits = sumUnits(next.reserved!);
      const outputUnits = sumUnits(recipe.outputs);
      if (used - inputUnits + outputUnits <= capacity) {
        storage = addUnits(storage, recipe.outputs, 1);
        used += outputUnits - inputUnits;
        next = { ...next, reserved: null, progress: 0 };
        events.push({ type: 'BatchFinished', building: b.id, recipe: recipe.id });
        changed = true;
      }
    }
    return next;
  });
  return changed ? { ...colony, buildings, storage } : colony;
}

export function buildingCost(def: BuildingDef, colony: ColonyState): { credits: number; materials: Readonly<Record<string, number>>; free: boolean } {
  if ((colony.grants[def.id] ?? 0) > 0) return { credits: 0, materials: {}, free: true };
  return { credits: def.cost.credits, materials: def.cost.materials, free: false };
}

/** Socket indices with nothing built on them, in order. */
export function freeSockets(site: ClaimSiteDef, colony: ColonyState): number[] {
  const occupied = new Set(colony.buildings.map((b) => b.socket));
  return site.sockets.map((_, i) => i).filter((i) => !occupied.has(i));
}

export type BuildBlocker = 'bad-socket' | 'socket-occupied' | 'insufficient-credits' | 'insufficient-materials';

/**
 * Why `def` cannot be built on `socket` right now, or null if it can. The
 * Build command and every build preview (the option list, bottleneck advice)
 * use this one rule; reach is checked separately by the command.
 */
export function buildBlocker(site: ClaimSiteDef, colony: ColonyState, credits: number, def: BuildingDef, socket: number): BuildBlocker | null {
  if (!Number.isInteger(socket) || socket < 0 || socket >= site.sockets.length) return 'bad-socket';
  if (colony.buildings.some((b) => b.socket === socket)) return 'socket-occupied';
  const cost = buildingCost(def, colony);
  if (cost.credits > credits) return 'insufficient-credits';
  if (!hasUnits(colony.storage, cost.materials)) return 'insufficient-materials';
  return null;
}
