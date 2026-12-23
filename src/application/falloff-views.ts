import type { CombatRulesDef, WeaponDef } from '../domain/content-types.ts';
import { falloffPermille, gunReach } from '../domain/shots.ts';

/**
 * Damage falloff on the target chip (M7-COMBAT-POLISH; owner approved "combat cleanup", 2026-12-23). Since
 * M7-COMBAT-PROJECTILES a gun fires out to its reach (1.4x its range) and its damage falls in a straight line from full
 * at its range to the floor (40%) at its reach. This says, in one short line, when the selected target sits in that
 * weaker band and about how much of your guns' damage lands there, or when it is past every gun's reach.
 *
 * Read only, with the domain's own rules (src/domain/shots.ts `gunReach`, `falloffPermille`), on the same distance the
 * combat step fires on (ship to target, centre to centre). Each gun counts by its damage per second; a gun past its
 * reach counts as nothing. Missile racks keep their own flight and range and never fall off, so they are left out.
 * The share is rounded to 5% and kept between 5% and 95%, so the line does not flicker digit by digit as you fly and
 * never says 100% while some damage is lost. Pure.
 */

export type FalloffBand = 'weak' | 'beyond';

export interface FalloffView {
  /** `weak`: some or all of your guns are in their long-range band (or one cannot reach); `beyond`: none can reach. */
  readonly band: FalloffBand;
  /** Roughly how much of your guns' full damage lands at this distance, percent (0 when beyond). */
  readonly percent: number;
  /** The chip's line. */
  readonly line: string;
}

/** The chip's words (narrative-writing pass, 2026-12-23: chip budget, plain, digits, no em dashes). */
export const FALLOFF_WORDS = {
  weak: (percent: number): string => `Long range · ${percent}% damage`,
  beyond: 'Out of range · close in',
} as const;

/** The guns that fall off: everything but missile racks. */
const fallsOff = (def: Pick<WeaponDef, 'missile'>): boolean => def.missile === null;

/**
 * The falloff line for guns `weapons` at `distance` from the target, or null when there is nothing to say: no gun that
 * falls off is fitted, the distance is not a number, or every gun hits for full damage.
 */
export function falloffView(rules: Pick<CombatRulesDef, 'projectiles'>, weapons: readonly { readonly def: Pick<WeaponDef, 'range' | 'missile' | 'dps'> }[], distance: number): FalloffView | null {
  if (!Number.isFinite(distance) || distance < 0) return null;
  const guns = weapons.filter((w) => fallsOff(w.def));
  if (guns.length === 0) return null;
  const weightOf = (dps: number): number => (Number.isFinite(dps) && dps > 0 ? dps : 0);
  const anyWeight = guns.some((g) => weightOf(g.def.dps) > 0);
  let total = 0;
  let landed = 0;
  for (const g of guns) {
    const weight = anyWeight ? weightOf(g.def.dps) : 1;
    total += weight * 1000;
    if (distance <= gunReach(rules, g.def)) landed += weight * falloffPermille(rules, g.def, distance);
  }
  if (total <= 0) return null;
  if (landed <= 0) return { band: 'beyond', percent: 0, line: FALLOFF_WORDS.beyond };
  const permille = (landed * 1000) / total;
  if (permille >= 1000) return null;
  const percent = Math.max(5, Math.min(95, Math.round(permille / 50) * 5));
  return { band: 'weak', percent, line: FALLOFF_WORDS.weak(percent) };
}
