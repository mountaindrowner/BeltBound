import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave, fitOnHull, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { playerFires } from '../../src/audio/routing.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { withOpenedSpots } from '../../src/domain/arcs.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, GameState } from '../../src/domain/state.ts';
import { evaluateFit, shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { assertInvariants, cmd, must, openWorld, rawContent } from './helpers.ts';

/**
 * M6-HARDPOINTS-01: hulls take the owner's Hardpoint Grid marks. Save schema 27 moves a module off a slot its hull lost
 * into storage; the planned extra spots are hull data a shipyard can open later (M6-HARDPOINTS-02), not slots yet.
 */

const content = bundledContent();
const JACKAL = 'hull.ragline.jackal';
const AC = 'module.weapon.autocannon-mk1';
const ION = 'module.weapon.ion-cannon-mk1';
const FIXTURE = 'tests/fixtures/save-v26-jackal-three-guns-chimera-worldbreaker-hangar.json';

describe('save schema 27: modules on lost slots go to storage', () => {
  it('a v26 save written by the dc08e61 build (a three-gun Jackal; a six-gun Chimera and a Worldbreaker with six mining lasers in the hangar) loads', () => {
    const text = readFileSync(FIXTURE, 'utf8').trim();
    const raw = JSON.parse((JSON.parse(text) as { payload: string }).payload) as GameState;
    expect(raw.schemaVersion).toBe(26);
    const d = decodeSave(text, content);
    if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
    const s = d.value.state;
    expect(SAVE_SCHEMA_VERSION).toBe(34);
    expect(s.schemaVersion).toBe(34);
    // Nothing owned is lost: the same modules, only fewer of them fitted.
    expect(s.modules).toEqual(raw.modules);
    // The flown Jackal keeps the two guns on the mounts the owner marked; the ion on its old third mount is stored.
    expect(s.fit).toEqual({ 'weapon-1': raw.fit['weapon-1'], 'weapon-2': raw.fit['weapon-2'] });
    expect(s.fitVersion).toBe(raw.fitVersion + 1);
    // The Chimera keeps two guns and its mining laser; guns 3-6 are stored.
    const [chimera, wb] = s.hangar;
    const [rawChimera, rawWb] = raw.hangar;
    expect(Object.keys(chimera!.fit).sort()).toEqual(['mining-1', 'weapon-1', 'weapon-2']);
    expect(chimera!.fitVersion).toBe(rawChimera!.fitVersion + 1);
    // The Worldbreaker keeps two guns and four mining lasers; guns 3-4 and lasers 5-6 are stored.
    expect(Object.keys(wb!.fit).sort()).toEqual(['mining-1', 'mining-2', 'mining-3', 'mining-4', 'weapon-1', 'weapon-2']);
    expect(wb!.fitVersion).toBe(rawWb!.fitVersion + 1);
    const fitted = new Set([...Object.values(s.fit), ...s.hangar.flatMap((h) => Object.values(h.fit))]);
    const stored = [raw.fit['weapon-3']!, ...['weapon-3', 'weapon-4', 'weapon-5', 'weapon-6'].map((k) => rawChimera!.fit[k]!), ...['weapon-3', 'weapon-4', 'mining-5', 'mining-6'].map((k) => rawWb!.fit[k]!)];
    expect(stored).toHaveLength(9);
    for (const id of stored) {
      expect(s.modules[id], id).toBeDefined();
      expect(fitted.has(id), id).toBe(false);
    }
    // Everything else is as written.
    // (v32 gives the ship a turn rate of 0, at rest: a v26 save never held one.)
    for (const k of ['tick', 'ship', 'credits', 'hullId', 'rng', 'cargo'] as const) expect(s[k], k).toEqual(k === 'ship' ? { ...raw.ship, spin: 0 } : raw[k]);
    assertInvariants(content, s);
    // It saves at v27 and loads back the same.
    const back = decodeSave(encodeSave(s, 5, 1, content), content);
    expect(back.ok && back.value.state).toEqual(s);
  });

  it('a fit the hull still has is untouched (same fit version); an unknown hull keeps its fit', () => {
    const fit = { 'weapon-1': 'module-instance.1', 'utility-1': 'module-instance.2' };
    expect(fitOnHull(content, JACKAL, fit, 4)).toEqual({ fit, fitVersion: 4, stored: [] });
    expect(fitOnHull(content, JACKAL, { ...fit, 'weapon-3': 'module-instance.3' }, 4)).toEqual({ fit, fitVersion: 5, stored: ['module-instance.3'] });
    expect(fitOnHull(content, 'hull.test.unknown', { 'weapon-9': 'm' }, 1)).toEqual({ fit: { 'weapon-9': 'm' }, fitVersion: 1, stored: [] });
  });

  it('a v27 save with a module on a slot its hull does not have is refused (the migration is not a loophole)', () => {
    const s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    const ghost = { ...s, hullId: JACKAL, modules: { ...s.modules, 'module-instance.90': ION }, fit: { 'weapon-3': 'module-instance.90' }, fitVersion: s.fitVersion + 1 };
    expect(decodeSave(encodeSave(ghost, 1, 0), content)).toMatchObject({ ok: false, code: 'invalid' });
  });
});

/** A pilot in open Shale space flying a Jackal with the given fit (slot -> module), in `c`. */
function jackal(c: Content, fit: Record<string, string>): GameState {
  let s = must(c, openWorld(createNewGame(c)), { type: 'SkipTutorial' });
  s = enterSector(c, s, 'sector.anchor.shale-belt', -1500, 1350, 0, []);
  const modules: Record<string, string> = {};
  const f: Record<string, string> = {};
  Object.entries(fit).forEach(([slot, m], i) => {
    modules[`module-instance.${500 + i}`] = m;
    f[slot] = `module-instance.${500 + i}`;
  });
  s = { ...s, hullId: JACKAL, modules: { ...s.modules, ...modules }, fit: f, fitVersion: s.fitVersion + 1, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null } };
  const st = shipStats(c, s);
  return { ...s, combat: { ...s.combat, hull: st.hullMax * 1000, shield: st.shieldMax * 1000 } };
}

