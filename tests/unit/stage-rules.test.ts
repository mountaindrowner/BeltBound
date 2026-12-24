import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Content, LandmarkDef, ModuleDef } from '../../src/domain/content-types.ts';
import { stepFleet } from '../../src/domain/fleet.ts';
import { applyEffects, onLead, stageSectors, stepMissions } from '../../src/domain/missions.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { jobTicks, stepYards } from '../../src/domain/shipyard.ts';
import type { GameEvent, GameState, StoredShip, YardJob } from '../../src/domain/state.ts';
import { evaluateFit } from '../../src/domain/stats.ts';
import { landmarkShown, presentLandmarks } from '../../src/domain/world.ts';
import { cmd, rawContent } from '../integration/helpers.ts';
import { atYard, finale, missionFlags, yardOf } from './endgame-helpers.ts';

/**
 * The small rule changes of plan §8.2 (M8-ENDGAME E1a): lead stages (loader rules; a Lead is never pinned by itself),
 * pacifist stages (a kill in the stage's sectors starts it over), `giveHull` condition, landmark visibility,
 * `HullManufactured.voucher`, contract `volume`, the `powerBonus` module effect and `FleetJob.profit`.
 */
const base = bundledContent();
type Raw = RawContent & { missions: { missions: Record<string, unknown>[] }; contracts: { templates: Record<string, unknown>[] }; modules: { modules: Record<string, unknown>[] }; sectors: { sectors: { id: string; landmarks?: Record<string, unknown>[] }[] } };
const raw = (): Raw => rawContent() as Raw;
const loads = (r: Raw): string | null => {
  try {
    loadContent(r);
    return null;
  } catch (e) {
    return (e as Error).message;
  }
};
const CONTACT = 'contact.mara-venn';
const SECTOR = 'sector.anchor.dock-nine';
const flagAt = (id: string, at: string | null = CONTACT) => ({ id, kind: 'flag', key: `test.${id}`, at, text: 'Talk to Mara' });
const mission = (id: string, stages: Record<string, unknown>[], primary = false) => ({ id, chapter: 8, code: '8.9', title: 'Test', giver: 'Test', summary: 'A test job.', primary, start: 'effect', requires: { missions: [], flags: [] }, minutes: [1, 2], stages, rewards: [], rewardText: 'Nothing' });
/** Missions started by an effect must be started by something: a flag reward on a dummy auto mission does it. */
const withMissions = (...ms: Record<string, unknown>[]): Raw => {
  const r = raw();
  r.missions.missions.push(...ms, { ...mission('mission.test.starter', [{ id: 'go', text: 'Go', objectives: [flagAt('never', null)] }]), start: 'auto', requires: { missions: [], flags: ['test.start'] }, rewards: ms.map((m) => ({ type: 'startMission', mission: m['id'] })) });
  return r;
};

describe('lead stages', () => {
  const lead = (extra: Record<string, unknown> = {}) => ({ id: 'lead', text: 'Mara has a job', objectives: [flagAt('offer')], lead: true, ...extra });
  const next = { id: 'work', text: 'Do it', objectives: [flagAt('done', null)] };

  it('the loader allows a lead only on stage 0 of a side job whose one objective is a flag at a contact', () => {
    expect(loads(withMissions(mission('mission.test.lead', [lead(), next])))).toBeNull();
    expect(loads(withMissions(mission('mission.test.lead', [next, lead()])))).toMatch(/only stage 0 can be a lead stage/);
    expect(loads(withMissions(mission('mission.test.lead', [lead(), next], true)))).toMatch(/belongs to a side job/);
    expect(loads(withMissions(mission('mission.test.lead', [lead({ objectives: [flagAt('offer'), flagAt('more')] }), next])))).toMatch(/exactly one flag objective at a contact/);
    expect(loads(withMissions(mission('mission.test.lead', [lead({ objectives: [flagAt('offer', null)] }), next])))).toMatch(/exactly one flag objective at a contact/);
    expect(loads(withMissions(mission('mission.test.lead', [lead({ forbid: 'kills' }), next])))).toMatch(/cannot be a pacifist stage/);
    expect(loads(withMissions(mission('mission.test.lead', [lead({ lead: 'yes' }), next])))).not.toBeNull();
    // Shipped (M8-ENDGAME C1 and C2): a lead only ever opens a side job, as its first stage, and its start effects set
    // its own side.<key>.lead flag; a pacifist stage is a side job's working stage, never its lead.
    for (const m of base.missions.values()) {
      m.stages.forEach((st, i) => {
        if (st.lead) expect([m.id, i, m.primary]).toEqual([m.id, 0, false]);
        if (st.forbid !== null) expect([m.id, st.lead, m.primary]).toEqual([m.id, false, false]);
      });
      if (m.stages.some((st) => st.lead)) {
        expect(m.startEffects.some((e) => e.type === 'flag' && /^side\.[a-z0-9-]+\.lead$/.test(e.key)), m.id).toBe(true);
      }
    }
  });

  it('a Lead is never pinned by itself: when the pinned mission completes, a Lead is passed over', () => {
    const loaded = loadContent(withMissions(mission('mission.test.lead', [lead(), next]), mission('mission.test.main', [{ id: 'go', text: 'Go', objectives: [flagAt('main', null)] }], true)));
    // Only the two test missions, so no campaign mission starts and takes the pin.
    const c: Content = { ...loaded, missions: new Map([...loaded.missions].filter(([id]) => id === 'mission.test.lead' || id === 'mission.test.main')) };
    const s0 = createNewGame(c);
    const fresh = { stage: 0, counts: {}, done: [], missed: [], startedTick: 0 };
    const s: GameState = { ...s0, missions: { active: { 'mission.test.lead': fresh, 'mission.test.main': fresh }, completed: s0.missions.completed, pinned: 'mission.test.main' }, flags: { ...s0.flags, 'test.main': true } };
    expect(onLead(c, s, 'mission.test.lead')).toBe(true);
    const events: GameEvent[] = [];
    const after = stepMissions(c, s, events);
    expect(after.missions.completed).toContain('mission.test.main');
    expect(after.missions.pinned).toBeNull();
    // Taken (past its lead stage), the same side job is pinned as any other would be.
    const taken = { ...s, missions: { ...s.missions, active: { ...s.missions.active, 'mission.test.lead': { ...fresh, stage: 1 } } } };
    expect(onLead(c, taken, 'mission.test.lead')).toBe(false);
    expect(stepMissions(c, taken, []).missions.pinned).toBe('mission.test.lead');
  });
});

