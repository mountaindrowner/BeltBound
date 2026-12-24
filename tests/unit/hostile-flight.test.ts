import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { SIM_HZ } from '../../src/domain/clock.ts';
import type { EnemyDef, HullDef } from '../../src/domain/content-types.ts';
import { normalizeAngle } from '../../src/domain/flight.ts';
import { avoid, cruise, fliesLikeAShip, flownHull, flyHostile, hostileProfile, hostileThrusters, interceptSeconds, orbitHeading, PILOT, RAM_SPOOL_SECONDS, runPhase, steer, strafeChoice, strafeReadyAt, type FlightOrders, type Steer } from '../../src/domain/hostile-flight.ts';
import { freshEnemy } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState } from '../../src/domain/state.ts';
import { hullProfile } from '../../src/domain/stats.ts';
import { hostileDrive, hostileLifeCues, hostileLifeMemory, type HostileLifeRead } from '../../src/render/hostile-life.ts';

// M7-AI-FLIGHT (src/domain/hostile-flight.ts): hostile ships fly like a player would; side thrusters only with the
// equipment. Pure and deterministic.
const content = bundledContent();
const enemy = (id: string): EnemyDef => content.enemies.get(id)!;
const SKIRMISHER = enemy('enemy.red-wake.skirmisher');
const RUNNER = enemy('enemy.red-wake.runner');
const SIFTER = enemy('enemy.red-wake.missile-raider');
const OPEN = { halfWidth: 100_000, halfHeight: 100_000, asteroids: [] };
const DEG = Math.PI / 180;

const hullOf = (def: EnemyDef): HullDef => flownHull(content, def)!;
const at = (def: EnemyDef, x = 0, y = 0, heading = 0): EnemyState => freshEnemy(def, 'enemy.instance.1', x, y, heading, null, null, null);
const orders = (o: Partial<FlightOrders> = {}): FlightOrders => ({ mode: 'attack', tx: 0, ty: -400, tvx: 0, tvy: 0, targetRadius: 14, top: 100, fleeTop: 120, range: 150, ram: null, cycle: 0, rhythm: { charge: 21, fire: 75 }, regrouping: false, ...o });
const lateral = (e: Pick<EnemyState, 'vx' | 'vy' | 'heading'>): number => e.vx * Math.cos(e.heading) + e.vy * Math.sin(e.heading);
const along = (e: Pick<EnemyState, 'vx' | 'vy' | 'heading'>): number => e.vx * Math.sin(e.heading) - e.vy * Math.cos(e.heading);

