import type { AssetRegistry, RegistryImage } from './asset-registry.ts';
import { coverFit, type CoverFit } from './cover-fit.ts';
import { filmFit, type FilmFit } from './film-fit.ts';

/**
 * Canvas 2D presentation for the title screen and the story intro (ticket
 * M5-INTRO-01). It draws at true logical resolution onto a canvas that the
 * browser scales by a whole number of device pixels (image-rendering:
 * pixelated), like the game canvas, and it never runs the simulation. It reads
 * the compiled asset registry only: the sprite atlas, background layers and,
 * when the art pipeline has compiled them, bespoke scene images.
 */

export interface AtlasFrame {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Bespoke scene art listed in the registry under `scenes` (compiled from art/pixellab/clean by the art pipeline). */
export type RegistrySceneArt = Pick<RegistryImage, 'file' | 'width' | 'height'> & Partial<Pick<RegistryImage, 'source' | 'approval'>>;

export interface CinematicAssets {
  readonly atlas: HTMLImageElement | null;
  readonly frames: ReadonlyMap<string, AtlasFrame>;
  /** Sprites on a later atlas page (M7-STATION-05): the page image each draws from. Others draw from `atlas`. */
  readonly pageImages?: ReadonlyMap<string, HTMLImageElement>;
  /** Exhaust anchors (ship-local, facing north) for hulls, from the registry. */
  readonly registry: AssetRegistry;
  /** Background layer images by layer id (e.g. "bg.anchor.ring-giant"). */
  readonly layers: ReadonlyMap<string, HTMLImageElement>;
  /** Bespoke scene images by scene id (and "<id>.fg" foregrounds). */
  readonly scenes: ReadonlyMap<string, HTMLImageElement>;
  /** Scene ids from the registry, with their provenance, for the credits. */
  readonly sceneInfo: ReadonlyMap<string, RegistrySceneArt>;
  readonly portraitCount: number;
  /** Characters those portraits belong to (each has one or more expressions). */
  readonly portraitCharacters: number;
  /** Portraits the registry marks as PixelLab-assisted, for the credits. */
  readonly pixellabPortraits: number;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Load what the front end draws. Missing files are skipped: every scene has a procedural fallback. */
export async function loadCinematicAssets(registry: AssetRegistry, base = 'assets/'): Promise<CinematicAssets> {
  // Older registries (before the art pipeline compiled bespoke images) have no scenes or portraits.
  const reg = registry as Partial<Pick<AssetRegistry, 'scenes' | 'portraits'>>;
  const frames = new Map<string, AtlasFrame>();
  const atlasJob = (async () => {
    try {
      const res = await fetch(base + registry.atlas.data);
      if (res.ok) {
        const data = (await res.json()) as { frames: Record<string, { frame: AtlasFrame }> };
        for (const [id, f] of Object.entries(data.frames)) frames.set(id, f.frame);
      }
    } catch {
      // drawn without sprites
    }
    return loadImage(base + registry.atlas.image);
  })();
  // The atlas's later pages (M7-STATION-05): each sprite on one draws from that page's image.
  const pageImages = new Map<string, HTMLImageElement>();
  const pageJobs = (registry.atlas.pages ?? []).map(async (p) => {
    try {
      const res = await fetch(base + p.data);
      if (!res.ok) return;
      const data = (await res.json()) as { frames: Record<string, { frame: AtlasFrame }> };
      const img = await loadImage(base + p.image);
      if (!img) return;
      for (const [id, f] of Object.entries(data.frames)) {
        frames.set(id, f.frame);
        pageImages.set(id, img);
      }
    } catch {
      // that page's sprites are skipped
    }
  });
  const layers = new Map<string, HTMLImageElement>();
  const layerJobs = Object.values(registry.backgrounds)
    .flatMap((bg) => bg.layers)
    .filter((l, i, all) => all.findIndex((x) => x.id === l.id) === i)
    .map(async (l) => {
      const img = await loadImage(base + l.file);
      if (img) layers.set(l.id, img);
    });
  const scenes = new Map<string, HTMLImageElement>();
  const sceneInfo = new Map<string, RegistrySceneArt>(Object.entries(reg.scenes ?? {}).filter(([, s]) => typeof s?.file === 'string'));
  const sceneJobs = [...sceneInfo].map(async ([id, s]) => {
    const img = await loadImage(base + s.file);
    if (img) scenes.set(id, img);
  });
  const [atlas] = await Promise.all([atlasJob, ...layerJobs, ...sceneJobs, ...pageJobs]);
  const portraits = Object.values(reg.portraits ?? {});
  const characters = new Set(Object.keys(reg.portraits ?? {}).map((id) => id.split('.').slice(0, 3).join('.'))).size;
  return { atlas: atlas ?? null, frames, pageImages, registry, layers, scenes, sceneInfo, portraitCount: portraits.length, portraitCharacters: characters, pixellabPortraits: portraits.filter((p) => p.source === 'pixellab').length };
}

/** 4x4 ordered (Bayer) dither thresholds: pixel-friendly fades without blending. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/**
 * Drawing helpers at logical resolution. Every position is rounded to a whole
 * pixel; sprites turn only in quarter turns (lossless for pixel art).
 */
export class Painter {
  readonly ctx: CanvasRenderingContext2D;
  readonly assets: CinematicAssets;
  w = 480;
  h = 270;
  private readonly patterns = new Map<string, CanvasPattern | null>();
  private readonly dark = new Map<string, HTMLCanvasElement>();

