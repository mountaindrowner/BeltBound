import { pilotGuns, WEAPON_GROUPS, type AimInput, type WeaponGroup } from '../domain/aim.ts';
import { gunsLive } from '../domain/combat.ts';
import { gunFireMode } from '../domain/fire-modes.ts';
import type { Content } from '../domain/content-types.ts';
import type { GameState } from '../domain/state.ts';
import { shipStats } from '../domain/stats.ts';
import { MANUAL_AIM_WORD } from './hud-views.ts';
import { STYLE_WORDS } from './combat-styles.ts';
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
  // M7-COMBAT-HANDSON (candidate pass narrative/passes/2026-12-09-hands-on-words.md): the default, on every device.
  aimPerGun: 'Hands-on',
  aimAllNote: 'Select a target and press FIRE. Your guns aim themselves.',
  aimPerGunNote: 'Hold a gun button to fire at the mouse. Turrets join in once you fire.',
  aimPerGunNoteTouch: 'Hold FIRE to shoot your target. Turrets join in once you fire.',
  label: 'Fires',
  auto: 'Auto',
  manual: 'Manual',
  autoLine: 'Joins in on your target once you fire.',
  manualLine: 'Fires while you hold FIRE, or its button on PC.',
  when: 'Counts with Aim set to Hands-on.',
  autoReason: 'Click to fire. Turrets join in once you do.',
  holdReason: 'Hold to fire',
  holdReasonTurrets: 'Hold to fire. Turrets join in once you do.',
} as const;

/** How many fitted guns fire on their own under Aim per gun (src/domain/fire-modes.ts). */
export function autoGunCount(content: Content, state: GameState): number {
  return shipStats(content, state).weapons.filter((w) => gunFireMode(state.fireModes, w) === 'auto').length;
}

/**
 * A target view as hands-on FIRE shows it on a touch screen (M7-COMBAT-HANDSON): FIRE and CEASE FIRE become one FIRE
 * that is held, never toggled (the app sends the held groups while the finger is down). `holding`: the finger is down,
 * so it reads as firing. `autoGuns`: guns set to Auto (`autoGunCount`); with any, the reason says the turrets follow.
 */
export function withHandsOnFire(view: TargetView | null, autoGuns = 0, holding = false, styleReason: string | null = null): TargetView | null {
  if (view === null || (view.action.kind !== 'attack' && view.action.kind !== 'cease') || !view.action.enabled) return view;
  // A combat style's own words on FIRE (M7-COMBAT-STYLES: the aim stick, the charge), else Hold to fire's.
  const reason = styleReason ?? (autoGuns > 0 ? FIRE_MODE_WORDS.holdReasonTurrets : FIRE_MODE_WORDS.holdReason);
  return { ...view, action: holding ? { kind: 'cease', label: 'FIRE', enabled: true, reason } : { kind: 'attack', label: 'FIRE', enabled: true, reason } };
}

/**
 * A target view as manual aim shows it: FIRE and CEASE FIRE become a note (the bindings fire); everything else as is.
 * `autoGuns`: guns set to Auto (`autoGunCount`); with any, the note says they fire on their own.
 */
export function withManualAim(view: TargetView | null, autoGuns = 0): TargetView | null {
  if (view === null || (view.action.kind !== 'attack' && view.action.kind !== 'cease') || !view.action.enabled) return view;
  return { ...view, action: { kind: 'attack', label: MANUAL_AIM_WORD, enabled: false, reason: autoGuns > 0 ? FIRE_MODE_WORDS.autoReason : MANUAL_FIRE_REASON } };
}

/**
 * Who is firing, for the FIRE button under Hands-on (M7-COMBAT-HANDSON): your main guns (the Manual ones) while you hold
 * them, and the turrets (the Auto ones) once they have joined in. Read from the same `pilotGuns` as the combat step.
 */
export interface GunneryView {
  /** Manual guns firing now, of those fitted (missile racks have their own button and are not counted). */
  readonly main: number;
  readonly mainTotal: number;
  /** The turrets: none fitted, waiting for your shot, or firing with you. */
  readonly turrets: 'none' | 'waiting' | 'firing';
}

export function gunneryView(content: Content, state: GameState, aim: AimInput): GunneryView {
  const all = pilotGuns(content, state, shipStats(content, state), aim, gunsLive(state)).filter((g) => g.weapon.def.missile === null);
  const main = all.filter((g) => g.mode === 'manual');
  const autos = all.filter((g) => g.mode === 'auto');
  return { main: main.filter((g) => g.firing).length, mainTotal: main.length, turrets: autos.length === 0 ? 'none' : autos.some((g) => g.firing) ? 'firing' : 'waiting' };
}

/**
 * F. Let go to shoot (M7-COMBAT-STYLES): FIRE on a touch screen is a small switch. While the guns may fire it reads
 * HOLD (lit, as firing does), and a tap holds them; while they hold it reads FIRE, and a tap lets them fire again.
 */
export function withLetGoFire(view: TargetView | null, holding: boolean): TargetView | null {
  if (view === null || (view.action.kind !== 'attack' && view.action.kind !== 'cease') || !view.action.enabled) return view;
  return { ...view, action: holding ? { kind: 'attack', label: STYLE_WORDS.heldLabel, enabled: true, reason: STYLE_WORDS.heldReason } : { kind: 'cease', label: STYLE_WORDS.holdLabel, enabled: true, reason: STYLE_WORDS.holdReason } };
}
