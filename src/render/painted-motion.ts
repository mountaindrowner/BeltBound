/**
 * The montage paintings as cinemagraphs (M7-INTRO-MONTAGE-2; owner, 2026-12-12: "parts that were moving almost like
 * in static, like things were frozen but still moving somewhat"). The painting holds still; a few parts of it keep
 * moving, slowly. This module is pure (no DOM): it says which pixels of each painting move and how they are cut out,
 * and derives those layers from the painting's own pixels. `npm run art:compile` (tools/art/lib/build.ts) runs
 * `deriveMotionLayer` on the compiled paintings and writes each layer as `scenes/<scene>.<kind>.<name>.png`, hashed
 * like any other built image; nothing is drawn by hand. The intro draws them in src/render/intro-painted.ts.
 *
 * Two kinds of layer, both in image pixels of the 480x270 painting:
 * - `cut`: a part of the painting lifted out so it can move a pixel or two (the dragon, the airship, a screen's trace).
 *   The layer is twice the rectangle's width: on the left the rectangle with the part filled in from the pixels beside
 *   it (what shows behind the part when it moves), on the right the part alone on transparency. `key: 'border'` takes
 *   everything that is not reachable from the rectangle's edge through the edge's own colours (a shape against sky),
 *   less specks under four pixels; a pick takes the pixels that match it.
 * - `tint`: the pixels a pick matches inside a rectangle (less any excluded rectangles), all in one palette colour:
 *   lit windows going dark, stars dimming, a crystal brightening. The intro shows a tint through a 4x4 ordered dither
 *   mask, so it twinkles, breathes or flows in whole pixels, never blends.
 *
 * Measured on the owner's chosen paintings (the M7-ART-02 alternates, wired 2026-12-12); tests/unit/painted-motion.test.ts
 * checks every rectangle and anchor against the compiled pixels.
 */

export type Rect = readonly [x: number, y: number, w: number, h: number];

/** Pixel colour tests, by name (so the layer list stays data). */
export const PICKS = {
  /** Stars and bright specks in a night or dusk sky. */
  star: (r: number, g: number, b: number) => r + g + b > 250,
  /** Humstone violet: windows, lamps, sigils, gate segments. */
  violet: (r: number, g: number, b: number) => r > 50 && b > 90 && b > g + 55,
  /** The lit part of a humstone crystal or a glowing sigil (not the glass or shading around it). */
  glow: (r: number, g: number, b: number) => r > 150 && b > 200 && b > g + 40,
  /** The cream dusk light on the h1 river. */
  cream: (r: number, g: number, b: number) => r > 200 && g > 165 && b > 130,
  /** Warm lamp light: lit windows, city lights, lanterns. */
  warm: (r: number, g: number, b: number) => r > 185 && g > 115 && b < 150 && r > b + 70,
  /** The white-violet core of the h3 rocket's fire. */
  flame: (r: number, _g: number, b: number) => r > 200 && b > 200,
  /** The lit tops of the h3 rocket's smoke cloud (pink-violet, not the fire's brighter violet). */
  cloudlit: (r: number, g: number, b: number) => r > 120 && g > 60 && g < 160 && b > 110 && b < 180,
  /** A green screen's trace. */
  trace: (r: number, g: number) => g > 150 && g > r + 60,
  /** An amber screen's readout. */
  amber: (r: number, g: number, b: number) => r > 200 && g > 140 && b < 110,
} as const;

export type Pick = keyof typeof PICKS;

export interface CutLayer {
  readonly kind: 'cut';
  readonly name: string;
  readonly rect: Rect;
  readonly key: 'border' | Pick;
}

export interface TintLayer {
  readonly kind: 'tint';
  readonly name: string;
  readonly rect: Rect;
  readonly pick: Pick;
  /** A colour from art/style/palette.json. */
  readonly colour: string;
  readonly exclude?: readonly Rect[];
}

export type MotionLayer = CutLayer | TintLayer;

export const PAINTED_SCENES = ['scene.intro.h1-homeworld', 'scene.intro.h2-workshops', 'scene.intro.h3-contact', 'scene.intro.h4-neighbours'] as const;
export type PaintedScene = (typeof PAINTED_SCENES)[number];

/** The asset id a layer is compiled under. */
export const motionLayerId = (scene: string, layer: MotionLayer): string => `${scene}.${layer.kind}.${layer.name}`;

/** The tower's humstone window, the same in h1 and h2 (the paintings line up to the pixel). */
const TOWER_WINDOW: Rect = [369, 38, 12, 17];

