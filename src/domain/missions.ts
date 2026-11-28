import { addUnits, storageCapacity, storageUsed } from './colony.ts';
import type { ChoiceRequirement, Content, Effect, MissionDef, ObjectiveDef } from './content-types.ts';
import { learnPhrase } from './language.ts';
import { changeReputation } from './reputation.ts';
import { cargoUsed, MAX_CREDITS, type GameEvent, type GameState, type MissionProgress } from './state.ts';
import { shipStats } from './stats.ts';
import { SIM_HZ } from './clock.ts';

/**
 * Missions (masterplan §12.4): a mission is a sequence of stages, each a set
 * of reusable objective nodes. Progress is evaluated after every command and
 * every tick from the state and the events of that step. Rewards apply once,
 * by mission id. Content can only act through the effect whitelist below.
 */

/** Safety bound on stage completions cascading within one step. */
const MAX_CASCADE = 16;

// ---------- Effects ----------

/** Apply whitelisted effects. Infallible: amounts are clamped to valid ranges and a missing room never throws. */
export function applyEffects(content: Content, state: GameState, effects: readonly Effect[], events: GameEvent[]): GameState {
  let s = state;
  for (const effect of effects) {
    switch (effect.type) {
      case 'flag':
        if (!s.flags[effect.key]) s = { ...s, flags: { ...s.flags, [effect.key]: true } };
        break;
      case 'credits':
        s = { ...s, credits: Math.min(MAX_CREDITS, s.credits + effect.amount) };
        break;
      case 'reputation':
        s = changeReputation(s, effect.faction, effect.amount, events);
        break;
      case 'learn':
        s = learnPhrase(content, s, effect, 'dialogue', events);
        break;
      case 'startMission':
        s = startMission(content, s, effect.mission, events);
        break;
      case 'pin':
        if (effect.mission === null || s.missions.active[effect.mission]) {
          s = { ...s, missions: { ...s.missions, pinned: effect.mission } };
          events.push({ type: 'MissionPinned', mission: effect.mission });
        }
        break;
      case 'transmission':
        if (!s.comms.includes(effect.dialogue)) {
          s = { ...s, comms: [...s.comms, effect.dialogue] };
          events.push({ type: 'TransmissionQueued', dialogue: effect.dialogue });
        }
        break;
      case 'takeCargo': {
        const units = Math.min(effect.units, s.cargo[effect.resource] ?? 0);
        if (units > 0) {
          s = { ...s, cargo: addUnits(s.cargo, { [effect.resource]: units }, -1) };
          events.push({ type: 'CargoHandedOver', resource: effect.resource, units });
        }
        break;
      }
      case 'giveStorage': {
        let toStorage = 0;
        if (s.colony !== null) {
          toStorage = Math.max(0, Math.min(effect.units, storageCapacity(content, s.colony) - storageUsed(s.colony)));
          if (toStorage > 0) s = { ...s, colony: { ...s.colony, storage: addUnits(s.colony.storage, { [effect.resource]: toStorage }, 1) } };
        }
        const toHold = Math.max(0, Math.min(effect.units - toStorage, shipStats(content, s).cargoCapacity - cargoUsed(s.cargo)));
        if (toHold > 0) s = { ...s, cargo: addUnits(s.cargo, { [effect.resource]: toHold }, 1) };
        events.push({ type: 'GoodsGiven', resource: effect.resource, toStorage, toHold });
        break;
      }
      case 'giveModule': {
        const instance = `module-instance.${s.nextInstance}`;
        s = { ...s, modules: { ...s.modules, [instance]: effect.module }, nextInstance: s.nextInstance + 1 };
        events.push({ type: 'ModuleGiven', module: effect.module, instance });
        break;
      }
      case 'giveSupply':
        s = { ...s, supplies: { ...s.supplies, [effect.supply]: (s.supplies[effect.supply] ?? 0) + effect.units } };
        events.push({ type: 'SupplyGiven', supply: effect.supply, units: effect.units });
        break;
      case 'raid': {
        const at = s.tick + effect.delaySeconds * SIM_HZ;
        if (s.encounter.enemy === null && (s.encounter.nextSpawnTick === null || s.encounter.nextSpawnTick > at)) s = { ...s, encounter: { ...s.encounter, nextSpawnTick: at } };
        break;
      }
    }
  }
  return s;
}

