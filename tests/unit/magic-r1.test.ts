import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hostileMagic, MAGIC_FIRE, MAGIC_FLASH, MAGIC_GREEN, MAGIC_RED, MAGIC_TONES, MAGIC_VIOLET, PRISM } from '../../src/render/magic-palette.ts';
import { CONJURE, conjureSize, drawConjure, drawMotes, drawSigil, FAR_Z, plotLine, projectTetra, sigilPose, stepConjure, TETRA_EDGES, type PixelPlot } from '../../src/render/magic-shapes.ts';
import { emptyFacet, facetSegments, MAX_SEGMENTS, shedFacet, sputtersOut, WAKE, wakeKind, type WakeKind } from '../../src/render/magic-wake.ts';
import { MAGIC_SHOT_LOOKS, SIDE_LOOKS } from '../../src/render/weapon-fx.ts';
import { tracerStyle } from '../../src/render/weapon-mounts.ts';

const palette = JSON.parse(readFileSync('art/style/palette.json', 'utf8')) as { ramps: Record<string, string[]> };
const ramp = (name: string): number[] => palette.ramps[name]!.map((h) => parseInt(h.slice(1), 16));
const allColours = new Set(Object.values(palette.ramps).flat().map((h) => parseInt(h.slice(1), 16)));

/** Records plotted pixels. */
function recorder(): { plot: PixelPlot; px: { colour: number; alpha: number; x: number; y: number }[] } {
  const px: { colour: number; alpha: number; x: number; y: number }[] = [];
  return { plot: (colour, alpha, x, y) => void px.push({ colour, alpha, x, y }), px };
}

describe('magic palette (Magitech R1)', () => {
  it('mirrors the four magic ramps in art/style/palette.json', () => {
    expect([...MAGIC_VIOLET]).toEqual(ramp('magic-violet'));
    expect([...PRISM]).toEqual(ramp('magic-prism'));
    expect([...MAGIC_RED]).toEqual(ramp('magic-red'));
    expect([...MAGIC_GREEN]).toEqual(ramp('magic-green'));
  });

  it('keeps every named tone, fire ramp and shot look on the palette', () => {
    for (const set of [MAGIC_TONES, MAGIC_FLASH]) for (const t of Object.values(set)) for (const c of Object.values(t)) expect(allColours.has(c), c.toString(16)).toBe(true);
    for (const fire of Object.values(MAGIC_FIRE)) {
      expect(fire).toHaveLength(5);
      for (const hex of fire) expect(allColours.has(parseInt(hex.slice(1), 16)), hex).toBe(true);
    }
    for (const look of [SIDE_LOOKS.ours, MAGIC_SHOT_LOOKS.red, MAGIC_SHOT_LOOKS.green]) for (const c of [look.outline, look.rim, look.trail, look.flash]) expect(allColours.has(c), c.toString(16)).toBe(true);
    for (const m of ['module.weapon.autocannon-mk1', 'module.weapon.pulse-laser-mk1', 'module.weapon.plasma-lance-mk1']) {
      expect(ramp('magic-violet')).toContain(tracerStyle(m).colour);
      expect(ramp('magic-violet')).toContain(tracerStyle(m).core);
    }
  });

  it('gives the Red Wake red magic, scavengers green and every other faction none', () => {
    expect(hostileMagic('faction.red-wake')).toBe('red');
    expect(hostileMagic('faction.scavengers')).toBe('green');
    expect(hostileMagic('faction.helix-consortium')).toBeNull();
    expect(hostileMagic('faction.farwatch')).toBeNull();
    expect(hostileMagic('')).toBeNull();
  });

  it('keeps the enemy shot shape (diamond, broken trail, star) in faction colours', () => {
    for (const look of [MAGIC_SHOT_LOOKS.red, MAGIC_SHOT_LOOKS.green]) {
      expect([look.head, look.trailStyle, look.flashShape]).toEqual(['diamond', 'broken', 'star']);
      expect(look.outline).not.toBe(SIDE_LOOKS.ours.outline);
    }
    expect([SIDE_LOOKS.ours.head, SIDE_LOOKS.ours.trailStyle]).toEqual(['dash', 'solid']);
  });
});

