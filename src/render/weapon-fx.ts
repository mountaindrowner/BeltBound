import { HOSTILE_GUN_BEAT } from '../domain/arcs.ts';
import { SIM_HZ } from '../domain/clock.ts';
import { GUN_STAGGER } from '../domain/combat.ts';
import { arcsContain } from '../domain/arc-set.ts';
import type { ArcDef, MountKind, WeaponDef } from '../domain/content-types.ts';
import { firesOn } from '../domain/damage.ts';
import type { RegistrySprite } from './asset-registry.ts';
import { rotateAnchor } from './pixel-math.ts';
import { MAGIC_GREEN, MAGIC_RED, MAGIC_VIOLET } from './magic-palette.ts';

/**
 * Who fired what, at a glance (M6-COMBAT-01; owner: "I can't tell who's from who … a unique look for ours, maybe a
 * different shading or bordering"). Every shot carries its side in three ways, so hue is never the only cue
 * (masterplan accessibility):
 *
 * - **Ours** (the player and allies): a long dash with a violet outline (magic violet since the Magitech retrofit R1;
 *   teal before), a pale core and a short solid trail; beams carry a violet edge on both sides; missiles a violet rim
 *   and an unbroken trail; the muzzle flash is a pale cross.
 * - **Theirs** (hostiles): a diamond head with a coral outline, a hot core and a broken (dotted) trail; beams carry a
 *   broken coral edge; missiles a coral rim and a dotted trail; the muzzle flash is a coral star.
 *
 * Each weapon keeps its own core colour and length (an autocannon round, a pulse, an ion bolt), so the type still
 * reads; the side is the outline, the head's shape and the trail's rhythm. Palette colours only (art/style/palette.json).
 * Pure: geometry and colours only; flight-scene.ts draws them.
 */

export type ShotSide = 'ours' | 'theirs';

export interface SideLook {
  /** The outline round a bolt's core, a beam's edges and a missile's head. */
  readonly outline: number;
  /** A darker second ring so the outline holds against bright skies. */
  readonly rim: number;
  /** The trail behind a bolt. */
  readonly trail: number;
  /** A bolt's head: a long dash (ours) or a diamond (theirs). */
  readonly head: 'dash' | 'diamond';
  /** Solid trail (ours) or a broken, dotted one (theirs). */
  readonly trailStyle: 'solid' | 'broken';
  /** Muzzle flash: a pale cross (ours) or a coral star (theirs). */
  readonly flash: number;
  readonly flashShape: 'cross' | 'star';
}

export const SIDE_LOOKS: Readonly<Record<ShotSide, SideLook>> = {
  // Magic violet (Magitech R1, src/render/magic-palette.ts): light outline, dark rim, pale trail, white flash.
  ours: { outline: MAGIC_VIOLET[3], rim: MAGIC_VIOLET[0], trail: MAGIC_VIOLET[4], head: 'dash', trailStyle: 'solid', flash: MAGIC_VIOLET[5], flashShape: 'cross' },
  // pelagi-coral 2 and 0; hazard-red 3 for the dotted trail and the flash.
  theirs: { outline: 0xc4557f, rim: 0x4a1f45, trail: 0xef8269, head: 'diamond', trailStyle: 'broken', flash: 0xef8269, flashShape: 'star' },
};

/**
 * Enemy magic (Magitech R1, docs/adr/0003-magitech-direction.md): a Red Wake or scavenger hostile's fire keeps the
 * "theirs" shape (diamond head, broken trail, star flash) in its faction's magic ramp; any other hostile keeps
 * SIDE_LOOKS.theirs. `core` is the bolt's hot centre in place of HOSTILE_CORE.
 */
export const MAGIC_SHOT_LOOKS: Readonly<Record<'red' | 'green', SideLook & { readonly core: number }>> = {
  red: { ...SIDE_LOOKS.theirs, outline: MAGIC_RED[2], rim: MAGIC_RED[0], trail: MAGIC_RED[3], flash: MAGIC_RED[3], core: MAGIC_RED[4] },
  green: { ...SIDE_LOOKS.theirs, outline: MAGIC_GREEN[2], rim: MAGIC_GREEN[0], trail: MAGIC_GREEN[3], flash: MAGIC_GREEN[3], core: MAGIC_GREEN[4] },
};

/**
 * How big and bright a shot is drawn, by who fired it (M6-COMBAT-03; owner: "what the player shoots should be a little
 * bigger, louder, more obvious and flashier than what the enemy does"). The player's own guns get a larger muzzle flash
 * with a dark rim, a longer bolt with a dark rim under its teal outline, rimmed beams and a stronger gun light; hostile
 * and allied fire keep their size, so a hostile's telegraph and the side coding still read first.
 */
export interface ShotScale {
  /** drawFlash size (1 small, 2 heavy, 3 the player's heavy gun). */
  readonly flash: number;
  /** The short-lived gun light's radius (world units). */
  readonly light: number;
  /** Pixels added to a bolt's dash. */
  readonly boltBonus: number;
  /** Drawn with the player's extra rim (bolts, beams, flash). */
  readonly rimmed: boolean;
}

