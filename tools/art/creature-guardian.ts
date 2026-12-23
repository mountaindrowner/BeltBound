import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ART_ROOT } from './lib/build.ts';

/**
 * Draws the Heart Guardian (M8-WORLD-TERMINUS, `enemy.meridian.guardian`, docs/design/campaign-ch7-8-2026-12.md §2.8 and
 * §3.4) as indexed pixel recipes in art/recipes/creatures, once, with deterministic shape functions (no randomness, no
 * external input). Candidate art, facing north, pivot at the centre, light from the upper left, palette ramps only.
 *
 * The Guardian is a creature that lives in the Heart Chamber: a heavy shell of dark graphite plates round a soft blue
 * heart, its plates seamed with light, a ring of pale bone round its middle, four nodules that ring when it listens, and
 * four sockets where its vanes stand (separate sprites at content's limb offsets, turned outward).
 * - `creature.heart-guardian`: as it is.
 * - `.telegraph`: the ring and seams flare white before it strikes ("RING RISING", "LIGHT DROPS").
 * - `.damaged`: plates cracked dark, two seams gone out.
 * - `.pacified`: the heart cooled to a calm teal, the ring quiet.
 * - `creature.heart-guardian-vane`: one vane, a long tapering blade of pale bone with a seam of light down its edge; its
 *   root at the bottom.
 *
 * Usage: node tools/art/creature-guardian.ts   (rewrites the five recipe files)
 */

type Legend = Record<string, { ramp: string; tone: number; shade: 'auto' | 'flat' | 'round' }>;
type State = 'base' | 'telegraph' | 'damaged' | 'pacified';

const ell = (x: number, y: number, cx: number, cy: number, rx: number, ry: number): number => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
const seg = (x: number, y: number, ax: number, ay: number, bx: number, by: number, w: number): boolean => {
  const px = x + 0.5 - ax;
  const py = y + 0.5 - ay;
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - t * dx, py - t * dy) <= w / 2;
};

/** Size of the body sprite, and the vane sockets and nodules as offsets from its centre (content's world offsets). */
export const GUARDIAN = Object.freeze({
  size: 176,
  sockets: [[-66, -42], [66, -42], [-60, 50], [60, 50]] as readonly (readonly [number, number])[],
  nodules: [[0, -58], [-30, 4], [30, 4], [0, 62]] as readonly (readonly [number, number])[],
  vane: { w: 32, h: 56 },
});

