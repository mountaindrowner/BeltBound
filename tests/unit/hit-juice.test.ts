import { describe, expect, it } from 'vitest';
import { withManualAim } from '../../src/application/aim-views.ts';
import { actionBar, MANUAL_AIM_WORD } from '../../src/application/hud-views.ts';
import type { TargetView } from '../../src/application/selectors.ts';
import { RETICLE_REACH, reticleRects } from '../../src/render/aim-reticle.ts';
import { addChunks, bigHitOf, chunkAlpha, chunkSize, dodgeStreaks, DODGE_CUE_MS, heavyGun, HITSTOP, hitstop, KILL_DEBRIS, KILL_MARK_MS, killDebris, killKick, killMark, NO_HITSTOP, shotLineAlpha, stepChunks } from '../../src/render/hit-juice.ts';
import { notchesShown } from '../../src/render/lock-reticle.ts';

/** M7-COMBAT-FEEL hit and kill juice (render only) and the manual-aim follow-ups: pure helpers, whole pixels, the settings. */
const ON = { reducedMotion: false, screenEffects: true };
const RAIL = 'module.weapon.railgun-mk1';
const LANCE = 'module.weapon.plasma-lance-mk1';
const CANNON = 'module.weapon.autocannon-mk1';

describe('hitstop', () => {
  it('big hits: a railgun slug or a plasma lance (editions too), a crit by share, nothing for a light gun', () => {
    expect(heavyGun(RAIL)).toBe('rail');
    expect(heavyGun(`${LANCE}.heavy`)).toBe('plasma');
    expect(heavyGun(CANNON)).toBeNull();
    expect(bigHitOf([0, 5000], [CANNON, RAIL], 5000, 180_000)).toBe('rail');
    expect(bigHitOf([5000, 0], [CANNON, RAIL], 5000, 180_000)).toBeNull();
    expect(bigHitOf([900, 0], [LANCE, CANNON], 900, 180_000)).toBe('plasma');
    expect(bigHitOf([22_500], [CANNON], 22_500, 180_000)).toBe('crit');
    expect(bigHitOf(undefined, [], 100, 0)).toBeNull();
    expect(bigHitOf([1], [RAIL], Number.NaN, Number.NaN)).toBe('rail');
  });

  it('holds 2 frames for a heavy hit, 3 for a crit or a part, at most one in the gap, off under Reduce motion or Screen effects off', () => {
    const a = hitstop(NO_HITSTOP, 'rail', 1000, ON);
    expect(a.frames).toBe(HITSTOP.heavyFrames);
    expect(HITSTOP.heavyFrames).toBe(2);
    expect(hitstop(a.memory, 'crit', 1000 + HITSTOP.gapMs - 1, ON).frames).toBe(0);
    expect(hitstop(a.memory, 'part', 1000 + HITSTOP.gapMs, ON).frames).toBe(3);
    expect(hitstop(NO_HITSTOP, 'crit', 1000, { reducedMotion: true, screenEffects: true }).frames).toBe(0);
    expect(hitstop(NO_HITSTOP, 'crit', 1000, { reducedMotion: false, screenEffects: false }).frames).toBe(0);
    expect(hitstop(NO_HITSTOP, null, 1000, ON).frames).toBe(0);
    expect(hitstop(NO_HITSTOP, 'rail', Number.NaN, ON).frames).toBe(0);
  });

  it('a plasma lance burning every tick holds once, at the start of a burst', () => {
    let m = NO_HITSTOP;
    let held = 0;
    for (let t = 0; t < 3000; t += 33) {
      const r = hitstop(m, 'plasma', t, ON);
      m = r.memory;
      if (r.frames > 0) held++;
    }
    expect(held).toBe(1);
    expect(hitstop(m, 'plasma', 3000 + HITSTOP.burstQuietMs, ON).frames).toBe(2);
  });
});

