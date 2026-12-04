import { SIM_HZ } from './clock.ts';
import type { CombatRulesDef, Content, EnemyDef, HullMountKind, MountKind } from './content-types.ts';
import { normalizeAngle } from './flight.ts';
import type { FittedWeapon, ShipStats } from './stats.ts';

/**
 * Firing arcs (M6-COMBAT-01; owner: "a gun on the right side can't just shoot straight through our ship; on top it
 * can shoot around"). Every gun sits on a hardpoint: a fixed forward mount (a narrow cone off the nose), a side mount
 * (its own flank only), a turret on top (wide, swivelling) and, on hostiles, a broadside (both flanks) or a creature's
 * all-round reach. A gun fires only at a target inside one of its mount's arcs (content/combat.json `mounts`); turning
 * the hull brings guns to bear. Pure and deterministic: bearings are relative to the hull's heading (0 = the nose,
 * clockwise, so starboard is +90°), and nothing here keeps state.
 */

const DEG = Math.PI / 180;
/** Slack at an arc's edge, so a target exactly on it (a float a hair off) still counts as in. */
const EDGE = 1e-6;

/** Bearing of (tx, ty) from (x, y) relative to a hull heading, radians in (-π, π]: 0 dead ahead, +π/2 starboard. */
export function relativeBearing(heading: number, x: number, y: number, tx: number, ty: number): number {
  return normalizeAngle(Math.atan2(tx - x, -(ty - y)) - heading);
}

/** Is a relative bearing (radians) inside one of this mount's arcs? */
export function bearingInArc(rules: CombatRulesDef, kind: MountKind, bearing: number): boolean {
  return rules.mounts[kind].arcs.some((a) => Math.abs(normalizeAngle(bearing - a.centre * DEG)) <= (a.width * DEG) / 2 + EDGE);
}

/**
 * Where a gun on this mount points, relative to the hull (radians). Every mount follows its target inside its own arcs
 * and parks on the nearest edge when the target is outside them (M6-COMBAT-03, the owner's rule "a mount's art shows
 * what it can reach"): a turret or side mount swings as far as it goes; a fixed forward mount gimbals inside its narrow
 * cone and stops at the cone's edge; an all-round mount always follows. The renderer draws this pose; whether a gun
 * fires is `bearingInArc`, so the pose and the rule cannot disagree. (`tracks` in content now only says whether the
 * mount swivels on a ring, which the renderer draws, or gimbals in place.)
 */
export function mountAim(rules: CombatRulesDef, kind: MountKind, bearing: number): number {
  const mount = rules.mounts[kind];
  if (bearingInArc(rules, kind, bearing)) return normalizeAngle(bearing);
  let best = 0;
  let bestOff = Infinity;
  for (const a of mount.arcs) {
    for (const edge of [a.centre - a.width / 2, a.centre + a.width / 2]) {
      const off = Math.abs(normalizeAngle(bearing - edge * DEG));
      if (off < bestOff) {
        bestOff = off;
        best = normalizeAngle(edge * DEG);
      }
    }
  }
  return best;
}

/** One fitted gun against one target: in reach, in arc, and where its mount points. */
export interface GunBearing {
  readonly weapon: FittedWeapon;
  readonly mount: HullMountKind;
  readonly inRange: boolean;
  readonly inArc: boolean;
  /** Where the gun points relative to the hull (radians): see `mountAim`. */
  readonly aim: number;
}

/** Every fitted gun of the ship at (x, y, heading) against a target at (tx, ty) `distance` away, in slot order. */
export function gunBearings(content: Content, stats: ShipStats, ship: { readonly x: number; readonly y: number; readonly heading: number }, tx: number, ty: number, distance: number): GunBearing[] {
  const bearing = relativeBearing(ship.heading, ship.x, ship.y, tx, ty);
  return stats.weapons.map((w) => {
    return { weapon: w, mount: w.mount, inRange: distance <= w.def.range, inArc: bearingInArc(content.combat, w.mount, bearing), aim: mountAim(content.combat, w.mount, bearing) };
  });
}

/** The guns that can fire on the target now: in reach and in arc (slot order). */
export function gunsToBear(content: Content, stats: ShipStats, ship: { readonly x: number; readonly y: number; readonly heading: number }, tx: number, ty: number, distance: number): FittedWeapon[] {
  return gunBearings(content, stats, ship, tx, ty, distance).filter((g) => g.inRange && g.inArc).map((g) => g.weapon);
}

/** Turn `heading` toward `desired` by at most `maxTurn` radians. */
export function turnToward(heading: number, desired: number, maxTurn: number): number {
  const diff = normalizeAngle(desired - heading);
  return normalizeAngle(heading + Math.max(-maxTurn, Math.min(maxTurn, diff))) + 0;
}

