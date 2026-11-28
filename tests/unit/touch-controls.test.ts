import { describe, expect, it } from 'vitest';
import { inStickZone, KeyboardControls, mergeInputs, resolveTap, STICK_RADIUS_CSS, TouchControls } from '../../src/platform/input/touch-controls.ts';

const layout = { width: 800, height: 400, mirrored: false };

describe('TouchControls', () => {
  it('steers from a floating stick on the left half', () => {
    const c = new TouchControls(layout);
    c.pointerDown(1, 100, 300, 0);
    c.pointerMove(1, 100, 300 - STICK_RADIUS_CSS);
    const input = c.read();
    expect(input.thrust.x).toBeCloseTo(0, 6);
    expect(input.thrust.y).toBeCloseTo(-1, 6);
    expect(input.brake).toBe(false);
  });

  it('clamps the knob to the stick radius and applies a deadzone', () => {
    const c = new TouchControls(layout);
    c.pointerDown(1, 100, 200, 0);
    c.pointerMove(1, 900, 200);
    expect(c.read().thrust.x).toBeCloseTo(1, 6);
    expect(c.stick.knobX).toBeCloseTo(100 + STICK_RADIUS_CSS, 6);
    c.pointerMove(1, 103, 201);
    expect(c.read().thrust).toEqual({ x: 0, y: 0 });
  });

  it('reports quick still touches as taps on either side, marked by zone, and never drags or long presses', () => {
    const c = new TouchControls(layout);
    c.pointerDown(1, 600, 100, 1000);
    c.pointerUp(1, 1120);
    c.pointerDown(2, 120, 250, 2000); // a stick side tap can still select what it lands on
    c.pointerMove(2, 123, 252);
    c.pointerUp(2, 2100);
    expect(c.takeTaps()).toEqual([{ x: 600, y: 100, stickZone: false }, { x: 120, y: 250, stickZone: true }]);
    expect(c.takeTaps()).toEqual([]);

    c.pointerDown(3, 600, 100, 3000);
    c.pointerMove(3, 640, 100); // a drag, even if it returns
    c.pointerMove(3, 600, 100);
    c.pointerUp(3, 3100);
    c.pointerDown(4, 600, 100, 4000);
    c.pointerUp(4, 4900); // long press
    c.pointerDown(5, 600, 100, 5000);
    c.pointerEnd(5); // cancelled
    expect(c.takeTaps()).toEqual([]);
  });

  it('a tap elsewhere while steering does not disturb the stick (multitouch)', () => {
    const c = new TouchControls(layout);
    c.pointerDown(1, 100, 200, 0);
    c.pointerMove(1, 140, 200);
    c.pointerDown(2, 650, 120, 500);
    c.pointerUp(2, 600);
    expect(c.read().thrust.x).toBeGreaterThan(0.5);
    expect(c.takeTaps()).toEqual([{ x: 650, y: 120, stickZone: false }]);
    // A second finger on the stick side neither steals the stick nor moves it.
    c.pointerDown(3, 150, 250, 700);
    c.pointerMove(3, 300, 250);
    expect(c.read().thrust.x).toBeGreaterThan(0.5);
    c.pointerEnd(3);
    expect(c.stick.active).toBe(true);
  });

  it('pointercancel and cancelAll leave no stuck input or pending taps', () => {
    const c = new TouchControls(layout);
    c.pointerDown(1, 100, 200, 0);
    c.pointerMove(1, 144, 200);
    c.pointerEnd(1);
    expect(c.read().thrust).toEqual({ x: 0, y: 0 });
    c.pointerDown(2, 100, 200, 0);
    c.pointerMove(2, 144, 200);
    c.pointerDown(3, 600, 100, 10);
    c.pointerUp(3, 50);
    c.cancelAll();
    expect(c.read()).toEqual({ thrust: { x: 0, y: 0 }, brake: false });
    expect(c.stick.active).toBe(false);
    expect(c.takeTaps()).toEqual([]);
  });

  it('mirrors the stick side and clears held state when the side changes', () => {
    const c = new TouchControls({ ...layout, mirrored: true });
    c.pointerDown(1, 700, 200, 0);
    c.pointerMove(1, 700, 160);
    expect(c.read().thrust.y).toBeLessThan(0);
    c.pointerDown(2, 100, 200, 0);
    c.pointerMove(2, 100, 100);
    expect(c.read().thrust.x).toBeCloseTo(0, 6); // left side is not the stick when mirrored
    c.setLayout(layout);
    expect(c.read()).toEqual({ thrust: { x: 0, y: 0 }, brake: false });
  });
});

