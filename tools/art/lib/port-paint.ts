import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ART_ROOT } from './build.ts';

/**
 * The shared painter for stations drawn as ports (M7-STATION-PILOT, moved here by M7-STATION-01 so every port's
 * generator draws the same way: tools/art/dock-nine-port.ts, crown-watch-port.ts, crossing-customs-port.ts, and
 * foundry-port.ts (M7-STATION-02), which uses it through the `Painter` object below).
 *
 * Per pixel a ramp, a normal, a tone offset or a fixed glowing tone, lit once from the upper left and written as an
 * indexed recipe (`emit`). No randomness (wear comes from a fixed `hash`), no external input. One canvas at a time:
 * `fresh()` starts a new one and hands back the old (a part drawn again from the body's pixels reads it).
 */

export type Vec = readonly [number, number, number];
export type Glow = readonly [string, number] | null;
export interface Px { ramp: string; n: Vec; off: number; emis: Glow }

export const LIGHT: Vec = (() => {
  const l = Math.hypot(-0.6, -0.6, 0.55);
  return [-0.6 / l, -0.6 / l, 0.55 / l];
})();

export function norm3(x: number, y: number, z: number): Vec {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}

export const FLAT: Vec = [0, 0, 1];
export const key = (x: number, y: number): string => `${x},${y}`;
let px = new Map<string, Px>();

/** Start a new canvas; returns the one drawn so far. */
export function fresh(): Map<string, Px> {
  const was = px;
  px = new Map();
  return was;
}

/** Put a pixel exactly as given (a copy from another canvas). */
export function put(x: number, y: number, p: Px): void {
  px.set(key(x, y), p);
}

export function set(x: number, y: number, ramp: string, n: Vec = FLAT, off = 0, emis: Glow = null): void {
  px.set(key(Math.floor(x), Math.floor(y)), { ramp, n, off, emis });
}

export function get(x: number, y: number): Px | undefined {
  return px.get(key(x, y));
}

/** Take a pixel off the canvas (a hole, a cut-out). */
export function clear(x: number, y: number): void {
  px.delete(key(Math.floor(x), Math.floor(y)));
}

/** Shift a drawn pixel's tone (wear, seams); nothing where nothing is drawn. */
export function shade(x: number, y: number, d: number): void {
  const p = get(x, y);
  if (p && !p.emis) p.off += d;
}

export function glow(x: number, y: number, ramp: string, tone: number): void {
  set(x, y, ramp, FLAT, 0, [ramp, tone]);
}

/** A fixed hash of a pixel and a salt, 0..1: wear and window patterns without randomness. */
export function hash(x: number, y: number, salt: number): number {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function bresenham(x0: number, y0: number, x1: number, y1: number): [number, number][] {
  let ax = Math.round(x0);
  let ay = Math.round(y0);
  const bx = Math.round(x1);
  const by = Math.round(y1);
  const dx = Math.abs(bx - ax);
  const dy = -Math.abs(by - ay);
  const sx = ax < bx ? 1 : -1;
  const sy = ay < by ? 1 : -1;
  let err = dx + dy;
  const out: [number, number][] = [];
  for (;;) {
    out.push([ax, ay]);
    if (ax === bx && ay === by) return out;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      ax += sx;
    }
    if (e2 <= dx) {
      err += dx;
      ay += sy;
    }
  }
}

export function line(x0: number, y0: number, x1: number, y1: number, ramp: string, emis: Glow = null, n: Vec = FLAT, off = 0): void {
  for (const [x, y] of bresenham(x0, y0, x1, y1)) set(x, y, ramp, n, off, emis);
}

/** A plated box (edges inclusive): bevelled rim, seams every `panel` pixels, some plates dirtier than others. */
export function plate(x0: number, y0: number, x1: number, y1: number, ramp: string, panel = 0, salt = 0, bevel = true): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      let n: Vec = FLAT;
      if (bevel && x === x0) n = norm3(-0.8, 0, 0.6);
      else if (bevel && x === x1) n = norm3(0.8, 0, 0.6);
      else if (bevel && y === y0) n = norm3(0, -0.8, 0.6);
      else if (bevel && y === y1) n = norm3(0, 0.8, 0.6);
      let off = 0;
      if (panel > 0 && x > x0 && x < x1 && y > y0 && y < y1) {
        const px0 = Math.floor((x - x0) / panel);
        const py0 = Math.floor((y - y0) / panel);
        if ((x - x0) % panel === 0 || (y - y0) % panel === 0) off = -1;
        else if (salt && hash(px0, py0, salt) < 0.18) off = -1;
      }
      set(x, y, ramp, n, off);
    }
  }
}

