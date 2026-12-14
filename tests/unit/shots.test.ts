import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { HOSTILE_GUN_BEAT } from '../../src/domain/arcs.ts';
import { addShots, aimShot, fallenOff, falloffPermille, flightTicksOf, flyOn, gunReach, interceptSeconds, ledDistance, MAX_SHOTS, shotEvery, shotOn, shotPoint, shotSpeedOf, type ShotSpec } from '../../src/domain/shots.ts';
import { QUIET_SYSTEMS } from '../../src/domain/state.ts';

/**
 * M7-COMBAT-PROJECTILES (owner, 2026-12-13: "projectiles should have longer more obvious framerates and not fly to fast,
 * thy should all travel far and lose damage the farther it is near the edges"): the pure shot maths in
 * src/domain/shots.ts. Reach is 1.4 times a gun's full-damage range; damage falls in a straight line from 100% at the
 * range to 40% at the reach; each gun's shots fly at their own speed.
 */

const content = bundledContent();
const rules = content.combat;
const weapon = (id: string) => content.modules.get(id)!.effects.weapon!;
const AC = weapon('module.weapon.autocannon-mk1');
const PL = weapon('module.weapon.pulse-laser-mk1');
const ION = weapon('module.weapon.ion-cannon-mk1');
const RAIL = weapon('module.weapon.railgun-mk1');
const LANCE = weapon('module.weapon.plasma-lance-mk1');
const MISSILES = weapon('module.weapon.missile-rack-mk1');
const PROFILE = { type: 'kinetic', hullPermille: 1000, shieldPermille: 1000, disablePermille: 0 } as const;

const spec = (patch: Partial<ShotSpec> = {}): ShotSpec => ({
  from: 'player',
  target: 'enemy.instance.1',
  gun: 0,
  weapon: 'module.weapon.autocannon-mk1',
  origin: { x: 0, y: 0 },
  at: { x: 0, y: -150, vx: 0, vy: 0, radius: 10 },
  speed: 240,
  reach: 224,
  tick: 100,
  miss: null,
  damage: 5000,
  profile: PROFILE,
  ...patch,
});

describe('reach and falloff (content/combat.json projectiles)', () => {
  it('every gun fires to 1.4 times its full-damage range; a missile rack keeps its range', () => {
    expect(rules.projectiles).toMatchObject({ reachPermille: 1400, falloffFloorPermille: 400, hostileSpeed: 200 });
    expect([AC, PL, ION, RAIL, LANCE].map((w) => [w.range, gunReach(rules, w)])).toEqual([[160, 224], [190, 266], [175, 245], [280, 392], [150, 210]]);
    expect(gunReach(rules, MISSILES)).toBe(MISSILES.range);
  });

  it('damage is whole to the range, then falls in a straight line to 40% at the reach, and stays there past it', () => {
    expect(falloffPermille(rules, AC, 0)).toBe(1000);
    expect(falloffPermille(rules, AC, 160)).toBe(1000);
    expect(falloffPermille(rules, AC, 192)).toBe(700);
    expect(falloffPermille(rules, AC, 224)).toBe(400);
    expect(falloffPermille(rules, AC, 400)).toBe(400);
    expect(fallenOff(rules, AC, 10_000, 192)).toBe(7000);
    expect(fallenOff(rules, AC, 10_000, 100)).toBe(10_000);
    // Invalid distances read as point-blank: never more than whole, never NaN.
    expect(falloffPermille(rules, AC, Number.NaN)).toBe(1000);
    expect(falloffPermille(rules, AC, Number.POSITIVE_INFINITY)).toBe(1000);
  });

  it('each gun has its own shot speed in content; hostile guns fly at the shared speed', () => {
    expect([AC, PL, ION, RAIL, LANCE].map((w) => shotSpeedOf(rules, w))).toEqual([240, 300, 200, 380, 180]);
    const hostile = content.enemies.get('enemy.red-wake.skirmisher')!.weapon;
    expect(shotSpeedOf(rules, hostile)).toBe(200);
  });

  it('a gun with no cadence (the lance) shoots once a beat; others on their cadence', () => {
    expect(shotEvery(LANCE)).toBe(HOSTILE_GUN_BEAT);
    expect(shotEvery(AC)).toBe(AC.cadenceTicks);
    expect([0, 1, 9, 18].map((t) => shotOn(LANCE, t))).toEqual([true, false, true, true]);
    expect(shotOn(AC, AC.cadenceTicks - 7, 7)).toBe(true);
  });
});

