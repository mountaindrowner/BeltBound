import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DOCK_NINE } from '../../src/render/station-life.ts';
import { ART_ROOT } from './lib/build.ts';

/**
 * Draws Dock Nine as a port (M7-STATION-PILOT, `station.union.dock-nine-port`): the owner asked for stations "much
 * larger and nuanced and detailed" (2026-12-10). About 520 px across at scale 1, Union industrial: a habitation ring
 * with lit windows on a hub with a glass dome, a two-bay hangar block with its mouths to the south, docking booms,
 * the Long Arm (a heavy bay under a girder with a cab), the Breakwater pier for capitals on struts to the west, a tank
 * farm with a gantry, a container yard with crane rails, a lattice mast with dishes and a beacon housing, a radar
 * pedestal, solar wings, a radiator, hazard stripes and wear (dirty panels, scorch at the mouths, a missing plate).
 *
 * The geometry is shared with the station's moving parts (src/render/station-life.ts `DOCK_NINE`), so the doors,
 * clamps, crane, radar and lamps the flight scene draws sit where this art leaves room for them. Besides the body it
 * writes the parts: the hangar roof (drawn again over a ship in a bay), the roller door, a clamp head, the crane
 * bridge, its trolley, a container and the radar dish.
 *
 * Same method as tools/art/sanctum-ninth.ts: per pixel a ramp, a normal, a tone offset or a fixed glowing tone, lit
 * once from the upper left and written as an indexed recipe. No randomness (wear comes from a fixed hash), no
 * external input. Candidate art. Usage: node tools/art/dock-nine-port.ts
 */

type Vec = readonly [number, number, number];
type Glow = readonly [string, number] | null;
interface Px { ramp: string; n: Vec; off: number; emis: Glow }

const LIGHT: Vec = (() => {
  const l = Math.hypot(-0.6, -0.6, 0.55);
  return [-0.6 / l, -0.6 / l, 0.55 / l];
})();

function norm3(x: number, y: number, z: number): Vec {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}

const FLAT: Vec = [0, 0, 1];
const key = (x: number, y: number): string => `${x},${y}`;
let px = new Map<string, Px>();

function set(x: number, y: number, ramp: string, n: Vec = FLAT, off = 0, emis: Glow = null): void {
  px.set(key(Math.floor(x), Math.floor(y)), { ramp, n, off, emis });
}

function get(x: number, y: number): Px | undefined {
  return px.get(key(x, y));
}

/** Shift a drawn pixel's tone (wear, seams); nothing where nothing is drawn. */
function shade(x: number, y: number, d: number): void {
  const p = get(x, y);
  if (p && !p.emis) p.off += d;
}

function glow(x: number, y: number, ramp: string, tone: number): void {
  set(x, y, ramp, FLAT, 0, [ramp, tone]);
}

