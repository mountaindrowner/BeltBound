import type { Painter } from './cinematic.ts';
import { drawHistory, isHistoryScene } from './intro-history.ts';
import { drawPiece, type IntroFlier } from './intro-magic.ts';
import { paintedMotion } from './intro-painted.ts';
import { CALLOUT_MS, GATE_FAILS_MS, STAMP_MS } from './intro-script.ts';

/**
 * The title screen's living background and the story intro's scenes
 * (ticket M5-INTRO-01). Each scene is composed live from the game's own
 * candidate art (background layers, the sprite atlas) with parallax and slow
 * camera moves; when the art pipeline has compiled a bespoke image for the
 * scene id, that image is shown instead, framed by the same starfield.
 * Presentation only: nothing here reads or changes game state.
 */

export interface SceneClock {
  /** Seconds since the scene started (keeps running for loops and twinkles). */
  readonly t: number;
  /** 0..1 along the beat's camera move (0.5 with Reduce motion). */
  readonly progress: number;
  readonly reduced: boolean;
}

/** The eight systems of the Reach as the content describes them (map position 0..1, star ramp), and their lanes. */
export interface ReachChart {
  readonly systems: readonly { readonly name: string; readonly x: number; readonly y: number; readonly star: string; readonly home: boolean }[];
  readonly links: readonly (readonly [number, number])[];
}

/** Something the HTML layer labels on top of the canvas, in logical pixels. */
export interface Callout {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly text: string;
  readonly side: 'above' | 'below' | 'right' | 'left' | 'tag';
}

const NAVY0 = '#080D19';
const NAVY1 = '#152137';
const NAVY2 = '#253651';
const NAVY3 = '#435A73';
const STEEL3 = '#A7BBC4';
const OCHRE3 = '#E2AD58';
const OCHRE4 = '#FFE1A0';
const TEAL3 = '#74C5B3';
const TEAL4 = '#C2F1DA';
const SEAM = ['#3F6FD8', '#7FB4FF', '#D6ECFF'] as const;
const PALE = ['#5E6470', '#8D94A0', '#BFC5CC', '#E6E9EA'] as const;
const RED = ['#512636', '#883A47', '#C35454', '#EF8269'] as const;

/** Dark, mid and bright of each star ramp (palette.json). */
const STAR: Readonly<Record<string, readonly [string, string, string]>> = {
  'industrial-ochre': ['#81502E', '#E2AD58', '#FFE1A0'],
  'hazard-red': ['#883A47', '#EF8269', '#FFD6A8'],
  'quor-violet': ['#59458A', '#BBA5E5', '#F1D9FF'],
  'vela-alloy': ['#6F8096', '#DCE5EA', '#FFFFFF'],
  'coolant-teal': ['#235F67', '#74C5B3', '#C2F1DA'],
  'organic-green': ['#41634A', '#A8C56A', '#E2E7A0'],
  'meridian-seam': ['#3F6FD8', '#7FB4FF', '#D6ECFF'],
};

