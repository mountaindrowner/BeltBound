/**
 * The Worldbreaker's stasis field (M7-WORLDBREAKER-LOOK; owner, 2026-12-10: "the large mandibles that were really just
 * like status fields holders"): what holds a captured rock between the two open arms. Render-only and pure: no Phaser,
 * no state; the flight scene draws these pixels into one Graphics turned with the hull, above the held rock and under
 * the hull, so the arms and their emitter nodes stand over the field's roots.
 *
 * Drawn as the style sheet asks of magic (art/style/depth-and-shapes.md §2, §5, §6): whole pixels in magic-violet
 * tones, no blur or soft alpha, ours whole and glinting.
 * - Beams: a thin line from each of the six emitter nodes (three a side: under the tip, the lock pin on the grip
 *   line, low on the arm) to the rock's rim, in the dark violet; a light pulse runs down each toward the rock.
 * - A shell round the rock, seen from a little above: its far (fore) half broken and dark, its near half whole, with a
 *   short bright shimmer running round it and one prism glint at its head.
 * - The slot a lock pin leaves when it runs in glows (only seen through the hole in the hull).
 * Strength (CradleRigPose.field): 1, the beams broken (the arms are still coming in); 2, the beams whole and the shell
 * broken; 3, all of it with the pulses and the shimmer. Reduce motion (`still`): the same field, nothing running: the
 * pulses sit where they start and the shimmer holds at the upper left.
 */
import { CRADLE_RIG, rockRim, type CradleRigPose } from './cradle-rig.ts';
import { MAGIC_VIOLET, PRISM } from './magic-palette.ts';

export const STASIS_FIELD = {
  /** The pulses and the shimmer move a whole step this often (ms). */
  stepMs: 120,
  /** A pulse every this many beam pixels. */
  pulseEvery: 5,
  /** The shimmer: its length in shell pixels, and how many shell pixels it moves a step. */
  shimmerLength: 3,
  shimmerStep: 1,
  /** The shell stands this far out from the rock's drawn rim (across; one less fore and aft, the slight tilt). */
  shellOut: 2,
} as const;

/**
 * The emitter nodes of the port arm at rest (pivot-relative pixel where each beam starts, just inside the node's face;
 * art/recipes/hulls/worldbreaker.json): under the tip, the lock pin on the grip line (it rides the pin), low on the
 * arm. The starboard arm's are the mirror image (x to -x - 1).
 */
export const EMITTERS: readonly { readonly x: number; readonly y: number; readonly pin: boolean }[] = [
  { x: -30, y: -109, pin: false },
  { x: -48, y: -81, pin: true },
  { x: -49, y: -61, pin: false },
];

/** The lock pin's head at rest (port, pivot-relative columns and rows): the slot it leaves behind it glows. */
const PIN_HEAD = { x: -52, y0: -85, y1: -77 } as const;

/** Tones (0xRRGGBB). */
const DARK = MAGIC_VIOLET[1];
const MID = MAGIC_VIOLET[2];
const LIGHT = MAGIC_VIOLET[3];
const BRIGHT = MAGIC_VIOLET[4];
const GLINT = PRISM[1];

/** Every tone the field draws in (for tests and the evidence sheet). */
export const STASIS_TONES: readonly number[] = [DARK, MID, LIGHT, BRIGHT, GLINT];

/**
 * The field's pixels for this pose: `out` is filled with x, y, colour triples (pivot-relative sprite pixels, ship
 * facing north) and its length returned in triples. Later pixels draw over earlier ones. Nothing when the field is off
 * or no rock is held.
 */
