import { MAX_SHIPS } from './boarding.ts';
import { addUnits, colonyAt, firstColony, siteOf, storageCapacity, storageUsed, withColony } from './colony.ts';
import type { ChoiceRequirement, Content, DialogueDef, Effect, MissionDef, MissionStageDef, ObjectiveDef, SectorDef } from './content-types.ts';
import { droneCapacity } from './drones.ts';
import { armEncounter, encounterResolved, encounterTaken, outcomeFlag, ownsHull, parkHull, standDown } from './encounters.ts';
import { learnPhrase } from './language.ts';
import { changeReputation, standingWith } from './reputation.ts';
import { cargoUsed, MAX_CREDITS, type ColonyState, type GameEvent, type GameState, type MissionProgress } from './state.ts';
import { shipStats } from './stats.ts';
import { SIM_HZ } from './clock.ts';
import { armDefence, armRun, reformConvoy, scenarioFlag, startConvoy, stopConvoy, stopDefence, stopRun } from './scenarios.ts';
import { completeExpedition, expeditionOf, offerExpedition, stopExpedition, wingEffect } from './expeditions.ts';
import { contractHull, contractQuote, grantVoucher } from './shipyard.ts';
import { catalogueCount, recordCatalogue } from './fauna.ts';
import { beaconFlag, limbFlag, noduleFlag } from './parts.ts';
import { armVault, openedFlag, stopVault, vaultOf } from './vaults.ts';
import { rescuedFlag } from './rescue.ts';

/**
 * Missions (masterplan §12.4): a mission is a sequence of stages, each a set
 * of reusable objective nodes. Progress is evaluated after every command and
 * every tick from the state and the events of that step. Rewards apply once,
 * by mission id. Content can only act through the effect whitelist below.
 */

