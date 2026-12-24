import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checksum, decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { STEP_SECONDS } from '../../src/domain/clock.ts';
import { headingOf, normalizeAngle, sanitizeInput, stepShip, turnPivot, turnRampSeconds, TURN_RAMP, type FlightInput, type FlightProfile, type ShipState } from '../../src/domain/flight.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { SeededRandom } from '../../src/domain/random.ts';
import type { GameState } from '../../src/domain/state.ts';
import { evaluateFit, flightProfile } from '../../src/domain/stats.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, must, openWorld, rawContent, withoutEndgameRecord, withoutHostileFlight } from './helpers.ts';

/**
 * M7-FLIGHT-TURN (owner 2026-12-09: "turning is too much on a dime"): the nose's turn rate builds and eases (`spin`,
 * `turnAcceleration`). The ship turns about its centre of mass (`pivotAft`, measured from the art into
 * content/hull-turning.json; owner 2026-12-11: turning from the back was "really wonky and wobbly", "it really should
 * be the center of mass, near the center of the ship").
 */
const content = bundledContent();
const DEG = Math.PI / 180;
const profileOf = (hullId: string): FlightProfile => flightProfile(evaluateFit(content, hullId, []));
const KESTREL = profileOf('hull.union.kestrel');
const DOMINION = profileOf('hull.helix.dominion');
const REST: ShipState = { x: 100, y: -40, vx: 0, vy: 0, heading: 0, throttle: 0 };
/** Toward a heading at `throttle`; a light touch with the brake turns in place (as the aim helpers do). */
const stick = (heading: number, throttle = 1, brake = false): FlightInput => ({ thrust: { x: Math.sin(heading) * throttle, y: -Math.cos(heading) * throttle }, brake });

/** The flight step as it was before M7-FLIGHT-TURN (commit 4c03eca), kept here as the reference for the instant-turn case. */
function oldStep(ship: ShipState, rawInput: FlightInput, profile: FlightProfile): ShipState {
  const input = sanitizeInput(rawInput);
  const dt = STEP_SECONDS;
  const throttle = Math.hypot(input.thrust.x, input.thrust.y);
  let { vx, vy, heading } = ship;
  let applied = 0;
  if (throttle > 0.05) {
    const desired = headingOf(input.thrust);
    const diff = normalizeAngle(desired - heading);
    const maxTurn = profile.turnRate * dt;
    heading = normalizeAngle(heading + Math.max(-maxTurn, Math.min(maxTurn, diff)));
    const alignment = Math.max(0, Math.cos(normalizeAngle(desired - heading)));
    applied = throttle * alignment;
    const a = profile.acceleration * applied * dt;
    vx += Math.sin(heading) * a;
    vy += -Math.cos(heading) * a;
  }
  const speed = Math.hypot(vx, vy);
  if (speed > 0) {
    let decel = 0;
    if (input.brake) decel = profile.brakeDeceleration;
    else if (throttle <= 0.05) decel = profile.coastDeceleration;
    if (decel > 0) {
      const next = Math.max(0, speed - decel * dt);
      vx *= next / speed;
      vy *= next / speed;
    }
  }
  const clamped = Math.hypot(vx, vy);
  if (clamped > profile.maxSpeed) {
    vx *= profile.maxSpeed / clamped;
    vy *= profile.maxSpeed / clamped;
  }
  return { x: ship.x + vx * dt + 0, y: ship.y + vy * dt + 0, vx: vx + 0, vy: vy + 0, heading: heading + 0, throttle: applied + 0 };
}

/** Ticks until the nose is within 1° of `target`, full stick toward it. */
function ticksTo(profile: FlightProfile, target: number, start: ShipState = REST): number {
  let s = start;
  for (let t = 1; t <= 300; t++) {
    s = stepShip(s, stick(target), profile);
    if (Math.abs(normalizeAngle(s.heading - target)) < DEG) return t;
  }
  return Infinity;
}

