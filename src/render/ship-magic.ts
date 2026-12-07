import { MAGIC_GREEN, MAGIC_RED, MAGIC_VIOLET, PRISM, type MagicKind } from './magic-palette.ts';
import { hash3 } from './ship-fx.ts';

/**
 * Signature magic on a hull (Magitech retrofit R2b; owner, 2026-12-07: the hull magic "a little stronger"). Every hull
 * carries ONE piece by its shipyard's tradition that reads at game size while the ship still reads as tech: a humstone
 * floating just off the hull (Union, Klykk, Glubbi, the Red Wake, scavengers), a crystal seam that pulses down the
 * spine (Helix hex segments, Vela a thin prism line), chromatophore spots that speak in a wave (Pelagi), or a small
 * tilted ring turning round a part with its far half behind the hull (Tessel, Meridian Legacy).
 *
 * The pieces are render-time overlays, not baked into the hull sprite, so the silhouette, the arcs and the gun seats
 * never move (docs/design/magitech/r2b/README.md). Their data is the `signature` in the hull recipe's `magitech` block,
 * compiled into the registry as pivot-relative cells (`RegistryMagic`, tools/art/lib/magitech.ts).
 *
 * Drawn by art/style/depth-and-shapes.md: a floating stone is a hexagonal bipyramid turning about its long axis
 * (facets lit from the upper-left, the silhouette fixed so nothing wobbles), one or two pixels of bob on its own beat
 * over a gap above its cradle; a ring's far half is darker, broken and behind the hull, its near half light and over
 * it. Whole pixels, palette tones only (the magic ramps, the prism glint for ours only, the maker's clasp metal).
 *
 * Everything loops on one clock (`SIGNATURE.loopMs`), cut into `SIGNATURE.frames` frames that are built once per hull
 * and look; frame `SIGNATURE.still` is the three-quarter pose shown under Reduce motion. Pure: nothing here reads or
 * changes game state; `magicSheet` allocates when a sheet is built, never per frame.
 */

export const SIGNATURE = {
  /** One loop of every motion (bob beats, turns and pulses divide it, so it never jumps). */
  loopMs: 4800,
  /** Frames in the loop (100 ms each). */
  frames: 48,
  /** The extra frame held under Reduce motion: no bob, no sputter, a fixed three-quarter turn. */
  still: 48,
} as const;

/** Frames in a sheet: the loop plus the still. */
export const SIGNATURE_FRAMES = SIGNATURE.frames + 1;

/** A floating stone: the crystal's top-left cell at rest (pivot-relative), its size, bob beats per loop, phase and lift. */
export interface MagicStone {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** Bob cycles per loop (1..4): stones on one hull take different beats or phases, never in step. */
  readonly beats: number;
  /** Bob and turn phase (radians). */
  readonly phase: number;
  /** Bob height in whole pixels (1 or 2), toward the nose, away from its cradle. */
  readonly lift: number;
  /** Scavenger stones hang on a wire from this hull point (pivot-relative cell). */
  readonly wire?: readonly [number, number];
}

export type RegistryMagicPiece =
  | {
      readonly kind: 'stone';
      readonly cut: 'shard' | 'round';
      /** `cradle`: a clasp-metal pad on the hull under each stone; `wire`: hung on a wire; `none`. */
      readonly mount: 'cradle' | 'wire' | 'none';
      readonly stones: readonly MagicStone[];
      readonly cracked: boolean;
      readonly chipped: boolean;
      readonly sputter: boolean;
    }
  | {
      readonly kind: 'seam';
      readonly style: 'hex' | 'prism';
      /** 2: each step is a mirrored pair of cells, lit together. */
      readonly lanes: 1 | 2;
      readonly cells: readonly (readonly [number, number])[];
    }
  | { readonly kind: 'spots'; readonly cells: readonly (readonly [number, number])[] }
  | {
      readonly kind: 'ring';
      readonly style: 'tessel' | 'meridian';
      /** Centre (pivot-relative, pixel edges: a cell centre is x + 0.5). */
      readonly x: number;
      readonly y: number;
      readonly rx: number;
      readonly ry: number;
      /** Tilt of the ring's long axis in the picture, degrees. */
      readonly tilt: number;
      readonly beads: number;
    };

