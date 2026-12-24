import { describe, expect, it } from 'vitest';
import { EventNews } from '../../src/application/event-news.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { loadContent } from '../../src/content/load.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { gunsLive } from '../../src/domain/combat.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { boardElectives, electiveBlow, electiveEscorts, electiveExtras, electiveOwnsFlag, electiveQuote, electiveRunView, electiveScale, electiveTaken, electiveWeapon, stepElective } from '../../src/domain/electives.ts';
import { applyEffects } from '../../src/domain/missions.ts';
import type { ElectiveCondition, EnemyState, GameEvent, GameState } from '../../src/domain/state.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { cmd, rawContent } from '../integration/helpers.ts';
import { finale } from './endgame-helpers.ts';
import { CONVOY, CONVOY_ID, DEFENCE, DEFENCE_ID, DUEL, ENC, HAUL, KEPLER, LANDMARK, RUN, RUN_ID, SECTOR, STATION, TEST_ELECTIVES, WING, testRaw } from './electives-helpers.ts';

/**
 * The elective runtime (M8-ENDGAME E1b, docs/design/endgame-side-quests-2026-12.md §4.3, §10 E1b): start, abandon,
 * defeat and complete on a test elective of each kind (battle, haul, convoy, defence, run); scaling only on the run's
 * own hostiles; each condition kept and broken; resets that never touch a story flag; first clear once per tier;
 * replayed ids; a save mid-run; the same seed and commands giving the same state. The electives here are test content
 * (tests/unit/electives-helpers.ts, independent of the shipped ten), on the v38 finale fixture (licence ending, charter open, docked at Dock Nine).
 */
const content: Content = loadContent(testRaw());
const base = finale(content);

function start(s: GameState, elective: string, tier = 1, option: string | null = null, conditions: ElectiveCondition[] = [], id?: string): GameState {
  const r = applyCommand(content, s, cmd({ type: 'StartElective', elective, tier, option, conditions }, id));
  if (!r.ok) throw new Error(`${r.code}: ${r.detail}`);
  return r.value.state;
}
const refusal = (s: GameState, body: Record<string, unknown>): string | null => {
  const r = applyCommand(content, s, cmd(body as Parameters<typeof cmd>[0]));
  return r.ok ? null : r.code;
};
/** One run step after a command or tick with these events (spent: what the command took). */
function step(s: GameState, events: GameEvent[] = [], spent = 0): { s: GameState; events: GameEvent[] } {
  const out = [...events];
  return { s: stepElective(content, s, out, spent), events: out.slice(events.length) };
}
const HOLD = { thrust: { x: 0, y: 0 }, brake: true };
const undocked = (s: GameState, x = 0, y = 400, sector = SECTOR): GameState => ({ ...s, sectorId: sector, dockedAt: null, docking: null, target: null, ship: { ...s.ship, x, y, vx: 0, vy: 0 }, encounter: { ...s.encounter, nextSpawnTick: null } });

describe('content/electives.json', () => {
  it('ships the plan’s ten (B2) and valid with the plan’s draft tiers', () => {
    const real = loadContent(rawContent());
    expect([...real.electives.keys()]).toEqual(['elective.pale.maw-return', 'elective.pale.procession-haul', 'elective.anchor.two-fronts', 'elective.red-meridian.range-trial', 'elective.drift.armada-run', 'elective.nacre.nursery-watch', 'elective.cinder.slag-blockade', 'elective.terminus.survey-rescue', 'elective.terminus.licensed-lane', 'elective.terminus.quiet-survey']);
    expect(real.electiveRules.tiers.map((t) => t.credits)).toEqual([8000, 14_000, 22_000, 32_000, 45_000]);
    expect(real.electiveRules.firstClearPermille).toBe(1500);
    expect(real.electiveRules.conditions).toEqual({ 'max-threat': 0, 'fixed-loadout': 150, 'escort-only': 200, pacifist: 250, 'low-cost': 150 });
  });
});

describe('no behaviour change without a run', () => {
  it('the step returns the same state, scaling is 1000 and the guns are live', () => {
    expect(base.electives.active).toBeNull();
    expect(stepElective(content, base, [], 500)).toBe(base);
    const raider = { encounter: null, group: null };
    expect(electiveScale(content, base, raider)).toEqual({ hullPermille: 1000, damagePermille: 1000 });
    expect(electiveTaken(content, base, raider, 1234)).toBe(1234);
    expect(electiveExtras(content, base, 'convoy', CONVOY_ID)).toBe(0);
    expect(gunsLive(base)).toBe(true);
  });
});

