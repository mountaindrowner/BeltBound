import { describe, expect, it } from 'vitest';
import { gateRoute, selectReachMap, selectSectorMap, selectSystemMap } from '../../src/application/navigation.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { selectTarget } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { homeStation } from '../../src/domain/combat.ts';
import { applyCommand, FUEL_CELL } from '../../src/domain/commands.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { quoteBuy, quoteSell } from '../../src/domain/market.ts';
import { createNewGame, generateSectorRocks } from '../../src/domain/new-game.ts';
import { stationBand } from '../../src/domain/reputation.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { visibleContacts } from '../../src/domain/world.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { assertInvariants, cmd, must, openWorld, rawContent, steps } from './helpers.ts';

const content = bundledContent();
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const SLAG = 'sector.cinder.slag-fields';
const FOUNDRY = 'sector.cinder.foundry-exchange';
const FREEPORT = 'sector.drift.freeport';
const ARMADA = 'sector.drift.broken-armada';
const SHOAL = 'sector.drift.glass-shoal';
const DRIFT = [FREEPORT, ARMADA, SHOAL];
const CARBON = 'resource.carbon-ore';
const QUARTZ = 'resource.quartz-crystal';
const lane = content.sectors.get(SLAG)!.gates.find((g) => g.id === 'gate.slag.drift-lane')!;
const freeport = content.sectors.get(FREEPORT)!.stations[0]!;

/** Jump through a gate from inside its ring. */
function through(s: GameState, gateId: string): GameState {
  const g = content.sectors.get(s.sectorId)!.gates.find((x) => x.id === gateId)!;
  return must(content, { ...s, ship: { ...s.ship, x: g.x, y: g.y, vx: 0, vy: 0 } }, { type: 'Jump', gate: g.id });
}

/** Parked in the Drift Lane's ring in the Slag Fields, past chapter 1's gates, with `fuel` cells (one is spent getting there). */
function atLane(fuel: number, unlocked: boolean): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  s = { ...s, cargo: { [FUEL_CELL]: 1 } };
  s = through(s, 'gate.dock-nine.shale');
  s = through(s, 'gate.shale.cinder-lane');
  s = through(s, 'gate.foundry.slag');
  const flags = unlocked ? { ...s.flags, 'unlock.drift': true as const } : s.flags;
  return { ...s, flags, cargo: fuel > 0 ? { [FUEL_CELL]: fuel } : {}, ship: { ...s.ship, x: lane.x - 20, y: lane.y, vx: 0, vy: 0 } };
}

function inFreeport(): GameState {
  return must(content, atLane(3, true), { type: 'Jump', gate: lane.id });
}

function dockAt(s: GameState, sectorId: string): GameState {
  const st = content.sectors.get(sectorId)!.stations[0]!;
  return must(content, must(content, { ...s, ship: { ...s.ship, x: st.x, y: st.y + st.collisionRadius + 30, vx: 0, vy: 0 } }, { type: 'Dock', station: st.id }), { type: 'SkipDocking' });
}

