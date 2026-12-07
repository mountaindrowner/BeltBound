import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PRISM } from '../../src/render/magic-palette.ts';
import { ShieldFx, type PixelSink, type ShieldBody, type ShieldFrameOptions } from '../../src/render/shield-fx.ts';
import { bubbleAxes, SHIELD_RAMP } from '../../src/render/shield-look.ts';
import {
  drawRing,
  emptyLook,
  facetLook,
  FACETS,
  farTone,
  HEX_MASKS,
  perspective,
  projectShell,
  RIPPLE,
  rippleLife,
  rippleLook,
  ringGap,
  shimmerFront,
  SHIMMER,
  strikeFrame,
  trailGap,
  trailTone,
  WardRipples,
  type RingSinks,
  type WardGeometry,
} from '../../src/render/ward-ripple.ts';

const palette = JSON.parse(readFileSync('art/style/palette.json', 'utf8')) as { ramps: Record<string, string[]> };
const allColours = new Set(Object.values(palette.ramps).flat().map((h) => parseInt(h.slice(1), 16)));

interface Px {
  readonly colour: number;
  readonly x: number;
  readonly y: number;
}
class Sinks implements RingSinks {
  readonly nearPx: Px[] = [];
  readonly farPx: Px[] = [];
  near(colour: number, x: number, y: number): void {
    this.nearPx.push({ colour, x, y });
  }
  far(colour: number, x: number, y: number): void {
    this.farPx.push({ colour, x, y });
  }
}
class Recorder implements PixelSink {
  readonly px: Px[] = [];
  fill(colour: number, x: number, y: number, w: number, h: number): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px.push({ colour, x: x + i, y: y + j });
  }
}

const OPTS: ShieldFrameOptions = { still: false, minimal: false, sun: [-0.6, -0.8] };
const body = (patch: Partial<ShieldBody> = {}): ShieldBody => ({ key: 'player', x: 100, y: 100, w: 40, h: 43, heading: 0, share: 1, side: 'ours', pattern: 'hex', margin: 2, rest: true, ...patch });
const geo = (patch: Partial<WardGeometry> = {}): WardGeometry => ({ x: 100, y: 100, rx: 22, ry: 24, heading: 0, ramp: SHIELD_RAMP.ours, broken: false, glint: true, ...patch });

describe('ripple front over time', () => {
  it('opens out from the point struck in whole steps, eases to its reach and is gone in 300-500 ms', () => {
    const look = emptyLook();
    expect(RIPPLE.lifeMs).toBeGreaterThanOrEqual(300);
    expect(RIPPLE.lifeMs).toBeLessThanOrEqual(500);
    let last = 0;
    const gaps: number[] = [];
    for (let age = 0; age < RIPPLE.lifeMs; age += RIPPLE.stepMs) {
      expect(rippleLook(age, false, false, look)).toBe(true);
      expect(look.theta).toBeGreaterThan(last);
      gaps.push(look.theta - last);
      last = look.theta;
      // Whole steps: the same front all through a step.
      const at = look.theta;
      rippleLook(age + RIPPLE.stepMs - 1, false, false, look);
      expect(look.theta).toBe(at);
    }
    expect(last).toBeCloseTo(RIPPLE.reach, 9);
    // Eases out: the front slows as it goes.
    expect(gaps[gaps.length - 1]!).toBeLessThan(gaps[1]!);
    expect(rippleLook(RIPPLE.lifeMs, false, false, look)).toBe(false);
    expect(rippleLook(-1, false, false, look)).toBe(false);
    expect(rippleLook(Number.NaN, false, false, look)).toBe(false);
  });

  it('the breaking ripple lasts longer and runs round the whole shell', () => {
    const look = emptyLook();
    expect(rippleLife(true, false)).toBeGreaterThan(rippleLife(false, false));
    rippleLook(rippleLife(true, false) - 1, true, false, look);
    expect(look.theta).toBeCloseTo(Math.PI, 9);
    rippleLook(0, true, false, look);
    expect(look.trail).toBe(3);
    expect(RIPPLE.shatterMs).toBeLessThan(rippleLife(true, false));
  });

  it('a light front, then mid and dark a pixel apart, stepping down the ramp as it fades; far side a tone darker', () => {
    const look = emptyLook();
    rippleLook(0, false, false, look);
    expect(look.front).toBe(3);
    expect([trailTone(look.front, 1), trailTone(look.front, 2)]).toEqual([2, 1]);
    expect(look.trail).toBe(2);
    rippleLook(RIPPLE.lifeMs * 0.7, false, false, look);
    expect(look.front).toBe(2);
    rippleLook(RIPPLE.lifeMs - 1, false, false, look);
    expect(look.front).toBe(1);
    expect(look.trail).toBe(0);
    expect(trailTone(1, 3)).toBe(1);
    expect(farTone(3)).toBe(2);
    expect(farTone(0)).toBe(-1);
    // About 1.25 px of shell between trail rings.
    expect(trailGap(20, 20) * 20).toBeCloseTo(1.25, 9);
  });
});

