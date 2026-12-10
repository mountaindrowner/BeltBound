import { describe, expect, it } from 'vitest';
import { speedGauge, SPEED_FAST_AT } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { BIG_SHIP_VIEW, bigShipZoom, CAMERA_TUNING, leadTarget, pushOffset, REST_RIG, stepCamera, VIEW_TUNING, zoomedHeight, zoomTarget, type CameraInput, type CameraRig } from '../../src/render/flight-camera.ts';
import { cellHash, dustSpecks, DUST_TUNING } from '../../src/render/motion-dust.ts';
import { depthBlur } from '../../src/render/depth-blur.ts';

/** Flight feel (M6-FEEL-01): the camera's lead, widening and push, the dust, and the speed gauge. Render and view only. */

const HALF = { halfW: 320, halfH: 135 };
const input = (over: Partial<CameraInput>): CameraInput => ({ vx: 0, vy: 0, share: 0, throttle: 0, heading: 0, dtMs: 1000 / 60, ...HALF, reducedMotion: false, still: false, ...over });
const run = (rig: CameraRig, over: Partial<CameraInput>, frames: number): CameraRig => {
  let r = rig;
  for (let i = 0; i < frames; i++) r = stepCamera(r, input(over));
  return r;
};

describe('the flight camera leads the ship at speed (M6-FEEL-01)', () => {
  it('no lead at rest or crawling; at top speed it leads along the motion by a share of the half-view', () => {
    expect(leadTarget({ vx: 0, vy: 0, share: 0, ...HALF })).toEqual({ x: 0, y: 0 });
    expect(leadTarget({ vx: 10, vy: 0, share: CAMERA_TUNING.leadFrom, ...HALF })).toEqual({ x: 0, y: 0 });
    const east = leadTarget({ vx: 110, vy: 0, share: 1, ...HALF });
    expect(east.x).toBeCloseTo(CAMERA_TUNING.leadShare * HALF.halfW, 6);
    expect(east.y).toBeCloseTo(0, 6);
    const south = leadTarget({ vx: 0, vy: 110, share: 1, ...HALF });
    expect(south.y).toBeCloseTo(CAMERA_TUNING.leadShare * HALF.halfH, 6);
    // Halfway between, it is on the ellipse: shorter than the wide axis, longer than the short one.
    const diag = leadTarget({ vx: 80, vy: 80, share: 1, ...HALF });
    const len = Math.hypot(diag.x, diag.y);
    expect(len).toBeGreaterThan(CAMERA_TUNING.leadShare * HALF.halfH);
    expect(len).toBeLessThan(CAMERA_TUNING.leadShare * HALF.halfW);
    // Grows with speed, never past the top.
    const half = leadTarget({ vx: 55, vy: 0, share: 0.5, ...HALF });
    expect(half.x).toBeGreaterThan(0);
    expect(half.x).toBeLessThan(east.x);
    expect(leadTarget({ vx: 500, vy: 0, share: 7, ...HALF }).x).toBeCloseTo(east.x, 6);
  });

  it('eases in whole pixels: it moves smoothly toward the lead, never jumps, and settles back when you stop', () => {
    let rig = REST_RIG;
    let last = 0;
    let biggestStep = 0;
    for (let i = 0; i < 240; i++) {
      rig = stepCamera(rig, input({ vx: 110, share: 1, throttle: 1, heading: Math.PI / 2 }));
      expect(Number.isInteger(rig.shownX) && Number.isInteger(rig.shownY)).toBe(true);
      biggestStep = Math.max(biggestStep, Math.abs(rig.shownX - last));
      last = rig.shownX;
    }
    // At most a few pixels a frame at 60 fps (the swing cap), and it gets there.
    expect(biggestStep).toBeLessThanOrEqual(Math.ceil((CAMERA_TUNING.leadMaxStep / 60) + 1));
    expect(rig.shownX).toBeGreaterThanOrEqual(Math.round(CAMERA_TUNING.leadShare * HALF.halfW) - 1);
    // Holding top speed, the shown lead does not flicker by a pixel.
    const held = new Set<number>();
    for (let i = 0; i < 120; i++) {
      rig = stepCamera(rig, input({ vx: 110, vy: i % 2 ? 0.4 : -0.4, share: 1, throttle: 1, heading: Math.PI / 2 }));
      held.add(rig.shownX);
    }
    expect(held.size).toBe(1);
    rig = run(rig, { still: true }, 300);
    expect(rig.shownX).toBe(0);
  });

  it('is frame-rate independent: 30 and 120 fps reach about the same lead after the same time', () => {
    let a = REST_RIG;
    let b = REST_RIG;
    for (let i = 0; i < 30; i++) a = stepCamera(a, input({ vx: 110, share: 1, dtMs: 1000 / 30 }));
    for (let i = 0; i < 120; i++) b = stepCamera(b, input({ vx: 110, share: 1, dtMs: 1000 / 120 }));
    expect(Math.abs(a.leadX - b.leadX)).toBeLessThan(2);
  });

  it('widens a little near top speed, only there, and comes back to exactly 1', () => {
    expect(zoomTarget(0)).toBe(1);
    expect(zoomTarget(0.5)).toBe(1);
    expect(zoomTarget(1)).toBeCloseTo(CAMERA_TUNING.zoomMin, 6);
    let rig = run(REST_RIG, { vx: 110, share: 1, throttle: 1 }, 300);
    expect(rig.zoom).toBeCloseTo(CAMERA_TUNING.zoomMin, 2);
    rig = run(rig, { vx: 20, share: 0.2 }, 400);
    expect(rig.zoom).toBe(1);
  });

  it('the canvas widens in whole steps, never past the widest, and is exactly the rest height at rest', () => {
    expect(zoomedHeight(270, 1)).toBe(270);
    expect(zoomedHeight(270, 0.999)).toBe(270);
    const widest = zoomedHeight(270, CAMERA_TUNING.zoomMin);
    expect(widest).toBeGreaterThan(270);
    expect((widest - 270) % CAMERA_TUNING.zoomStepPx).toBe(0);
    expect(widest).toBeLessThanOrEqual(270 / CAMERA_TUNING.zoomMin);
    expect(zoomedHeight(270, 0.1)).toBe(widest);
    expect(zoomedHeight(270, Number.NaN)).toBe(270);
    for (let z = 1; z >= CAMERA_TUNING.zoomMin; z -= 0.01) expect(Number.isInteger(zoomedHeight(270, z))).toBe(true);
  });

  it('widens a step or two for a capital-length ship and not for smaller hulls (M7-SHIP-SCALE-PILOT)', () => {
    expect(bigShipZoom(62, 270)).toBe(1);
    expect(bigShipZoom(104, 270)).toBe(1);
    expect(bigShipZoom(BIG_SHIP_VIEW.minLengthPx - 1, 270)).toBe(1);
    const levi = bigShipZoom(210, 270);
    expect(levi).toBeLessThan(1);
    expect(levi).toBeGreaterThanOrEqual(BIG_SHIP_VIEW.zoomMin);
    expect(bigShipZoom(10_000, 270)).toBe(BIG_SHIP_VIEW.zoomMin);
    expect(bigShipZoom(Number.NaN, 270)).toBe(1);
    expect(bigShipZoom(210, 0)).toBe(1);
    expect(bigShipZoom(210, 270, { ...BIG_SHIP_VIEW, enabled: false })).toBe(1);
    // The whole-step canvas: a Leviathan view is wider than rest, by whole steps, and never past the speed widening's own floor.
    const h = zoomedHeight(270, levi, VIEW_TUNING);
    expect(h).toBeGreaterThan(270);
    expect((h - 270) % CAMERA_TUNING.zoomStepPx).toBe(0);
    expect(VIEW_TUNING.zoomMin).toBeLessThanOrEqual(CAMERA_TUNING.zoomMin);
    // M7-SHIP-SCALE-CAPITAL: the longest capital (the Dominion, 280 px) fits with a margin: at most 70% of the widened
    // view's height, and every hull up to 257 px (the Forge Ark and shorter) at its full fill share.
    const dominion = zoomedHeight(270, bigShipZoom(280, 270), VIEW_TUNING);
    expect(280 / dominion).toBeLessThanOrEqual(0.7);
    for (const length of [210, 227, 246, 252]) expect(length / zoomedHeight(270, bigShipZoom(length, 270), VIEW_TUNING), String(length)).toBeLessThanOrEqual(BIG_SHIP_VIEW.fillShare + 0.01);
  });

  it('pushes once when thrust starts after a rest, and not again while it holds', () => {
    let rig = run(REST_RIG, { throttle: 0 }, 30);
    rig = stepCamera(rig, input({ throttle: 1, heading: 0 }));
    expect(rig.pushAge).toBe(0);
    rig = run(rig, { throttle: 1, heading: 0 }, 4);
    // Heading north: the view lags south of the ship, so the ship jumps ahead on screen.
    expect(pushOffset(rig).y).toBeGreaterThan(0);
    rig = run(rig, { throttle: 1, heading: 0 }, 60);
    expect(rig.pushAge).toBeNull();
    expect(pushOffset(rig)).toEqual({ x: 0, y: 0 });
    // A tap of the stick right after does not push again.
    rig = run(rig, { throttle: 0 }, 5);
    rig = stepCamera(rig, input({ throttle: 1 }));
    expect(rig.pushAge).toBeNull();
  });

  it('Reduce motion turns lead, widening and push off', () => {
    let rig = run(REST_RIG, { vx: 110, share: 1, throttle: 1 }, 200);
    expect(rig.shownX).not.toBe(0);
    rig = stepCamera(rig, input({ vx: 110, share: 1, throttle: 1, reducedMotion: true }));
    expect(rig).toMatchObject({ shownX: 0, shownY: 0, zoom: 1, pushAge: null });
    rig = run(REST_RIG, { throttle: 0, reducedMotion: true }, 30);
    rig = stepCamera(rig, input({ throttle: 1, reducedMotion: true }));
    expect(pushOffset(rig)).toEqual({ x: 0, y: 0 });
  });

  it('bad input never breaks it', () => {
    const rig = stepCamera(REST_RIG, input({ vx: Number.NaN, vy: Number.POSITIVE_INFINITY, share: Number.NaN, dtMs: Number.NaN }));
    expect(Number.isFinite(rig.leadX) && Number.isFinite(rig.zoom)).toBe(true);
  });
});

