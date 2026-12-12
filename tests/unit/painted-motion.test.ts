import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AssetRegistry } from '../../src/render/asset-registry.ts';
import { Painter, type CinematicAssets } from '../../src/render/cinematic.ts';
import { drawBeat } from '../../src/render/intro-scenes.ts';
import { isPaintedScene, paintedMotion } from '../../src/render/intro-painted.ts';
import { cutMask, deriveMotionLayer, MOTION_ANCHORS, MOTION_LAYERS, motionLayerId, PAINTED_SCENES, PICKS, type CutLayer, type MotionLayer, type PaintedScene } from '../../src/render/painted-motion.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import type { Raster } from '../../tools/art/lib/raster.ts';

/**
 * The montage paintings in the game as cinemagraphs (M7-INTRO-MONTAGE-2): the owner's chosen alternates compiled under
 * the live scene ids, and the moving parts measured on their pixels. Like tests/unit/intro-magic.test.ts, every
 * rectangle and anchor is checked against the compiled paintings, so a repainted picture that moves things fails here.
 */

const art = buildArt();
const registry = art.json.get('registry.json') as AssetRegistry;
const scenes = registry.scenes;
const painting = (id: string): Raster => art.images.get(scenes[id]!.file)!;
const luma = (c: readonly number[]): number => 0.3 * c[0]! + 0.59 * c[1]! + 0.11 * c[2]!;
const palette = JSON.parse(readFileSync('art/style/palette.json', 'utf8')) as { ramps: Record<string, string[]> };
const PALETTE = new Set(Object.values(palette.ramps).flat().map((c) => c.toUpperCase()));
const layer = (scene: PaintedScene, name: string): MotionLayer => MOTION_LAYERS[scene].find((l) => l.name === name)!;
const picked = (scene: PaintedScene, pick: keyof typeof PICKS, x: number, y: number): boolean => {
  const c = painting(scene).get(x, y);
  return PICKS[pick](c[0]!, c[1]!, c[2]!);
};

describe('the montage paintings in the game', () => {
  it("compiles the owner's chosen alternates under the live ids, byte for byte, as PixelLab candidates", () => {
    expect(art.errors).toEqual([]);
    for (const id of PAINTED_SCENES) {
      const live = readFileSync(`art/pixellab/clean/${id}.png`);
      expect(live.equals(readFileSync(`art/pixellab/clean/intro-history/${id}.alt.png`)), id).toBe(true);
      expect(scenes[id], id).toMatchObject({ file: `scenes/${id}.png`, width: 480, height: 270, source: 'pixellab', approval: 'candidate' });
      expect(readFileSync(`art/provenance/${id}.md`, 'utf8'), id).toMatch(/^- Approval: candidate$/m);
    }
  });

  it('lines h1, h2 and h3 up to the pixel where the dissolves meet: the hill and the far ridge are the same', () => {
    // A strip of the hill's upper slope and the ridge line below the tower (unchanged from era to era in the paintings).
    let same = 0;
    let all = 0;
    for (let y = 150; y < 175; y++)
      for (let x = 420; x < 470; x++) {
        all++;
        const a = luma(painting(PAINTED_SCENES[0]).get(x, y));
        if (Math.abs(a - luma(painting(PAINTED_SCENES[1]).get(x, y))) < 40 && Math.abs(a - luma(painting(PAINTED_SCENES[2]).get(x, y))) < 60) same++;
      }
    expect(same / all).toBeGreaterThan(0.6);
  });
});