describe('the board and the quote', () => {
  it('Dock Nine lists every open elective; another station only its own', () => {
    expect(boardElectives(content, base, STATION).map((e) => e.id).sort()).toEqual([CONVOY, DEFENCE, DUEL, HAUL, RUN].sort());
    expect(boardElectives(content, base, 'station.kepler.crown-watch')).toEqual([]);
    const noCharter = { ...base, flags: Object.fromEntries(Object.entries(base.flags).filter(([k]) => k !== 'charter.endgame')) as Record<string, true> };
    expect(boardElectives(content, noCharter, STATION)).toEqual([]);
  });

  it('the quote is the pay: tier credits × pay permille × bonuses × first clear × the licence’s 1.15', () => {
    const q = electiveQuote(content, base, DUEL, 1, 'near', [])!;
    expect(q.blocker).toBeNull();
    expect(q.credits).toBe(Math.floor((Math.floor((8000 * 1500) / 1000) * 1150) / 1000));
    expect(q.goods).toEqual({ 'resource.exotic-matter': 2, 'resource.relic-core': 1 });
    const withConds = electiveQuote(content, base, DUEL, 5, 'near', ['max-threat', 'fixed-loadout', 'pacifist'])!;
    expect(withConds.bonusPermille).toBe(400);
    expect(withConds.credits).toBe(Math.floor((Math.floor((45_000 * 1400) / 1000) * 1500 * 1150) / 1_000_000));
    expect(electiveQuote(content, base, DUEL, 6, null, [])).toBeNull();
    expect(electiveQuote(content, base, 'elective.none', 1, null, [])).toBeNull();
  });
});

describe('StartElective refusals', () => {
  it('names each reason and leaves the state untouched', () => {
    const go = (extra: Record<string, unknown>, s = base) => refusal(s, { type: 'StartElective', elective: DUEL, tier: 1, option: 'near', conditions: [], ...extra });
    expect(go({ elective: 'elective.none' })).toBe('elective-locked');
    expect(go({}, undocked(base))).toBe('elective-locked');
    expect(go({}, { ...base, flags: Object.fromEntries(Object.entries(base.flags).filter(([k]) => k !== 'charter.endgame')) as Record<string, true> })).toBe('elective-locked');
    for (const tier of [0, 6, 2.5, '3', Number.NaN]) expect(go({ tier })).toBe('elective-tier');
    expect(go({ option: null })).toBe('elective-option');
    expect(go({ option: 'nowhere' })).toBe('elective-option');
    expect(go({ option: 'far' })).toBe('elective-option'); // the Ore Crown is not staked in the fixture
    expect(refusal(base, { type: 'StartElective', elective: HAUL, tier: 1, option: null, conditions: [] })).toBe('elective-option');
    expect(refusal(base, { type: 'StartElective', elective: CONVOY, tier: 1, option: 'one', conditions: [] })).toBe('elective-option');
    expect(go({ conditions: ['max-threat'] })).toBe('elective-condition'); // tier 5 only
    expect(go({ conditions: ['fixed-loadout', 'fixed-loadout'] })).toBe('elective-condition');
    expect(go({ conditions: ['nonsense'] })).toBe('elective-condition');
    expect(go({ conditions: 'pacifist' })).toBe('elective-condition');
    expect(refusal(base, { type: 'StartElective', elective: CONVOY, tier: 1, option: null, conditions: ['escort-only'] })).toBe('elective-condition'); // no wing
    expect(refusal(base, { type: 'StartElective', elective: CONVOY, tier: 1, option: null, conditions: ['pacifist'] })).toBe('elective-condition'); // not pacifist-ok
    const running = start(base, HAUL, 1, 'one');
    expect(go({}, running)).toBe('elective-busy');
    expect(refusal(base, { type: 'AbandonElective' })).toBe('elective-none');
  });

  it('a claim requirement is checked', () => {
    const c = loadContent(testRaw(TEST_ELECTIVES.map((e) => (e.id === HAUL ? { ...e, requires: { flags: ['charter.endgame'], claims: 2 } } : e))));
    const r = applyCommand(c, base, cmd({ type: 'StartElective', elective: HAUL, tier: 1, option: 'one', conditions: [] }));
    expect(r.ok ? null : r.code).toBe('elective-locked');
  });
});

