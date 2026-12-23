import { describe, expect, it } from 'vitest';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { gateRoute, selectReachMap, selectSectorMap, selectSystemMap } from '../../src/application/navigation.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { selectHangar, selectTarget, selectTrade, selectWorkshop } from '../../src/application/selectors.ts';
import { cueForEvent } from '../../src/audio/routing.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { homeStation } from '../../src/domain/combat.ts';
import { applyCommand, FUEL_CELL } from '../../src/domain/commands.ts';
import { bountyCounts, stepContracts } from '../../src/domain/contracts.ts';
import type { Content } from '../../src/domain/content-types.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { quoteBuy, quoteSell } from '../../src/domain/market.ts';
import { createNewGame, generateSectorRocks } from '../../src/domain/new-game.ts';
import { engages, hailOf } from '../../src/domain/patrols.ts';
import { stationBand } from '../../src/domain/reputation.ts';
import type { ContractState, EnemyState, GameEvent, GameState } from '../../src/domain/state.ts';
import { restrictedBlocker } from '../../src/domain/trade.ts';
import { visibleContacts } from '../../src/domain/world.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { assertInvariants, cmd, must, openWorld, rawContent, steps } from './helpers.ts';

/**
 * M4-09a: Kepler, the fourth system (masterplan v1.0 §3: "Kepler / Ch4 | Helix Gate, Narrow Crossing,
 * Ore Crown | alloy metals, corporate markets | blockades, claim disputes"; graph Cinder—Kepler, Drift—Kepler).
 */
const content = bundledContent();
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const KEPLER = 'system.kepler';
const CROSSING = 'sector.kepler.narrow-crossing';
const GATE = 'sector.kepler.helix-gate';
const CROWN = 'sector.kepler.ore-crown';
const SECTORS = [GATE, CROSSING, CROWN];
const FOUNDRY = 'sector.cinder.foundry-exchange';
const FREEPORT = 'sector.drift.freeport';
const NICKEL = 'resource.nickel-ore';
const ALLOY = 'resource.alloy-plates';
const PLATES = 'resource.ferrite-plates';
const HELIX = 'faction.helix-consortium';
const CORVETTE = 'enemy.helix.patrol-corvette';
const cinderLane = content.sectors.get(FOUNDRY)!.gates.find((g) => g.id === 'gate.foundry.kepler-lane')!;
const driftLane = content.sectors.get(FREEPORT)!.gates.find((g) => g.id === 'gate.freeport.kepler-lane')!;
const station = (sector: string) => content.sectors.get(sector)!.stations[0]!;
const helixGate = station(GATE);

/** Jump through a gate from inside its ring. */
function through(s: GameState, gateId: string, c: Content = content): GameState {
  const g = c.sectors.get(s.sectorId)!.gates.find((x) => x.id === gateId)!;
  return must(c, { ...s, ship: { ...s.ship, x: g.x, y: g.y, vx: 0, vy: 0 } }, { type: 'Jump', gate: g.id });
}

/** Fly the gate route to a sector, whatever it is. */
function travel(s: GameState, to: string): GameState {
  let t = s;
  for (const g of gateRoute(content, t.sectorId, to)!) t = through(t, g);
  return t;
}

/** A pilot past the onboarding, with the chapter flags up to Kepler and `fuel` cells. */
function pilot(fuel: number, kepler = true): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  const flags = { ...s.flags, 'unlock.drift': true as const, ...(kepler ? { 'unlock.kepler': true as const } : {}) };
  s = { ...s, flags, cargo: fuel > 0 ? { [FUEL_CELL]: fuel } : {} };
  return s;
}

/** Parked at the Foundry Exchange's Kepler lane with `fuel` cells. */
function atCinderLane(fuel: number, kepler: boolean): GameState {
  let s = travel(pilot(fuel + 1, kepler), FOUNDRY);
  s = { ...s, cargo: fuel > 0 ? { [FUEL_CELL]: fuel } : {} };
  return { ...s, ship: { ...s.ship, x: cinderLane.x - 20, y: cinderLane.y, vx: 0, vy: 0 } };
}

function inCrossing(): GameState {
  return must(content, atCinderLane(3, true), { type: 'Jump', gate: cinderLane.id });
}

function dockAt(s: GameState, sectorId: string): GameState {
  const st = station(sectorId);
  return must(content, must(content, { ...s, ship: { ...s.ship, x: st.x, y: st.y + st.collisionRadius + 30, vx: 0, vy: 0 } }, { type: 'Dock', station: st.id }), { type: 'SkipDocking' });
}