/** The colony an effect acts on: the one on `site`, or else the first claim. */
const effectColony = (state: GameState, site: string | null): ColonyState | null => (site === null ? firstColony(state) : colonyAt(state, site));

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
        const colony = effectColony(s, effect.site);
        if (colony !== null) {
          toStorage = Math.max(0, Math.min(effect.units, storageCapacity(content, colony) - storageUsed(colony)));
          if (toStorage > 0) s = withColony(s, { ...colony, storage: addUnits(colony.storage, { [effect.resource]: toStorage }, 1) });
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
      case 'grantBuilding': {
        // At the named claim; if that rock was never staked, at the first claim instead, so a reward is never lost
        // (masterplan 4.1: owning the second base is optional, and 4.2's trade dock kit still arrives).
        const colony = effectColony(s, effect.site) ?? firstColony(s);
        if (colony !== null) {
          s = withColony(s, { ...colony, grants: addUnits(colony.grants, { [effect.building]: 1 }, 1) });
          events.push({ type: 'BuildingGranted', site: colony.site, building: effect.building });
        }
        break;
      }
      case 'claimSlots':
        // Raise to at least this many; never lower. Two effects asking for two give two (4.1 and the chapter 4 exit).
        if (effect.slots > s.claimSlots) {
          s = { ...s, claimSlots: effect.slots };
          events.push({ type: 'ClaimSlotsRaised', slots: effect.slots });
        }
        break;
      case 'giveDrone': {
        const def = content.drones.get(effect.drone)!;
        // The named colony if it has a free cradle; with no site, the first colony (in claim order) that has one.
        const free = (c: ColonyState | null): boolean => c !== null && c.drones.length < droneCapacity(content, c);
        const colony = effect.site !== null ? (free(colonyAt(s, effect.site)) ? colonyAt(s, effect.site) : null) : (s.colonies.find(free) ?? null);
        if (colony !== null) {
          const site = siteOf(content, colony);
          const id = `drone.instance.${colony.nextDrone}`;
          const drone = { id, def: def.id, task: null, phase: 'home' as const, status: 'idle' as const, rock: null, x: site.x, y: site.y, heading: 0, cargo: {}, accumulator: 0 };
          s = withColony(s, { ...colony, drones: [...colony.drones, drone], nextDrone: colony.nextDrone + 1 });
          events.push({ type: 'DroneGiven', def: def.id, site: colony.site, drone: id, credits: 0 });
        } else {
          // Every cradle is full (or there is no colony): the drone's worth instead, so the grant is never lost.
          const credits = Math.min(def.price, MAX_CREDITS - s.credits);
          s = { ...s, credits: s.credits + credits };
          events.push({ type: 'DroneGiven', def: def.id, site: null, drone: null, credits });
        }
        break;
      }
      case 'giveCargo': {
        const toHold = Math.max(0, Math.min(effect.units, shipStats(content, s).cargoCapacity - cargoUsed(s.cargo)));
        if (toHold > 0) s = { ...s, cargo: addUnits(s.cargo, { [effect.resource]: toHold }, 1) };
        events.push({ type: 'GoodsGiven', resource: effect.resource, toStorage: 0, toHold });
        break;
      }
      case 'giveHull': {
        // The choice requires the credits and a berth; this re-checks so the effect can never overdraw or overfill.
        if (s.hangar.length + 1 >= MAX_SHIPS || s.credits < effect.price) break;
        const hull = content.hulls.get(effect.hull)!;
        // `conditionPermille` (M8-ENDGAME E1a): a gift can arrive damaged, for a restore.
        const parked = parkHull(content, { ...s, credits: s.credits - effect.price }, hull.id, hull.base.hull * (effect.conditionPermille ?? 1000), effect.station);
        s = parked.state;
        events.push({ type: 'HullGiven', ship: parked.ship, hull: hull.id, station: effect.station, credits: effect.price });
        break;
      }
      case 'grantHull': {
        // The hull itself when there is a berth and you do not already own one; otherwise its worth, so the reward is never lost.
        const hull = content.hulls.get(effect.hull)!;
        if (s.hangar.length + 1 < MAX_SHIPS && !ownsHull(s, hull.id)) {
          const parked = parkHull(content, s, hull.id, hull.base.hull * 1000, effect.station);
          s = parked.state;
          events.push({ type: 'HullGranted', hull: hull.id, ship: parked.ship, station: effect.station, credits: 0 });
        } else {
          const credits = Math.min(hull.price, MAX_CREDITS - s.credits);
          s = { ...s, credits: s.credits + credits };
          events.push({ type: 'HullGranted', hull: hull.id, ship: null, station: effect.station, credits });
        }
        break;
      }
      case 'pay': {
        // The choice requires the credits; clamped so a stale path can never go below zero.
        const credits = Math.min(effect.amount, s.credits);
        if (credits > 0) {
          s = { ...s, credits: s.credits - credits };
          events.push({ type: 'CreditsPaid', credits });
        }
        break;
      }
      case 'encounter':
        s = armEncounter(s, { id: effect.id, enemy: effect.enemy, sector: effect.sector, x: effect.x, y: effect.y, radius: effect.radius, hullPermille: effect.hullPermille }, events);
        break;
      case 'standDown':
        s = standDown(s, effect.encounter, events);
        break;
      case 'convoy':
        s = effect.action === 'start' ? startConvoy(content, s, effect.convoy, events) : stopConvoy(s, effect.convoy, events);
        break;
      case 'defence':
        s = effect.action === 'arm' ? armDefence(content, s, effect.defence, events) : stopDefence(s, effect.defence, events);
        break;
      case 'evasion':
        s = effect.action === 'arm' ? armRun(s, effect.run, events) : stopRun(s, effect.run, events);
        break;
      case 'expedition':
        s = effect.action === 'offer' ? offerExpedition(content, s, effect.expedition, events) : effect.action === 'complete' ? completeExpedition(s, effect.expedition, events) : stopExpedition(s, effect.expedition, events);
        break;
      case 'wing':
        s = wingEffect(content, s, effect.wing, effect.action, events);
        break;
      case 'voucher':
        s = grantVoucher(s, { id: effect.id, hull: effect.hull, hullClass: effect.hullClass, partsPermille: effect.partsPermille, assemblyPermille: effect.assemblyPermille, text: effect.text }, events);
        break;
      case 'contractHull':
        s = contractHull(content, s, effect.plan, effect.station, effect.feePermille, events);
        break;
      case 'spendVoucher':
        if (s.industry.vouchers.some((v) => v.id === effect.voucher)) s = { ...s, industry: { ...s.industry, vouchers: s.industry.vouchers.filter((v) => v.id !== effect.voucher) } };
        break;
      case 'vault':
        s = effect.action === 'arm' ? armVault(content, s, effect.vault, events) : stopVault(s, effect.vault, events);
        break;
      case 'catalogue':
        s = recordCatalogue(content, s, effect.entry, events);
        break;
      case 'blueprint':
        if (!s.flags[`blueprint.${effect.plan}`]) {
          s = { ...s, flags: { ...s.flags, [`blueprint.${effect.plan}`]: true } };
          events.push({ type: 'BlueprintLearned', plan: effect.plan });
        }
        break;
    }
  }
  return s;
}