describe('who flies like a ship', () => {
  it('every hostile with a hull under it flies; creatures, fauna and constructs keep their own movement', () => {
    const flown = [...content.enemies.values()].filter((d) => fliesLikeAShip(content, d)).map((d) => d.id).sort();
    // Red Meridian's flagships (M8-WORLD-RED) fly hulls: the Aegis a Helix Dominion, the Siege Ark a Union Forge Ark.
    // A Quiet Crossing's interceptor (M8-SIDE-EARLY-1) is the patrol corvette without its patrol.
    expect(flown).toEqual(['enemy.helix.aegis', 'enemy.helix.crossing-corvette', 'enemy.helix.patrol-corvette', 'enemy.helix.shield-frigate', 'enemy.red-wake.breaker', 'enemy.red-wake.crownbreaker', 'enemy.red-wake.missile-raider', 'enemy.red-wake.oath-escort', 'enemy.red-wake.runner', 'enemy.red-wake.siege-ark', 'enemy.red-wake.skirmisher', 'enemy.scavenger.gnat']);
    for (const d of content.enemies.values()) {
      if (d.creature || d.construct) expect(fliesLikeAShip(content, d), d.id).toBe(false);
      else expect(flownHull(content, d)!.sprite, d.id).toBe(d.sprite);
    }
    for (const id of ['enemy.creature.comet-maw', 'enemy.creature.glassmother', 'enemy.creature.glassmother-limb', 'enemy.meridian.beacon', 'enemy.meridian.sentry', 'enemy.fauna.shardling', 'enemy.fauna.lurker']) expect(fliesLikeAShip(content, enemy(id)), id).toBe(false);
    // Art that is no hull's: no flight (it would keep the old movement).
    expect(fliesLikeAShip(content, { ...SKIRMISHER, id: 'enemy.test.odd', sprite: 'sprite.not-a-hull' })).toBe(false);
  });

  it('side thrusters only with the equipment: the Shade-hulled runner; an enemy can carry its own; never a creature', () => {
    const strafers = [...content.enemies.values()].filter((d) => hostileThrusters(content, d) !== null).map((d) => d.id);
    // The runner, and Broken Oath's Fair Share (M8-ENDGAME B1), a runner's Shade under another crew.
    expect(strafers).toEqual(['enemy.red-wake.runner', 'enemy.red-wake.oath-escort']);
    expect(hostileThrusters(content, RUNNER)).toEqual(hullOf(RUNNER).strafe);
    expect(hostileThrusters(content, SKIRMISHER)).toBeNull();
    const own = { kick: 90, cooldownSeconds: 4 };
    expect(hostileThrusters(content, { ...SKIRMISHER, strafe: own })).toEqual(own);
    expect(hostileThrusters(content, { ...RUNNER, strafe: own })).toEqual(own);
    expect(hostileThrusters(content, { ...enemy('enemy.fauna.shardling'), strafe: own })).toBeNull();
  });
});