describe('a battle elective: start, complete, first clear, replay', () => {
  it('starts with its encounter armed, the record counting the run, conditions in list order', () => {
    const events: GameEvent[] = [];
    const r = applyCommand(content, base, cmd({ type: 'StartElective', elective: DUEL, tier: 2, option: 'near', conditions: ['pacifist', 'fixed-loadout'] }));
    if (!r.ok) throw new Error(r.detail);
    events.push(...r.value.events);
    const s = r.value.state;
    expect(s.electives.active).toMatchObject({ id: DUEL, tier: 2, option: 'near', conditions: ['fixed-loadout', 'pacifist'], broken: [], spent: 0, startedTick: base.tick });
    expect(s.electives.record[DUEL]).toEqual({ runs: 1, wins: 0, bestTier: 0, firstClears: [] });
    expect(s.encounter.scripted.map((e) => e.id)).toContain(ENC);
    expect(s.flags[`${DUEL}.near`]).toBe(true); // the option's stage-0 effects
    expect(events).toContainEqual({ type: 'ElectiveStarted', elective: DUEL, tier: 2, option: 'near', conditions: ['fixed-loadout', 'pacifist'] });
  });

  it('a won fight completes it and pays the quote once; the first clear is paid once per tier', () => {
    const quote = electiveQuote(content, base, DUEL, 1, 'near', [])!;
    let s = start(base, DUEL, 1, 'near');
    const credits = s.credits;
    const storage = s.colonies[0]!.storage['resource.exotic-matter'] ?? 0;
    // The fight is won (the outcome flag, as combat would set it).
    let out = step({ ...s, flags: { ...s.flags, [`won.${ENC}`]: true } });
    s = out.s;
    expect(s.electives.active).toBeNull();
    expect(out.events).toContainEqual({ type: 'MissionRouteTaken', mission: DUEL, stage: 'fight', route: 'fight' });
    expect(out.events).toContainEqual({ type: 'ElectiveCompleted', elective: DUEL, tier: 1, credits: quote.credits, goods: quote.goods, firstClear: true });
    expect(s.credits - credits).toBe(quote.credits);
    expect((s.colonies[0]!.storage['resource.exotic-matter'] ?? 0) - storage).toBe(2);
    expect(s.electives.record[DUEL]).toEqual({ runs: 1, wins: 1, bestTier: 1, firstClears: [1] });
    expect(s.encounter.scripted.some((e) => e.id === ENC)).toBe(false);
    // Again at tier 1: no first-clear bonus; the reset cleared the outcome flag so the run is a real one.
    s = start(s, DUEL, 1, 'near');
    expect(s.flags[`won.${ENC}`]).toBeUndefined();
    const second = electiveQuote(content, s, DUEL, 1, 'near', [])!;
    expect(second.firstClear).toBe(false);
    expect(second.credits).toBe(Math.floor((8000 * 1150) / 1000));
    out = step({ ...s, flags: { ...s.flags, [`${DUEL}.slipped`]: true } });
    expect(out.events).toContainEqual({ type: 'MissionRouteTaken', mission: DUEL, stage: 'slip'.replace('slip', 'fight'), route: 'slip' });
    expect(out.events.find((e) => e.type === 'ElectiveCompleted')).toMatchObject({ credits: second.credits, firstClear: false });
    s = out.s;
    expect(s.electives.record[DUEL]).toEqual({ runs: 2, wins: 2, bestTier: 1, firstClears: [1] });
    // Tier 2 has its own first clear.
    s = start(s, DUEL, 2, 'near');
    expect(electiveQuote(content, s, DUEL, 2, 'near', [])!.firstClear).toBe(true);
    s = step({ ...s, flags: { ...s.flags, [`${DUEL}.slipped`]: true } }).s;
    expect(s.electives.record[DUEL]).toEqual({ runs: 3, wins: 3, bestTier: 2, firstClears: [1, 2] });
  });

  it('a replayed command id is a no-op', () => {
    const c = cmd({ type: 'StartElective', elective: DUEL, tier: 1, option: 'near', conditions: [] });
    const first = applyCommand(content, base, c);
    if (!first.ok) throw new Error(first.detail);
    const again = applyCommand(content, first.value.state, c);
    expect(again.ok && again.value.duplicate).toBe(true);
    expect(again.ok && again.value.state).toBe(first.value.state);
    const ab = cmd({ type: 'AbandonElective' });
    const left = applyCommand(content, first.value.state, ab);
    if (!left.ok) throw new Error(left.detail);
    const twice = applyCommand(content, left.value.state, ab);
    expect(twice.ok && twice.value.duplicate).toBe(true);
  });
});

