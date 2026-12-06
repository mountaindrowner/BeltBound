import { BLAST_TONES, type BlastTones, type MagicKind } from './magic-palette.ts';

/**
 * Cannon blast (M6-COMBAT-05; owner: "The ship doesn't seem to be blasting"). Pure pixel geometry for the few frames
 * after one of your guns fires a round: a hard-edged flash cone out of the muzzle, an expanding ring and smoke puff, hot
 * sparks thrown forward and a spent casing kicked out to the side, then the smoke thinning out. Colours only from the
 * palette ramps (art/style/palette.json), by whose magic fired it (Magitech R3): violet with prism sparks for yours,
 * red for the Red Wake, green for scavengers, a brass casing for all. Whole pixels,
 * hard alpha, no full-screen flash: the bright flash is one frame per shot at the muzzle only (a gun fires at most
 * about three rounds a second). The scene draws the pixels (src/render/flight-scene.ts); nothing here touches state.
 */

/** One square of the blast, relative to the muzzle (whole pixels), `size` pixels a side. */
export interface BlastPixel {
  readonly x: number;
  readonly y: number;
  readonly size: 1 | 2;
  readonly colour: number;
}

/**
 * Palette colours your blast uses (Magitech R3: our violet, sparks with the prism glint; `BLAST_TONES` in
 * src/render/magic-palette.ts has the Red Wake's and the scavengers'). Industrial ochre before R3.
 */
export const BLAST_COLOURS: BlastTones = BLAST_TONES.ours;

/** Ticks (30 Hz) a blast lasts after its shot: a light gun's four, a heavy gun's five. */
export function blastTicks(heavy: boolean): number {
  return heavy ? 5 : 4;
}

/** A deterministic share in [0, 1) for spark `i` of shot `seed` (no `Math.random`: the same shot draws the same). */
function share(seed: number, i: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * The blast `since` ticks after a shot from a barrel pointing at `angle` (radians, 0 north, clockwise; the drawn gun's
 * rotation). `heavy`: a heavy gun's bigger flash, ring and smoke. `seed` varies the sparks shot by shot. Reduce motion
 * (`still`) keeps only the first frame's flash, a little smaller: nothing expands or flies. `kind`: whose magic fired it.
 */
export function muzzleBlast(since: number, angle: number, heavy: boolean, seed: number, still: boolean, kind: MagicKind = 'ours'): BlastPixel[] {
  if (!Number.isInteger(since) || since < 0 || since >= blastTicks(heavy) || !Number.isFinite(angle)) return [];
  if (still && since > 0) return [];
  const ux = Math.sin(angle);
  const uy = -Math.cos(angle);
  // Across the barrel, to its right (the side a casing is kicked out).
  const px = -uy;
  const py = ux;
  const out: BlastPixel[] = [];
  const seen = new Set<string>();
  const put = (along: number, across: number, colour: number, size: 1 | 2 = 1): void => {
    const x = Math.round(ux * along + px * across) + 0;
    const y = Math.round(uy * along + py * across) + 0;
    const key = `${x},${y}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ x, y, size, colour });
  };
  const C = BLAST_TONES[kind];
  if (since === 0) {
    // The flash: a cone of fire out of the muzzle, white-hot at its root, with a vent either side (the muzzle brake).
    const length = still ? 3 : heavy ? 7 : 5;
    for (let t = 1; t <= length; t++) {
      const half = Math.min(heavy ? 2 : 1, Math.floor((t * (heavy ? 0.6 : 0.5)) + 0.25));
      for (let w = -half; w <= half; w++) put(t, w, t <= 2 && w === 0 ? C.core : Math.abs(w) === half && half > 0 ? C.flame : C.hot);
    }
    put(0, 2, C.hot);
    put(0, -2, C.hot);
    if (heavy && !still) {
      put(0, 3, C.flame);
      put(0, -3, C.flame);
    }
    return out;
  }
  // The ring, then the smoke: a circle round a point just out of the muzzle, growing and thinning frame by frame.
  const radius = since + (heavy ? 2 : 1);
  const centre = since + 1;
  const points = 12 + radius * 2;
  const every = since === 1 ? 1 : since === 2 ? 2 : 3;
  const ringColour = since === 1 ? C.flame : since === 2 ? C.smoke : since === 3 ? C.smokeThin : C.smokeLast;
  for (let k = 0; k < points; k += every) {
    const a = (k / points) * Math.PI * 2;
    put(centre + Math.cos(a) * radius, Math.sin(a) * radius, k % 2 === 0 || since > 1 ? ringColour : C.smoke);
  }
  // A puff at its heart while the smoke is thick.
  if (since <= 2) put(centre, 0, since === 1 ? C.hot : C.smoke, 2);
  // Sparks flung forward, out to 35° off the barrel, farther each frame.
  const sparks = heavy ? 5 : 3;
  if (since <= 3) {
    for (let i = 0; i < sparks; i++) {
      const off = (share(seed, i) * 2 - 1) * 0.6;
      const reach = 4 + since * (2 + share(seed, i + 9) * 1.5);
      put(Math.cos(off) * reach, Math.sin(off) * reach, since <= 2 ? C.spark : C.flame);
    }
  }
  // The spent casing, kicked out to the right and back a little, tumbling away.
  if (since <= 3) put(-since, 2 + since * 2, C.casing);
  return out;
}

/**
 * The hull's shove from a heavy shot (M6-COMBAT-05): one pixel straight back from the barrel on the tick it fires, none
 * after it or under Reduce motion. Whole pixels; presentation only (the simulation's ship does not move).
 */
export function hullShove(since: number | null, angle: number, still: boolean): { x: number; y: number } {
  if (still || since !== 0 || !Number.isFinite(angle)) return { x: 0, y: 0 };
  return { x: -Math.round(Math.sin(angle)) + 0, y: Math.round(Math.cos(angle)) + 0 };
}

/**
 * The camera's kick from a heavy gun (a railgun slug, an ion bolt): a pixel back from the shot for one frame, the
 * smallest shake there is, and none under Reduce motion or with Screen effects off.
 */
export function cameraKick(since: number | null, angle: number, heavy: boolean, still: boolean, screenEffects: boolean): { x: number; y: number } {
  if (!heavy || still || !screenEffects) return { x: 0, y: 0 };
  return hullShove(since, angle, false);
}