/** Where a conversation opens: the first entry whose flag is set, else the repeat node once it has been completed, else its start. Talk and comms share it. */
export function openingNode(dialogue: DialogueDef, state: GameState): string {
  return dialogue.entries.find((e) => state.flags[e.flag])?.node ?? (state.flags[`dialogue.done.${dialogue.id}`] && dialogue.repeat !== null ? dialogue.repeat : dialogue.start);
}

/** Why a dialogue choice cannot be picked yet, or null. Shared by the command and the dialogue panel. */
export function choiceBlocker(content: Content, state: GameState, requires: readonly ChoiceRequirement[]): string | null {
  for (const r of requires) {
    if (r.type === 'cargo' && (state.cargo[r.resource] ?? 0) < r.units) return `Needs ${r.units} ${content.resources.get(r.resource)?.name.toLowerCase() ?? r.resource} in the hold (${state.cargo[r.resource] ?? 0}/${r.units})`;
    if (r.type === 'flag' && !state.flags[r.key]) return r.text;
    if (r.type === 'credits' && state.credits < r.amount) return `Needs ${r.amount.toLocaleString('en-US')} Cr`;
    if (r.type === 'space') {
      const free = Math.max(0, shipStats(content, state).cargoCapacity - cargoUsed(state.cargo));
      if (free < r.units) return `Needs ${r.units} free cargo space (${free} free)`;
    }
    if (r.type === 'berth' && state.hangar.length + 1 >= MAX_SHIPS) return `Your hangar is full: you can own up to ${MAX_SHIPS} ships`;
    if (r.type === 'standing' && standingWith(state, r.faction) < r.min) return r.text;
    if (r.type === 'contract') {
      const quote = contractQuote(content, state, r.plan, r.feePermille);
      if (quote === null) return 'No such build plan';
      if (quote.blocker !== null) return quote.blocker;
    }
    if (r.type === 'catalogue' && catalogueCount(content, state) < r.count) return `${r.text} (${catalogueCount(content, state)}/${r.count} catalogued)`;
  }
  return null;
}

// ---------- Campaign chapter ----------

/** The chapter the campaign has reached: the latest chapter of any primary mission started or finished (1 before any). */
export function campaignChapter(content: Content, state: GameState): number {
  let chapter = 1;
  for (const id of [...state.missions.completed, ...Object.keys(state.missions.active)]) {
    const def = content.missions.get(id);
    if (def?.primary && def.chapter > chapter) chapter = def.chapter;
  }
  return chapter;
}

// ---------- Mission lifecycle ----------

export function missionDone(state: GameState, id: string): boolean {
  return state.missions.completed.includes(id);
}

function prerequisitesMet(state: GameState, def: MissionDef): boolean {
  return def.requires.missions.every((m) => missionDone(state, m)) && def.requires.flags.every((f) => state.flags[f] === true);
}