describe('stick zone and tap selection (masterplan §06.2 gesture ownership)', () => {
  const ROCK = 'asteroid.a';
  const DOCK = 'station.b';

  it('the stick owns the left half, or the right half when mirrored', () => {
    expect(inStickZone(layout, 0)).toBe(true);
    expect(inStickZone(layout, 399.9)).toBe(true);
    expect(inStickZone(layout, 400)).toBe(false);
    expect(inStickZone(layout, 799)).toBe(false);
    const mirrored = { ...layout, mirrored: true };
    expect(inStickZone(mirrored, 0)).toBe(false);
    expect(inStickZone(mirrored, 399.9)).toBe(false);
    expect(inStickZone(mirrored, 400)).toBe(true);
    expect(inStickZone(mirrored, 799)).toBe(true);
  });

  it('a touch from the stick zone never clears the target, but selects an object it lands on', () => {
    expect(resolveTap({ stickZone: true }, null, ROCK)).toBeUndefined();
    expect(resolveTap({ stickZone: true }, null, null)).toBeUndefined();
    expect(resolveTap({ stickZone: true }, DOCK, ROCK)).toBe(DOCK);
    expect(resolveTap({ stickZone: true }, ROCK, ROCK)).toBeUndefined();
  });

  it('a tap elsewhere selects an object and clears on empty space', () => {
    expect(resolveTap({ stickZone: false }, DOCK, ROCK)).toBe(DOCK);
    expect(resolveTap({ stickZone: false }, DOCK, null)).toBe(DOCK);
    expect(resolveTap({ stickZone: false }, null, ROCK)).toBeNull();
    expect(resolveTap({ stickZone: false }, null, null)).toBeUndefined();
    expect(resolveTap({ stickZone: false }, ROCK, ROCK)).toBeUndefined();
  });

  /** Feed a touch through the router and resolve the taps it produces against `target`. */
  function touchAndResolve(c: TouchControls, x: number, y: number, holdMs: number, picked: string | null, target: string | null): string | null {
    c.pointerDown(9, x, y, 10_000);
    c.pointerMove(9, x + 2, y + 1); // a thumb is never perfectly still
    c.pointerUp(9, 10_000 + holdMs);
    let t = target;
    for (const tap of c.takeTaps()) {
      const next = resolveTap(tap, picked, t);
      if (next !== undefined) t = next;
    }
    return t;
  }

  it('brushing the stick, briefly or held, keeps the selection; mirrored controls included', () => {
    for (const mirrored of [false, true]) {
      const c = new TouchControls({ ...layout, mirrored });
      const stickX = mirrored ? 700 : 100;
      const worldX = mirrored ? 100 : 700;
      for (const holdMs of [1, 40, 120, 349, 350, 351, 2000]) expect(touchAndResolve(c, stickX, 300, holdMs, null, ROCK)).toBe(ROCK);
      // A stick press and release with no movement at all.
      c.pointerDown(3, stickX, 300, 0);
      c.pointerUp(3, 80);
      expect(c.takeTaps().map((tap) => resolveTap(tap, null, ROCK))).toEqual([undefined]);
      // A second finger on the stick side while steering is also the stick's.
      c.pointerDown(1, stickX, 300, 0);
      c.pointerMove(1, stickX + 30, 300);
      expect(touchAndResolve(c, stickX - 40, 250, 60, null, ROCK)).toBe(ROCK);
      c.pointerEnd(1);
      // The other half keeps working: empty space clears, an object selects.
      expect(touchAndResolve(c, worldX, 120, 60, null, ROCK)).toBeNull();
      expect(touchAndResolve(c, worldX, 120, 60, DOCK, ROCK)).toBe(DOCK);
      expect(touchAndResolve(c, stickX, 120, 60, DOCK, ROCK)).toBe(DOCK);
    }
  });
});

describe('KeyboardControls', () => {
  it('normalises diagonals and clears on cancel', () => {
    const k = new KeyboardControls();
    k.keyDown('KeyW');
    k.keyDown('ArrowRight');
    const { thrust } = k.read();
    expect(Math.hypot(thrust.x, thrust.y)).toBeCloseTo(1, 6);
    k.keyDown('Space');
    expect(k.read().brake).toBe(true);
    k.cancelAll();
    expect(k.read()).toEqual({ thrust: { x: 0, y: 0 }, brake: false });
  });

  it('merges with touch by taking the stronger thrust and either brake', () => {
    const merged = mergeInputs({ thrust: { x: 0.2, y: 0 }, brake: false }, { thrust: { x: 0, y: -1 }, brake: true });
    expect(merged).toEqual({ thrust: { x: 0, y: -1 }, brake: true });
  });
});
