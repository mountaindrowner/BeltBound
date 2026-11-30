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
 * Where a gun on this mount points, relative to the hull (radians): a tracking mount (side, turret, broadside) follows
 * its target inside its arcs and rests on the nearest edge when the target is outside them (a turret swung as far as it
 * goes); a fixed or omni mount points along its arc's centre (the nose).
 */
export function mountAim(rules: CombatRulesDef, kind: MountKind, bearing: number): number {
  const mount = rules.mounts[kind];
  if (!mount.tracks) return mount.arcs[0]!.centre * DEG;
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
 * The heading a hostile wants while it attacks a point, given the heading its flight path would give it (`along`):
 * a fixed mount points its nose at the target; a broadside turns the nearer flank to it; a turret or an all-round
 * mount flies its path, unless the target sits in its blind arc, when it turns to face. Its hull then turns toward this
 * at its own rate (`hostileTurn`).
 */
export function hostileFacing(rules: CombatRulesDef, def: EnemyDef, hostile: { readonly x: number; readonly y: number }, along: number, tx: number, ty: number): number {
  const toward = Math.atan2(tx - hostile.x, -(ty - hostile.y));
  const kind = def.mount.kind;
  if (kind === 'fixed') return toward;
  if (kind === 'broadside') {
    // Keep the flank the flight path already shows it (the nearer of the two); hold that flank on the target.
    const side = normalizeAngle(toward - along) >= 0 ? 1 : -1;
    return normalizeAngle(toward - side * (Math.PI / 2));
  }
  return bearingInArc(rules, kind, normalizeAngle(toward - along)) ? along : toward;
}

/** A hostile's hull turning one tick toward `desired` at its mount's turn rate. */
export function hostileTurn(def: EnemyDef, heading: number, desired: number): number {
  return turnToward(heading, desired, (def.mount.turnDegreesPerSecond * DEG) / SIM_HZ);
}
