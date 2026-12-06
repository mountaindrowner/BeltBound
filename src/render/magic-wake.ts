import { hash3 } from './ship-fx.ts';
import { flierMagic, MAGIC_TONES, type Flier, type MagicKind } from './magic-palette.ts';

/**
 * Geometric engine wakes (Magitech retrofit R1, docs/adr/0003-magitech-direction.md; the approved look is `wakes()` in
 * docs/design/magitech/motion.js and `spawnWake`/`drawWake` in docs/design/magitech/sandbox/sandbox.js). While a ship
 * thrusts, its engines shed small 1-px line facets that drift and fade in world space. The fire's colour says whose
 * magic it is; the shape says who built the ship:
 *
 * - Union Works: triangles and diamonds, turning slowly.
 * - Vela Dynamics: thin chevrons pointing the way the ship flies, now and then a prism pixel at the tip.
 * - Helix Forge: small turning crosses (a military mark, distinct from every other wake; lead's choice).
 * - Every other maker (Ragline, Klykk, Glubbi, Quor, Tessel, Meridian and the rest): small rings.
 * - Red Wake hostiles: red triangles with one side missing. Scavenger hostiles: green uneven squares that sputter.
 * - Any other hostile: plain single-pixel motes in its own engine colours, no prism.
 *
 * Pure rules: which wake a ship sheds, how one facet is made, and its lines. The pool and drawing are in
 * src/render/ship-fx-layer.ts. Nothing here reads or changes game state.
 */

export type WakeKind = 'union' | 'vela' | 'helix' | 'ring' | 'red' | 'green' | 'plain';

/** Tuning (render-only). Times in real milliseconds, speeds in px/s. */
export const WAKE = {
  /** One facet per ship this often at full throttle (slower at low throttle), from its nozzles in turn. */
  everyMs: 42,
  /** Reduce motion: this many times fewer facets, and they do not turn. */
  reducedEvery: 3,
  lifeMs: 820,
  /** Every facet on screen, all ships together (phones first). */
  cap: 96,
  /** They keep this share of the ship's drift and fall back from the nozzle at `drift` px/s. */
  inherit: 0.3,
  drift: 18,
  /** Turn rate, radians per ms at most. */
  spin: 0.004,
  /** Background ships (civilian traffic, Magitech R3) shed only while the pool is under this share of `cap`, so yours always has room. */
  backgroundShare: 0.5,
} as const;

/** May a ship shed a facet with `live` facets in the pool? Background ships (traffic) only into the spare half. */
export function mayShed(live: number, background: boolean): boolean {
  return live < (background ? Math.floor(WAKE.cap * WAKE.backgroundShare) : WAKE.cap);
}

/**
 * The wake a ship sheds: by whose magic it is (`magic`: ours, the Red Wake's, the scavengers', or null for a hostile
 * of any other faction) and, for ours, by its maker, read from its engine style (art/recipes/engines.json, e.g.
 * `union-chemical`, `vela-ion`).
 */
export function wakeKind(engineStyle: string, magic: MagicKind | null): WakeKind {
  if (magic === null) return 'plain';
  if (magic === 'red') return 'red';
  if (magic === 'green') return 'green';
  const maker = engineStyle.split('-')[0];
  return maker === 'union' ? 'union' : maker === 'vela' ? 'vela' : maker === 'helix' ? 'helix' : 'ring';
}

/** One facet in flight (pooled: `life` 0 is a free slot). */
export interface WakeFacet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  r: number;
  n: number;
  age: number;
  life: number;
  kind: WakeKind;
  /** The ship's heading when it was shed (a Vela chevron points along it). */
  heading: number;
  /** A Vela chevron's prism pixel. */
  glint: boolean;
  seed: number;
  /** Light and mid tones (fresh, then fading). */
  light: number;
  mid: number;
}

export function emptyFacet(): WakeFacet {
  return { x: 0, y: 0, vx: 0, vy: 0, rot: 0, vr: 0, r: 0, n: 0, age: 0, life: 0, kind: 'plain', heading: 0, glint: false, seed: 0, light: 0, mid: 0 };
}

/**
 * Fill `f` as a new facet shed at (x, y) by a ship flying `heading` (0 north, clockwise) at (vx, vy) px/s, the
 * `seq`th of its wake (a deterministic hash, no randomness). `width` is the nozzle's aperture (wider nozzles shed
 * bigger facets); `own` the engine's own light and mid colours for a plain wake. `glint` false (civilian traffic,
 * Magitech R3) keeps the prism off a Vela chevron.
 */