describe('the Kepler system', () => {
  it('is on the Reach map with its three masterplan zones, joined to Cinder and the Drift by lanes that cost a fuel cell', () => {
    const kepler = content.systems.get(KEPLER)!;
    expect(kepler.sectors.map((x) => content.sectors.get(x.sector)!.name)).toEqual(['Helix Gate', 'Narrow Crossing', 'Ore Crown']);
    expect(kepler.zones).toEqual(['Helix Gate', 'Narrow Crossing', 'Ore Crown']);
    expect(selectReachMap(content, createNewGame(content)).systems.find((x) => x.id === KEPLER)).toMatchObject({ open: true, chapter: 4 });
    // The masterplan graph: Cinder—Kepler, Drift—Kepler.
    expect(content.systemLinks).toContainEqual(['system.cinder', KEPLER]);
    expect(content.systemLinks).toContainEqual(['system.drift', KEPLER]);
    // Both lanes come out in Narrow Crossing (the corridor), one cell each way; the Kepler side never locks you in.
    const crossing = content.sectors.get(CROSSING)!;
    for (const lane of [cinderLane, driftLane]) {
      expect(lane).toMatchObject({ fuel: 1, requires: { flag: 'unlock.kepler' } });
      expect(lane.to.sector).toBe(CROSSING);
      const back = crossing.gates.find((g) => g.id === lane.to.gate)!;
      expect(back).toMatchObject({ fuel: 1, requires: null });
      expect(back.to.gate).toBe(lane.id);
    }
    for (const id of SECTORS) for (const g of content.sectors.get(id)!.gates) if (content.sectors.get(g.to.sector)!.system === KEPLER) expect(g.fuel).toBe(0);
    // Sizes comparable to the other systems: every zone at least as large as Dock Nine, with a real field.
    for (const id of SECTORS) {
      const s = content.sectors.get(id)!;
      expect(s.halfWidth * s.halfHeight).toBeGreaterThanOrEqual(1800 * 1200);
      expect(s.field.count + s.field.clusters.reduce((n, c) => n + c.count, 0)).toBeGreaterThanOrEqual(60);
    }
    // Courses route from home to Ore Crown through Cinder: three lanes' worth of gates.
    expect(gateRoute(content, 'sector.anchor.dock-nine', CROWN)).toEqual(['gate.dock-nine.shale', 'gate.shale.cinder-lane', 'gate.foundry.kepler-lane', 'gate.crossing.ore-crown']);
    // Adding Kepler did not change the routes the Drift and Cinder already had.
    expect(gateRoute(content, FREEPORT, FOUNDRY)).toEqual(['gate.freeport.cinder-lane', 'gate.slag.foundry']);
  });

  it('the lanes stay closed until chapter 3 ends, saying why on the target card and in the refusal', () => {
    const closed = atCinderLane(2, false);
    expect(applyCommand(content, closed, cmd({ type: 'Jump', gate: cinderLane.id }))).toMatchObject({ ok: false, code: 'gate-locked', detail: cinderLane.requires!.lockedText });
    expect(selectTarget(content, must(content, closed, { type: 'SelectTarget', target: cinderLane.id }))!.action).toMatchObject({ enabled: false, reason: cinderLane.requires!.lockedText });
    let drift = travel(pilot(3, false), FREEPORT);
    drift = { ...drift, ship: { ...drift.ship, x: driftLane.x, y: driftLane.y + 20 } };
    expect(applyCommand(content, drift, cmd({ type: 'Jump', gate: driftLane.id }))).toMatchObject({ ok: false, code: 'gate-locked', detail: driftLane.requires!.lockedText });
    // Mission 3.3 is what opens them (masterplan: "Unlock Kepler").
    expect(content.missions.get('mission.ch3.broken-armada')!.rewards).toContainEqual({ type: 'flag', key: 'unlock.kepler' });
  });

  it('once open, a jump needs a cell, burns exactly one, arrives in Narrow Crossing, and the Drift lane works both ways', () => {
    expect(applyCommand(content, atCinderLane(0, true), cmd({ type: 'Jump', gate: cinderLane.id }))).toMatchObject({ ok: false, code: 'no-fuel' });
    const r = applyCommand(content, atCinderLane(2, true), cmd({ type: 'Jump', gate: cinderLane.id }));
    if (!r.ok) throw new Error(r.detail);
    const s = r.value.state;
    expect(s.sectorId).toBe(CROSSING);
    expect(s.cargo[FUEL_CELL]).toBe(1);
    expect(r.value.events).toContainEqual({ type: 'LaneJumped', gate: cinderLane.id, fuel: 1, system: KEPLER });
    const arrival = content.sectors.get(CROSSING)!.gates.find((g) => g.id === cinderLane.to.gate)!;
    expect(Math.hypot(s.ship.x - arrival.x, s.ship.y - arrival.y)).toBeCloseTo(90, 5);
    for (const a of s.asteroids) expect(Math.hypot(a.x - s.ship.x, a.y - s.ship.y)).toBeGreaterThan(a.radius + 40);
    // Out to the Drift and back, a cell each way.
    const drift = through(s, 'gate.crossing.drift-lane');
    expect(drift.sectorId).toBe(FREEPORT);
    expect(drift.cargo[FUEL_CELL] ?? 0).toBe(0);
    const back = through({ ...drift, cargo: { [FUEL_CELL]: 1 } }, driftLane.id);
    expect(back.sectorId).toBe(CROSSING);
    // The local gates are free, and every arrival is clear of rock.
    let t = through(back, 'gate.crossing.helix-gate');
    expect(t.sectorId).toBe(GATE);
    t = through(t, 'gate.helix.crown');
    expect(t.sectorId).toBe(CROWN);
    for (const a of t.asteroids) expect(Math.hypot(a.x - t.ship.x, a.y - t.ship.y)).toBeGreaterThan(a.radius + 40);
    t = through(t, 'gate.crown.crossing');
    expect(t.sectorId).toBe(CROSSING);
    expect(t.cargo[FUEL_CELL] ?? 0).toBe(0);
    assertInvariants(content, t);
  });

  it('a ship burned out anywhere in Kepler is towed to a station in its own sector, or to the Helix Gate', () => {
    expect(homeStation(content, content.sectors.get(CROSSING)!).station.id).toBe('station.kepler.crossing-customs');
    expect(homeStation(content, content.sectors.get(CROWN)!).station.id).toBe('station.kepler.crown-watch');
    expect(homeStation(content, content.sectors.get(GATE)!).station.id).toBe(helixGate.id);
    let s = through(inCrossing(), 'gate.crossing.ore-crown');
    s = { ...s, combat: { ...s.combat, shield: 0, hull: 0 } };
    const events: GameEvent[] = [];
    s = steps(content, s, HOLD, 5, events);
    expect(events.find((e) => e.type === 'ShipDisabled')).toMatchObject({ station: 'station.kepler.crown-watch' });
    assertInvariants(content, s);
  });
});