describe('the shell (3D model)', () => {
  it('strikes the near face just inside the rim on the shooter side, with an orthonormal ring frame', () => {
    const out = new Float64Array(9);
    for (const [angle, heading] of [[0, 0], [1.2, 0.4], [-2.5, 2], [Math.PI, -1]] as const) {
      strikeFrame(angle, heading, 18, 26, out);
      const [px, py, pz, e1x, e1y, e1z, e2x, e2y, e2z] = out;
      expect(Math.hypot(px!, py!, pz!)).toBeCloseTo(1, 9);
      expect(Math.hypot(e1x!, e1y!, e1z!)).toBeCloseTo(1, 9);
      expect(Math.hypot(e2x!, e2y!, e2z!)).toBeCloseTo(1, 9);
      expect(px! * e1x! + py! * e1y! + pz! * e1z!).toBeCloseTo(0, 9);
      expect(px! * e2x! + py! * e2y! + pz! * e2z!).toBeCloseTo(0, 9);
      expect(e1x! * e2x! + e1y! * e2y! + e1z! * e2z!).toBeCloseTo(0, 9);
      expect(pz).toBeGreaterThan(0);
      // On screen the point struck lies toward the shooter, inside the rim.
      const s = projectShell(px!, py!, pz!, 18, 26, heading, new Float64Array(2));
      expect(Math.cos(Math.atan2(s[1]!, s[0]!) - angle)).toBeGreaterThan(0.9);
      const c = Math.cos(heading);
      const sn = Math.sin(heading);
      const lx = s[0]! * c + s[1]! * sn;
      const ly = -s[0]! * sn + s[1]! * c;
      expect(Math.hypot(lx / 18, ly / 26)).toBeLessThan(1);
      expect(Math.hypot(lx / 18, ly / 26)).toBeGreaterThan(0.8);
    }
  });

  it('never projects a shell point past the rim; near points sit a little larger than far ones (slight perspective)', () => {
    const out = new Float64Array(2);
    for (let i = 0; i < 2000; i++) {
      const z = (i / 1000) - 1;
      const r = Math.sqrt(Math.max(0, 1 - z * z));
      const a = i * 0.37;
      projectShell(r * Math.cos(a), r * Math.sin(a), z, 20, 30, 0.3, out);
      const c = Math.cos(0.3);
      const s = Math.sin(0.3);
      const lx = out[0]! * c + out[1]! * s;
      const ly = -out[0]! * s + out[1]! * c;
      expect(Math.hypot(lx / 20, ly / 30)).toBeLessThanOrEqual(1 + 1e-9);
    }
    expect(perspective(0.5)).toBeGreaterThan(perspective(-0.5));
    expect(perspective(-0.5) / perspective(0.5)).toBeGreaterThan(0.8);
  });
});

