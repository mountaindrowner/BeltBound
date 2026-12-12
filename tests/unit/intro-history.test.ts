import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Painter, type CinematicAssets } from '../../src/render/cinematic.ts';
import { CONTACT_ART, CONTACT_TILT, drawHistory, HISTORY_SCENES, isHistoryScene, type HistoryClock } from '../../src/render/intro-history.ts';
import { INTRO_BEATS } from '../../src/render/intro-script.ts';

/**
 * The montage's live-drawn stand-ins (M7-INTRO-MONTAGE, src/render/intro-history.ts) against the pixel-art style gate,
 * as far as code-drawn scenes can be checked: every colour painted is a palette colour, every fill lands on whole
 * pixels, nothing is drawn with smoothing, blending or a non-opaque colour, the same clock draws the same picture, and
 * Reduce motion holds still. Drawn into a recording stand-in for the 2D canvas (no browser in unit tests).
 */

interface Op {
  readonly kind: string;
  readonly args: readonly number[];
  readonly style: string;
}

/** A recording 2D context: every fill with its colour (patterns resolve to the colour they were made of). */
class RecordingContext {
  readonly ops: Op[];
  readonly canvas: RecordingCanvas;
  fillStyle: unknown = '#000000';
  globalCompositeOperation = 'source-over';
  globalAlpha = 1;
  imageSmoothingEnabled = true;
  private depth = 0;

  constructor(canvas: RecordingCanvas, ops: Op[]) {
    this.canvas = canvas;
    this.ops = ops;
  }

  private styleName(): string {
    const s = this.fillStyle;
    if (typeof s === 'string') return s;
    return (s as { colour?: string }).colour ?? 'pattern?';
  }

  fillRect(x: number, y: number, w: number, h: number): void {
    this.ops.push({ kind: `fill:${this.globalCompositeOperation}:${this.globalAlpha}`, args: [x, y, w, h], style: this.styleName() });
  }

  clearRect(x: number, y: number, w: number, h: number): void {
    this.ops.push({ kind: 'clear', args: [x, y, w, h], style: '' });
  }

  drawImage(_img: unknown, ...args: number[]): void {
    this.ops.push({ kind: 'image', args, style: '' });
  }

  createPattern(c: RecordingCanvas): unknown {
    return { colour: c.colour };
  }

  save(): void {
    this.depth++;
  }

  restore(): void {
    this.depth--;
  }

  translate(x: number, y: number): void {
    this.ops.push({ kind: 'translate', args: [x, y], style: '' });
  }

  rotate(): void {
    this.ops.push({ kind: 'rotate', args: [], style: '' });
  }

  balanced(): boolean {
    return this.depth === 0;
  }
}

class RecordingCanvas {
  width = 0;
  height = 0;
  readonly ctx: RecordingContext;

  constructor(ops: Op[]) {
    this.ctx = new RecordingContext(this, ops);
  }

  /** The colour a 4x4 dither pattern canvas was filled with (the Painter fills one colour per pattern). */
  get colour(): string | undefined {
    const fill = this.ctx.ops.findLast((o) => o.kind.startsWith('fill') && o.style.startsWith('#'));
    return fill?.style;
  }

  getContext(): RecordingContext {
    return this.ctx;
  }
}

const palette = JSON.parse(readFileSync('art/style/palette.json', 'utf8')) as { ramps: Record<string, string[]> };
const PALETTE = new Set(Object.values(palette.ramps).flat().map((c) => c.toUpperCase()));

const assets = { atlas: null, frames: new Map(), registry: { sprites: {} }, layers: new Map(), scenes: new Map(), sceneInfo: new Map(), portraitCount: 0, portraitCharacters: 0, pixellabPortraits: 0 } as unknown as CinematicAssets;

const g = globalThis as { document?: unknown };
const hadDocument = 'document' in g;
beforeAll(() => {
  // Offscreen canvases (dither patterns, cached rings, the dissolve layer) record into their own lists.
  g.document = { createElement: () => new RecordingCanvas([]) };
});
afterAll(() => {
  if (!hadDocument) delete g.document;
});

