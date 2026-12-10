import { z } from 'zod';
import type { BoostKind, BrakeKind, FlickerPattern, PlumeShape, RegistryDamage, RegistryEngine, RegistryPort } from '../../../src/render/asset-registry.ts';
import type { Palette } from './palette.ts';
import type { Raster } from './raster.ts';
import type { Anchor, SpriteRecipe } from './sprite-recipe.ts';

/**
 * Engine and damage looks per hull (M6-SHIP-FX-01). Render data only: nothing here changes a ship's stats.
 *
 * The rule (art/recipes/engines.json): a hull's manufacturer picks an engine style (plume shape, five palette
 * tones, flicker, boost and brake language); its size class picks the plume length; its own exhaust anchors are
 * the nozzles; a seed from its id varies length and flicker a little so no two hulls burn alike. A hull recipe may
 * override any of it in an `engine` block. Brake ports (retro jets, side vents, gills, wing flaps, a field emitter)
 * come from the recipe's explicit `ports`, else from the silhouette by the style's brake kind. The damage map
 * (scorch pixels per stage, lights, embers, leaks) is derived from the compiled pixels with the same seed.
 */

export const PLUME_SHAPES = ['cone', 'furnace', 'sooty', 'needle', 'seam', 'diamonds', 'beads', 'blocks', 'bubbles', 'motes', 'rings', 'ribbon', 'fork', 'wisp', 'prism'] as const;
export const FLICKERS = ['steady', 'flutter', 'sputter', 'pulse', 'shimmer'] as const;
export const BOOSTS = ['ring', 'diamond', 'sparkle', 'bubbles', 'flash', 'square'] as const;
export const BRAKES = ['retro', 'vents', 'gills', 'flaps', 'field'] as const;

const tone = z.tuple([z.string(), z.number().int().min(0).max(5)]);
const portSchema = z.strictObject({ x: z.number().int(), y: z.number().int(), dx: z.number().min(-1).max(1), dy: z.number().min(-1).max(1) });

export const engineStyleSchema = z.strictObject({
  note: z.string().min(1),
  shape: z.enum(PLUME_SHAPES),
  /** Five tones, fringe/smoke first, hottest last. */
  ramp: z.tuple([tone, tone, tone, tone, tone]),
  /** Nozzle aperture in pixels (even). */
  width: z.number().int().min(2).max(8),
  /** Plume length as a share of the size class's length. */
  length: z.number().min(0.3).max(2),
  flicker: z.enum(FLICKERS),
  flickerMs: z.number().int().min(30).max(400),
  idleGlow: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  boost: z.enum(BOOSTS),
  brake: z.enum(BRAKES),
  /** Vented gas when the hull is badly hurt (coolant, plasma, sap...). */
  gas: tone,
});

export const enginesFileSchema = z.strictObject({
  note: z.string(),
  approval: z.enum(['candidate', 'approved']),
  styles: z.record(z.string().regex(/^[a-z0-9-]+$/), engineStyleSchema),
  /** Manufacturer id to style id. */
  manufacturers: z.record(z.string(), z.string()),
  /** Fallback style for a hull with no (or an unknown) manufacturer. */
  fallback: z.string(),
  /** Full-throttle plume length in pixels by size class (the hull's largest side: S <= 40, M <= 64, H <= 100, C above). */
  classLength: z.strictObject({ S: z.number().int().positive(), M: z.number().int().positive(), H: z.number().int().positive(), C: z.number().int().positive() }),
  /** Extra nozzle width on heavy and capital hulls (pixels, even). */
  classWidth: z.strictObject({ S: z.number().int().min(0), M: z.number().int().min(0), H: z.number().int().min(0), C: z.number().int().min(0) }),
});
export type EnginesFile = z.infer<typeof enginesFileSchema>;

