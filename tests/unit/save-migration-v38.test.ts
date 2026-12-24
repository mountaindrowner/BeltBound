import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checksum, decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { GameState } from '../../src/domain/state.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, cmd, withoutNewListings } from '../integration/helpers.ts';

/**
 * Save schema 38 (M8-ENGINE): the allied wing (`alliedWing`, src/domain/expeditions.ts). The v37 to v38 migration adds
 * no wing (none existed before 38) and changes nothing else. The fixture is chapter six done, docked at Farwatch,
 * written by the schema 37 build with real commands (tools/qa/fixture-chapter-six-done-v37.ts).
 */
const content = bundledContent();
const FIXTURES = 'tests/fixtures';
const V37 = 'save-v37-chapter-six-done-at-farwatch.json';
const fixture = (name: string): string => readFileSync(`${FIXTURES}/${name}`, 'utf8').trim();
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;

function load(text: string): GameState {
  const d = decodeSave(text, content);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  return d.value.state;
}
function payloadOf(text: string): Record<string, unknown> {
  return JSON.parse((JSON.parse(text) as { payload: string }).payload) as Record<string, unknown>;
}
function edited(text: string, edit: (payload: Record<string, unknown>) => void, version?: number): string {
  const envelope = JSON.parse(text) as { payload: string; schemaVersion: number };
  const payload = JSON.parse(envelope.payload) as Record<string, unknown>;
  edit(payload);
  if (version !== undefined) payload['schemaVersion'] = version;
  const body = JSON.stringify(payload);
  return JSON.stringify({ ...envelope, schemaVersion: version ?? envelope.schemaVersion, payload: body, checksum: checksum(body) });
}

describe('save schema 38: the allied wing', () => {
  it('the schema is 39 (38, then the endgame record)', () => {
    expect(SAVE_SCHEMA_VERSION).toBe(39);
  });

  it('the v37 fixture (chapter six done at Farwatch) loads, gains `alliedWing: null`, and nothing else changes', () => {
    const text = fixture(V37);
    expect((JSON.parse(text) as { schemaVersion: number }).schemaVersion).toBe(37);
    const raw = payloadOf(text);
    expect(raw['alliedWing']).toBeUndefined();
    expect(raw['dockedAt']).toBe('station.nacre.farwatch-lab');
    const s = load(text);
    expect(s.schemaVersion).toBe(39);
    expect(s.alliedWing).toBeNull();
    // (Rocks are saved as changes since schema 24: the field's rocks are rebuilt on load, checked in rock-saves.test.ts.)
    const rebuilt = ['asteroids', 'sectorRocks', 'docking'];
    const rest = (x: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(Object.entries(x).filter(([k]) => !rebuilt.includes(k)));
    // Goods and stations this build newly lists (Red Meridian, M8-WORLD-RED) join the loaded markets: left out here.
    // Schema 39's fields (the endgame record, looks and fleet job profit) are checked in save-migration-v39.test.ts: left out here.
    const v39 = { legacy: undefined, electives: undefined, livery: undefined, pilot: { name: s.pilot.name, portrait: s.pilot.portrait }, hangar: s.hangar.map((sh) => ({ ...sh, livery: undefined, job: sh.job === null ? null : { ...sh.job, profit: undefined } })) };
    // Docked at Farwatch Lab, the save remembers the Lab's market as loaded, so its memory gains the new listing too (M8-ENDGAME C2).
    expect(s.marketMemory['station.nacre.farwatch-lab']?.stock['resource.relic-specimen']).toBe(3);
    expect(rest({ ...s, ...v39, schemaVersion: 37, alliedWing: undefined, markets: withoutNewListings(s.markets), marketMemory: withoutNewListings(s.marketMemory) })).toEqual(rest({ ...raw, alliedWing: undefined, markets: withoutNewListings(raw['markets']), marketMemory: withoutNewListings(raw['marketMemory']) }));
    expect(load(encodeSave(s, 1, 0, content)).sectorRocks).toEqual(s.sectorRocks);
    expect(s.missions.completed).toEqual(expect.arrayContaining(['mission.ch6.farwatch-distress', 'mission.ch6.glassmother', 'mission.ch6.silent-vault']));
    assertInvariants(content, s);
  });

  it('the migrated save plays: undocks, flies a few seconds, and stays a valid save', () => {
    let s = load(fixture(V37));
    const undock = applyCommand(content, s, cmd({ type: 'Undock' }));
    if (!undock.ok) throw new Error(undock.detail);
    s = undock.value.state;
    const skip = applyCommand(content, s, cmd({ type: 'SkipDocking' }));
    if (skip.ok) s = skip.value.state;
    const tick = s.tick;
    for (let i = 0; i < 150; i++) s = stepWorld(content, s, i < 100 ? { thrust: { x: 0, y: -1 }, brake: false } : HOLD).state;
    expect(s.tick).toBe(tick + 150);
    expect(s.alliedWing).toBeNull();
    assertInvariants(content, s);
    expect(load(encodeSave(s, 2, 0, content))).toEqual(s);
  });

  it('round-trips a v38 save exactly, with and without a wing; a v38 save without `alliedWing` is refused', () => {
    const s = load(fixture(V37));
    expect(load(encodeSave(s, 1, 0, content))).toEqual(s);
    const v38 = encodeSave(s, 1, 0, content);
    expect(payloadOf(v38)['alliedWing']).toBeNull();
    expect(decodeSave(edited(v38, (p) => { delete p['alliedWing']; }), content)).toMatchObject({ ok: false, code: 'corrupt' });
    // A v37 save that already holds one (no v37 build wrote it) is refused: the field is not in schema 37.
    expect(decodeSave(edited(v38, () => {}, 37), content)).toMatchObject({ ok: false, code: 'corrupt' });
    // Malformed wings are refused by shape.
    const bad = (alliedWing: unknown): boolean => !decodeSave(edited(v38, (p) => { p['alliedWing'] = alliedWing; }), content).ok;
    expect(bad({ wing: 'wing.x', ships: [], lost: 0, joinedTick: 0 })).toBe(true);
    expect(bad({ wing: 'wing.x', ships: [{ id: 'wing.x.ship-1', x: 0, y: 0, heading: 0, hull: 1, shield: 0, lastHitTick: 0 }], lost: 4, joinedTick: 0 })).toBe(true);
    expect(bad({ wing: 'wing.x', ships: [{ id: 'wing.x.ship-1', x: 0, y: 0, heading: 0, hull: 1, shield: 0, lastHitTick: 0 }], lost: 0, joinedTick: -1 })).toBe(true);
    expect(bad('wing.x')).toBe(true);
    // Well-formed but naming a wing this build does not have: refused by the content check.
    expect(decodeSave(edited(v38, (p) => { p['alliedWing'] = { wing: 'wing.x', ships: [{ id: 'wing.x.ship-1', x: 0, y: 0, heading: 0, hull: 1, shield: 0, lastHitTick: 0 }], lost: 0, joinedTick: 0 }; }), content)).toMatchObject({ ok: false, detail: 'unknown wing wing.x' });
  });

  it('every older fixture still loads into schema 39 with no wing', () => {
    const names = readdirSync(FIXTURES).filter((n) => /^save-v\d+.*\.json$/.test(n));
    expect(names).toContain(V37);
    for (const name of names) {
      const d = decodeSave(fixture(name), content);
      if (!d.ok) continue; // fixtures written to be refused are checked in their own tests
      expect(d.value.state.schemaVersion, name).toBe(39);
      expect(d.value.state.alliedWing, name).toBeNull();
    }
  });
});
