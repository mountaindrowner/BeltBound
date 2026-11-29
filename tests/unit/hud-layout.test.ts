import { describe, expect, it } from 'vitest';
import { edgeMarkerPoint, MARKER_HALF, toViewRects, type Rect } from '../../src/render/edge-markers.ts';
import { chipCandidates, circleHitsRect, placeChip, placeTargetCard } from '../../src/ui/hud-layout.ts';

// A 480×270 view (the game's logical size on an 844×390 phone), markers 7 px in from the edges.
const W = 480;
const H = 270;
const M = 7;
const minimap: Rect = { left: 384, top: 41, right: 472, bottom: 104 };
const buttons: Rect = { left: 260, top: 5, right: 472, bottom: 36 };
const status: Rect = { left: 8, top: 5, right: 150, bottom: 60 };
const hits = (p: { x: number; y: number }, r: Rect): boolean => p.x + MARKER_HALF > r.left && p.x - MARKER_HALF < r.right && p.y + MARKER_HALF > r.top && p.y - MARKER_HALF < r.bottom;

describe('edge markers (M4-12)', () => {
  it('draws nothing for a point on screen, and refuses non-finite input', () => {
    expect(edgeMarkerPoint(100, 100, W, H, M, [])).toBeNull();
    expect(edgeMarkerPoint(0, H, W, H, M, [])).toBeNull();
    expect(edgeMarkerPoint(Number.NaN, 400, W, H, M, [])).toBeNull();
    expect(edgeMarkerPoint(Number.POSITIVE_INFINITY, 10, W, H, M, [])).toBeNull();
  });

  it('clamps an off-screen point to the band where nothing is in the way', () => {
    expect(edgeMarkerPoint(900, 150, W, H, M, [minimap])).toEqual({ x: W - M, y: 150 });
    expect(edgeMarkerPoint(200, -300, W, H, M, [minimap, buttons, status])).toEqual({ x: 200, y: M });
    expect(edgeMarkerPoint(-50, 200, W, H, M, [])).toEqual({ x: M, y: 200 });
  });

  it('slides out from under the minimap along the right edge to the nearest clear place', () => {
    const p = edgeMarkerPoint(900, 70, W, H, M, [minimap, buttons])!;
    expect(p.x).toBe(W - M);
    expect(p.y).toBe(minimap.bottom + MARKER_HALF);
    expect(hits(p, minimap)).toBe(false);
    // Nearer the minimap's top than its bottom, but the buttons cover the corner above: still below it.
    const q = edgeMarkerPoint(900, 45, W, H, M, [minimap, buttons])!;
    expect(hits(q, minimap) || hits(q, buttons)).toBe(false);
  });

  it('turns the corner when the edge it clamped to is covered there', () => {
    // Up and to the right: the corner is under the buttons. Down the right edge past the minimap is nearer than
    // along the top past the buttons, so it goes there.
    const p = edgeMarkerPoint(900, -400, W, H, M, [minimap, buttons])!;
    expect([minimap, buttons].some((r) => hits(p, r))).toBe(false);
    expect(p).toEqual({ x: W - M, y: minimap.bottom + MARKER_HALF });
    // With a longer minimap, the top edge is the nearer way round.
    const tall = { ...minimap, bottom: 240 };
    expect(edgeMarkerPoint(900, -400, W, H, M, [tall, buttons])).toEqual({ x: buttons.left - MARKER_HALF, y: M });
  });

  it('keeps clear of the status box and the mirrored action cluster on the left', () => {
    const cluster: Rect = { left: 8, top: 210, right: 140, bottom: 263 };
    const p = edgeMarkerPoint(-300, 240, W, H, M, [status, cluster])!;
    expect(hits(p, cluster)).toBe(false);
    expect(p.x === M || p.y === H - M).toBe(true);
    const q = edgeMarkerPoint(-300, 20, W, H, M, [status, cluster])!;
    expect(hits(q, status)).toBe(false);
  });

  it('stays where it clamped when the whole band is covered', () => {
    expect(edgeMarkerPoint(900, 70, W, H, M, [{ left: -10, top: -10, right: W + 10, bottom: H + 10 }])).toEqual({ x: W - M, y: 70 });
  });

  it('converts CSS boxes into view pixels of the canvas', () => {
    const canvas: Rect = { left: 0, top: 0, right: 844, bottom: 390 };
    const [r] = toViewRects([{ left: 422, top: 39, right: 844, bottom: 195 }], canvas, 480);
    expect(r!.left).toBeCloseTo(240);
    expect(r!.top).toBeCloseTo(22.18, 1);
    expect(r!.right).toBeCloseTo(480);
    expect(toViewRects([{ left: 0, top: 0, right: 1, bottom: 1 }], { left: 5, top: 0, right: 5, bottom: 0 }, 480)).toEqual([]);
  });
});