function guardian(state: State): (x: number, y: number) => string {
  const C = GUARDIAN.size / 2;
  return (x, y) => {
    const dx = x + 0.5 - C;
    const dy = y + 0.5 - C;
    const d = Math.hypot(dx, dy);
    const a = Math.atan2(dy, dx);
    // Nodules: small rings of light set in the shell.
    for (const [nx, ny] of GUARDIAN.nodules) {
      const q = Math.hypot(dx - nx, dy - ny);
      if (q <= 3.2) return state === 'pacified' ? 'g' : state === 'telegraph' ? 'W' : 'N';
      if (q <= 5.4) return 'n';
    }
    // Vane sockets: knuckles of bone where the separate vanes stand.
    for (const [sx, sy] of GUARDIAN.sockets) {
      const q = Math.hypot(dx - sx * 0.8, dy - sy * 0.8);
      if (q <= 8) return q <= 4 ? 'b' : 'B';
      if (seg(x, y, C + sx * 0.45, C + sy * 0.45, C + sx * 0.8, C + sy * 0.8, 9)) return 'B';
    }
    // The heart: a soft round light at the centre, under a lens of shell.
    if (d <= 15) {
      if (state === 'pacified') return d <= 7 ? 'T' : 't';
      if (state === 'telegraph') return d <= 9 ? 'W' : 'L';
      return d <= 6 ? 'W' : d <= 11 ? 'L' : 's';
    }
    if (d <= 17) return 'K';
    // The ring of pale bone round its middle, broken in six places.
    if (Math.abs(d - 46) <= 3.2) {
      const gap = Math.abs(Math.sin(a * 3)) < 0.1;
      if (gap) return 'K';
      if (state === 'telegraph') return Math.abs(d - 46) <= 1.2 ? 'W' : 'L';
      if (state === 'pacified') return 'r';
      return Math.abs(d - 46) <= 1.2 ? 'P' : 'p';
    }
    // The shell: a long rounded body of graphite plates, seamed with light.
    const shell = ell(x + 0.5, y + 0.5, C, C + 2, 54 + 2 * Math.cos(dy / 11), 78);
    if (shell <= 1) {
      if (state === 'damaged' && (seg(x, y, C - 40, C - 50, C - 22, C - 22, 2.2) || seg(x, y, C + 18, C + 24, C + 34, C + 58, 2.2) || seg(x, y, C + 44, C - 30, C + 26, C - 6, 2.2) || seg(x, y, C - 30, C + 34, C - 44, C + 54, 2.2))) return 'K';
      // Plates: rings of plate out from the heart, cut by radial seams every 30 degrees.
      const band = Math.floor((d - 17) / 14);
      const radial = Math.abs(((a / (Math.PI / 6)) % 1 + 1) % 1 - 0.5) > 0.46;
      const ringSeam = Math.abs(((d - 17) % 14) - 13.5) < 0.7;
      if (radial || ringSeam) {
        // Seams carry light; the damaged shell has some gone dark.
        if (state === 'damaged' && a > 0 && a < Math.PI * 0.6) return 'K';
        if (state === 'telegraph') return 'L';
        if (state === 'pacified') return 'k';
        return ringSeam && band % 2 === 0 ? 's' : 'k';
      }
      if (shell >= 0.9) return 'E';
      return band % 2 === 0 ? 'A' : 'a';
    }
    // Two crests fore, a tail of plates aft.
    for (const k of [-1, 1]) if (seg(x, y, C + k * 10, C - 74, C + k * 22, C - 86, 4)) return 'P';
    if (seg(x, y, C, C + 76, C, C + 86, 6)) return 'a';
    return '.';
  };
}

const LEGEND: Legend = {
  A: { ramp: 'tessel-graphite', tone: 3, shade: 'auto' },
  a: { ramp: 'tessel-graphite', tone: 2, shade: 'auto' },
  E: { ramp: 'tessel-graphite', tone: 1, shade: 'flat' },
  K: { ramp: 'space-navy', tone: 0, shade: 'flat' },
  k: { ramp: 'tessel-graphite', tone: 1, shade: 'flat' },
  s: { ramp: 'meridian-seam', tone: 0, shade: 'flat' },
  L: { ramp: 'meridian-seam', tone: 1, shade: 'flat' },
  W: { ramp: 'meridian-seam', tone: 2, shade: 'flat' },
  P: { ramp: 'meridian-pale', tone: 3, shade: 'auto' },
  p: { ramp: 'meridian-pale', tone: 1, shade: 'flat' },
  B: { ramp: 'meridian-pale', tone: 2, shade: 'round' },
  b: { ramp: 'meridian-pale', tone: 0, shade: 'flat' },
  N: { ramp: 'thrum-glow', tone: 2, shade: 'flat' },
  n: { ramp: 'thrum-glow', tone: 0, shade: 'flat' },
  T: { ramp: 'eidu-ribbon', tone: 3, shade: 'flat' },
  t: { ramp: 'eidu-ribbon', tone: 2, shade: 'flat' },
  g: { ramp: 'eidu-ribbon', tone: 4, shade: 'flat' },
  r: { ramp: 'eidu-ribbon', tone: 1, shade: 'flat' },
};