describe('the Drift system', () => {
  it('is on the Reach map with its three masterplan zones, joined to Cinder by a lane that costs fuel both ways', () => {
    const drift = content.systems.get('system.drift')!;
    expect(drift.sectors.map((x) => content.sectors.get(x.sector)!.name)).toEqual(['Freeport', 'Broken Armada', 'Glass Shoal']);
    expect(drift.zones).toEqual(['Freeport', 'Broken Armada', 'Glass Shoal']);
    expect(selectReachMap(content, createNewGame(content)).systems.find((x) => x.id === drift.id)).toMatchObject({ open: true, chapter: 3 });
    // The masterplan graph: Anchor - Cinder - Drift.
    expect(content.systemLinks).toContainEqual(['system.cinder', 'system.drift']);
    const back = content.sectors.get(FREEPORT)!.gates.find((g) => g.id === lane.to.gate)!;
    expect([lane.fuel, back.fuel]).toEqual([1, 1]);
    for (const id of DRIFT) for (const g of content.sectors.get(id)!.gates) if (content.sectors.get(g.to.sector)!.system === 'system.drift') expect(g.fuel).toBe(0);
    // Sizes comparable to Anchor and Cinder (DECISIONS: "Structure"): every zone at least as large as Dock Nine.
    for (const id of DRIFT) {
      const s = content.sectors.get(id)!;
      expect(s.halfWidth * s.halfHeight).toBeGreaterThanOrEqual(1800 * 1200);
      expect(s.field.count + s.field.clusters.reduce((n, c) => n + c.count, 0)).toBeGreaterThanOrEqual(60);
    }
    // Courses route from home to the far end of the Drift: two lanes.
    expect(gateRoute(content, 'sector.anchor.dock-nine', ARMADA)).toEqual(['gate.dock-nine.shale', 'gate.shale.cinder-lane', 'gate.foundry.slag', 'gate.slag.drift-lane', 'gate.freeport.armada']);
  });

  it('the lane stays closed until chapter 2 ends, saying why on the target card and in the refusal', () => {
    const closed = atLane(2, false);
    const refused = applyCommand(content, closed, cmd({ type: 'Jump', gate: lane.id }));
    expect(refused).toMatchObject({ ok: false, code: 'gate-locked', detail: lane.requires!.lockedText });
    expect(selectTarget(content, must(content, closed, { type: 'SelectTarget', target: lane.id }))!.action).toMatchObject({ enabled: false, reason: lane.requires!.lockedText });
    // Mission 2.3 is what opens it (masterplan: chapter 2 exit, "Unlock Drift").
    expect(content.missions.get('mission.ch2.second-seat')!.rewards).toContainEqual({ type: 'flag', key: 'unlock.drift' });
    expect(lane.requires!.flag).toBe('unlock.drift');
  });

  it('once open, a jump needs a fuel cell, burns exactly one, and arrives in the Freeport by its gate', () => {
    expect(applyCommand(content, atLane(0, true), cmd({ type: 'Jump', gate: lane.id }))).toMatchObject({ ok: false, code: 'no-fuel' });
    const r = applyCommand(content, atLane(2, true), cmd({ type: 'Jump', gate: lane.id }));
    if (!r.ok) throw new Error(r.detail);
    const s = r.value.state;
    expect(s.sectorId).toBe(FREEPORT);
    expect(s.cargo[FUEL_CELL]).toBe(1);
    expect(s.flags[`visited.${FREEPORT}`]).toBe(true);
    expect(r.value.events).toContainEqual({ type: 'LaneJumped', gate: lane.id, fuel: 1, system: 'system.drift' });
    const gate = content.sectors.get(FREEPORT)!.gates.find((g) => g.id === lane.to.gate)!;
    expect(Math.hypot(s.ship.x - gate.x, s.ship.y - gate.y)).toBeCloseTo(90, 5);
    // No rock spawns on the arrival point.
    for (const a of s.asteroids) expect(Math.hypot(a.x - s.ship.x, a.y - s.ship.y)).toBeGreaterThan(a.radius + 40);
    // And back the other way, for another cell.
    const home = through(s, gate.id);
    expect(home.sectorId).toBe(SLAG);
    expect(home.cargo[FUEL_CELL] ?? 0).toBe(0);
    assertInvariants(content, home);
  });

  it('the Freeport is a Freeport Compact station: salvage brokers, flexible docking, work in the Drift', () => {
    expect(freeport.faction).toBe('faction.freeport-compact');
    const compact = content.factions.get('faction.freeport-compact')!;
    expect(compact).toMatchObject({ agenda: expect.stringMatching(/neutral/i), benefit: expect.stringMatching(/salvage brokers/i) });
    // Flexible docking: the widest dock ring in the Reach. Salvage brokers: the best price for a ship you sell.
    // (A port with berths, M7-STATION-PILOT's Dock Nine, reaches as far as its piers' mouths: a different measure.)
    const others = [...content.sectors.values()].flatMap((x) => x.stations).filter((x) => x.id !== freeport.id && x.berths.length === 0);
    expect(freeport.dockRadius).toBeGreaterThan(Math.max(...others.map((x) => x.dockRadius)));
    expect(freeport.brokerPercent).toBeGreaterThan(Math.max(...others.map((x) => x.brokerPercent)));
    expect(freeport.hangar.filter((h) => content.hulls.get(h)!.manufacturer === 'ragline').length).toBeGreaterThanOrEqual(4);
    expect(freeport.moduleShop).toEqual(expect.arrayContaining(['module.weapon.ion-cannon-mk1', 'module.utility.boarding-pod']));
    let s = dockAt(inFreeport(), FREEPORT);
    expect(s.dockedAt).toBe(freeport.id);
    const board = s.contracts.boards[freeport.id]!.offers;
    expect(board.length).toBe(4);
    for (const c of board) if (c.terms.kind !== 'deliver') expect(content.sectors.get(c.terms.sector)!.system).toBe('system.drift');
    // Standing with the Compact runs through the shared reputation code like any owner's.
    expect(stationBand(s, freeport)).toBe('neutral');
    expect(stationBand({ ...s, reputation: { 'faction.freeport-compact': -70 } }, freeport)).toBe('hostile');
    s = must(content, { ...s, credits: 1000 }, { type: 'Buy', resource: FUEL_CELL, units: 2, quoteVersion: s.markets[freeport.id]!.version });
    expect(s.cargo[FUEL_CELL]).toBe(4);
    assertInvariants(content, s);
  });

  it('prices differ by hub: carbon, quartz and salvage plate bought in the Freeport sell at a profit in Anchor and Cinder', () => {
    const s = createNewGame(content);
    const stationIn = (sector: string) => content.sectors.get(sector)!.stations[0]!;
    const spread = (resource: string, from: string, to: string, units: number): number => {
      const def = content.resources.get(resource)!;
      const a = stationIn(from);
      const b = stationIn(to);
      const bought = quoteBuy(def, { target: a.market[resource]!.target, stock: s.markets[a.id]!.stock[resource]! }, units);
      const sold = quoteSell(def, { target: b.market[resource]!.target, stock: s.markets[b.id]!.stock[resource]! }, units);
      expect(bought.units).toBe(units);
      return sold.total - bought.total;
    };
    // A full Kestrel hold (50) each way still clears the fuel for the lanes (about 60 Cr a cell).
    for (const to of ['sector.anchor.dock-nine', FOUNDRY]) {
      expect(spread(CARBON, FREEPORT, to, 50)).toBeGreaterThan(300);
      expect(spread(QUARTZ, FREEPORT, to, 50)).toBeGreaterThan(300);
      expect(spread('resource.ferrite-plates', FREEPORT, to, 30)).toBeGreaterThan(100);
    }
    // The other way, the Freeport pays more for what the Drift lacks.
    const sellPrice = (sector: string, resource: string) => quoteSell(content.resources.get(resource)!, { target: stationIn(sector).market[resource]!.target, stock: s.markets[stationIn(sector).id]!.stock[resource]! }, 1).total;
    for (const r of ['resource.water-ice', 'resource.copper-ore', 'resource.coolant']) {
      expect(sellPrice(FREEPORT, r)).toBeGreaterThan(sellPrice('sector.anchor.dock-nine', r));
      expect(sellPrice(FREEPORT, r)).toBeGreaterThan(sellPrice(FOUNDRY, r));
    }
  });

  it('a real cross-hub trade through commands: buy quartz in the Freeport, fly the lane, sell it at the Foundry Exchange', () => {
    let s = dockAt(inFreeport(), FREEPORT);
    s = { ...s, credits: 5000 };
    const before = s.credits;
    s = must(content, s, { type: 'Buy', resource: QUARTZ, units: 40, quoteVersion: s.markets[freeport.id]!.version });
    s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
    s = through(s, 'gate.freeport.cinder-lane');
    s = through(s, 'gate.slag.foundry');
    s = dockAt(s, FOUNDRY);
    const foundry = content.sectors.get(FOUNDRY)!.stations[0]!;
    s = must(content, s, { type: 'Sell', resource: QUARTZ, units: 40, quoteVersion: s.markets[foundry.id]!.version });
    // Worth more than the two fuel cells of the round trip at the Freeport's own price.
    const fuel = content.sectors.get(FREEPORT)!.stations[0]!;
    const cells = quoteBuy(content.resources.get(FUEL_CELL)!, { target: fuel.market[FUEL_CELL]!.target, stock: fuel.market[FUEL_CELL]!.stock }, 2).total;
    expect(s.credits - before).toBeGreaterThan(cells);
    assertInvariants(content, s);
  });
});