/** The optional `engine` block of a hull recipe: any field overrides the rule. */
export const engineOverrideSchema = z.strictObject({
  style: z.string().optional(),
  shape: z.enum(PLUME_SHAPES).optional(),
  width: z.number().int().min(2).max(8).optional(),
  /** Absolute full-throttle length in pixels. */
  length: z.number().int().min(3).max(60).optional(),
  flicker: z.enum(FLICKERS).optional(),
  flickerMs: z.number().int().min(30).max(400).optional(),
  idleGlow: z.union([z.literal(0), z.literal(1), z.literal(2)]).optional(),
  boost: z.enum(BOOSTS).optional(),
  brake: z.enum(BRAKES).optional(),
  /** Per exhaust anchor id: plume length scale (mismatched or auxiliary engines). */
  nozzleScale: z.record(z.string(), z.number().min(0.3).max(1.6)).optional(),
  /** Explicit brake ports (pivot-relative pixel edges, outward direction). */
  ports: z.array(portSchema).min(1).max(8).optional(),
  note: z.string().optional(),
});
export type EngineOverride = z.infer<typeof engineOverrideSchema>;

/** FNV-1a over the id: the seed for per-hull variation and the damage map. */
export function seedOf(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Small deterministic generator (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sizeClass(size: readonly [number, number] | readonly number[]): 'S' | 'M' | 'H' | 'C' {
  const m = Math.max(size[0]!, size[1]!);
  return m <= 40 ? 'S' : m <= 64 ? 'M' : m <= 100 ? 'H' : 'C';
}

const hexOf = (c: readonly number[]): string => '#' + c.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();

/** Where a colour sits in the palette (its first ramp), or null. */
function paletteIndex(palette: Palette): Map<string, { ramp: string; tone: number }> {
  const out = new Map<string, { ramp: string; tone: number }>();
  for (const [ramp, colours] of Object.entries(palette.data.ramps)) colours.forEach((c, tone) => out.has(c) || out.set(c, { ramp, tone }));
  return out;
}

/** The same ramp `steps` tones darker (clamped), so a scorch stays in the palette. */
export function darker(palette: Palette, index: Map<string, { ramp: string; tone: number }>, hex: string, steps: number): string {
  const at = index.get(hex);
  if (!at) return palette.data.ramps['space-navy']![1]!;
  return palette.data.ramps[at.ramp]![Math.max(0, at.tone - steps)]!;
}

/** Ramps whose top two tones read as lit glass, lamps and glow strips (the lights that flicker and go out). */
const LIGHT_RAMPS = ['coolant-teal', 'tessel-trace', 'meridian-seam', 'quor-violet', 'eidu-ribbon', 'thrum-glow', 'ool-mist'];

function opaque(r: Raster, x: number, y: number): boolean {
  return r.alpha(x, y) === 255;
}

/** Brake ports from the silhouette, by kind. Pivot-relative pixel edges; direction in ship space (north = -y). */
export function derivePorts(kind: BrakeKind, raster: Raster, pivot: readonly [number, number]): RegistryPort[] {
  let top = -1;
  let bottom = -1;
  for (let y = 0; y < raster.height; y++) {
    for (let x = 0; x < raster.width; x++) {
      if (!opaque(raster, x, y)) continue;
      if (top < 0) top = y;
      bottom = y;
    }
  }
  if (top < 0) return [];
  const span = Math.max(1, bottom - top);
  const extent = (y: number): [number, number] | null => {
    let l = -1;
    let r = -1;
    for (let x = 0; x < raster.width; x++) if (opaque(raster, x, y)) { if (l < 0) l = x; r = x; }
    return l < 0 ? null : [l, r];
  };
  const widest = (from: number, to: number): number => {
    let best = Math.round(top + span * from);
    let bw = -1;
    for (let y = Math.round(top + span * from); y <= Math.round(top + span * to); y++) {
      const e = extent(y);
      if (e && e[1] - e[0] > bw) {
        bw = e[1] - e[0];
        best = y;
      }
    }
    return best;
  };
  const sides = (y: number, dxOut: number, dy: number): RegistryPort[] => {
    const e = extent(y);
    if (!e) return [];
    return [
      { x: e[0] - pivot[0], y: y - pivot[1], dx: -dxOut, dy },
      { x: e[1] + 1 - pivot[0], y: y - pivot[1], dx: dxOut, dy },
    ];
  };
  if (kind === 'field') {
    const e = extent(top)!;
    return [{ x: Math.round((e[0] + e[1] + 1) / 2) - pivot[0], y: top - pivot[1], dx: 0, dy: -1 }];
  }
  if (kind === 'retro') return sides(widest(0.12, 0.34), 0.35, -0.94);
  if (kind === 'vents') return sides(widest(0.34, 0.62), 0.94, -0.34);
  if (kind === 'flaps') return sides(widest(0.2, 0.8), 0.5, -0.87);
  // Gills: three slits down each flank.
  return [0.36, 0.5, 0.64].flatMap((t) => sides(Math.round(top + span * t), 1, 0.05));
}

/** A burn's centre at stage 1: burnt through (space-navy), whatever the hull's ramp. */
const CHAR = 99;

/** Damage looks for one compiled ship sprite: scorch pixels per stage, lights, ember points and leaks. */
export function deriveDamage(id: string, raster: Raster, pivot: readonly [number, number], palette: Palette, gas: string): RegistryDamage {
  const index = paletteIndex(palette);
  const lightSet = new Set(LIGHT_RAMPS.flatMap((r) => palette.data.ramps[r]!.slice(-2)));
  const lights: [number, number, string][] = [];
  const interior: [number, number][] = [];
  for (let y = 0; y < raster.height; y++) {
    for (let x = 0; x < raster.width; x++) {
      if (!opaque(raster, x, y)) continue;
      const hex = hexOf(raster.get(x, y));
      if (lightSet.has(hex)) {
        lights.push([x, y, darker(palette, index, hex, 3)]);
        continue;
      }
      if (opaque(raster, x - 1, y) && opaque(raster, x + 1, y) && opaque(raster, x, y - 1) && opaque(raster, x, y + 1)) interior.push([x, y]);
    }
  }
  const random = rng(seedOf(id) ^ 0x9e3779b9);
  // One side takes the worst of it (the "damaged side"), so the hurt reads as a place, not noise.
  const side = random() < 0.5 ? -1 : 1;
  const onSide = interior.filter(([x]) => Math.sign(x + 0.5 - pivot[0]) === side);
  const area = interior.length + lights.length;
  const scorch = new Map<number, [number, number, number, string]>();
  const embers: [number, number][] = [];
  const mark = (stage: 1 | 2, x: number, y: number, steps: number): void => {
    if (!opaque(raster, x, y)) return;
    // A record per stage: stage 2 darkens whatever stage 1 left (or the pixel itself) once more.
    const key = y * raster.width + x;
    const prev = scorch.get(stage * 1e6 + key) ?? (stage === 2 ? scorch.get(1e6 + key) : undefined);
    const base = prev ? prev[3] : hexOf(raster.get(x, y));
    // `CHAR`: a burnt-through centre in space-navy, so a burn reads on dark hulls (rust, graphite) too.
    const colour = !prev && steps === CHAR ? palette.data.ramps['space-navy']![1]! : darker(palette, index, base, prev ? 1 : steps);
    scorch.set(stage * 1e6 + key, [x, y, stage, colour]);
  };
  // Burns: a charred centre (four tones down), a ring two tones down with a ragged edge, and on stage 2 a soot
  // streak trailing aft (south, the way the ship's own wake would drag it).
  // Stage 1 (M6-COMBAT-01b, owner: stronger, readable at phone scale): more burns, some two pixels across, charred
  // darker (a burnt-through navy centre, the ring three tones down, the edge two) and a short soot drag aft on the bigger ones.
  const burn = (stage: 1 | 2, pool: readonly [number, number][], count: number): void => {
    for (let i = 0; i < count && pool.length > 0; i++) {
      const [cx, cy] = pool[Math.floor(random() * pool.length)]!;
      const radius = stage === 1 ? 1 + (random() < 0.45 ? 1 : 0) : 1 + (random() < 0.6 ? 1 : 0);
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const d = Math.abs(dx) + Math.abs(dy);
          if (d > radius + (stage === 2 ? 1 : 0)) continue;
          if (d > 1 && random() < 0.4) continue;
          mark(stage, cx + dx, cy + dy, stage === 1 ? (d === 0 ? CHAR : d === 1 ? 3 : 2) : d === 0 ? 4 : d === 1 ? 2 : 1);
        }
      }
      if (stage === 1 && radius === 2) mark(stage, cx, cy + radius + 1, 2);
      if (stage === 2) for (let k = radius + 1; k <= radius + 2 + Math.floor(random() * 2); k++) mark(stage, cx, cy + k, 1);
      if (stage === 2 && embers.length < 4) embers.push([cx - pivot[0], cy - pivot[1]]);
    }
  };
  // Stage 1 favours the damaged side too, so the hurt starts where stage 2 will be worst.
  // M7-SHIP-SCALE-CAPITAL: past 30 burns (about 13,500 px of hull) the count grows with the area again, so the redrawn
  // capitals keep the same share of scorch; every hull smaller than that is unchanged.
  const stageOne = Math.max(5, Math.min(30, Math.round(area / 60)), Math.round(area / 450));
  burn(1, onSide.length > 0 ? onSide : interior, Math.ceil(stageOne * 0.6));
  burn(1, interior, Math.floor(stageOne * 0.4));
  // Stage 2 darkens every stage 1 mark once more, then burns on top: always stronger than stage 1.
  for (const [x, y, s] of [...scorch.values()]) if (s === 1) mark(2, x, y, 1);
  burn(2, onSide.length > 0 && random() < 0.75 ? onSide : interior, Math.max(4, Math.min(20, Math.round(area / 110))));
  burn(2, interior, Math.max(1, Math.min(6, Math.round(area / 400))));
  // Leaks: the damaged side's edge at two heights, venting outward.
  const leaks: [number, number, number, number][] = [];
  for (const t of [0.4, 0.65]) {
    const y = Math.round(raster.height * t);
    let edge = -1;
    if (side < 0) {
      for (let x = 0; x < raster.width; x++) if (opaque(raster, x, y)) { edge = x; break; }
    } else {
      for (let x = raster.width - 1; x >= 0; x--) if (opaque(raster, x, y)) { edge = x + 1; break; }
    }
    if (edge >= 0) leaks.push([edge - pivot[0], y - pivot[1], side, t < 0.5 ? -0.2 : 0.25]);
  }
  // Stage 1 first, then stage 2 (so a pixel burnt at both stages darkens twice in order).
  const ordered = [...scorch.values()].sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
  const smoke: [string, string] = [palette.data.ramps['steel']![1]!, palette.data.ramps['steel']![2]!];
  const table: string[] = [];
  const ci = (hex: string): number => {
    const i = table.indexOf(hex);
    if (i >= 0) return i;
    table.push(hex);
    return table.length - 1;
  };
  const scorchText = ordered.map(([x, y, s, c]) => `${x},${y},${s},${ci(c)}`).join(';');
  const lightText = lights.slice(0, 240).map(([x, y, c]) => `${x},${y},${ci(c)}`).join(';');
  return { colours: table, scorch: scorchText, lights: lightText, embers, leaks, gas, smoke };
}