describe('the flight step (the player\'s, with its hull\'s handling)', () => {
  it('its handling is its hull\'s at its own top speed; a ram run is a hard burn to ram speed', () => {
    const hull = hullOf(SKIRMISHER);
    const p = hostileProfile(hull, 85);
    expect(p).toEqual(hullProfile(hull.turning, 85));
    expect(p.maxSpeed).toBe(85);
    expect(p.turnRate).toBe(4.2);
    const ram = hostileProfile(hull, 50, { speedPercent: 360 });
    expect(ram.maxSpeed).toBeCloseTo(180, 9);
    expect(ram.acceleration).toBeCloseTo(180 / RAM_SPOOL_SECONDS, 9);
    expect(ram.turnRate).toBe(p.turnRate);
  });

  it('turns no faster than its hull lets it, thrusts only along its nose, and never gains speed sideways without thrusters', () => {
    for (const def of [SKIRMISHER, SIFTER, enemy('enemy.red-wake.crownbreaker')]) {
      const hull = hullOf(def);
      const p = hostileProfile(hull, def.speed);
      let e: EnemyState = { ...at(def), vx: 40, vy: 0 };
      // A pilot's stick swinging hard all round: full thrust, the brake now and then.
      for (let i = 0; i < 300; i++) {
        const s: Steer = { heading: normalizeAngle(i * 0.37 + (i % 7) * 1.1), throttle: i % 11 === 0 ? 0.06 : 1, brake: i % 23 === 0, ram: false };
        const next = flyHostile(e, hull, s, def.speed, null, null, def.collisionRadius, OPEN);
        expect(Math.abs(normalizeAngle(next.heading - e.heading)), def.id).toBeLessThanOrEqual(p.turnRate / SIM_HZ + 1e-9);
        expect(Math.abs(next.spin - e.spin), def.id).toBeLessThanOrEqual(p.turnAcceleration / SIM_HZ + 1e-9);
        // Sideways speed relative to the new nose never grows: thrust only adds along the nose; the brake and the speed cap only scale.
        const before = { ...e, heading: next.heading };
        expect(Math.abs(lateral(next)), def.id).toBeLessThanOrEqual(Math.abs(lateral(before)) + 1e-9);
        expect(Math.hypot(next.vx, next.vy), def.id).toBeLessThanOrEqual(Math.max(def.speed, Math.hypot(e.vx, e.vy)) + 1e-9);
        expect(next.strafe).toBe(e.strafe);
        e = next;
      }
    }
  });

  it('from rest it turns before it surges, and keeps its momentum through a turn (it drifts, it does not slide)', () => {
    const hull = hullOf(SKIRMISHER);
    let e = at(SKIRMISHER, 0, 0, 0);
    // Asked to go east from rest facing north: the nose swings first, thrust follows the nose.
    e = flyHostile(e, hull, { heading: Math.PI / 2, throttle: 1, brake: false, ram: false }, 85, null, null, 10, OPEN);
    expect(e.heading).toBeGreaterThan(0);
    expect(e.heading).toBeLessThan(Math.PI / 2);
    expect(Math.abs(lateral(e))).toBeLessThan(1e-9);
    for (let i = 0; i < 90; i++) e = flyHostile(e, hull, { heading: 0, throttle: 1, brake: false, ram: false }, 85, null, null, 10, OPEN);
    expect(e.heading).toBeCloseTo(0, 6);
    expect(along(e)).toBeCloseTo(85, 6);
    // Hard about to the south: for the first ticks it still carries north (momentum), then it comes round.
    const start = e;
    e = flyHostile(e, hull, { heading: Math.PI, throttle: 1, brake: false, ram: false }, 85, null, null, 10, OPEN);
    expect(e.vy).toBeLessThan(0);
    expect(e.y).toBeLessThan(start.y);
  });

  it('above its top speed (a ram spent, a slower phase) it brakes down rather than losing the speed at once; coasting it does not', () => {
    const hull = hullOf(SKIRMISHER);
    const fast: EnemyState = { ...at(SKIRMISHER), vx: 0, vy: -200 };
    const braked = flyHostile(fast, hull, { heading: 0, throttle: 1, brake: false, ram: false }, 85, null, null, 10, OPEN);
    // Off the throttle (a touch left to steer by) and on the brake: down by nearly the full 220 u/s² this tick.
    expect(-braked.vy).toBeCloseTo(200 - (220 - PILOT.steerThrottle * hostileProfile(hull, 85).acceleration) / SIM_HZ, 6);
    const coast = flyHostile(fast, hull, { heading: 0, throttle: 0, brake: false, ram: false }, 85, null, null, 10, OPEN);
    expect(-coast.vy).toBeCloseTo(200 - 28 / SIM_HZ, 6);
    const ram = flyHostile(fast, hull, { heading: 0, throttle: 1, brake: false, ram: true }, 85, { speedPercent: 300 }, null, 10, OPEN);
    expect(-ram.vy).toBeGreaterThan(200);
  });

  it('a strafe kick goes straight across the nose and starts the cooldown; bad numbers in the stick change nothing odd', () => {
    const hull = hullOf(RUNNER);
    const thrusters = hostileThrusters(content, RUNNER)!;
    const e = at(RUNNER, 0, 0, 0);
    const kicked = flyHostile(e, hull, { heading: 0, throttle: 0, brake: false, ram: false }, 115, null, { side: 'right', speed: thrusters.kick, readyTick: strafeReadyAt(thrusters, 300) }, 10, OPEN);
    expect(kicked.vx).toBeGreaterThan(thrusters.kick * 0.9);
    expect(kicked.heading).toBe(0);
    expect(kicked.strafe).toEqual({ readyTick: 300 + 2.5 * SIM_HZ, side: 'right' });
    const odd = flyHostile(e, hull, { heading: Number.NaN, throttle: Number.POSITIVE_INFINITY, brake: false, ram: false }, 115, null, null, 10, OPEN);
    for (const v of [odd.x, odd.y, odd.vx, odd.vy, odd.heading, odd.spin, odd.throttle]) expect(Number.isFinite(v)).toBe(true);
    expect(odd.heading).toBe(0);
  });

  it('is deterministic: the same stick gives the same flight', () => {
    const hull = hullOf(SKIRMISHER);
    const fly = (): EnemyState => {
      let e = at(SKIRMISHER, 10, 20, 1);
      for (let i = 0; i < 120; i++) e = flyHostile(e, hull, { heading: Math.sin(i / 9) * 3, throttle: 1, brake: i % 40 === 0, ram: false }, 85, null, null, 10, OPEN);
      return e;
    };
    expect(fly()).toEqual(fly());
  });
});