/** A hull's signature magic in the registry (hulls and ship composites). */
export interface RegistryMagic {
  /** The hull's own magic ramp and glint (its recipe; what a hostile of no magic faction shows, and the menus by default). */
  readonly own: 'violet' | 'red' | 'green';
  readonly glint: boolean;
  /** The maker's clasp metal: light, mid, dark. */
  readonly clasp: readonly [string, string, string];
  readonly piece: RegistryMagicPiece;
}

/** How one ship wears its piece: the ramp, the prism glint (ours only), and broken stones (theirs). */
export interface MagicLook {
  readonly ramp: 'violet' | 'red' | 'green';
  readonly glint: boolean;
  readonly cracked: boolean;
  readonly chipped: boolean;
  readonly sputter: boolean;
}

/**
 * The look by whose magic it is (src/render/magic-palette.ts `flierMagic`): `fire` 'ours' (you, allies, civilians: whole
 * stones, the glint only where `glint`), 'red' (the Red Wake: red, cracked, sputtering, no glint), 'green' (scavengers:
 * green, chipped, no glint), null (a hostile of no magic faction: the hull's own ramp, no glint) or undefined (no flier:
 * the hull's own look, as its recipe has it).
 */
export function magicLook(meta: RegistryMagic, fire: MagicKind | null | undefined, glint: boolean): MagicLook {
  const p = meta.piece;
  const own = { cracked: p.kind === 'stone' && p.cracked, chipped: p.kind === 'stone' && p.chipped, sputter: p.kind === 'stone' && p.sputter };
  if (fire === undefined) return { ramp: meta.own, glint: meta.glint && meta.own === 'violet', ...own };
  if (fire === 'ours') return { ramp: 'violet', glint, cracked: false, chipped: false, sputter: false };
  if (fire === 'red') return { ramp: 'red', glint: false, cracked: true, chipped: false, sputter: true };
  if (fire === 'green') return { ramp: 'green', glint: false, cracked: false, chipped: true, sputter: false };
  return { ramp: meta.own, glint: false, ...own };
}

/** A stable key for a look (texture names). */
export function lookKey(l: MagicLook): string {
  return `${l.ramp}${l.glint ? 'g' : ''}${l.cracked ? 'c' : ''}${l.chipped ? 'k' : ''}${l.sputter ? 's' : ''}`;
}

/** Tone roles: deep (outline), dark, mid, light, high, white. */
interface Tones {
  readonly K: number;
  readonly D: number;
  readonly M: number;
  readonly L: number;
  readonly H: number;
  readonly W: number;
}

export function magicTones(ramp: MagicLook['ramp']): Tones {
  if (ramp === 'violet') return { K: MAGIC_VIOLET[0], D: MAGIC_VIOLET[1], M: MAGIC_VIOLET[2], L: MAGIC_VIOLET[3], H: MAGIC_VIOLET[4], W: MAGIC_VIOLET[5] };
  const r = ramp === 'red' ? MAGIC_RED : MAGIC_GREEN;
  return { K: r[0], D: r[1], M: r[2], L: r[3], H: r[3], W: r[4] };
}

/** A built sheet: the box of every frame (pivot-relative top-left and size) and each frame's far and near cells. */
export interface MagicSheet {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** Per frame, w*h colours 0xRRGGBB with the top byte 0xFF where set (0 is empty). Far: behind the hull. */
  readonly far: readonly Uint32Array[];
  readonly near: readonly Uint32Array[];
}

type Plot = (far: boolean, x: number, y: number, colour: number) => void;

const TAU = Math.PI * 2;
/** Light from the upper-left and toward the viewer. */
const LIGHT = ((): readonly [number, number, number] => {
  const v = [-0.55, -0.45, 0.7];
  const n = Math.hypot(v[0]!, v[1]!, v[2]!);
  return [v[0]! / n, v[1]! / n, v[2]! / n];
})();
/** The still pose's turn: a facet edge just left of front, so light, mid and dark facets all show. */
const STILL_TURN = 0.38;

