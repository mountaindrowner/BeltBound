import type { ShipState } from './flight.ts';
import type { RandomState } from './random.ts';

export type Result<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly code: string; readonly detail: string };
export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const fail = (code: string, detail: string): Result<never> => ({ ok: false, code, detail });

/** Credits and quantities are non-negative safe integers. */
export const MAX_CREDITS = 9_000_000_000_000;

export interface AsteroidState {
  readonly id: string;
  readonly kind: 'small' | 'medium' | 'large';
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly resource: string;
  readonly initialYield: number;
  readonly remaining: number;
}

export interface MarketState {
  /** Bumped by every transaction; quotes carry the version they were made against. */
  readonly version: number;
  readonly stock: Readonly<Record<string, number>>;
}

export interface BuildingState {
  readonly id: string;
  readonly def: string;
  readonly socket: number;
  /** Machines only: the recipe set to repeat, or null when idle by choice. */
  readonly recipe: string | null;
  /** Inputs taken out of storage for the batch in progress; returned on cancel. */
  readonly reserved: Readonly<Record<string, number>> | null;
  /** Ticks of powered work done on the current batch. */
  readonly progress: number;
}

export type DroneTask = { readonly kind: 'mine'; readonly resource: string } | { readonly kind: 'sell'; readonly resource: string; readonly station: string };

/** What the drone is doing, as a code; the UI turns it into one readable line. */
export type DroneStatus = 'idle' | 'outbound' | 'mining' | 'returning' | 'selling' | 'waiting-storage' | 'waiting-goods' | 'no-rock';

export interface DroneState {
  readonly id: string;
  readonly def: string;
  readonly task: DroneTask | null;
  readonly phase: 'home' | 'outbound' | 'working' | 'inbound';
  readonly status: DroneStatus;
  /** Asteroid being worked, for miners. */
  readonly rock: string | null;
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly cargo: Readonly<Record<string, number>>;
  readonly accumulator: number;
}

export interface ColonyState {
  readonly site: string;
  readonly buildings: readonly BuildingState[];
  readonly storage: Readonly<Record<string, number>>;
  /** Free buildings still owed by the claim kit, by definition id. */
  readonly grants: Readonly<Record<string, number>>;
  readonly nextBuilding: number;
  readonly drones: readonly DroneState[];
  readonly nextDrone: number;
}

export interface GameState {
  readonly schemaVersion: 3;
  readonly contentVersion: string;
  /** Bumped by every accepted command; used to order saves. */
  readonly revision: number;
  readonly tick: number;
  readonly sectorId: string;
  readonly rng: RandomState;
  /** Real-world time (ms since epoch) up to which the colony has been accounted for. 0 = never recorded. */
  readonly wallClockMs: number;

  readonly credits: number;
  readonly hullId: string;
  readonly ship: ShipState;
  /** slot id -> owned module instance id */
  readonly fit: Readonly<Record<string, string>>;
  readonly fitVersion: number;
  /** owned module instance id -> module definition id (fitted or in storage) */
  readonly modules: Readonly<Record<string, string>>;
  readonly nextInstance: number;
  readonly cargo: Readonly<Record<string, number>>;

  readonly asteroids: readonly AsteroidState[];
  readonly markets: Readonly<Record<string, MarketState>>;
  readonly colony: ColonyState | null;

  readonly dockedAt: string | null;
  readonly target: string | null;
  readonly mining: { readonly active: boolean; readonly accumulator: number };

  readonly flags: Readonly<Record<string, true>>;
  readonly reputation: Readonly<Record<string, number>>;
  readonly dialogue: { readonly id: string; readonly node: string } | null;
  /** "<dialogue>/<node>" -> chosen choice id. A node's effects apply at most once, ever. */
  readonly resolvedChoices: Readonly<Record<string, string>>;
  readonly tutorial: { readonly step: number; readonly skipped: boolean };

  /** Recently applied command ids, for idempotent replays. */
  readonly processedCommands: readonly string[];
}

export type GameEvent =
  | { readonly type: 'OreExtracted'; readonly resource: string; readonly units: number; readonly asteroid: string }
  | { readonly type: 'MiningStarted'; readonly asteroid: string }
  | { readonly type: 'MiningStopped'; readonly reason: 'manual' | 'cargo-full' | 'out-of-range' | 'depleted' | 'docked' | 'no-tool' }
  | { readonly type: 'Docked'; readonly station: string }
  | { readonly type: 'Undocked'; readonly station: string }
  | { readonly type: 'Sold'; readonly resource: string; readonly units: number; readonly credits: number }
  | { readonly type: 'Bought'; readonly resource: string; readonly units: number; readonly credits: number }
  | { readonly type: 'ModuleBought'; readonly module: string; readonly instance: string; readonly credits: number }
  | { readonly type: 'ModuleInstalled'; readonly slot: string; readonly module: string }
  | { readonly type: 'ModuleRemoved'; readonly slot: string; readonly module: string }
  | { readonly type: 'DialogueOpened'; readonly dialogue: string }
  | { readonly type: 'ChoiceResolved'; readonly dialogue: string; readonly node: string; readonly choice: string }
  | { readonly type: 'DialogueClosed'; readonly dialogue: string }
  | { readonly type: 'TutorialAdvanced'; readonly step: number }
  | { readonly type: 'TargetChanged'; readonly target: string | null }
  | { readonly type: 'Claimed'; readonly site: string }
  | { readonly type: 'Built'; readonly building: string; readonly def: string; readonly socket: number }
  | { readonly type: 'RecipeSet'; readonly building: string; readonly recipe: string | null }
  | { readonly type: 'Transferred'; readonly resource: string; readonly units: number; readonly direction: 'to-colony' | 'to-ship' }
  | { readonly type: 'BatchFinished'; readonly building: string; readonly recipe: string }
  | { readonly type: 'DroneBought'; readonly drone: string; readonly def: string; readonly credits: number }
  | { readonly type: 'DroneAssigned'; readonly drone: string; readonly task: DroneTask | null }
  | { readonly type: 'DroneMined'; readonly drone: string; readonly asteroid: string; readonly resource: string; readonly units: number }
  | { readonly type: 'DroneSold'; readonly drone: string; readonly resource: string; readonly units: number; readonly credits: number };

export function cargoUsed(cargo: Readonly<Record<string, number>>): number {
  let total = 0;
  for (const units of Object.values(cargo)) total += units;
  return total;
}

export function isQuantity(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
}
