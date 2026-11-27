import { describe, expect, it } from 'vitest';
import { KeyboardControls, mergeInputs, STICK_RADIUS_CSS, TouchControls } from '../../src/platform/input/touch-controls.ts';

const layout = { width: 800, height: 400, mirrored: false };

describe('TouchControls', () => {
  it('steers from a floating stick on the left and brakes on the right', () => {
    const c = new TouchControls(layout);
    c.pointerDown(1, 100, 300);
    c.pointerMove(1, 100, 300 - STICK_RADIUS_CSS);
    const input = c.read();
    expect(input.thrust.x).toBeCloseTo(0, 6);
    expect(input.thrust.y).toBeCloseTo(-1, 6);
    expect(input.brake).toBe(false);
    c.pointerDown(2, 700, 300);
    expect(c.read().brake).toBe(true);
  });

  it('clamps the knob to the stick radius and applies a deadzone', () => {
    const c = new TouchControls(layout);
    c.pointerDown(1, 100, 200);
    c.pointerMove(1, 900, 200);
    expect(c.read().thrust.x).toBeCloseTo(1, 6);
    expect(c.stick.knobX).toBeCloseTo(100 + STICK_RADIUS_CSS, 6);
    c.pointerMove(1, 103, 201);
    expect(c.read().thrust).toEqual({ x: 0, y: 0 });
  });

  it('supports independent multitouch: releasing brake keeps steering and vice versa', () => {
    const c = new TouchControls(layout);
    c.pointerDown(1, 100, 200);
    c.pointerMove(1, 140, 200);
    c.pointerDown(2, 700, 200);
    c.pointerEnd(2);
    expect(c.read().brake).toBe(false);
    expect(c.read().thrust.x).toBeGreaterThan(0.5);
    c.pointerDown(3, 650, 100);
    c.pointerEnd(1);
    expect(c.read().thrust).toEqual({ x: 0, y: 0 });
    expect(c.read().brake).toBe(true);
  });

  it('ignores a second finger on the stick side and moves from unrelated pointers', () => {
    const c = new TouchControls(layout);
    c.pointerDown(1, 100, 200);
    c.pointerDown(2, 150, 250);
    c.pointerMove(2, 300, 250);
    expect(c.read().thrust).toEqual({ x: 0, y: 0 });
    c.pointerEnd(2);
    expect(c.stick.active).toBe(true);
  });

  it('pointercancel and cancelAll leave no stuck input', () => {
    const c = new TouchControls(layout);
    c.pointerDown(1, 100, 200);
    c.pointerMove(1, 144, 200);
    c.pointerDown(2, 700, 200);
    c.pointerEnd(1); // pointercancel is routed to pointerEnd
    expect(c.read().thrust).toEqual({ x: 0, y: 0 });
    c.cancelAll();
    expect(c.read()).toEqual({ thrust: { x: 0, y: 0 }, brake: false });
    expect(c.stick.active).toBe(false);
  });

  it('mirrors sides and clears held state when the side changes', () => {
    const c = new TouchControls({ ...layout, mirrored: true });
    c.pointerDown(1, 700, 200);
    c.pointerMove(1, 700, 160);
    expect(c.read().thrust.y).toBeLessThan(0);
    c.pointerDown(2, 100, 200);
    expect(c.read().brake).toBe(true);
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