describe('pacifist stages', () => {
  const pacifist = { id: 'quiet', text: 'Keep the peace', objectives: [{ id: 'there', kind: 'reach', sector: SECTOR, x: 0, y: 0, radius: 10, text: 'Be there', optional: true }, { id: 'wait', kind: 'flag', key: 'test.never', text: 'Wait' }], forbid: 'kills' };

  it('the loader wants a pacifist stage to name its sectors', () => {
    expect(loads(withMissions(mission('mission.test.peace', [pacifist])))).toBeNull();
    expect(loads(withMissions(mission('mission.test.peace', [{ ...pacifist, objectives: [{ id: 'wait', kind: 'flag', key: 'test.never', text: 'Wait' }] }])))).toMatch(/pacifist stage names its sectors/);
    expect(loads(withMissions(mission('mission.test.peace', [{ ...pacifist, forbid: 'shots' }])))).not.toBeNull();
  });

  it('a hostile destroyed in its sectors while it is current clears its counts and latches; elsewhere it does not', () => {
    const c = loadContent(withMissions(mission('mission.test.peace', [pacifist])));
    const stage = c.missions.get('mission.test.peace')!.stages[0]!;
    expect(stageSectors(stage, c.sectors)).toEqual([SECTOR]);
    const s0 = createNewGame(c);
    const progress = { stage: 0, counts: { there: 2 }, done: ['there'], missed: [], startedTick: 0 };
    const s: GameState = { ...s0, sectorId: SECTOR, missions: { ...s0.missions, active: { ...s0.missions.active, 'mission.test.peace': progress } } };
    const kill: GameEvent = { type: 'EnemyDestroyed', enemy: 'enemy.1', bounty: 0 };
    const events: GameEvent[] = [kill];
    const after = stepMissions(c, s, events);
    expect(events).toContainEqual({ type: 'StageReset', mission: 'mission.test.peace', stage: 'quiet' });
    expect(after.missions.active['mission.test.peace']!.counts).toEqual({});
    expect(after.missions.active['mission.test.peace']!.done).not.toContain('wait');
    // In another sector, or with no kill, nothing is reset.
    const away = { ...s, sectorId: 'sector.drift.glass-shoal' };
    const quiet: GameEvent[] = [kill];
    expect(stepMissions(c, away, quiet).missions.active['mission.test.peace']!.counts).toEqual({ there: 2 });
    expect(quiet.some((e) => e.type === 'StageReset')).toBe(false);
    expect(stepMissions(c, s, []).missions.active['mission.test.peace']!.counts).toEqual({ there: 2 });
  });
});