describe('near and far', () => {
  it('a young ring lies on the near face; once it wraps the rim its far arc goes behind, darker and broken', () => {
    const basis = strikeFrame(0, 0, 22, 24, new Float64Array(9));
    const young = new Sinks();
    drawRing(young, geo(), basis, 0.3, 3);
    expect(young.nearPx.length).toBeGreaterThan(8);
    expect(young.farPx).toEqual([]);
    for (const p of young.nearPx) expect(p.colour).toBe(SHIELD_RAMP.ours[3]);
    const wide = new Sinks();
    drawRing(wide, geo(), basis, Math.PI * 0.7, 3);
    expect(wide.nearPx.length).toBeGreaterThan(10);
    expect(wide.farPx.length).toBeGreaterThan(5);
    for (const p of wide.farPx) expect(p.colour).toBe(SHIELD_RAMP.ours[2]);
    // Broken: the far arc draws about every other pixel, so fewer than the near arc's run would give.
    const keys = new Set(wide.farPx.map((p) => `${p.x},${p.y}`));
    expect(keys.size).toBe(wide.farPx.length);
    // The far arc is on the side away from the hit (the hit came from the right, so its wrap is to the left).
    const meanX = wide.farPx.reduce((s, p) => s + p.x, 0) / wide.farPx.length;
    expect(meanX).toBeLessThan(100);
  });

  it('whole pixels, never the same pixel twice in a row, and nothing outside the bubble', () => {
    const basis = strikeFrame(1, 0.5, 22, 24, new Float64Array(9));
    const s = new Sinks();
    drawRing(s, geo({ heading: 0.5 }), basis, 1.6, 3);
    const all = [...s.nearPx, ...s.farPx];
    for (const [i, p] of all.entries()) {
      expect(Number.isInteger(p.x) && Number.isInteger(p.y)).toBe(true);
      expect(Math.hypot(p.x - 100, p.y - 100)).toBeLessThanOrEqual(25);
      if (i > 0 && i < s.nearPx.length) expect(`${p.x},${p.y}`).not.toBe(`${all[i - 1]!.x},${all[i - 1]!.y}`);
    }
  });

  it('enemy rings are broken (two gaps) and no ring draws for a zero angle or a negative tone', () => {
    const basis = strikeFrame(0, 0, 22, 24, new Float64Array(9));
    const whole = new Sinks();
    const broken = new Sinks();
    drawRing(whole, geo(), basis, 1.2, 3);
    drawRing(broken, geo({ broken: true, glint: false, ramp: SHIELD_RAMP.red }), basis, 1.2, 3);
    expect(broken.nearPx.length + broken.farPx.length).toBeLessThan((whole.nearPx.length + whole.farPx.length) * 0.9);
    expect(ringGap(0.5)).toBe(true);
    expect(ringGap(2)).toBe(false);
    expect(drawRing(new Sinks(), geo(), basis, 0, 3)).toBe(0);
    expect(drawRing(new Sinks(), geo(), basis, 1, -1)).toBe(0);
  });
});

describe('the ripple pool', () => {
  it('caps ripples per ward and overall, keeps the newest, frees finished ones and ignores bad input', () => {
    const pool = new WardRipples();
    for (let i = 0; i < 10; i++) pool.spawn('a', i * 0.3, false, i);
    expect(pool.count('a')).toBe(RIPPLE.perBody);
    for (let k = 0; k < 10; k++) for (let i = 0; i < 3; i++) pool.spawn(`w${k}`, 0, false, 100 + k * 3 + i);
    expect(pool.count()).toBe(RIPPLE.cap);
    // The newest hit always shows.
    pool.spawn('late', 0, false, 500);
    expect(pool.count('late')).toBe(1);
    expect(pool.count()).toBe(RIPPLE.cap);
    pool.spawn('', 0, false, 1);
    pool.spawn('x', Number.NaN, false, 1);
    pool.spawn('x', 0, false, Number.POSITIVE_INFINITY);
    expect(pool.count('x')).toBe(0);
    pool.sweep(500 + RIPPLE.breakLifeMs);
    expect(pool.count()).toBe(0);
    pool.spawn('b', 0, false, 0);
    pool.spawn('b', 0, true, 0);
    pool.dropHits('b');
    expect(pool.count('b')).toBe(1);
    pool.clear();
    expect(pool.count()).toBe(0);
  });

  it('several hits make several overlapping ripples on one ward', () => {
    const fx = new ShieldFx();
    fx.frame(new Recorder(), [body()], 16, OPTS);
    fx.impact('player', 0, 'medium');
    fx.frame(new Recorder(), [body()], 150, OPTS);
    fx.impact('player', 2, 'medium');
    fx.frame(new Recorder(), [body()], 150, OPTS);
    fx.impact('player', -2, 'small');
    const r = new Recorder();
    fx.frame(r, [body()], 16, OPTS);
    expect(fx.rippleCounts().ripples).toBe(3);
    for (let i = 0; i < 40; i++) fx.frame(new Recorder(), [body()], 16, OPTS);
    expect(fx.rippleCounts().ripples).toBe(0);
  });

  it('draws the near side over the hull and the far side into the back sink; only palette tones; our glint only on ours', () => {
    for (const side of ['ours', 'theirs', 'red', 'green'] as const) {
      const fx = new ShieldFx();
      const front = new Recorder();
      const back = new Recorder();
      fx.frame(front, [body({ key: side, side, rest: false })], 16, OPTS, null, back);
      fx.impact(side, 0, 'medium');
      for (let i = 0; i < 12; i++) fx.frame(front, [body({ key: side, side, rest: false })], RIPPLE.stepMs, OPTS, null, back);
      expect(back.px.length).toBeGreaterThan(0);
      for (const p of [...front.px, ...back.px]) expect(allColours.has(p.colour)).toBe(true);
      for (const p of back.px) expect(SHIELD_RAMP[side]).toContain(p.colour);
      const glints = front.px.filter((p) => (PRISM as readonly number[]).includes(p.colour));
      if (side === 'ours') expect(glints.length).toBeGreaterThan(3);
      else expect(glints).toEqual([]);
    }
  });

  it('draws no ripple with Screen effects off', () => {
    const fx = new ShieldFx();
    const minimal = { ...OPTS, minimal: true };
    const back = new Recorder();
    fx.frame(new Recorder(), [body({ rest: false })], 16, minimal, null, back);
    fx.impact('player', 0, 'large');
    for (let i = 0; i < 8; i++) fx.frame(new Recorder(), [body({ rest: false })], RIPPLE.stepMs, minimal, null, back);
    expect(back.px).toEqual([]);
  });
});

