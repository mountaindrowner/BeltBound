import { z } from 'zod';
import type { Palette } from './palette.ts';
import type { Raster, Rgba } from './raster.ts';

/**
 * The Magitech layer on a hull (retrofit R2, docs/adr/0003-magitech-direction.md, docs/design/magitech/r2/README.md):
 * a short list of crystal features in the hull recipe (`magitech`), drawn by the compiler over the shaded hull, inside
 * its outline only. Humstone glass in the canopy, gems seated in metal clasps, crystal bands and seams, and one ward
 * stone (a hexagon-cut crystal in a clasp, where the hull's ward is cast from; owner, logged 2026-12-07).
 *
 * The layer only recolours pixels the hull already has: it never adds, removes or moves an opaque pixel, so the
 * silhouette, the outline, the gun seats (tools/art/lib/hardpoint-seat.ts) and the arcs (tools/art/lib/hull-arcs.ts)
 * are the same with or without it. `magitechPaint` reports any feature pixel that would fall outside the hull.
 *
 * Faceting follows art/style/depth-and-shapes.md §3: light facets face up-left, dark facets down-right, a one-pixel
 * light ridge and a glint on the top vertex; clasps are lit the same way. Colours come only from palette ramps: the
 * magic ramp (`violet` ours, `red` the Red Wake, `green` scavengers), the prism accent only where `glint` allows it
 * (never on enemy magic), and the clasp metal from the maker's own ramp.
 *
 * Coordinates are pixels of the sprite's own raster (like `pivot` and the rows), top-left origin. A feature with
 * `mirror` is drawn again reflected about the hull's mirror line (`axis`, in half pixels: column c reflects to
 * axis - 1 - c; default the sprite width), with its shading not reflected, so the light stays upper-left.
 */

const xy = z.tuple([z.number().int().min(0), z.number().int().min(0)]);
const common = { mirror: z.boolean().optional() };

const featureSchema = z.discriminatedUnion('kind', [
  /** Humstone glass: pixels of `from` (default coolant-teal) inside the rect take the magic ramp, tone for tone. */
  z.strictObject({ kind: z.literal('glass'), rect: z.tuple([z.number().int().min(0), z.number().int().min(0), z.number().int().min(1), z.number().int().min(1)]), from: z.string().optional(), ...common }),
  /**
   * A gem in a clasp; `at` is the top-left of the crystal. Cuts: `diamond` (width 2r+1), `hex` (pointy hexagon),
   * `square` (a flat-cut block), `shard` (a tall splinter, narrow). `size` is the crystal width in pixels.
   */
  z.strictObject({
    kind: z.literal('gem'),
    at: xy,
    size: z.number().int().min(2).max(9),
    cut: z.enum(['diamond', 'hex', 'square', 'shard']).optional(),
    clasp: z.enum(['prongs', 'ring', 'none']).optional(),
    /** Red Wake: a dark crack across the stone. */
    cracked: z.boolean().optional(),
    /** Scavengers: the top-right corner chipped off. */
    chipped: z.boolean().optional(),
    ...common,
  }),
  /** The ward stone: a pointy-top hexagon crystal of odd `size` width in a full clasp ring; `at` is the ring's top-left. */
  z.strictObject({ kind: z.literal('ward'), at: xy, size: z.number().int().min(2).max(11), cracked: z.boolean().optional(), chipped: z.boolean().optional(), ...common }),
  /**
   * A crystal band from `at` running `length` px right (`h`) or down (`v`). `strip`: a thin 1 px prism line (Vela);
   * `seam`: a 1 px crystal seam, darker (Helix, Meridian, Tessel); `chunky`: 2 px wide with metal clasps every 4 px
   * (Union). `broken` leaves gaps (enemy magic).
   */
  z.strictObject({ kind: z.literal('band'), at: xy, length: z.number().int().min(2).max(160), dir: z.enum(['h', 'v']), style: z.enum(['strip', 'seam', 'chunky']), broken: z.boolean().optional(), ...common }),
]);
export type MagitechFeature = z.infer<typeof featureSchema>;

