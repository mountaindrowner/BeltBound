/**
 * node tools/art/station-sketches.ts [out-dir]
 *
 * Owner pictures for the station looks paper (M7-STATION-PAPER,
 * docs/design/stations/station-looks-2026-12.md). A design tool, not the game:
 * it writes into docs/design/stations/sketches/ (or the given folder)
 *
 * - `<station>.png` and `<station>-2x.png`: one station as a flat top-down
 *   composition sketch at its proposed true size (1 px = 1 m), with berth
 *   markers, beside today's sprite as the game draws it (2x), a capital (the
 *   Dominion, 280) and a small ship (the Kestrel);
 * - `all-stations-1x.png`: all nine at true relative size with the four ship
 *   classes (Kestrel, Mule, Titan, Dominion).
 *
 * The stations are rough shapes (discs, rings, boxes, lines), mirrored by hand
 * where the faction's language is symmetric, outlined, labelled COMPOSITION
 * SKETCH. They are not art: no shading pass, no detail, no recipe. Today's
 * station sprites and the four hulls are their existing candidate recipes,
 * drawn unchanged. Palette colours only, hard alpha, no external assets.
 * Touches no game file.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ART_ROOT, REPO_ROOT } from './lib/build.ts';
import { Palette } from './lib/palette.ts';
import { drawText, textWidth } from './lib/pixel-font.ts';
import { Raster } from './lib/raster.ts';
import type { Rgba } from './lib/raster.ts';
import { rasterizeRecipe, spriteRecipeSchema, validateRecipe } from './lib/sprite-recipe.ts';

const palette = Palette.load(join(ART_ROOT, 'style/palette.json'));
const outDir = resolve(process.argv[2] ?? join(REPO_ROOT, 'docs/design/stations/sketches'));
const P = (ramp: string, tone: number): Rgba => palette.colour(ramp, tone);
const CLEAR: Rgba = [0, 0, 0, 0];
const DEG = Math.PI / 180;

function recipe(path: string): Raster {
  const r = spriteRecipeSchema.parse(JSON.parse(readFileSync(join(ART_ROOT, 'recipes', `${path}.json`), 'utf8')));
  const errors = validateRecipe(r, palette);
  if (errors.length > 0) throw new Error(errors.join('\n'));
  return rasterizeRecipe(r, palette);
}

/** Crop a raster to its opaque pixels. */
function crop(r: Raster): Raster {
  let x0 = r.width, y0 = r.height, x1 = -1, y1 = -1;
  for (let y = 0; y < r.height; y++) {
    for (let x = 0; x < r.width; x++) {
      if (r.alpha(x, y) === 0) continue;
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
  }
  const out = new Raster(x1 - x0 + 1, y1 - y0 + 1);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.set(x - x0, y - y0, r.get(x, y));
  return out;
}

/** Point at `r` from (cx, cy) on a bearing in degrees, clockwise from north (screen y points south). */
function polar(cx: number, cy: number, r: number, bearing: number): [number, number] {
  return [cx + Math.sin(bearing * DEG) * r, cy - Math.cos(bearing * DEG) * r];
}

/** Immediate-mode drawing in station coordinates (centre 0,0, north up), onto a raster sized to the box. */
class Canvas {
  readonly r: Raster;
  readonly ox: number;
  readonly oy: number;
  constructor(x0: number, x1: number, y0: number, y1: number) {
    this.r = new Raster(x1 - x0 + 1, y1 - y0 + 1);
    this.ox = -x0;
    this.oy = -y0;
  }
  px(x: number, y: number, c: Rgba): void {
    this.r.set(Math.round(x) + this.ox, Math.round(y) + this.oy, c);
  }
  disc(cx: number, cy: number, rad: number, c: Rgba): void {
    for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) if (x * x + y * y <= rad * rad + rad * 0.8) this.px(cx + x, cy + y, c);
  }
  /** Annulus between r0 and r1, optionally only between two bearings (clockwise from a0 to a1). */
  ring(cx: number, cy: number, r0: number, r1: number, c: Rgba, a0 = 0, a1 = 360): void {
    for (let y = -r1; y <= r1; y++) {
      for (let x = -r1; x <= r1; x++) {
        const d = Math.hypot(x, y);
        if (d < r0 || d > r1 + 0.4) continue;
        let b = Math.atan2(x, -y) / DEG;
        if (b < 0) b += 360;
        const span = (((a1 - a0) % 360) + 360) % 360 || 360;
        const off = (((b - a0) % 360) + 360) % 360;
        if (off <= span) this.px(cx + x, cy + y, c);
      }
    }
  }
  rect(x0: number, y0: number, x1: number, y1: number, c: Rgba): void {
    for (let y = Math.round(y0); y < Math.round(y1); y++) for (let x = Math.round(x0); x < Math.round(x1); x++) this.px(x, y, c);
  }
  poly(pts: readonly (readonly [number, number])[], c: Rgba): void {
    const ys = pts.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i]!;
        const [bx, by] = pts[(i + 1) % pts.length]!;
        if ((ay <= y + 0.5 && by > y + 0.5) || (by <= y + 0.5 && ay > y + 0.5)) xs.push(ax + ((y + 0.5 - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]!); x < Math.round(xs[i + 1]!); x++) this.px(x, y, c);
    }
  }
  /** Regular polygon, first corner on the bearing `rot`. */
  ngon(cx: number, cy: number, rad: number, n: number, c: Rgba, rot = 0): void {
    this.poly(Array.from({ length: n }, (_, i) => polar(cx, cy, rad, rot + (360 / n) * i)), c);
  }
  line(ax: number, ay: number, bx: number, by: number, w: number, c: Rgba): void {
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
    const h = (w - 1) / 2;
    for (let i = 0; i <= steps; i++) {
      const x = ax + ((bx - ax) * i) / steps;
      const y = ay + ((by - ay) * i) / steps;
      for (let dy = -Math.floor(h); dy <= Math.ceil(h); dy++) for (let dx = -Math.floor(h); dx <= Math.ceil(h); dx++) this.px(x + dx, y + dy, c);
    }
  }
  dots(ax: number, ay: number, bx: number, by: number, step: number, c: Rgba): void {
    const n = Math.max(1, Math.floor(Math.hypot(bx - ax, by - ay) / step));
    for (let i = 0; i <= n; i++) this.px(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n, c);
  }
  /** A thick arm on a bearing from r0 to r1, with ribs across it every `rib` px. */
  arm(bearing: number, r0: number, r1: number, w: number, c: Rgba, rib = 0, ribC: Rgba = c): void {
    const [ax, ay] = polar(0, 0, r0, bearing);
    const [bx, by] = polar(0, 0, r1, bearing);
    this.line(ax, ay, bx, by, w, c);
    if (rib <= 0) return;
    for (let t = r0 + rib; t < r1; t += rib) {
      const [mx, my] = polar(0, 0, t, bearing);
      const [px1, py1] = polar(mx, my, w / 2, bearing + 90);
      const [px2, py2] = polar(mx, my, w / 2, bearing - 90);
      this.line(px1, py1, px2, py2, 2, ribC);
    }
  }
  /** Tilted ellipse outline (a ring seen edge-on), from parameter angle t0 to t1 in degrees. */
  ellipse(cx: number, cy: number, rx: number, ry: number, w: number, c: Rgba, t0 = 0, t1 = 360): void {
    const steps = Math.ceil((Math.max(rx, ry) * 2 * Math.PI * (t1 - t0)) / 360);
    for (let i = 0; i <= steps; i++) {
      const t = (t0 + ((t1 - t0) * i) / steps) * DEG;
      this.line(cx + Math.cos(t) * rx, cy + Math.sin(t) * ry, cx + Math.cos(t) * rx, cy + Math.sin(t) * ry, w, c);
    }
  }
  /** Lumpy rock: a polygon whose radius wobbles by a fixed pattern. */
  rock(cx: number, cy: number, rad: number, c: Rgba, wobble: readonly number[]): void {
    this.poly(wobble.map((k, i) => polar(cx, cy, rad * k, (360 / wobble.length) * i)), c);
  }
}

