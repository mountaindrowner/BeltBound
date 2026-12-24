import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, MASTERY_DEFAULTS } from '../../src/content/load.ts';
import type { Content, MasteryDef, MasteryParamsDef, MasteryPartKind } from '../../src/domain/content-types.ts';
import { CHARTER_FLAG, goalFlag, hullsKnown, MINUTE_TICKS, partFlag, partStatus, stepMastery, SUMMARY_FLAG } from '../../src/domain/mastery.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { ContractState, GameEvent, GameState, StoredShip } from '../../src/domain/state.ts';
import { rawContent } from '../integration/helpers.ts';

/**
 * Mastery and the legacy record (M8-ENDGAME E1a, src/domain/mastery.ts; plan §4.4): every part kind false then true,
 * latching, silence before the charter and one summary after it, throughput across minutes (online only), and the
 * turnover and hull record from events. The goals are the plan's five, built here (content/mastery.json is empty
 * until B2) with small thresholds where the real ones would need hours.
 */
const base = bundledContent();
const params = (p: Partial<MasteryParamsDef> = {}): MasteryParamsDef => ({ ...MASTERY_DEFAULTS, ...p });
const part = (id: string, kind: MasteryPartKind, p: Partial<MasteryParamsDef> = {}) => ({ id, kind, params: params(p) });
const RELICS = ['landmark.graveyard.final-word', 'landmark.dazzle'];
const SPECIMENS = ['codex.shardling', 'codex.lurker'];
const MASTERY: MasteryDef = {
  goals: [
    { id: 'mastery.industrial', name: 'Industrial', parts: [part('throughput', 'throughput', { units: 6, minutes: 2 }), part('capital', 'capitalBuilt'), part('chain', 'supplyChain', { systems: 3 })] },
    { id: 'mastery.collector', name: 'Collector', parts: [part('known', 'hullsKnown'), part('half', 'hullsOwned', { permille: 500 }), part('all', 'hullsOwned', { permille: 1000 })] },
    { id: 'mastery.fleet', name: 'Fleet', parts: [part('tier-five', 'tierWin', { tier: 5, tag: 'battle' }), part('capital-recovered', 'capitalRecovered'), part('two-fronts', 'electiveWon', { elective: 'elective.two-fronts' })] },
    { id: 'mastery.explorer', name: 'Explorer', parts: [part('systems', 'sectorsSurveyed'), part('relic-sites', 'landmarksScanned'), part('catalogue', 'catalogue')] },
    { id: 'mastery.commerce', name: 'Commerce', parts: [part('bulk', 'highVolumeContract'), part('routes', 'profitableRoutes', { count: 2 }), part('turnover', 'turnover', { credits: 1000 })] },
  ],
  relicSites: RELICS,
  specimens: SPECIMENS,
};
const HIGH = 'contract.template.helix-volume';
const content = {
  ...base,
  mastery: MASTERY,
  contractTemplates: new Map([...base.contractTemplates].map(([k, t]) => [k, k === HIGH ? { ...t, volume: 'high' as const } : t])),
  // Only the tags matter to mastery (E1b's typed map; the rest of each elective is left out here).
  electives: new Map([['elective.arena', { tags: ['battle'] }], ['elective.two-fronts', { tags: ['defence'] }]]) as unknown as Content['electives'],
} as Content;
const goal = (id: string) => MASTERY.goals.find((g) => g.id === id)!;
const status = (s: GameState, g: string, p: string) => partStatus(content, s, goal(g), goal(g).parts.find((x) => x.id === p)!);

