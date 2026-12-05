import type { AccuracyRulesDef, CombatRulesDef, WeaponDef } from './content-types.ts';
import type { RandomState } from './random.ts';

/**
 * Misses (M6-COMBAT-04; owner: "a certain percentage of chance … based on the gun or the gun part, so that it shoots and
 * it misses"; design: docs/design/combat-misses-and-dodging.md). Every gun has an accuracy (content `accuracyPermille`):
 * its share of shots on a target holding its course. The target's evasion takes a share of that away:
 *
 *   evasion    = evasionMax(size) x min(1, crossing / fullCrossing) x range factor x (2000 - tracking) / 1000
 *   hit chance = clamp(accuracy x (1000 - evasion) / 1000, floor, ceiling)
 *
 * `crossing` is the target's own speed across the shooter's line of fire (flying across their fire is the dodge; flying
 * straight at or away from them is not), so a strafe kick or a fast pass shows up directly. Every shot is decided when
 * it is fired, by a stateless roll from the game's seed, the shooter, the gun and the shot's number: the same seed and
 * commands give the same fight, a reload mid-fight gives the same rolls, and nothing new is saved.
 *
 * Rolls step a golden-ratio (Weyl) sequence per gun: long-run rates equal the chance, without long streaks (at 75% a
 * gun never misses twice running). A hit lands `1000 / accuracy` of the gun's nominal shot, so content `dps` stays
 * what a gun does to a target holding course: misses make fights read differently, not easier (owner: "difficulty
 * should stay the same").
 *
 * Pure integer maths, no randomness source other than the seed words. Missiles (they home), rams and beams are not
 * rolled: a beam takes its chance as a share of each tick.
 */

export type MissPass = 'left' | 'right' | 'over' | 'under';

/** The target's speed across the line from `from` to it, from its own velocity only (units a second; NaN reads as still). */
export function crossingSpeed(from: { readonly x: number; readonly y: number }, target: { readonly x: number; readonly y: number; readonly vx: number; readonly vy: number }): number {
  const dx = target.x - from.x;
  const dy = target.y - from.y;
  const d = Math.hypot(dx, dy);
  const vx = Number.isFinite(target.vx) ? target.vx : 0;
  const vy = Number.isFinite(target.vy) ? target.vy : 0;
  if (!(d > 0) || !Number.isFinite(d)) return Math.hypot(vx, vy);
  return Math.abs(vx * dy - vy * dx) / d;
}

/**
 * How much of a gun's accuracy the target takes away, permille: its size (signature: its collision radius between the
 * tracking rule's small and large radii), its crossing speed, the range as a share of the gun's reach, the gun's tracking.
 */
export function evasionPermille(rules: Pick<CombatRulesDef, 'accuracy' | 'tracking'>, targetRadius: number, crossing: number, distance: number, weapon: Pick<WeaponDef, 'range' | 'trackingPermille'>): number {
  const a = rules.accuracy;
  const t = rules.tracking;
  const radius = Number.isFinite(targetRadius) ? targetRadius : t.largeRadius;
  const small = Math.max(0, Math.min(1000, Math.floor(((t.largeRadius - radius) * 1000) / (t.largeRadius - t.smallRadius))));
  const most = a.evLargePermille + Math.floor(((a.evSmallPermille - a.evLargePermille) * small) / 1000);
  const cross = Number.isFinite(crossing) && crossing > 0 ? Math.min(1000, Math.floor((crossing * 1000) / a.fullCrossing)) : 0;
  const reach = Number.isFinite(distance) && distance > 0 ? Math.min(1000, Math.floor((distance * 1000) / Math.max(1, weapon.range))) : 0;
  const range = a.rangeNearPermille + Math.floor(((a.rangeFarPermille - a.rangeNearPermille) * reach) / 1000);
  const track = 2000 - Math.max(0, Math.min(1000, weapon.trackingPermille));
  return Math.min(1000, Math.floor((Math.floor((Math.floor((most * cross) / 1000) * range) / 1000) * track) / 1000));
}

