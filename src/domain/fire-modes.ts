import type { Content, HullMountKind } from './content-types.ts';
import { withOpenedSpots } from './arcs.ts';
import type { SpotShip } from './extra-spots.ts';
import type { FittedWeapon } from './stats.ts';

/**
 * Fire modes (M7-COMBAT-FIREMODES; owner 2026-12-08: "we need a separation of automatic firing weapons and manually
 * fired weapons"). Every gun on a hull hardpoint fires one of two ways when the pilot flies with Aim set to per gun
 * (src/domain/aim.ts, a non-null aim):
 *
 * - **auto**: it fires on its own at the selected hostile (or the one auto-targeting picked), while that hostile is in
 *   the gun's range and arc, like a gunner or point defence. It ignores the reticle and the group buttons.
 * - **manual**: it fires toward the reticle while its group's button is held (M7-COMBAT-ACTIVE).
 *
 * With Aim on All automatic (no aim, the default everywhere) every gun fires as Auto always did, and fire modes change
 * nothing. A mode belongs to the hardpoint (the slot), like the fit: it stays when the module in the slot changes, it
 * moves with the ship to the hangar and back, and it is saved. Only the choices the pilot made are kept
 * (`GameState.fireModes`); every other slot takes its default from its mount (`defaultFireMode`). Pure.
 */
export type FireMode = 'auto' | 'manual';
export const FIRE_MODES: readonly FireMode[] = ['auto', 'manual'];

/** A ship's fire mode choices: weapon slot id to mode. A slot not listed takes its default. */
export type FireModes = Readonly<Record<string, FireMode>>;

/**
 * The default mapping (M7-MAIN-GUNS, the lead's rule of 2026-12-09 on the owner's "main guns should always be mounted
 * on top so that they can shoot from every direction"; DECISIONS, the owner may overrule): the main mounts are the
 * pilot's own guns (Manual, "your guns"); every other mount (turrets, the fixed nose mount, the port and starboard side
 * mounts) fires on its own like a gunner (Auto), joining in once the pilot fires (src/domain/aim.ts `turretsFollow`).
 * A missile rack waits for the pilot (F) on any mount: a salvo is a choice. A choice the pilot made for a slot
 * (`GameState.fireModes`) is kept; only these defaults changed (they were turret Auto, every edge mount Manual, from
 * M7-COMBAT-FIREMODES).
 *
 * A ship with no gun on a main mount (an old save, or a pilot who left the main empty) keeps the earlier mapping
 * (`NO_MAIN_FIRE_MODE`): its edge guns stay the pilot's own, so FIRE, the let-go and the charge still have guns to fire
 * and a knocked-out prize can still be finished (an Auto gun never shoots one).
 */
export const DEFAULT_FIRE_MODE: Readonly<Record<HullMountKind, FireMode>> = { main: 'manual', turret: 'auto', fixed: 'auto', port: 'auto', starboard: 'auto' };

/** The defaults while no gun sits on a main mount: the M7-COMBAT-FIREMODES mapping (turret Auto, edge mounts Manual). */
export const NO_MAIN_FIRE_MODE: Readonly<Record<HullMountKind, FireMode>> = { main: 'manual', turret: 'auto', fixed: 'manual', port: 'manual', starboard: 'manual' };

/** Does a gun (not a missile rack) sit on a main mount among these fitted weapons? */
export function mainGunFitted(weapons: readonly Pick<FittedWeapon, 'mount' | 'def'>[]): boolean {
  return weapons.some((w) => w.mount === 'main' && w.def.missile === null);
}

/** A gun's default mode from its mount, whether it is a missile rack (always manual) and whether a main gun is fitted. */
export function defaultFireMode(mount: HullMountKind, missile: boolean, mainArmed: boolean): FireMode {
  return missile ? 'manual' : (mainArmed ? DEFAULT_FIRE_MODE : NO_MAIN_FIRE_MODE)[mount];
}

/** The mode a fitted gun fires in: the pilot's choice for its slot, else its default (`mainArmed`: `mainGunFitted`). */
export function gunFireMode(modes: FireModes | undefined, weapon: Pick<FittedWeapon, 'slot' | 'mount' | 'def'>, mainArmed: boolean): FireMode {
  return modes?.[weapon.slot] ?? defaultFireMode(weapon.mount, weapon.def.missile !== null, mainArmed);
}

export const isFireMode = (mode: unknown): mode is FireMode => mode === 'auto' || mode === 'manual';

/** The weapon slots of a ship (its hull with its opened spots): the slots a fire mode may name. */
export function weaponSlotIds(content: Content, ship: SpotShip): readonly string[] {
  const hull = content.hulls.get(ship.hullId);
  // A ship whose spots are not its hull's own (a forged save, refused later) has no slots to name.
  const withSpots = hull === undefined ? null : withOpenedSpots(hull, ship.openedSpots ?? []);
  return withSpots === null ? [] : withSpots.slots.filter((s) => s.type === 'weapon').map((s) => s.id);
}

/** Why a ship's fire modes cannot be kept, or null: every key a weapon slot of the ship, every value a mode. */
export function fireModesProblem(content: Content, ship: SpotShip, modes: unknown): string | null {
  if (modes === null || typeof modes !== 'object' || Array.isArray(modes)) return 'fire modes must be a map';
  const slots = new Set(weaponSlotIds(content, ship));
  for (const [slot, mode] of Object.entries(modes as Record<string, unknown>)) {
    if (!slots.has(slot)) return `no weapon slot ${slot}`;
    if (!isFireMode(mode)) return `unknown fire mode ${String(mode)}`;
  }
  return null;
}

/** No mode chosen on any gun: every gun takes its mount's default (a new ship, or a v31 save from before fire modes). */
export const NO_FIRE_MODES: FireModes = Object.freeze({});

/** Only the entries that name a weapon slot of the ship (a hull that lost a slot in a content update drops its mode). */
export function keptFireModes(content: Content, ship: SpotShip, modes: FireModes | undefined): FireModes {
  if (modes === undefined) return NO_FIRE_MODES;
  if (Object.keys(modes).length === 0) return modes;
  const slots = new Set(weaponSlotIds(content, ship));
  const kept = Object.entries(modes).filter(([slot, mode]) => slots.has(slot) && isFireMode(mode));
  return kept.length === Object.keys(modes).length ? modes : Object.fromEntries(kept);
}

/** The modes with `slot` set to `mode`. The choice is kept even when it equals the default, so it never shifts under the pilot. */
export function withFireMode(modes: FireModes, slot: string, mode: FireMode): FireModes {
  return modes[slot] === mode ? modes : { ...modes, [slot]: mode };
}