/** A round tube or tank seen from above, `r` radius: normals of a sphere. */
export function ball(cx: number, cy: number, r: number, ramp: string): void {
  const R = Math.ceil(r) + 1;
  for (let y = -R; y <= R; y++) {
    for (let x = -R; x <= R; x++) {
      const qx = Math.floor(cx) + x;
      const qy = Math.floor(cy) + y;
      const dx = (qx + 0.5 - cx) / r;
      const dy = (qy + 0.5 - cy) / r;
      const d2 = dx * dx + dy * dy;
      if (d2 <= 1) set(qx, qy, ramp, norm3(dx * 0.9, dy * 0.9, Math.sqrt(1 - d2) + 0.15));
    }
  }
}

/** A truss from (x0, y0) to (x1, y1), `w` wide: two rails and a zigzag brace, round-ish across. */
export function truss(x0: number, y0: number, x1: number, y1: number, w: number, ramp: string): void {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const ax = (x1 - x0) / len;
  const ay = (y1 - y0) / len;
  const qx = -ay;
  const qy = ax;
  const half = w / 2;
  const minX = Math.floor(Math.min(x0, x1) - w);
  const maxX = Math.ceil(Math.max(x0, x1) + w);
  const minY = Math.floor(Math.min(y0, y1) - w);
  const maxY = Math.ceil(Math.max(y0, y1) + w);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const rx = x + 0.5 - x0;
      const ry = y + 0.5 - y0;
      const a = rx * ax + ry * ay;
      const c = rx * qx + ry * qy;
      if (a < 0 || a > len || Math.abs(c) > half) continue;
      const rail = Math.abs(c) > half - 1.1;
      const phase = ((a % w) + w) % w;
      const brace = Math.abs(phase - (c + half)) < 0.75 || Math.abs(w - phase - (c + half)) < 0.75;
      const tie = phase < 1 && Math.floor(a / w) % 2 === 0;
      if (!rail && !brace && !tie) continue;
      const u = c / half;
      set(x, y, ramp, norm3(qx * u * 0.8, qy * u * 0.8, 0.7), rail ? 0 : -1);
    }
  }
}

/** A solid tube from (x0, y0) to (x1, y1), `w` wide. */
export function tube(x0: number, y0: number, x1: number, y1: number, w: number, ramp: string, ring = 0): void {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const ax = (x1 - x0) / len;
  const ay = (y1 - y0) / len;
  const qx = -ay;
  const qy = ax;
  const half = w / 2;
  for (let y = Math.floor(Math.min(y0, y1) - w); y <= Math.ceil(Math.max(y0, y1) + w); y++) {
    for (let x = Math.floor(Math.min(x0, x1) - w); x <= Math.ceil(Math.max(x0, x1) + w); x++) {
      const rx = x + 0.5 - x0;
      const ry = y + 0.5 - y0;
      const a = rx * ax + ry * ay;
      const c = rx * qx + ry * qy;
      if (a < 0 || a > len || Math.abs(c) > half) continue;
      const u = c / half;
      set(x, y, ramp, norm3(qx * u * 0.9, qy * u * 0.9, Math.sqrt(Math.max(0, 1 - u * u)) + 0.2), ring && Math.floor(a) % ring === 0 ? -1 : 0);
    }
  }
}

/** Hazard stripes: bands at 45 degrees in fixed tones (paint, not lit); ochre on navy for the Union. */
export function hazard(x0: number, y0: number, x1: number, y1: number, worn = 0, paint: readonly [string, number] = ['industrial-ochre', 3], under: readonly [string, number] = ['space-navy', 1]): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const band = Math.floor((x + y + 400) / 3) % 2 === 0;
      const scuffed = worn > 0 && hash(x, y, 91) < worn;
      if (band && !scuffed) glow(x, y, paint[0], paint[1]);
      else set(x, y, under[0], FLAT, 0, [under[0], under[1]]);
    }
  }
}

/**
 * Stencil letters in a 3x5 face (numbers and capitals): painted, a fixed tone, with a few scuffed pixels when `worn`.
 * Returns the width drawn. At 1 px = 1 m a sign the player can read in flight is a word or a number.
 */
const GLYPHS: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', K: '101101110101101',
  L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100',
  Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010',
  W: '101101111111101', Y: '101101010010010', Z: '111001010100111', '0': '111101101101111', '1': '010110010010111', '2': '110001010100111',
  '3': '110001010001110', '4': '101101111001001', '5': '111100110001110', '6': '011100110101010', '7': '111001010010010',
  '8': '010101010101010', '9': '010101011001110', '-': '000000111000000', ' ': '000000000000000', '.': '000000000000010',
};

