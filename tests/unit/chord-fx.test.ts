import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { planeDistance } from '../../src/domain/alien-field.ts';
import { bellsIn, CHORD, nodesInto, standingPoint, struckFlag } from '../../src/domain/chord.ts';
import { CHORD_FX, ChordFx, NODE_BRACKET, QUOR_LILAC, type ChordFrameInput, type ChordSink } from '../../src/render/chord-fx.ts';

/** The chord field drawn (M7-ALIEN-01, src/render/chord-fx.ts): layers, palette, Reduce motion, the pools. */
const content = bundledContent();
const shoal = content.sectors.get('sector.drift.glass-shoal')!;
const bells = bellsIn(shoal);
const mid = standingPoint(bells);
const T = CHORD.nodeEveryTicks * 1000;
const PALETTE = new Set<number>([...QUOR_LILAC, NODE_BRACKET]);

interface Mark {
  kind: 'line' | 'fill';
  colour: number;
  x: number;
  y: number;
}
function recorder(): ChordSink & { marks: Mark[] } {
  const marks: Mark[] = [];
  return {
    marks,
    line: (colour, x0, y0, x1, y1) => void marks.push({ kind: 'line', colour, x: (x0 + x1) / 2, y: (y0 + y1) / 2 }),
    fill: (colour, x, y) => void marks.push({ kind: 'fill', colour, x, y }),
  };
}

function input(over: Partial<ChordFrameInput> = {}): ChordFrameInput {
  return { sector: shoal, flags: {}, tick: T, alpha: 0, shipX: mid.x, shipY: mid.y, viewX: mid.x - 400, viewY: mid.y - 300, viewW: 800, viewH: 600, still: false, docked: false, nowMs: 0, ...over };
}

function draw(fx: ChordFx, f: ChordFrameInput): { back: Mark[]; front: Mark[] } {
  const back = recorder();
  const front = recorder();
  fx.frame(f, back, front);
  return { back: back.marks, front: front.marks };
}

