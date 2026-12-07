import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ART_ROOT } from './lib/build.ts';

/**
 * Draws the Ninth's body (M7-SANCTUM-01, `station.sanctum.ninth`): the grey Glass Shoal rock veined with humstone,
 * Quor crystal spires, and the old round tower on it (plinth, shaft, corbel band, slate cone, orb dormer, arrow slits,
 * door, the tuners' scaffold with two screens, a brass gauge and a mast with a red lamp). It is the concept sheet's
 * tower (docs/design/magitech/sanctums/sanctums.py `tower()`, owner-approved 2026-12-07) ported to a deterministic
 * shape program: per pixel a ramp, a normal, a tone offset or a fixed glowing tone, lit once from the upper left at
 * the upright pose and written as an indexed recipe. In flight the sprite turns flat about its rock (src/render/
 * sanctum-fx.ts) and the sprite-light shader relights it, so the light stays at the upper left.
 *
 * Changed from the sheet: the arrow slits are two pixels wide (one-pixel windows flicker as the sprite turns).
 * The ring, bubble, collar and motes are not in the sprite: they are drawn live (src/render/sanctum-fx.ts).
 *
 * No randomness, no external input. Candidate art. Usage: node tools/art/sanctum-ninth.ts
 */

type Vec = readonly [number, number, number];
interface Px { ramp: string; n: Vec; off: number; emis: readonly [string, number] | null }

const LIGHT: Vec = (() => {
  const l = Math.hypot(-0.6, -0.6, 0.55);
  return [-0.6 / l, -0.6 / l, 0.55 / l];
})();

function norm3(x: number, y: number, z: number): Vec {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}

const FLAT: Vec = [0, 0, 1];
const px = new Map<string, Px>();
const key = (x: number, y: number): string => `${x},${y}`;

function set(x: number, y: number, ramp: string, n: Vec = FLAT, off = 0, emis: readonly [string, number] | null = null): void {
  px.set(key(Math.floor(x), Math.floor(y)), { ramp, n, off, emis });
}

function offset(x: number, y: number, d: number): void {
  const p = px.get(key(x, y));
  if (p) p.off += d;
}

function bresenham(x0: number, y0: number, x1: number, y1: number): [number, number][] {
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

function inside(x: number, y: number, pts: readonly (readonly [number, number])[]): boolean {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]!;
    const [xj, yj] = pts[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-9) + xi) hit = !hit;
  }
  return hit;
}

function rock(r0: number, harm: readonly (readonly [number, number, number])[], ramp: string, craters: readonly (readonly [number, number, number])[]): void {
  const rad = (a: number): number => r0 * (1 + harm.reduce((s, [k, ka, ph]) => s + ka * Math.sin(k * a + ph), 0));
  const R = Math.floor(r0 * 1.5) + 2;
  for (let y = -R; y < R; y++) {
    for (let x = -R; x < R; x++) {
      const qx = x + 0.5;
      const qy = y + 0.5;
      const d = Math.hypot(qx, qy);
      const r = rad(Math.atan2(qy, qx));
      if (d > r) continue;
      const t = d / r;
      const nz = Math.sqrt(Math.max(0, 1 - t * t)) + 0.08;
      // Low, broad lumps: the normal tilts in patches (structure, not noise).
      const bx = 0.35 * Math.sin(qx * 0.31 + qy * 0.17 + 1.3) + 0.25 * Math.sin(qy * 0.43 - qx * 0.12);
      const by = 0.35 * Math.sin(qy * 0.29 - qx * 0.21 + 0.4) + 0.25 * Math.sin(qx * 0.37 + 2.1);
      let n = norm3(qx / r + bx * t, qy / r + by * t, nz);
      let off = 0;
      for (const [cx, cy, cr] of craters) {
        const dd = Math.hypot(qx - cx, qy - cy);
        if (dd < cr) {
          n = norm3((-(qx - cx) / cr) * 0.9, (-(qy - cy) / cr) * 0.9, 0.5);
          off = dd < cr * 0.45 ? -1 : 0;
        } else if (dd < cr + 1.2) n = norm3(((qx - cx) / cr) * 0.8, ((qy - cy) / cr) * 0.8, 0.6);
      }
      set(x, y, ramp, n, off);
    }
  }
}