describe('the moving parts, measured on the paintings', () => {
  it('compiles every layer from its painting, deterministically, with palette tints, each catching pixels', () => {
    for (const scene of PAINTED_SCENES) {
      const parts = MOTION_LAYERS[scene];
      expect(parts.length, scene).toBeGreaterThanOrEqual(3);
      for (const l of parts) {
        const id = motionLayerId(scene, l);
        const entry = scenes[id]!;
        expect(entry, id).toMatchObject({ file: `scenes/${id}.png`, source: 'pixellab', approval: 'candidate' });
        const built = art.images.get(entry.file)!;
        const [, , w, h] = l.rect;
        expect([built.width, built.height], id).toEqual([l.kind === 'cut' ? w * 2 : w, h]);
        expect(built.hasPartialAlpha(), id).toBe(false);
        // The same pixels every time (the hash is what art:compile records).
        const again = deriveMotionLayer(painting(scene), l);
        expect(Buffer.from(again.data).equals(Buffer.from(built.data)), id).toBe(true);
        expect(built.hash(), id).toBe(art.hashes[id]);
        let shown = 0;
        for (let y = 0; y < h; y++) for (let x = l.kind === 'cut' ? w : 0; x < built.width; x++) if (built.alpha(x, y) > 0) shown++;
        expect(shown, id).toBeGreaterThan(l.kind === 'cut' ? 30 : 10);
        if (l.kind === 'tint') {
          expect(PALETTE.has(l.colour.toUpperCase()), id).toBe(true);
          for (const c of built.colours()) expect(c.toUpperCase().slice(0, 7), id).toBe(l.colour.toUpperCase());
        }
      }
    }
  });

  it('keeps the painting as it was behind a cut, except under the part', () => {
    for (const scene of PAINTED_SCENES)
      for (const l of MOTION_LAYERS[scene]) {
        if (l.kind !== 'cut') continue;
        const built = art.images.get(scenes[motionLayerId(scene, l)]!.file)!;
        const mask = cutMask(painting(scene), l);
        const [x0, y0, w, h] = l.rect;
        let filled = 0;
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const own = painting(scene).get(x0 + x, y0 + y);
            if (!mask[y * w + x]) expect(built.get(x, y), `${scene} ${l.name} ${x},${y}`).toEqual(own);
            else {
              expect(built.get(w + x, y), `${scene} ${l.name} part ${x},${y}`).toEqual(own);
              filled++;
            }
          }
        expect(filled).toBeGreaterThan(0);
      }
  });

  it('cuts the dragon and the airship whole, against their own sky: nothing of either on its rectangle edge', () => {
    for (const [scene, name, min, max] of [
      ['scene.intro.h1-homeworld', 'dragon', 100, 220],
      ['scene.intro.h2-workshops', 'airship', 2000, 3600],
    ] as const) {
      const l = layer(scene, name) as CutLayer;
      const mask = cutMask(painting(scene), l);
      const [x0, y0, w, h] = l.rect;
      const count = mask.reduce((s, m) => s + m, 0);
      expect(count, name).toBeGreaterThan(min);
      expect(count, name).toBeLessThan(max);
      for (let x = 0; x < w; x++) expect(mask[x]! + mask[(h - 1) * w + x]!, `${name} edge x ${x}`).toBe(0);
      for (let y = 0; y < h; y++) expect(mask[y * w]! + mask[y * w + w - 1]!, `${name} edge y ${y}`).toBe(0);
      if (name === 'dragon') {
        // A dark silhouette on the cream moon (a few moon pixels closed in by the wings go with it), the moon round it bright.
        let dark = 0;
        for (let i = 0; i < mask.length; i++) if (mask[i] && luma(painting(scene).get(x0 + (i % w), y0 + Math.floor(i / w))) < 120) dark++;
        expect(dark / count).toBeGreaterThan(0.85);
        expect(luma(painting(scene).get(x0, y0))).toBeGreaterThan(150);
      }
    }
  });

  it('puts the tower window on the painted humstone violet in both h1 and h2, the same rectangle', () => {
    const a = layer('scene.intro.h1-homeworld', 'window');
    const b = layer('scene.intro.h2-workshops', 'window');
    expect(a.rect).toEqual(b.rect);
    const { x, y } = MOTION_ANCHORS.window;
    for (const scene of ['scene.intro.h1-homeworld', 'scene.intro.h2-workshops'] as const) {
      const [rx, ry, rw, rh] = a.rect;
      let violet = 0;
      for (let yy = ry; yy < ry + rh; yy++) for (let xx = rx; xx < rx + rw; xx++) if (picked(scene, 'violet', xx, yy)) violet++;
      // The lit arch: a ring of violet round the cream glass, about a third of the rectangle.
      expect(violet, scene).toBeGreaterThan(50);
      expect(x > rx && x < rx + rw && y > ry && y < ry + rh, scene).toBe(true);
    }
  });

  it('starts the smoke at the chimney tops: each anchor sits on a chimney that stands out from the sky beside it', () => {
    const scene = 'scene.intro.h2-workshops';
    for (const [x, y] of MOTION_ANCHORS.chimneys) {
      const pipe = painting(scene).get(x, y + 2);
      for (const side of [-5, 5]) {
        const sky = painting(scene).get(x + side, y + 2);
        const warmer = pipe[0]! - pipe[2]! > 15 && sky[0]! - sky[2]! < 0;
        expect(warmer || Math.abs(luma(pipe) - luma(sky)) > 40, `${x},${y} side ${side}`).toBe(true);
      }
    }
  });

  it("finds a humstone segment of the gate ring at each of the eight places the pulse runs through", () => {
    const scene = 'scene.intro.h3-contact';
    const { x: gx, y: gy, r } = MOTION_ANCHORS.gate;
    for (let k = 0; k < 8; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 4;
      const cx = Math.round(gx + Math.cos(a) * r);
      const cy = Math.round(gy + Math.sin(a) * r);
      let found = 0;
      for (let y = cy - 7; y < cy + 7; y++) for (let x = cx - 7; x < cx + 7; x++) if (picked(scene, 'violet', x, y)) found++;
      expect(found, `segment ${k} at ${cx},${cy}`).toBeGreaterThan(0);
    }
    // The ring's middle is open sky.
    expect(luma(painting(scene).get(Math.round(gx), Math.round(gy)))).toBeLessThan(40);
  });

  it("keeps each screen's trace inside the glass: the rectangle is mostly the screen's own dark ground", () => {
    for (const name of ['screen-left', 'screen-right', 'readout']) {
      const l = layer('scene.intro.h4-neighbours', name) as CutLayer;
      const mask = cutMask(painting('scene.intro.h4-neighbours'), l);
      const share = mask.reduce((s, m) => s + m, 0) / mask.length;
      expect(share, name).toBeGreaterThan(0.08);
      expect(share, name).toBeLessThan(0.4);
    }
  });

  it('lights the h4 lanterns, the stone, the crystal and the book on their own pixels, not on the window behind', () => {
    const scene = 'scene.intro.h4-neighbours';
    for (const name of ['lantern-low', 'lantern-mid', 'lantern-high', 'stone', 'crystal', 'book']) {
      const built = art.images.get(scenes[motionLayerId(scene, layer(scene, name))]!.file)!;
      let n = 0;
      for (let y = 0; y < built.height; y++) for (let x = 0; x < built.width; x++) if (built.alpha(x, y) > 0) n++;
      // Each is a lamp-sized or crystal-sized patch, not a whole window or wall.
      expect(n, name).toBeGreaterThan(20);
      expect(n, name).toBeLessThan(700);
    }
    const [mx, my, mw, mh] = MOTION_ANCHORS.motes;
    expect(mx >= 0 && my >= 0 && mx + mw <= 480 && my + mh <= 270).toBe(true);
  });
});