describe('Kepler markets (corporate markets, alloy metals)', () => {
  const s0 = createNewGame(content);
  const sell = (sector: string, resource: string, units = 1) => {
    const st = station(sector);
    return quoteSell(content.resources.get(resource)!, { target: st.market[resource]!.target, stock: s0.markets[st.id]!.stock[resource]! }, units).total;
  };
  const buy = (sector: string, resource: string, units = 1) => {
    const st = station(sector);
    const q = quoteBuy(content.resources.get(resource)!, { target: st.market[resource]!.target, stock: s0.markets[st.id]!.stock[resource]! }, units);
    expect(q.units).toBe(units);
    return q.total;
  };

  it('the Helix Gate is a Helix Consortium hub: high-volume stock, a premium workshop, Helix Forge hulls and a board of volume orders', () => {
    expect(helixGate.faction).toBe(HELIX);
    // High volume: its targets dwarf every other station's.
    const others = [...content.sectors.values()].flatMap((x) => x.stations).filter((x) => x.id !== helixGate.id);
    expect(helixGate.market[NICKEL]!.target).toBeGreaterThan(Math.max(...others.map((x) => x.market[NICKEL]?.target ?? 0)));
    expect(helixGate.market[ALLOY]!.target).toBeGreaterThan(Math.max(...others.map((x) => x.market[ALLOY]?.target ?? 0)));
    expect(helixGate.hangar.filter((h) => content.hulls.get(h)!.manufacturer === 'helix-forge').length).toBeGreaterThanOrEqual(5);
    expect(helixGate.moduleShop.length).toBeGreaterThanOrEqual(7);
    expect(helixGate.contracts!.templates).toEqual(expect.arrayContaining(['contract.template.helix-volume', 'contract.template.helix-alloy']));
    expect(content.contractTemplates.get('contract.template.helix-volume')).toMatchObject({ kind: 'deliver', units: [60, 150] });
    let s = dockAt(through(inCrossing(), 'gate.crossing.helix-gate'), GATE);
    expect(s.dockedAt).toBe(helixGate.id);
    expect(s.contracts.boards[helixGate.id]!.offers.length).toBe(4);
    // Its bounties are on raiders, never on Helix's own patrols, and only in sectors raiders work.
    for (const c of s.contracts.boards[helixGate.id]!.offers) if (c.terms.kind === 'bounty') expect([CROSSING, CROWN]).toContain(c.terms.sector);
    expect(stationBand(s, helixGate)).toBe('neutral');
    s = must(content, { ...s, credits: 2000 }, { type: 'Buy', resource: FUEL_CELL, units: 2, quoteVersion: s.markets[helixGate.id]!.version });
    expect(s.cargo[FUEL_CELL]).toBe(4);
    assertInvariants(content, s);
  });

  it('prices differ by hub: Helix buys Drift and Cinder goods dear, sells its nickel cheap, and the Union pays miners fairer', () => {
    // A full Kestrel hold (50) of quartz or carbon from the Freeport sells at the Gate for well over two lane cells.
    expect(sell(GATE, 'resource.quartz-crystal', 50) - buy(FREEPORT, 'resource.quartz-crystal', 50)).toBeGreaterThan(500);
    expect(sell(GATE, 'resource.carbon-ore', 50) - buy(FREEPORT, 'resource.carbon-ore', 50)).toBeGreaterThan(300);
    // Nickel is cheap at the Gate and dear where it is not mined: the Foundry Exchange pays for a hold.
    expect(sell(FOUNDRY, NICKEL, 50) - buy(GATE, NICKEL, 50)).toBeGreaterThan(300);
    // A miner selling nickel at Crown Watch gets more than the Gate would pay (masterplan: the Union protects independent claims).
    expect(sell(CROWN, NICKEL)).toBeGreaterThan(sell(GATE, NICKEL));
    expect(sell(CROWN, ALLOY)).toBeGreaterThan(sell(GATE, ALLOY));
    // No round trip at one station makes money (masterplan: positive spread).
    for (const sector of SECTORS) for (const r of Object.keys(station(sector).market)) expect(buy(sector, r)).toBeGreaterThan(sell(sector, r));
  });

  it('the restricted list: alloy, the ion cannon and the heavy Helix hulls need a permit or Trusted standing, and close to the restricted', () => {
    let s = dockAt(through(inCrossing(), 'gate.crossing.helix-gate'), GATE);
    s = { ...s, credits: 200_000, cargo: {} };
    const v = s.markets[helixGate.id]!.version;
    const text = helixGate.restricted!.lockedText;
    expect(applyCommand(content, s, cmd({ type: 'Buy', resource: ALLOY, units: 10, quoteVersion: v }))).toMatchObject({ ok: false, code: 'restricted', detail: text });
    expect(applyCommand(content, s, cmd({ type: 'BuyModule', module: 'module.weapon.ion-cannon-mk1' }))).toMatchObject({ ok: false, code: 'restricted', detail: text });
    expect(applyCommand(content, s, cmd({ type: 'BuyHull', hull: 'hull.helix.bastion' }))).toMatchObject({ ok: false, code: 'restricted', detail: text });
    // The docked views show the same reason, from the same function.
    expect(selectTrade(content, s)!.rows.find((r) => r.resource === ALLOY)!.buyBlocked).toBe(text);
    expect(selectWorkshop(content, s)!.slots.flatMap((x) => x.offers).find((o) => o.module.id === 'module.weapon.ion-cannon-mk1')!.blocked).toBe(text);
    expect(selectHangar(content, s)!.forSale.find((h) => h.hull === 'hull.helix.bastion')!.blocked).toBe(text);
    // Ordinary goods, the corvette hulls and fuel are open to anyone.
    expect(restrictedBlocker(content, s, helixGate, FUEL_CELL)).toBeNull();
    expect(selectHangar(content, s)!.forSale.find((h) => h.hull === 'hull.helix.tern')!.blocked).toBeNull();
    expect(must(content, s, { type: 'Buy', resource: NICKEL, units: 10, quoteVersion: v }).cargo[NICKEL]).toBe(10);
    // A permit opens it; so does Trusted standing; restricted standing closes it whatever papers you hold.
    const permit = { ...s, flags: { ...s.flags, 'helix.permit': true as const } };
    expect(must(content, permit, { type: 'Buy', resource: ALLOY, units: 10, quoteVersion: v }).cargo[ALLOY]).toBe(10);
    const trusted = { ...s, reputation: { [HELIX]: 25 } };
    expect(must(content, trusted, { type: 'BuyHull', hull: 'hull.helix.bastion' }).hangar.length).toBe(1);
    const flagged = { ...permit, reputation: { [HELIX]: -30 } };
    expect(applyCommand(content, flagged, cmd({ type: 'Buy', resource: ALLOY, units: 10, quoteVersion: v }))).toMatchObject({ ok: false, code: 'restricted', detail: expect.stringMatching(/closed to you: make amends with the Helix Consortium/) });
    // Selling to the station is never restricted.
    const holding = { ...s, cargo: { [ALLOY]: 5 } };
    expect(must(content, holding, { type: 'Sell', resource: ALLOY, units: 5, quoteVersion: v }).cargo[ALLOY]).toBeUndefined();
    // The permit also cuts the Gate's clearing fee and the Crossing's customs duty.
    expect(selectTrade(content, permit)!.brokerage!.percent).toBe('1%');
    expect(selectTrade(content, s)!.brokerage!.percent).toBe('4%');
  });

  it('content refuses a restricted list naming something the station does not sell, or fuel', () => {
    const raw = rawContent() as unknown as { sectors: { sectors: { id: string; stations: { id: string; restricted?: Record<string, unknown> }[] }[] } };
    const gate = raw.sectors.sectors.find((s) => s.id === GATE)!.stations[0]!;
    gate.restricted = { goods: ['resource.water-ice', 'resource.boarding-charge', 'resource.fuel-cell'], modules: ['module.utility.boarding-pod'], hulls: ['hull.union.titan'], permit: 'helix.permit', minStanding: 25, lockedText: 'No.' };
    expect(() => loadContent(raw as unknown as RawContent)).toThrow(/restricts resource\.boarding-charge[\s\S]*restricts module\.utility\.boarding-pod[\s\S]*restricts hull\.union\.titan[\s\S]*fuel cells cannot be restricted/);
  });
});