describe('turning about the centre of mass', () => {
  it('every hull turns about its centre of mass, near its middle, measured from the art', () => {
    for (const hull of content.hulls.values()) {
      expect(hull.turning.lengthPx, hull.id).toBeGreaterThan(0);
      expect(hull.turning.pivotAftPx * 2, hull.id).toBeLessThanOrEqual(hull.turning.lengthPx);
      expect(flightProfile(evaluateFit(content, hull.id, [])).pivotAft, hull.id).toBe(hull.turning.pivotAftPx);
      // Near the middle of the ship: never more than a seventh of its length behind its centre (the stern pivot was 40%).
      expect(hull.turning.pivotAftPx * 7, hull.id).toBeLessThanOrEqual(hull.turning.lengthPx);
    }
    // The Kestrel (48 px of art) turns 2 px behind its centre, where its pixels balance; the Dominion 18 of 280.
    expect(content.hulls.get('hull.union.kestrel')!.turning).toEqual({ lengthPx: 48, pivotAftPx: 2 });
    expect(KESTREL.pivotAft).toBe(2);
    expect(DOMINION.pivotAft).toBe(18);
  });

  it('in a pure turn the pivot stays put while the nose swings round and the centre moves', () => {
    for (const p of [KESTREL, DOMINION]) {
      let s = REST;
      const pivot = turnPivot(s.x, s.y, s.heading, p.pivotAft);
      for (let t = 0; t < 60; t++) {
        s = stepShip(s, stick(Math.PI, 0.1, true), p);
        const now = turnPivot(s.x, s.y, s.heading, p.pivotAft);
        expect(Math.hypot(now.x - pivot.x, now.y - pivot.y)).toBeLessThan(1e-6);
      }
      expect(Math.abs(normalizeAngle(s.heading - Math.PI))).toBeLessThan(DEG);
      // Turned 180° about the pivot, the centre has moved two pivot distances astern; the speed is still 0.
      expect(Math.hypot(s.x - REST.x, s.y - (REST.y + 2 * p.pivotAft))).toBeLessThan(0.01);
      expect(Math.hypot(s.vx, s.vy)).toBe(0);
    }
  });

  it('collisions, the camera and everything else keep using the centre: only the turn moves it', () => {
    // Not turning, the step is the old one exactly (the centre moves with the velocity only).
    const moving: ShipState = { ...REST, vx: 30, vy: -50, heading: 0.4 };
    const inputs = [stick(0.4), { thrust: { x: 0, y: 0 }, brake: true }, { thrust: { x: 0, y: 0 }, brake: false }];
    for (const input of inputs) {
      const a = stepShip(moving, input, KESTREL);
      const b = oldStep(moving, input, KESTREL);
      expect({ ...a, spin: undefined }).toEqual({ ...b, spin: undefined });
      expect(a.spin).toBe(0);
    }
  });
});