/** A gun's chance to hit, permille: its accuracy less the evasion's share, inside the rule's floor and ceiling. */
export function hitChancePermille(rules: AccuracyRulesDef, accuracyPermille: number, evasion: number): number {
  const ev = Math.max(0, Math.min(1000, Number.isFinite(evasion) ? evasion : 0));
  return Math.max(rules.floorPermille, Math.min(rules.ceilingPermille, Math.floor((accuracyPermille * (1000 - ev)) / 1000)));
}

/** The whole chance for one shot from `from` at a moving target (the combat step and the HUD share it). */
export function shotChance(rules: Pick<CombatRulesDef, 'accuracy' | 'tracking'>, weapon: Pick<WeaponDef, 'range' | 'trackingPermille' | 'accuracyPermille'>, from: { readonly x: number; readonly y: number }, target: { readonly x: number; readonly y: number; readonly vx: number; readonly vy: number; readonly radius: number }): number {
  const distance = Math.hypot(target.x - from.x, target.y - from.y);
  return hitChancePermille(rules.accuracy, weapon.accuracyPermille, evasionPermille(rules, target.radius, crossingSpeed(from, target), distance, weapon));
}

/** FNV-1a over the text: a stable 32-bit seed that touches no random stream the game keeps. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** One gun's roll sequence: from the game's seed words, the shooter (`player` or a hostile's id) and the gun. */
export function gunSeed(rng: RandomState, shooter: string, gun: string): number {
  return hash(`${rng.join('.')}|shot|${shooter}|${gun}`);
}

/** 2^32 / golden ratio: each shot steps the gun's sequence by this, so rolls spread evenly over 0-999. */
const GOLDEN = 0x9e3779b9;

/** The roll for shot number `shot` of a gun, 0-999; the shot hits when the roll is below its chance. */
export function shotRoll(seed: number, shot: number): number {
  const n = Number.isSafeInteger(shot) ? shot : 0;
  const x = (seed + Math.imul(n | 0, GOLDEN)) >>> 0;
  return Math.floor((x * 1000) / 0x100000000);
}

/**
 * Which way a missed shot goes past (drawn only): beside the hull on either side most of the time, over or under it
 * about one time in four (owner: "zooming past, either to the left or right above or below"). From the roll's own
 * bits, so a reload draws the same miss.
 */
export function missPass(seed: number, shot: number): MissPass {
  const x = Math.imul((seed ^ Math.imul((Number.isSafeInteger(shot) ? shot : 0) | 0, 0x85ebca6b)) >>> 0, 0xc2b2ae35) >>> 0;
  const k = (x >>> 13) % 8;
  return k < 3 ? 'left' : k < 6 ? 'right' : k === 6 ? 'over' : 'under';
}

/**
 * The share a gun's hits are scaled by to keep its `dps` (permille of its accuracy): its accuracy, less the evasion its
 * usual target shows. Hostiles shoot at you: a ship holding course takes their `dps` (reference 0). Your guns shoot at
 * hostiles flying their attack circle, which slips about one shot in seven more (`playerReferencePermille` 140,
 * content/combat.json, chosen with tools/balance/ttk.ts and the boss-window tests), so a fight lasts about as long as
 * it did before misses.
 */
export function referencePermille(accuracyPermille: number, referenceEvasion = 0): number {
  return Math.max(1, Math.floor((accuracyPermille * (1000 - Math.max(0, Math.min(900, referenceEvasion)))) / 1000));
}

/** A hit's damage in milli-points: the gun's nominal shot over its reference share (see `referencePermille`). */
export function hitDamage(base: number, accuracyPermille: number, referenceEvasion = 0): number {
  const share = referencePermille(accuracyPermille, referenceEvasion);
  return share === 1000 ? base : Math.floor((base * 1000) / share);
}

/** A beam's share of one tick: its chance over its reference share (1000 on its usual target). */
export function beamDamage(base: number, accuracyPermille: number, chance: number, referenceEvasion = 0): number {
  return Math.floor((base * Math.min(chance, accuracyPermille)) / referencePermille(accuracyPermille, referenceEvasion));
}
