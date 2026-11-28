import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { z } from 'zod';
import type { AssetRegistry, RegistryBackgroundLayer, RegistrySprite } from '../../../src/render/asset-registry.ts';
import { generateAsteroid } from './asteroid.ts';
import { packAtlas } from './atlas.ts';
import { generateDerelicts, generateDustTile, generateSkyBody, generateStarTile, generateStaticTile } from './background.ts';
import { skyWindow, type SkyBodySpec } from '../../../src/render/sky-body.ts';
import { composeLoadout, loadoutFileSchema, validateLoadout, type CompiledSprite } from './composite.ts';
import { Palette } from './palette.ts';
import type { Raster } from './raster.ts';
import { rasterizeRecipe, spriteRecipeSchema, validateRecipe, type SpriteRecipe } from './sprite-recipe.ts';

export const REPO_ROOT = resolve(import.meta.dirname, '../../..');
export const ART_ROOT = join(REPO_ROOT, 'art');

const approval = z.enum(['candidate', 'approved']);

const asteroidFileSchema = z.strictObject({
  note: z.string(),
  approval,
  asteroids: z.array(
    z.strictObject({
      id: z.string().regex(/^asteroid\.[a-z0-9-]+\.[a-z0-9-]+$/),
      seed: z.number().int(),
      size: z.number().int().min(12).max(128),
      vertices: z.number().int().min(5).max(24),
      facets: z.number().int().min(2).max(64),
      craters: z.number().int().min(0).max(24),
      oreFlecks: z.number().int().min(0).max(24),
      crystals: z.number().int().min(0).max(12).optional(),
      ramp: z.string(),
      fleckRamp: z.string(),
    }),
  ),
});

const layerBase = { id: z.string().regex(/^bg\.[a-z0-9-]+\.[a-z0-9-]+$/), seed: z.number().int(), parallax: z.number().min(0).max(0.5) };
/** Body centre as a fraction of the view; big bodies may sit mostly off screen. */
const screenAnchor = z.tuple([z.number().min(-1).max(3), z.number().min(-1).max(3)]);
const tone = z.strictObject({ ramp: z.string(), tone: z.number().int().min(0) });
const skyLight = z.strictObject({ azimuth: z.number().min(-360).max(360), elevation: z.number().min(-89).max(89), sway: z.number().min(0).max(45), period: z.number().min(0) });
const skyCommon = {
  ...layerBase,
  radius: z.number().int().min(4).max(400),
  screenAnchor,
  /** [x, y, w, h], x and y relative to the body centre. */
  crop: z.tuple([z.number().int(), z.number().int(), z.number().int().min(1), z.number().int().min(1)]).optional(),
  drift: z.strictObject({ amplitude: z.tuple([z.number(), z.number()]), period: z.number().positive() }).optional(),
};
const DEFAULT_LIGHT = { azimuth: -135, elevation: 30, sway: 7, period: 300 };
const backgroundSchema = z.strictObject({
  id: z.string().regex(/^background\.[a-z0-9-]+\.[a-z0-9-]+$/),
  approval,
  description: z.string().min(1),
  backdropColour: tone,
  layers: z.array(
    z.discriminatedUnion('generator', [
      z.strictObject({ ...layerBase, generator: z.literal('stars'), size: z.number().int().min(64).max(1024), count: z.number().int().min(0), bright: z.number().int().min(0) }),
      z.strictObject({ ...layerBase, generator: z.literal('dust'), size: z.number().int().min(64).max(1024), accent: z.string().default('industrial-ochre'), base: z.string().default('space-navy') }),
      z.strictObject({
        ...skyCommon, generator: z.literal('giant'), ramp: z.string(), maxTone: z.number().int().min(1).max(5), night: tone,
        storms: z.string().optional(), aurora: z.string().optional(), atmosphere: z.strictObject({ ramp: z.string(), halo: z.number().int().min(0), limb: z.number().int().min(0) }),
        ring: z.strictObject({ inner: z.number().min(1.05).max(3), outer: z.number().min(1.1).max(3), ramp: z.string(), gaps: z.number().int().min(0).max(6) }).optional(),
        roll: z.number().min(-90).max(90), pitch: z.number().min(1).max(60), light: skyLight.optional(), spin: z.number().min(0).max(8),
      }),
      z.strictObject({
        ...skyCommon, generator: z.literal('moon'), ramp: z.string(), maxTone: z.number().int().min(1).max(5), night: tone, craters: z.number().int().min(0).max(16),
        molten: z.string().optional(), roll: z.number().min(-90).max(90), pitch: z.number().min(0).max(60), light: skyLight.optional(), spin: z.number().min(0).max(8),
      }),
      z.strictObject({ ...skyCommon, generator: z.literal('sun'), ramp: z.string(), corona: z.number().min(1.2).max(4), spikes: z.number().min(0).max(5), spin: z.number().min(0).max(8) }),
      z.strictObject({ ...layerBase, generator: z.literal('static'), size: z.number().int().min(64).max(1024), ramp: z.string() }),
      z.strictObject({ ...layerBase, generator: z.literal('derelicts'), kind: z.enum(['arches', 'antennae']), width: z.number().int().min(32).max(512), height: z.number().int().min(16).max(256), ramp: z.string(), screenAnchor }),
    ]),
  ),
});
type BackgroundLayer = z.infer<typeof backgroundSchema>['layers'][number];

