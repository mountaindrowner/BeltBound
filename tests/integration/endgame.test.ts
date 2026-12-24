import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { boardElectives, BOUGHT_KEY, CHARTER_HOME, electiveBlocker, electiveRunView, haulCounts } from '../../src/domain/electives.ts';
import { generateSectorRocks } from '../../src/domain/new-game.ts';
import { visibleContacts } from '../../src/domain/world.ts';
import { goalFlag, stepMastery } from '../../src/domain/mastery.ts';
import type { Content } from '../../src/domain/content-types.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { claimed } from '../../tools/balance/electives.ts';
import {
  acquisitionPaths,
  atClaim,
  CAPITAL_FIT,
  CHAPTER8_FIT,
  ENDINGS,
  finaleSave,
  fitFor,
  fitProblem,
  flagsSet,
  giveStorage,
  masteryScript,
  playElective,
  RESTORES,
  talkArchivist,
  tickUntil,
  trialStart,
  trialsFor,
  withEnding,
  withRelics,
  yardOf,
} from './endgame-helpers.ts';
import { assertInvariants, must } from './helpers.ts';

/**
 * M8-ENDGAME B2 (docs/design/endgame-side-quests-2026-12.md §11): the endgame content end to end on the v38 finale.
 * Every elective is flown by tools/balance/electives.ts's pilot at tier 1 with the reference chapter 8 fit and at tier 5
 * with the capital fit, and must be won inside its minute window; the pacifist-ok ones are also won with no kill. Slot
 * 8 is one elective per ending. The Archive's five restores grant their plans and every plan builds twice. Each shipped
 * mastery goal reaches done on a scripted state. Every hull has a way in. Nothing becomes unavailable for any ending.
 */
const content = bundledContent();
const finale = finaleSave(content);

describe('the shipped electives', () => {
  it('ten: seven shared and one per ending (slot 8), each with its board line and every piece its own', () => {
    expect(content.electives.size).toBe(10);
    for (const ending of ENDINGS) {
      const own = [...content.electives.values()].filter((e) => e.requires.flags.includes(`ending.${ending}`));
      expect(own.length, ending).toBe(1);
      const s = withEnding(finale, ending);
      // Eight on the Dock Nine board for this ending: the seven shared and its own.
      const listed = boardElectives(content, s, CHARTER_HOME).map((e) => e.id);
      expect(listed.length, ending).toBe(8);
      expect(listed).toContain(own[0]!.id);
      for (const other of ENDINGS) if (other !== ending) expect(listed.some((id) => content.electives.get(id)!.requires.flags.includes(`ending.${other}`)), `${ending} lists ${other}'s`).toBe(false);
    }
    for (const e of content.electives.values()) {
      expect(e.board.length, e.id).toBeGreaterThan(0);
      expect(e.board, e.id).not.toMatch(/—/);
      expect(fitProblem(content, fitFor(e, 'chapter8')), e.id).toBeNull();
      expect(fitProblem(content, fitFor(e, 'capital')), e.id).toBeNull();
    }
    expect([CHAPTER8_FIT.hull, CAPITAL_FIT.hull]).toEqual(['hull.helix.specter', 'hull.helix.leviathan']);
  });

  it('no elective becomes unavailable for any ending: each opens on the finale with its ending, claims and options met', () => {
    for (const ending of ENDINGS) {
      for (const e of content.electives.values()) {
        const mine = e.requires.flags.filter((f) => f.startsWith('ending.'));
        if (mine.length > 0 && !mine.includes(`ending.${ending}`)) continue;
        let s = withEnding(finale, ending);
        for (const o of e.options) if (o.requires.site !== null && !s.colonies.some((c) => c.site === o.requires.site)) s = claimed(content, s, o.requires.site);
        s = { ...s, dockedAt: e.boards[0]!, docking: null };
        for (const o of e.options.length > 0 ? e.options.map((x) => x.id) : [null]) {
          for (let tier = 1; tier <= 5; tier++) expect(electiveBlocker(content, s, e.id, tier, o, []), `${e.id} ${ending} tier ${tier} ${o}`).toBeNull();
        }
      }
    }
  });

  it('every flag an elective, quest or unlock asks for is set somewhere in content, so no ending strands one', () => {
    const set = flagsSet(content);
    for (const f of ['ending.open', 'ending.license', 'ending.seal', 'charter.endgame']) expect(set.has(f), f).toBe(true);
    const asked: [string, string][] = [];
    for (const e of content.electives.values()) for (const f of e.requires.flags) asked.push([e.id, f]);
    for (const p of content.shipyard.modules.values()) if (p.requires !== null) asked.push([p.id, p.requires.flag]);
    for (const p of content.shipyard.plans.values()) if (p.requires !== null && p.requires.flag.startsWith('blueprint.plan.hull.meridian')) asked.push([p.id, p.requires.flag]);
    for (const r of content.recipes.values()) if (r.requires !== null && r.id === 'recipe.exotic-condenser') asked.push([r.id, r.requires.flag]);
    for (const sp of content.specialists.values()) asked.push([sp.id, sp.unlockedBy]);
    for (const group of [content.cosmetics.liveries, content.cosmetics.titles, content.cosmetics.decals, content.cosmetics.monuments]) for (const c of group.values()) if (c.unlockedBy !== null) asked.push([c.id, c.unlockedBy]);
    const goals = new Set(content.mastery.goals.map((g) => goalFlag(g.id)));
    for (const [who, f] of asked) expect(set.has(f) || goals.has(f), `${who} asks for ${f}`).toBe(true);
    // The restores and the bulk contracts are offered under every ending: nothing in them names an ending.
    expect(JSON.stringify(content.dialogues.get('dialogue.archivist.archive')!.nodes)).not.toMatch(/ending\./);
  });
});

