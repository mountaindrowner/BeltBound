import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { IMPACT_GAP_MS, SHIELD_CAPS, ShieldFx, type PixelSink, type ShieldBody, type ShieldFrameOptions } from '../../src/render/shield-fx.ts';
import {
  bayer4,
  bubbleAxes,
  bubbleShape,
  crescentThreshold,
  FLASH_GAP_MS,
  flashAllowed,
  FLICKER_MS,
  glintLength,
  impactFrame,
  impactSize,
  knitProgress,
  latticeCell,
  latticeOn,
  LOW_SHARE,
  PATCH_RADIUS,
  PLATE_RAMP,
  PLATE_SPARKS,
  patternFor,
  rimIndex,
  segmentAt,
  segmentCount,
  segmentLit,
  segmentOrder,
  shatterTone,
  SHIELD_RAMP,
  WARD_GLINT,
  shieldMode,
  standingSegments,
  STEP_MS,
  type ShieldPattern,
} from '../../src/render/shield-look.ts';
import { RIPPLE } from '../../src/render/ward-ripple.ts';

const palette = JSON.parse(readFileSync('art/style/palette.json', 'utf8')) as { ramps: Record<string, string[]> };
const ramp = (name: string): number[] => palette.ramps[name]!.map((h) => parseInt(h.slice(1), 16));

class Recorder implements PixelSink {
  readonly px: { colour: number; x: number; y: number }[] = [];
  fill(colour: number, x: number, y: number, w: number, h: number): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px.push({ colour, x: x + i, y: y + j });
  }
}

const OPTS: ShieldFrameOptions = { still: false, minimal: false, sun: [-0.6, -0.8] };
const body = (patch: Partial<ShieldBody> = {}): ShieldBody => ({ key: 'player', x: 100, y: 100, w: 40, h: 43, heading: 0, share: 1, side: 'ours', pattern: 'hex', margin: 2, rest: true, ...patch });

describe('shield palette (colour meaning map)', () => {
  it('uses the palette ramps: ours a magic-violet ward, theirs hazard-red (Red Wake and scavengers their magic), plating steel and ochre', () => {
    // Magitech R1: our ward takes magic-violet's five lightest tones; its glint is the prism accents.
    expect(SHIELD_RAMP.ours).toEqual(ramp('magic-violet').slice(1));
    expect(WARD_GLINT).toEqual(ramp('magic-prism'));
    expect(SHIELD_RAMP.theirs).toEqual(ramp('hazard-red'));
    expect(SHIELD_RAMP.red).toEqual(ramp('magic-red'));
    expect(SHIELD_RAMP.green).toEqual(ramp('magic-green'));
    expect(PLATE_RAMP).toEqual(ramp('steel'));
    for (const c of PLATE_SPARKS) expect(ramp('industrial-ochre')).toContain(c);
  });

  it('gives ours a honeycomb and theirs another shape, by maker', () => {
    expect(patternFor('ours', 'hull.helix.tern')).toBe('hex');
    expect(patternFor('theirs', 'hull.ragline.jackal')).toBe('net');
    expect(patternFor('theirs', 'hull.helix.tern')).toBe('slit');
    expect(patternFor('theirs', 'station.meridian.sentry')).toBe('arc');
    // Every pattern draws a different set of pixels in the same window (a shape cue, not only colour).
    const sig = (p: ShieldPattern): string => Array.from({ length: 144 }, (_, i) => (latticeOn(p, i % 12, Math.floor(i / 12)) ? '1' : '0')).join('');
    const sigs = (['hex', 'net', 'slit', 'arc'] as const).map(sig);
    expect(new Set(sigs).size).toBe(4);
  });
});

