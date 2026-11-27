import { describe, expect, it } from 'vitest';
import { KeyboardControls, mergeInputs, STICK_RADIUS_CSS, TouchControls } from '../../src/platform/input/touch-controls.ts';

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

  it('reports quick still touches as taps on either side, and never drags or long presses', () => {
    const c = new TouchControls(layout);
    c.pointerDown(1, 600, 100, 1000);
    c.pointerUp(1, 1120);
    c.pointerDown(2, 120, 250, 2000); // stick side tap also selects
    c.pointerMove(2, 123, 252);
    c.pointerUp(2, 2100);
    expect(c.takeTaps()).toEqual([{ x: 600, y: 100 }, { x: 120, y: 250 }]);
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
    expect(c.takeTaps()).toEqual([{ x: 650, y: 120 }]);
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
