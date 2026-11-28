import { SIM_HZ } from './clock.ts';
import type { BuildingDef, ClaimSiteDef, Content } from './content-types.ts';
import type { BuildingState, ColonyState, GameEvent, GameState } from './state.ts';
import { workYard, yardWorking } from './shipyard.ts';

/** Colony rules: power, fuel, storage and repeating recipe jobs. Pure and integer-only. */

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

// ---------- Several claims ----------

/** The colony on a claim site, if the player holds it. */
export function colonyAt(state: GameState, site: string): ColonyState | null {
  return state.colonies.find((c) => c.site === site) ?? null;
}

/** The first claim (the oldest colony): the home rock the opening teaches, raids and lessons follow. */
export function firstColony(state: GameState): ColonyState | null {
  return state.colonies[0] ?? null;
}

/** The state with one colony replaced (matched by id). */
export function withColony(state: GameState, colony: ColonyState): GameState {
  return { ...state, colonies: state.colonies.map((c) => (c.id === colony.id ? colony : c)) };
}

export function siteDef(content: Content, siteId: string): ClaimSiteDef {
  for (const sector of content.sectors.values()) {
    const site = sector.claimSites.find((s) => s.id === siteId);
    if (site) return site;
  }
  throw new Error(`unknown claim site ${siteId}`);
}

export function siteOf(content: Content, colony: ColonyState): ClaimSiteDef {
  return siteDef(content, colony.site);
}

export type ClaimBlocker = 'already-yours' | 'claim-locked' | 'no-claim-slot';

/**
 * Why this site cannot be claimed now (range and docking aside), or null. The Claim command and the claim
 * card share it. The site's own lock (a deed) is reported before the licence count, because it is about
 * this rock; the count ("Claims 1/1") is about every rock.
 */
export function claimBlocker(state: GameState, site: ClaimSiteDef): { readonly code: ClaimBlocker; readonly text: string } | null {
  if (colonyAt(state, site.id) !== null) return { code: 'already-yours', text: 'This rock is already yours' };
  if (site.requires && !state.flags[site.requires.flag]) return { code: 'claim-locked', text: site.requires.lockedText };
  if (state.colonies.length >= state.claimSlots) {
    const covers = state.claimSlots === 1 ? 'one rock' : `${state.claimSlots} rocks`;
    return { code: 'no-claim-slot', text: `Claims ${state.colonies.length}/${state.claimSlots}: your claim licence covers ${covers}. Another needs a wider licence` };
  }
  return null;
}

// ---------- Storage ----------

export function storageCapacity(content: Content, colony: ColonyState): number {
  return siteOf(content, colony).baseStorage + colony.buildings.reduce((sum, b) => sum + content.buildings.get(b.def)!.storage, 0);
}

/** Units held by a shipyard's queued jobs (taken from storage when queued; a cancel returns them). */
export function yardHeld(building: BuildingState): number {
  return building.yard === null ? 0 : building.yard.jobs.reduce((n, j) => n + sumUnits(j.reserved), 0);
}

/** Units in storage plus units held by buildings (reserved inputs, loaded fuel and shipyard jobs count against capacity so a cancel can always return them). */
export function storageUsed(colony: ColonyState): number {
  return sumUnits(colony.storage) + colony.buildings.reduce((sum, b) => sum + (b.reserved ? sumUnits(b.reserved) : 0) + yardHeld(b), 0);
}

// ---------- Power and fuel ----------

export type MachineStatus = 'no-recipe' | 'unpowered' | 'waiting-inputs' | 'running' | 'output-blocked';

/** Active play, or closed-game time credited on return (where fuel burners stay dark unless their content allows it). */
export type ColonyMode = 'active' | 'offline';

export interface PowerReport {
  readonly supply: number;
  readonly demand: number;
  /** Building ids that have power this tick, in build order until supply runs out. */
  readonly powered: ReadonlySet<string>;
  /** Fuel burners that burn (and supply power) this tick. */
  readonly lit: ReadonlySet<string>;
}

/**
 * Whether a building asks for power: a machine with a recipe set, a trade dock with a route, a shipyard with
 * work in hand, and every other consumer (guns, shield projectors) always. Suppliers and free buildings ask for nothing.
 */
export function wantsPower(def: BuildingDef, building: BuildingState, content: Content): boolean {
  if (def.power >= 0) return false;
  if (def.machine !== null) return building.recipe !== null;
  if (def.shipyard !== null) return yardWorking(content, building);
  if (def.trade !== null) return building.route !== null;
  return true;
}

/**
 * Power is allocated in build order to the buildings that ask for it. Fuel burners supply power only while
 * they burn: they light when something asks for power and fuel is loaded or on hand in storage (shared
 * out in build order), and in closed-game time only if their content allows it.
 */