/** One-pixel space-navy outline round the outside of the drawn shapes (and round any hole in them). */
function outlined(body: Raster): Raster {
  const out = new Raster(body.width + 2, body.height + 2);
  const ink = P('space-navy', 0);
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) {
      if (body.alpha(x - 1, y - 1) !== 0) continue;
      if ([[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => body.alpha(x - 1 + dx!, y - 1 + dy!) !== 0)) out.set(x, y, ink);
    }
  }
  out.blit(body, 1, 1);
  return out;
}

type MarkerKind = 'small' | 'heavy' | 'capital' | 'special' | 'approach-n' | 'approach-e';
interface Marker { readonly kind: MarkerKind; readonly x: number; readonly y: number }
interface Label { readonly x: number; readonly y: number; readonly text: string }
interface StationSketch {
  readonly id: string;
  readonly title: string;
  readonly size: number;
  readonly today: Raster;
  readonly body: Raster;
  /** Station origin inside `body` (after the outline). */
  readonly ox: number;
  readonly oy: number;
  readonly markers: readonly Marker[];
  readonly labels: readonly Label[];
}

function drawMarker(target: Raster, m: Marker, ox: number, oy: number): void {
  const x = Math.round(m.x) + ox;
  const y = Math.round(m.y) + oy;
  const ink = P('space-navy', 0);
  const box = (h: number, c: Rgba): void => {
    for (let dy = -h - 1; dy <= h + 1; dy++) for (let dx = -h - 1; dx <= h + 1; dx++) target.set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) > h ? ink : c);
  };
  const diamond = (h: number, c: Rgba, hollow = false): void => {
    for (let dy = -h - 1; dy <= h + 1; dy++) {
      for (let dx = -h - 1; dx <= h + 1; dx++) {
        const d = Math.abs(dx) + Math.abs(dy);
        if (d > h + 1) continue;
        if (d === h + 1) target.set(x + dx, y + dy, ink);
        else if (!hollow || d >= h - 1) target.set(x + dx, y + dy, c);
      }
    }
  };
  switch (m.kind) {
    case 'small': box(2, P('coolant-teal', 4)); break;
    case 'heavy': box(3, P('industrial-ochre', 3)); break;
    case 'capital': diamond(5, P('hazard-red', 3)); break;
    case 'special': diamond(5, P('magic-violet', 4), true); break;
    case 'approach-n':
    case 'approach-e': {
      const c = P('steel', 4);
      for (let i = 0; i < 7; i++) {
        for (let k = -i; k <= i; k += 1) {
          if (Math.abs(k) !== i && i !== 6) continue;
          if (m.kind === 'approach-n') target.set(x + k, y - 3 + i, c);
          else target.set(x + 3 - i, y + k, c);
        }
      }
      break;
    }
  }
}

function finish(id: string, title: string, size: number, today: Raster, cv: Canvas, markers: Marker[], labels: Label[]): StationSketch {
  return { id, title, size, today, body: outlined(cv.r), ox: cv.ox + 1, oy: cv.oy + 1, markers, labels };
}

/** Today's sprite as the game draws it: every pixel doubled (scale 2). */
function today2x(path: string): Raster {
  return recipe(path).scaled(2);
}

// ---------------------------------------------------------------------------------------------------------------
// The nine stations. Each is drawn north up, centred on its content position; the approach apron is south unless
// noted. Sizes are the longest dimension at 1 px = 1 m.
// ---------------------------------------------------------------------------------------------------------------

function dockNine(): StationSketch {
  const cv = new Canvas(-262, 262, -262, 262);
  for (const b of [0, 45, 90, 135, 225, 270, 315]) cv.arm(b, 60, 216, 6, P('steel', 1));
  cv.ring(0, 0, 214, 236, P('steel', 2));
  for (let k = 0; k < 60; k++) cv.ring(0, 0, 222, 228, P('industrial-ochre', 3), k * 6, k * 6 + 3);
  cv.ring(0, 0, 214, 216, P('steel', 3));
  for (const s of [1, -1]) {
    cv.rect(s > 0 ? 236 : -258, -26, s > 0 ? 258 : -236, -18, P('industrial-ochre', 2));
    cv.rect(s > 0 ? 236 : -258, 18, s > 0 ? 258 : -236, 26, P('industrial-ochre', 2));
    cv.rect(s > 0 ? 236 : -248, -18, s > 0 ? 248 : -236, 18, P('steel', 1));
  }
  const [gx, gy] = polar(0, 0, 236, 45);
  const [tx, ty] = polar(0, 0, 258, 45);
  cv.line(gx, gy, tx, ty, 10, P('steel', 2));
  cv.line(tx - 8, ty - 8, tx + 8, ty + 8, 4, P('hazard-red', 2));
  cv.rect(-72, 120, 72, 258, P('industrial-ochre', 2));
  cv.rect(-62, 130, 62, 250, P('steel', 1));
  cv.rect(-44, 190, 44, 259, P('space-navy', 1));
  cv.dots(-46, 192, -46, 256, 8, P('industrial-ochre', 4));
  cv.dots(46, 192, 46, 256, 8, P('industrial-ochre', 4));
  cv.disc(0, 0, 70, P('steel', 2));
  cv.ring(0, 0, 60, 70, P('industrial-ochre', 2));
  cv.disc(0, 0, 30, P('magic-violet', 2));
  cv.disc(-8, -8, 9, P('magic-violet', 4));
  return finish('dock-nine', 'DOCK NINE - BELT UNION - ANCHOR - 520 - PILOT BY THE DOCKING TICKET', 520, today2x('stations/dock-nine'), cv,
    [
      { kind: 'small', x: 0, y: 236 }, { kind: 'small', x: -24, y: 160 }, { kind: 'small', x: 24, y: 160 },
      { kind: 'heavy', x: 252, y: 0 }, { kind: 'heavy', x: -252, y: 0 }, { kind: 'capital', x: tx, y: ty },
      { kind: 'approach-n', x: 0, y: 280 },
    ],
    [{ x: 52, y: 232, text: 'HANGAR MOUTH' }, { x: 150, y: 34, text: 'HEAVY ARM' }, { x: 120, y: -214, text: 'CAPITAL CLAMP' }, { x: -20, y: 78, text: 'CORE' }]);
}