export const freshProgress = (tick: number): MissionProgress => ({ stage: 0, counts: {}, done: [], missed: [], startedTick: tick });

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
    case 'buy':
    case 'mine':
    case 'produce':
      return { done: counted >= objective.units, have: Math.min(counted, objective.units), need: objective.units };
    case 'trade':
      return tally(counted, objective.profit);
    case 'dock':
      return { done: state.dockedAt === objective.station, have: null, need: null };
    case 'acquire':
      return tally(counted, objective.count);
    case 'encounter':
      return { done: objective.outcome === 'ended' ? encounterResolved(state, objective.encounter) : objective.outcome === 'taken' ? encounterTaken(state, objective.encounter) : state.flags[outcomeFlag(objective.outcome, objective.encounter)] === true, have: null, need: null };
    case 'destroy':
      return { done: counted >= objective.count, have: Math.min(counted, objective.count), need: objective.count };
    case 'reach':
      return { done: state.sectorId === objective.sector && Math.hypot(state.ship.x - objective.x, state.ship.y - objective.y) <= objective.radius, have: null, need: null };
    case 'carry': {
      const have = state.cargo[objective.resource] ?? 0;
      return { done: have >= objective.units, have: Math.min(have, objective.units), need: objective.units };
    }
    case 'claim':
      return { done: objective.site === null ? state.colonies.length > 0 : colonyAt(state, objective.site) !== null, have: null, need: null };
    case 'build': {
      const have = colonies(state, objective.site).reduce((n, c) => n + c.buildings.filter((b) => b.def === objective.building).length, 0);
      return { done: have >= objective.count, have: Math.min(have, objective.count), need: objective.count };
    }
    case 'salvage':
      return { done: state.flags[`salvaged.${objective.landmark}`] === true, have: null, need: null };
    case 'drones': {
      const have = colonies(state, objective.site).reduce((n, c) => n + c.drones.filter((d) => d.task !== null && (objective.role === null || content.drones.get(d.def)?.role === objective.role)).length, 0);
      return tally(have, objective.count);
    }
    case 'ships':
      return tally(1 + state.hangar.length, objective.count);
    case 'captains':
      // A hired captain is the fleet's `captain.<ship id>` flag (fleet.ts hasCaptain).
      return tally(state.hangar.filter((sh) => state.flags[`captain.${sh.id}`] === true).length, objective.count);
    case 'fleetJob':
      return tally(state.hangar.filter((sh) => sh.job !== null && (objective.order === null || sh.job.order.kind === objective.order)).length, objective.count);
    case 'delivery':
      return tally(counted, objective.count);
    case 'convoy':
      // Arrived with enough freighters (the best arrival counts), or lost (any run of it was).
      return { done: objective.outcome === 'lost' ? state.flags[scenarioFlag('lost', objective.convoy)] === true : state.flags[scenarioFlag('arrived', objective.convoy)] === true && (state.scenarios.arrivals[objective.convoy] ?? 0) >= objective.minSurvivors, have: null, need: null };
    case 'defend':
      return { done: state.flags[scenarioFlag(objective.outcome, objective.defence)] === true, have: null, need: null };
    case 'evade':
      return { done: state.flags[scenarioFlag(objective.outcome, objective.run)] === true, have: null, need: null };
    case 'expedition': {
      const e = expeditionOf(state, objective.expedition);
      return { done: objective.status === 'complete' ? e?.status === 'complete' : e !== null && e.launchedTick !== null, have: null, need: null };
    }
    case 'haul': {
      // Read live from the expedition's books, never from the stage: deliveries made before this stage still count.
      const e = expeditionOf(state, objective.expedition);
      const haul = e?.haul ?? { units: 0, value: 0, checkpoint: 0 };
      if (objective.checkpoint !== null) return tally(haul.checkpoint, objective.checkpoint);
      const byUnits = objective.units !== null && haul.units >= objective.units;
      const byValue = objective.value !== null && haul.value >= objective.value;
      // Progress shows the measure that is further along (units when only units count).
      const unitShare = objective.units === null ? -1 : haul.units / objective.units;
      const valueShare = objective.value === null ? -1 : haul.value / objective.value;
      const shown = unitShare >= valueShare ? { have: haul.units, need: objective.units! } : { have: haul.value, need: objective.value! };
      return { done: byUnits || byValue, have: Math.min(shown.have, shown.need), need: shown.need };
    }
    case 'escort':
      return { done: state.flags[`escort.${objective.outcome}.${objective.expedition}`] === true, have: null, need: null };
    case 'manufacture':
      return tally(counted, objective.count);
    case 'scanOrganism':
      return tally(counted, objective.count);
    case 'catalogue':
      return tally(catalogueCount(content, state, objective.entries), objective.count);
    case 'rescue':
      return { done: state.flags[rescuedFlag(objective.landmark)] === true, have: null, need: null };
    case 'limbs':
    case 'nodules':
    case 'beacons': {
      // Live from the part flags (they persist through a retreat), never from the stage.
      const prefix = objective.kind === 'limbs' ? limbFlag(objective.encounter, '') : objective.kind === 'nodules' ? noduleFlag(objective.encounter, '') : beaconFlag(objective.encounter, '');
      return tally(Object.keys(state.flags).filter((f) => f.startsWith(prefix) && !f.slice(prefix.length).includes('.')).length, objective.count);
    }
    case 'vault': {
      const v = vaultOf(state, objective.vault);
      if (objective.consoles === null) return { done: state.flags[openedFlag(objective.vault)] === true, have: null, need: null };
      return tally(v === null ? 0 : v.status === 'open' ? Math.max(v.lit.length, objective.consoles) : v.lit.length, objective.consoles);
    }
    case 'sentries': {
      const v = vaultOf(state, objective.vault);
      return tally(v === null ? 0 : v.status === 'open' ? Math.max(v.down.length, objective.count) : v.down.length, objective.count);
    }
  }
}