  constructor(ctx: CanvasRenderingContext2D, assets: CinematicAssets) {
    this.ctx = ctx;
    this.assets = assets;
  }

  fill(colour: string): void {
    this.ctx.fillStyle = colour;
    this.ctx.fillRect(0, 0, this.w, this.h);
  }

  rect(x: number, y: number, w: number, h: number, colour: string): void {
    this.ctx.fillStyle = colour;
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  px(x: number, y: number, colour: string): void {
    this.ctx.fillStyle = colour;
    this.ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }

  /** A background layer tiled over the whole view, scrolled by (ox, oy). */
  tile(id: string, ox: number, oy: number): boolean {
    const img = this.assets.layers.get(id);
    if (!img) return false;
    const sx = ((Math.round(ox) % img.width) + img.width) % img.width;
    const sy = ((Math.round(oy) % img.height) + img.height) % img.height;
    for (let y = -sy; y < this.h; y += img.height) for (let x = -sx; x < this.w; x += img.width) this.ctx.drawImage(img, x, y);
    return true;
  }

  /** A background landmark image centred at (cx, cy). */
  layer(id: string, cx: number, cy: number): boolean {
    const img = this.assets.layers.get(id);
    if (!img) return false;
    this.ctx.drawImage(img, Math.round(cx - img.width / 2), Math.round(cy - img.height / 2));
    return true;
  }

  frame(id: string): AtlasFrame | undefined {
    return this.assets.frames.get(id);
  }

  /** A sprite from the atlas centred at (cx, cy), turned clockwise by `quarter` quarter turns (sprites face north). */
  sprite(id: string, cx: number, cy: number, quarter = 0, shade = 0): AtlasFrame | null {
    const f = this.assets.frames.get(id);
    const atlas = this.imageOf(id);
    if (!f || !atlas) return null;
    const source: CanvasImageSource = shade > 0 ? this.shaded(id, f, shade) : atlas;
    const [sx, sy] = shade > 0 ? [0, 0] : [f.x, f.y];
    const q = ((quarter % 4) + 4) % 4;
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(cy));
    if (q !== 0) ctx.rotate((q * Math.PI) / 2);
    ctx.drawImage(source, sx, sy, f.w, f.h, -Math.floor(f.w / 2), -Math.floor(f.h / 2), f.w, f.h);
    ctx.restore();
    return f;
  }