export const MOTION_LAYERS: Readonly<Record<PaintedScene, readonly MotionLayer[]>> = {
  'scene.intro.h1-homeworld': [
    { kind: 'tint', name: 'stars', rect: [0, 0, 480, 32], pick: 'star', colour: '#1B1D33', exclude: [[56, 6, 70, 72], [340, 0, 90, 70]] },
    { kind: 'tint', name: 'window', rect: TOWER_WINDOW, pick: 'violet', colour: '#F1D9FF' },
    { kind: 'tint', name: 'river', rect: [78, 145, 100, 90], pick: 'cream', colour: '#6C73A6' },
    { kind: 'tint', name: 'lights', rect: [140, 138, 190, 75], pick: 'warm', colour: '#81502E' },
    { kind: 'cut', name: 'dragon', rect: [86, 35, 28, 24], key: 'border' },
  ],
  'scene.intro.h2-workshops': [
    { kind: 'tint', name: 'window', rect: TOWER_WINDOW, pick: 'violet', colour: '#F1D9FF' },
    { kind: 'tint', name: 'lamps', rect: [100, 140, 250, 90], pick: 'violet', colour: '#F1D9FF' },
    { kind: 'cut', name: 'airship', rect: [146, 42, 98, 60], key: 'border' },
  ],
  'scene.intro.h3-contact': [
    { kind: 'tint', name: 'stars', rect: [0, 0, 480, 64], pick: 'star', colour: '#1B1D33', exclude: [[54, 4, 72, 72], [154, 8, 82, 82], [236, 12, 108, 34], [330, 0, 110, 140]] },
    { kind: 'tint', name: 'gate', rect: [158, 12, 72, 72], pick: 'violet', colour: '#F1D9FF' },
    { kind: 'tint', name: 'city', rect: [110, 140, 190, 75], pick: 'star', colour: '#483022', exclude: [[110, 148, 58, 14], [110, 186, 40, 30]] },
    { kind: 'tint', name: 'flame', rect: [345, 62, 50, 62], pick: 'flame', colour: '#8770C1' },
    { kind: 'tint', name: 'cloud', rect: [296, 68, 136, 60], pick: 'cloudlit', colour: '#59458A' },
    { kind: 'tint', name: 'ship-lights', rect: [238, 14, 104, 31], pick: 'star', colour: '#3C4354' },
  ],
  'scene.intro.h4-neighbours': [
    { kind: 'tint', name: 'lantern-low', rect: [30, 46, 28, 30], pick: 'warm', colour: '#FFE1A0' },
    { kind: 'tint', name: 'lantern-mid', rect: [68, 26, 16, 32], pick: 'warm', colour: '#FFE1A0' },
    { kind: 'tint', name: 'lantern-high', rect: [93, 14, 16, 28], pick: 'warm', colour: '#FFE1A0' },
    { kind: 'tint', name: 'crystal', rect: [226, 118, 44, 48], pick: 'glow', colour: '#F1D9FF' },
    { kind: 'tint', name: 'stone', rect: [160, 96, 24, 28], pick: 'glow', colour: '#F1D9FF' },
    { kind: 'tint', name: 'book', rect: [50, 145, 130, 55], pick: 'glow', colour: '#F1D9FF' },
    { kind: 'cut', name: 'screen-left', rect: [193, 99, 21, 16], key: 'trace' },
    { kind: 'cut', name: 'screen-right', rect: [286, 164, 23, 20], key: 'trace' },
    { kind: 'cut', name: 'readout', rect: [442, 172, 21, 25], key: 'amber' },
  ],
};

/** Points the procedural parts (sparks, smoke, motes) start from, and the gate's centre, in image pixels. */
export const MOTION_ANCHORS = {
  /** The tower window's centre in h1 and h2: sparks drift up from its right side. */
  window: { x: 375, y: 46 },
  /** h2 chimney tops (the tower's three, then the city's tallest): smoke rises from each. */
  chimneys: [
    [362, 11],
    [387, 7],
    [394, 15],
    [297, 107],
  ] as readonly (readonly [number, number])[],
  /** The h3 gate ring: centre and the radius its eight humstone segments sit on. */
  gate: { x: 193.5, y: 47.5, r: 27 },
  /** The h4 dust motes float in the left window's light. */
  motes: [20, 60, 120, 80] as Rect,
} as const;

// ---------------------------------------------------------------- derivation (pure; used by art:compile and tests)

/** What the derivation reads: a painting's pixels as RGBA. */
export interface PixelSource {
  readonly width: number;
  readonly height: number;
  get(x: number, y: number): readonly number[];
}

export interface DerivedLayer {
  readonly width: number;
  readonly height: number;
  /** RGBA, row-major. */
  readonly data: Uint8Array;
}

const key = (c: readonly number[]): number => ((c[0]! << 16) | (c[1]! << 8) | c[2]!) >>> 0;
const inRect = (x: number, y: number, r: Rect): boolean => x >= r[0] && y >= r[1] && x < r[0] + r[2] && y < r[1] + r[3];

