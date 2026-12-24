import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { applyCommand, FUEL_CELL, hullPrice, repairPrice, towFee } from '../../src/domain/commands.ts';
import type { Content, SpecialistDef, SpecialistKind, HullClass } from '../../src/domain/content-types.ts';
import { planJob } from '../../src/domain/fleet.ts';
import { buildQuote, jobTicks, restoreHeadStart, restoreQuote } from '../../src/domain/shipyard.ts';
import { activeSpecialists, FUEL_CELL_RESOURCE, specialistPermille } from '../../src/domain/specialists.ts';
import type { GameState } from '../../src/domain/state.ts';
import { brokerage, tradeBuyQuote, tradeSellQuote } from '../../src/domain/trade.ts';
import { cmd, rawContent } from '../integration/helpers.ts';
import { atYard, finale, giveStorage, reachableUnlocks, STATION, yardOf } from './endgame-helpers.ts';

/**
 * Specialists (M8-ENDGAME E1a, src/domain/specialists.ts; plan §4.5): each kind at its site, the quote a player is
 * shown equal to what the command charges, flags as the switch, products and the floor, and no change at all with none.
 */
const base = bundledContent();
const sp = (id: string, kind: SpecialistKind, permille: number, hullClass: HullClass | null = null): SpecialistDef => ({ id, name: id, unlockedBy: `test.${id}`, effects: [{ kind, permille, hullClass }], description: 'test' });
const withSpecialists = (...list: SpecialistDef[]): Content => ({ ...base, specialists: new Map(list.map((x) => [x.id, x])) });
const on = (s: GameState, ...ids: string[]): GameState => ({ ...s, flags: { ...s.flags, ...Object.fromEntries(ids.map((id) => [`test.${id}`, true as const])) } });
const run = (c: Content, s: GameState, body: Record<string, unknown>) => {
  const r = applyCommand(c, s, cmd(body as never));
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value;
};
const dock = (c: Content) => c.sectors.get('sector.anchor.dock-nine')!.stations.find((x) => x.id === STATION)!;

describe('specialistPermille', () => {
  const c = withSpecialists(sp('a', 'repair', 850), sp('b', 'repair', 800), sp('c', 'hullPrice', 900, 'C'), sp('d', 'repair', 600));
  const s = finale(c);

  it('is 1000 for every kind with no specialist, or none unlocked', () => {
    for (const k of ['fleetMining', 'towFee', 'restoreParts', 'restoreTime', 'assembly', 'hullPrice', 'repair', 'fuelPrice', 'brokerage'] as const) {
      expect(specialistPermille(base, s, k)).toBe(1000);
      expect(specialistPermille(c, s, k, 'C')).toBe(1000);
    }
    expect(activeSpecialists(c, s)).toEqual([]);
  });

  it('multiplies the unlocked ones of a kind, reads a class only where it matches, and never goes below 500', () => {
    expect(specialistPermille(c, on(s, 'a'), 'repair')).toBe(850);
    expect(specialistPermille(c, on(s, 'a', 'b'), 'repair')).toBe(680);
    expect(specialistPermille(c, on(s, 'a', 'b', 'd'), 'repair')).toBe(500); // 408 floored to 500
    expect(specialistPermille(c, on(s, 'c'), 'hullPrice', 'C')).toBe(900);
    expect(specialistPermille(c, on(s, 'c'), 'hullPrice', 'M')).toBe(1000);
    expect(specialistPermille(c, on(s, 'c'), 'hullPrice')).toBe(1000);
    expect(activeSpecialists(c, on(s, 'b', 'c'))).toEqual(['b', 'c']);
  });
});

