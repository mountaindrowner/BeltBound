import { describe, expect, it } from 'vitest';
import type { RegistryLife, RegistrySprite } from '../../src/render/asset-registry.ts';
import { createLife, stepLife, type LifeInput, type LifeState } from '../../src/render/ship-life.ts';
import { buildArt } from '../../tools/art/lib/build.ts';

// M7-ROSTER-02-VOW: the Vow (Klykk contract escort) steers by swinging its two engine arms at the joints a notch at a
// time, ratchets both arms forward on a hard brake, lifts its trident in a fight and points it at the threat (the `aim`
// channel, new here), and opens and closes its tines when mining (art/recipes/ship-life/vow.json).
const art = buildArt();
const registry = art.json.get('registry.json') as { sprites: Record<string, RegistrySprite> };
const VOW = 'hull.klykk.vow';
const meta = registry.sprites[VOW]!;
const life = meta.life as RegistryLife;
const DT = 1000 / 60;
const still: LifeInput = { throttle: 0, braking: false, vx: 0, vy: 0, heading: 0, dock: 0, stage: 0, dead: false, hitFrom: null, shotAt: null, boost: false, dtMs: DT, seed: 7, reducedMotion: false };

const index = (id: string): number => life.parts.findIndex((p) => p.id === id);
/** A part's shown component: 0 dx, 1 dy, 2 lean, 3 sweep, 4 flare. */
const shown = (s: LifeState, id: string, k: number): number => s.shown[index(id) * 5 + k]!;
const resting = (s: LifeState): boolean => s.shown.every((v) => v === 0);

/** Fly `ms` at 60 fps; `turn` in rad/s (+ clockwise, a right turn) moves the heading; the rest is held input. */
function fly(s: LifeState, ms: number, input: Partial<LifeInput> & { turn?: number }, from: LifeInput = still, each?: () => void): LifeInput {
  let at = from;
  for (let t = 0; t < ms - 1e-6; t += DT) {
    at = { ...at, ...input, heading: at.heading + ((input.turn ?? 0) * DT) / 1000 };
    stepLife(s, at);
    each?.();
  }
  return at;
}

/** The world angle (atan2, as the scene measures it) of a threat `off` radians right of the nose. */
const threat = (heading: number, off: number): number => heading - Math.PI / 2 + off;

