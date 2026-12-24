import { firstColony } from './colony.ts';
import type { Content, ElectiveDef, ElectiveTierDef, EnemyDef, MissionStageDef, ObjectiveDef, WeaponDef } from './content-types.ts';
import { electiveRewardPermille } from './endings.ts';
import { outcomeFlag, withdrawEncounter } from './encounters.ts';
import { wingEffect } from './expeditions.ts';
import { withdrawGroup } from './hostiles.ts';
import { CHARTER_FLAG } from './mastery.ts';
import { applyEffects, completeStage, countStage, freshProgress, judgeStage, nextObjectiveOf, pacifistReset } from './missions.ts';
import { beaconFlag, limbFlag, noduleFlag } from './parts.ts';
import { scenarioFlag, stopConvoy, stopDefence, stopRun } from './scenarios.ts';
import { MAX_CREDITS, type ElectiveCondition, type ElectiveRecord, type ElectiveRun, type EnemyState, type GameEvent, type GameState, type MissionProgress } from './state.ts';
import { openedFlag, sentryOf } from './vaults.ts';

/**
 * Elective events (M8-ENDGAME E1b; docs/design/endgame-side-quests-2026-12.md §4.3, §8.1, §9). An elective is a
 * replayable challenge picked at a board (the Station > Charter tab): a tier from 1 to 5, an option where it has one,
 * and any challenge conditions. One runs at a time (`GameState.electives.active`). Its stages are judged by the
 * mission machinery (`countStage`, `judgeStage`, `completeStage` in src/domain/missions.ts) against the run's own
 * progress, so a run can repeat without touching story flags; its objectives, routes and stages say the mission events
 * (`ObjectiveCompleted`, `MissionRouteTaken`, `MissionStageCompleted`, `StageReset`) with the elective's id in `mission`.
 *
 * - **Start** (`StartElective`, docked at one of its boards or at Dock Nine): its leftovers stand down and its own
 *   latched flags clear (`<elective id>.*`, its pieces' outcome and boss-part flags, its convoys' best arrivals, its
 *   vaults' opened flags and its landmarks' salvaged, rescued and scanned flags; the loader refuses a piece the story
 *   uses), then its start effects and the option's stage-0 effects apply. The option's effects for a later stage apply
 *   when that stage begins.
 * - **Tier scaling** touches only hostiles of the run: its encounters (and their escorts), its convoys' ambushes, its
 *   defences' waves and its runs' interceptors, and, for its `raid` effects, an ordinary raider in one of its sectors
 *   while the run is on. They take damage at 1000/hull permille and deal it at the damage permille; each armed encounter
 *   brings the tier's extra escorts and each wave the tier's extra enemies. Haul targets (sell, buy, mine, produce,
 *   carry, trade and delivery objectives) are multiplied by the haul permille, rounded up. Goods bought while the run
 *   is on never count toward a haul (`haulCounts`): a sell objective's count leaves out as many of its goods as the run
 *   has bought (by hold, fleet or trade dock) and not yet sold back.
 * - **Conditions:** max-threat is tier 5 (no bonus); fixed-loadout refuses fitting, buying modules and switching ship
 *   (`fit-locked`); escort-only refuses the player's guns (`guns-locked`, and `gunsLive` is false) while its wing joins
 *   in its sectors; pacifist breaks when any hostile is destroyed, captured or surrenders in its sectors or one of its
 *   encounters ends by a fight; low-cost breaks when credits spent by the player's commands during the run pass
 *   `lowCostPerTier` × tier. A broken condition only drops its bonus (`ElectiveConditionBroken`, once).
 * - **End:** the last stage done pays (`electivePay`: the tier's credits × pay permille × (1000 + kept bonuses), × the
 *   first-clear bonus the first time that tier is won, × the ending's share; goods × the ending's share) and the record
 *   counts the win; `AbandonElective` or a tow (`ShipDisabled`) ends it with nothing lost and nothing paid. Every end
 *   stands its pieces down and sends the wing home.
 *
 * With no run under way nothing here changes anything.
 */