  /** A sprite placed by its registry pivot (where anchors are measured from), turned by quarter turns. */
  spriteAt(id: string, px: number, py: number, quarter = 0, shade = 0): void {
    const f = this.assets.frames.get(id);
    const meta = this.assets.registry.sprites[id];
    const atlas = this.imageOf(id);
    if (!f || !atlas) return;
    const [pvx, pvy] = meta ? meta.pivot : [Math.floor(f.w / 2), Math.floor(f.h / 2)];
    const source: CanvasImageSource = shade > 0 ? this.shaded(id, f, shade) : atlas;
    const [sx, sy] = shade > 0 ? [0, 0] : [f.x, f.y];
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(Math.round(px), Math.round(py));
    const q = ((quarter % 4) + 4) % 4;
    if (q !== 0) ctx.rotate((q * Math.PI) / 2);
    ctx.drawImage(source, sx, sy, f.w, f.h, -pvx, -pvy, f.w, f.h);
    ctx.restore();
  }

  /** The atlas page image a sprite draws from. */
  private imageOf(id: string): HTMLImageElement | null {
    return this.assets.pageImages?.get(id) ?? this.assets.atlas;
  }

  /** A darker copy of a sprite (lights out, far away): flat navy laid over its own pixels only. */
  private shaded(id: string, f: AtlasFrame, shade: number): HTMLCanvasElement {
    const step = Math.max(1, Math.min(8, Math.round(shade * 8)));
    const key = `${id}@${step}`;
    let c = this.dark.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = f.w;
      c.height = f.h;
      const g = c.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      g.drawImage(this.imageOf(id)!, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
      g.globalCompositeOperation = 'source-atop';
      g.globalAlpha = step / 10;
      g.fillStyle = '#080D19';
      g.fillRect(0, 0, f.w, f.h);
      this.dark.set(key, c);
    }
    return c;
  }

  private pattern(level: number, colour: string): CanvasPattern | null {
    const key = `${level}|${colour}`;
    if (this.patterns.has(key)) return this.patterns.get(key)!;
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 4;
    const g = c.getContext('2d')!;
    g.fillStyle = colour;
    for (let i = 0; i < 16; i++) if (BAYER[i]! < level) g.fillRect(i % 4, Math.floor(i / 4), 1, 1);
    const p = this.ctx.createPattern(c, 'repeat');
    this.patterns.set(key, p);
    return p;
  }

  /** Cover a rectangle with `amount` (0..1) of `colour` in a 4x4 ordered dither: 17 steps, no blending. */
  dither(amount: number, colour: string, x = 0, y = 0, w = this.w, h = this.h): void {
    const level = Math.max(0, Math.min(16, Math.round(amount * 16)));
    if (level === 0) return;
    if (level === 16) {
      this.rect(x, y, w, h, colour);
      return;
    }
    const p = this.pattern(level, colour);
    if (!p) return;
    this.ctx.fillStyle = p;
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  /** A round glow: `amount` of `colour` dithered inside a disc of radius r (Bayer cells aligned to the canvas). */
  ditherDisc(cx: number, cy: number, r: number, amount: number, colour: string): void {
    const level = Math.max(0, Math.min(16, Math.round(amount * 16)));
    if (level === 0) return;
    const x0 = Math.round(cx);
    const y0 = Math.round(cy);
    this.ctx.fillStyle = colour;
    for (let dy = -r; dy <= r; dy++) {
      const half = Math.floor(Math.sqrt(r * r - dy * dy));
      const y = y0 + dy;
      for (let x = x0 - half; x <= x0 + half; x++) if (BAYER[(((y % 4) + 4) % 4) * 4 + (((x % 4) + 4) % 4)]! < level) this.ctx.fillRect(x, y, 1, 1);
    }
  }

  /**
   * A cached drawing (rings, glows): drawn once per key into an offscreen canvas
   * with its own Painter, then blitted at whole-pixel positions.
   */
  cached(key: string, w: number, h: number, draw: (p: Painter) => void): HTMLCanvasElement {
    let c = this.dark.get(`cache:${key}`);
    if (!c) {
      c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      const sub = new Painter(g, this.assets);
      sub.w = w;
      sub.h = h;
      draw(sub);
      this.dark.set(`cache:${key}`, c);
    }
    return c;
  }

  blit(c: HTMLCanvasElement, x: number, y: number): void {
    this.ctx.drawImage(c, Math.round(x), Math.round(y));
  }

  /** A filled ring between two radii, each pixel coloured by its angle (light from the upper left). */
  annulus(cx: number, cy: number, rIn: number, rOut: number, colour: (angle: number, radius: number) => string | null): void {
    for (let dy = -rOut; dy <= rOut; dy++)
      for (let dx = -rOut; dx <= rOut; dx++) {
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < rIn || d > rOut + 0.5) continue;
        const c = colour(Math.atan2(dy, dx), d);
        if (!c) continue;
        this.ctx.fillStyle = c;
        this.ctx.fillRect(cx + dx, cy + dy, 1, 1);
      }
  }