describe('near-field dust (M6-FEEL-01)', () => {
  const view = { scrollX: 100, scrollY: -50, width: 640, height: 270, vx: 0, vy: 0, share: 0, reducedMotion: false };

  it('is deterministic and fixed in the world: the same view gives the same specks', () => {
    expect(dustSpecks(view)).toEqual(dustSpecks(view));
    expect(cellHash(3, -4, 1)).toBe(cellHash(3, -4, 1));
    for (let i = 0; i < 50; i++) {
      const h = cellHash(i * 7 - 20, i * 13 - 40, i % 2);
      expect(h >= 0 && h < 1).toBe(true);
    }
    // Moving the view: the near specks seen in both views are in the same world places.
    const a = new Set(dustSpecks(view).filter((d) => d.near).map((d) => `${d.x},${d.y}`));
    const moved = dustSpecks({ ...view, scrollX: view.scrollX + 30 }).filter((d) => d.near);
    expect(moved.some((d) => a.has(`${d.x},${d.y}`))).toBe(true);
  });

  it('more specks with speed; plain specks when slow, streaks along the motion when fast', () => {
    const slow = dustSpecks({ ...view, vx: 30, share: 0.27 });
    const fast = dustSpecks({ ...view, vx: 110, share: 1 });
    expect(fast.length).toBeGreaterThan(slow.length);
    expect(slow.every((d) => d.tx === 0 && d.ty === 0)).toBe(true);
    const near = fast.filter((d) => d.near);
    expect(near.every((d) => d.tx === DUST_TUNING.streakMax && d.ty === 0)).toBe(true);
    // A bounded amount of work for a full view.
    expect(fast.length).toBeLessThan(400);
  });

  it('Reduce motion: fewer specks and no streaks', () => {
    const calm = dustSpecks({ ...view, vx: 110, share: 1, reducedMotion: true });
    expect(calm.length).toBeLessThan(dustSpecks({ ...view, vx: 110, share: 1 }).length);
    expect(calm.every((d) => d.tx === 0 && d.ty === 0)).toBe(true);
  });
});