export function shedFacet(f: WakeFacet, kind: WakeKind, x: number, y: number, vx: number, vy: number, heading: number, seq: number, width: number, own: { readonly light: number; readonly mid: number }, still: boolean, glint = true): WakeFacet {
  const h = hash3(seq, 0x5eed, width);
  const u = (k: number): number => ((h >>> (k * 5)) & 31) / 31;
  const bx = -Math.sin(heading);
  const by = Math.cos(heading);
  // A little spread across the nozzle.
  const across = (u(0) - 0.5) * Math.max(1, width * 0.6);
  f.x = x + by * across;
  f.y = y - bx * across;
  f.vx = vx * WAKE.inherit + bx * WAKE.drift;
  f.vy = vy * WAKE.inherit + by * WAKE.drift;
  f.rot = u(1) * Math.PI * 2;
  f.vr = still ? 0 : (u(2) - 0.5) * 2 * WAKE.spin * (kind === 'red' ? 1.5 : 1);
  f.age = 0;
  f.life = WAKE.lifeMs * (0.85 + 0.3 * u(3));
  f.kind = kind;
  f.heading = heading;
  f.seed = h;
  f.glint = glint && kind === 'vela' && u(4) < 0.25;
  f.n = kind === 'union' ? (u(5) < 0.5 ? 3 : 4) : kind === 'red' ? 3 : kind === 'green' ? 4 : kind === 'ring' ? 8 : 0;
  const base = kind === 'plain' ? 0 : kind === 'vela' ? 1.5 + u(4) : kind === 'ring' ? 1.5 + u(4) : 1.2 + u(4) * 1.8;
  f.r = base + (kind === 'plain' ? 0 : width / 12);
  const tones = kind === 'red' ? MAGIC_TONES.red : kind === 'green' ? MAGIC_TONES.green : kind === 'plain' ? null : MAGIC_TONES.ours;
  f.light = tones?.light ?? own.light;
  f.mid = tones?.mid ?? own.mid;
  return f;
}

/** Segments the longest facet can need (a ring's eight sides), four numbers each. */
export const MAX_SEGMENTS = 8;

/**
 * A facet's 1-px lines at its current place and turn, as x0, y0, x1, y1 into `out`; returns how many. A plain mote
 * has none (it is one pixel). Red triangles leave their first side out; green squares are uneven (each corner its
 * own distance from the centre).
 */
export function facetSegments(f: WakeFacet, out: Float64Array): number {
  const { x, y, r, rot } = f;
  if (f.kind === 'plain' || r <= 0) return 0;
  if (f.kind === 'vela') {
    // A chevron pointing forward: its arms trail behind the tip, in the heading's frame.
    const c = Math.cos(f.heading);
    const s = Math.sin(f.heading);
    // Ship-local (u across, v back) turned by the heading: arms at (-r, r) and (r, r), the tip at the centre.
    out[0] = x - r * c - r * s;
    out[1] = y - r * s + r * c;
    out[2] = x;
    out[3] = y;
    out[4] = x;
    out[5] = y;
    out[6] = x + r * c - r * s;
    out[7] = y + r * s + r * c;
    return 2;
  }
  if (f.kind === 'helix') {
    const ux = Math.cos(rot) * r;
    const uy = Math.sin(rot) * r;
    out[0] = x - ux;
    out[1] = y - uy;
    out[2] = x + ux;
    out[3] = y + uy;
    out[4] = x + uy;
    out[5] = y - ux;
    out[6] = x - uy;
    out[7] = y + ux;
    return 2;
  }
  const n = f.n;
  let k = 0;
  for (let i = 0; i < n; i++) {
    if (f.kind === 'red' && i === 0) continue;
    const j = (i + 1) % n;
    const ri = f.kind === 'green' ? r * (0.65 + 0.35 * (((f.seed >>> (i * 3)) & 7) / 7)) : r;
    const rj = f.kind === 'green' ? r * (0.65 + 0.35 * (((f.seed >>> (j * 3)) & 7) / 7)) : r;
    const ai = rot + (i * Math.PI * 2) / n;
    const aj = rot + (j * Math.PI * 2) / n;
    out[k * 4] = x + Math.cos(ai) * ri;
    out[k * 4 + 1] = y + Math.sin(ai) * ri;
    out[k * 4 + 2] = x + Math.cos(aj) * rj;
    out[k * 4 + 3] = y + Math.sin(aj) * rj;
    k++;
  }
  return k;
}

/** Is a scavenger facet dark this instant (it sputters)? Never under Reduce motion. */
export function sputtersOut(f: WakeFacet, still: boolean): boolean {
  return f.kind === 'green' && !still && hash3(Math.floor(f.age / 60), f.seed) % 10 < 3;
}

/**
 * A ship's magic (Magitech retrofit R1): whose fire its engines burn (null: the hull's own engine colours) and the
 * wake it sheds. Ours burn violet, the Red Wake's red, scavengers' green; other hostiles keep their own fire.
 */
export interface ShipMagic {
  readonly fire: MagicKind | null;
  readonly wake: WakeKind;
  /** May its wake show the prism glint (false for civilian traffic, Magitech R3)? */
  readonly glint: boolean;
  /** A background ship (civilian traffic) sheds only into the wake pool's spare half. */
  readonly background: boolean;
}

/** The magic a ship wears: `magic` is whose (ours, red, green) or null for a hostile of any other faction. */
export function shipMagic(engine: { readonly style: string }, magic: MagicKind | null): ShipMagic {
  return { fire: magic, wake: wakeKind(engine.style, magic), glint: true, background: false };
}

/** The magic a ship wears by who flies it (src/render/magic-palette.ts `flierMagic`): yours, an ally's, a civilian's or a hostile's. */
export function flierShipMagic(engine: { readonly style: string }, flier: Flier, faction = ''): ShipMagic {
  const m = flierMagic(flier, faction);
  return { fire: m.fire, wake: wakeKind(engine.style, m.fire), glint: m.glint, background: m.background };
}