describe('the turn builds and eases', () => {
  it('ramps up at the hull turn acceleration, caps at the top rate, and eases onto the heading without overshoot', () => {
    let s = REST;
    let prev = 0;
    let most = 0;
    let past = 0;
    for (let t = 0; t < 60; t++) {
      s = stepShip(s, stick(Math.PI), KESTREL);
      const spin = s.spin!;
      expect(Math.abs(spin - prev)).toBeLessThanOrEqual(KESTREL.turnAcceleration * STEP_SECONDS + 1e-9);
      expect(Math.abs(spin)).toBeLessThanOrEqual(KESTREL.turnRate + 1e-9);
      most = Math.max(most, spin);
      past = Math.max(past, s.heading < 0 ? 0 : s.heading - Math.PI);
      prev = spin;
    }
    expect(most).toBeCloseTo(KESTREL.turnRate, 9);
    expect(past).toBeLessThan(0.25 * DEG);
    expect(Math.abs(normalizeAngle(s.heading - Math.PI))).toBeLessThan(1e-9);
    expect(s.spin).toBe(0);
    // The first tick is a fraction of the old full-rate tick.
    const first = stepShip(REST, stick(Math.PI / 2), KESTREL);
    expect(first.heading).toBeCloseTo(KESTREL.turnAcceleration * STEP_SECONDS * STEP_SECONDS, 12);
    expect(first.heading).toBeLessThan((KESTREL.turnRate * STEP_SECONDS) / 3);
  });

  it('let go mid-turn, the spin eases to a stop a little past where the stick left it', () => {
    let s: ShipState = { ...REST, spin: KESTREL.turnRate };
    const from = s.heading;
    for (let t = 0; t < 30; t++) s = stepShip(s, { thrust: { x: 0, y: 0 }, brake: false }, KESTREL);
    expect(s.spin).toBe(0);
    const carried = (s.heading - from) / DEG;
    expect(carried).toBeGreaterThan(2);
    expect(carried).toBeLessThan(8);
    // It dies away `letGo` times faster than it builds.
    const one = stepShip({ ...REST, spin: KESTREL.turnRate }, { thrust: { x: 0, y: 0 }, brake: false }, KESTREL);
    expect(KESTREL.turnRate - one.spin!).toBeCloseTo(KESTREL.turnAcceleration * STEP_SECONDS * TURN_RAMP.letGo, 9);
  });

  it('small ships ramp fast, big ships slower, all at the same top rate; a Kestrel still turns 180° in under a second', () => {
    expect(KESTREL.turnRate).toBe(DOMINION.turnRate);
    expect(KESTREL.turnAcceleration).toBeGreaterThan(2 * DOMINION.turnAcceleration);
    expect(turnRampSeconds(48)).toBeCloseTo(0.155, 3);
    expect(turnRampSeconds(178)).toBeCloseTo(0.467, 3);
    expect(turnRampSeconds(5)).toBe(TURN_RAMP.min);
    expect(turnRampSeconds(1000)).toBe(TURN_RAMP.max);
    expect(turnRampSeconds(Number.NaN)).toBe(TURN_RAMP.min);
    // Measured (tools/qa/m7-flight-turn-trace.ts): Kestrel 0.50 s to 90° and 0.87 s to 180°, was 0.40 and 0.77.
    expect(ticksTo(KESTREL, Math.PI / 2)).toBe(15);
    expect(ticksTo(KESTREL, Math.PI)).toBe(26);
    expect(ticksTo(DOMINION, Math.PI)).toBeGreaterThan(ticksTo(KESTREL, Math.PI));
    expect(ticksTo(DOMINION, Math.PI)).toBeLessThanOrEqual(36);
    // Speed does not change how fast the nose comes round.
    expect(ticksTo(KESTREL, Math.PI, { ...REST, vy: -KESTREL.maxSpeed })).toBe(26);
  });

  it('at cruise a hard turn carries the ship on along its old course while the nose comes round', () => {
    let s: ShipState = { ...REST, vy: -KESTREL.maxSpeed };
    let ahead = 0;
    for (let t = 0; t < 90; t++) {
      s = stepShip(s, stick(Math.PI), KESTREL);
      ahead = Math.max(ahead, REST.y - s.y);
    }
    // The tail point carries on well past where the stick went astern before the ship comes back.
    expect(ahead).toBeGreaterThan(50);
    expect(s.vy).toBeGreaterThan(0);
  });

  it('with an instant ramp and the pivot at the centre the step is the old one, on a random stick', () => {
    const instant: FlightProfile = { ...KESTREL, turnAcceleration: Infinity, pivotAft: 0 };
    const rng = new SeededRandom(9);
    let a: ShipState = REST;
    let b: ShipState = REST;
    for (let t = 0; t < 600; t++) {
      const h = rng.nextFloat() * Math.PI * 2;
      const m = rng.nextInt(4) === 0 ? 0 : rng.nextFloat();
      const input: FlightInput = { thrust: { x: Math.cos(h) * m, y: Math.sin(h) * m }, brake: rng.nextInt(9) === 0 };
      a = stepShip(a, input, instant);
      b = oldStep(b, input, instant);
      expect(a.x).toBeCloseTo(b.x, 9);
      expect(a.y).toBeCloseTo(b.y, 9);
      expect(normalizeAngle(a.heading - b.heading)).toBeCloseTo(0, 9);
    }
  });

  it('a bad spin in a state reads as none, and bad input still turns nothing', () => {
    for (const spin of [Number.NaN, Number.POSITIVE_INFINITY, undefined]) {
      const s = stepShip(spin === undefined ? REST : { ...REST, spin }, { thrust: { x: 0, y: 0 }, brake: false }, KESTREL);
      expect(s).toEqual({ ...REST, spin: 0 });
    }
    // An oversized spin is held to the top rate.
    expect(stepShip({ ...REST, spin: 99 }, { thrust: { x: 0, y: 0 }, brake: false }, KESTREL).spin).toBeLessThanOrEqual(KESTREL.turnRate);
    expect(stepShip(REST, { thrust: { x: Number.NaN, y: 1 }, brake: false }, KESTREL)).toEqual({ ...REST, spin: 0 });
  });
});