function foundryExchange(): StationSketch {
  const cv = new Canvas(-290, 290, -296, 212);
  const brass = P('klykk-brass', 2);
  const tri = [0, 120, 240].map((b) => polar(0, 0, 176, b));
  for (let i = 0; i < 3; i++) cv.line(tri[i]![0], tri[i]![1], tri[(i + 1) % 3]![0], tri[(i + 1) % 3]![1], 4, brass);
  cv.arm(0, 80, 262, 34, P('steel', 1), 12, P('klykk-brass', 3));
  cv.arm(120, 80, 214, 34, P('steel', 1), 12, P('klykk-brass', 3));
  cv.arm(240, 80, 246, 34, P('steel', 1), 12, P('klykk-brass', 3));
  for (const b of [0, 120, 240]) {
    for (const t of [130, 200]) {
      const [jx, jy] = polar(0, 0, t, b);
      cv.disc(jx, jy, 20, brass);
      cv.disc(jx, jy, 5, P('magic-violet', 3));
    }
  }
  // North arm: three heavy cradles, the triple capital clamp at the tip.
  for (const [s, t] of [[1, 150], [-1, 150], [1, 225]] as const) {
    cv.rect(s > 0 ? 17 : -44, -t - 18, s > 0 ? 44 : -17, -t - 14, brass);
    cv.rect(s > 0 ? 17 : -44, -t + 14, s > 0 ? 44 : -17, -t + 18, brass);
  }
  cv.line(0, -262, -22, -292, 5, P('klykk-brass', 3));
  cv.line(0, -262, 22, -292, 5, P('klykk-brass', 3));
  cv.line(0, -262, 0, -294, 5, P('klykk-brass', 3));
  // East arm: crusher, conveyor and the whole-rock intake claw with a boulder in it.
  const [cx, cy] = polar(0, 0, 186, 120);
  cv.disc(cx, cy, 30, P('ragline-rust', 2));
  const [ra, rb] = polar(0, 0, 96, 120);
  const [rc, rd] = polar(0, 0, 214, 120);
  cv.dots(ra, rb, rc, rd, 6, P('industrial-ochre', 4));
  const [kx, ky] = polar(0, 0, 268, 120);
  cv.rock(kx, ky, 34, P('belt-rock', 2), [1, 0.92, 1.05, 0.88, 1, 1.08, 0.94, 0.9, 1.04, 0.97]);
  cv.disc(kx - 8, ky - 8, 6, P('belt-rock', 3));
  for (const off of [-50, 0, 50]) {
    const [fx, fy] = polar(kx, ky, 42, 120 + 180 + off);
    const [gx2, gy2] = polar(kx, ky, 38, 120 + 180 + off * 1.9);
    cv.line(fx, fy, gx2, gy2, 6, P('klykk-brass', 3));
  }
  // West arm: nine hex pods in threes, an amber lamp each.
  const pods: [number, number][] = [];
  for (const t of [120, 168, 214]) for (const s of [1, -1]) pods.push(polar(...polar(0, 0, t, 240), 32, 240 + 90 * s));
  for (const lat of [-28, 0, 28]) pods.push(polar(...polar(0, 0, 262, 240), lat, 240 + 90));
  for (const [px1, py1] of pods) {
    cv.ngon(px1, py1, 14, 6, brass, 30);
    cv.ngon(px1, py1, 9, 6, P('steel', 1), 30);
    cv.disc(px1, py1, 2, P('industrial-ochre', 4));
  }
  // Core: hex in brass, the glass dome over the great crucible, three humstones on the rim.
  cv.ngon(0, 0, 96, 6, brass, 30);
  cv.ngon(0, 0, 86, 6, P('steel', 1), 30);
  cv.disc(0, 0, 58, P('coolant-teal', 1));
  cv.disc(0, 0, 34, P('exhaust', 0));
  cv.disc(0, 0, 22, P('exhaust', 1));
  cv.disc(0, 0, 10, P('exhaust', 2));
  for (const b of [60, 180, 300]) cv.disc(...polar(0, 0, 58, b), 5, P('magic-violet', 3));
  // Tugs waiting on the apron.
  for (const [tx2, ty2] of [[-30, 182], [0, 196], [30, 182]] as const) for (const b of [0, 120, 240]) cv.line(tx2, ty2, ...polar(tx2, ty2, 6, b), 2, P('klykk-brass', 4));
  return finish('foundry-exchange', 'FOUNDRY EXCHANGE - KLYKK MUTUAL - CINDER - 576', 576, today2x('stations/foundry-exchange'), cv,
    [
      { kind: 'small', x: pods[0]![0], y: pods[0]![1] }, { kind: 'small', x: pods[3]![0], y: pods[3]![1] }, { kind: 'small', x: pods[7]![0], y: pods[7]![1] },
      { kind: 'heavy', x: 32, y: -150 }, { kind: 'heavy', x: -32, y: -150 }, { kind: 'heavy', x: 32, y: -225 },
      { kind: 'capital', x: 0, y: -286 }, { kind: 'special', x: kx, y: ky }, { kind: 'approach-n', x: 0, y: 228 },
    ],
    [
      { x: 30, y: -276, text: 'TRIPLE CLAMP' }, { x: 52, y: -190, text: 'HEAVY CRADLES' }, { x: 150, y: 196, text: 'ROCK INTAKE' },
      { x: 120, y: 60, text: 'CRUSHER' }, { x: -284, y: 176, text: '9 PODS IN THREES' }, { x: -12, y: 70, text: 'CRUCIBLE' }, { x: 40, y: 200, text: 'TUGS' },
    ]);
}

