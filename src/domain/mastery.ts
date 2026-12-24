import { SIM_HZ } from './clock.ts';
import { siteOf } from './colony.ts';
import type { Content, LandmarkDef, MasteryGoalDef, MasteryPartDef } from './content-types.ts';
import { catalogueCount } from './fauna.ts';
import { landmarkShown } from './world.ts';
import { MAX_CREDITS, type GameEvent, type GameState, type HullSource, type LegacyState } from './state.ts';

/**
 * Mastery and the legacy record (M8-ENDGAME E1a; docs/design/endgame-side-quests-2026-12.md §4.4, §9 "Code
 * contracts"). Five goals of three parts from content/mastery.json. Every part is measured by `partStatus` (the
 * Journal's Charter cards read the same numbers through src/application/selectors.ts) and latches a flag
 * `mastery.<goal>.<part>` the first time it is met; a goal latches `mastery.<goal>` when its three parts are done.
 *
 * The legacy record (`GameState.legacy`) keeps what no other state does, fed by this step's events:
 * - `hulls`: each hull you have ever owned, with how you first got it (bought, built, restored, contracted, captured,
 *   recovered, granted, given; `start` for the first ship; `before-v39` for what a migrated save already held);
 * - `turnover`: credits received for goods (hold sales, fleet sales, trade-dock sales, drone sales, whole rocks) and
 *   contract pay; never mission or elective rewards, never ship sales;
 * - `throughput`: processed units out of finished batches in the current active minute (1,800 online ticks), and how
 *   many minutes in a row met the bar. Only online steps feed it: the closed-game catch-up (src/domain/offline.ts)
 *   never calls this, and its clock does not move, so a minute spans active play only.
 *
 * Before the charter (`charter.endgame`) parts latch silently; the first step after it latches what is due and says
 * so once (`MasterySummary`, flag `mastery.summary`); after that each part and goal says so as it latches. With no
 * goals in content nothing latches, and the record is the only change: it touches no rule.
 */

export const CHARTER_FLAG = 'charter.endgame';
export const SUMMARY_FLAG = 'mastery.summary';
/** An active minute, in ticks. */
export const MINUTE_TICKS = 60 * SIM_HZ;

export const partFlag = (goal: string, part: string): string => `mastery.${goal.replace(/^mastery\./, '')}.${part}`;
export const goalFlag = (goal: string): string => `mastery.${goal.replace(/^mastery\./, '')}`;

export interface PartStatus {
  readonly done: boolean;
  readonly have: number;
  readonly need: number;
}

/** The system a colony's claim lies in. */
function systemOfSite(content: Content, site: string): string | null {
  for (const sector of content.sectors.values()) if (sector.claimSites.some((c) => c.id === site)) return sector.system;
  return null;
}

/** What partStatus reads from content alone, worked out once per content (a pure cache: content never changes). */
interface MasteryStatics {
  /** Every station hull for sale, by the station whose market memory shows it. */
  readonly stationHulls: readonly { readonly station: string; readonly hulls: readonly string[] }[];
  /** Each sector with landmarks: its landmarks and their scan flags. */
  readonly surveyed: readonly (readonly { readonly landmark: LandmarkDef; readonly scanned: string }[])[];
  /** Recoverable wrecks: their recovered flag and the class of the hull they give. */
  readonly recoverable: readonly { readonly flag: string; readonly hullClass: string | undefined }[];
  readonly relicFlags: readonly string[];
}
const STATICS = new WeakMap<Content, MasteryStatics>();
function statics(content: Content): MasteryStatics {
  let m = STATICS.get(content);
  if (m === undefined) {
    const sectors = [...content.sectors.values()];
    m = {
      stationHulls: sectors.flatMap((sector) => sector.stations.map((st) => ({ station: st.id, hulls: st.hangar }))),
      surveyed: sectors.filter((s) => s.landmarks.length > 0).map((s) => s.landmarks.map((l) => ({ landmark: l, scanned: `scanned.${l.id}` }))),
      recoverable: sectors.flatMap((sector) => sector.landmarks.filter((l) => l.recover !== null).map((l) => ({ flag: `recovered.${l.id}`, hullClass: content.hulls.get(l.recover!.hull)?.class }))),
      relicFlags: content.mastery.relicSites.map((l) => `scanned.${l}`),
    };
    STATICS.set(content, m);
  }
  return m;
}

/** Hulls known (Collector `known`): owned now or ever, and every hull for sale at a station whose market you remember. */
export function hullsKnown(content: Content, state: GameState): ReadonlySet<string> {
  const known = new Set<string>([state.hullId, ...state.hangar.map((s) => s.hullId), ...Object.keys(state.legacy.hulls)]);
  for (const st of statics(content).stationHulls) if (state.marketMemory[st.station] !== undefined) for (const h of st.hulls) known.add(h);
  return new Set([...known].filter((h) => content.hulls.has(h)));
}