/** A fixed hash of a pixel and a salt, 0..1: wear and window patterns without randomness. */
function hash(x: number, y: number, salt: number): number {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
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

function line(x0: number, y0: number, x1: number, y1: number, ramp: string, emis: Glow = null, n: Vec = FLAT, off = 0): void {
  for (const [x, y] of bresenham(x0, y0, x1, y1)) set(x, y, ramp, n, off, emis);
}

/** A plated box (edges inclusive): bevelled rim, seams every `panel` pixels, some plates dirtier than others. */
function plate(x0: number, y0: number, x1: number, y1: number, ramp: string, panel = 0, salt = 0, bevel = true): void {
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
function ball(cx: number, cy: number, r: number, ramp: string): void {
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
function truss(x0: number, y0: number, x1: number, y1: number, w: number, ramp: string): void {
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
function tube(x0: number, y0: number, x1: number, y1: number, w: number, ramp: string, ring = 0): void {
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

/** Hazard stripes: ochre and navy bands at 45 degrees, fixed tones (paint, not lit). */
function hazard(x0: number, y0: number, x1: number, y1: number, worn = 0): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const band = Math.floor((x + y + 400) / 3) % 2 === 0;
      const scuffed = worn > 0 && hash(x, y, 91) < worn;
      if (band && !scuffed) glow(x, y, 'industrial-ochre', 3);
      else set(x, y, 'space-navy', FLAT, 0, ['space-navy', 1]);
    }
  }
}

// ---------------------------------------------------------------- the body
const D = DOCK_NINE;

function drawBody(): void {
  // Struts to the Breakwater pier and the radiator go under everything.
  for (const y of D.pier.struts) truss(-112, y, D.pier.x1 + 1, y, 7, 'steel');
  // Radiator: a long fin panel off the ring to the south-west, warm at the root.
  {
    const [fx, fy] = D.radiator.from;
    const [tx, ty] = D.radiator.to;
    const len = Math.hypot(tx - fx, ty - fy);
    const ax = (tx - fx) / len;
    const ay = (ty - fy) / len;
    const qx = -ay;
    const qy = ax;
    for (let y = fy - 30; y <= ty + 30; y++) {
      for (let x = tx - 30; x <= fx + 30; x++) {
        const rx = x + 0.5 - fx;
        const ry = y + 0.5 - fy;
        const a = rx * ax + ry * ay;
        const c = rx * qx + ry * qy;
        const half = 10 + (a / len) * 6;
        if (a < 0 || a > len || Math.abs(c) > half) continue;
        const edge = Math.abs(c) > half - 1.2 || a > len - 1.5;
        if (Math.abs(c) < 1.6) set(x, y, 'steel', norm3(qx * c * 0.5, qy * c * 0.5, 0.8));
        else if (edge) set(x, y, 'steel', norm3(qx * Math.sign(c) * 0.6, qy * Math.sign(c) * 0.6, 0.7));
        else {
          const rib = Math.floor(a) % 4 === 0;
          const hot = a < 14 && !rib;
          if (hot) glow(x, y, 'exhaust', a < 7 ? 1 : 0);
          else set(x, y, 'steel', norm3(-ax * 0.3, -ay * 0.3, 0.9), rib ? 1 : -1);
        }
      }
    }
  }
  // Spokes from the hub to the ring, on the diagonals (the hangar block takes the south).
  for (const ang of [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4]) {
    tube(Math.cos(ang) * 50, Math.sin(ang) * 50, Math.cos(ang) * 110, Math.sin(ang) * 110, 9, 'steel', 6);
  }
  // A north spoke under the mast, and an east one to the Long Arm.
  tube(0, -50, 0, -110, 8, 'steel', 6);
  // Habitation ring: a torus band, steel with ochre armour on its outer face, a row of windows on its crown.
  const mid = (D.ring.inner + D.ring.outer) / 2;
  const halfW = (D.ring.outer - D.ring.inner) / 2;
  for (let y = -D.ring.outer - 1; y <= D.ring.outer + 1; y++) {
    for (let x = -D.ring.outer - 1; x <= D.ring.outer + 1; x++) {
      const qx = x + 0.5;
      const qy = y + 0.5;
      const d = Math.hypot(qx, qy);
      if (d < D.ring.inner || d > D.ring.outer) continue;
      const u = (d - mid) / halfW;
      const rx = qx / d;
      const ry = qy / d;
      const n = norm3(rx * u * 0.9, ry * u * 0.9, Math.sqrt(Math.max(0, 1 - 0.8 * u * u)) + 0.1);
      const ang = Math.atan2(qy, qx);
      const seg = Math.floor(((ang + Math.PI) / (2 * Math.PI)) * 48);
      const segPos = (((ang + Math.PI) / (2 * Math.PI)) * 48) % 1;
      const seam = segPos < 1.1 / ((2 * Math.PI * d) / 48);
      const armour = u > 0.42 && seg % 2 === 0;
      let off = seam ? -1 : 0;
      if (!seam && hash(seg, Math.floor(u * 3), 7) < 0.2) off = -1;
      set(x, y, armour ? 'industrial-ochre' : 'steel', n, off);
    }
  }
  // Windows: two rows of lit cabins along the ring's crown; some dark, a warm few, a teal few.
  for (const rr of [mid - 4, mid + 3]) {
    const count = Math.floor((2 * Math.PI * rr) / 5);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      if (Math.sin(a) > 0.8) continue; // under the hangar block
      const x = Math.floor(Math.cos(a) * rr);
      const y = Math.floor(Math.sin(a) * rr);
      const h = hash(i, Math.round(rr), 3);
      if (h < 0.28) {
        glow(x, y, 'space-navy', 1);
        glow(x + 1, y, 'space-navy', 1);
      } else {
        const lit: readonly [string, number] = h < 0.82 ? ['industrial-ochre', 4] : h < 0.92 ? ['exhaust', 3] : ['coolant-teal', 4];
        glow(x, y, lit[0], lit[1]);
        glow(x + 1, y, lit[0], lit[1] - 1);
      }
    }
  }
  // Hub: a plated drum, an ochre collar, a navy glass dome with teal frames, humstone cells in the collar.
  for (let y = -D.hub - 1; y <= D.hub + 1; y++) {
    for (let x = -D.hub - 1; x <= D.hub + 1; x++) {
      const qx = x + 0.5;
      const qy = y + 0.5;
      const d = Math.hypot(qx, qy);
      if (d > D.hub) continue;
      const t = d / D.hub;
      const n = norm3((qx / D.hub) * 0.55, (qy / D.hub) * 0.55, Math.sqrt(Math.max(0, 1 - 0.3 * t * t)));
      const ang = Math.atan2(qy, qx);
      const seg = Math.floor(((ang + Math.PI) / (2 * Math.PI)) * 24);
      if (d > D.hub - 3) set(x, y, 'steel', norm3((qx / d) * 0.8, (qy / d) * 0.8, 0.6));
      else if (d > 40) set(x, y, 'industrial-ochre', n, ((ang + Math.PI) / (2 * Math.PI)) * 24 % 1 < 0.08 ? -1 : hash(seg, 1, 11) < 0.25 ? -1 : 0);
      else if (d > 36) set(x, y, 'steel', n, -1);
      else if (d > 22) set(x, y, 'steel', n, Math.floor(d) === 29 ? -1 : 0);
      else if (d > 20) set(x, y, 'steel', norm3((qx / d) * 0.7, (qy / d) * 0.7, 0.7), 1);
      else {
        const frame = Math.abs(qx) < 0.8 || Math.abs(qy) < 0.8 || Math.abs(Math.abs(qx) - Math.abs(qy)) < 0.9;
        if (frame) set(x, y, 'steel', n, -1);
        else set(x, y, 'space-navy', norm3((qx / 20) * 0.9, (qy / 20) * 0.9, 0.5));
      }
    }
  }
  // The dome's catch-light and a few lit decks under the glass.
  for (const [x, y] of [[-12, -12], [-11, -12], [-12, -11], [-10, -13]] as const) glow(x, y, 'coolant-teal', 4);
  for (const [x, y] of [[6, 8], [9, 4], [-7, 10], [11, -6]] as const) glow(x, y, 'coolant-teal', 2);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const cx = Math.round(Math.cos(a) * 48);
    const cy = Math.round(Math.sin(a) * 48);
    plate(cx - 3, cy - 3, cx + 2, cy + 2, 'steel');
    glow(cx - 1, cy - 1, 'magic-violet', 3);
    glow(cx, cy - 1, 'magic-violet', 4);
    glow(cx - 1, cy, 'magic-violet', 2);
    glow(cx, cy, 'magic-violet', 3);
  }
  // Mast: a lattice tower north off the ring, two dishes, the beacon housing (the lamp itself blinks live).
  for (let y = D.mast.y0; y <= D.mast.y1; y++) {
    set(-3, y, 'steel', norm3(-0.7, 0, 0.7));
    set(3, y, 'steel', norm3(0.7, 0, 0.7));
    const k = (y - D.mast.y0) % 8;
    if (k === 0) for (let x = -2; x <= 2; x++) set(x, y, 'steel', FLAT, -1);
    else {
      set(-3 + Math.round((k / 8) * 6), y, 'steel', FLAT, -1);
      set(3 - Math.round((k / 8) * 6), y, 'steel', FLAT, -1);
    }
  }
  plate(-4, D.mast.y0 - 3, 4, D.mast.y0 + 1, 'steel');
  glow(-2, D.mast.y0 - 1, 'hazard-red', 1);
  glow(2, D.mast.y0 - 1, 'hazard-red', 1);
  for (const [cx, cy, side] of [[-11, -176, -1], [11, -204, 1], [-9, -150, -1]] as const) {
    line(side * 3, cy, cx - side * 3, cy, 'steel');
    ball(cx, cy, 5.5, 'steel');
    set(cx - 1, cy - 1, 'space-navy', FLAT);
    glow(cx, cy, 'industrial-ochre', 4);
  }
  // Radar pedestal on a truss off the ring (the dish turns live).
  {
    const [rx, ry] = D.radar;
    const a = Math.atan2(ry, rx);
    truss(Math.cos(a) * 128, Math.sin(a) * 128, rx, ry, 6, 'steel');
    ball(rx, ry, 6.5, 'steel');
    ball(rx, ry, 2.5, 'industrial-ochre');
  }
  // Solar wings on a spar east of the ring: navy cells in teal frames, tilted to the sun.
  truss(95, -94, D.solar.x1 + 2, -94, 6, 'steel');
  for (const [x0, x1] of [[D.solar.x0, 196], [204, D.solar.x1]] as const) {
    for (let y = D.solar.y0; y <= D.solar.y1; y++) {
      if (y >= -97 && y <= -91) continue;
      for (let x = x0; x <= x1; x++) {
        const frame = x === x0 || x === x1 || y === D.solar.y0 || y === D.solar.y1;
        const grid = (x - x0) % 6 === 0 || (y - D.solar.y0) % 5 === 0;
        if (frame) set(x, y, 'steel', norm3(-0.3, -0.3, 0.9));
        else if (grid) set(x, y, 'coolant-teal', norm3(-0.2, -0.2, 0.95), -1);
        else set(x, y, 'space-navy', norm3(-0.35, -0.35, 0.85), (x - x0) % 6 === 1 && (y - D.solar.y0) % 5 === 1 ? 1 : 0);
      }
    }
  }
  // The Long Arm: a box girder east off the ring for heavy hulls, ochre-plated, a cab at the tip, clamp mounts below.
  {
    const { x0, x1, y0, y1, cab, clamps } = D.arm;
    for (let y = y0; y <= y1; y++) {
      for (let x = 126; x <= x1; x++) {
        const rail = y <= y0 + 1 || y >= y1 - 1;
        const k = (x - 126) % 18;
        const v = y - y0 - 2;
        const span = y1 - y0 - 4;
        const brace = Math.abs(k - (v / span) * 18) < 1.1 || Math.abs(18 - k - (v / span) * 18) < 1.1;
        const post = k === 0;
        if (rail) set(x, y, 'industrial-ochre', norm3(0, y <= y0 + 1 ? -0.7 : 0.7, 0.7), (Math.floor((x - 126) / 9) % 2) * -1);
        else if (brace || post) set(x, y, 'steel', FLAT, -1);
        else if (x > x0 + 4 && v > 2 && v < span - 2 && (x - 126) % 18 > 3 && (x - 126) % 18 < 15 && y === Math.round((y0 + y1) / 2)) set(x, y, 'coolant-teal', FLAT, -1);
      }
    }
    // A walkway tube down the girder's middle.
    tube(126, (y0 + y1) / 2, cab.x0, (y0 + y1) / 2, 4, 'steel', 9);
    hazard(x1 - 14, y0, x1 - 10, y1, 0.15);
    plate(cab.x0, cab.y0, cab.x1, cab.y1, 'steel', 0);
    plate(cab.x0 + 2, cab.y0 + 2, cab.x1 - 2, cab.y0 + 6, 'industrial-ochre', 0);
    for (let x = cab.x0 + 3; x <= cab.x1 - 3; x += 3) {
      glow(x, cab.y1 - 4, 'coolant-teal', 3);
      glow(x + 1, cab.y1 - 4, 'coolant-teal', 2);
    }
    for (let y = cab.y0 + 9; y <= cab.y1 - 7; y += 3) glow(cab.x1 - 2, y, 'industrial-ochre', 4);
    for (const cx of clamps) {
      plate(cx - 5, y1 - 1, cx + 4, y1 + 2, 'steel');
      glow(cx - 1, y1 + 1, 'hazard-red', 2);
      glow(cx, y1 + 1, 'hazard-red', 2);
    }
    // The bay's floor markings under the arm: a painted box where a heavy hull moors.
    for (let x = 160; x <= 248; x += 4) {
      glow(x, y1 + 5, 'industrial-ochre', 1);
    }
  }
  // The Breakwater pier for capitals: a long girder on two struts, bollards and clamp mounts on its west face.
  {
    const { x0, x1, y0, y1, clamps } = D.pier;
    plate(x0, y0, x1, y1, 'steel', 0);
    for (let y = y0 + 1; y < y1; y++) {
      for (let x = x0 + 2; x <= x1 - 2; x++) {
        const k = (y - y0) % 14;
        if (k === 0) set(x, y, 'steel', FLAT, -1);
        else if (x >= x0 + 4 && x <= x1 - 4) set(x, y, 'industrial-ochre', FLAT, hash(Math.floor((y - y0) / 14), 2, 13) < 0.3 ? -1 : 0);
      }
    }
    hazard(x0, y0, x1, y0 + 6, 0.1);
    hazard(x0, y1 - 6, x1, y1, 0.1);
    for (const cy of clamps) {
      plate(x0 - 2, cy - 5, x0 + 2, cy + 4, 'steel');
      glow(x0 - 1, cy - 1, 'hazard-red', 2);
      glow(x0 - 1, cy, 'hazard-red', 2);
    }
    for (let y = y0 + 12; y < y1 - 10; y += 20) ball(x1 - 4, y, 2.2, 'steel');
  }
  // Tank farm north-west of the ring: a lattice deck, six pressure tanks, teal coolant pipes, a gantry over them.
  {
    const { x0, x1, y0, y1, xs, ys, r } = D.tanks;
    truss(-58, y1, -58, -116, 8, 'steel');
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const rim = x <= x0 + 1 || x >= x1 - 1 || y <= y0 + 1 || y >= y1 - 1;
        const grid = (x - x0) % 8 === 0 || (y - y0) % 8 === 0;
        if (rim) set(x, y, 'steel', x <= x0 + 1 ? norm3(-0.7, 0, 0.7) : y <= y0 + 1 ? norm3(0, -0.7, 0.7) : FLAT);
        else if (grid) set(x, y, 'steel', FLAT, -1);
        else set(x, y, 'space-navy', FLAT, 0, ['space-navy', 0]);
      }
    }
    for (const y of ys) line(x0 + 4, y + 15, x1 - 4, y + 15, 'coolant-teal', null, norm3(0, -0.5, 0.8));
    line(-20, y0 + 4, -20, y1 - 2, 'coolant-teal', null, norm3(-0.5, 0, 0.8));
    xs.forEach((cx, i) => {
      ys.forEach((cy, j) => {
        const coolant = i === 2 && j === 0;
        ball(cx, cy, r, coolant ? 'coolant-teal' : 'industrial-ochre');
        for (let x = cx - r + 2; x <= cx + r - 3; x++) shade(x, cy + 2, -1);
        glow(cx + 3, cy + 4, 'hazard-red', 2);
        if (hash(i, j, 17) < 0.5) for (let k = 0; k < 4; k++) shade(cx + 5 - k, cy - 7 + k, -1);
      });
    });
    // The gantry: a girder bridge across the farm with a hoist.
    for (let x = x0 - 1; x <= x1 + 1; x++) {
      set(x, -174, 'steel', norm3(0, -0.7, 0.7));
      set(x, -172, 'steel', norm3(0, 0.7, 0.7), -1);
      if ((x - x0) % 6 === 0) set(x, -173, 'steel', FLAT, -1);
    }
    plate(-46, -177, -38, -169, 'industrial-ochre');
    glow(-42, -173, 'hazard-red', 3);
  }
  // Container yard north-east: a dark deck, crane rails (the crane runs live), stacks in mixed paint.
  {
    const { x0, x1, y0, y1 } = D.yard;
    truss(40, y1, 40, -128, 8, 'steel');
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const grid = (x - x0) % 12 === 0 || (y - y0) % 12 === 0;
        set(x, y, 'steel', FLAT, grid ? -1 : -1 + (hash(Math.floor(x / 12), Math.floor(y / 12), 19) < 0.15 ? -1 : 0));
      }
    }
    for (let x = x0 - 2; x <= x1 + 2; x++) {
      set(x, y0 - 2, 'steel', norm3(0, -0.7, 0.7), 1);
      set(x, y0 - 1, 'steel', FLAT, -1);
      set(x, y1 + 1, 'steel', FLAT, -1);
      set(x, y1 + 2, 'steel', norm3(0, 0.7, 0.7), 1);
    }
    hazard(x0 - 2, y0 - 6, x0 + 6, y0 - 3);
    hazard(x1 - 6, y0 - 6, x1 + 2, y0 - 3);
    const paints = ['industrial-ochre', 'hazard-red', 'coolant-teal', 'steel', 'industrial-ochre', 'klykk-brass'];
    const box = (bx: number, by: number, paint: string): void => {
      plate(bx, by, bx + 5, by + 9, paint);
      for (let y = by + 2; y <= by + 7; y += 2) for (let x = bx + 1; x <= bx + 4; x++) shade(x, y, -1);
    };
    // The two stacks the crane works between, and fixed rows in the middle.
    for (let i = 0; i < 4; i++) box(D.yard.x0 + 6, y0 + 8 + i * 13, paints[i % paints.length]!);
    for (let i = 0; i < 3; i++) box(D.yard.x1 - 16, y0 + 21 + i * 13, paints[(i + 2) % paints.length]!);
    for (let c = 0; c < 7; c++) {
      for (let r = 0; r < 4; r++) {
        if (hash(c, r, 23) < 0.22) continue;
        box(40 + c * 9, y0 + 8 + r * 15, paints[Math.floor(hash(c, r, 29) * paints.length)]!);
      }
    }
  }
  // The hangar block: two bays under one armoured roof, their mouths to the south behind roller doors.
  drawHangar();
  // Docking booms off the lip (their guide lamps chase live), each tipped with a red cap.
  for (const bx of D.booms.xs) {
    for (let y = D.booms.y0; y <= D.booms.y1; y++) {
      set(bx - 1, y, 'steel', norm3(-0.7, 0, 0.7));
      set(bx, y, 'steel', FLAT, (y - D.booms.y0) % 6 === 0 ? -1 : 0);
      set(bx + 1, y, 'steel', norm3(0.7, 0, 0.7), -1);
    }
    plate(bx - 2, D.booms.y1 - 1, bx + 2, D.booms.y1 + 1, 'steel');
    glow(bx, D.booms.y1, 'hazard-red', 3);
  }
}