describe('each specialist at its site: the quote is the charge', () => {
  it('hullPrice: the Hangar price and BuyHull', () => {
    const c = withSpecialists(sp('broker', 'hullPrice', 950));
    const s = on(finale(c), 'broker');
    const hull = 'hull.union.mule';
    const plain = hullPrice(c, finale(c), dock(c), hull);
    const price = hullPrice(c, s, dock(c), hull);
    expect(price).toBe(Math.ceil((plain * 950) / 1000));
    const r = run(c, s, { type: 'BuyHull', hull });
    expect(s.credits - r.state.credits).toBe(price);
    expect(r.events).toContainEqual(expect.objectContaining({ type: 'HullBought', credits: price }));
  });

  it('repair: credits per hull point and Repair', () => {
    const c = withSpecialists(sp('fleet-repair', 'repair', 850));
    const fin = finale(c);
    const s = on({ ...fin, combat: { ...fin.combat, hull: fin.combat.hull - 40_000 } }, 'fleet-repair');
    const per = repairPrice(c, s, dock(c));
    expect(per).toBe(Math.ceil((repairPrice(c, fin, dock(c)) * 850) / 1000));
    const r = run(c, s, { type: 'Repair' });
    const repaired = r.events.find((e) => e.type === 'Repaired') as { hull: number; credits: number };
    expect(repaired.hull).toBeGreaterThanOrEqual(40);
    expect(s.credits - r.state.credits).toBe(repaired.hull * per);
    expect(repaired.credits).toBe(repaired.hull * per);
  });

  it('fuelPrice: fuel cells only, and Buy charges the quote', () => {
    const c = withSpecialists(sp('explorer-fuel', 'fuelPrice', 800));
    const fin = { ...finale(c), cargo: {} };
    const s = on(fin, 'explorer-fuel');
    expect(FUEL_CELL).toBe(FUEL_CELL_RESOURCE);
    const plain = tradeBuyQuote(c, fin, dock(c), FUEL_CELL, 2);
    const q = tradeBuyQuote(c, s, dock(c), FUEL_CELL, 2);
    expect(q.gross).toBe(Math.ceil((plain.gross * 800) / 1000));
    expect(tradeBuyQuote(c, s, dock(c), 'resource.glass', 2)).toEqual(tradeBuyQuote(c, fin, dock(c), 'resource.glass', 2));
    const r = run(c, s, { type: 'Buy', resource: FUEL_CELL, units: 2, quoteVersion: s.markets[STATION]!.version });
    expect(s.credits - r.state.credits).toBe(q.total);
  });

  it('brokerage: the station fee, on a sale and a purchase', () => {
    const c = withSpecialists(sp('commerce-broker', 'brokerage', 500));
    const fin = { ...finale(c), cargo: { 'resource.glass': 10 } };
    const s = on(fin, 'commerce-broker');
    const plain = brokerage(c, fin, dock(c)).permille;
    expect(brokerage(c, s, dock(c)).permille).toBe(Math.ceil((plain * 500) / 1000));
    const q = tradeSellQuote(c, s, dock(c), 'resource.glass', 10);
    const r = run(c, s, { type: 'Sell', resource: 'resource.glass', units: 10, quoteVersion: s.markets[STATION]!.version });
    expect(r.state.credits - s.credits).toBe(q.total);
    expect(q.fee).toBeLessThanOrEqual(tradeSellQuote(c, fin, dock(c), 'resource.glass', 10).fee);
  });

  it('towFee: the target card and RecoverWreck, by the wreck’s class', () => {
    const c = withSpecialists(sp('tow-m', 'towFee', 600, 'M'), sp('tow-c', 'towFee', 500, 'C'));
    const sector = c.sectors.get('sector.drift.glass-shoal')!;
    const wreck = sector.landmarks.find((l) => l.id === 'landmark.dazzle')!;
    const fin = finale(c);
    const there: GameState = { ...fin, dockedAt: null, docking: null, sectorId: sector.id, ship: { ...fin.ship, x: wreck.x, y: wreck.y + 20, vx: 0, vy: 0 }, credits: 50_000 };
    const s = on(there, 'tow-m', 'tow-c');
    expect(towFee(c, s, wreck)).toBe(Math.ceil((wreck.recover!.credits * 600) / 1000));
    expect(towFee(c, on(there, 'tow-c'), wreck)).toBe(wreck.recover!.credits); // a class C specialist leaves a Jackal alone
    const r = run(c, s, { type: 'RecoverWreck', landmark: wreck.id });
    expect(s.credits - r.state.credits).toBe(towFee(c, s, wreck));
    expect(r.events).toContainEqual(expect.objectContaining({ type: 'WreckRecovered', credits: towFee(c, s, wreck) }));
  });

  it('fleetMining: units a mining trip brings home', () => {
    const c = withSpecialists(sp('drills', 'fleetMining', 1200));
    const fin = finale(c);
    const ship = fin.hangar.find((sh) => sh.job?.order.kind === 'mine')!;
    const order = ship.job!.order;
    const plain = planJob(c, fin, ship, order);
    const more = planJob(c, on(fin, 'drills'), ship, order);
    expect(plain.blocked).toBeNull();
    expect(more.unitsPerTrip).toBe(Math.floor((plain.unitsPerTrip * 1200) / 1000));
    expect(more.workTicks).toBe(plain.workTicks); // same time at the rock, more aboard
  });

  it('assembly: a hull build’s fee in the quote and in QueueHull', () => {
    const c = withSpecialists(sp('industrial-yard', 'assembly', 900));
    const plan = [...c.shipyard.plans.values()].find((p) => c.hulls.get(p.hull)!.class === 'S')!;
    const s0 = atYard(c);
    const licensed = { ...s0, flags: { ...s0.flags, ...(plan.requires ? { [plan.requires.flag]: true as const } : {}) } };
    const s1 = on(licensed, 'industrial-yard');
    const yard = yardOf(s1);
    const plainQ = buildQuote(c, licensed, licensed.colonies[0]!, yard, plan.id)!;
    const q0 = buildQuote(c, s1, s1.colonies[0]!, yard, plan.id)!;
    const s = giveStorage(c, s1, Object.fromEntries(q0.lines.map((l) => [l.resource, l.need])));
    const q = buildQuote(c, s, s.colonies[0]!, yard, plan.id)!;
    expect(q.credits).toBe(Math.ceil((plainQ.credits * 900) / 1000));
    expect(q.blocker).toBeNull();
    const r = run(c, s, { type: 'QueueHull', building: yard, plan: plan.id });
    expect(s.credits - r.state.credits).toBe(q.credits);
  });

  it('restoreParts and restoreTime: a restoration’s materials and its head start, in the quote and in QueueRestore', () => {
    const c = withSpecialists(sp('salvager', 'restoreParts', 700, 'M'), sp('riveter', 'restoreTime', 500, 'M'));
    const fin = atYard(c);
    const jackal = fin.hangar.find((sh) => sh.hullId === 'hull.ragline.jackal')!;
    const damaged = { ...fin, hangar: fin.hangar.map((sh) => (sh.id === jackal.id ? { ...sh, hull: 5000, station: STATION } : sh)) };
    const yard = yardOf(damaged);
    const plain = restoreQuote(c, damaged, damaged.colonies[0]!, yard, jackal.id)!;
    const s1 = on(damaged, 'salvager', 'riveter');
    const q1 = restoreQuote(c, s1, s1.colonies[0]!, yard, jackal.id)!;
    for (const l of q1.lines) expect(l.need).toBe(Math.max(1, Math.ceil((plain.lines.find((x) => x.resource === l.resource)!.need * 700) / 1000)));
    expect(q1.seconds).toBeLessThan(plain.seconds);
    const s = giveStorage(c, s1, Object.fromEntries(q1.lines.map((l) => [l.resource, l.need])));
    const q = restoreQuote(c, s, s.colonies[0]!, yard, jackal.id)!;
    expect(q.blocker).toBeNull();
    const r = run(c, s, { type: 'QueueRestore', building: yard, ship: jackal.id });
    const job = r.state.colonies[0]!.buildings.find((b) => b.id === yard)!.yard!.jobs.at(-1)!;
    expect(job.reserved).toEqual(Object.fromEntries(q.lines.map((l) => [l.resource, l.need])));
    expect(job.progress).toBe(restoreHeadStart(c, s, 'hull.ragline.jackal'));
    expect(job.progress).toBeGreaterThan(0);
    expect(Math.ceil((jobTicks(c, job) - job.progress) / 30)).toBe(q.seconds);
    expect(restoreHeadStart(c, damaged, 'hull.ragline.jackal')).toBe(0);
  });
});

