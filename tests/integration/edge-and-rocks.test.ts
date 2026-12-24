import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EDGE_RECALL, EDGE_WARNING, EventNews } from '../../src/application/event-news.ts';
import { targetInfo } from '../../src/application/hud-views.ts';
import { selectCodexBook } from '../../src/application/menu-views.ts';
import { checksum, decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { selectTarget } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { distanceToAsteroidSurface } from '../../src/domain/commands.ts';
import { EDGE_WALL, edgeBounds, edgeDepth, edgeZone, insideNet, inwardOf, RECALL_MAX_TICKS, warnedFlag } from '../../src/domain/edge.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { createNewGame, generateSectorRocks } from '../../src/domain/new-game.ts';
import { isRich, rockForm, rockLook, ROCK_FORMS, SIZE_CLASS } from '../../src/domain/rock-looks.ts';
import { MAX_DRIFT, MAX_DRIFT_SPEED, stepMeteoroids } from '../../src/domain/rocks.ts';
import type { AsteroidState, GameEvent, GameState } from '../../src/domain/state.ts';
import { arrivalAt, enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, must, openWorld, rawContent, withoutNewListings } from './helpers.ts';

/** Sector edges and meteoroids (M6-WORLD-01, docs/design/world-edges-and-rocks.md). */
const content = bundledContent();
const DOCK = 'sector.anchor.dock-nine';
const SHALE = 'sector.anchor.shale-belt';
const dock = content.sectors.get(DOCK)!;
/** Dock Nine's beacon net (3600 x 2400 since M6-WORLD-SCALE). Places near the edge are measured from it: the band did not grow. */
const W = dock.halfWidth;
const H = dock.halfHeight;
const WEST: FlightInput = { thrust: { x: -1, y: 0 }, brake: false };
const EAST: FlightInput = { thrust: { x: 1, y: 0 }, brake: false };
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const COAST: FlightInput = { thrust: { x: 0, y: 0 }, brake: false };

/** A fresh pilot with the onboarding skipped, put at rest at (x, y) in Dock Nine. */
function at(x: number, y: number, s0: GameState = createNewGame(content)): GameState {
  return { ...s0, tutorial: { ...s0.tutorial, skipped: true }, ship: { x, y, vx: 0, vy: 0, heading: -Math.PI / 2, throttle: 0, spin: 0 } };
}

function run(s0: GameState, input: FlightInput, n: number, events: GameEvent[] = []): GameState {
  let s = s0;
  for (let i = 0; i < n; i++) {
    const out = stepWorld(content, s, input);
    s = out.state;
    events.push(...out.events);
  }
  return s;
}

const roundTrip = (s: GameState): GameState => {
  const d = decodeSave(encodeSave(s, 3, 1), content);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  return d.value.state;
};

const forge = (s: GameState, mutate: (raw: Record<string, unknown>) => void): string => {
  const raw = JSON.parse(JSON.stringify(s)) as Record<string, unknown>;
  // A save never holds a docking sequence (M7-STATION-PILOT): the state's `docking` is not in the save format.
  delete raw['docking'];
  mutate(raw);
  const payload = JSON.stringify(raw);
  return JSON.stringify({ schemaVersion: SAVE_SCHEMA_VERSION, contentVersion: s.contentVersion, revision: 2, savedAtUtcMs: 0, checksum: checksum(payload), payload });
};

function refusal(mutate: (raw: { sectors: { sectors: Record<string, unknown>[] } }) => void): string {
  const raw = rawContent() as unknown as { sectors: { sectors: Record<string, unknown>[] } };
  mutate(raw);
  try {
    loadContent(raw as unknown as RawContent);
    return '';
  } catch (e) {
    return String(e);
  }
}

describe('the wilds band past the beacon net (src/domain/edge.ts)', () => {
  it('every sector has a band a few hundred units deep, its edge closed, and nothing placed in it', () => {
    for (const sector of content.sectors.values()) {
      expect(sector.edge, sector.id).toEqual({ depth: 400, opensWith: null });
      for (const st of sector.stations) expect(insideNet(sector, st.x, st.y, st.collisionRadius), st.id).toBe(true);
      for (const g of sector.gates) expect(insideNet(sector, g.x, g.y, 30), g.id).toBe(true);
      for (const l of sector.landmarks) expect(insideNet(sector, l.x, l.y, l.collisionRadius), l.id).toBe(true);
      for (const c of sector.contacts) expect(insideNet(sector, c.x, c.y, c.collisionRadius), c.id).toBe(true);
      for (const h of sector.hazards) expect(insideNet(sector, h.x, h.y, h.radius), h.id).toBe(true);
      // Generated rocks too: every one inside the net.
      for (const r of generateSectorRocks(content, sector.id)) expect(insideNet(sector, r.x, r.y, r.radius), `${sector.id} ${r.id}`).toBe(true);
    }
  });

  it('the loader refuses content in the band, an open edge (wild zones are not built) and a band out of range', () => {
    const inBand = refusal((raw) => {
      const d = raw.sectors.sectors.find((x) => x['id'] === DOCK)!;
      (d['stations'] as { x: number }[])[0]!.x = W - 10;
      (d['landmarks'] as { y: number }[])[0]!.y = -H - 50;
    });
    expect(inBand).toMatch(/station\.anchor\.dock-nine: reaches past the beacon net of sector\.anchor\.dock-nine into the wilds band/);
    expect(inBand).toMatch(/landmark\.[a-z0-9.-]+: reaches past the beacon net/);
    const open = refusal((raw) => {
      raw.sectors.sectors.find((x) => x['id'] === DOCK)!['edge'] = { depth: 400, opensWith: 'mission.flag.wild' };
    });
    expect(open).toMatch(/sector\.anchor\.dock-nine: edge\.opensWith is reserved for wild zones/);
    expect(refusal((raw) => { raw.sectors.sectors[0]!['edge'] = { depth: 50, opensWith: null }; })).not.toBe('');
    expect(refusal((raw) => { raw.sectors.sectors[0]!['edge'] = { depth: 400.5, opensWith: null }; })).not.toBe('');
    expect(refusal((raw) => { delete raw.sectors.sectors[0]!['edge']; })).not.toBe('');
    expect(refusal(() => undefined)).toBe('');
  });

  it('measures depth past the net by the deeper axis, and points back inside from sides and corners', () => {
    expect(edgeDepth(dock, 0, 0)).toBeLessThan(0);
    expect(W).toBe(3600);
    expect(H).toBe(2400);
    expect(edgeDepth(dock, -W - 100, 0)).toBe(100);
    expect(edgeDepth(dock, W + 50, H + 300)).toBe(300);
    expect(edgeZone(dock, -W + 1, 0)).toBe('net');
    expect(edgeZone(dock, -W - 1, 0)).toBe('band');
    expect(edgeZone(dock, -W - 400, 0)).toBe('limit');
    expect(inwardOf(dock, -W - 300, 0)).toEqual({ x: 1, y: 0 });
    const corner = inwardOf(dock, W + 300, H + 300);
    expect(corner.x).toBeLessThan(0);
    expect(corner.y).toBeLessThan(0);
    expect(edgeBounds(dock)).toEqual({ halfWidth: 3600 + 400 + EDGE_WALL, halfHeight: 2400 + 400 + EDGE_WALL });
  });

  it('PIP warns once per sector on the way out, the autopilot turns the ship back at the limit and hands the helm back halfway in', () => {
    const news = new EventNews(content);
    const told: { text: string; category: string }[] = [];
    let s = at(-W + 100, 1200);
    const events: GameEvent[] = [];
    let deepest = -Infinity;
    let recallAt = -1;
    let releasedAt = -1;
    // Hold the stick hard west the whole way: the pilot never lets go.
    for (let i = 0; i < 30 * 20; i++) {
      const out = stepWorld(content, s, WEST);
      s = out.state;
      events.push(...out.events);
      for (const n of news.read(s, out.events, false)) told.push({ text: n.text, category: n.category });
      deepest = Math.max(deepest, edgeDepth(dock, s.ship.x, s.ship.y));
      if (recallAt < 0 && out.events.some((e) => e.type === 'EdgeRecall')) recallAt = i;
      if (releasedAt < 0 && out.events.some((e) => e.type === 'EdgeReleased')) releasedAt = i;
    }
    expect(events.filter((e) => e.type === 'EdgeEntered')[0]).toEqual({ type: 'EdgeEntered', sector: DOCK, first: true });
    expect(s.flags[warnedFlag(DOCK)]).toBe(true);
    expect(told.filter((t) => t.text === EDGE_WARNING)).toEqual([{ text: EDGE_WARNING, category: 'system' }]);
    expect(recallAt).toBeGreaterThan(0);
    expect(told.some((t) => EDGE_RECALL.includes(t.text) && t.category === 'system')).toBe(true);
    // It never got past the limit by more than its braking distance, and never near the wall.
    expect(deepest).toBeGreaterThanOrEqual(400);
    expect(deepest).toBeLessThan(400 + EDGE_WALL - 20);
    expect(releasedAt).toBeGreaterThan(recallAt);
    // Back in the pilot's hands, still pushing west: it goes out again, and the warning is not repeated.
    const entries = events.filter((e) => e.type === 'EdgeEntered');
    expect(entries.every((e, i) => i === 0 || (e.type === 'EdgeEntered' && !e.first))).toBe(true);
    expect(events.filter((e) => e.type === 'EdgeRecall').length).toBeGreaterThanOrEqual(2);
    assertInvariants(content, s);
  });

  it('while the autopilot has the helm the stick does nothing; it ends inside, and a jump ends it too', () => {
    let s = at(-W - 350, 600);
    s = { ...s, ship: { ...s.ship, vx: -110 } };
    const events: GameEvent[] = [];
    s = run(s, WEST, 15, events);
    expect(s.edgeRecall).not.toBeNull();
    // The same ticks with the stick east or west: identical while it has the helm.
    const a = run(s, WEST, 20);
    const b = run(s, EAST, 20);
    expect(a.ship).toEqual(b.ship);
    expect(a.edgeRecall).toBe(s.edgeRecall);
    // It flies itself back to halfway into the band, then hands back.
    const back: GameEvent[] = [];
    const c = run(s, COAST, 30 * 10, back);
    expect(c.edgeRecall).toBeNull();
    expect(back.some((e) => e.type === 'EdgeReleased')).toBe(true);
    expect(edgeDepth(dock, c.ship.x, c.ship.y)).toBeLessThanOrEqual(200 + 5);
    // It never holds on for ever: RECALL_MAX_TICKS is a ceiling.
    expect(RECALL_MAX_TICKS).toBe(600);
    // A sector change hands the helm back at once.
    const shale = arrivalAt(content, SHALE, 'gate.shale.anchor');
    const jumped = enterSector(content, openWorld(s), SHALE, shale.x, shale.y, shale.heading, []);
    expect(jumped.edgeRecall).toBeNull();
  });

  it('is deterministic and survives a save in the middle of a recall', () => {
    let s = at(-W - 300, 0);
    s = { ...s, ship: { ...s.ship, vx: -120 } };
    s = run(s, WEST, 45);
    expect(s.edgeRecall).not.toBeNull();
    const back = roundTrip(s);
    expect(back).toEqual(s);
    expect(run(back, WEST, 200)).toEqual(run(s, WEST, 200));
    expect(run(at(-W + 100, 0), WEST, 400)).toEqual(run(at(-W + 100, 0), WEST, 400));
  });

  it('refuses a save whose autopilot took the helm in the future', () => {
    const s = run(at(0, 600), HOLD, 5);
    expect(decodeSave(forge(s, (raw) => (raw['edgeRecall'] = s.tick + 10)), content)).toMatchObject({ ok: false, code: 'invalid' });
    expect(decodeSave(forge(s, (raw) => (raw['edgeRecall'] = -1)), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(forge(s, (raw) => (raw['edgeRecall'] = 'soon')), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(forge(s, (raw) => delete raw['edgeRecall']), content)).toMatchObject({ ok: false, code: 'corrupt' });
  });

  it('a v20 save written by the d5b5b8b build (coasting at the Shale Belt\'s old west wall) loads with the helm free and flies on into the band', () => {
    const text = readFileSync('tests/fixtures/save-v20-shale-west-edge-coasting.json', 'utf8').trim();
    const raw = JSON.parse(JSON.parse(text).payload) as Record<string, unknown>;
    expect(raw['schemaVersion']).toBe(20);
    expect(raw['edgeRecall']).toBeUndefined();
    const d = decodeSave(text, content);
    if (!d.ok) throw new Error(d.detail);
    const s = d.value.state;
    expect(s.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(s.edgeRecall).toBeNull();
    // v22 (M6-WORLD-SCALE) doubled the sector: the ship is at the same place in it, the rocks are the doubled field.
    // (v32 gives it a turn rate of 0, at rest: a v20 save never held one.)
    const ship = raw['ship'] as GameState['ship'];
    expect(s.ship).toEqual({ ...ship, x: ship.x * 2, y: ship.y * 2, spin: 0 });
    expect(s.asteroids).toEqual(generateSectorRocks(content, SHALE));
    expect(s.sectorRocks).toEqual({ [DOCK]: { asteroids: generateSectorRocks(content, DOCK), leftTick: (raw['sectorRocks'] as GameState['sectorRocks'])[DOCK]!.leftTick } });
    // Everything else is the v20 save as written.
    expect({ ...s, docking: undefined, schemaVersion: 20, alliedWing: undefined, legacy: undefined, electives: undefined, livery: undefined, edgeRecall: undefined, pilot: undefined, ship, asteroids: raw['asteroids'], sectorRocks: raw['sectorRocks'], fauna: raw['fauna'], systems: { ...s.systems, strafe: undefined, sigils: undefined, racks: undefined, pilotFire: undefined, volley: undefined, cradle: undefined, shots: undefined, nextShot: undefined }, openedSpots: undefined, spotFees: undefined, hostileLog: undefined, fireModes: undefined, hangar: s.hangar.map((sh) => ({ ...sh, openedSpots: undefined, spotFees: undefined, fireModes: undefined, livery: undefined })), markets: withoutNewListings(s.markets) }).toEqual(raw);
    expect(s.asteroids.every((a) => a.loose === undefined)).toBe(true);
    // Its old wall (then at -2600, now -5200) is gone: it coasts on past it and PIP speaks up. Twice the distance to
    // the edge at the same speed: twice the ticks (60 before the sector doubled).
    const shale = content.sectors.get(SHALE)!;
    const events: GameEvent[] = [];
    const after = run(s, WEST, 120, events);
    expect(after.ship.x).toBeLessThan(-shale.halfWidth);
    expect(events).toContainEqual({ type: 'EdgeEntered', sector: SHALE, first: true });
    assertInvariants(content, after);
    expect(roundTrip(after)).toEqual(after);
  });
});

/** The nearest meteoroid (small rock) to a point in the current sector, with room around it. */
function lonelyMeteoroid(s: GameState): AsteroidState {
  const free = (a: AsteroidState): boolean => s.asteroids.every((b) => b.id === a.id || Math.hypot(b.x - a.x, b.y - a.y) > 160);
  const rock = s.asteroids.find((a) => a.kind === 'small' && free(a) && Math.hypot(a.x - s.ship.x, a.y - s.ship.y) > 300);
  if (!rock) throw new Error('no lonely meteoroid');
  return rock;
}

describe('meteoroids knock loose and drift home (src/domain/rocks.ts)', () => {
  it('a meteoroid hit at speed is knocked along the ship\'s line, drifts, comes back to the exact same spot and settles', () => {
    const s0 = at(0, 600);
    const rock = lonelyMeteoroid(s0);
    // Start 80 units east of it, moving west at 100.
    let s: GameState = { ...s0, ship: { x: rock.x + 80, y: rock.y, vx: -100, vy: 0, heading: -Math.PI / 2, throttle: 0, spin: 0 } };
    const events: GameEvent[] = [];
    s = run(s, COAST, 30, events);
    const bump = events.find((e) => e.type === 'RockBumped');
    expect(bump).toMatchObject({ type: 'RockBumped', asteroid: rock.id });
    let r = s.asteroids.find((a) => a.id === rock.id)!;
    expect(r.loose).toBeDefined();
    expect(r.loose!.hx).toBe(rock.x);
    expect(r.loose!.hy).toBe(rock.y);
    expect(r.x).toBeLessThan(rock.x - 20);
    // The ship lost a little of its speed (it is far heavier), not all of it.
    expect(Math.abs(s.ship.vx)).toBeGreaterThan(50);
    expect(Math.abs(s.ship.vx)).toBeLessThan(100);
    // Fly away north and let it settle.
    let farthest = 0;
    let settledAt = -1;
    for (let i = 0; i < 30 * 30 && settledAt < 0; i++) {
      s = stepWorld(content, s, i < 30 ? { thrust: { x: 0, y: -1 }, brake: false } : HOLD).state;
      r = s.asteroids.find((a) => a.id === rock.id)!;
      if (r.loose) farthest = Math.max(farthest, Math.hypot(r.x - r.loose.hx, r.y - r.loose.hy));
      else settledAt = i;
    }
    expect(farthest).toBeGreaterThan(30);
    expect(farthest).toBeLessThanOrEqual(MAX_DRIFT);
    expect(settledAt).toBeGreaterThan(30 * 3);
    expect(settledAt).toBeLessThan(30 * 20);
    expect(r).toEqual(rock);
    assertInvariants(content, s);
  });

  it('boulders and rocks stay put: the ship stops against them as before', () => {
    const s0 = at(0, 600);
    const big = s0.asteroids.find((a) => a.kind !== 'small' && s0.asteroids.every((b) => b.id === a.id || Math.hypot(b.x - a.x, b.y - a.y) > 160))!;
    const events: GameEvent[] = [];
    const s = run({ ...s0, ship: { x: big.x + 80, y: big.y, vx: -100, vy: 0, heading: -Math.PI / 2, throttle: 0, spin: 0 } }, COAST, 30, events);
    expect(events.some((e) => e.type === 'RockBumped')).toBe(false);
    expect(s.asteroids.find((a) => a.id === big.id)).toEqual(big);
    expect(Math.hypot(s.ship.x - big.x, s.ship.y - big.y)).toBeGreaterThanOrEqual(big.radius + content.hulls.get(s.hullId)!.collisionRadius - 0.001);
  });

  it('a pushed meteoroid gives only so far, then holds like a boulder', () => {
    const a: AsteroidState = { id: 'm', kind: 'small', x: 0, y: 0, radius: 9, resource: 'resource.ferrite-ore', initialYield: 10, remaining: 10 };
    let rocks: readonly AsteroidState[] = [a];
    let ship = { x: 30, y: 0, vx: -80, vy: 0, heading: 0, throttle: 0 };
    for (let i = 0; i < 30 * 8; i++) {
      ship = { ...ship, x: ship.x - 80 / 30, vx: -80 };
      const out = stepMeteoroids(rocks, [], ship, 12, []);
      rocks = out.asteroids;
      ship = out.ship!;
      const r = rocks[0]!;
      expect(Math.hypot(r.x - 0, r.y - 0)).toBeLessThanOrEqual(MAX_DRIFT + 0.001);
      if (r.loose) expect(Math.hypot(r.loose.vx, r.loose.vy)).toBeLessThanOrEqual(MAX_DRIFT_SPEED + 0.001);
    }
    // A ship at rest between a meteoroid and its home never traps it: it passes beneath the hull and settles home.
    let back: readonly AsteroidState[] = [{ ...a, x: -80, loose: { hx: 0, hy: 0, vx: 0, vy: 0 } }];
    const parked = { x: -40, y: 0, vx: 0, vy: 0, heading: 0, throttle: 0 };
    for (let i = 0; i < 30 * 30 && back[0]!.loose !== undefined; i++) back = stepMeteoroids(back, [], parked, 12, []).asteroids;
    expect(back[0]).toEqual(a);
    // Quiet sectors cost nothing: no loose rock and no ship gives back the same array.
    const quiet = [a];
    expect(stepMeteoroids(quiet, [], null, 12, []).asteroids).toBe(quiet);
  });

  it('is deterministic, survives a save mid-drift, settles when the sector is left, and refuses bad drift in a save', () => {
    const s0 = at(0, 600);
    const rock = lonelyMeteoroid(s0);
    let s: GameState = { ...s0, ship: { x: rock.x + 60, y: rock.y + 3, vx: -120, vy: 0, heading: -Math.PI / 2, throttle: 0, spin: 0 } };
    s = run(s, COAST, 20);
    const loose = s.asteroids.find((a) => a.id === rock.id)!;
    expect(loose.loose).toBeDefined();
    const back = roundTrip(s);
    expect(back).toEqual(s);
    expect(run(back, HOLD, 120)).toEqual(run(s, HOLD, 120));
    // Leaving the sector puts every meteoroid home.
    const shale = arrivalAt(content, SHALE, 'gate.shale.anchor');
    const left = enterSector(content, openWorld(s), SHALE, shale.x, shale.y, shale.heading, []);
    expect(left.sectorRocks[DOCK]!.asteroids.find((a) => a.id === rock.id)).toEqual(rock);
    // Bad drift is refused.
    const i = s.asteroids.findIndex((a) => a.id === rock.id);
    const big = s.asteroids.findIndex((a) => a.kind === 'large');
    const rocksOf = (raw: Record<string, unknown>): Record<string, unknown>[] => raw['asteroids'] as Record<string, unknown>[];
    expect(decodeSave(forge(s, (raw) => { rocksOf(raw)[big]!['loose'] = { hx: 0, hy: 0, vx: 0, vy: 0 }; }), content)).toMatchObject({ ok: false });
    expect(decodeSave(forge(s, (raw) => { (rocksOf(raw)[i]!['loose'] as Record<string, number>)['hx'] = loose.x + 500; }), content)).toMatchObject({ ok: false, code: 'invalid' });
    expect(decodeSave(forge(s, (raw) => { (rocksOf(raw)[i]!['loose'] as Record<string, number>)['vx'] = 900; }), content)).toMatchObject({ ok: false, code: 'invalid' });
    expect(decodeSave(forge(s, (raw) => { (rocksOf(raw)[i]!['loose'] as Record<string, unknown>)['vx'] = 'fast'; }), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(forge(s, (raw) => { (rocksOf(raw)[i]!['loose'] as Record<string, unknown>)['spin'] = 1; }), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(forge(s, (raw) => { rocksOf(raw)[i]!['loose'] = null; }), content)).toMatchObject({ ok: false, code: 'corrupt' });
  });

  it('the mining range follows a drifting meteoroid', () => {
    let s = at(0, 600);
    const rock = lonelyMeteoroid(s);
    s = { ...s, ship: { x: rock.x + 40, y: rock.y, vx: 0, vy: 0, heading: -Math.PI / 2, throttle: 0, spin: 0 } };
    s = must(content, s, { type: 'SelectTarget', target: rock.id });
    s = must(content, s, { type: 'StartMining' });
    // Knock it while cutting, then back off east: the reach is measured to where it is now, not where it lives.
    s = { ...s, ship: { ...s.ship, vx: -150 } };
    const events: GameEvent[] = [];
    s = run(s, HOLD, 12, events);
    expect(events.some((e) => e.type === 'RockBumped')).toBe(true);
    const r = s.asteroids.find((a) => a.id === rock.id)!;
    expect(r.loose).toBeDefined();
    expect(distanceToAsteroidSurface(s, rock.id)).toBe(Math.hypot(s.ship.x - r.x, s.ship.y - r.y) - r.radius);
    expect(selectTarget(content, s)!.x).toBe(r.x);
    run(s, EAST, 40, events);
    expect(events).toContainEqual({ type: 'MiningStopped', reason: 'out-of-range' });
  });
});

describe('the rock look rule (src/domain/rock-looks.ts)', () => {
  it('names the size classes as the design does, and picks forms from the sector seed without moving any rock', () => {
    expect(SIZE_CLASS).toEqual({ large: 'boulder', medium: 'rock', small: 'meteoroid' });
    for (const sector of content.sectors.values()) {
      const rocks = generateSectorRocks(content, sector.id);
      const forms = new Set(rocks.map((r) => rockForm(sector, r.id)));
      if (rocks.length >= 30) expect(forms.size, sector.id).toBe(ROCK_FORMS.length);
      for (const r of rocks) {
        const look = rockLook(content, sector.id, r);
        expect(look).toEqual(rockLook(content, sector.id, r));
        // The false moon (M6-FAUNA-MIMIC) is drawn as a moonlet of its crust.
        if (r.id === 'asteroid.false-moon') {
          expect(look.sprite).toBe(`${content.resources.get(r.resource)!.asteroidSprite}.moonlet`);
          continue;
        }
        expect(look.sprite).toMatch(/^asteroid\.[a-z]+\.(small|medium|large)(-[bc])?(-rich)?$/);
        expect(look.sprite.startsWith(`${content.resources.get(r.resource)!.asteroidSprite}.${r.kind}`)).toBe(true);
      }
    }
    // Copper has its own look now, not ferrite's.
    expect(content.resources.get('resource.copper-ore')!.asteroidSprite).toBe('asteroid.copper');
  });

  it('a rock is rich at half again the usual yield for its size in its sector, and rich clusters read rich', () => {
    const shale = content.sectors.get(SHALE)!;
    // Shale field: yield 30–80, so a medium rock's usual is 55 and rich starts at 82.5.
    expect(isRich(shale, { kind: 'medium', initialYield: 82 })).toBe(false);
    expect(isRich(shale, { kind: 'medium', initialYield: 83 })).toBe(true);
    expect(isRich(shale, { kind: 'large', initialYield: 131 })).toBe(false);
    expect(isRich(shale, { kind: 'large', initialYield: 132 })).toBe(true);
    expect(isRich(shale, { kind: 'small', initialYield: 50 })).toBe(true);
    const rocks = generateSectorRocks(content, SHALE);
    const copper = shale.field.clusters.find((c) => c.id === 'cluster.copper-seam')!;
    const inSeam = rocks.filter((r) => Math.hypot(r.x - copper.x, r.y - copper.y) <= copper.radius && r.resource === 'resource.copper-ore');
    const richShare = inSeam.filter((r) => isRich(shale, r)).length / inSeam.length;
    const field = rocks.filter((r) => Math.hypot(r.x - copper.x, r.y - copper.y) > copper.radius + 100);
    const fieldShare = field.filter((r) => isRich(shale, r)).length / field.length;
    expect(richShare).toBeGreaterThan(0.5);
    expect(fieldShare).toBeLessThan(0.25);
  });

  it('the Codex has a Rocks page: how to read a rock, then each resource whose rocks you have flown among', () => {
    const s = createNewGame(content);
    const rocks = selectCodexBook(content, s).find((t) => t.tab === 'rocks')!;
    expect(rocks.entries[0]).toMatchObject({ id: 'rocks.reading', name: 'Reading a rock' });
    expect(rocks.entries[0]!.facts.map((f) => f.text).join(' ')).toMatch(/Boulder.*Rock.*Meteoroid.*bright lode/);
    const here = new Set([...dock.field.resources.map((r) => r.resource), ...dock.fixedAsteroids.map((a) => a.resource), ...dock.field.clusters.flatMap((c) => c.resources.map((r) => r.resource))]);
    expect(new Set(rocks.entries.slice(1).map((e) => e.id))).toEqual(here);
    expect(rocks.unknown).toBeGreaterThan(0);
    for (const e of rocks.entries.slice(1)) expect(e.sprite).toBe(`${content.resources.get(e.id)!.asteroidSprite}.medium`);
    // Flying the Shale Belt adds copper (its own look).
    const shale = arrivalAt(content, SHALE, 'gate.shale.anchor');
    const there = enterSector(content, openWorld(s), SHALE, shale.x, shale.y, shale.heading, []);
    const copper = selectCodexBook(content, there).find((t) => t.tab === 'rocks')!.entries.find((e) => e.id === 'resource.copper-ore')!;
    expect(copper).toMatchObject({ kind: 'Asteroid · tough: cuts at 80% of the usual rate', badge: '80%', sprite: 'asteroid.copper.medium' });
  });

  it('the target card names the size class and the info panel reads the look out', () => {
    let s = at(0, 600);
    const rock = lonelyMeteoroid(s);
    s = must(content, s, { type: 'SelectTarget', target: rock.id });
    const t = selectTarget(content, s)!;
    const look = rockLook(content, DOCK, rock);
    expect(t.name).toBe(look.rich ? 'Rich meteoroid' : 'Meteoroid');
    expect(t.sprite).toBe(look.sprite);
    const lines = targetInfo(t).lines.map((l) => l.text);
    expect(lines).toContain('Meteoroid: a small load; a bump knocks it loose and it drifts home again');
    expect(lines).toContain('Cuts at the full rate');
    const boulder = s.asteroids.find((a) => a.kind === 'large')!;
    const b = selectTarget(content, must(content, s, { type: 'SelectTarget', target: boulder.id }))!;
    expect(b.name).toMatch(/^(Boulder|Rich boulder)$/);
  });
});