// ---------------------------------------------------------------- drawn over the painting (recording canvas)

interface Op {
  readonly kind: string;
  readonly args: readonly number[];
  readonly style: string;
}

class RecordingContext {
  readonly ops: Op[];
  readonly canvas: RecordingCanvas;
  fillStyle: unknown = '#000000';
  globalCompositeOperation = 'source-over';
  imageSmoothingEnabled = false;
  constructor(canvas: RecordingCanvas, ops: Op[]) {
    this.canvas = canvas;
    this.ops = ops;
  }
  fillRect(x: number, y: number, w: number, h: number): void {
    const s = this.fillStyle;
    this.ops.push({ kind: `fill:${this.globalCompositeOperation}`, args: [x, y, w, h], style: typeof s === 'string' ? s : 'pattern' });
  }
  clearRect(): void {}
  drawImage(img: { id?: string }, ...args: number[]): void {
    this.ops.push({ kind: 'image', args, style: img.id ?? 'canvas' });
  }
  createPattern(): unknown {
    return {};
  }
}

class RecordingCanvas {
  width = 0;
  height = 0;
  readonly ctx: RecordingContext;
  constructor(ops: Op[]) {
    this.ctx = new RecordingContext(this, ops);
  }
  getContext(): RecordingContext {
    return this.ctx;
  }
}

const g = globalThis as { document?: unknown };
const hadDocument = 'document' in g;
beforeAll(() => {
  g.document = { createElement: () => new RecordingCanvas([]) };
});
afterAll(() => {
  if (!hadDocument) delete g.document;
});