/** One vane: a tapering blade of pale bone, a seam of light down its leading edge, its root at the bottom. */
function vane(x: number, y: number): string {
  const { w, h } = GUARDIAN.vane;
  const cx = w / 2;
  if (y < 2 || y > h - 3) return '.';
  const t = (y - 2) / (h - 5);
  // A curved blade: widest two thirds down, a point at the top, the root a knuckle.
  const half = y > h - 10 ? 6 : 1 + Math.sin(t * Math.PI * 0.85) * 8;
  const bend = Math.sin(t * Math.PI) * 3;
  const u = x + 0.5 - cx - bend;
  if (Math.abs(u) > half) return '.';
  if (y > h - 10) return Math.abs(u) <= 3 ? 'b' : 'B';
  if (u <= -half + 1.2) return 'L';
  if (y % 9 === 0) return 'p';
  return u < 0 ? 'P' : 'p';
}

const desc: Record<State, string> = {
  base: 'Heart Guardian (M8-WORLD-TERMINUS, candidate, procedural): seen from above, facing north. A long rounded shell of dark graphite plates in rings round a soft blue heart, the seams between the plates carrying a little light; a broken ring of pale bone round its middle; four amber nodules set in the shell; four bone knuckles where its vanes stand (separate sprites); two pale crests fore and a tail of plate aft.',
  telegraph: 'Heart Guardian telegraph state (candidate, procedural): the ring, the seams and the heart flare white-blue before it strikes.',
  damaged: 'Heart Guardian damaged state (candidate, procedural): dark cracks across the plates and the seams on its right side gone out.',
  pacified: 'Heart Guardian pacified state (candidate, procedural): the heart cooled to a calm teal, the ring and nodules quiet, the seams dark.',
};

const out: { id: string; file: string; description: string; w: number; h: number; paint: (x: number, y: number) => string; anchors: unknown[] }[] = [
  ...(['base', 'telegraph', 'damaged', 'pacified'] as const).map((st) => ({
    id: st === 'base' ? 'creature.heart-guardian' : `creature.heart-guardian.${st}`,
    file: st === 'base' ? 'heart-guardian.json' : `heart-guardian-${st}.json`,
    description: desc[st],
    w: GUARDIAN.size,
    h: GUARDIAN.size,
    paint: guardian(st),
    anchors: [{ id: 'core', type: 'emission', x: 0, y: -20, layer: 1 }],
  })),
  {
    id: 'creature.heart-guardian-vane',
    file: 'heart-guardian-vane.json',
    description: "Heart Guardian vane (M8-WORLD-TERMINUS, candidate, procedural): one long curved blade of pale bone with a seam of blue light down its leading edge and a knuckle at its root (bottom). Drawn at each limb offset, turned outward from the body; the arc lance comes off the vanes' edges.",
    w: GUARDIAN.vane.w,
    h: GUARDIAN.vane.h,
    paint: vane,
    anchors: [{ id: 'edge', type: 'emission', x: 0, y: -24, layer: 1 }],
  },
];

for (const r of out) {
  const rows: string[] = [];
  for (let y = 0; y < r.h; y++) {
    let row = '';
    for (let x = 0; x < r.w; x++) row += r.paint(x, y);
    rows.push(row);
  }
  const used = new Set(rows.join(''));
  const legend = Object.fromEntries(Object.entries(LEGEND).filter(([k]) => used.has(k)));
  const recipe = {
    id: r.id,
    assetVersion: 1,
    kind: 'creature',
    approval: 'candidate',
    description: r.description,
    forward: 'north',
    // Atlas page 2 (page 0 is full), with the other Terminus sprites.
    atlasPage: 2,
    species: 'heart-guardian',
    size: [r.w, r.h],
    pivot: [Math.floor(r.w / 2), Math.floor(r.h / 2)],
    mirror: false,
    outline: { ramp: 'space-navy', tone: 0 },
    legend,
    rows,
    anchors: r.anchors,
  };
  const path = join(ART_ROOT, 'recipes/creatures', r.file);
  writeFileSync(path, `${JSON.stringify(recipe, null, 2)}\n`);
  console.log(`wrote ${path}`);
}