/** Draw a scene at a view size and clock; the main canvas's ops and every offscreen canvas's fills. */
function draw(id: string, w: number, h: number, c: HistoryClock): { main: Op[]; painter: Painter; ctx: RecordingContext } {
  const ops: Op[] = [];
  const canvas = new RecordingCanvas(ops);
  const painter = new Painter(canvas.ctx as unknown as CanvasRenderingContext2D, assets);
  painter.w = w;
  painter.h = h;
  if (!isHistoryScene(id)) throw new Error(id);
  drawHistory(painter, id, c);
  return { main: ops, painter, ctx: canvas.ctx };
}

/** Views the front end makes (coverFit): a phone, a PC window at 1x, a tall tablet. */
const VIEWS: readonly [number, number][] = [[563, 260], [427, 240], [480, 270], [512, 384]];
const CLOCKS: readonly HistoryClock[] = [
  { t: 0, progress: 0, reduced: false },
  { t: 2.4, progress: 0.2, reduced: false },
  { t: 6.1, progress: 0.6, reduced: false },
  { t: 11, progress: 1, reduced: false },
  { t: 3, progress: 0.5, reduced: true },
];

describe('the history montage scenes', () => {
  it('are the four montage beats, in order, routed by id', () => {
    expect(HISTORY_SCENES).toEqual(INTRO_BEATS.slice(0, 4).map((b) => b.id));
    expect(isHistoryScene('scene.intro.01-reach')).toBe(false);
    for (const id of HISTORY_SCENES) expect(isHistoryScene(id)).toBe(true);
  });

  it('paint only palette colours, opaque, on whole pixels, with balanced state, at every view size and clock', () => {
    const bad: string[] = [];
    for (const id of HISTORY_SCENES)
      for (const [w, h] of VIEWS)
        for (const c of CLOCKS) {
          const { main, ctx, painter } = draw(id, w, h, c);
          if (!ctx.balanced()) bad.push(`${id}: save/restore unbalanced`);
          // The main canvas, and every offscreen canvas the scene drew into (still layers, the moon, the gate ring).
          const offscreen = [...((painter as unknown as { dark: Map<string, RecordingCanvas> }).dark?.values() ?? [])].flatMap((cv) => cv.ctx.ops);
          for (const o of [...main, ...offscreen]) {
            if (o.args.some((v) => !Number.isInteger(v))) bad.push(`${id} ${w}x${h} t=${c.t}: ${o.kind} at ${o.args.join(',')}`);
            if (o.kind === 'rotate') bad.push(`${id}: rotated`);
            if (!o.kind.startsWith('fill')) continue;
            if (o.kind !== 'fill:source-over:1') bad.push(`${id}: ${o.kind}`);
            if (!PALETTE.has(o.style.toUpperCase())) bad.push(`${id} paints ${o.style}`);
          }
          if (main.filter((o) => o.kind.startsWith('fill') || o.kind === 'image').length < 50) bad.push(`${id}: almost nothing drawn`);
        }
    expect([...new Set(bad)].slice(0, 20)).toEqual([]);
  });

  it('cover the whole view (no gaps at the edges of any screen shape)', () => {
    const backdrop: Readonly<Record<string, string>> = { 'scene.intro.h1-homeworld': 'h1-sky', 'scene.intro.h2-workshops': 'h2-sky', 'scene.intro.h3-contact': 'h3-sky', 'scene.intro.h4-neighbours': 'h4-wall' };
    for (const id of HISTORY_SCENES)
      for (const [w, h] of VIEWS)
        for (const progress of [0, 1]) {
          const { main, painter } = draw(id, w, h, { t: 2, progress, reduced: false });
          // The first thing drawn is the backdrop, a still layer (filled edge to edge in stage space) blitted over the view.
          const first = main.find((o) => o.kind === 'image')!;
          const [x, y] = first.args as [number, number];
          const canvas = (painter as unknown as { dark: Map<string, RecordingCanvas> }).dark.get(`cache:history:${backdrop[id]}:${w}x${h}`)!;
          expect(canvas, id).toBeDefined();
          expect(x, `${id} ${w}x${h}`).toBeLessThanOrEqual(0);
          expect(y, `${id} ${w}x${h}`).toBeLessThanOrEqual(0);
          expect(x + canvas.width, `${id} ${w}x${h}`).toBeGreaterThanOrEqual(w);
          expect(y + canvas.height, `${id} ${w}x${h}`).toBeGreaterThanOrEqual(h);
        }
  });

  it('draw the same picture for the same clock, and hold still under Reduce motion', () => {
    for (const id of HISTORY_SCENES) {
      const a = draw(id, 563, 260, { t: 4.2, progress: 0.4, reduced: false }).main;
      const b = draw(id, 563, 260, { t: 4.2, progress: 0.4, reduced: false }).main;
      expect(b).toEqual(a);
      const still1 = draw(id, 563, 260, { t: 1, progress: 0.5, reduced: true }).main;
      const still2 = draw(id, 563, 260, { t: 7.7, progress: 0.5, reduced: true }).main;
      expect(still2, `${id} moves under Reduce motion`).toEqual(still1);
      const moving = draw(id, 563, 260, { t: 7.7, progress: 0.9, reduced: false }).main;
      expect(moving, `${id} has no life`).not.toEqual(a);
    }
  });

  it('share one composition across the morph chain: h1 ends where h2 starts, h2 ends where h3 starts', () => {
    // The hill and the tower's footing sit at the same pixels on both sides of each dissolve: the ground layer (parallax 1)
    // is translated by the same whole pixels in the leaving beat at the end of its move and the coming beat at its start.
    const shifts = (id: string, progress: number, reduced = false): [number, number][] => draw(id, 563, 260, { t: 1, progress, reduced }).main.filter((o) => o.kind === 'translate').map((o) => [o.args[0]!, o.args[1]!]);
    const ox = Math.round((563 - 480) / 2);
    const oy = Math.round((260 - 270) / 2);
    const has = (list: [number, number][], x: number): boolean => list.some(([a, b]) => a === x && b === oy);
    // h1 drifts in to the shared framing (every layer at rest at its end), h2 starts there.
    expect(shifts('scene.intro.h1-homeworld', 1).every(([x, y]) => x === ox && y === oy)).toBe(true);
    expect(shifts('scene.intro.h2-workshops', 0).every(([x, y]) => x === ox && y === oy)).toBe(true);
    // h2 drifts on 8 px; h3 starts exactly there, its tilt not begun.
    expect(has(shifts('scene.intro.h2-workshops', 1), ox - 8)).toBe(true);
    expect(has(shifts('scene.intro.h3-contact', 0), ox - 8)).toBe(true);
    // Reduce motion: h1 and h2 at the same still framing.
    expect(shifts('scene.intro.h1-homeworld', 0.5, true).every(([x, y]) => x === ox && y === oy)).toBe(true);
    expect(shifts('scene.intro.h2-workshops', 0.5, true).every(([x, y]) => x === ox && y === oy)).toBe(true);
  });

  it('first contact tilts up to the gate and the older ship, which sit in the sky above the stage', () => {
    expect(CONTACT_TILT).toBeGreaterThan(150);
    expect(CONTACT_ART.gate.y + CONTACT_TILT).toBeGreaterThan(40);
    expect(CONTACT_ART.ship.y + CONTACT_TILT).toBeGreaterThan(40);
    expect(CONTACT_ART.gate.y).toBeLessThan(0);
  });
});

