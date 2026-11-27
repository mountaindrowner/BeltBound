import type { Content, WeaponDef } from './content-types.ts';
import type { FlightProfile } from './flight.ts';
import type { GameState } from './state.ts';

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
  readonly weapon: WeaponDef | null;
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

export function evaluateFit(content: Content, hullId: string, fittedModuleIds: readonly string[]): ShipStats {
  const hull = content.hulls.get(hullId);
  if (!hull) throw new Error(`unknown hull ${hullId}`);
  let cargo = hull.base.cargo;
  let powerUsed = 0;
  let mining = 0;
  let speed = 100;
  let scan = 0;
  let weapon: WeaponDef | null = null;
  let pod = 0;
  for (const id of fittedModuleIds) {
    const def = content.modules.get(id);
    if (!def) throw new Error(`unknown module ${id}`);
    powerUsed += def.power;
    cargo += def.effects.cargo ?? 0;
    mining += def.effects.miningRateMilli ?? 0;
    speed += def.effects.speedPercent ?? 0;
    scan = Math.max(scan, def.effects.scanRange ?? 0);
    weapon ??= def.effects.weapon ?? null;
    pod += def.effects.boarding ?? 0;
  }
  return { cargoCapacity: Math.max(0, cargo), powerBudget: hull.base.power, powerUsed, miningRateMilli: mining, speedPercent: Math.max(40, speed), scanRange: scan, maxSpeed: (hull.base.speed * Math.max(40, speed)) / 100, hullMax: hull.base.hull, shieldMax: hull.base.shield, weapon, security: SECURITY_BY_CLASS[hull.class], boarding: pod > 0 ? SECURITY_BY_CLASS[hull.class] + pod : 0 };
}

export function fittedModuleIds(state: Pick<GameState, 'fit' | 'modules'>): string[] {
  return Object.values(state.fit).map((instance) => {
    const def = state.modules[instance];
    if (def === undefined) throw new Error(`fit references unowned module instance ${instance}`);
    return def;
  });
}

export function shipStats(content: Content, state: Pick<GameState, 'hullId' | 'fit' | 'modules'>): ShipStats {
  return evaluateFit(content, state.hullId, fittedModuleIds(state));
}

/** Provisional Kestrel handling (see ADR 0001); modules scale speed and thrust together. */
const BASE_PROFILE: FlightProfile = Object.freeze({ maxSpeed: 110, acceleration: 150, brakeDeceleration: 220, coastDeceleration: 28, turnRate: 4.2 });

export function flightProfile(stats: ShipStats): FlightProfile {
  // Faster hulls also accelerate harder, so every ship takes about the same time to reach top speed.
  const k = stats.maxSpeed / BASE_PROFILE.maxSpeed;
  return { ...BASE_PROFILE, maxSpeed: BASE_PROFILE.maxSpeed * k, acceleration: BASE_PROFILE.acceleration * k };
}