const tally = (have: number, need: number): ObjectiveStatus => ({ done: have >= need, have: Math.min(have, need), need });

/** The colonies a colony objective looks at: the one on `site`, or every colony. */
function colonies(state: GameState, site: string | null): readonly ColonyState[] {
  return site === null ? state.colonies : state.colonies.filter((c) => c.site === site);
}

const atSite = (site: string | null, eventSite: string | null): boolean => site === null || site === eventSite;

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
      if ((objective.resource !== null && 'resource' in event && event.resource !== objective.resource && !objective.substitutes.includes(event.resource)) || (objective.station !== null && 'station' in event && event.station !== objective.station)) return 0;
      if (event.type === 'Sold' && (objective.via === 'hold' || objective.via === 'any')) return event.units;
      if (event.type === 'DockTraded' && event.kind === 'sell' && (objective.via === 'dock' || objective.via === 'any')) return event.units;
      if (event.type === 'FleetSold' && (objective.via === 'fleet' || objective.via === 'any')) return event.units;
      return 0;
    case 'buy':
      return event.type === 'Bought' && (objective.resource === null || event.resource === objective.resource) && (objective.station === null || event.station === objective.station) ? event.units : 0;
    case 'acquire': {
      if (event.type !== 'ShipCaptured' && event.type !== 'EnemySurrendered' && event.type !== 'WreckRecovered') return 0;
      const via = event.type === 'ShipCaptured' ? 'capture' : event.type === 'EnemySurrendered' ? 'surrender' : 'recover';
      return (objective.via === null || objective.via === via) && (objective.hull === null || event.hull === objective.hull) ? 1 : 0;
    }
    case 'mine':
      return event.type === 'OreExtracted' && (objective.resource === null || event.resource === objective.resource) ? event.units : 0;
    case 'produce':
      return event.type === 'BatchFinished' && atSite(objective.site, event.site) ? (content.recipes.get(event.recipe)?.outputs[objective.resource] ?? 0) : 0;
    case 'destroy':
      return event.type === 'EnemyDestroyed' || event.type === 'ShipCaptured' || event.type === 'EnemySurrendered' ? 1 : 0;
    case 'manufacture': {
      if (event.type !== 'HullManufactured' && event.type !== 'HullContracted') return 0;
      const via = event.type === 'HullContracted' ? 'contract' : event.kind;
      if ((objective.via !== null && via !== objective.via) || (objective.hull !== null && event.hull !== objective.hull)) return 0;
      return objective.hullClass === null || content.hulls.get(event.hull)?.class === objective.hullClass ? 1 : 0;
    }
    case 'scanOrganism':
      // Distinct species count once each, from the first scan of the kind in this stage (the stage's counts hold which).
      return event.type === 'OrganismScanned' && !objective.distinct && (objective.enemy === null || event.def === objective.enemy) ? 1 : 0;
    case 'delivery':
      if (objective.by === 'drone' && event.type === 'DroneSold') return atSite(objective.site, event.site) ? 1 : 0;
      if (objective.by === 'fleet' && event.type === 'FleetSold') return objective.site === null || event.site === objective.site ? 1 : 0;
      if (objective.by === 'dock' && event.type === 'DockTraded' && event.kind === 'sell') return atSite(objective.site, event.site) ? 1 : 0;
      return 0;
    default:
      return 0;
  }
}