describe('flight', () => {
  it('flight time is the distance over the speed at 30 Hz, at least one tick', () => {
    expect(flightTicksOf(240, 240)).toBe(30);
    expect(flightTicksOf(0, 240)).toBe(1);
    expect(flightTicksOf(-5, 240)).toBe(1);
    expect(flightTicksOf(100, 0)).toBe(3000);
  });

  it('leads a moving target: the shot and the target meet at the intercept', () => {
    const target = { x: 0, y: -150, vx: 60, vy: 0 };
    const t = interceptSeconds(0, 0, target, 240);
    const meet = { x: target.x + target.vx * t, y: target.y + target.vy * t };
    expect(Math.hypot(meet.x, meet.y)).toBeCloseTo(240 * t, 6);
    // Standing still: straight at it.
    expect(interceptSeconds(0, 0, { x: 0, y: -240, vx: 0, vy: 0 }, 240)).toBeCloseTo(1, 9);
    // Running away faster than the shot: aimed where it is now, never a negative or endless time.
    const fled = interceptSeconds(0, 0, { x: 0, y: -100, vx: 0, vy: -500 }, 240);
    expect(fled).toBeGreaterThan(0);
    expect(Number.isFinite(fled)).toBe(true);
    // Junk in: still a finite, positive time.
    expect(Number.isFinite(interceptSeconds(0, 0, { x: 0, y: -100, vx: Number.NaN, vy: Number.POSITIVE_INFINITY }, Number.NaN))).toBe(true);
  });

  it('the distance a shot meets its target at: where it is for a target holding still, farther for one running away', () => {
    const from = { x: 0, y: 0 };
    expect(ledDistance(from, from, { x: 0, y: -140, vx: 0, vy: 0 }, 200)).toBeCloseTo(140, 9);
    // Running straight away at 100 from 140, a 200 shot meets it at 280 (1.4 s later).
    expect(ledDistance(from, from, { x: 0, y: -140, vx: 0, vy: -100 }, 200)).toBeCloseTo(280, 6);
    // Closing: nearer. Measured from the firing ship's middle even when the shot leaves a hardpoint beside it.
    expect(ledDistance(from, from, { x: 0, y: -140, vx: 0, vy: 100 }, 200)).toBeLessThan(140);
    expect(ledDistance(from, { x: 10, y: 0 }, { x: 0, y: -140, vx: 0, vy: 0 }, 200)).toBeCloseTo(140, 9);
    expect(Number.isFinite(ledDistance(from, from, { x: 0, y: -140, vx: Number.NaN, vy: 0 }, 200))).toBe(true);
  });

  it('a hit is aimed at the near edge of where the target will be and arrives as it gets there', () => {
    const shot = aimShot(spec());
    expect([shot.ax, shot.ay]).toEqual([0, -140]);
    expect(shot.arriveTick).toBe(100 + flightTicksOf(140, 240));
    expect(shot.endTick).toBe(Math.max(shot.arriveTick + 1, 100 + flightTicksOf(224, 240)));
    expect(shot).toMatchObject({ hit: true, pass: null, passed: false, firedTick: 100, tx: 0, ty: -150 });
    // Led: aimed ahead of a crossing target.
    const led = aimShot(spec({ at: { x: 0, y: -150, vx: 60, vy: 0, radius: 10 } }));
    expect(led.ax).toBeGreaterThan(0);
  });

  it('a miss is aimed clear beside the target (its radius and 6 more), or just across it over or under, and flies on to the reach', () => {
    const left = aimShot(spec({ miss: 'left', damage: 0 }));
    const right = aimShot(spec({ miss: 'right', damage: 0 }));
    // Firing north, left of the line is west.
    expect(left.ax).toBe(-16);
    expect(right.ax).toBe(16);
    const over = aimShot(spec({ miss: 'over', damage: 0 }));
    expect(Math.abs(over.ax)).toBeLessThan(10);
    for (const s of [left, right, over]) {
      expect(s.hit).toBe(false);
      expect(s.endTick).toBeGreaterThan(s.arriveTick);
      expect(s.endTick).toBeGreaterThanOrEqual(100 + flightTicksOf(224, 240));
    }
    // Close in, a miss still flies at least 24 past the point it passes.
    const close = aimShot(spec({ at: { x: 0, y: -300, vx: 0, vy: 0, radius: 10 }, reach: 100, miss: 'left', damage: 0 }));
    expect(close.endTick).toBe(100 + flightTicksOf(Math.hypot(16, 300) + 24, 240));
  });

  it('a shot is drawn along its line at its speed and held where it is gone', () => {
    const shot = aimShot(spec());
    expect(shotPoint(shot, 100)).toEqual({ x: 0, y: 0 });
    const half = shotPoint(shot, 115);
    expect(half.x).toBeCloseTo(0, 9);
    expect(half.y).toBeCloseTo(-120, 9);
    expect(shotPoint(shot, 10_000)).toEqual(shotPoint(shot, shot.endTick));
  });
});

describe('shots kept in flight', () => {
  it('each gets the next serial; flying on keeps it in the air with no hit', () => {
    const one = addShots(QUIET_SYSTEMS, [aimShot(spec()), aimShot(spec({ gun: 1 }))]);
    expect(one.shots.map((s) => s.id)).toEqual(['shot.1', 'shot.2']);
    expect(one.nextShot).toBe(3);
    expect(addShots(one, [])).toBe(one);
    expect(flyOn(one.shots[0]!)).toMatchObject({ id: 'shot.1', hit: false, pass: null, passed: true });
  });

  it(`past ${MAX_SHOTS} in the air, the oldest miss goes first, then the oldest of all`, () => {
    let sys = addShots(QUIET_SYSTEMS, [aimShot(spec({ miss: 'left', damage: 0 }))]);
    sys = addShots(sys, Array.from({ length: MAX_SHOTS }, () => aimShot(spec())));
    expect(sys.shots).toHaveLength(MAX_SHOTS);
    expect(sys.shots.every((s) => s.hit)).toBe(true);
    expect(sys.shots[0]!.id).toBe('shot.2');
    sys = addShots(sys, [aimShot(spec())]);
    expect(sys.shots).toHaveLength(MAX_SHOTS);
    expect(sys.shots[0]!.id).toBe('shot.3');
    expect(sys.nextShot).toBe(MAX_SHOTS + 3);
  });
});