export const magitechSchema = z.strictObject({
  /** Whose magic the hull carries: ours (violet), the Red Wake's (red) or the scavengers' (green). */
  magic: z.enum(['violet', 'red', 'green']),
  /** The prism accent (a single glint pixel on the ward stone, and on gems of size 4 or more). Never on red or green. */
  glint: z.boolean(),
  /** The maker's clasp metal (a palette ramp). */
  clasp: z.string(),
  /** Mirror line in half pixels (column c reflects to axis - 1 - c); default the sprite width. */
  axis: z.number().int().positive().optional(),
  /** What this hull's tradition does with magic, in a sentence (for the review notes). */
  note: z.string().min(1),
  features: z.array(featureSchema).min(1),
});
export type Magitech = z.infer<typeof magitechSchema>;

const RAMP = { violet: 'magic-violet', red: 'magic-red', green: 'magic-green' } as const;

/** Tone roles in a magic ramp: deep, dark, mid, light, high, white. */
interface Tones { readonly K: Rgba; readonly D: Rgba; readonly M: Rgba; readonly L: Rgba; readonly H: Rgba; readonly W: Rgba; readonly P: Rgba | null }

function tonesOf(m: Magitech, palette: Palette): Tones {
  const ramp = RAMP[m.magic];
  const t = (n: number): Rgba => palette.colour(ramp, n);
  // violet has six tones (0..5); red and green five (0..4).
  const n = palette.rampLength(ramp);
  return { K: t(0), D: t(1), M: t(2), L: t(3), H: t(n - 2), W: t(n - 1), P: m.glint && m.magic === 'violet' ? palette.colour('magic-prism', 1) : null };
}

interface Metal { readonly light: Rgba; readonly mid: Rgba; readonly dark: Rgba }

function metalOf(m: Magitech, palette: Palette): Metal {
  const n = palette.rampLength(m.clasp);
  return { light: palette.colour(m.clasp, n - 2), mid: palette.colour(m.clasp, Math.max(1, n - 3)), dark: palette.colour(m.clasp, 1) };
}

type Put = (x: number, y: number, c: Rgba) => void;

/** Facet tone of a crystal pixel at (dx, dy) from the stone's centre (pixel centres), light from the upper-left. */
function facet(t: Tones, dx: number, dy: number): Rgba {
  const s = dx + dy;
  if (Math.abs(dx) < 0.51 && dy < 0) return t.H; // the ridge between the light and mid facets
  if (s < -0.6) return t.L;
  if (s > 0.6) return Math.max(Math.abs(dx), Math.abs(dy)) > 1.4 ? t.D : t.M;
  return t.M;
}

/** The crystal mask of a gem: cells relative to its top-left. */
function gemCells(cut: string, size: number): [number, number][] {
  const cells: [number, number][] = [];
  if (cut === 'square' || size <= 2) {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) cells.push([x, y]);
    return cells;
  }
  if (cut === 'shard') {
    // A splinter `size` px wide (2..3) and twice as tall, pointed at the top.
    const h = size * 2;
    for (let y = 0; y < h; y++) for (let x = 0; x < size; x++) if (y > 0 || x === Math.floor((size - 1) / 2)) cells.push([x, y]);
    return cells;
  }
  if (cut === 'hex') return hexCells(size);
  // diamond: |dx| + |dy| <= r, width 2r+1 (an even size gets a flat two-pixel tip and waist).
  const r = (size - 1) / 2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (Math.abs(x - r) + Math.abs(y - r) <= r + 0.01) cells.push([x, y]);
  return cells;
}

/** A pointy-top hexagon `size` wide (odd) and size + 1 tall. */
function hexCells(size: number): [number, number][] {
  const w = size;
  const h = size + 1;
  const cx = w / 2;
  const cy = h / 2;
  const R = h / 2;
  const cells: [number, number][] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = Math.abs(x + 0.5 - cx);
      const py = Math.abs(y + 0.5 - cy);
      // Inside a pointy-top hexagon of half-height R and half-width w/2: |py| <= R - |px| * (R/2) / (w/2).
      if (px <= w / 2 && py <= R - (px * (R / 2)) / (w / 2) + 0.01) cells.push([x, y]);
    }
  }
  return cells;
}

