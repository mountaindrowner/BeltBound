import { z } from 'zod';
import type { Palette } from './palette.ts';
import type { Raster, Rgba } from './raster.ts';
import { magicSheet, type RegistryMagic, type RegistryMagicPiece } from '../../../src/render/ship-magic.ts';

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
  /**
   * R5 World (measured magic, art/style/depth-and-shapes.md §7): a humstone cell, a cut crystal block held in metal
   * clamps at both ends of its `axis` (`v`: clamp rows top and bottom; `h`: clamp columns left and right), `size` the
   * whole block with its clamps. `clamps: false` sets the crystal straight into the housing the art already has.
   * `ticks` adds a one-pixel level scale along one side (outside the block), lit to `level` in the instrument teal.
   */
  z.strictObject({
    kind: z.literal('cell'),
    at: xy,
    size: z.tuple([z.number().int().min(1).max(12), z.number().int().min(1).max(12)]),
    axis: z.enum(['v', 'h']).optional(),
    clamps: z.boolean().optional(),
    ticks: z.enum(['left', 'right', 'top', 'bottom']).optional(),
    level: z.number().min(0).max(1).optional(),
    ...common,
  }),
  /**
   * R5 World: a round gauge housing (`size` 5 or 7) in the clasp metal with a pale face and a dark needle, the
   * instrument that reads the humstone beside it. Instrument colours, not magic: a gauge never glints.
   */
  z.strictObject({ kind: z.literal('gauge'), at: xy, size: z.union([z.literal(5), z.literal(7)]), needle: z.enum(['ne', 'nw', 'e', 'w']).optional(), ...common }),
  /**
   * R5 World: a sigil cut into a panel, 5 px, the shape of its job (owner, 2026-12-06): `square` flight, `triangle`
   * weapons, `hex` wards (5x6), `split` mining (a circle split by a line). Strokes only, lit from the upper-left.
   */
  z.strictObject({ kind: z.literal('sigil'), at: xy, shape: z.enum(['square', 'turned', 'triangle', 'hex', 'split']), ...common }),
  /**
   * R5 World, stronger pass: a glowing humstone seam ring seen face-on (a gate's ring, a collar round a hub), centred on
   * `at` (pixel-edge coordinates, so 56 is the line between columns 55 and 56), `r` its outer radius, `width` 1 or 2 px.
   * Lit from the upper-left round the ring (light there, dark at the lower-right), one glint at its brightest pixel;
   * `clamps` metal clamps evenly round it, the first at the top. It must sit on the object's own cells all the way round.
   */
  z.strictObject({
    kind: z.literal('ring'),
    at: z.tuple([z.number().min(0), z.number().min(0)]),
    r: z.number().min(2).max(60),
    width: z.union([z.literal(1), z.literal(2)]).optional(),
    clamps: z.number().int().min(0).max(8).optional(),
    ...common,
  }),
]);
export type MagitechFeature = z.infer<typeof featureSchema>;

/**
 * The hull's signature piece (retrofit R2b, docs/design/magitech/r2b/README.md): ONE piece by its shipyard's tradition,
 * drawn at render time over (and, for a ring's far half, under) the hull by src/render/ship-magic.ts, never baked into
 * the sprite. Coordinates are pixels of the hull's raster, like the features; the compiler turns them pivot-relative
 * for the registry (`signatureMagic`).
 */
