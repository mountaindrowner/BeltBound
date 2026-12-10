import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { awakeRocks, bedsHere, falserockGroup, falserockPlan, falserocksActive, latchedMites, mimicOf, mitesSlowPermille, MOON_ROCK, unfurling } from '../../src/domain/falserocks.ts';
import { createNewGame, generateSectorRocks } from '../../src/domain/new-game.ts';
import { rockLook } from '../../src/domain/rock-looks.ts';
import type { AsteroidState, DroneState, GameEvent, GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { cmd, must, openWorld, rawContent } from './helpers.ts';

/**
 * M6-FAUNA-MIMIC: the Falserocks (src/domain/falserocks.ts). A dormant Lurker is only a rock until a trigger fires
 * (the mining beam, a hover, a colony drone); pebble mites wake in their gravel, latch on, drink heat, slow the ship
 * and drop off fed; the false moon wakes only on its second cut or drones; none of them wake before chapter 2 or in the
 * first field; placement is deterministic; schema 25 round-trips and refuses bad Falserock state.
 */

const content = bundledContent();
const fr = content.fauna.falserocks!;
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
const SECOND = 30;
const SHALE = 'sector.anchor.shale-belt';
const CROWN = 'sector.kepler.ore-crown';
const CH1_DONE = fr.fromMission;

/** A pilot past the tutorial, in `sector` at (x, y), with chapter 1 finished (or not), and no raids due. */
function pilot(sector: string, x: number, y: number, chapter2 = true): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  if (chapter2) s = { ...s, missions: { ...s.missions, completed: [...s.missions.completed, CH1_DONE] } };
  s = enterSector(content, s, sector, x, y, 0, []);
  return { ...s, encounter: { ...s.encounter, nextSpawnTick: null } };
}

function run(s: GameState, ticks: number, events: GameEvent[] = []): GameState {
  let out = s;
  for (let i = 0; i < ticks; i++) {
    const r = stepWorld(content, out, HOLD);
    out = r.state;
    events.push(...r.events);
  }
  return out;
}

/** The first Lurker rock of a sector, and a pilot hovering `gap` units off its surface (on its west side). */
function byLurker(sector: string, gap: number, chapter2 = true): { s: GameState; rock: AsteroidState } {
  const id = [...falserockPlan(content, sector).lurkers][0]!;
  const rock = generateSectorRocks(content, sector).find((a) => a.id === id)!;
  return { s: pilot(sector, rock.x - rock.radius - gap, rock.y, chapter2), rock };
}

const woke = (events: readonly GameEvent[]): Extract<GameEvent, { type: 'FalserockWoke' }>[] => events.filter((e): e is Extract<GameEvent, { type: 'FalserockWoke' }> => e.type === 'FalserockWoke');