function drawCrystal(put: Put, t: Tones, cells: readonly [number, number][], ox: number, oy: number, opts: { cracked?: boolean | undefined; chipped?: boolean | undefined; glint: boolean }): void {
  const xs = cells.map((c) => c[0]);
  const ys = cells.map((c) => c[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const w = maxX - minX + 1;
  const has = new Set(cells.map(([x, y]) => `${x},${y}`));
  // The top vertex (topmost, then leftmost) takes the glint.
  const top = [...cells].sort((a, b) => a[1] - b[1] || a[0] - b[0])[0]!;
  const chip = opts.chipped ? [...cells].sort((a, b) => a[1] - b[1] || b[0] - a[0])[0]! : null;
  for (const [x, y] of cells) {
    if (chip && x === chip[0] && y === chip[1]) continue;
    let c: Rgba;
    if (w <= 2 && maxY - minY <= 1) {
      // A 2x2 stone: glint, light, mid, dark.
      c = x === minX ? (y === minY ? t.W : t.M) : y === minY ? t.L : t.D;
    } else {
      c = facet(t, x - cx, y - cy);
      // Lower-right rim of a bigger stone reads as the far, dark side.
      if (w >= 4 && !has.has(`${x + 1},${y + 1}`) && x - cx + (y - cy) > 0.5) c = t.D;
    }
    put(ox + x, oy + y, c);
  }
  if (!(w <= 2 && maxY - minY <= 1)) put(ox + top[0], oy + top[1], opts.glint && t.P ? t.P : t.W);
  if (opts.cracked) {
    // A crack from the upper-right toward the lower-left, through the middle.
    const n = Math.max(2, Math.round((maxY - minY + 1) * 0.6));
    for (let k = 0; k < n; k++) {
      const y = Math.round(cy - n / 2 + k + 0.5);
      const x = Math.round(cx + (n / 2 - k) * 0.5 - (k % 2 === 0 ? 0 : 0.5));
      if (has.has(`${x},${y}`)) put(ox + x, oy + y, t.K);
    }
  }
}

/** Metal round a stone: the cells next to it (4-neighbourhood), lit from the upper-left. Prongs keep only the side cells. */
function drawClasp(put: Put, metal: Metal, cells: readonly [number, number][], ox: number, oy: number, kind: 'prongs' | 'ring'): void {
  const has = new Set(cells.map(([x, y]) => `${x},${y}`));
  const ys = cells.map((c) => c[1]);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const midY = (minY + maxY) / 2;
  const ring = new Map<string, [number, number]>();
  for (const [x, y] of cells) {
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1], ...(kind === 'ring' ? [[x - 1, y - 1], [x + 1, y - 1], [x - 1, y + 1], [x + 1, y + 1]] : [])] as [number, number][]) {
      if (has.has(`${nx},${ny}`)) continue;
      if (kind === 'prongs' && (ny === y - 1 || ny === y + 1)) continue;
      if (kind === 'prongs' && Math.abs(ny - midY) > Math.max(0.6, (maxY - minY) / 2 - 0.4)) continue;
      ring.set(`${nx},${ny}`, [nx, ny]);
    }
  }
  const xs = cells.map((c) => c[0]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  for (const [x, y] of ring.values()) {
    const s = x - cx + (y - midY);
    put(ox + x, oy + y, s < -0.5 ? metal.light : s > 0.5 ? metal.dark : metal.mid);
  }
}

function drawFeature(f: MagitechFeature, put: Put, soft: Put, t: Tones, metal: Metal, recolour: (x: number, y: number) => void): void {
  if (f.kind === 'glass') {
    const [x0, y0, w, h] = f.rect;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) recolour(x, y);
    return;
  }
  if (f.kind === 'gem') {
    const cut = f.cut ?? 'diamond';
    const cells = gemCells(cut, f.size);
    const clasp = f.clasp ?? 'prongs';
    if (clasp !== 'none') drawClasp(soft, metal, cells, f.at[0], f.at[1], clasp);
    drawCrystal(put, t, cells, f.at[0], f.at[1], { cracked: f.cracked, chipped: f.chipped, glint: f.size >= 4 });
    return;
  }
  if (f.kind === 'ward') {
    const cells = hexCells(f.size);
    drawClasp(soft, metal, cells, f.at[0] + 1, f.at[1] + 1, 'ring');
    drawCrystal(put, t, cells, f.at[0] + 1, f.at[1] + 1, { cracked: f.cracked, chipped: f.chipped, glint: true });
    return;
  }
  // band
  const step = (k: number): [number, number] => (f.dir === 'h' ? [f.at[0] + k, f.at[1]] : [f.at[0], f.at[1] + k]);
  for (let k = 0; k < f.length; k++) {
    if (f.broken && k % 5 === 3) continue;
    const [x, y] = step(k);
    if (f.style === 'strip') {
      put(x, y, k % 4 === 1 ? t.H : t.L);
    } else if (f.style === 'seam') {
      put(x, y, k % 3 === 1 ? t.L : t.M);
    } else {
      // chunky: two pixels across, light on the upper/left row, a metal clasp every fourth step.
      const [ax, ay] = f.dir === 'h' ? [x, y + 1] : [x + 1, y];
      if (k % 4 === 0) {
        put(x, y, metal.light);
        put(ax, ay, metal.dark);
      } else {
        put(x, y, k % 4 === 2 ? t.H : t.L);
        put(ax, ay, t.M);
      }
    }
  }
}