const stoneSchema = z.strictObject({
  /** The crystal's top-left cell at rest. */
  at: z.tuple([z.number().int(), z.number().int()]),
  /** Crystal width and height in pixels. */
  size: z.tuple([z.number().int().min(2).max(9), z.number().int().min(3).max(14)]),
  /** Bob cycles per loop (1..4). */
  beats: z.number().int().min(1).max(4),
  /** Bob and turn phase in turns (0..1). */
  phase: z.number().min(0).max(1).optional(),
  /** Bob height: 1 or 2 pixels. */
  lift: z.union([z.literal(1), z.literal(2)]).optional(),
  /** Scavengers: the hull cell the stone's wire hangs from. */
  wire: xy.optional(),
});
const signatureSchema = z.discriminatedUnion('kind', [
  /** Floating humstones: `cradle` (a clasp-metal pad on the hull under each), `wire` (hung from a hull cell) or `none`. */
  z.strictObject({
    kind: z.literal('stone'),
    cut: z.enum(['shard', 'round']),
    mount: z.enum(['cradle', 'wire', 'none']),
    stones: z.array(stoneSchema).min(1).max(3),
    cracked: z.boolean().optional(),
    chipped: z.boolean().optional(),
    sputter: z.boolean().optional(),
  }),
  /** A pulsing crystal seam inside the outline: Helix `hex` segments or a Vela `prism` line, from `at` along `dir`. */
  z.strictObject({
    kind: z.literal('seam'),
    style: z.enum(['hex', 'prism']),
    at: xy,
    length: z.number().int().min(4).max(160),
    dir: z.enum(['h', 'v']),
    /** Drawn again reflected about the hull's mirror line, lit in step (a two-pixel spine, or a line running out to both wings). */
    mirror: z.boolean().optional(),
  }),
  /** Spots that pulse in a wave from the nose to the tail (Pelagi). */
  z.strictObject({ kind: z.literal('spots'), cells: z.array(xy).min(3).max(48) }),
  /** A small tilted ring turning round a part, its far half behind the hull. `at` is the centre cell. */
  z.strictObject({
    kind: z.literal('ring'),
    style: z.enum(['tessel', 'meridian']),
    at: z.tuple([z.number().min(0), z.number().min(0)]),
    rx: z.number().min(3).max(40),
    ry: z.number().min(1).max(20),
    tilt: z.number().min(-45).max(45).optional(),
    beads: z.number().int().min(1).max(8),
  }),
]);
export type MagitechSignature = z.infer<typeof signatureSchema>;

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
  /** The signature piece (R2b): render-time, outside the sprite. */
  signature: signatureSchema.optional(),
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

/** Instrument colours (art/style/depth-and-shapes.md §7: the scan is tech looking at magic, so not violet). */
interface Instrument { readonly face: Rgba; readonly needle: Rgba; readonly on: Rgba; readonly off: Rgba }

const SIGILS: Readonly<Record<string, readonly string[]>> = {
  square: ['xxxxx', 'x...x', 'x.x.x', 'x...x', 'xxxxx'],
  /** Flight's square stood on its point, an open outline: a glyph, never a window (the Choir cut it this way). */
  turned: ['..x..', '.x.x.', 'x...x', '.x.x.', '..x..'],
  triangle: ['..x..', '.x.x.', '.x.x.', 'x...x', 'xxxxx'],
  hex: ['..x..', '.x.x.', 'x...x', 'x...x', '.x.x.', '..x..'],
  split: ['.xxx.', 'x.x.x', 'x.x.x', 'x.x.x', '.xxx.'],
};