/** Deterministic hash in 0..1 (presentation only; the game's randomness never comes from here). */
function hash(n: number): number {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp01 = (t: number): number => Math.max(0, Math.min(1, t));

/** Backdrop, three parallax star/dust layers from a sector background set, and a few twinkling stars. */
function space(p: Painter, set: string, camX: number, camY: number, t: number, reduced: boolean, backdrop = NAVY0): void {
  p.fill(backdrop);
  p.tile(`bg.${set}.stars-far`, camX * 0.08, camY * 0.08);
  if (!p.tile(`bg.${set}.dust`, camX * 0.2, camY * 0.2)) p.tile(`bg.${set}.static`, camX * 0.2, camY * 0.2);
  p.tile(`bg.${set}.stars-near`, camX * 0.4, camY * 0.4);
  twinkles(p, set.length * 31, 18, t, camX * 0.3, reduced);
}

function twinkles(p: Painter, seed: number, count: number, t: number, camX: number, reduced: boolean): void {
  for (let i = 0; i < count; i++) {
    const x = (((hash(seed + i * 7) * (p.w + 80) - camX) % (p.w + 80)) + p.w + 80) % (p.w + 80) - 40;
    const y = hash(seed + i * 13) * p.h;
    const phase = reduced ? 0.6 : (t * (0.25 + hash(seed + i) * 0.5) + hash(seed + i * 3)) % 1;
    if (phase < 0.35) continue;
    const bright = phase > 0.8;
    p.px(x, y, bright ? '#FFF6D8' : STEEL3);
    if (bright && phase > 0.9) {
      p.px(x - 1, y, NAVY3);
      p.px(x + 1, y, NAVY3);
      p.px(x, y - 1, NAVY3);
      p.px(x, y + 1, NAVY3);
    }
  }
}

/**
 * A ship by its pivot with its exhaust flames on the registry's exhaust anchors (quarter turns only), wearing its hull's
 * signature magic piece (Magitech R2b, src/render/intro-magic.ts) in the look of `who` flies it: the far half under the
 * hull, the near half over it, on the scene's clock (the still frame under Reduce motion), darkened with the hull.
 */
function ship(p: Painter, id: string, x: number, y: number, quarter: number, c: SceneClock, thrust: number, shade = 0, who: IntroFlier = 'ours', seed = 0): void {
  const t = c.t;
  const meta = p.assets.registry.sprites[id];
  if (thrust > 0 && meta) {
    const fx = meta.exhaustFx ?? 'fx.exhaust.small';
    const frame = Math.min(2, Math.max(0, Math.floor(thrust * 2.2 + (Math.floor(t * 15) % 2 ? 0.45 : 0))));
    for (const a of meta.anchors) {
      if (a.type !== 'exhaust') continue;
      const q = ((quarter % 4) + 4) % 4;
      const [ox, oy] = q === 0 ? [a.x, a.y] : q === 1 ? [-a.y, a.x] : q === 2 ? [-a.x, -a.y] : [a.y, -a.x];
      p.spriteAt(`${fx}-${frame}`, x + ox, y + oy, quarter);
    }
  }
  const shown = p.frame(id) !== undefined;
  if (shown) drawPiece(p, id, 'far', x, y, quarter, t, c.reduced, who, seed, shade);
  p.spriteAt(id, x, y, quarter, shade);
  if (shown) drawPiece(p, id, 'near', x, y, quarter, t, c.reduced, who, seed, shade);
}

/** Ochre corner brackets around a box (the transit beat's call-outs). */
function brackets(p: Painter, x: number, y: number, w: number, h: number, colour: string): void {
  const l = 4;
  for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]] as const) {
    p.rect(Math.min(cx, cx + dx * l), cy, l, 1, colour);
    p.rect(cx, Math.min(cy, cy + dy * l), 1, l, colour);
  }
}

/** Rocks scattered over a strip wider than the view, drifting with a parallax factor. */
function rockField(p: Painter, seed: number, count: number, camX: number, parallax: number, y0: number, y1: number, shade: number, kinds: readonly string[], left = 0): void {
  const span = p.w - left + 160;
  for (let i = 0; i < count; i++) {
    const kind = kinds[Math.floor(hash(seed + i * 5) * kinds.length)]!;
    const x = left + ((((hash(seed + i * 11) * span - camX * parallax) % span) + span) % span) - 80;
    const y = lerp(y0, y1, hash(seed + i * 17));
    p.sprite(kind, x, y, Math.floor(hash(seed + i * 23) * 4), shade);
  }
}