describe('kill debris', () => {
  it('a fixed fan of chunks, fewer under Reduce motion or Screen effects off, capped across kills', () => {
    const full = killDebris(10.4, -3.6, 20, 0, 7, false);
    expect(full).toHaveLength(KILL_DEBRIS.count);
    expect(killDebris(0, 0, 0, 0, 7, true)).toHaveLength(KILL_DEBRIS.fewCount);
    expect(killDebris(10.4, -3.6, 20, 0, 7, false)).toEqual(full);
    for (const c of full) {
      expect([c.x, c.y, c.w, c.h].every(Number.isInteger)).toBe(true);
      expect(Math.hypot(c.vx - 10, c.vy)).toBeLessThanOrEqual(KILL_DEBRIS.maxSpeed + 1e-9);
      expect(c.life).toBeGreaterThanOrEqual(KILL_DEBRIS.minLife);
    }
    let alive = addChunks([], full);
    for (let i = 0; i < 6; i++) alive = addChunks(alive, killDebris(0, 0, 0, 0, i, false));
    expect(alive.length).toBe(KILL_DEBRIS.cap);
    expect(killDebris(0, 0, Number.NaN, Number.POSITIVE_INFINITY, Number.NaN, false).every((c) => Number.isFinite(c.vx) && Number.isFinite(c.vy))).toBe(true);
  });

  it('drifts slowly, slows, fades in flat steps and is gone within its life', () => {
    let chunks = killDebris(0, 0, 0, 0, 1, false);
    const first = chunks[1]!;
    const x0 = first.x;
    chunks = stepChunks(chunks, 1000);
    expect(Math.abs(first.x - x0)).toBeLessThan(KILL_DEBRIS.maxSpeed);
    expect([1, 0.75, 0.5, 0.25]).toContain(chunkAlpha(0.6, 1));
    expect(chunkAlpha(0.1, 1)).toBe(1);
    expect(chunkAlpha(1, 1)).toBe(0);
    for (let i = 0; i < 40; i++) chunks = stepChunks(chunks, 100);
    expect(chunks).toHaveLength(0);
    expect(stepChunks(killDebris(0, 0, 0, 0, 1, false), Number.NaN)).toHaveLength(KILL_DEBRIS.count);
    // A chunk turns by swapping its sides, never under Reduce motion.
    expect(chunkSize({ w: 3, h: 2, age: 0.4 }, false)).toEqual({ w: 2, h: 3 });
    expect(chunkSize({ w: 3, h: 2, age: 0.4 }, true)).toEqual({ w: 3, h: 2 });
  });

  it('the kick shoves the view away from the blast and eases back; none under Reduce motion or with Screen effects off', () => {
    expect(killKick(0, 0, false, true)).toEqual({ x: -3, y: 0 });
    expect(killKick(0, Math.PI / 2, false, true)).toEqual({ x: 0, y: -3 });
    expect(killKick(200, 0, false, true)).toEqual({ x: 0, y: 0 });
    expect(killKick(0, 0, true, true)).toEqual({ x: 0, y: 0 });
    expect(killKick(0, 0, false, false)).toEqual({ x: 0, y: 0 });
  });
});

describe('your killing shot', () => {
  it('a short glint in whole pixels with a white core, then nothing; still under Reduce motion; the shot line only without it', () => {
    const early = killMark(40, false);
    expect(early.length).toBeGreaterThan(0);
    for (const r of early) expect([r.x, r.y, r.w, r.h].every(Number.isInteger)).toBe(true);
    expect(early.some((r) => r.colour === 0xffffff)).toBe(true);
    expect(killMark(KILL_MARK_MS, false)).toEqual([]);
    expect(killMark(40, true)).toEqual(killMark(250, true));
    expect(shotLineAlpha(20, false)).toBe(1);
    expect(shotLineAlpha(20, true)).toBe(0);
    expect(shotLineAlpha(500, false)).toBe(0);
  });
});

describe('the clean dodge cue', () => {
  it('three streaks behind the hull, the way it moves; a ring flash only on the first frames and never under Reduce motion', () => {
    const cue = dodgeStreaks(10, 0, 9, false, true);
    expect(cue.lines).toHaveLength(3);
    // Moving east (angle 0): the streaks trail west of the hull.
    for (const l of cue.lines) expect(l.x0).toBeLessThan(0);
    for (const l of cue.lines) expect([l.x0, l.y0, l.x1, l.y1].every(Number.isInteger)).toBe(true);
    expect(cue.ring).toBe(12);
    expect(dodgeStreaks(10, 0, 9, true, true).ring).toBeNull();
    expect(dodgeStreaks(10, 0, 9, false, false).ring).toBeNull();
    expect(dodgeStreaks(DODGE_CUE_MS, 0, 9, false, true).lines).toEqual([]);
    expect(dodgeStreaks(10, Number.NaN, 9, false, true).lines).toEqual([]);
  });
});

describe('manual-aim follow-ups', () => {
  it('the reticle is bigger (eight-pixel arms) and its reach is known', () => {
    const rects = reticleRects([{ group: 'left', guns: 1, bearing: 1, held: false, firing: false }], false);
    const left = rects.find((r) => r.colour !== 0x080d19 && r.x < 0 && r.y === 0)!;
    expect(left.w).toBe(8);
    expect(left.x).toBe(-13);
    expect(RETICLE_REACH).toBe(16);
  });

  it('the lock notches give way while the reticle is on or near the locked hostile; Auto keeps them', () => {
    expect(notchesShown(null, 0, 0, 12, RETICLE_REACH)).toBe(true);
    expect(notchesShown({ x: 3, y: -2 }, 0, 0, 12, RETICLE_REACH)).toBe(false);
    expect(notchesShown({ x: 0, y: 30 }, 0, 0, 12, RETICLE_REACH)).toBe(false);
    expect(notchesShown({ x: 31, y: 0 }, 0, 0, 12, RETICLE_REACH)).toBe(true);
    expect(notchesShown({ x: Number.NaN, y: 0 }, 0, 0, 12, RETICLE_REACH)).toBe(true);
  });

  it("the HUD's big button says AIM under manual aim, like the target card; FIRE under Auto", () => {
    const view = { id: 'enemy.instance.1', kind: 'ship', name: 'Raider', detail: '', status: [], x: 0, y: 0, radius: 10, distance: 0, hostile: true, action: { kind: 'attack', label: 'FIRE', enabled: true, reason: 'In range' } } as unknown as TargetView;
    expect(actionBar(view).primary).toMatchObject({ word: 'FIRE' });
    const manual = actionBar(withManualAim(view));
    expect(manual.primary).toMatchObject({ word: MANUAL_AIM_WORD });
    expect(manual.primary!.action.enabled).toBe(false);
  });
});
