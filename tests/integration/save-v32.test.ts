import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checksum, decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { RESTOCKED } from '../../src/domain/missile-racks.ts';
import { NO_PILOT_FIRE, type GameState } from '../../src/domain/state.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants } from './helpers.ts';

/**
 * Save schema 32 (M7-SAVE-V32): the five fields added inside schema 31 without a bump are required, and the v31 to v32
 * migration is the only place a missing one is filled in: a hostile's `lockTick` (0), the flown ship's `spin` (0),
 * `fireModes` on the flown ship and on each parked ship ({}), `systems.racks` (every rack full and loaded) and
 * `systems.pilotFire` (the turrets waiting). No rule changed: the same game written by the build before the bump and
 * by this one loads to the same state.
 */
const content = bundledContent();
const FIXTURES = 'tests/fixtures';
const fixture = (name: string): string => readFileSync(`${FIXTURES}/${name}`, 'utf8').trim();
/** The same game (tools/qa/fixture-every-field.ts) written at schema 31 by ef3725f and at schema 32 by this build. */
const V31_EVERY_FIELD = 'save-v31-wasp-missiles-out-turning-under-lock.json';
const V32_EVERY_FIELD = 'save-v32-wasp-missiles-out-turning-under-lock.json';
/** A schema 31 save written before any of the five fields existed (M7-SANCTUM-01, afbdf3c). */
const V31_BEFORE_FIELDS = 'save-v31-freeport-sigils-bought.json';

function load(text: string): GameState {
  const d = decodeSave(text, content);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  return d.value.state;
}

/** The save text with its payload edited and sealed again (the envelope keeps its schema). */
function edited(text: string, edit: (payload: Record<string, unknown>) => void): string {
  const envelope = JSON.parse(text) as { payload: string };
  const payload = JSON.parse(envelope.payload) as Record<string, unknown>;
  edit(payload);
  const body = JSON.stringify(payload);
  return JSON.stringify({ ...envelope, payload: body, checksum: checksum(body) });
}

const rec = (x: unknown): Record<string, unknown> => x as Record<string, unknown>;
const FIELDS: Record<string, (p: Record<string, unknown>) => void> = {
  lockTick: (p) => {
    const enc = rec(p['encounter']);
    delete rec(enc['enemy'])['lockTick'];
    for (const e of enc['wing'] as unknown[]) delete rec(e)['lockTick'];
  },
  spin: (p) => { delete rec(p['ship'])['spin']; },
  fireModes: (p) => {
    delete p['fireModes'];
    for (const sh of p['hangar'] as unknown[]) delete rec(sh)['fireModes'];
  },
  racks: (p) => { delete rec(p['systems'])['racks']; },
  pilotFire: (p) => { delete rec(p['systems'])['pilotFire']; },
};
const withoutAll = (p: Record<string, unknown>): void => Object.values(FIELDS).forEach((drop) => drop(p));

/** Every one of the five fields present with a value of its type (what the v32 save schema requires). */
function expectEveryField(s: GameState): void {
  expect(Number.isFinite(s.ship.spin)).toBe(true);
  expect(typeof s.fireModes).toBe('object');
  for (const sh of s.hangar) expect(typeof sh.fireModes).toBe('object');
  expect(typeof s.systems.racks).toBe('object');
  expect(s.systems.pilotFire).toMatchObject({ tick: expect.any(Number) });
  for (const e of [s.encounter.enemy, ...s.encounter.wing]) if (e !== null) expect(Number.isSafeInteger(e.lockTick)).toBe(true);
}