/** Where a bespoke scene image sits on screen this frame (logical pixels). */
interface Placed {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/**
 * Per-scene framing for the bespoke images (M5-ART-01). `dy` moves the image up or down from centre (the
 * transit Kestrel is lifted clear of the text plate); `backdrop: 'dark'` frames an interior with plain dark
 * instead of the starfield. Images taller than the view drift through their overflow over the beat, unless `top`
 * holds them still with their top edge at the view's top.
 */
const FRAMING: Readonly<Record<string, { readonly dy?: number; readonly backdrop?: 'space' | 'dark'; readonly top?: boolean }>> = {
  'scene.intro.04-transit': { dy: -36 },
  'scene.intro.05-void': { backdrop: 'dark' },
  // The montage paintings (M7-INTRO-MONTAGE-2): framed in plain dark (a landscape's edge never meets space) and held
  // still, top edge up, so h1, h2 and h3 line up to the pixel through the dissolves and the tower's roof point and
  // the chimneys stay in view; the text plate covers only fields or the bench. Their motion is the cinemagraph parts.
  'scene.intro.h1-homeworld': { backdrop: 'dark', top: true },
  'scene.intro.h2-workshops': { backdrop: 'dark', top: true },
  'scene.intro.h3-contact': { backdrop: 'dark', top: true },
  'scene.intro.h4-neighbours': { backdrop: 'dark', top: true },
};

/**
 * The story intro's film frame (M7-INTRO-LAYOUT, `filmFit` in src/render/film-fit.ts): where the picture's top-left goes
 * in the view, in logical pixels, when the whole painting is shown above the text band. Without one, the painting is
 * centred in the view and framed by `FRAMING` (the cover fit, where the plate lies over its lower part).
 */
export interface FilmFrame {
  readonly x: number;
  readonly y: number;
}

/** Bespoke art when the pipeline has it: the image framed by the starfield (or dark), dithered edges, an optional parallax foreground. */
function bespoke(p: Painter, id: string, set: string, c: SceneClock, film?: FilmFrame): Placed | null {
  const img = p.assets.scenes.get(id);
  if (!img) return null;
  const framing = FRAMING[id] ?? {};
  if (framing.backdrop === 'dark') p.fill(NAVY0);
  else space(p, set, c.progress * 20, 0, c.t, c.reduced);
  // In the film frame the picture sits whole where the fit put it (no lift, no drift: the plate is below it). Otherwise
  // a slow vertical drift through whatever the view cannot show (none on screens taller than the art).
  const overflow = Math.max(0, img.height - p.h);
  const pan = framing.top ? overflow / 2 : Math.round(lerp(overflow / 2, -overflow / 2, c.reduced ? 0.5 : c.progress));
  const dy = (framing.dy ?? 0) + pan;
  const x0 = film ? Math.round(film.x) : Math.round((p.w - img.width) / 2);
  const y0 = film ? Math.round(film.y) : Math.round((p.h - img.height) / 2 + dy);
  p.ctx.drawImage(img, x0, y0);
  // Blend every image edge that falls inside the view into the surrounding field, in four dither steps.
  for (let k = 0; k < 4; k++) {
    const a = 0.75 - k * 0.2;
    if (x0 > 0) p.dither(a, NAVY0, x0 + k * 2, y0, 2, img.height);
    if (x0 + img.width < p.w) p.dither(a, NAVY0, x0 + img.width - (k + 1) * 2, y0, 2, img.height);
    if (y0 > 0) p.dither(a, NAVY0, x0, y0 + k * 2, img.width, 2);
    if (y0 + img.height < p.h) p.dither(a, NAVY0, x0, y0 + img.height - (k + 1) * 2, img.width, 2);
  }
  const fg = p.assets.scenes.get(`${id}.fg`);
  if (fg) p.ctx.drawImage(fg, Math.round(x0 + (img.width - fg.width) / 2 + lerp(8, -8, c.progress)), Math.round(y0 + (img.height - fg.height) / 2));
  return { x: x0, y: y0, w: img.width, h: img.height };
}

/** The bespoke Meridian yard's gate ring (image pixels): its centre and the radius the failure darkens (the dial included). */
export const GATE_ART = { x: 288, y: 108, r: 74 } as const;

/** The bespoke Meridian yard as the gates fail: the lights stutter, then the gate and the yard go dark in dither steps. */
function gateFailsOver(p: Painter, at: Placed, c: SceneClock): void {
  const since = c.t - GATE_FAILS_MS / 1000;
  if (since < 0) return;
  const flicker = !c.reduced && since < 0.9 && hash(Math.floor(c.t * 16)) > 0.45;
  if (flicker) return;
  const fade = c.reduced ? 1 : clamp01(since / 1.2);
  // The gate ring (M7-ART-01 painting: humstone segments in a steel frame, inside a tick-mark dial) is centred at about
  // (288, 108) in the image, the frame's outer edge at radius 67 and the dial at 73: it goes darker than the yard around it.
  // The painting already shows the first cracks and dark segments; this is the moment the rest goes out.
  const R = GATE_ART.r;
  const level = Math.round(fade * 10);
  if (level > 0) p.blit(p.cached(`gate-out-${R}-${level}`, R * 2 + 1, R * 2 + 1, (g) => g.ditherDisc(R, R, R, level / 16, NAVY0)), at.x + GATE_ART.x - R, at.y + GATE_ART.y - R);
  p.dither(fade * 0.4, NAVY0, at.x, at.y, at.w, at.h);
}

/**
 * The bespoke transit image's Kestrel (image pixels): its hull, the claim transponder on the core, PIP's dome. Measured
 * on the M7-ART-01 painting (violet fire, a faint hex Arcshell around the ship, which the brackets leave outside: they
 * frame the hull, fork tips to nozzles).
 */
export const TRANSIT_ART = { hull: [190, 130, 133, 104], transponder: [262, 186], dome: [236, 162] } as const;

/**
 * Signature pieces on ships painted into the bespoke images (Magitech R2b; owner, 2026-12-07): image pixels of the hull
 * pivot the piece is placed by, the sprite whose piece it wears, its quarter turn and look, and the painted hull's box.
 * The piece is the in-flight one at 1x, unscaled; only a piece with no far half can go on a painting (nothing can pass
 * behind painted pixels). The transit Kestrel's shard floats between its tool forks with its cradle on the dome's rim:
 * the M7-ART-01 painting draws the violet fire and the Arcshell but no crystal on the hull, so the shard is the one
 * magic piece laid over it (re-checked on that painting; the ship sits where it did). The title key art's Kestrel is left
 * bare (owner, 2026-12-07: no shard on the title-screen Kestrel).
 */
export interface PaintedPiece {
  readonly sprite: string;
  readonly x: number;
  readonly y: number;
  readonly quarter: number;
  readonly who: IntroFlier;
  readonly hull: readonly [number, number, number, number];
}

export const PAINTED_PIECES: Readonly<Record<string, PaintedPiece>> = {
  'scene.intro.04-transit': { sprite: 'ship.kestrel.base', x: 222, y: 170, quarter: 0, who: 'ours', hull: TRANSIT_ART.hull },
};

/** A painted ship's piece over the bespoke image placed at `at`, on the scene's clock (the still under Reduce motion). */
function paintedPiece(p: Painter, id: string, at: Placed, c: SceneClock): void {
  const piece = PAINTED_PIECES[id];
  if (!piece) return;
  drawPiece(p, piece.sprite, 'near', at.x + piece.x, at.y + piece.y, piece.quarter, c.t, c.reduced, piece.who);
}

/** The transit call-outs pinned to the Kestrel in the bespoke image, one at a time, as on the procedural scene. */
function transitCallouts(p: Painter, at: Placed, c: SceneClock): Callout[] {
  const out: Callout[] = [];
  const ms = c.t * 1000;
  const [hx, hy, hw, hh] = TRANSIT_ART.hull;
  if (ms >= CALLOUT_MS[0]!) {
    brackets(p, at.x + hx, at.y + hy, hw, hh, OCHRE3);
    out.push({ id: 'kestrel', x: at.x + hx, y: at.y + hy - 2, text: 'Kestrel survey-miner · worn', side: 'above' });
  }
  if (ms >= CALLOUT_MS[1]!) {
    const on = c.reduced || Math.floor(c.t * 2.5) % 2 === 0;
    const tx = at.x + TRANSIT_ART.transponder[0];
    const ty = at.y + TRANSIT_ART.transponder[1];
    p.rect(tx - 1, ty - 1, 3, 3, on ? OCHRE4 : '#81502E');
    p.dotted(tx, ty, at.x + 150, at.y + 150, OCHRE3, 2);
    out.push({ id: 'transponder', x: at.x + 40, y: at.y + 150, text: 'Claim transponder · dormant', side: 'above' });
  }
  if (ms >= CALLOUT_MS[2]!) {
    const px = at.x + TRANSIT_ART.dome[0];
    const py = at.y + TRANSIT_ART.dome[1];
    p.rect(px - 1, py - 1, 3, 3, Math.floor(c.t * 4) % 2 === 0 || c.reduced ? TEAL4 : TEAL3);
    p.dotted(px, py, at.x + 330, at.y + 150, TEAL3, 2);
    out.push({ id: 'pip', x: at.x + 332, y: at.y + 150, text: 'PIP · navigation assistant', side: 'right' });
  }
  return out;
}

// ---------------------------------------------------------------- title

/** The title's living background: the amber belt, the ringed giant, Dock Nine, and a Kestrel passing now and then. */
export function drawTitle(p: Painter, c: SceneClock): void {
  if (titleKeyart(p, c)) {
    leftShade(p);
    return;
  }
  const cam = c.reduced ? 0 : c.t * 3;
  space(p, 'anchor', cam, 0, c.t, c.reduced);
  const gx = p.w * 0.66 - cam * 0.05;
  p.layer('bg.anchor.ring-giant', gx, p.h * 0.34);
  // Dock Nine far off below the giant; a lit dock light blinking.
  const sx = p.w * 0.88 - cam * 0.12;
  p.sprite('station.union.dock-nine', sx, p.h * 0.7, 0, 0.35);
  if (c.reduced || Math.floor(c.t * 1.5) % 2 === 0) p.px(sx, p.h * 0.7 + 46, OCHRE4);
  rockField(p, 71, 7, cam, 0.35, p.h * 0.55, p.h * 0.98, 0.25, ['asteroid.ferrite.medium', 'asteroid.silicate.small', 'asteroid.ferrite.small', 'asteroid.ice.small'], p.w * 0.42);
  // A Kestrel crosses every 18 seconds, lower right to upper left of the giant's orbit.
  if (!c.reduced) {
    const phase = (c.t + 6) % 18;
    if (phase < 9) {
      const k = phase / 9;
      ship(p, 'ship.kestrel.base', lerp(-40, p.w + 40, k), lerp(p.h * 0.8, p.h * 0.62, k), 1, c, 0.8);
    }
  } else {
    ship(p, 'ship.kestrel.base', p.w * 0.72, p.h * 0.74, 1, c, 0);
  }
  rockField(p, 113, 3, cam, 1.1, p.h * 0.92, p.h * 1.08, 0.55, ['asteroid.ferrite.large', 'asteroid.silicate.medium'], p.w * 0.45);
  leftShade(p);
}

/**
 * The bespoke title key art (M5-ART-02), when the pipeline has it. Pinned to the view's top-right corner so the
 * giant and its ring run off the screen edges instead of ending at a picture frame, on the plain navy its sky was
 * cleaned to (no starfield tiles, which would show the image's edges), with a few twinkles where the view is
 * wider or taller than the art. Short screens crop the bottom rows. The empty left side of the art lies under
 * the menu. Presentation only.
 */
function titleKeyart(p: Painter, c: SceneClock): boolean {
  const id = 'scene.title.keyart';
  const img = p.assets.scenes.get(id);
  if (!img) return false;
  p.fill(NAVY0);
  twinkles(p, 977, 22, c.t, 0, c.reduced);
  const x0 = p.w - img.width;
  p.ctx.drawImage(img, x0, 0);
  for (let k = 0; k < 4; k++) if (x0 > 0) p.dither(0.75 - k * 0.2, NAVY0, x0 + k * 2, 0, 2, img.height);
  // The belt fades into the dark along the lowest visible rows, so it never ends on a cut edge and the version
  // line in the bottom-right corner sits on calm space whatever the screen height.
  const bottom = Math.min(img.height, p.h);
  const fade = [1, 1, 1, 1, 1, 1, 1, 0.92, 0.86, 0.78, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1];
  fade.forEach((a, k) => p.dither(a, NAVY0, x0, bottom - (k + 1) * 2, img.width, 2));
  return true;
}

/** The menu side of the title: a dithered shade over the left third so text sits on calm dark space. */
function leftShade(p: Painter): void {
  const band = Math.max(8, Math.round(p.w * 0.06));
  const steps = [0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1];
  for (let i = 0; i < steps.length; i++) p.dither(steps[i]!, NAVY0, i * band, 0, band, p.h);
}

// ---------------------------------------------------------------- the story

/**
 * One beat of the story. `film` places a painting in the film frame (M7-INTRO-LAYOUT); its overlays (moving parts, the
 * gate failure, the transit call-outs) follow the painting wherever it is placed. The live-drawn fallbacks and the PIP
 * hand-off fill the view as before.
 */
export function drawBeat(p: Painter, id: string, c: SceneClock, chart: ReachChart, film?: FilmFrame): Callout[] {
  const set = { 'scene.intro.h3-contact': 'hollow', 'scene.intro.01-reach': 'hollow', 'scene.intro.02-meridian': 'armada', 'scene.intro.03-rim': 'shale', 'scene.intro.04-transit': 'anchor', 'scene.intro.05-void': 'anchor' }[id] ?? 'anchor';
  const placed = id === 'scene.intro.06-pip' ? null : bespoke(p, id, set, c, film);
  if (placed) {
    paintedPiece(p, id, placed, c);
    paintedMotion(p, id, placed, c);
    if (id === 'scene.intro.02-meridian') gateFailsOver(p, placed, c);
    if (id === 'scene.intro.04-transit') return transitCallouts(p, placed, c);
    return id === 'scene.intro.05-void' ? voidStamp(c) : [];
  }
  // The public-history montage's live-drawn scenes (src/render/intro-history.ts): the fallback when a painting is missing.
  if (isHistoryScene(id)) {
    drawHistory(p, id, c);
    return [];
  }
  switch (id) {
    case 'scene.intro.01-reach':
      return reach(p, c, chart);
    case 'scene.intro.02-meridian':
      meridian(p, c);
      return [];
    case 'scene.intro.03-rim':
      rim(p, c);
      return [];
    case 'scene.intro.04-transit':
      return transit(p, c);
    case 'scene.intro.05-void':
      voidScene(p, c);
      return voidStamp(c);
    default:
      pip(p, c);
      return [];
  }
}

/** 1. The Reach as a chart: eight stars, lanes drawn in one by one, broken in the middle, packets that never arrive. */
function reach(p: Painter, c: SceneClock, chart: ReachChart): Callout[] {
  const cam = lerp(-22, 22, c.progress);
  space(p, 'hollow', cam * 2, 0, c.t, c.reduced);
  const span = p.w * 0.86;
  const pos = (s: { x: number; y: number }): [number, number] => [Math.round(p.w / 2 + (s.x - 0.52) * span - cam), Math.round(p.h * 0.1 + s.y * p.h * 0.6)];
  const out: Callout[] = [];
  chart.links.forEach(([a, b], i) => {
    const [x1, y1] = pos(chart.systems[a]!);
    const [x2, y2] = pos(chart.systems[b]!);
    const shown = c.reduced ? 1 : clamp01((c.t - 0.6 - i * 0.22) / 0.7);
    if (shown <= 0) return;
    const broken = hash(i + 5) < 0.6;
    if (!broken) {
      p.dotted(x1, y1, x2, y2, NAVY3, 3, 0, shown);
      return;
    }
    const gap = 0.38 + hash(i) * 0.2;
    p.dotted(x1, y1, x2, y2, NAVY3, 3, 0, Math.min(shown, gap));
    if (shown > gap + 0.12) p.dotted(x1, y1, x2, y2, NAVY3, 3, gap + 0.12, shown);
    // The break itself: two dim red ends.
    if (shown > gap) {
      p.px(lerp(x1, x2, gap), lerp(y1, y2, gap), RED[2]);
      if (shown > gap + 0.12) p.px(lerp(x1, x2, gap + 0.12), lerp(y1, y2, gap + 0.12), RED[1]);
    }
    // A packet runs out from the star and dies at the break.
    if (!c.reduced && shown >= 1) {
      const k = ((c.t * 0.35 + hash(i + 9)) % 1) * gap;
      p.px(lerp(x1, x2, k), lerp(y1, y2, k), SEAM[1]);
    }
  });
  chart.systems.forEach((s, i) => {
    const [x, y] = pos(s);
    const [dark, mid, bright] = STAR[s.star] ?? STAR['vela-alloy']!;
    const appear = c.reduced ? 1 : clamp01((c.t - i * 0.12) / 0.5);
    if (appear <= 0) return;
    p.ditherDisc(x, y, 9, 0.2 * appear, dark);
    p.ditherDisc(x, y, 5, 0.5 * appear, dark);
    p.disc(x, y, 3, dark);
    p.disc(x, y, 2, mid);
    p.rect(x - 1, y - 1, 2, 2, bright);
    const pulse = c.reduced ? 0 : (c.t * 0.8 + i * 0.37) % 1;
    if (pulse < 0.18) {
      p.px(x, y - 5, mid);
      p.px(x, y + 5, mid);
      p.px(x - 5, y, mid);
      p.px(x + 5, y, mid);
    }
    if (s.home) p.ring(x, y, 11, OCHRE3, (a) => Math.floor(((a + Math.PI) / (Math.PI * 2)) * 20) % 2 === 0);
    if (appear >= 1 && (c.reduced || c.t > 1.4 + i * 0.15)) out.push({ id: `sys-${i}`, x, y: y + 9, text: s.name, side: 'tag' });
  });
  return out;
}

/** 2. A Meridian gate at its yard: the field rippling, then the failure; the hulls' lights go out. */
function meridian(p: Painter, c: SceneClock): void {
  const cam = lerp(-24, 24, c.progress);
  space(p, 'armada', cam, 0, c.t, c.reduced, '#0E0F1C');
  p.layer('bg.armada.far-frame', p.w * 0.18 - cam * 0.15, p.h * 0.2);
  p.layer('bg.armada.arches', p.w * 0.5 - cam * 0.3, p.h * 0.9);
  const failAt = GATE_FAILS_MS / 1000;
  const since = c.t - failAt;
  const failed = since >= 0;
  const flicker = !c.reduced && since >= 0 && since < 0.9 && hash(Math.floor(c.t * 16)) > 0.45;
  const live = !failed || flicker;
  const gx = Math.round(p.w * 0.5 - cam * 0.6);
  const gy = Math.round(p.h * 0.38);
  const R = 52;
  const shade = failed ? clamp01(since / 1.2) * 0.55 : 0;
  // Hulls of the Combine at their berths.
  ship(p, 'hull.meridian.meridian-one', gx - 150, gy + 30, 1, c, 0, shade, 'civilian', 0);
  ship(p, 'hull.meridian.reliquary', gx + 140, gy - 30, 3, c, 0, shade, 'civilian', 1700);
  // The field inside the ring.
  if (live) {
    const glow = p.cached('gate-field', R * 2, R * 2, (g) => {
      g.ditherDisc(R, R, R - 5, 0.12, SEAM[0]);
      g.ditherDisc(R, R, R - 24, 0.12, SEAM[1]);
    });
    p.blit(glow, gx - R, gy - R);
    for (let k = 0; k < 4; k++) {
      const r = Math.round(((c.reduced ? k * 12 : c.t * 14 + k * 12) % (R - 6)) + 2);
      p.ring(gx, gy, r, SEAM[k % 2 === 0 ? 0 : 1]);
    }
    p.disc(gx, gy, 2, SEAM[2]);
  }
  // The ring: thick, lit from the upper left (palette steps by angle and depth), drawn once.
  const ring = p.cached('gate-ring', R * 2 + 10, R * 2 + 10, (g) =>
    g.annulus(R + 5, R + 5, R - 4, R + 4, (a, d) => {
      const light = Math.cos(a + Math.PI * 0.75); // 1 at the upper left, -1 at the lower right
      if (d < R - 3 || d > R + 3.5) return light > 0.3 ? PALE[1] : NAVY2;
      return light > 0.55 ? PALE[3] : light > 0.1 ? PALE[2] : light > -0.5 ? PALE[1] : PALE[0];
    }),
  );
  p.blit(ring, gx - R - 5, gy - R - 5);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = gx + Math.cos(a) * R;
    const y = gy + Math.sin(a) * R;
    p.rect(x - 3, y - 3, 6, 6, '#26313E');
    p.rect(x - 3, y - 3, 5, 1, PALE[2]);
    const lamp = live ? SEAM[1] : failed && since < 1.6 && !c.reduced && Math.floor(c.t * 6) % 2 === 0 ? RED[3] : RED[0];
    p.rect(x - 1, y - 1, 2, 2, lamp);
  }
  // Sparks thrown off as it fails.
  if (failed && !c.reduced) {
    for (let i = 0; i < 26; i++) {
      const a = hash(i * 3) * Math.PI * 2;
      const d = R + since * (10 + hash(i) * 30);
      if (since > 2.5 + hash(i * 7) * 2) continue;
      p.px(gx + Math.cos(a) * d, gy + Math.sin(a) * d, hash(i * 11) > 0.5 ? OCHRE3 : STEEL3);
    }
  }
}

