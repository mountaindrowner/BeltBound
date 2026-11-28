import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { selectSectorMap } from '../../src/application/navigation.ts';
import { decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { selectHud, selectTarget } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { DEEP_SCAN_TICKS, PULSE_COOLDOWN_TICKS, PULSE_RANGE, pulseSignals } from '../../src/domain/scanner.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { assertInvariants, cmd, flyTo, must, steps, openWorld } from './helpers.ts';

const content = bundledContent();
const sector = content.sectors.get('sector.anchor.dock-nine')!;
const patience = sector.landmarks.find((l) => l.id === 'landmark.patience')!;
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };

/** Open space 1,000 units from the Patience: inside pulse range, outside the 600-unit passive scanner. */
function nearPatience(): GameState {
  const s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  return { ...s, ship: { ...s.ship, x: patience.x + 1000, y: patience.y, vx: 0, vy: 0 } };
}

describe('active pulse', () => {
  it('finds wrecks, ruins, fields and hostiles within 1,500 and marks uncharted ones as signals', () => {
    const s = nearPatience();
    const found = pulseSignals(content, s);
    expect(found.every((x) => x.distance <= PULSE_RANGE + 800)).toBe(true);
    expect(found.find((x) => x.id === patience.id)).toMatchObject({ kind: 'wreck', charted: false, distance: 1000 });
    const r = applyCommand(content, s, cmd({ type: 'ScanPulse' }));
    if (!r.ok) throw new Error(r.detail);
    const after = r.value.state;
    // Every uncharted wreck or ruin in range becomes a new signal: the Patience, and from here also the Tallow (chapter 1's survey skiff).
    const uncharted = found.filter((x) => !x.charted).map((x) => x.id);
    expect(uncharted).toContain(patience.id);
    expect(r.value.events).toContainEqual({ type: 'ScanPulsed', signals: found.length, newSignals: uncharted });
    expect(after.flags[`signal.${patience.id}`]).toBe(true);
    expect(after.flags[`seen.${patience.id}`]).toBeUndefined();
    // On the map: a signal with a position, not a name.
    expect(selectSectorMap(content, after).places.find((p) => p.id === patience.id)).toMatchObject({ kind: 'signal', name: 'Unknown wreck signal' });
    expect(selectTarget(content, must(content, after, { type: 'SelectTarget', target: patience.id }))!.name).toBe('Unknown wreck signal');
  });

  it('recharges for eight seconds, counts down on the button, and is refused while docked', () => {
    let s = must(content, nearPatience(), { type: 'ScanPulse' });
    expect(selectHud(content, s).scan).toEqual({ ready: false, label: 'Scan 8s' });
    expect(applyCommand(content, s, cmd({ type: 'ScanPulse' }))).toMatchObject({ ok: false, code: 'cooling-down' });
    s = steps(content, s, HOLD, PULSE_COOLDOWN_TICKS);
    expect(selectHud(content, s).scan).toEqual({ ready: true, label: 'Scan' });
    const again = applyCommand(content, s, cmd({ type: 'ScanPulse' }));
    expect(again.ok && again.value.events).toContainEqual(expect.objectContaining({ type: 'ScanPulsed', newSignals: [] }));
    expect(applyCommand(content, { ...s, dockedAt: sector.stations[0]!.id }, cmd({ type: 'ScanPulse' }))).toMatchObject({ ok: false, code: 'docked' });
  });
});