/** Resolve one hull's engine profile from the rule table and its recipe. Errors go to `errors`. */
export function resolveEngine(
  hull: SpriteRecipe,
  anchors: readonly Anchor[],
  raster: Raster,
  pivot: readonly [number, number],
  engines: EnginesFile,
  palette: Palette,
  errors: string[],
): RegistryEngine | null {
  const over: EngineOverride = (hull as SpriteRecipe & { engine?: EngineOverride }).engine ?? {};
  const styleId = over.style ?? (hull.manufacturer ? engines.manufacturers[hull.manufacturer] : undefined) ?? engines.fallback;
  const style = engines.styles[styleId];
  if (!style) {
    errors.push(`${hull.id}: unknown engine style "${styleId}"`);
    return null;
  }
  const colours = style.ramp.map(([ramp, t]) => {
    const r = palette.data.ramps[ramp];
    if (!r || t >= r.length) {
      errors.push(`${hull.id}: engine style ${styleId} uses ${ramp}:${t}, not in the palette`);
      return '#000000';
    }
    return r[t]!;
  }) as [string, string, string, string, string];
  const exhausts = anchors.filter((a) => a.type === 'exhaust');
  if (exhausts.length === 0) errors.push(`${hull.id}: no exhaust anchors for its nozzles`);
  for (const id of Object.keys(over.nozzleScale ?? {})) if (!exhausts.some((a) => a.id === id)) errors.push(`${hull.id}: engine.nozzleScale names ${id}, not an exhaust anchor`);
  const seed = seedOf(hull.id);
  const random = rng(seed);
  const cls = sizeClass(hull.size);
  const jitter = 0.88 + random() * 0.24;
  const length = over.length ?? Math.max(4, Math.round(engines.classLength[cls] * style.length * jitter));
  const width = over.width ?? Math.min(8, style.width + engines.classWidth[cls]);
  if (width % 2 !== 0) errors.push(`${hull.id}: engine width ${width} must be even (nozzles sit on pixel edges)`);
  // A centreline nozzle among others is the main drive; the rest are a little shorter.
  const centre = exhausts.some((a) => Math.abs(a.x) <= 1) && exhausts.length > 1;
  // An explicit nozzleScale replaces the rule: unnamed nozzles then burn at full length.
  const nozzles = exhausts.map((a) => ({ x: a.x, y: a.y, scale: over.nozzleScale ? (over.nozzleScale[a.id] ?? 1) : centre ? (Math.abs(a.x) <= 1 ? 1.15 : 0.85) : 1 }));
  const brake = over.brake ?? style.brake;
  const ports = over.ports ?? derivePorts(brake, raster, pivot);
  if (ports.length === 0) errors.push(`${hull.id}: no brake ports`);
  for (const p of ports) {
    const px = pivot[0] + p.x;
    const py = pivot[1] + p.y;
    if (px < -2 || py < -2 || px > raster.width + 2 || py > raster.height + 2) errors.push(`${hull.id}: brake port (${p.x}, ${p.y}) is outside the sprite`);
  }
  // The panel that opens: the hull's own colour just inside the port, a shade down.
  const index = paletteIndex(palette);
  const inside = ports[0] ? raster.get(Math.max(0, Math.min(raster.width - 1, pivot[0] + ports[0].x - (ports[0].dx > 0 ? 1 : 0))), Math.max(0, Math.min(raster.height - 1, pivot[1] + ports[0].y))) : [0, 0, 0, 0];
  const panel = inside[3] === 255 ? darker(palette, index, hexOf(inside), 1) : palette.data.ramps['steel']![1]!;
  const flickerMs = over.flickerMs ?? Math.round(style.flickerMs * (0.85 + random() * 0.3));
  return {
    style: styleId,
    shape: (over.shape ?? style.shape) as PlumeShape,
    colours,
    width,
    length,
    nozzles,
    flicker: (over.flicker ?? style.flicker) as FlickerPattern,
    flickerMs,
    idleGlow: over.idleGlow ?? style.idleGlow,
    seed,
    boost: (over.boost ?? style.boost) as BoostKind,
    brake: { kind: brake, ports, panel },
  };
}

export function gasColour(engines: EnginesFile, styleId: string, palette: Palette): string {
  const style = engines.styles[styleId] ?? engines.styles[engines.fallback]!;
  const [ramp, t] = style.gas;
  return palette.data.ramps[ramp]?.[t] ?? palette.data.ramps['steel']![3]!;
}