describe('Painter.dissolve (the era morph)', () => {
  function layered(amount: number): { main: Op[]; inner: Op[] } {
    const ops: Op[] = [];
    const canvas = new RecordingCanvas(ops);
    const p = new Painter(canvas.ctx as unknown as CanvasRenderingContext2D, assets);
    let inner: Op[] = [];
    const out = p.dissolve(amount, (q) => {
      q.rect(0, 0, 10, 10, '#E2AD58');
      inner = (q.ctx as unknown as RecordingContext).ops;
      return 7;
    });
    expect(out).toBe(7);
    return { main: ops, inner };
  }

  it('draws nothing at 0, the whole layer at 1, and a dither mask in between', () => {
    expect(layered(0).main.filter((o) => o.kind === 'image')).toHaveLength(0);
    const full = layered(1);
    expect(full.main.filter((o) => o.kind === 'image')).toHaveLength(1);
    expect(full.inner.some((o) => o.kind.includes('destination-in'))).toBe(false);
    const half = layered(0.5);
    expect(half.main.filter((o) => o.kind === 'image')).toHaveLength(1);
    expect(half.inner.some((o) => o.kind.includes('destination-in'))).toBe(true);
    // Laid on at the view's origin, whole pixels.
    expect(half.main.find((o) => o.kind === 'image')!.args).toEqual([0, 0]);
  });
});