/** Claims in distinct systems with a standing haul order to them or a running trade-dock route (Industrial `chain`). */
export function supplySystems(content: Content, state: GameState): number {
  const systems = new Set<string>();
  for (const colony of state.colonies) {
    const hauled = state.hangar.some((sh) => sh.job !== null && !sh.job.recalled && sh.job.order.kind === 'haul' && sh.job.order.site === colony.site);
    const routed = colony.buildings.some((b) => b.route !== null);
    const system = systemOfSite(content, siteOf(content, colony).id);
    if ((hauled || routed) && system !== null) systems.add(system);
  }
  return systems.size;
}

/** How far a part is now. Event parts (capital build, bulk contract) are 0 of 1 until their flag latches. */
export function partStatus(content: Content, state: GameState, goal: MasteryGoalDef, part: MasteryPartDef): PartStatus {
  const p = part.params;
  const latched = state.flags[partFlag(goal.id, part.id)] === true;
  const of = (have: number, need: number): PartStatus => ({ done: latched || (need > 0 && have >= need), have: latched ? Math.max(have, need) : Math.min(have, need), need });
  switch (part.kind) {
    case 'throughput':
      return of(state.legacy.throughput.streak, p.minutes);
    case 'capitalBuilt':
    case 'highVolumeContract':
      return of(latched ? 1 : 0, 1);
    case 'supplyChain':
      return of(supplySystems(content, state), p.systems);
    case 'hullsKnown':
      return of(hullsKnown(content, state).size, content.hulls.size);
    case 'hullsOwned':
      return of(Object.keys(state.legacy.hulls).filter((h) => content.hulls.has(h)).length, Math.ceil((content.hulls.size * p.permille) / 1000));
    case 'tierWin': {
      // The elective's tags from content (M8-ENDGAME E1b's typed map).
      const won = Object.entries(state.electives.record).some(([id, r]) => r.wins > 0 && r.bestTier >= p.tier && ((content.electives.get(id)?.tags as readonly string[] | undefined)?.includes(p.tag) ?? false));
      return of(won ? 1 : 0, 1);
    }
    case 'capitalRecovered': {
      const found = statics(content).recoverable.some((r) => r.hullClass === p.hullClass && state.flags[r.flag] === true);
      return of(found ? 1 : 0, 1);
    }
    case 'electiveWon':
      return of((state.electives.record[p.elective ?? '']?.wins ?? 0) > 0 ? 1 : 0, 1);
    case 'sectorsSurveyed': {
      const sectors = statics(content).surveyed;
      const surveyed = sectors.filter((ls) => ls.some((l) => state.flags[l.scanned] === true && landmarkShown(l.landmark, state))).length;
      return of(surveyed, sectors.length);
    }
    case 'landmarksScanned':
      return of(statics(content).relicFlags.filter((f) => state.flags[f] === true).length, content.mastery.relicSites.length);
    case 'catalogue':
      return of(content.mastery.specimens.length === 0 ? 0 : catalogueCount(content, state, content.mastery.specimens), content.mastery.specimens.length);
    case 'profitableRoutes':
      return of(state.hangar.filter((sh) => sh.job !== null && sh.job.order.kind === 'trade' && sh.job.profit > 0).length, p.count);
    case 'turnover':
      return of(state.legacy.turnover, p.credits);
  }
}

/** Did this step's events meet an event part (capital build without a voucher, a bulk contract)? */
function eventMet(content: Content, before: GameState, part: MasteryPartDef, events: readonly GameEvent[]): boolean {
  if (part.kind === 'capitalBuilt') return events.some((e) => e.type === 'HullManufactured' && e.kind === 'build' && e.voucher === null && content.hulls.get(e.hull)?.class === part.params.hullClass);
  if (part.kind === 'highVolumeContract') {
    return events.some((e) => {
      if (e.type !== 'ContractCompleted') return false;
      const c = before.contracts.accepted.find((x) => x.id === e.contract);
      return c !== undefined && content.contractTemplates.get(c.template)?.volume === 'high';
    });
  }
  return false;
}

const HULL_SOURCE: Partial<Record<GameEvent['type'], HullSource>> = { HullBought: 'bought', HullContracted: 'contracted', ShipCaptured: 'captured', EnemySurrendered: 'captured', WreckRecovered: 'recovered', HullGiven: 'given' };