describe('nickel and alloy (masterplan: nickel 32 Cr, Kepler+, alloys)', () => {
  it('nickel is the masterplan ore (Kepler+), rich around Ore Crown, absent from every system before Kepler', () => {
    expect(content.resources.get(NICKEL)).toMatchObject({ referencePrice: 32, hardnessPermille: 800, kind: 'raw', asteroidSprite: 'asteroid.nickel' });
    const nickelRocks = (id: string) => generateSectorRocks(content, id).filter((a) => a.resource === NICKEL).length;
    for (const id of SECTORS) expect(nickelRocks(id)).toBeGreaterThan(0);
    expect(nickelRocks(CROWN)).toBeGreaterThan(nickelRocks(CROSSING));
    expect(nickelRocks(CROWN)).toBeGreaterThan(70);
    for (const s of content.sectors.values()) if (content.systems.get(s.system)!.chapter < content.systems.get(KEPLER)!.chapter) expect(nickelRocks(s.id), s.id).toBe(0);
    // Nowhere is richer in it than Ore Crown.
    for (const s of content.sectors.values()) if (s.id !== CROWN) expect(nickelRocks(s.id), s.id).toBeLessThan(nickelRocks(CROWN));
    const shoulder = content.sectors.get(CROWN)!.field.clusters.find((c) => c.id === 'cluster.crown-shoulder')!;
    const rich = generateSectorRocks(content, CROWN).filter((a) => Math.hypot(a.x - shoulder.x, a.y - shoulder.y) <= shoulder.radius && a.resource === NICKEL);
    expect(rich.length).toBeGreaterThan(shoulder.count * 0.8);
  });

  it('the whole chain by commands: mine nickel at Ore Crown, fly it home, smelt it with the chapter 3 licence into alloy, sell the alloy', () => {
    let s = pilot(4);
    s = { ...s, credits: 50_000, flags: { ...s.flags, 'licence.smelter': true } };
    s = travel(s, CROWN);
    expect(s.cargo[FUEL_CELL]).toBe(2);
    const rock = s.asteroids.find((a) => a.resource === NICKEL && a.kind === 'large' && a.remaining >= 40)!;
    s = { ...s, ship: { ...s.ship, x: rock.x + rock.radius + 30, y: rock.y, vx: 0, vy: 0 } };
    s = must(content, s, { type: 'SelectTarget', target: rock.id });
    s = must(content, s, { type: 'StartMining' });
    s = steps(content, s, HOLD, 30 * 10);
    // A Mk I laser cuts 2 units a second of ordinary ore; nickel is 0.8 as hard: 16 in ten seconds.
    expect(s.cargo[NICKEL]).toBe(16);
    s = steps(content, s, HOLD, 30 * 10);
    expect(s.cargo[NICKEL]).toBe(32);
    s = must(content, s, { type: 'StopMining' });
    // Home: two lanes back, a cell each.
    s = travel(s, 'sector.anchor.dock-nine');
    expect(s.cargo[FUEL_CELL] ?? 0).toBe(0);
    const site = content.sectors.get('sector.anchor.dock-nine')!.claimSites[0]!;
    s = { ...s, ship: { ...s.ship, x: site.x, y: site.y + 30 } };
    s = must(content, s, { type: 'Claim', site: site.id });
    s = { ...s, colonies: [{ ...s.colonies[0]!, storage: { [PLATES]: 40, 'resource.glass': 12 } }] };
    for (let i = 0; i < 2; i++) s = must(content, s, { type: 'Build', def: 'building.power.solar-array', socket: s.colonies[0]!.buildings.length });
    s = must(content, s, { type: 'Build', def: 'building.industry.smelter', socket: s.colonies[0]!.buildings.length });
    const smelter = s.colonies[0]!.buildings.at(-1)!;
    s = must(content, s, { type: 'Transfer', resource: NICKEL, units: 32, direction: 'to-colony' });
    s = must(content, s, { type: 'SetRecipe', building: smelter.id, recipe: 'recipe.alloy-plates' });
    s = steps(content, s, HOLD, 25 * 30 * 2 + 4);
    expect(s.colonies[0]!.storage[ALLOY]).toBe(6);
    expect(s.colonies[0]!.storage[NICKEL]).toBeLessThanOrEqual(32 - 6);
    // And the alloy sells at home, where the Union pays for it.
    s = must(content, s, { type: 'Transfer', resource: ALLOY, units: 6, direction: 'to-ship' });
    s = dockAt(s, 'sector.anchor.dock-nine');
    const dock = station('sector.anchor.dock-nine');
    const before = s.credits;
    s = must(content, s, { type: 'Sell', resource: ALLOY, units: 6, quoteVersion: s.markets[dock.id]!.version });
    expect(s.credits - before).toBeGreaterThan(6 * 55);
    assertInvariants(content, s);
  });
});