function cyl(xc: number, hw: number, ytop: number, ybot: number, ramp: string, courses: number, joints: number): void {
  for (let y = Math.trunc(ytop); y < Math.trunc(ybot); y++) {
    for (let x = Math.floor(xc - hw); x < Math.ceil(xc + hw); x++) {
      const u = (x + 0.5 - xc) / Math.max(0.5, hw);
      if (Math.abs(u) > 1) continue;
      const n = norm3(u * 0.95, 0, Math.sqrt(Math.max(0, 1 - 0.9 * u * u)) + 0.1);
      const row = y - ytop;
      let off = 0;
      if (courses && row % courses === courses - 1) off = -1;
      else if (joints && Math.abs(u) < 0.85 && (((x + Math.floor(row / courses) * 3) % joints) + joints) % joints === 0) off = -1;
      set(x, y, ramp, n, off);
    }
  }
}

function cone(xc: number, hw: number, ybase: number, ytip: number, ramp: string, rows: number): void {
  for (let y = ytip; y <= ybase; y++) {
    const k = (y - ytip) / Math.max(1, ybase - ytip);
    const w = Math.max(0.6, hw * k);
    for (let x = Math.floor(xc - w); x < Math.ceil(xc + w); x++) {
      const u = (x + 0.5 - xc) / w;
      if (Math.abs(u) > 1) continue;
      const n = norm3(u * 0.9, -0.45, Math.sqrt(Math.max(0, 1 - 0.8 * u * u)));
      let off = rows && (y - ytip) % rows === rows - 1 && k > 0.2 ? -1 : 0;
      if (rows && off === 0 && k > 0.3 && (((x + Math.floor((y - ytip) / rows) * 2) % 4) + 4) % 4 === 0) off = -1;
      set(x, y, ramp, n, off);
    }
  }
}

function box(x0: number, y0: number, x1: number, y1: number, ramp: string, bevel = true): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      let n: Vec = FLAT;
      if (bevel && x === x0) n = norm3(-0.8, 0, 0.6);
      else if (bevel && x === x1) n = norm3(0.8, 0, 0.6);
      else if (bevel && y === y0) n = norm3(0, -0.8, 0.6);
      set(x, y, ramp, n);
    }
  }
}

function poly(pts: readonly (readonly [number, number])[], ramp: string, emis: readonly [string, number] | null): void {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) if (inside(x + 0.5, y + 0.5, pts)) set(x, y, ramp, FLAT, 0, emis);
  }
}

function line(x0: number, y0: number, x1: number, y1: number, ramp: string, emis: readonly [string, number] | null = null, n: Vec = FLAT): void {
  for (const [x, y] of bresenham(x0, y0, x1, y1)) set(x, y, ramp, n, 0, emis);
}

function disc(cx: number, cy: number, r: number, ramp: string, emis: readonly [string, number] | null = null): void {
  const R = Math.trunc(r) + 1;
  for (let y = -R; y <= R; y++) {
    for (let x = -R; x <= R; x++) {
      const qx = Math.floor(cx) + x;
      const qy = Math.floor(cy) + y;
      if (Math.hypot(qx + 0.5 - cx, qy + 0.5 - cy) <= r) set(qx, qy, ramp, norm3((qx + 0.5 - cx) / r, (qy + 0.5 - cy) / r, 0.8), 0, emis);
    }
  }
}

/** A pointed prism growing from (bx, by) toward `ang` (0 = up): two facets and a lit ridge. */
function crystal(bx: number, by: number, ang: number, length: number, width: number, ramp: string): void {
  const ax = Math.sin(ang);
  const ay = -Math.cos(ang);
  const qx = -ay;
  const qy = ax;
  const pts = [[bx - qx * width, by - qy * width], [bx + ax * length, by + ay * length], [bx + qx * width, by + qy * width]] as const;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)) - 1; y < Math.ceil(Math.max(...ys)) + 2; y++) {
    for (let x = Math.floor(Math.min(...xs)) - 1; x < Math.ceil(Math.max(...xs)) + 2; x++) {
      const cx = x + 0.5;
      const cy = y + 0.5;
      if (!inside(cx, cy, pts)) continue;
      const side = (cx - bx) * qx + (cy - by) * qy;
      const sg = side > 0 ? 1 : -1;
      set(x, y, ramp, norm3(qx * 0.75 * sg + ax * 0.3, qy * 0.75 * sg + ay * 0.3, 0.6), Math.abs(side) < 0.6 ? 1 : 0);
    }
  }
}

