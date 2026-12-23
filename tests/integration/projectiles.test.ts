import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checksum, decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { fallenOff, flightTicksOf, gunReach } from '../../src/domain/shots.ts';
import type { EnemyState, GameEvent, GameState, ShotState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, must, openWorld } from './helpers.ts';

/**
 * M7-COMBAT-PROJECTILES (owner, 2026-12-13: "projectiles should have longer more obvious framerates and not fly to fast,
 * thy should all travel far and lose damage the farther it is near the edges"). Every gun shot is a projectile in the
 * simulation: rolled and given its damage when fired (the same accuracy model), kept in the air, and landed when it gets
 * there: ShotLanded then HostileHit or ShipHit on arrival, ShotMissed as a miss goes by. A miss, or a hit whose target is
 * gone, flies on to its gun's reach. Your guns fire out to 1.4 times their full-damage range, losing damage past it;
 * a hostile opens fire inside its range, its shot losing damage if it meets you farther out. Shots in flight are saved
 * (schema 37, on top of M7-AI-FLIGHT's 36).
 */

const content = bundledContent();
const rules = content.combat;
const SHALE = 'sector.anchor.shale-belt';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const AC = 'module.weapon.autocannon-mk1';
const LANCE = 'module.weapon.plasma-lance-mk1';
const KESTREL = 'hull.union.kestrel';
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
const V35 = 'tests/fixtures/save-v35-jackal-trading-fire-with-skirmisher.json';
const V36 = 'tests/fixtures/save-v36-jackal-trading-fire-with-skirmisher.json';

