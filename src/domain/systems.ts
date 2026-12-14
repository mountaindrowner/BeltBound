import { chordTouch, nodeBleedPerTick } from './chord.ts';
import { SIM_HZ } from './clock.ts';
import type { CombatRulesDef, Content, DamageType, EnemyDef, SubsystemId } from './content-types.ts';
import { defencesFor, type Defences } from './damage.ts';
import type { GameEvent, GameState, ShipSystemsState, SubsystemsState } from './state.ts';
import type { ShipStats } from './stats.ts';

/**
 * Ship systems in a fight (M4-13; masterplan §8 equipment, §9 combat rules): the shared heat budget, subsystem
 * damage, adaptive plating and the phase screen. Pure helpers used by the combat step, the commands, the HUD and
 * the Workshop, so every view reads the same rule.
 *
 * Heat (0-100, milli-points in state): every gun adds its heat per second while it fires at a target in range, a
 * mining tool while it cuts. Cooling is the hull class's, plus thermal sinks: slower while anything runs, faster
 * idle. At the soft mark guns and tools give the soft output (80%); at the top they lock out for the lock time and
 * until heat falls below the resume mark (masterplan: 80 -> 80%, 100 -> 3 s lockout, resume below 70). Docking
 * cools the ship at once.
 *
 * Subsystems: every `everyHullPermille` of maximum hull lost knocks the next subsystem in the content order out for
 * a few seconds (engines slow to a crawl, guns hold fire, the shield generator stops recharging), one at a time
 * (damage taken while one is out does not count toward the next). Never permanent:
 * outages time out, a boss phase change (its regroup) restores them, and docking repairs the player's.
 */

export function isOverheated(state: Pick<GameState, 'systems'>): boolean {
  return state.systems.overheatedTick !== null;
}

/** What share of their output guns and tools give right now, permille: 0 while locked out, the soft output from the soft mark. */
export function heatOutputPermille(rules: CombatRulesDef, systems: ShipSystemsState): number {
  if (systems.overheatedTick !== null) return 0;
  return systems.heat >= rules.heat.softAt * 1000 ? rules.heat.softOutputPermille : 1000;
}

export const subsystemDown = (subsystems: SubsystemsState, which: SubsystemId, tick: number): boolean => tick < subsystems[which];

/** Heat in milli-points that a source of `perSecond` heat adds in one tick. */
export const heatPerTick = (perSecond: number): number => Math.floor((perSecond * 1000) / SIM_HZ);

/** Add heat this tick (guns that fired, a tool that cut, a phase screen): marks the systems as in use. */
export function addHeat(systems: ShipSystemsState, milli: number, tick: number): ShipSystemsState {
  if (milli <= 0) return systems;
  return { ...systems, heat: Math.min(100_000, systems.heat + milli), heatedTick: tick };
}

/**
 * The end-of-tick heat step for the player's ship: mining heat, then cooling (in use or idle), then the lockout
 * edges. Docked: cool and repaired at once (subsystems, adaptive hardening and missiles cleared too).
 */
