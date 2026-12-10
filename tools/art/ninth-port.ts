import { NINTH } from '../../src/render/ports/ninth.ts';
import { bresenham, FLAT, glow, hash, line as paintLine, norm3, Painter, set, shade, stencil, stencilWidth, type Emit, type Vec } from './lib/port-paint.ts';

/**
 * Draws the Ninth as a port (M7-STATION-03; docs/design/stations/station-looks-2026-12.md §4.4).
 *
 * - **The body** (`station.sanctum.ninth-body`): the owner-approved concept's rock and tower (tools/art/sanctum-ninth.ts,
 *   M7-SANCTUM-01), grown half again (S = 1.5) and drawn again at that size, not resampled: the same shape program with
 *   its sizes scaled, so edges, lumps and lighting are whole pixels at 1x. It turns about the rock's centre in flight
 *   (src/render/sanctum-fx.ts) and reaches no further than `NINTH.sweep`, so it never passes over the inner landing.
 *   Added: the tower's carved name on the plinth with every word but NINTH chiselled off (the codex: the tuners kept
 *   "one word of the name").
 * - **The fixture** (`station.sanctum.ninth-port`, the content sprite; it does not turn): the ward gate, a steel
 *   hexagon through the bottom of the bubble with violet emitter stones at its vertices (its ward is drawn live, opening
 *   to the hull's width); the collar's inner landing above it (two rails and ties, inside the bubble); and the outer clamp
 *   face, two steel beams from the gate's lower vertices with clamp mounts, the readouts painted on them: APERTURE and
 *   M either side of the live number on the west beam, PERIOD 61 S and PITCH 432 HZ on the east.
 *
 * The ring, bubble, seams and motes are drawn live at the port's size (src/render/sanctum-fx.ts, `NINTH_GEOM`). Same
 * painter as the other ports (tools/art/lib/port-paint.ts). No randomness, no external input. Candidate art.
 * Usage: node tools/art/ninth-port.ts
 */

const P = new Painter();
const S = 1.5;
const k = (v: number): number => v * S;

/* The concept's shape program (tools/art/sanctum-ninth.ts), drawing on the shared painter's canvas. */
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


/** A detail pixel of the concept, grown: the block it covers at S. */
function dot(x: number, y: number, ramp: string, n: Vec = FLAT, off = 0, emis: readonly [string, number] | null = null): void {
  for (let yy = Math.floor(k(y)); yy < Math.floor(k(y + 1)); yy++) for (let xx = Math.floor(k(x)); xx < Math.floor(k(x + 1)); xx++) set(xx, yy, ramp, n, off, emis);
}
const f = (v: number): number => Math.floor(k(v));

