import { aimWithin, arcsContain } from './arc-set.ts';
import { SIM_HZ } from './clock.ts';
import type { ArcDef, CombatRulesDef, Content, EnemyDef, ExtraSpotRulesDef, HullDef, HullMountKind, HullSlotDef, MountKind } from './content-types.ts';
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

/**
 * Is a relative bearing (radians) inside one of this mount kind's arcs (its cap)? Hired escorts fire by the cap alone;
 * a gun on a hull hardpoint fires by its own arcs (`FittedWeapon.arcs`, M6-COMBAT-05), a hostile by `EnemyDef.arcs`.
 */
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
  return aimWithin(rules.mounts[kind].arcs, bearing);
}

/** One fitted gun against one target: in reach, in arc, and where its mount points. */
export interface GunBearing {
  readonly weapon: FittedWeapon;
  readonly mount: HullMountKind;
  readonly inRange: boolean;
  readonly inArc: boolean;
  /** Where the gun points relative to the hull (radians): see `mountAim`, inside the gun's own arcs. */
  readonly aim: number;
}

/**
 * Every fitted gun of the ship at (x, y, heading) against a target at (tx, ty) `distance` away, in slot order. Each gun
 * by its own hardpoint's arcs (M6-COMBAT-05: as far as its line of fire clears the hull, inside its mount's cap).
 */