export const ELECTIVE_CONDITIONS: readonly ElectiveCondition[] = ['max-threat', 'fixed-loadout', 'escort-only', 'pacifist', 'low-cost'];
/** Dock Nine's Charter tab lists every elective (plan §4.1). */
export const CHARTER_HOME = 'station.anchor.dock-nine';
/** The resources the ending's relic stream scales (a sealed Heart: research); every other good is the goods stream. */
export const RELIC_GOODS: readonly string[] = ['resource.relic-core'];
export type ElectiveRefusal = 'elective-busy' | 'elective-locked' | 'elective-tier' | 'elective-option' | 'elective-condition' | 'elective-none';
export interface ElectiveBlocker {
  readonly code: ElectiveRefusal;
  readonly text: string;
}

const isCondition = (c: unknown): c is ElectiveCondition => typeof c === 'string' && (ELECTIVE_CONDITIONS as readonly string[]).includes(c);

/** The run under way and its definition (null: none, or one this build does not know). */
export function activeElective(content: Content, state: GameState): { readonly run: ElectiveRun; readonly def: ElectiveDef } | null {
  const run = state.electives.active;
  if (run === null) return null;
  const def = content.electives.get(run.id);
  if (def === undefined || run.progress.stage >= def.stages.length || run.tier < 1 || run.tier > content.electiveRules.tiers.length) return null;
  return { run, def };
}

const tierOf = (content: Content, tier: number): ElectiveTierDef => content.electiveRules.tiers[tier - 1]!;

/** The conditions an elective offers (§4.3): escort-only needs a wing, pacifist the `pacifist-ok` tag. */
export function conditionsOffered(def: ElectiveDef): ElectiveCondition[] {
  return ELECTIVE_CONDITIONS.filter((c) => (c === 'escort-only' ? def.wing !== null : c === 'pacifist' ? def.tags.includes('pacifist-ok') : true));
}

/** The electives a station's Charter tab lists: those whose flags are set (an ending's own among them), listed here or at Dock Nine. */
export function boardElectives(content: Content, state: GameState, station: string): ElectiveDef[] {
  return [...content.electives.values()].filter((e) => (station === CHARTER_HOME || e.boards.includes(station)) && e.requires.flags.every((f) => state.flags[f] === true));
}

/** Why this run cannot start now, or null. Shared by `StartElective` and the board's preview. */
export function electiveBlocker(content: Content, state: GameState, id: string, tier: unknown, option: unknown, conditions: unknown): ElectiveBlocker | null {
  const def = content.electives.get(id);
  if (def === undefined) return { code: 'elective-locked', text: 'No such elective' };
  if (state.electives.active !== null) return { code: 'elective-busy', text: 'Another elective is under way: finish or abandon it first' };
  if (state.dockedAt === null || (state.dockedAt !== CHARTER_HOME && !def.boards.includes(state.dockedAt))) return { code: 'elective-locked', text: 'Pick it at its station board or at Dock Nine' };
  if (!state.flags[CHARTER_FLAG] || !def.requires.flags.every((f) => state.flags[f] === true)) return { code: 'elective-locked', text: 'Not open to you yet' };
  if (state.colonies.length < def.requires.claims) return { code: 'elective-locked', text: `Needs ${def.requires.claims} claims (${state.colonies.length} staked)` };
  if (typeof tier !== 'number' || !Number.isInteger(tier) || tier < 1 || tier > content.electiveRules.tiers.length) return { code: 'elective-tier', text: 'Pick a tier from 1 to 5' };
  if (def.options.length === 0) {
    if (option !== null) return { code: 'elective-option', text: 'This elective has no options' };
  } else {
    const o = def.options.find((x) => x.id === option);
    if (o === undefined) return { code: 'elective-option', text: 'Pick one of its options' };
    if (o.requires.site !== null && !state.colonies.some((c) => c.site === o.requires.site)) return { code: 'elective-option', text: `${o.label} needs that claim staked` };
  }
  if (!Array.isArray(conditions) || conditions.length > ELECTIVE_CONDITIONS.length) return { code: 'elective-condition', text: 'Pick conditions from the list' };
  const offered = conditionsOffered(def);
  for (const c of conditions) if (!isCondition(c) || !offered.includes(c)) return { code: 'elective-condition', text: 'That condition is not offered here' };
  if (new Set(conditions).size !== conditions.length) return { code: 'elective-condition', text: 'A condition is picked twice' };
  if (conditions.includes('max-threat') && tier !== content.electiveRules.tiers.length) return { code: 'elective-condition', text: 'Maximum threat is tier 5' };
  return null;
}