function drawHangar(): void {
  const { x0, x1, y0 } = D.block;
  // Walls and floor: the doorway rows are dark hangar inside, the walls between bays are steel piers.
  for (let y = D.doorY0; y <= D.doorY1; y++) {
    for (let x = x0; x <= x1; x++) {
      const bay = D.bays.find((b) => x >= b.x0 && x < b.x1);
      if (bay) {
        const lamp = y === D.doorY1 - 1 && (x - bay.x0) % 8 === 4;
        if (lamp) glow(x, y, 'industrial-ochre', 2);
        else set(x, y, 'space-navy', FLAT, 0, ['space-navy', 0]);
      } else set(x, y, 'steel', x === x0 ? norm3(-0.7, 0, 0.7) : x === x1 ? norm3(0.7, 0, 0.7) : FLAT, y === D.doorY0 ? -1 : 0);
    }
  }
  // The lip: a striped threshold the ships cross.
  hazard(x0, D.doorY1 + 1, x1, D.lipY1, 0.12);
  for (let x = x0; x <= x1; x++) set(x, D.lipY1, 'steel', norm3(0, 0.7, 0.7), -1);
  drawRoof(x0, y0, x1, D.doorY0 - 1);
}

/** The hangar roof (the same pixels are written again as the roof part, drawn over a ship in a bay). */
function drawRoof(x0: number, y0: number, x1: number, y1: number): void {
  plate(x0, y0, x1, y1, 'industrial-ochre', 12, 0);
  for (const [gx, gy] of [[1, 2], [5, 1], [12, 4], [15, 2], [9, 6]] as const) for (let y = y0 + gy * 12 + 1; y < y0 + gy * 12 + 12; y++) for (let x = x0 + gx * 12 + 1; x < x0 + gx * 12 + 12; x++) shade(x, y, -1);
  // A steel spine over the middle wall and the side walls.
  for (const sx of [x0 + 5, 0, x1 - 5]) {
    for (let y = y0 + 1; y < y1; y++) {
      for (let x = sx - 3; x <= sx + 2; x++) set(x, y, 'steel', x === sx - 3 ? norm3(-0.7, 0, 0.7) : x === sx + 2 ? norm3(0.7, 0, 0.7) : FLAT, (y - y0) % 10 === 0 ? -1 : 0);
    }
  }
  for (const bay of D.bays) {
    const cx = Math.round((bay.x0 + bay.x1) / 2);
    // Skylights: a strip of lit windows across each bay's roof (work lights below).
    for (let x = bay.x0 + 6; x <= bay.x1 - 6; x++) {
      if ((x - bay.x0) % 5 === 0) {
        set(x, y0 + 10, 'steel', FLAT, -1);
        set(x, y0 + 11, 'steel', FLAT, -1);
      } else {
        glow(x, y0 + 10, 'industrial-ochre', 4);
        glow(x, y0 + 11, 'industrial-ochre', 3);
      }
    }
    // Vents with grime streaks running south (the way the hangar breathes out).
    for (const vx of [bay.x0 + 12, bay.x1 - 20]) {
      plate(vx, y0 + 22, vx + 8, y0 + 28, 'steel');
      for (let x = vx + 1; x <= vx + 7; x += 2) for (let y = y0 + 23; y <= y0 + 27; y++) set(x, y, 'space-navy', FLAT, 0, ['space-navy', 0]);
      for (let k = 0; k < 14; k++) if (hash(vx, k, 37) < 0.7) shade(vx + 2 + (k % 5), y0 + 30 + k, -1);
    }
    // The bay's number in big roof paint: one bar or two.
    const n = bay.berth.endsWith('one') ? 1 : 2;
    for (let i = 0; i < n; i++) {
      const bx = cx - (n === 1 ? 2 : 7) + i * 10;
      for (let y = y0 + 40; y <= y0 + 62; y++) for (let x = bx; x <= bx + 4; x++) if (hash(x, y, 41) > 0.06) glow(x, y, 'steel', 4);
    }
    // Scorch at the mouth: thrust from a thousand dockings.
    for (let y = y1 - 14; y <= y1 - 6; y++) {
      for (let x = cx - 26; x <= cx + 26; x++) if (hash(x, y, 43) < 0.35 - Math.abs(x - cx) / 120) shade(x, y, -1);
    }
  }
  // Chevrons along the roof's south edge, pointing into the bays.
  hazard(x0 + 1, y1 - 4, x1 - 1, y1 - 1, 0.1);
  // A missing roof plate on the east side, its ribs showing.
  for (let y = y0 + 73; y <= y0 + 78; y++) for (let x = x1 - 18; x <= x1 - 10; x++) set(x, y, 'space-navy', FLAT, 0, ['space-navy', (x - x1) % 3 === 0 ? 2 : 0]);
  // Corner lamps.
  glow(x0 + 2, y0 + 2, 'hazard-red', 3);
  glow(x1 - 2, y0 + 2, 'hazard-red', 3);
}

