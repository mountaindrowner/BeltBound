import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ART_ROOT } from './build.ts';

/**
 * The painter the big station generators share (M7-STATION-PILOT, Dock Nine; M7-STATION-02, the Foundry Exchange): per
 * pixel a ramp, a normal, a tone offset or a fixed glowing tone, lit once from the upper left and written as an indexed
 * recipe (`emit`). The shapes are the ones a station is built from: plated boxes with seams, balls, trusses, tubes,
 * hazard bands, Bresenham lines. No randomness (wear comes from a fixed hash), no external input; candidate art.
 *
 * One canvas at a time: `reset` starts a new one (a moving part), `take` hands the current pixels over (to copy part of
 * the body into a part, as Dock Nine's roof is).
 */

export type Vec = readonly [number, number, number];
export type Glow = readonly [string, number] | null;
export interface Px {
  ramp: string;
  n: Vec;
  off: number;
  emis: Glow;
}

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

const RAMPS = (JSON.parse(readFileSync(join(ART_ROOT, 'style/palette.json'), 'utf8')) as { ramps: Record<string, string[]> }).ramps;

/** The tone a lit pixel takes: four light levels spread over the ramp, then its offset. */
export function toneFor(ramp: string, lam: number, off: number): number {
  const n = RAMPS[ramp]!.length;
  const lvl = lam < 0.2 ? 0 : lam < 0.6 ? 1 : lam < 0.84 ? 2 : 3;
  return Math.max(0, Math.min(n - 1, 1 + Math.round((lvl * (n - 2)) / 3) + off));
}

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

export interface Emit {
  id: string;
  file: string;
  description: string;
  x0: number;
  y0: number;
  w: number;
  h: number;
  pivot: [number, number];
  outline: boolean;
  /** The recipe's maker and people (Dock Nine: union, no species). */
  manufacturer: string;
  species?: string;
}

export class Painter {
  px = new Map<string, Px>();

  /** A fresh canvas (the next part). */
  reset(): void {
    this.px = new Map();
  }

  /** The current pixels, and a fresh canvas. */
  take(): Map<string, Px> {
    const out = this.px;
    this.px = new Map();
    return out;
  }

  set = (x: number, y: number, ramp: string, n: Vec = FLAT, off = 0, emis: Glow = null): void => {
    this.px.set(key(Math.floor(x), Math.floor(y)), { ramp, n, off, emis });
  };

  get = (x: number, y: number): Px | undefined => this.px.get(key(x, y));

  /** Take a pixel out (an opening cut through a plate). */
  clear = (x: number, y: number): void => {
    this.px.delete(key(Math.floor(x), Math.floor(y)));
  };

  /** Shift a drawn pixel's tone (wear, seams); nothing where nothing is drawn. */
  shade = (x: number, y: number, d: number): void => {
    const p = this.get(x, y);
    if (p && !p.emis) p.off += d;
  };

  glow = (x: number, y: number, ramp: string, tone: number): void => {
    this.set(x, y, ramp, FLAT, 0, [ramp, tone]);
  };

  line = (x0: number, y0: number, x1: number, y1: number, ramp: string, emis: Glow = null, n: Vec = FLAT, off = 0): void => {
    for (const [x, y] of bresenham(x0, y0, x1, y1)) this.set(x, y, ramp, n, off, emis);
  };

  /** A plated box (edges inclusive): bevelled rim, seams every `panel` pixels, some plates dirtier than others. */
  plate = (x0: number, y0: number, x1: number, y1: number, ramp: string, panel = 0, salt = 0, bevel = true): void => {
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
        this.set(x, y, ramp, n, off);
      }
    }
  };

  /** A round tube or tank seen from above, `r` radius: normals of a sphere. */
  ball = (cx: number, cy: number, r: number, ramp: string): void => {
    const R = Math.ceil(r) + 1;
    for (let y = -R; y <= R; y++) {
      for (let x = -R; x <= R; x++) {
        const qx = Math.floor(cx) + x;
        const qy = Math.floor(cy) + y;
        const dx = (qx + 0.5 - cx) / r;
        const dy = (qy + 0.5 - cy) / r;
        const d2 = dx * dx + dy * dy;
        if (d2 <= 1) this.set(qx, qy, ramp, norm3(dx * 0.9, dy * 0.9, Math.sqrt(1 - d2) + 0.15));
      }
    }
  };

  /** A truss from (x0, y0) to (x1, y1), `w` wide: two rails and a zigzag brace, round-ish across. */
  truss = (x0: number, y0: number, x1: number, y1: number, w: number, ramp: string): void => {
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
        this.set(x, y, ramp, norm3(qx * u * 0.8, qy * u * 0.8, 0.7), rail ? 0 : -1);
      }
    }
  };

  /** A solid tube from (x0, y0) to (x1, y1), `w` wide, a darker ring every `ring` pixels along it. */
  tube = (x0: number, y0: number, x1: number, y1: number, w: number, ramp: string, ring = 0): void => {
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
        this.set(x, y, ramp, norm3(qx * u * 0.9, qy * u * 0.9, Math.sqrt(Math.max(0, 1 - u * u)) + 0.2), ring && Math.floor(a) % ring === 0 ? -1 : 0);
      }
    }
  };

  /** Hazard stripes: ochre and navy bands at 45 degrees, fixed tones (paint, not lit). */
  hazard = (x0: number, y0: number, x1: number, y1: number, worn = 0): void => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const band = Math.floor((x + y + 400) / 3) % 2 === 0;
        const scuffed = worn > 0 && hash(x, y, 91) < worn;
        if (band && !scuffed) this.glow(x, y, 'industrial-ochre', 3);
        else this.set(x, y, 'space-navy', FLAT, 0, ['space-navy', 1]);
      }
    }
  };

  /** Write the canvas's pixels inside (x0, y0, w, h) as a station recipe in art/recipes/stations. */
  emit(o: Emit): void {
    const legend: Record<string, { ramp: string; tone: number; shade: 'flat' }> = {};
    const charOf = new Map<string, string>();
    const rows: string[] = [];
    for (let y = o.y0; y < o.y0 + o.h; y++) {
      let row = '';
      for (let x = o.x0; x < o.x0 + o.w; x++) {
        const p = this.get(x, y);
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
    for (const [k] of this.px) {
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
      manufacturer: o.manufacturer,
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
}
