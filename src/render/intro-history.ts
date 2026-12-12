import type { Painter } from './cinematic.ts';
import { LAUNCH_MS } from './intro-script.ts';

/**
 * The story intro's public-history montage (ticket M7-INTRO-MONTAGE; Creative Directions 0.3 §6, canon ledger C4):
 * four live-drawn scenes before the Vesper Reach slide.
 *
 * - h1 the homeworld: dusk, one moon, a wizard's tower on a hill with a violet humstone window, a walled town, forest,
 *   a winged thing crossing the moon.
 * - h2 the workshops: the same hill from the same spot, the tower with chimneys and brass, a city of spires and
 *   workshops, humstone lamps and sigils on machines, an airship.
 * - h3 first contact: the same hill as a launch gantry; a small ship lifts on violet fire and the camera tilts up into
 *   the stars, where an older, much larger ship waits by an ancient gate ring.
 * - h4 the neighbours: a shared workshop, a human wizard-engineer (book and humstone) and a Quor engineer (instruments)
 *   at one engine.
 *
 * h1, h2 and h3 share one composition (the hill, the tower's footing, the town's ground) so the era morph
 * (`IntroView.morph`, src/render/intro-script.ts) changes the land in place. The fair-play twist: the world is never
 * named and nothing here is real-world geography, a landmark or a historical figure; it has one moon.
 *
 * FALLBACK: since M7-INTRO-MONTAGE-2 (2026-12-12) the owner's chosen paintings are compiled under these scene ids and
 * `drawBeat` shows them (with their moving parts, src/render/intro-painted.ts); these script-drawn candidates are only
 * drawn when a painting is missing.
 * Nothing here is approved art. Pixel rules: whole pixels (the Painter rounds), palette colours only (art/style/
 * palette.json; tests/unit/intro-history.test.ts checks every colour), no blending (ordered dither for gradients and
 * glows), light from the upper left, still under Reduce motion. Presentation only: nothing here reads or changes game
 * state.
 */

export interface HistoryClock {
  /** Seconds since the beat started. */
  readonly t: number;
  /** 0..1 along the beat's camera move (0.5 with Reduce motion). */
  readonly progress: number;
  readonly reduced: boolean;
}

/** The montage's scene ids, in order (the beats in src/render/intro-script.ts). */
export const HISTORY_SCENES = ['scene.intro.h1-homeworld', 'scene.intro.h2-workshops', 'scene.intro.h3-contact', 'scene.intro.h4-neighbours'] as const;
export type HistoryScene = (typeof HISTORY_SCENES)[number];

export function isHistoryScene(id: string): id is HistoryScene {
  return (HISTORY_SCENES as readonly string[]).includes(id);
}

// ---------------------------------------------------------------- palette (art/style/palette.json ramps)

const NAVY = ['#080D19', '#152137', '#253651', '#435A73'] as const;
const DUSK = ['#0E0F1C', '#1B1D33', '#2C2F50', '#454A75', '#6C73A6'] as const;
const CORAL = ['#4A1F45', '#853268', '#C4557F', '#EE8E94', '#FFD0BC'] as const;
const PLUME = ['#5A2130', '#963A3E', '#CE6A4A', '#EFA869', '#FBE3B0'] as const;
const OCHRE = ['#483022', '#81502E', '#BA7B38', '#E2AD58', '#FFE1A0'] as const;
const GREEN = ['#253C35', '#41634A', '#6D9257', '#A8C56A', '#E2E7A0'] as const;
const ROCK = ['#2A2530', '#463B44', '#6A5650', '#927862', '#BFA583'] as const;
const STONE = ['#2C2F3A', '#4A5060', '#727A88', '#A0A8B0', '#D2D6D4'] as const;
const RUST = ['#3B1F1E', '#6B2F27', '#9C4630', '#C96F3F', '#E9A66A'] as const;
const BRASS = ['#3A2A1C', '#6B4A22', '#A27A2E', '#D4AE4C', '#F6E08E'] as const;
const STEEL = ['#26313E', '#47596B', '#70889A', '#A7BBC4', '#D7E0DE'] as const;
const VIOLET = ['#241A5C', '#3D2FA8', '#5A4AE0', '#8FA0FF', '#C8CEFF', '#EEF0FF'] as const;
const QUOR = ['#352B54', '#59458A', '#8770C1', '#BBA5E5', '#F1D9FF'] as const;
const VELA = ['#3A4658', '#6F8096', '#A9B8C6', '#DCE5EA', '#FFFFFF'] as const;
const TEAL = ['#12383E', '#235F67', '#398B89', '#74C5B3', '#C2F1DA'] as const;
const RED = ['#512636', '#883A47', '#C35454', '#EF8269', '#FFD6A8'] as const;
const GUN = ['#14171F', '#262B38', '#3C4354', '#5B6478', '#8690A3'] as const;
const TRACE = ['#1E5A7A', '#3FA3C9', '#9EE6F5', '#F2FFFF'] as const;
const FLAME = ['#B5532E', '#F08A3C', '#FFD27A', '#FFF6D8'] as const;
const OUTLINE = GUN[0];

// ---------------------------------------------------------------- helpers