export function stasisFieldPixels(pose: Pick<CradleRigPose, 'jaw' | 'pin' | 'field' | 'rock'>, radius: number, nowMs: number, still: boolean, out: number[]): number {
  out.length = 0;
  if (pose.rock === null || pose.field <= 0) return 0;
  const F = STASIS_FIELD;
  const step = still ? 0 : Math.floor(Math.max(0, nowMs) / F.stepMs);
  const cx = CRADLE_RIG.rockAt[0] + pose.rock.x;
  const cy = CRADLE_RIG.rockAt[1] + pose.rock.y;
  const rim = rockRim(radius);
  const put = (x: number, y: number, c: number): void => void out.push(x, y, c);
  const full = pose.field >= CRADLE_RIG.fieldFull;

  // The glowing slots behind the lock pins.
  if (pose.pin > 0) {
    for (let k = 0; k < pose.pin; k++) {
      for (let y = PIN_HEAD.y0; y <= PIN_HEAD.y1; y++) {
        put(PIN_HEAD.x - pose.jaw + k, y, MID);
        put(-(PIN_HEAD.x - pose.jaw + k) - 1, y, MID);
      }
    }
  }

  // The shell (strength 2 and up): an ellipse round the rim, the far half broken and dark, the near half whole.
  const rx = rim + F.shellOut;
  const ry = rim + F.shellOut - 1;
  const shell: [number, number][] = [];
  if (pose.field >= 2) {
    // Walk the ellipse once, clockwise from the top, one pixel at a time.
    const n = Math.max(24, Math.round(2 * Math.PI * Math.max(rx, ry)));
    let lastX = Number.NaN;
    let lastY = Number.NaN;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const x = Math.round(cx + Math.sin(a) * rx - 0.5);
      const y = Math.round(cy - Math.cos(a) * ry - 0.5);
      if (x === lastX && y === lastY) continue;
      lastX = x;
      lastY = y;
      shell.push([x, y]);
    }
    shell.forEach(([x, y], i) => {
      const far = y < cy - 1;
      if (far || !full) {
        if (i % 2 === 0) put(x, y, DARK);
      } else put(x, y, MID);
    });
  }

  // The beams, from each emitter to the shell (the rim when the shell is off).
  const reach = pose.field >= 2 ? Math.min(rx, ry) : rim + 1;
  for (const e of EMITTERS) {
    for (const side of [-1, 1] as const) {
      const shift = e.pin ? -pose.jaw + pose.pin : -pose.jaw;
      const x0 = side < 0 ? e.x + shift : -(e.x + shift) - 1;
      const y0 = e.y;
      const dx = x0 + 0.5 - cx;
      const dy = y0 + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      // A node already at the shell (a boulder fills the ring) only glows.
      if (d <= reach + 1) {
        put(x0, y0, full ? BRIGHT : LIGHT);
        continue;
      }
      const x1 = Math.round(cx + (dx / d) * reach - 0.5);
      const y1 = Math.round(cy + (dy / d) * reach - 0.5);
      const line = linePixels(x0, y0, x1, y1);
      line.forEach(([x, y], i) => {
        if (pose.field === 1 && i % 2 === 1) return;
        let c: number = DARK;
        if (i === 0) c = full ? BRIGHT : LIGHT;
        else if (full && (i - step) % F.pulseEvery === 0 && i < line.length - 1) c = LIGHT;
        put(x, y, c);
      });
    }
  }

  // The shimmer round the shell's near side and over the top, with its glint (strength 3).
  if (full && shell.length > 0) {
    const n = shell.length;
    // Still: held at the upper left (seven eighths of the way round from the top, clockwise).
    const head = still ? Math.round(n * 0.875) : (step * F.shimmerStep) % n;
    for (let k = 0; k < F.shimmerLength; k++) {
      const [x, y] = shell[(head - k + n * 2) % n]!;
      put(x, y, k === 0 ? GLINT : BRIGHT);
    }
  }
  return out.length / 3;
}

/** Whole pixels from (x0, y0) to (x1, y1), both ends included (Bresenham). */
function linePixels(x0: number, y0: number, x1: number, y1: number): [number, number][] {
  const out: [number, number][] = [];
  let x = x0;
  let y = y0;
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let e = dx + dy;
  for (let i = 0; i < 512; i++) {
    out.push([x, y]);
    if (x === x1 && y === y1) break;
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
  return out;
}