// ---------------------------------------------------------------- the moving parts
function drawDoor(w: number, h: number): void {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (y === h - 1) {
        if (Math.floor((x + 400) / 3) % 2 === 0) glow(x, y, 'industrial-ochre', 3);
        else glow(x, y, 'space-navy', 1);
      } else set(x, y, 'steel', y % 2 === 0 ? norm3(0, -0.6, 0.8) : norm3(0, 0.6, 0.8), x === 0 || x === w - 1 ? -1 : 0);
    }
  }
}

function drawClamp(): void {
  // A jaw head facing north: a block with two teeth and a red lock lamp, the ram fixes at its south edge.
  plate(0, 3, 9, 7, 'steel');
  plate(0, 0, 2, 3, 'industrial-ochre');
  plate(7, 0, 9, 3, 'industrial-ochre');
  glow(4, 5, 'hazard-red', 3);
  glow(5, 5, 'hazard-red', 3);
}

function drawCrane(h: number): void {
  // The bridge spans the yard north to south: two girders, a hazard-striped cab at the north end.
  for (let y = 0; y < h; y++) {
    set(0, y, 'industrial-ochre', norm3(-0.7, 0, 0.7));
    set(7, y, 'industrial-ochre', norm3(0.7, 0, 0.7), -1);
    const k = y % 6;
    set(1 + Math.round((k / 6) * 5), y, 'steel', FLAT, -1);
    if (k === 0) for (let x = 1; x <= 6; x++) set(x, y, 'industrial-ochre', FLAT, -1);
  }
  plate(0, 0, 7, 4, 'steel');
  glow(2, 2, 'coolant-teal', 3);
  glow(5, 2, 'coolant-teal', 3);
  hazard(0, h - 3, 7, h - 1);
}

