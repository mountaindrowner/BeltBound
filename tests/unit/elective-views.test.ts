import { describe, expect, it } from 'vitest';
import {
  BOARD_WORDS,
  ELECTIVE_CONDITIONS,
  electiveBoard,
  electiveHud,
  electivePreview,
  electiveQuote,
  HISTORY_FLAG,
  liveryPicker,
  modulePlans,
  normaliseChoice,
  priceHistory,
  REFUSAL_WORDS,
  refusalText,
  abandonElectiveCommand,
  startElectiveCommand,
  type ElectiveChoice,
} from '../../src/application/elective-views.ts';
import { yardView } from '../../src/application/chapter5-views.ts';
import { selectColony } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { conditionsOffered, electiveQuote as e1bQuote } from '../../src/domain/electives.ts';
import type { ElectiveCondition, GameState } from '../../src/domain/state.ts';
import { moduleQuote } from '../../src/domain/shipyard.ts';
import { knownPrices } from '../../src/domain/trade.ts';
import { cmd } from '../integration/helpers.ts';
import { atYard, finale, giveStorage, yardOf } from './endgame-helpers.ts';
import { TEST_ELECTIVES, TEST_PLANS, TEST_RULES, withU2TestContent } from './elective-fixtures.ts';

/**
 * Ticket U2's views (M8-ENDGAME-UI-BOARD, src/application/elective-views.ts): the Charter board and its preview, the
 * run's HUD box, the livery picker, the price history and the yard's module plans. Empty content (as shipped until B2)
 * and the shipped content are checked once each; the filled cases use tests/unit/elective-fixtures.ts on the v38 finale fixture (licence
 * ending, docked at Dock Nine, one claim). Nothing a view does may change the state.
 */
const shipped = bundledContent();
const content = withU2TestContent(shipped);
const SLAG = 'elective.cinder.slag-blockade';
const FRONTS = 'elective.anchor.two-fronts';
const RANGE = 'elective.red-meridian.range-trial';
const LANE = 'elective.terminus.licensed-lane';
const RESCUE = 'elective.terminus.survey-rescue';

const atDockNine = (): GameState => finale(content);
/** The state with flags set and others cleared (an ending swapped, the charter unsigned). */
function flagged(s: GameState, set: readonly string[], clear: readonly string[] = []): GameState {
  const kept = Object.entries(s.flags).filter(([f]) => !clear.includes(f));
  return { ...s, flags: Object.fromEntries([...kept, ...set.map((f) => [f, true] as const)]) as Record<string, true> };
}
const subsets = <T,>(xs: readonly T[]): T[][] => xs.reduce<T[][]>((acc, x) => [...acc, ...acc.map((s) => [...s, x])], [[]]);

function deepFreeze<T>(o: T): T {
  if (o !== null && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o as object)) deepFreeze(v);
  }
  return o;
}

/** Content with no electives, module plans or liveries (as shipped until B2): what a build without them shows. */
const empty = { ...shipped, electives: new Map(), shipyard: { ...shipped.shipyard, modules: new Map() }, cosmetics: { ...shipped.cosmetics, liveries: new Map() } } as typeof shipped;

describe('empty content (as shipped until B2)', () => {
  it('shows no board, no livery picker, no module plans; the history waits for its flag', () => {
    const s = finale(empty);
    expect(electiveBoard(empty, s)).toBeNull();
    expect(electiveHud(empty, s)).toBeNull();
    expect(liveryPicker(empty, s, s.activeShipId)).toBeNull();
    const yard = atYard(empty, s);
    expect(modulePlans(empty, yard, yard.colonies[0]!, yardOf(yard))).toEqual([]);
    expect(priceHistory(empty, s)).toBeNull();
    expect(priceHistory(empty, flagged(s, [HISTORY_FLAG]))).not.toBeNull();
  });

  it('a run left in a save with no elective content shows no box (E1b ends it quietly), never throws', () => {
    const s = finale(empty);
    const run = { ...s, electives: { ...s.electives, active: { id: SLAG, tier: 2, option: null, conditions: [], broken: [], progress: { stage: 0, counts: {}, done: [], missed: [], startedTick: 0 }, startedTick: 0, spent: 0 } } };
    expect(electiveHud(empty, run)).toBeNull();
  });
});