describe('bubble shape', () => {
  it('fits the hull with a margin and stays a bubble on long hulls', () => {
    expect(bubbleAxes(40, 43, 2)).toEqual({ rx: 22, ry: 24 });
    const long = bubbleAxes(20, 100, 2);
    expect(long.ry / long.rx).toBeLessThanOrEqual(1.5);
    expect(bubbleAxes(2, 2, 0)).toEqual({ rx: 6, ry: 6 });
  });

  it('rasterises a one-pixel rim in angle order, cached, turned with the hull', () => {
    const s = bubbleShape(22, 24, 0);
    expect(bubbleShape(22, 24, 0)).toBe(s);
    for (let i = 1; i < s.rim.length; i++) expect(s.rim[i]!.a).toBeGreaterThanOrEqual(s.rim[i - 1]!.a);
    // Every rim pixel is on the band at depth 0 and the rim reaches the axes.
    expect(Math.max(...s.rim.map((p) => p.y))).toBe(24);
    expect(Math.max(...s.rim.map((p) => p.x))).toBe(22);
    // A quarter turn swaps the extents.
    const t = bubbleShape(22, 24, Math.PI / 2);
    expect(Math.max(...t.rim.map((p) => p.x))).toBe(24);
    expect(Math.max(...t.rim.map((p) => p.y))).toBe(22);
    expect(s.band.filter((p) => p.depth === 0).length).toBe(s.rim.length);
  });

  it('finds the rim pixel nearest an angle', () => {
    const s = bubbleShape(22, 24, 0);
    const east = s.rim[rimIndex(s.rim, 0)]!;
    expect(east.x).toBe(22);
    expect(east.y).toBe(0);
    const north = s.rim[rimIndex(s.rim, -Math.PI / 2)]!;
    expect(north.y).toBe(-24);
    expect(rimIndex([], 1)).toBe(0);
  });
});

describe('segments (impact angle → segment, charge → segments)', () => {
  it('numbers segments clockwise from the nose and turns them with the hull', () => {
    expect(segmentAt(-Math.PI / 2, 0, 12)).toBe(0);
    expect(segmentAt(0.01, 0, 12)).toBe(3);
    expect(segmentAt(Math.PI / 2 + 0.01, 0, 12)).toBe(6);
    // Facing east, a hit from the east lands on the nose segment.
    expect(segmentAt(0, Math.PI / 2, 12)).toBe(0);
    for (let a = -7; a < 7; a += 0.37) {
      const seg = segmentAt(a, 1.3, 16);
      expect(seg).toBeGreaterThanOrEqual(0);
      expect(seg).toBeLessThan(16);
    }
  });

  it('cuts 8 to 20 segments and stands them in a spread-out order', () => {
    expect(segmentCount(10)).toBe(8);
    expect(segmentCount(130)).toBe(14);
    expect(segmentCount(1000)).toBe(20);
    for (const n of [8, 12, 14, 15, 20]) expect([...segmentOrder(n)].sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i));
    // Neighbours in the order are not neighbours on the rim.
    const o = segmentOrder(12);
    expect(Math.abs(o[1]! - o[0]!)).toBeGreaterThan(1);
  });

  it('maps charge to a look', () => {
    expect(shieldMode(0)).toBe('down');
    expect(shieldMode(Number.NaN)).toBe('down');
    expect(shieldMode(0.1)).toBe('low');
    expect(shieldMode(LOW_SHARE)).toBe('up');
    expect(standingSegments(0, 12)).toBe(0);
    expect(standingSegments(0.001, 12)).toBe(1);
    expect(standingSegments(LOW_SHARE, 12)).toBe(12);
    let last = 0;
    for (let s = 0.01; s < LOW_SHARE; s += 0.01) {
      const k = standingSegments(s, 12);
      expect(k).toBeGreaterThanOrEqual(last);
      last = k;
    }
    expect(crescentThreshold(1)).toBeLessThan(crescentThreshold(0.4));
    expect(glintLength(1)).toBeGreaterThan(glintLength(0.3));
  });

  it('blinks only the weakest segments, under three times a second, and never under Reduce motion', () => {
    expect(FLICKER_MS * 2).toBeGreaterThanOrEqual(1000 / 3);
    expect(segmentLit(0, 6, 0, 0, false)).toBe(true);
    const states = Array.from({ length: 20 }, (_, i) => segmentLit(5, 6, i * 50, 3, false));
    expect(states).toContain(false);
    expect(Array.from({ length: 20 }, (_, i) => segmentLit(5, 6, i * 50, 3, true)).every(Boolean)).toBe(true);
  });
});