/** The minutes a run took must sit inside the elective's window; the reason and route are in the message. */
function expectRun(id: string, label: string, r: { won: boolean; reason: string; minutes: number }, window: readonly [number, number]): void {
  expect(r.won, `${id} ${label}: ${r.reason} after ${r.minutes.toFixed(1)} min`).toBe(true);
  expect(r.minutes, `${id} ${label}: ${r.minutes.toFixed(1)} min, window ${window[0]}-${window[1]}`).toBeGreaterThanOrEqual(window[0]);
  expect(r.minutes, `${id} ${label}: ${r.minutes.toFixed(1)} min, window ${window[0]}-${window[1]}`).toBeLessThanOrEqual(window[1]);
}

describe('every elective is won inside its minute window (tools/balance/electives.ts pilot)', () => {
  for (const def of content.electives.values()) {
    it(`${def.id}: tier 1 with the chapter 8 fit${def.tags.includes('pacifist-ok') ? ', pacifist' : ''}; tier 5 with the capital fit`, () => {
      // Tier 1: the first route (and, where pacifist is offered, a route flown with no kill under the condition).
      const one = trialsFor(def, 1)[0]!;
      const r1 = playElective(content, trialStart(content, finale, def.id, 'chapter8', one.option ?? null), one);
      expectRun(def.id, 'tier 1', r1, def.minutes);
      if (def.tags.includes('pacifist-ok')) {
        const peaceful = trialsFor(def, 1).find((t) => t.route !== 'fight' && t.route !== 'break') ?? one;
        const p = playElective(content, trialStart(content, finale, def.id, 'chapter8', peaceful.option ?? null), { ...peaceful, conditions: ['pacifist'] });
        expectRun(def.id, 'tier 1 pacifist', p, def.minutes);
        expect(p.kills, `${def.id} pacifist kills`).toBe(0);
        expect(p.pacifistKept).toBe(true);
      }
      const five = trialsFor(def, 5)[0]!;
      const r5 = playElective(content, trialStart(content, finale, def.id, 'capital', five.option ?? null), five);
      expectRun(def.id, 'tier 5', r5, def.minutes);
      assertInvariants(content, r5.state);
      // The chapter 8 escort keeps its hull off the freighters' on station (M8-ENDGAME-POLISH-01: the run's still frame
      // showed the escort drawn over the convoy). The slow capital fit still brushes a freighter when it turns in; there
      // is no hull-to-hull contact in the simulation, so that is drawing only (noted in STATUS).
      if (r1.allyGap !== null) expect(r1.allyGap, `${def.id} tier 1: closest to a freighter on station`).toBeGreaterThan(0);
    }, 900_000);
  }
});