/** 3. The rim today: a hauler and a raider on its tail, salvage at a wreck, Freeport far off, something from deep space. */
function rim(p: Painter, c: SceneClock): void {
  const cam = lerp(30, -40, c.progress);
  space(p, 'shale', cam, 0, c.t, c.reduced);
  p.layer('bg.shale.blue-giant', p.w * 0.16 - cam * 0.1, p.h * 0.3);
  p.sprite('station.compact.freeport', p.w * 0.9 - cam * 0.25, p.h * 0.4, 0, 0.55);
  rockField(p, 7, 11, cam, 0.5, p.h * 0.45, p.h * 0.95, 0.15, ['asteroid.silicate.small', 'asteroid.silicate.medium', 'asteroid.quartz.small', 'asteroid.ferrite.small', 'asteroid.carbon.medium']);
  // Salvage crew at a dead hull.
  const wx = p.w * 0.46 - cam * 0.6;
  const wy = p.h * 0.56;
  p.sprite('hull.helix.tern', wx, wy, 2, 0.6);
  ship(p, 'hull.union.burro', wx - 34, wy + 6, 1, c, 0.25, 0, 'civilian', 900);
  if (!c.reduced && Math.floor(c.t * 3) % 3 === 0) p.rect(wx - 20, wy + 4, 8, 1, OCHRE4);
  // Something drifting in from deep space, late and slow.
  const drift = c.reduced ? 0.6 : clamp01((c.t - 2) / 8);
  if (drift > 0) {
    const jx = p.w * 0.7 - cam * 0.7;
    const jy = lerp(p.h + 40, p.h * 0.46, drift) + (c.reduced ? 0 : Math.round(Math.sin(c.t * 1.3) * 2));
    p.sprite('hull.ool.jellyjar', jx, jy, 0, 0.35);
  }
  // A hauler crossing, a raider closing on it.
  const k = c.reduced ? 0.5 : clamp01(c.t / 11);
  const hx = lerp(-50, p.w * 0.75, k) - cam * 0.8;
  ship(p, 'hull.union.mule', hx, p.h * 0.22, 1, c, 0.6, 0, 'civilian', 2300);
  ship(p, 'hull.ragline.jackal', hx - 90 + k * 30, p.h * 0.28, 1, c, 1, 0, 'red', 3100);
  rockField(p, 19, 3, cam, 1.4, p.h * 0.9, p.h * 1.05, 0.6, ['asteroid.ferrite.large', 'asteroid.carbon.large']);
}

