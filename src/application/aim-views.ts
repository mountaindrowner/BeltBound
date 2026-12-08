import { pilotGuns, WEAPON_GROUPS, type AimInput, type WeaponGroup } from '../domain/aim.ts';
import { gunsLive } from '../domain/combat.ts';
import { gunFireMode } from '../domain/fire-modes.ts';
import type { Content } from '../domain/content-types.ts';
import type { GameState } from '../domain/state.ts';
import { shipStats } from '../domain/stats.ts';
import { MANUAL_AIM_WORD } from './hud-views.ts';
import type { TargetView } from './selectors.ts';

/**
 * What the reticle shows under manual aim (M7-COMBAT-ACTIVE): one mark per weapon group the ship has, lit when a gun
 * of the group can bear on the reticle, grey when none can, bright while it fires. Read from the domain's own
 * `manualGuns`, so the reticle and the combat step cannot disagree.
 */
export interface ReticleMark {
  readonly group: WeaponGroup;
  /** Guns of this group fitted. */
  readonly guns: number;
  /** How many of them can bear on the reticle now. */
  readonly bearing: number;
  readonly held: boolean;
  /** At least one is firing this tick. */
  readonly firing: boolean;
}

/**
 * The Auto guns' mark beside the reticle (M7-COMBAT-FIREMODES): how many guns are set to fire on their own, and how
 * many of them are firing at the target now. Null when every gun is on Manual.
 */
export interface AutoMark {
  readonly guns: number;
  readonly firing: number;
}

export interface ReticleView {
  readonly x: number;
  readonly y: number;
  /** The hostile the reticle is on (or on the line to), in reach of at least one held gun's range, else null. */
  readonly on: string | null;
  /** One arm per weapon group of the Manual guns only: the Auto guns do not answer the buttons. */
  readonly marks: readonly ReticleMark[];
  readonly auto: AutoMark | null;
}

export function reticleView(content: Content, state: GameState, aim: AimInput): ReticleView {
  const all = pilotGuns(content, state, shipStats(content, state), aim, gunsLive(state));
  const guns = all.filter((g) => g.mode === 'manual');
  const autos = all.filter((g) => g.mode === 'auto');
  const marks = WEAPON_GROUPS.flatMap((group): ReticleMark[] => {
    const mine = guns.filter((g) => g.group === group);
    if (mine.length === 0) return [];
    return [{ group, guns: mine.length, bearing: mine.filter((g) => g.bears).length, held: aim.held.includes(group), firing: mine.some((g) => g.firing) }];
  });
  const on = guns.find((g) => g.target !== null)?.target?.id ?? null;
  return { x: aim.x, y: aim.y, on, marks, auto: autos.length === 0 ? null : { guns: autos.length, firing: autos.filter((g) => g.firing).length } };
}

/** The target card's FIRE button under manual aim: the mouse fires, so the button only says how. */
export const MANUAL_FIRE_REASON = 'Point at it and click to fire';

/**
 * The words of fire modes (M7-COMBAT-FIREMODES; candidate pass narrative/passes/2026-12-08-fire-mode-words.md): the
 * Aim setting's two values, the per-gun toggle in the Workshop and the combat tester, and the target card's note when
 * some guns fire on their own.
 */
export const FIRE_MODE_WORDS = {
  aimAll: 'All automatic',
  aimPerGun: 'Per gun',
  aimAllNote: 'Select a target and press FIRE. Your guns aim themselves.',
  aimPerGunNote: 'Manual guns fire at the mouse on their button. Auto guns fire on their own.',
  label: 'Fires',
  auto: 'Auto',
  manual: 'Manual',
  autoLine: 'Fires on its own at your target.',
  manualLine: 'Fires at the mouse while you hold its button.',
  when: 'Counts on PC with Aim set to Per gun.',
  autoReason: 'Auto guns fire on their own. Click to fire the rest.',
} as const;

/** How many fitted guns fire on their own under Aim per gun (src/domain/fire-modes.ts). */
export function autoGunCount(content: Content, state: GameState): number {
  return shipStats(content, state).weapons.filter((w) => gunFireMode(state.fireModes, w) === 'auto').length;
}

/**
 * A target view as manual aim shows it: FIRE and CEASE FIRE become a note (the bindings fire); everything else as is.
 * `autoGuns`: guns set to Auto (`autoGunCount`); with any, the note says they fire on their own.
 */
export function withManualAim(view: TargetView | null, autoGuns = 0): TargetView | null {
  if (view === null || (view.action.kind !== 'attack' && view.action.kind !== 'cease') || !view.action.enabled) return view;
  return { ...view, action: { kind: 'attack', label: MANUAL_AIM_WORD, enabled: false, reason: autoGuns > 0 ? FIRE_MODE_WORDS.autoReason : MANUAL_FIRE_REASON } };
}