describe('giveHull condition', () => {
  it('a gift can arrive damaged; the loader keeps the share between 100 and 1000', () => {
    const s = createNewGame(base);
    const hull = base.hulls.get('hull.ragline.jackal')!;
    const after = applyEffects(base, s, [{ type: 'giveHull', hull: hull.id, station: 'station.anchor.dock-nine', price: 0, conditionPermille: 400 }], []);
    expect(after.hangar.at(-1)).toMatchObject({ hullId: hull.id, hull: hull.base.hull * 400 });
    const whole = applyEffects(base, s, [{ type: 'giveHull', hull: hull.id, station: 'station.anchor.dock-nine', price: 0 }], []);
    expect(whole.hangar.at(-1)!.hull).toBe(hull.base.hull * 1000);
    const gift = (conditionPermille: number) => {
      const x = raw();
      x.missions.missions[0]!['rewards'] = [{ type: 'giveHull', hull: hull.id, station: 'station.anchor.dock-nine', price: 0, conditionPermille }];
      return loads(x);
    };
    expect(gift(50)).toMatch(/conditionPermille/);
    expect(gift(1001)).toMatch(/conditionPermille/);
    expect(gift(400)).not.toMatch(/conditionPermille/); // refused only because a gift belongs on a dialogue choice
  });
});

describe('landmark visibility', () => {
  const tweak = (c: Content, id: string, show: string | null, hide: string | null): Content => {
    const sectors = new Map([...c.sectors].map(([k, sec]) => [k, { ...sec, landmarks: sec.landmarks.map((l): LandmarkDef => (l.id === id ? { ...l, showWith: show, hideWith: hide } : l)) }]));
    return { ...c, sectors };
  };

  it('shown once its showWith flag is set, gone once its hideWith flag is: not present, not recoverable', () => {
    const c = tweak(base, 'landmark.dazzle', 'test.show', 'test.hide');
    const l = c.sectors.get('sector.drift.glass-shoal')!.landmarks.find((x) => x.id === 'landmark.dazzle')!;
    const s0 = createNewGame(c);
    expect(landmarkShown(l, s0)).toBe(false);
    expect(landmarkShown(l, { ...s0, flags: { 'test.show': true } })).toBe(true);
    expect(landmarkShown(l, { ...s0, flags: { 'test.show': true, 'test.hide': true } })).toBe(false);
    const sector = c.sectors.get('sector.drift.glass-shoal')!;
    expect(presentLandmarks(sector, s0).some((x) => x.id === l.id)).toBe(false);
    const there: GameState = { ...s0, dockedAt: null, docking: null, sectorId: sector.id, ship: { ...s0.ship, x: l.x, y: l.y + 20, vx: 0, vy: 0 }, credits: 50_000 };
    expect(applyCommand(c, there, cmd({ type: 'RecoverWreck', landmark: l.id }))).toMatchObject({ ok: false, code: 'unknown-landmark' });
    expect(applyCommand(c, { ...there, flags: { ...there.flags, 'test.show': true } }, cmd({ type: 'RecoverWreck', landmark: l.id })).ok).toBe(true);
    // Shipped (M8-ENDGAME C1 and C2): only side jobs' own places come and go, on their own side.<key> flags, or an
    // elective's on its own <elective id>.* flags (B2: Survey Rescue's pods); a place shown with a lead flag is shown
    // with one a mission's start effects really set.
    const leads = missionFlags(base);
    const own = (f: string): boolean => /^side\.[a-z0-9-]+\./.test(f) || [...base.electives.keys()].some((e) => f.startsWith(`${e}.`));
    for (const sec of base.sectors.values()) {
      for (const x of sec.landmarks) {
        for (const f of [x.showWith, x.hideWith]) if (f !== null) expect(own(f), `${x.id}: ${f}`).toBe(true);
        if (x.showWith !== null && x.showWith.endsWith('.lead')) expect(leads.has(x.showWith), x.id).toBe(true);
      }
    }
  });

  it('the loader refuses the same flag for both, and a malformed flag', () => {
    const edit = (show: unknown, hide: unknown): string | null => {
      const r = raw();
      const sec = r.sectors.sectors.find((x) => x.id === 'sector.drift.glass-shoal')!;
      sec.landmarks = sec.landmarks!.map((l) => (l['id'] === 'landmark.dazzle' ? { ...l, showWith: show, hideWith: hide } : l));
      return loads(r);
    };
    expect(edit('test.a', 'test.b')).toBeNull();
    expect(edit('test.a', 'test.a')).toMatch(/showWith and hideWith are the same flag/);
    expect(edit('Test A', null)).not.toBeNull();
  });
});