export function stepHeat(content: Content, state: GameState, stats: ShipStats, events: GameEvent[]): GameState {
  const rules = content.combat;
  let sys = state.systems;
  if (state.dockedAt !== null) {
    const g = sys.sigils;
    const sigilsQuiet = g.casts.length === 0 && g.holdUntilTick === 0 && g.foldUntilTick === 0 && g.wardUntilTick === 0;
    // Sigils (M7-SIGILS-01): nothing left in flight, no window running; cooldowns keep counting.
    const sigils = sigilsQuiet ? g : { ...g, casts: [], holdUntilTick: 0, foldUntilTick: 0, wardUntilTick: 0 };
    const docked: ShipSystemsState = { ...sys, heat: 0, overheatedTick: null, subsystems: { engines: 0, weapons: 0, shields: 0 }, hullLoss: 0, adaptive: { type: null, permille: 0 }, missiles: [], shots: [], spores: { untilTick: 0, sensorsUntilTick: 0, milliPerTick: 0 }, sigils };
    if (sys.overheatedTick !== null) events.push({ type: 'HeatRecovered' });
    // Spores are washed off in the dock (M4-17b).
    const spored = sys.spores.untilTick !== 0 || sys.spores.sensorsUntilTick !== 0;
    if (spored) events.push({ type: 'SporesCleared', reason: 'docked' });
    const same = !spored && sigilsQuiet && sys.heat === 0 && sys.overheatedTick === null && sys.hullLoss === 0 && sys.missiles.length === 0 && sys.shots.length === 0 && sys.adaptive.type === null && sys.subsystems.engines === 0 && sys.subsystems.weapons === 0 && sys.subsystems.shields === 0;
    return same ? state : { ...state, systems: docked };
  }
  if (state.mining.active && sys.overheatedTick === null) sys = addHeat(sys, heatPerTick(stats.heat.mining), state.tick);
  // Socketed auras warm the ship all the time (M7-SIGILS-01); that does not count as the guns or tools being in use.
  if (stats.heat.auras > 0) sys = { ...sys, heat: Math.min(rules.heat.max * 1000, sys.heat + heatPerTick(stats.heat.auras)) };
  const inUse = sys.heatedTick === state.tick;
  // In a Quor chord node (src/domain/chord.ts) Heat bleeds off on top of the ship's own cooling.
  const cool = heatPerTick(inUse ? stats.heat.coolingActive : stats.heat.coolingIdle) + (chordTouch(content, state) === 'node' ? nodeBleedPerTick() : 0);
  sys = { ...sys, heat: Math.max(0, sys.heat - cool) };
  if (sys.overheatedTick === null && sys.heat >= rules.heat.max * 1000 - cool) {
    // At the top (cooling this tick cannot pull it back below): lock out.
    sys = { ...sys, heat: rules.heat.max * 1000, overheatedTick: state.tick };
    events.push({ type: 'Overheated' });
  } else if (sys.overheatedTick !== null && state.tick - sys.overheatedTick >= rules.heat.lockSeconds * SIM_HZ && sys.heat < rules.heat.resumeBelow * 1000) {
    sys = { ...sys, overheatedTick: null };
    events.push({ type: 'HeatRecovered' });
  }
  return sys === state.systems ? state : { ...state, systems: sys };
}

/** Seconds of lockout still to run (0 when not locked): the lock time, or until heat is under the resume mark. */
export function lockoutSeconds(rules: CombatRulesDef, stats: ShipStats, systems: ShipSystemsState, tick: number): number {
  if (systems.overheatedTick === null) return 0;
  const byTime = Math.max(0, rules.heat.lockSeconds * SIM_HZ - (tick - systems.overheatedTick)) / SIM_HZ;
  const byHeat = Math.max(0, systems.heat - rules.heat.resumeBelow * 1000 + 1) / (stats.heat.coolingIdle * 1000);
  return Math.ceil(Math.max(byTime, byHeat));
}

/**
 * Hull damage counts toward the next subsystem outage. Returns the updated record and, when a threshold was
 * crossed, which subsystem went down until when. Works for the player's systems and a hostile's fields alike.
 */