/** Resolve a sky-body recipe layer into the runtime spec: ramp names become palette colours. */
function skySpec(layer: BackgroundLayer, palette: Palette): SkyBodySpec | null {
  const ramp = (name: string): string[] => palette.data.ramps[name] ?? (() => { throw new Error(`${layer.id}: unknown palette ramp "${name}"`); })();
  const hex = (t: { ramp: string; tone: number }): string => { const r = ramp(t.ramp); return r[Math.min(r.length - 1, t.tone)]!; };
  const crop = 'crop' in layer && layer.crop ? layer.crop : null;
  if (layer.generator === 'giant') {
    const atmo = ramp(layer.atmosphere.ramp);
    return {
      kind: 'giant', seed: layer.seed, radius: layer.radius, ramp: ramp(layer.ramp), maxTone: layer.maxTone, night: hex(layer.night),
      storms: layer.storms ? ramp(layer.storms) : null, aurora: layer.aurora ? ramp(layer.aurora) : null,
      atmosphere: [atmo[Math.min(atmo.length - 1, layer.atmosphere.halo)]!, atmo[Math.min(atmo.length - 1, layer.atmosphere.limb)]!],
      ring: layer.ring ? { inner: layer.ring.inner, outer: layer.ring.outer, ramp: ramp(layer.ring.ramp), gaps: layer.ring.gaps } : null,
      roll: layer.roll, pitch: layer.pitch, light: layer.light ?? DEFAULT_LIGHT, spin: layer.spin, crop,
    };
  }
  if (layer.generator === 'moon') {
    return {
      kind: 'moon', seed: layer.seed, radius: layer.radius, ramp: ramp(layer.ramp), maxTone: layer.maxTone, night: hex(layer.night), craters: layer.craters,
      molten: layer.molten ? ramp(layer.molten) : null, roll: layer.roll, pitch: layer.pitch, light: layer.light ?? DEFAULT_LIGHT, spin: layer.spin, crop,
    };
  }
  if (layer.generator === 'sun') return { kind: 'sun', seed: layer.seed, radius: layer.radius, ramp: ramp(layer.ramp), corona: layer.corona, spikes: layer.spikes, spin: layer.spin, crop };
  return null;
}

export interface ArtBuild {
  readonly palette: Palette;
  readonly recipes: ReadonlyMap<string, SpriteRecipe>;
  /** Every atlas sprite (recipes, composites, asteroids) keyed by id. */
  readonly sprites: ReadonlyMap<string, CompiledSprite & { approval: 'candidate' | 'approved' }>;
  readonly loadoutIds: readonly string[];
  /** Output files relative to the runtime asset directory. */
  readonly images: ReadonlyMap<string, Raster>;
  readonly json: ReadonlyMap<string, unknown>;
  /** Stable content hashes of every output, keyed by id. */
  readonly hashes: Readonly<Record<string, string>>;
  readonly errors: readonly string[];
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function listJson(dir: string): string[] {
  return readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => join(dir, f));
}