describe('the Drift sectors', () => {
  it('generate the same fields every time, with the masterplan ores where the masterplan puts them', () => {
    for (const id of DRIFT) expect(generateSectorRocks(content, id)).toEqual(generateSectorRocks(content, id));
    const ores = (id: string) => new Set(generateSectorRocks(content, id).map((a) => a.resource));
    expect(ores(SHOAL)).toEqual(new Set([QUARTZ, CARBON, 'resource.silicate']));
    expect(ores(ARMADA).has(CARBON)).toBe(true);
    expect(ores(FREEPORT).has(QUARTZ)).toBe(false);
    // Masterplan resource catalogue: carbon 25 Cr at 0.8 hardness, quartz 40 Cr at 0.55.
    expect(content.resources.get(CARBON)).toMatchObject({ referencePrice: 25, hardnessPermille: 800, kind: 'raw', asteroidSprite: 'asteroid.carbon' });
    expect(content.resources.get(QUARTZ)).toMatchObject({ referencePrice: 40, hardnessPermille: 550, kind: 'raw', asteroidSprite: 'asteroid.quartz' });
    // The Shoal's rich cluster is mostly placed.
    const shoal = content.sectors.get(SHOAL)!;
    const cluster = shoal.field.clusters.find((c) => c.id === 'cluster.the-shoal')!;
    expect(generateSectorRocks(content, SHOAL).filter((a) => Math.hypot(a.x - cluster.x, a.y - cluster.y) <= cluster.radius && a.resource === QUARTZ).length).toBeGreaterThan(cluster.count * 0.8);
  });

  it('quartz mines at its hardness (0.55 of ordinary ore) into the hold', () => {
    let s = through(inFreeport(), 'gate.freeport.shoal');
    const rock = s.asteroids.find((a) => a.resource === QUARTZ && a.kind === 'large')!;
    s = { ...s, cargo: {}, ship: { ...s.ship, x: rock.x + rock.radius + 30, y: rock.y, vx: 0, vy: 0 } };
    s = must(content, s, { type: 'SelectTarget', target: rock.id });
    s = must(content, s, { type: 'StartMining' });
    s = steps(content, s, HOLD, 30 * 10);
    // A Mk I laser cuts 2 units a second of ordinary ore: 11 quartz in ten seconds.
    expect(s.cargo[QUARTZ]).toBe(11);
    expect(s.asteroids.find((a) => a.id === rock.id)!.remaining).toBe(rock.remaining - 11);
    assertInvariants(content, s);
  });

  it('the Broken Armada keeps its graveyard core open (room for an encounter) and its big derelicts are solid', () => {
    const armada = content.sectors.get(ARMADA)!;
    const core = armada.field.clearings.find((c) => c.id === 'clearing.graveyard-core')!;
    expect(core.radius).toBeGreaterThanOrEqual(500);
    for (const a of generateSectorRocks(content, ARMADA)) expect(Math.hypot(a.x - core.x, a.y - core.y)).toBeGreaterThanOrEqual(core.radius + a.radius);
    const solid = armada.landmarks.filter((l) => l.collisionRadius >= 50);
    expect(solid.length).toBeGreaterThanOrEqual(4);
    expect(armada.landmarks.length).toBeGreaterThanOrEqual(8);
    // Flying into the dreadnought stops at its hull.
    let s = through(inFreeport(), 'gate.freeport.armada');
    const margin = armada.landmarks.find((l) => l.id === 'landmark.sovereign-margin')!;
    s = { ...s, ship: { ...s.ship, x: margin.x - margin.collisionRadius - 40, y: margin.y, vx: 150, vy: 0 } };
    s = steps(content, s, { thrust: { x: 1, y: 0 }, brake: false }, 60);
    expect(Math.hypot(s.ship.x - margin.x, s.ship.y - margin.y)).toBeGreaterThanOrEqual(margin.collisionRadius);
  });

  it('every Drift wreck with salvage aboard pays once; sealed and impounded hulls refuse with a reason', () => {
    let salvaged = 0;
    // Visit each sector in turn through its gate from the Freeport.
    const visit = (sectorId: string): GameState => {
      let t = inFreeport();
      if (sectorId === ARMADA) t = through(t, 'gate.freeport.armada');
      if (sectorId === SHOAL) t = through(t, 'gate.freeport.shoal');
      return { ...t, cargo: {} };
    };
    for (const id of DRIFT) {
      let t = visit(id);
      for (const l of content.sectors.get(id)!.landmarks) {
        const near = { ...t, ship: { ...t.ship, x: l.x + l.collisionRadius + 40, y: l.y, vx: 0, vy: 0 }, cargo: {} };
        const r = applyCommand(content, near, cmd({ type: 'Salvage', landmark: l.id }));
        if (!l.salvage) {
          expect(r).toMatchObject({ ok: false, code: 'nothing-to-salvage' });
          continue;
        }
        if (!r.ok) throw new Error(`${l.id}: ${r.detail}`);
        expect(r.value.state.credits - near.credits).toBe(l.salvage.credits);
        for (const [res, n] of Object.entries(l.salvage.cargo)) expect(r.value.state.cargo[res]).toBe(n);
        expect(applyCommand(content, r.value.state, cmd({ type: 'Salvage', landmark: l.id }))).toMatchObject({ ok: false, code: 'already-salvaged' });
        t = { ...r.value.state, cargo: {} };
        salvaged++;
      }
      assertInvariants(content, t);
    }
    expect(salvaged).toBeGreaterThanOrEqual(11);
    // Ninth Hour is sealed for later; the impound row is the Compact's.
    expect(content.sectors.get(ARMADA)!.landmarks.find((l) => l.id === 'landmark.ninth-hour')!.salvage).toBeNull();
    expect(content.sectors.get(FREEPORT)!.landmarks.find((l) => l.id === 'landmark.impound-row')!.salvage).toBeNull();
  });

  it('a ship burned out anywhere in the Drift is towed to the Freeport', () => {
    for (const id of DRIFT) expect(homeStation(content, content.sectors.get(id)!).station.id).toBe(freeport.id);
    let s = through(inFreeport(), 'gate.freeport.shoal');
    s = { ...s, combat: { ...s.combat, shield: 0, hull: 0 } };
    const events: GameEvent[] = [];
    s = steps(content, s, HOLD, 5, events);
    expect(events.find((e) => e.type === 'ShipDisabled')).toMatchObject({ station: freeport.id });
    expect(s.sectorId).toBe(FREEPORT);
    assertInvariants(content, s);
  });
});