/** Deterministic hash in 0..1 (presentation only). */
function hash(n: number): number {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp01 = (t: number): number => Math.max(0, Math.min(1, t));
const ease = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** The stage is 480x270 logical pixels, centred in the view; everything wider or taller is extended scenery. */
const STAGE_W = 480;
const STAGE_H = 270;
/** Spans that cover any view the front end makes (coverFit: 220 to 400 rows, at least as wide as tall). */
const X0 = -200;
const X1 = 700;
const Y_TOP = -340;
const Y_BOTTOM = 460;

/** Draw `fn` in stage coordinates, shifted left by `shift` (parallax) and down by `dy`. Whole-pixel offsets only. */
function layer(p: Painter, shift: number, dy: number, fn: () => void): void {
  const x = Math.round((p.w - STAGE_W) / 2 - shift);
  const y = Math.round((p.h - STAGE_H) / 2 + dy);
  p.ctx.save();
  p.ctx.translate(x, y);
  fn();
  p.ctx.restore();
}

/**
 * A still part of a layer (sky bands, ranges, the hill, forests: thousands of fills) drawn once per view size into an
 * offscreen canvas in stage coordinates, then blitted each frame where `layer` would have drawn it, to the same whole
 * pixel (so a still part and the live parts of one layer stay locked together through the morph). `above` is extra
 * height kept over the view for first contact's tilt.
 */
function still(p: Painter, key: string, shift: number, dy: number, draw: (g: Painter) => void, above = 0): void {
  const ox = Math.round((p.w - STAGE_W) / 2);
  const oy = Math.round((p.h - STAGE_H) / 2);
  const mx = 32;
  const my = 16;
  const canvas = p.cached(`history:${key}:${p.w}x${p.h}`, p.w + mx * 2, p.h + my * 2 + above, (g) => {
    g.ctx.translate(ox + mx, oy + my + above);
    draw(g);
  });
  const x = Math.round((p.w - STAGE_W) / 2 - shift);
  const y = Math.round((p.h - STAGE_H) / 2 + dy);
  p.blit(canvas, x - ox - mx, y - oy - my - above);
}

/** Horizontal colour bands with three dithered steps where each meets the one above (no blending). */
function bands(p: Painter, stops: readonly (readonly [number, string])[], bottom = Y_BOTTOM): void {
  stops.forEach(([y, colour], i) => p.rect(X0, y, X1 - X0, (stops[i + 1]?.[0] ?? bottom) - y, colour));
  for (let i = 1; i < stops.length; i++) {
    const [y, colour] = stops[i]!;
    for (let k = 0; k < 3; k++) p.dither(0.25 * (k + 1), colour, X0, y - 9 + k * 3, X1 - X0, 3);
  }
}

type Pt = readonly [number, number];

/** A filled polygon by pixel centres (scanlines), so edges are clean pixel steps. */
function poly(p: Painter, pts: readonly Pt[], colour: string): void {
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const [, y] of pts) {
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  p.ctx.fillStyle = colour;
  for (let y = Math.ceil(y0 - 0.5); y <= Math.floor(y1 - 0.5); y++) {
    const yc = y + 0.5;
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i]!;
      const [bx, by] = pts[(i + 1) % pts.length]!;
      if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + ((yc - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const a = Math.ceil(xs[k]! - 0.5);
      const b = Math.floor(xs[k + 1]! - 0.5);
      if (b >= a) p.ctx.fillRect(a, y, b - a + 1, 1);
    }
  }
}

/** A pixel grid ('.' is clear), drawn as row runs; `flip` mirrors it left to right. */
function grid(p: Painter, rows: readonly string[], key: Readonly<Record<string, string>>, x: number, y: number, flip = false): void {
  const w = rows.reduce((m, r) => Math.max(m, r.length), 0);
  rows.forEach((row, j) => {
    let i = 0;
    while (i < row.length) {
      const ch = row[i]!;
      let n = 1;
      while (row[i + n] === ch) n++;
      const colour = key[ch];
      if (ch !== '.' && colour) p.rect(flip ? x + w - i - n : x + i, y + j, n, 1, colour);
      i += n;
    }
  });
}

/** Mountains: a row of 45-degree peaks from a seed, filled down to `bottom`, the sunward (left) slopes lit. */
function peaks(p: Painter, seed: number, base: number, colour: string, lit: string, bottom: number): void {
  const list: [number, number][] = [];
  for (let i = 0; i < 26; i++) list.push([X0 + i * 36 + Math.round(hash(seed + i) * 24), Math.round(10 + hash(seed + i * 5) * 22)]);
  for (let x = X0; x < X1; x++) {
    let h = 0;
    let litHere = false;
    for (const [px, ph] of list) {
      const v = ph - Math.abs(x - px) * (x < px ? 0.9 : 0.7);
      if (v > h) {
        h = v;
        litHere = x < px;
      }
    }
    const top = base - Math.round(h);
    p.rect(x, top, 1, bottom - top, colour);
    if (litHere && h > 3) p.rect(x, top, 1, 2, lit);
  }
}

/** A conifer: stepped tiers, the left half lit. */
function pine(p: Painter, x: number, base: number, h: number, dark: string, light: string): void {
  const tier = Math.max(3, Math.round(h / 3));
  for (let r = 0; r < h; r++) {
    const half = Math.floor((r % tier) * 0.7) + Math.floor(r / tier);
    const y = base - h + r;
    p.rect(x - half, y, half + 1, 1, light);
    p.rect(x + 1, y, half, 1, dark);
  }
  p.rect(x, base, 1, 2, BRASS[0]);
}

/** A strip of forest: rows of conifers, the back rows darker. */
function forest(p: Painter, seed: number, x0: number, x1: number, yBack: number, yFront: number, rows: number, shades: readonly (readonly [string, string])[]): void {
  for (let r = 0; r < rows; r++) {
    const y = Math.round(lerp(yBack, yFront, rows === 1 ? 1 : r / (rows - 1)));
    const [dark, light] = shades[Math.min(shades.length - 1, r)]!;
    for (let x = x0 + Math.round(hash(seed + r) * 5); x < x1; x += 4 + Math.round(hash(seed + r * 31 + x) * 4)) {
      pine(p, x, y + Math.round(hash(seed + x * 3 + r) * 3), 7 + Math.round(hash(seed + x + r * 7) * 6) + r * 2, dark, light);
    }
  }
}

/** A small gabled house: wall, roof, maybe a lit window. */
function house(p: Painter, x: number, base: number, w: number, h: number, roof: readonly [string, string], wall: readonly [string, string], lit: string | null): void {
  p.rect(x, base - h, w, h, wall[0]);
  p.rect(x, base - h, 1, h, wall[1]);
  const peak = Math.ceil(w / 2);
  for (let r = 0; r < peak; r++) {
    p.rect(x + peak - 1 - r, base - h - peak + r, r + 1, 1, roof[1]);
    p.rect(x + peak, base - h - peak + r, Math.min(r + 1, w - peak), 1, roof[0]);
  }
  if (lit) p.rect(x + Math.floor(w / 2) - 1, base - h + 2, 2, 2, lit);
}

/** Twinkling stars over a band of sky (still with Reduce motion). */
function stars(p: Painter, seed: number, count: number, x0: number, x1: number, y0: number, y1: number, t: number, reduced: boolean, dimBelow = Infinity): void {
  for (let i = 0; i < count; i++) {
    const x = Math.round(lerp(x0, x1, hash(seed + i * 7)));
    const y = Math.round(lerp(y0, y1, hash(seed + i * 13)));
    const phase = reduced ? 0.6 : (t * (0.2 + hash(seed + i) * 0.4) + hash(seed + i * 3)) % 1;
    if (phase < 0.25) continue;
    const dim = y > dimBelow;
    p.px(x, y, phase > 0.85 && !dim ? FLAME[3] : dim ? DUSK[4] : STEEL[3]);
    if (phase > 0.93 && !dim && hash(seed + i * 17) > 0.6) {
      p.px(x - 1, y, NAVY[3]);
      p.px(x + 1, y, NAVY[3]);
      p.px(x, y - 1, NAVY[3]);
      p.px(x, y + 1, NAVY[3]);
    }
  }
}

/** A soft round glow in dither steps (a few rings of falling amount). */
function glow(p: Painter, x: number, y: number, r: number, amount: number, colour: string): void {
  p.ditherDisc(x, y, r, amount * 0.5, colour);
  p.ditherDisc(x, y, Math.max(1, Math.round(r * 0.6)), amount, colour);
}

// ---------------------------------------------------------------- the shared composition (h1, h2, h3)

/**
 * The camera along the morph chain: h1 drifts in to the shared framing, h2 drifts on from it, h3 starts where h2
 * ended and tilts up. So the frame under a dissolve (the last beat at the end of its move) and the frame coming in (the
 * next at its start) line up. Reduce motion: the shared framing, no drift.
 */
function chainCam(id: HistoryScene, c: HistoryClock): number {
  if (c.reduced) return 0;
  if (id === 'scene.intro.h1-homeworld') return lerp(-8, 0, c.progress);
  if (id === 'scene.intro.h2-workshops') return lerp(0, 8, c.progress);
  return 8;
}

/** The moon (one, always: the viewer may take this world for Earth). */
const MOON = { x: 378, y: 44, r: 13 } as const;
/**
 * The hill the tower stands on (stage pixels): the same in every era. A rounded top that falls away and spreads at the
 * foot (a bell curve), steeper on the town side.
 */
const HILL: readonly Pt[] = (() => {
  const out: Pt[] = [];
  for (let x = 0; x <= 440; x += 4) {
    const d = Math.max(0, Math.abs(x - 210) - 14);
    const spread = x < 210 ? 76 : 60;
    out.push([x, Math.round(114 + 150 * (1 - Math.exp(-((d / spread) ** 2))))]);
  }
  return out;
})();
/** The tower's footing on the hill top (centre x, ground y). */
const TOWER = { x: 210, y: 114 } as const;
/** The plain's horizon. */
const HORIZON = 150;

function moon(p: Painter): void {
  const { x, y, r } = MOON;
  const R = r + 9;
  p.blit(p.cached('history-moon', R * 2 + 1, R * 2 + 1, (g) => moonDisc(g, R, R)), x - R, y - R);
}

function moonDisc(p: Painter, x: number, y: number): void {
  const r = MOON.r;
  glow(p, x, y, r + 9, 0.25, DUSK[3]);
  p.annulus(x, y, 0, r, (a, d) => {
    // Lit from the upper left; a shadowed rim on the lower right.
    const light = Math.cos(a + Math.PI * 0.75);
    if (d > r - 1.2 && light < -0.2) return VELA[1];
    if (d > r - 3 && light < -0.45) return VELA[2];
    return light > 0.55 && d > r - 2.5 ? VELA[4] : VELA[3];
  });
  for (const [cx, cy, s] of [[-4, -2, 2], [3, 3, 3], [-1, 5, 1], [5, -5, 1]] as const) p.rect(x + cx, y + cy, s, s === 3 ? 2 : s, VELA[2]);
}

/** Each row's filled span of a polygon (the same pixels `poly` fills). */
function spans(pts: readonly Pt[]): [number, number, number][] {
  const out: [number, number, number][] = [];
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const [, y] of pts) {
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  for (let y = Math.ceil(y0 - 0.5); y <= Math.floor(y1 - 0.5); y++) {
    const yc = y + 0.5;
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i]!;
      const [bx, by] = pts[(i + 1) % pts.length]!;
      if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + ((yc - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    if (xs.length >= 2) out.push([y, Math.ceil(xs[0]! - 0.5), Math.floor(xs[xs.length - 1]! - 0.5)]);
  }
  return out;
}

const HILL_SPANS = spans([...HILL, [440, 300], [0, 300]]);
/** The ridge line from the hill top down its right side: left of it is the lit face, right of it the shaded flank. */
const ridgeX = (y: number): number => Math.round(222 + (y - 114) * 0.55);

/** The hill in its era colours: a lit left face, a shaded right flank, darkening toward its foot; bushes, rocks, a path. */
function hill(p: Painter, era: 1 | 2 | 3): void {
  // `deep` is the plain's own dark below the horizon band, so the foot of the hill runs into it without a seam.
  const [deep, dark, mid, lit] = era === 3 ? [DUSK[0], DUSK[1], DUSK[2], DUSK[3]] : [GREEN[0], GREEN[0], GREEN[1], GREEN[2]];
  for (const [y, a, b] of HILL_SPANS) {
    const r = Math.min(b, ridgeX(y));
    // Toward the foot the hill falls into the plain's dark: solid steps with a dithered seam between.
    const foot = y - 186;
    const face = foot > 12 ? dark : mid;
    const flank = foot > 12 ? deep : dark;
    p.rect(a, y, r - a + 1, 1, face);
    if (b > r) p.rect(r + 1, y, b - r, 1, flank);
    if (foot > 0 && foot <= 12) {
      p.dither(foot / 13, dark, a, y, r - a + 1, 1);
      if (b > r) p.dither(foot / 13, deep, r + 1, y, b - r, 1);
    }
    // The lit rim, and a thin dithered light down the left face; the flank's edge catches a little light too.
    p.px(a, y, lit);
    if (foot <= 12) p.dither(0.5, lit, a + 1, y, 2, 1);
    if (b > r && foot <= 0) p.px(r + 1, y, mid);
  }
  // Grass tufts: a few lit and shaded pixels to break the flat colour.
  for (let i = 0; i < 90; i++) {
    const y = Math.round(lerp(118, 230, hash(i * 3 + 700)));
    const row = HILL_SPANS.find((sp) => sp[0] === y);
    if (!row) continue;
    const x = Math.round(lerp(row[1] + 3, row[2] - 3, hash(i * 5 + 700)));
    const shade = x > ridgeX(y);
    p.px(x, y, shade ? deep : y > 198 ? mid : lit);
    p.px(x + 1, y - 1, shade ? dark : y > 198 ? dark : mid);
  }
  p.rect(196, 114, 28, 1, lit);
  // Bushes and rocks on the slopes.
  for (let i = 0; i < 26; i++) {
    const y = Math.round(lerp(126, 200, hash(i * 7 + 400)));
    const row = HILL_SPANS.find((s) => s[0] === y);
    if (!row) continue;
    const x = Math.round(lerp(row[1] + 4, row[2] - 4, hash(i * 11 + 400)));
    if (hash(i * 13 + 400) > 0.35) {
      const shade = x > ridgeX(y);
      p.rect(x - 1, y - 1, 4, 2, shade ? deep : dark);
      p.rect(x, y - 2, 2, 1, shade ? dark : mid);
      p.px(x, y - 2, shade ? mid : lit);
    } else {
      p.rect(x, y - 1, 3, 2, era === 3 ? NAVY[2] : ROCK[2]);
      p.px(x, y - 1, era === 3 ? NAVY[3] : ROCK[3]);
    }
  }
  // The path winding up from the plain.
  const path: Pt[] = [[262, 214], [236, 192], [204, 176], [228, 156], [204, 140], [218, 126], [212, 116]];
  const colour = era === 3 ? STEEL[1] : ROCK[3];
  for (let i = 0; i + 1 < path.length; i++) {
    p.dotted(path[i]![0], path[i]![1], path[i + 1]![0], path[i + 1]![1], colour, 1);
    p.dotted(path[i]![0], path[i]![1] + 1, path[i + 1]![0], path[i + 1]![1] + 1, era === 3 ? NAVY[1] : ROCK[1], 1);
  }
  if (era >= 2) {
    // Humstone lamps along the road (h2), signal lights (h3).
    for (let i = 0; i + 1 < path.length; i++) {
      const [x, y] = path[i]!;
      p.rect(x, y - 3, 1, 3, era === 2 ? BRASS[1] : STEEL[1]);
      p.px(x, y - 4, era === 2 ? VIOLET[4] : RED[3]);
    }
  }
}

/** The plain under the hill: fields in h1, the same ground built over later. */
function plain(p: Painter, era: 1 | 2 | 3): void {
  const g = era === 3 ? [DUSK[1], DUSK[0]] : [GREEN[1], GREEN[0]];
  bands(p, [[HORIZON, g[0]!], [HORIZON + 30, g[1]!]], Y_BOTTOM);
  if (era === 1) {
    // Strip fields toward the horizon.
    for (let i = 0; i < 9; i++) {
      const y = HORIZON + 3 + i * 3;
      p.rect(X0, y, X1 - X0, 1, i % 2 === 0 ? GREEN[2] : GREEN[0]);
    }
    p.dither(0.5, g[0]!, X0, HORIZON, X1 - X0, 30);
  }
}

// ---------------------------------------------------------------- h1, the homeworld

const DUSK_SKY: readonly (readonly [number, string])[] = [
  [Y_TOP, NAVY[0]], [6, DUSK[0]], [34, DUSK[1]], [66, DUSK[2]], [96, DUSK[3]], [116, CORAL[1]], [130, PLUME[2]], [140, PLUME[3]], [146, OCHRE[4]],
];

/** The winged thing that crosses the moon: wings up, level, down (it flies left). */
const FLIER: readonly (readonly string[])[] = [
  ['....x...x......', '...xx..xx......', '..xxx.xxx......', '.xxxxxxxx......', 'xxxxxxxxxxx....', '.x..xxxxx.xxx..', '.............xx'],
  ['...............', '...............', '..xxx...xxx....', '...xxx.xxx.....', 'xxxxxxxxxxx....', '.x..xxxxx.xxx..', '.............xx'],
  ['...............', '...............', '...............', '....xxxxx......', 'xxxxxxxxxxx....', '.x.xxxxxxxxxx..', '...xx...xx...xx', '....x....x.....'],
];

function flier(p: Painter, c: HistoryClock): void {
  const x = c.reduced ? MOON.x - 7 : Math.round(MOON.x + 22 - c.t * 5.5);
  if (x < MOON.x - 70) return;
  const y = c.reduced ? MOON.y - 4 : Math.round(MOON.y - 6 + Math.sin(c.t * 1.1) * 3);
  const f = c.reduced ? 1 : [0, 1, 2, 1][Math.floor(c.t * 5) % 4]!;
  grid(p, FLIER[f]!, { x: DUSK[0] }, x, y);
}

function wizardTower(p: Painter, c: HistoryClock): void {
  const { x, y } = TOWER;
  const l = x - 7;
  // Body: stone courses, lit from the left.
  p.rect(l, y - 46, 14, 46, STONE[2]);
  p.rect(l, y - 46, 2, 46, STONE[3]);
  p.rect(l + 11, y - 46, 3, 46, STONE[1]);
  for (let r = y - 42; r < y; r += 5) {
    p.rect(l + 2, r, 9, 1, STONE[1]);
    p.px(l + 4 + ((r / 5) % 2) * 4, r - 2, STONE[1]);
  }
  p.rect(l - 1, y - 46, 1, 46, OUTLINE);
  p.rect(l + 14, y - 46, 1, 46, OUTLINE);
  // Parapet and the pointed roof.
  p.rect(l - 2, y - 50, 18, 4, STONE[2]);
  p.rect(l - 2, y - 50, 18, 1, STONE[3]);
  for (let i = 0; i < 18; i += 3) p.rect(l - 2 + i, y - 52, 2, 2, STONE[2]);
  poly(p, [[x - 10, y - 52], [x, y - 74], [x + 10, y - 52]], QUOR[0]);
  poly(p, [[x - 10, y - 52], [x, y - 74], [x, y - 52]], QUOR[1]);
  p.dotted(x - 9, y - 53, x - 1, y - 72, QUOR[2], 1);
  p.rect(x, y - 77, 1, 3, BRASS[3]);
  // A pennant on the finial, flapping.
  const flap = c.reduced ? 0 : Math.floor(c.t * 3) % 2;
  p.rect(x + 1, y - 77, 4, 1, RUST[3]);
  p.rect(x + 1, y - 76, 3 - flap, 1, RUST[2]);
  // The window: humstone light, breathing.
  const breath = c.reduced ? 0.5 : 0.5 + Math.sin(c.t * 2.3) * 0.3 + (hash(Math.floor(c.t * 9)) > 0.85 ? 0.2 : 0);
  glow(p, x, y - 38, 8, 0.25 + breath * 0.25, VIOLET[1]);
  p.rect(x - 2, y - 41, 4, 6, OUTLINE);
  p.rect(x - 1, y - 40, 2, 5, breath > 0.6 ? VIOLET[4] : VIOLET[3]);
  p.px(x - 1, y - 40, VIOLET[5]);
  // A warm lower window and the door.
  p.rect(x - 1, y - 22, 2, 3, OCHRE[3]);
  p.rect(x - 2, y - 7, 4, 7, ROCK[0]);
  p.rect(x - 2, y - 7, 4, 1, STONE[1]);
}

/** The walled town on the plain below the hill. */
function town(p: Painter, c: HistoryClock): void {
  // Fields and the road to the gate.
  const wallY = 168;
  // Houses climbing up toward the keep.
  for (let i = 0; i < 22; i++) {
    const hx = 296 + i * 7 + Math.round(hash(i * 3) * 3);
    const base = wallY - 1 - Math.round(hash(i * 5) * 4) - (Math.abs(hx - 384) < 30 ? 6 : 0);
    const w = 6 + Math.round(hash(i * 7) * 3);
    const lit = !c.reduced && (c.t * 0.4 + hash(i)) % 1 < 0.12 ? null : hash(i * 11) > 0.35 ? OCHRE[4] : null;
    house(p, hx, base, w, 5 + Math.round(hash(i * 13) * 3), [RUST[1], RUST[2]], [ROCK[2], ROCK[3]], lit);
  }
  // The keep, its flag.
  p.rect(378, 128, 14, 34, ROCK[2]);
  p.rect(378, 128, 2, 34, ROCK[3]);
  p.rect(389, 128, 3, 34, ROCK[1]);
  for (let i = 0; i < 14; i += 3) p.rect(378 + i, 125, 2, 3, ROCK[2]);
  p.rect(384, 136, 2, 3, OCHRE[4]);
  p.rect(384, 116, 1, 9, STONE[3]);
  const flap = c.reduced ? 0 : Math.floor(c.t * 2.5) % 2;
  p.rect(385, 116, 5 - flap, 2, TEAL[3]);
  p.rect(385, 118, 4 - flap, 1, TEAL[2]);
  // The wall with its crenels and two round towers.
  p.rect(292, wallY, 156, 7, ROCK[2]);
  p.rect(292, wallY, 156, 1, ROCK[3]);
  p.rect(292, wallY + 6, 156, 1, ROCK[1]);
  for (let x = 292; x < 448; x += 4) p.rect(x, wallY - 2, 2, 2, ROCK[2]);
  for (const tx of [300, 440]) {
    p.rect(tx - 5, wallY - 9, 10, 16, ROCK[2]);
    p.rect(tx - 5, wallY - 9, 2, 16, ROCK[3]);
    poly(p, [[tx - 6, wallY - 9], [tx, wallY - 18], [tx + 6, wallY - 9]], RUST[1]);
    poly(p, [[tx - 6, wallY - 9], [tx, wallY - 18], [tx, wallY - 9]], RUST[2]);
  }
  p.rect(362, wallY + 2, 6, 5, ROCK[0]);
}

function homeworld(p: Painter, c: HistoryClock): void {
  const cam = chainCam('scene.intro.h1-homeworld', c);
  still(p, 'h1-sky', cam * 0.1, 0, (g) => bands(g, DUSK_SKY));
  layer(p, cam * 0.1, 0, () => {
    stars(p, 11, 46, X0, X1, Y_TOP + 200, 70, c.t, c.reduced, 40);
    moon(p);
    flier(p, c);
  });
  still(p, 'h1-far', cam * 0.35, 0, (g) => {
    peaks(g, 5, HORIZON - 4, DUSK[2], DUSK[3], HORIZON + 10);
    forest(g, 17, X0, X1, HORIZON - 2, HORIZON + 2, 2, [[DUSK[1], DUSK[2]], [GREEN[0], DUSK[2]]]);
  });
  still(p, 'h1-ground', cam, 0, (g) => {
    plain(g, 1);
    hill(g, 1);
    forest(g, 29, X0, 104, 158, 196, 4, [[GREEN[0], GREEN[1]], [GREEN[0], GREEN[1]], [DUSK[1], GREEN[0]], [DUSK[0], DUSK[1]]]);
  });
  layer(p, cam, 0, () => {
    town(p, c);
    wizardTower(p, c);
  });
  still(p, 'h1-near', cam * 1.6, 0, (g) => {
    forest(g, 41, X0, 70, 214, 230, 2, [[DUSK[1], GREEN[0]], [DUSK[0], DUSK[1]]]);
    forest(g, 43, 420, X1, 210, 226, 2, [[DUSK[1], GREEN[0]], [DUSK[0], DUSK[1]]]);
  });
}

// ---------------------------------------------------------------- h2, the workshops

const SMOG_SKY: readonly (readonly [number, string])[] = [
  [Y_TOP, NAVY[0]], [6, DUSK[0]], [30, DUSK[1]], [58, DUSK[2]], [86, RUST[1]], [108, PLUME[1]], [124, PLUME[2]], [136, OCHRE[3]], [145, OCHRE[4]],
];

/** Smoke from a chimney: puffs rising and drifting left, thinning as they go (still with Reduce motion). */
function smoke(p: Painter, x: number, y: number, seed: number, c: HistoryClock, size = 1): void {
  for (let i = 0; i < 6; i++) {
    const k = c.reduced ? i / 6 : (c.t * 0.22 + i / 6 + hash(seed) * 0.5) % 1;
    const px = x - Math.round(k * 22 * size) + Math.round(Math.sin(k * 6 + seed) * 2);
    const py = y - Math.round(k * 30 * size);
    const r = Math.max(1, Math.round((1.5 + k * 4.5) * size));
    p.ditherDisc(px, py, r, 0.75 * (1 - k * 0.8), k < 0.35 ? STEEL[3] : STEEL[2]);
    p.ditherDisc(px + 1, py + 1, Math.max(1, r - 1), 0.4 * (1 - k), STEEL[1]);
  }
}

function workshopTower(p: Painter, c: HistoryClock): void {
  wizardTower(p, c);
  const { x, y } = TOWER;
  // A brass annex with a dome and a round humstone window, against the tower's right side.
  p.rect(x + 8, y - 18, 16, 18, BRASS[2]);
  p.rect(x + 8, y - 18, 16, 1, BRASS[3]);
  p.rect(x + 21, y - 18, 3, 18, BRASS[1]);
  p.annulus(x + 16, y - 18, 0, 8, (a) => (Math.sin(a) > 0.1 ? null : Math.cos(a + Math.PI * 0.75) > 0.2 ? BRASS[4] : Math.cos(a + Math.PI * 0.75) > -0.4 ? BRASS[3] : BRASS[1]));
  p.rect(x + 8, y - 18, 17, 1, BRASS[1]);
  for (let i = 0; i < 4; i++) p.px(x + 10 + i * 4, y - 12, BRASS[0]);
  p.ring(x + 16, y - 8, 3, BRASS[0]);
  p.disc(x + 16, y - 8, 2, VIOLET[3]);
  // Chimneys: one off the annex, one built up the tower's left side.
  p.rect(x + 20, y - 34, 4, 16, RUST[2]);
  p.rect(x + 20, y - 34, 1, 16, RUST[3]);
  p.rect(x + 19, y - 35, 6, 2, RUST[1]);
  p.rect(x - 13, y - 62, 5, 62, RUST[2]);
  p.rect(x - 13, y - 62, 1, 62, RUST[3]);
  p.rect(x - 9, y - 62, 1, 62, RUST[1]);
  p.rect(x - 14, y - 64, 7, 2, RUST[1]);
  for (let r = y - 58; r < y; r += 4) p.rect(x - 12, r, 3, 1, RUST[1]);
  // Brass pipes wrapped round the stone, a gauge, a sigil plate glowing on the tower.
  p.rect(x - 8, y - 30, 16, 1, BRASS[3]);
  p.rect(x - 8, y - 29, 16, 1, BRASS[1]);
  p.rect(x - 8, y - 15, 28, 1, BRASS[3]);
  p.rect(x - 8, y - 14, 28, 1, BRASS[1]);
  p.ring(x, y - 47, 3, BRASS[3]);
  p.px(x, y - 47, BRASS[4]);
  const pulse = c.reduced ? 1 : 0.6 + Math.sin(c.t * 3) * 0.4;
  glow(p, x - 4, y - 23, 5, 0.3 * pulse, VIOLET[2]);
  p.ring(x - 4, y - 23, 2, pulse > 0.5 ? VIOLET[4] : VIOLET[3]);
  smoke(p, x - 11, y - 67, 3, c, 1.2);
  smoke(p, x + 22, y - 38, 7, c, 0.8);
}

/** A thin spire with a violet lamp at its tip. */
function spire(p: Painter, x: number, base: number, h: number, c: HistoryClock, seed: number): void {
  p.rect(x - 3, base - h * 0.45, 7, h * 0.45, STONE[2]);
  p.rect(x - 3, base - h * 0.45, 1, h * 0.45, STONE[3]);
  p.rect(x + 3, base - h * 0.45, 1, h * 0.45, STONE[1]);
  poly(p, [[x - 3, base - h * 0.45], [x + 0.5, base - h], [x + 4, base - h * 0.45]], STONE[1]);
  poly(p, [[x - 3, base - h * 0.45], [x + 0.5, base - h], [x + 0.5, base - h * 0.45]], STONE[2]);
  for (let r = Math.round(base - h * 0.4); r < base - 4; r += 5) p.px(x, r, hash(seed + r) > 0.4 ? OCHRE[4] : VIOLET[3]);
  const on = c.reduced || (c.t * 1.2 + hash(seed)) % 1 < 0.7;
  if (on) p.px(x, Math.round(base - h - 1), VIOLET[4]);
}

/** The city that grew from the town: workshops, chimneys, spires, humstone lamps, a sigil-wheel engine house. */
function city(p: Painter, c: HistoryClock): void {
  const ground = 170;
  // Back row of tall houses and halls, lit windows in rows.
  for (let i = 0; i < 18; i++) {
    const bx = 288 + i * 9 + Math.round(hash(i * 3 + 100) * 3);
    const h = 20 + Math.round(hash(i * 5 + 100) * 22) + (Math.abs(bx - 384) < 30 ? 12 : 0);
    p.rect(bx, ground - h, 9, h, ROCK[1]);
    p.rect(bx, ground - h, 1, h, ROCK[2]);
    p.rect(bx, ground - h - 1, 9, 1, RUST[1]);
    for (let wy = ground - h + 3; wy < ground - 4; wy += 4)
      for (let wx = bx + 2; wx < bx + 8; wx += 3) if (hash(wx * 31 + wy) > 0.45) p.px(wx, wy, hash(wx + wy * 7) > 0.8 ? VIOLET[3] : OCHRE[4]);
  }
  spire(p, 312, ground - 10, 46, c, 4);
  spire(p, 336, ground - 12, 62, c, 1);
  spire(p, 385, ground - 16, 84, c, 2);
  spire(p, 424, ground - 10, 58, c, 3);
  // Workshops: sawtooth roofs, chimneys with smoke.
  for (let i = 0; i < 8; i++) {
    const wx = 292 + i * 20;
    p.rect(wx, ground - 10, 20, 10, ROCK[2]);
    p.rect(wx, ground - 10, 20, 1, ROCK[3]);
    for (let s = 0; s < 4; s++) poly(p, [[wx + s * 5, ground - 10], [wx + s * 5, ground - 15], [wx + s * 5 + 5, ground - 10]], s % 2 ? RUST[2] : RUST[1]);
    for (let s = 0; s < 4; s++) p.px(wx + s * 5 + 1, ground - 11, OCHRE[4]);
    if (i % 2 === 0) {
      const cx = wx + 14;
      p.rect(cx, ground - 26, 3, 16, RUST[2]);
      p.rect(cx, ground - 26, 1, 16, RUST[3]);
      smoke(p, cx + 1, ground - 28, 11 + i, c, 0.7);
    }
  }
  // The old wall, broken through by the roads; humstone street lamps along it.
  p.rect(292, ground, 156, 5, ROCK[2]);
  p.rect(292, ground, 156, 1, ROCK[3]);
  for (let x = 296; x < 446; x += 10) {
    p.rect(x, ground - 5, 1, 5, BRASS[1]);
    const on = c.reduced || (c.t * 0.9 + hash(x)) % 1 < 0.85;
    p.px(x, ground - 6, on ? VIOLET[4] : VIOLET[2]);
    if (on) p.ditherDisc(x, ground - 6, 2, 0.4, VIOLET[2]);
  }
  // The engine house: a wheel turning, a sigil glowing on its boiler.
  const ex = 452;
  p.rect(ex - 12, ground - 22, 24, 22, BRASS[1]);
  p.rect(ex - 12, ground - 22, 24, 1, BRASS[3]);
  p.rect(ex - 12, ground - 22, 1, 22, BRASS[2]);
  const turn = c.reduced ? 0 : c.t * 1.2;
  p.ring(ex - 22, ground - 12, 9, BRASS[2]);
  for (let k = 0; k < 6; k++) {
    const a = turn + (k * Math.PI) / 3;
    p.dotted(ex - 22, ground - 12, ex - 22 + Math.cos(a) * 8, ground - 12 + Math.sin(a) * 8, BRASS[3], 2);
  }
  const pulse = c.reduced ? 1 : 0.6 + Math.sin(c.t * 2.2 + 1) * 0.4;
  glow(p, ex, ground - 12, 8, 0.35 * pulse, VIOLET[1]);
  p.ring(ex, ground - 12, 5, VIOLET[3], (a) => Math.floor(((a + Math.PI + turn) / (Math.PI * 2)) * 12) % 3 !== 0);
  p.ring(ex, ground - 12, 2, VIOLET[4]);
}

/** The airship: a brass envelope with panel seams, a gondola, a violet humstone screw at the stern. */
function airship(p: Painter, c: HistoryClock): void {
  const x = c.reduced ? 92 : Math.round(40 + c.t * 9);
  const y = c.reduced ? 70 : Math.round(70 + Math.sin(c.t * 0.8) * 2);
  // Envelope.
  for (let dy = -6; dy <= 6; dy++) {
    const half = Math.floor(20 * Math.sqrt(1 - (dy / 6.6) ** 2));
    const colour = dy < -3 ? OCHRE[3] : dy < 2 ? OCHRE[2] : OCHRE[1];
    p.rect(x - half, y + dy, half * 2 + 1, 1, colour);
    p.px(x - half, y + dy, OCHRE[0]);
    p.px(x + half, y + dy, OCHRE[0]);
  }
  p.rect(x - 14, y - 5, 10, 1, OCHRE[4]);
  for (let s = -14; s <= 14; s += 7) p.rect(x + s, y - 5, 1, 11, OCHRE[1]);
  // Tail fins.
  poly(p, [[x - 18, y - 2], [x - 26, y - 9], [x - 22, y - 1]], RUST[2]);
  poly(p, [[x - 18, y + 2], [x - 26, y + 8], [x - 22, y + 1]], RUST[1]);
  // Gondola on its cables.
  p.dotted(x - 6, y + 6, x - 5, y + 10, STEEL[2], 1);
  p.dotted(x + 6, y + 6, x + 5, y + 10, STEEL[2], 1);
  p.rect(x - 7, y + 10, 14, 4, STEEL[1]);
  p.rect(x - 7, y + 10, 14, 1, STEEL[2]);
  for (let i = 0; i < 4; i++) p.px(x - 5 + i * 3, y + 12, OCHRE[4]);
  // The stern screw turns on humstone light.
  const spin = c.reduced ? 0 : Math.floor(c.t * 12) % 2;
  glow(p, x - 28, y, 5, 0.35, VIOLET[1]);
  p.rect(x - 28, y - 3 + spin, 1, 6 - spin * 2, VIOLET[3]);
  p.px(x - 28, y, VIOLET[4]);
}

function workshops(p: Painter, c: HistoryClock): void {
  const cam = chainCam('scene.intro.h2-workshops', c);
  still(p, 'h2-sky', cam * 0.1, 0, (g) => bands(g, SMOG_SKY));
  layer(p, cam * 0.1, 0, () => {
    stars(p, 13, 30, X0, X1, Y_TOP + 200, 50, c.t, c.reduced, 30);
    moon(p);
  });
  still(p, 'h2-far', cam * 0.35, 0, (g) => {
    peaks(g, 5, HORIZON - 4, DUSK[2], RUST[1], HORIZON + 10);
    // Haze over the far range: the workshops' smoke.
    g.dither(0.25, PLUME[1], X0, HORIZON - 34, X1 - X0, 34);
    forest(g, 17, X0, 60, HORIZON - 2, HORIZON + 2, 1, [[DUSK[1], DUSK[2]]]);
  });
  layer(p, cam * 0.18, 0, () => airship(p, c));
  still(p, 'h2-ground', cam, 0, (g) => {
    plain(g, 2);
    // A viaduct over the left valley, where the forest was.
    g.rect(X0, 172, 330, 4, ROCK[2]);
    g.rect(X0, 172, 330, 1, ROCK[3]);
    for (let x = -196; x < 130; x += 14) {
      g.rect(x, 176, 3, 20, ROCK[2]);
      g.rect(x, 176, 1, 20, ROCK[3]);
      poly(g, [[x + 3, 176], [x + 14, 176], [x + 14, 179], [x + 8.5, 182], [x + 3, 179]], ROCK[2]);
    }
    for (let x = -190; x < 130; x += 14) g.px(x, 171, VIOLET[3]);
    hill(g, 2);
    forest(g, 29, X0, 50, 180, 200, 3, [[GREEN[0], GREEN[1]], [DUSK[1], GREEN[0]], [DUSK[0], DUSK[1]]]);
  });
  layer(p, cam, 0, () => {
    city(p, c);
    workshopTower(p, c);
  });
  still(p, 'h2-near', cam * 1.6, 0, (g) => forest(g, 41, X0, 40, 214, 230, 2, [[DUSK[1], GREEN[0]], [DUSK[0], DUSK[1]]]));
}

// ---------------------------------------------------------------- h3, first contact

const NIGHT_SKY: readonly (readonly [number, string])[] = [
  [Y_TOP, NAVY[0]], [60, NAVY[1]], [98, DUSK[1]], [124, DUSK[2]], [140, TEAL[1]],
];
/** How far the camera tilts up over the beat, in stage pixels. */
export const CONTACT_TILT = 210;
/** The gate ring and the older ship waiting in the stars above the hill (stage pixels; negative is above the stage). */
export const CONTACT_ART = { gate: { x: 364, y: -122, r: 34 }, ship: { x: 136, y: -118 } } as const;

/** The modern city at night: towers, teal and ochre windows, red beacons, violet lamps. */
function nightCity(p: Painter, c: HistoryClock): void {
  const ground = 170;
  for (let i = 0; i < 24; i++) {
    const bx = 284 + i * 7 + Math.round(hash(i * 3 + 200) * 3);
    const h = 20 + Math.round(hash(i * 5 + 200) * 30) + (Math.abs(bx - 384) < 24 ? 18 : 0);
    p.rect(bx, ground - h, 7, h, GUN[1]);
    p.rect(bx, ground - h, 1, h, GUN[2]);
    for (let wy = ground - h + 2; wy < ground - 2; wy += 3)
      for (let wx = bx + 2; wx < bx + 6; wx += 2) if (hash(wx * 17 + wy * 3) > 0.5) p.px(wx, wy, hash(wx + wy) > 0.7 ? TEAL[3] : OCHRE[3]);
    if (h > 40) {
      p.rect(bx + 3, ground - h - 5, 1, 5, STEEL[1]);
      if (c.reduced || (c.t * 0.8 + hash(i)) % 1 < 0.5) p.px(bx + 3, ground - h - 6, RED[3]);
    }
  }
  spire(p, 385, ground - 22, 70, c, 2);
  p.rect(284, ground, 170, 4, GUN[2]);
  for (let x = 288; x < 452; x += 6) p.px(x, ground + 1, VIOLET[3]);
}

/** The launch gantry where the tower stood, and its pad. */
function gantry(p: Painter, c: HistoryClock, lit: number): void {
  const { x, y } = TOWER;
  const l = x - 8;
  const top = y - 84;
  // Pad.
  p.rect(x - 22, y - 2, 46, 3, STONE[2]);
  p.rect(x - 22, y - 2, 46, 1, STONE[3]);
  // Lattice tower.
  p.rect(l, top, 1, y - top, STEEL[3]);
  p.rect(l + 9, top, 1, y - top, STEEL[1]);
  for (let r = top; r < y - 2; r += 8) {
    p.rect(l, r, 10, 1, STEEL[2]);
    p.dotted(l, r, l + 9, r + 8, STEEL[2], 1);
  }
  // Service arms out to the ship.
  p.rect(l + 10, y - 38, 10, 2, STEEL[2]);
  p.rect(l + 10, y - 22, 10, 2, STEEL[2]);
  p.rect(l - 2, top - 2, 14, 2, STEEL[3]);
  // Beacons.
  if (c.reduced || Math.floor(c.t * 1.6) % 2 === 0) p.px(l + 4, top - 3, RED[3]);
  // The pad's lights catch the fire.
  if (lit > 0) p.dither(lit * 0.5, VIOLET[2], x - 22, y - 3, 46, 1);
}

const ROCKET: readonly string[] = [
  '...N...',
  '..NWn..',
  '..WWn..',
  '.oWvno.',
  '.BWWbd.',
  '.BWWbd.',
  '.BWWbd.',
  '.BWbbd.',
  'rBWbbdr',
  'rrWbbrr',
  'r.kkk.r',
];
const ROCKET_KEY: Readonly<Record<string, string>> = { N: VELA[4], W: VELA[3], n: VELA[2], B: VELA[3], b: VELA[2], d: VELA[1], v: VIOLET[3], o: OUTLINE, r: RUST[2], k: VELA[0] };

/** The gate ring: the frame lit from the upper left, violet humstone segments, a tick dial (as slide 02's ring). */
function gateRing(p: Painter, c: HistoryClock): void {
  const { x, y, r } = CONTACT_ART.gate;
  const ring = p.cached('history-gate', r * 2 + 13, r * 2 + 13, (g) => {
    const o = r + 6;
    g.ditherDisc(o, o, r - 5, 0.12, VIOLET[1]);
    g.ditherDisc(o, o, r - 16, 0.18, VIOLET[1]);
    g.annulus(o, o, r - 5, r + 4, (a, d) => {
      const light = Math.cos(a + Math.PI * 0.75);
      const seg = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 16) % 2 === 0;
      if (d > r - 2.5 && d < r + 1.5 && seg) return light > 0.5 ? VIOLET[3] : light > -0.3 ? VIOLET[2] : VIOLET[1];
      if (d < r - 3.5 || d > r + 3) return light > 0.3 ? STEEL[2] : STEEL[0];
      return light > 0.55 ? STEEL[3] : light > 0 ? STEEL[2] : light > -0.5 ? STEEL[1] : STEEL[0];
    });
    for (let k = 0; k < 36; k++) {
      const a = (k / 36) * Math.PI * 2;
      g.px(o + Math.round(Math.cos(a) * (r + 6)), o + Math.round(Math.sin(a) * (r + 6)), k % 3 === 0 ? STEEL[3] : STEEL[1]);
    }
  });
  p.blit(ring, x - r - 6, y - r - 6);
  // The field turning slowly inside.
  for (let k = 0; k < 3; k++) {
    const rr = Math.round(((c.reduced ? k * 9 : c.t * 6 + k * 9) % (r - 8)) + 3);
    p.ring(x, y, rr, VIOLET[k % 2 === 0 ? 1 : 2]);
  }
  p.disc(x, y, 1, VIOLET[4]);
}

/**
 * A long crystal prism along an axis (a to b): an upper lit facet, a middle facet and a lower shaded facet, pointed
 * ends, outlined on the shaded side. Quor-style crystal, light from the upper left.
 */
function prism(p: Painter, a: Pt, b: Pt, hw: number, tip: number, ramp: readonly string[]): void {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dx = (b[0] - a[0]) / len;
  const dy = (b[1] - a[1]) / len;
  const nx = dy;
  const ny = -dx;
  const at = (along: number, side: number): Pt => [a[0] + dx * along + nx * side, a[1] + dy * along + ny * side];
  const s0 = tip;
  const s1 = len - tip;
  const third = hw / 3;
  poly(p, [a, at(s0, hw), at(s1, hw), b, at(s1, third), at(s0, third)], ramp[3]!);
  poly(p, [a, at(s0, third), at(s1, third), b, at(s1, -third), at(s0, -third)], ramp[2]!);
  poly(p, [a, at(s0, -third), at(s1, -third), b, at(s1, -hw), at(s0, -hw)], ramp[1]!);
  const [ux, uy] = at(s0, hw);
  const [vx, vy] = at(s1, hw);
  p.dotted(a[0], a[1], ux, uy, ramp[4]!, 1);
  p.dotted(ux, uy, vx, vy, ramp[4]!, 1);
  const [lx, ly] = at(s0, -hw);
  const [mx, my] = at(s1, -hw);
  p.dotted(a[0], a[1], lx, ly, ramp[0]!, 1);
  p.dotted(lx, ly, mx, my, ramp[0]!, 1);
  p.dotted(mx, my, b[0], b[1], ramp[0]!, 1);
}

/** The older people's ship: a cluster of long crystal prisms in an old bronze cradle, an inner light that drifts. */
function elderShip(p: Painter, c: HistoryClock): void {
  const { x, y } = CONTACT_ART.ship;
  // Back prisms, then the long keel, then the near ones.
  prism(p, [x - 54, y - 3], [x + 26, y - 30], 7, 12, QUOR);
  prism(p, [x - 6, y - 4], [x + 52, y - 22], 5, 10, QUOR);
  prism(p, [x - 96, y], [x + 96, y], 12, 26, QUOR);
  prism(p, [x - 70, y + 3], [x - 18, y + 18], 5, 10, QUOR);
  prism(p, [x - 24, y + 4], [x + 46, y + 24], 7, 12, QUOR);
  // The cradle: two old bronze bands round the keel.
  for (const bx of [x - 44, x + 36]) {
    p.rect(bx, y - 13, 4, 27, BRASS[1]);
    p.rect(bx, y - 13, 1, 27, BRASS[2]);
    p.rect(bx + 3, y - 13, 1, 27, BRASS[0]);
    for (let r = y - 10; r < y + 12; r += 5) p.px(bx + 2, r, BRASS[3]);
  }
  // Running lights along the middle facet, slow.
  for (let k = -70; k <= 70; k += 10) p.px(x + k, y, (c.reduced ? 0 : Math.floor(c.t * 1.5 + k / 10)) % 4 === 0 ? OCHRE[4] : OCHRE[2]);
  // The inner light drifting through the keel and the big prisms.
  const drift = c.reduced ? 0.4 : (c.t * 0.12) % 1;
  for (let k = 0; k < 3; k++) {
    const u = (drift + k / 3) % 1;
    p.rect(Math.round(x - 80 + u * 160), y - 4, 2, 1, QUOR[4]);
  }
  p.px(Math.round(x - 30 + drift * 40), Math.round(y - 10 - drift * 12), QUOR[4]);
  // Its drive, idling: pale light at the stern.
  glow(p, x - 100, y, 8, 0.35, QUOR[1]);
  p.rect(x - 99, y - 2, 2, 5, QUOR[4]);
}

function contact(p: Painter, c: HistoryClock): void {
  const cam = chainCam('scene.intro.h3-contact', c);
  // Reduce motion: one still frame of the payoff (the stars, the gate, the older ship, the small ship arriving).
  const tilt = c.reduced ? 1 : c.progress;
  const vy = Math.round(CONTACT_TILT * tilt);
  const since = c.reduced ? 99 : c.t - LAUNCH_MS / 1000;
  still(
    p,
    'h3-sky',
    cam * 0.1,
    vy,
    (g) => {
      bands(g, NIGHT_SKY);
    },
    CONTACT_TILT,
  );
  layer(p, cam * 0.1, vy, () => {
    stars(p, 19, 190, X0, X1, Y_TOP + 20, 110, c.t, c.reduced, 100);
    moon(p);
  });
  layer(p, cam * 0.5, vy, () => {
    gateRing(p, c);
    elderShip(p, c);
  });
  still(p, 'h3-far', cam * 0.35, vy, (g) => peaks(g, 5, HORIZON - 4, NAVY[1], NAVY[2], HORIZON + 10), CONTACT_TILT);
  const fire = since >= 0;
  still(
    p,
    'h3-ground',
    cam,
    vy,
    (g) => {
      plain(g, 3);
      hill(g, 3);
      forest(g, 29, X0, 50, 180, 200, 3, [[NAVY[1], DUSK[1]], [NAVY[0], NAVY[1]], [NAVY[0], NAVY[1]]]);
    },
    CONTACT_TILT,
  );
  layer(p, cam, vy, () => {
    nightCity(p, c);
    gantry(p, c, fire ? clamp01(1 - since / 3) : 0);
  });
  // The small ship: on the pad, then lifting ahead of the camera, then held in frame while the camera climbs, and at
  // the end rising on toward the gate.
  const padTop = TOWER.y - 2 - ROCKET.length;
  const rise = fire ? ease(clamp01(since / 2.6)) : 0;
  const late = clamp01((tilt - 0.82) / 0.18);
  const sx = c.reduced ? 262 : Math.round(lerp(TOWER.x + 12, 262, ease(clamp01((tilt - 0.15) / 0.8))));
  // Stage y with the camera's tilt added back, so its height on screen is what the curve says.
  const onScreen = c.reduced ? 104 : lerp(padTop + vy, Math.min(padTop + vy, lerp(62, 112, tilt)), rise) - late * 18;
  const sy = Math.round(onScreen - vy);
  layer(p, cam, vy, () => {
    if (fire) {
      // Violet fire and its trail down to the pad, thinning.
      const flick = c.reduced ? 0 : Math.floor(c.t * 14) % 3;
      const fy = sy + ROCKET.length;
      glow(p, sx + 3, fy + 4, 9, 0.4, VIOLET[1]);
      p.rect(sx + 2, fy, 3, 4 + flick, VIOLET[3]);
      p.rect(sx + 3, fy, 1, 6 + flick, VIOLET[4]);
      p.rect(sx + 3, fy + 7 + flick, 1, 2, VIOLET[2]);
      const trailEnd = Math.min(TOWER.y - 4, fy + 120);
      for (let ty = fy + 10, k = 0; ty < trailEnd; ty += 2, k++) if (hash(ty + (c.reduced ? 0 : Math.floor(c.t * 6))) < 0.6 - k * 0.012) p.px(sx + 3 + Math.round(Math.sin(ty * 0.3) * 1), ty, k < 12 ? VIOLET[2] : VIOLET[1]);
      // Smoke at the pad as it lifts.
      if (since < 4) for (let k = 0; k < 5; k++) p.ditherDisc(TOWER.x + 12 + (k - 2) * 7 * clamp01(since), TOWER.y - 4, Math.round(2 + since * 2), 0.5 * (1 - since / 4), STEEL[2]);
    }
    grid(p, ROCKET, ROCKET_KEY, sx, sy);
  });
}

// ---------------------------------------------------------------- h4, the neighbours

/**
 * The human wizard-engineer, facing right, above the bench: a pointed hat with goggles on the band, a long teal coat, a
 * scarf, an open book of sigils held in both hands, and one hand turned up for the stone. The bench hides the rest.
 */
const WIZARD: readonly string[] = [
  '...........oo.......................',
  '..........ohho......................',
  '..........ohHHo.....................',
  '...........ohHo.....................',
  '...........ohHHo....................',
  '...........ohhHHo...................',
  '..........ohhhHHo...................',
  '..........ohhhHHHo..................',
  '.........ohhhhHHHo..................',
  '.........ohhhhHHHHo.................',
  '........ohhhhhHHHHo.................',
  '........ohhhhhHHHHHo................',
  '.......ohhhhhhHHHHHo................',
  '.......obbbbbbbbggggo...............',
  '.......obbbbbbbgGGGgo...............',
  '......ohhhhhhhhhggggHo..............',
  '...ooohhhhhhhhhhhHHHHHooo...........',
  '.oohhhhhhhhhhhhHHHHHHHHHHHoo........',
  'ohhhhhhhhhhhhhHHHHHHHHHHHHHHo.......',
  '.oooooooooooooooooooooooooooo.......',
  '.......orrrrrrrssssssssso...........',
  '......orrrrrrrsssssssssso...........',
  '......orrrrrrssssssssesso...........',
  '......orrrrrrsssssssseessso.........',
  '......orrrrrrssssssssssssso.........',
  '......orrrrrrsSsssssssssso..........',
  '......orrrrrrsSSssssssssso..........',
  '.......orrrrrsSSSsssmmsso...........',
  '.......orrrrroSSSSsssssso...........',
  '........orrrro.oSSSSSSoo............',
  '........orrro...oSSSSo..............',
  '......ooowwwwwwwwwwwwoo.............',
  '....ooCCwwwwWWWWwwwwwccoo...........',
  '...oCCCcwwwwwWWWwwwwcccccoo.........',
  '..oCCCccwwwwwWWwwwwccccccccoo.......',
  '..oCCcccwwwwwWWwwwwccccccccssoo.....',
  '.oCCCccccwwwwWwwwwcccccccdddsSSso...',
  '.oCCccccccwwwWwwwcccccccdoooosSSSo..',
  '.oCCcccccccwwWwwccccccdo....osSSo...',
  '.oCCcccccccccWcccccoooooooooooooo...',
  '.oCCcccccooooooooooooooooooooooo....',
  '.oCCccccopPPpvvppPPpopPPppvvpPPpo...',
  '.oCCccccopPvppvpPPppopPpvpPvppPPpo..',
  '.oCCccccopPpvvpPPpppopPppvvpPPPpo...',
  '.oCCccccopPPppPPpppppPPpppPPPPpo....',
  '.oCCccccosnnnnnnnnnnnnnnnnnnnnso....',
  '.oCCcccccosssoooooooooooooossoo.....',
  '.oCCccccccccSScccccccccccSSco.......',
  '.oCCccccccccccccccccccccccddo.......',
  '.oCCcccccccccccccccccccccdddo.......',
  '.oCCccccccccccccccccccccccddo.......',
  '.oBBBBBBBBBBBBkkBBBBBBBBBBBBo.......',
  '.oCCcccccccccccccccccccccdddo.......',
  '.oCCcccccccccccccccccccccdddo.......',
];
const WIZARD_KEY: Readonly<Record<string, string>> = {
  o: OUTLINE, H: NAVY[2], h: NAVY[3], b: OCHRE[1], g: BRASS[3], G: TEAL[3], r: RUST[0], s: PLUME[3], S: PLUME[2], e: OUTLINE, m: PLUME[1],
  c: TEAL[1], C: TEAL[2], d: TEAL[0], w: OCHRE[3], W: OCHRE[2], B: OCHRE[0], k: BRASS[3], p: OCHRE[4], P: OCHRE[3], v: VIOLET[3], n: RUST[1],
};
/** Where the wizard's turned-up hand is in the grid (the humstone floats over it). */
const WIZARD_HAND: Pt = [31, 33];

/**
 * The Quor engineer, facing left, above the bench, after the game's Quor plate (content/species.json: crystalline, an
 * inner light): a faceted crystal head with a spur, crystal shoulders, a leather apron on straps, one arm out holding
 * an instrument to the engine.
 */
const QUOR_ENGINEER: readonly string[] = [
  '......................o...............',
  '.....................oLo.......o......',
  '....................oLlLo.....oLo.....',
  '...................oLLlQQo...oLQo.....',
  '..................oLLlQQQqo.oLQqo.....',
  '.................oLLlQQQQqqoLQQqo.....',
  '................oLLlQQQQQqqqQQqqo.....',
  '................oLlQQQQQQQqqqQqqo.....',
  '................oLQQQlQQQQQqqqqqo.....',
  '................oLQQlllQQQQqqqqo......',
  '................oLQQQlQQQQQqqqo.......',
  '.................oLQQQQQQQqqqqo.......',
  '..................oLQQQQQQqqqo........',
  '...................oLQQQQqqqo.........',
  '....................ooQQqqoo..........',
  '..............o.......oQqo......o.....',
  '.............oLo...ooLLQQqqoo..oQo....',
  '............oLLQooLLLlQQQQQqqooQqqo...',
  '...........oLLlQQQQQQQQQQQQQqqqqqqqo..',
  '..........oLLlQQQQsQQQQQQQQsqqqqqqqqo.',
  '.........oLLlQQQQQsQQQQQQQQsqqqqqqqqqo',
  '.........oLLQQQQQQsaaaaaaaasqqqqqqqqqo',
  'oooooooooLLQQQQQosAAaaaaaaaasoqqqqqqqo',
  'olLLLLLLLLQQQQQo.osAAaaaaaaaso.oqqqqqo',
  'oLQQQQQQQQQQqqo..osAAaaaaaaaso.oqqqqqo',
  'ooqqqqqqqqqqqo...osAAaaaaaaaso.oqqqqo.',
  '.ooooooooooooo...osAAaaaaaaaso..oqqqo.',
  '.................osAAaaaaaaaso..oqqqo.',
  '.................oAAAaaaaaaaao..oqqqo.',
  '.................oAAAaaaaaaaao..oqLqo.',
  '.................oAAAaaaaaaaao..olqqo.',
  '.................oAAAaaaaaaaao...ooo..',
  '.................oAAAaaaaaaaao........',
  '................oAAAaaaaaaaaaao.......',
  '................oAAAaaaaaaaaaao.......',
  '................oAAAaaaaaaaaaao.......',
  '................oAAAaaaaaaaaaao.......',
  '................oAAAaaaaaaaaaao.......',
];
const QUOR_KEY: Readonly<Record<string, string>> = { o: OUTLINE, q: QUOR[1], Q: QUOR[2], L: QUOR[3], l: QUOR[4], a: OCHRE[1], A: OCHRE[2], s: OCHRE[0] };

/** The shared engine: a brass drum on a stand, a humstone core window, two gauges, pipes to the roof. */
function engine(p: Painter, c: HistoryClock, cx: number, cy: number): void {
  const w = 112;
  const h = 46;
  const l = cx - w / 2;
  const top = cy - h / 2;
  // Pipes to the roof.
  for (const px of [l + 14, l + w - 18]) {
    p.rect(px, Y_TOP, 5, top - Y_TOP, BRASS[1]);
    p.rect(px, Y_TOP, 1, top - Y_TOP, BRASS[3]);
    p.rect(px + 4, Y_TOP, 1, top - Y_TOP, BRASS[0]);
    for (let r = top - 8; r > top - 80; r -= 22) p.rect(px - 1, r, 7, 2, BRASS[2]);
  }
  // Stand.
  p.rect(l + 12, cy + h / 2, 6, 40, STEEL[1]);
  p.rect(l + w - 18, cy + h / 2, 6, 40, STEEL[1]);
  p.rect(l + 12, cy + h / 2, 1, 40, STEEL[2]);
  // The drum: brass bands, lit from above left (rows by height), end caps.
  for (let r = 0; r < h; r++) {
    const k = r / h;
    const colour = k < 0.12 ? BRASS[4] : k < 0.35 ? BRASS[3] : k < 0.7 ? BRASS[2] : k < 0.9 ? BRASS[1] : BRASS[0];
    p.rect(l, top + r, w, 1, colour);
  }
  for (const bx of [l + 4, l + 30, l + w - 34, l + w - 8]) {
    p.rect(bx, top, 4, h, BRASS[1]);
    p.rect(bx, top, 1, h, BRASS[3]);
    for (let r = top + 4; r < top + h - 2; r += 6) p.px(bx + 2, r, BRASS[4]);
  }
  p.rect(l - 3, top + 2, 3, h - 4, BRASS[1]);
  p.rect(l + w, top + 2, 3, h - 4, BRASS[0]);
  // The core window: humstone, breathing.
  const pulse = c.reduced ? 0.6 : 0.6 + Math.sin(c.t * 2.6) * 0.3;
  glow(p, cx, cy, 16, 0.3 * pulse + 0.1, VIOLET[1]);
  p.disc(cx, cy, 11, BRASS[0]);
  p.disc(cx, cy, 9, VIOLET[0]);
  p.ring(cx, cy, 10, BRASS[3], (a) => Math.cos(a + Math.PI * 0.75) > -0.2);
  poly(p, [[cx, cy - 7], [cx + 4, cy - 1], [cx + 2, cy + 6], [cx - 2, cy + 6], [cx - 4, cy - 1]], pulse > 0.75 ? VIOLET[3] : VIOLET[2]);
  poly(p, [[cx, cy - 7], [cx - 4, cy - 1], [cx - 1, cy + 1]], VIOLET[4]);
  p.px(cx - 1, cy - 4, VIOLET[5]);
  // Gauges on top: needles that wander.
  [[l + 22, top - 6, 0], [l + w - 24, top - 6, 1]].forEach(([gx, gy, i]) => {
    p.rect(gx! - 1, gy! + 5, 3, 2, BRASS[1]);
    p.disc(gx!, gy!, 6, BRASS[1]);
    p.disc(gx!, gy!, 5, STEEL[4]);
    p.ring(gx!, gy!, 6, BRASS[3], (a) => Math.cos(a + Math.PI * 0.75) > 0);
    for (let k = 0; k < 5; k++) {
      const a = Math.PI + (k / 4) * Math.PI;
      p.px(gx! + Math.round(Math.cos(a) * 4), gy! + Math.round(Math.sin(a) * 4), k === 4 ? RED[2] : STEEL[1]);
    }
    const wander = c.reduced ? 0.5 : 0.5 + Math.sin(c.t * (1.3 + i! * 0.9) + i!) * 0.25 + (hash(Math.floor(c.t * 4) + i! * 50) - 0.5) * 0.1;
    const a = Math.PI + wander * Math.PI;
    p.dotted(gx!, gy!, gx! + Math.cos(a) * 4, gy! + Math.sin(a) * 4, RED[2], 1);
    p.px(gx!, gy!, OUTLINE);
  });
}

/** The sigil between them over the engine: rings and a star, turning, pulsing with the core. */
function sigil(p: Painter, c: HistoryClock, x: number, y: number): void {
  const turn = c.reduced ? 0 : c.t * 0.6;
  const pulse = c.reduced ? 0.6 : 0.6 + Math.sin(c.t * 2.6) * 0.3;
  glow(p, x, y, 18, 0.18 * pulse, VIOLET[1]);
  p.ring(x, y, 14, VIOLET[2], (a) => Math.floor(((a + Math.PI - turn) / (Math.PI * 2)) * 24) % 4 !== 0);
  p.ring(x, y, 11, pulse > 0.7 ? VIOLET[4] : VIOLET[3]);
  // A triangle turning the other way, and the core it points at.
  for (let k = 0; k < 3; k++) {
    const a1 = turn * -1.5 + (k / 3) * Math.PI * 2 - Math.PI / 2;
    const a2 = a1 + (2 * Math.PI) / 3;
    p.dotted(x + Math.cos(a1) * 10, y + Math.sin(a1) * 10, x + Math.cos(a2) * 10, y + Math.sin(a2) * 10, VIOLET[3], 1);
  }
  p.ring(x, y, 3, VIOLET[2]);
  p.px(x, y, VIOLET[5]);
  for (let k = 0; k < 8; k++) {
    const a = turn + (k / 8) * Math.PI * 2;
    p.px(x + Math.round(Math.cos(a) * 17), y + Math.round(Math.sin(a) * 17), VIOLET[k % 2 ? 2 : 4]);
  }
}

function neighbours(p: Painter, c: HistoryClock): void {
  const drift = c.reduced ? 0 : lerp(-6, 6, c.progress);
  // The workshop's back wall: stone blocks, timber posts, a round window on the night.
  const wx = 112;
  const wy = 54;
  still(p, 'h4-wall', drift * 0.3, 0, (p) => {
    p.rect(X0, Y_TOP, X1 - X0, Y_BOTTOM - Y_TOP, ROCK[0]);
    for (let r = -60, row = 0; r < 200; r += 9, row++)
      for (let bx = X0 + (row % 2) * 8; bx < X1; bx += 16) {
        p.rect(bx, r, 15, 8, ROCK[1]);
        p.rect(bx, r, 15, 1, ROCK[2]);
      }
    // Shade toward the edges and the ceiling.
    for (let k = 0; k < 4; k++) p.dither(0.6 - k * 0.15, ROCK[0], X0, -60 + k * 10, X1 - X0, 10);
    // The round window: stars, and a cross of iron.
    p.disc(wx, wy, 25, BRASS[0]);
    p.disc(wx, wy, 22, NAVY[0]);
    p.ditherDisc(wx, wy, 22, 0.35, NAVY[1]);
    // Shelves on the right: books, jars, a tuning fork.
    for (const sy of [38, 66]) {
      p.rect(332, sy, 84, 3, OCHRE[1]);
      p.rect(332, sy, 84, 1, OCHRE[2]);
      for (let bx = 334; bx < 410; bx += 4) {
        const bh = 8 + Math.round(hash(bx * 3 + sy) * 6);
        const colours = [RUST[2], TEAL[2], OCHRE[2], QUOR[1], GREEN[1]];
        p.rect(bx, sy - bh, 3, bh, colours[Math.floor(hash(bx + sy) * colours.length)]!);
        p.rect(bx, sy - bh, 1, bh, STONE[3]);
      }
    }
    // Timber posts and the beam.
    for (const bx of [24, 446]) {
      p.rect(bx, -100, 10, 400, OCHRE[0]);
      p.rect(bx, -100, 2, 400, OCHRE[1]);
    }
    p.rect(X0, 20, X1 - X0, 8, OCHRE[0]);
    p.rect(X0, 20, X1 - X0, 1, OCHRE[1]);
  });
  // The window's stars twinkle behind its iron.
  layer(p, drift * 0.3, 0, () => {
    stars(p, 31, 22, wx - 15, wx + 15, wy - 15, wy + 15, c.t, c.reduced);
    p.ring(wx, wy, 22, BRASS[2]);
    p.ring(wx, wy, 23, BRASS[1]);
    p.rect(wx - 22, wy - 1, 45, 2, BRASS[1]);
    p.rect(wx - 1, wy - 22, 2, 45, BRASS[1]);
  });
  layer(p, drift * 0.6, 0, () => {
    // A hanging lamp: humstone in a brass cage, swinging a little.
    const sway = c.reduced ? 0 : Math.round(Math.sin(c.t * 0.9) * 2);
    const lx = 172;
    p.dotted(lx, 28, lx + sway, 38, BRASS[1], 1);
    glow(p, lx + sway, 42, 12, 0.2, OCHRE[2]);
    p.rect(lx - 3 + sway, 38, 7, 8, BRASS[1]);
    p.rect(lx - 2 + sway, 39, 5, 6, OCHRE[4]);
    p.rect(lx + sway, 39, 1, 6, BRASS[1]);
  });
  layer(p, drift, 0, () => {
    // Everything sits high: the line's plate covers the lower third of a phone.
    const benchY = 142;
    engine(p, c, 240, 104);
    sigil(p, c, 240, 50);
    // The wizard-engineer on the left, reading to the stone; the Quor on the right, measuring.
    const pulse = c.reduced ? 0.6 : 0.6 + Math.sin(c.t * 2.6) * 0.3;
    const wx = 110;
    const wy = benchY - 50;
    grid(p, WIZARD, WIZARD_KEY, wx, wy);
    // The book's sigils glow; the humstone floats over the turned-up hand.
    glow(p, wx + 20, wy + 43, 10, 0.22 * pulse, VIOLET[1]);
    const bob = c.reduced ? 0 : Math.round(Math.sin(c.t * 2) * 1.5);
    const hx = wx + WIZARD_HAND[0];
    const hy = wy + WIZARD_HAND[1] - 3 + bob;
    glow(p, hx, hy, 7, 0.4, VIOLET[1]);
    poly(p, [[hx, hy - 5], [hx + 3, hy - 1], [hx + 2, hy + 4], [hx - 2, hy + 4], [hx - 3, hy - 1]], VIOLET[3]);
    poly(p, [[hx, hy - 5], [hx - 3, hy - 1], [hx, hy + 1]], VIOLET[4]);
    p.px(hx - 1, hy - 2, VIOLET[5]);
    // Its answer: a thread of light from the stone to the sigil, drawn out and let go.
    const k = (c.t * 0.45) % 1;
    if (c.reduced || k < 0.85) p.dotted(hx + 3, hy - 4, 226, 54, VIOLET[3], 3, 0, c.reduced ? 1 : clamp01(k / 0.4));
    const qx = 306;
    const qy = benchY - 44;
    grid(p, QUOR_ENGINEER, QUOR_KEY, qx, qy);
    // The Quor's inner light drifts through its facets.
    const shine = c.reduced ? 0.4 : (c.t * 0.3) % 1;
    p.px(qx + 20 + Math.round(shine * 5), qy + 4 + Math.round(shine * 6), QUOR[4]);
    p.px(qx + 12 + Math.round(shine * 10), qy + 19, QUOR[4]);
    // Its instrument: a brass tuning fork on a handle with a teal readout, held up to the right-hand gauge.
    const ix = qx - 3;
    const iy = qy + 22;
    p.rect(ix, iy - 8, 2, 10, BRASS[2]);
    p.rect(ix, iy - 8, 1, 10, BRASS[3]);
    p.rect(ix - 3, iy - 16, 1, 8, BRASS[3]);
    p.rect(ix + 3, iy - 16, 1, 8, BRASS[2]);
    p.rect(ix - 3, iy - 9, 7, 1, BRASS[2]);
    p.rect(ix + 5, iy - 7, 8, 6, OUTLINE);
    p.rect(ix + 6, iy - 6, 6, 4, TRACE[0]);
    const read = c.reduced ? 2 : Math.floor(c.t * 3) % 6;
    for (let n = 0; n < 6; n++) p.px(ix + 6 + n, iy - 3 - Math.round(Math.abs(Math.sin((n + read) * 0.9)) * 2), TRACE[2]);
    // The fork rings: the gauge's reading travels to it.
    if (c.reduced || Math.floor(c.t * 2) % 3 !== 0) p.dotted(ix, iy - 17, 268, 74, TRACE[1], 3);
    // Sparks off the engine's seam, now and then.
    if (!c.reduced) {
      const sp = (c.t * 0.7) % 1;
      if (sp < 0.3) for (let n = 0; n < 5; n++) p.px(212 + n * 3 - Math.round(sp * 12 * (n - 2)), 126 - Math.round(sp * 26) + n, n % 2 ? FLAME[2] : FLAME[3]);
    }
    // The bench in front, with tools; it hides everything below.
    p.rect(X0, benchY, X1 - X0, Y_BOTTOM - benchY, OCHRE[0]);
    p.rect(X0, benchY, X1 - X0, 3, OCHRE[2]);
    p.rect(X0, benchY, X1 - X0, 1, OCHRE[3]);
    p.rect(X0, benchY + 3, X1 - X0, 1, OCHRE[1]);
    for (let r = benchY + 8; r < Y_BOTTOM; r += 7) p.rect(X0, r, X1 - X0, 1, BRASS[0]);
    // Drawers along its front, brass pulls, and a sheet of engine drawings hanging over the edge.
    for (let dx = -40; dx < 540; dx += 58) {
      p.rect(dx, benchY + 10, 52, 22, OCHRE[1]);
      p.rect(dx, benchY + 10, 52, 1, OCHRE[2]);
      p.rect(dx, benchY + 31, 52, 1, BRASS[0]);
      p.rect(dx + 23, benchY + 19, 6, 2, BRASS[3]);
      p.px(dx + 23, benchY + 19, BRASS[4]);
    }
    p.rect(206, benchY + 1, 56, 26, TRACE[0]);
    p.rect(206, benchY + 1, 56, 1, TRACE[1]);
    p.ring(234, benchY + 13, 8, TRACE[2]);
    p.ring(234, benchY + 13, 4, TRACE[1]);
    p.dotted(214, benchY + 22, 254, benchY + 4, TRACE[1], 2);
    p.rect(214, benchY + 5, 10, 1, TRACE[2]);
    p.rect(244, benchY + 21, 12, 1, TRACE[2]);
    // Tools on it: a wrench, a hammer, a coil of wire, a candle stub.
    p.rect(176, benchY - 2, 10, 2, STEEL[2]);
    p.rect(176, benchY - 3, 2, 1, STEEL[3]);
    p.rect(296, benchY - 4, 2, 4, OCHRE[1]);
    p.rect(293, benchY - 6, 8, 2, STEEL[1]);
    p.ring(80, benchY - 3, 2, BRASS[2]);
    p.rect(400, benchY - 7, 3, 7, OCHRE[4]);
    p.px(401, benchY - 9, c.reduced || Math.floor(c.t * 5) % 3 ? FLAME[2] : FLAME[3]);
  });
}

// ---------------------------------------------------------------- entry

/** Draw a montage scene by id (the live-drawn stand-in; `drawBeat` tries a bespoke painting first). */
export function drawHistory(p: Painter, id: HistoryScene, c: HistoryClock): void {
  switch (id) {
    case 'scene.intro.h1-homeworld':
      homeworld(p, c);
      return;
    case 'scene.intro.h2-workshops':
      workshops(p, c);
      return;
    case 'scene.intro.h3-contact':
      contact(p, c);
      return;
    case 'scene.intro.h4-neighbours':
      neighbours(p, c);
      return;
  }
}