export type Shooter = 'player' | 'ally' | 'hostile';

export function shotScale(who: Shooter, heavy: boolean, boss = false): ShotScale {
  if (who === 'player') return { flash: heavy ? 3 : 2, light: heavy ? 50 : 42, boltBonus: 3, rimmed: true };
  if (who === 'hostile') return { flash: boss ? 2 : 1, light: boss ? 40 : 28, boltBonus: 0, rimmed: false };
  return { flash: heavy ? 2 : 1, light: 24 + (heavy ? 6 : 0), boltBonus: 0, rimmed: false };
}

/** A hostile bolt's hot core (hazard-red 4): the same for every hostile gun, so "theirs" is one look. */
export const HOSTILE_CORE = 0xffd6a8;
/**
 * How often a hostile's continuous fire is drawn as a bolt (ticks), and how fast those bolts fly (px/s). The beat is
 * the simulation's (a broadside's missiles leave the gun of that beat, src/domain/arcs.ts `hostileHardpoint`).
 */
export const HOSTILE_BOLT_EVERY = HOSTILE_GUN_BEAT;
export const HOSTILE_BOLT_SPEED = 330;

/**
 * Where bolts fired on earlier ticks are along their flight now: for each tick `k` back (0 = this tick) on which the
 * gun fired, its share of the way from muzzle to target (0 at the muzzle, 1 on arrival). `fired(k)` says whether the
 * gun fired `k` ticks ago; bolts take `flightTicks` to arrive (at least one). Oldest first.
 */
export function boltsInFlight(fired: (ticksAgo: number) => boolean, flightTicks: number): number[] {
  const f = Math.max(1, Math.round(flightTicks));
  const out: number[] = [];
  for (let k = f; k >= 0; k--) if (fired(k)) out.push(k / f);
  return out;
}

/** Ticks a bolt at `speed` px/s takes to cross `distance` px (30 ticks a second), at least one. */
export function flightTicks(distance: number, speed: number): number {
  return Math.max(1, Math.round((distance / Math.max(1, speed)) * 30));
}

/** A gun's barrel length on its kit (pivot to the tip), or a stub when the gun has no kit drawn. */
export function barrelLength(kit: Pick<RegistrySprite, 'pivot'> | undefined): number {
  return kit === undefined ? 2 : Math.max(2, kit.pivot[1] - 1);
}

/**
 * The muzzle in world offset from the ship's pivot: the mount's anchor turned with the hull, plus the barrel's length
 * along the gun's own angle (hull heading plus its aim on a tracking mount; the hull heading on a fixed one). An edge
 * mount's barrel is hinged on its hull-side edge (M6-HARDPOINTS-04, `seatedKit`): its muzzle also sits `lateral` px
 * across the barrel line (+ to the gun's right), turning with it.
 */
export function muzzleOffset(ax: number, ay: number, heading: number, gunAngle: number, barrel: number, lateral = 0): { x: number; y: number } {
  const base = rotateAnchor(ax, ay, heading);
  return { x: base.x + Math.cos(gunAngle) * lateral + Math.sin(gunAngle) * barrel, y: base.y + Math.sin(gunAngle) * lateral - Math.cos(gunAngle) * barrel };
}

/**
 * Missiles leave the muzzle too (M6-FIX-01; DECISIONS "Every shot leaves its gun's muzzle"). Since M6-FIX-02 the
 * simulation puts a missile up at its rack's hardpoint (content/hulls.json `at`, equal to the art's slot anchor); the
 * missile is drawn from the kit's barrel tip and eases the few pixels left between the two (`muzzle` minus the
 * hardpoint) onto its simulated path over MISSILE_LAUNCH_EASE ticks, so it never strays from where its hit is decided.
 */
export const MISSILE_LAUNCH_EASE = 9;

/** The tick a missile was launched on, from its expiry and its launcher's missile life. */
export function missileLaunchTick(expiresTick: number, missile: { readonly lifeSeconds: number }): number {
  return expiresTick - missile.lifeSeconds * SIM_HZ;
}

/**
 * Which of the player's fitted guns launched a missile: the missile gun that fired on its launch tick, staggered as
 * the combat step staggers them (GUN_STAGGER by fitting order). -1 when none matches (a save from another fit).
 */
export function launchingGun(weapons: readonly { readonly def: WeaponDef }[], expiresTick: number): number {
  return weapons.findIndex((w, i) => w.def.missile !== null && firesOn(w.def, missileLaunchTick(expiresTick, w.def.missile), i * GUN_STAGGER));
}

/** Where a missile is drawn `age` ticks after launch: its simulated point plus what remains of the muzzle's offset from where the simulation launched it. */
export function missileDrawPoint(x: number, y: number, muzzle: { readonly x: number; readonly y: number } | null, age: number): { x: number; y: number } {
  if (muzzle === null || age >= MISSILE_LAUNCH_EASE) return { x, y };
  const k = 1 - Math.max(0, age) / MISSILE_LAUNCH_EASE;
  return { x: x + muzzle.x * k, y: y + muzzle.y * k };
}