describe('people the Drift is waiting for', () => {
  const people = [
    { sector: FREEPORT, contact: 'contact.sorrel-vane', flag: 'freeport.harbourmaster' },
    { sector: FREEPORT, contact: 'contact.vess-nine', flag: 'freeport.broker' },
    { sector: ARMADA, contact: 'contact.captain-kade', flag: 'armada.kade' },
  ];

  it('stay hidden until chapter 3 calls them, then appear on the chart and can be talked to', () => {
    for (const p of people) {
      let s = inFreeport();
      if (p.sector === ARMADA) s = through(s, 'gate.freeport.armada');
      const sector = content.sectors.get(p.sector)!;
      const c = sector.contacts.find((x) => x.id === p.contact)!;
      expect(c.appearsWith).toBe(p.flag);
      const near = { ...s, ship: { ...s.ship, x: c.x + c.collisionRadius + 20, y: c.y, vx: 0, vy: 0 } };
      expect(visibleContacts(sector, near).some((x) => x.id === c.id)).toBe(false);
      expect(selectSectorMap(content, near).places.some((x) => x.id === c.id)).toBe(false);
      expect(applyCommand(content, near, cmd({ type: 'Talk', contact: c.id }))).toMatchObject({ ok: false, code: 'unknown-contact' });
      const called = { ...near, flags: { ...near.flags, [p.flag]: true as const } };
      expect(selectSectorMap(content, called).places.find((x) => x.id === c.id)).toMatchObject({ kind: 'contact' });
      let talk = must(content, called, { type: 'Talk', contact: c.id });
      // Each conversation ends cleanly, answering with a closing choice where there is one, else the first.
      const d = content.dialogues.get(c.dialogue)!;
      for (let guard = 0; guard < 12 && talk.dialogue !== null; guard++) {
        const node = d.nodes[talk.dialogue.node]!;
        const pick = node.choices.find((x) => x.next === null && x.requires.length === 0) ?? node.choices.find((x) => x.requires.length === 0)!;
        talk = must(content, talk, { type: 'ResolveChoice', dialogue: d.id, node: talk.dialogue.node, choice: pick.id });
      }
      expect(talk.dialogue).toBeNull();
      assertInvariants(content, talk);
    }
  });
});

