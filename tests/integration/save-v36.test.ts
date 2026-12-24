import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checksum, decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { HOSTILE_AT_REST, type EnemyState, type GameState } from '../../src/domain/state.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants } from './helpers.ts';

/**
 * Save schema 36 (M7-AI-FLIGHT): hostile ships fly like a player's ship, so each hostile keeps its velocity, turn rate,
 * applied thrust and side thrusters (`EnemyState.vx`, `vy`, `spin`, `throttle`, `strafe`). Autosave lands mid-fight, so
 * they are saved. The v35 to v36 migration starts every hostile at rest (no velocity, no spin, thrusters ready); its
 * place, heading and everything else are kept as written.
 */
const content = bundledContent();
const FIXTURES = 'tests/fixtures';
const fixture = (name: string): string => readFileSync(`${FIXTURES}/${name}`, 'utf8').trim();
/** Written on the schema 35 build (463f782): a Jackal in the Shale Belt, a skirmisher on it with a runner and a Sifter in its wing. */
const V35_FIGHT = 'save-v35-jackal-shale-skirmisher-runner-sifter-mid-fight.json';

function load(text: string): GameState {
  const d = decodeSave(text, content);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  return d.value.state;
}
function payloadOf(text: string): Record<string, unknown> {
  return JSON.parse((JSON.parse(text) as { payload: string }).payload) as Record<string, unknown>;
}
function edited(text: string, edit: (payload: Record<string, unknown>) => void): string {
  const envelope = JSON.parse(text) as { payload: string };
  const payload = JSON.parse(envelope.payload) as Record<string, unknown>;
  edit(payload);
  const body = JSON.stringify(payload);
  return JSON.stringify({ ...envelope, payload: body, checksum: checksum(body) });
}
const hostiles = (s: GameState): EnemyState[] => [...(s.encounter.enemy === null ? [] : [s.encounter.enemy]), ...s.encounter.wing];
const leadOf = (p: Record<string, unknown>): Record<string, unknown> => (p['encounter'] as { enemy: Record<string, unknown> }).enemy;

describe('save schema 36: hostile flight', () => {
  it('the schema is 39 (36, shots in flight, the allied wing, then the endgame record)', () => {
    expect(SAVE_SCHEMA_VERSION).toBe(39);
    expect(load(encodeSave(load(fixture(V35_FIGHT)), 1, 0, content)).schemaVersion).toBe(39);
  });

  it('a v35 save mid-fight loads with every hostile at rest where it was, and nothing else changed', () => {
    const text = fixture(V35_FIGHT);
    expect((JSON.parse(text) as { schemaVersion: number }).schemaVersion).toBe(35);
    const raw = payloadOf(text) as unknown as GameState;
    expect(raw.encounter.enemy).not.toBeNull();
    expect(raw.encounter.wing.map((e) => e.def)).toEqual(['enemy.red-wake.runner', 'enemy.red-wake.missile-raider']);
    const s = load(text);
    expect(s.schemaVersion).toBe(39);
    expect(s.encounter.enemy).toEqual({ ...raw.encounter.enemy, ...HOSTILE_AT_REST });
    expect(s.encounter.wing).toEqual(raw.encounter.wing.map((e) => ({ ...e, ...HOSTILE_AT_REST })));
    for (const k of ['tick', 'ship', 'combat', 'hullId', 'fit', 'rng', 'credits', 'sectorId'] as const) expect(s[k], k).toEqual(raw[k]);
    // Schema 37 (M7-COMBAT-PROJECTILES) adds nothing in the air.
    expect(s.systems).toEqual({ ...raw.systems, shots: [], nextShot: 1 });
    assertInvariants(content, s);
  });

  it('it plays on: the hostiles fly off from rest, and a save mid-flight reads back exactly and plays on the same', () => {
    let s = load(fixture(V35_FIGHT));
    for (let i = 0; i < 45; i++) s = stepWorld(content, s, { thrust: { x: 0, y: 0 }, brake: true }).state;
    assertInvariants(content, s);
    const moving = hostiles(s).filter((e) => Math.hypot(e.vx, e.vy) > 1);
    expect(moving.length).toBeGreaterThan(0);
    const back = load(encodeSave(s, 1, 0, content));
    expect(back).toEqual(s);
    let a = s;
    let b = back;
    for (let i = 0; i < 60; i++) {
      a = stepWorld(content, a, { thrust: { x: 1, y: 0 }, brake: false }).state;
      b = stepWorld(content, b, { thrust: { x: 1, y: 0 }, brake: false }).state;
    }
    expect(b).toEqual(a);
  });

  it('from schema 36 the flight state is required, and bad values are refused', () => {
    const current = encodeSave(load(fixture(V35_FIGHT)), 1, 0, content);
    for (const key of ['vx', 'vy', 'spin', 'throttle', 'strafe']) {
      expect(decodeSave(edited(current, (p) => { Reflect.deleteProperty(leadOf(p), key); }), content).ok, key).toBe(false);
    }
    const bad: [string, unknown][] = [['vx', Number.NaN], ['vy', 1e6], ['spin', 99], ['throttle', 1.5], ['throttle', -0.1], ['strafe', { readyTick: -1, side: null }], ['strafe', { readyTick: 0, side: 'up' }], ['strafe', { readyTick: 0 }]];
    for (const [key, value] of bad) expect(decodeSave(edited(current, (p) => { leadOf(p)[key] = value; }), content).ok, `${key} ${JSON.stringify(value)}`).toBe(false);
    // Recharging longer than any thrusters could: inconsistent.
    expect(decodeSave(edited(current, (p) => { leadOf(p)['strafe'] = { readyTick: (p['tick'] as number) + 21 * 30, side: 'left' }; }), content)).toMatchObject({ ok: false, code: 'invalid' });
    // In range, it loads.
    expect(decodeSave(edited(current, (p) => { leadOf(p)['strafe'] = { readyTick: (p['tick'] as number) + 60, side: 'left' }; leadOf(p)['vx'] = 40; }), content).ok).toBe(true);
  });

  it('every older fixture (v1 to v35) loads with its hostiles at rest, writes the current schema, and reads back the same', () => {
    // (v36 fixtures were written with the hostiles' flight state: tests/integration/projectiles.test.ts loads them.)
    const files = readdirSync(FIXTURES).filter((f) => /^save-v\d+-.*\.json$/.test(f) && Number(/^save-v(\d+)-/.exec(f)![1]) <= 35);
    const versions = new Set(files.map((f) => Number(/^save-v(\d+)-/.exec(f)![1])));
    for (let v = 1; v <= 35; v++) expect(versions.has(v), `a fixture for v${v}`).toBe(true);
    for (const file of files) {
      const s = load(fixture(file));
      expect(s.schemaVersion, file).toBe(39);
      for (const e of hostiles(s)) expect({ vx: e.vx, vy: e.vy, spin: e.spin, throttle: e.throttle, strafe: e.strafe }, `${file} ${e.id}`).toEqual(HOSTILE_AT_REST);
      assertInvariants(content, s);
      expect(load(encodeSave(s, 1, 0, content)), file).toEqual(s);
    }
  });
});
