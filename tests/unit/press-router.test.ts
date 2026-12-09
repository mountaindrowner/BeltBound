import { describe, expect, it } from 'vitest';
import { PressRouter } from '../../src/platform/input/press-router.ts';
import { STICK_RADIUS_CSS, TouchControls } from '../../src/platform/input/touch-controls.ts';

/**
 * The HUD's pointer routing (M7-COMBAT-HANDSON). The owner, on an iPhone: "if I'm moving, it doesn't let me really press
 * on that other section to fire if I am also moving. So I have to lift up my finger from moving". Each finger is its
 * own pointer: the stick keeps its finger, FIRE and the ability buttons answer theirs, and none of them waits for the
 * other to lift.
 */
describe('PressRouter', () => {
  it('a held stick and a held FIRE at once: both register, and either lifts without ending the other', () => {
    const stick = new TouchControls({ width: 844, height: 390, mirrored: false });
    const buttons = new PressRouter();
    stick.pointerDown(11, 120, 300, 0);
    stick.pointerMove(11, 120 + STICK_RADIUS_CSS, 300);
    // A second finger lands on FIRE while the first still steers.
    expect(buttons.down(12, 'fire', 'hold')).toEqual([{ type: 'hold-start', control: 'fire' }]);
    expect(buttons.held('fire')).toBe(true);
    expect(stick.read().thrust.x).toBeCloseTo(1, 6);
    // The stick keeps steering while FIRE is held; FIRE's finger moving is not the stick's.
    stick.pointerMove(11, 120, 300 - STICK_RADIUS_CSS);
    expect(stick.read().thrust.y).toBeCloseTo(-1, 6);
    // A third finger on MISSILE acts at once, without ending the hold.
    expect(buttons.down(13, 'missile', 'press')).toEqual([{ type: 'press', control: 'missile' }]);
    expect(buttons.up(13, 'missile')).toEqual([]);
    expect(buttons.held('fire')).toBe(true);
    // Lift the stick: FIRE stays held. Lift FIRE: it ends.
    stick.pointerUp(11, 400);
    expect(stick.read().thrust).toEqual({ x: 0, y: 0 });
    expect(buttons.held('fire')).toBe(true);
    expect(buttons.up(12, null)).toEqual([{ type: 'hold-end', control: 'fire' }]);
    expect(buttons.active).toBe(0);
  });

  it('a hold lasts while any finger is on it; a second down for the same pointer is ignored', () => {
    const r = new PressRouter();
    expect(r.down(1, 'fire', 'hold')).toHaveLength(1);
    expect(r.down(1, 'fire', 'hold')).toEqual([]);
    expect(r.down(2, 'fire', 'hold')).toEqual([]);
    expect(r.up(1, 'fire')).toEqual([]);
    expect(r.held('fire')).toBe(true);
    expect(r.cancel(2)).toEqual([{ type: 'hold-end', control: 'fire' }]);
    expect(r.up(2, 'fire')).toEqual([]);
    expect(r.up(99, 'fire')).toEqual([]);
  });

  it('a tap needs the same finger to lift on the same control; a cancel or a slide off is no tap', () => {
    const r = new PressRouter();
    r.down(1, 'mine', 'tap');
    expect(r.up(1, 'mine')).toEqual([{ type: 'tap', control: 'mine' }]);
    r.down(2, 'mine', 'tap');
    expect(r.up(2, 'dock')).toEqual([]);
    r.down(3, 'mine', 'tap');
    expect(r.cancel(3)).toEqual([]);
    expect(r.active).toBe(0);
  });

  it('cancelAll and release end holds once and drop taps', () => {
    const r = new PressRouter();
    r.down(1, 'fire', 'hold');
    r.down(2, 'fire', 'hold');
    r.down(3, 'brake', 'hold');
    r.down(4, 'mine', 'tap');
    expect(r.release('fire')).toEqual([{ type: 'hold-end', control: 'fire' }]);
    expect(r.release('fire')).toEqual([]);
    expect(r.cancelAll()).toEqual([{ type: 'hold-end', control: 'brake' }]);
    expect(r.up(4, 'mine')).toEqual([]);
    expect(r.active).toBe(0);
  });
});