describe('deep scan', () => {
  it('two steady seconds on a wreck charts it and shows what is aboard', () => {
    let s = must(content, nearPatience(), { type: 'SelectTarget', target: patience.id });
    expect(selectTarget(content, s)!.detail).toBe('Salvage aboard: deep scan to see what');
    expect(selectTarget(content, s)!.secondary).toMatchObject({ kind: 'deep-scan', label: 'DEEP SCAN', enabled: true });
    s = must(content, s, { type: 'StartDeepScan' });
    const events: GameEvent[] = [];
    s = steps(content, s, HOLD, DEEP_SCAN_TICKS - 1, events);
    expect(s.scanner.deep?.ticks).toBe(DEEP_SCAN_TICKS - 1);
    expect(selectTarget(content, s)!.secondary).toMatchObject({ label: 'SCANNING 98%', enabled: false });
    s = steps(content, s, HOLD, 1, events);
    expect(events).toContainEqual({ type: 'DeepScanned', target: patience.id });
    expect(events).toContainEqual({ type: 'Discovered', landmark: patience.id });
    expect(s.flags[`seen.${patience.id}`]).toBe(true);
    const view = selectTarget(content, s)!;
    expect(view.name).toBe(patience.name);
    expect(view.detail).toMatch(/^Salvage: /);
    expect(view.secondary).toBeUndefined();
    expect(applyCommand(content, s, cmd({ type: 'StartDeepScan' }))).toMatchObject({ ok: false, code: 'nothing-to-learn' });
    assertInvariants(content, s);
  });

  it('breaks when the target changes or drifts out of range, and is refused from too far', () => {
    let s = must(content, nearPatience(), { type: 'SelectTarget', target: patience.id });
    s = must(content, s, { type: 'StartDeepScan' });
    const switched = applyCommand(content, s, cmd({ type: 'SelectTarget', target: null }));
    expect(switched.ok && switched.value.state.scanner.deep).toBeNull();
    expect(switched.ok && switched.value.events).toContainEqual({ type: 'DeepScanBroken', target: patience.id, reason: 'target' });
    const events: GameEvent[] = [];
    const far = steps(content, { ...s, ship: { ...s.ship, x: patience.x + PULSE_RANGE + 50 } }, HOLD, 1, events);
    expect(far.scanner.deep).toBeNull();
    expect(events).toContainEqual({ type: 'DeepScanBroken', target: patience.id, reason: 'range' });
    expect(applyCommand(content, { ...far, ship: { ...far.ship, x: patience.x + PULSE_RANGE + 50 } }, cmd({ type: 'StartDeepScan' }))).toMatchObject({ ok: false, code: 'out-of-range' });
  });

  it('a scanned rock shows its exact yield from afar for the rest of the visit, not after a jump', () => {
    const base = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    const rock = [...base.asteroids].sort((a, b) => Math.hypot(b.x - base.ship.x, b.y - base.ship.y) - Math.hypot(a.x - base.ship.x, a.y - base.ship.y)).find((a) => Math.hypot(a.x - base.ship.x, a.y - base.ship.y) < 1200)!;
    let s = must(content, base, { type: 'SelectTarget', target: rock.id });
    expect(selectTarget(content, s)!.detail).toMatch(/yield unknown$/);
    s = must(content, s, { type: 'StartDeepScan' });
    s = steps(content, s, HOLD, DEEP_SCAN_TICKS);
    expect(s.scanner.knownRocks).toEqual([rock.id]);
    expect(selectTarget(content, s)!.detail).toMatch(new RegExp(`· ${rock.remaining} left$`));
    const gate = sector.gates[0]!;
    let t = flyTo(content, s, gate.x, gate.y, 40);
    t = must(content, t, { type: 'Jump', gate: gate.id });
    expect(t.scanner.knownRocks).toEqual([]);
  });
});

describe('scanner saves', () => {
  it('a deep scan in progress round-trips; inconsistent scanner state is refused', () => {
    let s = must(content, nearPatience(), { type: 'SelectTarget', target: patience.id });
    s = must(content, s, { type: 'StartDeepScan' });
    s = steps(content, s, HOLD, 10);
    const d = decodeSave(encodeSave(s, 4, 0), content);
    expect(d.ok && d.value.state).toEqual(s);
    expect(decodeSave(encodeSave({ ...s, target: null }, 4, 0), content)).toMatchObject({ ok: false, code: 'invalid' });
    expect(decodeSave(encodeSave({ ...s, scanner: { ...s.scanner, knownRocks: ['asteroid.nowhere'] } }, 4, 0), content)).toMatchObject({ ok: false, code: 'invalid' });
  });

  it('v8 (trusted, two contracts in hand) migrates with a ready scanner and keeps its board', () => {
    const decoded = decodeSave(readFileSync('tests/fixtures/save-v8-trusted-with-contracts.json', 'utf8').trim(), content);
    if (!decoded.ok) throw new Error(`${decoded.code}: ${decoded.detail}`);
    const s = decoded.value.state;
    expect(s.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(s.scanner).toEqual({ readyTick: 0, deep: null, knownRocks: [], organisms: [] });
    expect(s.reputation).toEqual({ 'faction.belt-union': 31, 'faction.red-wake': -12 });
    expect(s.contracts.accepted.map((c) => c.terms.kind)).toEqual(['bounty', 'deliver']);
    expect(s.contracts.boards['station.anchor.dock-nine']!.offers).toHaveLength(5);
    const pulsed = must(content, s, { type: 'ScanPulse' });
    assertInvariants(content, pulsed);
  });
});
