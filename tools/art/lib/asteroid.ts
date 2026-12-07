import { SeededRandom } from '../../../src/domain/random.ts';
import type { Palette } from './palette.ts';
import { Raster, type Rgba } from './raster.ts';

export interface AsteroidSpec {
  readonly id: string;
  readonly seed: number;
  /** Raster is size x size; the rock fills most of it. */
  readonly size: number;
  readonly vertices: number;
  readonly facets: number;
  readonly craters: number;
  readonly oreFlecks: number;
  /** Rock body ramp and the ramp of its exposed seams. */
  readonly ramp: string;
  readonly fleckRamp: string;
  /**
   * Crystal prisms breaking out of the rock (quartz): the silhouette itself
   * says "crystal", not just the colour. 0 = an ordinary rock, drawn exactly
   * as before. With crystals the body shrinks so the prisms stay in the frame.
   */
  readonly crystals?: number | undefined;
  /**
   * Long branching ore veins across the rock face (nickel: green garnierite
   * seams), drawn after the flecks so the texture, not only the colour,
   * tells the ore apart. 0 = none, the rock exactly as before.
   */
  readonly veins?: number | undefined;
  /**
   * Frozen gas pockets breaking the crust (xenon): round cavities lit from
   * inside, a shadowed lip toward the light and a bright core, in the fleck
   * ramp. 0 = none, the rock exactly as before.
   */
  readonly pockets?: number | undefined;
  /**
   * Sublimation vents (volatile ice): dark pits with a lit far rim in the
   * fleck ramp and a rime sparkle beside some of them. 0 = none.
   */
  readonly vents?: number | undefined;
  /**
   * Living reef growing over the rock (Nacre biomass, M4-17a): branching fronds that break the silhouette, each
   * forking once or twice, with an emerald polyp light at every tip, and polyp rings on the body in the fleck
   * ramp. The body shrinks so the fronds stay in the frame. 0 = none.
   */
  readonly fronds?: number | undefined;
  /**
   * A shed chitin shell (Nacre chitin): the body is carapace in overlapping segments, each a band with a lit
   * ridge on its leading edge and a dark seam behind it, split open along the back where the creature left it.
   * The value is the number of segments; 0 = none.
   */
  readonly segments?: number | undefined;
  /**
   * Relic-bearing rock (Nacre's Silent Vault): fragments of Meridian works set into the stone, drawn as straight
   * inlay lines with right-angle turns and square terminal nodes in the fleck ramp. 0 = none.
   */
  readonly inlays?: number | undefined;
  /**
   * Humstone seams (Magitech R5 World): thin crystal seams running in the rock under the prisms, in the fleck ramp,
   * lit on the face toward the light with a hard glint where each catches it. Drawn from their own seeded stream after
   * everything else, so the rest of the rock is exactly as before. 0 = none.
   */
  readonly seams?: number | undefined;
  /**
   * The look grammar's variety (M6-WORLD-01, docs/design/world-edges-and-rocks.md). None of these change what a rock
   * means; they are its form. Unset, the rock is drawn exactly as before.
   * `stretch`: a slab, the silhouette drawn out along a seeded axis (1 = round, up to 2).
   */
  readonly stretch?: number | undefined;
  /** Fractures: dark jagged cracks running in from the rim, each with a lit lip on the side toward the light. */
  readonly cracks?: number | undefined;
  /** A rubble cluster: the rock broken into this many lumps (2–4), a main lump and smaller fragments beside it. */
  readonly lobes?: number | undefined;
  /** A frost cap in this ramp over one end of the rock, keeping the rock's own light and shade. */
  readonly cap?: string | undefined;
  /**
   * Richness (the rule's one modifier that means something): bright exposed lode seams in the fleck ramp's two top
   * tones, with glints, across the face. A rich rock holds well over the usual yield for its size.
   */
  readonly lode?: number | undefined;
}

interface Body {
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  readonly poly: readonly (readonly [number, number])[];
}

/** One lump's silhouette: an irregular polygon around (cx, cy), drawn out along `axis` by `stretch`. */
function lump(rng: SeededRandom, cx: number, cy: number, r: number, vertices: number, stretch: number, axis: number): [number, number][] {
  const poly: [number, number][] = [];
  for (let i = 0; i < vertices; i++) {
    const angle = ((i + (rng.nextFloat() - 0.5) * 0.7) / vertices) * Math.PI * 2;
    let rr = r * (0.68 + rng.nextFloat() * 0.32);
    if (stretch !== 1) rr /= Math.hypot(Math.cos(angle - axis), stretch * Math.sin(angle - axis));
    poly.push([cx + Math.cos(angle) * rr, cy + Math.sin(angle) * rr]);
  }
  return poly;
}