describe('the shipped content (M8-ENDGAME B2)', () => {
  it('Dock Nine lists the ten less the two other endings\' own, the yard lists the four module plans, the picker the liveries', () => {
    const s = finale(shipped);
    const board = electiveBoard(shipped, s)!;
    expect(board.rows.map((r) => r.id)).toEqual([...shipped.electives.keys()].filter((id) => id !== 'elective.terminus.survey-rescue' && id !== 'elective.terminus.quiet-survey'));
    expect(board.rows.every((r) => r.board.length > 0)).toBe(true);
    // Two Fronts needs a second claim: the plain-words reason is W1's.
    expect(board.rows.find((r) => r.id === FRONTS)!.locked).toBe(shipped.electives.get(FRONTS)!.lockedText);
    const yard = atYard(shipped, s);
    expect(modulePlans(shipped, yard, yard.colonies[0]!, yardOf(yard)).map((p) => p.plan)).toEqual(['plan.module.legacy-core', 'plan.module.resonance-cutter', 'plan.module.meridian-plating', 'plan.module.lattice-booster']);
    expect(liveryPicker(shipped, s, s.activeShipId)).not.toBeNull();
  });
});

describe('the Charter board (Station > Charter)', () => {
  it('lists every elective of this ending at Dock Nine, only its own at another board, nothing before the charter', () => {
    const s = atDockNine();
    const board = electiveBoard(content, s)!;
    expect(board.station).toBe('Dock Nine');
    // Slot 8 is the licence's own here: Survey Rescue (open) is not this save's.
    expect(board.rows.map((r) => r.id)).toEqual([SLAG, FRONTS, RANGE, LANE]);
    expect(board.rows.find((r) => r.id === SLAG)).toMatchObject({ name: 'Slag Blockade', board: "A toll line on the Foundry's road. Break it or slip it.", place: 'Slag Fields, Cinder', locked: null, running: false, bestTier: 0 });
    // Across systems, each sector carries its own system.
    expect(board.rows.find((r) => r.id === FRONTS)!.place).toBe('Dock Nine, Anchor · Ore Crown, Kepler · Forge Graveyard, Red Meridian');
    expect(electiveBoard(content, s, 'station.cinder.foundry-exchange')!.rows.map((r) => r.id)).toEqual([SLAG]);
    expect(electiveBoard(content, s, 'station.kepler.helix-gate')).toBeNull();
    expect(electiveBoard(content, flagged(s, ['ending.open'], ['ending.license']))!.rows.map((r) => r.id)).toContain(RESCUE);
    expect(electiveBoard(content, flagged(s, [], ['charter.endgame']))).toBeNull();
    expect(electiveBoard(content, { ...s, dockedAt: null })).toBeNull();
    // Two Fronts needs two claims; this save has one.
    expect(board.rows.find((r) => r.id === FRONTS)!.locked).toBe('Needs two claims: your first, and the Ore Crown or the Forge Shelf');
  });

  it('the preview pays exactly the quote for every tier and every set of conditions', () => {
    const s = atDockNine();
    let checked = 0;
    for (const def of TEST_ELECTIVES.filter((d) => d.id === SLAG || d.id === RANGE)) {
      for (const tier of [1, 2, 3, 4, 5]) {
        for (const conditions of subsets(conditionsOffered(def))) {
          const choice: ElectiveChoice = { elective: def.id, tier, option: def.options[0]?.id ?? null, conditions };
          const p = electivePreview(content, s, choice)!;
          // The preview's choice is the pickers' (max threat means tier 5); its pay is the quote of that very choice.
          expect(p.quote).toEqual(electiveQuote(content, s, p.choice));
          expect(p.facts.find((f) => f.label === 'Pay')!.text.startsWith(`${p.quote.credits.toLocaleString('en-US')} Cr`)).toBe(true);
          // And the quote is §4.3's: tier credits × length × (1 + bonuses) × first clear × the licence's 1.15.
          const row = TEST_RULES.tiers[p.choice.tier - 1]!;
          const bonus = p.choice.conditions.reduce((n, c) => n + TEST_RULES.conditions[c], 0);
          const expected = Math.floor((Math.floor((Math.floor((Math.floor((row.credits * def.payPermille) / 1000) * (1000 + bonus)) / 1000) * 1500) / 1000) * 1150) / 1000);
          expect(p.quote.credits).toBe(expected);
          checked++;
        }
      }
    }
    expect(checked).toBe(5 * 16 + 5 * 16);
  });

  it('prices a worked example, and the first-clear bonus only once per tier', () => {
    const s = atDockNine();
    const choice: ElectiveChoice = { elective: SLAG, tier: 3, option: null, conditions: ['pacifist', 'low-cost'] };
    // 22,000 × 1.000 = 22,000; × 1.40 = 30,800; × 1.5 first clear = 46,200; × 1.15 licence = 53,130.
    expect(electiveQuote(content, s, choice)).toMatchObject({ credits: 53_130, firstClear: true, bonusPermille: 400, lowCostLimit: 3000, goods: { 'resource.exotic-matter': 6, 'resource.relic-core': 3, 'resource.phase-matrix': 1 }, blocker: null });
    const cleared = { ...s, electives: { ...s.electives, record: { [SLAG]: { runs: 1, wins: 1, bestTier: 3, firstClears: [3] } } } };
    expect(electiveQuote(content, cleared, choice)).toMatchObject({ credits: 35_420, firstClear: false });
    const p = electivePreview(content, cleared, choice)!;
    expect(p.firstClear).toBeNull();
    expect(p.record).toBe('Your record: 1 run, 1 won · best tier 3');
    expect(electivePreview(content, s, choice)!.firstClear).toBe(BOARD_WORDS.firstClear);
    // Open Reach: goods ×1.25 (relic cores are their own stream); sealed: relic cores ×1.5. Goods round half up, as E1b's electivePay.
    const open = flagged(s, ['ending.open'], ['ending.license']);
    expect(electiveQuote(content, open, choice)!.goods).toEqual({ 'resource.exotic-matter': 8, 'resource.relic-core': 3, 'resource.phase-matrix': 1 });
    const seal = flagged(s, ['ending.seal'], ['ending.license']);
    expect(electiveQuote(content, seal, choice)).toMatchObject({ credits: 46_200, goods: { 'resource.relic-core': 5 } });
  });

  it('lays out place, time, danger, pay and the recommended fit against your ship', () => {
    const p = electivePreview(content, atDockNine(), { elective: SLAG, tier: 4, option: null, conditions: [] })!;
    expect(p.facts.map((f) => f.label)).toEqual(['Place', 'Time', 'Danger', 'Pay', 'Recommended fit']);
    expect(p.facts[1]!.text).toBe('12 to 20 min');
    expect(p.facts[2]).toMatchObject({ text: 'Enemy hulls ×2 · damage ×1.5 · 2 extra escorts each fight', tone: 'warn' });
    expect(p.facts[4]!.text).toMatch(/^A heavy hull, 130 sustained damage · yours: heavy, \d+$/);
    expect(p.tiers.map((t) => t.label)).toEqual(['Tier 1 · Steady', 'Tier 2 · Hard', 'Tier 3 · Harder', 'Tier 4 · Brutal', 'Tier 5 · Maximum threat']);
    // Conditions: every one listed, the two this elective cannot offer marked so (no wing: no Escort only).
    expect(p.conditions.map((c) => [c.id, c.offered])).toEqual([['max-threat', true], ['fixed-loadout', true], ['escort-only', false], ['pacifist', true], ['low-cost', true]]);
    expect(p.conditions.find((c) => c.id === 'low-cost')!.rule).toBe('Spend 4,000 Cr or less during the run, on anything. +15% credits.');
  });

  it('the pickers: maximum threat means tier 5, a lower tier drops it, conditions not offered drop, the first open option is the default', () => {
    const s = atDockNine();
    const slag = TEST_ELECTIVES.find((d) => d.id === SLAG)!;
    expect(normaliseChoice(s, slag, { elective: SLAG, tier: 2, option: null, conditions: ['max-threat'] })).toEqual({ elective: SLAG, tier: 5, option: null, conditions: ['max-threat'] });
    expect(normaliseChoice(s, slag, { elective: SLAG, tier: 9, option: 'x', conditions: ['escort-only', 'low-cost', 'low-cost'] })).toEqual({ elective: SLAG, tier: 5, option: null, conditions: ['low-cost'] });
    expect(normaliseChoice(s, slag, { elective: SLAG, tier: Number.NaN, option: null, conditions: [] }).tier).toBe(1);
    const range = TEST_ELECTIVES.find((d) => d.id === RANGE)!;
    expect(normaliseChoice(s, range, { elective: RANGE, tier: 1, option: null, conditions: ['escort-only'] })).toEqual({ elective: RANGE, tier: 1, option: 'ark', conditions: ['escort-only'] });
    // Two Fronts' options need their claims: neither is held, so both say so.
    const site = (sector: string): string => content.sectors.get(sector)!.claimSites[0]!.name;
    expect(electivePreview(content, s, { elective: FRONTS, tier: 1, option: null, conditions: [] })!.options.map((o) => o.blocked)).toEqual([`Needs your claim at ${site('sector.kepler.ore-crown')}`, `Needs your claim at ${site('sector.red-meridian.forge-graveyard')}`]);
  });

  it('refusals are worded as the words table, in the command order', () => {
    const s = atDockNine();
    const q = (choice: Partial<ElectiveChoice> & { elective: string }, st: GameState = s) => electiveQuote(content, st, { tier: 1, option: null, conditions: [], ...choice })!.blocker;
    expect(q({ elective: SLAG })).toBeNull();
    expect(q({ elective: FRONTS, option: 'crown' })).toEqual({ code: 'elective-locked', text: 'Not open yet: Needs two claims: your first, and the Ore Crown or the Forge Shelf' });
    // A tier off 1 to 5 has no quote (E1b's), and the board never offers one.
    expect(electiveQuote(content, s, { elective: SLAG, tier: 0, option: null, conditions: [] })).toBeNull();
    // As E1b's electiveBlocker: Maximum threat off tier 5 is a condition refusal, checked after the conditions offered.
    expect(q({ elective: SLAG, tier: 3, conditions: ['max-threat'] })).toEqual({ code: 'elective-condition', text: 'Maximum threat runs at tier 5.' });
    expect(q({ elective: SLAG, tier: 3, conditions: ['max-threat'] }, { ...s, dockedAt: 'station.kepler.helix-gate' })).toEqual({ code: 'elective-locked', text: 'Not open yet: pick it at its station board or at Dock Nine' });
    expect(q({ elective: RANGE })).toEqual({ code: 'elective-option', text: "Choose one of this elective's options." });
    expect(q({ elective: RANGE, option: 'nope' })!.code).toBe('elective-option');
    expect(q({ elective: SLAG, option: 'ark' })!.code).toBe('elective-option');
    expect(q({ elective: SLAG, conditions: ['escort-only'] })).toEqual({ code: 'elective-condition', text: "That condition isn't offered on this elective." });
    expect(q({ elective: SLAG, conditions: ['pacifist', 'pacifist'] })!.code).toBe('elective-condition');
    const busy = { ...s, electives: { ...s.electives, active: { id: RANGE, tier: 1, option: 'ark', conditions: [], broken: [], progress: { stage: 0, counts: {}, done: [], missed: [], startedTick: 0 }, startedTick: 0, spent: 0 } } };
    expect(q({ elective: SLAG }, busy)).toEqual({ code: 'elective-busy', text: 'Another elective is running. Finish it or abandon it first.' });
    expect(electivePreview(content, busy, { elective: SLAG, tier: 1, option: null, conditions: [] })!.blocked).toBe(REFUSAL_WORDS['elective-busy']);
    // A locked elective with no words of its own says what it lacks.
    const bare = withU2TestContent(shipped);
    (bare as unknown as { electives: Map<string, unknown> }).electives.set(FRONTS, { ...TEST_ELECTIVES.find((d) => d.id === FRONTS)!, lockedText: null });
    expect(electiveQuote(bare, s, { elective: FRONTS, tier: 1, option: 'crown', conditions: [] })!.blocker!.text).toBe('Not open yet: it needs 2 claims, and you hold 1');
    expect(electiveQuote(content, s, { elective: 'elective.nothing', tier: 1, option: null, conditions: [] })).toBeNull();
    // Every other refusal the U2 screens can meet, by code; an unknown code keeps the command's sentence.
    for (const code of ['fit-locked', 'guns-locked', 'livery-locked', 'title-locked', 'decal-locked', 'plan-unknown', 'yard-missing']) expect(refusalText(code, 'x')).toBe(REFUSAL_WORDS[code]);
    expect(refusalText('yard-blocked', 'Storage is short: 4 glass')).toBe('Storage is short: 4 glass');
  });

  it('sends the choice as StartElective and Abandon as AbandonElective; the pay is E1b’s own quote', () => {
    const choice: ElectiveChoice = { elective: SLAG, tier: 2, option: null, conditions: ['low-cost'] };
    expect(startElectiveCommand(choice)).toEqual({ type: 'StartElective', elective: SLAG, tier: 2, option: null, conditions: ['low-cost'] });
    expect(abandonElectiveCommand()).toEqual({ type: 'AbandonElective' });
    const s = atDockNine();
    const mine = electiveQuote(content, s, choice)!;
    expect(mine).toMatchObject({ ...e1bQuote(content, s, SLAG, 2, null, ['low-cost'])!, lowCostLimit: 2000 });
  });
});

