import { SIM_HZ } from '../domain/clock.ts';
import { enemyIntent, gunsLive, isDisabled, playerGunsOn, weaponsInRange } from '../domain/combat.ts';
import type { Content, SubsystemId } from '../domain/content-types.ts';
import { SUBSYSTEMS } from '../domain/content-types.ts';
import { hostileById, hostiles } from '../domain/hostiles.ts';
import { passing } from '../domain/patrols.ts';
import type { GameState } from '../domain/state.ts';
import { shipStats } from '../domain/stats.ts';
import { subsystemDown } from '../domain/systems.ts';
import type { ActionSlot, HudIcon } from './hud-views.ts';

/**
 * Combat clarity (M6-COMBAT-03, from the 2026-12-04 playtest: "there should definitely be a warning that there's combat
 * beginning", "I'm not sure if I'm doing it", "your guns are offline … I don't even know what that was"). Read-only
 * views for the flight HUD, from the same domain rules combat uses; nothing here decides a game rule or changes state.
 * The engagement memory is presentation memory kept by the caller (src/app/main.ts), never saved.
 */

// ---------- Combat-start alert ----------

/** One hostile engaging you now: charging its guns at you or firing on you (not at a freighter, not a passing patrol). */
export interface Engager {
  readonly id: string;
  readonly name: string;
  readonly intent: 'charging' | 'firing';
  readonly creature: boolean;
  readonly boss: boolean;
}

/** Every hostile engaging the player's ship now, in the order the game keeps them (the lead first). */
export function engagersNow(content: Content, state: GameState): Engager[] {
  if (state.dockedAt !== null || state.dialogue !== null) return [];
  const out: Engager[] = [];
  for (const enemy of hostiles(state)) {
    const def = content.enemies.get(enemy.def);
    if (!def || enemy.aim !== null || enemy.mode !== 'attack' || enemy.hull <= 0 || isDisabled(enemy, state.tick) || passing(def, enemy, state)) continue;
    const intent = enemyIntent(enemy, def, state.tick);
    if (intent !== 'charging' && intent !== 'firing') continue;
    out.push({ id: enemy.id, name: def.name, intent, creature: def.creature, boss: def.boss !== null });
  }
  return out;
}

/** The alert shown once as a fight starts: who, and whether it is charging or already firing. */
export interface CombatAlert {
  readonly enemy: string;
  /** The banner's big words. */
  readonly title: string;
  /** One plain line under it ("Red Wake Skirmisher is firing on you"). */
  readonly line: string;
  readonly boss: boolean;
}

/** Presentation memory for "once per engagement": whether a fight is on, and the last tick anything engaged you. */
export interface EngagementMemory {
  readonly active: boolean;
  readonly lastTick: number;
}

export const NO_ENGAGEMENT: EngagementMemory = { active: false, lastTick: -1 };

/**
 * How long nothing may engage you before the next engagement counts as a new fight (ticks). Longer than any hostile's
 * charge, fire and reposition rhythm and a boss's regroup, so one fight never alerts twice; a fight also ends at once
 * when no hostile is left (destroyed, fled, or you docked).
 */
export const ENGAGEMENT_CALM_TICKS = 12 * SIM_HZ;

export const ALERT_TITLE = 'UNDER ATTACK';

/** The alert's line: who started it and what they are doing. Plain UI words (narrative pass 2026-12-04-combat-clarity). */
export function alertLine(first: Engager, others: number): string {
  const who = others > 0 ? `${first.name} and ${others} more` : first.name;
  const many = others > 0;
  if (first.creature) return `${who} ${many ? 'are' : 'is'} attacking`;
  if (first.intent === 'charging') return `${who} ${many ? 'are charging their' : 'is charging its'} guns`;
  return `${who} ${many ? 'are' : 'is'} firing on you`;
}

/**
 * One frame of the once-per-engagement rule. An engagement starts when a hostile first charges or fires at you and no
 * fight is on; it ends when no hostile is left, when you dock, or after ENGAGEMENT_CALM_TICKS with nothing engaging you.
 * Returns the new memory and the alert to show (only on the frame a fight starts). A tick that runs backwards (a new
 * game, a load) starts over. Pure.
 */
export function stepEngagement(memory: EngagementMemory, content: Content, state: GameState): { readonly memory: EngagementMemory; readonly alert: CombatAlert | null } {
  const m = state.tick < memory.lastTick ? NO_ENGAGEMENT : memory;
  if (state.dockedAt !== null || hostiles(state).length === 0) return { memory: m.active ? { active: false, lastTick: m.lastTick } : m, alert: null };
  const now = engagersNow(content, state);
  if (now.length === 0) {
    const calm = m.active && state.tick - m.lastTick >= ENGAGEMENT_CALM_TICKS;
    return { memory: calm ? { active: false, lastTick: m.lastTick } : m, alert: null };
  }
  const next = { active: true, lastTick: state.tick };
  if (m.active) return { memory: next, alert: null };
  // Lead with a boss, then whoever is already firing.
  const first = now.find((e) => e.boss) ?? now.find((e) => e.intent === 'firing') ?? now[0]!;
  return { memory: next, alert: { enemy: first.id, title: ALERT_TITLE, line: alertLine(first, now.length - 1), boss: first.boss } };
}