/** A humstone cell: crystal faceted like a stone (light up-left, dark down-right, glint on its top-left), clamps lit. */
function drawCell(f: Extract<MagitechFeature, { kind: 'cell' }>, put: Put, soft: Put, t: Tones, metal: Metal, ui: Instrument): void {
  const [x0, y0] = f.at;
  const [w, h] = f.size;
  const axis = f.axis ?? (h >= w ? 'v' : 'h');
  const clamps = f.clamps ?? true;
  // The crystal's own rectangle, inside the clamps.
  const cx0 = x0 + (clamps && axis === 'h' ? 1 : 0);
  const cy0 = y0 + (clamps && axis === 'v' ? 1 : 0);
  const cw = w - (clamps && axis === 'h' ? 2 : 0);
  const ch = h - (clamps && axis === 'v' ? 2 : 0);
  if (clamps) {
    const bar = axis === 'v' ? w : h;
    for (let k = 0; k < bar; k++) {
      // Each clamp bar lit from the upper-left: the near (top or left) bar light to mid, the far bar mid to dark.
      const near = k === 0 ? metal.light : metal.mid;
      const far = k === 0 ? metal.mid : metal.dark;
      if (axis === 'v') {
        soft(x0 + k, y0, near);
        soft(x0 + k, y0 + h - 1, far);
      } else {
        soft(x0, y0 + k, near);
        soft(x0 + w - 1, y0 + k, far);
      }
    }
  }
  if (cw > 0 && ch > 0) {
    const cells: [number, number][] = [];
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) cells.push([x, y]);
    if (cw <= 2 && ch <= 2) {
      // A tiny cell: glint top-left, light, mid, dark lower-right.
      for (const [x, y] of cells) put(cx0 + x, cy0 + y, x === 0 && y === 0 ? (t.P ?? t.W) : x === 0 ? t.L : y === 0 ? t.M : t.D);
    } else {
      const mx = (cw - 1) / 2;
      const my = (ch - 1) / 2;
      const thin = (axis === 'v' ? cw : ch) <= 2;
      for (const [x, y] of cells) {
        // The long axis carries the ridge; the light face is up-left, the far face down-right.
        const across = axis === 'v' ? x - mx : y - my;
        const along = axis === 'v' ? y - my : x - mx;
        let c = across < -0.3 ? t.L : across > 0.3 ? t.D : t.M;
        if (Math.abs(across) <= 0.3 && along < 0) c = t.H;
        if (thin) c = across < 0 ? t.L : t.M;
        put(cx0 + x, cy0 + y, c);
      }
      put(cx0, cy0, t.P ?? t.W);
    }
  }
  if (f.ticks) {
    // One pixel outside the block: every other pixel a tick, lit from the low end up to the level.
    const n = f.ticks === 'left' || f.ticks === 'right' ? h : w;
    const lit = Math.round(n * (f.level ?? 0.75));
    for (let k = 0; k < n; k++) {
      const fromLow = f.ticks === 'left' || f.ticks === 'right' ? n - 1 - k : k;
      const c = k % 2 === 1 ? metal.dark : fromLow < lit ? ui.on : ui.off;
      if (f.ticks === 'left') soft(x0 - 1, y0 + k, c);
      else if (f.ticks === 'right') soft(x0 + w, y0 + k, c);
      else if (f.ticks === 'top') soft(x0 + k, y0 - 1, c);
      else soft(x0 + k, y0 + h, c);
    }
  }
}

/** A gauge: a round metal housing (lit from the upper-left), a pale face, a dark needle from the hub. */
function drawGauge(f: Extract<MagitechFeature, { kind: 'gauge' }>, put: Put, metal: Metal, ui: Instrument): void {
  const n = f.size;
  const r = (n - 1) / 2;
  const [x0, y0] = f.at;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = x - r;
      const dy = y - r;
      const d = Math.hypot(dx, dy);
      if (d > r + 0.3) continue;
      if (d > r - 0.75) put(x0 + x, y0 + y, dx + dy < -0.5 ? metal.light : dx + dy > 0.5 ? metal.dark : metal.mid);
      else put(x0 + x, y0 + y, ui.face);
    }
  }
  const dir = ({ ne: [1, -1], nw: [-1, -1], e: [1, 0], w: [-1, 0] } as const)[f.needle ?? 'ne'];
  put(x0 + r, y0 + r, ui.needle);
  for (let k = 1; k < r; k++) put(x0 + r + dir[0] * k, y0 + r + dir[1] * k, ui.needle);
  // The scale's top end: an instrument tick on the face.
  if (n >= 7) put(x0 + r, y0 + 1, ui.on);
}

/** A sigil: its strokes in the magic ramp, light toward the upper-left half of the glyph, mid on the rest. */
function drawSigil(f: Extract<MagitechFeature, { kind: 'sigil' }>, put: Put, t: Tones): void {
  const rows = SIGILS[f.shape]!;
  const cy = (rows.length - 1) / 2;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (row[x] === 'x') put(f.at[0] + x, f.at[1] + y, x - 2 + (y - cy) < 0 ? t.L : t.M);
  });
}