describe('the run HUD box', () => {
  const running = (conditions: ElectiveCondition[], broken: ElectiveCondition[], done: string[] = []): GameState => {
    const s = finale(content);
    return { ...s, electives: { ...s.electives, active: { id: SLAG, tier: 3, option: null, conditions, broken, progress: { stage: 0, counts: {}, done, missed: [], startedTick: 100 }, startedTick: 100, spent: 1250 } } };
  };
  it('shows the tier, the objective and each condition kept or broken, with the broken line said once', () => {
    const v = electiveHud(content, running(['pacifist', 'low-cost'], ['pacifist']))!;
    expect(v).toMatchObject({ name: 'Slag Blockade', tier: 3, tierShort: 'T3', tierLabel: 'Tier 3 · Harder', objective: 'Break the toll line' });
    expect(v.conditions).toEqual([
      { id: 'pacifist', name: 'Pacifist', kept: false, note: null },
      { id: 'low-cost', name: 'Low cost', kept: true, note: '1,250 / 3,000 Cr' },
    ]);
    expect(v.brokenLines).toEqual([{ key: `${SLAG}@100:pacifist`, text: 'Pacifist broken. Its bonus is gone; the run goes on.' }]);
    // The leading route's objective done: the stage's own line (E1b's next objective is none).
    expect(electiveHud(content, running([], [], ['break']))!.objective).toBe('Get the crucible shipment past the toll line');
    expect(electiveHud(content, finale(content))).toBeNull();
  });
});

