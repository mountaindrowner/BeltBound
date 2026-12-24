import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { selectHangar } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { commandPoints, planJob } from '../../src/domain/fleet.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { applyOffline } from '../../src/domain/offline.ts';
import type { FleetOrder, GameEvent, GameState } from '../../src/domain/state.ts';
import { assertInvariants, cmd, must, steps } from './helpers.ts';

const content = bundledContent();
const dock = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!;
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const PLATES = 'resource.ferrite-plates';
const FERRITE = 'resource.ferrite-ore';
const HAUL: FleetOrder = { kind: 'haul', resource: PLATES, site: 'site.anchor.first-claim' };
const MINE: FleetOrder = { kind: 'mine', sector: 'sector.anchor.dock-nine', resource: FERRITE };

/** The v9 fixture: Kestrel flying, a Pipit with a cargo rack parked at Dock Nine, a colony with 30 plates. Docked, with credits. */
function fleetSave(): GameState {
  const d = decodeSave(readFileSync('tests/fixtures/save-v9-fleet-and-colony.json', 'utf8').trim(), content);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  const s = d.value.state;
  return must(content, must(content, { ...s, credits: 20_000, ship: { ...s.ship, x: dock.x, y: dock.y + 40, vx: 0, vy: 0 } }, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
}
const PIPIT = 'ship.instance.2';
const pipitOf = (s: GameState) => s.hangar.find((x) => x.id === PIPIT)!;

describe('captains and command points', () => {
  it('a light hull needs a 500 Cr captain and one of the single chapter-one command point', () => {
    let s = fleetSave();
    expect(commandPoints(content, s)).toBe(1);
    expect(applyCommand(content, s, cmd({ type: 'AssignJob', ship: PIPIT, order: HAUL }))).toMatchObject({ ok: false, code: 'cannot-assign', detail: 'Hire a captain first' });
    const credits = s.credits;
    s = must(content, s, { type: 'HireCaptain', ship: PIPIT });
    expect(s.credits).toBe(credits - 500);
    expect(s.flags[`captain.${PIPIT}`]).toBe(true);
    expect(applyCommand(content, s, cmd({ type: 'HireCaptain', ship: PIPIT }))).toMatchObject({ ok: false, code: 'has-captain' });
    expect(applyCommand(content, { ...fleetSave(), credits: 100 }, cmd({ type: 'HireCaptain', ship: PIPIT }))).toMatchObject({ ok: false, code: 'insufficient-credits' });
    expect(applyCommand(content, must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' }), cmd({ type: 'AssignJob', ship: PIPIT, order: HAUL }))).toMatchObject({ ok: false, detail: 'Dock where the ship is parked' });
  });

  it('a medium hull costs two command points, so it cannot work in chapter one', () => {
    let s = fleetSave();
    s = { ...s, hangar: [...s.hangar, { id: 'ship.instance.9', hullId: 'hull.ragline.jackal', name: 'Jackal', fit: {}, fitVersion: 1, openedSpots: [], spotFees: {}, fireModes: {}, livery: 'livery.standard', hull: 250_000, station: dock.id, job: null }], flags: { ...s.flags, 'captain.ship.instance.9': true } };
    expect(applyCommand(content, s, cmd({ type: 'AssignJob', ship: 'ship.instance.9', order: HAUL }))).toMatchObject({ ok: false, detail: 'Needs 2 command points; 1 free' });
  });
});

describe('remote jobs', () => {
  it('a hauler takes colony goods to the station and sells them, every unit accounted for, trip after trip', () => {
    let s = must(content, fleetSave(), { type: 'HireCaptain', ship: PIPIT });
    const plan = planJob(content, s, pipitOf(s), HAUL);
    // 40 s each way inside the sector (20 s before every sector doubled: the same flight over twice the distance).
    expect(plan).toMatchObject({ outTicks: 40 * 30, workTicks: 6 * 30, backTicks: 40 * 30, unloadTicks: 6 * 30, unitsPerTrip: 30, wearPermille: 20 });
    s = must(content, s, { type: 'AssignJob', ship: PIPIT, order: HAUL });
    expect(applyCommand(content, s, cmd({ type: 'AssignJob', ship: PIPIT, order: HAUL }))).toMatchObject({ ok: false, detail: 'Already on a job' });
    // Out on a job: it cannot be flown or sold.
    expect(applyCommand(content, s, cmd({ type: 'SwitchShip', ship: PIPIT }))).toMatchObject({ ok: false, code: 'on-a-job' });
    expect(applyCommand(content, s, cmd({ type: 'SellShip', ship: PIPIT }))).toMatchObject({ ok: false, code: 'on-a-job' });
    const credits = s.credits;
    const stock = s.markets[dock.id]!.stock[PLATES] ?? 0;
    const events: GameEvent[] = [];
    s = steps(content, s, HOLD, plan.outTicks + plan.workTicks, events);
    expect(s.colonies[0]!.storage[PLATES] ?? 0).toBe(0);
    expect(pipitOf(s).job).toMatchObject({ phase: 'returning', cargo: { [PLATES]: 30 } });
    s = steps(content, s, HOLD, plan.backTicks + plan.unloadTicks, events);
    const sold = events.find((e) => e.type === 'FleetSold');
    expect(sold).toMatchObject({ ship: PIPIT, resource: PLATES, units: 30 });
    expect(s.credits).toBe(credits + (sold?.type === 'FleetSold' ? sold.credits : 0));
    expect(s.markets[dock.id]!.stock[PLATES]).toBe(stock + 30);
    expect(pipitOf(s).hull).toBe(95_000 - 1_900);
    expect(pipitOf(s).job).toMatchObject({ phase: 'outbound', ticks: 0, cargo: {} });
    assertInvariants(content, s);
  });

  it('a parked miner with a laser brings ore from the regional pool at its laser rate', () => {
    let s = fleetSave();
    // Fly the Pipit so the Kestrel (mining laser, 50 hold) is the one parked.
    s = must(content, s, { type: 'SwitchShip', ship: PIPIT });
    const kestrel = s.hangar[0]!;
    s = must(content, s, { type: 'HireCaptain', ship: kestrel.id });
    const plan = planJob(content, s, kestrel, MINE);
    expect(plan.blocked).toBeNull();
    expect(plan.workTicks).toBe(Math.ceil((50 * 1000 * 30) / 2000));
    s = must(content, s, { type: 'AssignJob', ship: kestrel.id, order: MINE });
    const events: GameEvent[] = [];
    s = steps(content, s, HOLD, plan.outTicks + plan.workTicks + plan.backTicks + plan.unloadTicks, events);
    expect(events.find((e) => e.type === 'FleetSold')).toMatchObject({ resource: FERRITE, units: 50 });
    // A hauler without a laser cannot mine.
    expect(planJob(content, s, { ...pipitOf(fleetSave()) }, MINE).blocked).toBe('Fit a mining laser first');
  });

  it('a recall turns an outbound ship round; a worn ship comes home on its own', () => {
    let s = must(content, fleetSave(), { type: 'HireCaptain', ship: PIPIT });
    s = must(content, s, { type: 'AssignJob', ship: PIPIT, order: HAUL });
    s = steps(content, s, HOLD, 100);
    s = must(content, s, { type: 'RecallShip', ship: PIPIT });
    expect(pipitOf(s).job).toMatchObject({ phase: 'returning', recalled: true });
    const events: GameEvent[] = [];
    s = steps(content, s, HOLD, 40 * 30 + 6 * 30, events);
    expect(events).toContainEqual({ type: 'FleetJobEnded', ship: PIPIT, reason: 'recalled' });
    expect(events.some((e) => e.type === 'FleetSold')).toBe(false);
    expect(pipitOf(s).job).toBeNull();
    expect(s.colonies[0]!.storage[PLATES]).toBe(30);
    expect(applyCommand(content, s, cmd({ type: 'RecallShip', ship: PIPIT }))).toMatchObject({ ok: false, code: 'not-on-a-job' });

    let w = must(content, fleetSave(), { type: 'HireCaptain', ship: PIPIT });
    w = { ...w, hangar: w.hangar.map((x) => (x.id === PIPIT ? { ...x, hull: 30_000 } : x)) };
    w = must(content, w, { type: 'AssignJob', ship: PIPIT, order: HAUL });
    const worn: GameEvent[] = [];
    w = steps(content, w, HOLD, 2 * (40 * 30) + 2 * (6 * 30), worn);
    expect(worn).toContainEqual({ type: 'FleetJobEnded', ship: PIPIT, reason: 'damaged' });
    expect(applyCommand(content, w, cmd({ type: 'AssignJob', ship: PIPIT, order: HAUL }))).toMatchObject({ ok: false, detail: 'Too damaged: fly it and repair it first' });
  });

  it('nothing moves while the game is closed', () => {
    let s = must(content, fleetSave(), { type: 'HireCaptain', ship: PIPIT });
    s = must(content, s, { type: 'AssignJob', ship: PIPIT, order: HAUL });
    s = { ...s, wallClockMs: 1_800_000_000_000 };
    const after = applyOffline(content, s, 1_800_000_000_000 + 10 * 60 * 1000).state;
    expect(pipitOf(after).job).toEqual(pipitOf(s).job);
    expect(after.credits).toBe(s.credits);
  });
});

describe('fleet in the Hangar and in saves', () => {
  it('shows command points, the captain fee, and each job with its take and risk', () => {
    let s = fleetSave();
    let view = selectHangar(content, s)!;
    expect(view.commandPoints).toEqual({ used: 0, total: 1 });
    expect(view.owned[1]!.fleet).toMatchObject({ captain: false, captainFee: 500, commandCost: 1, status: null });
    s = must(content, s, { type: 'HireCaptain', ship: PIPIT });
    view = selectHangar(content, s)!;
    const haul = view.owned[1]!.fleet!.options.find((o) => o.order.kind === 'haul' && o.order.resource === PLATES)!;
    expect(haul).toMatchObject({ title: 'Haul ferrite plates from your colony', risk: 'Raiders: 2% hull wear per trip; home below 30%', blocked: null });
    expect(haul.details).toMatch(/^30 per trip · 1m 32s a trip · ~[\d,]+ Cr a trip \(~[\d,]+ Cr\/min\)$/);
    s = must(content, s, { type: 'AssignJob', ship: PIPIT, order: HAUL });
    view = selectHangar(content, s)!;
    expect(view.commandPoints).toEqual({ used: 1, total: 1 });
    expect(view.owned[1]!.fleet!.status).toBe('Haul ferrite plates from your colony · outbound 0%');
    expect(view.owned[1]!.blocked).toBe('Out on a job: recall it to fly it');
    expect(view.owned[1]!.brokerOffer).toBeNull();
  });

  it('a job round-trips through a save; a job without a captain is refused; v9 migrates', () => {
    let s = must(content, fleetSave(), { type: 'HireCaptain', ship: PIPIT });
    s = must(content, s, { type: 'AssignJob', ship: PIPIT, order: HAUL });
    s = steps(content, s, HOLD, 700);
    const d = decodeSave(encodeSave(s, 8, 0), content);
    expect(d.ok && d.value.state).toEqual(s);
    const noCaptain = { ...s, flags: Object.fromEntries(Object.entries(s.flags).filter(([k]) => !k.startsWith('captain.'))) as GameState['flags'] };
    expect(decodeSave(encodeSave(noCaptain, 8, 0), content)).toMatchObject({ ok: false, code: 'invalid' });
    const v9 = decodeSave(readFileSync('tests/fixtures/save-v9-fleet-and-colony.json', 'utf8').trim(), content);
    expect(v9.ok && v9.value.state.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(v9.ok && v9.value.state.hangar.map((x) => x.job)).toEqual([null]);
  });
});