/** Stand-ins for the loaded images: the painting and every layer, with their compiled sizes. */
function sceneImages(withLayers: boolean): Map<string, unknown> {
  const m = new Map<string, unknown>();
  for (const [id, s] of Object.entries(scenes)) {
    if (!id.startsWith('scene.intro.h')) continue;
    if (!withLayers && /\.(cut|tint)\./.test(id)) continue;
    m.set(id, { id, width: s.width, height: s.height });
  }
  return m;
}

function draw(id: string, w: number, h: number, t: number, reduced: boolean, withLayers = true): Op[] {
  const ops: Op[] = [];
  const canvas = new RecordingCanvas(ops);
  const assets = { atlas: null, frames: new Map(), registry: { sprites: {} }, layers: new Map(), scenes: sceneImages(withLayers), sceneInfo: new Map(), portraitCount: 0, portraitCharacters: 0, pixellabPortraits: 0 } as unknown as CinematicAssets;
  const p = new Painter(canvas.ctx as unknown as CanvasRenderingContext2D, assets);
  p.w = w;
  p.h = h;
  drawBeat(p, id, { t, progress: 0.5, reduced }, { systems: [], links: [] });
  return ops;
}

describe('the moving parts over the painting', () => {
  it('holds each painting still with its top edge at the top of the view, whatever the beat clock', () => {
    for (const id of PAINTED_SCENES)
      for (const [w, h] of [[563, 260], [427, 240]] as const) {
        const placed = (t: number, progress: number): readonly number[] => {
          const ops: Op[] = [];
          const canvas = new RecordingCanvas(ops);
          const assets = { scenes: sceneImages(false), registry: { sprites: {} } } as unknown as CinematicAssets;
          const p = new Painter(canvas.ctx as unknown as CanvasRenderingContext2D, assets);
          p.w = w;
          p.h = h;
          drawBeat(p, id, { t, progress, reduced: false }, { systems: [], links: [] });
          return ops.find((o) => o.kind === 'image' && o.style === id)!.args;
        };
        const start = placed(0, 0);
        expect(start[1], `${id} ${w}x${h}`).toBe(0);
        expect(placed(7, 1), `${id} ${w}x${h}`).toEqual(start);
      }
  });

  it('draws nothing over the painting with Reduce motion, and moving parts without it', () => {
    for (const id of PAINTED_SCENES) {
      const still = draw(id, 563, 260, 3.3, true).filter((o) => o.kind === 'image' && o.style !== id);
      expect(still, id).toEqual([]);
      const moving = draw(id, 563, 260, 3.3, false);
      const over = moving.filter((o) => (o.kind === 'image' && o.style !== id) || (o.kind.startsWith('fill') && o.style.startsWith('#') && o.style !== '#080D19'));
      expect(over.length, id).toBeGreaterThan(2);
    }
  });

  it('moves in whole pixels and palette colours, and changes over time', () => {
    for (const id of PAINTED_SCENES) {
      const a = draw(id, 427, 240, 3.0, false);
      const b = draw(id, 427, 240, 3.5, false);
      for (const o of [...a, ...b]) {
        for (const v of o.args) expect(Number.isInteger(v), `${id} ${o.kind} ${o.args.join(',')}`).toBe(true);
        if (o.kind.startsWith('fill') && o.style.startsWith('#')) expect(PALETTE.has(o.style.toUpperCase()), `${id} ${o.style}`).toBe(true);
      }
      expect(JSON.stringify(a), id).not.toBe(JSON.stringify(b));
      // The same clock draws the same frame.
      expect(JSON.stringify(draw(id, 427, 240, 3.0, false)), id).toBe(JSON.stringify(a));
    }
  });

  it('still draws the procedural parts, and never throws, when the layers are missing', () => {
    for (const id of PAINTED_SCENES) expect(() => draw(id, 563, 260, 2, false, false), id).not.toThrow();
    expect(isPaintedScene('scene.intro.01-reach')).toBe(false);
    // A scene that is not a montage painting gets nothing.
    const ops: Op[] = [];
    const canvas = new RecordingCanvas(ops);
    const p = new Painter(canvas.ctx as unknown as CanvasRenderingContext2D, { scenes: new Map(), registry: { sprites: {} } } as unknown as CinematicAssets);
    paintedMotion(p, 'scene.intro.02-meridian', { x: 0, y: 0 }, { t: 1, reduced: false });
    expect(ops).toEqual([]);
  });
});