describe('placement of a floating box over the world (M4-12; the boss bar since M5-HUD-01)', () => {
  // Home beside the action buttons, the other side, then high on each side (the old card's places; the boss bar uses top and bottom).
  const candidates: Rect[] = [
    { left: 652, top: 206, right: 832, bottom: 296 },
    { left: 12, top: 206, right: 192, bottom: 296 },
    { left: 652, top: 160, right: 832, bottom: 250 },
    { left: 12, top: 110, right: 192, bottom: 200 },
  ];

  it('stays home unless the target is under it', () => {
    expect(placeTargetCard(candidates, null, 0)).toEqual({ index: 0, compact: false });
    expect(placeTargetCard(candidates, { x: 422, y: 195, r: 40 }, 0)).toEqual({ index: 0, compact: false });
  });

  it('moves to the first clear place when the target is under the card, and keeps it while it stays clear', () => {
    const boss = { x: 740, y: 250, r: 40 };
    expect(circleHitsRect(boss, candidates[0]!)).toBe(true);
    const first = placeTargetCard(candidates, boss, 0);
    expect(first).toEqual({ index: 1, compact: false });
    // The boss drifts back out from under home: the card does not hop back while its place is clear.
    expect(placeTargetCard(candidates, { x: 600, y: 120, r: 30 }, first.index)).toEqual({ index: 1, compact: false });
    // Now the boss is under the other side: the first clear place in order.
    expect(placeTargetCard(candidates, { x: 100, y: 250, r: 30 }, 1)).toEqual({ index: 0, compact: false });
  });

  it('keeps a clearance, not just no overlap', () => {
    const near = { x: 640, y: 250, r: 5 };
    expect(circleHitsRect(near, candidates[0]!)).toBe(false);
    expect(placeTargetCard(candidates, near, 0).index).not.toBe(0);
  });

  it('shrinks at home when the target is under every place', () => {
    const huge = { x: 422, y: 195, r: 600 };
    expect(placeTargetCard(candidates, huge, 2)).toEqual({ index: 0, compact: true });
    expect(placeTargetCard([], huge, 0)).toEqual({ index: 0, compact: false });
  });
});

describe('target chip placement (M5-HUD-01)', () => {
  const screen: Rect = { left: 12, top: 8, right: 832, bottom: 380 };
  const vitals: Rect = { left: 12, top: 8, right: 150, bottom: 80 };
  const cluster: Rect = { left: 600, top: 290, right: 832, bottom: 380 };

  it('offers right, left, below and above the target, kept on screen', () => {
    const c = chipCandidates({ x: 400, y: 200, r: 20 }, 120, 40, screen);
    expect(c[0]).toEqual({ left: 428, top: 180, right: 548, bottom: 220 });
    expect(c[1]).toEqual({ left: 252, top: 180, right: 372, bottom: 220 });
    expect(c[2]).toEqual({ left: 340, top: 228, right: 460, bottom: 268 });
    expect(c[3]).toEqual({ left: 340, top: 132, right: 460, bottom: 172 });
    // Near the right edge the right-hand place is pushed back over the target: the picker refuses it.
    const edge = chipCandidates({ x: 800, y: 200, r: 20 }, 120, 40, screen);
    expect(edge[0]!.right).toBe(832);
    expect(placeChip(edge, { x: 800, y: 200, r: 20 }, [], 0)).toEqual({ index: 1, covered: false });
  });

  it('never sits on its target, keeps its place while clear and keeps off the HUD boxes', () => {
    const t = { x: 400, y: 200, r: 20 };
    const c = chipCandidates(t, 120, 40, screen);
    for (const [i, r] of c.entries()) expect(circleHitsRect(t, r), `place ${i}`).toBe(false);
    expect(placeChip(c, t, [vitals, cluster], 0)).toEqual({ index: 0, covered: false });
    expect(placeChip(c, t, [vitals, cluster], 2)).toEqual({ index: 2, covered: false });
    // The action cluster under the right-hand place: the chip goes left.
    const low = { x: 560, y: 320, r: 16 };
    const lc = chipCandidates(low, 120, 40, screen);
    expect(placeChip(lc, low, [cluster], 0).index).toBe(1);
  });

  it('keeps off its target even when every place touches a HUD box, and says so when it cannot', () => {
    const t = { x: 400, y: 200, r: 20 };
    const c = chipCandidates(t, 120, 40, screen);
    const everywhere: Rect = { left: 0, top: 0, right: 844, bottom: 390 };
    expect(placeChip(c, t, [everywhere], 3)).toEqual({ index: 0, covered: false });
    const huge = { x: 400, y: 200, r: 600 };
    expect(placeChip(chipCandidates(huge, 120, 40, screen), huge, [], 0)).toEqual({ index: 0, covered: true });
    expect(placeChip([], t, [], 0)).toEqual({ index: 0, covered: true });
  });
});