function finale(): GameState {
  const d = decodeSave(readFileSync('tests/fixtures/save-v38-finale-done-at-dock-nine.json', 'utf8'), base);
  if (!d.ok) throw new Error(d.detail);
  return d.value.state;
}
/** One mastery step on `after` with these events (`before` defaults to `after`). */
function step(after: GameState, events: GameEvent[] = [], online = true, before = after, c: Content = content): { s: GameState; events: GameEvent[] } {
  const out = [...events];
  const s = stepMastery(c, before, after, out, online);
  return { s, events: out.slice(events.length) };
}
const parked = (id: string, hullId: string, job: StoredShip['job'] = null): StoredShip => ({ id, hullId, name: id, fit: {}, fitVersion: 1, openedSpots: [], spotFees: {}, fireModes: {}, livery: 'livery.standard', hull: 1000, station: 'station.anchor.dock-nine', job });
const tradeJob = (profit: number): StoredShip['job'] => ({ order: { kind: 'trade', resource: 'resource.ferrite-plates', to: 'station.anchor.dock-nine' }, phase: 'outbound', ticks: 0, cargo: {}, recalled: false, profit });
const BATCH: GameEvent = { type: 'BatchFinished', site: 'site.anchor.first-claim', building: 'b', recipe: 'recipe.ferrite-plates' }; // 3 processed plates

describe('the legacy record', () => {
  it('turnover counts goods sold and contract pay, and nothing else', () => {
    const s = createNewGame(content);
    const events: GameEvent[] = [
      { type: 'Sold', station: 'x', resource: 'r', units: 1, credits: 100, fee: 6 },
      { type: 'FleetSold', ship: 'x', station: 'x', site: null, resource: 'r', units: 1, credits: 50 },
      { type: 'DockTraded', site: 'x', building: 'b', kind: 'sell', station: 'x', resource: 'r', units: 1, credits: 30 },
      { type: 'DockTraded', site: 'x', building: 'b', kind: 'buy', station: 'x', resource: 'r', units: 1, credits: 999 },
      { type: 'RockDelivered', station: 'x', rock: 'a', resource: 'r', units: 1, credits: 20, core: null },
      { type: 'ContractCompleted', contract: 'c', credits: 400, faction: 'f', reputation: 1 },
      { type: 'DroneSold', site: 'x', drone: 'd', resource: 'r', units: 1, credits: 5 },
      // Not turnover: a ship sale, an elective reward, a purchase.
      { type: 'ShipSold', ship: 'x', hull: 'h', credits: 9000, spotRefund: 0, modulesReturned: 0 },
      { type: 'ElectiveCompleted', elective: 'e', tier: 1, credits: 7000, goods: {}, firstClear: true },
      { type: 'Bought', station: 'x', resource: 'r', units: 1, credits: 77, fee: 0 } as GameEvent,
    ];
    expect(step(s, events).s.legacy.turnover).toBe(605);
  });

  it('records each hull once, with how it first came; a later way does not overwrite the first', () => {
    const s = createNewGame(content);
    expect(s.legacy.hulls).toEqual({ [s.hullId]: 'start' });
    const owned = { ...s, hangar: [parked('ship.instance.1', 'hull.union.burro'), parked('ship.instance.2', 'hull.union.forge-ark'), parked('ship.instance.3', 'hull.ragline.jackal'), parked('ship.instance.4', 'hull.vela.pipit')] };
    const { s: after } = step(owned, [
      { type: 'HullBought', ship: 'ship.instance.1', hull: 'hull.union.burro', credits: 1 },
      { type: 'HullManufactured', site: 'x', job: 'j', kind: 'build', hull: 'hull.union.forge-ark', ship: 'ship.instance.2', station: 'x', voucher: null },
      { type: 'WreckRecovered', landmark: 'l', ship: 'ship.instance.3', hull: 'hull.ragline.jackal', station: 'x', credits: 0 },
      { type: 'HullGranted', hull: 'hull.helix.wasp', ship: null, station: 'x', credits: 0 }, // nothing parked: not owned
      { type: 'HullBought', ship: 'ship.instance.9', hull: s.hullId, credits: 1 }, // already recorded as the start
    ]);
    expect(after.legacy.hulls).toEqual({ [s.hullId]: 'start', 'hull.union.burro': 'bought', 'hull.union.forge-ark': 'built', 'hull.ragline.jackal': 'recovered', 'hull.vela.pipit': 'granted' });
  });

  it('throughput: processed units per active minute, a streak of minutes at the bar, a short minute breaks it', () => {
    let s = createNewGame(content);
    const t0 = s.tick;
    // Minute 1: 6 plates (two batches) by its end: at the bar.
    s = step(s, [BATCH, BATCH]).s;
    expect(s.legacy.throughput).toEqual({ minuteStartTick: t0, units: 6, streak: 0 });
    s = step({ ...s, tick: t0 + MINUTE_TICKS }).s;
    expect(s.legacy.throughput).toEqual({ minuteStartTick: t0 + MINUTE_TICKS, units: 0, streak: 1 });
    // Minute 2: only 3: the streak breaks.
    s = step({ ...s, tick: t0 + MINUTE_TICKS + 5 }, [BATCH]).s;
    s = step({ ...s, tick: t0 + 2 * MINUTE_TICKS }).s;
    expect(s.legacy.throughput.streak).toBe(0);
    // Minutes 3 and 4 at the bar: two in a row, and the part latches.
    for (const m of [3, 4]) {
      s = step({ ...s, tick: t0 + (m - 1) * MINUTE_TICKS + 1 }, [BATCH, BATCH]).s;
      s = step({ ...s, tick: t0 + m * MINUTE_TICKS }).s;
    }
    expect(s.legacy.throughput.streak).toBe(2);
    expect(s.flags[partFlag('mastery.industrial', 'throughput')]).toBe(true);
  });

  it('offline catch-up does not count: its batches add nothing and its clock closes no minute', () => {
    const s = createNewGame(content);
    const off = step({ ...s, tick: s.tick + 3 * MINUTE_TICKS }, [BATCH, BATCH, BATCH], false).s;
    expect(off.legacy.throughput).toEqual(s.legacy.throughput);
    // Back online after a long gap: every empty minute passed breaks the streak.
    const gap = step({ ...s, legacy: { ...s.legacy, throughput: { minuteStartTick: s.tick, units: 9, streak: 4 } }, tick: s.tick + 3 * MINUTE_TICKS }).s;
    expect(gap.legacy.throughput).toEqual({ minuteStartTick: s.tick + 3 * MINUTE_TICKS, units: 0, streak: 0 });
  });

  it('with no goals in content the record is the only change: no flags, no events', () => {
    const none: Content = { ...base, mastery: { goals: [], relicSites: [], specimens: [] } };
    const s = createNewGame(none);
    const { s: after, events } = step({ ...s, flags: { ...s.flags, [CHARTER_FLAG]: true } }, [{ type: 'Sold', station: 'x', resource: 'r', units: 1, credits: 10, fee: 0 }], true, s, none);
    expect(after.legacy.turnover).toBe(10);
    expect(after.flags[SUMMARY_FLAG]).toBeUndefined();
    expect(events).toEqual([]);
    // And a step with nothing to record returns the very same state.
    expect(stepMastery(none, s, s, [], true)).toBe(s);
  });
});