describe('in the game', () => {
  const flying = (): GameState => {
    // A new game starts in flight.
    return must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  };

  it('is deterministic at 30 Hz: the same sticks give the same flight, and a save mid-turn flies on the same', () => {
    const run = (s0: GameState, from: number, to: number): GameState => {
      let s = s0;
      for (let t = from; t < to; t++) s = stepWorld(content, s, stick((t % 50) * 0.13, t % 7 === 0 ? 0 : 1)).state;
      return s;
    };
    // One start (command ids differ per call).
    const start = flying();
    const a = run(start, 0, 120);
    expect(run(start, 0, 120)).toEqual(a);
    const mid = run(start, 0, 61);
    expect(mid.ship.spin).not.toBe(0);
    const d = decodeSave(encodeSave(mid, 1, 0, content), content);
    if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
    expect(d.value.state.ship).toEqual(mid.ship);
    const resumed = run(d.value.state, 61, 120);
    const straight = run(mid, 61, 120);
    expect(resumed.ship).toEqual(straight.ship);
    expect(resumed.tick).toBe(straight.tick);
    assertInvariants(content, a);
  });

  it('docking stops the spin', () => {
    let s = flying();
    for (let t = 0; t < 4; t++) s = stepWorld(content, s, stick(Math.PI / 2)).state;
    expect(s.ship.spin).not.toBe(0);
    // Back at the station's apron, still turning: docking stops it.
    const station = content.sectors.get(s.sectorId)!.stations[0]!;
    const docked = must(content, must(content, { ...s, ship: { ...s.ship, x: station.x, y: station.y + station.dockRadius / 2 } }, { type: 'Dock', station: station.id }), { type: 'SkipDocking' });
    expect(docked.ship.spin).toBe(0);
  });
});

