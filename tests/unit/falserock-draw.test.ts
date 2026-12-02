import { describe, expect, it } from 'vitest';
import { glintTint, gravelLayout, PEBBLES, riderSpots, sleeperDrift, stirShake, unfurlFrame } from '../../src/render/falserock-draw.ts';

/** M6-FAUNA-MIMIC: the Falserocks' tells and clips are presentation only, whole-pixel, and still under Reduce motion. */
describe('falserock drawing', () => {
  it('drifts a sleeper by at most one whole pixel, and not at all under Reduce motion', () => {
    const seen = new Set<string>();
    for (let t = 0; t < 30 * 20; t++) {
      const d = sleeperDrift(t, 'asteroid.123', false);
      expect(Math.abs(d.dx)).toBeLessThanOrEqual(1);
      expect(Math.abs(d.dy)).toBeLessThanOrEqual(1);
      expect(Number.isInteger(d.dx) && Number.isInteger(d.dy)).toBe(true);
      seen.add(`${d.dx},${d.dy}`);
      expect(sleeperDrift(t, 'asteroid.123', true)).toEqual({ dx: 0, dy: 0 });
    }
    expect(seen.size).toBeGreaterThan(1);
    expect(sleeperDrift(Number.NaN, 'x', false)).toEqual({ dx: 0, dy: 0 });
  });

  it('breathes the glint between full and a dimmer tint, never under Reduce motion; a stir trembles a pixel', () => {
    const tints = new Set(Array.from({ length: 300 }, (_, t) => glintTint(t, 'r', false)));
    expect(tints.has(0xffffff)).toBe(true);
    expect(tints.size).toBeGreaterThan(1);
    expect(new Set(Array.from({ length: 300 }, (_, t) => glintTint(t, 'r', true)))).toEqual(new Set([0xffffff]));
    expect([stirShake(0, false), stirShake(2, false)].sort()).toEqual([-1, 1]);
    expect(stirShake(5, true)).toBe(0);
  });

  it('plays the unfurl clip once across the hold-still time, and none under Reduce motion', () => {
    const clip = ['c.unfurl-0', 'c.unfurl-1', 'c.unfurl-2', 'c.unfurl-3'];
    expect(unfurlFrame(clip, 100, 100, 36, false)).toBe('c.unfurl-0');
    expect(unfurlFrame(clip, 100, 135, 36, false)).toBe('c.unfurl-3');
    expect(unfurlFrame(clip, 100, 136, 36, false)).toBeNull();
    expect(unfurlFrame(clip, 100, 99, 36, false)).toBeNull();
    expect(unfurlFrame(clip, 100, 110, 36, true)).toBeNull();
    expect(unfurlFrame(undefined, 100, 110, 36, false)).toBeNull();
  });

  it('lays a bed\'s gravel out the same every time, inside half its radius, from our pebbles only', () => {
    const a = gravelLayout('sector.anchor.shale-belt/bed.1', 90);
    expect(a).toEqual(gravelLayout('sector.anchor.shale-belt/bed.1', 90));
    expect(a).toHaveLength(7);
    for (const p of a) {
      expect(Math.hypot(p.dx, p.dy)).toBeLessThanOrEqual(46);
      expect(PEBBLES as readonly string[]).toContain(p.sprite);
    }
    expect(gravelLayout('sector.anchor.shale-belt/bed.2', 90)).not.toEqual(a);
  });

  it('seats riders round the hull, at most eight', () => {
    expect(riderSpots(0, 20)).toEqual([]);
    expect(riderSpots(3, 20)).toHaveLength(3);
    expect(riderSpots(20, 20)).toHaveLength(8);
    for (const s of riderSpots(8, 20)) expect(Math.hypot(s.x, s.y)).toBeLessThanOrEqual(17);
  });
});
