import type { CombatRulesDef, EditionId, EditionRuleDef, ModuleDef, TypeTable, WeaponDef } from '../domain/content-types.ts';

/**
 * Manufacturer editions (masterplan v1.1 §6 "Equipment: 208 catalog editions"): every standard weapon, shield
 * booster and armour tile comes in four fixed editions. Standard is the authored module; the other three are
 * generated here from it by the rules in content/combat.json, deterministically, so their stats are fixed
 * previews and their ids stable (`<standard id>.<edition>`):
 *
 * - Efficient: -15% power (passive plating: -15% mass) for -8% effect.
 * - Heavy-Duty: +15% effect, +20% power draw, heat and mass.
 * - Precision: +15% of the role's quality (a gun's range and tracking, a shield's recharge, armour's
 *   resistances), -8% effect, +10% price; its guns cycle 30% faster (M6-COMBAT-01: faster fire is earned, chapter 4).
 *
 * "Effect" (primary) is a gun's damage, a shield's capacity, armour's hull and plating. Every edition is a
 * trade-off at a different price, never a pure upgrade (content tests check it).
 */

const scale = (n: number, permille: number): number => Math.round((n * permille) / 1000);
/** Prices round to 10 Cr. */
const price = (n: number, permille: number): number => Math.round((n * permille) / 10_000) * 10;

function weaponEdition(w: WeaponDef, r: EditionRuleDef): WeaponDef {
  return {
    ...w,
    dps: Math.max(1, scale(w.dps, r.primaryPermille)),
    range: scale(w.range, r.precisionPermille),
    trackingPermille: Math.min(1000, scale(w.trackingPermille, r.precisionPermille)),
    heatPerSecond: scale(w.heatPerSecond, r.heatPermille),
    // A gun that fires shots cycles at the edition's cadence (Precision faster); a continuous beam stays continuous.
    cadenceTicks: w.cadenceTicks <= 1 ? w.cadenceTicks : Math.max(2, scale(w.cadenceTicks, r.cadencePermille)),
  };
}

function resistEdition(t: TypeTable, permille: number): TypeTable {
  return { kinetic: scale(t.kinetic, permille), energy: scale(t.energy, permille), ion: scale(t.ion, permille), explosive: scale(t.explosive, permille) };
}

/** One edition of a standard module. */
export function makeEdition(base: ModuleDef, edition: Exclude<EditionId, 'standard'>, rules: CombatRulesDef): ModuleDef {
  const r = rules.editions[edition];
  const e = base.effects;
  const effects: ModuleDef['effects'] = {
    ...e,
    ...(e.weapon ? { weapon: weaponEdition(e.weapon, r) } : {}),
    ...(e.shield ? { shield: { capacity: scale(e.shield.capacity, r.primaryPermille), rechargeBonusPermille: e.shield.rechargeBonusPermille + (r.precisionPermille - 1000), delayCutPermille: e.shield.delayCutPermille + (r.precisionPermille - 1000) } } : {}),
    ...(e.armour ? { armour: { hull: scale(e.armour.hull, r.primaryPermille), armourPermille: scale(e.armour.armourPermille, r.primaryPermille), resist: resistEdition(e.armour.resist, r.precisionPermille) } } : {}),
    // Mass is what passive plating pays: its speed penalty scales with the edition's mass.
    ...(e.armour && e.speedPercent !== undefined ? { speedPercent: -Math.max(1, scale(-e.speedPercent, r.massPermille)) } : {}),
  };
  return {
    ...base,
    id: `${base.id}.${edition}`,
    name: `${base.name} · ${r.name}`,
    power: scale(base.power, r.powerPermille),
    price: price(base.price, r.pricePermille),
    edition,
    family: base.id,
    effects,
    description: `${r.line} ${base.description}`,
  };
}

/** The standard modules followed by every listed edition of each, in content order. */
export function expandEditions(modules: readonly (ModuleDef & { readonly editions: readonly Exclude<EditionId, 'standard'>[] })[], rules: CombatRulesDef): ModuleDef[] {
  const out: ModuleDef[] = [];
  for (const m of modules) {
    const { editions, ...base } = m;
    out.push(base);
    for (const ed of editions) out.push(makeEdition(base, ed, rules));
  }
  return out;
}