function freeport(): StationSketch {
  const cv = new Canvas(-316, 316, -322, 322);
  const spars: readonly (readonly [number, number])[] = [
    [20, 290], [38, 262], [62, 222], [80, 300], [100, 268], [142, 286], [205, 296], [222, 262], [248, 304], [262, 276], [285, 296], [300, 258], [330, 284], [160, 258],
  ];
  for (const [b, len] of spars) {
    const [ax, ay] = polar(0, 0, 214, b);
    const [bx, by] = polar(0, 0, len, b);
    cv.line(ax, ay, bx, by, 3, P('steel', 2));
    if (len > 230) cv.disc(bx, by, 2, P('industrial-ochre', 4));
  }
  const makers: readonly (readonly [string, number])[] = [
    ['industrial-ochre', 2], ['vela-alloy', 2], ['ragline-rust', 2], ['klykk-brass', 2], ['helix-gunmetal', 3], ['steel', 2],
    ['pelagi-coral', 2], ['industrial-ochre', 1], ['vela-alloy', 1], ['ragline-rust', 3], ['steel', 3], ['klykk-brass', 1],
  ];
  const wobble = [0, 6, -4, 3, 0, -6, 5, -2, 4, -5, 2, 0];
  for (let i = 0; i < 12; i++) {
    const a0 = i * 30 + 2;
    const r0 = 194 + wobble[i]!;
    if (i === 4) {
      cv.ring(0, 0, r0, r0 + 1, P('steel', 3), a0, a0 + 26);
      cv.ring(0, 0, r0 + 20, r0 + 21, P('steel', 3), a0, a0 + 26);
      for (let a = a0; a <= a0 + 26; a += 4) cv.line(...polar(0, 0, r0, a), ...polar(0, 0, r0 + 20, a + 3), 1, P('steel', 3));
      continue;
    }
    const [ramp, tone] = makers[i]!;
    cv.ring(0, 0, r0, r0 + 22, P(ramp, tone), a0, a0 + 27);
    cv.ring(0, 0, r0 + 9, r0 + 11, P(ramp, Math.min(tone + 2, 4)), a0 + 3, a0 + 24);
  }
  for (let a = 0; a < 360; a += 9) cv.px(...polar(0, 0, 218, a), P('industrial-ochre', 4));
  cv.disc(...polar(0, 0, 208, 100), 20, P('steel', 3));
  cv.disc(...polar(0, 0, 208, 100), 17, P('coolant-teal', 2));
  cv.disc(...polar(-5, -5, 208, 100), 4, P('coolant-teal', 4));
  cv.ngon(...polar(0, 0, 216, 250), 17, 6, P('klykk-brass', 2), 30);
  cv.disc(...polar(0, 0, 216, 250), 3, P('industrial-ochre', 4));
  // The salvage crane holding a cut hull section over the scaffold gap.
  const [c0x, c0y] = polar(0, 0, 228, 112);
  const [c1x, c1y] = polar(0, 0, 270, 133);
  cv.line(c0x, c0y, c1x, c1y, 5, P('industrial-ochre', 3));
  cv.poly([polar(c1x, c1y, 8, 40), polar(c1x, c1y, 22, 130), polar(c1x, c1y, 26, 160), polar(c1x, c1y, 10, 230)], P('vela-alloy', 2));
  // The old ore carrier: spine, open hold (the market), hold doors, humstone cells, the mast and the towing yoke.
  cv.poly([[-36, -290], [-20, -322], [20, -322], [36, -290], [36, 300], [28, 322], [-28, 322], [-36, 300]], P('industrial-ochre', 1));
  cv.rect(-28, -284, 28, 296, P('steel', 2));
  cv.rect(-24, -96, 24, 96, P('space-navy', 1));
  for (let y = -88; y <= 88; y += 12) cv.dots(-18, y, 18, y, 6, P('industrial-ochre', 4));
  cv.disc(0, 0, 26, P('steel', 3));
  cv.disc(0, 0, 22, P('coolant-teal', 2));
  for (const [s, y0] of [[-1, -60], [1, 30]] as const) cv.rect(s > 0 ? 36 : -58, y0, s > 0 ? 58 : -36, y0 + 40, P('industrial-ochre', 3));
  for (const y of [112, 126, 140]) cv.disc(0, y, 6, P('magic-violet', 3));
  cv.disc(0, 100, 5, P('steel', 4));
  cv.line(10, -296, 34, -318, 2, P('steel', 3));
  cv.disc(36, -318, 4, P('steel', 4));
  for (const s of [-1, 1]) cv.rect(s > 0 ? 36 : -46, -300, s > 0 ? 46 : -36, -270, P('helix-gunmetal', 3));
  return finish('freeport', 'FREEPORT - FREEPORT COMPACT - THE DRIFT - 640', 640, today2x('stations/freeport'), cv,
    [
      ...[20, 100, 205, 248, 300].map((b): Marker => { const len = spars.find((s) => s[0] === b)![1]; const [x, y] = polar(0, 0, len - 6, b); return { kind: 'small', x, y }; }),
      { kind: 'heavy', x: -62, y: -40 }, { kind: 'heavy', x: 62, y: 50 },
      { kind: 'capital', x: 0, y: -310 }, { kind: 'capital', x: 0, y: 312 }, { kind: 'approach-n', x: 60, y: 300 },
    ],
    [
      { x: 30, y: -304, text: 'MAST' }, { x: 52, y: -268, text: 'BOW YOKE' }, { x: 210, y: 160, text: 'CRANE AND SCAFFOLD' },
      { x: 60, y: -110, text: 'OPEN HOLD MARKET' }, { x: -300, y: -150, text: '14 FREE SPARS' }, { x: 120, y: -60, text: 'GLUBBI TANK' },
      { x: 12, y: 160, text: 'HUMSTONE CELLS' }, { x: -250, y: 120, text: 'SPAR 4' },
    ]);
}

function ninth(): StationSketch {
  const cv = new Canvas(-180, 180, -180, 216);
  cv.ellipse(0, 0, 158, 34, 3, P('steel', 1), 180, 360);
  cv.rock(0, 12, 74, P('silicate-rock', 2), [1, 0.9, 1.04, 0.95, 1.08, 0.9, 1, 1.06, 0.88, 0.97, 1.05, 0.92]);
  cv.rock(-12, 0, 40, P('silicate-rock', 3), [1, 0.9, 1.04, 0.95, 1.08, 0.9, 1, 1.06]);
  for (const [x, y, r] of [[30, 40, 8], [-36, 30, 6], [10, 60, 5], [-20, 64, 7]] as const) cv.disc(x, y, r, P('silicate-rock', 1));
  for (const [a, b, c, d] of [[-50, 10, -10, 40], [20, 0, 50, 30], [-20, 50, 30, 70], [0, 20, 10, 50]] as const) cv.line(a, b, c, d, 1, P('magic-violet', 3));
  for (const [x, y] of [[-60, -20], [56, -14], [44, 66]] as const) cv.poly([[x, y - 12], [x + 5, y], [x - 5, y]], P('quor-violet', 3));
  cv.rock(0, -46, 30, P('belt-rock', 1), [1, 0.8, 0.7, 0.8, 1, 0.9]);
  cv.rect(-16, -150, 16, -44, P('belt-rock', 2));
  for (let y = -144; y < -44; y += 6) cv.line(-16, y, 15, y, 1, P('belt-rock', 1));
  cv.poly([[-22, -150], [22, -150], [0, -178]], P('steel', 1));
  cv.disc(0, -122, 4, P('magic-violet', 4));
  cv.rect(-4, -54, 4, -44, P('space-navy', 1));
  cv.rect(18, -110, 36, -60, P('steel', 1));
  cv.rect(21, -104, 33, -94, P('coolant-teal', 3));
  cv.rect(21, -88, 33, -78, P('coolant-teal', 3));
  cv.line(28, -110, 28, -150, 1, P('steel', 2));
  cv.px(28, -151, P('hazard-red', 3));
  cv.ellipse(0, 0, 158, 34, 3, P('steel', 2), 0, 180);
  for (let t = 10; t < 180; t += 10) cv.px(Math.cos(t * DEG) * 158, Math.sin(t * DEG) * 34 + 3, P('coolant-teal', 4));
  cv.disc(-158, 0, 5, P('magic-violet', 3));
  cv.disc(158, 0, 5, P('magic-violet', 3));
  cv.ring(0, 0, 175, 177, P('magic-violet', 3), 225, 45);
  for (let a = 45; a < 225; a += 12) cv.ring(0, 0, 175, 176, P('magic-violet', 1), a, a + 7);
  cv.ring(0, 0, 172, 173, P('magic-prism', 1), 300, 312);
  // The ward gate: a hex frame through the bubble, the ward across it, the aperture open to a measured width.
  cv.ngon(0, 178, 36, 6, P('steel', 2), 30);
  cv.ngon(0, 178, 28, 6, P('magic-violet', 1), 30);
  cv.ngon(0, 178, 16, 6, CLEAR, 30);
  for (let i = 0; i < 6; i++) cv.disc(...polar(0, 178, 33, 30 + i * 60), 1, P('industrial-ochre', 4));
  cv.rect(-34, 208, 34, 216, P('steel', 2));
  return finish('ninth', 'THE NINTH - SIGIL SANCTUM - GLASS SHOAL - 352 BUBBLE', 352, ninthToday(), cv,
    [{ kind: 'special', x: 0, y: 178 }, { kind: 'small', x: 0, y: 150 }, { kind: 'heavy', x: -22, y: 212 }, { kind: 'capital', x: 22, y: 212 }, { kind: 'approach-n', x: 0, y: 232 }],
    [{ x: 44, y: 172, text: 'WARD GATE' }, { x: 40, y: 206, text: 'OUTER CLAMP FACE' }, { x: -170, y: -40, text: 'GIMBAL RING' }, { x: 40, y: -130, text: 'TUNERS' }, { x: -120, y: -150, text: 'BUBBLE' }]);
}