/** The legacy record after this step's events (`online`: a live step, which alone feeds throughput). */
export function noteLegacy(content: Content, before: LegacyState, state: GameState, events: readonly GameEvent[], online: boolean, throughputNeed: number): LegacyState {
  let hulls = before.hulls;
  const own = (hull: string, source: HullSource): void => {
    if (hulls[hull] === undefined) hulls = { ...hulls, [hull]: source };
  };
  let turnover = before.turnover;
  let units = 0;
  for (const e of events) {
    const source = HULL_SOURCE[e.type];
    if (source !== undefined && 'hull' in e && typeof e.hull === 'string') own(e.hull, source);
    if (e.type === 'HullManufactured') own(e.hull, e.kind === 'restore' ? 'restored' : 'built');
    if (e.type === 'HullGranted' && e.ship !== null) own(e.hull, 'granted');
    if (e.type === 'Sold' || e.type === 'FleetSold' || e.type === 'RockDelivered' || e.type === 'ContractCompleted' || e.type === 'DroneSold' || (e.type === 'DockTraded' && e.kind === 'sell')) turnover = Math.min(MAX_CREDITS, turnover + e.credits);
    if (online && e.type === 'BatchFinished') {
      const recipe = content.recipes.get(e.recipe);
      for (const [r, n] of Object.entries(recipe?.outputs ?? {})) if (content.resources.get(r)?.kind === 'processed') units += n;
    }
  }
  // A hull owned now that no event named (a safety net, so the record never misses one): the gift route.
  for (const h of [state.hullId, ...state.hangar.map((s) => s.hullId)]) own(h, 'granted');
  let { minuteStartTick, streak } = before.throughput;
  let minuteUnits = before.throughput.units + units;
  if (online) {
    // Close every minute the clock has passed; a minute with nothing in it breaks the streak like a short one.
    while (state.tick - minuteStartTick >= MINUTE_TICKS) {
      streak = minuteUnits >= throughputNeed ? streak + 1 : 0;
      minuteUnits = 0;
      minuteStartTick += MINUTE_TICKS;
    }
  }
  const throughput = minuteStartTick === before.throughput.minuteStartTick && minuteUnits === before.throughput.units && streak === before.throughput.streak ? before.throughput : { minuteStartTick, units: minuteUnits, streak };
  if (hulls === before.hulls && turnover === before.turnover && throughput === before.throughput) return before;
  return { turnover, throughput, hulls };
}

/**
 * The mastery step, after a command or a world tick: update the legacy record from the step's events, then latch every
 * part and goal now met (events only once the charter is set; see the header). Pure; returns `after` untouched when
 * nothing changed.
 */
export function stepMastery(content: Content, before: GameState, after: GameState, events: GameEvent[], online: boolean): GameState {
  const throughputNeed = content.mastery.goals.flatMap((g) => g.parts).find((p) => p.kind === 'throughput')?.params.units ?? 100;
  const legacy = noteLegacy(content, after.legacy, after, events, online, throughputNeed);
  let s = legacy === after.legacy ? after : { ...after, legacy };
  if (content.mastery.goals.length === 0) return s;
  const loud = s.flags[CHARTER_FLAG] === true && s.flags[SUMMARY_FLAG] === true;
  const flags: Record<string, true> = {};
  const said: GameEvent[] = [];
  const latchedNow: string[] = [];
  for (const goal of content.mastery.goals) {
    if (s.flags[goalFlag(goal.id)] === true) continue;
    let all = true;
    for (const part of goal.parts) {
      const key = partFlag(goal.id, part.id);
      if (s.flags[key] === true) continue;
      if (eventMet(content, before, part, events) || partStatus(content, s, goal, part).done) {
        flags[key] = true;
        latchedNow.push(key);
        if (loud) said.push({ type: 'MasteryPartDone', goal: goal.id, part: part.id });
      } else all = false;
    }
    if (all) {
      flags[goalFlag(goal.id)] = true;
      latchedNow.push(goalFlag(goal.id));
      if (loud) said.push({ type: 'MasteryGoalDone', goal: goal.id });
    }
  }
  if (latchedNow.length > 0) s = { ...s, flags: { ...s.flags, ...flags } };
  if (s.flags[CHARTER_FLAG] === true && s.flags[SUMMARY_FLAG] !== true) {
    // The charter is set: what was counted silently is summed up once (nothing to say, nothing said).
    const parts = content.mastery.goals.flatMap((g) => g.parts.filter((p) => s.flags[partFlag(g.id, p.id)] === true).map((p) => partFlag(g.id, p.id)));
    s = { ...s, flags: { ...s.flags, [SUMMARY_FLAG]: true } };
    if (parts.length > 0) said.push({ type: 'MasterySummary', parts });
  }
  events.push(...said);
  return s;
}