export function takeHullLoss<T extends { readonly subsystems: SubsystemsState; readonly hullLoss: number; readonly nextSubsystem: number }>(rules: CombatRulesDef, record: T, hullMilli: number, hullMaxPoints: number, tick: number, seconds: number): { record: T; down: SubsystemId | null; untilTick: number } {
  if (hullMilli <= 0) return { record, down: null, untilTick: 0 };
  const every = Math.max(1000, Math.floor((hullMaxPoints * 1000 * rules.subsystems.everyHullPermille) / 1000));
  // One outage at a time: while a subsystem is out, hull damage does not count toward the next.
  if (Object.values(record.subsystems).some((until) => tick < until)) return { record, down: null, untilTick: 0 };
  const loss = record.hullLoss + hullMilli;
  if (loss < every) return { record: { ...record, hullLoss: loss }, down: null, untilTick: 0 };
  const order = rules.subsystems.order;
  const which = order[record.nextSubsystem % order.length]!;
  const untilTick = tick + seconds * SIM_HZ;
  return { record: { ...record, hullLoss: 0, nextSubsystem: (record.nextSubsystem + 1) % order.length, subsystems: { ...record.subsystems, [which]: untilTick } }, down: which, untilTick };
}

/** Adaptive plating hardens toward the type it is taking; a new type starts it again from nothing. */
export function adapt(stats: ShipStats, systems: ShipSystemsState, type: DamageType): ShipSystemsState {
  if (stats.adaptive === null) return systems;
  const step = Math.max(1, Math.floor(stats.adaptive.perSecondPermille / SIM_HZ));
  const permille = systems.adaptive.type === type ? Math.min(stats.adaptive.maxPermille, systems.adaptive.permille + step) : step;
  return { ...systems, adaptive: { type, permille } };
}

/** The player's defences this tick: the fit's armour and resistances plus adaptive plating's hardening, capped. */
export function playerDefences(content: Content, stats: ShipStats, systems: ShipSystemsState): Defences {
  const d = stats.defences;
  const t = systems.adaptive.type;
  if (stats.adaptive === null || t === null || systems.adaptive.permille === 0) return d;
  return defencesFor(content.combat.caps, d.armourPermille, d.shieldResist, { ...d.hullResist, [t]: d.hullResist[t] + systems.adaptive.permille });
}

/** A hostile's defences from its definition, capped. */
export function enemyDefences(content: Content, def: EnemyDef): Defences {
  return defencesFor(content.combat.caps, def.defence.armourPermille, def.defence.shieldResist, def.defence.hullResist);
}

export const phaseActive = (state: Pick<GameState, 'systems' | 'tick'>): boolean => state.tick < state.systems.phase.untilTick;

/** Fire at the ship misses now: the phase screen is running, or it has just folded (a Fold sigil, M7-SIGILS-01). */
export const evading = (state: Pick<GameState, 'systems' | 'tick'>): boolean => phaseActive(state) || state.tick < state.systems.sigils.foldUntilTick;

/** Why the phase screen cannot be used now, or null. The ActivatePhase command and the HUD button share it. */
export function phaseBlocker(stats: ShipStats, state: GameState): string | null {
  if (stats.phase === null) return 'No phase screen fitted';
  if (state.dockedAt !== null) return 'Undock first';
  if (phaseActive(state)) return 'Phase screen running';
  if (state.tick < state.systems.phase.readyTick) return `Recharging ${Math.ceil((state.systems.phase.readyTick - state.tick) / SIM_HZ)}s`;
  if (isOverheated(state)) return 'Locked: wait for the crystal to cool';
  return null;
}

/**
 * Why STRAFE cannot fire now, or null (M6-COMBAT-04). The Strafe command and the HUD button share it. Only hulls with
 * side thrusters have it (content/hulls.json `strafe`); it needs working engines and open space, and waits its cooldown.
 */
export function strafeBlocker(content: Content, state: GameState): string | null {
  if ((content.hulls.get(state.hullId)?.strafe ?? null) === null) return 'No side thrusters on this hull';
  if (state.dockedAt !== null) return 'Undock first';
  if (state.edgeRecall !== null) return 'The autopilot has the helm';
  if (subsystemDown(state.systems.subsystems, 'engines', state.tick)) return 'Engines knocked out';
  if (state.tick < state.systems.strafe.readyTick) return `Recharging ${Math.ceil((state.systems.strafe.readyTick - state.tick) / SIM_HZ)}s`;
  return null;
}
