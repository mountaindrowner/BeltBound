import { SeededRandom } from '../../../src/domain/random.ts';
import type { Palette } from './palette.ts';
import { Raster } from './raster.ts';

/**
 * The tuning room inside the Ninth's tower (M7-SANCTUM-01, `scene.dock.ninth`, the docked backdrop): old stone and
 * shelves of manuscripts tied shut, a pinned note, screens bolted on the stone, the keeper (a Quor, faceted, in its
 * own violet) behind an iron-banded bench with a scale ring and the four sigils in clasps (their job shapes: hexagon,
 * triangle with a bolt, triangle with a seed, cube), a brass rack of tuning forks, and the round window where the
 * stars turn past as the rock spins. Ported from the owner-approved concept (docs/design/magitech/sanctums/sanctums.py
 * `interior()`, drawn there at 370 px wide) to the scene size, 480x270, with a second shelf on the right wall.
 *
 * Deterministic (a seeded generator for the shelves and stars), palette ramps only, opaque, hard pixels; compiled by
 * the art pipeline like a background (tools/art/lib/build.ts `SCRIPT_SCENES`). No PixelLab, no external input.
 */
export const NINTH_SCENE = { width: 480, height: 270, seed: 12 } as const;

export function drawNinthInterior(palette: Palette): Raster {
  const { width: w, height: h } = NINTH_SCENE;
  const img = new Raster(w, h);
  const C = (ramp: string, tone: number) => palette.colour(ramp, Math.max(0, Math.min(palette.rampLength(ramp) - 1, tone)));
  const put = (x: number, y: number, col: ReturnType<typeof C>): void => img.set(Math.floor(x), Math.floor(y), col);
  const rect = (x0: number, y0: number, x1: number, y1: number, col: ReturnType<typeof C>): void => {
    for (let y = Math.trunc(y0); y <= Math.trunc(y1); y++) for (let x = Math.trunc(x0); x <= Math.trunc(x1); x++) put(x, y, col);
  };
  const line = (x0: number, y0: number, x1: number, y1: number, col: ReturnType<typeof C>, dotted = 0): void => {
    let ax = Math.round(x0);
    let ay = Math.round(y0);
    const bx = Math.round(x1);
    const by = Math.round(y1);
    const dx = Math.abs(bx - ax);
    const dy = -Math.abs(by - ay);
    const sx = ax < bx ? 1 : -1;
    const sy = ay < by ? 1 : -1;
    let err = dx + dy;
    for (let i = 0; ; i++) {
      if (!dotted || i % (dotted + 1) === 0) put(ax, ay, col);
      if (ax === bx && ay === by) return;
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
  };
  const inside = (x: number, y: number, pts: readonly (readonly [number, number])[]): boolean => {
    let hit = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i]!;
      const [xj, yj] = pts[j]!;
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-9) + xi) hit = !hit;
    }
    return hit;
  };
  const fillPoly = (pts: readonly (readonly [number, number])[], col: ReturnType<typeof C>): void => {
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) for (let x = Math.min(...xs); x <= Math.max(...xs); x++) if (inside(x + 0.5, y + 0.5, pts)) put(x, y, col);
  };
  const rnd = new SeededRandom(NINTH_SCENE.seed);
  const randInt = (lo: number, hi: number): number => lo + rnd.nextInt(hi - lo + 1);
  const uniform = (lo: number, hi: number): number => lo + rnd.nextFloat() * (hi - lo);

  // The curved stone wall: courses of belt-rock, darker toward the right (light from the upper left).
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w;
      let tone = u < 0.35 ? 2 : u < 0.8 ? 1 : 0;
      if (y % 7 === 6 || (x + Math.floor(y / 7) * 5) % 11 === 0) tone = Math.max(0, tone - 1);
      put(x, y, C('belt-rock', tone));
    }
  }
  // The floor: slate flags.
  for (let y = Math.trunc(h * 0.78); y < h; y++) for (let x = 0; x < w; x++) put(x, y, C('varkuun-slate', (Math.floor(x / 12) + Math.floor(y / 6)) % 2 ? 1 : 2));

  // The round window, stars streaking past as the rock turns, the gimbal ring outside.
  const wx = Math.trunc(w * 0.66);
  const wy = Math.trunc(h * 0.28);
  const wr = 34;
  for (let y = -wr - 3; y < wr + 4; y++) {
    for (let x = -wr - 3; x < wr + 4; x++) {
      const d = Math.hypot(x, y);
      if (d <= wr) put(wx + x, wy + y, C('space-navy', 0));
      else if (d <= wr + 3) put(wx + x, wy + y, C('steel', x + y < 0 ? 3 : 1));
    }
  }
  for (let i = 0; i < 26; i++) {
    const r = uniform(4, wr - 3);
    const a = uniform(0, Math.PI * 2);
    const n = randInt(2, 6);
    for (let k = 0; k < n; k++) {
      const aa = a + k * 0.045;
      put(wx + r * Math.cos(aa), wy + r * Math.sin(aa), k < 3 ? C('steel', 4 - Math.min(3, k)) : C('space-navy', 3));
    }
  }
  for (let a = 200; a < 330; a++) {
    const rr = (a * Math.PI) / 180;
    put(wx + 26 * Math.cos(rr), wy + 12 * Math.sin(rr) + 10, C('steel', 2));
  }

  // Shelves of manuscripts tied shut: the old poetry, nine hundred pages and more.
  const shelf = (x0: number, x1: number, tops: readonly number[]): void => {
    for (const sy of tops) {
      rect(x0, sy, x1, sy + 2, C('ragline-rust', 1));
      let x = x0 + 2;
      while (x < x1 - 4) {
        const bw = randInt(3, 6);
        const bh = randInt(14, 22);
        const col = ['ragline-rust', 'industrial-ochre', 'varkuun-slate', 'nimbri-plume'][rnd.nextInt(4)]!;
        const right = Math.min(x + bw - 1, x1 - 2);
        rect(x, sy - bh, right, sy - 1, C(col, 2));
        rect(x, sy - bh, x, sy - 1, C(col, 3));
        rect(x, sy - Math.floor(bh / 2), right, sy - Math.floor(bh / 2), C('belt-rock', 4));
        x += bw + [0, 0, 1][rnd.nextInt(3)]!;
      }
    }
  };
  shelf(10, 96, [40, 70, 100]);
  shelf(392, 470, [52, 82, 112]);
  // A note pinned over the shelves: hand-lettered marks, no text.
  rect(30, 108, 70, 124, C('belt-rock', 4));
  for (let i = 0; i < 4; i++) line(33, 111 + i * 3, 33 + randInt(18, 34), 111 + i * 3, C('belt-rock', 2));

  // Screens bolted on the old stone, with their cables.
  for (const [sx, sy, sw, sh] of [[116, 34, 34, 22], [156, 40, 20, 16]] as const) {
    rect(sx - 2, sy - 2, sx + sw + 1, sy + sh + 1, C('steel', 1));
    rect(sx, sy, sx + sw - 1, sy + sh - 1, C('coolant-teal', 0));
    for (let i = 0; i < sw; i++) put(sx + i, sy + Math.trunc(sh / 2 + Math.sin(i * 0.5) * sh * 0.3), C('coolant-teal', 3));
    put(sx + 2, sy + 2, C('coolant-teal', 4));
  }
  line(133, 58, 133, 150, C('steel', 1));
  line(166, 58, 170, 150, C('steel', 1));

  // The keeper: a Quor, faceted, in its own violet, behind the bench.
  const kx = Math.trunc(w * 0.36);
  const ky = Math.trunc(h * 0.42);
  const by0 = Math.trunc(h * 0.7) + 4;
  const facets: readonly [readonly (readonly [number, number])[], number][] = [
    [[[kx - 16, by0], [kx - 7, ky - 4], [kx, by0]], 3],
    [[[kx, by0], [kx - 7, ky - 4], [kx + 7, ky]], 2],
    [[[kx, by0], [kx + 7, ky], [kx + 17, by0]], 1],
    [[[kx - 7, ky - 4], [kx - 1, ky - 26], [kx + 7, ky]], 4],
    [[[kx - 7, ky - 4], [kx - 12, ky - 16], [kx - 1, ky - 26]], 3],
    [[[kx + 7, ky], [kx - 1, ky - 26], [kx + 10, ky - 14]], 2],
  ];
  for (const [pts, tone] of facets) fillPoly(pts, C('quor-violet', tone));
  // Arms: two long facets held out over the bench, one lit, one shaded.
  fillPoly([[kx - 8, ky - 2], [kx - 5, ky + 4], [kx - 22, ky + 30], [kx - 27, ky + 27]], C('quor-violet', 3));
  fillPoly([[kx + 8, ky + 1], [kx + 6, ky + 7], [kx + 22, ky + 32], [kx + 27, ky + 28]], C('quor-violet', 1));
  // The light inside moves in bands: a lit band across the chest, two pale points where a face would be.
  const body = new Set([1, 2, 3].map((t) => C('quor-violet', t).join(',')));
  for (let x = kx - 9; x < kx + 10; x++) if (body.has(img.get(x, ky + 12).join(','))) put(x, ky + 12, C('quor-violet', 4));
  put(kx - 4, ky - 12, C('quor-violet', 4));
  put(kx + 2, ky - 12, C('quor-violet', 4));

  // A brass rack of tuning forks on the right wall.
  for (let i = 0; i < 5; i++) {
    const fx = 362 + i * 10;
    const fy = 150 + (i % 2) * 8;
    const len = 30 - i * 3;
    line(fx, fy, fx, fy + len, C('klykk-brass', 3));
    line(fx + 3, fy, fx + 3, fy + len, C('klykk-brass', 2));
    line(fx, fy + len, fx + 3, fy + len, C('klykk-brass', 2));
    line(fx + 1, fy + len + 1, fx + 1, fy + len + 8, C('klykk-brass', 1));
  }
  rect(356, 146, 412, 148, C('steel', 2));

  // The bench: old wood, iron-banded.
  const by = Math.trunc(h * 0.7);
  rect(30, by, w - 30, by + 10, C('ragline-rust', 2));
  rect(30, by, w - 30, by + 1, C('ragline-rust', 3));
  rect(30, by + 9, w - 30, by + 10, C('ragline-rust', 0));
  for (const x of [60, w - 60]) rect(x, by + 11, x + 4, h - 10, C('ragline-rust', 1));
  rect(30, by + 4, w - 30, by + 5, C('steel', 2));
  // The scale ring over the bench: far half behind and broken, near half lit, teal ticks on the near side.
  const rcx = Math.trunc(w / 2) + 34;
  const rcy = by - 14;
  const ra = 66;
  const rb = 13;
  for (let i = 0; i < 720; i++) {
    const t = (2 * Math.PI * i) / 720;
    const x = rcx + ra * Math.cos(t);
    const y = rcy + rb * Math.sin(t);
    if (Math.sin(t) < 0) {
      if (i % 2 === 0) put(x, y, C('steel', 1));
    } else put(x, y, C('steel', 3));
  }
  for (let i = 0; i < 360; i += 12) {
    const t = (i * Math.PI) / 180;
    if (Math.sin(t) > 0.1) put(rcx + (ra + 2) * Math.cos(t), rcy + (rb + 2) * Math.sin(t), C('coolant-teal', 3));
  }
  // The four sigils in their clasps, as their job shapes.
  const shapes = ['hex', 'tri-bolt', 'tri-seed', 'cube'] as const;
  shapes.forEach((kind, k) => {
    const sx = rcx - 48 + k * 32;
    const sy = by - 12;
    rect(sx - 5, sy + 6, sx + 5, sy + 8, C('steel', 2));
    put(sx - 5, sy + 5, C('steel', 3));
    put(sx + 5, sy + 5, C('steel', 1));
    const cx = sx;
    const cy = sy - 2;
    const r = 6;
    if (kind === 'hex') {
      const pts = [-90, -30, 30, 90, 150, 210].map((a) => [cx + r * Math.cos((a * Math.PI) / 180), cy + r * 0.8 * Math.sin((a * Math.PI) / 180)] as const);
      for (let i = 0; i < 6; i++) line(pts[i]![0], pts[i]![1], pts[(i + 1) % 6]![0], pts[(i + 1) % 6]![1], C('magic-violet', 3));
      line(cx - r, cy, cx + r, cy, C('magic-violet', 1), 1);
      put(pts[5]![0], pts[5]![1], C('magic-prism', 1));
    } else if (kind !== 'cube') {
      const a = [cx, cy - r] as const;
      const b = [cx - r, cy + r * 0.8] as const;
      const c2 = [cx + r, cy + r * 0.8] as const;
      line(b[0], b[1], cx + 1, cy + 1, C('magic-violet', 1), 1);
      line(a[0], a[1], b[0], b[1], C('magic-violet', 4));
      line(a[0], a[1], c2[0], c2[1], C('magic-violet', 3));
      line(b[0], b[1], c2[0], c2[1], C('magic-violet', 2));
      if (kind === 'tri-bolt') {
        line(cx - 1, cy - 2, cx + 1, cy + 1, C('magic-violet', 5));
        line(cx + 1, cy + 1, cx - 1, cy + 3, C('magic-violet', 5));
      } else {
        put(cx, cy + 1, C('magic-violet', 5));
        put(cx + 1, cy + 1, C('magic-violet', 4));
      }
      put(a[0], a[1], C('magic-prism', 1));
    } else {
      const s = r - 1;
      line(cx - s + 3, cy - s - 3, cx + s + 3, cy - s - 3, C('magic-violet', 2));
      line(cx + s + 3, cy - s - 3, cx + s + 3, cy + s - 3, C('magic-violet', 2));
      line(cx - s + 3, cy - s - 3, cx - s, cy - s, C('magic-violet', 3));
      line(cx + s + 3, cy - s - 3, cx + s, cy - s, C('magic-violet', 3));
      line(cx + s + 3, cy + s - 3, cx + s, cy + s, C('magic-violet', 2));
      line(cx - s, cy - s, cx + s, cy - s, C('magic-violet', 4));
      line(cx + s, cy - s, cx + s, cy + s, C('magic-violet', 4));
      line(cx + s, cy + s, cx - s, cy + s, C('magic-violet', 4));
      line(cx - s, cy + s, cx - s, cy - s, C('magic-violet', 4));
      put(cx - s, cy - s, C('magic-prism', 1));
    }
  });
  return img;
}