/** Can a hostile's guns bear on (tx, ty) from where it is, at its heading? */
export function hostileBears(rules: CombatRulesDef, def: EnemyDef, hostile: { readonly x: number; readonly y: number; readonly heading: number }, tx: number, ty: number): boolean {
  return bearingInArc(rules, def.mount.kind, relativeBearing(hostile.heading, hostile.x, hostile.y, tx, ty));
}

/**
 * The heading a ship wants while it attacks a point with guns on a `kind` mount, given the heading its flight path
 * would give it (`along`): a fixed mount points its nose at the target; a broadside turns the nearer flank to it; a
 * turret, side or all-round mount flies its path, unless the target sits outside its arcs, when it turns to face.
 * Hostiles (`hostileFacing`) and hired escorts (src/domain/expeditions.ts, M6-FIX-02) both steer by it.
 */
export function mountFacing(rules: CombatRulesDef, kind: MountKind, ship: { readonly x: number; readonly y: number }, along: number, tx: number, ty: number): number {
  const toward = Math.atan2(tx - ship.x, -(ty - ship.y));
  if (kind === 'fixed') return toward;
  if (kind === 'broadside') {
    // Keep the flank the flight path already shows it (the nearer of the two); hold that flank on the target.
    const side = normalizeAngle(toward - along) >= 0 ? 1 : -1;
    return normalizeAngle(toward - side * (Math.PI / 2));
  }
  return bearingInArc(rules, kind, normalizeAngle(toward - along)) ? along : toward;
}

/**
 * The heading a hostile wants while it attacks a point (`mountFacing` with its own mount). Its hull then turns toward
 * this at its own rate (`hostileTurn`).
 */
export function hostileFacing(rules: CombatRulesDef, def: EnemyDef, hostile: { readonly x: number; readonly y: number }, along: number, tx: number, ty: number): number {
  return mountFacing(rules, def.mount.kind, hostile, along, tx, ty);
}

/** A hostile's hull turning one tick toward `desired` at its mount's turn rate. */
export function hostileTurn(def: EnemyDef, heading: number, desired: number): number {
  return turnToward(heading, desired, (def.mount.turnDegreesPerSecond * DEG) / SIM_HZ);
}

/** A hull turning one tick toward `desired` at `degreesPerSecond`. */
export function mountTurn(degreesPerSecond: number, heading: number, desired: number): number {
  return turnToward(heading, desired, (degreesPerSecond * DEG) / SIM_HZ);
}

// ---------- Hardpoints (M6-FIX-02) ----------

/**
 * Where a hardpoint is now, as an offset from the ship's pivot: its place on the hull (`at`: world units, the ship
 * facing north, x right, y down) turned with the hull's heading (clockwise from north). The renderer turns its art
 * anchors the same way (src/render/pixel-math.ts `rotateAnchor`), so a missile and its drawing leave the same point.
 */
export function hardpointOffset(at: readonly [number, number], heading: number): { x: number; y: number } {
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  return { x: at[0] * c - at[1] * s + 0, y: at[0] * s + at[1] * c + 0 };
}

/** A hull's weapon slot's hardpoint (content/hulls.json `at`), or null for an unknown hull or slot. */
export function slotHardpoint(content: Content, hullId: string, slot: string): readonly [number, number] | null {
  return content.hulls.get(hullId)?.slots.find((x) => x.id === slot && x.type === 'weapon')?.at ?? null;
}

/** Ticks between a hostile's alternating guns (a broadside ripples down its flank; the renderer uses the same beat). */
export const HOSTILE_GUN_BEAT = 9;

/**
 * The hardpoint a hostile's gun fires from on `beat` against a target at `bearing` (relative to its hull): a hostile
 * flying a hull (its sprite is a hull's) uses that hull's weapon hardpoints in slot order; a broadside fires from the
 * flank facing the target, rippling through that flank's guns beat by beat; every other mount from the first gun.
 * Null for a creature or a construct (no hull, no hardpoints): its shots leave its centre.
 */
export function hostileHardpoint(content: Content, def: EnemyDef, bearing: number, beat: number): readonly [number, number] | null {
  let guns: (readonly [number, number])[] = [];
  for (const hull of content.hulls.values()) {
    if (hull.sprite !== def.sprite) continue;
    guns = hull.slots.flatMap((x) => (x.type === 'weapon' && x.at !== undefined ? [x.at] : []));
    break;
  }
  if (guns.length === 0) return null;
  if (def.mount.kind === 'broadside') {
    const side = guns.filter((a) => (bearing >= 0 ? a[0] > 0 : a[0] < 0));
    const pool = side.length > 0 ? side : guns;
    return pool[Math.abs(beat) % pool.length]!;
  }
  return guns[0]!;
}