/** A footing of rock heaped round the tower's base, so it sits in the rock, not on it. */
function mound(cx: number, cy: number, rx: number, ry: number, ramp: string): void {
  for (let y = Math.trunc(cy - ry) - 1; y < Math.trunc(cy + ry) + 2; y++) {
    for (let x = Math.trunc(cx - rx) - 1; x < Math.trunc(cx + rx) + 2; x++) {
      const u = (x + 0.5 - cx) / rx;
      const v = (y + 0.5 - cy) / ry;
      if (u * u + v * v <= 1) set(x, y, ramp, norm3(u * 0.6, v * 0.9 - 0.3, 0.7));
    }
  }
}

// ---------------------------------------------------------------- the Ninth (sanctums.py tower())
rock(27, [[2, 0.06, 0.4], [3, 0.08, 1.9], [5, 0.04, 0.7], [7, 0.03, 2.2]], 'silicate-rock', [[-9, 8, 4], [11, 10, 3], [3, 17, 2.5], [-15, -4, 2.5]]);
// Humstone veins: ours, violet, lit from inside.
for (const pts of [[[-22, 2], [-17, -2], [-11, -1], [-6, -6]], [[5, 4], [10, 1], [17, 3]], [[-3, 22], [-1, 14]]] as const) {
  for (let i = 0; i + 1 < pts.length; i++) line(pts[i]![0], pts[i]![1], pts[i + 1]![0], pts[i + 1]![1], 'magic-violet', ['magic-violet', 3]);
}
for (const [x, y] of [[-17, -2], [10, 1]] as const) set(x, y, 'magic-violet', FLAT, 0, ['magic-violet', 5]);
// Quor spires in their own violet, growing at angles from the rock.
crystal(-19, -10, -0.9, 15, 3.2, 'quor-violet');
crystal(-14, -16, -0.5, 10, 2.4, 'quor-violet');
crystal(20, -6, 1.05, 12, 2.8, 'quor-violet');
crystal(14, 18, 2.5, 9, 2.4, 'quor-violet');
mound(0, -21, 15, 5, 'silicate-rock');
// The tower: plinth, shaft, corbel band with crenel notches, slate cone.
cyl(0, 10, -30, -19, 'belt-rock', 3, 4);
cyl(0, 7.5, -51, -29, 'belt-rock', 4, 5);
cyl(0, 9.5, -55, -50, 'belt-rock', 2, 3);
for (let x = -9; x < 10; x += 3) {
  offset(x, -55, -2);
  offset(x, -54, -1);
}
cone(0, 11, -55, -73, 'steel', 3);
// The dormer with the old orb, still lit.
box(-4, -65, 3, -59, 'steel');
disc(-0.5, -62, 2.3, 'magic-violet', ['magic-violet', 3]);
set(-1, -63, 'magic-violet', FLAT, 0, ['magic-violet', 5]);
for (const [x, y] of [[-3, -60], [2, -60], [-3, -64], [2, -64]] as const) set(x, y, 'klykk-brass', FLAT, 0, ['klykk-brass', 3]);
// Arrow slits, two pixels wide so they hold steady as the rock turns: two violet (the tuning room), one warm lamp.
for (const [x, y, glow] of [[-4, -47, ['magic-violet', 3]], [2, -40, ['exhaust', 2]], [-3, -34, ['magic-violet', 2]]] as const) {
  for (let k = 0; k < 3; k++) for (let w = 0; w < 2; w++) set(x + w, y + k, 'space-navy', FLAT, 0, glow);
}
// A dark door at the foot, with a lamp.
box(-2, -27, 1, -22, 'space-navy', false);
set(2, -27, 'exhaust', FLAT, 0, ['exhaust', 2]);
// The tuners' refit: a scaffold on the right with two screens, a cable into the rock.
for (let y = -48; y < -24; y++) set(9, y, 'steel', norm3(0.6, 0, 0.8));
for (let y = -48; y < -24; y += 4) line(8, y, 15, y, 'steel');
line(15, -48, 15, -25, 'steel');
box(10, -47, 14, -43, 'steel', false);
poly([[11, -46], [14, -46], [14, -44], [11, -44]], 'coolant-teal', ['coolant-teal', 3]);
box(10, -40, 14, -36, 'steel', false);
poly([[11, -39], [14, -39], [14, -37], [11, -37]], 'coolant-teal', ['coolant-teal', 2]);
set(12, -38, 'coolant-teal', FLAT, 0, ['coolant-teal', 4]);
line(15, -26, 22, -12, 'steel');
bresenham(15, -27, 22, -13).forEach(([x, y], i) => {
  if (i % 3 === 0) set(x, y, 'coolant-teal', FLAT, 0, ['coolant-teal', 3]);
});
// A brass gauge bolted on the tower face: the measurement of the house.
disc(-3.5, -42.5, 2.6, 'klykk-brass');
set(-4, -43, 'space-navy', FLAT, 0, ['space-navy', 1]);
set(-3, -44, 'klykk-brass', FLAT, 0, ['klykk-brass', 4]);
// The mast on the cone's tip with a red lamp.
line(0, -73, 0, -76, 'steel', null, norm3(-0.6, 0, 0.8));
set(-1, -75, 'steel', norm3(-0.6, 0, 0.8));
set(1, -75, 'steel', norm3(0.6, 0, 0.8));
set(0, -77, 'hazard-red', FLAT, 0, ['hazard-red', 3]);

