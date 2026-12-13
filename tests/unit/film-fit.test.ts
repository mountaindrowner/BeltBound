import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AssetRegistry } from '../../src/render/asset-registry.ts';
import { Painter, type CinematicAssets } from '../../src/render/cinematic.ts';
import { FILM_ART, FILM_BAND_FLOOR, FILM_BAND_MIN, filmFit } from '../../src/render/film-fit.ts';
import { drawBeat, GATE_ART, TRANSIT_ART, type FilmFrame } from '../../src/render/intro-scenes.ts';
import { CALLOUT_MS, GATE_FAILS_MS, INTRO_BEATS } from '../../src/render/intro-script.ts';
import { buildArt } from '../../tools/art/lib/build.ts';

/**
 * The story intro's film frame (M7-INTRO-LAYOUT; owner, 2026-12-12: "Text box totally covers the story frames"): the
 * whole painting at a whole-number scale near the top, the text band below it, and the painting's overlays placed with
 * it wherever the fit puts it.
 */

describe('filmFit', () => {
  it('picks the largest whole scale that leaves the band: the example screens', () => {
    const pc = filmFit(1280, 720, 1)!;
    expect(pc.scale).toBe(2);
    expect(pc.cssScale).toBe(2);
    expect(pc.pictureCss).toMatchObject({ width: 960, height: 540 });
    // 180 px under the picture, less the small top margin.
    expect(pc.pictureCss.top).toBe(16);
    expect(pc.band.height).toBe(164);

    const phone = filmFit(844, 390, 1)!;
    expect(phone.cssScale).toBe(1);
    expect(phone.pictureCss).toMatchObject({ width: 480, height: 270 });
    expect(phone.band.height).toBeGreaterThanOrEqual(FILM_BAND_MIN);
    expect(phone.band.height).toBeLessThanOrEqual(120);

    const small = filmFit(740, 360, 1)!;
    expect(small.cssScale).toBe(1);
    expect(small.pictureCss.top).toBe(0);
    expect(small.band).toEqual({ top: 270, height: 90 });

    const big = filmFit(1920, 1080, 1)!;
    expect(big.cssScale).toBe(3);
    expect(big.pictureCss).toMatchObject({ width: 1440, height: 810 });
    expect(big.pictureCss.top).toBe(15);
    expect(big.band.height).toBe(1080 - 15 - 810);
  });

  it('keeps one CSS pixel per art pixel on a phone at any whole device pixel ratio', () => {
    for (const dpr of [1, 2, 3]) {
      const fit = filmFit(844, 390, dpr)!;
      expect(fit.scale, `dpr ${dpr}`).toBe(dpr);
      expect(fit.cssScale, `dpr ${dpr}`).toBe(1);
      expect(fit.band.top + fit.band.height, `dpr ${dpr}`).toBe(390);
    }
  });

  it('frames short screens with the floor band', () => {
    const tight = filmFit(640, 340, 1)!;
    expect(tight.cssScale).toBeLessThanOrEqual(1);
    expect(tight.band.height).toBeGreaterThanOrEqual(FILM_BAND_FLOOR);
  });

  // Owner, 2026-12-13, on a real phone: "It's still covering the whole image." Browser bars leave a landscape phone
  // under 330 CSS px tall, and portrait is narrower than the picture: the picture shrinks, the plate never covers it.
  it('never falls back to covering the picture on real phone views (browser bars, portrait, small screens)', () => {
    for (const [w, h, dpr] of [[844, 300, 3], [844, 280, 3], [800, 300, 2.625], [640, 320, 2], [640, 329, 1], [740, 260, 2], [390, 844, 3], [412, 915, 2.625], [360, 640, 2], [479, 400, 1], [568, 250, 2]] as const) {
      const at = `${w}x${h}@${dpr}`;
      const f = filmFit(w, h, dpr);
      expect(f, at).not.toBeNull();
      expect(f!.pictureCss.left, at).toBeGreaterThanOrEqual(0);
      expect(f!.pictureCss.left + f!.pictureCss.width, at).toBeLessThanOrEqual(w + 1e-6);
      expect(f!.band.top, at).toBeGreaterThanOrEqual(f!.pictureCss.top + f!.pictureCss.height - 1e-6);
      expect(f!.band.height, at).toBeGreaterThanOrEqual(FILM_BAND_FLOOR);
      // Never smaller than it must be: the picture fills the width or the height above the band to at least 3/4.
      const ideal = Math.min(w / FILM_ART.w, (h - 90) / FILM_ART.h);
      expect(f!.cssScale, at).toBeGreaterThanOrEqual(ideal * 0.75 - 1e-6);
    }
    // A phone in portrait gets its picture across the width, lifted towards the middle.
    const portrait = filmFit(390, 844, 3)!;
    expect(portrait.pictureCss.width).toBeGreaterThan(300);
    expect(portrait.pictureCss.top).toBeGreaterThan(100);
  });

  it('always shows the whole picture on screen, centred, in whole logical pixels, with the canvas covering the screen', () => {
    for (const [w, h, dpr] of [[844, 390, 3], [740, 360, 2], [1280, 720, 1], [1920, 1080, 1], [1366, 768, 1], [1600, 900, 1], [2560, 1440, 1], [915, 412, 2.625], [667, 375, 2], [1024, 768, 1]] as const) {
      const fit = filmFit(w, h, dpr);
      const at = `${w}x${h}@${dpr}`;
      expect(fit, at).not.toBeNull();
      const f = fit!;
      expect(Number.isInteger(f.scale) && f.scale >= 1, at).toBe(true);
      expect(Number.isInteger(f.picture.x) && Number.isInteger(f.picture.y), at).toBe(true);
      expect(f.picture).toMatchObject({ w: FILM_ART.w, h: FILM_ART.h });
      // On screen, whole.
      expect(f.pictureCss.left, at).toBeGreaterThanOrEqual(0);
      expect(f.pictureCss.left + f.pictureCss.width, at).toBeLessThanOrEqual(w + 1e-9);
      expect(f.pictureCss.top + f.pictureCss.height, at).toBeLessThanOrEqual(h - FILM_BAND_FLOOR + 1e-9);
      // Centred to within one art pixel.
      expect(Math.abs(f.pictureCss.left - (w - f.pictureCss.width) / 2), at).toBeLessThanOrEqual(f.cssScale);
      // The canvas covers the screen and over-runs it by less than one art pixel.
      expect(f.cssWidth, at).toBeGreaterThanOrEqual(w - 1e-9);
      expect(f.cssHeight, at).toBeGreaterThanOrEqual(h - 1e-9);
      expect(f.cssWidth - w, at).toBeLessThan(f.cssScale + 1e-9);
      expect(f.band.top, at).toBeCloseTo(f.pictureCss.top + f.pictureCss.height, 9);
      expect(f.band.top + f.band.height, at).toBeCloseTo(h, 9);
      // No larger whole scale would also leave the band.
      const next = f.scale + 1;
      expect(FILM_ART.w * next > Math.floor(w * dpr) || FILM_ART.h * next + FILM_BAND_MIN * dpr > Math.floor(h * dpr), at).toBe(true);
    }
  });
});