function pointInPolygon(px: number, py: number, poly: readonly (readonly [number, number])[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Angular rock: irregular polygon silhouette, faceted (Voronoi) planes lit
 * from the upper-left, crater pits with a lit far rim, ochre ore flecks and a
 * dark outline. Fully determined by the spec's seed.
 */
export function generateAsteroid(spec: AsteroidSpec, palette: Palette): Raster {
  const rng = new SeededRandom(spec.seed);
  const n = spec.size;
  const c = n / 2;
  const crystals = spec.crystals ?? 0;
  const fronds = spec.fronds ?? 0;
  const maxR = (n / 2 - 1.5) * (crystals > 0 ? 0.76 : fronds > 0 ? 0.72 : 1);

  const lobes = spec.lobes ?? 0;
  const stretch = spec.stretch ?? 1;
  const bodies: Body[] = [];
  if (lobes >= 2) {
    // Rubble: a main lump pushed off centre and smaller fragments on the far side of the frame, never touching it.
    const dir = rng.nextFloat() * Math.PI * 2;
    const mainR = maxR * 0.6;
    const mx = c + Math.cos(dir) * maxR * 0.28;
    const my = c + Math.sin(dir) * maxR * 0.28;
    bodies.push({ cx: mx, cy: my, r: mainR, poly: lump(rng, mx, my, mainR, spec.vertices, 1, 0) });
    for (let k = 1; k < lobes; k++) {
      const fr = maxR * (0.24 + rng.nextFloat() * 0.08);
      const a = dir + Math.PI + (k - lobes / 2) * (2.2 / lobes) + (rng.nextFloat() - 0.5) * 0.3;
      const fx = c + Math.cos(a) * (maxR - fr);
      const fy = c + Math.sin(a) * (maxR - fr);
      bodies.push({ cx: fx, cy: fy, r: fr, poly: lump(rng, fx, fy, fr, Math.max(5, spec.vertices - 3), 1, 0) });
    }
  } else {
    const axis = stretch !== 1 ? rng.nextFloat() * Math.PI : 0;
    bodies.push({ cx: c, cy: c, r: maxR, poly: lump(rng, c, c, maxR, spec.vertices, stretch, axis) });
  }

  const light = [-0.7071, -0.7071] as const;
  const facets = Array.from({ length: spec.facets }, () => {
    const a = rng.nextFloat() * Math.PI * 2;
    const r = Math.sqrt(rng.nextFloat()) * maxR * 0.85;
    const x = c + Math.cos(a) * r;
    const y = c + Math.sin(a) * r;
    // Facet normal leans outward from the centre, with some tilt of its own.
    let nx = (x - c) / maxR + (rng.nextFloat() - 0.5) * 0.9;
    let ny = (y - c) / maxR + (rng.nextFloat() - 0.5) * 0.9;
    const len = Math.hypot(nx, ny) || 1;
    nx /= len;
    ny /= len;
    const steep = 0.35 + rng.nextFloat() * 0.65;
    return { x, y, lit: (nx * light[0] + ny * light[1]) * steep };
  });

  const bodyAt = (x: number, y: number): Body | null => {
    if (x < 0 || y < 0 || x >= n || y >= n) return null;
    for (const b of bodies) if (pointInPolygon(x + 0.5, y + 0.5, b.poly)) return b;
    return null;
  };
  const inside = (x: number, y: number): boolean => bodyAt(x, y) !== null;
  const tone = new Int8Array(n * n).fill(-1);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const body = bodyAt(x, y);
      if (body === null) continue;
      let best = facets[0]!;
      let bestD = Infinity;
      for (const f of facets) {
        const d = (f.x - x) ** 2 + (f.y - y) ** 2;
        if (d < bestD) {
          bestD = d;
          best = f;
        }
      }
      // Global form shading (each lump its own) plus per-facet plane shading.
      const form = ((x - body.cx) * light[0] + (y - body.cy) * light[1]) / body.r;
      const v = best.lit * 0.75 + form * 0.6;
      tone[y * n + x] = v > 0.55 ? 4 : v > 0.15 ? 3 : v > -0.3 ? 2 : 1;
    }
  }

  for (let i = 0; i < spec.craters; i++) {
    const a = rng.nextFloat() * Math.PI * 2;
    const r = Math.sqrt(rng.nextFloat()) * maxR * 0.6;
    const cx = Math.round(c + Math.cos(a) * r);
    const cy = Math.round(c + Math.sin(a) * r);
    const cr = 1 + rng.nextInt(Math.max(1, Math.floor(n / 14)));
    for (let y = cy - cr - 1; y <= cy + cr + 1; y++) {
      for (let x = cx - cr - 1; x <= cx + cr + 1; x++) {
        if (!inside(x, y)) continue;
        const d = Math.hypot(x - cx, y - cy);
        const idx = y * n + x;
        if (d <= cr) tone[idx] = Math.max(0, tone[idx]! - (x - cx + (y - cy) < 0 ? 2 : 1));
        else if (d <= cr + 1 && x - cx + (y - cy) > 0) tone[idx] = Math.min(4, tone[idx]! + 1);
      }
    }
  }

  if ((spec.cracks ?? 0) > 0) crack(tone, rng, spec.cracks ?? 0, n, c, maxR, inside);

  const out = new Raster(n, n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let t = tone[y * n + x]!;
      if (t < 0) continue;
      // Consistent lit rim on the light side, shaded rim on the far side.
      if (!inside(x - 1, y) || !inside(x, y - 1)) t = Math.min(4, t + 1);
      else if (!inside(x + 1, y) || !inside(x, y + 1)) t = Math.max(0, t - 1);
      // Living reef is soft growth, never a polished face: it stops a tone short of the brightest.
      out.set(x, y, palette.colour(spec.ramp, fronds > 0 ? Math.min(3, t) : t));
    }
  }

  // Exposed ferrite seams: short ochre streaks, never on the outer rim.
  for (let i = 0; i < spec.oreFlecks; i++) {
    const a = rng.nextFloat() * Math.PI * 2;
    const r = Math.sqrt(rng.nextFloat()) * maxR * 0.7;
    let x = Math.round(c + Math.cos(a) * r);
    let y = Math.round(c + Math.sin(a) * r);
    const len = 2 + rng.nextInt(3);
    const dx = rng.nextInt(2) === 0 ? 1 : -1;
    for (let k = 0; k < len; k++) {
      if (inside(x, y) && inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1)) {
        out.set(x, y, palette.colour(spec.fleckRamp, k === 0 ? 4 : 3));
      }
      x += dx;
      if (rng.nextInt(2) === 0) y += 1;
    }
  }

  if (spec.cap !== undefined) drawCap(out, rng, spec, spec.cap, c, maxR, inside, palette);
  if ((spec.veins ?? 0) > 0) drawVeins(out, rng, spec, c, maxR, inside, palette);
  if ((spec.pockets ?? 0) > 0) drawPockets(out, rng, spec, c, maxR, inside, palette);
  if ((spec.vents ?? 0) > 0) drawVents(out, rng, spec, c, maxR, inside, palette);
  if ((spec.segments ?? 0) > 0) drawSegments(out, rng, spec, c, maxR, inside, palette);
  if ((spec.inlays ?? 0) > 0) drawInlays(out, rng, spec, c, maxR, inside, palette);
  if (crystals > 0) drawCrystals(out, rng, spec, c, maxR, (n / 2 - 1.5), palette);
  if ((spec.seams ?? 0) > 0) drawSeams(out, spec, c, maxR, inside, palette);
  if (fronds > 0) drawFronds(out, rng, spec, c, maxR, n / 2 - 1.5, inside, palette);
  if ((spec.lode ?? 0) > 0) drawLode(out, rng, spec, bodies[0]!, inside, palette);

  // Outline every opaque pixel's silhouette (the rock, and any crystals standing out of it).
  const solid = (x: number, y: number): boolean => out.alpha(x, y) > 0;
  const outline = palette.colour('space-navy', 0);
  const edge: [number, number][] = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (solid(x, y)) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) edge.push([x, y]);
    }
  }
  for (const [x, y] of edge) out.set(x, y, outline);
  return out;
}