describe('content/specialists.json', () => {
  it('the shipped file is valid and every specialist in it is unlocked by a flag a mission sets; bad entries are refused by the loader', () => {
    // Whatever ships must be reachable: a flag a mission sets, a mastery goal's own flag (src/domain/mastery.ts), or one
    // of ticket B1's three side quests' flags while B1's mission is not in content yet (it sets them when it lands).
    const set = reachableUnlocks(base);
    for (const sp of base.specialists.values()) expect(set.has(sp.unlockedBy), sp.id).toBe(true);
    const bad = (specialists: unknown): boolean => {
      try {
        loadContent({ ...rawContent(), specialists: { specialists } });
        return false;
      } catch {
        return true;
      }
    };
    const ok = { id: 'specialist.x', name: 'X', unlockedBy: 'mastery.x', effects: [{ kind: 'repair', permille: 850 }], description: 'Repairs cost less.' };
    expect(bad([ok])).toBe(false);
    expect(bad([{ ...ok, effects: [{ kind: 'warp', permille: 850 }] }])).toBe(true);
    expect(bad([{ ...ok, effects: [{ kind: 'repair', permille: 400 }] }])).toBe(true);
    expect(bad([{ ...ok, effects: [{ kind: 'repair', permille: 1600 }] }])).toBe(true);
    expect(bad([{ ...ok, effects: [{ kind: 'repair', permille: 850.5 }] }])).toBe(true);
    expect(bad([{ ...ok, effects: [] }])).toBe(true);
    expect(bad([{ ...ok, id: 'x' }])).toBe(true);
    expect(bad([ok, ok])).toBe(true); // duplicate id
    expect(bad(Array.from({ length: 17 }, (_, i) => ({ ...ok, id: `specialist.x${i}` })))).toBe(true);
  });
});