describe('wake shapes by maker and faction', () => {
  it('chooses the wake from whose magic it is and the engine style', () => {
    expect(wakeKind('union-chemical', 'ours')).toBe('union');
    expect(wakeKind('vela-ion', 'ours')).toBe('vela');
    expect(wakeKind('helix-diamond', 'ours')).toBe('helix');
    for (const style of ['ragline-sooty', 'klykk-pulse', 'quor-prism', 'tessel-grid', 'meridian-seam']) expect(wakeKind(style, 'ours')).toBe('ring');
    expect(wakeKind('ragline-sooty', 'red')).toBe('red');
    expect(wakeKind('union-chemical', 'green')).toBe('green');
    expect(wakeKind('helix-diamond', null)).toBe('plain');
  });

  const shed = (kind: WakeKind, seq = 1): ReturnType<typeof emptyFacet> => shedFacet(emptyFacet(), kind, 100, 100, 0, -60, 0, seq, 4, { light: 0xffd27a, mid: 0xf08a3c }, false);

  it('makes each kind a different geometry; red is a triangle with a side missing, plain a single pixel', () => {
    const out = new Float64Array(MAX_SEGMENTS * 4);
    const union = shed('union');
    expect([3, 4]).toContain(union.n);
    expect(facetSegments(union, out)).toBe(union.n);
    expect(facetSegments(shed('red'), out)).toBe(2);
    expect(facetSegments(shed('green'), out)).toBe(4);
    expect(facetSegments(shed('vela'), out)).toBe(2);
    expect(facetSegments(shed('helix'), out)).toBe(2);
    expect(facetSegments(shed('ring'), out)).toBe(8);
    expect(facetSegments(shed('plain'), out)).toBe(0);
  });

  it('colours a facet by whose magic: ours violet, red, green; a plain wake keeps the engine colours; only Vela glints', () => {
    expect(shed('union').light).toBe(MAGIC_TONES.ours.light);
    expect(shed('red').light).toBe(MAGIC_TONES.red.light);
    expect(shed('green').mid).toBe(MAGIC_TONES.green.mid);
    expect(shed('plain').light).toBe(0xffd27a);
    for (let seq = 0; seq < 60; seq++) for (const kind of ['union', 'helix', 'ring', 'red', 'green', 'plain'] as const) expect(shed(kind, seq).glint).toBe(false);
    expect(Array.from({ length: 60 }, (_, seq) => shed('vela', seq).glint).some(Boolean)).toBe(true);
  });

  it('is deterministic, drifts back from the ship, and does not turn under Reduce motion', () => {
    expect(shed('union', 7)).toEqual(shed('union', 7));
    // Heading north (0): the facet falls back south at the drift speed, keeping a share of the ship's own drift.
    const f = shed('union');
    expect(f.vy).toBeCloseTo(-60 * WAKE.inherit + WAKE.drift);
    expect(f.life).toBeGreaterThan(0);
    const still = shedFacet(emptyFacet(), 'red', 0, 0, 0, 0, 1, 3, 4, { light: 0, mid: 0 }, true);
    expect(still.vr).toBe(0);
  });

  it('sputters scavenger facets now and then, never with Reduce motion', () => {
    const f = shed('green');
    const dark = Array.from({ length: 40 }, (_, k) => sputtersOut({ ...f, age: k * 60 }, false));
    expect(dark.some(Boolean)).toBe(true);
    expect(dark.every(Boolean)).toBe(false);
    expect(Array.from({ length: 40 }, (_, k) => sputtersOut({ ...f, age: k * 60 }, true)).some(Boolean)).toBe(false);
    expect(sputtersOut({ ...shed('union'), age: 0 }, false)).toBe(false);
  });
});