export function gunBearings(content: Content, stats: ShipStats, ship: { readonly x: number; readonly y: number; readonly heading: number }, tx: number, ty: number, distance: number): GunBearing[] {
  void content;
  const bearing = relativeBearing(ship.heading, ship.x, ship.y, tx, ty);
  return stats.weapons.map((w) => ({ weapon: w, mount: w.mount, inRange: distance <= w.def.range, inArc: arcsContain(w.arcs, bearing), aim: aimWithin(w.arcs, bearing) }));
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

/** Can a hostile's guns bear on (tx, ty) from where it is, at its heading? By its own arcs (`EnemyDef.arcs`, M6-COMBAT-05). */
export function hostileBears(rules: CombatRulesDef, def: EnemyDef, hostile: { readonly x: number; readonly y: number; readonly heading: number }, tx: number, ty: number): boolean {
  void rules;
  return arcsContain(def.arcs, relativeBearing(hostile.heading, hostile.x, hostile.y, tx, ty));
}

/**
 * The heading a ship wants while it attacks a point with guns on a `kind` mount, given the heading its flight path
 * would give it (`along`): a fixed mount points its nose at the target; a broadside turns the nearer flank to it; a
 * turret, side or all-round mount flies its path, unless the target sits outside its arcs, when it turns to face.
 * Hostiles (`hostileFacing`) and hired escorts (src/domain/expeditions.ts, M6-FIX-02) both steer by it.
 */
export function mountFacing(rules: CombatRulesDef, kind: MountKind, ship: { readonly x: number; readonly y: number }, along: number, tx: number, ty: number, arcs: readonly ArcDef[] = rules.mounts[kind].arcs): number {
  const toward = Math.atan2(tx - ship.x, -(ty - ship.y));
  if (kind === 'fixed') return toward;
  if (kind === 'broadside') {
    // Keep the flank the flight path already shows it (the nearer of the two); hold that flank on the target.
    const side = normalizeAngle(toward - along) >= 0 ? 1 : -1;
    return normalizeAngle(toward - side * (Math.PI / 2));
  }
  return arcsContain(arcs, normalizeAngle(toward - along)) ? along : toward;
}

/**
 * The heading a hostile wants while it attacks a point (`mountFacing` with its own mount). Its hull then turns toward
 * this at its own rate (`hostileTurn`).
 */
export function hostileFacing(rules: CombatRulesDef, def: EnemyDef, hostile: { readonly x: number; readonly y: number }, along: number, tx: number, ty: number): number {
  return mountFacing(rules, def.mount.kind, hostile, along, tx, ty, def.arcs);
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

/**
 * A hull's weapon slot's hardpoint (content/hulls.json `at`), or null for an unknown hull or slot. `opened`: the ship's
 * opened extra spots (M6-HARDPOINTS-02), whose hardpoints are weapon slots too.
 */
export function slotHardpoint(content: Content, hullId: string, slot: string, opened: readonly string[] = []): readonly [number, number] | null {
  const hull = content.hulls.get(hullId);
  if (hull === undefined) return null;
  const withSpots = opened.length === 0 ? hull : withOpenedSpots(hull, opened, content.shipyard.extraSpots);
  return withSpots?.slots.find((x) => x.id === slot && x.type === 'weapon')?.at ?? null;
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
  let all: { readonly at: readonly [number, number]; readonly clear: readonly ArcDef[] | undefined }[] = [];
  for (const hull of content.hulls.values()) {
    if (hull.sprite !== def.sprite) continue;
    // Not its main mounts (M7-MAIN-GUNS): a hostile's shots leave from the hardpoints they always did.
    all = hull.slots.flatMap((x) => (x.type === 'weapon' && x.mount !== 'main' && x.at !== undefined ? [{ at: x.at, clear: x.clear }] : []));
    break;
  }
  if (all.length === 0) return null;
  // Only guns whose line of fire to the target clears the hull (M6-COMBAT-05), when any does.
  const clearing = all.filter((g) => g.clear === undefined || arcsContain(g.clear, bearing));
  const guns = (clearing.length > 0 ? clearing : all).map((g) => g.at);
  if (def.mount.kind === 'broadside') {
    const side = guns.filter((a) => (bearing >= 0 ? a[0] > 0 : a[0] < 0));
    const pool = side.length > 0 ? side : guns;
    return pool[Math.abs(beat) % pool.length]!;
  }
  return guns[0]!;
}

/** One mining emitter: the slot it serves, where its beam leaves the hull, and the bearings it can cut. */
export interface MiningEmitter {
  readonly slot: string;
  readonly at: readonly [number, number];
  readonly arcs: readonly ArcDef[];
}

/**
 * A hull with some of its extra spots opened (M6-HARDPOINTS-01 shapes the data; M6-HARDPOINTS-02 sells the opening):
 * each opened spot is an ordinary weapon slot after the hull's own, with the spot's id, mount, position and arcs, so
 * fitting, arcs, firing and loadouts treat it like any other gun. With the yard's rules (content/shipyard.json
 * `extraSpots.alsoTakes`), a spot also takes the module families listed for its mount (`HullSlotDef.alsoTakes`). Null
 * when an id is not one of the hull's spots or is named twice.
 */
export function withOpenedSpots(hull: HullDef, opened: readonly string[], rules: Pick<ExtraSpotRulesDef, 'alsoTakes'> | null = null): HullDef | null {
  if (opened.length === 0) return hull;
  if (new Set(opened).size !== opened.length) return null;
  const added: HullSlotDef[] = [];
  for (const id of opened) {
    const e = hull.extraMounts.find((x) => x.id === id);
    if (e === undefined) return null;
    const also = (rules?.alsoTakes ?? []).filter((t) => t.mounts.includes(e.mount)).flatMap((t) => t.families);
    added.push({ id: e.id, type: 'weapon', mount: e.mount, at: e.at, ...(e.seat === undefined ? {} : { seat: e.seat }), ...(e.clear === undefined ? {} : { clear: e.clear }), ...(e.arcs === undefined ? {} : { arcs: e.arcs }), ...(also.length === 0 ? {} : { alsoTakes: also }) });
  }
  return { ...hull, slots: [...hull.slots, ...added] };
}

/**
 * A hull's mining emitters (M6-HARDPOINTS-01: one per mining slot, from the owner's Hardpoint Grid marks): where each
 * beam leaves the hull and the bearings it cuts without crossing the hull (content/hull-arcs.json). A slot loaded
 * without a cast (content without hull arcs) reaches all round from its point, or from the pivot if it has none.
 */
export function miningEmitters(hull: { readonly slots: readonly HullSlotDef[] }, alsoCutting: readonly string[] = []): MiningEmitter[] {
  // `alsoCutting`: opened extra spots holding a mining laser (M6-HARDPOINTS-02). Such a spot cuts wherever its beam
  // clears the hull (its cast `clear`), as a mining slot does, not inside a gun mount's cap.
  return hull.slots
    .filter((s) => s.type === 'mining' || (s.alsoTakes !== undefined && alsoCutting.includes(s.id)))
    .map((s) => ({ slot: s.id, at: s.at ?? [0, 0], arcs: (s.type === 'mining' ? s.arcs : (s.clear ?? s.arcs)) ?? [{ centre: 0, width: 360 }] }));
}

/**
 * Can a mining slot's emitter cut a rock at (tx, ty) (M6-COMBAT-05: the cutter, like a gun, reaches as far as its beam
 * clears the hull)? Measured from the emitter on the hull at its heading. Presentation uses it; mining itself does not
 * wait for it. A hull or slot without one cuts all round.
 */
export function cutterBears(content: Content, hullId: string, slot: string, ship: { readonly x: number; readonly y: number; readonly heading: number }, tx: number, ty: number): boolean {
  const hull = content.hulls.get(hullId);
  const emitter = hull ? miningEmitters(hull).find((e) => e.slot === slot) : undefined;
  if (emitter === undefined) return true;
  const at = hardpointOffset(emitter.at, ship.heading);
  return arcsContain(emitter.arcs, relativeBearing(ship.heading, ship.x + at.x, ship.y + at.y, tx, ty));
}