describe('the chord field drawn (src/render/chord-fx.ts)', () => {
  it('draws rings round both bells, far halves on the back layer and broken, near halves on the front, all in Quor lilac', () => {
    const fx = new ChordFx();
    const { back, front } = draw(fx, input());
    expect(fx.stats.rings).toBeGreaterThanOrEqual(2);
    expect(back.length).toBeGreaterThan(20);
    expect(front.length).toBeGreaterThan(back.length);
    for (const m of [...back, ...front]) expect(PALETTE.has(m.colour), m.colour.toString(16)).toBe(true);
    // Not our violet: the lilac ramp only.
    expect(QUOR_LILAC).toEqual([0x352b54, 0x59458a, 0x8770c1, 0xbba5e5, 0xf1d9ff]);
    // Far halves (above a bell's centre line) only ever on the back; the back is never the brightest tone.
    for (const m of back) expect(m.colour).not.toBe(QUOR_LILAC[4]);
    const ringLines = front.filter((m) => m.kind === 'line');
    for (const m of ringLines) {
      const above = bells.every((b) => m.y < b.y - 1);
      expect(above).toBe(false);
    }
  });

  it('fades the rings away from the ship: a tone darker and dotted far off', () => {
    const near = new ChordFx();
    const far = new ChordFx();
    draw(near, input({ shipX: mid.x, shipY: mid.y }));
    draw(far, input({ shipX: mid.x + 3000, shipY: mid.y }));
    expect(far.stats.segments).toBeLessThan(near.stats.segments);
    expect(far.stats.segments).toBeGreaterThan(0);
  });

  it('marks every node in view, the next one in teal brackets', () => {
    const fx = new ChordFx();
    const { front } = draw(fx, input());
    const buf = new Float64Array(CHORD.maxNodes * 3);
    const n = nodesInto(bells, () => false, T, buf);
    let inView = 0;
    for (let i = 0; i < n; i++) if (Math.abs(buf[i * 3]! - mid.x) <= 412 && Math.abs(buf[i * 3 + 1]! - mid.y) <= 312) inView++;
    expect(fx.stats.nodes).toBe(inView);
    expect(inView).toBeGreaterThan(0);
    expect(front.filter((m) => m.colour === QUOR_LILAC[4] && m.kind === 'fill').length).toBeGreaterThanOrEqual(inView);
    expect(fx.stats.bracket).toBe(true);
    expect(front.some((m) => m.colour === NODE_BRACKET)).toBe(true);
  });

  it('Reduce motion: a still pose (the rings do not move between ticks) while nodes still follow the rule', () => {
    const live = new ChordFx();
    const a = draw(live, input({ tick: T + 3 }));
    const b = draw(live, input({ tick: T + 9 }));
    expect(JSON.stringify(a.back)).not.toBe(JSON.stringify(b.back));
    const still = new ChordFx();
    const s1 = draw(still, input({ tick: T + 3, still: true }));
    const s2 = draw(still, input({ tick: T + 9, still: true, alpha: 0.7 }));
    expect(s2.back).toEqual(s1.back);
    // Nodes come and go with the rule: a still diamond, no arms; the frame two seconds on lays new ones.
    const nodesNow = still.stats.nodes;
    expect(nodesNow).toBeGreaterThan(0);
    const later = draw(still, input({ tick: T + CHORD.nodeEveryTicks + 3, still: true }));
    expect(JSON.stringify(later.front)).not.toBe(JSON.stringify(s2.front));
    // The still rings: two per bell, the outer one at the reach.
    expect(still.stats.rings).toBe(2 * bells.length);
  });

  it('draws the standing node marker once every bell is struck, and nothing while docked', () => {
    const fx = new ChordFx();
    const flags: Record<string, true> = {};
    for (const b of bells) flags[struckFlag(b.landmark.id)] = true;
    draw(fx, input({ flags }));
    expect(fx.stats.standing).toBe(true);
    draw(fx, input());
    expect(fx.stats.standing).toBe(false);
    const { back, front } = draw(fx, input({ docked: true }));
    expect(back).toEqual([]);
    expect(front).toEqual([]);
    expect(fx.stats.rings).toBe(0);
  });

  it('the node the ship sits in throws long arms past the hull', () => {
    const buf = new Float64Array(CHORD.maxNodes * 3);
    nodesInto(bells, () => false, T, buf);
    const at = { x: buf[0]!, y: buf[1]! };
    const away = draw(new ChordFx(), input({ shipX: mid.x + 3000, shipY: mid.y, viewX: at.x - 400, viewY: at.y - 300 }));
    const held = draw(new ChordFx(), input({ shipX: at.x, shipY: at.y, viewX: at.x - 400, viewY: at.y - 300 }));
    const reach = (marks: Mark[]): number => Math.max(0, ...marks.filter((m) => m.kind === 'fill' && Math.round(m.y) === Math.round(at.y)).map((m) => Math.abs(m.x - Math.round(at.x))).filter((d) => d < 40));
    expect(reach(held.front)).toBe(CHORD_FX.heldArm);
    expect(reach(away.front)).toBeLessThan(CHORD_FX.heldArm);
  });

  it('a strike rings out for its time and goes; the pool never grows', () => {
    const fx = new ChordFx();
    const b = bells[0]!;
    for (let i = 0; i < 10; i++) fx.strike(b.x, b.y, i);
    draw(fx, input({ nowMs: 20 }));
    expect(fx.stats.strikes).toBe(CHORD_FX.strikes);
    draw(fx, input({ nowMs: 20 + CHORD_FX.strikeMs }));
    expect(fx.stats.strikes).toBe(0);
    fx.strike(b.x, b.y, 1000);
    const { front } = draw(fx, input({ nowMs: 1000 + CHORD_FX.strikeMs / 2, still: true }));
    expect(fx.stats.strikes).toBe(1);
    // Still: the strike ring stands at one radius.
    const ring = front.filter((m) => Math.abs(planeDistance(m.x - b.x, m.y - b.y) - 20) < 1.5);
    expect(ring.length).toBeGreaterThan(10);
  });
});
