import type { Palette } from './palette.ts';
import { Raster } from './raster.ts';

/**
 * Archivist-7's portrait (M8-WORLD-TERMINUS, `portrait.ship-ai.archivist-7.*`, docs/design/campaign-ch7-8-2026-12.md
 * §3.4): a code drawing, not a painting. Archivist-7 is a Meridian record-keeper, a machine, so its face is a machine
 * panel: a tall graphite panel with a pale alloy collar, one lit lens in a pale bezel, three status lamps and a speaker
 * grille. 96x112 like every portrait, a transparent background, palette colours only, hard pixels, light from the upper
 * left, well under the 32-colour budget. Deterministic; no PixelLab, no external input. Compiled by the art pipeline
 * (tools/art/lib/build.ts `SCRIPT_PORTRAITS`) with the portrait gates.
 *
 * - **neutral:** the lens open, its pupil wide, the lamps amber.
 * - **answering:** the pupil narrowed to a point, eight cells of the bezel lit blue, the lamps blue: it is reading.
 * - **talk1 / talk2** for each: the grille's slits lit in seam blue (half, then more), a few dozen pixels in the base's
 *   own colours (the talk-frame rule: at most 80 changed pixels; checked by `talkFrameProblems`).
 */
export const MACHINE_PORTRAIT = { width: 96, height: 112, face: [48, 40] as const } as const;
export const ARCHIVIST_PORTRAIT = 'portrait.ship-ai.archivist-7';
export const ARCHIVIST_EXPRESSIONS = ['neutral', 'answering'] as const;
export type ArchivistExpression = (typeof ARCHIVIST_EXPRESSIONS)[number];

/** The grille's slits (rows) and the span each talk frame lights on them. */
const GRILLE = { x0: 32, x1: 63, rows: [73, 76, 79, 82, 85] } as const;
const TALK: Record<'talk1' | 'talk2', readonly (readonly [number, number, number])[]> = {
  talk1: [[79, 38, 57], [76, 42, 53], [82, 42, 53]],
  talk2: [[79, 34, 61], [76, 38, 57], [82, 38, 57]],
};