describe('save schema 32: the fields added inside 31 are required', () => {
  it('the schema is past 32 (33) and both every-field fixtures are the same game', () => {
    expect(SAVE_SCHEMA_VERSION).toBe(33);
    expect((JSON.parse(fixture(V31_EVERY_FIELD)) as { schemaVersion: number }).schemaVersion).toBe(31);
    expect((JSON.parse(fixture(V32_EVERY_FIELD)) as { schemaVersion: number }).schemaVersion).toBe(32);
  });

  it('a v31 save with every field migrates to v32 keeping each value as written', () => {
    const s = load(fixture(V31_EVERY_FIELD));
    expect(s.schemaVersion).toBe(33);
    expect(s.ship.spin).toBe(4.2);
    expect(s.fireModes).toEqual({ 'weapon-3': 'auto' });
    expect(s.hangar.map((sh) => sh.fireModes)).toEqual([{ 'weapon-1': 'auto' }]);
    expect(s.systems.racks).toEqual({ 'weapon-5': { spent: 1, readyTick: 3045, rearmTick: 3060 } });
    expect(s.systems.pilotFire).toEqual({ enemy: 'enemy.instance.1', tick: 3000 });
    expect(s.encounter.enemy!.lockTick).toBe(2988);
    expect(s.encounter.wing.map((e) => e.lockTick)).toEqual([2990]);
    // The v32 build wrote the same game: the migrated v31 save is the v32 save, field for field.
    expect(s).toEqual(load(fixture(V32_EVERY_FIELD)));
    assertInvariants(content, s);
  });

  it('a v31 save without the fields migrates to v32 with each default, and nothing else changes', () => {
    const want = load(fixture(V32_EVERY_FIELD));
    const s = load(edited(fixture(V31_EVERY_FIELD), withoutAll));
    expect(s.schemaVersion).toBe(33);
    expect(s.ship.spin).toBe(0);
    expect(s.fireModes).toEqual({});
    expect(s.hangar.map((sh) => sh.fireModes)).toEqual([{}]);
    expect(s.systems.racks).toBe(RESTOCKED);
    expect(s.systems.pilotFire).toEqual(NO_PILOT_FIRE);
    expect([s.encounter.enemy!.lockTick, ...s.encounter.wing.map((e) => e.lockTick)]).toEqual([0, 0]);
    expect({
      ...s,
      ship: { ...s.ship, spin: want.ship.spin },
      fireModes: want.fireModes,
      hangar: s.hangar.map((sh, i) => ({ ...sh, fireModes: want.hangar[i]!.fireModes })),
      systems: { ...s.systems, racks: want.systems.racks, pilotFire: want.systems.pilotFire },
      encounter: { ...s.encounter, enemy: { ...s.encounter.enemy!, lockTick: want.encounter.enemy!.lockTick }, wing: s.encounter.wing.map((e, i) => ({ ...e, lockTick: want.encounter.wing[i]!.lockTick })) },
    }).toEqual(want);
    assertInvariants(content, s);
    // Each field alone: the others keep their values.
    for (const [name, drop] of Object.entries(FIELDS)) {
      const one = load(edited(fixture(V31_EVERY_FIELD), drop));
      expectEveryField(one);
      expect(one.tick, name).toBe(want.tick);
    }
    // The save written before any of them (docked at the Freeport, no hostile) migrates the same way and plays on.
    const old = load(fixture(V31_BEFORE_FIELDS));
    expect(fixture(V31_BEFORE_FIELDS)).not.toMatch(/lockTick|fireModes|"spin|racks|pilotFire/);
    expect(old.schemaVersion).toBe(33);
    expect(old.ship.spin).toBe(0);
    expect(old.fireModes).toEqual({});
    expect(old.systems.racks).toBe(RESTOCKED);
    expect(old.systems.pilotFire).toEqual(NO_PILOT_FIRE);
    assertInvariants(content, old);
  });

  it('a v32 save missing any of the five fields is refused', () => {
    expect(decodeSave(fixture(V32_EVERY_FIELD), content).ok).toBe(true);
    for (const [name, drop] of Object.entries(FIELDS)) expect(decodeSave(edited(fixture(V32_EVERY_FIELD), drop), content), name).toMatchObject({ ok: false, code: 'corrupt' });
  });

  it('every older fixture (v1 to v31) loads to v32 with all five fields, writes them, and plays on', () => {
    const files = readdirSync(FIXTURES).filter((f) => /^save-v\d+-.*\.json$/.test(f));
    const versions = new Set(files.map((f) => Number(/^save-v(\d+)-/.exec(f)![1])));
    for (let v = 1; v <= 32; v++) expect(versions.has(v), `a fixture for v${v}`).toBe(true);
    for (const file of files) {
      const s = load(fixture(file));
      expect(s.schemaVersion, file).toBe(33);
      expectEveryField(s);
      assertInvariants(content, s);
      // Written again it is a v32 save with every field, and reads back the same.
      const text = encodeSave(s, 1, 0, content);
      const payload = JSON.parse((JSON.parse(text) as { payload: string }).payload) as Record<string, unknown>;
      expect(payload['schemaVersion'], file).toBe(33);
      expect(rec(payload['ship'])['spin'], file).toBe(s.ship.spin);
      expect(payload['fireModes'], file).toEqual(s.fireModes);
      expect(rec(payload['systems'])['racks'], file).toEqual(s.systems.racks);
      expect(rec(payload['systems'])['pilotFire'], file).toEqual(s.systems.pilotFire);
      expect(load(text), file).toEqual(s);
      // It plays on: a second of flight keeps every invariant.
      let t = s;
      for (let i = 0; i < 30; i++) t = stepWorld(content, t, { thrust: { x: 0, y: 0 }, brake: true }).state;
      assertInvariants(content, t);
    }
  });

  it('migrating is deterministic: the same v31 text loads to the same state every time', () => {
    const text = edited(fixture(V31_EVERY_FIELD), withoutAll);
    expect(load(text)).toEqual(load(text));
  });
});