describe('the pilot', () => {
  it('cruise: brakes well over, full thrust under or at its top, a touch to steer by between', () => {
    expect(cruise(120, 100, 120)).toEqual({ throttle: PILOT.steerThrottle, brake: true });
    expect(cruise(50, 100, 120)).toEqual({ throttle: 1, brake: false });
    expect(cruise(119, 120, 120)).toEqual({ throttle: 1, brake: false });
    expect(cruise(101, 100, 120)).toEqual({ throttle: PILOT.steerThrottle, brake: false });
  });

  it('steers round a rock across its line, and only one in reach', () => {
    const rock = [{ x: 0, y: -60, radius: 20 }];
    const h = avoid(0, 0, 0, 10, 80, rock, 1000);
    expect(Math.abs(h)).toBeGreaterThan(20 * DEG);
    expect(avoid(0, 0, 0, 10, 80, rock, 30)).toBe(0);
    expect(avoid(0, 0, Math.PI, 10, 80, rock, 1000)).toBe(Math.PI);
    expect(avoid(0, 0, 0, 10, 80, [{ x: 200, y: -60, radius: 20 }], 1000)).toBe(0);
  });

  it('leads a moving target by up to a second; a still one, or bad numbers, not at all', () => {
    expect(interceptSeconds(0, -100, 0, 0, 100)).toBe(0);
    expect(interceptSeconds(0, -100, 50, 0, 100)).toBeCloseTo(PILOT.leadSeconds, 9);
    // Coming straight at it: they meet at the closing speed (150 u/s over 50).
    expect(interceptSeconds(0, -50, 0, 50, 100)).toBeCloseTo(1 / 3, 9);
    expect(interceptSeconds(0, -100, 0, -200, 100)).toBe(PILOT.leadSeconds);
    expect(interceptSeconds(Number.NaN, 0, 1, 1, 100)).toBe(0);
    expect(interceptSeconds(0, -100, 10, 0, 0)).toBe(0);
  });

  it('closing: nose for the target, full thrust; fleeing: nose away; disabled: hands off', () => {
    const e = at(SKIRMISHER);
    expect(steer(SKIRMISHER, e, orders({ mode: 'approach', tx: 400, ty: 0 }), [])).toEqual({ heading: Math.PI / 2, throttle: 1, brake: false, ram: false });
    expect(steer(SKIRMISHER, e, orders({ mode: 'flee', tx: 400, ty: 0 }), []).heading).toBeCloseTo(-Math.PI / 2, 9);
    expect(steer(SKIRMISHER, e, orders({ mode: 'drift' }), [])).toEqual({ heading: 0, throttle: 0, brake: false, ram: false });
  });

  it('a fixed gun flies attack runs: in on the nose, breaks off close, extends, comes about', () => {
    const o = orders({ tx: 0, ty: -400, range: 150 });
    expect(runPhase({ x: 0, y: -260, heading: 0, vx: 0, vy: -85 }, SKIRMISHER, o)).toBe('run');
    expect(runPhase({ x: 0, y: -360, heading: 0, vx: 0, vy: -85 }, SKIRMISHER, o)).toBe('break');
    // Past it, going away: extend, then come about at the turn-in distance.
    expect(runPhase({ x: 0, y: -460, heading: 0, vx: 0, vy: -85 }, SKIRMISHER, { ...o, cycle: 100 })).toBe('extend');
    expect(runPhase({ x: 0, y: -540, heading: 0, vx: 0, vy: -85 }, SKIRMISHER, o)).toBe('about');
    // Tailed: going straight away but the target keeps pace behind (or its engines crawl): it turns and fights.
    expect(runPhase({ x: 0, y: -490, heading: 0, vx: 0, vy: -85 }, SKIRMISHER, { ...o, cycle: 100 })).toBe('extend');
    expect(runPhase({ x: 0, y: -490, heading: 0, vx: 0, vy: -85 }, SKIRMISHER, { ...o, cycle: 100, tvx: 0, tvy: -80 })).toBe('about');
    expect(runPhase({ x: 0, y: -490, heading: 0, vx: 0, vy: -21 }, SKIRMISHER, { ...o, cycle: 100 })).toBe('about');
    // Not yet going away (still turning out of the break): not tailed, it extends; bad target speeds count as still.
    expect(runPhase({ x: 0, y: -490, heading: -0.9, vx: -85, vy: -10 }, SKIRMISHER, { ...o, cycle: 100, tvx: -80, tvy: 0 })).toBe('extend');
    expect(runPhase({ x: 0, y: -490, heading: 0, vx: 0, vy: -85 }, SKIRMISHER, { ...o, cycle: 100, tvx: Number.NaN, tvy: Number.POSITIVE_INFINITY })).toBe('extend');
    // Breaking, it turns well off the target; running in, the nose goes on it.
    expect(Math.abs(steer(SKIRMISHER, { x: 0, y: -360, heading: 0, vx: 0, vy: -85 }, o, []).heading)).toBeCloseTo(PILOT.breakDegrees * DEG, 6);
    expect(steer(SKIRMISHER, { x: 0, y: -260, heading: 0.2, vx: 0, vy: -85 }, o, []).heading).toBeCloseTo(0, 9);
  });

  it('swinging guns circle the target nose first; a ram lines up braking, then drives down its nose', () => {
    const e = { ...at(SIFTER, 0, 0, Math.PI / 2), vx: 90, vy: 0 };
    const h = orbitHeading(e, 'turret', 0, -154, 220);
    // On the ring (70% of range), it flies across the line to the target, not at it.
    expect(Math.abs(normalizeAngle(h - Math.PI / 2))).toBeLessThan(30 * DEG);
    expect(steer(SIFTER, e, orders({ tx: 0, ty: -154, range: 220 }), []).heading).toBeCloseTo(h, 9);
    const boss = enemy('enemy.red-wake.crownbreaker');
    const ram = orders({ ram: { speedPercent: 360 }, tx: 300, ty: 0 });
    expect(steer(boss, at(boss), { ...ram, cycle: 5 }, [])).toMatchObject({ heading: Math.PI / 2, brake: true, ram: false });
    expect(steer(boss, at(boss), { ...ram, cycle: 30 }, [])).toEqual({ heading: 0, throttle: 1, brake: false, ram: true });
  });
});