describe('Falserocks: placement and the chapter gate', () => {
  it('places Lurkers on large crust rocks and beds in open space, the same every time, never in the first field', () => {
    for (const [sector, want] of fr.sectors) {
      const plan = falserockPlan(content, sector);
      const rocks = generateSectorRocks(content, sector);
      expect(plan.lurkers.size).toBeLessThanOrEqual(want.lurkers);
      for (const id of plan.lurkers) {
        const r = rocks.find((a) => a.id === id)!;
        expect(r.kind).toBe('large');
        expect(r.resource).toBe(fr.crust);
      }
      expect(plan.beds.length).toBe(want.beds);
      for (const b of plan.beds) expect(rocks.some((a) => Math.hypot(a.x - b.x, a.y - b.y) < a.radius + fr.mites.radius * 0.5)).toBe(false);
      // A hash of the sector seed, not a random draw: a second plan from fresh content is identical.
      const again = falserockPlan(loadContent(rawContent()), sector);
      expect([...again.lurkers]).toEqual([...plan.lurkers]);
      expect(again.beds).toEqual(plan.beds);
    }
    expect(fr.sectors.has(content.newGame.sector)).toBe(false);
    expect(falserockPlan(content, content.newGame.sector)).toMatchObject({ beds: [] });
    expect(falserockPlan(content, content.newGame.sector).lurkers.size).toBe(0);
    // Rare early, more common in the wilder systems.
    const count = (prefix: string): number => [...fr.sectors].filter(([id]) => id.startsWith(prefix)).reduce((n, [, w]) => n + w.lurkers + w.beds, 0);
    expect(count('sector.anchor.')).toBeLessThan(count('sector.kepler.'));
    expect(count('sector.anchor.')).toBeLessThan(count('sector.pale.'));
  });

  it('puts the false moon in its own clear space in the Ore Crown, after every field rock, drawn as a moonlet', () => {
    const rocks = generateSectorRocks(content, CROWN);
    const moon = rocks[rocks.length - 1]!;
    expect(moon).toMatchObject({ id: MOON_ROCK, x: fr.moon!.x, y: fr.moon!.y, radius: fr.moon!.radius, resource: fr.crust, remaining: fr.moon!.yield });
    for (const a of rocks.slice(0, -1)) expect(Math.hypot(a.x - moon.x, a.y - moon.y)).toBeGreaterThan(a.radius + moon.radius + 14);
    expect(rockLook(content, CROWN, moon).sprite).toBe('asteroid.ferrite.moonlet');
    // No other sector gains it, and every other layout rock keeps its id and place.
    expect(generateSectorRocks(content, SHALE).some((a) => a.id === MOON_ROCK)).toBe(false);
  });

  it('a Lurker looks like the richest rock in the field (its family\'s base form with a bright lode)', () => {
    const { rock } = byLurker(SHALE, 0);
    expect(rockLook(content, SHALE, rock)).toMatchObject({ rich: true, form: 0, sprite: 'asteroid.ferrite.large-rich' });
  });

  it('nothing wakes before chapter 1 is finished, or while the tutorial runs: the rock is mined like any other', () => {
    const { s, rock } = byLurker(SHALE, 10, false);
    expect(falserocksActive(content, s)).toBeNull();
    expect(mimicOf(content, s, rock)).toBeNull();
    let t = must(content, s, { type: 'SelectTarget', target: rock.id });
    t = must(content, t, { type: 'StartMining' });
    const events: GameEvent[] = [];
    t = run(t, 10 * SECOND, events);
    expect(woke(events)).toEqual([]);
    expect(t.asteroids.find((a) => a.id === rock.id)!.remaining).toBeLessThan(rock.initialYield);
    // Chapter 2 on, but the onboarding not finished: still asleep.
    const tutorial = { ...byLurker(SHALE, 10).s, tutorial: { step: 0, skipped: false, lessons: [], replay: null } };
    expect(falserocksActive(content, tutorial)).toBeNull();
  });
});