/** A seam ring seen face-on: crystal lit from the upper-left round the ring, clamps in the clasp metal, one glint. */
function drawRing(f: Extract<MagitechFeature, { kind: 'ring' }>, put: Put, t: Tones, metal: Metal): void {
  const [cx, cy] = f.at;
  const width = f.width ?? 2;
  const n = f.clamps ?? 0;
  const step = n > 0 ? (2 * Math.PI) / n : 0;
  let glint: [number, number] | null = null;
  let best = -Infinity;
  for (let y = Math.floor(cy - f.r - 1); y <= Math.ceil(cy + f.r + 1); y++) {
    for (let x = Math.floor(cx - f.r - 1); x <= Math.ceil(cx + f.r + 1); x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      if (d > f.r || d <= f.r - width) continue;
      // 1 where the ring faces the light (upper-left), -1 at the lower-right.
      const lit = -(dx + dy) / (d * Math.SQRT2);
      if (n > 0) {
        // Angle from the top, clockwise; a clamp is about two pixels wide across the ring at each step.
        const a = (Math.atan2(dy, dx) + Math.PI / 2 + 4 * Math.PI) % step;
        if (Math.min(a, step - a) * d < 1.0) {
          put(x, y, lit > 0.3 ? metal.light : lit < -0.3 ? metal.dark : metal.mid);
          continue;
        }
      }
      // The inner row of a two-pixel ring is its far face: one tone darker, never darker than the dark tone.
      const inner = width === 2 && d <= f.r - 1;
      // A one-pixel seam stays saturated (light, never near-white, so it holds against pale metal); a two-pixel ring
      // takes the high tone on its lit outer row, with the darker inner row beside it for contrast.
      const tones = width === 2 ? [t.D, t.M, t.L, t.H] : [t.D, t.M, t.M, t.L];
      let k = lit > 0.55 ? 3 : lit > 0.1 ? 2 : lit > -0.45 ? 1 : 0;
      if (inner) k = Math.max(0, k - 1);
      put(x, y, tones[k]!);
      if (!inner && lit > best) {
        best = lit;
        glint = [x, y];
      }
    }
  }
  if (glint) put(glint[0], glint[1], t.P ?? t.W);
}

function drawFeature(f: MagitechFeature, put: Put, soft: Put, t: Tones, metal: Metal, recolour: (x: number, y: number) => void, ui: Instrument): void {
  if (f.kind === 'ring') return drawRing(f, put, t, metal);
  if (f.kind === 'cell') return drawCell(f, put, soft, t, metal, ui);
  if (f.kind === 'gauge') return drawGauge(f, put, metal, ui);
  if (f.kind === 'sigil') return drawSigil(f, put, t);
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
export function magitechPaint(id: string, m: Magitech, grid: readonly (readonly string[])[], base: Raster, palette: Palette, hull = true): MagitechPaint {
  const errors: string[] = [];
  const paint = new Map<number, Rgba>();
  const w = base.width;
  const h = base.height;
  if (!palette.data.ramps[m.clasp]) errors.push(`${id}: magitech clasp ramp "${m.clasp}" is not in the palette`);
  if (m.glint && m.magic !== 'violet') errors.push(`${id}: magitech glint is ours only (${m.magic} magic never glints)`);
  if (errors.length > 0) return { paint, errors };
  const t = tonesOf(m, palette);
  const metal = metalOf(m, palette);
  const ui: Instrument = { face: palette.colour('steel', 4), needle: palette.colour('space-navy', 1), on: palette.colour('coolant-teal', 3), off: palette.colour('coolant-teal', 1) };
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
      drawFeature(f, put, soft, t, metal, recolour, ui);
      if (off.size > 0) errors.push(`${id}: magitech feature ${i} (${f.kind}${reflect ? ', mirrored' : ''}) paints outside the hull at ${[...off].slice(0, 4).join(' ')}`);
    }
  });
  const wards = m.features.filter((f) => f.kind === 'ward');
  // A hull carries exactly one ward stone (R2); a station, building or drone (R5 World) at most one.
  if (hull ? wards.length !== 1 || wards[0]!.mirror : wards.length > 1 || wards.some((f) => f.mirror)) errors.push(`${id}: magitech needs ${hull ? 'exactly' : 'at most'} one ward stone, not mirrored (has ${wards.length})`);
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

