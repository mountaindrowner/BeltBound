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

export interface GameState {
  readonly schemaVersion: 1;
  readonly contentVersion: string;
  /** Bumped by every accepted command; used to order saves. */
  readonly revision: number;
  readonly tick: number;
  readonly sectorId: string;
  readonly rng: RandomState;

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
  | { readonly type: 'TargetChanged'; readonly target: string | null };

export function cargoUsed(cargo: Readonly<Record<string, number>>): number {
  let total = 0;
  for (const units of Object.values(cargo)) total += units;
  return total;
}

export function isQuantity(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
}