describe('the Archive restores (legacy plans)', () => {
  it('each restore takes its relics and credits, grants its plan and flag, and moves the Archivist on; after the fifth, none are left', () => {
    let s = finale;
    // Before the charter the Archivist has no damaged copies to offer.
    expect(talkArchivist(content, { ...s, flags: { ...s.flags, 'charter.endgame': false as never } }, []).nodes[0]).toBe('post');
    s = { ...s, credits: 200_000 };
    for (const [i, r] of RESTORES.entries()) {
      const short = talkArchivist(content, s, []);
      expect(short.nodes[0], r.node).toBe(r.node);
      // Short of relics: the choice is refused and nothing changes.
      expect(() => talkArchivist(content, s, ['restore'])).toThrow();
      const paid = withRelics(s, r.fragments, r.cores);
      const t = talkArchivist(content, paid, ['restore']);
      expect(t.nodes).toEqual([r.node, i === RESTORES.length - 1 ? 'restored-last' : 'restored']);
      expect(t.state.flags[`blueprint.${r.plan}`], r.plan).toBe(true);
      expect(t.state.flags[`legacy.restore-${i + 1}`]).toBe(true);
      expect(paid.credits - t.state.credits).toBe(r.credits);
      expect(t.state.cargo['resource.relic-fragment'] ?? 0).toBe(s.cargo['resource.relic-fragment'] ?? 0);
      s = must(content, t.state, { type: 'ResolveChoice', dialogue: t.state.dialogue!.id, node: t.state.dialogue!.node, choice: 'bye' });
    }
    expect(talkArchivist(content, s, []).nodes[0]).toBe('restored-all');
    assertInvariants(content, s);
  });

  it('every legacy plan builds twice: three module plans and the legacy core at the yard, the Reliquary at the yard, the condenser in an advanced lab', () => {
    let s = atClaim(content, { ...finale, credits: 400_000, flags: { ...finale.flags, ...Object.fromEntries([...content.shipyard.modules.values()].map((p) => [p.requires!.flag, true as const])), 'blueprint.plan.hull.meridian.reliquary': true, 'blueprint.plan.recipe.exotic-condenser': true } });
    const yard = yardOf(s);
    // Modules: each plan queued twice, two modules of it in the locker.
    for (const plan of content.shipyard.modules.values()) {
      s = giveStorage(content, s, Object.fromEntries(Object.entries(plan.materials).map(([k, v]) => [k, v * 2])));
      const before = Object.values(s.modules).filter((m) => m === plan.module).length;
      s = must(content, s, { type: 'QueueModule', building: yard, plan: plan.id });
      s = must(content, s, { type: 'QueueModule', building: yard, plan: plan.id });
      const events: GameEvent[] = [];
      s = tickUntil(content, s, (x) => x.colonies[0]!.buildings.find((b) => b.id === yard)!.yard!.jobs.length === 0, plan.seconds * 30 * 2 + 300, events);
      expect(events.filter((e) => e.type === 'ModuleManufactured' && e.module === plan.module).length, plan.id).toBe(2);
      expect(Object.values(s.modules).filter((m) => m === plan.module).length - before, plan.id).toBe(2);
    }
    // The Reliquary: queued twice from its plan (class bill plus its extra), two hulls launched.
    const reliquary = [...content.shipyard.plans.values()].find((p) => p.hull === 'hull.meridian.reliquary')!;
    const bill = content.shipyard.classes[content.hulls.get(reliquary.hull)!.class]!;
    const goods: Record<string, number> = {};
    for (const src of [bill.materials, reliquary.extra]) for (const [k, v] of Object.entries(src)) goods[k] = (goods[k] ?? 0) + v * 2;
    s = giveStorage(content, s, goods);
    s = must(content, s, { type: 'QueueHull', building: yard, plan: reliquary.id });
    s = must(content, s, { type: 'QueueHull', building: yard, plan: reliquary.id });
    const hulls: GameEvent[] = [];
    s = tickUntil(content, s, (x) => x.colonies[0]!.buildings.find((b) => b.id === yard)!.yard!.jobs.length === 0, 30 * 60 * 60, hulls);
    expect(hulls.filter((e) => e.type === 'HullManufactured' && e.hull === reliquary.hull).length).toBe(2);
    expect(s.hangar.filter((sh) => sh.hullId === reliquary.hull).length).toBe(2);
    // The condenser: an advanced lab and two solar arrays built on a second claim (the first's sockets are full), the
    // recipe set, two batches out.
    const CROWN = 'site.kepler.ore-crown';
    s = atClaim(content, claimed(content, s, CROWN), CROWN);
    const colony = (x: GameState) => x.colonies.find((c) => c.site === CROWN)!;
    s = giveStorage(content, s, { 'resource.alloy-plates': 20, 'resource.shield-coil': 4 }, CROWN);
    for (const [socket, def] of ['building.power.solar-array', 'building.power.solar-array', 'building.industry.advanced-lab'].entries()) s = must(content, s, { type: 'Build', def, socket });
    const lab = colony(s).buildings.find((b) => b.def === 'building.industry.advanced-lab')!.id;
    s = must(content, s, { type: 'SetRecipe', building: lab, recipe: 'recipe.exotic-condenser' });
    const recipe = content.recipes.get('recipe.exotic-condenser')!;
    s = giveStorage(content, s, Object.fromEntries(Object.entries(recipe.inputs).map(([k, v]) => [k, v * 2])), CROWN);
    const exotic = colony(s).storage['resource.exotic-matter'] ?? 0;
    s = tickUntil(content, s, (x) => (colony(x).storage['resource.exotic-matter'] ?? 0) >= exotic + 2, recipe.seconds * 30 * 2 + 600);
    expect((colony(s).storage['resource.exotic-matter'] ?? 0) - exotic).toBe(2);
    // Nothing left over for a third batch: two batches' worth made two.
    expect(colony(s).storage['resource.relic-fragment'] ?? 0).toBe(0);
    assertInvariants(content, s);
  }, 300_000);
});