/**
 * Hexagonal prisms growing out of the rock: a long shaft with a pointed
 * tip. The face toward the light (upper-left) is bright, the far face dark,
 * a hard ridge line between them and a white glint at the tip.
 */
function drawCrystals(out: Raster, rng: SeededRandom, spec: AsteroidSpec, c: number, bodyR: number, frameR: number, palette: Palette): void {
  const crystals = spec.crystals ?? 0;
  const top = palette.rampLength(spec.fleckRamp) - 1;
  const light = [-0.7071, -0.7071] as const;
  // Crystals grow in a cluster from one face of the rock (a geode breaking open), fanning out a little.
  const face = rng.nextFloat() * Math.PI * 2;
  const spread = Math.min(2.4, 0.55 * crystals);
  for (let i = 0; i < crystals; i++) {
    const a = face + (crystals === 1 ? 0 : (i / (crystals - 1) - 0.5) * spread) + (rng.nextFloat() - 0.5) * 0.25;
    const dir = a + (rng.nextFloat() - 0.5) * 0.35;
    const ux = Math.cos(dir);
    const uy = Math.sin(dir);
    const px = -uy;
    const py = ux;
    // From inside the body out toward the frame edge.
    const start = bodyR * (0.2 + rng.nextFloat() * 0.25);
    // The middle of the cluster is tallest.
    const middle = 1 - Math.abs(i / Math.max(1, crystals - 1) - 0.5);
    const length = Math.max(4, (frameR - start) * (0.5 + 0.3 * middle + rng.nextFloat() * 0.2));
    const halfW = Math.max(1.4, frameR * (0.11 + rng.nextFloat() * 0.06));
    const shoulder = 0.68;
    const bx = c + Math.cos(a) * start;
    const by = c + Math.sin(a) * start;
    // Which side of the ridge faces the light.
    const litSide = px * light[0] + py * light[1] > 0 ? 1 : -1;
    for (let y = 0; y < out.height; y++) {
      for (let x = 0; x < out.width; x++) {
        const dx = x + 0.5 - bx;
        const dy = y + 0.5 - by;
        const along = dx * ux + dy * uy;
        const across = dx * px + dy * py;
        if (along < 0 || along > length) continue;
        const t = along / length;
        const w = t <= shoulder ? halfW : halfW * (1 - (t - shoulder) / (1 - shoulder));
        if (Math.abs(across) > w) continue;
        const side = Math.sign(across) === litSide ? 1 : -1;
        let tone = Math.abs(across) < 0.5 ? top - 1 : side > 0 ? top - 1 : Math.max(0, top - 3);
        if (side > 0 && t > 0.3 && Math.abs(across) > 0.5) tone = top;
        out.set(x, y, palette.colour(spec.fleckRamp, tone));
      }
    }
    // A hard glint just short of the tip.
    out.set(Math.floor(bx + ux * length * 0.86), Math.floor(by + uy * length * 0.86), palette.colour('meridian-pale', 4));
  }
}