function drawTrolley(): void {
  plate(0, 0, 11, 7, 'steel');
  plate(3, 2, 8, 5, 'industrial-ochre');
  glow(1, 1, 'hazard-red', 2);
}

function drawBox(): void {
  plate(0, 0, 5, 9, 'hazard-red');
  for (let y = 2; y <= 7; y += 2) for (let x = 1; x <= 4; x++) shade(x, y, -1);
}

function drawRadar(): void {
  // A long slotted antenna on a hub, lit side toward the upper left at rest (it turns live).
  for (let x = 0; x < 21; x++) {
    set(x, 2, 'steel', norm3(0, -0.7, 0.7));
    set(x, 3, 'steel', FLAT, x % 3 === 0 ? -1 : 0);
    set(x, 4, 'steel', norm3(0, 0.7, 0.7), -1);
  }
  ball(10.5, 3.5, 3, 'industrial-ochre');
  glow(10, 3, 'coolant-teal', 4);
}

// ---------------------------------------------------------------- light once, index, write
const ramps = (JSON.parse(readFileSync(join(ART_ROOT, 'style/palette.json'), 'utf8')) as { ramps: Record<string, string[]> }).ramps;

function toneFor(ramp: string, lam: number, off: number): number {
  const n = ramps[ramp]!.length;
  const lvl = lam < 0.2 ? 0 : lam < 0.6 ? 1 : lam < 0.84 ? 2 : 3;
  return Math.max(0, Math.min(n - 1, 1 + Math.round((lvl * (n - 2)) / 3) + off));
}

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