/**
 * A trade objective's books, kept in the stage's counts: `<id>` is the profit made so far, and per resource
 * `<id>.units.<resource>` and `<id>.cost.<resource>` are the goods bought (where it counts) and what they
 * cost, fees included. A sale (where it counts) takes goods from those books at their average cost and adds
 * what it made over that cost; a loss takes profit back (never below zero). Units sold beyond the books
 * (mined, given, bought before the stage) are ignored. Integer maths, so a replay counts the same.
 */
function countTrade(counts: Readonly<Record<string, number>>, id: string, objective: Extract<ObjectiveDef, { kind: 'trade' }>, events: readonly GameEvent[]): Readonly<Record<string, number>> {
  let out = counts;
  for (const e of events) {
    if ((e.type !== 'Bought' && e.type !== 'Sold') || (objective.resource !== null && e.resource !== objective.resource)) continue;
    const unitsKey = `${id}.units.${e.resource}`;
    const costKey = `${id}.cost.${e.resource}`;
    const held = out[unitsKey] ?? 0;
    const cost = out[costKey] ?? 0;
    if (e.type === 'Bought') {
      if (objective.from !== null && e.station !== objective.from) continue;
      out = { ...out, [unitsKey]: held + e.units, [costKey]: cost + e.credits };
      continue;
    }
    if (objective.to !== null && e.station !== objective.to) continue;
    const n = Math.min(e.units, held);
    if (n === 0) continue;
    const share = Math.floor((cost * n) / held);
    const earned = Math.floor((e.credits * n) / e.units);
    out = { ...out, [unitsKey]: held - n, [costKey]: cost - share, [id]: Math.max(0, (out[id] ?? 0) + earned - share) };
  }
  return out;
}

/**
 * The route a stage is furthest along: the first whose required objectives are all done, else the one with
 * the most of them done (ties to the first listed). Null for a stage without routes.
 */
export function leadingRoute(content: Content, state: GameState, progress: MissionProgress, stage: MissionStageDef): { readonly id: string; readonly complete: boolean } | null {
  let best: { id: string; done: number } | null = null;
  for (const route of stage.routes) {
    const required = stage.objectives.filter((o) => o.route === route.id && !o.optional);
    const done = required.filter((o) => objectiveStatus(content, state, progress, o).done).length;
    if (done === required.length) return { id: route.id, complete: true };
    if (best === null || done > best.done) best = { id: route.id, done };
  }
  return best === null ? null : { id: best.id, complete: false };
}

/** The first unfinished required objective of the current stage (what the HUD shows), or null. Shared objectives come first, then the leading route's. */
export function nextObjective(content: Content, state: GameState, id: string): ObjectiveDef | null {
  const def = content.missions.get(id);
  const progress = state.missions.active[id];
  if (!def || !progress) return null;
  const stage = def.stages[progress.stage];
  if (!stage) return null;
  return nextObjectiveOf(content, state, stage, progress);
}