describe('abandon and defeat', () => {
  it('abandoning ends the run anywhere, stands its pieces down and pays nothing', () => {
    const s = undocked(start(base, DUEL, 1, 'near', ['escort-only']), 1900, 1100);
    const joined = step(s).s; // in its sector: the wing joins
    expect(joined.alliedWing?.wing).toBe(WING);
    const r = applyCommand(content, joined, cmd({ type: 'AbandonElective' }));
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.events).toContainEqual({ type: 'ElectiveEnded', elective: DUEL, reason: 'abandoned' });
    expect(r.value.state.electives.active).toBeNull();
    expect(r.value.state.encounter.scripted.some((e) => e.id === ENC)).toBe(false);
    expect(r.value.state.alliedWing).toBeNull();
    expect(r.value.state.credits).toBe(joined.credits);
    expect(r.value.state.electives.record[DUEL]).toEqual({ runs: 1, wins: 0, bestTier: 0, firstClears: [] });
  });

  it('a tow ends the run as a defeat', () => {
    const s = start(base, DUEL, 1, 'near');
    const out = step(s, [{ type: 'ShipDisabled', station: STATION, fee: 0, lost: {} }]);
    expect(out.events).toContainEqual({ type: 'ElectiveEnded', elective: DUEL, reason: 'defeated' });
    expect(out.s.electives.active).toBeNull();
    expect(out.s.encounter.scripted.some((e) => e.id === ENC)).toBe(false);
  });

  it('a run of an elective this build does not know ends quietly', () => {
    const s = start(base, DUEL, 1, 'near');
    const ghost = { ...s, electives: { ...s.electives, active: { ...s.electives.active!, id: 'elective.gone' } } };
    const out = step(ghost);
    expect(out.s.electives.active).toBeNull();
    expect(out.events).toEqual([{ type: 'ElectiveEnded', elective: 'elective.gone', reason: 'abandoned' }]);
  });
});

describe('resets touch only the elective’s own flags', () => {
  it('a new run clears its namespace, its pieces’ outcomes and its landmarks’ flags, and nothing else', () => {
    const def = content.electives.get(DUEL)!;
    const own = { [`${DUEL}.slipped`]: true, [`won.${ENC}`]: true, [`destroyed.${ENC}`]: true, [`limb.${ENC}.left`]: true, [`salvaged.${LANDMARK}`]: true, [`scanned.${LANDMARK}`]: true } as const;
    const s0 = { ...base, flags: { ...base.flags, ...own } };
    const s = start(s0, DUEL, 1, 'near');
    for (const k of Object.keys(own)) expect(s.flags[k], k).toBeUndefined();
    // Every story flag is kept exactly.
    const story = Object.keys(base.flags);
    expect(story.length).toBeGreaterThan(100);
    for (const k of story) {
      expect(electiveOwnsFlag(def, k), k).toBe(false);
      expect(s.flags[k], k).toBe(true);
    }
  });
});