describe('Falserocks: the Lurker', () => {
  it('stays a rock while nothing touches it, even with a ship nearby', () => {
    const { s, rock } = byLurker(SHALE, fr.lurker.dwellRange + 40);
    expect(mimicOf(content, s, rock)).toBe('lurker');
    const events: GameEvent[] = [];
    const after = run(s, 20 * SECOND, events);
    expect(woke(events)).toEqual([]);
    expect(after.encounter.wing).toEqual([]);
    expect(mimicOf(content, after, after.asteroids.find((a) => a.id === rock.id))).toBe('lurker');
  });

  it('wakes when the mining beam touches it: mining stops, the creature is the target, the rock is not there while it is out', () => {
    const { s, rock } = byLurker(SHALE, 10);
    let t = must(content, s, { type: 'SelectTarget', target: rock.id });
    t = must(content, t, { type: 'StartMining' });
    const events: GameEvent[] = [];
    t = run(t, 2, events);
    const w = woke(events);
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ kind: 'lurker', why: 'mined', at: rock.id, def: fr.lurker.enemy });
    expect(events).toContainEqual({ type: 'MiningStopped', reason: 'woke' });
    expect(t.mining.active).toBe(false);
    expect(t.target).toBe(w[0]!.enemy);
    expect(awakeRocks(t).has(rock.id)).toBe(true);
    // Nothing was cut: the crust stays whole until it is broken.
    expect(t.asteroids.find((a) => a.id === rock.id)!.remaining).toBe(rock.initialYield);
    // PIP's word on the first one, once.
    expect(t.comms).toContain(fr.lurker.transmission);
    expect(t.flags['falserocks.met.lurker']).toBe(true);
    // The rock cannot be selected or mined while its creature is out (a failed command leaves the state untouched).
    const refused = applyCommand(content, t, cmd({ type: 'SelectTarget', target: rock.id }));
    expect(refused.ok).toBe(false);
  });

  it('holds still while its crust cracks, then goes for the ship; calm and home again, it is a rock again', () => {
    const { s, rock } = byLurker(SHALE, 10);
    let t = must(content, s, { type: 'SelectTarget', target: rock.id });
    t = must(content, t, { type: 'StartMining' });
    t = run(t, 2);
    const id = t.encounter.wing[0]!.id;
    const at = { x: t.encounter.wing[0]!.x, y: t.encounter.wing[0]!.y };
    t = run(t, Math.floor(fr.lurker.unfurlSeconds * SECOND) - 4);
    expect(t.encounter.wing[0]).toMatchObject({ id, x: at.x, y: at.y });
    // Fly far away (past its leash): it calms, goes home and settles back into the rock.
    t = { ...t, ship: { ...t.ship, x: rock.x - 3000, y: rock.y } };
    const events: GameEvent[] = [];
    t = run(t, 40 * SECOND, events);
    expect(events).toContainEqual({ type: 'FalserockSettled', kind: 'lurker', enemy: id, rock: rock.id });
    expect(t.encounter.wing).toEqual([]);
    expect(mimicOf(content, t, t.asteroids.find((a) => a.id === rock.id))).toBe('lurker');
  });

  it('its hold-still is fixed at the wake: shooting it while it cracks open does not keep it frozen', () => {
    const { s, rock } = byLurker(SHALE, 10);
    let t = must(content, s, { type: 'SelectTarget', target: rock.id });
    t = must(content, t, { type: 'StartMining' });
    t = run(t, 2);
    const e = t.encounter.wing[0]!;
    const until = e.regroupUntilTick;
    expect(until).toBe(t.tick - 1 + Math.round(fr.lurker.unfurlSeconds * SECOND));
    // Hit it every tick (as the guns would, provoking it): the end of the hold does not move.
    for (let i = 0; i < 10; i++) t = run({ ...t, encounter: { ...t.encounter, wing: t.encounter.wing.map((w) => ({ ...w, provokedTick: t.tick, lastHitTick: t.tick })) } }, 1);
    expect(t.encounter.wing[0]!.regroupUntilTick).toBe(until);
    expect(unfurling(content, t.encounter.wing[0]!, until)).toBe(false);
    expect(unfurling(content, t.encounter.wing[0]!, until - 1)).toBe(true);
  });

  it('wakes when a ship hovers beside it: it stirs first, and a ship that leaves in time leaves it asleep', () => {
    const { s, rock } = byLurker(SHALE, 30);
    const events: GameEvent[] = [];
    const t = run(s, fr.lurker.dwellSeconds * SECOND - 3, events);
    expect(events).toContainEqual({ type: 'FalserockStirred', rock: rock.id });
    expect(woke(events)).toEqual([]);
    expect(t.fauna.dwell).toMatchObject({ rock: rock.id });
    // Backing off resets it.
    const away = run({ ...t, ship: { ...t.ship, x: t.ship.x - 200 } }, 2);
    expect(away.fauna.dwell).toBeNull();
    run(t, 6, events);
    expect(woke(events)).toEqual([expect.objectContaining({ kind: 'lurker', why: 'dwell', at: rock.id })]);
  });

  it('wakes when a colony drone works it', () => {
    const { s, rock } = byLurker(CROWN, 2000);
    const site = content.sectors.get(CROWN)!.claimSites[0]!;
    const drone: DroneState = { id: 'drone.1', def: 'drone.mining.mk1', task: { kind: 'mine', resource: fr.crust }, phase: 'working', status: 'mining', rock: rock.id, x: rock.x, y: rock.y, heading: 0, cargo: {}, accumulator: 0 } as DroneState;
    const t = { ...s, colonies: [{ id: 'colony.1', site: site.id, buildings: [], storage: {}, grants: {}, nextBuilding: 1, drones: [drone], nextDrone: 2 }] } as GameState;
    const events: GameEvent[] = [];
    stepWorld(content, t, HOLD).events.forEach((e) => events.push(e));
    expect(woke(events)).toEqual([expect.objectContaining({ kind: 'lurker', why: 'drones', at: rock.id })]);
  });

  it('killed, its crust (real ore) and its gut (lure ore) are scooped up, and its rock is gone until the sector refreshes', () => {
    const { s, rock } = byLurker(SHALE, 10);
    let t = must(content, s, { type: 'SelectTarget', target: rock.id });
    t = must(content, t, { type: 'StartMining' });
    t = run(t, 2);
    const e = t.encounter.wing[0]!;
    t = { ...t, cargo: {}, encounter: { ...t.encounter, wing: [{ ...e, hull: 1 }] }, combat: { ...t.combat, firing: true } };
    // Its hull at one milli-point: the next volley ends it.
    const events: GameEvent[] = [];
    for (let i = 0; i < 10 * SECOND && t.encounter.wing.length > 0; i++) {
      const r = stepWorld(content, t, { thrust: { x: (e.x - t.ship.x) * 0.002, y: (e.y - t.ship.y) * 0.002 }, brake: true });
      t = r.state;
      events.push(...r.events);
    }
    expect(events.some((x) => x.type === 'EnemyDestroyed' && x.enemy === e.id)).toBe(true);
    const crust = Math.floor((rock.initialYield * fr.lurker.crustPermille) / 1000);
    expect(events).toContainEqual(expect.objectContaining({ type: 'SpoilsTaken', enemy: e.id, resource: fr.crust }));
    expect(events).toContainEqual(expect.objectContaining({ type: 'SpoilsTaken', enemy: e.id, resource: 'resource.lure-ore' }));
    const taken = events.filter((x): x is Extract<GameEvent, { type: 'SpoilsTaken' }> => x.type === 'SpoilsTaken' && x.resource === fr.crust).reduce((n, x) => n + x.units, 0);
    expect(taken).toBe(crust);
    expect(t.asteroids.find((a) => a.id === rock.id)!.remaining).toBe(0);
    expect(mimicOf(content, t, t.asteroids.find((a) => a.id === rock.id))).toBeNull();
  });

  it('a deep scan reads it alive before you cut', () => {
    const { s, rock } = byLurker(SHALE, 400);
    let t = must(content, s, { type: 'SelectTarget', target: rock.id });
    t = must(content, t, { type: 'StartDeepScan' });
    const events: GameEvent[] = [];
    run(t, 3 * SECOND, events);
    expect(events).toContainEqual({ type: 'BioReading', rock: rock.id, kind: 'lurker' });
    expect(woke(events)).toEqual([]);
  });
});