const hexInt = (h: string): number => parseInt(h.slice(1), 16);

/** Rows of a stone's silhouette: [left, right) per row (fixed, so a turning stone never wobbles). */
function stoneRows(cut: 'shard' | 'round', w: number, h: number): [number, number][] {
  const rows: [number, number][] = [];
  for (let y = 0; y < h; y++) {
    if (cut === 'round') {
      const r = w / 2;
      const dy = y + 0.5 - h / 2;
      const half = Math.sqrt(Math.max(0, r * r - dy * dy));
      const l = Math.round(w / 2 - half);
      rows.push([l, w - l]);
      continue;
    }
    // A bipyramid: a point at the top, widest a third of the way down, a longer point below.
    const t = (y + 0.5) / h;
    const peak = 0.36;
    const k = t < peak ? t / peak : (1 - t) / (1 - peak);
    const half = Math.max(0.5, (w / 2) * Math.min(1, k * 1.35));
    const l = Math.max(0, Math.round(w / 2 - half));
    rows.push([l, Math.max(l + 1, w - l)]);
  }
  return rows;
}

/** Tone of a lit value (-1..1). */
function toneOf(t: Tones, lit: number): number {
  return lit > 0.8 ? t.H : lit > 0.52 ? t.L : lit > 0.22 ? t.M : lit > -0.15 ? t.D : t.K;
}

const darker = (t: Tones, c: number, steps: number): number => {
  const order = [t.K, t.D, t.M, t.L, t.H, t.W];
  const i = order.lastIndexOf(c);
  return i < 0 ? c : order[Math.max(0, i - steps)]!;
};

