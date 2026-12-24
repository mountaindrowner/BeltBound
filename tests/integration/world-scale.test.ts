import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checksum, decodeSave, encodeSave, SAVE_SCHEMA_VERSION, scaledPointV22, WORLD_SCALE_V22 } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { freshEnemy } from '../../src/domain/hostiles.ts';
import { createNewGame, generateSectorRocks, liftedRocks } from '../../src/domain/new-game.ts';
import { HOSTILE_AT_REST, type GameState, type MissileState } from '../../src/domain/state.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, withoutNewListings } from './helpers.ts';

/** Every sector doubled (M6-WORLD-SCALE, docs/design/world-scale.md): the content rule, the filled space and save schema 22. */
const content = bundledContent();
const CROSSING = 'sector.kepler.narrow-crossing';
const DOCK = 'sector.anchor.dock-nine';
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const FIXTURE = 'tests/fixtures/save-v21-crossing-convoy-ambush-loose-meteoroid.json';

/** Sector sizes at 1ad4c85, before the doubling (half width, half height). */
const BEFORE: Record<string, [number, number]> = {
  'sector.anchor.dock-nine': [1800, 1200], 'sector.anchor.shale-belt': [2600, 1700], 'sector.anchor.hollow-17': [2200, 2200],
  'sector.cinder.foundry-exchange': [2200, 1500], 'sector.cinder.ember-ring': [2800, 1900], 'sector.cinder.slag-fields': [3000, 2000],
  'sector.drift.freeport': [2300, 1600], 'sector.drift.broken-armada': [3200, 2200], 'sector.drift.glass-shoal': [2800, 2000],
  'sector.kepler.narrow-crossing': [3600, 1500], 'sector.kepler.helix-gate': [2400, 1600], 'sector.kepler.ore-crown': [2800, 2000],
  'sector.pale.comet-approach': [2800, 1800], 'sector.pale.tail-field': [3600, 2000], 'sector.pale.deep-core': [3000, 2200],
  'sector.nacre.farwatch': [2800, 1800], 'sector.nacre.nursery': [3400, 2200], 'sector.nacre.silent-vault': [3000, 2200],
  // Built after the doubling at the doubled scale (M8-WORLD-RED): half their sizes, as Pale's and Nacre's are.
  'sector.red-meridian.siege-line': [3200, 2000], 'sector.red-meridian.red-wake-den': [2800, 1900], 'sector.red-meridian.forge-graveyard': [3600, 2200],
};

/** Sectors built after the doubling, at their authored size (half width, half height): Terminus (M8-WORLD-TERMINUS, plan campaign-ch7-8 §3.3). */
const BUILT_AFTER: Record<string, [number, number]> = {
  'sector.terminus.broken-gate': [6000, 4000], 'sector.terminus.archive': [5200, 3600], 'sector.terminus.heart-chamber': [4800, 4800],
};

const payloadOf = (text: string): Record<string, unknown> => JSON.parse((JSON.parse(text) as { payload: string }).payload) as Record<string, unknown>;
const envelope = (raw: Record<string, unknown>, schemaVersion: number): string => {
  const payload = JSON.stringify(raw);
  return JSON.stringify({ schemaVersion, contentVersion: String(raw['contentVersion']), revision: 5, savedAtUtcMs: 0, checksum: checksum(payload), payload });
};
const roundTrip = (s: GameState): GameState => {
  const d = decodeSave(encodeSave(s, 9, 1), content);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  return d.value.state;
};