describe('Falserocks: pebble mites', () => {
  const bed = falserockPlan(content, SHALE).beds[0]!;

  it('lie still until a ship flies through their gravel, then unfold, latch on, drink heat and slow the ship', () => {
    let s = pilot(SHALE, bed.x - fr.mites.radius - 200, bed.y);
    expect(bedsHere(content, s)).toContainEqual(bed);
    s = run(s, 5 * SECOND);
    expect(s.encounter.wing).toEqual([]);
    // Through the bed, hot.
    s = { ...s, ship: { ...s.ship, x: bed.x, y: bed.y }, systems: { ...s.systems, heat: 60_000 } };
    const events: GameEvent[] = [];
    s = run(s, 1, events);
    expect(woke(events)).toEqual([expect.objectContaining({ kind: 'mites', why: 'passed', at: bed.key, count: fr.mites.count })]);
    expect(s.encounter.wing.filter((e) => falserockGroup(e.group)?.kind === 'bed')).toHaveLength(fr.mites.count);
    expect(bedsHere(content, s)).not.toContainEqual(bed);
    expect(s.comms).toContain(fr.mites.transmission);
    s = run(s, 3 * SECOND, events);
    const on = latchedMites(s);
    expect(on).toBeGreaterThan(0);
    expect(events.some((e) => e.type === 'MiteLatched')).toBe(true);
    expect(mitesSlowPermille(content, s)).toBe(1000 - Math.min(fr.mites.maxSlowPermille, on * fr.mites.slowPermille));
    expect(s.systems.heat).toBeLessThan(60_000);
    // Fed, they drop off by themselves.
    s = run(s, fr.mites.feedSeconds * SECOND, events);
    expect(latchedMites(s)).toBe(0);
    expect(events).toContainEqual(expect.objectContaining({ type: 'MitesDropped', reason: 'fed' }));
  });

  it('a latched mite really slows the ship', () => {
    const base = pilot(SHALE, 0, 0);
    const go = { thrust: { x: 1, y: 0 }, brake: false } as const;
    const free = Array.from({ length: 4 * SECOND }).reduce<GameState>((s) => stepWorld(content, s, go).state, base);
    const loaded = { ...base, fauna: { ...base.fauna, latched: [base.tick + 30 * SECOND, base.tick + 30 * SECOND] } };
    const slowed = Array.from({ length: 4 * SECOND }).reduce<GameState>((s) => stepWorld(content, s, go).state, { ...loaded, fauna: { ...loaded.fauna, latched: [loaded.tick + 9 * SECOND, loaded.tick + 9 * SECOND] } });
    expect(slowed.ship.x - base.ship.x).toBeLessThan(free.ship.x - base.ship.x);
  });

  it('a dock scrapes them off', () => {
    const st = content.sectors.get(content.newGame.sector)!.stations[0]!;
    let s = pilot(content.newGame.sector, st.x, st.y + st.collisionRadius + 20);
    s = { ...s, fauna: { ...s.fauna, latched: [s.tick + 200] } };
    s = must(content, must(content, s, { type: 'Dock', station: st.id }), { type: 'SkipDocking' });
    const events: GameEvent[] = [];
    s = run(s, 1, events);
    expect(latchedMites(s)).toBe(0);
    expect(events).toContainEqual({ type: 'MitesDropped', count: 1, reason: 'docked' });
  });
});