describe('Helix security (masterplan §9: patrol corvette, shield frigate)', () => {
  /** Out in the corridor, away from Crossing Customs' guns, with a claim (raids follow a claim) and a raid due now. */
  function corridor(standing: number, enemy = 1): GameState {
    let s = inCrossing();
    s = { ...s, ship: { ...s.ship, x: -1450, y: 20, vx: 0, vy: 0 }, reputation: { [HELIX]: standing } };
    return { ...s, encounter: { ...s.encounter, nextSpawnTick: s.tick + 1, nextEnemy: enemy } };
  }

  it('content: two Helix enemies on Helix hulls, no bounty on their heads, patrols that warn before they fight', () => {
    const corvette = content.enemies.get(CORVETTE)!;
    const frigate = content.enemies.get('enemy.helix.shield-frigate')!;
    for (const e of [corvette, frigate]) {
      expect(e.faction).toBe(HELIX);
      expect(content.hulls.get(e.captureHull!)!.manufacturer).toBe('helix-forge');
      expect(e.bounty).toBe(0);
      expect(e.patrol).toMatchObject({ engagesAtOrBelow: -60, warnsAtOrBelow: -25 });
    }
    // The frigate is the shield wall: more shield than any raider, slower, and it holds its line.
    expect(frigate.shield).toBeGreaterThan(Math.max(...[...content.enemies.values()].filter((e) => e.faction !== HELIX && e.boss === null).map((e) => e.shield)));
    expect(frigate.speed).toBeLessThan(corvette.speed);
    expect(frigate.fleeBelowPercent).toBe(0);
    // They patrol Kepler and, from chapter 7, Red Meridian's Siege Line (the corvette checks papers on the front,
    // docs/design/campaign-ch7-8-2026-12.md §3.2), and nowhere else; the corridor has Red Wake runners too.
    for (const s of content.sectors.values()) for (const e of s.threat?.enemies ?? []) if (content.enemies.get(e)!.faction === HELIX) expect(s.system === KEPLER || (s.id === 'sector.red-meridian.siege-line' && e === CORVETTE), `${s.id} ${e}`).toBe(true);
    expect(content.sectors.get(CROSSING)!.threat!.enemies).toEqual(expect.arrayContaining([CORVETTE, 'enemy.helix.shield-frigate', 'enemy.red-wake.runner']));
  });

  it('in good standing a patrol closes, hails, and moves on without a shot, never put under your guns', () => {
    let s = corridor(0);
    const events: GameEvent[] = [];
    s = steps(content, s, HOLD, 2, events);
    const spawned = events.find((e) => e.type === 'EnemySpawned');
    expect(spawned).toMatchObject({ def: CORVETTE });
    expect(s.target).toBeNull();
    expect(selectTarget(content, { ...s, target: s.encounter.enemy!.id })).toMatchObject({ hostile: false, detail: expect.stringMatching(/Patrol: closing to check your transponder/) });
    s = steps(content, s, HOLD, 30 * 20, events);
    expect(events.find((e) => e.type === 'PatrolHailed')).toMatchObject({ def: CORVETTE, warning: false });
    expect(events.filter((e) => e.type === 'ShipHit')).toEqual([]);
    expect(events.find((e) => e.type === 'EnemyLeft')).toMatchObject({ reason: 'broke-off' });
    expect(s.encounter.enemy).toBeNull();
    expect(s.reputation[HELIX]).toBe(0);
    expect(cueForEvent(events.find((e) => e.type === 'PatrolHailed')!)).toBe('comms.open');
    assertInvariants(content, s);
  });

  it('when your standing is flagged (restricted) it warns you instead, and still passes', () => {
    const events: GameEvent[] = [];
    const s = steps(content, corridor(-30), HOLD, 30 * 20, events);
    expect(events.find((e) => e.type === 'PatrolHailed')).toMatchObject({ warning: true });
    expect(hailOf(content.enemies.get(CORVETTE)!, s)!.text).toBe(content.enemies.get(CORVETTE)!.patrol!.warning);
    expect(events.filter((e) => e.type === 'ShipHit')).toEqual([]);
  });

  it('when you are wanted (hostile) it attacks on sight like a raider', () => {
    const events: GameEvent[] = [];
    const s = steps(content, corridor(-70), HOLD, 2, events);
    expect(s.target).toBe(s.encounter.enemy!.id);
    expect(selectTarget(content, s)!.hostile).toBe(true);
    steps(content, s, HOLD, 30 * 15, events);
    expect(events.some((e) => e.type === 'PatrolHailed')).toBe(false);
    expect(events.filter((e) => e.type === 'ShipHit').length).toBeGreaterThan(0);
  });

  it('firing on a patrol that was passing costs standing once, and it fights back', () => {
    let s = corridor(0);
    s = steps(content, s, HOLD, 2);
    const enemy = s.encounter.enemy!;
    // Bring it into the autocannon's reach, still closing.
    const close: EnemyState = { ...enemy, x: s.ship.x + 140, y: s.ship.y, mode: 'approach' };
    s = { ...s, encounter: { ...s.encounter, enemy: close } };
    s = must(content, s, { type: 'SelectTarget', target: close.id });
    expect(selectTarget(content, s)!.action).toMatchObject({ kind: 'attack', reason: expect.stringMatching(/Not hostile: firing on it costs 6 Helix Consortium standing/) });
    s = must(content, s, { type: 'SetFiring', firing: true });
    const events: GameEvent[] = [];
    s = steps(content, s, HOLD, 30 * 8, events);
    expect(events.filter((e) => e.type === 'PatrolProvoked')).toEqual([{ type: 'PatrolProvoked', enemy: close.id, faction: HELIX }]);
    expect(s.reputation[HELIX]).toBeLessThanOrEqual(-6);
    expect(events.filter((e) => e.type === 'ShipHit').length).toBeGreaterThan(0);
    expect(engages(content.enemies.get(CORVETTE)!, s.encounter.enemy ?? close, s)).toBe(true);
  });

  it('destroying one pays nothing and costs Helix standing through the shared reputation code', () => {
    let s = steps(content, corridor(-70), HOLD, 2);
    // Nose on it and one gun cycle to fire (M6-COMBAT-01: fixed forward guns, autocannon cadence).
    s = { ...s, ship: { ...s.ship, heading: Math.PI / 2 }, encounter: { ...s.encounter, enemy: { ...s.encounter.enemy!, x: s.ship.x + 100, y: s.ship.y, hull: 1, shield: 0 } } };
    s = must(content, s, { type: 'SetFiring', firing: true });
    const events: GameEvent[] = [];
    const credits = s.credits;
    // (M7-COMBAT-PROJECTILES: and the time for the shot to catch it; it is pulling away.)
    s = steps(content, s, HOLD, 45, events);
    expect(events.find((e) => e.type === 'EnemyDestroyed')).toMatchObject({ bounty: 0 });
    expect(s.credits).toBe(credits);
    expect(s.reputation[HELIX]).toBe(-72);
  });

  it('a scripted Helix blockade always fights: patrol manners are for ordinary patrols', () => {
    const s = corridor(0);
    const def = content.enemies.get(CORVETTE)!;
    const posted: EnemyState = { id: 'enemy.instance.9', def: CORVETTE, x: 0, y: 0, heading: 0, hull: 260_000, shield: 160_000, lastHitTick: 0, mode: 'approach', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: 'encounter.blockade', ...ENEMY_EXTRAS };
    expect(engages(def, posted, s)).toBe(true);
    expect(engages(def, { ...posted, encounter: null }, s)).toBe(false);
  });

  it('bounties count only their targets: a Helix security tender pays for Red Wake, never for Helix ships', () => {
    const tender = content.contractTemplates.get('contract.template.helix-security')!;
    if (tender.kind !== 'bounty') throw new Error('not a bounty');
    expect(bountyCounts(tender, HELIX, 'faction.red-wake')).toBe(true);
    expect(bountyCounts(tender, HELIX, HELIX)).toBe(false);
    // A bounty with no listed targets counts anyone but the issuer's own ships.
    const plain = content.contractTemplates.get('contract.template.bounty')!;
    if (plain.kind !== 'bounty') throw new Error('not a bounty');
    expect(bountyCounts(plain, 'faction.belt-union', HELIX)).toBe(true);
    expect(bountyCounts(plain, 'faction.belt-union', 'faction.belt-union')).toBe(false);
    const contract: ContractState = { id: 'contract.helix-gate.1', template: tender.id, station: helixGate.id, terms: { kind: 'bounty', sector: CROSSING, count: 2 }, reward: 900, reputation: 4, progress: 0 };
    const s = { ...inCrossing(), contracts: { ...inCrossing().contracts, accepted: [contract] } };
    const kill: GameEvent[] = [{ type: 'EnemyDestroyed', enemy: 'enemy.instance.1', bounty: 0 }];
    expect(stepContracts(content, s, kill, HELIX).contracts.accepted[0]!.progress).toBe(0);
    expect(stepContracts(content, s, kill, 'faction.red-wake').contracts.accepted[0]!.progress).toBe(1);
  });

  it('content refuses a patrol that would fight before it warns, and a patrolling boss', () => {
    const raw = rawContent() as unknown as { enemies: { enemies: Record<string, unknown>[] } };
    const corvette = raw.enemies.enemies.find((e) => e['id'] === CORVETTE)!;
    corvette['patrol'] = { engagesAtOrBelow: -20, warnsAtOrBelow: -25, hail: 'h', warning: 'w', provokedReputation: -6 };
    const breaker = raw.enemies.enemies.find((e) => e['id'] === 'enemy.red-wake.breaker')!;
    breaker['patrol'] = { engagesAtOrBelow: -60, warnsAtOrBelow: -25, hail: 'h', warning: 'w', provokedReputation: -6 };
    expect(() => loadContent(raw as unknown as RawContent)).toThrow(/breaker: a boss cannot be a patrol[\s\S]*patrol-corvette: a patrol must warn/);
  });
});

