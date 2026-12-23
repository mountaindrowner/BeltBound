import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { gateRoute, selectReachMap, selectSectorMap } from '../../src/application/navigation.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { selectTarget } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, FUEL_CELL } from '../../src/domain/commands.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { pulseSignals } from '../../src/domain/scanner.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { assertInvariants, cmd, must, steps, openWorld } from './helpers.ts';

const content = bundledContent();
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const SHALE = 'sector.anchor.shale-belt';
const FOUNDRY = 'sector.cinder.foundry-exchange';
const EMBER = 'sector.cinder.ember-ring';
const lane = content.sectors.get(SHALE)!.gates.find((g) => g.id === 'gate.shale.cinder-lane')!;

/** Parked in the Cinder Lane's ring in Shale Belt, onboarding done, with fuel cells. */
function atLane(fuel: number): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  const home = content.sectors.get(s.sectorId)!.gates.find((g) => g.to.sector === SHALE)!;
  s = { ...s, ship: { ...s.ship, x: home.x, y: home.y, vx: 0, vy: 0 } };
  s = must(content, s, { type: 'Jump', gate: home.id });
  return { ...s, cargo: fuel > 0 ? { [FUEL_CELL]: fuel } : {}, ship: { ...s.ship, x: lane.x - 20, y: lane.y, vx: 0, vy: 0 } };
}

describe('the Cinder system', () => {
  it('is open on the Reach map with three sectors, joined to Anchor by a lane that costs fuel both ways', () => {
    expect(selectReachMap(content, openWorld(createNewGame(content))).systems.filter((x) => x.open).map((x) => x.name)).toEqual(['Anchor', 'Cinder', 'Drift', 'Kepler', 'Pale', 'Nacre', 'Red Meridian', 'Terminus']);
    expect(content.systems.get('system.cinder')!.sectors.map((x) => content.sectors.get(x.sector)!.name)).toEqual(['Foundry Exchange', 'Ember Ring', 'Slag Fields']);
    const back = content.sectors.get(FOUNDRY)!.gates.find((g) => g.id === lane.to.gate)!;
    expect([lane.fuel, back.fuel]).toEqual([1, 1]);
    for (const sector of content.sectors.values()) for (const g of sector.gates) if (content.sectors.get(g.to.sector)!.system === sector.system) expect(g.fuel).toBe(0);
    // Courses route across systems through the lane.
    expect(gateRoute(content, 'sector.anchor.dock-nine', EMBER)).toEqual(['gate.dock-nine.shale', 'gate.shale.cinder-lane', 'gate.foundry.ember']);
  });

  it('a lane jump needs a fuel cell, burns exactly one, and says so', () => {
    const dry = atLane(0);
    expect(applyCommand(content, dry, cmd({ type: 'Jump', gate: lane.id }))).toMatchObject({ ok: false, code: 'no-fuel' });
    expect(selectTarget(content, must(content, dry, { type: 'SelectTarget', target: lane.id }))!.action).toMatchObject({ label: 'JUMP · 1 FUEL', enabled: false, reason: 'Needs 1 fuel cell: buy at a station' });
    const r = applyCommand(content, atLane(2), cmd({ type: 'Jump', gate: lane.id }));
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.state.sectorId).toBe(FOUNDRY);
    expect(r.value.state.cargo[FUEL_CELL]).toBe(1);
    expect(r.value.events).toContainEqual({ type: 'LaneJumped', gate: lane.id, fuel: 1, system: 'system.cinder' });
    assertInvariants(content, r.value.state);
  });

  it('the Foundry Exchange is a Klykk Mutual station that sells fuel and offers work in Cinder', () => {
    let s = must(content, atLane(2), { type: 'Jump', gate: lane.id });
    const st = content.sectors.get(FOUNDRY)!.stations[0]!;
    s = must(content, must(content, { ...s, ship: { ...s.ship, x: st.x, y: st.y + 60, vx: 0, vy: 0 } }, { type: 'Dock', station: st.id }), { type: 'SkipDocking' });
    expect(st.faction).toBe('faction.klykk-mutual');
    const board = s.contracts.boards[st.id]!.offers;
    expect(board.length).toBe(4);
    for (const c of board) if (c.terms.kind !== 'deliver') expect(content.sectors.get(c.terms.sector)!.system).toBe('system.cinder');
    s = must(content, { ...s, credits: 1000 }, { type: 'Buy', resource: FUEL_CELL, units: 3, quoteVersion: s.markets[st.id]!.version });
    expect(s.cargo[FUEL_CELL]).toBe(4);
  });
});