/** The Ninth today: its body at 1x inside the 176 bubble the game draws in code. */
function ninthToday(): Raster {
  const body = recipe('stations/sanctum-ninth');
  const cv = new Canvas(-90, 90, -90, 90);
  cv.ring(0, 0, 87, 88, P('magic-violet', 3), 225, 45);
  cv.ring(0, 0, 87, 88, P('magic-violet', 1), 45, 225);
  const out = cv.r;
  out.blit(body, Math.round(90 - body.width / 2), Math.round(90 - body.height / 2));
  return out;
}

function crossingCustoms(): StationSketch {
  const cv = new Canvas(-236, 200, -184, 124);
  const g = P('helix-gunmetal', 2);
  cv.poly([[-192, -84], [184, -84], [192, -76], [192, -60], [-200, -60], [-200, -76]], g);
  cv.poly([[-200, 60], [192, 60], [192, 76], [184, 84], [-192, 84], [-200, 76]], g);
  cv.dots(-190, -61, 186, -61, 8, P('vela-alloy', 4));
  cv.dots(-190, 61, 186, 61, 8, P('vela-alloy', 4));
  cv.dots(-190, -76, 186, -76, 12, P('klykk-brass', 3));
  cv.dots(-190, 76, 186, 76, 12, P('klykk-brass', 3));
  for (const [x, y] of [[-198, -72], [190, -72], [-198, 72], [190, 72]] as const) cv.disc(x, y, 3, P('hazard-red', 3));
  cv.poly([[-72, -84], [-72, -140], [-60, -152], [60, -152], [72, -140], [72, -84]], P('helix-gunmetal', 1));
  cv.poly([[-50, -152], [-50, -170], [-42, -178], [42, -178], [50, -170], [50, -152]], P('helix-gunmetal', 3));
  cv.rect(-20, -126, 20, -114, P('industrial-ochre', 4));
  cv.px(16, -120, P('hazard-red', 3));
  cv.rect(-30, -100, 30, -94, P('magic-violet', 3));
  cv.rect(-34, -102, -28, -92, P('helix-gunmetal', 4));
  cv.rect(28, -102, 34, -92, P('helix-gunmetal', 4));
  cv.dots(-66, -146, 66, -146, 6, P('klykk-brass', 3));
  for (const s of [-1, 1]) cv.line(s * 72, -140, s * 100, -168, 2, P('helix-gunmetal', 3));
  cv.line(0, -60, 0, 60, 2, P('vela-alloy', 3));
  cv.dots(188, -58, 188, 58, 3, P('magic-violet', 3));
  for (const s of [-1, 1]) cv.line(s * 150, 84, s * 150, 104, 4, P('helix-gunmetal', 3));
  cv.line(-160, 104, 160, 104, 4, P('helix-gunmetal', 3));
  cv.rect(-6, 100, 6, 116, P('helix-gunmetal', 4));
  for (const y of [-26, 26]) cv.ring(-222, y, 5, 6, P('steel', 3));
  return finish('crossing-customs', 'CROSSING CUSTOMS - HELIX CONSORTIUM - NARROW CROSSING - 384', 384, today2x('stations/helix-checkpoint'), cv,
    [{ kind: 'special', x: 0, y: 0 }, { kind: 'small', x: -40, y: 0 }, { kind: 'heavy', x: 50, y: 0 }, { kind: 'capital', x: 0, y: 116 }, { kind: 'approach-e', x: -236, y: 0 }],
    [
      { x: -60, y: -170, text: 'CUSTOMS BLOCK' }, { x: -150, y: -40, text: 'INSPECTION LANE' }, { x: 120, y: 30, text: 'WARD CURTAIN' },
      { x: -80, y: 112, text: 'INSPECTION BOOM' }, { x: -236, y: -40, text: 'QUEUE' }, { x: 6, y: -20, text: 'SCAN BAR' },
    ]);
}

