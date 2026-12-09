import { SIM_HZ } from '../domain/clock.ts';
import type { Content, SigilDef } from '../domain/content-types.ts';
import { hostileById, hostiles } from '../domain/hostiles.ts';
import { shieldCost, spellBlocker } from '../domain/sigils.ts';
import type { GameState } from '../domain/state.ts';
import { shipStats, type ShipStats } from '../domain/stats.ts';

/**
 * The spell buttons (M7-SIGILS-01) and the combat-control budget. Presentation from the same rule the CastSpell command
 * checks (src/domain/sigils.ts `spellBlocker`); nothing here changes state.
 */

/** Keyboard keys for spell buttons 1 and 2 (src/platform/dom-input.ts). */
export const SPELL_KEYS = ['Q', 'R'] as const;

/** How near a hostile on the attack has to be for the fight-only buttons (STRAFE, the spells) to show (world units). */
export const FIGHT_SHOWN_WITHIN = 700;

/** A fight is on: a hostile is your target, or one is on the attack near you. Undocked only. */
export function inFight(state: GameState): boolean {
  if (state.dockedAt !== null) return false;
  return hostileById(state, state.target) !== null || hostiles(state).some((h) => h.mode === 'attack' && Math.hypot(h.x - state.ship.x, h.y - state.ship.y) <= FIGHT_SHOWN_WITHIN);
}

export interface SpellButtonView {
  /** 1 or 2: the CastSpell command's button, and Q or R on a keyboard. */
  readonly button: number;
  readonly key: string;
  /** The spell's name and icon (`icon.hud.<icon>`). */
  readonly name: string;
  readonly icon: `sigil-${string}`;
  readonly enabled: boolean;
  /** What holds it back, for the button's look: recharging, too little Shield, or something else (the reason says what). */
  readonly blockedBy: 'cooldown' | 'shield' | 'other' | null;
  /** Why it cannot cast now, or what a cast costs. */
  readonly reason: string;
  /** What a cast takes from the shield, whole points. */
  readonly cost: number;
  /** Whole seconds until it can cast again (0 when ready), and how far through its cooldown it is, 0-1. */
  readonly wait: number;
  readonly charged: number;
}

/** One view per spell sigil socketed, in socket order (button 1 first). */
export function spellButtons(content: Content, state: GameState, stats: ShipStats): SpellButtonView[] {
  return stats.spells.slice(0, content.sigils.spellButtons).map((sp, i) => {
    const button = i + 1;
    const blocked = spellBlocker(content, state, stats, button);
    const ready = state.systems.sigils.ready[sp.slot] ?? 0;
    const total = Math.max(1, Math.round(sp.def.cooldownSeconds * SIM_HZ));
    const left = Math.max(0, ready - state.tick);
    const milli = shieldCost(stats, sp.def);
    const cost = Math.ceil(milli / 1000);
    const name = content.modules.get(sp.module)?.name ?? sp.module;
    const blockedBy = blocked === null ? null : left > 0 ? 'cooldown' : state.combat.shield < milli ? 'shield' : 'other';
    // The loader keeps sigil icons to `sigil-*` (src/content/sigils.ts).
    const icon = sp.def.icon as `sigil-${string}`;
    return { button, key: SPELL_KEYS[i] ?? '', name, icon, enabled: blocked === null, blockedBy, reason: blocked ?? `Costs ${cost} Arcshell`, cost, wait: Math.ceil(left / SIM_HZ), charged: left === 0 ? 1 : 1 - left / total };
  });
}

/** Whether spell button `button` has a spell sigil behind it (Q and R stay silent on a ship without one). */
export function hasSpell(content: Content, state: GameState, button: number): boolean {
  return Number.isInteger(button) && button >= 1 && button <= content.sigils.spellButtons && shipStats(content, state).spells.length >= button;
}

/** A sigil's numbers in the Workshop's effects line: what a cast costs and how long it recharges, or the aura's Heat. */
export function sigilEffects(def: SigilDef): string {
  if (def.kind === 'aura') return `always on, Heat +${def.heatPerSecond}/s`;
  return `spell: ${Math.round(def.shieldCostPermille / 10)}% of the Arcshell a cast, ${def.cooldownSeconds} s recharge`;
}

/** The ship's spells and auras for the stats list (Workshop and ship page), button by button. */
export function sigilRows(content: Content, stats: ShipStats): { label: string; value: string }[] {
  const name = (id: string): string => content.modules.get(id)?.name ?? id;
  const rows: { label: string; value: string }[] = [];
  if (stats.spells.length > 0) rows.push({ label: 'Spells', value: stats.spells.slice(0, content.sigils.spellButtons).map((sp, i) => `${SPELL_KEYS[i] ?? ''} ${name(sp.module)}, ${Math.ceil(shieldCost(stats, sp.def) / 1000)} Arcshell, ${sp.def.cooldownSeconds} s`).join('; ') });
  if (stats.auras.length > 0) rows.push({ label: 'Auras', value: stats.auras.map((a) => `${name(a.module)}, Heat +${a.def.heatPerSecond}/s`).join('; ') });
  return rows;
}

/** The kit buttons beside the context button, in the order they give way when space runs short (the last first). */
export type KitButton = 'missile' | 'strafe' | 'phase' | 'scan';
export const KIT_BUTTONS: readonly KitButton[] = ['missile', 'strafe', 'phase', 'scan'];

/**
 * Masterplan §4: "No more than 6 persistent combat touch controls." The owner then asked for a button for each piece of
 * combat tech the ship has (2026-12-09: "if I have missiles, there's a missile button ... If I have the right, strafing
 * or dodging or warping tech, that gives me a button to use it"), so the lead raised the cap to 7 (DECISIONS
 * 2026-12-09, the owner may overrule): the stick, the context (FIRE) button and BRAKE are always there, which leaves
 * four for the ship's tech. The spell buttons come first (Fold is the warp), then MISSILE, STRAFE, the phase screen and
 * SCAN; the rest are left out until the fight is over (their keys still work on a keyboard). Out of a fight nothing is
 * left out.
 */
export const COMBAT_CONTROL_LIMIT = 7;
export const ALWAYS_IN_A_FIGHT = 3;

export function kitHidden(fight: boolean, spells: number, present: Readonly<Record<KitButton, boolean>>): KitButton[] {
  if (!fight) return [];
  let room = COMBAT_CONTROL_LIMIT - ALWAYS_IN_A_FIGHT - spells;
  const hidden: KitButton[] = [];
  for (const k of KIT_BUTTONS) {
    if (!present[k]) continue;
    if (room > 0) room--;
    else hidden.push(k);
  }
  return hidden;
}