describe('the speed gauge (M6-FEEL-01)', () => {
  const content = bundledContent();
  const fresh = createNewGame(content);
  const top = shipStats(content, fresh).maxSpeed;

  it('shows speed as a whole percent of the fitted top speed', () => {
    const flying = { ...fresh, dockedAt: null, dialogue: null };
    expect(speedGauge(content, { ...flying, ship: { ...flying.ship, vx: 0, vy: 0 } })).toEqual({ percent: 0, fast: false, hidden: false });
    expect(speedGauge(content, { ...flying, ship: { ...flying.ship, vx: (top * 3) / 5, vy: (top * 4) / 5 } })).toEqual({ percent: 100, fast: true, hidden: false });
    expect(speedGauge(content, { ...flying, ship: { ...flying.ship, vx: top / 2, vy: 0 } })).toMatchObject({ percent: 50, fast: false });
    expect(speedGauge(content, { ...flying, ship: { ...flying.ship, vx: top * SPEED_FAST_AT, vy: 0 } }).fast).toBe(true);
  });

  it('never reads past full or below empty, and hides while docked', () => {
    const flying = { ...fresh, dockedAt: null, dialogue: null };
    expect(speedGauge(content, { ...flying, ship: { ...flying.ship, vx: top * 3, vy: 0 } }).percent).toBe(100);
    expect(speedGauge(content, { ...flying, ship: { ...flying.ship, vx: Number.NaN, vy: 0 } }).percent).toBe(0);
    expect(speedGauge(content, flying, 0).percent).toBe(0);
    const docked = { ...flying, dockedAt: 'station.union.dock-nine' };
    expect(speedGauge(content, docked).hidden).toBe(true);
  });
});