describe('every mastery part, false then true', () => {
  const fin = finale();

  it('Industrial: capital (class C, own yard, no voucher), chain (claims in three systems hauled or routed)', () => {
    expect(status(fin, 'mastery.industrial', 'capital').done).toBe(false);
    const built: GameEvent = { type: 'HullManufactured', site: 'x', job: 'j', kind: 'build', hull: 'hull.union.forge-ark', ship: 's', station: 'x', voucher: null };
    expect(step(fin, [{ ...built, voucher: 'voucher.x' }]).s.flags[partFlag('mastery.industrial', 'capital')]).toBeUndefined();
    expect(step(fin, [{ ...built, hull: 'hull.union.mule' }]).s.flags[partFlag('mastery.industrial', 'capital')]).toBeUndefined();
    expect(step(fin, [{ ...built, kind: 'restore' }]).s.flags[partFlag('mastery.industrial', 'capital')]).toBeUndefined();
    expect(step(fin, [built]).s.flags[partFlag('mastery.industrial', 'capital')]).toBe(true);

    const first = fin.colonies[0]!;
    const three = { ...fin, colonies: [first, { ...first, id: 'colony.2', site: 'site.kepler.ore-crown' }, { ...first, id: 'colony.3', site: 'site.red-meridian.forge-shelf' }] };
    expect(status(three, 'mastery.industrial', 'chain')).toEqual({ done: false, have: 0, need: 3 });
    const haul = (site: string, recalled = false): StoredShip => parked(`ship.h.${site}`, 'hull.union.mule', { order: { kind: 'haul', resource: 'resource.ferrite-plates', site }, phase: 'outbound', ticks: 0, cargo: {}, recalled, profit: 0 });
    const routed = { ...three.colonies[2]!, buildings: three.colonies[2]!.buildings.map((b, i) => (i === 0 ? { ...b, route: { resource: 'r', station: 'x', units: 1 } as never } : b)) };
    const two = { ...three, hangar: [haul('site.anchor.first-claim'), haul('site.kepler.ore-crown', true)] };
    expect(status(two, 'mastery.industrial', 'chain').have).toBe(1); // a recalled order is not standing
    const all = { ...three, hangar: [haul('site.anchor.first-claim'), haul('site.kepler.ore-crown')], colonies: [three.colonies[0]!, three.colonies[1]!, routed] };
    expect(status(all, 'mastery.industrial', 'chain').done).toBe(true);
  });

  it('Collector: known, half and all of the catalogue', () => {
    const s = createNewGame(content);
    const size = content.hulls.size;
    expect(status(s, 'mastery.collector', 'known')).toMatchObject({ done: false, need: size });
    expect(hullsKnown(content, s).has(s.hullId)).toBe(true);
    const ids = [...content.hulls.keys()];
    const half = { ...s, legacy: { ...s.legacy, hulls: Object.fromEntries(ids.slice(0, Math.ceil(size / 2)).map((h) => [h, 'bought' as const])) } };
    expect(status(half, 'mastery.collector', 'half').done).toBe(true);
    expect(status(half, 'mastery.collector', 'all').done).toBe(false);
    const every = { ...s, legacy: { ...s.legacy, hulls: Object.fromEntries(ids.map((h) => [h, 'bought' as const])) } };
    expect(status(every, 'mastery.collector', 'all').done).toBe(true);
    expect(status(every, 'mastery.collector', 'known').done).toBe(true);
  });

  it('Fleet: a tier five battle win, a capital wreck towed home, a named elective won', () => {
    const s = createNewGame(content);
    for (const p of ['tier-five', 'capital-recovered', 'two-fronts']) expect(status(s, 'mastery.fleet', p).done, p).toBe(false);
    const rec = (id: string, bestTier: number) => ({ [id]: { runs: 1, wins: 1, bestTier, firstClears: [bestTier] } });
    expect(status({ ...s, electives: { active: null, record: rec('elective.arena', 4) } }, 'mastery.fleet', 'tier-five').done).toBe(false);
    expect(status({ ...s, electives: { active: null, record: rec('elective.two-fronts', 5) } }, 'mastery.fleet', 'tier-five').done).toBe(false); // not tagged battle
    expect(status({ ...s, electives: { active: null, record: rec('elective.arena', 5) } }, 'mastery.fleet', 'tier-five').done).toBe(true);
    expect(status({ ...s, electives: { active: null, record: rec('elective.two-fronts', 1) } }, 'mastery.fleet', 'two-fronts').done).toBe(true);
    expect(status({ ...s, flags: { ...s.flags, 'recovered.landmark.dazzle': true } }, 'mastery.fleet', 'capital-recovered').done).toBe(false); // a Jackal: class M
    expect(status({ ...s, flags: { ...s.flags, 'recovered.landmark.graveyard.open-hand': true } }, 'mastery.fleet', 'capital-recovered').done).toBe(true);
  });

  it('Explorer: every sector with a landmark surveyed, the relic sites scanned, the specimens catalogued', () => {
    const s = createNewGame(content);
    const sectors = [...content.sectors.values()].filter((x) => x.landmarks.length > 0);
    expect(status(s, 'mastery.explorer', 'systems')).toEqual({ done: false, have: 0, need: sectors.length });
    const scanned = Object.fromEntries(sectors.map((x) => [`scanned.${x.landmarks.find((l) => l.showWith === null)!.id}`, true as const]));
    expect(status({ ...s, flags: { ...s.flags, ...scanned } }, 'mastery.explorer', 'systems').done).toBe(true);
    expect(status({ ...s, flags: { ...s.flags, [`scanned.${RELICS[0]}`]: true } }, 'mastery.explorer', 'relic-sites')).toEqual({ done: false, have: 1, need: 2 });
    expect(status({ ...s, flags: { ...s.flags, ...Object.fromEntries(RELICS.map((l) => [`scanned.${l}`, true as const])) } }, 'mastery.explorer', 'relic-sites').done).toBe(true);
    expect(status({ ...s, flags: { ...s.flags, [SPECIMENS[0]!]: true } }, 'mastery.explorer', 'catalogue').done).toBe(false);
    expect(status({ ...s, flags: { ...s.flags, [SPECIMENS[0]!]: true, [SPECIMENS[1]!]: true } }, 'mastery.explorer', 'catalogue').done).toBe(true);
  });

  it('Commerce: a high-volume contract completed, profitable routes standing at once, turnover', () => {
    const s = createNewGame(content);
    const contract = (template: string): ContractState => ({ id: 'contract.1', template, station: 'x', terms: { kind: 'survey', sector: 'x', landmark: 'x' } as never, reward: 1, reputation: 0, progress: 0 });
    const done: GameEvent = { type: 'ContractCompleted', contract: 'contract.1', credits: 1, faction: 'f', reputation: 0 };
    const before = (template: string): GameState => ({ ...s, contracts: { ...s.contracts, accepted: [contract(template)] } });
    expect(step(s, [done], true, before('contract.template.ore-order')).s.flags[partFlag('mastery.commerce', 'bulk')]).toBeUndefined();
    expect(step(s, [done], true, before(HIGH)).s.flags[partFlag('mastery.commerce', 'bulk')]).toBe(true);
    const routes = (...profits: number[]): GameState => ({ ...s, hangar: profits.map((p, i) => parked(`ship.instance.${i + 1}`, 'hull.union.mule', tradeJob(p))) });
    expect(status(routes(10, 0), 'mastery.commerce', 'routes').done).toBe(false);
    expect(status(routes(10, -5, 3), 'mastery.commerce', 'routes').done).toBe(true);
    expect(status({ ...s, legacy: { ...s.legacy, turnover: 999 } }, 'mastery.commerce', 'turnover').done).toBe(false);
    expect(status({ ...s, legacy: { ...s.legacy, turnover: 1000 } }, 'mastery.commerce', 'turnover').done).toBe(true);
  });
});