describe('impacts', () => {
  it('sizes a hit by the shield it took', () => {
    expect(impactSize(500, 40_000)).toBe('small');
    expect(impactSize(1000, 40_000)).toBe('medium');
    expect(impactSize(6000, 40_000)).toBe('large');
    expect(impactSize(5, 0)).toBe('small');
    expect(PATCH_RADIUS.small).toBeLessThan(PATCH_RADIUS.medium);
    expect(PATCH_RADIUS.medium).toBeLessThan(PATCH_RADIUS.large);
  });

  it('steps down the ramp, flares the top tone only when allowed, ripples, and ends', () => {
    const o = { still: false, minimal: false, bright: true };
    expect(impactFrame(0, 'large', o)!.core).toBe(4);
    expect(impactFrame(0, 'large', { ...o, bright: false })!.core).toBe(3);
    expect(impactFrame(0, 'large', o)!.ripple).toBeNull();
    const fronts = [1, 2, 3].map((k) => impactFrame(k * STEP_MS, 'large', o)!.ripple!);
    expect(fronts[1]).toBeGreaterThan(fronts[0]!);
    expect(fronts[2]).toBeGreaterThan(fronts[1]!);
    expect(impactFrame(5000, 'large', o)).toBeNull();
    expect(impactFrame(-1, 'large', o)).toBeNull();
    // Tones never rise as it ages.
    let tone = 9;
    for (let t = STEP_MS; ; t += STEP_MS) {
      const f = impactFrame(t, 'medium', o);
      if (f === null) break;
      expect(f.tone).toBeLessThanOrEqual(tone);
      tone = f.tone;
    }
  });

  it('Reduce motion: full patch at once, no ripple; Screen effects off: short, no ripple', () => {
    for (let t = 0; t < 600; t += STEP_MS) {
      const f = impactFrame(t, 'large', { still: true, minimal: false, bright: true });
      if (f === null) break;
      expect(f.ripple).toBeNull();
      expect(f.radius).toBe(PATCH_RADIUS.large);
    }
    expect(impactFrame(STEP_MS * 4, 'large', { still: false, minimal: true, bright: true })).toBeNull();
    expect(impactFrame(STEP_MS * 2, 'large', { still: false, minimal: true, bright: true })!.ripple).toBeNull();
  });

  it('allows a bright flash at most three times a second', () => {
    expect(flashAllowed(-Infinity, 0)).toBe(true);
    expect(flashAllowed(0, FLASH_GAP_MS - 1)).toBe(false);
    expect(FLASH_GAP_MS).toBeGreaterThanOrEqual(1000 / 3);
  });

  it('lights whole lattice cells: a cell owns its centre and nearby wall pixels', () => {
    expect(latticeCell('hex', 2, 0)).toEqual({ x: 2, y: 0.5 });
    expect(latticeCell('net', 3, 0)).toEqual({ x: 3, y: 0 });
    expect(latticeCell('slit', 3, 0)).toBeNull();
    expect(bayer4(0, 0)).toBe(0);
    expect(new Set(Array.from({ length: 16 }, (_, i) => bayer4(i % 4, i >> 2))).size).toBe(16);
  });

  it('collapse pieces step down and dissolve; knitting runs then ends', () => {
    expect(shatterTone(0).tone).toBe(4);
    expect(shatterTone(10_000).tone).toBe(-1);
    expect(shatterTone(STEP_MS * 8).dissolve).toBeGreaterThan(0);
    expect(knitProgress(0)).toBe(0);
    expect(knitProgress(10_000)).toBeNull();
  });
});

