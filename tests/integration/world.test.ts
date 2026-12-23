import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, JUMP_RANGE } from '../../src/domain/commands.ts';
import { generateSectorRocks, createNewGame } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { rocksIn, SECTOR_REFRESH_TICKS } from '../../src/domain/world.ts';
import { SCANNER_RANGE } from '../../src/domain/world-step.ts';
import { courseWaypoint, gateRoute, isVisited, selectReachMap, selectSectorMap, selectSystemMap } from '../../src/application/navigation.ts';
import { assertInvariants, cmd, flyTo, must, steps, openWorld } from './helpers.ts';

const content = bundledContent();
const DOCK = 'sector.anchor.dock-nine';
const SHALE = 'sector.anchor.shale-belt';
const HOLLOW = 'sector.anchor.hollow-17';
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
const sectors = [...content.sectors.values()];
const gate = (sector: string, id: string) => content.sectors.get(sector)!.gates.find((g) => g.id === id)!;

function atGate(s: GameState, gateId: string): GameState {
  const g = gate(s.sectorId, gateId);
  return flyTo(content, s, g.x, g.y, JUMP_RANGE - 25);
}

function inShale(): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  s = atGate(s, 'gate.dock-nine.shale');
  return must(content, s, { type: 'Jump', gate: 'gate.dock-nine.shale' });
}

describe('the Anchor system', () => {
  it('has three large sectors joined by two-way gates, all placed on the system map', () => {
    const anchor = content.systems.get('system.anchor')!;
    expect(anchor.sectors.map((x) => x.sector)).toEqual([DOCK, SHALE, HOLLOW]);
    for (const s of sectors) {
      expect(s.halfWidth * s.halfHeight * 4, s.id).toBeGreaterThanOrEqual(3600 * 2400);
      for (const g of s.gates) expect(gate(g.to.sector, g.to.gate).to).toEqual({ sector: s.id, gate: g.id });
    }
    expect(content.systems.size).toBe(8);
    expect(content.systemLinks.length).toBe(10);
  });

  it('each sector is generated the same way every time, with authored clusters, and keeps clear of gates and landmarks', () => {
    for (const s of sectors) {
      const rocks = generateSectorRocks(content, s.id);
      expect(generateSectorRocks(content, s.id)).toEqual(rocks);
      expect(rocks.length, s.id).toBeGreaterThanOrEqual(Math.floor((s.field.count + s.field.clusters.reduce((n, c) => n + c.count, 0)) * 0.9));
      for (const c of s.field.clusters) {
        const inside = rocks.filter((r) => Math.hypot(r.x - c.x, r.y - c.y) <= c.radius + 20);
        expect(inside.length, c.id).toBeGreaterThanOrEqual(Math.floor(c.count * 0.8));
      }
      for (const r of rocks) {
        expect(Math.abs(r.x) + r.radius).toBeLessThanOrEqual(s.halfWidth);
        for (const g of s.gates) expect(Math.hypot(r.x - g.x, r.y - g.y), `${r.id} near ${g.id}`).toBeGreaterThan(70);
      }
    }
  });
});