describe('heat vents', () => {
  function inVent(): { s: GameState } {
    let s = must(content, atLane(2), { type: 'Jump', gate: lane.id });
    const g = content.sectors.get(FOUNDRY)!.gates.find((x) => x.to.sector === EMBER)!;
    s = must(content, { ...s, ship: { ...s.ship, x: g.x, y: g.y, vx: 0, vy: 0 } }, { type: 'Jump', gate: g.id });
    return { s };
  }

  it('burn shields first, then hull, at the vent rate, reporting entry once; outside they do nothing', () => {
    const { s: s0 } = inVent();
    const vent = content.sectors.get(EMBER)!.hazards[0]!;
    const outside = steps(content, s0, HOLD, 30);
    expect(outside.combat.shield).toBe(s0.combat.shield);
    // Drift in from just outside the rim: entering is reported once.
    const edge = { ...s0, ship: { ...s0.ship, x: vent.x - vent.radius - 3, y: vent.y, vx: 60, vy: 0 } };
    const events: GameEvent[] = [];
    const entering = steps(content, edge, { thrust: { x: 0, y: 0 }, brake: false }, 20, events);
    expect(events.filter((e) => e.type === 'HazardEntered')).toEqual([{ type: 'HazardEntered', hazard: vent.id }]);
    // Then a full second at the core: exactly the vent's rate, taken from the shield.
    const s = { ...entering, ship: { ...entering.ship, x: vent.x, y: vent.y, vx: 0, vy: 0 }, combat: { ...entering.combat, shield: s0.combat.shield } };
    const a = steps(content, s, HOLD, 30, events);
    expect(events.filter((e) => e.type === 'HazardEntered')).toHaveLength(1);
    expect(s.combat.shield - a.combat.shield).toBe(30 * Math.floor((vent.damagePerSecond * 1000) / 30));
    expect(a.combat.hull).toBe(s.combat.hull);
    // Once the shield is gone the hull burns, and shields do not recharge inside.
    const b = steps(content, a, HOLD, 30 * 10);
    expect(b.combat.shield).toBe(0);
    expect(b.combat.hull).toBeLessThan(s.combat.hull);
    expect(selectSectorMap(content, b).places.filter((p) => p.kind === 'hazard').length).toBe(content.sectors.get(EMBER)!.hazards.length);
    expect(pulseSignals(content, b).some((x) => x.kind === 'hazard')).toBe(true);
  });

  it('a hull burned out in a vent is towed to the Foundry Exchange, never lost', () => {
    const { s: s0 } = inVent();
    const vent = content.sectors.get(EMBER)!.hazards[3]!;
    const s = { ...s0, ship: { ...s0.ship, x: vent.x, y: vent.y }, combat: { ...s0.combat, shield: 0, hull: 2_000 } };
    const events: GameEvent[] = [];
    const t = steps(content, s, HOLD, 10, events);
    expect(events.find((e) => e.type === 'ShipDisabled')).toMatchObject({ station: 'station.cinder.foundry-exchange' });
    expect(t.sectorId).toBe(FOUNDRY);
    expect(t.dockedAt).toBe('station.cinder.foundry-exchange');
    assertInvariants(content, t);
  });
});

describe('older saves meet the new content', () => {
  it('a save from before Cinder loads with the new station markets and fuel at Dock Nine', () => {
    const raw = readFileSync('tests/fixtures/save-v9-fleet-and-colony.json', 'utf8').trim();
    const d = decodeSave(raw, content);
    if (!d.ok) throw new Error(d.detail);
    expect(d.value.state.markets['station.cinder.foundry-exchange']!.stock[FUEL_CELL]).toBe(70);
    expect(d.value.state.markets['station.anchor.dock-nine']!.stock[FUEL_CELL]).toBe(30);
    // And it round-trips as a current save.
    const again = decodeSave(encodeSave(d.value.state, 2, 0), content);
    expect(again.ok && again.value.state).toEqual(d.value.state);
  });
});