  /** A filled disc, pixel by pixel rows. */
  disc(cx: number, cy: number, r: number, colour: string): void {
    const x0 = Math.round(cx);
    const y0 = Math.round(cy);
    this.ctx.fillStyle = colour;
    for (let dy = -r; dy <= r; dy++) {
      const half = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.8));
      this.ctx.fillRect(x0 - half, y0 + dy, half * 2 + 1, 1);
    }
  }

  /** A one-pixel ring (midpoint circle). `keep` can drop pixels by angle (broken rings, sweeps). */
  ring(cx: number, cy: number, r: number, colour: string, keep?: (angle: number) => boolean): void {
    const x0 = Math.round(cx);
    const y0 = Math.round(cy);
    this.ctx.fillStyle = colour;
    let x = r;
    let y = 0;
    let err = 1 - r;
    const plot = (px: number, py: number): void => {
      if (keep && !keep(Math.atan2(py, px))) return;
      this.ctx.fillRect(x0 + px, y0 + py, 1, 1);
    };
    while (x >= y) {
      for (const [a, b] of [[x, y], [y, x], [-y, x], [-x, y], [-x, -y], [-y, -x], [y, -x], [x, -y]] as const) plot(a, b);
      y++;
      if (err < 0) err += 2 * y + 1;
      else {
        x--;
        err += 2 * (y - x) + 1;
      }
    }
  }

  /** A dotted line: a pixel every `spacing`, from `from` to `to` (0..1 of its length). */
  dotted(x1: number, y1: number, x2: number, y2: number, colour: string, spacing = 3, from = 0, to = 1): void {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const n = Math.floor(len / spacing);
    this.ctx.fillStyle = colour;
    for (let i = Math.ceil(n * from); i <= n * to; i++) {
      const t = n === 0 ? 0 : i / n;
      this.ctx.fillRect(Math.round(x1 + (x2 - x1) * t), Math.round(y1 + (y2 - y1) * t), 1, 1);
    }
  }

  /**
   * Draw something over what is already on the view through a 4x4 ordered dither mask: `amount` (0..1) of its pixels
   * show, in the same 17 steps as `dither` (the intro's era morph, M7-INTRO-MONTAGE: the next era dissolves in over
   * the last, paintings or live-drawn scenes alike). The drawing goes to one offscreen view-sized canvas with its own
   * Painter (kept, so its cached drawings survive between frames), is masked there, then laid on. Returns what `draw`
   * returns.
   */
  dissolve<T>(amount: number, draw: (p: Painter) => T): T {
    const level = Math.max(0, Math.min(16, Math.round(amount * 16)));
    const sub = this.layerPainter();
    sub.ctx.clearRect(0, 0, sub.w, sub.h);
    const out = draw(sub);
    if (level === 0) return out;
    if (level < 16) {
      const mask = sub.pattern(level, '#000000');
      sub.ctx.globalCompositeOperation = 'destination-in';
      if (mask) sub.ctx.fillStyle = mask;
      sub.ctx.fillRect(0, 0, sub.w, sub.h);
      sub.ctx.globalCompositeOperation = 'source-over';
    }
    this.ctx.drawImage(sub.ctx.canvas, 0, 0);
    return out;
  }

