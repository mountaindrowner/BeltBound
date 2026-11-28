import { SIM_HZ } from './clock.ts';
import type { CombatRulesDef, DamageType, TypeTable, WeaponDef } from './content-types.ts';

/**
 * The damage rules every armed thing shares (masterplan Part IV §9 combat rules, §13.3; tables in
 * content/combat.json). Hull and shield are integer milli-points, so a tick of damage never needs fractions.
 *
 *   damage = base x the weapon's own multiplier x hit rate x heat output x (1 - mitigation), at least 1 on a hit.
 *
 * Shields absorb first and meet the shield resistance for the weapon's damage type. Whatever gets past reaches
 * the hull at the weapon's hull multiplier, where armour and the hull resistance for the type combine
 * multiplicatively: mitigation = 1 - (1 - armour)(1 - type), with armour capped at 60%, a type at 50% and the
 * whole at 75% (masterplan caps; `defencesFor` clamps them). With no resistances this is exactly the M4-09c rule,
 * so ships and turrets without defences keep their numbers.
 *
 * Shields recharge at a share of their maximum each second once a delay passes without a hit (masterplan 4%/s
 * after 5 s; shield boosters change both). Players, raiders, escorts, turrets, allied freighters and defended
 * structures all take hits through `applyDamage`.
 */

export const RECHARGE_DELAY_TICKS = 5 * SIM_HZ;
export const BASE_RECHARGE_PERMILLE = 40;

export interface Defences {
  readonly shieldResist: TypeTable;
  readonly hullResist: TypeTable;
  readonly armourPermille: number;
  /** The least of a hull hit that always gets through, permille (1000 minus the 75% mitigation cap). */
  readonly hullFloorPermille: number;
}

const ZERO: TypeTable = Object.freeze({ kinetic: 0, energy: 0, ion: 0, explosive: 0 });
export const NO_DEFENCES: Defences = Object.freeze({ shieldResist: ZERO, hullResist: ZERO, armourPermille: 0, hullFloorPermille: 250 });

/** Defences clamped to the masterplan caps (armour 60%, a damage type 50%). */
export function defencesFor(caps: CombatRulesDef['caps'], armourPermille: number, shieldResist: TypeTable, hullResist: TypeTable): Defences {
  const clamp = (t: TypeTable): TypeTable => ({ kinetic: Math.min(caps.typeResistPermille, Math.max(0, t.kinetic)), energy: Math.min(caps.typeResistPermille, Math.max(0, t.energy)), ion: Math.min(caps.typeResistPermille, Math.max(0, t.ion)), explosive: Math.min(caps.typeResistPermille, Math.max(0, t.explosive)) });
  return { armourPermille: Math.min(caps.armourPermille, Math.max(0, armourPermille)), shieldResist: clamp(shieldResist), hullResist: clamp(hullResist), hullFloorPermille: 1000 - caps.mitigationPermille };
}

/** How much of a hit of `type` passes each layer, permille: shields by their resistance, hull by armour and resistance (mitigation capped). */
export function passThrough(d: Defences, type: DamageType): { readonly shield: number; readonly hull: number } {
  const hull = Math.floor(((1000 - d.armourPermille) * (1000 - d.hullResist[type])) / 1000);
  return { shield: 1000 - d.shieldResist[type], hull: Math.max(d.hullFloorPermille, hull) };
}

/** One tick of a continuous weapon's damage before multipliers, in milli-points. */
export const tickDamage = (weapon: Pick<WeaponDef, 'dps'>): number => Math.floor((weapon.dps * 1000) / SIM_HZ);

/** One shot of a weapon (a railgun slug, a missile salvo): its damage over its cadence, in milli-points. */
export const shotDamage = (weapon: Pick<WeaponDef, 'dps' | 'cadenceTicks'>): number => Math.floor((weapon.dps * 1000 * weapon.cadenceTicks) / SIM_HZ);

/** Does a gun with this cadence fire on this tick? `offset` staggers several guns of one ship. Continuous guns fire every tick. */
export const firesOn = (weapon: Pick<WeaponDef, 'cadenceTicks'>, tick: number, offset = 0): boolean => weapon.cadenceTicks <= 1 || (tick + offset) % weapon.cadenceTicks === 0;

