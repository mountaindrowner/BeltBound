import type { Content, WeaponDef } from './content-types.ts';
import type { SpotShip } from './extra-spots.ts';
import { weaponSlotIds } from './fire-modes.ts';
import type { RackState } from './state.ts';
import type { FittedWeapon, ShipStats } from './stats.ts';

/**
 * Missile racks (M7-COMBAT-HANDSON; owner, 2026-12-09: "if I have missiles, there's a missile button that allows me to
 * launch at target ... with cooldowns, or depending on limited stock or limited ammo"). Every rack has a magazine of
 * `RACK_STOCK` missiles and reloads for its own cadence after each launch (content `cadenceTicks`, 1.5 s on the Mk I).
 * In flight the rack rebuilds one missile every `REARM_TICKS` (2 s) while it is short, firing or not; the magazine is
 * refilled at once, free, whenever the ship docks (or is towed home). Every launch, whatever fires it (the
 * MISSILE button's `LaunchMissiles` command, a held missile group, or All automatic), draws on the same magazine and
 * reload, so the rule lives in one place. Pure; the state is `ShipSystemsState.racks` (by weapon slot id; a slot not
 * listed is full and loaded).
 *
 * The lead's numbers (DECISIONS 2026-12-09, the owner may overrule): 12 missiles a rack, a reload equal to the rack's
 * cadence (a pilot who keeps pressing gets what All automatic got before, until the magazine runs dry), and one missile
 * rebuilt every 2 s, so an empty Mk I rack keeps three quarters of its rate: every boss is still beaten on every missile
 * fit in the balance harness (tools/balance/ttk.ts; the slowest, a Shade on the comet maw, 6.9 to 10.9 minutes), and
 * the full burst is yours to choose when to spend.
 */

/** Missiles in a full rack. */
export const RACK_STOCK = 12;

/** Ticks to rebuild one missile in flight (2 s). */
export const REARM_TICKS = 60;

/** A rack that has fired nothing since its last restock. */
export const FULL_RACK: RackState = Object.freeze({ spent: 0, readyTick: 0, rearmTick: 0 });

/** The racks of a fit: every fitted weapon that launches missiles, in slot order. */
export function missileRacks(stats: ShipStats): FittedWeapon[] {
  return stats.weapons.filter((w) => w.def.missile !== null);
}

/** Ticks a rack takes to reload after a launch: its own cadence (at least one tick). */
export function rackReloadTicks(def: Pick<WeaponDef, 'cadenceTicks'>): number {
  return Math.max(1, def.cadenceTicks);
}

/** A rack as it stands on `tick`: the missiles rebuilt since its last launch taken off `spent`. */
export function rackOf(racks: Readonly<Record<string, RackState>>, slot: string, tick: number): RackState {
  const r = racks[slot] ?? FULL_RACK;
  if (r.spent === 0 || tick < r.rearmTick) return r;
  const rebuilt = 1 + Math.floor((tick - r.rearmTick) / REARM_TICKS);
  const spent = Math.max(0, r.spent - rebuilt);
  return { spent, readyTick: r.readyTick, rearmTick: spent === 0 ? 0 : r.rearmTick + rebuilt * REARM_TICKS };
}

/** Missiles left in a rack on `tick`. */
export function rackLeft(racks: Readonly<Record<string, RackState>>, slot: string, tick: number): number {
  return Math.max(0, RACK_STOCK - rackOf(racks, slot, tick).spent);
}

/** Loaded (reloaded) and not empty: it can launch this tick. */
export function rackReady(racks: Readonly<Record<string, RackState>>, slot: string, tick: number): boolean {
  const r = rackOf(racks, slot, tick);
  return r.spent < RACK_STOCK && tick >= r.readyTick;
}

/** The tick a rack can next launch: its reload, and for an empty rack the next missile rebuilt as well. */
export function rackNextTick(racks: Readonly<Record<string, RackState>>, slot: string, tick: number): number {
  const r = rackOf(racks, slot, tick);
  return r.spent >= RACK_STOCK ? Math.max(r.readyTick, r.rearmTick) : r.readyTick;
}

/** The racks after `slot` launched one missile on `tick` (a full rack starts its rebuild clock). */
export function spendRack(racks: Readonly<Record<string, RackState>>, slot: string, def: Pick<WeaponDef, 'cadenceTicks'>, tick: number): Readonly<Record<string, RackState>> {
  const r = rackOf(racks, slot, tick);
  return { ...racks, [slot]: { spent: Math.min(RACK_STOCK, r.spent + 1), readyTick: tick + rackReloadTicks(def), rearmTick: r.spent === 0 ? tick + REARM_TICKS : r.rearmTick } };
}

/** Every rack full and loaded (docking, a tow home). */
export const RESTOCKED: Readonly<Record<string, RackState>> = Object.freeze({});

/** Why a saved racks map cannot be kept, or null: weapon slots of the ship, whole counts in range, reloads not far ahead. */
export function racksProblem(content: Content, ship: SpotShip, racks: unknown, tick: number): string | null {
  if (racks === null || typeof racks !== 'object' || Array.isArray(racks)) return 'racks must be a map';
  const slots = new Set(weaponSlotIds(content, ship));
  for (const [slot, r] of Object.entries(racks as Record<string, unknown>)) {
    if (!slots.has(slot)) return `no weapon slot ${slot}`;
    if (r === null || typeof r !== 'object') return `rack ${slot} is not a rack`;
    const { spent, readyTick, rearmTick } = r as Partial<RackState>;
    if (typeof spent !== 'number' || !Number.isSafeInteger(spent) || spent < 0 || spent > RACK_STOCK) return `rack ${slot} has a bad count`;
    if (typeof readyTick !== 'number' || !Number.isSafeInteger(readyTick) || readyTick < 0 || readyTick > tick + MAX_RELOAD_TICKS) return `rack ${slot} has a bad reload`;
    if (typeof rearmTick !== 'number' || !Number.isSafeInteger(rearmTick) || rearmTick < 0 || rearmTick > tick + REARM_TICKS) return `rack ${slot} has a bad rebuild`;
  }
  return null;
}

/** No rack reloads for longer than this (a minute): a saved reload further ahead is refused. */
export const MAX_RELOAD_TICKS = 60 * 30;

/** Only the entries that name a weapon slot of the ship (a hull that lost a slot drops its rack's count). */
export function keptRacks(content: Content, ship: SpotShip, racks: Readonly<Record<string, RackState>> | undefined): Readonly<Record<string, RackState>> {
  if (racks === undefined || Object.keys(racks).length === 0) return RESTOCKED;
  const slots = new Set(weaponSlotIds(content, ship));
  const kept = Object.entries(racks).filter(([slot]) => slots.has(slot));
  return kept.length === Object.keys(racks).length ? racks : Object.fromEntries(kept);
}
