import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { boltStray, hashId, plotDotted, SPELL_FX, SpellFx, type SeedView, type WardView } from '../../src/render/spell-fx.ts';

const palette = JSON.parse(readFileSync('art/style/palette.json', 'utf8')) as { ramps: Record<string, string[]> };
const allColours = new Set(Object.values(palette.ramps).flat().map((h) => parseInt(h.slice(1), 16)));

interface Px {
  colour: number;
  alpha: number;
  x: number;
  y: number;
}
const sink = (): { plot: (c: number, a: number, x: number, y: number) => void; px: Px[] } => {
  const px: Px[] = [];
  return { plot: (colour, alpha, x, y) => void px.push({ colour, alpha, x, y }), px };
};
const key = (p: readonly Px[]): string => p.map((q) => `${q.colour}:${q.x},${q.y}`).join('|');

const WARD: WardView = { x: 100, y: 100, w: 24, h: 32, fight: true, ringing: false };

describe('spell visuals (M7-SIGILS-01, depth-and-shapes)', () => {
  it('draws only palette colours on whole pixels', () => {
    const fx = new SpellFx();
    const front = sink();
    const back = sink();
    fx.frame(front.plot, back.plot, 0, false, null, []);
    fx.arc('cast.1', [{ fromX: 0, fromY: 0, x: 80, y: 10 }, { fromX: 80, fromY: 10, x: 120, y: 60 }]);
    fx.burst(50, 50, 70);
    fx.fold(0, 0, 64, 0);
    const seeds: SeedView[] = [{ x: 30, y: 30, fuse: 0.5, collapse: null, pullRadius: 130 }, { x: 60, y: 30, fuse: null, collapse: 0.4, pullRadius: 130 }];
    fx.frame(front.plot, back.plot, 60, false, { ...WARD, ringing: true }, seeds);
    expect(front.px.length).toBeGreaterThan(100);
    expect(back.px.length).toBeGreaterThan(10);
    for (const p of [...front.px, ...back.px]) {
      expect(allColours.has(p.colour), p.colour.toString(16)).toBe(true);
      expect(Number.isInteger(p.x) && Number.isInteger(p.y)).toBe(true);
      expect(p.alpha).toBeGreaterThan(0);
      expect(p.alpha).toBeLessThanOrEqual(1);
    }
  });

  it('puts the ward prism round the hull with its far (upper) side in the back layer', () => {
    const fx = new SpellFx();
    const front = sink();
    const back = sink();
    fx.frame(front.plot, back.plot, 0, false, WARD, []);
    expect(back.px.length).toBeGreaterThan(0);
    // Every back pixel is on the upper half; the front carries the near (lower) half.
    for (const p of back.px) expect(p.y).toBeLessThanOrEqual(WARD.y + 1);
    expect(front.px.some((p) => p.y > WARD.y + 4)).toBe(true);
    // Outside the hull: no pixel nearer the centre than half the hull's width.
    for (const p of [...front.px, ...back.px]) expect(Math.hypot(p.x - WARD.x, p.y - WARD.y)).toBeGreaterThan(WARD.w / 4);
  });

  it('brightens the ward while it rings and dims it out of a fight', () => {
    const at = (w: WardView): Px[] => {
      const fx = new SpellFx();
      const front = sink();
      fx.frame(front.plot, sink().plot, 0, true, w, []);
      return front.px;
    };
    const calm = at({ ...WARD, fight: false });
    const fight = at(WARD);
    const ringing = at({ ...WARD, ringing: true });
    expect(Math.max(...calm.map((p) => p.alpha))).toBeLessThan(1);
    expect(key(fight)).not.toBe(key(ringing));
    expect(ringing.some((p) => p.colour === 0xeef0ff)).toBe(true);
  });

  it('holds still under Reduce motion: the same pixels at any time', () => {
    const at = (now: number): string => {
      const fx = new SpellFx();
      const front = sink();
      fx.frame(front.plot, sink().plot, now, true, WARD, [{ x: 30, y: 30, fuse: 0.5, collapse: null, pullRadius: 130 }]);
      return key(front.px);
    };
    expect(at(0)).toBe(at(777));
    // Moving, it turns.
    const moving = (now: number): string => {
      const fx = new SpellFx();
      const front = sink();
      fx.frame(front.plot, sink().plot, now, false, WARD, []);
      return key(front.px);
    };
    expect(moving(0)).not.toBe(moving(900));
  });

  it('ends every effect after its life, sooner under Reduce motion, and keeps its pools', () => {
    for (const still of [false, true]) {
      const fx = new SpellFx();
      const none = (): void => undefined;
      fx.frame(none, none, 1000, still, null, []);
      for (let i = 0; i < 10; i++) {
        fx.arc(`cast.${i}`, [{ fromX: 0, fromY: 0, x: 50, y: 0 }]);
        fx.burst(0, 0, 70);
        fx.fold(0, 0, 10, 0);
      }
      expect(fx.live).toBe(SPELL_FX.arcCap + SPELL_FX.burstCap + SPELL_FX.foldCap);
      fx.frame(none, none, 1000 + SPELL_FX.stillMs + 1, still, null, []);
      if (still) expect(fx.live).toBe(0);
      else expect(fx.live).toBeGreaterThan(0);
      fx.frame(none, none, 1000 + SPELL_FX.arcMs + SPELL_FX.burstMs + SPELL_FX.burstFadeMs + SPELL_FX.foldMs, still, null, []);
      expect(fx.live).toBe(0);
    }
  });

  it('lands Arc links one after another', () => {
    const fx = new SpellFx();
    const none = (): void => undefined;
    fx.frame(none, none, 0, false, null, []);
    fx.arc('cast.1', [{ fromX: 0, fromY: 0, x: 100, y: 0 }, { fromX: 100, fromY: 0, x: 100, y: 100 }]);
    const first = sink();
    fx.frame(first.plot, none, 10, false, null, []);
    expect(first.px.some((p) => p.y > 20)).toBe(false);
    const later = sink();
    fx.frame(later.plot, none, 10 + SPELL_FX.arcStaggerMs, false, null, []);
    expect(later.px.some((p) => p.y > 20)).toBe(true);
  });

  it('jags bolts deterministically and tapers them to the ends', () => {
    expect(hashId('cast.1')).toBe(hashId('cast.1'));
    expect(hashId('cast.1')).not.toBe(hashId('cast.2'));
    expect(boltStray(5, 3, 2, 0.5)).toBe(boltStray(5, 3, 2, 0.5));
    expect(boltStray(5, 3, 2, 0)).toBe(0);
    for (let k = 1; k < 20; k++) expect(Math.abs(boltStray(k, k, k, 0.5))).toBeLessThanOrEqual(SPELL_FX.arcStray);
  });

  it('draws dotted lines on whole pixels, every n-th pixel', () => {
    const s = sink();
    plotDotted(s.plot, 0, 0, 9, 0, 1, 1, 3);
    expect(s.px.map((p) => p.x)).toEqual([0, 3, 6, 9]);
  });
});