describe('Ore Crown, the disputed rock', () => {
  const crown = content.sectors.get(CROWN)!;
  const site = crown.claimSites.find((c) => c.id === 'site.kepler.ore-crown')!;

  it('is a big claimable site locked by its deed, with the reason on the target card, the chart and the refusal', () => {
    expect(site.requires).toMatchObject({ flag: 'deed.ore-crown' });
    expect(site.sockets.length).toBe(8);
    expect(site.collisionRadius).toBeGreaterThan(content.sectors.get('sector.anchor.dock-nine')!.claimSites[0]!.collisionRadius);
    // A pilot with no claim yet (the colonies ticket owns several claims), next to the rock.
    let s = travel(pilot(3), CROWN);
    s = { ...s, colonies: [], ship: { ...s.ship, x: site.x, y: site.y + site.collisionRadius + 30 } };
    expect(applyCommand(content, s, cmd({ type: 'Claim', site: site.id }))).toMatchObject({ ok: false, code: 'claim-locked', detail: site.requires!.lockedText });
    s = must(content, s, { type: 'SelectTarget', target: site.id });
    expect(selectTarget(content, s)!.action).toMatchObject({ enabled: false, reason: site.requires!.lockedText });
    expect(selectSectorMap(content, s).places.find((p) => p.id === site.id)).toMatchObject({ kind: 'claim' });
    // With the deed, it can be staked.
    const deeded = { ...s, flags: { ...s.flags, 'deed.ore-crown': true as const } };
    expect(must(content, deeded, { type: 'Claim', site: site.id }).colonies[0]!.site).toBe(site.id);
  });

  it('keeps open water for chapter 4 and the rock is surrounded by its rich nickel, not buried in it', () => {
    const rocks = generateSectorRocks(content, CROWN);
    for (const a of rocks) expect(Math.hypot(a.x - site.x, a.y - site.y)).toBeGreaterThan(site.collisionRadius);
    const commons = crown.field.clearings.find((c) => c.id === 'clearing.crown-commons')!;
    for (const a of rocks) expect(Math.hypot(a.x - commons.x, a.y - commons.y)).toBeGreaterThanOrEqual(commons.radius + a.radius);
    // Within 2400 (1200 before every sector doubled): twice the radius, four times the area at the same density.
    const nearby = rocks.filter((a) => a.resource === NICKEL && Math.hypot(a.x - site.x, a.y - site.y) < 2400);
    expect(nearby.length).toBeGreaterThan(15 * 4);
    // The corridor in Narrow Crossing is open water from lane to lane (the blockade is the walls either side).
    const corridor = content.sectors.get(CROSSING)!.field.clearings.filter((c) => c.id.startsWith('clearing.crossing-'));
    expect(corridor.length).toBe(5);
    for (const a of generateSectorRocks(content, CROSSING)) for (const c of corridor) expect(Math.hypot(a.x - c.x, a.y - c.y)).toBeGreaterThanOrEqual(c.radius + a.radius);
  });
});