describe('Reduce motion', () => {
  it('a hit is one short flash ring that does not travel', () => {
    const look = emptyLook();
    expect(rippleLook(0, false, true, look)).toBe(true);
    const at = look.theta;
    expect(look.trail).toBe(0);
    rippleLook(RIPPLE.stillMs - 1, false, true, look);
    expect(look.theta).toBe(at);
    expect(rippleLook(RIPPLE.stillMs, false, true, look)).toBe(false);
    expect(RIPPLE.stillMs).toBeLessThan(RIPPLE.lifeMs);
    // Drawn: the same pixels while it shows, then nothing.
    const fx = new ShieldFx();
    const still = { ...OPTS, still: true };
    fx.frame(new Recorder(), [body({ rest: false })], 16, still);
    fx.impact('player', 0.4, 'medium');
    const shot = (): string[] => {
      const front = new Recorder();
      const back = new Recorder();
      fx.frame(front, [body({ rest: false })], 30, still, null, back);
      return back.px.map((p) => `${p.x},${p.y}`).sort();
    };
    const a = shot();
    const b = shot();
    expect(a.length).toBeGreaterThan(0);
    expect(b).toEqual(a);
    for (let i = 0; i < 6; i++) shot();
    expect(shot()).toEqual([]);
  });

  it('no idle shimmer; the shimmer otherwise sweeps across once a cycle, a while after the ward is first seen', () => {
    expect(shimmerFront(SHIMMER.cycleMs - 1, 20, true)).toBeNull();
    expect(shimmerFront(0, 20, false)).toBeNull();
    expect(shimmerFront(SHIMMER.cycleMs - SHIMMER.sweepMs - 1, 20, false)).toBeNull();
    let last = -Infinity;
    for (let t = SHIMMER.cycleMs - SHIMMER.sweepMs; t < SHIMMER.cycleMs; t += SHIMMER.stepMs) {
      const f = shimmerFront(t, 20, false)!;
      expect(f).toBeGreaterThan(last);
      expect(f).toBeGreaterThanOrEqual(-22);
      expect(f).toBeLessThanOrEqual(22);
      last = f;
    }
    expect(last).toBeCloseTo(22, 9);
    // In the scene: the shimmer is drawn behind the hull, lattice only, light tone at its front; none under Reduce motion.
    for (const still of [false, true]) {
      const fx = new ShieldFx();
      const back = new Recorder();
      const o = { ...OPTS, still };
      for (let t = 0; t < SHIMMER.cycleMs; t += 100) fx.frame(new Recorder(), [body()], 100, o, null, back);
      if (still) expect(back.px).toEqual([]);
      else {
        expect(back.px.length).toBeGreaterThan(10);
        expect(back.px.some((p) => p.colour === SHIELD_RAMP.ours[3])).toBe(true);
        expect(back.px.some((p) => p.colour === SHIELD_RAMP.ours[4])).toBe(false);
      }
    }
  });
});