export function drawArchivist(palette: Palette, expression: ArchivistExpression, frame: 'talk1' | 'talk2' | null = null): Raster {
  const { width: w, height: h } = MACHINE_PORTRAIT;
  const img = new Raster(w, h);
  const C = (ramp: string, tone: number) => palette.colour(ramp, tone);
  const put = (x: number, y: number, ramp: string, tone: number): void => {
    if (x >= 0 && y >= 0 && x < w && y < h) img.set(x, y, C(ramp, tone));
  };
  const answering = expression === 'answering';

  // The collar: pale alloy plates across the bottom, wider than the panel (the shoulders of a bust).
  for (let y = 92; y < h; y++) {
    const inset = Math.max(0, 8 - (y - 92));
    for (let x = 4 + inset; x <= 91 - inset; x++) {
      const tone = y === 92 + (8 - inset) - 8 || x === 4 + inset ? 3 : x === 91 - inset ? 0 : (x - 4) % 22 === 0 ? 0 : x < 48 ? 2 : 1;
      put(x, y, 'meridian-pale', tone);
    }
  }
  // The panel: rounded top corners, bevelled edges lit from the upper left, plate seams.
  const inPanel = (x: number, y: number): boolean => {
    if (x < 14 || x > 81 || y < 10 || y > 100) return false;
    const r = 8;
    const cx = x < 14 + r ? 14 + r : x > 81 - r ? 81 - r : x;
    const cy = y < 10 + r ? 10 + r : y;
    return Math.hypot(x - cx, y - cy) <= r;
  };
  for (let y = 10; y <= 100; y++) {
    for (let x = 14; x <= 81; x++) {
      if (!inPanel(x, y)) continue;
      const edgeL = !inPanel(x - 1, y);
      const edgeR = !inPanel(x + 1, y);
      const edgeT = !inPanel(x, y - 1);
      let tone = 2;
      if (edgeL || edgeT) tone = 3;
      else if (edgeR) tone = 1;
      else if (y === 62 || ((x === 30 || x === 65) && y > 62)) tone = 1;
      else if (x < 20 && y < 60) tone = 3;
      put(x, y, 'tessel-graphite', tone);
    }
  }
  // Two Meridian seams of light down the panel's upper face, broken where the plates meet.
  for (const sx of [22, 73]) for (let y = 22; y <= 58; y++) if (y % 12 !== 0) put(sx, y, 'meridian-seam', 0);
  // Two sensor stubs on top.
  for (const sx of [24, 71]) for (let y = 4; y < 10; y++) for (let x = sx - 1; x <= sx + 1; x++) put(x, y, 'meridian-pale', x === sx - 1 ? 3 : x === sx + 1 ? 1 : 2);
  // The lens: a pale bezel, a dark gap, the glass in three rings of seam light, a pupil and a glint.
  const [fx, fy] = MACHINE_PORTRAIT.face;
  for (let y = fy - 21; y <= fy + 21; y++) {
    for (let x = fx - 21; x <= fx + 21; x++) {
      const dx = x + 0.5 - fx;
      const dy = y + 0.5 - fy;
      const d = Math.hypot(dx, dy);
      if (d > 20) continue;
      if (d > 16.5) {
        // The bezel, lit upper left; when answering, eight cells of it lit blue.
        const a = Math.atan2(dy, dx);
        const cell = Math.abs(((a / (Math.PI / 4)) % 1 + 1) % 1 - 0.5) < 0.16;
        if (answering && cell && d > 17.5 && d < 19.5) put(x, y, 'meridian-seam', 1);
        else put(x, y, 'meridian-pale', dx + dy < -6 ? 4 : dx + dy < 6 ? 2 : 1);
      } else if (d > 15) put(x, y, 'space-navy', 0);
      else if (d > 12) put(x, y, 'meridian-seam', 0);
      else if (d > 6) put(x, y, 'meridian-seam', 1);
      else put(x, y, 'meridian-seam', 2);
    }
  }
  const pupil = answering ? 1.6 : 4.2;
  for (let y = fy - 5; y <= fy + 5; y++) for (let x = fx - 5; x <= fx + 5; x++) if (Math.hypot(x + 0.5 - fx, y + 0.5 - fy) <= pupil) put(x, y, 'space-navy', answering ? 1 : 0);
  for (const [x, y] of [[fx - 6, fy - 7], [fx - 5, fy - 7], [fx - 6, fy - 6]] as const) put(x, y, 'meridian-pale', 4);
  // Three status lamps under the lens.
  for (const lx of [40, 48, 56]) for (let y = 66; y <= 67; y++) for (let x = lx - 1; x <= lx; x++) put(x, y, answering ? 'meridian-seam' : 'thrum-glow', answering ? 2 : 2);
  // The grille: dark slits between graphite bars; a talk frame lights some of them.
  for (const y of GRILLE.rows) for (let x = GRILLE.x0; x <= GRILLE.x1; x++) put(x, y, 'space-navy', 0);
  for (let y = GRILLE.rows[0] - 1; y <= GRILLE.rows[GRILLE.rows.length - 1]! + 1; y++) {
    put(GRILLE.x0 - 1, y, 'tessel-graphite', 1);
    put(GRILLE.x1 + 1, y, 'tessel-graphite', 3);
  }
  if (frame) for (const [y, x0, x1] of TALK[frame]) for (let x = x0; x <= x1; x++) put(x, y, 'meridian-seam', 1);
  // A one-pixel navy outline round the whole silhouette.
  const filled = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && img.alpha(x, y) > 0;
  const edge: [number, number][] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!filled(x, y) && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) edge.push([x, y]);
  for (const [x, y] of edge) put(x, y, 'space-navy', 0);
  return img;
}

/** Every image the portrait is compiled as: each expression and its two talk frames, by id. */
export function archivistImages(palette: Palette): Map<string, Raster> {
  const out = new Map<string, Raster>();
  for (const e of ARCHIVIST_EXPRESSIONS) {
    out.set(`${ARCHIVIST_PORTRAIT}.${e}`, drawArchivist(palette, e));
    for (const f of ['talk1', 'talk2'] as const) out.set(`${ARCHIVIST_PORTRAIT}.${e}.${f}`, drawArchivist(palette, e, f));
  }
  return out;
}
