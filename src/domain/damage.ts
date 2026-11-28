import { SIM_HZ } from './clock.ts';
import type { WeaponDef } from './content-types.ts';

/**
 * The damage rules every armed thing shares (masterplan Part IV §9): shields absorb first and recharge
 * 4% of their maximum a second once 5 s pass without a hit. Hull and shield are integer milli-points, so a
 * tick of damage never needs fractions. Players, raiders, escorts, turrets, allied freighters and defended
 * structures all take hits through `applyHit`.
 */

export const RECHARGE_DELAY_TICKS = 5 * SIM_HZ;

/** One tick of a weapon's damage before multipliers, in milli-points. */
export const tickDamage = (weapon: WeaponDef): number => Math.floor((weapon.dps * 1000) / SIM_HZ);

/**
 * Damage one tick of a weapon does, split across shield then hull. Pure integer maths. `scalePermille`
 * scales the tick's damage first (a colony shield field over the target passes 600 of every 1000).
 */
export function applyHit(weapon: WeaponDef, target: { shield: number; hull: number }, scalePermille = 1000): { shield: number; hull: number; toShield: number; toHull: number } {
  const base = Math.floor((tickDamage(weapon) * scalePermille) / 1000);
  const vsShield = Math.floor((base * weapon.shieldPermille) / 1000);
  if (target.shield >= vsShield) return { shield: target.shield - vsShield, hull: target.hull, toShield: vsShield, toHull: 0 };
  // Whatever the shield could not stop reaches the hull at the hull multiplier.
  const leftover = vsShield === 0 ? base : Math.floor(((vsShield - target.shield) * base) / vsShield);
  const vsHull = Math.max(1, Math.floor((leftover * weapon.hullPermille) / 1000));
  return { shield: 0, hull: Math.max(0, target.hull - vsHull), toShield: target.shield, toHull: Math.min(target.hull, vsHull) };
}

/** A flat blow of `points` (a ram): shields first, the rest to the hull. */
export function applyBlow(points: number, target: { shield: number; hull: number }): { shield: number; hull: number; toShield: number; toHull: number } {
  const milli = points * 1000;
  const toShield = Math.min(target.shield, milli);
  const toHull = Math.min(target.hull, milli - toShield);
  return { shield: target.shield - toShield, hull: target.hull - toHull, toShield, toHull };
}

export function recharge(shield: number, shieldMax: number, lastHitTick: number, tick: number): number {
  if (tick - lastHitTick < RECHARGE_DELAY_TICKS || shield >= shieldMax * 1000) return shield;
  // 4% of max per second.
  return Math.min(shieldMax * 1000, shield + Math.max(1, Math.floor((shieldMax * 1000 * 4) / (100 * SIM_HZ))));
}