/**
 * Humstone seams: each a thin, fairly straight crystal seam across the face (a vein of the stone the prisms grow from),
 * light where it faces the upper-left light and mid beyond the centre, with one glint pixel (the ramp's top) on its lit
 * run. Never on the outer rim, so the silhouette stays the rock's. Its own random stream: adding seams moves nothing else.
 */
function drawSeams(out: Raster, spec: AsteroidSpec, c: number, maxR: number, inside: (x: number, y: number) => boolean, palette: Palette): void {
  const rng = new SeededRandom((spec.seed * 7919 + 4099) >>> 0);
  const top = palette.rampLength(spec.fleckRamp) - 1;
  const interior = (x: number, y: number): boolean => inside(x, y) && inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1);
  for (let i = 0; i < (spec.seams ?? 0); i++) {
    const a = rng.nextFloat() * Math.PI * 2;
    const r = maxR * (0.3 + rng.nextFloat() * 0.3);
    let x = c + Math.cos(a) * r;
    let y = c + Math.sin(a) * r;
    let heading = a + Math.PI + (rng.nextFloat() - 0.5) * 0.8;
    const length = Math.max(4, Math.floor(maxR * (0.6 + rng.nextFloat() * 0.4)));
    let glinted = false;
    for (let k = 0; k < length; k++) {
      const px = Math.round(x);
      const py = Math.round(y);
      if (interior(px, py)) {
        const lit = px - c + (py - c) < 0;
        let tone = lit ? Math.max(0, top - 2) : Math.max(0, top - 3);
        if (lit && !glinted && k >= 2) {
          tone = top;
          glinted = true;
        }
        out.set(px, py, palette.colour(spec.fleckRamp, tone));
      }
      heading += (rng.nextFloat() - 0.5) * 0.35;
      x += Math.cos(heading);
      y += Math.sin(heading);
    }
  }
}

/**
 * Ore veins: each a meandering two-tone seam from one side of the face toward
 * the other, with a short branch. A bright pixel where the seam catches the
 * light (upper-left of its run), the darker tone elsewhere; never on the
 * outer rim, so the silhouette stays the rock's.
 */
function drawVeins(out: Raster, rng: SeededRandom, spec: AsteroidSpec, c: number, maxR: number, inside: (x: number, y: number) => boolean, palette: Palette): void {
  const top = palette.rampLength(spec.fleckRamp) - 1;
  const interior = (x: number, y: number): boolean => inside(x, y) && inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1);
  const seam = (x0: number, y0: number, angle: number, length: number, branch: boolean): void => {
    let x = x0;
    let y = y0;
    let a = angle;
    for (let k = 0; k < length; k++) {
      const px = Math.round(x);
      const py = Math.round(y);
      if (interior(px, py)) {
        // Lit where the seam faces the upper-left light, shaded beyond the centre.
        const lit = px - c + (py - c) < 0;
        out.set(px, py, palette.colour(spec.fleckRamp, lit ? Math.max(0, top - 2) : Math.max(0, top - 3)));
        if (k % 6 === 3 && lit) out.set(px, py, palette.colour(spec.fleckRamp, Math.max(0, top - 1)));
      }
      a += (rng.nextFloat() - 0.5) * 0.7;
      x += Math.cos(a);
      y += Math.sin(a);
      if (branch && k === Math.floor(length / 2)) seam(x, y, a + (rng.nextInt(2) === 0 ? 0.9 : -0.9), Math.floor(length / 3), false);
    }
  };
  for (let i = 0; i < (spec.veins ?? 0); i++) {
    const a = rng.nextFloat() * Math.PI * 2;
    const r = maxR * (0.35 + rng.nextFloat() * 0.3);
    const x0 = c + Math.cos(a) * r;
    const y0 = c + Math.sin(a) * r;
    // Head back across the face, roughly toward the far side.
    const heading = a + Math.PI + (rng.nextFloat() - 0.5) * 0.9;
    seam(x0, y0, heading, Math.max(4, Math.floor(maxR * (0.7 + rng.nextFloat() * 0.6))), true);
  }
}

