import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { selectHangar, selectWorkshop } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, MAX_SHIPS } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { flightProfile, shipStats } from '../../src/domain/stats.ts';
import { assertInvariants, cmd, flyTo, must, steps } from './helpers.ts';

const content = bundledContent();
const dock = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!;
const NEEDLE = 'hull.vela.needle';
const JACKAL = 'hull.ragline.jackal';
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;

function docked(credits = 30_000): GameState {
  const s = flyTo(content, createNewGame(content), dock.x, dock.y, dock.dockRadius - 20);
  return must(content, { ...s, credits }, { type: 'Dock', station: dock.id });
}

const inst = (s: GameState, def: string): string => Object.keys(s.modules).find((i) => s.modules[i] === def && !Object.values(s.fit).includes(i))!;

describe('buying ships', () => {
  it('sells the hangar hulls at their price, parks them with an empty fit, and names repeats', () => {
    let s = docked();
    s = must(content, s, { type: 'BuyHull', hull: NEEDLE });
    expect(s.credits).toBe(30_000 - 5500);
    expect(s.hangar).toEqual([{ id: 'ship.instance.2', hullId: NEEDLE, name: 'Needle', fit: {}, fitVersion: 1, hull: 115_000, station: dock.id }]);
    s = must(content, s, { type: 'BuyHull', hull: NEEDLE });
    expect(s.hangar[1]!.name).toBe('Needle 2');
    expect(applyCommand(content, s, cmd({ type: 'BuyHull', hull: 'hull.union.kestrel' }))).toMatchObject({ ok: false, code: 'not-sold-here' });
    expect(applyCommand(content, { ...s, credits: 100 }, cmd({ type: 'BuyHull', hull: JACKAL }))).toMatchObject({ ok: false, code: 'insufficient-credits' });
    const undocked = must(content, s, { type: 'Undock' });
    expect(applyCommand(content, undocked, cmd({ type: 'BuyHull', hull: NEEDLE }))).toMatchObject({ ok: false, code: 'not-docked' });
  });

  it(`caps the fleet at ${MAX_SHIPS} ships`, () => {
    let s = docked(100_000);
    for (let i = 1; i < MAX_SHIPS; i++) s = must(content, s, { type: 'BuyHull', hull: NEEDLE });
    expect(applyCommand(content, s, cmd({ type: 'BuyHull', hull: NEEDLE }))).toMatchObject({ ok: false, code: 'hangar-full' });
  });
});