function drawBody(): void {
  rock(k(27), [[2, 0.06, 0.4], [3, 0.08, 1.9], [5, 0.04, 0.7], [7, 0.03, 2.2]], 'silicate-rock', [[k(-9), k(8), k(4)], [k(11), k(10), k(3)], [k(3), k(17), k(2.5)], [k(-15), k(-4), k(2.5)]]);
  // Humstone veins: ours, violet, lit from inside; a little thicker grown.
  for (const pts of [[[-22, 2], [-17, -2], [-11, -1], [-6, -6]], [[5, 4], [10, 1], [17, 3]], [[-3, 22], [-1, 14]]] as const) {
    for (let i = 0; i + 1 < pts.length; i++) {
      line(k(pts[i]![0]) + 1, k(pts[i]![1]), k(pts[i + 1]![0]) + 1, k(pts[i + 1]![1]), 'magic-violet', ['magic-violet', 2]);
      line(k(pts[i]![0]), k(pts[i]![1]), k(pts[i + 1]![0]), k(pts[i + 1]![1]), 'magic-violet', ['magic-violet', 3]);
    }
  }
  for (const [x, y] of [[-17, -2], [10, 1]] as const) dot(x, y, 'magic-violet', FLAT, 0, ['magic-violet', 5]);
  // Quor spires in their own violet, growing at angles from the rock.
  crystal(k(-19), k(-10), -0.9, k(15), k(3.2), 'quor-violet');
  crystal(k(-14), k(-16), -0.5, k(10), k(2.4), 'quor-violet');
  crystal(k(20), k(-6), 1.05, k(12), k(2.8), 'quor-violet');
  crystal(k(14), k(18), 2.5, k(9), k(2.4), 'quor-violet');
  mound(0, k(-21), k(15), k(5), 'silicate-rock');
  // The tower: plinth, shaft, corbel band with crenel notches, slate cone.
  cyl(0, k(10), f(-30), f(-19), 'belt-rock', 4, 6);
  cyl(0, k(7.5), f(-51), f(-29), 'belt-rock', 5, 7);
  cyl(0, k(9.5), f(-55), f(-50), 'belt-rock', 3, 4);
  for (let x = f(-9); x < k(10); x += 4) {
    for (let w = 0; w < 2; w++) {
      shade(x + w, f(-55), -2);
      shade(x + w, f(-55) + 1, -1);
    }
  }
  cone(0, k(11), f(-55), f(-73), 'steel', 4);
  // The dormer with the old orb, still lit.
  box(f(-4), f(-65), f(3), f(-59), 'steel');
  disc(k(-0.5), k(-62), k(2.3), 'magic-violet', ['magic-violet', 3]);
  dot(-1, -63, 'magic-violet', FLAT, 0, ['magic-violet', 5]);
  for (const [x, y] of [[-3, -60], [2, -60], [-3, -64], [2, -64]] as const) set(f(x), f(y), 'klykk-brass', FLAT, 0, ['klykk-brass', 3]);
  // Arrow slits, two wide: two violet (the tuning room), one warm lamp; one more of them, grown.
  for (const [x, y, lit] of [[-4, -47, ['magic-violet', 3]], [2, -40, ['exhaust', 2]], [-3, -34, ['magic-violet', 2]], [3, -49, ['exhaust', 1]]] as const) {
    for (let r = 0; r < 4; r++) for (let w = 0; w < 2; w++) set(f(x) + w, f(y) + r, 'space-navy', FLAT, 0, lit);
  }
  // A dark door at the foot, with a lamp.
  box(f(-2), f(-27), f(1), f(-22), 'space-navy', false);
  set(f(2) + 1, f(-27), 'exhaust', FLAT, 0, ['exhaust', 2]);
  // The carved name on the plinth: NINTH left, the rest chiselled off either side.
  const ny = f(-30) + 4;
  for (let x = -14; x <= 14; x++) if (Math.abs(x) > 10 && hash(x, ny, 3) < 0.7) for (let y = ny; y < ny + 5; y++) if (hash(x, y, 9) < 0.5) shade(x, y, -1);
  stencil('NINTH', -Math.floor(stencilWidth('NINTH') / 2), ny, 'belt-rock', 4, 0.05);
  // The tuners' refit: a scaffold on the right with two screens, a cable into the rock.
  for (let y = f(-48); y < k(-24); y++) set(f(9), y, 'steel', norm3(0.6, 0, 0.8));
  for (let y = -48; y < -24; y += 4) line(k(8), k(y), k(15), k(y), 'steel');
  line(k(15), k(-48), k(15), k(-25), 'steel');
  box(f(10), f(-47), f(14), f(-43), 'steel', false);
  poly([[k(11), k(-46)], [k(14), k(-46)], [k(14), k(-44)], [k(11), k(-44)]], 'coolant-teal', ['coolant-teal', 3]);
  box(f(10), f(-40), f(14), f(-36), 'steel', false);
  poly([[k(11), k(-39)], [k(14), k(-39)], [k(14), k(-37)], [k(11), k(-37)]], 'coolant-teal', ['coolant-teal', 2]);
  dot(12, -38, 'coolant-teal', FLAT, 0, ['coolant-teal', 4]);
  line(k(15), k(-26), k(22), k(-12), 'steel');
  bresenham(k(15), k(-27), k(22), k(-13)).forEach(([x, y], i) => {
    if (i % 3 === 0) set(x, y, 'coolant-teal', FLAT, 0, ['coolant-teal', 3]);
  });
  // A brass gauge bolted on the tower face: the measurement of the house.
  disc(k(-3.5), k(-42.5), k(2.6), 'klykk-brass');
  set(f(-4), f(-43), 'space-navy', FLAT, 0, ['space-navy', 1]);
  set(f(-3), f(-44), 'klykk-brass', FLAT, 0, ['klykk-brass', 4]);
  // The mast on the cone's tip with a red lamp.
  line(0, k(-73), 0, k(-76), 'steel', null, norm3(-0.6, 0, 0.8));
  set(-1, f(-75), 'steel', norm3(-0.6, 0, 0.8));
  set(1, f(-75), 'steel', norm3(0.6, 0, 0.8));
  set(0, f(-77), 'hazard-red', FLAT, 0, ['hazard-red', 3]);
  set(-1, f(-77), 'hazard-red', FLAT, 0, ['hazard-red', 2]);
}