describe('mastery', () => {
  it('every shipped goal reaches done on a scripted state, and says so once the charter is set', () => {
    expect(content.mastery.goals.length).toBe(5);
    for (const g of content.mastery.goals) {
      const { before, after, events } = masteryScript(content, finale, g.id);
      const out: GameEvent[] = [...events];
      const s = stepMastery(content, before, after, out, true);
      expect(s.flags[goalFlag(g.id)], g.id).toBe(true);
      for (const p of g.parts) expect(s.flags[`${g.id}.${p.id}`], `${g.id}.${p.id}`).toBe(true);
      expect(out.slice(events.length)).toContainEqual({ type: 'MasteryGoalDone', goal: g.id });
      // And the finale alone does not (each goal is work past the story).
      expect(stepMastery(content, finale, finale, [], true).flags[goalFlag(g.id)], `${g.id} on the bare finale`).not.toBe(true);
    }
  });
});

describe('hulls', () => {
  it('every hull in the catalogue has a way in (Collector is possible)', () => {
    const paths = acquisitionPaths(content);
    expect(paths.size).toBe(content.hulls.size);
    for (const [hull, ways] of paths) expect(ways.length, `${hull} has no way in`).toBeGreaterThan(0);
    // The Reliquary: your own yard from the Archive's fifth restore (B2), beside the hangar that lists it.
    expect(paths.get('hull.meridian.reliquary')).toContain('built from plan.hull.meridian.reliquary');
  });
});

describe('the Broken Gate survey pods (a sector that gained landmarks)', () => {
  it('no rock moved: the sector generates the same rocks with or without the three pods', () => {
    const id = 'sector.terminus.broken-gate';
    const sector = content.sectors.get(id)!;
    const POD = 'landmark.broken-gate.survey-pod-';
    expect(sector.landmarks.filter((l) => l.id.startsWith(POD)).map((l) => [l.id, l.x, l.y])).toEqual([
      [`${POD}a`, 2440, 1080],
      [`${POD}b`, 1500, 1560],
      [`${POD}c`, 1860, 2180],
    ]);
    const without: Content = { ...content, sectors: new Map([...content.sectors, [id, { ...sector, landmarks: sector.landmarks.filter((l) => !l.id.startsWith(POD)) }]]) };
    expect(without.sectors.get(id)!.landmarks.length).toBe(sector.landmarks.length - 3);
    expect(generateSectorRocks(content, id)).toEqual(generateSectorRocks(without, id));
  });
});

describe('Brrk-of-Seven at the Homecoming party (B1 follow-up)', () => {
  it('his own Dock Nine contact leaves for the party and is back once it is over, so he stands there once', () => {
    const dock = content.sectors.get('sector.anchor.dock-nine')!;
    const brrks = (flags: Record<string, true>) => visibleContacts(dock, { flags } as unknown as GameState).filter((c) => c.name.startsWith('Brrk-of-Seven')).map((c) => c.id);
    expect(brrks({})).toEqual(['contact.brrk-of-seven']);
    expect(brrks({ 'side.homecoming.party': true })).toEqual(['contact.brrk-party']);
    expect(brrks({ 'side.homecoming.party': true, 'side.homecoming.done': true })).toEqual(['contact.brrk-of-seven-home']);
    const home = dock.contacts.find((c) => c.id === 'contact.brrk-of-seven-home')!;
    const own = dock.contacts.find((c) => c.id === 'contact.brrk-of-seven')!;
    expect({ ...home, id: own.id, appearsWith: null, leavesWith: null }).toEqual({ ...own, appearsWith: null, leavesWith: null });
  });
});