/** What a win pays: credits after the bonuses and the ending's share, and goods after the ending's share. */
export interface ElectivePay {
  readonly credits: number;
  readonly goods: Readonly<Record<string, number>>;
  readonly firstClear: boolean;
  /** The kept conditions' bonus, permille of the base credits. */
  readonly bonusPermille: number;
}

/**
 * The pay for a win at `tier` with `kept` conditions (§4.3): the tier's credits × the elective's pay permille, ×
 * (1000 + the kept conditions' bonuses), × the first-clear bonus when that tier was never won, × the ending's credit
 * share, each step rounded down; goods × the ending's goods or relic share, rounded half up. Shared by the quote and
 * the completion, so the preview is the pay.
 */
export function electivePay(content: Content, state: GameState, def: ElectiveDef, tier: number, kept: readonly ElectiveCondition[]): ElectivePay {
  const rules = content.electiveRules;
  const row = tierOf(content, tier);
  const bonusPermille = kept.reduce((n, c) => n + rules.conditions[c], 0);
  const firstClear = !(state.electives.record[def.id]?.firstClears ?? []).includes(tier);
  let credits = Math.floor((row.credits * def.payPermille) / 1000);
  credits = Math.floor((credits * (1000 + bonusPermille)) / 1000);
  if (firstClear) credits = Math.floor((credits * rules.firstClearPermille) / 1000);
  credits = Math.floor((credits * electiveRewardPermille(state, 'credits')) / 1000);
  const goods: Record<string, number> = {};
  for (const [r, units] of Object.entries(row.goods)) {
    const share = electiveRewardPermille(state, RELIC_GOODS.includes(r) ? 'relic' : 'goods');
    goods[r] = Math.floor((units * share + 500) / 1000);
  }
  return { credits, goods, firstClear, bonusPermille };
}

/** The board's preview of a run (the same rules the command and the completion use). */
export interface ElectiveQuote extends ElectivePay {
  readonly elective: string;
  readonly tier: number;
  readonly tierRow: ElectiveTierDef;
  readonly recommended: ElectiveDef['recommended'][number];
  readonly minutes: readonly [number, number];
  readonly offered: readonly ElectiveCondition[];
  /** Null: it can start now. */
  readonly blocker: ElectiveBlocker | null;
}

/**
 * The quote for a run of `id` at `tier` with these choices, every chosen condition kept (null: no such elective, or a
 * tier outside 1 to 5). `credits` is exactly what a win with no condition broken pays now.
 */
export function electiveQuote(content: Content, state: GameState, id: string, tier: number, option: string | null, conditions: readonly ElectiveCondition[]): ElectiveQuote | null {
  const def = content.electives.get(id);
  if (def === undefined || !Number.isInteger(tier) || tier < 1 || tier > content.electiveRules.tiers.length) return null;
  const pay = electivePay(content, state, def, tier, conditions.filter(isCondition));
  return { ...pay, elective: id, tier, tierRow: tierOf(content, tier), recommended: def.recommended[tier - 1]!, minutes: def.minutes, offered: conditionsOffered(def), blocker: electiveBlocker(content, state, id, tier, option, conditions) };
}

// ---------- Haul scaling ----------

/** An objective's target times the haul permille, rounded up (counted goods, a trade's profit, deliveries). */
function scaledObjective(o: ObjectiveDef, haul: number): ObjectiveDef {
  const up = (n: number): number => Math.ceil((n * haul) / 1000);
  switch (o.kind) {
    case 'sell':
    case 'buy':
    case 'mine':
    case 'produce':
    case 'carry':
      return { ...o, units: up(o.units) };
    case 'trade':
      return { ...o, profit: up(o.profit) };
    case 'delivery':
      return { ...o, count: up(o.count) };
    default:
      return o;
  }
}