/**
 * Gas pockets: round cavities opened in the crust. The rim nearest the light
 * (upper-left) is in shadow (body tone 0, the cavity's own wall), the far rim
 * lit by the glow, the inside the fleck ramp's middle tone and, on bigger
 * pockets, one bright core pixel. Pockets never touch the outer rim and
 * never overlap, so each one reads as a bubble.
 */
function drawPockets(out: Raster, rng: SeededRandom, spec: AsteroidSpec, c: number, maxR: number, inside: (x: number, y: number) => boolean, palette: Palette): void {
  const top = palette.rampLength(spec.fleckRamp) - 1;
  const placed: { x: number; y: number; r: number }[] = [];
  const count = spec.pockets ?? 0;
  for (let i = 0, tries = 0; i < count && tries < count * 30; tries++) {
    const a = rng.nextFloat() * Math.PI * 2;
    const d = Math.sqrt(rng.nextFloat()) * maxR * 0.62;
    const r = Math.max(1, Math.min(3.2, maxR * (0.1 + rng.nextFloat() * 0.1)));
    const px = c + Math.cos(a) * d;
    const py = c + Math.sin(a) * d;
    if (placed.some((p) => Math.hypot(p.x - px, p.y - py) < p.r + r + 2)) continue;
    // Whole pocket and a pixel of crust around it inside the rock.
    let fits = true;
    for (let k = 0; k < 8 && fits; k++) {
      const ang = (k / 8) * Math.PI * 2;
      if (!inside(Math.round(px + Math.cos(ang) * (r + 1.5)), Math.round(py + Math.sin(ang) * (r + 1.5)))) fits = false;
    }
    if (!fits) continue;
    placed.push({ x: px, y: py, r });
    i++;
    for (let y = Math.floor(py - r - 1); y <= Math.ceil(py + r + 1); y++) {
      for (let x = Math.floor(px - r - 1); x <= Math.ceil(px + r + 1); x++) {
        const dx = x + 0.5 - px;
        const dy = y + 0.5 - py;
        const dist = Math.hypot(dx, dy);
        if (dist > r + 0.35) continue;
        // Toward the light (upper-left) the lip is the cavity wall in shadow; away from it, the glow lights the wall.
        const facing = (dx + dy) / Math.max(0.001, dist) / Math.SQRT2;
        let colour: Rgba;
        if (dist > r - 0.75) colour = facing < -0.2 ? palette.colour(spec.ramp, 0) : palette.colour(spec.fleckRamp, Math.max(0, top - 2));
        else colour = palette.colour(spec.fleckRamp, Math.max(0, top - 1));
        out.set(x, y, colour);
      }
    }
    if (r >= 1.8) out.set(Math.floor(px + 0.3), Math.floor(py + 0.3), palette.colour(spec.fleckRamp, top));
  }
}

/**
 * Sublimation vents: small dark pits (deep ice blue) where the ice has boiled
 * off, the far rim (lower-right) caught by the light in the fleck ramp, and a
 * plus-shaped rime sparkle beside every other vent.
 */
function drawVents(out: Raster, rng: SeededRandom, spec: AsteroidSpec, c: number, maxR: number, inside: (x: number, y: number) => boolean, palette: Palette): void {
  const top = palette.rampLength(spec.fleckRamp) - 1;
  const interior = (x: number, y: number): boolean => inside(x, y) && inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1);
  const count = spec.vents ?? 0;
  const big = maxR > 14;
  for (let i = 0; i < count; i++) {
    const a = rng.nextFloat() * Math.PI * 2;
    const d = Math.sqrt(rng.nextFloat()) * maxR * 0.66;
    const x = Math.round(c + Math.cos(a) * d);
    const y = Math.round(c + Math.sin(a) * d);
    const pit: [number, number][] = big ? [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]] : [[x, y]];
    if (!pit.every(([px, py]) => interior(px, py) && interior(px + 1, py + 1))) continue;
    // The pit looks down into cold dark ice, whatever the crust's colour.
    for (const [px, py] of pit) out.set(px, py, palette.colour('ice-rock', 0));
    const s = big ? 2 : 1;
    // The far rim, lit.
    for (let k = 0; k < s; k++) {
      out.set(x + s, y + k, palette.colour(spec.fleckRamp, Math.max(0, top - 1)));
      out.set(x + k, y + s, palette.colour(spec.fleckRamp, Math.max(0, top - 1)));
    }
    out.set(x + s, y + s, palette.colour(spec.fleckRamp, Math.max(0, top - 2)));
    if (i % 2 === 0) {
      const sx = x - 2 - rng.nextInt(2);
      const sy = y - 2 - rng.nextInt(2);
      if (interior(sx, sy)) {
        out.set(sx, sy, palette.colour(spec.fleckRamp, top));
        for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) if (interior(sx + ox, sy + oy)) out.set(sx + ox, sy + oy, palette.colour(spec.fleckRamp, Math.max(0, top - 2)));
      }
    }
  }
}