describe('latching and the charter', () => {
  it('before the charter parts latch silently; the charter brings one summary; after it parts and goals speak', () => {
    const fresh = createNewGame(content);
    const s0 = { ...fresh, legacy: { ...fresh.legacy, turnover: 2000 } };
    const quiet = step(s0);
    expect(quiet.s.flags[partFlag('mastery.commerce', 'turnover')]).toBe(true);
    expect(quiet.events).toEqual([]);
    const chartered = step({ ...quiet.s, flags: { ...quiet.s.flags, [CHARTER_FLAG]: true } });
    expect(chartered.events).toEqual([{ type: 'MasterySummary', parts: [partFlag('mastery.commerce', 'turnover')] }]);
    expect(chartered.s.flags[SUMMARY_FLAG]).toBe(true);
    // Only once.
    expect(step(chartered.s).events).toEqual([]);
    // Now a part speaks as it latches, and the goal when its third part does.
    const routes = { ...chartered.s, hangar: [parked('ship.instance.1', 'hull.union.mule', tradeJob(5)), parked('ship.instance.2', 'hull.union.mule', tradeJob(7))] };
    const loud = step(routes);
    expect(loud.events).toEqual([{ type: 'MasteryPartDone', goal: 'mastery.commerce', part: 'routes' }]);
    const c = { ...loud.s, contracts: { ...loud.s.contracts, accepted: [{ id: 'contract.9', template: HIGH, station: 'x', terms: {} as never, reward: 1, reputation: 0, progress: 0 }] } };
    const bulk = step(loud.s, [{ type: 'ContractCompleted', contract: 'contract.9', credits: 1, faction: 'f', reputation: 0 }], true, c);
    expect(bulk.events.filter((e) => e.type.startsWith('Mastery'))).toEqual([{ type: 'MasteryPartDone', goal: 'mastery.commerce', part: 'bulk' }, { type: 'MasteryGoalDone', goal: 'mastery.commerce' }]);
    expect(bulk.s.flags[goalFlag('mastery.commerce')]).toBe(true);
    // A latched part stays done when what met it goes away (the routes stand down).
    const after = { ...bulk.s, hangar: [] };
    expect(status(after, 'mastery.commerce', 'routes').done).toBe(true);
    expect(step(after).events).toEqual([]);
  });

  it('the charter set with nothing done: the summary flag is set and nothing is said', () => {
    const s = createNewGame(content);
    const r = step({ ...s, flags: { ...s.flags, [CHARTER_FLAG]: true } });
    expect(r.events).toEqual([]);
    expect(r.s.flags[SUMMARY_FLAG]).toBe(true);
  });

  it('a migrated save already past the charter (the v38 finale) gets its summary once on its first step', () => {
    const fin = finale();
    expect(fin.flags[SUMMARY_FLAG]).toBeUndefined();
    const r = step(fin);
    expect(r.s.flags[SUMMARY_FLAG]).toBe(true);
    expect(r.events.filter((e) => e.type === 'MasteryPartDone')).toEqual([]);
  });
});

