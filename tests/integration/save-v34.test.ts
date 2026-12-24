import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checksum, decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { keptSpots } from '../../src/domain/extra-spots.ts';
import { gunFireMode, mainGunFitted } from '../../src/domain/fire-modes.ts';
import { MAX_CREDITS, type GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants } from './helpers.ts';

/**
 * Save schema 34 (M7-MAIN-GUNS): every hull comes with its main mounts, and the eight extra spots that became main
 * mounts are built in under the same slot id. The v33 to v34 migration takes them off each ship's opened spots and
 * refunds their fees in full; fits, fire modes and racks keep their slot ids, so no gun moves.
 */
const content = bundledContent();
const FIXTURES = 'tests/fixtures';
const fixture = (name: string): string => readFileSync(`${FIXTURES}/${name}`, 'utf8').trim();
/** Written by tools/qa/fixture-spots-v33.ts on the schema 33 build: the Kestrel's turret spot and a Lantern's opened. */
const V33_SPOTS = 'save-v33-kestrel-turret-spot-opened-lantern-parked.json';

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

describe('save schema 34: main mounts', () => {
  it('the schema is 39 (34, the cradle, hostile flight, shots in flight, the allied wing, then the endgame record)', () => {
    expect(SAVE_SCHEMA_VERSION).toBe(39);
  });

  it('a v33 save with promoted spots opened loads: those spots refunded in full, the rest kept, no gun moved', () => {
    const text = fixture(V33_SPOTS);
    const before = payloadOf(text) as unknown as GameState;
    expect((JSON.parse(text) as { schemaVersion: number }).schemaVersion).toBe(33);
    expect(before.openedSpots).toEqual(['extra-1', 'extra-2']);
    expect(before.hangar[0]!.openedSpots).toEqual(['extra-1']);
    const s = load(text);
    expect(s.schemaVersion).toBe(39);
    // The Kestrel's port spot is still an extra spot; its turret spot extra-2 is now its main mount.
    expect(content.hulls.get('hull.union.kestrel')!.slots.find((x) => x.id === 'extra-2')?.mount).toBe('main');
    expect(s.openedSpots).toEqual(['extra-1']);
    expect(s.spotFees).toEqual({ 'extra-1': 1200 });
    // The Lantern's turret spot is its main mount too.
    expect(s.hangar[0]!.openedSpots).toEqual([]);
    expect(s.hangar[0]!.spotFees).toEqual({});
    // Refunded: the Kestrel's 1800 and the Lantern's 2400.
    expect(s.credits).toBe(before.credits + 1800 + 2400);
    // No gun moved, and the pilot's fire mode choices are kept as written.
    expect(s.fit).toEqual(before.fit);
    expect(s.hangar[0]!.fit).toEqual(before.hangar[0]!.fit);
    expect(s.fireModes).toEqual({ 'weapon-1': 'manual', 'extra-2': 'auto' });
    const main = shipStats(content, s).weapons.find((w) => w.slot === 'extra-2')!;
    expect(main.mount).toBe('main');
    expect(gunFireMode(s.fireModes, main, mainGunFitted(shipStats(content, s).weapons))).toBe('auto');
    assertInvariants(content, s);
    // Written again it is a current save, and reads back the same.
    const again = encodeSave(s, 1, 0, content);
    expect((JSON.parse(again) as { schemaVersion: number }).schemaVersion).toBe(39);
    expect(load(again)).toEqual(s);
    let t = s;
    for (let i = 0; i < 15; i++) t = stepWorld(content, t, { thrust: { x: 0, y: 0 }, brake: true }).state;
    assertInvariants(content, t);
  });

  it('the refund never takes credits past the limit', () => {
    const text = edited(fixture(V33_SPOTS), (p) => { p['credits'] = MAX_CREDITS - 100; });
    expect(load(text).credits).toBe(MAX_CREDITS);
  });

  it('a v34 save that still lists a promoted spot as opened is refused', () => {
    const s = load(fixture(V33_SPOTS));
    const text = edited(encodeSave(s, 1, 0, content), (p) => {
      p['openedSpots'] = ['extra-1', 'extra-2'];
      p['spotFees'] = { 'extra-1': 1200, 'extra-2': 1800 };
    });
    expect(decodeSave(text, content)).toMatchObject({ ok: false, code: 'invalid' });
  });

  it('keptSpots: still-extra spots kept in order with their fees, the rest refunded; an unknown hull is left alone', () => {
    const hull = { extraMounts: [{ id: 'extra-1' }, { id: 'extra-3' }] } as unknown as Parameters<typeof keptSpots>[0];
    expect(keptSpots(hull, ['extra-1', 'extra-2', 'extra-3'], { 'extra-1': 10, 'extra-2': 20, 'extra-3': 30 })).toEqual({ openedSpots: ['extra-1', 'extra-3'], spotFees: { 'extra-1': 10, 'extra-3': 30 }, refund: 20 });
    expect(keptSpots(hull, [], {})).toEqual({ openedSpots: [], spotFees: {}, refund: 0 });
    expect(keptSpots(undefined, ['extra-2'], { 'extra-2': 5 })).toEqual({ openedSpots: ['extra-2'], spotFees: { 'extra-2': 5 }, refund: 0 });
    // A spot taken off with no fee on record (a v28 save) is refunded at the list fee for its place.
    expect(keptSpots(hull, ['extra-1', 'extra-2'], { 'extra-1': 10 }, (n) => 100 * (n + 1))).toEqual({ openedSpots: ['extra-1'], spotFees: { 'extra-1': 10 }, refund: 200 });
  });

  it('every fixture (v1 to v33) loads to the current schema, writes it, and plays on', () => {
    const files = readdirSync(FIXTURES).filter((f) => /^save-v\d+-.*\.json$/.test(f));
    const versions = new Set(files.map((f) => Number(/^save-v(\d+)-/.exec(f)![1])));
    for (let v = 1; v <= 33; v++) expect(versions.has(v), `a fixture for v${v}`).toBe(true);
    for (const file of files) {
      const s = load(fixture(file));
      expect(s.schemaVersion, file).toBe(39);
      assertInvariants(content, s);
      expect(load(encodeSave(s, 1, 0, content)), file).toEqual(s);
    }
  });

  it('migrating is deterministic', () => {
    const text = fixture(V33_SPOTS);
    expect(load(text)).toEqual(load(text));
  });
});