describe('depth of field for the far background (M6-FEEL-01)', () => {
  const px = (w: number, h: number, f: (x: number, y: number) => [number, number, number, number]): Uint8ClampedArray => {
    const a = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a.set(f(x, y), (y * w + x) * 4);
    return a;
  };

  const FULL = { passes: 1, mix: 1 };

  it('softens a single star into its neighbours and keeps the total light', () => {
    const src = px(5, 5, (x, y) => (x === 2 && y === 2 ? [240, 240, 240, 255] : [0, 0, 0, 255]));
    // As tuned, a little: the star keeps most of its light and gains a soft halo.
    const tuned = depthBlur(src, 5, 5, false);
    expect(tuned[(2 * 5 + 2) * 4]).toBeGreaterThan(120);
    expect(tuned[(2 * 5 + 1) * 4]).toBeGreaterThan(0);
    const out = depthBlur(src, 5, 5, false, FULL);
    expect(out[(2 * 5 + 2) * 4]).toBe(60);
    expect(out[(2 * 5 + 1) * 4]).toBe(30);
    expect(out[(1 * 5 + 1) * 4]).toBe(15);
    let sum = 0;
    for (let i = 0; i < 25; i++) sum += out[i * 4]!;
    expect(sum).toBe(240);
    expect(out[3]).toBe(255);
  });

  it('a tile wraps (stays seamless); a flat image stays flat; nothing to do leaves it alone', () => {
    const edge = px(4, 1, (x) => (x === 0 ? [200, 0, 0, 255] : [0, 0, 0, 255]));
    const wrapped = depthBlur(edge, 4, 1, true, FULL);
    expect(wrapped[3 * 4]).toBe(50);
    const clamped = depthBlur(edge, 4, 1, false, FULL);
    expect(clamped[3 * 4]).toBe(0);
    const flat = px(3, 3, () => [10, 20, 30, 255]);
    expect(Array.from(depthBlur(flat, 3, 3, true))).toEqual(Array.from(flat));
    expect(Array.from(depthBlur(edge, 4, 1, true, { passes: 0, mix: 1 }))).toEqual(Array.from(edge));
  });

  it('transparent edges take the colour they blur from, never a dark fringe', () => {
    const src = px(3, 1, (x) => (x === 1 ? [200, 100, 50, 255] : [0, 0, 0, 0]));
    const out = depthBlur(src, 3, 1, false, FULL);
    expect(Array.from(out.slice(0, 4))).toEqual([200, 100, 50, 64]);
    expect(Array.from(depthBlur(src, 3, 1, false).slice(0, 3))).toEqual([200, 100, 50]);
  });

  it('refuses pixels that do not match the size', () => {
    expect(() => depthBlur(new Uint8ClampedArray(8), 4, 4, false)).toThrow();
  });
});