function toHex(c: readonly number[]): string {
  return '#' + c.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** Compile all approved/candidate art sources in memory. No network, no writes. */
export function buildArt(): ArtBuild {
  const errors: string[] = [];
  const palette = Palette.load(join(ART_ROOT, 'style/palette.json'));

  const recipes = new Map<string, SpriteRecipe>();
  for (const dir of ['hulls', 'kits', 'fx', 'stations', 'buildings', 'drones']) {
    for (const file of listJson(join(ART_ROOT, 'recipes', dir))) {
      const parsed = spriteRecipeSchema.safeParse(readJson(file));
      if (!parsed.success) {
        errors.push(`${file}: ${parsed.error.message}`);
        continue;
      }
      const recipe = parsed.data;
      if (recipes.has(recipe.id)) errors.push(`duplicate recipe id ${recipe.id}`);
      const expectedKind = dir === 'hulls' ? 'hull' : dir === 'kits' ? 'kit' : dir === 'stations' ? 'station' : dir === 'buildings' ? 'building' : dir === 'drones' ? 'drone' : 'fx';
      if (recipe.kind !== expectedKind) errors.push(`${recipe.id}: kind ${recipe.kind} does not belong in recipes/${dir}`);
      errors.push(...validateRecipe(recipe, palette));
      recipes.set(recipe.id, recipe);
    }
  }

  const loadouts = listJson(join(ART_ROOT, 'recipes/loadouts')).flatMap((f) => loadoutFileSchema.parse(readJson(f)).loadouts);
  const loadoutIdSet = new Set<string>();
  for (const l of loadouts) {
    if (loadoutIdSet.has(l.id)) errors.push(`duplicate loadout id ${l.id}`);
    loadoutIdSet.add(l.id);
  }
  const asteroidFile = asteroidFileSchema.parse(readJson(join(ART_ROOT, 'recipes/asteroids.json')));
  const backgrounds = listJson(join(ART_ROOT, 'recipes/backgrounds')).map((f) => backgroundSchema.parse(readJson(f)));
  for (const l of loadouts) errors.push(...validateLoadout(l, recipes));

  const sprites = new Map<string, CompiledSprite & { approval: 'candidate' | 'approved' }>();
  const images = new Map<string, Raster>();
  const json = new Map<string, unknown>();
  const hashes: Record<string, string> = {};
  if (errors.length > 0) return { palette, recipes, sprites, loadoutIds: [], images, json, hashes, errors };

  const add = (s: CompiledSprite, state: 'candidate' | 'approved'): void => {
    if (sprites.has(s.id)) errors.push(`duplicate sprite id ${s.id}`);
    sprites.set(s.id, { ...s, approval: state });
  };
  for (const recipe of recipes.values()) {
    add({ id: recipe.id, raster: rasterizeRecipe(recipe, palette), pivot: recipe.pivot, anchors: recipe.anchors, collisionRadius: recipe.collisionRadius }, recipe.approval);
  }
  for (const l of loadouts) {
    const parts = [l.hull, ...l.mounts.map((m) => m.kit)].map((id) => recipes.get(id)!);
    add(composeLoadout(l, recipes, palette), parts.every((p) => p.approval === 'approved') ? 'approved' : 'candidate');
  }
  for (const spec of asteroidFile.asteroids) {
    add({ id: spec.id, raster: generateAsteroid(spec, palette), pivot: [spec.size / 2, spec.size / 2], anchors: [] }, asteroidFile.approval);
  }

  // Style gates that apply to every atlas sprite.
  const allowed = palette.allColours();
  for (const s of sprites.values()) {
    if (s.raster.hasPartialAlpha()) errors.push(`${s.id}: partial alpha is not allowed on hard-pixel sprites`);
    for (const c of s.raster.colours()) if (!allowed.has(c)) errors.push(`${s.id}: colour ${c} is not in ${palette.data.id}`);
  }

  const atlas = packAtlas([...sprites.values()].map((s) => ({ id: s.id, raster: s.raster })));
  images.set('sprites.png', atlas.raster);
  json.set('sprites.json', {
    frames: Object.fromEntries(
      atlas.frames.map((f) => [f.id, { frame: { x: f.x, y: f.y, w: f.w, h: f.h }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: f.w, h: f.h }, sourceSize: { w: f.w, h: f.h } }]),
    ),
    meta: { image: 'sprites.png', format: 'RGBA8888', size: { w: atlas.raster.width, h: atlas.raster.height }, scale: '1' },
  });

  const registrySprites: Record<string, RegistrySprite> = {};
  for (const id of [...sprites.keys()].sort()) {
    const s = sprites.get(id)!;
    hashes[id] = s.raster.hash();
    const hullRecipe = recipes.get(loadouts.find((l) => l.id === id)?.hull ?? id);
    const hullMeta = hullRecipe?.kind === 'hull' ? hullRecipe : undefined;
    if (hullMeta?.exhaustFx) for (const n of [0, 1, 2]) if (!recipes.has(`${hullMeta.exhaustFx}-${n}`)) errors.push(`${hullMeta.id}: missing plume frame ${hullMeta.exhaustFx}-${n}`);
    registrySprites[id] = {
      size: [s.raster.width, s.raster.height],
      pivot: s.pivot,
      anchors: s.anchors,
      ...(s.collisionRadius !== undefined ? { collisionRadius: s.collisionRadius } : {}),
      ...(hullMeta ? { hull: hullMeta.id, exhaustFx: hullMeta.exhaustFx ?? 'fx.exhaust.small', ...(hullMeta.manufacturer ? { manufacturer: hullMeta.manufacturer } : {}), ...(hullMeta.species ? { species: hullMeta.species } : {}), description: hullMeta.description } : {}),
      approval: s.approval,
      hash: hashes[id],
    };
  }
  hashes['atlas.sprites'] = atlas.raster.hash();

  const registryBackgrounds: AssetRegistry['backgrounds'] = Object.fromEntries(
    backgrounds.map((bg) => {
      const layers: RegistryBackgroundLayer[] = bg.layers.map((layer) => {
        const sky = skySpec(layer, palette);
        const raster =
          layer.generator === 'stars' ? generateStarTile(layer.seed, layer.size, layer.count, layer.bright, palette)
          : layer.generator === 'dust' ? generateDustTile(layer.seed, layer.size, palette, layer.accent, layer.base)
          : layer.generator === 'static' ? generateStaticTile(layer.seed, layer.size, palette, layer.ramp)
          : layer.generator === 'derelicts' ? generateDerelicts(layer.seed, layer.width, layer.height, palette, layer.ramp, layer.kind)
          : generateSkyBody(sky!);
        const landmark = sky !== null || layer.generator === 'derelicts';
        const file = `bg/${layer.id.replace(/^bg\./, '').replaceAll('.', '-')}.png`;
        images.set(file, raster);
        hashes[layer.id] = raster.hash();
        if (raster.hasPartialAlpha()) errors.push(`${layer.id}: partial alpha is not allowed`);
        for (const c of raster.colours()) if (!allowed.has(c)) errors.push(`${layer.id}: colour ${c} is not in ${palette.data.id}`);
        // A sky body is positioned by its centre, which a crop moves off the middle of the image.
        const win = sky ? skyWindow(sky) : null;
        return {
          id: layer.id,
          file,
          kind: landmark ? 'landmark' : 'tile',
          size: [raster.width, raster.height],
          parallax: layer.parallax,
          ...('screenAnchor' in layer ? { screenAnchor: layer.screenAnchor } : {}),
          ...(sky && win ? { sky, origin: [(win.box.cx - win.x) / win.w, (win.box.cy - win.y) / win.h] as const } : {}),
          ...('drift' in layer && layer.drift ? { drift: layer.drift } : {}),
          hash: hashes[layer.id]!,
        };
      });
      return [bg.id, { id: bg.id, approval: bg.approval, backdropColour: toHex(palette.colour(bg.backdropColour.ramp, bg.backdropColour.tone)), layers }];
    }),
  );

  const registry: AssetRegistry = {
    registryVersion: 1,
    palette: `${palette.data.id}@${palette.data.version}`,
    atlas: { image: 'sprites.png', data: 'sprites.json', size: [atlas.raster.width, atlas.raster.height], hash: hashes['atlas.sprites'] },
    sprites: registrySprites,
    backgrounds: registryBackgrounds,
  };
  json.set('registry.json', registry);

  return { palette, recipes, sprites, loadoutIds: loadouts.map((l) => l.id), images, json, hashes, errors };
}

export const EXPECTED_HASHES_PATH = join(ART_ROOT, 'recipes/expected-hashes.json');

/** Compare build hashes with the tracked expectation; returns human-readable drift lines. */
export function hashDrift(hashes: Readonly<Record<string, string>>): string[] {
  let expected: Record<string, string>;
  try {
    expected = z.record(z.string(), z.string()).parse(readJson(EXPECTED_HASHES_PATH));
  } catch {
    return ['art/recipes/expected-hashes.json is missing or invalid; run `npm run art:compile -- --update-hashes`'];
  }
  const drift: string[] = [];
  for (const id of new Set([...Object.keys(expected), ...Object.keys(hashes)])) {
    if (!(id in hashes)) drift.push(`${id}: expected but no longer produced`);
    else if (!(id in expected)) drift.push(`${id}: produced but has no expected hash`);
    else if (expected[id] !== hashes[id]) drift.push(`${id}: pixels changed`);
  }
  return drift.sort();
}