/**
 * Reef fronds: branching stalks from the body out toward the frame, each forking, two pixels thick near the
 * root and one at the tips, lit on the side toward the light; every tip carries an emerald polyp light. Polyp
 * rings (a dark pit in a fleck-ramp ring) dot the body so the rock reads as grown over, not mineral.
 */
function drawFronds(out: Raster, rng: SeededRandom, spec: AsteroidSpec, c: number, bodyR: number, frameR: number, inside: (x: number, y: number) => boolean, palette: Palette): void {
  const top = palette.rampLength(spec.fleckRamp) - 1;
  const interior = (x: number, y: number): boolean => inside(x, y) && inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1);
  // Polyp rings on the body first, so fronds grow over them.
  const polyps = Math.max(1, Math.round(bodyR / 5));
  for (let i = 0; i < polyps; i++) {
    const a = rng.nextFloat() * Math.PI * 2;
    const d = Math.sqrt(rng.nextFloat()) * bodyR * 0.62;
    const x = Math.round(c + Math.cos(a) * d);
    const y = Math.round(c + Math.sin(a) * d);
    if (!interior(x, y) || !interior(x + 1, y + 1) || !interior(x - 1, y - 1)) continue;
    for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) out.set(x + ox, y + oy, palette.colour(spec.fleckRamp, ox + oy < 0 ? Math.max(0, top - 1) : Math.max(0, top - 2)));
    out.set(x, y, palette.colour(spec.ramp, 0));
  }
  const count = spec.fronds ?? 0;
  const face = rng.nextFloat() * Math.PI * 2;
  const tips: [number, number][] = [];
  const stalk = (x0: number, y0: number, angle: number, length: number, thick: number, depth: number): void => {
    let x = x0;
    let y = y0;
    let a = angle;
    for (let k = 0; k < length; k++) {
      const px = Math.floor(x);
      const py = Math.floor(y);
      out.set(px, py, palette.colour(spec.fleckRamp, Math.max(0, top - (k > length * 0.6 ? 1 : 2))));
      if (thick > 1 && k < length * 0.55) {
        // The second pixel of a thick stalk sits on its shaded (lower-right) side.
        const side = Math.cos(a + Math.PI / 2) + Math.sin(a + Math.PI / 2) > 0 ? 1 : -1;
        out.set(Math.floor(x + Math.cos(a + Math.PI / 2) * side), Math.floor(y + Math.sin(a + Math.PI / 2) * side), palette.colour(spec.fleckRamp, Math.max(0, top - 3)));
      }
      a += (rng.nextFloat() - 0.5) * 0.35;
      x += Math.cos(a);
      y += Math.sin(a);
      if (Math.hypot(x - c, y - c) > frameR - 1) break;
      if (depth > 0 && k === Math.floor(length * 0.45)) {
        stalk(x, y, a + 0.6 + rng.nextFloat() * 0.3, Math.floor(length * 0.55), 1, depth - 1);
        a -= 0.35;
      }
    }
    tips.push([Math.floor(x - Math.cos(a)), Math.floor(y - Math.sin(a))]);
  };
  for (let i = 0; i < count; i++) {
    const a = face + (count === 1 ? 0 : (i / (count - 1) - 0.5) * Math.min(3.2, 0.8 * count)) + (rng.nextFloat() - 0.5) * 0.3;
    const x0 = c + Math.cos(a) * bodyR * 0.55;
    const y0 = c + Math.sin(a) * bodyR * 0.55;
    const length = Math.max(4, Math.floor((frameR - bodyR * 0.55) * (0.8 + rng.nextFloat() * 0.3)));
    stalk(x0, y0, a + (rng.nextFloat() - 0.5) * 0.4, length, frameR > 14 ? 2 : 1, frameR > 20 ? 2 : 1);
  }
  // Emerald polyp lights at the tips (the reef's own glow).
  for (const [x, y] of tips) {
    out.set(x, y, palette.colour('eidu-ribbon', 4));
    if (frameR > 20) for (const [ox, oy] of [[-1, 0], [0, -1]] as const) if (out.alpha(x + ox, y + oy) > 0) out.set(x + ox, y + oy, palette.colour('eidu-ribbon', 3));
  }
}