function drawStones(plot: Plot, p: Extract<RegistryMagicPiece, { kind: 'stone' }>, look: MagicLook, t: Tones, clasp: readonly [number, number, number], f: number): void {
  const still = f === SIGNATURE.still;
  const u = still ? 0 : f / SIGNATURE.frames;
  p.stones.forEach((s, i) => {
    const bob = still ? 0 : -Math.round(((1 + Math.sin(TAU * s.beats * u + s.phase)) / 2) * s.lift);
    const turn = still ? STILL_TURN : TAU * u * (i % 2 === 0 ? 1 : -1) + s.phase;
    const ox = s.x;
    const oy = s.y + bob;
    const rows = stoneRows(p.cut, s.w, s.h);
    const inside = (x: number, y: number): boolean => y >= 0 && y < s.h && x >= rows[y]![0] && x < rows[y]![1] && !(chipCell(x, y));
    const chips: [number, number][] = [];
    if (look.chipped) {
      // The top-right shoulder knocked off: the topmost cell of the right edge and the one below it.
      for (let y = 0; y < s.h && chips.length < 2; y++) if (rows[y]![1] - rows[y]![0] >= 2) chips.push([rows[y]![1] - 1, y]);
    }
    function chipCell(x: number, y: number): boolean {
      return chips.some((c) => c[0] === x && c[1] === y);
    }
    // The mount first, under the stone.
    if (p.mount === 'cradle') {
      const cy = s.y + s.h + 2;
      for (let x = -1; x <= s.w; x++) plot(false, ox + x, cy, x < s.w / 2 - 1 ? clasp[0] : x > s.w / 2 ? clasp[2] : clasp[1]);
      // The lift emitter: the cradle's middle glows.
      const mid = Math.floor((s.w - 1) / 2);
      plot(false, ox + mid, cy, t.L);
      if (s.w % 2 === 0) plot(false, ox + mid + 1, cy, t.M);
    } else if (p.mount === 'wire' && s.wire) {
      // From its hull cell to the nearest point of the stone's outline.
      const [wx, wy] = s.wire;
      const ex = Math.max(ox - 1, Math.min(ox + s.w, wx));
      const ey = Math.max(oy - 1, Math.min(oy + s.h, wy));
      line(wx, wy, ex, ey, (x, y, k) => plot(false, x, y, k % 2 === 0 ? clasp[1] : clasp[2]));
    }
    const sputtering = look.sputter && !still && hash3(Math.floor(f / 2), i, 0x5b17) % 7 < 2;
    // Outline in the ramp's deepest tone (a selective outline: the crystal stays its own thing over hull or space).
    for (let y = -1; y <= s.h; y++) {
      for (let x = -1; x <= s.w; x++) {
        if (inside(x, y)) continue;
        if (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1)) plot(false, ox + x, oy + y, t.K);
      }
    }
    const facets = 6;
    const peakRow = Math.floor(s.h * 0.36);
    let topX = -1;
    for (let y = 0; y < s.h; y++) {
      const [l, r] = rows[y]!;
      const half = (r - l) / 2;
      const c = (l + r) / 2;
      let prev = -1;
      for (let x = l; x < r; x++) {
        if (!inside(x, y)) continue;
        if (topX < 0) topX = x;
        const q = Math.max(-0.999, Math.min(0.999, (x + 0.5 - c) / Math.max(0.5, half)));
        const az = Math.asin(q);
        let colour: number;
        if (p.cut === 'round') {
          // A dome: the sphere's normal, and a pressure seam (a meridian) that turns with it.
          const dy = (y + 0.5 - s.h / 2) / (s.h / 2);
          const nz = Math.sqrt(Math.max(0, 1 - q * q * (1 - dy * dy) - dy * dy));
          const lit = q * Math.sqrt(Math.max(0, 1 - dy * dy)) * LIGHT[0] + dy * LIGHT[1] + nz * LIGHT[2];
          colour = toneOf(t, lit * 1.1);
          const lon = (((az + turn) % (TAU / 3)) + TAU / 3) % (TAU / 3);
          if (lon < 0.32 && s.w >= 4) colour = darker(t, colour, 1);
        } else {
          const k = Math.floor((az + turn) / (TAU / facets));
          const centre = (k + 0.5) * (TAU / facets) - turn;
          const ny = y < peakRow ? -0.5 : 0.42;
          const n = Math.hypot(Math.sin(centre), ny, Math.cos(centre));
          const lit = (Math.sin(centre) * LIGHT[0] + ny * LIGHT[1] + Math.cos(centre) * LIGHT[2]) / n;
          // Humstone glows from within: every facet a little lighter than lit stone would be.
          colour = toneOf(t, lit + 0.2);
          // A one-pixel ridge where two facets meet (stones wide enough to show it).
          if (prev >= 0 && k !== prev && s.w >= 4) colour = colour === t.K ? t.D : colour === t.D ? t.M : t.L;
          prev = k;
        }
        if (sputtering) colour = darker(t, colour, 2);
        plot(false, ox + x, oy + y, colour);
      }
    }
    // The tip: white, the prism glint now and then for ours.
    if (topX >= 0 && !sputtering) {
      const glintNow = look.glint && (still || (f + i * 17) % 16 < 3);
      plot(false, ox + topX, oy, glintNow ? PRISM[(Math.floor(f / 16) + i) % 3]! : t.W);
      if (p.cut === 'round' && s.w >= 4) plot(false, ox + Math.floor(s.w * 0.3), oy + Math.floor(s.h * 0.3), t.W);
    }
    if (look.cracked && s.w >= 3) {
      // A crack from the upper-right toward the lower-left, through the middle.
      const n = Math.max(2, Math.round(s.h * 0.55));
      for (let k = 0; k < n; k++) {
        const y = Math.round(s.h * 0.2) + k;
        const x = Math.round(s.w * 0.7 - (k * s.w * 0.45) / n);
        if (inside(x, y)) plot(false, ox + x, oy + y, t.K);
      }
    }
    // A sputter throws one spark off the stone.
    if (sputtering && hash3(f, i, 0x51) % 2 === 0) {
      const side = hash3(f, i, 0x52) % 2 === 0 ? -2 : s.w + 1;
      plot(false, ox + side, oy + Math.floor(s.h / 3) + (hash3(f, i, 0x53) % 3), t.L);
    }
  });
}

function line(x0: number, y0: number, x1: number, y1: number, put: (x: number, y: number, k: number) => void): void {
  let x = x0;
  let y = y0;
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let e = dx + dy;
  for (let k = 0; k < 512; k++) {
    put(x, y, k);
    if (x === x1 && y === y1) return;
    const e2 = 2 * e;
    if (e2 >= dy) {
      e += dy;
      x += sx;
    }
    if (e2 <= dx) {
      e += dx;
      y += sy;
    }
  }
}