describe('people Kepler is waiting for (chapter 4 casts them)', () => {
  const people = [
    { sector: GATE, contact: 'contact.sable-rook', flag: 'kepler.rook', speaker: 'Director Sable Rook' },
    { sector: CROSSING, contact: 'contact.inspector-varga', flag: 'kepler.inspector', speaker: 'Inspector Ilse Varga' },
    { sector: CROWN, contact: 'contact.oriel-banda', flag: 'kepler.claims-officer', speaker: 'Oriel Banda' },
    { sector: CROWN, contact: 'contact.ivo-crown', flag: 'kepler.ivo', speaker: 'Ivo Serrat' },
    { sector: CROWN, contact: 'contact.pell-achterberg', flag: 'kepler.surveyor', speaker: 'Pell Achterberg' },
    { sector: CROWN, contact: 'contact.arbiter-zekk', flag: 'kepler.arbiter', speaker: 'Zekk-of-Nine' },
  ];

  it('stay hidden until a mission calls them, then appear on the chart and talk, every conversation ending cleanly', () => {
    for (const p of people) {
      const s = travel(pilot(3), p.sector);
      const sector = content.sectors.get(p.sector)!;
      const c = sector.contacts.find((x) => x.id === p.contact)!;
      expect(c.appearsWith).toBe(p.flag);
      const near = { ...s, ship: { ...s.ship, x: c.x + c.collisionRadius + 20, y: c.y, vx: 0, vy: 0 } };
      expect(visibleContacts(sector, near).some((x) => x.id === c.id)).toBe(false);
      expect(selectSectorMap(content, near).places.some((x) => x.id === c.id)).toBe(false);
      expect(applyCommand(content, near, cmd({ type: 'Talk', contact: c.id }))).toMatchObject({ ok: false, code: 'unknown-contact' });
      const called = { ...near, flags: { ...near.flags, [p.flag]: true as const } };
      expect(selectSectorMap(content, called).places.find((x) => x.id === c.id)).toMatchObject({ kind: 'contact' });
      const d = content.dialogues.get(c.dialogue)!;
      expect(Object.values(d.nodes).every((n) => n.speaker === p.speaker)).toBe(true);
      // Every choice of every node, walked: first contact, then the repeat conversation.
      for (let visit = 0; visit < 2; visit++) {
        let talk = must(content, visit === 0 ? called : { ...called, flags: { ...called.flags, ...Object.fromEntries(d.entries.map((e) => [e.flag, true])) } }, { type: 'Talk', contact: c.id });
        for (let guard = 0; guard < 12 && talk.dialogue !== null; guard++) {
          const node = d.nodes[talk.dialogue.node]!;
          const pick = node.choices.find((x) => x.next === null && x.requires.length === 0) ?? node.choices.find((x) => x.requires.length === 0)!;
          talk = must(content, talk, { type: 'ResolveChoice', dialogue: d.id, node: talk.dialogue.node, choice: pick.id });
        }
        expect(talk.dialogue).toBeNull();
        // Placeholder conversations change nothing but a "met" flag: chapter 4 writes what they offer.
        expect(talk.credits).toBe(called.credits);
        expect(talk.cargo).toEqual(called.cargo);
        expect(talk.reputation).toEqual(called.reputation);
        assertInvariants(content, talk);
      }
      // Every node is reachable and every choice leads somewhere real.
      for (const n of Object.values(d.nodes)) for (const ch of n.choices) if (ch.next !== null) expect(d.nodes[ch.next], `${d.id} ${ch.id}`).toBeDefined();
    }
  });

  it('the new faces wear their M5-ART-02 portraits, every listed expression compiled as candidate art; Ivo keeps his', { timeout: 30_000 }, () => {
    const portraits = (buildArt().json.get('registry.json') as { portraits: Record<string, { approval: string }> }).portraits;
    const expected: Record<string, string> = {
      'Director Sable Rook': 'portrait.human.rook',
      'Inspector Ilse Varga': 'portrait.human.varga',
      'Oriel Banda': 'portrait.human.banda',
      'Ivo Serrat': 'portrait.human.ivo',
      'Pell Achterberg': 'portrait.human.achterberg',
      'Zekk-of-Nine': 'portrait.klykk.zekk',
    };
    for (const p of people) {
      const entry = content.portraits.get(p.speaker)!;
      expect(entry.portrait, p.speaker).toBe(expected[p.speaker]);
      expect(entry.expressions[0], p.speaker).toBe('neutral');
      expect(entry.expressions.length, p.speaker).toBeGreaterThanOrEqual(2);
      for (const e of entry.expressions) expect(portraits[`${entry.portrait}.${e}`], `${p.speaker} ${e}`).toMatchObject({ approval: 'candidate' });
    }
  });
});