describe('Falserocks: the false moon', () => {
  const moonAt = (gap: number): GameState => pilot(CROWN, fr.moon!.x - fr.moon!.radius - gap, fr.moon!.y);

  it('does not wake to a ship sitting beside it, or to its first cut', () => {
    let s = moonAt(20);
    expect(mimicOf(content, s, s.asteroids.find((a) => a.id === MOON_ROCK))).toBe('moon');
    const events: GameEvent[] = [];
    s = run(s, 15 * SECOND, events);
    expect(woke(events)).toEqual([]);
    s = must(content, s, { type: 'SelectTarget', target: MOON_ROCK });
    const first = applyCommand(content, s, cmd({ type: 'StartMining' }));
    expect(first.ok).toBe(true);
    s = first.ok ? first.value.state : s;
    expect(first.ok && first.value.events).toContainEqual({ type: 'FalserockDisturbed', rock: MOON_ROCK, hits: 1, of: fr.moon!.hits });
    s = run(s, 5 * SECOND, events);
    expect(woke(events)).toEqual([]);
    // Its first cut gives real ore.
    expect(s.cargo[fr.crust] ?? 0).toBeGreaterThan(0);
  });

  it('wakes on its second cut: it rolls over (holding still), and rolls back into a moon when calm', () => {
    let s = moonAt(20);
    s = must(content, s, { type: 'SelectTarget', target: MOON_ROCK });
    s = must(content, s, { type: 'StartMining' });
    s = run(s, SECOND);
    s = must(content, s, { type: 'StopMining' });
    s = must(content, s, { type: 'StartMining' });
    const events: GameEvent[] = [];
    s = run(s, 1, events);
    expect(woke(events)).toEqual([expect.objectContaining({ kind: 'moon', why: 'mined', at: MOON_ROCK, def: fr.moon!.enemy })]);
    expect(s.fauna.moonHits).toEqual({});
    expect(s.comms).toContain(fr.moon!.transmission);
    const id = s.encounter.wing[0]!.id;
    // Read it awake (the Farwatch contract), then leave its reach and let it settle.
    s = { ...s, scanner: { ...s.scanner, organisms: [id] } };
    s = { ...s, ship: { ...s.ship, x: fr.moon!.x - 3000 } };
    s = run(s, 60 * SECOND, events);
    expect(events).toContainEqual({ type: 'FalserockSettled', kind: 'moon', enemy: id, rock: MOON_ROCK });
    expect(s.flags['falsemoon.settled']).toBe(true);
    expect(mimicOf(content, s, s.asteroids.find((a) => a.id === MOON_ROCK))).toBe('moon');
  });

  it('a deep scan reads it alive and marks the contract', () => {
    let s = moonAt(600);
    s = must(content, s, { type: 'SelectTarget', target: MOON_ROCK });
    s = must(content, s, { type: 'StartDeepScan' });
    const events: GameEvent[] = [];
    s = run(s, 3 * SECOND, events);
    expect(events).toContainEqual({ type: 'BioReading', rock: MOON_ROCK, kind: 'moon' });
    expect(s.flags['falsemoon.bio']).toBe(true);
  });

  it('wakes when drones work its shell', () => {
    const s0 = moonAt(1500);
    const site = content.sectors.get(CROWN)!.claimSites[0]!;
    const drone = { id: 'drone.1', def: 'drone.mining.mk1', task: { kind: 'mine', resource: fr.crust }, phase: 'working', status: 'mining', rock: MOON_ROCK, x: fr.moon!.x, y: fr.moon!.y, heading: 0, cargo: {}, accumulator: 0 } as DroneState;
    const s = { ...s0, colonies: [{ id: 'colony.1', site: site.id, buildings: [], storage: {}, grants: {}, nextBuilding: 1, drones: [drone], nextDrone: 2 }] } as GameState;
    expect(woke(stepWorld(content, s, HOLD).events)).toEqual([expect.objectContaining({ kind: 'moon', why: 'drones' })]);
  });
});