describe('saves (spin required from schema 32)', () => {
  // With `version`, the payload is sealed as a save of that schema (31: written before the bump to 32).
  const reseal = (state: GameState, edit: (payload: Record<string, unknown>) => void, version?: number): string => {
    const envelope = JSON.parse(encodeSave(state, 1, 0, content)) as { payload: string; schemaVersion: number };
    const payload = JSON.parse(envelope.payload) as Record<string, unknown>;
    edit(payload);
    if (version !== undefined) payload['schemaVersion'] = version;
    // Sealed as an older schema: the volley (schema 33) was not written yet.
    if (version !== undefined && version < 33) delete (payload['systems'] as Record<string, unknown>)['volley'];
    if (version !== undefined && version < 35) delete (payload['systems'] as Record<string, unknown>)['cradle'];
    // Sealed as an older schema: the hostiles' flight state (schema 36) was not written yet.
    if (version !== undefined && version < 36) withoutHostileFlight(payload);
    if (version !== undefined && version < 37) {
      delete (payload['systems'] as Record<string, unknown>)['shots'];
      delete (payload['systems'] as Record<string, unknown>)['nextShot'];
    }
    // The allied wing (schema 38) was not written yet either.
    if (version !== undefined && version < 38) delete payload['alliedWing'];
    // The endgame record (schema 39) was not written yet either.
    if (version !== undefined && version < 39) withoutEndgameRecord(payload);
    const text = JSON.stringify(payload);
    return JSON.stringify({ ...envelope, schemaVersion: version ?? envelope.schemaVersion, payload: text, checksum: checksum(text) });
  };

  it('a save written before the turn ramp migrates to spin 0 and flies on, turning from rest', () => {
    const text = readFileSync('tests/fixtures/save-v31-freeport-sigils-bought.json', 'utf8').trim();
    expect(text).not.toContain('spin');
    const d = decodeSave(text, content);
    if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
    expect(d.value.state.ship.spin).toBe(0);
    const s = must(content, must(content, d.value.state, { type: 'Undock' }), { type: 'SkipDocking' });
    // A quarter turn to starboard of wherever the undock left the nose (M7-STATION-PILOT: it swings out of the berth).
    const next = stepWorld(content, s, stick(s.ship.heading + Math.PI / 2)).state;
    const p = flightProfile(evaluateFit(content, s.hullId, Object.values(s.fit).map((i) => s.modules[i]!), Object.keys(s.fit), s.openedSpots ?? []));
    expect(next.ship.spin).toBeCloseTo(p.turnAcceleration * STEP_SECONDS, 9);
    assertInvariants(content, next);
    // An older schema (v30) loads the same way.
    const v30 = decodeSave(readFileSync('tests/fixtures/save-v30-jackal-shale-missile-raider-in-flight.json', 'utf8').trim(), content);
    expect(v30.ok && v30.value.state.ship.spin === 0).toBe(true);
  });

  it('a spin round-trips; a spin that is not a finite number is refused', () => {
    let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    s = stepWorld(content, s, stick(Math.PI / 2)).state;
    expect(s.ship.spin).toBeGreaterThan(0);
    const back = decodeSave(encodeSave(s, 1, 0, content), content);
    expect(back.ok && back.value.state.ship).toEqual(s.ship);
    for (const bad of ['fast', null, true, [1]]) expect(decodeSave(reseal(s, (p) => { (p['ship'] as Record<string, unknown>)['spin'] = bad; }), content).ok).toBe(false);
    // Required from schema 32; a v31 save without it migrates to 0 (at rest), and one with it keeps it.
    const dropSpin = (p: Record<string, unknown>): void => { delete (p['ship'] as Record<string, unknown>)['spin']; };
    expect(decodeSave(reseal(s, dropSpin), content).ok).toBe(false);
    const old = decodeSave(reseal(s, dropSpin, 31), content);
    expect(old.ok && old.value.state.ship).toEqual({ ...s.ship, spin: 0 });
    const kept = decodeSave(reseal(s, () => undefined, 31), content);
    expect(kept.ok && kept.value.state.ship).toEqual(s.ship);
  });
});

describe('content/hull-turning.json checks', () => {
  type Raw = ReturnType<typeof rawContent> & { hullTurning: { hulls: Record<string, { lengthPx: number; pivotAftPx: number }> } };
  const broken = (edit: (r: Raw) => void): string => {
    const r = JSON.parse(JSON.stringify(rawContent())) as Raw;
    edit(r);
    try {
      loadContent(r);
      return '';
    } catch (e) {
      return (e as Error).message;
    }
  };

  it('every hull needs an entry, no entry may name an unknown hull, the pivot lies within the aft half, and the file must be there', () => {
    expect(broken(() => undefined)).toBe('');
    expect(broken((r) => delete r.hullTurning.hulls['hull.union.kestrel'])).toMatch(/hull\.union\.kestrel: no entry in content\/hull-turning\.json/);
    expect(broken((r) => { r.hullTurning.hulls['hull.union.nope'] = { lengthPx: 10, pivotAftPx: 4 }; })).toMatch(/hull-turning: unknown hull\.union\.nope/);
    expect(broken((r) => { r.hullTurning.hulls['hull.union.kestrel'] = { lengthPx: 48, pivotAftPx: 30 }; })).toMatch(/past half its 48 px length/);
    expect(broken((r) => { r.hullTurning.hulls['hull.union.kestrel'] = { lengthPx: 48.5, pivotAftPx: 16 }; })).toMatch(/hull-turning/);
    expect(broken((r) => { (r as { hullTurning?: unknown }).hullTurning = undefined; })).toMatch(/hull-turning\.json is missing or malformed/);
  });
});