describe('extra spots: planned hull data, opened later as ordinary weapon slots', () => {
  const hull = content.hulls.get(JACKAL)!;

  it('are on the hulls with a mount, a place, a size and arcs, and are not slots: nothing can be fitted to one yet', () => {
    // The Jackal's second turret mark (extra-2) is its main mount from M7-MAIN-GUNS: a built-in slot, not a spot.
    expect(hull.extraMounts.map((e) => [e.id, e.mount, e.at, e.size])).toEqual([['extra-1', 'turret', [-7, -5], 'M']]);
    expect(hull.slots.find((x) => x.id === 'extra-2')).toMatchObject({ type: 'weapon', mount: 'main', at: [7, -5] });
    for (const e of hull.extraMounts) expect(e.arcs).toEqual([{ centre: 0, width: 360 }]);
    const spots = [...content.hulls.values()].reduce((n, h) => n + h.extraMounts.length, 0);
    expect(spots).toBeGreaterThanOrEqual(60);
    // Docked with a spare gun: a spot the yard has not opened (M6-HARDPOINTS-02) is not a slot, so Install refuses it.
    const dock = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!;
    let s = jackal(content, { 'weapon-1': AC });
    s = { ...s, modules: { ...s.modules, 'module-instance.600': ION }, ship: { ...s.ship, x: dock.x, y: dock.y }, dockedAt: dock.id };
    expect(applyCommand(content, s, cmd({ type: 'Install', slot: 'extra-1', instance: 'module-instance.600', expectedFitVersion: s.fitVersion }))).toMatchObject({ ok: false, code: 'unknown-slot' });
  });

  it('withOpenedSpots: an opened spot is a weapon slot after the hull’s own, with its id, mount, place, kit seat and arcs; unknown or repeated ids are refused', () => {
    expect(withOpenedSpots(hull, [])).toBe(hull);
    const opened = withOpenedSpots(hull, ['extra-1'])!;
    expect(opened.slots.slice(0, hull.slots.length)).toEqual(hull.slots);
    expect(opened.slots.slice(hull.slots.length)).toEqual([
      { id: 'extra-1', type: 'weapon', mount: 'turret', at: [-7, -5], seat: { on: 'top', hand: 'centre' }, clear: hull.extraMounts[0]!.clear, arcs: hull.extraMounts[0]!.arcs },
    ]);
    // Two spots, opened in either order, come after the hull's own slots in the order given (the Needle's side spots).
    const needle = content.hulls.get('hull.vela.needle')!;
    expect(withOpenedSpots(needle, ['extra-2', 'extra-1'])!.slots.slice(needle.slots.length).map((x) => x.id)).toEqual(['extra-2', 'extra-1']);
    // extra-2 is the Jackal's main mount (M7-MAIN-GUNS), not a spot to open.
    expect(withOpenedSpots(hull, ['extra-2'])).toBeNull();
    expect(withOpenedSpots(hull, ['extra-3'])).toBeNull();
    expect(withOpenedSpots(hull, ['extra-1', 'extra-1'])).toBeNull();
  });

  it('opened, it fits, counts and fires like any gun (fitting, power, arcs, firing)', () => {
    const spotted: Content = { ...content, hulls: new Map(content.hulls).set(JACKAL, withOpenedSpots(hull, ['extra-1'])!) };
    // Fitting: the shipyard's check and the Install command take it.
    expect(evaluateFit(spotted, JACKAL, [AC, AC, ION]).powerUsed).toBe(evaluateFit(content, JACKAL, [AC, AC]).powerUsed + spotted.modules.get(ION)!.power);
    const dock = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!;
    let docked = jackal(spotted, { 'weapon-1': AC, 'weapon-2': AC });
    docked = { ...docked, modules: { ...docked.modules, 'module-instance.600': ION }, ship: { ...docked.ship, x: dock.x, y: dock.y }, dockedAt: dock.id };
    const installed = applyCommand(spotted, docked, cmd({ type: 'Install', slot: 'extra-1', instance: 'module-instance.600', expectedFitVersion: docked.fitVersion }));
    expect(installed.ok).toBe(true);
    // Firing: a raider dead astern, where the starboard guns' arcs end and the turret's do not.
    const s = jackal(spotted, { 'weapon-1': AC, 'weapon-2': AC, 'extra-1': AC });
    expect(shipStats(spotted, s).weapons.map((w) => w.slot)).toEqual(['weapon-1', 'weapon-2', 'extra-1']);
    const d = spotted.enemies.get('enemy.red-wake.skirmisher')!;
    const enemy: EnemyState = { id: 'enemy.instance.50', def: d.id, x: s.ship.x - 30, y: s.ship.y + 120, heading: 0, hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
    const fighting = { ...s, target: enemy.id, encounter: { ...s.encounter, enemy, nextEnemy: 51 }, combat: { ...s.combat, firing: true } };
    expect(playerFires(spotted, fighting).map((f) => f.slot)).toContain('extra-1');
    assertInvariants(spotted, fighting);
  });

  it('content validation: a spot sized off its hull class, or on a slot’s hardpoint, is refused', () => {
    type Raw = ReturnType<typeof rawContent> & { hulls: { hulls: { id: string; slots: { id: string; at?: number[] }[]; extraMounts?: { id: string; at: number[]; size: string }[] }[] } };
    const bad = (edit: (raw: Raw) => void): (() => Content) => () => {
      const raw = rawContent() as Raw;
      edit(raw);
      return loadContent(raw);
    };
    const jack = (raw: Raw) => raw.hulls.hulls.find((h) => h.id === JACKAL)!;
    expect(bad((raw) => (jack(raw).extraMounts![0]!.size = 'L'))).toThrow(/extra spot extra-1 is size L; a class M hull's spots are size M/);
    expect(bad((raw) => (jack(raw).extraMounts![0]!.at = jack(raw).slots.find((x) => x.id === 'weapon-1')!.at!))).toThrow(/extra spot extra-1 sits on a slot's hardpoint/);
  });
});