/** A stage of the run as its tier sets it: haul targets multiplied (the same stage the HUD shows and the step judges). */
export function scaledStage(content: Content, def: ElectiveDef, tier: number, index: number): MissionStageDef {
  const stage = def.stages[index]!;
  const haul = tierOf(content, tier).haulPermille;
  return haul === 1000 ? stage : { ...stage, objectives: stage.objectives.map((o) => scaledObjective(o, haul)) };
}

// ---------- Tier scaling of the run's own hostiles ----------

/** Is this hostile one of the run's (its encounter, an escort of it, one of its set pieces' raiders, or a raid in its sectors)? */
function runsHostile(def: ElectiveDef, state: GameState, enemy: Pick<EnemyState, 'encounter' | 'group'>): boolean {
  if (enemy.encounter !== null) return def.pieces.encounters.includes(enemy.encounter);
  const group = enemy.group;
  if (group === null) return def.sectors.includes(state.sectorId);
  const at = group.indexOf(':');
  const kind = group.slice(0, at);
  const ref = group.slice(at + 1);
  if (kind === 'convoy') return def.pieces.convoys.includes(ref);
  if (kind === 'defence') return def.pieces.defences.includes(ref);
  if (kind === 'run') return def.pieces.runs.includes(ref);
  if (kind === 'escort') return state.encounter.enemy?.id === ref && state.encounter.enemy.encounter !== null && def.pieces.encounters.includes(state.encounter.enemy.encounter);
  if (kind === 'vault') return def.pieces.vaults.includes(sentryOf(group)?.vault ?? '');
  return false;
}

/** The tier's hull and damage permille for this hostile: 1000 each unless a run is on and it is one of the run's. */
export function electiveScale(content: Content, state: GameState, enemy: Pick<EnemyState, 'encounter' | 'group'>): { readonly hullPermille: number; readonly damagePermille: number } {
  const a = activeElective(content, state);
  if (a === null || !runsHostile(a.def, state, enemy)) return { hullPermille: 1000, damagePermille: 1000 };
  const row = tierOf(content, a.run.tier);
  return { hullPermille: row.hullPermille, damagePermille: row.damagePermille };
}

/** A hostile's gun as the tier makes it (its damage per second times the damage permille, at least 1). */
export function electiveWeapon(content: Content, state: GameState, enemy: Pick<EnemyState, 'encounter' | 'group'>, weapon: WeaponDef): WeaponDef {
  const { damagePermille } = electiveScale(content, state, enemy);
  return damagePermille === 1000 ? weapon : { ...weapon, dps: Math.max(1, Math.floor((weapon.dps * damagePermille) / 1000)) };
}

/** Flat damage a hostile deals (a ram) as the tier makes it. */
export function electiveBlow(content: Content, state: GameState, enemy: Pick<EnemyState, 'encounter' | 'group'>, points: number): number {
  const { damagePermille } = electiveScale(content, state, enemy);
  return damagePermille === 1000 ? points : Math.floor((points * damagePermille) / 1000);
}

/** Damage landing on a hostile as the tier makes it: a tougher hull takes `base` × 1000 / hull permille (at least 1 of a hit). */
export function electiveTaken(content: Content, state: GameState, enemy: Pick<EnemyState, 'encounter' | 'group'>, base: number): number {
  const { hullPermille } = electiveScale(content, state, enemy);
  return hullPermille === 1000 || base <= 0 ? base : Math.max(1, Math.floor((base * 1000) / hullPermille));
}

/**
 * The tier's extra escorts beside an armed encounter of the run as it engages (and at each boss phase): how many and
 * of which enemy (the elective's `escort`, else the phase's own escorts, else the encounter's enemy when it is no boss).
 */
export function electiveEscorts(content: Content, state: GameState, enemy: EnemyState, def: EnemyDef, phaseEscort: string | null): { readonly count: number; readonly enemy: string } | null {
  const a = activeElective(content, state);
  if (a === null || enemy.encounter === null || !a.def.pieces.encounters.includes(enemy.encounter)) return null;
  const count = tierOf(content, a.run.tier).escorts;
  const escort = a.def.escort ?? phaseEscort ?? (def.boss === null ? def.id : null);
  return count > 0 && escort !== null ? { count, enemy: escort } : null;
}