describe('jumping between sectors', () => {
  it('needs the ship inside the gate ring, undocked', () => {
    const s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    expect(applyCommand(content, s, cmd({ type: 'Jump', gate: 'gate.dock-nine.shale' }))).toMatchObject({ ok: false, code: 'out-of-range' });
    expect(applyCommand(content, s, cmd({ type: 'Jump', gate: 'gate.shale.anchor' }))).toMatchObject({ ok: false, code: 'unknown-gate' });
  });

  it('arrives just inside the far gate, keeps cargo, credits and fit, and parks the old sector', () => {
    let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    s = { ...s, cargo: { 'resource.ferrite-ore': 12 }, asteroids: s.asteroids.map((a, i) => (i === 0 ? { ...a, remaining: 5 } : a)) };
    s = atGate(s, 'gate.dock-nine.shale');
    const events: GameEvent[] = [];
    const r = applyCommand(content, s, cmd({ type: 'Jump', gate: 'gate.dock-nine.shale' }));
    if (!r.ok) throw new Error(r.detail);
    events.push(...r.value.events);
    const after = r.value.state;
    expect(after.sectorId).toBe(SHALE);
    const far = gate(SHALE, 'gate.shale.anchor');
    expect(Math.hypot(after.ship.x - far.x, after.ship.y - far.y)).toBeCloseTo(90, 5);
    expect(after.ship).toMatchObject({ vx: 0, vy: 0 });
    expect(after.cargo).toEqual(s.cargo);
    expect(after.credits).toBe(s.credits);
    expect(after.fit).toEqual(s.fit);
    expect(after.asteroids).toEqual(generateSectorRocks(content, SHALE));
    expect(after.sectorRocks[DOCK]!.asteroids[0]!.remaining).toBe(5);
    expect(after.flags[`visited.${SHALE}`]).toBe(true);
    expect(events).toContainEqual({ type: 'SectorChanged', from: DOCK, to: SHALE });
    assertInvariants(content, after);
  });

  it('coming back finds rocks as left; after a long absence they have grown back', () => {
    let s = inShale();
    s = { ...s, asteroids: s.asteroids.map((a, i) => (i < 3 ? { ...a, remaining: 0 } : a)) };
    s = atGate(s, 'gate.shale.anchor');
    s = must(content, s, { type: 'Jump', gate: 'gate.shale.anchor' });
    s = atGate(s, 'gate.dock-nine.shale');
    let back = must(content, s, { type: 'Jump', gate: 'gate.dock-nine.shale' });
    expect(back.asteroids.slice(0, 3).map((a) => a.remaining)).toEqual([0, 0, 0]);
    // Leave again and stay away long enough.
    back = atGate(back, 'gate.shale.anchor');
    back = must(content, back, { type: 'Jump', gate: 'gate.shale.anchor' });
    back = { ...back, tick: back.tick + SECTOR_REFRESH_TICKS };
    back = atGate(back, 'gate.dock-nine.shale');
    back = must(content, back, { type: 'Jump', gate: 'gate.dock-nine.shale' });
    expect(back.asteroids.slice(0, 3).every((a) => a.remaining === a.initialYield)).toBe(true);
  });

  it('a pirate does not follow through a gate; mining, firing and targets stop', () => {
    let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    s = atGate(s, 'gate.dock-nine.shale');
    s = { ...s, encounter: { ...s.encounter, nextSpawnTick: s.tick + 1 } };
    s = steps(content, s, HOLD, 2);
    expect(s.encounter.enemy).not.toBeNull();
    s = must(content, s, { type: 'SetFiring', firing: true });
    const r = applyCommand(content, s, cmd({ type: 'Jump', gate: 'gate.dock-nine.shale' }));
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.state).toMatchObject({ target: null, encounter: { enemy: null }, combat: { firing: false }, mining: { active: false } });
    expect(r.value.events).toContainEqual(expect.objectContaining({ type: 'EnemyLeft', reason: 'broke-off' }));
  });
});

describe('exploration', () => {
  it('charts a landmark the first time the passive scanner reaches it, once', () => {
    let s = inShale();
    const skiff = content.sectors.get(SHALE)!.landmarks.find((l) => l.id === 'landmark.red-skiff')!;
    expect(s.flags['seen.landmark.red-skiff']).toBeUndefined();
    const events: GameEvent[] = [];
    for (let i = 0; i < 3000 && !s.flags['seen.landmark.red-skiff']; i++) {
      const dx = skiff.x - s.ship.x;
      const dy = skiff.y - s.ship.y;
      const d = Math.hypot(dx, dy);
      const out = applyCommand(content, s, cmd({ type: 'StopMining' }));
      if (out.ok) s = out.value.state;
      s = steps(content, s, { thrust: { x: dx / d, y: dy / d }, brake: false }, 1, events);
    }
    expect(Math.hypot(s.ship.x - skiff.x, s.ship.y - skiff.y)).toBeLessThanOrEqual(SCANNER_RANGE + 5);
    expect(events.filter((e) => e.type === 'Discovered' && e.landmark === skiff.id).length).toBe(1);
  });

  it('salvage pays once, needs range and cargo space, and is atomic', () => {
    let s = inShale();
    const kettle = content.sectors.get(SHALE)!.landmarks.find((l) => l.id === 'landmark.kettle')!;
    s = flyTo(content, s, kettle.x, kettle.y, 50);
    const full = { ...s, cargo: { 'resource.ferrite-ore': 40 } };
    expect(applyCommand(content, full, cmd({ type: 'Salvage', landmark: kettle.id }))).toMatchObject({ ok: false, code: 'cargo-full' });
    const credits = s.credits;
    s = must(content, s, { type: 'Salvage', landmark: kettle.id });
    expect(s.credits).toBe(credits + 80);
    expect(s.cargo).toEqual({ 'resource.silicate': 20 });
    expect(applyCommand(content, s, cmd({ type: 'Salvage', landmark: kettle.id }))).toMatchObject({ ok: false, code: 'already-salvaged' });
    const far = flyTo(content, s, kettle.x + 600, kettle.y, 20);
    expect(applyCommand(content, far, cmd({ type: 'Salvage', landmark: 'landmark.red-skiff' })).ok).toBe(false);
    assertInvariants(content, s);
  });

  it('Hollow-17 itself is solid', () => {
    let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    s = atGate(s, 'gate.dock-nine.hollow');
    s = must(content, s, { type: 'Jump', gate: 'gate.dock-nine.hollow' });
    const hab = content.sectors.get(HOLLOW)!.landmarks.find((l) => l.id === 'landmark.hollow-17')!;
    s = steps(content, flyTo(content, s, hab.x, hab.y, hab.collisionRadius + 40), { thrust: { x: (hab.x - s.ship.x) / 1000, y: (hab.y - s.ship.y) / 1000 }, brake: false }, 300);
    expect(Math.hypot(s.ship.x - hab.x, s.ship.y - hab.y)).toBeGreaterThanOrEqual(hab.collisionRadius + 14 - 1e-6);
  });
});

