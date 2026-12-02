import type { Palette } from './palette.ts';
import { Raster } from './raster.ts';

/**
 * Light data for the atlas sprites (M6-ART-LIGHT-01; owner: "light sources ... lighting the sprites. Ship designs
 * stay as they are"). For every atlas pixel the compiler writes, into a companion texture laid out exactly like the
 * atlas, a surface tilt (a normal-ish vector in sprite space, from the sprite's silhouette and, for rocks and
 * stations, its tones) and the pixel's palette slot (ramp and tone). The flight scene's sprite-light shader
 * (src/render/sprite-light-pipeline.ts) turns the sector's star direction and short-lived local lights into whole
 * ramp steps up or down: every lit or shaded pixel is still a palette colour from the same ramp, nothing is
 * repainted, and pixels this file marks unlit (outlines, glows, effects, icons) keep their own colour.
 *
 * Encoding, per pixel (RGBA, always opaque so no browser alpha handling can touch it):
 *   R, G: the tilt's x and y in sprite space (y down), 128 + 127 * v, |v| <= 1.
 *   B: 0 = never lit; otherwise 1 + ramp index * 8 + tone (ramp order as in palette.json).
 * The ramp table (`sprites-ramps.png`, 8 x 32) holds each ramp's colours, the last repeated to the right.
 */

/** How a kind of sprite takes the light. */
export interface LightProfile {
  /** Pixels in from the silhouette over which the surface rounds off (the rest is flat). 0 = sphere-like over the whole sprite. */
  readonly depth: number;
  /** Height added per ramp tone (relief from the drawing's own light and dark); 0 keeps the drawing out of it. */
  readonly relief: number;
  /** Overall strength of the tilt (0..1): how far the light can move a pixel along its ramp. */
  readonly strength: number;
}

export type LightKind = 'ship' | 'station' | 'rock' | 'creature' | 'unlit';

/** Ships get a rim only (their designs stay as drawn); stations and rocks a rounder, deeper body. */
export const LIGHT_PROFILES: Readonly<Record<Exclude<LightKind, 'unlit'>, LightProfile>> = {
  ship: { depth: 3, relief: 0, strength: 0.9 },
  creature: { depth: 4, relief: 0, strength: 0.8 },
  station: { depth: 7, relief: 0.55, strength: 1 },
  rock: { depth: 0, relief: 0.45, strength: 0.85 },
};

/** Colours that glow (lamps, windows, plasma): the top tone of these ramps is never shaded or lit. */
const GLOW_RAMPS = new Set(['hazard-red', 'coolant-teal', 'exhaust', 'thrum-glow', 'tessel-trace', 'meridian-seam']);

export const RAMP_TABLE_WIDTH = 8;
export const RAMP_TABLE_HEIGHT = 32;

export interface PaletteSlot {
  readonly name: string;
  readonly ramp: number;
  readonly tone: number;
  readonly glow: boolean;
  readonly outline: boolean;
}

/** Palette colour (#RRGGBB) → its ramp and tone. A colour in two ramps keeps the first (only white is shared, at the top of both). */
export function paletteSlots(palette: Palette): Map<string, PaletteSlot> {
  const slots = new Map<string, PaletteSlot>();
  const names = Object.keys(palette.data.ramps);
  if (names.length > RAMP_TABLE_HEIGHT) throw new Error(`sprite light: ${names.length} ramps do not fit the ${RAMP_TABLE_HEIGHT}-row ramp table`);
  names.forEach((name, ramp) => {
    const colours = palette.data.ramps[name]!;
    colours.forEach((hex, tone) => {
      if (slots.has(hex)) return;
      slots.set(hex, { name, ramp, tone, glow: GLOW_RAMPS.has(name) && tone === colours.length - 1, outline: name === 'space-navy' && tone === 0 });
    });
  });
  return slots;
}

/** The ramp table the shader looks steps up in: row = ramp, column = tone (the last tone repeats). */
export function rampTable(palette: Palette): Raster {
  const out = new Raster(RAMP_TABLE_WIDTH, RAMP_TABLE_HEIGHT);
  Object.values(palette.data.ramps).forEach((colours, row) => {
    for (let x = 0; x < RAMP_TABLE_WIDTH; x++) {
      const hex = colours[Math.min(colours.length - 1, x)]!;
      out.set(x, row, [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16), 255]);
    }
  });
  return out;
}