describe('the Vow (M7-ROSTER-02-VOW)', () => {
  it('compiles as a candidate with its trident, tines, two engine arms and two pods, all at the given turn point', () => {
    expect(art.life.errors).toEqual([]);
    expect(meta.approval).toBe('candidate');
    expect(life.parts.map((p) => p.id).sort()).toEqual(['armL', 'armR', 'core', 'neck', 'podL', 'podR', 'tineC', 'tineL', 'tineR', 'trident']);
    expect(meta.size).toEqual([68, 78]);
  });

  it('steers with its arms: a right turn swings both pods to the left a notch at a time, port arm first, and back', () => {
    const s = createLife(life);
    let at = fly(s, 600, { throttle: 0.6, vy: -60 });
    expect(resting(s)).toBe(true);
    const seen: string[] = [];
    let last = '0,0';
    at = fly(s, 2500, { turn: 1.6 }, at, () => {
      const now = `${shown(s, 'podL', 0)},${shown(s, 'podR', 0)}`;
      if (now === last) return;
      // One notch at a time: one pod, one pixel.
      const [a, b] = last.split(',').map(Number);
      expect(Math.abs(shown(s, 'podL', 0) - a!) + Math.abs(shown(s, 'podR', 0) - b!), now).toBe(1);
      seen.push((last = now));
    });
    // M7-ROSTER-03-VOW: three notches at full lock (two before the redraw), still one pod and one pixel at a time, the
    // port arm leading and the starboard arm never ahead of it.
    expect(seen).toEqual(['-1,0', '-2,0', '-2,-1', '-2,-2', '-3,-2', '-3,-3']);
    // The arms lean with their pods, and the pods only slide (so their plumes stay straight).
    expect([shown(s, 'armL', 2), shown(s, 'armR', 2)]).toEqual([-3, -3]);
    expect([shown(s, 'podL', 2), shown(s, 'podR', 2), shown(s, 'podL', 1)]).toEqual([0, 0, 0]);
    at = fly(s, 2500, { turn: -1.6 }, at);
    expect([shown(s, 'podL', 0), shown(s, 'podR', 0), shown(s, 'armL', 2), shown(s, 'armR', 2)]).toEqual([3, 3, 3, 3]);
    fly(s, 2500, { turn: 0 }, at);
    expect(resting(s)).toBe(true);
  });

  it('ratchets both arms forward on a hard brake, and back at the coast', () => {
    const s = createLife(life);
    let at = fly(s, 900, { throttle: 1, vy: -110 });
    expect([shown(s, 'podL', 1), shown(s, 'podR', 1)]).toEqual([1, 1]);
    at = fly(s, 750, { throttle: 0, braking: true, vy: -20 }, at);
    expect([shown(s, 'podL', 1), shown(s, 'podR', 1), shown(s, 'armL', 3), shown(s, 'armR', 3)]).toEqual([-2, -2, -2, -2]);
    fly(s, 1500, { braking: false, vy: 0 }, at);
    expect(resting(s)).toBe(true);
  });

  it('lifts the trident in a fight and points it at the threat, on either side, and lets go after', () => {
    const s = createLife(life);
    let at = fly(s, 1500, { combat: true, aimAt: threat(0, 0) });
    expect(shown(s, 'trident', 1)).toBe(-2);
    expect(shown(s, 'trident', 2)).toBe(0);
    at = fly(s, 900, { aimAt: threat(at.heading, Math.PI / 3) }, at);
    // Lean -2 shears the rows above the turn point to the right: the tip toward a threat on the right.
    expect(shown(s, 'trident', 2)).toBe(-2);
    // The tines ride the trident.
    expect(shown(s, 'tineC', 2)).toBe(-2);
    at = fly(s, 900, { aimAt: threat(at.heading, -Math.PI / 3) }, at);
    expect(shown(s, 'trident', 2)).toBe(2);
    // Measured from the nose: a ship turned to the east with the threat still dead ahead points straight.
    at = fly(s, 900, { aimAt: threat(Math.PI / 2, 0) }, { ...at, heading: Math.PI / 2 });
    expect(shown(s, 'trident', 2)).toBe(0);
    fly(s, 2500, { combat: false, aimAt: null }, at);
    expect(resting(s)).toBe(true);
  });

  it('under Reduce motion the trident reaches its aim without passing it', () => {
    const s = createLife(life);
    const leans: number[] = [];
    fly(s, 1500, { reducedMotion: true, combat: true, aimAt: threat(0, Math.PI / 2) }, still, () => leans.push(shown(s, 'trident', 2)));
    expect(leans.at(-1)).toBe(-2);
    expect(Math.min(...leans)).toBe(-2);
    expect(leans.every((v) => v <= 0)).toBe(true);
  });

  it('the aim cue moves only the parts that answer it (no other hull has one)', () => {
    for (const [id, sprite] of Object.entries(registry.sprites)) {
      if (!sprite.life || id === VOW) continue;
      expect(sprite.life.parts.some((p) => p.aim), id).toBe(false);
    }
    // The Kestrel flies the same with and without a threat to point at.
    const kestrel = registry.sprites['ship.kestrel.base']!.life!;
    const a = createLife(kestrel);
    const b = createLife(kestrel);
    fly(a, 1200, { combat: true });
    fly(b, 1200, { combat: true, aimAt: threat(0, 1) });
    expect([...b.shown]).toEqual([...a.shown]);
  });

  it('idle, the three tines tick forward in turn, port, centre, starboard: the Klykk counting in threes', () => {
    const s = createLife(life);
    const at = fly(s, 3000, {});
    const order: string[] = [];
    fly(s, 2400, {}, at, () => {
      const up = ['tineL', 'tineC', 'tineR'].filter((id) => shown(s, id, 1) < 0);
      if (up.length === 1 && order.at(-1) !== up[0]) order.push(up[0]!);
    });
    // Each tine once in a period, in that order (starting wherever the period stood).
    const start = order.indexOf('tineL');
    expect(start).toBeGreaterThanOrEqual(0);
    expect([...order.slice(start), ...order.slice(0, start)].slice(0, 3)).toEqual(['tineL', 'tineC', 'tineR']);
  });

  it('mining, the side tines open and close on the rock in a pulse while the centre tine jabs', () => {
    const s = createLife(life);
    let at = fly(s, 1500, { mining: true });
    const tines = new Set<string>();
    const jabs = new Set<number>();
    at = fly(s, 1400, {}, at, () => {
      tines.add(`${shown(s, 'tineL', 0)},${shown(s, 'tineR', 0)}`);
      jabs.add(shown(s, 'tineC', 1));
    });
    // Open (port out to the left, starboard out to the right) and shut (both in), mirrored.
    expect(tines.has('-1,1')).toBe(true);
    expect(tines.has('1,-1')).toBe(true);
    expect(Math.min(...jabs)).toBeLessThan(Math.max(...jabs));
    fly(s, 2500, { mining: false }, at);
    expect(resting(s)).toBe(true);
  });
});