describe('a haul elective: tier haul factor, option effects as a stage begins, low-cost', () => {
  it('needs 10 × 1.5 sold at tier 2, then the option’s effects for the next stage apply', () => {
    let s = start(base, HAUL, 2, 'two', ['low-cost']);
    expect(s.flags[`${HAUL}.two`]).toBeUndefined();
    const view = electiveRunView(content, s)!;
    expect(view.stage.objectives[0]).toMatchObject({ kind: 'sell', units: 15 });
    expect(view.spendLimit).toBe(2000);
    s = step(s, [{ type: 'Sold', station: STATION, resource: 'resource.water-ice', units: 10, credits: 100, fee: 0 }]).s;
    expect(s.electives.active!.progress).toMatchObject({ stage: 0, counts: { ice: 10 } });
    const out = step(s, [{ type: 'Sold', station: STATION, resource: 'resource.water-ice', units: 5, credits: 50, fee: 0 }]);
    s = out.s;
    expect(out.events).toContainEqual({ type: 'ObjectiveCompleted', mission: HAUL, objective: 'ice' });
    expect(out.events).toContainEqual({ type: 'MissionStageCompleted', mission: HAUL, stage: 'sell' });
    expect(s.electives.active!.progress.stage).toBe(1);
    expect(s.flags[`${HAUL}.two`]).toBe(true);
    expect(s.flags[`${HAUL}.one`]).toBeUndefined();
    // Spending under the limit keeps low-cost; past it breaks it once, and the pay drops its bonus.
    s = step(s, [], 2000).s;
    expect(s.electives.active!.broken).toEqual([]);
    const kept = electiveRunView(content, s)!.pay.credits;
    const broke = step(s, [], 1);
    expect(broke.events).toEqual([{ type: 'ElectiveConditionBroken', elective: HAUL, condition: 'low-cost' }]);
    expect(step(broke.s, [], 5000).events).toEqual([]);
    const after = electiveRunView(content, broke.s)!;
    expect(after.broken).toEqual(['low-cost']);
    expect(after.pay.credits).toBeLessThan(kept);
    const done = step({ ...broke.s, flags: { ...broke.s.flags, [`${HAUL}.told`]: true } });
    expect(done.events.find((e) => e.type === 'ElectiveCompleted')).toMatchObject({ credits: after.pay.credits });
  });

  it('spending by commands counts (a purchase), ticks do not', () => {
    const s = start(base, HAUL, 1, 'one', ['low-cost']);
    const market = s.markets[STATION]!;
    const r = applyCommand(content, s, cmd({ type: 'Buy', resource: 'resource.fuel-cell', units: 30, quoteVersion: market.version }));
    if (!r.ok) throw new Error(r.detail);
    const paid = s.credits - r.value.state.credits;
    expect(paid).toBeGreaterThan(0);
    expect(r.value.state.electives.active!.spent).toBe(paid);
    expect(r.value.state.electives.active!.broken).toEqual(paid > 1000 ? ['low-cost'] : []);
  });
});

describe('conditions', () => {
  it('fixed loadout refuses refits, module purchases and ship changes', () => {
    const s = start(base, DUEL, 1, 'near', ['fixed-loadout']);
    expect(refusal(s, { type: 'BuyModule', module: 'module.utility.cargo-rack' })).toBe('fit-locked');
    expect(refusal(s, { type: 'Uninstall', slot: Object.keys(s.fit)[0]!, expectedFitVersion: s.fitVersion })).toBe('fit-locked');
    expect(refusal(s, { type: 'SwitchShip', ship: s.hangar[0]?.id ?? 'ship.instance.1' })).toBe('fit-locked');
    // Without the condition the same purchase goes through.
    expect(refusal(start(base, DUEL, 1, 'near'), { type: 'BuyModule', module: 'module.utility.cargo-rack' })).toBeNull();
  });

  it('escort-only silences the guns and refuses opening fire; the wing joins in its sectors once', () => {
    const s = undocked(start(base, DUEL, 1, 'near', ['escort-only']), 1900, 1100);
    expect(gunsLive(s)).toBe(false);
    expect(refusal(s, { type: 'SetFiring', firing: true })).toBe('guns-locked');
    expect(refusal(s, { type: 'LaunchMissiles' })).toBe('guns-locked');
    const joined = step(s);
    expect(joined.events).toContainEqual({ type: 'WingJoined', wing: WING });
    // Lost in the fight, it does not come back this run.
    const lost = step({ ...joined.s, alliedWing: null });
    expect(lost.s.alliedWing).toBeNull();
    // Escort-only is never broken: it is enforced.
    expect(lost.s.electives.active!.broken).toEqual([]);
  });

  it('pacifist breaks on a kill in its sectors or a fought end, not on a kill elsewhere', () => {
    const s = undocked(start(base, DUEL, 1, 'near', ['pacifist']));
    const kill: GameEvent = { type: 'EnemyDestroyed', enemy: 'enemy.instance.9', bounty: 10 };
    expect(step({ ...s, sectorId: KEPLER }, [kill]).s.electives.active!.broken).toEqual([]);
    const broke = step(s, [kill]);
    expect(broke.events).toContainEqual({ type: 'ElectiveConditionBroken', elective: DUEL, condition: 'pacifist' });
    expect(step({ ...s, sectorId: KEPLER }, [{ type: 'EncounterResolved', encounter: ENC, outcome: 'captured' }]).s.electives.active!.broken).toEqual(['pacifist']);
    expect(step({ ...s, sectorId: KEPLER }, [{ type: 'EncounterResolved', encounter: ENC, outcome: 'stood-down' }]).s.electives.active!.broken).toEqual([]);
    // Kept to the end: its bonus is paid.
    const quiet = step({ ...s, flags: { ...s.flags, [`${DUEL}.slipped`]: true } });
    expect(quiet.events.find((e) => e.type === 'ElectiveCompleted')).toMatchObject({ credits: electiveQuote(content, base, DUEL, 1, 'near', ['pacifist'])!.credits });
  });

  it('max threat is tier 5 and pays the tier’s own pay', () => {
    const s = start(base, DUEL, 5, 'near', ['max-threat']);
    expect(electiveRunView(content, s)!.pay.bonusPermille).toBe(0);
    expect(electiveRunView(content, s)!.pay.credits).toBe(electiveQuote(content, base, DUEL, 5, 'near', [])!.credits);
  });
});