export interface MagitechPaint {
  /** Final colour per raster cell index (y * width + x). */
  readonly paint: Map<number, Rgba>;
  readonly errors: string[];
}

/**
 * The Magitech layer's pixels for a hull: `grid` is the expanded character grid ('.' empty) and `base` the shaded
 * hull raster (glass recolours read it). Every pixel must land on a hull cell; ones that do not are reported and
 * dropped, so the silhouette can never change.
 */
export function magitechPaint(id: string, m: Magitech, grid: readonly (readonly string[])[], base: Raster, palette: Palette): MagitechPaint {
  const errors: string[] = [];
  const paint = new Map<number, Rgba>();
  const w = base.width;
  const h = base.height;
  if (!palette.data.ramps[m.clasp]) errors.push(`${id}: magitech clasp ramp "${m.clasp}" is not in the palette`);
  if (m.glint && m.magic !== 'violet') errors.push(`${id}: magitech glint is ours only (${m.magic} magic never glints)`);
  if (errors.length > 0) return { paint, errors };
  const t = tonesOf(m, palette);
  const metal = metalOf(m, palette);
  const axis = m.axis ?? w;
  const ramp = RAMP[m.magic];
  const rampLen = palette.rampLength(ramp);
  const inHull = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && grid[y]![x] !== '.';
  m.features.forEach((f, i) => {
    for (const reflect of f.mirror ? [false, true] : [false]) {
      const off = new Set<string>();
      const map = (x: number): number => (reflect ? axis - 1 - x : x);
      const put: Put = (x0, y, c) => {
        const x = map(x0);
        if (!inHull(x, y)) {
          off.add(`${x},${y}`);
          return;
        }
        paint.set(y * w + x, c);
      };
      const recolour = (x0: number, y: number): void => {
        const x = map(x0);
        if (!inHull(x, y)) return;
        const from = f.kind === 'glass' ? (f.from ?? 'coolant-teal') : 'coolant-teal';
        const src = palette.data.ramps[from];
        if (!src) {
          off.add(`ramp ${from}`);
          return;
        }
        const c = base.get(x, y);
        const hex = '#' + [c[0], c[1], c[2]].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
        const tone = src.indexOf(hex);
        if (tone < 0) return;
        // Tone for tone, scaled onto the magic ramp's length, its white tone kept for glints.
        const to = Math.min(rampLen - 2, Math.round((tone * (rampLen - 2)) / Math.max(1, src.length - 1)));
        paint.set(y * w + x, palette.colour(ramp, to));
      };
      // A clasp is metal the hull already has round the stone: where the stone sits against an edge or an opening,
      // the clasp simply stops (the hull's own outline holds it there).
      const soft: Put = (x0, y, c) => {
        const x = map(x0);
        if (inHull(x, y)) paint.set(y * w + x, c);
      };
      drawFeature(f, put, soft, t, metal, recolour);
      if (off.size > 0) errors.push(`${id}: magitech feature ${i} (${f.kind}${reflect ? ', mirrored' : ''}) paints outside the hull at ${[...off].slice(0, 4).join(' ')}`);
    }
  });
  const wards = m.features.filter((f) => f.kind === 'ward');
  if (wards.length !== 1 || wards[0]!.mirror) errors.push(`${id}: magitech needs exactly one ward stone, not mirrored (has ${wards.length})`);
  return { paint, errors };
}

/** Apply a paint to a raster in place, shifted by (dx, dy) (pose frames pad their raster). */
export function applyPaint(target: Raster, paint: ReadonlyMap<number, Rgba>, width: number, dx = 0, dy = 0, keep?: (x: number, y: number) => [number, number] | null): void {
  for (const [i, c] of paint) {
    const x = i % width;
    const y = Math.floor(i / width);
    const at: [number, number] | null = keep ? keep(x, y) : [x + dx, y + dy];
    if (at === null) continue;
    const [tx, ty] = at;
    if (target.alpha(tx, ty) === 0) continue;
    target.set(tx, ty, c);
  }
}