describe('content/mastery.json', () => {
  it('the shipped file holds the plan’s five goals (B2) and is valid; the loader fills the draft numbers and refuses bad goals', () => {
    expect(base.mastery.goals.map((g) => [g.id, g.parts.map((p) => p.kind)])).toEqual([
      ['mastery.industrial', ['throughput', 'capitalBuilt', 'supplyChain']],
      ['mastery.collector', ['hullsKnown', 'hullsOwned', 'hullsOwned']],
      ['mastery.fleet', ['tierWin', 'capitalRecovered', 'electiveWon']],
      ['mastery.explorer', ['sectorsSurveyed', 'landmarksScanned', 'catalogue']],
      ['mastery.commerce', ['highVolumeContract', 'profitableRoutes', 'turnover']],
    ]);
    expect([base.mastery.relicSites.length, base.mastery.specimens.length]).toEqual([6, 6]);
    const load = (mastery: unknown): Content => loadContent({ ...rawContent(), mastery });
    const bad = (mastery: unknown): boolean => {
      try {
        load(mastery);
        return false;
      } catch {
        return true;
      }
    };
    const parts = [{ id: 'throughput', kind: 'throughput' }, { id: 'capital', kind: 'capitalBuilt' }, { id: 'chain', kind: 'supplyChain', params: { systems: 2 } }];
    const goal = { id: 'mastery.industrial', name: 'Industrial', parts };
    const loaded = load({ goals: [goal], relicSites: RELICS, specimens: SPECIMENS });
    expect(loaded.mastery.goals[0]!.parts[0]!.params).toEqual(MASTERY_DEFAULTS);
    expect(loaded.mastery.goals[0]!.parts[2]!.params.systems).toBe(2);
    expect(bad({ goals: [{ ...goal, parts: parts.slice(0, 2) }] })).toBe(true); // three parts each
    expect(bad({ goals: Array.from({ length: 6 }, (_, i) => ({ ...goal, id: `mastery.g${i}` })) })).toBe(true); // at most five
    expect(bad({ goals: [goal, goal] })).toBe(true); // duplicate goal
    expect(bad({ goals: [{ ...goal, parts: [parts[0], parts[0], parts[1]] }] })).toBe(true); // duplicate part
    expect(bad({ goals: [{ ...goal, parts: [{ id: 'x', kind: 'teleport' }, parts[1], parts[2]] }] })).toBe(true);
    expect(bad({ goals: [{ ...goal, parts: [{ id: 'x', kind: 'electiveWon' }, parts[1], parts[2]] }] })).toBe(true); // names no elective
    expect(bad({ goals: [{ ...goal, parts: [{ id: 'x', kind: 'turnover', params: { credits: -5 } }, parts[1], parts[2]] }] })).toBe(true);
    expect(bad({ goals: [{ ...goal, parts: [{ id: 'x', kind: 'turnover', params: { speed: 5 } }, parts[1], parts[2]] }] })).toBe(true);
    expect(bad({ goals: [], relicSites: ['landmark.nowhere'] })).toBe(true);
    expect(bad({ goals: [], specimens: ['codex.nothing'] })).toBe(true);
    expect(bad({ goals: [], relicSites: [RELICS[0], RELICS[0]] })).toBe(true);
  });
});