describe('saves in the Drift', () => {
  it('round-trip mid-Armada with parked sectors, Drift markets and salvage flags', () => {
    let s = inFreeport();
    s = through(s, 'gate.freeport.armada');
    const l = content.sectors.get(ARMADA)!.landmarks.find((x) => x.id === 'landmark.odd-socks')!;
    s = must(content, { ...s, cargo: {}, ship: { ...s.ship, x: l.x + 40, y: l.y, vx: 0, vy: 0 } }, { type: 'Salvage', landmark: l.id });
    s = steps(content, s, HOLD, 30);
    const back = decodeSave(encodeSave(s, 7, 1_800_000_000_000), content);
    if (!back.ok) throw new Error(back.detail);
    expect(back.value.state).toEqual(s);
    expect(Object.keys(back.value.state.sectorRocks)).toEqual(expect.arrayContaining([FREEPORT, SLAG]));
    expect(back.value.state.markets[freeport.id]!.stock[CARBON]).toBe(380);
  });

  it('a save that finished Second Seat before the Drift existed gets the lane on load, once, and nothing else', () => {
    const base = openWorld(createNewGame(content));
    const finished: GameState = {
      ...base,
      flags: { ...base.flags, 'seat.closed': true },
      missions: { ...base.missions, active: {}, completed: ['mission.ch1.broken-contract', 'mission.ch1.empty-rock', 'mission.ch1.hollow-17', 'mission.ch2.more-hands', 'mission.ch2.ember-run', 'mission.ch2.second-seat'].filter((id) => content.missions.has(id)), pinned: null },
    };
    expect(finished.missions.completed).toContain('mission.ch2.second-seat');
    const d = decodeSave(encodeSave(finished, 3, 1_800_000_000_000), content);
    if (!d.ok) throw new Error(d.detail);
    expect(d.value.state.flags['unlock.drift']).toBe(true);
    expect(d.value.state.credits).toBe(finished.credits);
    // A save still in chapter 2 does not.
    const early = decodeSave(encodeSave(openWorld(createNewGame(content)), 3, 1_800_000_000_000), content);
    expect(early.ok && early.value.state.flags['unlock.drift']).toBeFalsy();
    // Saves written before the Drift existed load with its markets at their opening stock.
    expect(d.value.state.markets[freeport.id]!.stock[QUARTZ]).toBe(220);
  });
});