/** 4. In the lane: star streaks, the Kestrel, and what Calloway gave you, one call-out at a time. */
function transit(p: Painter, c: SceneClock): Callout[] {
  p.fill(NAVY0);
  // Tunnel walls: dithered bands with a scrolling seam line.
  const wall = Math.round(p.h * 0.16);
  p.dither(0.25, '#1B1D33', 0, 0, p.w, wall);
  p.dither(0.25, '#1B1D33', 0, p.h - wall, p.w, wall);
  const scroll = c.reduced ? 0 : c.t * 140;
  for (let x = -((scroll % 12) + 12); x < p.w; x += 12) {
    p.rect(x, wall, 6, 1, SEAM[0]);
    p.rect(x + 6, p.h - wall, 6, 1, SEAM[0]);
  }
  const lanes = [
    { n: 34, speed: 60, len: 3, colour: NAVY3 },
    { n: 22, speed: 150, len: 8, colour: STEEL3 },
    { n: 10, speed: 320, len: 18, colour: SEAM[2] },
  ];
  lanes.forEach((l, d) => {
    for (let i = 0; i < l.n; i++) {
      const span = p.w + 60;
      const x = ((((hash(d * 100 + i) * span - (c.reduced ? 0 : c.t * l.speed)) % span) + span) % span) - 30;
      const y = wall + 3 + hash(d * 100 + i + 50) * (p.h - wall * 2 - 6);
      p.rect(x, y, c.reduced ? 1 : l.len, 1, l.colour);
    }
  });
  const bob = c.reduced ? 0 : Math.round(Math.sin(c.t * 1.6));
  const sx = Math.round(p.w * 0.5);
  const sy = Math.round(p.h * 0.44) + bob;
  ship(p, 'ship.kestrel.base', sx, sy, 1, c, 1);
  const out: Callout[] = [];
  const ms = c.t * 1000;
  // The Kestrel's pivot faces east here: the hull spans about 48 x 40 around it.
  if (ms >= CALLOUT_MS[0]!) {
    brackets(p, sx - 30, sy - 22, 56, 42, OCHRE3);
    out.push({ id: 'kestrel', x: sx - 30, y: sy - 24, text: 'Kestrel survey-miner · worn', side: 'above' });
  }
  if (ms >= CALLOUT_MS[1]!) {
    const on = c.reduced || Math.floor(c.t * 2.5) % 2 === 0;
    const tx = sx - 6;
    const ty = sy + 8;
    p.rect(tx - 1, ty - 1, 3, 3, on ? OCHRE4 : '#81502E');
    p.dotted(tx, ty + 3, tx, sy + 30, OCHRE3, 2);
    out.push({ id: 'transponder', x: tx, y: sy + 32, text: 'Claim transponder · dormant', side: 'below' });
  }
  if (ms >= CALLOUT_MS[2]!) {
    const px = sx + 9;
    const py = sy;
    p.rect(px - 1, py - 1, 3, 3, Math.floor(c.t * 4) % 2 === 0 || c.reduced ? TEAL4 : TEAL3);
    p.dotted(px + 3, py, sx + 44, py - 14, TEAL3, 2);
    out.push({ id: 'pip', x: sx + 46, y: py - 14, text: 'PIP · navigation assistant', side: 'right' });
  }
  return out;
}