describe('Falserocks: determinism and saves (schema 25)', () => {
  it('same state and inputs give the same result', () => {
    const { s, rock } = byLurker(SHALE, 10);
    let t = must(content, s, { type: 'SelectTarget', target: rock.id });
    t = must(content, t, { type: 'StartMining' });
    expect(run(t, 10 * SECOND)).toEqual(run(t, 10 * SECOND));
  });

  it('round-trips a woken Lurker, mites on the hull, a stirring and a cut moon', () => {
    const { s, rock } = byLurker(SHALE, 10);
    let t = must(content, s, { type: 'SelectTarget', target: rock.id });
    t = must(content, t, { type: 'StartMining' });
    t = run(t, 2);
    t = { ...t, fauna: { ...t.fauna, latched: [t.tick + 100], beds: { [falserockPlan(content, SHALE).beds[0]!.key]: t.tick + 50 } } };
    const back = decodeSave(encodeSave(t, 2, 1, content), content);
    expect(back.ok && back.value.state).toEqual(t);
    expect(SAVE_SCHEMA_VERSION).toBe(35);
    let m = pilot(CROWN, fr.moon!.x - 200, fr.moon!.y);
    m = { ...m, fauna: { ...m.fauna, moonHits: { [MOON_ROCK]: 1 } } };
    const mb = decodeSave(encodeSave(m, 2, 1, content), content);
    expect(mb.ok && mb.value.state.fauna).toEqual(m.fauna);
  });

  it('refuses Falserock state that does not add up', () => {
    const { s } = byLurker(SHALE, 10);
    const bad = (x: GameState): ReturnType<typeof decodeSave> => decodeSave(encodeSave(x, 3, 1, content), content);
    expect(bad({ ...s, fauna: { ...s.fauna, beds: { 'sector.anchor.shale-belt/bed.99': s.tick } } })).toMatchObject({ ok: false });
    expect(bad({ ...s, fauna: { ...s.fauna, latched: [s.tick + 99_999] } })).toMatchObject({ ok: false, detail: 'mites on the hull are inconsistent' });
    expect(bad({ ...s, fauna: { ...s.fauna, latched: Array.from({ length: fr.mites.maxLatched + 1 }, () => s.tick + 10) } })).toMatchObject({ ok: false });
    expect(bad({ ...s, fauna: { ...s.fauna, dwell: { rock: 'asteroid.000', tick: s.tick } } })).toMatchObject({ ok: false, detail: 'a stirring Lurker that is not here' });
    expect(bad({ ...s, fauna: { ...s.fauna, moonHits: { [MOON_ROCK]: fr.moon!.hits + 1 } } })).toMatchObject({ ok: false });
    // A Falserock in the wing that is not one (a mite at a Lurker rock).
    const t = run(must(content, must(content, s, { type: 'SelectTarget', target: [...falserockPlan(content, SHALE).lurkers][0]! }), { type: 'StartMining' }), 2);
    const e = { ...t.encounter, wing: [{ ...t.encounter.wing[0]!, def: fr.mites.enemy, hull: 1000 }] };
    expect(bad({ ...t, target: null, encounter: e })).toMatchObject({ ok: false, detail: 'a wing ship without its flagship or set piece' });
  });

  it('migrates a v24 save: no Falserock state yet, and the moon in a whole-stored Ore Crown list', () => {
    const text = readFileSync('tests/fixtures/save-v24-ore-crown-whole-before-falserocks.json', 'utf8');
    const r = decodeSave(text, content);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.state.schemaVersion).toBe(35);
    expect(r.value.state.fauna).toMatchObject({ beds: {}, moonHits: {}, dwell: null, latched: [] });
    expect(r.value.state.sectorId).toBe(CROWN);
    expect(r.value.state.asteroids.filter((a) => a.id === MOON_ROCK)).toHaveLength(1);
  });
});