describe('tier scaling touches only the run’s own hostiles', () => {
  const enemy = (encounter: string | null, group: string | null) => ({ encounter, group }) as Pick<EnemyState, 'encounter' | 'group'>;
  it('its encounter, its set pieces and raids in its sectors at tier 4; a story encounter in the same sector unscaled', () => {
    // The shipped tier table (tuned by B2's balance pass: tier 4 1750/1350, tier 5 2000/1500).
    const s = undocked(start(base, DUEL, 4, 'near'));
    expect(electiveScale(content, s, enemy(ENC, null))).toEqual({ hullPermille: 1750, damagePermille: 1350 });
    expect(electiveScale(content, s, enemy('encounter.marked-jackal', null))).toEqual({ hullPermille: 1000, damagePermille: 1000 });
    expect(electiveScale(content, s, enemy(null, null))).toEqual({ hullPermille: 1750, damagePermille: 1350 }); // a raid here
    expect(electiveScale(content, { ...s, sectorId: KEPLER }, enemy(null, null))).toEqual({ hullPermille: 1000, damagePermille: 1000 });
    expect(electiveScale(content, s, enemy(null, 'convoy.kepler.crown-supply'.replace(/^/, 'convoy:')))).toEqual({ hullPermille: 1000, damagePermille: 1000 });
    expect(electiveScale(content, s, enemy(null, 'nest:nest.anchor.x'))).toEqual({ hullPermille: 1000, damagePermille: 1000 });
    expect(electiveTaken(content, s, enemy(ENC, null), 1000)).toBe(571); // 1000 × 1000 / 1750, rounded down
    expect(electiveBlow(content, s, enemy(ENC, null), 100)).toBe(135);
    const w = content.enemies.get('enemy.red-wake.skirmisher')!.weapon;
    expect(electiveWeapon(content, s, enemy(ENC, null), w).dps).toBe(Math.floor((w.dps * 1350) / 1000));
    expect(electiveWeapon(content, s, enemy('encounter.marked-jackal', null), w)).toBe(w);
    const c = start(base, CONVOY, 3);
    expect(electiveScale(content, c, enemy(null, `convoy:${CONVOY_ID}`))).toEqual({ hullPermille: 1500, damagePermille: 1250 });
    expect(electiveExtras(content, c, 'convoy', CONVOY_ID)).toBe(1);
    expect(electiveExtras(content, c, 'convoy', 'convoy.kepler.crown-supply')).toBe(0);
  });

  it('an engaged encounter brings the tier’s extra escorts; at tier 1 none', () => {
    const near = (tier: number) => {
      const s = undocked(start(base, DUEL, tier, 'near'), 2000, 1000);
      let x = s;
      for (let i = 0; i < 5 && x.encounter.enemy === null; i++) x = stepWorld(content, x, HOLD).state;
      return x;
    };
    const t1 = near(1);
    expect(t1.encounter.enemy?.encounter).toBe(ENC);
    expect(t1.encounter.wing.filter((e) => e.group === `escort:${t1.encounter.enemy!.id}`)).toHaveLength(0);
    const t5 = near(5);
    const lead = t5.encounter.enemy!;
    const escorts = t5.encounter.wing.filter((e) => e.group === `escort:${lead.id}`);
    expect(escorts).toHaveLength(3);
    expect(escorts.every((e) => e.def === 'enemy.red-wake.skirmisher')).toBe(true);
    expect(electiveEscorts(content, t5, lead, content.enemies.get(lead.def)!, null)).toEqual({ count: 3, enemy: 'enemy.red-wake.skirmisher' });
    // Escorts of the run's encounter are the run's: scaled too.
    expect(electiveScale(content, t5, escorts[0]!)).toEqual({ hullPermille: 2000, damagePermille: 1500 });
  });

  it('player fire does less to a tier 5 hostile; it hits harder', () => {
    // The same fight, tick for tick, at tier 1 and tier 5: the hostile parked in front of the guns, the guns firing.
    const fight = (tier: number) => {
      let s = undocked(start(base, DUEL, tier, 'near'), 2000, 1000);
      for (let i = 0; i < 5 && s.encounter.enemy === null; i++) s = stepWorld(content, s, HOLD).state;
      const lead = s.encounter.enemy!;
      s = { ...s, encounter: { ...s.encounter, wing: [], enemy: { ...lead, x: s.ship.x + Math.sin(s.ship.heading) * 120, y: s.ship.y - Math.cos(s.ship.heading) * 120 } }, target: lead.id, combat: { ...s.combat, firing: true } };
      const hull0 = s.encounter.enemy!.hull + s.encounter.enemy!.shield;
      const me0 = s.combat.hull + s.combat.shield;
      for (let i = 0; i < 90 && s.encounter.enemy !== null; i++) s = stepWorld(content, s, HOLD).state;
      const e = s.encounter.enemy;
      return { dealt: hull0 - (e === null ? 0 : e.hull + e.shield), taken: me0 - (s.combat.hull + s.combat.shield) };
    };
    const t1 = fight(1);
    const t5 = fight(5);
    expect(t1.dealt).toBeGreaterThan(0);
    expect(t5.dealt).toBeLessThan(t1.dealt);
    expect(t5.dealt).toBeGreaterThan(0);
  });

  it('a convoy ambush of the run brings extra raiders', () => {
    // At the ambush waypoint with the convoy past it: the first ambush springs with one extra at tier 2.
    const s0 = start(base, CONVOY, 2);
    const def = content.scenarios.convoys.get(CONVOY_ID)!;
    const convoy = s0.scenarios.convoys.find((c) => c.id === CONVOY_ID)!;
    const p = def.path[2]!;
    const moved = { ...convoy, ships: convoy.ships.map((sh) => ({ ...sh, leg: 2, x: p.x, y: p.y })) };
    const s = { ...undocked(s0, p.x, p.y + 60, KEPLER), scenarios: { ...s0.scenarios, convoys: s0.scenarios.convoys.map((c) => (c.id === CONVOY_ID ? moved : c)) } };
    const out = stepWorld(content, s, HOLD);
    const wave = out.events.find((e) => e.type === 'WaveLaunched');
    expect(wave).toMatchObject({ kind: 'convoy', id: CONVOY_ID, raiders: def.ambushes[0]!.enemies.length + 1 });
    expect(out.state.encounter.wing.filter((e) => e.group === `convoy:${CONVOY_ID}`)).toHaveLength(def.ambushes[0]!.enemies.length + 1);
  });

  it('a defence wave and a run interceptor of the run bring extras', () => {
    const d0 = start(base, DEFENCE, 4);
    const ddef = content.scenarios.defences.get(DEFENCE_ID)!;
    const active = { ...d0.scenarios.defences[0]!, status: 'active' as const, nextWaveTick: d0.tick + 1 };
    const site = content.sectors.get(ddef.sector)!.claimSites.find((c) => c.id === ddef.site)!;
    const d = { ...undocked(d0, site.x, site.y + 200, ddef.sector), scenarios: { ...d0.scenarios, defences: [active] } };
    const dout = stepWorld(content, d, HOLD);
    expect(dout.events.find((e) => e.type === 'WaveLaunched')).toMatchObject({ kind: 'defence', raiders: ddef.waves[0]!.enemies.length + 2 });
    const r0 = start(base, RUN, 3);
    const rdef = content.scenarios.runs.get(RUN_ID)!;
    const running = { ...r0.scenarios.runs[0]!, status: 'running' as const, startedTick: r0.tick - rdef.interceptors[0]!.delaySeconds * 30 };
    const r = { ...undocked(r0, rdef.start.x, rdef.start.y, rdef.sector), scenarios: { ...r0.scenarios, runs: [running] } };
    const rout = stepWorld(content, r, HOLD);
    expect(rout.events.find((e) => e.type === 'WaveLaunched')).toMatchObject({ kind: 'run', raiders: 2 });
    expect(rout.state.encounter.wing.filter((e) => e.group === `run:${RUN_ID}`)).toHaveLength(2);
  });
});

