import { describe, expect, it } from 'vitest';
import { fitView, lerpAngle, quantizeHeading, rotateAnchor } from '../../src/render/pixel-math.ts';

describe('pixel math', () => {
  it('quantises headings to 32 steps', () => {
    const step = (Math.PI * 2) / 32;
    expect(quantizeHeading(0.01)).toBe(0);
    expect(quantizeHeading(step * 0.6)).toBeCloseTo(step, 9);
    expect(quantizeHeading(-step * 2.4)).toBeCloseTo(-step * 2, 9);
  });

  it('rotates anchors about the pivot (clockwise, y down)', () => {
    // An exhaust anchor behind the ship (y +20) ends up to the west when the ship faces east.
    const east = rotateAnchor(0, 20, Math.PI / 2);
    expect(east.x).toBeCloseTo(-20, 9);
    expect(east.y).toBeCloseTo(0, 9);
    const south = rotateAnchor(-16, 20, Math.PI);
    expect(south.x).toBeCloseTo(16, 9);
    expect(south.y).toBeCloseTo(-20, 9);
  });

  it('interpolates angles along the short arc', () => {
    expect(lerpAngle(3.1, -3.1, 0.5)).toBeCloseTo(Math.PI, 1);
  });

  it('fits an integer device-pixel scale and widens on wide phones', () => {
    const phone = fitView(844, 390, 3); // 2532x1170 device px
    expect(phone).toMatchObject({ scale: 4, height: 270, width: 633 });
    expect(phone.cssHeight).toBeCloseTo(360, 6);
    const desktop = fitView(1280, 720, 1);
    expect(desktop).toMatchObject({ scale: 2, width: 640, height: 270 });
    const tiny = fitView(300, 200, 1);
    expect(tiny.scale).toBe(1);
    expect(tiny.width).toBe(480);
    const tablet = fitView(1024, 768, 2); // 4:3 keeps the minimum width
    expect(tablet.scale).toBe(4);
    expect(tablet.width).toBe(512);
  });
});