describe('side thrusters, used sensibly', () => {
  const base = createNewGame(content);
  const state = (o: { firing?: boolean; chargeTick?: number | null; tick?: number; heading?: number } = {}) => ({
    ...base,
    tick: o.tick ?? 1000,
    target: 'enemy.instance.1',
    ship: { ...base.ship, x: 0, y: 0, heading: o.heading ?? 0 },
    combat: { ...base.combat, firing: o.firing ?? false },
    systems: { ...base.systems, volley: { ...base.systems.volley, chargeTick: o.chargeTick ?? null } },
  });
  const ahead = { ...at(RUNNER, 0, -200, Math.PI / 2), mode: 'attack' as const };
  const o = orders({ tx: 0, ty: 0, range: 170 });
  const thrusters = hostileThrusters(content, RUNNER);

  it('kicks when your nose is on it while you fire, or your charged volley is about to go; not otherwise', () => {
    expect(strafeChoice(state({ firing: true }), RUNNER, ahead, thrusters, o, false, true)).not.toBeNull();
    expect(strafeChoice(state({ chargeTick: 1000 - PILOT.volleyHeldTicks }), RUNNER, ahead, thrusters, o, false, true)).not.toBeNull();
    expect(strafeChoice(state({ chargeTick: 1000 - 2 }), RUNNER, ahead, thrusters, o, false, true)).toBeNull();
    // Firing, but your nose is well off it: no reason.
    expect(strafeChoice(state({ firing: true, heading: Math.PI / 2 }), RUNNER, ahead, thrusters, o, false, true)).toBeNull();
    // Holding steady out of the fight: nothing.
    expect(strafeChoice(state(), RUNNER, ahead, thrusters, o, false, true)).toBeNull();
  });

  it('never without thrusters, while they recharge, with its engines out, when not attacking, or at a freighter', () => {
    const firing = state({ firing: true });
    expect(strafeChoice(firing, SKIRMISHER, ahead, hostileThrusters(content, SKIRMISHER), o, false, true)).toBeNull();
    expect(strafeChoice(firing, RUNNER, { ...ahead, strafe: { readyTick: 1001, side: 'left' } }, thrusters, o, false, true)).toBeNull();
    expect(strafeChoice(firing, RUNNER, ahead, thrusters, o, true, true)).toBeNull();
    expect(strafeChoice(firing, RUNNER, ahead, thrusters, { ...o, mode: 'approach' }, false, true)).toBeNull();
    expect(strafeChoice(firing, RUNNER, ahead, thrusters, o, false, false)).toBeNull();
  });

  it('slips aside as a fixed-gun attack run breaks off', () => {
    const breaking = { ...at(RUNNER, 0, 40, 0), mode: 'attack' as const, vx: 0, vy: -100 };
    expect(runPhase(breaking, RUNNER, o)).toBe('break');
    expect(strafeChoice(state(), RUNNER, breaking, thrusters, o, false, true)).not.toBeNull();
  });
});