describe('breaking the ward', () => {
  it('ends in a bigger ripple that shatters into a few hexagon facets that drift, fade and are gone', () => {
    const fx = new ShieldFx();
    const front = new Recorder();
    const back = new Recorder();
    fx.frame(front, [body({ share: 0.05 })], 16, OPTS, null, back);
    fx.impact('player', 0.3, 'large');
    fx.frame(front, [body({ share: 0.05 })], 16, OPTS, null, back);
    fx.frame(front, [body({ share: 0 })], 16, OPTS, null, back);
    expect(fx.rippleCounts()).toEqual({ ripples: 1, facets: 0 });
    const positions: string[] = [];
    let sawFacets = 0;
    for (let i = 0; i < 40; i++) {
      const f = new Recorder();
      fx.frame(f, [body({ share: 0 })], RIPPLE.stepMs, OPTS, null, back);
      sawFacets = Math.max(sawFacets, fx.rippleCounts().facets);
      if (fx.rippleCounts().facets > 0) positions.push(JSON.stringify(f.px.filter((p) => SHIELD_RAMP.ours.includes(p.colour)).slice(0, 5)));
      for (const p of f.px) expect(allColours.has(p.colour)).toBe(true);
    }
    expect(sawFacets).toBe(FACETS.perBreak);
    // They drift: what is drawn changes while they live.
    expect(new Set(positions).size).toBeGreaterThan(2);
    expect(fx.rippleCounts()).toEqual({ ripples: 0, facets: 0 });
    for (const p of back.px) expect(SHIELD_RAMP.ours).toContain(p.colour);
  });

  it('caps the facets however many wards break, and Reduce motion leaves them where they broke', () => {
    const fx = new ShieldFx();
    const keys = Array.from({ length: 8 }, (_, i) => `e${i}`);
    fx.frame(new Recorder(), keys.map((key, i) => body({ key, x: i * 80, share: 0.1, side: 'red', pattern: 'net' })), 16, OPTS);
    fx.frame(new Recorder(), keys.map((key, i) => body({ key, x: i * 80, share: 0, side: 'red', pattern: 'net' })), 16, OPTS);
    for (let i = 0; i < 12; i++) fx.frame(new Recorder(), keys.map((key, k) => body({ key, x: k * 80, share: 0, side: 'red', pattern: 'net' })), RIPPLE.stepMs, OPTS);
    expect(fx.rippleCounts().facets).toBe(FACETS.cap);
    const still = { ...OPTS, still: true };
    const s = new ShieldFx();
    s.frame(new Recorder(), [body({ share: 0.1 })], 16, still);
    s.frame(new Recorder(), [body({ share: 0 })], 16, still);
    const at = (): Set<string> => {
      const r = new Recorder();
      const b = new Recorder();
      s.frame(r, [body({ share: 0 })], FACETS.stepMs, still, null, b);
      return new Set([...r.px, ...b.px].filter((p) => SHIELD_RAMP.ours.includes(p.colour)).map((p) => `${p.x},${p.y}`));
    };
    expect(s.rippleCounts().facets).toBe(FACETS.perBreak);
    const a = at();
    const b = at();
    for (const p of b) expect(a.has(p)).toBe(true);
  });

  it('facets are hexagons shaded light, mid and dark, stepping down the ramp then dissolving', () => {
    for (const mask of HEX_MASKS) {
      expect(mask.length % 2).toBe(1);
      for (const row of mask) expect(row.length).toBe(mask[0]!.length);
      // Symmetric left to right and top to bottom.
      expect([...mask].reverse()).toEqual(mask);
      for (const row of mask) expect([...row].reverse().join('')).toBe(row);
    }
    const t = { light: 0, mid: 0, dark: 0, dissolve: 0 };
    expect(facetLook(0, t)).toBe(true);
    expect(t).toEqual({ light: 4, mid: 3, dark: 2, dissolve: 0 });
    facetLook(FACETS.lifeMs - 1, t);
    expect(t.light).toBeLessThan(4);
    expect(t.dissolve).toBeGreaterThan(0);
    expect(facetLook(FACETS.lifeMs, t)).toBe(false);
    expect(facetLook(Number.NaN, t)).toBe(false);
  });

  it('fits the ripple to the same bubble as the rest of the ward', () => {
    const { rx, ry } = bubbleAxes(40, 43, 2);
    const basis = strikeFrame(0, 0, rx, ry, new Float64Array(9));
    const s = new Sinks();
    drawRing(s, geo({ rx, ry }), basis, Math.PI / 2, 3);
    for (const p of [...s.nearPx, ...s.farPx]) expect(Math.hypot((p.x - 100) / (rx + 0.5), (p.y - 100) / (ry + 0.5))).toBeLessThanOrEqual(1.01);
  });
});