/** Why a dialogue choice cannot be picked yet, or null. Shared by the command and the dialogue panel. */
export function choiceBlocker(content: Content, state: GameState, requires: readonly ChoiceRequirement[]): string | null {
  for (const r of requires) {
    if (r.type === 'cargo' && (state.cargo[r.resource] ?? 0) < r.units) return `Needs ${r.units} ${content.resources.get(r.resource)?.name.toLowerCase() ?? r.resource} in the hold (${state.cargo[r.resource] ?? 0}/${r.units})`;
    if (r.type === 'flag' && !state.flags[r.key]) return r.text;
  }
  return null;
}

// ---------- Mission lifecycle ----------

export function missionDone(state: GameState, id: string): boolean {
  return state.missions.completed.includes(id);
}

function prerequisitesMet(state: GameState, def: MissionDef): boolean {
  return def.requires.missions.every((m) => missionDone(state, m)) && def.requires.flags.every((f) => state.flags[f] === true);
}

const freshProgress = (tick: number): MissionProgress => ({ stage: 0, counts: {}, done: [], missed: [], startedTick: tick });

/** Start a mission if it is neither running nor done and its prerequisites are met. Primary missions take a free pin. */
export function startMission(content: Content, state: GameState, id: string, events: GameEvent[]): GameState {
  const def = content.missions.get(id);
  if (!def || state.missions.active[id] || missionDone(state, id) || !prerequisitesMet(state, def)) return state;
  const pinnedFree = state.missions.pinned === null || !state.missions.active[state.missions.pinned];
  let s: GameState = {
    ...state,
    missions: { ...state.missions, active: { ...state.missions.active, [id]: freshProgress(state.tick) }, pinned: def.primary && pinnedFree ? id : state.missions.pinned },
  };
  events.push({ type: 'MissionStarted', mission: id });
  if (s.missions.pinned === id && state.missions.pinned !== id) events.push({ type: 'MissionPinned', mission: id });
  s = applyEffects(content, s, def.startEffects, events);
  return s;
}

// ---------- Objectives ----------

export interface ObjectiveStatus {
  readonly done: boolean;
  /** Progress for counted and carried objectives; null for yes/no ones. */
  readonly have: number | null;
  readonly need: number | null;
}

/** What an objective's own test says right now (before latching). Shared with the journal. */
function liveStatus(content: Content, state: GameState, objective: ObjectiveDef, counted: number): ObjectiveStatus {
  switch (objective.kind) {
    case 'flag':
      return { done: state.flags[objective.key] === true, have: null, need: null };
    case 'sell':
    case 'mine':
    case 'produce':
      return { done: counted >= objective.units, have: Math.min(counted, objective.units), need: objective.units };
    case 'destroy':
      return { done: counted >= objective.count, have: Math.min(counted, objective.count), need: objective.count };
    case 'reach':
      return { done: state.sectorId === objective.sector && Math.hypot(state.ship.x - objective.x, state.ship.y - objective.y) <= objective.radius, have: null, need: null };
    case 'carry': {
      const have = state.cargo[objective.resource] ?? 0;
      return { done: have >= objective.units, have: Math.min(have, objective.units), need: objective.units };
    }
    case 'claim':
      return { done: state.colony !== null, have: null, need: null };
    case 'build': {
      const have = state.colony?.buildings.filter((b) => b.def === objective.building).length ?? 0;
      return { done: have >= objective.count, have: Math.min(have, objective.count), need: objective.count };
    }
    case 'salvage':
      return { done: state.flags[`salvaged.${objective.landmark}`] === true, have: null, need: null };
  }
  void content;
}

/** Status of one objective of the current stage, with latching applied (carry stays live). */
export function objectiveStatus(content: Content, state: GameState, progress: MissionProgress, objective: ObjectiveDef): ObjectiveStatus {
  const live = liveStatus(content, state, objective, progress.counts[objective.id] ?? 0);
  if (objective.kind !== 'carry' && progress.done.includes(objective.id)) return { ...live, done: true, have: live.need };
  return live;
}

/** How much an event advances a counted objective. */
function countOf(content: Content, objective: ObjectiveDef, event: GameEvent): number {
  switch (objective.kind) {
    case 'sell':
      return event.type === 'Sold' && (objective.resource === null || event.resource === objective.resource) ? event.units : 0;
    case 'mine':
      return event.type === 'OreExtracted' && (objective.resource === null || event.resource === objective.resource) ? event.units : 0;
    case 'produce':
      return event.type === 'BatchFinished' ? (content.recipes.get(event.recipe)?.outputs[objective.resource] ?? 0) : 0;
    case 'destroy':
      return event.type === 'EnemyDestroyed' || event.type === 'ShipCaptured' ? 1 : 0;
    default:
      return 0;
  }
}