describe('the conjured tetrahedron', () => {
  it('projects four corners round the centre, scaled by size, with depth for near and far edges', () => {
    const out = new Float64Array(12);
    projectTetra(50, 40, 4, 0, 0, out);
    // Unturned: corners at (±1, ±1) times size with a small perspective; depth is the corner's z.
    for (let i = 0; i < 4; i++) {
      expect(Math.abs(out[i * 3]! - 50)).toBeLessThanOrEqual(4 * (4 / 3) + 1e-9);
      expect(Math.abs(out[i * 3 + 1]! - 40)).toBeLessThanOrEqual(4 * (4 / 3) + 1e-9);
      expect(Math.abs(out[i * 3 + 2]!)).toBeCloseTo(1);
    }
    expect(TETRA_EDGES).toHaveLength(6);
    // Turned in 3D: some edges sit behind the centre (far), some in front (near).
    projectTetra(0, 0, 4, 1.1, 0.7, out);
    const zs = [out[2]!, out[5]!, out[8]!, out[11]!];
    expect(zs.some((z) => z > FAR_Z)).toBe(true);
    expect(zs.some((z) => z <= FAR_Z)).toBe(true);
  });

  it('grows in while firing, shrinks out after, and breathes only with motion', () => {
    let l = 0;
    l = stepConjure(l, true, CONJURE.growMs / 2);
    expect(l).toBeCloseTo(0.5);
    l = stepConjure(l, true, 1000);
    expect(l).toBe(1);
    l = stepConjure(l, false, CONJURE.shrinkMs / 2);
    expect(l).toBeCloseTo(0.5);
    expect(stepConjure(l, false, 10_000)).toBe(0);
    expect(stepConjure(Number.NaN, true, Number.NaN)).toBe(0);
    expect(conjureSize(0, 0, false, CONJURE.size)).toBe(0);
    expect(conjureSize(1, 1234, true, CONJURE.size)).toBe(CONJURE.size);
    expect(conjureSize(1, 235, false, CONJURE.size)).not.toBe(CONJURE.size);
  });

  it('draws ours whole with lighter near edges and a prism glint; enemy magic with an edge missing and no glint', () => {
    const ours = recorder();
    drawConjure(ours.plot, 20, 20, 3.5, 0.6, 0.9, 'ours', false, true);
    expect(ours.px.some((p) => p.colour === MAGIC_TONES.ours.light && p.alpha === 1)).toBe(true);
    expect(ours.px.some((p) => p.colour === MAGIC_TONES.ours.mid && p.alpha < 1)).toBe(true);
    expect(ours.px.some((p) => (PRISM as readonly number[]).includes(p.colour))).toBe(true);
    for (const p of ours.px) {
      expect(Number.isInteger(p.x) && Number.isInteger(p.y)).toBe(true);
      expect(Math.hypot(p.x - 20, p.y - 20)).toBeLessThanOrEqual(7);
    }
    const red = recorder();
    drawConjure(red.plot, 20, 20, 3.5, 0.6, 0.9, 'red', false, true);
    expect(red.px.some((p) => (PRISM as readonly number[]).includes(p.colour))).toBe(false);
    expect(red.px.every((p) => (Object.values(MAGIC_TONES.red) as number[]).includes(p.colour))).toBe(true);
    // One edge fewer than ours at the same pose.
    const whole = recorder();
    drawConjure(whole.plot, 20, 20, 3.5, 0.6, 0.9, 'ours', false, false);
    expect(red.px.length).toBeLessThan(whole.px.length);
    // A shot's beat lifts the tones.
    const flash = recorder();
    drawConjure(flash.plot, 20, 20, 3.5, 0.6, 0.9, 'ours', true, false);
    expect(flash.px.some((p) => p.colour === MAGIC_FLASH.ours.light)).toBe(true);
    // Too small to draw: nothing.
    const none = recorder();
    drawConjure(none.plot, 20, 20, 0.2, 0, 0, 'ours', false, true);
    expect(none.px).toEqual([]);
  });
});

describe('pixel lines, the mining sigil and motes', () => {
  it('plots a whole-pixel line with both ends', () => {
    const r = recorder();
    plotLine(r.plot, 0, 0, 4, 2, 1, 1);
    expect(r.px[0]).toMatchObject({ x: 0, y: 0 });
    expect(r.px[r.px.length - 1]).toMatchObject({ x: 4, y: 2 });
    expect(r.px).toHaveLength(5);
  });

  it('draws a circle of radius 5..7 split by a line through its centre, turning only with motion', () => {
    for (const t of [0, 400, 900, 1700]) {
      const { r } = sigilPose(t, false);
      expect(r).toBeGreaterThanOrEqual(5);
      expect(r).toBeLessThanOrEqual(7);
    }
    expect(sigilPose(100, true)).toEqual(sigilPose(5000, true));
    expect(sigilPose(100, false).turn).not.toBe(sigilPose(900, false).turn);
    const s = recorder();
    drawSigil(s.plot, 30, 30, 6, 0.4);
    expect(s.px.some((p) => p.x === 30 && p.y === 30)).toBe(true);
    for (const p of s.px) expect(allColours.has(p.colour)).toBe(true);
  });

  it('lets motes drift off the cut and fade, none with Reduce motion', () => {
    const m = recorder();
    drawMotes(m.plot, 0, 0, 1000, false);
    expect(m.px).toHaveLength(5);
    for (const p of m.px) {
      expect(allColours.has(p.colour)).toBe(true);
      expect(p.alpha).toBeGreaterThan(0);
      expect(p.alpha).toBeLessThanOrEqual(1);
    }
    const still = recorder();
    drawMotes(still.plot, 0, 0, 1000, true);
    expect(still.px).toEqual([]);
  });
});
