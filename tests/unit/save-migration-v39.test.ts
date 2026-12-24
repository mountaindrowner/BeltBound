import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checksum, decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { STANDARD_LIVERY, type GameState } from '../../src/domain/state.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, withoutNewListings } from '../integration/helpers.ts';

/**
 * Save schema 39 (M8-ENDGAME E1a, docs/design/endgame-side-quests-2026-12.md §8.3): the legacy record, electives, the
 * pilot's title and decal, liveries, fleet job profit and module yard jobs. The fixture is the whole story's licence
 * ending, docked at Dock Nine with the charter set, written by the schema 38 build with real commands
 * (tools/qa/fixture-finale-done-v38.ts).
 */
const content = bundledContent();
const V38 = 'tests/fixtures/save-v38-finale-done-at-dock-nine.json';
const fixture = (): string => readFileSync(V38, 'utf8').trim();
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

describe('save schema 39: the endgame record', () => {
  it('the schema is 39', () => {
    expect(SAVE_SCHEMA_VERSION).toBe(39);
  });

  it('the v38 fixture (licence ending at Dock Nine) loads with every new field filled, and nothing else changes', () => {
    const text = fixture();
    expect((JSON.parse(text) as { schemaVersion: number }).schemaVersion).toBe(38);
    const raw = payloadOf(text) as Record<string, unknown> & { tick: number; hangar: { hullId: string }[] };
    expect(raw['legacy']).toBeUndefined();
    const s = load(text);
    expect(s.schemaVersion).toBe(39);
    expect(s.flags['charter.endgame']).toBe(true);
    expect(s.legacy).toEqual({
      turnover: 0,
      throughput: { minuteStartTick: raw.tick, units: 0, streak: 0 },
      hulls: { 'hull.helix.bastion': 'before-v39', 'hull.tessel.mothership': 'before-v39', 'hull.ragline.jackal': 'before-v39' },
    });
    expect(s.electives).toEqual({ active: null, record: {} });
    expect(s.pilot).toEqual({ name: 'Kit Marrow', portrait: 'portrait.pilot.01', title: null, decal: null });
    expect(s.livery).toBe(STANDARD_LIVERY);
    expect(s.hangar.map((sh) => sh.livery)).toEqual([STANDARD_LIVERY, STANDARD_LIVERY]);
    const working = s.hangar.find((sh) => sh.job !== null)!;
    expect(working.job!.profit).toBe(0);
    // Everything else is as saved (rocks are rebuilt on load; newly listed goods join the markets, and, docked at the
    // station that newly lists them, what is remembered of its prices).
    const rebuilt = ['asteroids', 'sectorRocks', 'docking'];
    const rest = (x: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(Object.entries(x).filter(([k]) => !rebuilt.includes(k)));
    const v38Shape = { ...s, schemaVersion: 38, legacy: undefined, electives: undefined, livery: undefined, pilot: { name: s.pilot.name, portrait: s.pilot.portrait }, hangar: s.hangar.map((sh) => ({ ...sh, livery: undefined, job: sh.job === null ? null : { ...sh.job, profit: undefined } })), markets: withoutNewListings(s.markets), marketMemory: withoutNewListings(s.marketMemory) };
    expect(rest(v38Shape)).toEqual(rest({ ...raw, markets: withoutNewListings(raw['markets']), marketMemory: withoutNewListings(raw['marketMemory']) }));
    assertInvariants(content, s);
  });

  it('the migrated save plays a second of ticks, keeps a valid record, and round-trips as v39 exactly', () => {
    let s = load(fixture());
    const tick = s.tick;
    for (let i = 0; i < 30; i++) s = stepWorld(content, s, HOLD).state;
    expect(s.tick).toBe(tick + 30);
    // Not a minute yet: the throughput minute is still open; the record's hulls are what the save held.
    expect(s.legacy.throughput.minuteStartTick).toBe(tick);
    expect(Object.keys(s.legacy.hulls).sort()).toEqual(['hull.helix.bastion', 'hull.ragline.jackal', 'hull.tessel.mothership']);
    assertInvariants(content, s);
    const again = encodeSave(s, 2, 0, content);
    expect((JSON.parse(again) as { schemaVersion: number }).schemaVersion).toBe(39);
    expect(load(again)).toEqual(s);
  });

  it('the late side jobs\' Leads appear on the migrated save\'s first tick: Homecoming at Dock Nine and the other three (E1a deferral, M8-ENDGAME B1)', () => {
    let s = load(fixture());
    for (const m of ['mission.ch7.broken-oath', 'mission.ch7.fleet-of-one', 'mission.ch8.ghost-in-the-gate', 'mission.ch8.homecoming']) expect(s.missions.active[m], m).toBeUndefined();
    s = stepWorld(content, s, HOLD).state;
    for (const m of ['mission.ch7.broken-oath', 'mission.ch7.fleet-of-one', 'mission.ch8.ghost-in-the-gate', 'mission.ch8.homecoming']) {
      const def = content.missions.get(m)!;
      expect(def.stages[s.missions.active[m]!.stage]!.lead, m).toBe(true);
    }
    expect(s.flags['side.homecoming.lead']).toBe(true);
    // Mara stands at Dock Nine with the offer, where the save is docked; nobody has pinned it.
    expect(s.missions.pinned).not.toBe('mission.ch8.homecoming');
    assertInvariants(content, s);
    expect(load(encodeSave(s, 2, 0, content))).toEqual(s);
  });

  it('a v38 save that already holds a schema 39 field is refused (strict shapes), and a v39 save missing one is refused', () => {
    const v39 = encodeSave(load(fixture()), 1, 0, content);
    expect(decodeSave(edited(v39, () => {}, 38), content)).toMatchObject({ ok: false, code: 'corrupt' });
    for (const field of ['legacy', 'electives', 'livery']) expect(decodeSave(edited(v39, (p) => { Reflect.deleteProperty(p, field); }), content), field).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(edited(v39, (p) => { delete (p['pilot'] as Record<string, unknown>)['title']; }), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(edited(v39, (p) => { delete (p['hangar'] as Record<string, unknown>[])[0]!['livery']; }), content)).toMatchObject({ ok: false, code: 'corrupt' });
  });

  it('malformed schema 39 fields are refused', () => {
    const v39 = encodeSave(load(fixture()), 1, 0, content);
    const bad = (edit: (p: Record<string, unknown>) => void): boolean => !decodeSave(edited(v39, edit), content).ok;
    const legacy = (p: Record<string, unknown>): Record<string, unknown> => p['legacy'] as Record<string, unknown>;
    expect(bad((p) => { legacy(p)['turnover'] = -1; })).toBe(true);
    expect(bad((p) => { legacy(p)['turnover'] = 1.5; })).toBe(true);
    expect(bad((p) => { legacy(p)['throughput'] = { minuteStartTick: 0, units: Number.NaN, streak: 0 }; })).toBe(true);
    expect(bad((p) => { legacy(p)['throughput'] = { minuteStartTick: 99_999_999, units: 0, streak: 0 }; })).toBe(true); // a minute in the future
    expect(bad((p) => { legacy(p)['hulls'] = { 'hull.helix.bastion': 'stolen' }; })).toBe(true);
    expect(bad((p) => { legacy(p)['hulls'] = { 'hull.nowhere': 'bought' }; })).toBe(true); // unknown hull (content check)
    expect(bad((p) => { p['livery'] = 'Livery Standard'; })).toBe(true);
    expect(bad((p) => { (p['pilot'] as Record<string, unknown>)['title'] = 7; })).toBe(true);
    expect(bad((p) => { (p['hangar'] as { job: Record<string, unknown> | null }[])[0]!.job!['profit'] = 0.5; })).toBe(true);
    // Profit belongs to trade routes only: the Mothership is on a mining job.
    expect(bad((p) => { (p['hangar'] as { job: Record<string, unknown> | null }[])[0]!.job!['profit'] = 10; })).toBe(true);
    const progress = { stage: 0, counts: {}, done: [], missed: [], startedTick: 0 };
    expect(bad((p) => { p['electives'] = { active: { id: 'elective.x', tier: 6, option: null, conditions: [], broken: [], progress, startedTick: 0, spent: 0 }, record: {} }; })).toBe(true);
    expect(bad((p) => { p['electives'] = { active: { id: 'elective.x', tier: 1, option: null, conditions: [], broken: ['pacifist'], progress, startedTick: 0, spent: 0 }, record: {} }; })).toBe(true);
    expect(bad((p) => { p['electives'] = { active: null, record: { 'elective.x': { runs: 1, wins: 2, bestTier: 1, firstClears: [1] } } }; })).toBe(true);
    expect(bad((p) => { p['electives'] = { active: null, record: { 'elective.x': { runs: 2, wins: 1, bestTier: 1, firstClears: [3] } } }; })).toBe(true);
    // A well-formed run and record load (E1b gives them content checks).
    expect(bad((p) => { p['electives'] = { active: null, record: { 'elective.x': { runs: 2, wins: 1, bestTier: 2, firstClears: [1, 2] } } }; })).toBe(false);
  });

  it('a look this build does not know is put back to the standard paint or none, never refused', () => {
    const v39 = encodeSave(load(fixture()), 1, 0, content);
    const s = load(edited(v39, (p) => {
      p['livery'] = 'livery.gone';
      p['pilot'] = { ...(p['pilot'] as object), title: 'title.gone', decal: 'decal.gone' };
      (p['hangar'] as Record<string, unknown>[])[1]!['livery'] = 'livery.gone';
    }));
    expect(s.livery).toBe(STANDARD_LIVERY);
    expect(s.pilot.title).toBeNull();
    expect(s.pilot.decal).toBeNull();
    expect(s.hangar[1]!.livery).toBe(STANDARD_LIVERY);
  });
});