function drawSeam(plot: Plot, p: Extract<RegistryMagicPiece, { kind: 'seam' }>, look: MagicLook, t: Tones, f: number): void {
  const still = f === SIGNATURE.still;
  const u = still ? 0.3 : f / SIGNATURE.frames;
  const n = p.cells.length / p.lanes;
  if (p.style === 'hex') {
    // Helix: precise segments (two lit cells, one dark joint) breathing together twice a loop, the swell running
    // nose to tail. No glint: Helix magic is cold.
    p.cells.forEach(([x, y], k) => {
      const i = Math.floor(k / p.lanes);
      if (i % 3 === 2) {
        plot(false, x, y, t.D);
        return;
      }
      const level = (1 - Math.cos(TAU * (2 * u - (i / n) * 0.35))) / 2;
      plot(false, x, y, level < 0.25 ? t.M : level < 0.62 ? t.L : level < 0.92 ? t.H : t.W);
    });
    return;
  }
  // Vela: a thin prism line with a light running along it twice a loop (the prism glint at its head, ours only).
  const pass = still ? 0 : Math.floor(u * 2);
  const head = still ? Math.round(n * 0.4) : ((u * 2) % 1) * (n + 8) - 4;
  p.cells.forEach(([x, y], k) => {
    const d = head - Math.floor(k / p.lanes);
    let c = t.L;
    if (d >= 0 && d < 1) c = look.glint ? PRISM[pass % 3]! : t.W;
    else if (d >= 1 && d < 3) c = t.H;
    else if (d < 0 && d > -1.5) c = t.H;
    plot(false, x, y, c);
  });
}

function drawSpots(plot: Plot, p: Extract<RegistryMagicPiece, { kind: 'spots' }>, look: MagicLook, t: Tones, f: number): void {
  const still = f === SIGNATURE.still;
  const u = still ? 0.2 : f / SIGNATURE.frames;
  // Pelagi speak in colour: a wave of light runs down the spots from the nose twice a loop (pink at its crest for ours).
  let top = Infinity;
  for (const c of p.cells) top = Math.min(top, c[1]);
  p.cells.forEach(([x, y]) => {
    const level = (1 + Math.cos(TAU * 2 * u - (y - top) * 0.32)) / 2;
    const c = level > 0.9 ? (look.glint ? PRISM[0] : t.W) : level > 0.6 ? t.H : level > 0.25 ? t.L : t.M;
    plot(false, x, y, c);
  });
}

function drawRing(plot: Plot, p: Extract<RegistryMagicPiece, { kind: 'ring' }>, look: MagicLook, t: Tones, f: number): void {
  const still = f === SIGNATURE.still;
  const u = still ? 0.07 : f / SIGNATURE.frames;
  const tilt = (p.tilt * Math.PI) / 180;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const at = (a: number): [number, number] => {
    const ex = Math.cos(a) * p.rx;
    const ey = Math.sin(a) * p.ry;
    return [Math.floor(p.x + ex * ct - ey * st), Math.floor(p.y + ex * st + ey * ct)];
  };
  // The ring itself: walk it once and keep each cell the first time (far half: every other cell, mid tone; near half:
  // a light band with its dark underside a pixel below, so it reads as a solid hoop standing off the hull).
  const samples = Math.ceil(TAU * Math.max(p.rx, p.ry) * 3);
  let last = '';
  let k = 0;
  const seen = new Set<string>();
  const near: number[] = [];
  for (let j = 0; j < samples; j++) {
    const a = (j / samples) * TAU;
    const [x, y] = at(a);
    const key = `${x},${y}`;
    if (key === last || seen.has(key)) continue;
    last = key;
    seen.add(key);
    const back = Math.sin(a) < 0;
    k++;
    if (back) {
      if (k % 2 === 0) plot(true, x, y, t.M);
    } else near.push(x, y, p.style === 'meridian' && k % 7 === 0 ? 1 : 0);
  }
  for (let i = 0; i < near.length; i += 3) if (!seen.has(`${near[i]!},${near[i + 1]! + 1}`)) plot(false, near[i]!, near[i + 1]! + 1, t.D);
  for (let i = 0; i < near.length; i += 3) plot(false, near[i]!, near[i + 1]!, near[i + 2] ? t.M : t.H);
  // Beads turning round it (one turn a loop): near ones bright, far ones dim and behind.
  for (let b = 0; b < p.beads; b++) {
    const a = TAU * u + (b * TAU) / p.beads;
    const back = Math.sin(a) < 0;
    const [x, y] = at(a);
    if (back) {
      plot(true, x, y, t.L);
      continue;
    }
    const lead = b === 0;
    const c = lead && look.glint ? PRISM[Math.floor(u * 6) % 3]! : t.W;
    plot(false, x, y, c);
    if (p.style === 'meridian') {
      // Meridian beads are lenses: a white core with light shoulders along the hoop.
      plot(false, x - 1, y, t.H);
      plot(false, x + 1, y, t.H);
    } else {
      // Tessel beads are little cubes: lit top-left, darker below and right.
      plot(false, x + 1, y, t.L);
      plot(false, x, y + 1, t.M);
      plot(false, x + 1, y + 1, t.D);
    }
  }
}