function helixGate(): StationSketch {
  const cv = new Canvas(-304, 304, -306, 306);
  cv.rect(-300, -6, 300, 6, P('helix-gunmetal', 2));
  for (let x = -296; x <= 296; x += 8) cv.line(x, -6, x + 4, 5, 1, P('helix-gunmetal', 3));
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? 212 : -300;
    cv.rect(x0, -62, x0 + 88, 62, P('vela-alloy', 3));
    for (let x = x0; x <= x0 + 88; x += 11) cv.line(x, -62, x, 61, 1, P('vela-alloy', 1));
    for (let y = -62; y <= 62; y += 12) cv.line(x0, y, x0 + 87, y, 1, P('vela-alloy', 1));
  }
  for (const s of [-1, 1]) {
    cv.rect(-34, s > 0 ? 140 : -300, 34, s > 0 ? 300 : -140, P('helix-gunmetal', 1));
    cv.dots(-30, s * 146, -30, s * 296, 6, P('klykk-brass', 3));
    cv.dots(30, s * 146, 30, s * 296, 6, P('klykk-brass', 3));
    cv.rect(-20, s > 0 ? 298 : -304, 20, s > 0 ? 304 : -298, P('vela-alloy', 4));
  }
  for (const y of [170, 205, 240]) for (const s of [-1, 1]) cv.rect(s > 0 ? 34 : -50, y - 8, s > 0 ? 50 : -34, y + 8, P('space-navy', 1));
  for (const y of [-200, -258]) {
    for (const s of [-1, 1]) {
      cv.rect(s > 0 ? 34 : -64, y - 20, s > 0 ? 64 : -34, y - 16, P('helix-gunmetal', 3));
      cv.rect(s > 0 ? 34 : -64, y + 16, s > 0 ? 64 : -34, y + 20, P('helix-gunmetal', 3));
    }
  }
  for (const s of [-1, 1]) {
    cv.line(s * 34, -286, s * 104, -296, 8, P('helix-gunmetal', 3));
    cv.rect(s > 0 ? 100 : -108, -304, s > 0 ? 108 : -100, -286, P('hazard-red', 2));
  }
  const tiers: readonly (readonly [number, number])[] = [[154, 1], [124, 2], [94, 3], [64, 4]];
  for (const [r, tone] of tiers) cv.ngon(0, 0, r, 8, P('helix-gunmetal', tone), 22.5);
  cv.ring(0, 0, 54, 58, P('magic-violet', 3));
  cv.ngon(0, 0, 46, 8, P('helix-gunmetal', 3), 22.5);
  for (const s of [-1, 1]) cv.rect(-18, s > 0 ? 62 : -150, 18, s > 0 ? 150 : -62, P('helix-gunmetal', 2));
  cv.rect(-2, -138, 2, -66, P('magic-violet', 2));
  cv.rect(-2, 66, 2, 138, P('magic-violet', 2));
  for (const s of [-1, 1]) cv.rect(-22, s * 58 - 3, 22, s * 58 + 3, P('helix-gunmetal', 4));
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    cv.disc(sx * 104, sy * 104, 10, P('helix-gunmetal', 4));
    cv.line(sx * 104, sy * 104, sx * 118, sy * 118, 3, P('helix-gunmetal', 1));
  }
  return finish('helix-gate', 'HELIX GATE - HELIX CONSORTIUM - KEPLER - 608', 608, today2x('stations/helix-gate'), cv,
    [
      { kind: 'small', x: 42, y: 170 }, { kind: 'small', x: -42, y: 205 }, { kind: 'small', x: 42, y: 240 },
      { kind: 'heavy', x: 50, y: -200 }, { kind: 'heavy', x: -50, y: -200 }, { kind: 'heavy', x: 50, y: -258 }, { kind: 'heavy', x: -50, y: -258 },
      { kind: 'capital', x: 104, y: -296 }, { kind: 'capital', x: -104, y: -296 }, { kind: 'approach-n', x: 0, y: 322 },
    ],
    [
      { x: 60, y: 186, text: '6 SLOTS' }, { x: 70, y: -230, text: '4 HEAVY BAYS' }, { x: 120, y: -284, text: 'CAPITAL SLIP' },
      { x: 212, y: -74, text: 'MIRROR ARRAY' }, { x: 116, y: 96, text: 'TURRET' }, { x: -48, y: 62, text: 'HUMSTONE RING' },
    ]);
}

function crownWatch(): StationSketch {
  const cv = new Canvas(-210, 214, -214, 152);
  cv.line(-56, 24, -96, 56, 5, P('steel', 1));
  cv.line(-40, 40, -70, 76, 5, P('steel', 1));
  cv.rock(-122, 74, 64, P('belt-rock', 2), [1, 0.86, 1.06, 0.92, 1.1, 0.88, 0.98, 1.04, 0.9, 1]);
  cv.disc(-138, 60, 12, P('belt-rock', 3));
  cv.disc(-100, 96, 7, P('belt-rock', 1));
  cv.dots(-150, 30, -96, 30, 9, P('industrial-ochre', 4));
  for (const [x, y, r] of [[-122, -44, 18], [-162, -24, 16], [-160, -70, 15]] as const) {
    cv.disc(x, y, r, P('steel', 2));
    cv.disc(x, y, r - 4, P('coolant-teal', 1));
  }
  cv.line(-170, -84, -204, -110, 8, P('steel', 2));
  cv.rect(-210, -118, -198, -100, P('hazard-red', 2));
  cv.rect(-8, -200, 8, -64, P('steel', 1));
  for (let y = -196; y < -64; y += 12) { cv.line(-8, y, 7, y + 11, 1, P('steel', 3)); cv.line(7, y, -8, y + 11, 1, P('steel', 3)); }
  cv.disc(0, -202, 12, P('industrial-ochre', 2));
  cv.disc(0, -202, 8, P('hazard-red', 3));
  cv.disc(-2, -204, 3, P('hazard-red', 4));
  cv.rect(64, -28, 198, 28, P('steel', 1));
  for (let i = 0; i < 4; i++) {
    const x = 70 + i * 32;
    cv.rect(x, -22, x + 28, 22, P('steel', 2));
    for (const [dx, dy] of [[3, -18], [15, -18], [3, 2], [15, 2]] as const) cv.rect(x + dx, dy, x + dx + 10, dy + 16, i < 2 ? P('industrial-ochre', 2) : P('space-navy', 1));
  }
  cv.rect(198, -34, 212, -28, P('industrial-ochre', 3));
  cv.rect(198, 28, 212, 34, P('industrial-ochre', 3));
  cv.rect(204, -28, 212, 28, P('steel', 2));
  cv.rect(-64, -64, 64, 40, P('industrial-ochre', 2));
  cv.rect(-56, -56, 56, 32, P('steel', 1));
  for (let x = -64; x < 64; x += 4) cv.rect(x, -64, x + 3, -61, P('industrial-ochre', 3));
  cv.dots(-46, -40, 46, -40, 6, P('industrial-ochre', 4));
  cv.rect(-44, 40, 44, 124, P('industrial-ochre', 2));
  cv.rect(-30, 90, 30, 125, P('space-navy', 1));
  cv.dots(-32, 92, -32, 122, 6, P('industrial-ochre', 4));
  cv.dots(32, 92, 32, 122, 6, P('industrial-ochre', 4));
  return finish('crown-watch', 'CROWN WATCH - BELT UNION - ORE CROWN - 416', 416, today2x('stations/dock-nine'), cv,
    [{ kind: 'small', x: -12, y: 108 }, { kind: 'small', x: 12, y: 108 }, { kind: 'heavy', x: 214, y: 0 }, { kind: 'capital', x: -204, y: -109 }, { kind: 'approach-n', x: 0, y: 142 }],
    [
      { x: 18, y: -210, text: 'FILING BEACON K-114' }, { x: 80, y: -40, text: 'SHELVES' }, { x: -180, y: 144, text: 'STAKE ROCK' },
      { x: -196, y: -8, text: 'FUEL' }, { x: 50, y: 110, text: 'HANGAR' }, { x: -40, y: 4, text: 'CLAIMS OFFICE' },
    ]);
}