/**
 * Chitin segments: the carapace in overlapping bands across a seeded axis. Each band is lit along its leading
 * ridge (fleck ramp), shaded toward its trailing seam (body tone 0), and a dark split runs along the back where
 * the creature pulled free. Only inside the silhouette, so the outline stays the shell's.
 */
function drawSegments(out: Raster, rng: SeededRandom, spec: AsteroidSpec, c: number, maxR: number, inside: (x: number, y: number) => boolean, palette: Palette): void {
  const top = palette.rampLength(spec.fleckRamp) - 1;
  const segments = spec.segments ?? 0;
  const axis = rng.nextFloat() * Math.PI;
  const ux = Math.cos(axis);
  const uy = Math.sin(axis);
  const band = (2 * maxR) / segments;
  const split = (rng.nextFloat() - 0.5) * maxR * 0.3;
  const interior = (x: number, y: number): boolean => inside(x, y) && inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1);
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) {
      if (!interior(x, y)) continue;
      const dx = x + 0.5 - c;
      const dy = y + 0.5 - c;
      const along = dx * ux + dy * uy;
      const across = -dx * uy + dy * ux;
      // Bands curve like a carapace: the segment line bows toward the head.
      const sv = (along + maxR + (across * across) / (maxR * 1.6)) / band;
      const f = sv - Math.floor(sv);
      if (f < 0.14) out.set(x, y, palette.colour(spec.fleckRamp, across < 0 ? Math.max(0, top - 1) : Math.max(0, top - 2)));
      else if (f > 0.86) out.set(x, y, palette.colour(spec.ramp, 0));
      // The moult split along the back.
      if (Math.abs(across - split - Math.sin(along / 3) * 0.8) < 0.7 && Math.abs(along) < maxR * 0.7) out.set(x, y, palette.colour('space-navy', 0));
    }
  }
}

/**
 * Relic inlays: Meridian works set into the stone. Each inlay runs straight along x or y, turns at a right
 * angle and ends in a square node; the run is the fleck ramp's middle tone, the nodes its brightest, a shadow
 * pixel below and right of each node on bigger rocks. Interior only.
 */
function drawInlays(out: Raster, rng: SeededRandom, spec: AsteroidSpec, c: number, maxR: number, inside: (x: number, y: number) => boolean, palette: Palette): void {
  const top = palette.rampLength(spec.fleckRamp) - 1;
  const interior = (x: number, y: number): boolean => inside(x, y) && inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1);
  const count = spec.inlays ?? 0;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  for (let i = 0; i < count; i++) {
    const a = rng.nextFloat() * Math.PI * 2;
    const d = Math.sqrt(rng.nextFloat()) * maxR * 0.55;
    let x = Math.round(c + Math.cos(a) * d);
    let y = Math.round(c + Math.sin(a) * d);
    if (!interior(x, y)) continue;
    let [dx, dy] = dirs[rng.nextInt(4)]!;
    const legs = [2 + rng.nextInt(Math.max(2, Math.floor(maxR / 3))), 2 + rng.nextInt(Math.max(2, Math.floor(maxR / 4)))];
    const node = (nx: number, ny: number): void => {
      if (!interior(nx, ny) || !interior(nx + 1, ny + 1)) return;
      out.set(nx, ny, palette.colour(spec.fleckRamp, top));
      if (maxR > 14) {
        out.set(nx + 1, ny, palette.colour(spec.fleckRamp, Math.max(0, top - 1)));
        out.set(nx, ny + 1, palette.colour(spec.fleckRamp, Math.max(0, top - 1)));
        out.set(nx + 1, ny + 1, palette.colour(spec.ramp, 0));
      }
    };
    node(x, y);
    for (const len of legs) {
      for (let k = 0; k < len; k++) {
        x += dx;
        y += dy;
        if (!interior(x, y)) break;
        out.set(x, y, palette.colour(spec.fleckRamp, Math.max(0, top - 2)));
      }
      [dx, dy] = dy === 0 ? [0, rng.nextInt(2) === 0 ? 1 : -1] : [rng.nextInt(2) === 0 ? 1 : -1, 0];
    }
    node(x, y);
  }
}

/**
 * Fractures: a jagged walk from near the rim toward the middle of the rock, cut to the body's darkest tone, with the
 * pixel above-left of each step raised a tone (the lip catching the light). Drawn into the tone map, so the rim
 * light and outline still come after; never on the outer rim, so the silhouette is the rock's.
 */