describe('engines and the life rig read the real flight (render)', () => {
  it('a flown hostile\'s plume follows the thrust it applied and its parts its real velocity; others as before', () => {
    expect(hostileDrive(true, { vx: 3, vy: -4, throttle: 1 }, { share: 0.2, vx: 9, vy: 9 })).toEqual({ throttle: 1, vx: 3, vy: -4 });
    expect(hostileDrive(true, { vx: 3, vy: -4, throttle: 0 }, { share: 1, vx: 9, vy: 9 })).toEqual({ throttle: 0, vx: 3, vy: -4 });
    expect(hostileDrive(true, { vx: 0, vy: 0, throttle: Number.NaN }, { share: 1, vx: 0, vy: 0 }).throttle).toBe(0);
    expect(hostileDrive(false, { vx: 3, vy: -4, throttle: 0 }, { share: 1, vx: 9, vy: 8 })).toEqual({ throttle: 1, vx: 9, vy: 8 });
  });

  it('side puffs only on a strafe kick: its thrusters\' ready tick moving on, to the side it kicked', () => {
    const read: HostileLifeRead = { share: 0.5, attacking: true, shield: 0, shieldMax: 0, launched: false, dead: false, strafeReadyTick: 0, strafeSide: null, paused: false, dtMs: 16 };
    const mem = hostileLifeMemory();
    expect(hostileLifeCues(mem, read).strafeKick).toBe(0);
    expect(hostileLifeCues(mem, read).strafeKick).toBe(0);
    expect(hostileLifeCues(mem, { ...read, strafeReadyTick: 900, strafeSide: 'right' }).strafeKick).toBe(1);
    expect(hostileLifeCues(mem, { ...read, strafeReadyTick: 900, strafeSide: 'right' }).strafeKick).toBe(0);
    expect(hostileLifeCues(mem, { ...read, strafeReadyTick: 1000, strafeSide: 'left' }).strafeKick).toBe(-1);
    // The first frame (a save loaded, a hostile arriving) is not a kick; nor while disabled.
    expect(hostileLifeCues(hostileLifeMemory(), { ...read, strafeReadyTick: 900, strafeSide: 'right' }).strafeKick).toBe(0);
    const dead = hostileLifeMemory();
    hostileLifeCues(dead, read);
    expect(hostileLifeCues(dead, { ...read, strafeReadyTick: 900, strafeSide: 'right', dead: true }).strafeKick).toBe(0);
  });
});
