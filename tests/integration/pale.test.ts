import { describe, expect, it } from 'vitest';
import { gateRoute, selectReachMap, selectSectorMap, selectSystemMap } from '../../src/application/navigation.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { selectHangar, selectTarget, selectTrade } from '../../src/application/selectors.ts';
import { loopLevels } from '../../src/audio/routing.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { homeStation } from '../../src/domain/combat.ts';
import { applyCommand, FUEL_CELL } from '../../src/domain/commands.ts';
import type { Content } from '../../src/domain/content-types.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { quoteBuy, quoteSell } from '../../src/domain/market.ts';
import { createNewGame, generateSectorRocks } from '../../src/domain/new-game.ts';
import { stationBand } from '../../src/domain/reputation.ts';
import { pulseSignals } from '../../src/domain/scanner.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { visibleContacts } from '../../src/domain/world.ts';
import { renderSkyFrame, type SkyCometSpec } from '../../src/render/sky-body.ts';
import { ROCK_COLOUR } from '../../src/ui/map-draw.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { assertInvariants, cmd, must, openWorld, rawContent, steps } from './helpers.ts';

/**
 * M4-15a: Pale, the fifth system (masterplan v1.0 §3: "Pale / Ch5 | Comet Approach, Tail Field, Deep Core |
 * volatile ice, xenon, rare ore | timed mega-haul, navigation"; graph Drift—Pale, Kepler—Pale). The chapter 5
 * mechanics (moving hazard bands, the expedition, escrow, the shipyard, the Comet Maw) and missions build on it.
 */
const content = bundledContent();
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const PALE = 'system.pale';
const APPROACH = 'sector.pale.comet-approach';
const TAIL = 'sector.pale.tail-field';
const CORE = 'sector.pale.deep-core';
const SECTORS = [APPROACH, TAIL, CORE];
const FREEPORT = 'sector.drift.freeport';
const HELIX = 'sector.kepler.helix-gate';
const DOCK = 'sector.anchor.dock-nine';
const XENON = 'resource.xenon-gas';
const VOLATILE = 'resource.volatile-ice';
const CHOIR = 'faction.choir-of-routes';
const driftLane = content.sectors.get(FREEPORT)!.gates.find((g) => g.id === 'gate.freeport.pale-lane')!;
const keplerLane = content.sectors.get(HELIX)!.gates.find((g) => g.id === 'gate.helix.pale-lane')!;
const station = (sector: string) => content.sectors.get(sector)!.stations[0]!;
const watch = station(APPROACH);

function through(s: GameState, gateId: string, c: Content = content): GameState {
  const g = c.sectors.get(s.sectorId)!.gates.find((x) => x.id === gateId)!;
  return must(c, { ...s, ship: { ...s.ship, x: g.x, y: g.y, vx: 0, vy: 0 } }, { type: 'Jump', gate: g.id });
}

function travel(s: GameState, to: string): GameState {
  let t = s;
  for (const g of gateRoute(content, t.sectorId, to)!) t = through(t, g);
  return t;
}

/** A pilot past the onboarding with every lane up to Kepler open, Pale's too unless `pale` is false, and `fuel` cells. */
function pilot(fuel: number, pale = true): GameState {
  const s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  const flags = { ...s.flags, 'unlock.drift': true as const, 'unlock.kepler': true as const, ...(pale ? { 'unlock.pale': true as const } : {}) };
  return { ...s, flags, cargo: fuel > 0 ? { [FUEL_CELL]: fuel } : {} };
}

/** Parked beside a lane gate into Pale with `fuel` cells. */
function atLane(sector: string, lane: typeof driftLane, fuel: number, pale: boolean): GameState {
  let s = travel(pilot(fuel + 4, pale), sector);
  s = { ...s, cargo: fuel > 0 ? { [FUEL_CELL]: fuel } : {} };
  return { ...s, ship: { ...s.ship, x: lane.x - 20, y: lane.y, vx: 0, vy: 0 } };
}

function inApproach(): GameState {
  return must(content, atLane(FREEPORT, driftLane, 3, true), { type: 'Jump', gate: driftLane.id });
}

function dockAt(s: GameState, sectorId: string): GameState {
  const st = station(sectorId);
  return must(content, must(content, { ...s, ship: { ...s.ship, x: st.x, y: st.y + st.collisionRadius + 30, vx: 0, vy: 0 } }, { type: 'Dock', station: st.id }), { type: 'SkipDocking' });
}

/** Beside a large rock of `resource`, mining it. */
function miningAt(s: GameState, resource: string): GameState {
  const rock = s.asteroids.find((a) => a.resource === resource && a.kind === 'large' && a.remaining >= 40)!;
  let t = { ...s, ship: { ...s.ship, x: rock.x + rock.radius + 30, y: rock.y, vx: 0, vy: 0 } };
  t = must(content, t, { type: 'SelectTarget', target: rock.id });
  return must(content, t, { type: 'StartMining' });
}

