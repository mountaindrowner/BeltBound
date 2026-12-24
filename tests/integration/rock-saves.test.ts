import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checksum, decodeSave, encodeSave, rebuildRocks, rockChanges, SAVE_SCHEMA_VERSION, sameRock } from '../../src/application/save-codec.ts';
import { SaveService } from '../../src/application/save-service.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { createNewGame, generateSectorRocks, liftedRocks } from '../../src/domain/new-game.ts';
import type { AsteroidState, GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { MemorySaveStore } from '../../src/platform/save/save-store.ts';
import { assertInvariants, withoutNewListings } from './helpers.ts';

/**
 * Save schema 24 (M6-FIX-01): rock fields are written as their changes from the generated layout; untouched rocks are
 * laid out again on load. The v23 fixture was written by the fed86d1 build from the v21 fixture's state: at Dock Nine
 * with Narrow Crossing, Shale Belt and Foundry Exchange parked; in Narrow Crossing and Dock Nine every 7th rock half
 * mined and every 13th emptied, and one Dock Nine meteoroid knocked loose; Shale Belt and Foundry Exchange untouched.
 */
const content = bundledContent();
const FIXTURE = 'tests/fixtures/save-v23-dock-nine-mined-fields-and-loose-meteoroid.json';
const V21 = 'tests/fixtures/save-v21-crossing-convoy-ambush-loose-meteoroid.json';

const payloadOf = (text: string): Record<string, unknown> => JSON.parse((JSON.parse(text) as { payload: string }).payload) as Record<string, unknown>;
const rocksOf = (raw: Record<string, unknown>): readonly AsteroidState[] => raw['asteroids'] as AsteroidState[];
const parkedOf = (raw: Record<string, unknown>): Record<string, { asteroids: AsteroidState[]; leftTick: number }> => raw['sectorRocks'] as Record<string, { asteroids: AsteroidState[]; leftTick: number }>;
const forge = (raw: Record<string, unknown>, schemaVersion = SAVE_SCHEMA_VERSION): string => {
  const payload = JSON.stringify(raw);
  return JSON.stringify({ schemaVersion, contentVersion: raw['contentVersion'], revision: 2, savedAtUtcMs: 0, checksum: checksum(payload), payload });
};
const load = (text: string): GameState => {
  const d = decodeSave(text, content);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  return d.value.state;
};
/**
 * The rocks Dock Nine's rebuild as a port lifted out of its approaches (M7-STATION-PILOT): a save from before drops the
 * untouched ones on load and keeps the worked ones last in the list (save-codec withoutLiftedRocks).
 */
const afterRebuild = (sectorId: string, rocks: readonly AsteroidState[]): AsteroidState[] => {
  const lifted = new Map(liftedRocks(content, sectorId).map((a) => [a.id, a]));
  return [...rocks.filter((a) => !lifted.has(a.id)), ...rocks.filter((a) => lifted.has(a.id) && !sameRock(a, lifted.get(a.id)))];
};
const rebuiltRaw = (raw: Record<string, unknown>): Record<string, unknown> => ({
  ...raw,
  asteroids: afterRebuild(raw['sectorId'] as string, rocksOf(raw)),
  sectorRocks: Object.fromEntries(Object.entries(parkedOf(raw)).map(([id, r]) => [id, { ...r, asteroids: afterRebuild(id, r.asteroids) }])),
});
/** Leave a field as mining would: every 7th rock half mined, every 13th emptied. */
const mine = (rocks: readonly AsteroidState[], salt: number): AsteroidState[] => rocks.map((a, i) => ((i + salt) % 13 === 0 ? { ...a, remaining: 0 } : (i + salt) % 7 === 0 ? { ...a, remaining: Math.floor(a.initialYield / 2) } : a));

describe('save schema 24: rock fields saved as changes', () => {
  it('a v23 save written by the fed86d1 build loads every mined, emptied and loose rock exactly as written, and plays on', () => {
    const text = readFileSync(FIXTURE, 'utf8').trim();
    const raw = payloadOf(text);
    expect(raw['schemaVersion']).toBe(23);
    expect(raw['sectorId']).toBe('sector.anchor.dock-nine');
    expect(rocksOf(raw).filter((a) => a.remaining === 0).length).toBeGreaterThan(20);
    expect(rocksOf(raw).filter((a) => a.loose !== undefined)).toHaveLength(1);
    const s = load(text);
    expect(SAVE_SCHEMA_VERSION).toBe(39);
    expect(s.schemaVersion).toBe(39);
    // Nothing moves: the whole state, every rock list included, is the v23 save as written, but for the few untouched
    // rocks Dock Nine's rebuild as a port lifted out of its approaches (the worked ones go last in the list).
    expect(liftedRocks(content, 'sector.anchor.dock-nine').length).toBeGreaterThan(0);
    expect(rocksOf(raw).some((a) => liftedRocks(content, 'sector.anchor.dock-nine').some((l) => l.id === a.id && !sameRock(a, l)))).toBe(true);
    // (v25 added the Falserocks to `fauna`, checked in falserocks.test.ts; v26 the side thrusters, in strafe.test.ts; v28 the opened extra spots, in extra-spots.test.ts.)
    expect(s.ship.spin).toBe(0); // v32: at rest (a v23 save never held a turn rate)
    expect({ ...s, docking: undefined, schemaVersion: 23, alliedWing: undefined, legacy: undefined, electives: undefined, livery: undefined, pilot: { ...s.pilot, title: undefined, decal: undefined }, ship: { ...s.ship, spin: undefined }, fauna: (raw as Record<string, unknown>)['fauna'], systems: { ...s.systems, strafe: undefined, sigils: undefined, racks: undefined, pilotFire: undefined, volley: undefined, cradle: undefined, shots: undefined, nextShot: undefined }, openedSpots: undefined, spotFees: undefined, hostileLog: undefined, fireModes: undefined, hangar: s.hangar.map((sh) => ({ ...sh, openedSpots: undefined, spotFees: undefined, fireModes: undefined, livery: undefined })), markets: withoutNewListings(s.markets) }).toEqual(rebuiltRaw(raw));
    assertInvariants(content, s);
    // Written again it is a fraction of the size, and loads back to the same state.
    const again = encodeSave(s, 9, 1, content);
    expect(again.length).toBeLessThan(text.length * 0.2);
    expect(load(again)).toEqual(s);
    // It plays on: the loose meteoroid keeps settling, and the next save still holds it exactly.
    let t = s;
    for (let i = 0; i < 30; i++) t = stepWorld(content, t, { thrust: { x: 0, y: 0 }, brake: true }).state;
    expect(load(encodeSave(t, 10, 2, content))).toEqual(t);
  });

  it('writes only the rocks that differ from the layout, and lays out the rest again', () => {
    const s = load(readFileSync(FIXTURE, 'utf8').trim());
    const raw = payloadOf(encodeSave(s, 1, 0, content));
    expect(raw['wholeRocks']).toBeUndefined();
    const expectChanges = (sector: string, full: readonly AsteroidState[], written: readonly AsteroidState[]): void => {
      const layout = generateSectorRocks(content, sector);
      const differ = full.filter((a, i) => JSON.stringify(a) !== JSON.stringify(layout[i]));
      expect(written).toEqual(differ);
      expect(written.length).toBeLessThan(full.length * 0.3);
    };
    expectChanges(s.sectorId, s.asteroids, rocksOf(raw));
    for (const [id, stored] of Object.entries(s.sectorRocks)) expectChanges(id, stored.asteroids, parkedOf(raw)[id]!.asteroids);
    // Mined fields write their mined rocks; untouched ones write nothing.
    expect(rocksOf(raw).length).toBeGreaterThan(0);
    expect(parkedOf(raw)['sector.kepler.narrow-crossing']!.asteroids.length).toBeGreaterThan(0);
    expect(parkedOf(raw)['sector.anchor.shale-belt']!.asteroids).toEqual([]);
    // A fresh game has not touched a rock: nothing is written for its field.
    expect(rocksOf(payloadOf(encodeSave(createNewGame(content), 1, 0, content)))).toEqual([]);
  });

  it('the save service writes changes', async () => {
    const store = new MemorySaveStore();
    const service = new SaveService(store, content, () => 0);
    const s = load(readFileSync(FIXTURE, 'utf8').trim());
    expect(await service.save(s)).toBe(true);
    const text = [...store.data.values()][0]!;
    expect(rocksOf(payloadOf(text)).length).toBeLessThan(s.asteroids.length * 0.3);
    expect((await new SaveService(store, content, () => 0).load()).save?.state).toEqual(s);
  });

  it('a mid-campaign save (14 sectors visited, about 8,400 rocks) shrinks to under a quarter and loads back exactly', () => {
    let s = load(readFileSync(V21, 'utf8').trim());
    const route = ['sector.anchor.dock-nine', 'sector.anchor.shale-belt', 'sector.anchor.hollow-17', 'sector.cinder.foundry-exchange', 'sector.cinder.ember-ring', 'sector.cinder.slag-fields', 'sector.drift.freeport', 'sector.drift.broken-armada', 'sector.drift.glass-shoal', 'sector.kepler.helix-gate', 'sector.kepler.ore-crown', 'sector.kepler.narrow-crossing', 'sector.pale.comet-approach', 'sector.pale.tail-field'];
    route.forEach((to, i) => {
      s = enterSector(content, { ...s, asteroids: mine(s.asteroids, i), tick: s.tick + 600 }, to, 0, 0, 0, []);
    });
    s = { ...s, asteroids: mine(s.asteroids, route.length) };
    const rocks = s.asteroids.length + Object.values(s.sectorRocks).reduce((n, r) => n + r.asteroids.length, 0);
    expect(rocks).toBeGreaterThan(8000);
    const whole = encodeSave(s, 1, 0);
    const changes = encodeSave(s, 1, 0, content);
    expect(changes.length).toBeLessThan(whole.length / 4);
    expect(load(changes)).toEqual(s);
    expect(load(whole)).toEqual(s);
  });

  it('a field that cannot be rebuilt from its layout is written whole and loads exactly', () => {
    const base = createNewGame(content);
    // An emptied list, a reordered one, and one missing a rock: none is "the layout plus changes".
    for (const asteroids of [[], [...base.asteroids].reverse(), base.asteroids.slice(1)]) {
      const s: GameState = { ...base, asteroids };
      const raw = payloadOf(encodeSave(s, 1, 0, content));
      expect(raw['wholeRocks']).toEqual([s.sectorId]);
      expect(rocksOf(raw)).toEqual(asteroids);
      expect(load(encodeSave(s, 1, 0, content))).toEqual(s);
    }
    // Without content every list is written whole.
    expect(payloadOf(encodeSave(base, 1, 0))['wholeRocks']).toEqual([base.sectorId]);
    expect(load(encodeSave(base, 1, 0))).toEqual(base);
  });

  it('rebuilds by id: a changed rock replaces its layout rock, one the layout lacks is kept', () => {
    const layout = generateSectorRocks(content, 'sector.anchor.dock-nine');
    const mined = { ...layout[3]!, remaining: 0 };
    const stray: AsteroidState = { ...layout[0]!, id: 'asteroid.9999', x: 1, y: 2 };
    const rebuilt = rebuildRocks(layout, [mined, stray]);
    expect(rebuilt).toHaveLength(layout.length + 1);
    expect(rebuilt[3]).toEqual(mined);
    expect(rebuilt.at(-1)).toEqual(stray);
    expect(rockChanges(layout, rebuilt)).toEqual([mined, stray]);
    expect(rockChanges(layout, layout)).toEqual([]);
    expect(rockChanges(layout, [layout[1]!, layout[0]!, ...layout.slice(2)])).toBeNull();
  });

  it('refuses a changes list for a sector this build does not have, a rock changed twice, or a changed rock that breaks the rules', () => {
    const s = load(readFileSync(FIXTURE, 'utf8').trim());
    const raw = payloadOf(encodeSave(s, 1, 0, content));
    const edit = (mutate: (r: Record<string, unknown>) => void): string => {
      const copy = JSON.parse(JSON.stringify(raw)) as Record<string, unknown>;
      mutate(copy);
      return forge(copy);
    };
    expect(decodeSave(edit((r) => (parkedOf(r)['sector.nowhere'] = { asteroids: [], leftTick: 0 })), content)).toMatchObject({ ok: false, code: 'unknown-content' });
    expect(decodeSave(edit((r) => (r['asteroids'] = [...rocksOf(r), rocksOf(r)[0]!])), content)).toMatchObject({ ok: false, code: 'invalid' });
    expect(decodeSave(edit((r) => (r['asteroids'] = rocksOf(r).map((a, i) => (i === 0 ? { ...a, remaining: a.initialYield + 1 } : a)))), content)).toMatchObject({ ok: false, code: 'invalid' });
    expect(decodeSave(edit((r) => (r['wholeRocks'] = 'all')), content)).toMatchObject({ ok: false, code: 'corrupt' });
    // A v23 save may not carry the schema 24 marker.
    expect(decodeSave(forge({ ...payloadOf(readFileSync(FIXTURE, 'utf8').trim()), wholeRocks: [] }, 23), content)).toMatchObject({ ok: false, code: 'corrupt' });
  });
});