/** The tier's extra enemies for a wave of one of the run's set pieces (0: not the run's, or no run). */
export function electiveExtras(content: Content, state: GameState, kind: 'convoy' | 'defence' | 'run', id: string): number {
  const a = activeElective(content, state);
  if (a === null) return 0;
  const listed = kind === 'convoy' ? a.def.pieces.convoys : kind === 'defence' ? a.def.pieces.defences : a.def.pieces.runs;
  return listed.includes(id) ? tierOf(content, a.run.tier).escorts : 0;
}

// ---------- Conditions that refuse commands ----------

/** Fixed loadout taken: fitting, buying modules and switching ship are refused while the run is on. */
export const fitLocked = (state: Pick<GameState, 'electives'>): boolean => state.electives.active?.conditions.includes('fixed-loadout') === true;
/** Escort-only taken: the player's guns stay silent while the run is on (the wing fights). */
export const gunsLocked = (state: { readonly electives?: GameState['electives'] }): boolean => state.electives?.active?.conditions.includes('escort-only') === true;
export const FIT_LOCKED_TEXT = 'Fixed loadout: no refits, module purchases or ship changes until the elective ends';
export const GUNS_LOCKED_TEXT = 'Escort-only: your guns stay silent until the elective ends';

// ---------- Pieces: standing down and resetting ----------

/** Stand every piece of the elective down quietly (no outcome): encounters withdrawn, set pieces stopped, vaults gone. */
function standDownPieces(def: ElectiveDef, state: GameState, events: GameEvent[]): GameState {
  let s = state;
  for (const e of def.pieces.encounters) s = withdrawEncounter(s, e, events);
  for (const c of def.pieces.convoys) s = stopConvoy(s, c, events);
  for (const d of def.pieces.defences) s = stopDefence(s, d, events);
  for (const r of def.pieces.runs) s = stopRun(s, r, events);
  for (const v of def.pieces.vaults) {
    if (!s.vaults.some((x) => x.id === v)) continue;
    s = withdrawGroup(s, (g) => sentryOf(g)?.vault === v, events);
    s = { ...s, vaults: s.vaults.filter((x) => x.id !== v) };
  }
  return s;
}

const ENCOUNTER_OUTCOMES = ['won', 'destroyed', 'captured', 'surrendered', 'stood-down', 'decoyed', 'pacified'] as const;
const SCENARIO_OUTCOMES = ['arrived', 'lost', 'held', 'fell', 'escaped', 'caught'] as const;

/** Is this flag one a new run of the elective clears (only its own: see the header)? */
export function electiveOwnsFlag(def: ElectiveDef, key: string): boolean {
  if (key.startsWith(`${def.id}.`)) return true;
  for (const e of def.pieces.encounters) {
    if (ENCOUNTER_OUTCOMES.some((o) => key === outcomeFlag(o, e))) return true;
    if (key.startsWith(limbFlag(e, '')) || key.startsWith(noduleFlag(e, '')) || key.startsWith(beaconFlag(e, ''))) return true;
  }
  for (const p of [...def.pieces.convoys, ...def.pieces.defences, ...def.pieces.runs]) if (SCENARIO_OUTCOMES.some((o) => key === scenarioFlag(o, p))) return true;
  if (def.pieces.vaults.some((v) => key === openedFlag(v))) return true;
  return def.pieces.landmarks.some((l) => key === `salvaged.${l}` || key === `rescued.${l}` || key === `scanned.${l}`);
}

function resetPieces(def: ElectiveDef, state: GameState, events: GameEvent[]): GameState {
  const s = standDownPieces(def, state, events);
  const flags = Object.fromEntries(Object.entries(s.flags).filter(([k]) => !electiveOwnsFlag(def, k))) as Record<string, true>;
  const arrivals = Object.fromEntries(Object.entries(s.scenarios.arrivals).filter(([k]) => !def.pieces.convoys.includes(k)));
  return { ...s, flags, scenarios: { ...s.scenarios, arrivals } };
}