/** The first unfinished required objective of the current stage (what the HUD shows), or null. */
export function nextObjective(content: Content, state: GameState, id: string): ObjectiveDef | null {
  const def = content.missions.get(id);
  const progress = state.missions.active[id];
  if (!def || !progress) return null;
  const stage = def.stages[progress.stage];
  if (!stage) return null;
  return stage.objectives.find((o) => !o.optional && !objectiveStatus(content, state, progress, o).done) ?? stage.objectives.find((o) => !objectiveStatus(content, state, progress, o).done) ?? null;
}

// ---------- The step ----------

/**
 * Advance missions after a command or a tick. Pure. Counts the step's events
 * into the current stage, latches objectives, completes stages (applying their
 * effects) and missions (applying rewards once), and starts any auto mission
 * whose prerequisites are now met.
 */
export function stepMissions(content: Content, state: GameState, events: GameEvent[]): GameState {
  if (content.missions.size === 0) return state;
  const stepEvents = [...events];
  let s = state;

  // Count this step's events into the stage each mission is on now.
  for (const id of Object.keys(s.missions.active).sort()) {
    const def = content.missions.get(id)!;
    const progress = s.missions.active[id]!;
    const stage = def.stages[progress.stage]!;
    let counts = progress.counts;
    for (const objective of stage.objectives) {
      let add = 0;
      for (const e of stepEvents) add += countOf(content, objective, e);
      if (add > 0) counts = { ...counts, [objective.id]: (counts[objective.id] ?? 0) + add };
    }
    if (counts !== progress.counts) s = withProgress(s, id, { ...progress, counts });
  }

  for (let guard = 0; guard < MAX_CASCADE; guard++) {
    const before = s;
    for (const def of content.missions.values()) if (def.start === 'auto') s = startMission(content, s, def.id, events);
    for (const id of Object.keys(s.missions.active).sort()) s = advanceMission(content, s, id, events);
    if (s === before) break;
  }
  return s;
}

function withProgress(state: GameState, id: string, progress: MissionProgress): GameState {
  return { ...state, missions: { ...state.missions, active: { ...state.missions.active, [id]: progress } } };
}

function advanceMission(content: Content, state: GameState, id: string, events: GameEvent[]): GameState {
  const def = content.missions.get(id)!;
  let progress = state.missions.active[id]!;
  const stage = def.stages[progress.stage]!;
  let s = state;
  // Latch objectives that are met now (carry stays live, so it is never latched).
  const newlyDone: string[] = [];
  for (const o of stage.objectives) {
    if (o.kind === 'carry' || progress.done.includes(o.id)) continue;
    if (liveStatus(content, s, o, progress.counts[o.id] ?? 0).done) newlyDone.push(o.id);
  }
  if (newlyDone.length > 0) {
    progress = { ...progress, done: [...progress.done, ...newlyDone] };
    s = withProgress(s, id, progress);
    for (const o of newlyDone) events.push({ type: 'ObjectiveCompleted', mission: id, objective: o });
  }
  const required = stage.objectives.filter((o) => !o.optional);
  if (!required.every((o) => objectiveStatus(content, s, progress, o).done)) return s;

  // Stage complete: carried goods count as done at this moment; optional leftovers are missed.
  for (const o of required) if (o.kind === 'carry') events.push({ type: 'ObjectiveCompleted', mission: id, objective: o.id });
  const missed = stage.objectives.filter((o) => o.optional && !objectiveStatus(content, s, progress, o).done).map((o) => o.id);
  events.push({ type: 'MissionStageCompleted', mission: id, stage: stage.id });
  s = applyEffects(content, s, stage.effects, events);
  const nextStage = progress.stage + 1;
  if (nextStage < def.stages.length) {
    return withProgress(s, id, { ...freshProgress(progress.startedTick), stage: nextStage, missed: [...progress.missed, ...missed] });
  }

  // Mission complete: rewards once, by id.
  const { [id]: _finished, ...rest } = s.missions.active;
  void _finished;
  const pinned = s.missions.pinned === id ? (Object.keys(rest).sort().find((m) => content.missions.get(m)!.primary) ?? Object.keys(rest).sort()[0] ?? null) : s.missions.pinned;
  s = { ...s, missions: { active: rest, completed: [...s.missions.completed, id], pinned } };
  events.push({ type: 'MissionCompleted', mission: id });
  if (pinned !== state.missions.pinned) events.push({ type: 'MissionPinned', mission: pinned });
  return applyEffects(content, s, def.rewards, events);
}