describe('the colony keeps working while you are away', () => {
  it("drones mine the home sector's rocks while the player is in another sector", () => {
    const site = content.sectors.get(DOCK)!.claimSites[0]!;
    let s = flyTo(content, must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' }), site.x, site.y, site.manageRadius - 25);
    s = { ...s, credits: 10_000 };
    s = must(content, s, { type: 'Claim', site: site.id });
    s = { ...s, colonies: [{ ...s.colonies[0]!, storage: { 'resource.ferrite-plates': 6 } }] };
    s = must(content, s, { type: 'Build', def: 'building.industry.drone-bay', socket: 0 });
    s = must(content, s, { type: 'BuyDrone', def: 'drone.mining.mk1' });
    s = must(content, s, { type: 'AssignDrone', drone: 'drone.instance.1', task: { kind: 'mine', resource: 'resource.ferrite-ore' } });
    s = atGate(s, 'gate.dock-nine.shale');
    s = must(content, s, { type: 'Jump', gate: 'gate.dock-nine.shale' });
    const homeBefore = rocksIn(content, s, DOCK).reduce((n, a) => n + a.remaining, 0);
    const heldBefore = (s.colonies[0]!.storage['resource.ferrite-ore'] ?? 0) + (s.colonies[0]!.drones[0]!.cargo['resource.ferrite-ore'] ?? 0);
    const shaleBefore = s.asteroids.reduce((n, a) => n + a.remaining, 0);
    s = steps(content, s, HOLD, 120 * 30);
    const homeAfter = rocksIn(content, s, DOCK).reduce((n, a) => n + a.remaining, 0);
    const delivered = s.colonies[0]!.storage['resource.ferrite-ore'] ?? 0;
    const carried = s.colonies[0]!.drones[0]!.cargo['resource.ferrite-ore'] ?? 0;
    expect(homeBefore - homeAfter).toBe(delivered + carried - heldBefore);
    expect(delivered).toBeGreaterThanOrEqual(10);
    expect(s.asteroids.reduce((n, a) => n + a.remaining, 0)).toBe(shaleBefore);
    assertInvariants(content, s);
  });

  it('a ship disabled in a sector without a station is towed to Dock Nine', () => {
    let s = inShale();
    s = { ...s, encounter: { ...s.encounter, nextSpawnTick: s.tick + 1 } };
    s = steps(content, s, HOLD, 2);
    s = { ...s, combat: { ...s.combat, hull: 100, shield: 0 }, encounter: { ...s.encounter, enemy: { ...s.encounter.enemy!, mode: 'attack', cycle: 21, x: s.ship.x + 60, y: s.ship.y } } };
    const events: GameEvent[] = [];
    // (M7-COMBAT-PROJECTILES: and the time for its shot to get there.)
    s = steps(content, s, HOLD, 25, events);
    expect(s.sectorId).toBe(DOCK);
    expect(s.dockedAt).toBe('station.anchor.dock-nine');
    expect(events.some((e) => e.type === 'ShipDisabled')).toBe(true);
    expect(s.sectorRocks[SHALE]).toBeDefined();
    assertInvariants(content, s);
  });
});

describe('saves across sectors', () => {
  it('a world with parked sectors round-trips exactly and rejects inconsistent parking', () => {
    let s = inShale();
    s = steps(content, s, HOLD, 30);
    const d = decodeSave(encodeSave(s, 4, 0), content);
    expect(d.ok && d.value.state).toEqual(s);
    expect(decodeSave(encodeSave({ ...s, sectorRocks: { ...s.sectorRocks, [SHALE]: { asteroids: [], leftTick: 0 } } }, 4, 0), content)).toMatchObject({ ok: false, code: 'invalid' });
    expect(decodeSave(encodeSave({ ...s, sectorRocks: { 'sector.nowhere': { asteroids: [], leftTick: 0 } } }, 4, 0), content)).toMatchObject({ ok: false, code: 'unknown-content' });
  });

  it('v5 (fleet in flight) migrates and can travel; at v22 its rocks are laid out afresh in the doubled sector', () => {
    const decoded = decodeSave(readFileSync('tests/fixtures/save-v5-fleet-in-flight.json', 'utf8').trim(), content);
    if (!decoded.ok) throw new Error(`${decoded.code}: ${decoded.detail}`);
    const s = decoded.value.state;
    expect(s.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(s.sectorRocks).toEqual({});
    // v6..v21 kept its 31 old rocks (one mined out) untouched; v22 (M6-WORLD-SCALE) replaces them with the doubled field.
    expect(s.asteroids).toEqual(generateSectorRocks(content, DOCK));
    expect(s.hangar.map((h) => h.name)).toEqual(['Pipit']);
    let t = atGate(s, 'gate.dock-nine.hollow');
    t = must(content, t, { type: 'Jump', gate: 'gate.dock-nine.hollow' });
    expect(t.sectorId).toBe(HOLLOW);
    // Parked as they were (the colony's drones go on cutting them meanwhile).
    expect(t.sectorRocks[DOCK]!.asteroids.map((a) => [a.id, a.x, a.y])).toEqual(generateSectorRocks(content, DOCK).map((a) => [a.id, a.x, a.y]));
    assertInvariants(content, t);
  });
});

describe('navigation', () => {
  it('routes through gates, and a course points at the next gate until the target sector', () => {
    expect(gateRoute(content, SHALE, HOLLOW)).toEqual(['gate.shale.anchor', 'gate.dock-nine.hollow']);
    expect(gateRoute(content, DOCK, DOCK)).toEqual([]);
    const s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    const hollowStart = content.sectors.get(HOLLOW)!.start;
    const wp = courseWaypoint(content, s, { sector: HOLLOW, x: hollowStart.x, y: hollowStart.y, label: 'Hollow-17' })!;
    const g = gate(DOCK, 'gate.dock-nine.hollow');
    expect(wp).toMatchObject({ x: g.x, y: g.y, viaGate: true, label: 'Hollow-17 via Hollow Gate' });
    const local = courseWaypoint(content, s, { sector: DOCK, x: 100, y: 100, label: 'Here' })!;
    expect(local).toMatchObject({ x: 100, y: 100, viaGate: false });
  });

  it('maps show only what has been charted', () => {
    const s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    expect(isVisited(content, s, DOCK)).toBe(true);
    expect(isVisited(content, s, SHALE)).toBe(false);
    const shale = selectSectorMap(content, s, SHALE);
    expect(shale.rocks).toEqual([]);
    // Three wrecks and caches, two places added when the sector doubled (M6-WORLD-SCALE): Grindstone, the survey stake,
    // and the lane tally buoy (M7-WORLD-05).
    expect(shale.uncharted).toBe(6);
    // Gates are always known (the one home and the Cinder Lane); nothing else until charted.
    expect(shale.places.map((p) => p.kind)).toEqual(['gate', 'gate']);
    const system = selectSystemMap(content, s);
    expect(system.sectors.map((x) => [x.name, x.here, x.visited])).toEqual([['Dock Nine', true, true], ['Shale Belt', false, false], ['Hollow-17', false, false]]);
    expect(system.lanes.length).toBe(2);
    const reach = selectReachMap(content, s);
    expect(reach.systems.filter((x) => x.open).map((x) => x.name)).toEqual(['Anchor', 'Cinder', 'Drift', 'Kepler', 'Pale', 'Nacre', 'Red Meridian', 'Terminus']);
  });
});