function processionWatch(): StationSketch {
  const cv = new Canvas(-180, 180, -242, 242);
  for (const s of [-1, 1]) {
    for (let y = 140; y < 236; y++) {
      const x = s * 112 + s * (y - 140) * 0.15 + Math.sin(y / 9) * 5;
      cv.line(x, y, x + 1, y, 2, P('ool-mist', 3));
      cv.px(x + s * 9 + Math.sin(y / 7) * 3, y - 8, P('ool-mist', 4));
    }
  }
  for (const [sx, sy] of [[-112, -96], [112, -96], [-112, 96], [112, 96]] as const) cv.line(0, 0, sx, sy, 2, P('steel', 2));
  cv.rect(-6, 100, 6, 236, P('steel', 2));
  for (const y of [150, 196]) cv.rect(-34, y - 14, -6, y + 14, P('steel', 1));
  cv.rect(-34, 230, -6, 236, P('steel', 1));
  cv.line(48, 40, 146, 160, 4, P('steel', 2));
  cv.line(140, 152, 172, 196, 12, P('meridian-pale', 3));
  cv.disc(172, 196, 6, P('tessel-trace', 2));
  cv.rect(-4, -240, 4, -60, P('steel', 2));
  for (const [y, s] of [[-100, 1], [-140, -1], [-180, 1]] as const) cv.poly([[s * 4, y - 6], [s * 18, y - 14], [s * 18, y + 6], [s * 4, y + 6]], P('vela-alloy', 3));
  for (let k = -3; k <= 3; k++) cv.line(0, -206, ...polar(0, -206, 34, k * 20), 3, P('nimbri-plume', 4 - Math.abs(k)));
  cv.disc(0, -236, 5, P('tessel-trace', 2));
  for (const [sx, sy] of [[-112, -96], [112, -96], [-112, 96], [112, 96]] as const) {
    cv.disc(sx, sy, 54, P('ool-mist', 2));
    cv.disc(sx - 14, sy - 14, 30, P('ool-mist', 3));
    cv.disc(sx - 22, sy - 22, 8, P('ool-mist', 4));
  }
  cv.ring(0, 0, 96, 102, P('steel', 2));
  for (const b of [30, 90, 150, 210, 270, 330]) {
    cv.arm(b, 102, 128, 6, P('steel', 3));
    const [dx, dy] = polar(0, 0, 120, b);
    cv.ngon(dx, dy, 4, 4, P('vela-alloy', 4), 0);
  }
  cv.disc(0, 0, 62, P('meridian-pale', 2));
  for (let a = 0; a < 360; a += 10) cv.disc(...polar(0, 0, 55, a), 1, P('coolant-teal', 4));
  cv.disc(0, 0, 16, P('magic-violet', 2));
  cv.disc(-4, -4, 5, P('magic-violet', 4));
  return finish('procession-watch', 'PROCESSION WATCH - CHOIR OF ROUTES - PALE - 480', 480, today2x('stations/procession-watch'), cv,
    [
      ...[30, 150, 270].map((b): Marker => { const [x, y] = polar(0, 0, 128, b); return { kind: 'small', x, y }; }),
      { kind: 'heavy', x: -20, y: 150 }, { kind: 'heavy', x: -20, y: 196 }, { kind: 'special', x: 0, y: 232 },
      { kind: 'capital', x: 166, y: -150 }, { kind: 'approach-n', x: 0, y: 256 },
    ],
    [
      { x: 10, y: -240, text: 'SINGING MAST' }, { x: 40, y: -214, text: 'FEATHER VANES' }, { x: 12, y: 216, text: 'PROCESSION PIER' },
      { x: 120, y: 218, text: 'TELESCOPE' }, { x: 120, y: -164, text: 'SAC TETHER' }, { x: -170, y: 236, text: 'RIBBONS' },
    ]);
}

function farwatchLab(): StationSketch {
  const cv = new Canvas(-204, 204, -200, 236);
  for (const s of [-1, 1]) {
    cv.line(-150, s * 40, -200, s * 84, 2, P('eidu-ribbon', 2));
    for (let t = 0.15; t < 1; t += 0.14) {
      const x = -150 - 50 * t;
      const y = s * (40 + 44 * t);
      cv.line(x - 4, y + s * 4, x + 4, y - s * 4, 1, P('eidu-ribbon', 3));
    }
  }
  cv.line(100, -100, 166, -166, 4, P('steel', 2));
  cv.disc(172, -172, 12, P('vela-alloy', 3));
  cv.disc(168, -176, 4, P('vela-alloy', 4));
  const tanks: readonly (readonly [number, string, number])[] = [[0, 'magic-violet', 3], [95, 'eidu-ribbon', 3], [130, 'eidu-ribbon', 3], [230, 'eidu-ribbon', 3], [305, 'eidu-ribbon', 3]];
  for (const [b, ramp, tone] of tanks) {
    cv.arm(b, 146, 172, 3, P('steel', 2));
    const [tx, ty] = polar(0, 0, 178, b);
    cv.disc(tx, ty, 16, P('steel', 2));
    cv.disc(tx, ty, 13, P(ramp, tone));
    cv.disc(tx - 4, ty - 4, 4, P(ramp, 4));
  }
  for (const b of [45, 135, 225, 315]) cv.arm(b, 70, 134, 6, P('vela-alloy', 2));
  cv.rect(-10, 146, 10, 200, P('vela-alloy', 2));
  for (const [x, y] of [[-30, 168], [30, 168], [-30, 196], [30, 196]] as const) {
    cv.ring(x, y, 9, 12, P('organic-green', 2), x < 0 ? 0 : 180, x < 0 ? 180 : 360);
    cv.line(x < 0 ? -10 : 10, y, x < 0 ? -18 : 18, y, 3, P('vela-alloy', 2));
  }
  const [hx, hy] = polar(0, 0, 160, 125);
  cv.ring(hx + 14, hy + 10, 12, 16, P('organic-green', 2), 200, 20);
  cv.ring(0, 0, 132, 150, P('vela-alloy', 3));
  cv.ring(0, 0, 132, 134, P('vela-alloy', 2));
  for (let a = 0; a < 360; a += 8) cv.px(...polar(0, 0, 141, a), P('industrial-ochre', 4));
  cv.disc(0, 0, 74, P('vela-alloy', 3));
  cv.disc(0, 0, 70, P('coolant-teal', 1));
  for (let i = 0; i < 40; i++) {
    const [gx, gy] = polar(0, 0, 8 + ((i * 37) % 56), i * 47);
    cv.disc(gx, gy, 2 + (i % 4), P('organic-green', 2 + (i % 2)));
  }
  for (let b = 0; b < 360; b += 30) cv.line(...polar(0, 0, 12, b), ...polar(0, 0, 70, b), 1, P('coolant-teal', 3));
  cv.disc(0, 0, 8, P('steel', 3));
  cv.dots(0, 200, 52, 230, 5, P('steel', 3));
  cv.disc(54, 232, 4, P('hazard-red', 3));
  return finish('farwatch-lab', 'FARWATCH LAB - FARWATCH - NACRE - 400', 400, today2x('stations/farwatch-lab'), cv,
    [
      { kind: 'small', x: -30, y: 168 }, { kind: 'small', x: 30, y: 168 }, { kind: 'small', x: -30, y: 196 }, { kind: 'small', x: 30, y: 196 },
      { kind: 'heavy', x: hx + 14, y: hy + 10 }, { kind: 'capital', x: 54, y: 232 }, { kind: 'approach-n', x: -60, y: 224 },
    ],
    [
      { x: -200, y: -100, text: 'HYDROPHONES' }, { x: 110, y: -196, text: 'TELESCOPE' }, { x: 20, y: -186, text: 'HUMSTONE TANK' },
      { x: -40, y: 90, text: 'GARDEN DOME' }, { x: 64, y: 224, text: 'STANDOFF TETHER' }, { x: 150, y: 140, text: 'PADDED BAY' }, { x: 40, y: 160, text: 'SOFT CRADLES' },
    ]);
}