describe('the Hangar livery picker', () => {
  it('lists the standard paint and every livery, each with the SetLivery command\'s own answer', () => {
    const s = atDockNine();
    const v = liveryPicker(content, s, s.activeShipId)!;
    expect(v.heading).toBe('Livery: Yard colours');
    expect(v.options.map((o) => [o.id, o.name, o.on, o.blocked])).toEqual([
      // In content order: C1's registry, then B1's Ragline black and Founder's colours (M8-ENDGAME B1).
      ['livery.standard', 'Yard colours', true, null],
      // content/cosmetics.json's order (B2: A1's table, the registry livery C1 shipped last).
      ['livery.founder', "Founder's colours", false, "That livery isn't unlocked yet."],
      ['livery.ragline', 'Ragline black', false, "That livery isn't unlocked yet."],
      ['livery.registry', "First owner's colours", false, "That livery isn't unlocked yet."],
    ]);
    expect(v.note).toBeNull();
    // The picker's answer is the command's: refused while locked, done once unlocked.
    for (const o of v.options.filter((x) => !x.on)) expect(applyCommand(content, s, cmd({ type: 'SetLivery', ship: s.activeShipId, livery: o.id })).ok).toBe(false);
    const unlocked = flagged(s, ['side.broken-oath.done']);
    expect(liveryPicker(content, unlocked, s.activeShipId)!.options.find((o) => o.id === 'livery.ragline')!.blocked).toBeNull();
    const r = applyCommand(content, unlocked, cmd({ type: 'SetLivery', ship: s.activeShipId, livery: 'livery.ragline' }));
    if (!r.ok) throw new Error(r.detail);
    expect(liveryPicker(content, r.value.state, s.activeShipId)).toMatchObject({ heading: 'Livery: Ragline black', current: 'livery.ragline' });
  });

  it('a ship parked at another station says so, and every choice is refused', () => {
    const s = atDockNine();
    const parked = s.hangar[0]!;
    const v = liveryPicker(content, s, parked.id)!;
    expect(v.note).toBe(`Your ${parked.name} is parked at another station`);
    expect(v.options.filter((o) => !o.on).every((o) => o.blocked !== null)).toBe(true);
    expect(liveryPicker(content, s, 'ship.nothing')).toBeNull();
  });
});

