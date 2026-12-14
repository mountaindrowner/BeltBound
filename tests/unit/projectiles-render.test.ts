import { describe, expect, it } from 'vitest';
import { aimShot, flyOn, type ShotSpec } from '../../src/domain/shots.ts';
import type { ShotState } from '../../src/domain/state.ts';
import { hostileShotLook, SHOT_EASE_TICKS, SHOT_FADE_TICKS, shotFrame, shotHead, shotPixels, type ShotLook } from '../../src/render/projectiles.ts';
import { HOSTILE_CORE, SIDE_LOOKS } from '../../src/render/weapon-fx.ts';
import { tracerStyle } from '../../src/render/weapon-mounts.ts';

/**
 * M7-COMBAT-PROJECTILES: shots drawn from the simulation (src/render/projectiles.ts). A hit flies into its target and is
 * gone as it lands; a miss flies on past and fades; each gun keeps its own look with frames of animation, whole pixels,
 * held on its first frame under Reduce motion.
 */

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
  profile: { type: 'kinetic', hullPermille: 1000, shieldPermille: 1000, disablePermille: 0 },
  ...patch,
});
const shot = (patch: Partial<ShotSpec> = {}): ShotState => ({ id: 'shot.1', ...aimShot(spec(patch)) });
const ours = (module: string): ShotLook => {
  const style = tracerStyle(module);
  return { kind: style.shot, colour: style.colour, core: style.core, trail: style.trail, side: SIDE_LOOKS.ours, rimmed: true };
};
const GUNS = ['module.weapon.autocannon-mk1', 'module.weapon.pulse-laser-mk1', 'module.weapon.ion-cannon-mk1', 'module.weapon.railgun-mk1', 'module.weapon.plasma-lance-mk1'];

describe('where a shot is drawn', () => {
  it('a hit flies from the muzzle to the target and is gone as it lands', () => {
    const s = shot();
    const start = shotHead(s, 100, null, null)!;
    expect([start.x, start.y, start.alpha]).toEqual([0, 0, 1]);
    const mid = shotHead(s, 110, null, null)!;
    expect(mid.y).toBeCloseTo(-80, 6);
    expect([mid.ux, mid.uy]).toEqual([0, -1]);
    expect(shotHead(s, s.arriveTick, null, null)).toBeNull();
    expect(shotHead(s, s.arriveTick - 0.1, null, null)).not.toBeNull();
  });

  it('a hit follows a target that moved off where it was led: by arrival it meets its edge', () => {
    const s = shot();
    const live = { x: 30, y: -150, radius: 10 };
    const near = shotHead(s, s.arriveTick - 0.001, live, null)!;
    expect(near.x).toBeCloseTo(30, 1);
    // At the muzzle nothing has moved yet.
    expect(shotHead(s, 100, live, null)!.x).toBe(0);
  });

  it('it eases from the drawn barrel tip onto its line over its first ticks', () => {
    const s = shot();
    expect(shotHead(s, 100, null, { x: 4, y: -2 })!.x).toBe(4);
    expect(shotHead(s, 100 + SHOT_EASE_TICKS / 2, null, { x: 4, y: -2 })!.x).toBeCloseTo(2, 6);
    expect(shotHead(s, 100 + SHOT_EASE_TICKS, null, { x: 4, y: -2 })!.x).toBeCloseTo(0, 6);
  });

  it('a miss passes beside the target, flies on to its reach and fades over its last ticks; over and under have their layer', () => {
    const left = shot({ miss: 'left', damage: 0 });
    const past = shotHead(left, left.arriveTick + 2, null, null)!;
    expect(past.y).toBeLessThan(-150);
    expect(past.x).toBeLessThan(0);
    expect(shotHead(left, left.endTick - SHOT_FADE_TICKS / 2, null, null)!.alpha).toBeCloseTo(0.5, 6);
    expect(shotHead(left, left.endTick, null, null)).toBeNull();
    const over = shot({ miss: 'over', damage: 0 });
    const crossing = shotHead(over, over.arriveTick, null, null)!;
    expect(crossing.layer).toBe('over');
    expect(crossing.lift).toBeGreaterThan(0);
    expect(shotHead(shot({ miss: 'under', damage: 0 }), over.arriveTick, null, null)!.layer).toBe('under');
    // A hit on a target that is gone flies on, drawn like a miss past where it would have landed.
    const lost = flyOn(shot());
    expect(shotHead(lost, lost.arriveTick + 1, null, null)).not.toBeNull();
  });
});

describe('how a shot looks', () => {
  it('every gun has its own projectile with a longer trail than the old bolts; the railgun the longest', () => {
    const kinds = GUNS.map((m) => tracerStyle(m).shot);
    expect(kinds).toEqual(['slug', 'pulse', 'orb', 'rail', 'blob']);
    for (const m of GUNS) expect(tracerStyle(m).trail, m).toBeGreaterThanOrEqual(14);
    expect(Math.max(...GUNS.map((m) => tracerStyle(m).trail))).toBe(tracerStyle('module.weapon.railgun-mk1').trail);
  });

  it('is whole pixels, animates over its frames, and the head sits on top of the trail', () => {
    for (const m of GUNS) {
      const look = ours(m);
      const a = shotPixels(look, 50, 60, 0, -1, 100, 0);
      const b = shotPixels(look, 50, 60, 0, -1, 100, 1);
      expect(a.length, m).toBeGreaterThan(4);
      for (const p of [...a, ...b]) {
        expect(Number.isInteger(p.x) && Number.isInteger(p.y) && Number.isInteger(p.w) && Number.isInteger(p.h), m).toBe(true);
        expect(p.alpha).toBeGreaterThan(0);
        expect(p.alpha).toBeLessThanOrEqual(1);
      }
      expect(JSON.stringify(a), m).not.toBe(JSON.stringify(b));
      // The trail runs back behind the head (south when flying north), never ahead of it past a couple of pixels.
      expect(Math.max(...a.map((p) => p.y + p.h)), m).toBeGreaterThan(60 + 6);
      expect(Math.min(...a.map((p) => p.y)), m).toBeGreaterThanOrEqual(60 - 4);
    }
  });

  it('the trail never reaches back past the muzzle', () => {
    const fresh = shotPixels(ours('module.weapon.railgun-mk1'), 50, 60, 0, -1, 3, 0);
    expect(Math.max(...fresh.map((p) => p.y + p.h))).toBeLessThanOrEqual(60 + 3 + 3);
  });

  it('yours are bigger than theirs; theirs is the diamond with the hostile core', () => {
    const mine = shotPixels(ours('module.weapon.autocannon-mk1'), 50, 60, 0, -1, 100, 0);
    const theirs = shotPixels(hostileShotLook(SIDE_LOOKS.theirs, HOSTILE_CORE), 50, 60, 0, -1, 100, 0);
    expect(theirs.some((p) => p.colour === HOSTILE_CORE)).toBe(true);
    const area = (ps: readonly { w: number; h: number }[]): number => ps.reduce((n, p) => n + p.w * p.h, 0);
    expect(area(mine)).toBeGreaterThan(area(theirs));
  });

  it('Reduce motion holds every shot on its first frame', () => {
    expect([0, 70, 140, 210].map((ms) => shotFrame(ms, 4, true))).toEqual([0, 0, 0, 0]);
    expect([0, 70, 140, 210].map((ms) => shotFrame(ms, 4, false))).toEqual([0, 1, 2, 3]);
    expect(shotFrame(Number.NaN, 2, false)).toBe(0);
  });
});