// ---------------------------------------------------------------- light once, upright, and index
const ramps = (JSON.parse(readFileSync(join(ART_ROOT, 'style/palette.json'), 'utf8')) as { ramps: Record<string, string[]> }).ramps;

/** The concept sheet's four light levels spread over the ramp (sanctums.py tone_for). */
function toneFor(ramp: string, lam: number, off: number): number {
  const n = ramps[ramp]!.length;
  const lvl = lam < 0.2 ? 0 : lam < 0.6 ? 1 : lam < 0.84 ? 2 : 3;
  return Math.max(0, Math.min(n - 1, 1 + Math.round((lvl * (n - 2)) / 3) + off));
}

const X0 = -36;
const Y0 = -79;
const W = 72;
const H = 116;
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const legend: Record<string, { ramp: string; tone: number; shade: 'flat' }> = {};
const charOf = new Map<string, string>();
const rows: string[] = [];
for (let y = Y0; y < Y0 + H; y++) {
  let row = '';
  for (let x = X0; x < X0 + W; x++) {
    const p = px.get(key(x, y));
    if (!p) {
      row += '.';
      continue;
    }
    const [ramp, tone] = p.emis ?? [p.ramp, toneFor(p.ramp, p.n[0] * LIGHT[0] + p.n[1] * LIGHT[1] + p.n[2] * LIGHT[2], p.off)];
    const k = `${ramp}:${tone}`;
    let ch = charOf.get(k);
    if (ch === undefined) {
      ch = CHARS[charOf.size];
      if (ch === undefined) throw new Error('too many colours for one recipe legend');
      charOf.set(k, ch);
      legend[ch] = { ramp, tone, shade: 'flat' };
    }
    row += ch;
  }
  rows.push(row);
}
for (const [k] of px) {
  const [x, y] = k.split(',').map(Number) as [number, number];
  if (x < X0 + 1 || x >= X0 + W - 1 || y < Y0 + 1 || y >= Y0 + H - 1) throw new Error(`pixel ${k} leaves no room for the outline`);
}

const out = {
  id: 'station.sanctum.ninth',
  assetVersion: 1,
  kind: 'station',
  approval: 'candidate',
  description:
    'The Ninth (M7-SANCTUM-01): a sigil sanctum in the Glass Shoal. A grey rock veined with violet humstone and grown with Quor spires; an old round stone tower with a slate cone, an orb dormer, arrow slits and a door; the tuners’ scaffold with two teal screens, a brass gauge, a mast with a red lamp. Lit from the upper left at the upright pose; turns about the rock centre (the pivot) in flight. Ring, bubble, collar and motes are drawn live (src/render/sanctum-fx.ts). Drawn by tools/art/sanctum-ninth.ts from the owner-approved concept (docs/design/magitech/sanctums/).',
  forward: 'north',
  species: 'quor',
  size: [W, H],
  pivot: [-X0, -Y0],
  mirror: false,
  outline: { ramp: 'space-navy', tone: 0 },
  legend,
  rows,
  anchors: [],
};
const path = join(ART_ROOT, 'recipes/stations/sanctum-ninth.json');
writeFileSync(path, `${JSON.stringify(out, null, 2)}\n`);
console.log(`wrote ${path} (${charOf.size} colours)`);
