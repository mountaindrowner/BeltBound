import { SIM_HZ } from './clock.ts';
import type { Content } from './content-types.ts';
import { weaponGroup } from './aim.ts';
import { gunFireMode, mainGunFitted } from './fire-modes.ts';
import { heatPerTick, subsystemDown } from './systems.ts';
import type { GameState, PendingVolley, VolleyKind, VolleySide, VolleyState } from './state.ts';
import type { FittedWeapon, ShipStats } from './stats.ts';

/**
 * The volley (M7-COMBAT-STYLES; paper docs/design/combat-variants-2026-12.md, "What shares code"): every gun on a side
 * fires one round at once, worth a stretch of its steady fire, and then that side refills. Built for Charge and
 * release (E) and shared with the planned Gun buttons (C, a button per side with a refill ring) and Broadside (D, a
 * side fills while the target is in its arc). Pure and deterministic.
 *
 * - **Who fires:** the pilot's own guns (fire mode Manual, src/domain/fire-modes.ts) on the volley's sides, each only if
 *   it can bear on the aim point (its own arcs) and the hostile there is inside its range. Missile racks have their own
 *   button; turrets on Auto keep following the pilot's fire as they do now (src/domain/aim.ts `turretsFollow`).
 * - **What a round is worth:** `worthTicks` ticks of the gun's steady fire (its dps over that time), scaled by heat
 *   output as every shot is, rolled once for a hit with the gun's own accuracy (src/domain/combat.ts `stepVolley`).
 * - **Refill:** each side that fired can volley again `refill` ticks later (`VolleyState.ready`).
 * - **When:** a command releases a volley into `VolleyState.pending`; the next combat step fires it, before the guns,
 *   where kills, boss phases and the readout are judged, as a missile's hit is.
 *
 * Charge and release's own numbers (the band, the worths) are in `CHARGE` below.
 */

export const VOLLEY_SIDES: readonly VolleySide[] = ['left', 'right', 'centre'];

export const isVolleySide = (s: unknown): s is VolleySide => s === 'left' || s === 'right' || s === 'centre';

/** Why a list of sides cannot be taken, or null: known sides, at least one, each once. */
export function sidesProblem(sides: unknown): string | null {
  if (!Array.isArray(sides)) return 'the sides must be a list';
  if (sides.length === 0) return 'no side to fire';
  if (sides.length > VOLLEY_SIDES.length) return 'too many sides';
  for (const s of sides) if (!isVolleySide(s)) return `unknown side ${String(s)}`;
  if (new Set(sides).size !== sides.length) return 'a side is named twice';
  return null;
}

/** The sides in the fixed order (left, right, centre), so the same sides always make the same state. */
export function inOrder(sides: readonly VolleySide[]): VolleySide[] {
  return VOLLEY_SIDES.filter((s) => sides.includes(s));
}

/** Can this side volley now (its refill done)? */
export function sideReady(volley: VolleyState, side: VolleySide, tick: number): boolean {
  return (volley.ready[side] ?? 0) <= tick;
}

/** The volley state with `sides` refilling until `untilTick`. Sides already ready later keep the later tick. */
export function withRefill(volley: VolleyState, sides: readonly VolleySide[], untilTick: number): VolleyState {
  const ready = { ...volley.ready };
  for (const s of sides) ready[s] = Math.max(ready[s] ?? 0, untilTick);
  return { ...volley, ready };
}

/** A gun's one round in a volley worth `worthTicks` of its steady fire, in milli-points, before heat and armour. */
export function volleyRound(dps: number, worthTicks: number): number {
  return Math.floor((dps * 1000 * Math.max(0, worthTicks)) / SIM_HZ);
}

/** The pilot's guns (Manual, not missile racks) on these sides, in slot order. */
export function volleyGuns(content: Content, state: Pick<GameState, 'hullId' | 'openedSpots' | 'fireModes'>, stats: Pick<ShipStats, 'weapons'>, sides: readonly VolleySide[]): FittedWeapon[] {
  const mainArmed = mainGunFitted(stats.weapons);
  return stats.weapons.filter((w) => w.def.missile === null && gunFireMode(state.fireModes, w, mainArmed) === 'manual' && sides.includes(weaponGroup(content, state, w) as VolleySide));
}

/** The sides this ship has guns of the pilot's own on (Manual, not racks), in order. */
export function volleySides(content: Content, state: Pick<GameState, 'hullId' | 'openedSpots' | 'fireModes'>, stats: Pick<ShipStats, 'weapons'>): VolleySide[] {
  return VOLLEY_SIDES.filter((side) => volleyGuns(content, state, stats, [side]).length > 0);
}

/**
 * E. Charge and release (the lead's numbers, tuned on the balance harness so no style kills more than 10% faster than
 * Hold to fire; DECISIONS 2026-12-09, retuned 2026-12-10 for main guns; the owner may overrule):
 * - a press let go within `tapTicks` (0.2 s) is a **light** shot, worth `lightWorth` ticks of fire, and heats its guns as
 *   that much steady fire would (`stepVolley` in src/domain/combat.ts; a tap barely charges);
 * - let go before the band (`bandFrom`, 0.9 s) for an **early** volley, worth the time held at `earlyPermille`;
 * - let go inside the bright band (0.9 s to `bandTo`, 1.3 s) for a **full** volley, worth the time held at `fullPermille`;
 * - held past the band, the guns lock out (the heat lockout, src/domain/systems.ts) and nothing fires;
 * - while charging, heat climbs at the charging guns' own heat rate times `heatPermille` (the ship cooling as it does
 *   in use), so a heavy fit's bar fills toward the lockout as you hold (paper "E. Charge and release": heat is the meter);
 * - every volley refills its sides for `refillTicks` (0.2 s), so mashing taps never beats steady fire.
 */