describe('Falserocks: content validation', () => {
  const broken = (patch: (raw: RawContent & { fauna: { falserocks: Record<string, unknown> } }) => void): string => {
    const raw = rawContent() as RawContent & { fauna: { falserocks: Record<string, unknown> } };
    patch(raw);
    try {
      loadContent(raw);
      return '';
    } catch (e) {
      return String(e);
    }
  };
  it('refuses Falserocks in the first field, an unknown creature, a moon by a station, an unknown gate mission', () => {
    expect(broken((r) => (r.fauna.falserocks['sectors'] as { sector: string; lurkers: number; beds: number }[]).push({ sector: 'sector.anchor.dock-nine', lurkers: 1, beds: 0 }))).toContain('none may live in the first field');
    expect(broken((r) => ((r.fauna.falserocks['lurker'] as { enemy: string }).enemy = 'enemy.red-wake.runner'))).toContain('must be a wild creature');
    expect(broken((r) => Object.assign(r.fauna.falserocks['moon'] as { x: number; y: number }, { x: -2600, y: 1700 }))).toContain('the false moon is too close to station.kepler.crown-watch');
    expect(broken((r) => (r.fauna.falserocks['fromMission'] = 'mission.ch1.nowhere'))).toContain('unknown mission.ch1.nowhere');
  });
  it('the bundled content has all three in the Farwatch catalogue, as animals', () => {
    for (const e of [fr.lurker.enemy, fr.mites.enemy, fr.moon!.enemy]) {
      const entry = [...content.fauna.catalogue.values()].find((c) => c.enemy === e);
      expect(entry?.sentient).toBe(false);
    }
  });
});

export type { Content };