describe('ShieldFx', () => {
  const allColours = new Set([...SHIELD_RAMP.ours, ...SHIELD_RAMP.theirs, ...SHIELD_RAMP.red, ...SHIELD_RAMP.green, ...WARD_GLINT, ...PLATE_RAMP, ...PLATE_SPARKS]);

  it('draws nothing at zero, nothing at rest out of a fight, and only palette colours', () => {
    const fx = new ShieldFx();
    const r = new Recorder();
    fx.frame(r, [body({ share: 0 })], 16, OPTS);
    fx.frame(r, [body({ key: 'b', rest: false })], 16, OPTS);
    expect(r.px).toEqual([]);
    fx.frame(r, [body({ key: 'c' })], 16, OPTS);
    expect(r.px.length).toBeGreaterThan(0);
    fx.impact('c', 0, 'large');
    for (let i = 0; i < 20; i++) fx.frame(r, [body({ key: 'c', share: i < 10 ? 0.2 : 0 })], 40, OPTS);
    for (const p of r.px) expect(allColours.has(p.colour)).toBe(true);
  });

  it('keeps rest quiet: a few dozen pixels on a full bubble', () => {
    const fx = new ShieldFx();
    const r = new Recorder();
    fx.frame(r, [body()], 16, OPTS);
    expect(r.px.length).toBeLessThan(40);
    // No top-tone (flash) pixels at rest.
    expect(r.px.some((p) => p.colour === SHIELD_RAMP.ours[4])).toBe(false);
  });

  it('rate-limits and caps impacts', () => {
    const fx = new ShieldFx();
    fx.frame(new Recorder(), [body()], 16, OPTS);
    fx.impact('player', 0, 'small');
    fx.impact('player', 1, 'small');
    expect(fx.counts().impacts).toBe(1);
    for (let i = 0; i < 40; i++) {
      fx.frame(new Recorder(), [], IMPACT_GAP_MS, OPTS);
      fx.impact(`k${i % 10}`, 0, 'small');
    }
    expect(fx.counts().impacts).toBeLessThanOrEqual(SHIELD_CAPS.impacts);
    fx.impact('x', Number.NaN, 'small');
    expect(fx.counts().bodies).toBeLessThanOrEqual(11);
  });

  it('flashes the top tone at most three times in any second however fast the hits come', () => {
    const fx = new ShieldFx();
    const flashes: number[] = [];
    let t = 0;
    for (let i = 0; i < 120; i++) {
      const r = new Recorder();
      if (i % 2 === 0) fx.impact('player', (i % 7) - 3, 'large');
      fx.frame(r, [body()], 16, OPTS);
      t += 16;
      if (r.px.some((p) => p.colour === SHIELD_RAMP.ours[4])) flashes.push(t);
    }
    // Count flash starts (a top-tone frame after one without).
    const starts = flashes.filter((at, i) => i === 0 || at - flashes[i - 1]! > 16);
    for (const s of starts) expect(starts.filter((x) => x >= s && x < s + 1000).length).toBeLessThanOrEqual(3);
  });

  it('shatters at zero (pieces capped), and the minimal version throws none', () => {
    const fx = new ShieldFx();
    fx.frame(new Recorder(), [body({ share: 0.1 })], 16, OPTS);
    fx.frame(new Recorder(), [body({ share: 0 })], 16, OPTS);
    // Magitech R1b: the rim flies apart once the breaking ripple has run half way round (RIPPLE.shatterMs).
    expect(fx.counts().pieces).toBe(0);
    expect(fx.knows('player')).toBe(true);
    fx.frame(new Recorder(), [body({ share: 0 })], RIPPLE.shatterMs, OPTS);
    expect(fx.counts().pieces).toBeGreaterThan(4);
    expect(fx.counts().pieces).toBeLessThanOrEqual(SHIELD_CAPS.pieces);
    for (let i = 0; i < 60; i++) fx.frame(new Recorder(), [body({ share: 0 })], 16, OPTS);
    expect(fx.counts().pieces).toBe(0);
    expect(fx.knows('player')).toBe(false);
    const min = new ShieldFx();
    const m = { ...OPTS, minimal: true };
    min.frame(new Recorder(), [body({ share: 0.1 })], 16, m);
    min.frame(new Recorder(), [body({ share: 0 })], 16, m);
    expect(min.counts().pieces).toBe(0);
    expect(min.counts().sparks).toBe(0);
  });

  it('Reduce motion: collapse pieces stay where they broke', () => {
    const fx = new ShieldFx();
    const still = { ...OPTS, still: true };
    fx.frame(new Recorder(), [body({ share: 0.1 })], 16, still);
    fx.frame(new Recorder(), [body({ share: 0 })], 16, still);
    const at = (): string => {
      const r = new Recorder();
      fx.frame(r, [body({ share: 0 })], STEP_MS, still);
      return JSON.stringify([...new Set(r.px.map((p) => `${p.x},${p.y}`))].sort());
    };
    const a = at();
    const b = at();
    // Pieces fade (fewer pixels) but never move: every pixel drawn later was drawn before.
    const before = new Set(JSON.parse(a) as string[]);
    for (const p of JSON.parse(b) as string[]) expect(before.has(p)).toBe(true);
    expect(fx.counts().sparks).toBe(0);
  });

  it('knits back from zero and forgets ships it no longer sees', () => {
    const fx = new ShieldFx();
    fx.frame(new Recorder(), [body({ share: 0 })], 16, OPTS);
    const r = new Recorder();
    fx.frame(r, [body({ share: 0.01, rest: false })], 16, OPTS);
    expect(r.px.length).toBeGreaterThan(0);
    for (let i = 0; i < 300; i++) fx.frame(new Recorder(), [], 16, OPTS);
    expect(fx.counts().bodies).toBe(0);
    fx.clear();
    expect(fx.counts()).toEqual({ bodies: 0, impacts: 0, pieces: 0, sparks: 0 });
  });

  it('plating glances: a steel tick and ochre sparks, no bubble', () => {
    const fx = new ShieldFx();
    fx.glance('e', 50, 50, 0, 10);
    const r = new Recorder();
    fx.frame(r, [], 16, OPTS);
    expect(r.px.some((p) => p.colour === PLATE_RAMP[4])).toBe(true);
    expect(r.px.some((p) => PLATE_SPARKS.includes(p.colour))).toBe(true);
    expect(r.px.some((p) => SHIELD_RAMP.ours.includes(p.colour) || SHIELD_RAMP.theirs.includes(p.colour))).toBe(false);
    fx.glance('e', 50, 50, Number.NaN, 10);
    expect(fx.counts().sparks).toBeLessThanOrEqual(SHIELD_CAPS.sparks);
  });
});