/** The flag that marks the escort-only wing as having joined this run (so a wing lost in the fight does not come back). */
const wingJoinedFlag = (def: ElectiveDef): string => `${def.id}.wing-joined`;

/** Every end: pieces stand down, the wing goes home, no run. */
function endRun(content: Content, def: ElectiveDef, state: GameState, events: GameEvent[]): GameState {
  let s = standDownPieces(def, state, events);
  if (def.wing !== null) s = wingEffect(content, s, def.wing, 'leave', events);
  return { ...s, electives: { ...s.electives, active: null } };
}

const recordOf = (state: GameState, id: string): ElectiveRecord => state.electives.record[id] ?? { runs: 0, wins: 0, bestTier: 0, firstClears: [] };

// ---------- Commands ----------

/** `StartElective`: checks (`electiveBlocker`), resets the elective's own pieces and flags, starts the run. */
export function startElective(content: Content, state: GameState, id: string, tier: number, option: string | null, conditions: readonly ElectiveCondition[], events: GameEvent[]): { readonly state: GameState } | ElectiveBlocker {
  const blocked = electiveBlocker(content, state, id, tier, option, conditions);
  if (blocked !== null) return blocked;
  const def = content.electives.get(id)!;
  // Conditions are kept in the list's order, so the same picks always save the same way.
  const picked = ELECTIVE_CONDITIONS.filter((c) => conditions.includes(c));
  let s = resetPieces(def, state, events);
  const record = recordOf(s, id);
  const run: ElectiveRun = { id, tier, option, conditions: picked, broken: [], progress: freshProgress(s.tick), startedTick: s.tick, spent: 0 };
  s = { ...s, electives: { active: run, record: { ...s.electives.record, [id]: { ...record, runs: record.runs + 1 } } } };
  events.push({ type: 'ElectiveStarted', elective: id, tier, option, conditions: picked });
  s = applyEffects(content, s, def.startEffects, events);
  return { state: applyEffects(content, s, optionEffects(def, option, def.stages[0]!.id), events) };
}

/** `AbandonElective`: the run ends with nothing lost (what it earned before stays; nothing is paid). */
export function abandonElective(content: Content, state: GameState, events: GameEvent[]): { readonly state: GameState } | ElectiveBlocker {
  const run = state.electives.active;
  if (run === null) return { code: 'elective-none', text: 'No elective is under way' };
  const def = content.electives.get(run.id);
  events.push({ type: 'ElectiveEnded', elective: run.id, reason: 'abandoned' });
  if (def === undefined) return { state: { ...state, electives: { ...state.electives, active: null } } };
  return { state: endRun(content, def, state, events) };
}

const optionEffects = (def: ElectiveDef, option: string | null, stage: string) => def.options.find((o) => o.id === option)?.effects[stage] ?? [];

// ---------- The step ----------

const COMBAT_OUTCOMES: ReadonlySet<string> = new Set(['destroyed', 'captured', 'surrendered']);

function withRun(state: GameState, run: ElectiveRun): GameState {
  return { ...state, electives: { ...state.electives, active: run } };
}

function breakCondition(run: ElectiveRun, condition: ElectiveCondition, events: GameEvent[]): ElectiveRun {
  if (!run.conditions.includes(condition) || run.broken.includes(condition)) return run;
  events.push({ type: 'ElectiveConditionBroken', elective: run.id, condition });
  return { ...run, broken: ELECTIVE_CONDITIONS.filter((c) => c === condition || run.broken.includes(c)) };
}

/**
 * Advance the run after a command or a tick (after missions, before mastery): `spent` is the credits the command itself
 * took (0 for a tick). A tow ends it; conditions are judged; this step's events count into its stage; stages complete
 * (cascading, as missions do) and the last one pays. Pure; with no run it returns `state` itself.
 */