/**
 * What a signature piece must leave clear, in raster cells: the ward stone's clasp ring, and the glass (the cockpit):
 * every cell a glass feature recolours (its `from` ramp inside its rect, on the shaded hull). Spots are the glass (the
 * Pelagi chromatophores), so they are exempt from it; a ring may pass over the glass part it goes round (the rect that
 * holds its centre: a Meridian floating core).
 */
export function keepClear(m: Magitech, shaded: Raster, palette: Palette): Set<string> {
  const axis = m.axis ?? shaded.width;
  const out = new Set<string>();
  const sig = m.signature;
  const hex = (c: Rgba): string => '#' + [c[0], c[1], c[2]].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
  for (const f of m.features) {
    if (f.kind === 'ward') {
      for (let y = f.at[1]; y < f.at[1] + f.size + 3; y++) {
        for (let x = f.at[0]; x < f.at[0] + f.size + 2; x++) {
          out.add(`${x},${y}`);
          if (f.mirror) out.add(`${axis - 1 - x},${y}`);
        }
      }
    }
    if (f.kind !== 'glass' || sig?.kind === 'spots') continue;
    const [x0, y0, w, h] = f.rect;
    if (sig?.kind === 'ring' && sig.at[0] >= x0 && sig.at[0] < x0 + w && sig.at[1] >= y0 && sig.at[1] < y0 + h) continue;
    const from = new Set(palette.data.ramps[f.from ?? 'coolant-teal'] ?? []);
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        for (const cx of f.mirror ? [x, axis - 1 - x] : [x]) {
          if (cx < 0 || y < 0 || cx >= shaded.width || y >= shaded.height || shaded.alpha(cx, y) === 0) continue;
          if (from.has(hex(shaded.get(cx, y)))) out.add(`${cx},${y}`);
        }
      }
    }
  }
  return out;
}

/** A seam's cells in raster pixels, in order from `at`; a mirrored seam pairs each cell with its reflection. */
function seamCells(s: Extract<MagitechSignature, { kind: 'seam' }>, axis: number): [number, number][] {
  const out: [number, number][] = [];
  for (let k = 0; k < s.length; k++) {
    const [x, y] = s.dir === 'h' ? [s.at[0] + k, s.at[1]] : [s.at[0], s.at[1] + k];
    out.push([x, y]);
    if (s.mirror) out.push([axis - 1 - x, y]);
  }
  return out;
}

/** The signature in registry form: pivot-relative cells, the clasp metal resolved to palette colours. */
export function signatureMagic(m: Magitech, pivot: readonly [number, number], palette: Palette, width: number): RegistryMagic | null {
  const s = m.signature;
  if (!s) return null;
  const [px, py] = pivot;
  let piece: RegistryMagicPiece;
  if (s.kind === 'stone') {
    piece = {
      kind: 'stone',
      cut: s.cut,
      mount: s.mount,
      stones: s.stones.map((st) => ({
        x: st.at[0] - px,
        y: st.at[1] - py,
        w: st.size[0],
        h: st.size[1],
        beats: st.beats,
        phase: (st.phase ?? 0) * Math.PI * 2,
        lift: st.lift ?? 1,
        ...(st.wire ? { wire: [st.wire[0] - px, st.wire[1] - py] as const } : {}),
      })),
      cracked: s.cracked ?? false,
      chipped: s.chipped ?? false,
      sputter: s.sputter ?? false,
    };
  } else if (s.kind === 'seam') {
    piece = { kind: 'seam', style: s.style, lanes: s.mirror ? 2 : 1, cells: seamCells(s, m.axis ?? width).map(([x, y]): readonly [number, number] => [x - px, y - py]) };
  } else if (s.kind === 'spots') {
    piece = { kind: 'spots', cells: s.cells.map(([x, y]): readonly [number, number] => [x - px, y - py]) };
  } else {
    piece = { kind: 'ring', style: s.style, x: s.at[0] + 0.5 - px, y: s.at[1] + 0.5 - py, rx: s.rx, ry: s.ry, tilt: s.tilt ?? 0, beads: s.beads };
  }
  const n = palette.rampLength(m.clasp);
  const hex = (c: Rgba): string => '#' + [c[0], c[1], c[2]].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
  const clasp = [hex(palette.colour(m.clasp, n - 2)), hex(palette.colour(m.clasp, Math.max(1, n - 3))), hex(palette.colour(m.clasp, 1))] as const;
  return { own: m.magic, glint: m.glint, clasp, piece };
}