export function stencil(text: string, x: number, y: number, ramp: string, tone: number, worn = 0): number {
  let cx = x;
  for (const ch of text.toUpperCase()) {
    const g = GLYPHS[ch];
    if (g === undefined) throw new Error(`stencil: no glyph for ${ch}`);
    for (let i = 0; i < 15; i++) if (g[i] === '1' && !(worn > 0 && hash(cx + (i % 3), y + Math.floor(i / 3), 97) < worn)) glow(cx + (i % 3), y + Math.floor(i / 3), ramp, tone);
    cx += 4;
  }
  return cx - x - 1;
}

/** The width `stencil` would draw. */
export const stencilWidth = (text: string): number => text.length * 4 - 1;

// ---------------------------------------------------------------- light once, index, write
const ramps = (JSON.parse(readFileSync(join(ART_ROOT, 'style/palette.json'), 'utf8')) as { ramps: Record<string, string[]> }).ramps;

export function toneFor(ramp: string, lam: number, off: number): number {
  const n = ramps[ramp]!.length;
  const lvl = lam < 0.2 ? 0 : lam < 0.6 ? 1 : lam < 0.84 ? 2 : 3;
  return Math.max(0, Math.min(n - 1, 1 + Math.round((lvl * (n - 2)) / 3) + off));
}

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

export interface Out { id: string; file: string; description: string; x0: number; y0: number; w: number; h: number; pivot: [number, number]; outline: boolean; manufacturer?: string; species?: string; atlasPage?: number }
/** The same shape under the name the Foundry's generator uses. */
export type Emit = Out;

/** Light the canvas once, index it and write it as a station recipe in art/recipes/stations. */
export function emit(o: Out): void {
  const legend: Record<string, { ramp: string; tone: number; shade: 'flat' }> = {};
  const charOf = new Map<string, string>();
  const rows: string[] = [];
  for (let y = o.y0; y < o.y0 + o.h; y++) {
    let row = '';
    for (let x = o.x0; x < o.x0 + o.w; x++) {
      const p = get(x, y);
      if (!p) {
        row += '.';
        continue;
      }
      const [ramp, tone] = p.emis ?? [p.ramp, toneFor(p.ramp, p.n[0] * LIGHT[0] + p.n[1] * LIGHT[1] + p.n[2] * LIGHT[2], p.off)];
      const k = `${ramp}:${tone}`;
      let ch = charOf.get(k);
      if (ch === undefined) {
        ch = CHARS[charOf.size];
        if (ch === undefined) throw new Error(`${o.id}: too many colours for one recipe legend`);
        charOf.set(k, ch);
        legend[ch] = { ramp, tone, shade: 'flat' };
      }
      row += ch;
    }
    rows.push(row);
  }
  const m = o.outline ? 1 : 0;
  for (const [k] of px) {
    const [x, y] = k.split(',').map(Number) as [number, number];
    if (x < o.x0 + m || x >= o.x0 + o.w - m || y < o.y0 + m || y >= o.y0 + o.h - m) throw new Error(`${o.id}: pixel ${k} is outside the canvas or leaves no room for the outline`);
  }
  const out = {
    id: o.id,
    assetVersion: 1,
    kind: 'station',
    approval: 'candidate',
    description: o.description,
    forward: 'north',
    manufacturer: o.manufacturer ?? 'union',
    // The atlas page (M7-STATION-05): written only when set, so the earlier ports' recipes stay byte for byte.
    ...(o.atlasPage !== undefined ? { atlasPage: o.atlasPage } : {}),
    ...(o.species !== undefined ? { species: o.species } : {}),
    size: [o.w, o.h],
    pivot: o.pivot,
    mirror: false,
    outline: o.outline ? { ramp: 'space-navy', tone: 0 } : null,
    legend,
    rows,
    anchors: [],
  };
  const path = join(ART_ROOT, 'recipes/stations', o.file);
  writeFileSync(path, `${JSON.stringify(out, null, 2)}\n`);
  console.log(`wrote ${path} (${o.w}x${o.h}, ${charOf.size} colours)`);
}

const draw = { set, get, clear, shade, glow, line, plate, ball, truss, tube, hazard };

/**
 * The painter as an object (tools/art/foundry-port.ts destructures its brushes from one). It draws on the same single
 * canvas as the functions above: `reset` starts a new one, `take` hands the current pixels over, `px` reads them.
 */
export class Painter {
  get px(): Map<string, Px> {
    return px;
  }

  reset(): void {
    fresh();
  }

  take(): Map<string, Px> {
    return fresh();
  }

  readonly set = draw.set;
  readonly get = draw.get;
  readonly clear = draw.clear;
  readonly shade = draw.shade;
  readonly glow = draw.glow;
  readonly line = draw.line;
  readonly plate = draw.plate;
  readonly ball = draw.ball;
  readonly truss = draw.truss;
  readonly tube = draw.tube;
  readonly hazard = draw.hazard;

  emit(o: Out): void {
    emit(o);
  }
}