interface Out { id: string; file: string; description: string; x0: number; y0: number; w: number; h: number; pivot: [number, number]; outline: boolean }

function emit(o: Out): void {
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
    manufacturer: 'union',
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

const BY = 'Drawn by tools/art/dock-nine-port.ts (M7-STATION-PILOT); moves in src/render/station-life.ts.';

drawBody();
{
  const X0 = D.pier.x0 - 4;
  const Y0 = D.mast.y0 - 5;
  const X1 = D.arm.cab.x1 + 2;
  const Y1 = D.booms.y1 + 3;
  emit({
    id: 'station.union.dock-nine-port',
    file: 'dock-nine-port.json',
    description: `Dock Nine as a port (M7-STATION-PILOT), Union industrial, about ${X1 - X0} px across at scale 1: a habitation ring with lit windows round a hub with a glass dome and humstone cells; a two-bay hangar block to the south (mouths behind roller doors, a striped lip, four docking booms); the Long Arm, a heavy bay under an ochre girder with a cab; the Breakwater pier for capitals on two struts to the west; a tank farm with a gantry; a container yard with crane rails; a lattice mast with dishes and the beacon housing; a radar pedestal; solar wings; a radiator; hazard stripes and wear. Lit from the upper left. ${BY}`,
    x0: X0,
    y0: Y0,
    w: X1 - X0,
    h: Y1 - Y0,
    pivot: [-X0, -Y0],
    outline: true,
  });
}
{
  // The roof part: the body's roof pixels again, drawn over a ship in a bay.
  const body = px;
  px = new Map();
  const { x0, x1, y0 } = D.block;
  for (let y = y0; y < D.doorY0; y++) for (let x = x0; x <= x1; x++) {
    const p = body.get(key(x, y));
    if (p) px.set(key(x - x0, y - y0), p);
  }
  emit({ id: 'station.union.dock-nine-port.roof', file: 'dock-nine-port.roof.json', description: `Dock Nine's hangar roof (M7-STATION-PILOT): the body's roof pixels again, drawn over a ship in a bay so it goes in under it. Pivot at its top-left corner. ${BY}`, x0: 0, y0: 0, w: x1 - x0 + 1, h: D.doorY0 - y0, pivot: [0, 0], outline: false });
}
{
  px = new Map();
  const w = D.bays[0]!.x1 - D.bays[0]!.x0;
  const h = D.doorY1 - D.doorY0 + 1;
  drawDoor(w, h);
  emit({ id: 'station.union.dock-nine-port.door', file: 'dock-nine-port.door.json', description: `Dock Nine's roller door (M7-STATION-PILOT): steel slats with a striped foot; it rolls up under the roof as a ship comes to its bay. Pivot at its top-left corner. ${BY}`, x0: 0, y0: 0, w, h, pivot: [0, 0], outline: false });
}
{
  px = new Map();
  drawClamp();
  emit({ id: 'station.union.dock-nine-port.clamp', file: 'dock-nine-port.clamp.json', description: `Dock Nine's clamp head (M7-STATION-PILOT): a jaw with a red lock lamp, facing north; its ram is drawn live from the mount. Pivot at the ram's end. ${BY}`, x0: -1, y0: -1, w: 12, h: 10, pivot: [6, 9], outline: true });
}
{
  px = new Map();
  const h = D.yard.y1 - D.yard.y0 + 10;
  drawCrane(h);
  emit({ id: 'station.union.dock-nine-port.crane', file: 'dock-nine-port.crane.json', description: `Dock Nine's yard crane bridge (M7-STATION-PILOT): two ochre girders across the container yard with a cab; it runs along the rails. Pivot at its north end, middle. ${BY}`, x0: -1, y0: -1, w: 10, h: h + 2, pivot: [5, 1], outline: true });
}
{
  px = new Map();
  drawTrolley();
  emit({ id: 'station.union.dock-nine-port.trolley', file: 'dock-nine-port.trolley.json', description: `Dock Nine's crane trolley (M7-STATION-PILOT): the hoist that runs along the bridge. Pivot at its centre. ${BY}`, x0: -1, y0: -1, w: 14, h: 10, pivot: [7, 5], outline: true });
}
{
  px = new Map();
  drawBox();
  emit({ id: 'station.union.dock-nine-port.box', file: 'dock-nine-port.box.json', description: `A container the yard crane carries (M7-STATION-PILOT). Pivot at its centre. ${BY}`, x0: -1, y0: -1, w: 8, h: 12, pivot: [4, 6], outline: true });
}
{
  px = new Map();
  drawRadar();
  emit({ id: 'station.union.dock-nine-port.radar', file: 'dock-nine-port.radar.json', description: `Dock Nine's traffic radar (M7-STATION-PILOT): a slotted antenna on an ochre hub; it turns live. Pivot at the hub. ${BY}`, x0: -1, y0: -1, w: 23, h: 9, pivot: [12, 5], outline: true });
}