/**
 * Build a piece's frames for a look: every frame's far and near cells over one shared box. `clasp` is the maker's
 * metal (light, mid, dark). Called once per hull and look; the renderer and the menus keep the result.
 */
export function magicSheet(meta: RegistryMagic, look: MagicLook): MagicSheet {
  const t = magicTones(look.ramp);
  const clasp: readonly [number, number, number] = [hexInt(meta.clasp[0]), hexInt(meta.clasp[1]), hexInt(meta.clasp[2])];
  const frames: { far: Map<number, [number, number, number]>; near: Map<number, [number, number, number]> }[] = [];
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let f = 0; f < SIGNATURE_FRAMES; f++) {
    const far = new Map<number, [number, number, number]>();
    const near = new Map<number, [number, number, number]>();
    const plot: Plot = (isFar, x, y, colour) => {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
      (isFar ? far : near).set((y + 4096) * 8192 + (x + 4096), [x, y, colour]);
    };
    const p = meta.piece;
    if (p.kind === 'stone') drawStones(plot, p, look, t, clasp, f);
    else if (p.kind === 'seam') drawSeam(plot, p, look, t, f);
    else if (p.kind === 'spots') drawSpots(plot, p, look, t, f);
    else drawRing(plot, p, look, t, f);
    frames.push({ far, near });
  }
  if (x1 < x0) return { x: 0, y: 0, w: 1, h: 1, far: frames.map(() => new Uint32Array(1)), near: frames.map(() => new Uint32Array(1)) };
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const fill = (m: Map<number, [number, number, number]>): Uint32Array => {
    const out = new Uint32Array(w * h);
    for (const [x, y, c] of m.values()) out[(y - y0) * w + (x - x0)] = (0xff000000 | c) >>> 0;
    return out;
  };
  return { x: x0, y: y0, w, h, far: frames.map((fr) => fill(fr.far)), near: frames.map((fr) => fill(fr.near)) };
}

/** Which frame shows at `nowMs` (real time; `seed` puts ships of one hull out of step), or the still under Reduce motion. */
export function magicFrame(nowMs: number, seed: number, still: boolean): number {
  if (still) return SIGNATURE.still;
  const t = (((nowMs + (seed % SIGNATURE.loopMs)) % SIGNATURE.loopMs) + SIGNATURE.loopMs) % SIGNATURE.loopMs;
  return Math.min(SIGNATURE.frames - 1, Math.floor((t / SIGNATURE.loopMs) * SIGNATURE.frames));
}

/** Every colour a sheet uses (tests: palette only). */
export function sheetColours(sheet: MagicSheet): Set<number> {
  const out = new Set<number>();
  for (const layer of [sheet.far, sheet.near]) for (const fr of layer) for (const c of fr) if (c !== 0) out.add(c & 0xffffff);
  return out;
}