/** The part a cut lifts out: one flag per pixel of the rectangle. */
export function cutMask(src: PixelSource, layer: CutLayer): Uint8Array {
  const [x0, y0, w, h] = layer.rect;
  const mask = new Uint8Array(w * h);
  if (layer.key !== 'border') {
    const pick = PICKS[layer.key];
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const c = src.get(x0 + i, y0 + j);
        if (pick(c[0]!, c[1]!, c[2]!)) mask[j * w + i] = 1;
      }
    return mask;
  }
  // Background: everything reachable from the edge through the edge's colours. The part: the rest, less specks.
  const edge = new Set<number>();
  for (let i = 0; i < w; i++) edge.add(key(src.get(x0 + i, y0))).add(key(src.get(x0 + i, y0 + h - 1)));
  for (let j = 0; j < h; j++) edge.add(key(src.get(x0, y0 + j))).add(key(src.get(x0 + w - 1, y0 + j)));
  const bg = new Uint8Array(w * h);
  const stack: number[] = [];
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) if (i === 0 || j === 0 || i === w - 1 || j === h - 1) stack.push(j * w + i);
  while (stack.length > 0) {
    const n = stack.pop()!;
    if (bg[n]) continue;
    const i = n % w;
    const j = (n - i) / w;
    if (!edge.has(key(src.get(x0 + i, y0 + j)))) continue;
    bg[n] = 1;
    if (i > 0) stack.push(n - 1);
    if (i < w - 1) stack.push(n + 1);
    if (j > 0) stack.push(n - w);
    if (j < h - 1) stack.push(n + w);
  }
  for (let n = 0; n < w * h; n++) mask[n] = bg[n] ? 0 : 1;
  // Drop specks (stars inside the rectangle) under four pixels.
  const seen = new Uint8Array(w * h);
  for (let n = 0; n < w * h; n++) {
    if (!mask[n] || seen[n]) continue;
    const part: number[] = [];
    const st = [n];
    seen[n] = 1;
    while (st.length > 0) {
      const m = st.pop()!;
      part.push(m);
      const i = m % w;
      for (const k of [i > 0 ? m - 1 : -1, i < w - 1 ? m + 1 : -1, m - w, m + w]) {
        if (k < 0 || k >= w * h || seen[k] || !mask[k]) continue;
        seen[k] = 1;
        st.push(k);
      }
    }
    if (part.length < 4) for (const m of part) mask[m] = 0;
  }
  return mask;
}

/** Derive one layer from a painting's pixels (see the header for the two kinds). */
export function deriveMotionLayer(src: PixelSource, layer: MotionLayer): DerivedLayer {
  const [x0, y0, w, h] = layer.rect;
  if (layer.kind === 'tint') {
    const data = new Uint8Array(w * h * 4);
    const pick = PICKS[layer.pick];
    const r = parseInt(layer.colour.slice(1, 3), 16);
    const g = parseInt(layer.colour.slice(3, 5), 16);
    const b = parseInt(layer.colour.slice(5, 7), 16);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const x = x0 + i;
        const y = y0 + j;
        if (layer.exclude?.some((e) => inRect(x, y, e))) continue;
        const c = src.get(x, y);
        if (!pick(c[0]!, c[1]!, c[2]!)) continue;
        data.set([r, g, b, 255], (j * w + i) * 4);
      }
    return { width: w, height: h, data };
  }
  const mask = cutMask(src, layer);
  const W = w * 2;
  const data = new Uint8Array(W * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const own = src.get(x0 + i, y0 + j);
      // The part on the right half, alone.
      if (mask[j * w + i]) data.set([own[0]!, own[1]!, own[2]!, 255], (j * W + w + i) * 4);
      // Behind it on the left: the nearest pixel outside the part on the same row (the left one on a tie), else in
      // the same column, else the pixel itself.
      let fill = own;
      if (mask[j * w + i]) {
        let found: readonly number[] | null = null;
        for (let d = 1; d < w && !found; d++) {
          if (i - d >= 0 && !mask[j * w + i - d]) found = src.get(x0 + i - d, y0 + j);
          else if (i + d < w && !mask[j * w + i + d]) found = src.get(x0 + i + d, y0 + j);
        }
        for (let d = 1; d < h && !found; d++) {
          if (j - d >= 0 && !mask[(j - d) * w + i]) found = src.get(x0 + i, y0 + j - d);
          else if (j + d < h && !mask[(j + d) * w + i]) found = src.get(x0 + i, y0 + j + d);
        }
        fill = found ?? own;
      }
      data.set([fill[0]!, fill[1]!, fill[2]!, 255], (j * W + i) * 4);
    }
  return { width: W, height: h, data };
}