describe('the doubled world (content)', () => {
  it('every sector is twice as wide and twice as tall as it was, its wilds band as deep as before', () => {
    expect([...Object.keys(BEFORE), ...Object.keys(BUILT_AFTER)].sort()).toEqual([...content.sectors.keys()].sort());
    for (const s of content.sectors.values()) {
      expect([s.halfWidth, s.halfHeight], s.id).toEqual(BUILT_AFTER[s.id] ?? BEFORE[s.id]!.map((v) => v * WORLD_SCALE_V22));
      expect(s.edge.depth, s.id).toBe(400);
    }
    // Sectors built later are as big as the doubled ones round them.
    for (const [w, h] of Object.values(BUILT_AFTER)) expect(w * h).toBeGreaterThanOrEqual(Math.min(...Object.values(BEFORE).map(([a, b]) => a * b * WORLD_SCALE_V22 * WORLD_SCALE_V22)));
  });

  it('keeps every rock field at its density: four times the area, four times the rocks, and every one is placed', () => {
    for (const s of content.sectors.values()) {
      const asked = s.field.count + s.field.clusters.reduce((n, c) => n + c.count, 0) + s.fixedAsteroids.length;
      // The false moon (M6-FAUNA-MIMIC) is one rock more than the field asks for, appended after it.
      const rocks = generateSectorRocks(content, s.id).filter((a) => a.id !== 'asteroid.false-moon');
      // Dock Nine rebuilt as a port (M7-STATION-PILOT) lifts the few generated rocks in its approaches out after placing.
      expect(rocks.length + liftedRocks(content, s.id).length, s.id).toBe(asked);
      // The save keeps at most 2000 rocks a sector; the biggest field (the Tail Field) is about half that.
      expect(rocks.length, s.id).toBeLessThan(1200);
    }
  });

  it('objects keep their size and ranges their reach: stations, gates, docking, mining, the Silent Vault', () => {
    const dock = content.sectors.get(DOCK)!;
    // Stations kept their size through the doubling; M6-WORLD-02 then drew them twice as large on purpose (owner,
    // 2026-11-30: "stations larger"), the hull with them and the dock reach past the hull unchanged (74); the ship scale
    // then grew the dock to reach past the widest hull (M7-SHIP-SCALE-PILOT 172; M7-SHIP-SCALE-CAPITAL, the Dominion's 113: 207).
    // M7-STATION-PILOT rebuilt it as a port, drawn at 1x and about 520 px across: moved north so the start, the contacts
    // and the tutorial's first rock stay where they were; its hull is a ring of 134 and circles for its arms and piers,
    // and the dock reaches the Breakwater pier's mouth. Its field keeps the old footprint (`fieldLayout`).
    expect(dock.stations[0]).toMatchObject({ x: 0, y: -300, collisionRadius: 134, dockRadius: 480, scale: 1, fieldLayout: { x: 0, y: -80, r: 46 } });
    expect(dock.miningRange).toBe(70);
    // A hull with cutters must be able to stop inside the mining range: collision keeps its centre a collision radius
    // from the rock, and StartMining measures from the centre (M7-SHIP-SCALE-CAPITAL kept the mining capitals at 58, the Worldbreaker's old circle).
    const nearest = Math.min(...[...content.sectors.values()].map((x) => x.miningRange));
    for (const h of content.hulls.values()) if (h.slots.some((x) => x.type === 'mining')) expect(h.collisionRadius, h.id).toBeLessThanOrEqual(nearest - 12);
    // The safe zone covers the whole port and its dock reach (M7-STATION-PILOT; it was 230 round the old 92 hull).
    expect(dock.threat).toMatchObject({ safeRadius: 480, spawnDistance: 300, firstDelaySeconds: 240, intervalSeconds: 480 });
    // The vault moved whole (its centre doubled), so its pylons still ring the Nave 820 out with doorways a hull fits.
    const vault = content.vaults.get('vault.nacre.silent')!;
    expect(vault).toMatchObject({ x: 1800, y: -200, radius: 1100, reach: 150 });
    expect(vault.door).toMatchObject({ x: 1800, y: -200, radius: 80 });
  });

  it('fills the space it made: no point of any beacon net lies more than 2,800 from an authored place (doubling alone left up to 4,540)', () => {
    for (const s of content.sectors.values()) {
      const places: { x: number; y: number; r: number }[] = [
        ...s.stations.map((p) => ({ x: p.x, y: p.y, r: 300 })),
        ...[...s.gates, ...s.landmarks, ...s.contacts, ...s.claimSites, s.start].map((p) => ({ x: p.x, y: p.y, r: 0 })),
        ...[...s.field.clusters, ...s.field.clearings, ...s.hazards].map((p) => ({ x: p.x, y: p.y, r: p.radius })),
        ...[...content.fauna.nests.values()].filter((n) => n.sector === s.id).map((n) => ({ x: n.x, y: n.y, r: n.radius })),
      ];
      let worst = 0;
      for (let x = -s.halfWidth + 500; x <= s.halfWidth - 500; x += 200) {
        for (let y = -s.halfHeight + 500; y <= s.halfHeight - 500; y += 200) worst = Math.max(worst, Math.min(...places.map((p) => Math.hypot(p.x - x, p.y - y) - p.r)));
      }
      expect(worst, s.id).toBeLessThanOrEqual(2800);
    }
  });
});