// ---------------------------------------------------------------- the fixture
const G = NINTH.gate;
const B = NINTH.beams;

/** Whether (x, y) from the gate's centre is inside its hexagon of vertex radius r (vertices top and bottom). */
const inHex = (x: number, y: number, r: number): boolean => Math.abs(x) <= (r * Math.sqrt(3)) / 2 && Math.abs(x) / Math.sqrt(3) + Math.abs(y) <= r;

function drawFixture(): void {
  // The outer clamp face: two steel beams from the gate's lower vertices, plated, on struts braced to the gate.
  for (const [x0, x1] of [[B.west.x0, B.west.x1], [B.east.x0, B.east.x1]] as const) {
    const out = x0 < 0 ? x0 + 8 : x1 - 8;
    const mx = x0 < 0 ? -Math.round(G.frame * 0.87) - 2 : Math.round(G.frame * 0.87) + 2;
    P.tube(out, B.y0, mx, G.y - 10, 3, 'steel', 6);
    P.plate(x0, B.y0, x1, B.y1, 'steel', 10, 41);
  }
  for (const x of [...NINTH.westFace.clamps, ...NINTH.eastFace.clamps]) P.plate(x - 4, B.y1 - 1, x + 4, B.y1 + 1, 'steel');
  // Hazard ends on the beams.
  for (const x0 of [B.west.x0, B.east.x1 - 5]) P.hazard(x0, B.y0 + 1, x0 + 5, B.y1 - 1);
  // The gate: a steel hexagonal frame (the ward shape), bevelled on both edges.
  for (let y = -G.frame - 1; y <= G.frame + 1; y++) {
    for (let x = -G.frame; x <= G.frame; x++) {
      if (!inHex(x + 0.5, y + 0.5, G.frame) || inHex(x + 0.5, y + 0.5, G.ward + 1)) continue;
      const a = Math.atan2(y + 0.5, x + 0.5);
      const face = Math.round((a + Math.PI / 2 - Math.PI / 6) / (Math.PI / 3)) * (Math.PI / 3) - Math.PI / 2 + Math.PI / 6;
      const outer = !inHex(x + 0.5, y + 0.5, G.frame - 2);
      const inner = inHex(x + 0.5, y + 0.5, G.ward + 3);
      const n = outer ? norm3(Math.cos(face) * 0.8, Math.sin(face) * 0.8, 0.6) : inner ? norm3(-Math.cos(face) * 0.8, -Math.sin(face) * 0.8, 0.6) : FLAT;
      set(G.x + x, G.y + y, 'steel', n, !outer && !inner && (x + y + 200) % 7 === 0 ? -1 : 0);
    }
  }
  // Violet emitter stones set in the frame at each vertex (the ward is cast from them).
  for (let i = 0; i < 6; i++) {
    const r = (G.frame + G.ward) / 2 + 0.5;
    const vx = Math.round(G.x + Math.sin((i * Math.PI) / 3) * r);
    const vy = Math.round(G.y - Math.cos((i * Math.PI) / 3) * r);
    for (const [dx, dy, t] of [[0, 0, 4], [1, 0, 3], [0, 1, 3], [-1, 0, 2], [0, -1, 2]] as const) glow(vx + dx, vy + dy, 'magic-violet', t);
  }
  // The collar's inner landing above the gate, inside the bubble: two rails and ties, a teal pad mark.
  const L = NINTH.landing;
  for (const x of [-28, 27]) for (let y = L.y - 34; y <= G.y - G.frame + 4; y++) set(x, y, 'steel', norm3(x < 0 ? -0.5 : 0.5, 0, 0.8));
  for (let y = L.y - 32; y < G.y - G.frame; y += 8) paintLine(-27, y, 26, y, 'steel', null, FLAT, -1);
  for (const [x, y] of [[-6, L.y], [5, L.y], [0, L.y - 6], [0, L.y + 5]] as const) glow(x, y, 'coolant-teal', 2);
  // The readouts painted on the beams: APERTURE, the live number, M; PERIOD 61 S and PITCH 432 HZ.
  const ty = B.y0 + 2;
  const [rx] = NINTH.readout;
  stencil('APERTURE', rx - 4 - stencilWidth('APERTURE'), ty, 'vela-alloy', 4);
  for (let x = rx - 1; x <= rx + 7; x++) for (let y = ty - 1; y <= ty + 5; y++) set(x, y, 'space-navy', FLAT, 0, ['space-navy', 0]);
  stencil('M', rx + 10, ty, 'vela-alloy', 4);
  stencil('PERIOD 61 S', 58, ty, 'vela-alloy', 4);
  stencil('PITCH 432 HZ', 58 + stencilWidth('PERIOD 61 S') + 10, ty, 'vela-alloy', 4);
}