  private sub: Painter | null = null;

  /** The offscreen Painter `dissolve` draws into, the size of this view. */
  private layerPainter(): Painter {
    if (!this.sub) {
      const c = document.createElement('canvas');
      const g = c.getContext('2d')!;
      this.sub = new Painter(g, this.assets);
    }
    const c = this.sub.ctx.canvas;
    if (c.width !== this.w || c.height !== this.h) {
      c.width = this.w;
      c.height = this.h;
    }
    this.sub.ctx.imageSmoothingEnabled = false;
    this.sub.w = this.w;
    this.sub.h = this.h;
    return this.sub;
  }

  /** A bespoke scene image centred in the view; true when drawn. */
  scene(id: string, dx = 0, dy = 0): boolean {
    const img = this.assets.scenes.get(id);
    if (!img) return false;
    this.ctx.drawImage(img, Math.round((this.w - img.width) / 2 + dx), Math.round((this.h - img.height) / 2 + dy));
    return true;
  }
}

/**
 * A full-screen pixel canvas that keeps an integer scale through resizes and rotations. It covers the screen
 * (`coverFit`, centred), or, while `film` is asked for and the screen allows it, shows the story intro's film frame
 * (`filmFit`, M7-INTRO-LAYOUT): the canvas pinned to the screen's top-left at the scale that shows a whole painting
 * above the text band.
 */
export class PixelCanvas {
  readonly canvas: HTMLCanvasElement;
  readonly painter: Painter;
  fit: CoverFit;
  /** The film fit in use, or null (cover fit: not asked for, or the screen is too short for it). */
  film: FilmFit | null = null;
  private filmWanted = false;
  /** The band the intro's text plate needs below the picture (CSS px; 0 = the default band). */
  private filmBand = 0;

  constructor(canvas: HTMLCanvasElement, assets: CinematicAssets) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: true })!;
    this.painter = new Painter(ctx, assets);
    this.fit = coverFit(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
    this.resize();
  }

  /** Set the band below the picture to the plate's measured height (0: the default band); refits only when it changes. */
  setFilmBand(px: number): void {
    const want = Math.max(0, Math.ceil(px));
    if (want === this.filmBand) return;
    this.filmBand = want;
    if (this.filmWanted) this.resize();
  }

  /** Ask for the film frame (true) or the cover fit (false); refits only when that changes. */
  setFilm(on: boolean): void {
    if (on === this.filmWanted) return;
    this.filmWanted = on;
    this.resize();
  }

  resize(): void {
    const dpr = window.devicePixelRatio || 1;
    this.film = this.filmWanted ? filmFit(window.innerWidth, window.innerHeight, dpr, this.filmBand || undefined) : null;
    this.fit = this.film ?? coverFit(window.innerWidth, window.innerHeight, dpr);
    if (this.canvas.width !== this.fit.width) this.canvas.width = this.fit.width;
    if (this.canvas.height !== this.fit.height) this.canvas.height = this.fit.height;
    this.canvas.style.width = `${this.fit.cssWidth}px`;
    this.canvas.style.height = `${this.fit.cssHeight}px`;
    // The film frame is pinned top-left (whole device pixels; the overflow of under one art pixel goes off the right
    // and bottom); the cover fit is centred by the stylesheet.
    this.canvas.classList.toggle('film', this.film !== null);
    this.painter.ctx.imageSmoothingEnabled = false;
    this.painter.w = this.fit.width;
    this.painter.h = this.fit.height;
  }

  /** Where a logical point is on screen, in CSS pixels relative to the canvas's box. */
  toCss(x: number, y: number): { x: number; y: number } {
    const k = this.fit.cssWidth / this.fit.width;
    return { x: x * k, y: y * k };
  }

  /** The canvas box's top-left on screen, CSS px from the viewport's top-left. */
  origin(): { left: number; top: number } {
    if (this.film) return { left: 0, top: 0 };
    return { left: (window.innerWidth - this.fit.cssWidth) / 2, top: (window.innerHeight - this.fit.cssHeight) / 2 };
  }
}