describe('save schema 22: the v21 world moved into the doubled sectors', () => {
  it('places a v21 point at the same place in the doubled sector; past the net it keeps its depth past the net', () => {
    const dock = content.sectors.get(DOCK)!;
    expect(scaledPointV22(content, DOCK, 300, -250)).toEqual({ x: 600, y: -500 });
    expect(scaledPointV22(content, DOCK, -1800, 1200)).toEqual({ x: -3600, y: 2400 });
    // 150 past the old west edge and 50 past the old south edge: the same depths past the new ones.
    expect(scaledPointV22(content, DOCK, -1950, 1250)).toEqual({ x: -dock.halfWidth - 150, y: dock.halfHeight + 50 });
    expect(scaledPointV22(content, 'sector.nowhere', 10, -20)).toEqual({ x: 20, y: -40 });
  });

  it('a v21 save written by the 1ad4c85 build (escorting the Crown convoy into its first ambush, a meteoroid knocked loose, a drone out at Dock Nine) loads in the doubled world and plays on', () => {
    const text = readFileSync(FIXTURE, 'utf8').trim();
    const raw = payloadOf(text) as unknown as GameState & { schemaVersion: number };
    expect(raw.schemaVersion).toBe(21);
    expect(raw.sectorId).toBe(CROSSING);
    expect(raw.asteroids.some((a) => a.loose !== undefined)).toBe(true);
    expect(raw.encounter.wing.length).toBe(2);
    const d = decodeSave(text, content);
    if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
    const s = d.value.state;
    expect(s.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(SAVE_SCHEMA_VERSION).toBe(39);
    // The ship: the same place in the doubled corridor, its speed and heading kept (and v32's turn rate, 0: at rest).
    expect(s.ship).toEqual({ ...raw.ship, x: raw.ship.x * 2, y: raw.ship.y * 2, spin: 0 });
    const dx = raw.ship.x;
    const dy = raw.ship.y;
    // The fight round it moved with it: the raiders and the freighters keep their offsets from the ship.
    // (Each gains the clean-dodge note as none, M7-COMBAT-FEEL, and its flight state at rest, M7-AI-FLIGHT: a v21 save
    // never held either.)
    expect(s.encounter.wing).toEqual(raw.encounter.wing.map((e) => ({ ...e, x: e.x + dx, y: e.y + dy, lockTick: 0, ...HOSTILE_AT_REST })));
    expect(s.scenarios.convoys).toEqual(raw.scenarios.convoys.map((c) => ({ ...c, ships: c.ships.map((sh) => ({ ...sh, x: sh.x + dx, y: sh.y + dy })) })));
    // The marked Jackal's post in the Glass Shoal is at its place in the doubled Shoal; its engagement radius is a range.
    expect(s.encounter.scripted).toEqual(raw.encounter.scripted.map((e) => ({ ...e, x: e.x * 2, y: e.y * 2 })));
    expect(s.encounter.scripted[0]).toMatchObject({ x: -3000, y: -1200, radius: 450 });
    // Every rock field laid out afresh from the doubled content; the loose meteoroid is home (there is no loose one).
    expect(s.asteroids).toEqual(generateSectorRocks(content, CROSSING));
    expect(Object.keys(s.sectorRocks).sort()).toEqual(Object.keys(raw.sectorRocks).sort());
    for (const [id, stored] of Object.entries(s.sectorRocks)) expect(stored).toEqual({ asteroids: generateSectorRocks(content, id), leftTick: raw.sectorRocks[id]!.leftTick });
    // The drone at Dock Nine: the same place in the doubled sector, its rock let go (it picks the nearest again).
    expect(s.colonies[0]!.drones).toEqual(raw.colonies[0]!.drones.map((dr) => ({ ...dr, x: dr.x * 2, y: dr.y * 2, rock: null })));
    // Everything else is the v21 save as written.
    // (v23 added the pilot: the default one, checked in pilot.test.ts.)
    // (v25 added the Falserocks' state to `fauna`; v26 the side thrusters to `systems`.)
    const moved = ['schemaVersion', 'ship', 'asteroids', 'sectorRocks', 'colonies', 'encounter', 'scenarios', 'pilot', 'fauna'] as const;
    const rest = (x: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(Object.entries(x).filter(([k]) => !(moved as readonly string[]).includes(k)));
    expect(rest({ ...s, docking: undefined, alliedWing: undefined, legacy: undefined, electives: undefined, livery: undefined, systems: { ...s.systems, strafe: undefined, sigils: undefined, racks: undefined, pilotFire: undefined, volley: undefined, cradle: undefined, shots: undefined, nextShot: undefined }, openedSpots: undefined, spotFees: undefined, hostileLog: undefined, fireModes: undefined, hangar: s.hangar.map((sh) => ({ ...sh, openedSpots: undefined, spotFees: undefined, fireModes: undefined, livery: undefined })), markets: withoutNewListings(s.markets) } as unknown as Record<string, unknown>)).toEqual(rest(raw as unknown as Record<string, unknown>));
    expect({ ...s.encounter, wing: [], scripted: [] }).toEqual({ ...raw.encounter, wing: [], scripted: [] });
    assertInvariants(content, s);
    // It plays on: the convoy runs, the drone works, and a save mid-way round-trips exactly.
    let t = s;
    for (let i = 0; i < 300; i++) t = stepWorld(content, t, HOLD).state;
    assertInvariants(content, t);
    expect(t.colonies[0]!.drones[0]!.rock).not.toBeNull();
    expect(roundTrip(t)).toEqual(t);
  });

  it('lets go of anything that named a rock by id, and moves a hostile and its missile with the ship', () => {
    const fresh = createNewGame(content);
    const rock = fresh.asteroids[5]!;
    const raider = freshEnemy(content.enemies.get('enemy.red-wake.skirmisher')!, 'enemy.instance.1', 400, 50, 0, null, null, null);
    const missile: MissileState = { id: 'missile.1', from: 'player', target: 'enemy.instance.1', x: 120, y: 80, heading: 1, speed: 200, damage: 1000, type: 'explosive', hullPermille: 1000, shieldPermille: 1000, disablePermille: 0, expiresTick: 400, spores: null };
    const v21 = {
      ...fresh,
      schemaVersion: 21,
      pilot: undefined, // v23's field: a v21 save never had it
      docking: undefined, // M7-STATION-PILOT: a docking sequence is never saved
      fauna: { nests: {} }, // v25 added the Falserocks' fields
      openedSpots: undefined, // v28 added the opened extra spots
      spotFees: undefined, // v29 added the fees paid for them
      hostileLog: undefined, fireModes: undefined, // v30 added PIP's log of hostiles fought
      alliedWing: undefined, legacy: undefined, electives: undefined, livery: undefined, // v38 added the allied wing
      tick: 300,
      ship: { ...fresh.ship, x: 100, y: 50, spin: undefined }, // v32 made the turn rate required
      target: rock.id,
      mining: { active: true, accumulator: 300 },
      scanner: { ...fresh.scanner, deep: { target: rock.id, ticks: 10 }, knownRocks: [rock.id] },
      systems: { ...fresh.systems, missiles: [missile], nextMissile: 2, strafe: undefined, sigils: undefined, racks: undefined, pilotFire: undefined, volley: undefined, cradle: undefined, shots: undefined, nextShot: undefined }, // v26 added the side thrusters, v31 the sigils
      encounter: { ...fresh.encounter, enemy: { ...raider, lockTick: undefined, vx: undefined, vy: undefined, spin: undefined, throttle: undefined, strafe: undefined }, nextEnemy: 2 }, // M7-COMBAT-FEEL added lockTick; v36 the hostile's flight state
    } as unknown as Record<string, unknown>;
    const d = decodeSave(envelope(v21, 21), content);
    if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
    const s = d.value.state;
    expect(s.ship).toMatchObject({ x: 200, y: 100 });
    expect(s.target).toBeNull();
    expect(s.mining).toEqual({ active: false, accumulator: 0 });
    expect(s.scanner).toMatchObject({ deep: null, knownRocks: [] });
    expect(s.systems.missiles).toEqual([{ ...missile, x: 220, y: 130 }]);
    expect(s.encounter.enemy).toEqual({ ...raider, x: 500, y: 100 });
    expect(s.asteroids).toEqual(generateSectorRocks(content, DOCK));
    // A target that is not a rock, and a deep scan of something else, are kept.
    const other = decodeSave(envelope({ ...v21, target: 'landmark.patience', mining: { active: false, accumulator: 0 }, scanner: { ...fresh.scanner, deep: { target: 'landmark.patience', ticks: 4 } } }, 21), content);
    expect(other.ok && [other.value.state.target, other.value.state.scanner.deep]).toEqual(['landmark.patience', { target: 'landmark.patience', ticks: 4 }]);
  });

  it('still refuses a broken v21 save: a position that is not a number, rocks for a sector this build does not have', () => {
    const raw = payloadOf(readFileSync(FIXTURE, 'utf8').trim());
    expect(decodeSave(envelope({ ...raw, ship: { ...(raw['ship'] as object), x: 'far' } }, 21), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(envelope({ ...raw, sectorRocks: { ...(raw['sectorRocks'] as object), 'sector.nowhere': { asteroids: [], leftTick: 0 } } }, 21), content)).toMatchObject({ ok: false, code: 'unknown-content' });
    // A v22 save is not migrated again.
    const s = decodeSave(readFileSync(FIXTURE, 'utf8').trim(), content);
    if (!s.ok) throw new Error(s.detail);
    expect(roundTrip(s.value.state)).toEqual(s.value.state);
  });
});
