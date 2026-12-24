import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charterOpen, collectionView, cosmeticsView, electiveRecords, exhibitionOpensOn, exhibitionView, homecomingReplayAvailable, isLead, LEADS_SHOWN, leadsView, legacyView, masteryNews, masteryView, specialistsView } from '../../src/application/charter-views.ts';
import { decodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { stepMissions } from '../../src/domain/missions.ts';
import type { GameEvent, GameState, StoredShip } from '../../src/domain/state.ts';
import { cmd, rawContent } from '../integration/helpers.ts';
import { TEST_LEADS, withEndgameTest } from './charter-test-content.ts';
import { finale, FIXTURE } from './endgame-helpers.ts';

/**
 * The endgame's Journal views (M8-ENDGAME U1, src/application/charter-views.ts; plan §2, §4.4, §4.5): each view from the
 * v38 finale fixture loaded into schema 39, first with the shipped endgame content (B2), then with the test content
 * (tests/unit/charter-test-content.ts: the plan's ids and the passes' words). Leads' cap and order; the exhibition opens
 * on Homecoming's completion only; reading any view changes nothing (state hash), and the UI files send no command but
 * the Pilot card's SetTitle and SetDecal.
 */
const shipped = bundledContent();
const test: Content = loadContent(withEndgameTest(rawContent()));
const hash = (s: GameState): string => createHash('sha256').update(JSON.stringify(s)).digest('hex');
const withFlags = (s: GameState, ...flags: string[]): GameState => ({ ...s, flags: { ...s.flags, ...Object.fromEntries(flags.map((f) => [f, true as const])) } });

/** The fixture decoded with the test content, its auto side jobs started (every one on its lead stage). */
function testFinale(): GameState {
  const d = decodeSave(readFileSync(FIXTURE, 'utf8'), test);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  return stepMissions(test, d.value.state, []);
}
const parked = (id: string, hullId: string, livery: string): StoredShip => ({ id, hullId, name: id, fit: {}, fitVersion: 1, openedSpots: [], spotFees: {}, fireModes: {}, livery, hull: 1000, station: 'station.anchor.dock-nine', job: null });

describe('with the shipped endgame content (M8-ENDGAME B2)', () => {
  const s = finale(shipped);

  it('every section lists what there is to earn, none of it earned yet, and nothing breaks', () => {
    expect(charterOpen(s)).toBe(true);
    const mastery = masteryView(shipped, s);
    expect(mastery.goals.map((g) => [g.id, g.done, g.partsDone])).toEqual(['industrial', 'collector', 'fleet', 'explorer', 'commerce'].map((g) => [`mastery.${g}`, false, 0]));
    expect(mastery.goalsDone).toBe(0);
    // The Archive's five restores and the Broken Gate's legacy core: all listed, none restored on the save as decoded.
    expect(legacyView(shipped, s).map((p) => [p.kind, p.name])).toEqual([['module', 'Legacy core plan'], ['module', 'Resonance cutter plan'], ['module', 'Meridian plating plan'], ['module', 'Lattice booster plan'], ['hull', 'Reliquary plan'], ['recipe', 'Exotic condenser plan']]);
    expect(electiveRecords(shipped, s)).toEqual([]);
    expect(specialistsView(shipped, s)).toEqual({ heading: 'Specialists', active: [], toEarn: shipped.specialists.size });
    expect(shipped.specialists.size).toBe(8);
    const looks = cosmeticsView(shipped, s);
    // Shipped content has the titles and decals (M8-ENDGAME B1's founder title, B2's mastery titles and decals); the save wears neither.
    expect([looks.title.empty, looks.decal.empty, looks.title.label, looks.decal.label, looks.titleName]).toEqual([false, false, 'Title: None', 'Decal: None', null]);
    const leads = leadsView(shipped, s, false);
    // Shipped content offers leads now (the earlier side quests, M8-ENDGAME C1 and C2); none started on the save as decoded.
    expect([leads.offered, leads.total, leads.showAll]).toEqual([true, 0, null]);
  });

  it('the exhibition and the collection read the fixture: three ships in their yard colours, first sources from the record', () => {
    const ex = exhibitionView(shipped, s);
    expect(ex.title).toBe("Dock Nine's board");
    expect(ex.ships.map((x) => [x.id, x.flown, x.liveryLabel])).toEqual([
      [s.activeShipId, true, 'Livery: Yard colours'],
      ['ship.instance.2', false, 'Livery: Yard colours'],
      ['ship.instance.1', false, 'Livery: Yard colours'],
    ]);
    const rows = collectionView(shipped, s).filter((r) => r.owned > 0);
    expect(rows.map((r) => [r.hull, r.owned, r.badge, r.source, r.liveries])).toEqual(
      expect.arrayContaining([['hull.helix.bastion', 1, 'yours', 'First yours: yours before this logbook began', 'Wearing: Yard colours']]),
    );
    expect(rows).toHaveLength(3);
  });
});

describe('Leads', () => {
  it('lists side jobs on their lead stage, earliest chapter first, three until Show all, never pinned by themselves', () => {
    const s = testFinale();
    const ids = [...TEST_LEADS.map((l) => l.id), 'mission.ch8.homecoming'];
    for (const id of ids) expect(isLead(test, s, id)).toBe(true);
    expect(ids).not.toContain(s.missions.pinned);
    const few = leadsView(test, s, false);
    expect(few.offered).toBe(true);
    expect(few.total).toBe(16); // the test leads, with C1's and C2's twelve shipped ones in place of 1.4, 1.5 and 3.4
    expect(few.shown).toHaveLength(LEADS_SHOWN);
    expect(few.showAll).toBe('Show all leads (16)');
    const all = leadsView(test, s, true);
    expect(all.showAll).toBeNull();
    expect(all.shown.map((l) => l.code)).toEqual(['1.4', '1.5', '2.4', '2.5', '3.4', '3.5', '4.4', '4.5', '5.4', '5.5', '6.5', '6.6', '7.4', '7.5', '8.4', '8.5']);
    expect(few.shown.map((l) => l.id)).toEqual(all.shown.slice(0, 3).map((l) => l.id));
    expect([few.heading, few.empty]).toEqual(['Leads', 'No leads right now. Somebody will call.']);
  });

  it('a lead taken (past its lead stage) leaves Leads; with none left the section says so', () => {
    const s = testFinale();
    const taken = { ...s, missions: { ...s.missions, active: { ...s.missions.active, 'mission.ch1.last-shift': { ...s.missions.active['mission.ch1.last-shift']!, stage: 1 } } } };
    expect(isLead(test, taken, 'mission.ch1.last-shift')).toBe(false);
    expect(leadsView(test, taken, true).shown.map((l) => l.code)).not.toContain('1.4');
    const none = { ...s, missions: { ...s.missions, active: {} } };
    const v = leadsView(test, none, false);
    expect([v.offered, v.total, v.shown.length]).toEqual([true, 0, 0]);
  });

  it('a lead pinned by hand shows as pinned', () => {
    const s = testFinale();
    const r = applyCommand(test, s, cmd({ type: 'PinMission', mission: 'mission.ch7.broken-oath' }));
    if (!r.ok) throw new Error(r.detail);
    expect(leadsView(test, r.value.state, true).shown.find((l) => l.code === '7.4')?.pinned).toBe(true);
  });
});

describe('Journal > Charter', () => {
  it('shows each part with its true numbers', () => {
    const s0 = testFinale();
    const s: GameState = { ...s0, legacy: { ...s0.legacy, turnover: 412_300, throughput: { ...s0.legacy.throughput, streak: 2, units: 64 } } };
    const v = masteryView(test, s);
    expect(v.goals.map((g) => g.name)).toEqual(['Industrial', 'Collector', 'Fleet', 'Explorer', 'Commerce']);
    const text = (goal: string, part: string) => v.goals.find((g) => g.id === goal)!.parts.find((p) => p.id === part)!.text;
    expect(text('mastery.industrial', 'throughput')).toBe('Steady output: 2 of 5 minutes; last minute 64 of 100');
    expect(text('mastery.industrial', 'capital')).toBe('A capital built at your own yard, no voucher');
    expect(text('mastery.industrial', 'chain')).toMatch(/^Three systems hauling at once: \d of 3$/);
    expect(text('mastery.collector', 'half')).toBe(`Hulls owned 3 / ${Math.ceil(test.hulls.size / 2)}`);
    expect(text('mastery.collector', 'all')).toBe(`Hulls owned 3 / ${test.hulls.size}`);
    expect(text('mastery.collector', 'known')).toMatch(new RegExp(`^Hulls known \\d+ / ${test.hulls.size}$`));
    expect(text('mastery.fleet', 'tier-five')).toBe('A tier 5 battle elective won');
    expect(text('mastery.fleet', 'two-fronts')).toBe('Two Fronts held, at any tier');
    expect(text('mastery.explorer', 'relic-sites')).toMatch(/^Relic sites read \d \/ 6$/);
    expect(text('mastery.explorer', 'catalogue')).toMatch(/^Specimens catalogued \d \/ 6$/);
    expect(text('mastery.commerce', 'turnover')).toBe('Turnover 412,300 / 1,000,000 Cr');
    expect(text('mastery.commerce', 'routes')).toBe('Trade routes in profit 0 / 3');
    expect(text('mastery.commerce', 'bulk')).toBe('A high-volume contract completed');
  });

  it('a goal done is marked, with every reward its flag unlocks', () => {
    const s = withFlags(testFinale(), 'mastery.industrial', 'mastery.industrial.throughput', 'mastery.industrial.capital', 'mastery.industrial.chain');
    const g = masteryView(test, s).goals.find((x) => x.id === 'mastery.industrial')!;
    expect([g.done, g.partsDone]).toEqual([true, 3]);
    expect(g.parts[0]!.text).toBe('Steady output: 5 of 5 minutes; last minute 0 of 100');
    expect(g.rewards.map((r) => [r.kind, r.name])).toEqual([['title', 'Master of Works'], ['decal', 'Crucible'], ['specialist', 'Yard foreman'], ['monument', 'Crucible tower']]);
    expect(masteryView(test, s).goalsDone).toBe(1);
  });

  it('lists the elective records, best tier and wins', () => {
    const s0 = testFinale();
    const s: GameState = { ...s0, electives: { ...s0.electives, record: { 'elective.anchor.two-fronts': { runs: 4, wins: 2, bestTier: 3, firstClears: [1, 3] }, 'elective.pale.maw-return': { runs: 1, wins: 0, bestTier: 0, firstClears: [] } } } };
    expect(electiveRecords(test, s).map((r) => [r.name, r.line])).toEqual([['Two Fronts', 'Best tier 3 · 2 won of 4'], ['The Maw Returns', 'Not won yet · 0 won of 1']]);
  });
});

describe('the Pilot card, Fleet > Specialists and the collection', () => {
  it('titles and decals: None first, locked ones with the pass\'s refusal, the current one marked', () => {
    const s = withFlags(testFinale(), 'side.homecoming.done');
    const v = cosmeticsView(test, s);
    expect(v.title.options.map((o) => [o.name, o.locked])).toEqual([
      ['None', null],
      ['Master of Works', "That title isn't earned yet."],
      ['Keeper of Hulls', "That title isn't earned yet."],
      ['Admiral of the Reach', "That title isn't earned yet."],
      ['Chartmaker', "That title isn't earned yet."],
      ['Honest Broker', "That title isn't earned yet."],
      ['Founder', null],
    ]);
    expect(v.decal.options.filter((o) => o.locked !== null).every((o) => o.locked === "That decal isn't earned yet.")).toBe(true);
    const r = applyCommand(test, s, cmd({ type: 'SetTitle', title: 'title.founder' }));
    if (!r.ok) throw new Error(r.detail);
    const after = cosmeticsView(test, r.value.state);
    expect([after.title.label, after.titleName, after.title.options.find((o) => o.current)?.name]).toEqual(['Title: Founder', 'Founder', 'Founder']);
  });

  it('specialists working for you, each effect with its true number; the rest only counted', () => {
    const s = withFlags(testFinale(), 'mastery.fleet', 'side.fleet-of-one.done');
    const v = specialistsView(test, s);
    expect(v.active.map((x) => [x.name, x.effects])).toEqual([
      ["Vess's yard crew", ['Tow fees −50% (heavy hulls)', 'Restoration parts −25% (heavy hulls)', 'Restoration time −25% (heavy hulls)']],
      ['Fleet repair crew', ['Repairs −15%']],
    ]);
    expect(v.toEarn).toBe(6);
    expect(specialistsView(test, withFlags(testFinale(), 'side.last-shift.done')).active[0]!.effects).toEqual(['Fleet mining yield +15%']);
  });

  it('groups duplicates in one row with a count and the liveries they wear', () => {
    const s0 = testFinale();
    const s: GameState = { ...s0, hangar: [...s0.hangar, parked('ship.instance.7', 'hull.helix.bastion', 'livery.founder'), parked('ship.instance.8', 'hull.helix.bastion', 'livery.standard')] };
    const row = collectionView(test, s).find((r) => r.hull === 'hull.helix.bastion')!;
    expect([row.owned, row.badge, row.liveries]).toEqual([3, '×3', "Wearing: Yard colours ×2, Founder's colours"]);
    // A hull owned once and sold keeps its first source; it is no longer worn.
    const sold: GameState = { ...s0, hangar: s0.hangar.filter((sh) => sh.hullId !== 'hull.ragline.jackal') };
    const jackal = collectionView(test, sold).find((r) => r.hull === 'hull.ragline.jackal')!;
    expect([jackal.owned, jackal.badge, jackal.source, jackal.liveries]).toEqual([0, null, 'First yours: yours before this logbook began', null]);
  });
});

describe('Homecoming and the exhibition', () => {
  it('opens on Homecoming completing, and on nothing else', () => {
    expect(exhibitionOpensOn([{ type: 'MissionCompleted', mission: 'mission.ch8.homecoming' } as GameEvent])).toBe(true);
    expect(exhibitionOpensOn([{ type: 'MissionCompleted', mission: 'mission.ch8.future-of-the-reach' } as GameEvent])).toBe(false);
    expect(exhibitionOpensOn([{ type: 'ObjectiveCompleted', mission: 'mission.ch8.homecoming', objective: 'dock' } as GameEvent])).toBe(false);
    expect(exhibitionOpensOn([])).toBe(false);
  });

  it('completing Homecoming (the shipped mission, M8-ENDGAME B1: the toast drunk) says MissionCompleted once; Story offers it from then on', () => {
    let s = testFinale();
    expect(homecomingReplayAvailable(s)).toBe(false);
    const toast = test.missions.get('mission.ch8.homecoming')!.stages.findIndex((st) => st.id === 'toast');
    s = { ...s, flags: { ...s.flags, 'side.homecoming.toast': true }, missions: { ...s.missions, active: { ...s.missions.active, 'mission.ch8.homecoming': { ...s.missions.active['mission.ch8.homecoming']!, stage: toast } } } };
    const events: GameEvent[] = [];
    const after = stepMissions(test, s, events);
    expect(events.filter((e) => e.type === 'MissionCompleted')).toEqual([{ type: 'MissionCompleted', mission: 'mission.ch8.homecoming' }]);
    expect(exhibitionOpensOn(events)).toBe(true);
    expect(homecomingReplayAvailable(after)).toBe(true);
  });

  it('names the livery each ship wears, and gives the board its id to paint it in (Z1)', () => {
    const s0 = withFlags(testFinale(), 'side.homecoming.done');
    const s: GameState = { ...s0, livery: 'livery.founder', hangar: s0.hangar.map((sh, i) => (i === 0 ? { ...sh, livery: 'livery.founder' } : sh)) };
    expect(exhibitionView(test, s).ships.map((x) => x.liveryLabel)).toEqual(["Livery: Founder's colours", "Livery: Founder's colours", 'Livery: Yard colours']);
    expect(exhibitionView(test, s).ships.map((x) => x.liveryId)).toEqual(['livery.founder', 'livery.founder', 'livery.standard']);
  });
});

describe('mastery toasts', () => {
  it('a part with its numbers, a goal, the summary; nothing for an empty summary or a goal not in content', () => {
    const s = { ...testFinale(), legacy: { ...testFinale().legacy, turnover: 1_000_000 } };
    expect(masteryNews(test, s, { type: 'MasteryPartDone', goal: 'mastery.commerce', part: 'turnover' })).toEqual({ text: 'Mastery · Commerce: Turnover 1,000,000 / 1,000,000 Cr', short: 'Mastery · Commerce' });
    expect(masteryNews(test, s, { type: 'MasteryGoalDone', goal: 'mastery.commerce' })).toEqual({ text: 'Commerce mastery complete', short: 'Commerce mastery' });
    expect(masteryNews(test, s, { type: 'MasterySummary', parts: ['mastery.collector.known', 'mastery.commerce.turnover'] })).toEqual({ text: 'Mastery so far: 2 parts done', short: 'Mastery: 2 parts' });
    expect(masteryNews(test, s, { type: 'MasterySummary', parts: [] })).toBeNull();
    expect(masteryNews(shipped, s, { type: 'MasteryGoalDone', goal: 'mastery.unknown' })).toBeNull();
    expect(masteryNews(test, s, { type: 'Docked', station: 'station.anchor.dock-nine' } as GameEvent)).toBeNull();
  });
});

describe('nothing in the UI changes state', () => {
  it('reading every view leaves the state hash unchanged', () => {
    const s = withFlags(testFinale(), 'mastery.fleet', 'side.homecoming.done');
    const before = hash(s);
    for (const c of [shipped, test]) {
      masteryView(c, s);
      legacyView(c, s);
      electiveRecords(c, s);
      leadsView(c, s, false);
      leadsView(c, s, true);
      exhibitionView(c, s);
      cosmeticsView(c, s);
      specialistsView(c, s);
      collectionView(c, s);
      masteryNews(c, s, { type: 'MasteryGoalDone', goal: 'mastery.fleet' });
    }
    expect(hash(s)).toBe(before);
  });

  it('the UI files send no command but the Pilot card\'s SetTitle and SetDecal; the exhibition sends none', () => {
    const sent = (file: string): string[] => [...readFileSync(file, 'utf8').matchAll(/dispatch\(\{ type: '([A-Za-z]+)'/g)].map((m) => m[1]!);
    expect(sent('src/ui/charter.ts').sort()).toEqual(['SetDecal', 'SetTitle']);
    expect(readFileSync('src/ui/exhibition.ts', 'utf8')).not.toMatch(/dispatch\(|applyCommand/);
    expect(readFileSync('src/application/charter-views.ts', 'utf8')).not.toMatch(/dispatch\(|applyCommand|stepWorld/);
  });
});