/** Ease a drawn gun's angle toward where it should point (radians per second); presentation only. */
export function easeGun(current: number, target: number, maxStep: number): number {
  let d = (target - current) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return current + Math.max(-maxStep, Math.min(maxStep, d));
}

/**
 * Which of a hostile's art anchors its fire leaves from (it has one abstract gun in the simulation): the gun anchors
 * (`weapon-N`) on its sprite; a broadside fires from the flank facing the target (relative bearing sign), taking the
 * anchors on that side in turn; a fixed or turret mount from its first gun anchor; without gun anchors, the nose (a
 * creature's maw). Only guns whose line of fire clears the hull toward the target take part, when any does (M6-COMBAT-05:
 * `clears[i]` is gun i's cast arcs from content/hull-arcs.json, as `hostileHardpoint` reads them). Ship-local pixels
 * from the pivot, ship facing north.
 */
export function hostileGunAnchor(meta: Pick<RegistrySprite, 'anchors' | 'pivot'>, mount: MountKind, bearing: number, beat: number, clears: readonly (readonly ArcDef[] | undefined)[] = []): { x: number; y: number } {
  const all = meta.anchors.filter((a) => /^weapon-\d+$/.test(a.id)).sort((a, b) => Number(a.id.slice(7)) - Number(b.id.slice(7)));
  if (all.length === 0) return { x: 0, y: -meta.pivot[1] + 2 };
  const clearing = all.filter((_, i) => clears[i] === undefined || arcsContain(clears[i]!, bearing));
  const guns = clearing.length > 0 ? clearing : all;
  if (mount === 'broadside') {
    const side = guns.filter((a) => (bearing >= 0 ? a.x > 0 : a.x < 0));
    const pool = side.length > 0 ? side : guns;
    const a = pool[Math.abs(beat) % pool.length]!;
    return { x: a.x, y: a.y };
  }
  return { x: guns[0]!.x, y: guns[0]!.y };
}

/**
 * A missed shot, drawn passing by (M6-COMBAT-04; owner: "misses are shown by shots passing by and zooming past, either
 * to the left or right above or below"). The simulation decides the miss when the shot is fired (a ShotMissed event
 * with its pass, src/domain/accuracy.ts `missPass`); this is only where the bolt goes:
 *
 * - **left / right**: aimed `clearance` pixels beside the target (its signature plus a gap), across the line of fire,
 *   and on past it: no spark, no shield ring;
 * - **over**: across the hull, lifted toward the camera (drawn above the ship, its shadow on the hull);
 * - **under**: across the hull beneath it (drawn under the ship sprite, so the hull hides it as it passes).
 *
 * It flies on past the target for 60% of its run again (at least 24 px), or stops 8 px past it with reduced motion.
 */
export interface MissLine {
  /** Where the bolt is drawn to (its whole run): past the target. */
  readonly x1: number;
  readonly y1: number;
  /** The share of the run at which it passes the target. */
  readonly passAt: number;
  readonly layer: 'level' | 'over' | 'under';
}

export function missLine(x0: number, y0: number, tx: number, ty: number, pass: 'left' | 'right' | 'over' | 'under', clearance: number, reduced: boolean): MissLine {
  const d = Math.hypot(tx - x0, ty - y0) || 1;
  const ux = (tx - x0) / d;
  const uy = (ty - y0) / d;
  // Left of the line of fire as the shooter looks down it (y grows down the screen); over and under cross near the middle.
  const level = pass === 'left' || pass === 'right';
  const side = pass === 'left' || pass === 'over' ? 1 : -1;
  const off = level ? Math.max(4, clearance) : Math.max(2, Math.round(clearance * 0.2));
  const ax = tx + uy * off * side;
  const ay = ty - ux * off * side;
  const da = Math.hypot(ax - x0, ay - y0) || 1;
  const extra = reduced ? 8 : Math.max(24, d * 0.6);
  const run = da + extra;
  return { x1: Math.round(x0 + ((ax - x0) / da) * run), y1: Math.round(y0 + ((ay - y0) / da) * run), passAt: da / run, layer: level ? 'level' : pass };
}

/** How far (px, up the screen) a bolt passing over is lifted at `progress`: rising to `peak` as it crosses the hull. */
export function missLift(progress: number, passAt: number, peak: number): number {
  const p = Math.max(0, Math.min(1, progress));
  const a = Math.max(0.01, Math.min(0.99, passAt));
  return Math.round(peak * (p <= a ? p / a : Math.max(0, (1 - p) / (1 - a))));
}

/** The key a ShotMissed is filed under, so the bolt drawn for that shot of that gun knows it missed. */
export function missKey(shooter: string, gun: number, tick: number): string {
  return `${shooter}:${gun}@${tick}`;
}