/** The same for any stage and progress (an elective's run, M8-ENDGAME E1b). */
export function nextObjectiveOf(content: Content, state: GameState, stage: MissionStageDef, progress: MissionProgress): ObjectiveDef | null {
  const open = (o: ObjectiveDef): boolean => !objectiveStatus(content, state, progress, o).done;
  const shared = stage.objectives.find((o) => o.route === null && !o.optional && open(o));
  if (shared) return shared;
  const lead = leadingRoute(content, state, progress, stage);
  const routed = lead === null ? undefined : stage.objectives.find((o) => o.route === lead.id && !o.optional && open(o));
  return routed ?? stage.objectives.find((o) => (o.route === null || o.route === lead?.id) && open(o)) ?? null;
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
  const killed = stepEvents.some((e) => e.type === 'EnemyDestroyed');
  for (const id of Object.keys(s.missions.active).sort()) {
    const def = content.missions.get(id)!;
    const progress = s.missions.active[id]!;
    const stage = def.stages[progress.stage]!;
    // A pacifist stage (M8-ENDGAME E1a): a hostile destroyed in its sectors while it is current starts it over.
    if (pacifistReset(content, s, stage, killed)) {
      s = withProgress(s, id, { ...progress, counts: {}, done: [] });
      events.push({ type: 'StageReset', mission: id, stage: stage.id });
      continue;
    }
    const counts = countStage(content, stage, progress.counts, stepEvents);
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

/**
 * A step's events counted into a stage's counts (counted objectives, a trade's books, distinct species). Shared by
 * missions and electives (M8-ENDGAME E1b: an elective counts into its own progress). Returns `counts` itself when
 * nothing counted.
 */
export function countStage(content: Content, stage: MissionStageDef, counts0: Readonly<Record<string, number>>, stepEvents: readonly GameEvent[]): Readonly<Record<string, number>> {
  let counts = counts0;
  for (const objective of stage.objectives) {
    if (objective.kind === 'trade') {
      counts = countTrade(counts, objective.id, objective, stepEvents);
      continue;
    }
    if (objective.kind === 'scanOrganism' && objective.distinct) {
      // One count per species: `<id>.<def>` marks the species already counted in this stage.
      for (const e of stepEvents) {
        if (e.type !== 'OrganismScanned' || counts[`${objective.id}.${e.def}`]) continue;
        counts = { ...counts, [`${objective.id}.${e.def}`]: 1, [objective.id]: (counts[objective.id] ?? 0) + 1 };
      }
      continue;
    }
    let add = 0;
    for (const e of stepEvents) add += countOf(content, objective, e);
    if (add > 0) counts = { ...counts, [objective.id]: (counts[objective.id] ?? 0) + add };
  }
  return counts;
}

/** A pacifist stage (M8-ENDGAME E1a) starts over: `killed` a hostile this step while the player is in its sectors. */
export function pacifistReset(content: Content, state: GameState, stage: MissionStageDef, killed: boolean): boolean {
  return stage.forbid === 'kills' && killed && inStageSectors(content, state, stage);
}

/** The sectors a stage happens in: its `reach` objectives' sectors and the sectors of the contacts its `flag` objectives name. */
export function stageSectors(stage: MissionStageDef, sectors: ReadonlyMap<string, SectorDef>): string[] {
  const out = new Set<string>();
  for (const o of stage.objectives) {
    if (o.kind === 'reach') out.add(o.sector);
    if (o.kind === 'flag' && o.at !== null) for (const sec of sectors.values()) if (sec.contacts.some((c) => c.id === o.at)) out.add(sec.id);
  }
  return [...out].sort();
}

/** Is the player in a pacifist stage's sectors (any sector when it names none)? */
function inStageSectors(content: Content, state: GameState, stage: MissionStageDef): boolean {
  const where = stageSectors(stage, content.sectors);
  return where.length === 0 || where.includes(state.sectorId);
}

/** Is this mission on its lead stage (M8-ENDGAME E1a): offered, not yet taken? A Lead is never pinned by itself. */
export function onLead(content: Content, state: GameState, id: string): boolean {
  const progress = state.missions.active[id];
  return progress !== undefined && content.missions.get(id)?.stages[progress.stage]?.lead === true;
}

function withProgress(state: GameState, id: string, progress: MissionProgress): GameState {
  return { ...state, missions: { ...state.missions, active: { ...state.missions.active, [id]: progress } } };
}

/**
 * A stage judged (shared by missions and electives, M8-ENDGAME E1b): a convoy it still needs re-forms; objectives met
 * now latch (`ObjectiveCompleted` under `owner`, written back through `put`); and, when its shared objectives and one
 * route's are done, `done` says which route (null: none) and the optional objectives missed. Carried goods count as
 * done at that moment.
 */
export interface StageJudgement {
  readonly state: GameState;
  readonly progress: MissionProgress;
  readonly done: { readonly route: string | null; readonly missed: readonly string[] } | null;
}

export function judgeStage(content: Content, state: GameState, owner: string, stage: MissionStageDef, progress0: MissionProgress, put: (s: GameState, p: MissionProgress) => GameState, events: GameEvent[]): StageJudgement {
  let progress = progress0;
  let s = state;
  // A convoy this stage still needs that was lost, or arrived short of the freighters it asks for, forms again.
  for (const o of stage.objectives) {
    if (o.kind !== 'convoy' || o.outcome !== 'arrived' || progress.done.includes(o.id) || s.scenarios.convoys.some((c) => c.id === o.convoy)) continue;
    const arrived = s.flags[scenarioFlag('arrived', o.convoy)] === true;
    if (arrived && (s.scenarios.arrivals[o.convoy] ?? 0) >= o.minSurvivors) continue;
    if (arrived || s.flags[scenarioFlag('lost', o.convoy)] === true) s = reformConvoy(content, s, o.convoy, events);
  }
  // Latch objectives that are met now (carry stays live, so it is never latched).
  const newlyDone: string[] = [];
  for (const o of stage.objectives) {
    if (o.kind === 'carry' || progress.done.includes(o.id)) continue;
    if (liveStatus(content, s, o, progress.counts[o.id] ?? 0).done) newlyDone.push(o.id);
  }
  if (newlyDone.length > 0) {
    progress = { ...progress, done: [...progress.done, ...newlyDone] };
    s = put(s, progress);
    for (const o of newlyDone) events.push({ type: 'ObjectiveCompleted', mission: owner, objective: o });
  }
  // Shared objectives must all be done and, when the stage has routes, every required objective of one of them.
  const shared = stage.objectives.filter((o) => o.route === null && !o.optional);
  if (!shared.every((o) => objectiveStatus(content, s, progress, o).done)) return { state: s, progress, done: null };
  const lead = leadingRoute(content, s, progress, stage);
  if (lead !== null && !lead.complete) return { state: s, progress, done: null };
  const taken = lead?.id ?? null;
  const inPlay = (o: ObjectiveDef): boolean => o.route === null || o.route === taken;

  // Stage complete: carried goods count as done at this moment; optional leftovers are missed (routes not taken are simply dropped).
  for (const o of stage.objectives) if (inPlay(o) && !o.optional && o.kind === 'carry') events.push({ type: 'ObjectiveCompleted', mission: owner, objective: o.id });
  const missed = stage.objectives.filter((o) => inPlay(o) && o.optional && !objectiveStatus(content, s, progress, o).done).map((o) => o.id);
  return { state: s, progress, done: { route: taken, missed } };
}

/** A judged stage completes: its route's effects, then its own (shared by missions and electives). */
export function completeStage(content: Content, state: GameState, owner: string, stage: MissionStageDef, route: string | null, events: GameEvent[]): GameState {
  let s = state;
  if (route !== null) {
    events.push({ type: 'MissionRouteTaken', mission: owner, stage: stage.id, route });
    s = applyEffects(content, s, stage.routes.find((r) => r.id === route)!.effects, events);
  }
  events.push({ type: 'MissionStageCompleted', mission: owner, stage: stage.id });
  return applyEffects(content, s, stage.effects, events);
}

function advanceMission(content: Content, state: GameState, id: string, events: GameEvent[]): GameState {
  const def = content.missions.get(id)!;
  const stage = def.stages[state.missions.active[id]!.stage]!;
  const judged = judgeStage(content, state, id, stage, state.missions.active[id]!, (s, p) => withProgress(s, id, p), events);
  if (judged.done === null) return judged.state;
  const progress = judged.progress;
  let s = completeStage(content, judged.state, id, stage, judged.done.route, events);
  const nextStage = progress.stage + 1;
  if (nextStage < def.stages.length) {
    return withProgress(s, id, { ...freshProgress(progress.startedTick), stage: nextStage, missed: [...progress.missed, ...judged.done.missed] });
  }

  // Mission complete: rewards once, by id.
  const { [id]: _finished, ...rest } = s.missions.active;
  void _finished;
  // The next pin: a primary mission, else any other that is not a Lead (a Lead waits to be taken; M8-ENDGAME E1a).
  const pinnable = Object.keys(rest).sort().filter((m) => !onLead(content, s, m));
  const pinned = s.missions.pinned === id ? (pinnable.find((m) => content.missions.get(m)!.primary) ?? pinnable[0] ?? null) : s.missions.pinned;
  s = { ...s, missions: { active: rest, completed: [...s.missions.completed, id], pinned } };
  events.push({ type: 'MissionCompleted', mission: id });
  if (pinned !== state.missions.pinned) events.push({ type: 'MissionPinned', mission: pinned });
  return applyEffects(content, s, def.rewards, events);
}
