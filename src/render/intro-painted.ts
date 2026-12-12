import type { Painter } from './cinematic.ts';
import { MOTION_ANCHORS, MOTION_LAYERS, motionLayerId, PAINTED_SCENES, type MotionLayer, type PaintedScene, type Rect } from './painted-motion.ts';

/**
 * The montage paintings' moving parts (M7-INTRO-MONTAGE-2): cinemagraphs. The painting holds still and a few of its
 * parts keep moving, slowly: stars twinkle, a humstone window breathes, sparks drift up and fade, the river glints,
 * the dragon and the airship hang a pixel this way or that, smoke rises, the gate's segments glow in turn, screens
 * scroll. Layers cut from the painting's own pixels come from the art pipeline (src/render/painted-motion.ts); the
 * rest is a handful of palette pixels. Whole pixels, ordered dither, no blending; drawn on the scene's own clock, so
 * the motion carries on through the era dissolves on both layers. Reduce motion: nothing moves (the painting alone).
 * Presentation only.
 */

export interface PaintedClock {
  /** Seconds since the beat started (the outgoing beat keeps counting through a dissolve). */
  readonly t: number;
  readonly reduced: boolean;
}

/** Where the painting's top-left corner is on the view this frame (logical pixels). */
export interface PaintedAt {
  readonly x: number;
  readonly y: number;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

const VIOLET = ['#8770C1', '#BBA5E5', '#F1D9FF'] as const;
const SMOKE = ['#463B44', '#6A5650', '#927862'] as const;
const MOTE = ['#BA7B38', '#E2AD58', '#FFE1A0'] as const;

function hash(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

const clampLevel = (amount: number): number => Math.max(0, Math.min(16, Math.round(amount * 16)));
/** 0..1..0 over `period` seconds. */
const wave = (t: number, period: number, phase = 0): number => 0.5 - 0.5 * Math.cos(2 * Math.PI * (t / period + phase));

export function isPaintedScene(id: string): id is PaintedScene {
  return (PAINTED_SCENES as readonly string[]).includes(id);
}

function spec(scene: PaintedScene, name: string): MotionLayer {
  const l = MOTION_LAYERS[scene].find((x) => x.name === name);
  if (!l) throw new Error(`${scene}: no motion layer ${name}`);
  return l;
}

/** A 4x4 ordered dither mask of `level` of 16 pixels, shifted by (ox, oy), as a fill pattern on `g`. */
function maskPattern(g: CanvasRenderingContext2D, level: number, ox: number, oy: number): CanvasPattern | null {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 4;
  const m = c.getContext('2d')!;
  m.fillStyle = '#000000';
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (BAYER[((y + oy) & 3) * 4 + ((x + ox) & 3)]! < level) m.fillRect(x, y, 1, 1);
  return g.createPattern(c, 'repeat');
}

/**
 * A tint layer through the dither mask: `amount` (0..1) of its pixels show, the mask shifted by (ox, oy). Each step is
 * cached, so a frame is one blit. `part` draws only that rectangle of the layer (layer pixels).
 */
function tint(p: Painter, at: PaintedAt, scene: PaintedScene, name: string, amount: number, ox = 0, oy = 0, part?: Rect): void {
  const l = spec(scene, name);
  const id = motionLayerId(scene, l);
  const img = p.assets.scenes.get(id);
  const level = clampLevel(amount);
  if (!img || level === 0) return;
  const c = p.cached(`motion:${id}:${level}:${ox & 3}:${oy & 3}`, img.width, img.height, (g) => {
    g.ctx.drawImage(img, 0, 0);
    if (level >= 16) return;
    const mask = maskPattern(g.ctx, level, ox & 3, oy & 3);
    if (!mask) return;
    g.ctx.globalCompositeOperation = 'destination-in';
    g.ctx.fillStyle = mask;
    g.ctx.fillRect(0, 0, img.width, img.height);
    g.ctx.globalCompositeOperation = 'source-over';
  });
  const [x, y] = l.rect;
  if (!part) {
    p.ctx.drawImage(c, at.x + x, at.y + y);
    return;
  }
  const [sx, sy, sw, sh] = part;
  p.ctx.drawImage(c, sx, sy, sw, sh, at.x + x + sx, at.y + y + sy, sw, sh);
}

/** A tint twinkling: a sparse mask that hops to a new place every `step` seconds. */
function sparkle(p: Painter, at: PaintedAt, scene: PaintedScene, name: string, amount: number, t: number, step: number, seed: number): void {
  const k = Math.floor(t / step);
  const h = hash(k * 31 + seed);
  tint(p, at, scene, name, amount, Math.floor(h * 4), Math.floor(hash(k * 17 + seed + 5) * 4));
}

/** A cut part moved by (dx, dy) whole pixels, with the painting filled in behind it. Nothing to draw at rest. */
function cut(p: Painter, at: PaintedAt, scene: PaintedScene, name: string, dx: number, dy: number): void {
  if (dx === 0 && dy === 0) return;
  const l = spec(scene, name);
  const img = p.assets.scenes.get(motionLayerId(scene, l));
  if (!img) return;
  const [x, y, w, h] = l.rect;
  p.ctx.drawImage(img, 0, 0, w, h, at.x + x, at.y + y, w, h);
  p.ctx.drawImage(img, w, 0, w, h, at.x + x + dx, at.y + y + dy, w, h);
}

/** A cut part scrolling sideways inside its own rectangle, wrapping (a screen's trace). */
function scroll(p: Painter, at: PaintedAt, scene: PaintedScene, name: string, offset: number): void {
  const l = spec(scene, name);
  const img = p.assets.scenes.get(motionLayerId(scene, l));
  if (!img) return;
  const [x, y, w, h] = l.rect;
  const o = ((Math.floor(offset) % w) + w) % w;
  if (o === 0) return;
  const X = at.x + x;
  const Y = at.y + y;
  p.ctx.drawImage(img, 0, 0, w, h, X, Y, w, h);
  // The part's right end comes back in on the left.
  p.ctx.drawImage(img, w, 0, w - o, h, X + o, Y, w - o, h);
  p.ctx.drawImage(img, w + w - o, 0, o, h, X, Y, o, h);
}

/** Humstone sparks drifting up from (x, y) and fading violet to dark. */
function sparks(p: Painter, x: number, y: number, t: number, count: number, seed: number, top: number): void {
  for (let i = 0; i < count; i++) {
    const period = 2.4 + hash(seed + i * 7) * 1.6;
    const age = ((t + hash(seed + i * 13) * period) % period) / period;
    if (age > 0.92) continue;
    const side = hash(seed + i * 3) > 0.5 ? 1 : -1;
    const px = Math.round(x + side * (2 + age * 6) + Math.sin(age * 6 + i) * 1.2);
    const py = Math.round(y - age * 18);
    // Nothing above the painting's top edge (M7-INTRO-LAYOUT: in the film frame the margin above it is the dark field).
    if (py < top) continue;
    p.rect(px, py, 1, 1, age < 0.35 ? VIOLET[2] : age < 0.7 ? VIOLET[1] : VIOLET[0]);
  }
}

/** Smoke puffs leaving a chimney top: each rises, drifts with the wind, grows and thins in dither steps. */
function smoke(p: Painter, x: number, y: number, t: number, wind: number, seed: number, top: number): void {
  for (let i = 0; i < 3; i++) {
    const period = 4.2 + hash(seed + i) * 1.2;
    const age = ((t + (i / 3) * period) % period) / period;
    const cx = x + wind * age * 9 + Math.sin(age * 4 + seed) * 1.2;
    const cy = y - 2 - age * 15;
    const r = 1 + Math.round(age * 3);
    // A puff that would rise past the painting's top edge has gone (in the film frame the margin above is the dark field).
    if (Math.round(cy) - r < top) continue;
    p.ditherDisc(cx, cy, r, 0.55 * (1 - age), age < 0.4 ? SMOKE[2] : age < 0.75 ? SMOKE[1] : SMOKE[0]);
  }
}

/** Dust motes turning in the window light: a few warm pixels drifting and blinking. */
function motes(p: Painter, at: PaintedAt, t: number): void {
  const [x, y, w, h] = MOTION_ANCHORS.motes;
  for (let i = 0; i < 9; i++) {
    const period = 9 + hash(i * 5) * 7;
    const u = ((t / period + hash(i * 11)) % 1 + 1) % 1;
    const px = x + ((hash(i * 23) * w + u * 18 + Math.sin(t * 0.7 + i) * 3) % w);
    const py = y + ((hash(i * 29) * h - u * 26 + h) % h);
    const lit = wave(t, 2.6 + hash(i * 31) * 2, hash(i * 37));
    if (lit < 0.35) continue;
    p.rect(Math.round(at.x + px), Math.round(at.y + py), 1, 1, lit > 0.8 ? MOTE[2] : lit > 0.55 ? MOTE[1] : MOTE[0]);
  }
}

function homeworld(p: Painter, at: PaintedAt, t: number): void {
  const s = 'scene.intro.h1-homeworld';
  sparkle(p, at, s, 'stars', 0.13, t, 0.45, 1);
  sparkle(p, at, s, 'lights', 0.2, t, 0.7, 2);
  // The river's cream light runs downstream: the mask slides one pixel along at a time.
  tint(p, at, s, 'river', 0.3, Math.floor(t * 5), Math.floor(t * 1.25));
  tint(p, at, s, 'window', 0.08 + 0.42 * wave(t, 3.4));
  sparks(p, at.x + MOTION_ANCHORS.window.x + 4, at.y + MOTION_ANCHORS.window.y - 4, t, 5, 11, at.y);
  // The dragon hangs on the air: a pixel up and down, a pixel along, on two slow clocks.
  cut(p, at, s, 'dragon', Math.round(Math.sin(t * 0.55) * 1.2), Math.round(Math.sin(t * 1.7)));
}

function workshops(p: Painter, at: PaintedAt, t: number): void {
  const s = 'scene.intro.h2-workshops';
  tint(p, at, s, 'lamps', 0.45 * wave(t, 2.8));
  tint(p, at, s, 'window', 0.08 + 0.42 * wave(t, 3.4));
  sparks(p, at.x + MOTION_ANCHORS.window.x + 4, at.y + MOTION_ANCHORS.window.y - 4, t, 4, 11, at.y);
  // The painted plumes lean right off the tower and left off the city chimney; the puffs follow them.
  MOTION_ANCHORS.chimneys.forEach(([x, y], i) => smoke(p, at.x + x, at.y + y, t + i * 1.3, i === 3 ? -1 : 1, 40 + i, at.y));
  // The airship idles on the wind: up to two pixels along, one up or down.
  const dx = Math.round(Math.sin(t * 0.5) * 2);
  const dy = Math.round(Math.sin(t * 0.9 + 1));
  cut(p, at, s, 'airship', dx, dy);
  // Propeller glints: a bright pixel running down each blade, moving with the ship.
  const [ax, ay] = spec(s, 'airship').rect;
  p.rect(at.x + ax + 7 + dx, at.y + ay + 10 + dy + (Math.floor(t * 14) % 16), 1, 1, MOTE[2]);
  p.rect(at.x + ax + 21 + dx, at.y + ay + 39 + dy + (Math.floor(t * 18) % 9), 1, 1, MOTE[2]);
}

function contact(p: Painter, at: PaintedAt, t: number): void {
  const s = 'scene.intro.h3-contact';
  sparkle(p, at, s, 'stars', 0.13, t, 0.5, 3);
  sparkle(p, at, s, 'city', 0.1, t, 0.35, 4);
  tint(p, at, s, 'ship-lights', 0.35, Math.floor(t * 6), 0);
  // The gate's eight segments glow in turn, a slow pulse running round the ring.
  const gate = spec(s, 'gate');
  const { x: gx, y: gy, r } = MOTION_ANCHORS.gate;
  for (let k = 0; k < 8; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 4;
    const pulse = Math.max(0, Math.cos(2 * Math.PI * (t / 4.8 - k / 8))) ** 3;
    const cx = Math.round(gx + Math.cos(a) * r) - gate.rect[0];
    const cy = Math.round(gy + Math.sin(a) * r) - gate.rect[1];
    tint(p, at, s, 'gate', 0.06 + 0.6 * pulse, 0, 0, [cx - 7, cy - 7, 14, 14]);
  }
  // Pulses run down the rocket's fire (two bands of darker violet, the mask hopping as they go) and its cloud churns.
  const [, , , fh] = spec(s, 'flame').rect;
  const fw = spec(s, 'flame').rect[2];
  for (let b = 0; b < 2; b++) {
    const y = Math.floor((t * 34 + b * fh * 0.5) % fh);
    tint(p, at, s, 'flame', 0.3, Math.floor(t * 12), b, [0, y, fw, Math.min(5, fh - y)]);
  }
  // The cloud's lit tops churn: shade crawls across them a pixel at a time.
  tint(p, at, s, 'cloud', 0.19, Math.floor(t * 3), Math.floor(t * 1.5));
}

function neighbours(p: Painter, at: PaintedAt, t: number): void {
  const s = 'scene.intro.h4-neighbours';
  ['lantern-low', 'lantern-mid', 'lantern-high'].forEach((name, i) => {
    const flicker = hash(Math.floor(t * 9) * 7 + i * 101);
    tint(p, at, s, name, 0.12 + 0.18 * wave(t, 2.1 + i * 0.4, i * 0.3) + (flicker > 0.86 ? 0.2 : 0));
  });
  // The stone in her hand and the engine's crystal answer each other.
  tint(p, at, s, 'stone', 0.5 * wave(t, 2.6));
  tint(p, at, s, 'crystal', 0.45 * wave(t, 2.6, 0.5));
  tint(p, at, s, 'book', 0.35 * wave(t, 4.2, 0.2));
  scroll(p, at, s, 'screen-left', t * 7);
  scroll(p, at, s, 'screen-right', t * 5);
  scroll(p, at, s, 'readout', t * 2.5);
  motes(p, at, t);
}

/** Draw a painted montage scene's moving parts over its painting placed at `at`. Reduce motion: nothing moves. */
export function paintedMotion(p: Painter, id: string, at: PaintedAt, c: PaintedClock): void {
  if (c.reduced || !isPaintedScene(id)) return;
  if (id === 'scene.intro.h1-homeworld') homeworld(p, at, c.t);
  else if (id === 'scene.intro.h2-workshops') workshops(p, at, c.t);
  else if (id === 'scene.intro.h3-contact') contact(p, at, c.t);
  else neighbours(p, at, c.t);
}