/** The three looks a piece can be drawn in (ours with the glint, the Red Wake's, the scavengers'): all are checked. */
export const SIGNATURE_LOOKS = [
  { ramp: 'violet', glint: true, cracked: false, chipped: false, sputter: false },
  { ramp: 'red', glint: false, cracked: true, chipped: false, sputter: true },
  { ramp: 'green', glint: false, cracked: false, chipped: true, sputter: false },
] as const;

/**
 * Check a signature against its hull (`raster` is the shaded hull without the R2 layer): a seam or spot sits on hull
 * cells inside the outline; a cradle stands on the hull and a wire hangs from it; and in no frame, in any look, does a
 * piece cover the ward stone or the cockpit glass (`keepClear`). The gun seats are content data:
 * tests/unit/magitech-r2b.test.ts keeps every piece off them.
 */
export function signatureErrors(id: string, m: Magitech, grid: readonly (readonly string[])[], raster: Raster, pivot: readonly [number, number], palette: Palette): string[] {
  const s = m.signature;
  if (!s) return [];
  const errors: string[] = [];
  const w = raster.width;
  const h = raster.height;
  const interior = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && grid[y]![x] !== '.';
  const opaque = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && raster.alpha(x, y) > 0;
  if (s.kind === 'seam' || s.kind === 'spots') {
    const cells = s.kind === 'spots' ? s.cells : seamCells(s, m.axis ?? w);
    for (const [x, y] of cells) if (!interior(x, y)) errors.push(`${id}: magitech signature ${s.kind} cell ${x},${y} is not inside the hull`);
  }
  if (s.kind === 'stone') {
    for (const st of s.stones) {
      if (s.mount === 'cradle') {
        const cy = st.at[1] + st.size[1] + 2;
        for (let x = st.at[0] - 1; x <= st.at[0] + st.size[0]; x++) if (!opaque(x, cy)) errors.push(`${id}: magitech signature cradle cell ${x},${cy} is not on the hull`);
      }
      if (s.mount === 'wire' && (!st.wire || !opaque(st.wire[0], st.wire[1]))) errors.push(`${id}: magitech signature wire must hang from a hull cell`);
      if (s.mount !== 'wire' && st.wire) errors.push(`${id}: magitech signature wire on a stone that is not hung on one`);
    }
  }
  const magic = signatureMagic(m, pivot, palette, w);
  if (!magic) return errors;
  const clear = keepClear(m, raster, palette);
  const hits = new Set<string>();
  for (const look of SIGNATURE_LOOKS) {
    const sheet = magicSheet(magic, look);
    for (const frame of sheet.near) {
      for (let i = 0; i < frame.length; i++) {
        if (frame[i] === 0) continue;
        const x = sheet.x + (i % sheet.w) + pivot[0];
        const y = sheet.y + Math.floor(i / sheet.w) + pivot[1];
        if (clear.has(`${x},${y}`)) hits.add(`${x},${y}`);
      }
    }
  }
  if (hits.size > 0) errors.push(`${id}: magitech signature covers the ward stone or the cockpit at ${[...hits].slice(0, 4).join(' ')}`);
  return errors;
}