export function stepElective(content: Content, state: GameState, events: GameEvent[], spent: number): GameState {
  const raw = state.electives.active;
  if (raw === null) return state;
  const a = activeElective(content, state);
  if (a === null) {
    // A run this build cannot follow (its elective gone from content): it ends quietly, nothing lost.
    events.push({ type: 'ElectiveEnded', elective: raw.id, reason: 'abandoned' });
    return { ...state, electives: { ...state.electives, active: null } };
  }
  const { def } = a;
  const stepEvents = [...events];
  if (stepEvents.some((e) => e.type === 'ShipDisabled')) {
    events.push({ type: 'ElectiveEnded', elective: def.id, reason: 'defeated' });
    return endRun(content, def, state, events);
  }
  let run = a.run;
  let s = state;

  // Conditions.
  if (spent > 0) {
    run = { ...run, spent: Math.min(MAX_CREDITS, run.spent + spent) };
    if (run.spent > content.electiveRules.lowCostPerTier * run.tier) run = breakCondition(run, 'low-cost', events);
  }
  const inSectors = def.sectors.includes(s.sectorId);
  const fought = stepEvents.some((e) => ((e.type === 'EnemyDestroyed' || e.type === 'ShipCaptured' || e.type === 'EnemySurrendered') && inSectors) || (e.type === 'EncounterResolved' && def.pieces.encounters.includes(e.encounter) && COMBAT_OUTCOMES.has(e.outcome)));
  if (fought) run = breakCondition(run, 'pacifist', events);
  // Escort-only: the elective's wing joins once you are in its sectors, once a run.
  if (def.wing !== null && run.conditions.includes('escort-only') && inSectors && s.dockedAt === null && s.alliedWing === null && !s.flags[wingJoinedFlag(def)]) {
    s = wingEffect(content, { ...s, flags: { ...s.flags, [wingJoinedFlag(def)]: true } }, def.wing, 'join', events);
  }

  // This step's events into the current stage (a pacifist stage starts over on a kill in its sectors).
  const stage = scaledStage(content, def, run.tier, run.progress.stage);
  if (pacifistReset(content, s, stage, stepEvents.some((e) => e.type === 'EnemyDestroyed'))) {
    // The haul starts over; what the run bought and has not sold back is still owed (it never counts).
    const owed = Object.fromEntries(Object.entries(run.progress.counts).filter(([k]) => k.endsWith(BOUGHT_KEY)));
    run = { ...run, progress: { ...run.progress, counts: owed, done: [] } };
    events.push({ type: 'StageReset', mission: def.id, stage: stage.id });
  } else {
    const counts = haulCounts(content, stage, run.progress.counts, stepEvents);
    if (counts !== run.progress.counts) run = { ...run, progress: { ...run.progress, counts } };
  }
  s = withRun(s, run);

  // Judge, complete and move on (stages can cascade within a step, at most once each).
  for (let guard = 0; guard < def.stages.length; guard++) {
    const now = s.electives.active!;
    const current = scaledStage(content, def, now.tier, now.progress.stage);
    const judged = judgeStage(content, s, def.id, current, now.progress, (x, p) => withRun(x, { ...x.electives.active!, progress: p }), events);
    s = judged.state;
    if (judged.done === null) break;
    s = completeStage(content, s, def.id, current, judged.done.route, events);
    const next = now.progress.stage + 1;
    if (next >= def.stages.length) return completeRun(content, def, s, events);
    const progress: MissionProgress = { ...freshProgress(now.progress.startedTick), stage: next, missed: [...judged.progress.missed, ...judged.done.missed] };
    s = withRun(s, { ...s.electives.active!, progress });
    s = applyEffects(content, s, optionEffects(def, now.option, def.stages[next]!.id), events);
  }
  return s;
}

/** A sell objective's count key for the run's goods bought and not yet sold back (`<objective id>.bought`). */
export const BOUGHT_KEY = '.bought';

/**
 * A run's stage counts after this step's events (`countStage`), with goods bought during the run kept out of its hauls
 * (owner, 2026-12-24, ticket Z1: buying the Procession Haul's ice at the Watch and selling it back must not win it).
 * For each `sell` objective, units of its goods (or a substitute) bought this step by hold (`Bought`), fleet
 * (`FleetBought`) or trade dock (`DockTraded` buy), anywhere, join the run's owed balance (`<id>.bought`); units sold
 * this step pay that balance off first and only the rest count. Goods aboard or stored before the run count as sold.
 */