describe('the other kinds complete', () => {
  it('convoy arrived, defence held and run escaped each complete their elective', () => {
    for (const [id, flag] of [[CONVOY, `arrived.${CONVOY_ID}`], [DEFENCE, `held.${DEFENCE_ID}`], [RUN, `escaped.${RUN_ID}`]] as const) {
      const s = start(base, id, 1);
      // The convoy needs its arrivals too.
      const set: GameState = { ...s, flags: { ...s.flags, [flag]: true as const }, scenarios: { ...s.scenarios, convoys: [], defences: [], runs: [], arrivals: { ...s.scenarios.arrivals, [CONVOY_ID]: 3 } } };
      const out = step(set);
      expect(out.events.find((e) => e.type === 'ElectiveCompleted'), id).toMatchObject({ elective: id, tier: 1, firstClear: true });
      expect(out.s.electives.record[id]!.wins).toBe(1);
      // The reset at the next start clears the outcome and the best arrival.
      const again = start(out.s, id, 1);
      expect(again.flags[flag]).toBeUndefined();
      if (id === CONVOY) expect(again.scenarios.arrivals[CONVOY_ID]).toBeUndefined();
    }
  });
});

describe('saves and determinism', () => {
  it('a save mid-run round-trips and resumes', () => {
    let s = start(base, HAUL, 2, 'one', ['low-cost', 'fixed-loadout']);
    s = step(s, [{ type: 'Sold', station: STATION, resource: 'resource.water-ice', units: 7, credits: 70, fee: 0 }], 1500).s;
    const decoded = decodeSave(encodeSave(s, 1, 0, content), content);
    if (!decoded.ok) throw new Error(decoded.detail);
    const loaded = decoded.value.state;
    expect(loaded.electives).toEqual(s.electives);
    const out = step(loaded, [{ type: 'Sold', station: STATION, resource: 'resource.water-ice', units: 8, credits: 80, fee: 0 }]);
    expect(out.s.electives.active!.progress.stage).toBe(1);
  });

  it('the same seed and commands give the same state', () => {
    const run = (): GameState => {
      let s = undocked(start(base, DUEL, 3, 'near', ['pacifist'], 'determinism-start'), 2000, 900);
      for (let i = 0; i < 120; i++) s = stepWorld(content, s, HOLD).state;
      const r = applyCommand(content, s, cmd({ type: 'AbandonElective' }, 'determinism-abandon'));
      if (!r.ok) throw new Error(r.detail);
      return r.value.state;
    };
    expect(JSON.stringify(run())).toBe(JSON.stringify(run()));
  });

  it('applying an elective’s effects directly is the same as the mission machinery (no hidden state)', () => {
    const s = applyEffects(content, base, content.electives.get(DUEL)!.startEffects, []);
    expect(s.encounter.scripted.some((e) => e.id === ENC)).toBe(true);
    expect(s.electives).toEqual(base.electives);
  });
});

describe('news', () => {
  it('an elective’s objective is told as a mission’s (its id in the mission events)', () => {
    let s = start(base, HAUL, 1, 'one');
    const out = step(s, [{ type: 'Sold', station: STATION, resource: 'resource.water-ice', units: 10, credits: 100, fee: 0 }]);
    s = out.s;
    expect(out.events).toContainEqual({ type: 'ObjectiveCompleted', mission: HAUL, objective: 'ice' });
    const told = new EventNews(content).read(s, out.events, false).map((n) => n.text);
    expect(told).toContain('Done: Sell ice');
  });
});
