import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checksum, decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { NO_VOLLEY, type GameState } from '../../src/domain/state.ts';
import { CHARGE } from '../../src/domain/volley.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants } from './helpers.ts';

/**
 * Save schema 33 (M7-COMBAT-STYLES): `systems.volley` (src/domain/volley.ts), the charge held and the volley let go
 * under Charge and release. Required in a v33 save; the v32 to v33 migration is the only place it is filled in
 * (nothing charging, every side ready, nothing let go), following the v32 pattern (DECISIONS 2026-12-09).
 */
const content = bundledContent();
const FIXTURES = 'tests/fixtures';
const fixture = (name: string): string => readFileSync(`${FIXTURES}/${name}`, 'utf8').trim();
/** Written by tools/qa/fixture-volley.ts at schema 33: a starboard volley refilling, a port light shot let go. */
const V33_VOLLEY = 'save-v33-wasp-volley-let-go-right-side-refilling.json';
const V32_EVERY_FIELD = 'save-v32-wasp-missiles-out-turning-under-lock.json';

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
const systems = (p: Record<string, unknown>): Record<string, unknown> => p['systems'] as Record<string, unknown>;
const withVolley = (v: unknown) => (p: Record<string, unknown>): void => { systems(p)['volley'] = v; };

describe('save schema 33: the volley', () => {
  it('the schema is 33; the fixture is a v33 save with the volley off its defaults, kept as written', () => {
    expect(SAVE_SCHEMA_VERSION).toBe(33);
    expect((JSON.parse(fixture(V33_VOLLEY)) as { schemaVersion: number }).schemaVersion).toBe(33);
    const s = load(fixture(V33_VOLLEY));
    expect(s.schemaVersion).toBe(33);
    expect(s.systems.volley.ready.right).toBeGreaterThan(s.tick);
    expect(s.systems.volley.pending).toMatchObject({ sides: ['left'], kind: 'light', worthTicks: CHARGE.lightWorth });
    assertInvariants(content, s);
    // It plays on: the let-go shot fires on the next tick and the port side refills.
    const out = stepWorld(content, s, { thrust: { x: 0, y: 0 }, brake: true });
    expect(out.events.some((e) => e.type === 'VolleyFired' && e.kind === 'light')).toBe(true);
    expect(out.state.systems.volley.pending).toBeNull();
    expect(out.state.systems.volley.ready.left).toBe(out.state.tick + CHARGE.refillTicks);
  });

  it('a v32 save migrates to v33 with nothing charging, every side ready and nothing let go; nothing else changes', () => {
    const v32 = fixture(V32_EVERY_FIELD);
    const s = load(v32);
    expect(s.schemaVersion).toBe(33);
    expect(s.systems.volley).toEqual(NO_VOLLEY);
    expect(v32).not.toMatch(/volley/);
    // Written again it is a v33 save with the volley, and reads back the same.
    const text = encodeSave(s, 1, 0, content);
    expect((JSON.parse(text) as { schemaVersion: number }).schemaVersion).toBe(33);
    expect(systems(JSON.parse((JSON.parse(text) as { payload: string }).payload) as Record<string, unknown>)['volley']).toEqual(NO_VOLLEY);
    expect(load(text)).toEqual(s);
  });

  it('a charge in progress round-trips', () => {
    const s0 = load(fixture(V33_VOLLEY));
    const s: GameState = { ...s0, systems: { ...s0.systems, volley: { chargeTick: s0.tick - 10, charging: ['left', 'centre'], ready: { right: s0.tick + 2 }, pending: null } } };
    expect(load(encodeSave(s, 1, 0, content))).toEqual(s);
  });

  it('a v33 save without the volley, or with a broken one, is refused', () => {
    const text = fixture(V33_VOLLEY);
    expect(decodeSave(edited(text, (p) => { delete systems(p)['volley']; }), content)).toMatchObject({ ok: false, code: 'corrupt' });
    const s = load(text);
    const bad: [string, unknown][] = [
      ['no fields', {}],
      ['a charge with no sides', { ...NO_VOLLEY, chargeTick: s.tick - 3 }],
      ['sides with no charge', { ...NO_VOLLEY, charging: ['left'] }],
      ['an unknown side', { ...NO_VOLLEY, chargeTick: 1, charging: ['aft'] }],
      ['a side twice', { ...NO_VOLLEY, chargeTick: 1, charging: ['left', 'left'] }],
      ['sides out of order', { ...NO_VOLLEY, chargeTick: 1, charging: ['right', 'left'] }],
      ['a fractional tick', { ...NO_VOLLEY, chargeTick: 1.5, charging: ['left'] }],
      ['an unknown ready side', { ...NO_VOLLEY, ready: { aft: 3 } }],
      ['a NaN ready tick', { ...NO_VOLLEY, ready: { left: 'NaN' } }],
      ['a pending volley with no sides', { ...NO_VOLLEY, pending: { sides: [], x: 0, y: 0, kind: 'full', worthTicks: 30, strengthPermille: 1000 } }],
      ['a pending volley off the map', { ...NO_VOLLEY, pending: { sides: ['left'], x: 1e12, y: 0, kind: 'full', worthTicks: 30, strengthPermille: 1000 } }],
      ['a pending volley of an unknown kind', { ...NO_VOLLEY, pending: { sides: ['left'], x: 0, y: 0, kind: 'mega', worthTicks: 30, strengthPermille: 1000 } }],
      ['a pending volley worth too much', { ...NO_VOLLEY, pending: { sides: ['left'], x: 0, y: 0, kind: 'full', worthTicks: 10_000, strengthPermille: 1000 } }],
      ['a pending volley too strong', { ...NO_VOLLEY, pending: { sides: ['left'], x: 0, y: 0, kind: 'full', worthTicks: 30, strengthPermille: 1001 } }],
      ['an extra field', { ...NO_VOLLEY, extra: 1 }],
    ];
    for (const [name, v] of bad) expect(decodeSave(edited(text, withVolley(v)), content), name).toMatchObject({ ok: false });
    // A charge begun after the save's own tick is refused as a broken state.
    expect(decodeSave(edited(text, withVolley({ ...NO_VOLLEY, chargeTick: s.tick + 1, charging: ['left'] })), content)).toMatchObject({ ok: false });
  });

  it('every older fixture (v1 to v32) loads to v33 with the volley at rest, writes it, and plays on', () => {
    const files = readdirSync(FIXTURES).filter((f) => /^save-v\d+-.*\.json$/.test(f));
    const versions = new Set(files.map((f) => Number(/^save-v(\d+)-/.exec(f)![1])));
    for (let v = 1; v <= 33; v++) expect(versions.has(v), `a fixture for v${v}`).toBe(true);
    for (const file of files) {
      const s = load(fixture(file));
      expect(s.schemaVersion, file).toBe(33);
      if (!file.startsWith('save-v33-')) expect(s.systems.volley, file).toEqual(NO_VOLLEY);
      assertInvariants(content, s);
      const text = encodeSave(s, 1, 0, content);
      expect(load(text), file).toEqual(s);
      let t = s;
      for (let i = 0; i < 15; i++) t = stepWorld(content, t, { thrust: { x: 0, y: 0 }, brake: true }).state;
      assertInvariants(content, t);
    }
  });

  it('migrating is deterministic: the same v32 text loads to the same state every time', () => {
    const text = fixture(V32_EVERY_FIELD);
    expect(load(text)).toEqual(load(text));
  });
});
