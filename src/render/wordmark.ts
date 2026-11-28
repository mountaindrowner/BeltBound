/**
 * The BELTBORN wordmark, drawn pixel by pixel in the palette (no font files,
 * no gradients): chunky 8x10 glyphs doubled, banded ochre from the top light,
 * a one-pixel navy outline, a three-pixel extrusion and an optional glint.
 * Pure: writes RGBA into a buffer, so the same code draws the title and can be
 * rendered to a PNG for review.
 */

const GLYPHS: Readonly<Record<string, readonly string[]>> = {
  B: ['######..', '#######.', '##...###', '##...##.', '######..', '#######.', '##...###', '##...###', '#######.', '######..'],
  E: ['########', '########', '##......', '##......', '######..', '######..', '##......', '##......', '########', '########'],
  L: ['##......', '##......', '##......', '##......', '##......', '##......', '##......', '##......', '########', '########'],
  T: ['########', '########', '...##...', '...##...', '...##...', '...##...', '...##...', '...##...', '...##...', '...##...'],
  O: ['.######.', '########', '##....##', '##....##', '##....##', '##....##', '##....##', '##....##', '########', '.######.'],
  R: ['######..', '#######.', '##...###', '##...###', '#######.', '######..', '##.###..', '##..###.', '##...###', '##....##'],
  N: ['###...##', '###...##', '####..##', '####..##', '##.##.##', '##.##.##', '##..####', '##..####', '##...###', '##...###'],
};

const WORD = 'BELTBORN';
const SCALE = 2;
const GAP = 2;
const GLYPH_W = 8;
const GLYPH_H = 10;
const EXTRUDE = 3;
/** Outline (1) on every side, extrusion below. */
export const WORDMARK_W = (WORD.length * GLYPH_W + (WORD.length - 1) * GAP) * SCALE + 2;
export const WORDMARK_H = GLYPH_H * SCALE + EXTRUDE + 2;

type Rgb = readonly [number, number, number];
const hex = (h: string): Rgb => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
// Palette ramps: industrial-ochre, exhaust (light), space-navy.
const BANDS: readonly Rgb[] = ['#FFF6D8', '#FFF6D8', '#FFE1A0', '#FFE1A0', '#FFE1A0', '#FFE1A0', '#E2AD58', '#E2AD58', '#E2AD58', '#E2AD58', '#FFE1A0', '#BA7B38', '#BA7B38', '#BA7B38', '#BA7B38', '#BA7B38', '#81502E', '#81502E', '#81502E', '#81502E'].map(hex);
const EDGE_LIGHT = hex('#FFF6D8');
const EDGE_DARK = hex('#81502E');
const SIDE: readonly Rgb[] = ['#483022', '#483022', '#2A2530'].map(hex);
const OUTLINE = hex('#080D19');
const GLINT = hex('#FFFFFF');

/** Which pixels of the wordmark face are filled (before outline and extrusion). */
function faceMask(): Uint8Array {
  const mask = new Uint8Array(WORDMARK_W * WORDMARK_H);
  WORD.split('').forEach((ch, i) => {
    const rows = GLYPHS[ch]!;
    const ox = 1 + i * (GLYPH_W + GAP) * SCALE;
    for (let gy = 0; gy < GLYPH_H; gy++)
      for (let gx = 0; gx < GLYPH_W; gx++) {
        if (rows[gy]![gx] !== '#') continue;
        for (let sy = 0; sy < SCALE; sy++) for (let sx = 0; sx < SCALE; sx++) mask[(1 + gy * SCALE + sy) * WORDMARK_W + ox + gx * SCALE + sx] = 1;
      }
  });
  return mask;
}

let cachedMask: Uint8Array | null = null;

/**
 * Draw the wordmark into `out` (RGBA, WORDMARK_W x WORDMARK_H). `glint` is the
 * glint band's position along the word (pixels; outside 0..WORDMARK_W shows none).
 */
export function drawWordmark(out: Uint8ClampedArray, glint: number): void {
  const mask = (cachedMask ??= faceMask());
  const W = WORDMARK_W;
  const H = WORDMARK_H;
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= W || y >= H ? 0 : mask[y * W + x]!);
  out.fill(0);
  const put = (x: number, y: number, c: Rgb): void => {
    const i = (y * W + x) * 4;
    out[i] = c[0];
    out[i + 1] = c[1];
    out[i + 2] = c[2];
    out[i + 3] = 255;
  };
  const solid = new Uint8Array(W * H);
  // Extrusion: the face shifted down, darker with depth.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (at(x, y)) {
        solid[y * W + x] = 1;
        continue;
      }
      for (let d = 1; d <= EXTRUDE; d++)
        if (at(x, y - d)) {
          put(x, y, SIDE[d - 1]!);
          solid[y * W + x] = 1;
          break;
        }
    }
  // Outline around face and extrusion together.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (solid[y * W + x]) continue;
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1 && !near; dx++) if (x + dx >= 0 && y + dy >= 0 && x + dx < W && y + dy < H && solid[(y + dy) * W + x + dx]) near = true;
      if (near) put(x, y, OUTLINE);
    }
  // Face: bands from the top light, a lit upper-left edge, a shaded lower-right edge, the glint.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!at(x, y)) continue;
      const band = BANDS[Math.min(BANDS.length - 1, y - 1)]!;
      let c = band;
      if (!at(x - 1, y) || !at(x, y - 1)) c = y < 12 ? EDGE_LIGHT : band;
      if (!at(x + 1, y) || !at(x, y + 1)) c = y >= 12 ? EDGE_DARK : c;
      const g = x - glint + (y >> 1);
      if (g >= 0 && g < 5) c = g === 1 || g === 2 ? GLINT : EDGE_LIGHT;
      put(x, y, c);
    }
}