// ---------------------------------------------------------------- the overlays follow the painting (recording canvas)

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
    this.ops.push({ kind: 'fill', args: [x, y, w, h], style: typeof s === 'string' ? s : 'pattern' });
  }
  clearRect(): void {}
  drawImage(img: { id?: string; width?: number; height?: number }, ...args: number[]): void {
    this.ops.push({ kind: 'image', args: args.length === 2 ? [...args, img.width ?? 0, img.height ?? 0] : args.slice(-4), style: img.id ?? 'canvas' });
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

const PAINTED = INTRO_BEATS.slice(0, -1).map((b) => b.id);
/** The compiled scene images (the paintings and their moving-part layers) with their real sizes. */
const COMPILED = (buildArt().json.get('registry.json') as AssetRegistry).scenes;
const NAVY0 = '#080D19';

function draw(id: string, w: number, h: number, t: number, film?: FilmFrame): { ops: Op[]; callouts: ReturnType<typeof drawBeat> } {
  const ops: Op[] = [];
  const canvas = new RecordingCanvas(ops);
  const scenes = new Map(Object.entries(COMPILED).map(([s, art]) => [s, { id: s, width: art.width, height: art.height }]));
  const assets = { atlas: null, frames: new Map(), registry: { sprites: {} }, layers: new Map(), scenes, sceneInfo: new Map(), portraitCount: 0, portraitCharacters: 0, pixellabPortraits: 0 } as unknown as CinematicAssets;
  const p = new Painter(canvas.ctx as unknown as CanvasRenderingContext2D, assets);
  p.w = w;
  p.h = h;
  const callouts = drawBeat(p, id, { t, progress: 0.5, reduced: false }, { systems: [], links: [] }, film);
  return { ops, callouts };
}

describe('the painting and its overlays in the film frame', () => {
  const fit = filmFit(844, 390, 2)!;
  const film = fit.picture;
  const inside = (o: Op): boolean => {
    const [x, y, w, h] = o.args as [number, number, number, number];
    return x >= film.x && y >= film.y && x + w <= film.x + FILM_ART.w && y + h <= film.y + FILM_ART.h;
  };

  it('draws every painted beat whole at the fit, on the same pixel whatever the clock (the dissolves line up)', () => {
    for (const id of PAINTED) {
      for (const t of [0, 2.5, 9]) {
        const img = draw(id, fit.width, fit.height, t, film).ops.find((o) => o.kind === 'image' && o.style === id);
        expect(img?.args, `${id} at ${t}`).toEqual([film.x, film.y, FILM_ART.w, FILM_ART.h]);
      }
    }
    // The transit painting is no longer lifted clear of a plate: the plate is below it.
    const lifted = draw('scene.intro.04-transit', 563, 260, 1).ops.find((o) => o.style === 'scene.intro.04-transit')!;
    expect(lifted.args[1]).toBeLessThan(0);
  });

  it('keeps the moving parts, the gate failure and the transit marks on the painting pixels', () => {
    for (const id of PAINTED) {
      const t = id === 'scene.intro.02-meridian' ? GATE_FAILS_MS / 1000 + 2 : id === 'scene.intro.04-transit' ? CALLOUT_MS[2]! / 1000 + 0.5 : 3.3;
      const { ops } = draw(id, fit.width, fit.height, t, film);
      const after = ops.slice(ops.findIndex((o) => o.kind === 'image' && o.style === id) + 1);
      // Everything drawn after the painting (its dithered edges included) stays on it.
      const off = after.filter((o) => !inside(o));
      expect(off, id).toEqual([]);
      if (id === 'scene.intro.02-meridian') {
        const disc = after.find((o) => o.kind === 'image' && o.style === 'canvas')!;
        expect(disc.args.slice(0, 2), id).toEqual([film.x + GATE_ART.x - GATE_ART.r, film.y + GATE_ART.y - GATE_ART.r]);
      }
      if (id.startsWith('scene.intro.h')) expect(after.filter((o) => o.style !== NAVY0 && o.style !== 'pattern').length, id).toBeGreaterThan(2);
    }
  });

  it('pins the transit call-outs to the Kestrel in the painting at its new place', () => {
    const { callouts } = draw('scene.intro.04-transit', fit.width, fit.height, CALLOUT_MS[2]! / 1000 + 0.5, film);
    const [hx, hy] = TRANSIT_ART.hull;
    expect(callouts.map((c) => [c.id, c.x, c.y])).toEqual([
      ['kestrel', film.x + hx, film.y + hy - 2],
      ['transponder', film.x + 40, film.y + 150],
      ['pip', film.x + 332, film.y + 150],
    ]);
    // The same call-outs, relative to the painting, as in the cover fit.
    const centred = draw('scene.intro.04-transit', 600, 300, CALLOUT_MS[2]! / 1000 + 0.5);
    const img = centred.ops.find((o) => o.style === 'scene.intro.04-transit')!;
    expect(centred.callouts.map((c) => [c.x - img.args[0]!, c.y - img.args[1]!])).toEqual(callouts.map((c) => [c.x - film.x, c.y - film.y]));
  });

  it('leaves the PIP hand-off beat without a painting, filling the view', () => {
    const { ops } = draw('scene.intro.06-pip', fit.width, fit.height, 0.5, film);
    expect(ops.some((o) => o.kind === 'image')).toBe(false);
    expect(ops[0]).toMatchObject({ kind: 'fill', args: [0, 0, fit.width, fit.height] });
  });
});