describe('HullManufactured.voucher', () => {
  it('names the voucher a build spent, or null', () => {
    const s0 = atYard(base);
    const yard = yardOf(s0);
    const plan = base.shipyard.plans.get('plan.hull.union.kestrel')!;
    const job = (voucher: YardJob['voucher']): YardJob => ({ id: `yard-job.${s0.industry.nextJob}`, kind: 'build', plan: plan.id, hull: plan.hull, ship: null, reserved: {}, credits: 0, voucher, progress: 0, station: 'station.anchor.dock-nine' });
    const withJob = (j: YardJob): GameState => {
      const done = { ...j, progress: jobTicks(base, j) };
      return { ...s0, industry: { ...s0.industry, nextJob: s0.industry.nextJob + 1 }, colonies: [{ ...s0.colonies[0]!, buildings: s0.colonies[0]!.buildings.map((b) => (b.id === yard ? { ...b, yard: { jobs: [done] } } : b)) }] };
    };
    const voucher = { id: 'voucher.test', hull: null, hullClass: 'S' as const, partsPermille: 500, assemblyPermille: 500, text: 'Test' };
    for (const [v, want] of [[voucher, 'voucher.test'], [null, null]] as const) {
      const events: GameEvent[] = [];
      stepYards(base, withJob(job(v)), events);
      expect(events.find((e) => e.type === 'HullManufactured')).toMatchObject({ kind: 'build', voucher: want });
    }
  });
});

describe('contract template volume', () => {
  it('is normal unless marked high; anything else is refused', () => {
    // Shipped: the two bulk templates (M8-ENDGAME B2) are high; every other is normal.
    for (const t of base.contractTemplates.values()) expect(t.volume, t.id).toBe(t.id.startsWith('contract.template.bulk-') ? 'high' : 'normal');
    expect([...base.contractTemplates.values()].filter((t) => t.volume === 'high').map((t) => t.id).sort()).toEqual(['contract.template.bulk-ore', 'contract.template.bulk-refined']);
    const r = raw();
    r.contracts.templates[0]!['volume'] = 'high';
    expect(loadContent(r).contractTemplates.get(r.contracts.templates[0]!['id'] as string)!.volume).toBe('high');
    const bad = raw();
    bad.contracts.templates[0]!['volume'] = 'huge';
    expect(loads(bad)).not.toBeNull();
  });
});

describe('powerBonus', () => {
  it('adds to the hull’s power budget when fitted; the loader keeps it 1 to 40', () => {
    const core = [...base.modules.values()].find((m) => m.slotType === 'utility' && m.edition === 'standard')!;
    const boosted: ModuleDef = { ...core, effects: { ...core.effects, powerBonus: 12 } };
    const c: Content = { ...base, modules: new Map([...base.modules, [core.id, boosted]]) };
    const hull = 'hull.union.mule';
    expect(evaluateFit(c, hull, [core.id]).powerBudget).toBe(evaluateFit(base, hull, [core.id]).powerBudget + 12);
    expect(evaluateFit(c, hull, []).powerBudget).toBe(base.hulls.get(hull)!.base.power);
    const edit = (powerBonus: number): string | null => {
      const r = raw();
      const m = r.modules.modules.find((x) => x['id'] === core.id)!;
      m['effects'] = { ...(m['effects'] as object), powerBonus };
      return loads(r);
    };
    expect(edit(12)).toBeNull();
    expect(edit(0)).not.toBeNull();
    expect(edit(41)).not.toBeNull();
    expect(edit(2.5)).not.toBeNull();
  });
});

describe('FleetJob.profit', () => {
  it('a trade route counts its purchases against its sales; a mining job keeps 0', () => {
    const fin = finale(base);
    const route: StoredShip = { id: 'ship.instance.9', hullId: 'hull.union.burro', name: 'Burro', fit: {}, fitVersion: 1, openedSpots: [], spotFees: {}, fireModes: {}, livery: 'livery.standard', hull: 170_000, station: 'station.kepler.helix-gate', job: { order: { kind: 'trade', resource: 'resource.nickel-ore', to: 'station.kepler.crown-watch' }, phase: 'working', ticks: 100_000, cargo: {}, recalled: false, profit: 0 } };
    let s: GameState = { ...fin, hangar: [...fin.hangar, route], nextShip: 10 };
    const bought: GameEvent[] = [];
    s = stepFleet(base, s, bought);
    const buy = bought.find((e) => e.type === 'FleetBought') as { credits: number } | undefined;
    expect(buy).toBeDefined();
    const after = s.hangar.find((x) => x.id === route.id)!.job!;
    expect(after.profit).toBe(-buy!.credits);
    // At the far end it sells: the sale is added.
    s = { ...s, hangar: s.hangar.map((x) => (x.id === route.id ? { ...x, job: { ...x.job!, phase: 'unloading', ticks: 100_000 } } : x)) };
    const sold: GameEvent[] = [];
    s = stepFleet(base, s, sold);
    const sale = sold.filter((e) => e.type === 'FleetSold').reduce((n, e) => n + (e as { credits: number }).credits, 0);
    expect(sale).toBeGreaterThan(0);
    expect(s.hangar.find((x) => x.id === route.id)!.job!.profit).toBe(sale - buy!.credits);
    expect(s.hangar.find((x) => x.job?.order.kind === 'mine')!.job!.profit).toBe(0);
  });
});