function crack(tone: Int8Array, rng: SeededRandom, count: number, n: number, c: number, maxR: number, inside: (x: number, y: number) => boolean): void {
  const interior = (x: number, y: number): boolean => inside(x, y) && inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1);
  for (let i = 0; i < count; i++) {
    const a0 = rng.nextFloat() * Math.PI * 2;
    let x = c + Math.cos(a0) * maxR * 0.72;
    let y = c + Math.sin(a0) * maxR * 0.72;
    let a = a0 + Math.PI + (rng.nextFloat() - 0.5) * 0.8;
    const length = Math.max(3, Math.floor(maxR * (0.55 + rng.nextFloat() * 0.35)));
    for (let k = 0; k < length; k++) {
      const px = Math.round(x);
      const py = Math.round(y);
      if (interior(px, py)) {
        tone[py * n + px] = 0;
        const lx = px - 1;
        const ly = py - 1;
        if (interior(lx, ly) && tone[ly * n + lx]! > 0) tone[ly * n + lx] = Math.min(4, tone[ly * n + lx]! + 1);
      }
      a += (rng.nextFloat() - 0.5) * 1.1;
      x += Math.cos(a);
      y += Math.sin(a);
    }
  }
}

/**
 * A frost cap: every body pixel past a wavy line across one end of the rock takes the cap ramp's tone of the same
 * brightness (the cap keeps the rock's planes and light), one tone lighter on the cap's own lit edge.
 */
function drawCap(out: Raster, rng: SeededRandom, spec: AsteroidSpec, ramp: string, c: number, maxR: number, inside: (x: number, y: number) => boolean, palette: Palette): void {
  const top = palette.rampLength(ramp) - 1;
  const bodyTop = palette.rampLength(spec.ramp) - 1;
  // The cap sits on the upper half of the rock, toward the light more often than not.
  const pole = -Math.PI / 2 + (rng.nextFloat() - 0.5) * 1.6;
  const ux = Math.cos(pole);
  const uy = Math.sin(pole);
  const phase = rng.nextFloat() * Math.PI * 2;
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) {
      if (!inside(x, y)) continue;
      const along = ((x + 0.5 - c) * ux + (y + 0.5 - c) * uy) / maxR;
      const across = ((x + 0.5 - c) * -uy + (y + 0.5 - c) * ux) / maxR;
      const line = 0.3 + Math.sin(across * 7 + phase) * 0.08;
      if (along < line) continue;
      // Which tone the rock had here, by matching its colour against its own ramp.
      const have = out.get(x, y);
      let t = 2;
      for (let k = 0; k <= bodyTop; k++) {
        const rc = palette.colour(spec.ramp, k);
        if (rc[0] === have[0] && rc[1] === have[1] && rc[2] === have[2]) t = k;
      }
      const edge = along < line + 0.07;
      out.set(x, y, palette.colour(ramp, Math.min(top, Math.max(1, Math.round((t * top) / Math.max(1, bodyTop))) + (edge ? 1 : 0))));
    }
  }
}

/**
 * A rich lode: long bright seams in the fleck ramp's two top tones from one side of the main lump across to the
 * other, a glint (a cross of the next tone) every few pixels. It reads at any zoom as "more of the resource here",
 * whatever the resource's own mark is.
 */
function drawLode(out: Raster, rng: SeededRandom, spec: AsteroidSpec, body: Body, inside: (x: number, y: number) => boolean, palette: Palette): void {
  const top = palette.rampLength(spec.fleckRamp) - 1;
  const interior = (x: number, y: number): boolean => inside(x, y) && inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1);
  for (let i = 0; i < (spec.lode ?? 0); i++) {
    const a0 = rng.nextFloat() * Math.PI * 2;
    let x = body.cx + Math.cos(a0) * body.r * 0.62;
    let y = body.cy + Math.sin(a0) * body.r * 0.62;
    let a = a0 + Math.PI + (rng.nextFloat() - 0.5) * 0.6;
    const length = Math.max(4, Math.floor(body.r * (1.0 + rng.nextFloat() * 0.4)));
    for (let k = 0; k < length; k++) {
      const px = Math.round(x);
      const py = Math.round(y);
      if (interior(px, py)) {
        out.set(px, py, palette.colour(spec.fleckRamp, k % 2 === 0 ? top : Math.max(0, top - 1)));
        // A second pixel thickens the seam on its shaded side (lower-right), one tone down.
        if (body.r > 10 && interior(px + 1, py + 1)) out.set(px + 1, py + 1, palette.colour(spec.fleckRamp, Math.max(0, top - 2)));
        if (k % 5 === 2) for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) if (interior(px + ox, py + oy)) out.set(px + ox, py + oy, palette.colour(spec.fleckRamp, Math.max(0, top - 1)));
      }
      a += (rng.nextFloat() - 0.5) * 0.5;
      x += Math.cos(a);
      y += Math.sin(a);
    }
  }
}