/** A pilot in open Shale space flying a Kestrel with `fit`, heading north, raids off. */
function pilot(c: Content, fit: Readonly<Record<string, string>> = { 'weapon-1': AC }): GameState {
  let s = must(c, openWorld(createNewGame(c)), { type: 'SkipTutorial' });
  s = enterSector(c, s, SHALE, -1500, 1350, 0, []);
  const modules: Record<string, string> = {};
  const slots: Record<string, string> = {};
  Object.entries(fit).forEach(([slot, m], i) => {
    modules[`module-instance.${400 + i}`] = m;
    slots[slot] = `module-instance.${400 + i}`;
  });
  s = { ...s, hullId: KESTREL, modules: { ...s.modules, ...modules }, fit: slots, fitVersion: s.fitVersion + 1, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(c, s);
  return { ...s, combat: { hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
}

/** A skirmisher `dy` north of the ship (dead ahead), selected and fired on; held dark unless `live`. */
function ahead(s: GameState, dy: number, live = false, patch: Partial<EnemyState> = {}): GameState {
  const d = content.enemies.get(SKIRMISHER)!;
  const enemy: EnemyState = { id: 'enemy.instance.60', def: SKIRMISHER, x: s.ship.x, y: s.ship.y - dy, heading: Math.PI, hull: d.hull * 1000, shield: 0, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: live ? 0 : s.tick + 10_000, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS, ...patch };
  return { ...s, target: enemy.id, combat: { ...s.combat, firing: true }, encounter: { ...s.encounter, enemy, nextEnemy: 61 } };
}

function run(s0: GameState, ticks: number): { state: GameState; events: GameEvent[]; log: { tick: number; events: GameEvent[] }[] } {
  let s = s0;
  const events: GameEvent[] = [];
  const log: { tick: number; events: GameEvent[] }[] = [];
  for (let i = 0; i < ticks; i++) {
    const out = stepWorld(content, s, HOLD);
    s = out.state;
    events.push(...out.events);
    log.push({ tick: s.tick, events: out.events });
  }
  return { state: s, events, log };
}

/** Step until a shot from `from` is in the air (at most 60 ticks). */
function firstShot(s0: GameState, from: string, want: (x: ShotState) => boolean = () => true): { state: GameState; shot: ShotState } {
  let s = s0;
  for (let i = 0; i < 60; i++) {
    s = stepWorld(content, s, HOLD).state;
    const shot = s.systems.shots.find((x) => x.from === from && want(x));
    if (shot) return { state: s, shot };
  }
  throw new Error(`no shot from ${from}`);
}

const reseal = (s: GameState, edit: (payload: Record<string, unknown>) => void): string => {
  const envelope = JSON.parse(encodeSave(s, 1, 0, content)) as { payload: string };
  const payload = JSON.parse(envelope.payload) as Record<string, unknown>;
  edit(payload);
  const text = JSON.stringify(payload);
  return JSON.stringify({ ...envelope, payload: text, checksum: checksum(text) });
};
const systemsOf = (p: Record<string, unknown>): Record<string, unknown> => p['systems'] as Record<string, unknown>;
const shotsOf = (p: Record<string, unknown>): Record<string, unknown>[] => systemsOf(p)['shots'] as Record<string, unknown>[];

describe('a shot lands when it gets there', () => {
  it('fired at 150, the autocannon shot is in the air for its flight; ShotLanded and HostileHit come on arrival, not before', () => {
    const start = ahead(pilot(content), 150);
    const { state, shot } = firstShot(start, 'player');
    expect(shot).toMatchObject({ target: 'enemy.instance.60', weapon: AC, gun: 0, speed: 240, firedTick: state.tick });
    const radius = content.enemies.get(SKIRMISHER)!.collisionRadius;
    // From its hardpoint to the near edge of the hull, at 240 a second.
    const run0 = Math.hypot(shot.ax - shot.x, shot.ay - shot.y);
    expect(shot.arriveTick - shot.firedTick).toBe(flightTicksOf(run0, 240));
    expect(Math.abs(Math.hypot(shot.tx - shot.x, shot.ty - shot.y) - run0 - (shot.hit ? radius : 0))).toBeLessThan(radius + 8);
    const out = run(state, shot.arriveTick - state.tick + 1);
    const landed = out.log.find((l) => l.events.some((e) => (e.type === 'ShotLanded' || e.type === 'ShotMissed') && e.tick === shot.firedTick));
    expect(landed?.tick).toBe(shot.arriveTick);
    // Nothing of it before then.
    for (const l of out.log.filter((x) => x.tick < shot.arriveTick)) expect(l.events.filter((e) => e.type === 'HostileHit' || e.type === 'ShotLanded')).toEqual([]);
    if (shot.hit) {
      const types = landed!.events.map((e) => e.type);
      expect(types.indexOf('ShotLanded')).toBeLessThan(types.indexOf('HostileHit'));
      expect(out.state.systems.shots.some((x) => x.id === shot.id)).toBe(false);
      expect(out.state.encounter.enemy!.hull).toBeLessThan(start.encounter.enemy!.hull);
    }
  });

  it('a miss goes by (ShotMissed with its way past) and flies on to the gun\'s reach, then is gone', () => {
    // Shots until one misses (the seeded rolls: most hit).
    let s = ahead(pilot(content), 150);
    let miss: ShotState | undefined;
    for (let i = 0; i < 900 && miss === undefined; i++) {
      s = stepWorld(content, s, HOLD).state;
      miss = s.systems.shots.find((x) => x.from === 'player' && !x.hit && !x.passed);
    }
    expect(miss).toBeDefined();
    const m = miss!;
    const out = run(s, m.endTick - s.tick + 1);
    const at = out.log.find((l) => l.events.some((e) => e.type === 'ShotMissed' && e.tick === m.firedTick));
    expect(at?.tick).toBe(m.arriveTick);
    expect(at!.events.find((e) => e.type === 'ShotMissed')).toMatchObject({ shooter: 'player', target: 'enemy.instance.60', gun: 0, pass: m.pass });
    // Still in the air past the target, gone at the reach.
    const after = run(s, m.arriveTick - s.tick + 1).state.systems.shots.find((x) => x.id === m.id);
    expect(after).toMatchObject({ passed: true, hit: false });
    expect(out.state.systems.shots.some((x) => x.id === m.id)).toBe(false);
    expect(m.endTick - m.firedTick).toBeGreaterThanOrEqual(flightTicksOf(gunReach(rules, content.modules.get(AC)!.effects.weapon!), 240));
  });

  it('a hit whose target is gone before it arrives flies on with no event', () => {
    const { state, shot } = firstShot(ahead(pilot(content), 150), 'player', (x) => x.hit);
    const gone = { ...state, target: null, combat: { ...state.combat, firing: false }, encounter: { ...state.encounter, enemy: null } };
    const out = run(gone, shot.endTick - gone.tick + 1);
    expect(out.events.filter((e) => e.type === 'ShotLanded' || e.type === 'ShotMissed' || e.type === 'HostileHit')).toEqual([]);
    const mid = run(gone, shot.arriveTick - gone.tick + 1).state.systems.shots.find((x) => x.id === shot.id);
    expect(mid).toMatchObject({ hit: false, passed: true, pass: null });
    expect(out.state.systems.shots).toEqual([]);
  });

  it('the same start plays out the same, shot for shot', () => {
    const start = ahead(pilot(content), 150, true);
    const a = run(start, 300);
    const b = run(start, 300);
    expect(b.state).toEqual(a.state);
    expect(b.events).toEqual(a.events);
    assertInvariants(content, a.state);
  });
});

describe('reach and falloff in a fight', () => {
  it('past its full-damage range a gun still fires, its shot carrying less damage; past its reach it holds', () => {
    const ac = content.modules.get(AC)!.effects.weapon!;
    // 200 north: between the autocannon's range (160) and its reach (224).
    const { shot } = firstShot(ahead(pilot(content), 200), 'player', (x) => x.hit);
    const full = firstShot(ahead(pilot(content), 120), 'player', (x) => x.hit).shot;
    expect(shot.damage).toBeLessThan(full.damage);
    // Judged on the distance when fired: 200 is 40 of the 64 from range to reach, so 100% - 60% x 40/64 = 62.5%.
    expect(shot.damage).toBe(fallenOff(rules, ac, full.damage, 200));
    expect(shot.damage).toBe(Math.floor((full.damage * 625) / 1000));
    expect(shot.damage).toBeGreaterThanOrEqual(Math.floor((full.damage * 400) / 1000));
    // 240 north: past the reach, nothing fires.
    const far = run(ahead(pilot(content), 240), 60);
    expect(far.state.systems.shots.filter((x) => x.from === 'player')).toEqual([]);
  });

  it('hostile fire lands on arrival too: ShipHit comes when its shot gets there', () => {
    const start = ahead(pilot(content), 150, true);
    const s0 = { ...start, combat: { ...start.combat, firing: false } };
    const { state, shot } = firstShot(s0, 'enemy.instance.60', (x) => x.hit);
    expect(shot).toMatchObject({ target: 'player', weapon: SKIRMISHER, speed: rules.projectiles.hostileSpeed });
    const out = run(state, shot.arriveTick - state.tick);
    const hit = out.log.find((l) => l.events.some((e) => e.type === 'ShotLanded' && e.tick === shot.firedTick));
    expect(hit?.tick).toBe(shot.arriveTick);
    expect(hit!.events.some((e) => e.type === 'ShipHit')).toBe(true);
  });

  it('a hostile opens fire only inside its range (a telegraph\'s "get beyond 150" holds); a shot that meets you breaking away lands weaker', () => {
    const d = content.enemies.get(SKIRMISHER)!;
    const grounded = { subsystems: { engines: 100_000, weapons: 0, shields: 0 } };
    // From 185 north (past its range of 150, inside its reach of 210), engines out so it creeps in: each shot it fires is
    // fired from inside its range, never between range and reach.
    let q: GameState = { ...ahead(pilot(content), 185, true, grounded), combat: { ...pilot(content).combat, firing: false } };
    const firedAt: number[] = [];
    for (let i = 0; i < 150; i++) {
      const dist = Math.hypot(q.encounter.enemy!.x - q.ship.x, q.encounter.enemy!.y - q.ship.y);
      const out = stepWorld(content, q, HOLD);
      if (out.state.systems.shots.some((x) => x.from === 'enemy.instance.60' && x.firedTick === q.tick)) firedAt.push(dist);
      q = out.state;
    }
    expect(firedAt.length).toBeGreaterThan(0);
    for (const dist of firedAt) expect(dist).toBeLessThanOrEqual(d.weapon.range);
    // 140 north, standing still: its shot carries full damage.
    const still = firstShot({ ...ahead(pilot(content), 140, true, grounded), combat: { ...pilot(content).combat, firing: false } }, 'enemy.instance.60', (x) => x.hit).shot;
    // Running: full thrust south (away) from 120: what it fires as you open the range meets you farther out, weaker.
    let r: GameState = { ...ahead(pilot(content), 120, true, grounded), combat: { ...pilot(content).combat, firing: false } };
    const hits: ShotState[] = [];
    for (let i = 0; i < 120; i++) {
      r = stepWorld(content, r, { thrust: { x: 0, y: 1 }, brake: false }).state;
      for (const x of r.systems.shots) if (x.from === 'enemy.instance.60' && x.hit && x.firedTick === r.tick - 1) hits.push(x);
    }
    const away = hits.find((x) => x.damage < still.damage);
    expect(away).toBeDefined();
    expect(away!.damage).toBeGreaterThanOrEqual(Math.floor((still.damage * rules.projectiles.falloffFloorPermille) / 1000));
  });

  it('the plasma lance shoots a blob a beat (9 ticks) instead of a continuous beam', () => {
    const s = ahead(pilot(content, { 'weapon-1': LANCE }), 100);
    const out = run(s, 60);
    const fired = [...new Set(out.events.flatMap((e) => ((e.type === 'ShotLanded' || e.type === 'ShotMissed') && e.shooter === 'player' ? [e.tick] : [])))];
    expect(fired.length).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < fired.length; i++) expect(fired[i]! - fired[i - 1]!).toBe(9);
  });
});

describe('shots in the air are saved (schema 37)', () => {
  it('a save mid-flight round-trips exactly and plays on identically', () => {
    const { state } = firstShot(ahead(pilot(content), 150, true), 'player');
    expect(state.systems.shots.length).toBeGreaterThan(0);
    expect(SAVE_SCHEMA_VERSION).toBe(38);
    const d = decodeSave(encodeSave(state, 1, 0, content), content);
    if (!d.ok) throw new Error(d.detail);
    expect(d.value.state).toEqual(state);
    expect(run(d.value.state, 120).state).toEqual(run(state, 120).state);
  });

  it.each([[V36, 36], [V35, 35]])('a save from the build before (%s) loads with nothing in the air and plays on, firing shots that fly', (file, version) => {
    // The v36 fixture was written by the schema 36 build (M7-AI-FLIGHT, before shots flew); the v35 one comes through both migrations.
    const text = readFileSync(file, 'utf8');
    expect(JSON.parse(text).schemaVersion).toBe(version);
    const d = decodeSave(text, content);
    if (!d.ok) throw new Error(d.detail);
    const s = d.value.state;
    expect(s.schemaVersion).toBe(38);
    expect([s.systems.shots, s.systems.nextShot]).toEqual([[], 1]);
    expect(s.encounter.enemy?.def).toBe(SKIRMISHER);
    const out = run(s, 90);
    expect(out.state.systems.nextShot).toBeGreaterThan(1);
    expect(out.events.some((e) => e.type === 'ShotLanded' || e.type === 'ShotMissed')).toBe(true);
    assertInvariants(content, out.state);
    // Written again, it is a v37 save that reads back the same.
    const again = decodeSave(encodeSave(out.state, 2, 0, content), content);
    if (!again.ok) throw new Error(again.detail);
    expect(again.value.state).toEqual(out.state);
  });

  it('refuses a shot that cannot be: twice in the air, fired in the future, past the serial, an unknown gun, broken ticks or numbers, too many', () => {
    const { state } = firstShot(ahead(pilot(content), 150, true), 'player');
    const refused = (edit: (p: Record<string, unknown>) => void): boolean => !decodeSave(reseal(state, edit), content).ok;
    expect(refused(() => {})).toBe(false);
    expect(refused((p) => shotsOf(p).push({ ...shotsOf(p)[0]! }))).toBe(true);
    expect(refused((p) => { shotsOf(p)[0]!['firedTick'] = (p['tick'] as number) + 5; shotsOf(p)[0]!['arriveTick'] = (p['tick'] as number) + 9; shotsOf(p)[0]!['endTick'] = (p['tick'] as number) + 20; })).toBe(true);
    expect(refused((p) => { systemsOf(p)['nextShot'] = 1; })).toBe(true);
    expect(refused((p) => { shotsOf(p)[0]!['weapon'] = 'module.weapon.not-a-gun'; })).toBe(true);
    expect(refused((p) => { shotsOf(p)[0]!['arriveTick'] = shotsOf(p)[0]!['firedTick']; })).toBe(true);
    expect(refused((p) => { shotsOf(p)[0]!['endTick'] = (shotsOf(p)[0]!['arriveTick'] as number) - 1; })).toBe(true);
    expect(refused((p) => { shotsOf(p)[0]!['x'] = null; })).toBe(true);
    expect(refused((p) => { shotsOf(p)[0]!['damage'] = -1; })).toBe(true);
    expect(refused((p) => { shotsOf(p)[0]!['id'] = 'shot.0'; })).toBe(true);
    expect(refused((p) => { shotsOf(p)[0]!['hit'] = true; shotsOf(p)[0]!['pass'] = 'left'; })).toBe(true);
    expect(refused((p) => { shotsOf(p)[0]!['hit'] = false; shotsOf(p)[0]!['pass'] = null; shotsOf(p)[0]!['passed'] = false; })).toBe(true);
    expect(refused((p) => { shotsOf(p)[0]!['extra'] = 1; })).toBe(true);
    expect(refused((p) => { const first = shotsOf(p)[0]!; systemsOf(p)['nextShot'] = 1000; systemsOf(p)['shots'] = Array.from({ length: 129 }, (_, i) => ({ ...first, id: `shot.${i + 1}` })); })).toBe(true);
  });

  it('jumping sectors or docking leaves nothing in the air', () => {
    const { state } = firstShot(ahead(pilot(content), 150, true), 'player');
    const other = [...content.sectors.keys()].find((id) => id !== SHALE)!;
    const jumped = enterSector(content, state, other, 0, 0, 0, []);
    expect(jumped.systems.shots).toEqual([]);
    const dock = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!;
    const home = enterSector(content, state, 'sector.anchor.dock-nine', dock.x, dock.y, 0, []);
    const fake = { ...home, dockedAt: dock.id, systems: state.systems };
    expect(stepWorld(content, fake, HOLD).state.systems.shots).toEqual([]);
  });
});