// ---------- Your guns firing ----------

/**
 * What your guns are doing at the selected hostile, for the HUD's firing state: firing (and how many bear), holding
 * because none bears (out of arc) or none reaches (out of range), knocked out or locked by heat (whether FIRE is
 * pressed or not), or ready (FIRE not pressed). Null when no hostile is selected or no gun is fitted.
 */
export interface FireView {
  readonly mode: 'firing' | 'no-arc' | 'out-of-range' | 'guns-down' | 'overheated' | 'ready';
  /** Guns firing on it now. */
  readonly bearing: number;
  readonly total: number;
}

export function fireView(content: Content, state: GameState): FireView | null {
  const enemy = state.dockedAt === null ? hostileById(state, state.target) : null;
  if (enemy === null) return null;
  const stats = shipStats(content, state);
  const total = stats.weapons.length;
  if (total === 0) return null;
  const d = Math.hypot(enemy.x - state.ship.x, enemy.y - state.ship.y);
  const bearing = playerGunsOn(content, state, stats, enemy).length;
  // Locked by heat or knocked out says so before FIRE is pressed too (M6-COMBAT-03b): the button must not glow then.
  if (state.systems.overheatedTick !== null) return { mode: 'overheated', bearing: 0, total };
  if (!gunsLive(state)) return { mode: 'guns-down', bearing: 0, total };
  if (!state.combat.firing) return { mode: 'ready', bearing: 0, total };
  if (weaponsInRange(stats, d).length === 0) return { mode: 'out-of-range', bearing: 0, total };
  if (bearing === 0) return { mode: 'no-arc', bearing: 0, total };
  return { mode: 'firing', bearing, total };
}

/**
 * How the big button looks when it offers or runs your guns (M6-COMBAT-03b; owner, 2026-12-04: "Clicking on the
 * target and then a big red glowing Fire Button"). `glow`: FIRE offered at a hostile (big, solid red, a slow stepped
 * pulse). `lit`: your guns are firing (big, brighter, steady, with the dashed ring). `blocked`: FIRE cannot do its job
 * now (no gun fitted, out of arc, out of range, knocked out, locked by heat): big, dimmed and dashed, never glowing.
 * `plain`: FIRE at something that is not a hostile contact (a calm creature, a patrol checking papers, where firing
 * starts a fight or costs standing): the plain red-outlined button. Null when the big button is not FIRE.
 */
export type FireLook = 'glow' | 'lit' | 'blocked' | 'plain';

export function fireLook(primary: ActionSlot | null, hostile: boolean, fire: FireView | null): FireLook | null {
  if (primary === null || (primary.action.kind !== 'attack' && primary.action.kind !== 'cease')) return null;
  if (!primary.action.enabled) return 'blocked';
  if (fire !== null && fire.mode !== 'ready' && fire.mode !== 'firing') return 'blocked';
  if (primary.action.kind === 'cease') return 'lit';
  return hostile ? 'glow' : 'plain';
}

// ---------- Knocked-out systems ----------

/** A system of yours knocked out by sustained hull damage (M4-13), as the HUD shows it. */
export interface OutageView {
  readonly system: SubsystemId;
  readonly icon: HudIcon;
  /** The few words with the countdown ("GUNS OFFLINE 4s"). */
  readonly label: string;
  /** Whole seconds until it restarts. */
  readonly seconds: number;
  /** The share of the outage still to run (1 when it starts, 0 as it restarts), for the countdown bar. */
  readonly left: number;
  /** One plain line saying why and what it means. */
  readonly reason: string;
}

export const OUTAGE_WORDS: Readonly<Record<SubsystemId, string>> = { engines: 'ENGINES HIT', weapons: 'GUNS OFFLINE', shields: 'ARCSHELL GENERATOR DOWN' };
export const OUTAGE_ICON: Readonly<Record<SubsystemId, HudIcon>> = { engines: 'speed', weapons: 'attack', shields: 'ward' };
/** Why it happened and what it means (plain UI words; narrative pass 2026-12-04-combat-clarity). */
export const OUTAGE_REASON: Readonly<Record<SubsystemId, string>> = {
  weapons: 'Heavy hull damage jammed your guns. They restart by themselves.',
  engines: 'Heavy hull damage tripped your engines. Half speed until they restart.',
  shields: 'Heavy hull damage tripped the arcshell generator. No recharge until it restarts.',
};

/** Every system of yours knocked out now, in the content order, with its countdown and reason. */
export function outageViews(content: Content, state: GameState): OutageView[] {
  const total = Math.max(1, content.combat.subsystems.playerSeconds * SIM_HZ);
  return SUBSYSTEMS.filter((s) => subsystemDown(state.systems.subsystems, s, state.tick)).map((s) => {
    const ticks = state.systems.subsystems[s] - state.tick;
    const seconds = Math.ceil(ticks / SIM_HZ);
    return { system: s, icon: OUTAGE_ICON[s], label: `${OUTAGE_WORDS[s]} ${seconds}s`, seconds, left: Math.max(0, Math.min(1, ticks / total)), reason: OUTAGE_REASON[s] };
  });
}