// ---------------------------------------------------------------------------------------------------------------
// Sheets.
// ---------------------------------------------------------------------------------------------------------------

const ink = P('steel', 3);
const bright = P('steel', 4);
const warn = P('industrial-ochre', 4);
const NOTE = 'COMPOSITION SKETCH - NOT FINAL ART - 1 PX : 1 M';

interface Ship { readonly label: string; readonly sprite: Raster }
const ship = (name: string, label: string): Ship => {
  const sprite = crop(recipe(`hulls/${name}`));
  return { label: `${label} ${sprite.height}`, sprite };
};
const kestrel = ship('kestrel', 'SMALL KESTREL');
const mule = ship('mule', 'MEDIUM MULE');
const titan = ship('titan', 'HEAVY TITAN');
const dominion = ship('dominion', 'CAPITAL DOMINION');

function legend(target: Raster, x: number, y: number): void {
  const items: readonly (readonly [MarkerKind, string])[] = [
    ['small', 'SMALL AND MEDIUM BERTH'], ['heavy', 'HEAVY BERTH'], ['capital', 'CAPITAL CLAMP'], ['special', 'SPECIAL'], ['approach-n', 'APPROACH'],
  ];
  let cx = x;
  for (const [kind, text] of items) {
    drawMarker(target, { kind, x: 0, y: 0 }, cx + 6, y + 3);
    drawText(target, text, cx + 16, y + 1, ink);
    cx += 16 + textWidth(text) + 14;
  }
}

function placeStation(target: Raster, s: StationSketch, x: number, y: number, withLabels: boolean): void {
  target.blit(s.body, x, y);
  for (const m of s.markers) drawMarker(target, m, x + s.ox, y + s.oy);
  if (withLabels) for (const l of s.labels) drawText(target, l.text, x + s.ox + l.x, y + s.oy + l.y, bright);
}

function stationSheet(s: StationSketch): Raster {
  const GAP = 24;
  const top = 34;
  const parts: readonly Ship[] = [{ label: 'TODAY AS DRAWN', sprite: s.today }, dominion, kestrel];
  const w = GAP + s.body.width + parts.reduce((a, p) => a + Math.max(p.sprite.width, textWidth(p.label)) + GAP, GAP);
  const h = top + Math.max(s.body.height + 36, ...parts.map((p) => p.sprite.height)) + 40;
  const sheet = new Raster(Math.max(w, 640), h);
  sheet.fill(P('space-navy', 1));
  drawText(sheet, s.title, GAP, 8, bright);
  drawText(sheet, NOTE, GAP, 18, warn);
  const base = top + s.body.height + 12;
  placeStation(sheet, s, GAP, top + 12, true);
  drawText(sheet, `PROPOSED ${s.size}`, GAP, base + 6, ink);
  let x = GAP + s.body.width + GAP;
  for (const p of parts) {
    const cw = Math.max(p.sprite.width, textWidth(p.label));
    sheet.blit(p.sprite, x + Math.floor((cw - p.sprite.width) / 2), base - p.sprite.height);
    drawText(sheet, p.label, x, base + 6, ink);
    x += cw + GAP;
  }
  legend(sheet, GAP, h - 16);
  return sheet;
}

function allSheet(stations: readonly StationSketch[]): Raster {
  const GAP = 28;
  const byId = new Map(stations.map((s) => [s.id, s]));
  const rows: readonly (readonly (StationSketch | Ship)[])[] = [
    ['freeport', 'helix-gate', 'foundry-exchange'].map((id) => byId.get(id)!),
    ['dock-nine', 'procession-watch', 'crown-watch', 'farwatch-lab'].map((id) => byId.get(id)!),
    [byId.get('crossing-customs')!, byId.get('ninth')!, dominion, titan, mule, kestrel],
  ];
  const isStation = (c: StationSketch | Ship): c is StationSketch => 'body' in c;
  const spriteOf = (c: StationSketch | Ship): Raster => (isStation(c) ? c.body : c.sprite);
  const labelOf = (c: StationSketch | Ship): string => (isStation(c) ? `${c.title.split(' - ')[0]} ${c.size}` : c.label);
  const cellW = (c: StationSketch | Ship): number => Math.max(spriteOf(c).width, textWidth(labelOf(c)));
  const rowW = (r: readonly (StationSketch | Ship)[]): number => r.reduce((a, c) => a + cellW(c) + GAP, GAP);
  const rowH = (r: readonly (StationSketch | Ship)[]): number => Math.max(...r.map((c) => spriteOf(c).height)) + 16 + GAP;
  const top = 40;
  const sheet = new Raster(Math.max(...rows.map(rowW)), top + rows.reduce((a, r) => a + rowH(r), 0) + 24);
  sheet.fill(P('space-navy', 1));
  drawText(sheet, 'BELTBORN STATIONS AT TRUE RELATIVE SIZE WITH THE FOUR SHIP CLASSES - PROPOSED LONGEST SIDE IN PX', GAP, 10, bright);
  drawText(sheet, NOTE, GAP, 22, warn);
  let y = top;
  for (const r of rows) {
    const base = y + Math.max(...r.map((c) => spriteOf(c).height));
    let x = GAP;
    for (const c of r) {
      const w = cellW(c);
      const sp = spriteOf(c);
      const sx = x + Math.floor((w - sp.width) / 2);
      if (isStation(c)) placeStation(sheet, c, sx, base - sp.height, false);
      else sheet.blit(sp, sx, base - sp.height);
      drawText(sheet, labelOf(c), x, base + 6, ink);
      x += w + GAP;
    }
    y += rowH(r);
  }
  legend(sheet, GAP, sheet.height - 16);
  return sheet;
}

const stations = [dockNine(), foundryExchange(), freeport(), ninth(), crossingCustoms(), helixGate(), crownWatch(), processionWatch(), farwatchLab()];
mkdirSync(outDir, { recursive: true });
for (const s of stations) {
  const sheet = stationSheet(s);
  writeFileSync(join(outDir, `${s.id}.png`), sheet.toPng());
  writeFileSync(join(outDir, `${s.id}-2x.png`), sheet.scaled(2).toPng());
  console.log(`${s.id}: body ${s.body.width - 2}x${s.body.height - 2}, sheet ${sheet.width}x${sheet.height}`);
}
const all = allSheet(stations);
writeFileSync(join(outDir, 'all-stations-1x.png'), all.toPng());
console.log(`all-stations-1x ${all.width}x${all.height} -> ${outDir}`);