function hexOf(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/**
 * Light data for one sprite (same size as its raster). The surface: 0 outside the body and on outline pixels, rising
 * over `depth` pixels as a rounded shoulder (or as a dome over the whole body for depth 0), plus `relief` per tone.
 * The tilt is the surface's slope (central differences), as the x and y of its unit normal, times `strength`.
 * With `bodyRamp` (rocks), only pixels of that ramp take light: ore marks keep their tone.
 */
export function spriteLight(raster: Raster, kind: LightKind, slots: ReadonlyMap<string, PaletteSlot>, bodyRamp?: string): Raster {
  const { width: w, height: h } = raster;
  const out = new Raster(w, h);
  out.fill([128, 128, 0, 255]);
  if (kind === 'unlit') return out;
  const profile = LIGHT_PROFILES[kind];
  const n = w * h;
  const slot: (PaletteSlot | undefined)[] = new Array(n);
  const body = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const d = raster.data;
    if (d[i * 4 + 3] === 0) continue;
    const s = slots.get(hexOf(d[i * 4]!, d[i * 4 + 1]!, d[i * 4 + 2]!));
    slot[i] = s;
    if (s && !s.outline) body[i] = 1;
  }
  // Distance in from the edge of the body (chamfer 3-4 / 3, about Euclidean), outside and outline = 0.
  const INF = 1 << 20;
  const dist = new Float64Array(n);
  for (let i = 0; i < n; i++) dist[i] = body[i] ? INF : 0;
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= h ? 0 : dist[y * w + x]!);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!body[i]) continue;
      dist[i] = Math.min(dist[i]!, at(x - 1, y) + 3, at(x, y - 1) + 3, at(x - 1, y - 1) + 4, at(x + 1, y - 1) + 4);
    }
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (!body[i]) continue;
      dist[i] = Math.min(dist[i]!, at(x + 1, y) + 3, at(x, y + 1) + 3, at(x + 1, y + 1) + 4, at(x - 1, y + 1) + 4);
    }
  let maxD = 0;
  for (let i = 0; i < n; i++) maxD = Math.max(maxD, dist[i]! / 3);
  const depth = profile.depth > 0 ? profile.depth : Math.max(2, maxD);
  const height = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    if (!body[i]) continue;
    const t = Math.min(1, dist[i]! / 3 / depth);
    height[i] = Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t))) * depth + profile.relief * (slot[i]?.tone ?? 0);
  }
  const hAt = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= h ? 0 : height[y * w + x]!);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const s = slot[i];
      if (!s || s.outline || s.glow) continue;
      // A rock's ore marks keep their tone: brightness is how a rich lode reads (src/domain/rock-looks.ts).
      if (bodyRamp !== undefined && s.name !== bodyRamp) continue;
      const gx = (hAt(x + 1, y) - hAt(x - 1, y)) / 2;
      const gy = (hAt(x, y + 1) - hAt(x, y - 1)) / 2;
      const len = Math.sqrt(gx * gx + gy * gy + 1);
      const nx = (-gx / len) * profile.strength;
      const ny = (-gy / len) * profile.strength;
      out.set(x, y, [Math.round(128 + nx * 127), Math.round(128 + ny * 127), 1 + s.ramp * 8 + s.tone, 255]);
    }
  return out;
}

/**
 * Experiment (M6-ART-EXP): the same light data, but each lit pixel's tilt taken from a normal map (a PNG the sprite's
 * size, OpenGL convention: R = right, G = up, B = toward the viewer; alpha 0 where there is no sprite) instead of the
 * silhouette. Which pixels are lit, and their palette slots, stay exactly as `spriteLight` decides (outlines, glows and
 * ore marks keep their colour); only R and G change. The map's y runs up, sprite space runs down. The tilt is the x and
 * y of the map's unit normal times the kind's `strength`, like the silhouette tilt, so the shader needs no change.
 */
export function spriteLightFromNormal(base: Raster, normal: Raster, kind: LightKind): Raster {
  if (normal.width !== base.width || normal.height !== base.height) throw new Error(`normal map ${normal.width}x${normal.height} does not match the sprite's ${base.width}x${base.height}`);
  const out = new Raster(base.width, base.height);
  out.data.set(base.data);
  if (kind === 'unlit') return out;
  const strength = LIGHT_PROFILES[kind].strength;
  for (let y = 0; y < base.height; y++)
    for (let x = 0; x < base.width; x++) {
      const [, , b, a] = base.get(x, y);
      if (b === 0) continue;
      const [nr, ng, nb, na] = normal.get(x, y);
      if (na === 0) continue;
      const vx = (nr - 127.5) / 127.5;
      const vy = -(ng - 127.5) / 127.5;
      const vz = (nb - 127.5) / 127.5;
      const len = Math.sqrt(vx * vx + vy * vy + vz * vz);
      if (len < 1e-6) continue;
      const tx = Math.max(-1, Math.min(1, (vx / len) * strength));
      const ty = Math.max(-1, Math.min(1, (vy / len) * strength));
      out.set(x, y, [Math.round(128 + tx * 127), Math.round(128 + ty * 127), b, a]);
    }
  return out;
}

/**
 * Lamps on a station or building: its emission anchors, then glowing pixels spread as far apart as possible (each at
 * least `gap` pixels from the others), at most `max`. Points are relative to the pivot, like anchors.
 */
export function spriteLamps(raster: Raster, pivot: readonly [number, number], anchors: readonly { readonly type: string; readonly x: number; readonly y: number }[], slots: ReadonlyMap<string, PaletteSlot>, max = 4, gap = 12): [number, number][] {
  const lamps: [number, number][] = anchors.filter((a) => a.type === 'emission').map((a) => [a.x, a.y]);
  const glows: [number, number][] = [];
  for (let y = 0; y < raster.height; y++)
    for (let x = 0; x < raster.width; x++) {
      const [r, g, b, a] = raster.get(x, y);
      if (a !== 0 && slots.get(hexOf(r, g, b))?.glow) glows.push([x + 0.5 - pivot[0], y + 0.5 - pivot[1]]);
    }
  while (lamps.length < max && glows.length > 0) {
    let best: [number, number] | null = null;
    let bestD = -1;
    for (const p of glows) {
      const d = lamps.length === 0 ? -Math.hypot(p[0], p[1]) : Math.min(...lamps.map((l) => Math.hypot(l[0] - p[0], l[1] - p[1])));
      if (d > bestD) {
        bestD = d;
        best = p;
      }
    }
    if (!best || (lamps.length > 0 && bestD < gap)) break;
    lamps.push([Math.round(best[0]), Math.round(best[1])]);
  }
  return lamps.slice(0, max);
}