describe('saves in Kepler', () => {
  it('round-trip at Ore Crown with parked sectors, Kepler markets and a hold of nickel', () => {
    let s = travel(pilot(4), CROWN);
    const rock = s.asteroids.find((a) => a.resource === NICKEL && a.kind === 'large')!;
    s = { ...s, ship: { ...s.ship, x: rock.x + rock.radius + 30, y: rock.y, vx: 0, vy: 0 } };
    s = must(content, s, { type: 'SelectTarget', target: rock.id });
    s = must(content, s, { type: 'StartMining' });
    s = steps(content, s, HOLD, 90);
    const back = decodeSave(encodeSave(s, 7, 1_800_000_000_000), content);
    if (!back.ok) throw new Error(back.detail);
    expect(back.value.state).toEqual(s);
    expect(Object.keys(back.value.state.sectorRocks)).toEqual(expect.arrayContaining([CROSSING, FOUNDRY]));
    expect(back.value.state.markets[helixGate.id]!.stock[NICKEL]).toBe(1700);
  });

  it('a save that finished Broken Armada before Kepler existed gets the lanes on load and opening Kepler markets', () => {
    const base = openWorld(createNewGame(content));
    const chapters = ['mission.ch1.broken-contract', 'mission.ch1.empty-rock', 'mission.ch1.hollow-17', 'mission.ch2.more-hands', 'mission.ch2.ember-run', 'mission.ch2.second-seat', 'mission.ch3.freeport-passage', 'mission.ch3.no-captain', 'mission.ch3.broken-armada'];
    const finished: GameState = { ...base, missions: { ...base.missions, active: {}, completed: chapters, pinned: null } };
    const d = decodeSave(encodeSave(finished, 3, 1_800_000_000_000), content);
    if (!d.ok) throw new Error(d.detail);
    expect(d.value.state.flags['unlock.kepler']).toBe(true);
    expect(d.value.state.credits).toBe(finished.credits);
    // Markets for stations newer than the save open at their content stock.
    expect(d.value.state.markets['station.kepler.crown-watch']!.stock[NICKEL]).toBe(150);
    const early = decodeSave(encodeSave(openWorld(createNewGame(content)), 3, 1_800_000_000_000), content);
    expect(early.ok && early.value.state.flags['unlock.kepler']).toBeFalsy();
  });
});

describe('Kepler maps, determinism and art', () => {
  it('the system chart shows three zones and the three local gates, not the lanes; the sector chart names the lanes', () => {
    const s = inCrossing();
    const view = selectSystemMap(content, s);
    expect(view.name).toBe('Kepler');
    expect(view.sectors.map((x) => [x.name, x.here])).toEqual([['Helix Gate', false], ['Narrow Crossing', true], ['Ore Crown', false]]);
    expect(view.lanes.length).toBe(3);
    const chart = selectSectorMap(content, s);
    const notes = chart.places.filter((p) => p.kind === 'gate').map((p) => p.note);
    expect(notes).toEqual(expect.arrayContaining([expect.stringMatching(/Foundry Exchange in Cinder · 1 fuel cell/), expect.stringMatching(/Freeport in Drift · 1 fuel cell/)]));
    expect(chart.places.some((p) => p.kind === 'station' && p.name === 'Crossing Customs')).toBe(true);
  });

  it('the same seeds give the same Kepler, and the same commands the same state', () => {
    for (const id of SECTORS) expect(generateSectorRocks(content, id)).toEqual(generateSectorRocks(content, id));
    const run = (): GameState => {
      let s = steps(content, inCrossing(), { thrust: { x: 1, y: 0 }, brake: false }, 90);
      s = through(s, 'gate.crossing.ore-crown');
      return steps(content, s, HOLD, 60);
    };
    // Command ids differ between runs (each must() call gets a fresh one); everything else is identical.
    const a = run();
    const b = run();
    expect({ ...a, processedCommands: [] }).toEqual({ ...b, processedCommands: [] });
    expect(a.sectorId).toBe(CROWN);
  });

  // Compiles the whole art set (seconds, more on a loaded machine): its own timeout, the assertions unchanged.
  it('art: nickel reads by its veins, the Helix stations and Kepler skies are their own candidate art, and Kepler has its theme', { timeout: 30_000 }, async () => {
    const art = buildArt();
    expect(art.errors).toEqual([]);
    for (const size of ['small', 'medium', 'large']) expect(art.sprites.get(`asteroid.nickel.${size}`)!.approval).toBe('candidate');
    for (const id of ['station.helix.gate', 'station.helix.checkpoint', 'asteroid.crown.claim']) expect(art.sprites.get(id)!.approval).toBe('candidate');
    // Nickel veins are the green garnierite ramp, which no other rock uses.
    const greens = (id: string): number => {
      const r = art.sprites.get(id)!.raster;
      let n = 0;
      for (const c of r.colours()) if (['#1F7A7A', '#3DB89B', '#96E6A8'].includes(c.toUpperCase().slice(0, 7))) n++;
      return n;
    };
    expect(greens('asteroid.nickel.large')).toBeGreaterThan(0);
    for (const other of ['ferrite', 'silicate', 'ice', 'carbon', 'quartz']) expect(greens(`asteroid.${other}.large`), other).toBe(0);
    const registry = art.json.get('registry.json') as { backgrounds: Record<string, { approval: string; layers: { kind: string; sky?: { kind: string; ring: unknown } }[] }> };
    for (const id of SECTORS) {
      const bg = registry.backgrounds[content.sectors.get(id)!.background]!;
      expect(bg.approval).toBe('candidate');
      expect(bg.layers.some((l) => l.kind === 'landmark')).toBe(true);
      // Ledger, the beige ring giant, is in every Kepler sky.
      expect(bg.layers.some((l) => l.sky?.kind === 'giant' && l.sky.ring !== null)).toBe(true);
    }
    const { audioManifest } = await import('../../src/audio/manifest.ts');
    expect(audioManifest().music.find((t) => t.system === KEPLER)).toMatchObject({ title: "Kepler's Ledger", use: 'region' });
    expect(audioManifest().loops.some((l) => l.id === 'loop.mining.nickel')).toBe(true);
  });
});
