import { describe, expect, it } from 'vitest';
import { Game } from '../../src/application/game.ts';
import { checksum, decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { SaveService } from '../../src/application/save-service.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { clearOfStation, stationCircles } from '../../src/domain/docking.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { MemorySaveStore } from '../../src/platform/save/save-store.ts';
import { flyTo, must, steps } from './helpers.ts';

const content = bundledContent();
const dock = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!;

function dockedWithOre(): GameState {
  let s = createNewGame(content);
  const rock = s.asteroids[0]!;
  s = must(content, s, { type: 'SelectTarget', target: rock.id });
  s = flyTo(content, s, rock.x, rock.y, rock.radius + 40);
  s = steps(content, must(content, s, { type: 'StartMining' }), { thrust: { x: 0, y: 0 }, brake: true }, 300);
  s = flyTo(content, s, dock.x, dock.y, dock.dockRadius - 20);
  return must(content, must(content, s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
}

describe('save codec', () => {
  it('round-trips state exactly', () => {
    const state = dockedWithOre();
    const decoded = decodeSave(encodeSave(state, 7, 1234), content);
    if (!decoded.ok) throw new Error(decoded.detail);
    expect(decoded.value.state).toEqual(state);
    expect(decoded.value.sequence).toBe(7);
  });

  it('rejects garbage, truncation, bit flips, unknown versions and impossible states', () => {
    const state = dockedWithOre();
    const text = encodeSave(state, 1, 0);
    expect(decodeSave('not json', content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(text.slice(0, text.length - 40), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(text.replace('"credits\\":900', '"credits\\":999999'), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(JSON.stringify({ ...JSON.parse(text), schemaVersion: 99 }), content)).toMatchObject({ ok: false, code: 'unsupported-version' });

    // Well-formed and correctly checksummed, but breaking game rules: still refused.
    const forge = (mutate: (s: Record<string, unknown>) => void): string => {
      const copy = JSON.parse(JSON.stringify(state)) as Record<string, unknown>;
      delete copy['docking']; // never in a save (M7-STATION-PILOT)
      mutate(copy);
      const payload = JSON.stringify(copy);
      return JSON.stringify({ schemaVersion: SAVE_SCHEMA_VERSION, contentVersion: state.contentVersion, revision: 2, savedAtUtcMs: 0, checksum: checksum(payload), payload });
    };
    expect(decodeSave(forge((s) => (s['credits'] = -5)), content).ok).toBe(false);
    expect(decodeSave(forge((s) => (s['cargo'] = { 'resource.ferrite-ore': 5000 })), content)).toMatchObject({ ok: false, code: 'invalid' });
    expect(decodeSave(forge((s) => (s['cargo'] = { 'resource.unobtainium': 1 })), content)).toMatchObject({ ok: false, code: 'unknown-content' });
    expect(decodeSave(forge((s) => (s['fit'] = { 'mining-1': 'module-instance.1', 'utility-1': 'module-instance.1' })), content)).toMatchObject({ ok: false, code: 'invalid' });
    expect(decodeSave(forge((s) => (s['ship'] = { x: null, y: 0, vx: 0, vy: 0, heading: 0, throttle: 0 })), content).ok).toBe(false);
    expect(decodeSave(forge((s) => (s['extra'] = 1)), content).ok).toBe(false);
  });
});

describe('save service (dual slots)', () => {
  it('alternates slots and loads the newest valid save', async () => {
    const store = new MemorySaveStore();
    const service = new SaveService(store, content, () => 1000);
    expect((await service.load()).save).toBeNull();
    const a = createNewGame(content);
    const b = dockedWithOre();
    expect(await service.save(a)).toBe(true);
    expect(await service.save(b)).toBe(true);
    expect(store.data.size).toBe(2);
    const loaded = await new SaveService(store, content, () => 0).load();
    expect(loaded.save?.state).toEqual(b);
    expect(loaded.problems).toEqual([]);
  });

  it('falls back to the previous save when the newest slot is corrupted, and reports it', async () => {
    const store = new MemorySaveStore();
    const service = new SaveService(store, content, () => 0);
    const older = createNewGame(content);
    await service.save(older);
    await service.save(dockedWithOre());
    const newestKey = [...store.data.entries()].find(([, v]) => v.includes('"revision":2'))![0];
    store.data.set(newestKey, store.data.get(newestKey)!.slice(0, 200));
    const loaded = await new SaveService(store, content, () => 0).load();
    expect(loaded.save?.state).toEqual(older);
    expect(loaded.problems.length).toBe(1);
  });

  it('a failed write leaves the last good save intact and the next save still works', async () => {
    const store = new MemorySaveStore();
    const service = new SaveService(store, content, () => 0);
    const good = dockedWithOre();
    await service.save(good);
    store.failWrites = 1;
    expect(await service.save({ ...good, credits: 1 })).toBe(false);
    expect((await new SaveService(store, content, () => 0).load()).save?.state).toEqual(good);
    expect(await service.save({ ...good, credits: 2 })).toBe(true);
    expect((await new SaveService(store, content, () => 0).load()).save?.state.credits).toBe(2);
  });

  it('kill after purchase: reload shows one charge, one item, and replaying the command changes nothing', async () => {
    const store = new MemorySaveStore();
    const service = new SaveService(store, content, () => 0);
    const game = new Game(content, dockedWithOre(), 'session-a');
    const before = game.state.credits;
    expect(game.dispatch({ type: 'BuyModule', module: 'module.utility.cargo-rack' }).ok).toBe(true);
    await service.save(game.state); // saved on the transaction, before any UI animation
    // -- process killed here; a new process loads --
    const loaded = (await new SaveService(store, content, () => 0).load()).save!.state;
    expect(loaded.credits).toBe(before - 450);
    expect(Object.values(loaded.modules).filter((m) => m === 'module.utility.cargo-rack').length).toBe(1);
    const again = new Game(content, loaded, 'session-b');
    again.dispatch({ type: 'SellAll', quoteVersion: loaded.markets[dock.id]!.version });
    const sold = again.state;
    // Saving and reloading mid-session cannot duplicate ore or credits either.
    await service.save(sold);
    const reloaded = (await new SaveService(store, content, () => 0).load()).save!.state;
    expect(reloaded).toEqual(sold);
    expect(new Game(content, reloaded, 'session-c').dispatch({ type: 'SellAll', quoteVersion: reloaded.markets[dock.id]!.version })).toMatchObject({ ok: false, code: 'nothing-to-sell' });
  });

  it('serialises overlapping saves so the last requested state wins', async () => {
    const store = new MemorySaveStore();
    const service = new SaveService(store, content, () => 0);
    const s = createNewGame(content);
    await Promise.all([1, 2, 3, 4, 5].map((n) => service.save({ ...s, credits: n })));
    expect((await new SaveService(store, content, () => 0).load()).save?.state.credits).toBe(5);
  });
});

describe('a station built out since the save (M7-STATION-PILOT)', () => {
  const load = (s: GameState): GameState => {
    const decoded = decodeSave(encodeSave(s, 1, 0), content);
    if (!decoded.ok) throw new Error(decoded.detail);
    return decoded.value.state;
  };
  // Dock Nine was one round hall when this was open space below it; now it lies between the ring and the berths.
  const inside = (): GameState => {
    const s = createNewGame(content);
    return { ...s, ship: { ...s.ship, x: dock.x, y: dock.y + 95, vx: 0, vy: 0 } };
  };
  const reach = (s: GameState, x: number, y: number): number => {
    const flown = steps(content, s, { thrust: { x, y }, brake: false }, 300);
    return Math.hypot(flown.ship.x - s.ship.x, flown.ship.y - s.ship.y);
  };

  it('lets out a ship saved where a wall now stands, to the nearest open space', () => {
    const shut = inside();
    // The walls hold it whichever way it flies.
    for (const [x, y] of [[0, 1], [0, -1], [1, 0], [-1, 0], [0.7, 0.7], [-0.7, 0.7]] as const) expect(reach(shut, x, y)).toBeLessThan(80);
    const out = load(shut);
    const radius = content.hulls.get(out.hullId)!.collisionRadius;
    expect(clearOfStation(dock, out.ship.x, out.ship.y, radius)).toBeNull();
    expect(Math.hypot(out.ship.x - shut.ship.x, out.ship.y - shut.ship.y)).toBeLessThan(250);
    expect(Math.max(reach(out, 1, 0), reach(out, -1, 0), reach(out, 0, 1))).toBeGreaterThan(400);
    // Only the ship moved, and loading again moves nothing.
    expect({ ...out, ship: shut.ship }).toEqual(shut);
    expect(load(out)).toEqual(out);
  });

  it('leaves alone a ship just undocked, one touching a wall, and one docked, at every station', () => {
    for (const sector of content.sectors.values())
      for (const st of sector.stations) {
        const fresh = createNewGame(content);
        const radius = content.hulls.get(fresh.hullId)!.collisionRadius;
        const at = (x: number, y: number): GameState => ({ ...fresh, sectorId: sector.id, ship: { ...fresh.ship, x, y } });
        const docked = must(content, must(content, at(st.x, st.y + st.dockRadius - 20), { type: 'Dock', station: st.id }), { type: 'SkipDocking' });
        expect(load(docked).ship, st.id).toEqual(docked.ship);
        const left = must(content, must(content, docked, { type: 'Undock' }), { type: 'SkipDocking' });
        expect(load(left).ship, st.id).toEqual(left.ship);
        const low = stationCircles(st).reduce((a, b) => (b.y + b.radius > a.y + a.radius ? b : a));
        const touching = at(low.x, low.y + low.radius + radius);
        expect(load(touching).ship, st.id).toEqual(touching.ship);
      }
  });
});