describe('switching ships', () => {
  it('swaps the active ship with a parked one; each keeps its own fit and hull damage', () => {
    let s = docked();
    s = { ...s, combat: { ...s.combat, hull: 90_000 } };
    s = must(content, s, { type: 'BuyHull', hull: NEEDLE });
    const kestrelFit = s.fit;
    s = must(content, s, { type: 'SwitchShip', ship: 'ship.instance.2' });
    expect(s).toMatchObject({ activeShipId: 'ship.instance.2', shipName: 'Needle', hullId: NEEDLE, fit: {} });
    expect(s.combat).toMatchObject({ hull: 115_000, shield: 85_000, firing: false });
    expect(s.hangar).toEqual([{ id: 'ship.instance.1', hullId: 'hull.union.kestrel', name: 'Kestrel', fit: kestrelFit, fitVersion: 1, hull: 90_000, station: dock.id }]);
    expect(shipStats(content, s)).toMatchObject({ cargoCapacity: 25, powerBudget: 40 + 5, hullMax: 115, shieldMax: 85, weapon: null, miningRateMilli: 0 });
    // Faster hull, faster flight.
    expect(flightProfile(shipStats(content, s)).maxSpeed).toBe(165);
    s = must(content, s, { type: 'SwitchShip', ship: 'ship.instance.1' });
    expect(s).toMatchObject({ activeShipId: 'ship.instance.1', hullId: 'hull.union.kestrel', fit: kestrelFit });
    expect(s.combat.hull).toBe(90_000);
    assertInvariants(content, s);
  });

  it('a module fitted to one ship cannot be fitted to another until it is removed there', () => {
    let s = must(content, docked(), { type: 'BuyHull', hull: NEEDLE });
    const cannon = Object.keys(s.modules).find((i) => s.modules[i] === 'module.weapon.autocannon-mk1')!;
    s = must(content, s, { type: 'SwitchShip', ship: 'ship.instance.2' });
    expect(applyCommand(content, s, cmd({ type: 'Install', slot: 'weapon-1', instance: cannon, expectedFitVersion: s.fitVersion }))).toMatchObject({ ok: false, code: 'fitted-elsewhere' });
    expect(selectWorkshop(content, s)!.slots.find((x) => x.slot === 'weapon-1')!.offers.some((o) => o.instance === cannon)).toBe(false);
    // Move it properly: back to the Kestrel, remove it, then fit it to the Needle.
    s = must(content, s, { type: 'SwitchShip', ship: 'ship.instance.1' });
    s = must(content, s, { type: 'Uninstall', slot: 'weapon-1', expectedFitVersion: s.fitVersion });
    s = must(content, s, { type: 'SwitchShip', ship: 'ship.instance.2' });
    s = must(content, s, { type: 'Install', slot: 'weapon-1', instance: cannon, expectedFitVersion: s.fitVersion });
    s = must(content, s, { type: 'BuyModule', module: 'module.weapon.pulse-laser-mk1' });
    s = must(content, s, { type: 'Install', slot: 'weapon-2', instance: inst(s, 'module.weapon.pulse-laser-mk1'), expectedFitVersion: s.fitVersion });
    expect(shipStats(content, s)).toMatchObject({ powerUsed: 24, weapon: { dps: 16 } });
    assertInvariants(content, s);
  });

  it('refuses a switch the new hold cannot take, and refuses stale fit commands across a switch', () => {
    let s = must(content, docked(), { type: 'BuyHull', hull: NEEDLE });
    const loaded = { ...s, cargo: { 'resource.ferrite-ore': 40 } };
    expect(applyCommand(content, loaded, cmd({ type: 'SwitchShip', ship: 'ship.instance.2' }))).toMatchObject({ ok: false, code: 'cargo-over-capacity' });
    const version = s.fitVersion;
    s = must(content, s, { type: 'SwitchShip', ship: 'ship.instance.2' });
    expect(s.fitVersion).not.toBe(version);
    expect(applyCommand(content, s, cmd({ type: 'Uninstall', slot: 'mining-1', expectedFitVersion: version })).ok).toBe(false);
    expect(applyCommand(content, s, cmd({ type: 'SwitchShip', ship: 'ship.instance.9' }))).toMatchObject({ ok: false, code: 'unknown-ship' });
    expect(applyCommand(content, must(content, s, { type: 'Undock' }), cmd({ type: 'SwitchShip', ship: 'ship.instance.1' }))).toMatchObject({ ok: false, code: 'not-docked' });
  });

  it('flies, collides and fights with the new hull', () => {
    let s = must(content, docked(), { type: 'BuyHull', hull: JACKAL });
    s = must(content, s, { type: 'SwitchShip', ship: 'ship.instance.2' });
    s = must(content, s, { type: 'Undock' });
    s = steps(content, s, { thrust: { x: 1, y: 0 }, brake: false }, 120);
    expect(Math.hypot(s.ship.vx, s.ship.vy)).toBeGreaterThan(115);
    expect(Math.hypot(s.ship.vx, s.ship.vy)).toBeLessThanOrEqual(139 + 1e-9);
    // Mining needs a mining slot this hull does not have.
    s = must(content, s, { type: 'SelectTarget', target: s.asteroids[0]!.id });
    expect(applyCommand(content, s, cmd({ type: 'StartMining' }))).toMatchObject({ ok: false });
    s = steps(content, s, HOLD, 30);
    assertInvariants(content, s);
  });
});

describe('hangar view and saves', () => {
  it('lists owned ships and hulls for sale with what blocks each action', () => {
    let s = docked(6000);
    let view = selectHangar(content, s)!;
    expect(view.owned.map((o) => [o.name, o.active])).toEqual([['Kestrel', true]]);
    // Grouped by role (common, industrial, raider, military), then by price.
    expect(view.forSale.map((f) => [f.hull, f.role, f.blocked])).toEqual([[JACKAL, 'raider', 'Needs 14,000 Cr'], [NEEDLE, 'military', null]]);
    s = must(content, s, { type: 'BuyHull', hull: NEEDLE });
    s = { ...s, cargo: { 'resource.ferrite-ore': 30 } };
    view = selectHangar(content, s)!;
    expect(view.owned.find((o) => o.id === 'ship.instance.2')).toMatchObject({ active: false, blocked: 'Hold too small for your cargo (25)' });
  });

  it('a parked fleet survives save/reload; impossible fleets are rejected', () => {
    let s = must(content, docked(), { type: 'BuyHull', hull: NEEDLE });
    s = must(content, s, { type: 'SwitchShip', ship: 'ship.instance.2' });
    const decoded = decodeSave(encodeSave(s, 3, 0), content);
    expect(decoded.ok && decoded.value.state).toEqual(s);
    const twice = { ...s, fit: { 'weapon-1': s.hangar[0]!.fit['mining-1']! } };
    expect(decodeSave(encodeSave(twice, 3, 0), content)).toMatchObject({ ok: false, code: 'invalid' });
    const dup = { ...s, hangar: [{ ...s.hangar[0]!, id: s.activeShipId }] };
    expect(decodeSave(encodeSave(dup, 3, 0), content)).toMatchObject({ ok: false, code: 'invalid' });
    const wrecked = { ...s, hangar: [{ ...s.hangar[0]!, hull: 0 }] };
    expect(decodeSave(encodeSave(wrecked, 3, 0), content)).toMatchObject({ ok: false, code: 'invalid' });
  });
});