describe('wards (Magitech R1)', () => {
  it('our ward glints a prism pixel where a hit lands; Red Wake and scavenger wards take their magic and never glint', () => {
    for (const side of ['ours', 'red', 'green'] as const) {
      const fx = new ShieldFx();
      const r = new Recorder();
      fx.frame(r, [body({ key: side, side })], 16, OPTS);
      fx.impact(side, 0, 'medium');
      for (let i = 0; i < 4; i++) fx.frame(r, [body({ key: side, side })], 40, OPTS);
      const glints = r.px.filter((p) => WARD_GLINT.includes(p.colour));
      if (side === 'ours') expect(glints.length).toBeGreaterThan(0);
      else expect(glints).toEqual([]);
      const ramp = SHIELD_RAMP[side];
      for (const p of r.px) if (!WARD_GLINT.includes(p.colour)) expect(ramp).toContain(p.colour);
    }
  });

  it('shows no glint with Screen effects off', () => {
    const fx = new ShieldFx();
    const r = new Recorder();
    const minimal = { ...OPTS, minimal: true };
    fx.frame(r, [body()], 16, minimal);
    fx.impact('player', 0, 'large');
    for (let i = 0; i < 4; i++) fx.frame(r, [body()], 40, minimal);
    expect(r.px.some((p) => WARD_GLINT.includes(p.colour))).toBe(false);
  });
});