// ---------------------------------------------------------------- write
const BY = 'Drawn by tools/art/ninth-port.ts (M7-STATION-03).';
const emit = (o: Omit<Emit, 'manufacturer' | 'species'>): void => P.emit({ ...o, manufacturer: 'sanctum-keepers', species: 'quor' });

function bounds(): [number, number, number, number] {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const key of P.px.keys()) {
    const [x, y] = key.split(',').map(Number) as [number, number];
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return [x0 - 1, y0 - 1, x1 - x0 + 3, y1 - y0 + 3];
}

drawBody();
{
  const [X0, Y0, w, h] = bounds();
  let reach = 0;
  for (const key of P.px.keys()) {
    const [x, y] = key.split(',').map(Number) as [number, number];
    reach = Math.max(reach, Math.hypot(x + 0.5, y + 0.5));
  }
  if (reach > NINTH.sweep) throw new Error(`the Ninth's body reaches ${reach.toFixed(1)}, past its sweep of ${NINTH.sweep}`);
  emit({
    id: NINTH.body,
    file: 'ninth-port.body.json',
    description: `The Ninth's turning body as a port (M7-STATION-03), ${w}x${h}: the owner-approved concept's rock and tower (station.sanctum.ninth) grown half again and drawn again at that size: the grey Glass Shoal rock veined with violet humstone and grown with Quor spires, the old round stone tower with a slate cone, an orb dormer, arrow slits and a door, NINTH left on the plinth with the rest of the name chiselled off, the tuners' scaffold with two teal screens, a brass gauge, a mast with a red lamp. Lit from the upper left at the upright pose; turns about the rock's centre (the pivot) in flight and reaches no further than ${NINTH.sweep} from it. ${BY}`,
    x0: X0,
    y0: Y0,
    w,
    h,
    pivot: [-X0, -Y0],
    outline: true,
  });
}
{
  P.reset();
  drawFixture();
  const [X0, Y0, w, h] = bounds();
  emit({
    id: NINTH.sprite,
    file: 'ninth-port.json',
    description: `The Ninth's ward gate and clamp face (M7-STATION-03), ${w}x${h}, the part of the sanctum that does not turn, drawn over its bubble: a steel hexagonal gate frame through the bottom of the bubble (the ward shape) with six violet emitter stones (the ward across it is drawn live and opens to a hull's width); the collar's inner landing above it, two rails, ties and a teal pad mark; the outer clamp face, two plated steel beams from the gate's lower vertices on braced struts, clamp mounts under them, hazard ends, and the readouts painted on them: APERTURE and M either side of the live number on the west beam, PERIOD 61 S and PITCH 432 HZ on the east. Pivot at the gate's centre (${G.y} below the sanctum's). ${BY}`,
    x0: X0,
    y0: Y0,
    w,
    h,
    pivot: [-X0, -Y0 + G.y],
    outline: true,
  });
}
