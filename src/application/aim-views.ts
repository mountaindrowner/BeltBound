import { manualGuns, WEAPON_GROUPS, type AimInput, type WeaponGroup } from '../domain/aim.ts';
import { gunsLive } from '../domain/combat.ts';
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

export interface ReticleView {
  readonly x: number;
  readonly y: number;
  /** The hostile the reticle is on (or on the line to), in reach of at least one held gun's range, else null. */
  readonly on: string | null;
  readonly marks: readonly ReticleMark[];
}

export function reticleView(content: Content, state: GameState, aim: AimInput): ReticleView {
  const guns = manualGuns(content, state, shipStats(content, state), aim, gunsLive(state));
  const marks = WEAPON_GROUPS.flatMap((group): ReticleMark[] => {
    const mine = guns.filter((g) => g.group === group);
    if (mine.length === 0) return [];
    return [{ group, guns: mine.length, bearing: mine.filter((g) => g.bears).length, held: aim.held.includes(group), firing: mine.some((g) => g.firing) }];
  });
  const on = guns.find((g) => g.target !== null)?.target?.id ?? null;
  return { x: aim.x, y: aim.y, on, marks };
}

/** The target card's FIRE button under manual aim: the mouse fires, so the button only says how. */
export const MANUAL_FIRE_REASON = 'Point at it and click to fire';

/** A target view as manual aim shows it: FIRE and CEASE FIRE become a note (the bindings fire); everything else as is. */
export function withManualAim(view: TargetView | null): TargetView | null {
  if (view === null || (view.action.kind !== 'attack' && view.action.kind !== 'cease') || !view.action.enabled) return view;
  return { ...view, action: { kind: 'attack', label: MANUAL_AIM_WORD, enabled: false, reason: MANUAL_FIRE_REASON } };
}