/** 5. Out of the lane at Dock Nine, engines winding down while the news arrives. */
function voidScene(p: Painter, c: SceneClock): void {
  const cam = lerp(-10, 16, c.progress);
  space(p, 'anchor', cam, 0, c.t, c.reduced);
  // The lane lets go: streaks shrink to stars over the first second and a half.
  const exit = c.reduced ? 1 : clamp01(c.t / 1.5);
  if (exit < 1) {
    for (let i = 0; i < 30; i++) {
      const x = hash(i + 300) * p.w;
      const y = hash(i + 400) * p.h;
      p.rect(x - (1 - exit) * 24, y, Math.max(1, Math.round((1 - exit) * 24)), 1, i % 3 === 0 ? SEAM[2] : STEEL3);
    }
  }
  p.layer('bg.anchor.ring-giant', p.w * 0.68 - cam * 0.08, p.h * 0.28);
  const dx = p.w * 0.84 - cam * 0.3;
  p.sprite('station.union.dock-nine', dx, p.h * 0.56, 0, 0.15);
  if (c.reduced || Math.floor(c.t * 1.5) % 2 === 0) p.px(dx, p.h * 0.56 + 46, OCHRE4);
  rockField(p, 41, 8, cam, 0.6, p.h * 0.5, p.h * 1.0, 0.2, ['asteroid.ferrite.medium', 'asteroid.ferrite.small', 'asteroid.silicate.small']);
  // The Kestrel coasts; the flame gutters out after the stamp, and the lights dim.
  const coast = c.reduced ? 0.5 : clamp01(c.t / 9);
  const gutter = c.t * 1000 - STAMP_MS;
  const thrust = gutter < 0 ? 0.7 : gutter < 900 && !c.reduced ? (Math.floor(c.t * 12) % 3 === 0 ? 0.4 : 0) : 0;
  const dim = gutter < 0 ? 0 : clamp01(gutter / 2500) * 0.35;
  ship(p, 'ship.kestrel.base', lerp(p.w * 0.2, p.w * 0.34, coast) - cam * 0.9, p.h * 0.5, 1, c, thrust, dim);
}

function voidStamp(c: SceneClock): Callout[] {
  return c.t * 1000 >= STAMP_MS ? [{ id: 'stamp', x: 0, y: 0, text: 'Contract void', side: 'below' }] : [];
}

/** 6. Black, and then a few stars as PIP comes up on emergency power. */
function pip(p: Painter, c: SceneClock): void {
  p.fill(NAVY0);
  const up = c.reduced ? 1 : clamp01((c.t - 1.2) / 3);
  if (up <= 0) return;
  p.tile('bg.anchor.stars-far', 0, 0);
  p.dither(1 - up * 0.6, NAVY0);
  if (Math.floor(c.t * 2) % 2 === 0) p.rect(p.w - 8, 6, 2, 2, NAVY1);
}
