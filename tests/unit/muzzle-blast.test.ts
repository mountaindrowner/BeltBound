import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { miningEmitters } from '../../src/domain/arcs.ts';
import { cutterHead } from '../../src/render/gun-pose.ts';
import { BLAST_COLOURS, blastTicks, cameraKick, hullShove, muzzleBlast } from '../../src/render/muzzle-blast.ts';

/**
 * M6-COMBAT-05 (owner: "The ship doesn't seem to be blasting"): a cannon round's muzzle blast, the hull's shove, a heavy
 * gun's camera kick, all whole pixels in palette colours, flash-safe and quiet under Reduce motion; and the mining
 * emitter's head that swivels inside the arcs its beam clears the hull.
 */

const palette = new Set(Object.values((JSON.parse(readFileSync('art/style/palette.json', 'utf8')) as { ramps: Record<string, string[]> }).ramps).flat().map((h) => parseInt(h.slice(1), 16)));
const DEG = Math.PI / 180;

describe('muzzle blast (M6-COMBAT-05)', () => {
  it('a flash, a ring and smoke, sparks and a casing: whole pixels in palette colours, gone after a few ticks', () => {
    for (const c of Object.values(BLAST_COLOURS)) expect(palette.has(c), c.toString(16)).toBe(true);
    for (const heavy of [false, true]) {
      for (const angle of [0, 0.4, Math.PI / 2, -2.2, Math.PI]) {
        for (let since = 0; since < blastTicks(heavy); since++) {
          const px = muzzleBlast(since, angle, heavy, 77, false);
          expect(px.length, `${heavy} ${angle} ${since}`).toBeGreaterThan(0);
          for (const p of px) {
            expect(Number.isInteger(p.x) && Number.isInteger(p.y)).toBe(true);
            expect(palette.has(p.colour)).toBe(true);
            // Local to the muzzle: never more than a dozen pixels out.
            expect(Math.hypot(p.x, p.y)).toBeLessThanOrEqual(16);
          }
        }
        expect(muzzleBlast(blastTicks(heavy), angle, heavy, 77, false)).toEqual([]);
      }
    }
    // The flash fires out of the barrel: north for a gun pointing north (y negative), east for one pointing east.
    const north = muzzleBlast(0, 0, false, 1, false);
    expect(north.filter((p) => p.y < 0).length).toBeGreaterThan(north.filter((p) => p.y > 0).length);
    const east = muzzleBlast(0, Math.PI / 2, false, 1, false);
    expect(east.filter((p) => p.x > 0).length).toBeGreaterThan(east.filter((p) => p.x < 0).length);
    // A heavy gun's blast is bigger.
    expect(muzzleBlast(0, 0, true, 1, false).length).toBeGreaterThan(north.length);
    expect(muzzleBlast(2, 0, true, 1, false).length).toBeGreaterThan(muzzleBlast(2, 0, false, 1, false).length);
  });

  it('flash-safe: the bright frame is the shot\'s first only; the rest is ring, smoke and sparks', () => {
    const bright = new Set<number>([BLAST_COLOURS.core]);
    for (let since = 1; since < blastTicks(true); since++) expect(muzzleBlast(since, 0, true, 5, false).some((p) => bright.has(p.colour))).toBe(false);
    expect(muzzleBlast(0, 0, true, 5, false).some((p) => bright.has(p.colour))).toBe(true);
  });

  it('is the same for the same shot and differs shot by shot; Reduce motion keeps only a small first flash', () => {
    expect(muzzleBlast(2, 0.3, false, 9, false)).toEqual(muzzleBlast(2, 0.3, false, 9, false));
    expect(muzzleBlast(2, 0.3, false, 9, false)).not.toEqual(muzzleBlast(2, 0.3, false, 10, false));
    expect(muzzleBlast(0, 0, true, 1, true).length).toBeGreaterThan(0);
    expect(muzzleBlast(0, 0, true, 1, true).length).toBeLessThan(muzzleBlast(0, 0, true, 1, false).length);
    for (let since = 1; since < 5; since++) expect(muzzleBlast(since, 0, true, 1, true)).toEqual([]);
    // Invalid input draws nothing.
    expect(muzzleBlast(-1, 0, false, 1, false)).toEqual([]);
    expect(muzzleBlast(1.5, 0, false, 1, false)).toEqual([]);
    expect(muzzleBlast(0, Number.NaN, false, 1, false)).toEqual([]);
  });

  it('the hull shoves a pixel back from the barrel on the shot\'s tick; a heavy gun kicks the view a pixel, unless motion or screen effects are off', () => {
    expect(hullShove(0, 0, false)).toEqual({ x: 0, y: 1 });
    expect(hullShove(0, Math.PI / 2, false)).toEqual({ x: -1, y: 0 });
    expect(hullShove(1, 0, false)).toEqual({ x: 0, y: 0 });
    expect(hullShove(null, 0, false)).toEqual({ x: 0, y: 0 });
    expect(hullShove(0, 0, true)).toEqual({ x: 0, y: 0 });
    expect(hullShove(0, Number.NaN, false)).toEqual({ x: 0, y: 0 });
    expect(cameraKick(0, 0, true, false, true)).toEqual({ x: 0, y: 1 });
    expect(cameraKick(0, 0, false, false, true)).toEqual({ x: 0, y: 0 });
    expect(cameraKick(0, 0, true, true, true)).toEqual({ x: 0, y: 0 });
    expect(cameraKick(0, 0, true, false, false)).toEqual({ x: 0, y: 0 });
    expect(cameraKick(1, 0, true, false, true)).toEqual({ x: 0, y: 0 });
  });
});

describe('the mining emitter swivels (M6-COMBAT-05)', () => {
  it('turns toward the rock inside the arcs its beam clears the hull, and parks at its limit beyond them', () => {
    const cutter = miningEmitters(bundledContent().hulls.get('hull.union.kestrel')!)[0]!;
    const ahead = cutterHead(cutter, 0, 0);
    expect(ahead.bears).toBe(true);
    expect(ahead.base).toEqual({ x: cutter.at[0], y: cutter.at[1] });
    expect(ahead.tip).toEqual({ x: 0, y: -2 });
    const side = cutterHead(cutter, 0, 90 * DEG);
    expect(side.bears).toBe(true);
    expect(side.tip).toEqual({ x: 2, y: 0 });
    const astern = cutterHead(cutter, 0, 180 * DEG);
    expect(astern.bears).toBe(false);
    // Parked at the edge nearer the rock, never pointing across the hull.
    expect(astern.tip.y).toBeGreaterThanOrEqual(0);
    expect(astern.pixels.every((p) => Number.isInteger(p.x) && Number.isInteger(p.y))).toBe(true);
    // The hull turned east: its anchor and head turn with it.
    const turned = cutterHead(cutter, Math.PI / 2, 0);
    expect(turned.base).toEqual({ x: -cutter.at[1], y: cutter.at[0] });
    expect(turned.tip).toEqual({ x: 2, y: 0 });
  });
});