describe('the Procession Haul: goods bought during the run never count (owner answer, M8-ENDGAME Z1)', () => {
  const HAUL = 'elective.pale.procession-haul';
  const SITE_ID = 'site.anchor.first-claim';
  const ICE = 'resource.volatile-ice';
  const WATCH = 'station.pale.procession-watch';
  const trade = (s: GameState, type: 'Buy' | 'Sell', units: number): GameState => must(content, s, { type, resource: ICE, units, quoteVersion: s.markets[WATCH]!.version });
  const sold = (s: GameState): number => s.electives.active!.progress.counts['sell'] ?? 0;
  const owed = (s: GameState): number => s.electives.active!.progress.counts[`sell${BOUGHT_KEY}`] ?? 0;

  it('ice aboard before the run counts; ice bought at the Watch and sold back does not; a later sale pays what is owed first', () => {
    // Docked at the Watch with the haul's miner, 30 ice mined before the run in the hold.
    let s = trialStart(content, finale, HAUL, 'chapter8');
    s = { ...s, cargo: { ...s.cargo, [ICE]: 30 } };
    s = must(content, s, { type: 'StartElective', elective: HAUL, tier: 1, option: null, conditions: [] });
    s = trade(s, 'Sell', 30);
    expect(sold(s)).toBe(30);
    // Bought here and sold straight back: nothing counts, nothing is owed after.
    s = trade(trade(s, 'Buy', 40), 'Sell', 40);
    expect(sold(s)).toBe(30);
    expect(owed(s)).toBe(0);
    // Bought (40), then 20 of the run's own and the 40 sold together: only the 20 count.
    s = trade(s, 'Buy', 40);
    expect(owed(s)).toBe(40);
    s = { ...s, cargo: { ...s.cargo, [ICE]: (s.cargo[ICE] ?? 0) + 20 } };
    s = trade(s, 'Sell', 25);
    expect([sold(s), owed(s)]).toEqual([30, 15]);
    s = trade(s, 'Sell', 35);
    expect([sold(s), owed(s)]).toEqual([50, 0]);
    // The run's box reads the same count; the balance survives a save mid-run.
    expect(electiveRunView(content, s)!.stage.objectives[0]).toMatchObject({ id: 'sell', units: 600 });
    s = trade(s, 'Buy', 10);
    const back = decodeSave(encodeSave(s, 7, 1_800_000_000_000, content), content);
    expect(back.ok && back.value.state.electives.active!.progress.counts).toEqual(s.electives.active!.progress.counts);
    expect(owed(s)).toBe(10);
    assertInvariants(content, s);
  });

  it('a fleet or trade-dock purchase of the haul\'s goods is owed too; other goods, and goods sold elsewhere, are not', () => {
    const stage = content.electives.get(HAUL)!.stages[0]!;
    const fleet: GameEvent = { type: 'FleetBought', ship: 'ship.instance.x', station: 'station.drift.freeport', resource: ICE, units: 12, credits: 1 };
    const dockBuy: GameEvent = { type: 'DockTraded', site: SITE_ID, building: 'building.x', kind: 'buy', station: WATCH, resource: ICE, units: 8, credits: 1 };
    const other: GameEvent = { type: 'Bought', station: WATCH, resource: 'resource.coolant', units: 30, credits: 1, fee: 0 };
    expect(haulCounts(content, stage, {}, [fleet, dockBuy, other])).toEqual({ sell: 0, [`sell${BOUGHT_KEY}`]: 20 });
    const elsewhere: GameEvent = { type: 'Sold', station: 'station.pale.comet-camp', resource: ICE, units: 20, credits: 1, fee: 0 };
    expect(haulCounts(content, stage, { sell: 5, [`sell${BOUGHT_KEY}`]: 20 }, [elsewhere])).toEqual({ sell: 5, [`sell${BOUGHT_KEY}`]: 20 });
    const here: GameEvent = { ...elsewhere, station: WATCH } as typeof elsewhere;
    expect(haulCounts(content, stage, { sell: 5, [`sell${BOUGHT_KEY}`]: 20 }, [here])).toEqual({ sell: 5 });
    // No purchase and nothing owed: the counts are countStage's, unchanged.
    expect(haulCounts(content, stage, { sell: 5 }, [other])).toEqual({ sell: 5 });
  });

  it('the same haul with no buying counts every unit sold, as before the rule', () => {
    let s = trialStart(content, finale, HAUL, 'chapter8');
    s = { ...s, cargo: { ...s.cargo, [ICE]: 50 } };
    s = must(content, s, { type: 'StartElective', elective: HAUL, tier: 1, option: null, conditions: [] });
    s = trade(s, 'Sell', 50);
    expect(s.electives.active!.progress.counts).toEqual({ sell: 50 });
  });
});