export const CHARGE = {
  tapTicks: Math.round(0.2 * SIM_HZ),
  bandFrom: Math.round(0.9 * SIM_HZ),
  bandTo: Math.round(1.3 * SIM_HZ),
  lightWorth: Math.round(0.2 * SIM_HZ),
  earlyPermille: 900,
  fullPermille: 1040,
  refillTicks: Math.round(0.2 * SIM_HZ),
  heatPermille: 1500,
} as const;

/** How long the charge has been held (ticks), or null while not charging. */
export function chargeHeld(volley: VolleyState, tick: number): number | null {
  return volley.chargeTick === null ? null : Math.max(0, tick - volley.chargeTick);
}

/** A charge let go after `held` ticks: what kind of volley, and what it is worth. `null`: held past the band. */
export function chargeRelease(held: number): { readonly kind: VolleyKind; readonly worthTicks: number; readonly strengthPermille: number } | null {
  if (!Number.isFinite(held) || held < 0 || held > CHARGE.bandTo) return null;
  const full = Math.floor((CHARGE.bandFrom * CHARGE.fullPermille) / 1000);
  const strength = (worth: number): number => Math.min(1000, Math.floor((worth * 1000) / full));
  if (held <= CHARGE.tapTicks) return { kind: 'light', worthTicks: CHARGE.lightWorth, strengthPermille: strength(CHARGE.lightWorth) };
  if (held < CHARGE.bandFrom) {
    const worth = Math.floor((held * CHARGE.earlyPermille) / 1000);
    return { kind: 'early', worthTicks: worth, strengthPermille: strength(worth) };
  }
  const worth = Math.floor((held * CHARGE.fullPermille) / 1000);
  return { kind: 'full', worthTicks: worth, strengthPermille: 1000 };
}

/** Is a charge held `held` ticks inside the bright band? */
export const inBand = (held: number): boolean => held >= CHARGE.bandFrom && held <= CHARGE.bandTo;

/** Heat a charge on these guns adds in one tick (milli-points): their own heat rate times `CHARGE.heatPermille`. */
export function chargeHeatPerTick(guns: readonly FittedWeapon[]): number {
  return Math.floor((guns.reduce((n, g) => n + heatPerTick(g.def.heatPerSecond), 0) * CHARGE.heatPermille) / 1000);
}

/** The pending volley for a charge let go after `held` ticks toward (x, y), or null when it was held past the band. */
export function releasedVolley(sides: readonly VolleySide[], held: number, x: number, y: number): PendingVolley | null {
  const r = chargeRelease(held);
  return r === null ? null : { sides: inOrder(sides), x, y, kind: r.kind, worthTicks: r.worthTicks, strengthPermille: r.strengthPermille };
}

/** Why a charge cannot start (Charge and release). */
export type ChargeBlocker = 'docked' | 'dialogue' | 'overheated' | 'guns-down' | 'no-guns' | 'refilling';

/** The refusals' words (candidate; the same phrases MISSILE uses where the rule is the same). */
export const CHARGE_REFUSALS: Readonly<Record<ChargeBlocker, string>> = {
  docked: 'Undock first',
  dialogue: 'Finish the conversation first',
  overheated: 'Guns locked: the crystal is cooling',
  'guns-down': 'Guns offline',
  'no-guns': 'No guns of yours on that side',
  refilling: 'Reloading',
};

/** The sides a charge on `asked` would take now (those with the pilot's guns and refilled), or why none can. */
export function chargeSides(content: Content, state: GameState, stats: Pick<ShipStats, 'weapons'>, asked: readonly VolleySide[]): { readonly sides: VolleySide[]; readonly blocker: ChargeBlocker | null } {
  const none = (blocker: ChargeBlocker): { sides: VolleySide[]; blocker: ChargeBlocker } => ({ sides: [], blocker });
  if (state.dockedAt !== null) return none('docked');
  if (state.dialogue !== null) return none('dialogue');
  if (state.systems.overheatedTick !== null) return none('overheated');
  // A volley let go this tick has not fired yet: the next charge waits for it.
  if (state.systems.volley.pending !== null) return none('refilling');
  if (subsystemDown(state.systems.subsystems, 'weapons', state.tick)) return none('guns-down');
  const have = volleySides(content, state, stats).filter((s) => asked.includes(s));
  if (have.length === 0) return none('no-guns');
  const ready = have.filter((s) => sideReady(state.systems.volley, s, state.tick));
  return ready.length === 0 ? none('refilling') : { sides: ready, blocker: null };
}

/** The volley state with a charge begun on `sides` (or `sides` added to the charge held). */
export function withCharge(volley: VolleyState, sides: readonly VolleySide[], tick: number): VolleyState {
  const charging = inOrder([...volley.charging, ...sides.filter((s) => !volley.charging.includes(s))]);
  return { ...volley, chargeTick: volley.chargeTick ?? tick, charging };
}

/** No charge held (after a release, an overhold or a drop). */
export function withoutCharge(volley: VolleyState): VolleyState {
  return volley.chargeTick === null && volley.charging.length === 0 ? volley : { ...volley, chargeTick: null, charging: [] };
}