describe('the Market price history', () => {
  it('opens with 4.4\'s reward and shows every remembered station\'s last prices, best sale first', () => {
    const s0 = atDockNine();
    expect(priceHistory(content, s0)).toBeNull();
    const s = flagged(s0, [HISTORY_FLAG]);
    const v = priceHistory(content, s)!;
    expect(v.goods.length).toBeGreaterThan(0);
    expect(v.goods.map((g) => g.name)).toEqual([...v.goods.map((g) => g.name)].sort((a, b) => a.localeCompare(b)));
    for (const g of v.goods) {
      const known = knownPrices(content, s, g.resource, null);
      expect(v.rows[g.resource]!.map((r) => [r.unitSell, r.unitBuy, r.stock])).toEqual(known.map((k) => [k.unitSell, k.unitBuy, k.stock]));
      expect(g).toMatchObject({ stations: known.length, best: known[0]!.unitSell });
    }
    // This station is in it, marked.
    expect(Object.values(v.rows).flat().some((r) => r.here && r.station === 'Dock Nine')).toBe(true);
    // Nothing remembered: an empty list.
    expect(priceHistory(content, { ...s, marketMemory: {} })!.goods).toEqual([]);
  });
});

describe('the yard\'s module plans', () => {
  it('shows each plan with moduleQuote\'s bill and blocker, and a module job gets its own row', () => {
    const s = giveStorage(content, atYard(content), { 'resource.ferrite-plates': 10, 'resource.glass': 4 });
    const colony = s.colonies[0]!;
    const yard = yardOf(s);
    const plans = modulePlans(content, s, colony, yard);
    expect(plans.map((p) => p.plan)).toEqual(TEST_PLANS.map((p) => p.id));
    for (const p of plans) {
      const q = moduleQuote(content, s, colony, yard, p.plan)!;
      expect(p).toMatchObject({ credits: q.credits, blocked: q.blocker, minutes: Math.max(1, Math.round(q.seconds / 60)) });
      expect(p.lines.map((l) => [l.need, l.have, l.missing])).toEqual(q.lines.map((l) => [l.need, l.have, l.missing]));
    }
    expect(plans[0]).toMatchObject({ name: content.modules.get('module.utility.survey-scanner')!.name, kind: 'utility S', blocked: null, minutes: 2 });
    expect(plans[1]!.blocked).toBe('Restore this plan with Archivist-7 at the Archive (first damaged copy)');
    const r = applyCommand(content, s, cmd({ type: 'QueueModule', building: yard, plan: plans[0]!.plan }));
    if (!r.ok) throw new Error(r.detail);
    const after = r.value.state;
    const b = after.colonies[0]!.buildings.find((x) => x.id === yard)!;
    const job = yardView(content, after, after.colonies[0]!, b).jobs[0]!;
    expect(job.label).toBe(`Building ${content.modules.get('module.utility.survey-scanner')!.name}`);
    expect(job.status).toMatch(/^Working · 2:00 active time left$|^Unpowered/);
    expect(selectColony(content, after)!.buildings.find((x) => x.id === yard)!.yard!.jobs[0]!.label).toBe(job.label);
  });
});

describe('the views change nothing', () => {
  it('every U2 view on a frozen state leaves it byte for byte as it was', () => {
    const s0 = finale(content);
    const s = deepFreeze({
      ...s0,
      flags: flagged(s0, [HISTORY_FLAG]).flags,
      electives: { ...s0.electives, active: { id: SLAG, tier: 2, option: null, conditions: ['low-cost' as const], broken: [], progress: { stage: 0, counts: {}, done: [], missed: [], startedTick: 0 }, startedTick: 0, spent: 0 } },
    });
    const before = JSON.stringify(s);
    electiveBoard(content, s);
    for (const id of [SLAG, FRONTS, RANGE, LANE]) for (const tier of [1, 3, 5]) electivePreview(content, s, { elective: id, tier, option: null, conditions: [...ELECTIVE_CONDITIONS] });
    electiveHud(content, s);
    liveryPicker(content, s, s.activeShipId);
    for (const sh of s.hangar) liveryPicker(content, s, sh.id);
    priceHistory(content, s);
    modulePlans(content, s, s.colonies[0]!, yardOf(s));
    expect(JSON.stringify(s)).toBe(before);
  });
});