/**
 * Share of a gun's damage that lands on a target of this collision radius, permille (masterplan "tracking"):
 * a slow-tracking rail or lance loses its full shortfall on the smallest ships and nothing on large ones.
 */
export function hitPermille(weapon: Pick<WeaponDef, 'trackingPermille'>, targetRadius: number, tracking: CombatRulesDef['tracking']): number {
  if (weapon.trackingPermille >= 1000) return 1000;
  const small = Math.max(0, Math.min(1000, Math.floor(((tracking.largeRadius - targetRadius) * 1000) / (tracking.largeRadius - tracking.smallRadius))));
  return 1000 - Math.floor(((1000 - weapon.trackingPermille) * small) / 1000);
}

export interface HitResult {
  readonly shield: number;
  readonly hull: number;
  readonly toShield: number;
  readonly toHull: number;
  /** Hull damage armour and resistance turned aside (for sparks). */
  readonly deflected: number;
}

/**
 * `base` milli-points of a gun's damage landing on a target: shields first at the gun's shield multiplier and the
 * shield resistance for its type, then whatever the shield could not stop reaches the hull at the gun's hull
 * multiplier, through armour and the hull resistance. Pure integer maths.
 */
export function applyDamage(base: number, weapon: Pick<WeaponDef, 'type' | 'hullPermille' | 'shieldPermille'>, target: { shield: number; hull: number }, defences: Defences = NO_DEFENCES): HitResult {
  const pass = passThrough(defences, weapon.type);
  const vsShield = Math.floor((Math.floor((base * weapon.shieldPermille) / 1000) * pass.shield) / 1000);
  if (target.shield > 0 && target.shield >= vsShield) return { shield: target.shield - vsShield, hull: target.hull, toShield: vsShield, toHull: 0, deflected: 0 };
  const leftover = vsShield === 0 ? base : Math.floor(((vsShield - target.shield) * base) / vsShield);
  const raw = Math.floor((leftover * weapon.hullPermille) / 1000);
  const vsHull = Math.max(1, Math.floor((raw * pass.hull) / 1000));
  return { shield: 0, hull: Math.max(0, target.hull - vsHull), toShield: target.shield, toHull: Math.min(target.hull, vsHull), deflected: Math.max(0, raw - vsHull) };
}

/**
 * One tick of a continuous weapon's damage, split across shield then hull. `scalePermille` scales the tick first
 * (a colony shield field passes 600 of every 1000; heat at the soft limit 800; a slow gun on a small target its hit rate).
 */
export function applyHit(weapon: WeaponDef, target: { shield: number; hull: number }, scalePermille = 1000, defences: Defences = NO_DEFENCES): HitResult {
  return applyDamage(Math.floor((tickDamage(weapon) * scalePermille) / 1000), weapon, target, defences);
}

/** A flat blow of `points` (a ram): shields first, the rest to the hull through armour (it is kinetic). */
export function applyBlow(points: number, target: { shield: number; hull: number }, defences: Defences = NO_DEFENCES): HitResult {
  const milli = points * 1000;
  const toShield = Math.min(target.shield, milli);
  const raw = milli - toShield;
  const through = raw === 0 ? 0 : Math.max(1, Math.floor((raw * passThrough(defences, 'kinetic').hull) / 1000));
  const toHull = Math.min(target.hull, through);
  return { shield: target.shield - toShield, hull: target.hull - toHull, toShield, toHull, deflected: raw - through };
}

/** Shield recharge for one tick: `ratePermille` of the maximum per second, once `delayTicks` pass without a hit. */
export function recharge(shield: number, shieldMax: number, lastHitTick: number, tick: number, ratePermille = BASE_RECHARGE_PERMILLE, delayTicks = RECHARGE_DELAY_TICKS): number {
  if (tick - lastHitTick < delayTicks || shield >= shieldMax * 1000) return shield;
  return Math.min(shieldMax * 1000, shield + Math.max(1, Math.floor((shieldMax * 1000 * ratePermille) / (1000 * SIM_HZ))));
}
