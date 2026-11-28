import type { Content, WeaponDef } from './content-types.ts';
import type { FlightProfile } from './flight.ts';
import type { GameState } from './state.ts';

/** One fitted gun: the slot it sits in (its mount and art anchor), its module and its profile. */
export interface FittedWeapon {
  readonly slot: string;
  readonly module: string;
  readonly def: WeaponDef;
}

export interface ShipStats {
  readonly cargoCapacity: number;
  readonly powerBudget: number;
  readonly powerUsed: number;
  /** Total extraction rate of fitted mining tools, milli-units per second on ordinary ore. */
  readonly miningRateMilli: number;
  readonly speedPercent: number;
  readonly scanRange: number;
  /** Top speed in world units per second, after modules. */
  readonly maxSpeed: number;
  readonly hullMax: number;
  readonly shieldMax: number;
  /** The first fitted weapon (slot order), or null: kept for views that name one gun. */
  readonly weapon: WeaponDef | null;
  /**
   * Every fitted weapon, in the hull's slot order. Each fires on its own at the selected hostile while that
   * hostile is inside its own range (src/domain/combat.ts); power is paid at fitting time (the reactor budget).
   */
  readonly weapons: readonly FittedWeapon[];
  /** Sum of the fitted weapons' nominal damage per second, and the longest and shortest reach among them (0 without guns). */
  readonly weaponDps: number;
  readonly weaponRange: number;
  readonly weaponMinRange: number;
  /** Boarding strength: crew security by hull size plus any boarding pod; 0 means no pod, so no boarding. */
  readonly boarding: number;
  readonly security: number;
}

/**
 * Single source of truth for what a fit does. Used by the simulation, by
 * fitting validation and by UI previews (dry runs), so they can never disagree.
 */
/** Crew security by hull size (masterplan: crew abstracted into ratings). */
export const SECURITY_BY_CLASS = { S: 15, M: 25, H: 40, C: 60 } as const;

export function evaluateFit(content: Content, hullId: string, fittedModuleIds: readonly string[], slots: readonly string[] = []): ShipStats {
  const hull = content.hulls.get(hullId);
  if (!hull) throw new Error(`unknown hull ${hullId}`);
  let cargo = hull.base.cargo;
  let powerUsed = 0;
  let mining = 0;
  let speed = 100;
  let scan = 0;
  const weapons: FittedWeapon[] = [];
  let pod = 0;
  fittedModuleIds.forEach((id, i) => {
    const def = content.modules.get(id);
    if (!def) throw new Error(`unknown module ${id}`);
    powerUsed += def.power;
    cargo += def.effects.cargo ?? 0;
    mining += def.effects.miningRateMilli ?? 0;
    speed += def.effects.speedPercent ?? 0;
    scan = Math.max(scan, def.effects.scanRange ?? 0);
    if (def.effects.weapon) weapons.push({ slot: slots[i] ?? `weapon-${weapons.length + 1}`, module: id, def: def.effects.weapon });
    pod += def.effects.boarding ?? 0;
  });
  // Slot order, so the same fit always fires in the same order (the hull lists its slots).
  const order = hull.slots.map((x) => x.id);
  weapons.sort((a, b) => (order.indexOf(a.slot) + 1 || 999) - (order.indexOf(b.slot) + 1 || 999));
  const weapon = weapons[0]?.def ?? null;
  const ranges = weapons.map((w) => w.def.range);
  return { cargoCapacity: Math.max(0, cargo), powerBudget: hull.base.power, powerUsed, miningRateMilli: mining, speedPercent: Math.max(40, speed), scanRange: scan, maxSpeed: (hull.base.speed * Math.max(40, speed)) / 100, hullMax: hull.base.hull, shieldMax: hull.base.shield, weapon, weapons, weaponDps: weapons.reduce((n, w) => n + w.def.dps, 0), weaponRange: ranges.length > 0 ? Math.max(...ranges) : 0, weaponMinRange: ranges.length > 0 ? Math.min(...ranges) : 0, security: SECURITY_BY_CLASS[hull.class], boarding: pod > 0 ? SECURITY_BY_CLASS[hull.class] + pod : 0 };
}

/** Slot ids of the fit, in the same order as `fittedModuleIds`. */
export function fittedSlots(state: Pick<GameState, 'fit'>): string[] {
  return Object.keys(state.fit);
}

export function fittedModuleIds(state: Pick<GameState, 'fit' | 'modules'>): string[] {
  return Object.values(state.fit).map((instance) => {
    const def = state.modules[instance];
    if (def === undefined) throw new Error(`fit references unowned module instance ${instance}`);
    return def;
  });
}

export function shipStats(content: Content, state: Pick<GameState, 'hullId' | 'fit' | 'modules'>): ShipStats {
  return evaluateFit(content, state.hullId, fittedModuleIds(state), fittedSlots(state));
}

/** Provisional Kestrel handling (see ADR 0001); modules scale speed and thrust together. */
const BASE_PROFILE: FlightProfile = Object.freeze({ maxSpeed: 110, acceleration: 150, brakeDeceleration: 220, coastDeceleration: 28, turnRate: 4.2 });

export function flightProfile(stats: ShipStats): FlightProfile {
  // Faster hulls also accelerate harder, so every ship takes about the same time to reach top speed.
  const k = stats.maxSpeed / BASE_PROFILE.maxSpeed;
  return { ...BASE_PROFILE, maxSpeed: BASE_PROFILE.maxSpeed * k, acceleration: BASE_PROFILE.acceleration * k };
}
