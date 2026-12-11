import { describe, expect, it } from 'vitest';
import type { RegistrySprite } from '../../src/render/asset-registry.ts';
import { createLife, LIFE, stepLife, type LifeInput, type LifeState } from '../../src/render/ship-life.ts';
import { buildArt } from '../../tools/art/lib/build.ts';

// M7-ROSTER-02-BELL: the Bell's ship life. The tuning fork (tines spread and shiver on the beam, the ring steps round one
// crystal at a time, everything closes before a warp), the struck-bell answer (the new `bell` cue from the domain's
// `BellStruck`), and the pulse `phase`/`duty` the ring's step round needs. Deterministic: no clock, no randomness.
const art = buildArt();
const registry = art.json.get('registry.json') as { sprites: Record<string, RegistrySprite> };
const bell = registry.sprites['hull.quor.bell']!;
const DT = 1000 / 60;
const still: LifeInput = { throttle: 0, braking: false, vx: 0, vy: 0, heading: 0, dock: 0, stage: 0, dead: false, hitFrom: null, shotAt: null, boost: false, dtMs: DT, seed: 7, reducedMotion: false };
const RING = ['ringNNE', 'ringE', 'ringSSE', 'ringSSW', 'ringW', 'ringNNW'] as const;

const at = (meta: RegistrySprite, id: string): number => {
  const i = meta.life!.parts.findIndex((p) => p.id === id);
  if (i < 0) throw new Error(`no part ${id}`);
  return i;
};
/** The pose shown for a part: [dx, dy, lean, sweep, flare]. */
const shown = (s: LifeState, meta: RegistrySprite, id: string): number[] => [...s.shown.slice(at(meta, id) * 5, at(meta, id) * 5 + 5)];
const moved = (s: LifeState, meta: RegistrySprite, id: string): boolean => shown(s, meta, id).some((v) => v !== 0);

/** Fly `ms` with `input` (its events only on the first frame), calling `each` after every step. */
function fly(s: LifeState, ms: number, input: Partial<LifeInput>, each?: () => void, events: Partial<LifeInput> = {}): void {
  for (let t = 0; t < ms - 1e-6; t += DT) {
    stepLife(s, { ...still, ...input, ...(t === 0 ? events : {}) });
    each?.();
  }
}

describe('the Bell ship life (M7-ROSTER-02-BELL)', () => {
  it('has the tines, six ring crystals and the prism as parts, the tines mirrored', () => {
    const ids = bell.life!.parts.map((p) => p.id);
    expect(ids).toEqual(['core', ...RING, 'prism', 'tineL', 'tineR']);
    expect(bell.life!.parts[at(bell, 'tineL')]!.bell).not.toBeNull();
    expect(bell.life!.parts[at(bell, 'tineR')]!.bell).not.toBeNull();
    for (const id of RING) expect(bell.life!.parts[at(bell, id)]!.bell ?? null).toBeNull();
  });

  it('mining: the tines spread a pixel and the ring steps round one crystal at a time, clockwise', () => {
    const s = createLife(bell.life!);
    fly(s, 1200, { mining: true });
    const order: string[] = [];
    let most = 0;
    let tinesOut = false;
    let tinesIn = false;
    fly(s, 2400, { mining: true }, () => {
      const out = RING.filter((id) => moved(s, bell, id));
      most = Math.max(most, out.length);
      if (out.length === 1 && order[order.length - 1] !== out[0]) order.push(out[0]!);
      const lean = shown(s, bell, 'tineL')[2]!;
      tinesOut ||= lean === 1;
      tinesIn ||= lean === 0;
      // The two tines are one fork: always mirror images.
      expect(shown(s, bell, 'tineR')[2]! + lean).toBe(0);
    });
    expect(most).toBe(1);
    // Two full turns of the ring, starting wherever the clock is.
    const start = order.indexOf('ringNNE');
    expect(start).toBeGreaterThanOrEqual(0);
    expect(order.slice(start, start + 6)).toEqual([...RING]);
    expect(tinesOut && tinesIn).toBe(true);
  });

  it('warp: the tines close three pixels to one point and every ring crystal draws a pixel in', () => {
    const s = createLife(bell.life!);
    fly(s, 1500, { warp: true });
    expect(shown(s, bell, 'tineL')[2]).toBe(-3);
    expect(shown(s, bell, 'tineR')[2]).toBe(3);
    expect(shown(s, bell, 'ringNNE').slice(0, 2)).toEqual([-1, 1]);
    expect(shown(s, bell, 'ringE').slice(0, 2)).toEqual([-1, 0]);
    expect(shown(s, bell, 'ringSSW').slice(0, 2)).toEqual([1, -1]);
    expect(shown(s, bell, 'ringW').slice(0, 2)).toEqual([1, 0]);
  });

  it('a struck bell: the tines shiver on and off in exact steps, then stop; the same every run', () => {
    const run = (): number[] => {
      const s = createLife(bell.life!);
      fly(s, 600, {});
      const trace: number[] = [];
      fly(s, 700, {}, () => trace.push(shown(s, bell, 'tineL')[2]!), { bell: true });
      return trace;
    };
    const trace = run();
    expect(run()).toEqual(trace);
    const flips = trace.filter((v, i) => i > 0 && v !== trace[i - 1]).length;
    // On, off, on, off, on, off: six steps of 70 ms.
    expect(flips).toBeGreaterThanOrEqual(5);
    expect(Math.max(...trace.map(Math.abs))).toBe(1);
    expect(trace.slice(-10).every((v) => v === 0)).toBe(true);
    expect(LIFE.bellSteps * LIFE.bellStepMs).toBeLessThan(700);
  });

  it('under Reduce motion a struck bell is one pixel for a moment, and no ring crystal moves', () => {
    const s = createLife(bell.life!);
    let peak = 0;
    let frames = 0;
    fly(s, 600, { reducedMotion: true }, () => {
      const lean = Math.abs(shown(s, bell, 'tineL')[2]!);
      peak = Math.max(peak, lean);
      if (lean !== 0) frames++;
      for (const id of RING) expect(moved(s, bell, id)).toBe(false);
    }, { bell: true });
    expect(peak).toBe(1);
    expect(frames).toBeLessThan(30);
  });

  it('no other ship answers a struck bell (only parts with a bell move do)', () => {
    for (const [id, meta] of Object.entries(registry.sprites)) {
      if (!meta.life || id === 'hull.quor.bell') continue;
      expect(meta.life.parts.every((p) => (p.bell ?? null) === null), id).toBe(true);
      const quiet = createLife(meta.life);
      const struck = createLife(meta.life);
      fly(quiet, 400, {});
      fly(struck, 400, {}, undefined, { bell: true });
      expect([...struck.shown], id).toEqual([...quiet.shown]);
    }
  });

  it('pulses without a phase or duty keep the old sine beat (every other manifest unchanged)', () => {
    for (const [id, meta] of Object.entries(registry.sprites)) {
      if (!meta.life || id === 'hull.quor.bell') continue;
      for (const p of meta.life.parts) for (const m of p.modes) if (m?.pulse) expect(m.pulse.phase === undefined && m.pulse.duty === undefined, `${id} ${p.id}`).toBe(true);
    }
  });
});