describe('the Pale system', () => {
  it('is on the Reach map with its three masterplan zones, joined to the Drift and Kepler by lanes that cost a fuel cell', () => {
    const pale = content.systems.get(PALE)!;
    expect(pale.sectors.map((x) => content.sectors.get(x.sector)!.name)).toEqual(['Comet Approach', 'Tail Field', 'Deep Core']);
    expect(pale.zones).toEqual(['Comet Approach', 'Tail Field', 'Deep Core']);
    expect(selectReachMap(content, createNewGame(content)).systems.find((x) => x.id === PALE)).toMatchObject({ open: true, chapter: 5 });
    // The masterplan graph: Drift—Pale, Kepler—Pale (and Pale—Nacre, still unbuilt).
    for (const other of ['system.drift', 'system.kepler', 'system.nacre']) expect(content.systemLinks.some(([a, b]) => (a === other && b === PALE) || (a === PALE && b === other))).toBe(true);
    // Both lanes come out in Comet Approach, one cell each way, locked by chapter 4.3's reward; the Pale side never locks you in.
    const approach = content.sectors.get(APPROACH)!;
    for (const lane of [driftLane, keplerLane]) {
      expect(lane).toMatchObject({ fuel: 1, requires: { flag: 'unlock.pale' } });
      expect(lane.to.sector).toBe(APPROACH);
      const back = approach.gates.find((g) => g.id === lane.to.gate)!;
      expect(back).toMatchObject({ fuel: 1, requires: null });
      expect(back.to.gate).toBe(lane.id);
    }
    // Inside the system the gates are free and run in a chain: the Deep Core is reached only through the tail.
    for (const id of SECTORS) for (const g of content.sectors.get(id)!.gates) if (content.sectors.get(g.to.sector)!.system === PALE) expect(g.fuel).toBe(0);
    expect(content.sectors.get(CORE)!.gates.map((g) => g.to.sector)).toEqual([TAIL]);
    expect(gateRoute(content, APPROACH, CORE)).toEqual(['gate.approach.tail', 'gate.tail.core']);
    // Big, explorable zones with real fields.
    for (const id of SECTORS) {
      const s = content.sectors.get(id)!;
      expect(s.halfWidth * s.halfHeight).toBeGreaterThanOrEqual(2800 * 1800);
      expect(s.field.count + s.field.clusters.reduce((n, c) => n + c.count, 0)).toBeGreaterThanOrEqual(150);
    }
    // Courses from home reach the Deep Core; adding Pale did not change the routes the Drift and Kepler already had.
    const home = gateRoute(content, DOCK, CORE)!;
    expect(home.slice(-2)).toEqual(['gate.approach.tail', 'gate.tail.core']);
    expect(gateRoute(content, FREEPORT, 'sector.cinder.foundry-exchange')).toEqual(['gate.freeport.cinder-lane', 'gate.slag.foundry']);
    expect(gateRoute(content, FREEPORT, 'sector.kepler.narrow-crossing')).toEqual(['gate.freeport.kepler-lane']);
  });

  it('adding the lanes left the Freeport and the Helix Gate exactly as they were: same rocks, same places', () => {
    // The gates sit where no rock ever stood, so the seeded fields (and saves made in them) are unchanged.
    const raw = rawContent() as unknown as { sectors: { sectors: { id: string; gates: { id: string }[] }[] } };
    for (const [sector, gate] of [[FREEPORT, driftLane.id], [HELIX, keplerLane.id]] as const) {
      const s = raw.sectors.sectors.find((x) => x.id === sector)!;
      s.gates = s.gates.filter((g) => g.id !== gate);
    }
    // Only the two lanes this test is about (the Nacre lane, M4-17a, has its own test in nacre.test.ts).
    for (const s of raw.sectors.sectors.filter((x) => x.id === 'sector.pale.comet-approach')) s.gates = s.gates.filter((g) => g.id !== 'gate.approach.drift-lane' && g.id !== 'gate.approach.kepler-lane');
    const without = loadContent(raw as unknown as RawContent);
    for (const sector of [FREEPORT, HELIX]) expect(generateSectorRocks(content, sector)).toEqual(generateSectorRocks(without, sector));
  });

  it('the lanes stay closed until chapter 4 ends, saying why on the target card and in the refusal', () => {
    for (const [sector, lane] of [[FREEPORT, driftLane], [HELIX, keplerLane]] as const) {
      const closed = atLane(sector, lane, 2, false);
      expect(applyCommand(content, closed, cmd({ type: 'Jump', gate: lane.id }))).toMatchObject({ ok: false, code: 'gate-locked', detail: lane.requires!.lockedText });
      expect(selectTarget(content, must(content, closed, { type: 'SelectTarget', target: lane.id }))!.action).toMatchObject({ enabled: false, reason: lane.requires!.lockedText });
    }
    // Mission 4.3 is what opens them (masterplan: "Unlock Pale"), and PIP says so when it ends.
    expect(content.missions.get('mission.ch4.crownbreaker')!.rewards).toContainEqual({ type: 'flag', key: 'unlock.pale' });
    const note = content.dialogues.get('dialogue.pip.chapter-four')!.nodes['note']!.text;
    expect(note).not.toMatch(/dark/);
    expect(note).toMatch(/Pale lane's beacons: the lanes out of the Freeport and the Helix Gate are open/);
  });

  it('once open, a jump needs a cell and burns one, arrives clear of rock, and both lanes work both ways', () => {
    expect(applyCommand(content, atLane(FREEPORT, driftLane, 0, true), cmd({ type: 'Jump', gate: driftLane.id }))).toMatchObject({ ok: false, code: 'no-fuel' });
    const r = applyCommand(content, atLane(FREEPORT, driftLane, 2, true), cmd({ type: 'Jump', gate: driftLane.id }));
    if (!r.ok) throw new Error(r.detail);
    const s = r.value.state;
    expect(s.sectorId).toBe(APPROACH);
    expect(s.cargo[FUEL_CELL]).toBe(1);
    expect(r.value.events).toContainEqual({ type: 'LaneJumped', gate: driftLane.id, fuel: 1, system: PALE });
    for (const a of s.asteroids) expect(Math.hypot(a.x - s.ship.x, a.y - s.ship.y)).toBeGreaterThan(a.radius + 40);
    // Out to Kepler and back in, a cell each way.
    const kepler = through(s, 'gate.approach.kepler-lane');
    expect(kepler.sectorId).toBe(HELIX);
    expect(kepler.cargo[FUEL_CELL] ?? 0).toBe(0);
    const back = through({ ...kepler, cargo: { [FUEL_CELL]: 1 } }, keplerLane.id);
    expect(back.sectorId).toBe(APPROACH);
    for (const a of back.asteroids) expect(Math.hypot(a.x - back.ship.x, a.y - back.ship.y)).toBeGreaterThan(a.radius + 40);
    // Down the chain to the core and home to the Drift: free inside Pale, one cell out.
    let t = through(back, 'gate.approach.tail');
    expect(t.sectorId).toBe(TAIL);
    t = through(t, 'gate.tail.core');
    expect(t.sectorId).toBe(CORE);
    for (const a of t.asteroids) expect(Math.hypot(a.x - t.ship.x, a.y - t.ship.y)).toBeGreaterThan(a.radius + 40);
    t = through(through(t, 'gate.core.tail'), 'gate.tail.approach');
    expect(t.sectorId).toBe(APPROACH);
    t = through({ ...t, cargo: { [FUEL_CELL]: 1 } }, 'gate.approach.drift-lane');
    expect(t.sectorId).toBe(FREEPORT);
    expect(t.cargo[FUEL_CELL] ?? 0).toBe(0);
    assertInvariants(content, t);
  });

  it('a ship burned out anywhere in Pale is towed to Procession Watch', () => {
    for (const id of SECTORS) expect(homeStation(content, content.sectors.get(id)!).station.id).toBe(watch.id);
    let s = travel(inApproach(), CORE);
    s = { ...s, combat: { ...s.combat, shield: 0, hull: 0 } };
    const events: GameEvent[] = [];
    s = steps(content, s, HOLD, 5, events);
    expect(events.find((e) => e.type === 'ShipDisabled')).toMatchObject({ station: watch.id });
    expect(s.sectorId).toBe(APPROACH);
    assertInvariants(content, s);
  });
});

describe('Pale markets (a frontier comet outpost)', () => {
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

  it('Procession Watch is the Choir of Routes’ comet watch: dockable, a courier and hauler hangar, a supply and chart board', () => {
    expect(watch).toMatchObject({ id: 'station.pale.procession-watch', name: 'Procession Watch', faction: CHOIR, sprite: 'station.choir.procession-watch-port' });
    expect(watch.hangar).toEqual(expect.arrayContaining(['hull.vela.pipit', 'hull.union.mule']));
    expect(watch.contracts!.templates).toEqual(['contract.template.choir-supply', 'contract.template.choir-chart', 'contract.template.choir-escort-bounty']);
    let s = dockAt(inApproach(), APPROACH);
    expect(s.dockedAt).toBe(watch.id);
    expect(stationBand(s, watch)).toBe('neutral');
    expect(s.contracts.boards[watch.id]!.offers.length).toBe(3);
    // Its charts and patrols are in Pale; a chart names a Pale landmark.
    for (const c of s.contracts.boards[watch.id]!.offers) if (c.terms.kind !== 'deliver') expect(SECTORS).toContain(c.terms.sector);
    expect(selectHangar(content, { ...s, credits: 10_000 })!.forSale.find((h) => h.hull === 'hull.vela.pipit')!.blocked).toBeNull();
    // No toll: the Choir is against route tolls (masterplan).
    expect(selectTrade(content, s)!.brokerage).toBeNull();
    const cells = s.cargo[FUEL_CELL] ?? 0;
    s = must(content, { ...s, credits: 2000 }, { type: 'Buy', resource: FUEL_CELL, units: 2, quoteVersion: s.markets[watch.id]!.version });
    expect(s.cargo[FUEL_CELL]).toBe(cells + 2);
    assertInvariants(content, s);
  });

  it('comet goods are cheap at the source and dear at the hubs, so a hold of them is a trade route worth two lane cells', () => {
    const cells = 2 * buy(APPROACH, FUEL_CELL);
    // Xenon to the Helix Gate (shield and thruster components), volatile ice to the Freeport.
    expect(sell(HELIX, XENON, 50) - buy(APPROACH, XENON, 50) - cells).toBeGreaterThan(500);
    expect(sell(FREEPORT, VOLATILE, 50) - buy(APPROACH, VOLATILE, 50) - cells).toBeGreaterThan(300);
    // A miner selling at the Watch gets less than a hub pays: the money is in the haul.
    expect(sell(APPROACH, XENON)).toBeLessThan(sell(HELIX, XENON));
    expect(sell(APPROACH, VOLATILE)).toBeLessThan(sell(FREEPORT, VOLATILE));
    // Out here, refined goods from the inner systems pay: plate, glass and alloy all fetch more than at home.
    expect(sell(APPROACH, 'resource.ferrite-plates')).toBeGreaterThan(sell(DOCK, 'resource.ferrite-plates'));
    expect(sell(APPROACH, 'resource.glass')).toBeGreaterThan(sell(DOCK, 'resource.glass'));
    expect(sell(APPROACH, 'resource.alloy-plates')).toBeGreaterThan(sell(HELIX, 'resource.alloy-plates'));
    // Fuel is dearer at the end of the lanes than at the hubs.
    expect(buy(APPROACH, FUEL_CELL)).toBeGreaterThan(buy(HELIX, FUEL_CELL));
    // No round trip at one station makes money.
    for (const r of Object.keys(watch.market)) expect(buy(APPROACH, r)).toBeGreaterThan(sell(APPROACH, r));
    // The Trade tab sees the route once both prices are known (a market is remembered by docking there).
    let s = dockAt(through(inApproach(), 'gate.approach.kepler-lane'), HELIX);
    s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
    s = dockAt(through({ ...s, cargo: { [FUEL_CELL]: 1 } }, keplerLane.id), APPROACH);
    s = { ...s, cargo: {} };
    const row = selectTrade(content, s)!.rows.find((r) => r.resource === XENON)!;
    expect(row.known).toMatchObject({ station: 'Helix Gate' });
    expect(row.known!.unitSell).toBeGreaterThan(row.unitBuy ?? 0);
  });
});

describe('xenon and volatile ice (masterplan: xenon 55 Cr, volatile ice 38 Cr, both Pale)', () => {
  it('xenon is the masterplan gas, frozen into the comet; Pale is the only source of either', () => {
    expect(content.resources.get(XENON)).toMatchObject({ name: 'Xenon gas', referencePrice: 55, kind: 'raw', protected: false, asteroidSprite: 'asteroid.xenon' });
    expect(content.resources.get(VOLATILE)).toMatchObject({ referencePrice: 38, kind: 'raw', asteroidSprite: 'asteroid.volatile' });
    const count = (id: string, r: string) => generateSectorRocks(content, id).filter((a) => a.resource === r).length;
    for (const s of content.sectors.values()) if (s.system !== PALE) for (const r of [XENON, VOLATILE]) expect(count(s.id, r), `${s.id} ${r}`).toBe(0);
    for (const id of SECTORS) for (const r of [XENON, VOLATILE]) expect(count(id, r), `${id} ${r}`).toBeGreaterThan(10);
    // The tail is where the ice and gas pour out; the approach is mostly water ice.
    expect(count(TAIL, XENON)).toBeGreaterThan(count(APPROACH, XENON) * 3);
    expect(count(TAIL, VOLATILE)).toBeGreaterThan(count(APPROACH, VOLATILE));
    expect(count(APPROACH, 'resource.water-ice')).toBeGreaterThan(count(APPROACH, VOLATILE));
    // The Deep Core is the richest rock in the Reach: its average yield beats every other sector's.
    const mean = (id: string) => { const r = generateSectorRocks(content, id); return r.reduce((n, a) => n + a.initialYield, 0) / r.length; };
    for (const s of content.sectors.values()) if (s.id !== CORE) expect(mean(CORE), s.id).toBeGreaterThan(mean(s.id));
    // The Xenon Drifts are a rich xenon cluster.
    const drifts = content.sectors.get(TAIL)!.field.clusters.find((c) => c.id === 'cluster.xenon-drifts')!;
    const rich = generateSectorRocks(content, TAIL).filter((a) => Math.hypot(a.x - drifts.x, a.y - drifts.y) <= drifts.radius && a.resource === XENON);
    expect(rich.length).toBeGreaterThan(drifts.count * 0.6);
  });

  it('the beam frees xenon from its pockets at 0.7 the ore rate, and cuts volatile ice like ice, with their own mining sounds', () => {
    let s = travel(inApproach(), TAIL);
    s = miningAt(s, XENON);
    s = steps(content, s, HOLD, 30 * 10);
    // A Mk I laser cuts 2 units a second of ordinary ore; xenon is 0.7 as hard: 14 in ten seconds.
    expect(s.cargo[XENON]).toBe(14);
    expect(loopLevels(content, s, 0, false).mining).toBe('loop.mining.xenon');
    s = must(content, s, { type: 'StopMining' });
    s = miningAt(s, VOLATILE);
    s = steps(content, s, HOLD, 30 * 10);
    expect(s.cargo[VOLATILE]).toBe(20);
    expect(loopLevels(content, s, 0, false).mining).toBe('loop.mining.ice');
    // The target card reads the new rock like any other; from afar a deep scan reveals its yield.
    expect(selectTarget(content, s)!.detail).toMatch(/^Volatile ice · \d+ left$/);
    const far = s.asteroids.find((a) => a.resource === XENON && Math.hypot(a.x - s.ship.x, a.y - s.ship.y) > 700 && Math.hypot(a.x - s.ship.x, a.y - s.ship.y) < 1200)!;
    const aimed = must(content, must(content, s, { type: 'StopMining' }), { type: 'SelectTarget', target: far.id });
    expect(selectTarget(content, aimed)).toMatchObject({ detail: 'Xenon gas · yield unknown', secondary: { kind: 'deep-scan', enabled: true } });
    assertInvariants(content, s);
  });

  it('the whole fuel chain by commands: volatile ice from the tail, home, through a licensed chemical plant into fuel cells', () => {
    let s = pilot(6);
    s = { ...s, credits: 50_000, flags: { ...s.flags, 'licence.chemical': true } };
    s = travel(s, TAIL);
    s = miningAt(s, VOLATILE);
    s = steps(content, s, HOLD, 30 * 12);
    s = must(content, s, { type: 'StopMining' });
    const ice = s.cargo[VOLATILE]!;
    expect(ice).toBe(24);
    s = travel(s, DOCK);
    const site = content.sectors.get(DOCK)!.claimSites[0]!;
    s = { ...s, ship: { ...s.ship, x: site.x, y: site.y + 30 } };
    s = must(content, s, { type: 'Claim', site: site.id });
    s = { ...s, colonies: [{ ...s.colonies[0]!, storage: { 'resource.ferrite-plates': 40, 'resource.glass': 12, 'resource.coolant': 20 } }] };
    for (let i = 0; i < 2; i++) s = must(content, s, { type: 'Build', def: 'building.power.solar-array', socket: s.colonies[0]!.buildings.length });
    s = must(content, s, { type: 'Build', def: 'building.industry.chemical-plant', socket: s.colonies[0]!.buildings.length });
    const plant = s.colonies[0]!.buildings.at(-1)!;
    s = must(content, s, { type: 'Transfer', resource: VOLATILE, units: ice, direction: 'to-colony' });
    s = must(content, s, { type: 'SetRecipe', building: plant.id, recipe: 'recipe.fuel-cells' });
    s = steps(content, s, HOLD, 18 * 30 * 3 + 4);
    // Three batches of coolant ×2 + volatile ice ×2 → four cells each.
    expect(s.colonies[0]!.storage[FUEL_CELL]).toBe(12);
    expect(s.colonies[0]!.storage[VOLATILE]).toBeLessThanOrEqual(ice - 6);
    assertInvariants(content, s);
  });
});

describe('the comet’s three zones', () => {
  it('Comet Approach keeps roads open from both lanes to the Watch and a roadstead by the tail gate', () => {
    const sector = content.sectors.get(APPROACH)!;
    const rocks = generateSectorRocks(content, APPROACH);
    for (const c of sector.field.clearings) for (const a of rocks) expect(Math.hypot(a.x - c.x, a.y - c.y)).toBeGreaterThanOrEqual(c.radius + a.radius);
    expect(sector.field.clearings.map((c) => c.id)).toEqual(['clearing.watch-roads', 'clearing.drift-road', 'clearing.kepler-road', 'clearing.procession-roadstead']);
    expect(sector.landmarks.map((l) => l.id)).toEqual(expect.arrayContaining(['landmark.beacon-seventeen', 'landmark.long-winter']));
  });

  it('the Tail Field leaves a channel of open water across the tail for its weather to sweep, and the Deep Core a hollow', () => {
    const tail = content.sectors.get(TAIL)!;
    const sweep = tail.field.clearings.filter((c) => c.id.startsWith('clearing.tail-sweep-'));
    expect(sweep.length).toBe(7);
    // The channel runs from the approach gate's side to the core gate's: neighbouring circles overlap, so it is unbroken.
    const byX = [...sweep].sort((a, b) => a.x - b.x);
    for (let i = 1; i < byX.length; i++) expect(Math.hypot(byX[i]!.x - byX[i - 1]!.x, byX[i]!.y - byX[i - 1]!.y)).toBeLessThan(byX[i]!.radius + byX[i - 1]!.radius);
    expect(byX[0]!.x).toBeLessThan(-tail.halfWidth * 0.5);
    expect(byX.at(-1)!.x).toBeGreaterThan(tail.halfWidth * 0.5);
    const rocks = generateSectorRocks(content, TAIL);
    for (const c of sweep) for (const a of rocks) expect(Math.hypot(a.x - c.x, a.y - c.y)).toBeGreaterThanOrEqual(c.radius + a.radius);
    // The Deep Core keeps the Hollow clear (a place to meet what lives there), with the old core marker at its edge.
    const core = content.sectors.get(CORE)!;
    const hollow = core.field.clearings.find((c) => c.id === 'clearing.core-hollow')!;
    // At least 1300 across (650 before every sector doubled).
    expect(hollow.radius).toBeGreaterThanOrEqual(1300);
    for (const a of generateSectorRocks(content, CORE)) expect(Math.hypot(a.x - hollow.x, a.y - hollow.y)).toBeGreaterThanOrEqual(hollow.radius + a.radius);
    const marker = core.landmarks.find((l) => l.id === 'landmark.core-marker')!;
    expect(Math.hypot(marker.x - hollow.x, marker.y - hollow.y)).toBeLessThan(hollow.radius + 400);
    // Danger rises down the chain: the core's raiders come sooner and carry missiles.
    expect(core.threat!.firstDelaySeconds).toBeLessThan(content.sectors.get(APPROACH)!.threat!.firstDelaySeconds);
    expect(core.threat!.enemies).toContain('enemy.red-wake.missile-raider');
    expect(content.sectors.get(APPROACH)!.threat!.enemies).not.toContain('enemy.red-wake.missile-raider');
  });

  it('salvage in Pale gives comet goods, and pulses find the rich clusters', () => {
    const salvage = SECTORS.flatMap((id) => content.sectors.get(id)!.landmarks).filter((l) => l.salvage !== null);
    expect(salvage.length).toBeGreaterThanOrEqual(4);
    expect(salvage.some((l) => (l.salvage!.cargo[XENON] ?? 0) > 0)).toBe(true);
    expect(salvage.some((l) => (l.salvage!.cargo[VOLATILE] ?? 0) > 0)).toBe(true);
    let s = travel(inApproach(), TAIL);
    // In pulse range of the Xenon Drifts (the pulse's reach did not grow with the sector): 900 west, 600 south of it.
    const drifts = content.sectors.get(TAIL)!.field.clusters.find((c) => c.id === 'cluster.xenon-drifts')!;
    s = { ...s, ship: { ...s.ship, x: drifts.x - 900, y: drifts.y + 600 } };
    expect(pulseSignals(content, s)).toEqual(expect.arrayContaining([expect.objectContaining({ id: 'cluster.xenon-drifts', kind: 'ore' })]));
    expect(must(content, s, { type: 'ScanPulse' }).scanner.readyTick).toBeGreaterThan(s.tick);
  });
});

describe('people Pale is waiting for (chapter 5 casts them)', () => {
  const people = [
    { sector: APPROACH, contact: 'contact.auntie-ool', flag: 'pale.auntie-ool', speakers: ['Auntie Ool'] },
    { sector: APPROACH, contact: 'contact.rill', flag: 'pale.rill', speakers: ['Rill'] },
    { sector: TAIL, contact: 'contact.nim-tave', flag: 'pale.nim-tave', speakers: ['Nim', 'Tave'] },
  ];

  it('stay hidden until a mission calls them, then appear on the chart and talk, every conversation ending cleanly', () => {
    for (const p of people) {
      const s = travel(inApproach(), p.sector);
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
      expect(new Set(Object.values(d.nodes).map((n) => n.speaker))).toEqual(new Set(p.speakers));
      for (let visit = 0; visit < 2; visit++) {
        let talk = must(content, visit === 0 ? called : { ...called, flags: { ...called.flags, ...Object.fromEntries(d.entries.map((e) => [e.flag, true])) } }, { type: 'Talk', contact: c.id });
        for (let guard = 0; guard < 12 && talk.dialogue !== null; guard++) {
          const node = d.nodes[talk.dialogue.node]!;
          const pick = node.choices.find((x) => x.next === null && x.requires.length === 0) ?? node.choices.find((x) => x.requires.length === 0)!;
          talk = must(content, talk, { type: 'ResolveChoice', dialogue: d.id, node: talk.dialogue.node, choice: pick.id });
        }
        expect(talk.dialogue).toBeNull();
        // Chapter 5 wrote their real conversations (tested in chapter5.test.ts). A walk of free choices never costs
        // credits or goods (whatever is priced asks first); standing can only rise (Auntie Ool likes a patient pilot).
        expect(talk.credits).toBe(called.credits);
        expect(talk.cargo).toEqual(called.cargo);
        for (const [f, v] of Object.entries(talk.reputation)) expect(v, f).toBeGreaterThanOrEqual(called.reputation[f] ?? 0);
        assertInvariants(content, talk);
      }
      for (const n of Object.values(d.nodes)) for (const ch of n.choices) if (ch.next !== null) expect(d.nodes[ch.next], `${d.id} ${ch.id}`).toBeDefined();
    }
  });

  it('they wear their M5-ART-03 portraits, every listed expression compiled as candidate art', { timeout: 30_000 }, () => {
    const portraits = (buildArt().json.get('registry.json') as { portraits: Record<string, { approval: string }> }).portraits;
    const expected: Record<string, string> = { 'Auntie Ool': 'portrait.ool.auntie', Rill: 'portrait.nimbri.rill', Nim: 'portrait.eidu.nim', Tave: 'portrait.eidu.tave' };
    for (const speaker of people.flatMap((p) => p.speakers)) {
      const entry = content.portraits.get(speaker)!;
      expect(entry.portrait, speaker).toBe(expected[speaker]);
      expect(entry.expressions[0], speaker).toBe('neutral');
      expect(entry.expressions.length, speaker).toBeGreaterThanOrEqual(2);
      for (const e of entry.expressions) expect(portraits[`${entry.portrait}.${e}`], `${speaker} ${e}`).toMatchObject({ approval: 'candidate' });
    }
  });
});

describe('saves in Pale', () => {
  it('round-trip in the Tail Field mid-mining with parked sectors, the Watch market and a hold of xenon', () => {
    let s = travel(inApproach(), TAIL);
    s = miningAt(s, XENON);
    s = steps(content, s, HOLD, 90);
    expect(s.cargo[XENON]).toBeGreaterThan(0);
    const back = decodeSave(encodeSave(s, 7, 1_800_000_000_000), content);
    if (!back.ok) throw new Error(back.detail);
    expect(back.value.state).toEqual(s);
    expect(Object.keys(back.value.state.sectorRocks)).toEqual(expect.arrayContaining([APPROACH, FREEPORT]));
    expect(back.value.state.markets[watch.id]!.stock[XENON]).toBe(700);
  });

  it('a save from before Pale existed opens the Watch at its content stock and adds the comet goods to the Helix Gate and the Freeport', () => {
    const s = openWorld(createNewGame(content));
    const helix = station(HELIX).id;
    const free = station(FREEPORT).id;
    const strip = (stock: Record<string, number>) => Object.fromEntries(Object.entries(stock).filter(([r]) => r !== XENON && r !== VOLATILE));
    const rest = Object.fromEntries(Object.entries(s.markets).filter(([id]) => id !== watch.id));
    const old: GameState = { ...s, markets: { ...rest, [helix]: { ...rest[helix]!, stock: strip(rest[helix]!.stock) }, [free]: { ...rest[free]!, stock: strip(rest[free]!.stock) } } };
    const d = decodeSave(encodeSave(old, 3, 1_800_000_000_000), content);
    if (!d.ok) throw new Error(d.detail);
    expect(d.value.state.markets[watch.id]!.stock[VOLATILE]).toBe(1000);
    expect(d.value.state.markets[helix]!.stock[XENON]).toBe(30);
    expect(d.value.state.markets[free]!.stock[VOLATILE]).toBe(40);
  });
});

describe('Pale maps, determinism, validation and art', () => {
  it('the system chart shows three zones and the two local gates; the sector chart names both lanes; the legend names the new ores', () => {
    const s = inApproach();
    const view = selectSystemMap(content, s);
    expect(view.name).toBe('Pale');
    expect(view.sectors.map((x) => [x.name, x.here])).toEqual([['Comet Approach', true], ['Tail Field', false], ['Deep Core', false]]);
    expect(view.lanes.length).toBe(2);
    const chart = selectSectorMap(content, s);
    const notes = chart.places.filter((p) => p.kind === 'gate').map((p) => p.note);
    expect(notes).toEqual(expect.arrayContaining([expect.stringMatching(/Freeport in Drift · 1 fuel cell/), expect.stringMatching(/Helix Gate in Kepler · 1 fuel cell/)]));
    expect(chart.places.some((p) => p.kind === 'station' && p.name === 'Procession Watch')).toBe(true);
    for (const r of [XENON, VOLATILE]) expect(ROCK_COLOUR[r], r).toMatch(/^#[0-9A-F]{6}$/);
    expect(ROCK_COLOUR[XENON]).not.toBe(ROCK_COLOUR['resource.water-ice']);
    expect(ROCK_COLOUR[VOLATILE]).not.toBe(ROCK_COLOUR['resource.water-ice']);
  });

  it('the same seeds give the same Pale, and the same commands the same state', () => {
    for (const id of SECTORS) expect(generateSectorRocks(content, id)).toEqual(generateSectorRocks(content, id));
    const run = (): GameState => {
      let s = steps(content, inApproach(), { thrust: { x: 1, y: 0 }, brake: false }, 90);
      s = through(s, 'gate.approach.tail');
      return steps(content, s, HOLD, 60);
    };
    const a = run();
    const b = run();
    expect({ ...a, processedCommands: [] }).toEqual({ ...b, processedCommands: [] });
    expect(a.sectorId).toBe(TAIL);
  });

  it('content refuses a free lane into Pale, a Watch market listing an unknown gas, and a hidden contact with no conversation', () => {
    const raw = rawContent() as unknown as { sectors: { sectors: { id: string; gates: { id: string; fuel?: number }[]; stations: { market: Record<string, unknown> }[]; contacts: { id: string; dialogue: string }[] }[] } };
    const free = raw.sectors.sectors.find((s) => s.id === FREEPORT)!;
    free.gates.find((g) => g.id === driftLane.id)!.fuel = 0;
    const approach = raw.sectors.sectors.find((s) => s.id === APPROACH)!;
    approach.stations[0]!.market['resource.xenon'] = { target: 10, stock: 10 };
    approach.contacts.find((c) => c.id === 'contact.rill')!.dialogue = 'dialogue.rill.missing';
    const refused = (() => {
      try {
        loadContent(raw as unknown as RawContent);
        return '';
      } catch (e) {
        return String(e);
      }
    })();
    expect(refused).toMatch(/station\.pale\.procession-watch: market lists unknown resource\.xenon\b/);
    expect(refused).toMatch(/gate\.freeport\.pale-lane: fuel 0 does not match a lane/);
    expect(refused).toMatch(/gate\.freeport\.pale-lane: costs 0 fuel one way and 1 the other/);
    expect(refused).toMatch(/contact\.rill: unknown dialogue\.rill\.missing/);
  });

  // Compiles the whole art set (seconds, more on a loaded machine): its own timeout, the assertions unchanged.
  it('art: xenon and volatile ice read by their own marks, the Watch and the Pale skies are candidate art, the comet lives, and Pale has its theme', { timeout: 30_000 }, async () => {
    const art = buildArt();
    expect(art.errors).toEqual([]);
    for (const family of ['xenon', 'volatile']) for (const size of ['small', 'medium', 'large']) expect(art.sprites.get(`asteroid.${family}.${size}`)!.approval).toBe('candidate');
    expect(art.sprites.get('station.choir.procession-watch')!.approval).toBe('candidate');
    // Xenon pockets glow in the Meridian blue no other rock uses; volatile ice is pitted with deep-ice vents.
    const has = (id: string, colours: string[]): number => [...art.sprites.get(id)!.raster.colours()].filter((c) => colours.includes(c.toUpperCase().slice(0, 7))).length;
    const seam = ['#3F6FD8', '#7FB4FF', '#D6ECFF'];
    expect(has('asteroid.xenon.large', seam)).toBeGreaterThan(0);
    for (const other of ['ferrite', 'silicate', 'ice', 'carbon', 'quartz', 'nickel', 'volatile']) expect(has(`asteroid.${other}.large`, seam), other).toBe(0);
    expect(has('asteroid.volatile.large', ['#1E3A4C'])).toBeGreaterThan(0);
    expect(has('asteroid.volatile.large', ['#74C5B3', '#398B89'])).toBeGreaterThan(0);
    const registry = art.json.get('registry.json') as { backgrounds: Record<string, { approval: string; layers: { kind: string; sky?: SkyCometSpec | { kind: string } }[] }> };
    const comets: SkyCometSpec[] = [];
    for (const id of SECTORS) {
      const bg = registry.backgrounds[content.sectors.get(id)!.background]!;
      expect(bg.approval).toBe('candidate');
      // The Procession is in every Pale sky.
      const comet = bg.layers.find((l) => l.sky?.kind === 'comet')?.sky as SkyCometSpec | undefined;
      expect(comet, id).toBeDefined();
      comets.push(comet!);
    }
    // Nearest at the Deep Core: there the nucleus dominates the sky.
    expect(comets[2]!.radius * comets[2]!.nucleus).toBeGreaterThan(Math.max(comets[0]!.radius * comets[0]!.nucleus, comets[1]!.radius * comets[1]!.nucleus) * 3);
    // The tail streams: frames a few seconds apart differ down the tail, and the tail's far end keeps to dark tones.
    const spec = comets[0]!;
    const a = renderSkyFrame(spec, 10).pixels;
    const b = renderSkyFrame(spec, 16).pixels;
    let moved = 0;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) moved++;
    expect(moved).toBeGreaterThan(500);
    const { audioManifest } = await import('../../src/audio/manifest.ts');
    expect(audioManifest().music.find((t) => t.system === PALE)).toMatchObject({ id: 'music.pale-procession', title: 'Pale Procession', use: 'region' });
    expect(audioManifest().loops.some((l) => l.id === 'loop.mining.xenon')).toBe(true);
  });
});