export function powerReport(content: Content, colony: ColonyState, mode: ColonyMode = 'active'): PowerReport {
  let demand = 0;
  for (const b of colony.buildings) {
    const def = content.buildings.get(b.def)!;
    if (wantsPower(def, b, content)) demand += -def.power;
  }
  const lit = new Set<string>();
  const onHand: Record<string, number> = {};
  let supply = 0;
  for (const b of colony.buildings) {
    const def = content.buildings.get(b.def)!;
    if (def.power <= 0) continue;
    if (def.fuel === null) {
      supply += def.power;
      continue;
    }
    if (demand === 0 || (mode === 'offline' && !def.fuel.offline)) continue;
    const fuel = def.fuel;
    if (b.reserved === null) {
      const left = onHand[fuel.resource] ?? colony.storage[fuel.resource] ?? 0;
      if (left < fuel.units) continue;
      onHand[fuel.resource] = left - fuel.units;
    }
    lit.add(b.id);
    supply += def.power;
  }
  let left = supply;
  const powered = new Set<string>();
  for (const b of colony.buildings) {
    const def = content.buildings.get(b.def)!;
    const draw = -Math.min(0, def.power);
    if (draw === 0) {
      powered.add(b.id);
      continue;
    }
    if (!wantsPower(def, b, content)) continue;
    if (draw <= left) {
      left -= draw;
      powered.add(b.id);
    }
  }
  return { supply, demand, powered, lit };
}

/** Ticks one load of fuel lasts in a fuel burner. */
export function burnTicks(def: BuildingDef): number {
  return def.fuel === null ? 0 : def.fuel.seconds * SIM_HZ;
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
 * Advance one colony's buildings one tick. Fuel burners burn first (a load leaves storage when it is
 * loaded; when it burns out the next loads at once, or the burner goes dark). Machine inputs leave storage
 * only when a batch starts (reservation); outputs enter storage only when there is room; a finished batch
 * waits, holding its work, until there is. `mode` 'offline' is closed-game time (src/domain/offline.ts).
 */
export function stepColony(content: Content, colony: ColonyState, events: GameEvent[], mode: ColonyMode = 'active'): ColonyState {
  if (!colony.buildings.some((b) => b.recipe !== null || content.buildings.get(b.def)!.fuel !== null || (b.yard?.jobs.length ?? 0) > 0)) return colony;
  const power = powerReport(content, colony, mode);
  const capacity = storageCapacity(content, colony);
  let storage = colony.storage;
  let changed = false;
  let used = storageUsed(colony);

  // 1. Fuel: every lit burner without a load takes one (powerReport counted exactly these against storage),
  // then every lit burner burns one tick of its load.
  let buildings = colony.buildings.map((b): BuildingState => {
    const def = content.buildings.get(b.def)!;
    if (def.fuel === null || !power.lit.has(b.id) || b.reserved !== null) return b;
    const load = { [def.fuel.resource]: def.fuel.units };
    storage = addUnits(storage, load, -1);
    events.push({ type: 'FuelLoaded', site: colony.site, building: b.id, resource: def.fuel.resource, units: def.fuel.units });
    return { ...b, reserved: load, progress: 0 };
  });
  buildings = buildings.map((b): BuildingState => {
    const def = content.buildings.get(b.def)!;
    if (def.fuel === null || !power.lit.has(b.id)) return b;
    const fuel = def.fuel;
    const load = { [fuel.resource]: fuel.units };
    let next: BuildingState = { ...b, progress: b.progress + 1 };
    if (next.progress >= burnTicks(def)) {
      // Burned out: gone from the colony. The next load goes in at once, so the power never flickers.
      used -= fuel.units;
      if ((storage[fuel.resource] ?? 0) >= fuel.units) {
        storage = addUnits(storage, load, -1);
        next = { ...next, reserved: load, progress: 0 };
        events.push({ type: 'FuelLoaded', site: colony.site, building: b.id, resource: fuel.resource, units: fuel.units });
      } else {
        next = { ...next, reserved: null, progress: 0 };
        events.push({ type: 'FuelRanOut', site: colony.site, building: b.id });
      }
    }
    changed = true;
    return next;
  });

  // 2. Machines.
  buildings = buildings.map((b): BuildingState => {
    if (content.buildings.get(b.def)!.fuel !== null) return b;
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
        events.push({ type: 'BatchFinished', site: colony.site, building: b.id, recipe: recipe.id });
        changed = true;
      }
    }
    return next;
  });

  // 3. Shipyards: the first job of a powered yard does one tick of work (src/domain/shipyard.ts).
  buildings = buildings.map((b): BuildingState => {
    if (b.yard === null || !power.powered.has(b.id) || !yardWorking(content, b)) return b;
    changed = true;
    return workYard(content, b);
  });
  return changed ? { ...colony, buildings, storage } : colony;
}

// ---------- Building ----------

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

/** Where a building stands in the world: its site plus its socket offset. */
export function buildingPosition(content: Content, colony: ColonyState, building: BuildingState): { readonly x: number; readonly y: number } {
  const site = siteOf(content, colony);
  const socket = site.sockets[building.socket]!;
  return { x: site.x + socket.x, y: site.y + socket.y };
}