export function haulCounts(content: Content, stage: MissionStageDef, counts0: Readonly<Record<string, number>>, stepEvents: readonly GameEvent[]): Readonly<Record<string, number>> {
  let counts = countStage(content, stage, counts0, stepEvents);
  for (const o of stage.objectives) {
    if (o.kind !== 'sell') continue;
    const goods = (r: string): boolean => o.resource === null || r === o.resource || o.substitutes.includes(r);
    let bought = 0;
    for (const e of stepEvents) if ((e.type === 'Bought' || e.type === 'FleetBought' || (e.type === 'DockTraded' && e.kind === 'buy')) && goods(e.resource)) bought += e.units;
    const key = `${o.id}${BOUGHT_KEY}`;
    const owed = (counts0[key] ?? 0) + bought;
    if (owed === 0) continue;
    const sold = (counts[o.id] ?? 0) - (counts0[o.id] ?? 0);
    const paid = Math.min(owed, Math.max(0, sold));
    if (bought === 0 && paid === 0) continue;
    const next = Object.entries(counts).filter(([k]) => k !== key);
    next.push([o.id, (counts[o.id] ?? 0) - paid]);
    if (owed - paid > 0) next.push([key, owed - paid]);
    counts = Object.fromEntries(next);
  }
  return counts;
}

/** The last stage is done: pay, record the win, stand down, no run. */
function completeRun(content: Content, def: ElectiveDef, state: GameState, events: GameEvent[]): GameState {
  const run = state.electives.active!;
  const kept = run.conditions.filter((c) => !run.broken.includes(c));
  const pay = electivePay(content, state, def, run.tier, kept);
  let s = state;
  // Goods into the first claim's storage, then the hold; what finds no room is paid at its reference price.
  let credits = pay.credits;
  for (const [resource, units] of Object.entries(pay.goods)) {
    if (units <= 0) continue;
    const given: GameEvent[] = [];
    s = applyEffects(content, s, [{ type: 'giveStorage', resource, units, site: firstColony(s)?.site ?? null }], given);
    events.push(...given);
    const placed = given.reduce((n, e) => n + (e.type === 'GoodsGiven' ? e.toStorage + e.toHold : 0), 0);
    credits += (units - placed) * (content.resources.get(resource)?.referencePrice ?? 0);
  }
  credits = Math.min(credits, MAX_CREDITS - s.credits);
  s = { ...s, credits: s.credits + credits };
  const record = recordOf(s, def.id);
  const firstClears = pay.firstClear ? [...record.firstClears, run.tier].sort((x, y) => x - y) : record.firstClears;
  s = { ...s, electives: { ...s.electives, record: { ...s.electives.record, [def.id]: { runs: record.runs, wins: record.wins + 1, bestTier: Math.max(record.bestTier, run.tier), firstClears } } } };
  events.push({ type: 'ElectiveCompleted', elective: def.id, tier: run.tier, credits, goods: pay.goods, firstClear: pay.firstClear });
  return endRun(content, def, s, events);
}

// ---------- For the run HUD (ticket U2) ----------

/** The run as the HUD shows it: the stage as its tier sets it, the next objective, conditions kept and broken, the low-cost limit. */
export interface ElectiveRunView {
  readonly def: ElectiveDef;
  readonly run: ElectiveRun;
  readonly stage: MissionStageDef;
  readonly next: ObjectiveDef | null;
  readonly kept: readonly ElectiveCondition[];
  readonly broken: readonly ElectiveCondition[];
  /** Low-cost: the most the run may spend (null: not taken). */
  readonly spendLimit: number | null;
  /** What a win pays now, with the conditions still kept. */
  readonly pay: ElectivePay;
}

export function electiveRunView(content: Content, state: GameState): ElectiveRunView | null {
  const a = activeElective(content, state);
  if (a === null) return null;
  const { def, run } = a;
  const stage = scaledStage(content, def, run.tier, run.progress.stage);
  const kept = run.conditions.filter((c) => !run.broken.includes(c));
  return { def, run, stage, next: nextObjectiveOf(content, state, stage, run.progress), kept, broken: run.broken, spendLimit: run.conditions.includes('low-cost') ? content.electiveRules.lowCostPerTier * run.tier : null, pay: electivePay(content, state, def, run.tier, kept) };
}