describe('Drift maps', () => {
  it('the system chart shows the three zones and the two local gates, not the lane', () => {
    const s = inFreeport();
    const view = selectSystemMap(content, s);
    expect(view.name).toBe('Drift');
    expect(view.sectors.map((x) => [x.name, x.here, x.visited])).toEqual([['Freeport', true, true], ['Broken Armada', false, false], ['Glass Shoal', false, false]]);
    expect(view.lanes).toEqual(expect.arrayContaining([[FREEPORT, ARMADA], [FREEPORT, SHOAL]].map(([a, b]) => (a! < b! ? [a, b] : [b, a]))));
    expect(view.lanes.length).toBe(2);
    const chart = selectSectorMap(content, s);
    expect(chart.places.filter((p) => p.kind === 'gate').map((p) => p.note)).toEqual(expect.arrayContaining([expect.stringMatching(/Slag Fields in Cinder · 1 fuel cell/)]));
    expect(chart.places.some((p) => p.kind === 'station' && p.name === 'Freeport')).toBe(true);
  });
});

describe('Drift content rules', () => {
  it('refuses a clearing outside its sector or over a rich cluster, listing both', () => {
    const raw = rawContent() as unknown as { sectors: { sectors: { id: string; field: { clearings?: unknown[] } }[] } };
    const shoal = raw.sectors.sectors.find((s) => s.id === SHOAL)!;
    shoal.field.clearings = [
      { id: 'clearing.lost', name: 'Lost', x: 18000, y: 0, radius: 200 },
      { id: 'clearing.greedy', name: 'Greedy', x: 1400, y: 600, radius: 400 },
    ];
    expect(() => loadContent(raw as unknown as RawContent)).toThrow(/clearing\.lost: outside the sector[\s\S]*clearing\.greedy: covers the centre of cluster\.the-shoal/);
  });

  // Compiles the whole art set (seconds, more on a loaded machine): its own timeout, the assertions unchanged.
  it('art: quartz reads as crystal by its silhouette, and the Drift skies and station are their own candidate art', { timeout: 30_000 }, () => {
    const art = buildArt();
    expect(art.errors).toEqual([]);
    for (const family of ['carbon', 'quartz']) for (const size of ['small', 'medium', 'large']) expect(art.sprites.has(`asteroid.${family}.${size}`)).toBe(true);
    // Crystals reach the frame edge, beyond where the shrunken body ends.
    const reach = (id: string): number => {
      const r = art.sprites.get(id)!.raster;
      let far = 0;
      for (let y = 0; y < r.height; y++) for (let x = 0; x < r.width; x++) if (r.alpha(x, y) > 0) far = Math.max(far, Math.hypot(x + 0.5 - r.width / 2, y + 0.5 - r.height / 2));
      return far / (r.width / 2);
    };
    expect(reach('asteroid.quartz.large')).toBeGreaterThan(0.85);
    const registry = art.json.get('registry.json') as { backgrounds: Record<string, { approval: string; layers: { kind: string }[] }> };
    for (const id of ['background.drift.freeport', 'background.drift.broken-armada', 'background.drift.glass-shoal']) {
      expect(registry.backgrounds[id]!.approval).toBe('candidate');
      expect(registry.backgrounds[id]!.layers.some((l) => l.kind === 'landmark')).toBe(true);
    }
    expect(art.sprites.get('station.compact.freeport')!.approval).toBe('candidate');
  });
});
