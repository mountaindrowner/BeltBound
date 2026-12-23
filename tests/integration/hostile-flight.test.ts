import { describe, expect, it } from 'vitest';
import { loadContent } from '../../src/content/load.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { hostileBears } from '../../src/domain/arcs.ts';
import { SIM_HZ } from '../../src/domain/clock.ts';
import type { EnemyDef } from '../../src/domain/content-types.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { fliesLikeAShip, flownHull, hostileThrusters } from '../../src/domain/hostile-flight.ts';
import { freshEnemy } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { must, openWorld, rawContent } from './helpers.ts';

/**
 * M7-AI-FLIGHT in the fight (src/domain/hostile-flight.ts, called from src/domain/combat.ts): every hostile flying a hull
 * reaches you and engages, whether you sit still or fly a wide circle; it moves by heading and thrust (never sideways
 * without side thrusters); a fixed gun makes real passes with its nose on you; swinging guns circle; a disabled one holds.
 */
const content = bundledContent();
const SHALE = 'sector.anchor.shale-belt';
const KESTREL = 'hull.union.kestrel';
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: false };
const FLOWN = [...content.enemies.values()].filter((d) => fliesLikeAShip(content, d));

/** A bare Kestrel at rest in the Shale Belt, nothing spawning; `rocks` keeps the belt's rocks in place. */
function arena(rocks = false): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  s = enterSector(content, s, SHALE, -1500, 1350, 0, []);
  s = { ...s, tick: s.tick + 3000, hullId: KESTREL, fit: {}, fitVersion: s.fitVersion + 1, asteroids: rocks ? s.asteroids : [], encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(content, s);
  return { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
}

/** `def` coming in from 520 north of the ship, nose south. A patrol has been fired on (provoked), so it fights. */
function withHostile(s: GameState, def: EnemyDef, x = s.ship.x, y = s.ship.y - 520): GameState {
  const e = freshEnemy(def, 'enemy.instance.1', x, y, Math.PI, null, null, null);
  return { ...s, encounter: { ...s.encounter, enemy: { ...e, lastHitTick: def.patrol === null ? 0 : s.tick }, nextEnemy: 2 } };
}

/** The pilot's stick: still, or a wide circle at about 60 u/s (radius about 500). */
function stick(kind: 'still' | 'circling', s: GameState): FlightInput {
  if (kind === 'still') return HOLD;
  const a = s.tick * 0.004;
  const speed = Math.hypot(s.ship.vx, s.ship.vy);
  if (speed > 66) return { thrust: { x: 0, y: 0 }, brake: true };
  return { thrust: { x: Math.cos(a) * (speed < 60 ? 1 : 0.06), y: Math.sin(a) * (speed < 60 ? 1 : 0.06) }, brake: false };
}

interface Fight { readonly closest: number; readonly shots: number; readonly rams: number; readonly passes: number; readonly sweep: number; readonly offArc: number; readonly states: EnemyState[]; readonly end: GameState }

/** Fly `seconds` against it, the ship kept whole (this measures the hostile, not who wins). */
function fight(s0: GameState, kind: 'still' | 'circling', seconds: number): Fight {
  let s = s0;
  const full = { hull: s.combat.hull, shield: s.combat.shield };
  const def = content.enemies.get(s.encounter.enemy!.def)!;
  let closest = Infinity;
  let shots = 0;
  let rams = 0;
  let passes = 0;
  let offArc = 0;
  let sweep = 0;
  let lastBearing: number | null = null;
  const dists: number[] = [];
  const states: EnemyState[] = [];
  for (let i = 0; i < seconds * SIM_HZ && s.encounter.enemy !== null; i++) {
    const events: GameEvent[] = [];
    const firedTick = s.tick;
    const out = stepWorld(content, s, stick(kind, s));
    events.push(...out.events);
    s = { ...out.state, combat: { ...out.state.combat, ...full } };
    const e = s.encounter.enemy;
    if (e === null) break;
    states.push(e);
    const d = Math.hypot(e.x - s.ship.x, e.y - s.ship.y);
    closest = Math.min(closest, d);
    dists.push(d);
    // Its guns' shots at you as they leave (M7-COMBAT-PROJECTILES: a shot is put in the air when fired and lands later),
    // or its missiles launched at you (the Sifter's rack).
    const fired = out.state.systems.shots.filter((x) => x.from === e.id && x.target === 'player' && x.firedTick === firedTick).length + events.filter((x) => x.type === 'MissileLaunched' && x.from === e.id).length;
    shots += fired;
    rams += events.filter((x) => x.type === 'RamHit' && x.enemy === e.id).length;
    if (fired > 0 && !hostileBears(content.combat, def, e, s.ship.x, s.ship.y)) offArc++;
    const bearing = Math.atan2(e.x - s.ship.x, -(e.y - s.ship.y));
    if (lastBearing !== null) {
      let step = bearing - lastBearing;
      while (step > Math.PI) step -= 2 * Math.PI;
      while (step < -Math.PI) step += 2 * Math.PI;
      sweep += step;
    }
    lastBearing = bearing;
  }
  // A pass: the range falls to a low point inside gun range, then opens again by 40 or more; the next starts once it closes by 40.
  let low = Infinity;
  let high = -Infinity;
  let closing = true;
  for (const d of dists) {
    if (closing) {
      low = Math.min(low, d);
      if (d > low + 40 && low < def.weapon.range) {
        passes++;
        closing = false;
        high = d;
      }
    } else {
      high = Math.max(high, d);
      if (d < high - 40) {
        closing = true;
        low = d;
      }
    }
  }
  return { closest, shots, rams, passes, sweep: Math.abs(sweep), offArc, states, end: s };
}

describe('every hostile flying a hull reaches you and engages', () => {
  for (const def of FLOWN) {
    for (const kind of ['still', 'circling'] as const) {
      it(`${def.id} against a ${kind === 'still' ? 'still' : 'circling'} Kestrel: inside its gun range, firing, never off its arc`, () => {
        const f = fight(withHostile(arena(), def), kind, 40);
        expect(f.closest).toBeLessThan(def.weapon.range);
        // A boss that opens with a ram (the Siege Ark's ram line, M8-WORLD-RED) engages by ramming: its guns wait for
        // its next phase, so it must land rams instead.
        if (def.boss?.phases[0]?.ram) expect(f.rams).toBeGreaterThan(1);
        else expect(f.shots).toBeGreaterThan(5);
        // Every shot it fired left with you inside its mount's arc of its real heading.
        expect(f.offArc).toBe(0);
      });
    }
  }
});

describe('how it flies', () => {
  it('a fixed gun makes real passes: in on its nose, out past you, round again', () => {
    for (const id of ['enemy.red-wake.skirmisher', 'enemy.scavenger.gnat', 'enemy.red-wake.runner']) {
      const f = fight(withHostile(arena(), content.enemies.get(id)!), 'still', 40);
      expect(f.passes, id).toBeGreaterThanOrEqual(3);
    }
  });

  it('swinging guns circle you: a turret or a broadside goes round, not back and forth', () => {
    for (const id of ['enemy.red-wake.missile-raider', 'enemy.helix.shield-frigate', 'enemy.red-wake.breaker']) {
      const f = fight(withHostile(arena(), content.enemies.get(id)!), 'still', 40);
      expect(f.sweep, id).toBeGreaterThan(Math.PI);
    }
  });

  it('without side thrusters it never slides sideways: its sideways speed off its own nose never grows', () => {
    for (const def of FLOWN.filter((d) => hostileThrusters(content, d) === null)) {
      const f = fight(withHostile(arena(), def), 'circling', 30);
      let prev: EnemyState | null = null;
      for (const e of f.states) {
        if (prev !== null) {
          const lat = (v: EnemyState): number => v.vx * Math.cos(e.heading) + v.vy * Math.sin(e.heading);
          expect(Math.abs(lat(e)), def.id).toBeLessThanOrEqual(Math.abs(lat(prev)) + 1e-6);
          expect(e.strafe.side, def.id).toBeNull();
        }
        prev = e;
      }
    }
  });

  it('the runner (Shade hull, side thrusters) kicks now and then, never more often than its cooldown', () => {
    const runner = content.enemies.get('enemy.red-wake.runner')!;
    const cooldown = flownHull(content, runner)!.strafe!.cooldownSeconds * SIM_HZ;
    const f = fight(withHostile(arena(), runner), 'still', 40);
    const kicks = f.states.map((e) => e.strafe.readyTick).filter((t, i, all) => i > 0 && t !== all[i - 1]);
    expect(kicks.length).toBeGreaterThan(0);
    for (let i = 1; i < kicks.length; i++) expect(kicks[i]! - kicks[i - 1]!).toBeGreaterThanOrEqual(cooldown);
  });

  it('in the belt\'s rocks it still reaches you and fires, steering round them', () => {
    for (const id of ['enemy.red-wake.skirmisher', 'enemy.red-wake.missile-raider']) {
      const s = arena(true);
      expect(s.asteroids.length).toBeGreaterThan(0);
      const f = fight(withHostile(s, content.enemies.get(id)!), 'still', 40);
      expect(f.closest, id).toBeLessThan(content.enemies.get(id)!.weapon.range);
      expect(f.shots, id).toBeGreaterThan(5);
    }
  });

  it('is deterministic: the same fight twice is the same fight', () => {
    const start = withHostile(arena(), content.enemies.get('enemy.red-wake.runner')!);
    const a = fight(start, 'circling', 15);
    const b = fight(start, 'circling', 15);
    expect(b.end).toEqual(a.end);
  });

  it('creatures and constructs keep their own movement and never carry flight state', () => {
    for (const id of ['enemy.fauna.shardling', 'enemy.creature.comet-maw']) {
      const f = fight(withHostile(arena(), content.enemies.get(id)!), 'still', 5);
      for (const e of f.states) {
        expect(e.spin, id).toBe(0);
        expect(e.throttle, id).toBe(0);
        expect(e.strafe, id).toEqual({ readyTick: 0, side: null });
      }
    }
  });
});

describe('content: an enemy\'s own side thrusters', () => {
  it('an enemy may carry its own; a creature or construct may not; the numbers are bounded', () => {
    const withStrafe = (id: string, strafe: unknown) => {
      const raw = rawContent();
      const enemies = raw.enemies as { enemies: { id: string; strafe?: unknown }[] };
      return loadContent({ ...raw, enemies: { ...enemies, enemies: enemies.enemies.map((e) => (e.id === id ? { ...e, strafe } : e)) } });
    };
    const ok = withStrafe('enemy.red-wake.skirmisher', { kick: 90, cooldownSeconds: 4 });
    expect(hostileThrusters(ok, ok.enemies.get('enemy.red-wake.skirmisher')!)).toEqual({ kick: 90, cooldownSeconds: 4 });
    expect(() => withStrafe('enemy.fauna.shardling', { kick: 90, cooldownSeconds: 4 })).toThrow();
    expect(() => withStrafe('enemy.meridian.sentry', { kick: 90, cooldownSeconds: 4 })).toThrow();
    for (const bad of [{ kick: 0, cooldownSeconds: 4 }, { kick: 90, cooldownSeconds: 0 }, { kick: 90 }, { kick: 90, cooldownSeconds: 4, extra: 1 }, 'yes']) expect(() => withStrafe('enemy.red-wake.skirmisher', bad), JSON.stringify(bad)).toThrow();
    // As shipped no enemy carries its own: only the runner's Shade hull has thrusters.
    expect([...content.enemies.values()].filter((d) => d.strafe !== null)).toEqual([]);
  });
});
