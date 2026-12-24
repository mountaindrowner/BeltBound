import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import type { AssetRegistry, RegistryBackgroundLayer, RegistryFont, RegistryImage, RegistrySprite } from '../../../src/render/asset-registry.ts';
import { generateAsteroid } from './asteroid.ts';
import { atlasPageFile, groupAtlasPages, packAtlas, packAtlasPage, packAtlasPages, type AtlasResult } from './atlas.ts';
import { generateDerelicts, generateDustTile, generateSkyBody, generateStarTile, generateStaticTile } from './background.ts';
import { generateLanesTile, generateOrbitalWorks } from './orbital-works.ts';
import { generateSanctumGlimpse } from './sanctum-glimpse.ts';
import { drawNinthInterior } from './scene-ninth.ts';
import { archivistImages } from './machine-portrait.ts';
import { decalOfCut, drawDecals } from '../decals.ts';
import { generateOpalTile, generateShardTile } from './comet-sky.ts';
import { generateMonolithHorizon, generateReefHorizon, generateRibbonTile, generateSporeTile } from './nacre-sky.ts';
import { skyWindow, type SkyBodySpec } from '../../../src/render/sky-body.ts';
import { composeLoadout, loadoutFileSchema, validateLoadout, type CompiledSprite } from './composite.ts';
import { Palette } from './palette.ts';
import { Raster } from './raster.ts';
import { deriveDamage, enginesFileSchema, gasColour, resolveEngine } from './engine-profile.ts';
import { rasterizeRecipe, spriteRecipeSchema, validateRecipe, type SpriteRecipe } from './sprite-recipe.ts';
import { paletteSlots, rampTable, spriteLamps, spriteLight, spriteLightFromNormal, type LightKind } from './sprite-light.ts';
import { animFileSchema } from './anim-schema.ts';
import { kitPartRecipes } from './kit-parts.ts';
import { buildShipAnim } from './ship-anim.ts';
import { signatureMagic } from './magitech.ts';
import { buildShipLife, readLifeManifests, type LifeBuild } from './ship-life.ts';
import { readTalkFrames, talkFrameBase, talkFrameProblems } from './talk-frames.ts';
import { deriveMotionLayer, MOTION_LAYERS, motionLayerId, type PaintedScene } from '../../../src/render/painted-motion.ts';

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
      veins: z.number().int().min(0).max(12).optional(),
      pockets: z.number().int().min(0).max(12).optional(),
      vents: z.number().int().min(0).max(12).optional(),
      fronds: z.number().int().min(0).max(8).optional(),
      segments: z.number().int().min(0).max(12).optional(),
      inlays: z.number().int().min(0).max(12).optional(),
      seams: z.number().int().min(0).max(6).optional(),
      stretch: z.number().min(1).max(2).optional(),
      cracks: z.number().int().min(0).max(8).optional(),
      lobes: z.number().int().min(2).max(4).optional(),
      cap: z.string().optional(),
      lode: z.number().int().min(0).max(6).optional(),
      ramp: z.string(),
      fleckRamp: z.string(),
      /** The atlas page (M8-WORLD-RED: page 0 is full; later rocks go on page 1). Its forms and rich versions share it. */
      atlasPage: z.number().int().min(0).max(3).optional(),
    }),
  ),
  /**
   * The look grammar (M6-WORLD-01, docs/design/world-edges-and-rocks.md): every listed family's three sizes get two
   * more forms (ids `-b`, `-c`: seed and form parameters from `forms`) and a rich version of all three forms (`-rich`,
   * `-b-rich`, `-c-rich`: the same silhouette with more of the resource's mark and a bright lode).
   */
  looks: z.strictObject({
    note: z.string(),
    forms: z.record(z.string().regex(/^[a-z]+$/), z.strictObject({ seedOffset: z.number().int(), stretch: z.number().min(1).max(2).optional(), cracks: z.number().int().min(0).max(8).optional(), lobes: z.number().int().min(2).max(4).optional(), cap: z.string().optional() })),
    rich: z.strictObject({ flecksPercent: z.number().int().min(100).max(400), featuresPercent: z.number().int().min(100).max(300), lodePer38px: z.number().min(0.5).max(4) }),
    families: z.record(z.string().regex(/^asteroid\.[a-z0-9-]+$/), z.tuple([z.string(), z.string()])),
  }),
});
type AsteroidFile = z.infer<typeof asteroidFileSchema>;
type AsteroidEntry = AsteroidFile['asteroids'][number];
/** The size classes every look comes in (the domain's ASTEROID_KINDS). */
const ROCK_SIZES = ['small', 'medium', 'large'] as const;
const FEATURES = ['crystals', 'veins', 'pockets', 'vents', 'fronds', 'inlays', 'seams'] as const;

/** Expand the look grammar into explicit specs: the authored base rocks, then each family's forms and rich versions. */
export function expandAsteroidLooks(file: AsteroidFile, errors: string[]): AsteroidEntry[] {
  const out: AsteroidEntry[] = [...file.asteroids];
  const byId = new Map(file.asteroids.map((a) => [a.id, a]));
  const { forms, rich, families } = file.looks;
  const richOf = (a: AsteroidEntry, id: string): AsteroidEntry => {
    const more: Partial<Record<(typeof FEATURES)[number], number>> = {};
    for (const f of FEATURES) if ((a[f] ?? 0) > 0) more[f] = Math.min(12, Math.ceil((a[f]! * rich.featuresPercent) / 100));
    return { ...a, ...more, id, oreFlecks: Math.min(24, Math.ceil(((a.oreFlecks + 1) * rich.flecksPercent) / 100)), lode: Math.max(1, Math.round((rich.lodePer38px * a.size) / 38)) };
  };
  for (const [family, names] of Object.entries(families)) {
    for (const size of ROCK_SIZES) {
      const base = byId.get(`${family}.${size}`);
      if (!base) {
        errors.push(`asteroid looks: ${family} has no ${size} base rock`);
        continue;
      }
      out.push(richOf(base, `${base.id}-rich`));
      for (const [k, name] of names.entries()) {
        const form = forms[name];
        if (!form) {
          errors.push(`asteroid looks: ${family} uses unknown form ${name}`);
          continue;
        }
        const letter = k === 0 ? 'b' : 'c';
        const { seedOffset, ...shape } = form;
        const spec: AsteroidEntry = { ...base, ...shape, id: `${base.id}-${letter}`, seed: base.seed + seedOffset };
        out.push(spec, richOf(spec, `${spec.id}-rich`));
      }
    }
  }
  return out;
}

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
  /** The sector's star (M6-ART-LIGHT-01): screen direction toward it (degrees, y down) and how strongly it lights the sprites. */
  light: z.strictObject({ azimuth: z.number().min(-180).max(180), strength: z.number().min(0).max(1) }),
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
        /** Cloud deck (M6-ART-LIGHT-01); every giant has one unless `cover` is 0. */
        clouds: z.strictObject({ cover: z.number().min(0).max(0.8), drift: z.number().min(0).max(4) }).default({ cover: 0.22, drift: 1.6 }),
      }),
      z.strictObject({
        ...skyCommon, generator: z.literal('moon'), ramp: z.string(), maxTone: z.number().int().min(1).max(5), night: tone, craters: z.number().int().min(0).max(16),
        molten: z.string().optional(), roll: z.number().min(-90).max(90), pitch: z.number().min(0).max(60), light: skyLight.optional(), spin: z.number().min(0).max(8),
      }),
      z.strictObject({ ...skyCommon, generator: z.literal('sun'), ramp: z.string(), corona: z.number().min(1.2).max(4), spikes: z.number().min(0).max(5), spin: z.number().min(0).max(8) }),
      z.strictObject({
        ...skyCommon, generator: z.literal('comet'), nucleus: z.number().min(0.05).max(0.9), ramp: z.string(), maxTone: z.number().int().min(1).max(5), night: tone,
        coma: z.string(), ion: z.string(), angle: z.number().min(-360).max(360), length: z.number().min(1).max(12), spread: z.number().min(0).max(40), bend: z.number().min(-30).max(30),
        light: skyLight.optional(), spin: z.number().min(0).max(20), density: z.number().min(0.5).max(3).default(1),
      }),
      z.strictObject({
        ...skyCommon, generator: z.literal('leviathan'), ramp: z.string(), maxTone: z.number().int().min(1).max(4), night: tone, lights: z.string(),
        heading: z.number().min(-360).max(360), swim: z.number().min(0).max(0.15), light: skyLight.optional(), spin: z.number().min(0).max(40),
      }),
      z.strictObject({ ...layerBase, generator: z.literal('static'), size: z.number().int().min(64).max(1024), ramp: z.string() }),
      z.strictObject({ ...layerBase, generator: z.literal('spores'), size: z.number().int().min(64).max(1024), count: z.number().int().min(1).max(600), ramp: z.string() }),
      z.strictObject({ ...layerBase, generator: z.literal('ribbon'), size: z.number().int().min(64).max(1024), ramp: z.string(), accent: z.string(), width: z.number().min(2).max(64) }),
      z.strictObject({ ...layerBase, generator: z.literal('monoliths'), width: z.number().int().min(32).max(1024), height: z.number().int().min(16).max(256), foot: z.number().int().min(0).max(256).default(0), ramp: z.string(), accent: z.string(), screenAnchor }),
      z.strictObject({ ...layerBase, generator: z.literal('reef'), width: z.number().int().min(32).max(1024), height: z.number().int().min(16).max(256), foot: z.number().int().min(0).max(256).default(0), ramp: z.string(), accent: z.string(), screenAnchor }),
      z.strictObject({ ...layerBase, generator: z.literal('derelicts'), kind: z.enum(['arches', 'antennae', 'skyline', 'arrays']), width: z.number().int().min(32).max(512), height: z.number().int().min(16).max(256), ramp: z.string(), screenAnchor }),
      /** A sigil sanctum seen far off in another sector's sky (M7-SANCTUM-01). */
      z.strictObject({ ...layerBase, generator: z.literal('sanctum'), radius: z.number().int().min(6).max(40), ramp: z.string(), rock: z.string(), screenAnchor }),
      z.strictObject({ ...layerBase, generator: z.literal('shards'), size: z.number().int().min(64).max(1024), count: z.number().int().min(1).max(400), ramp: z.string() }),
      z.strictObject({ ...layerBase, generator: z.literal('opal'), size: z.number().int().min(64).max(1024), ramps: z.array(z.string()).min(2).max(4), cover: z.number().min(0.3).max(0.8).default(0.5) }),
      z.strictObject({ ...layerBase, generator: z.literal('lanes'), size: z.number().int().min(64).max(1024), ramp: z.string(), accent: z.string(), cover: z.number().min(0.3).max(0.8).default(0.47), wakeTone: z.number().int().min(0).max(3).default(0) }),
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
      clouds: layer.clouds.cover > 0 ? layer.clouds : null,
    };
  }
  if (layer.generator === 'moon') {
    return {
      kind: 'moon', seed: layer.seed, radius: layer.radius, ramp: ramp(layer.ramp), maxTone: layer.maxTone, night: hex(layer.night), craters: layer.craters,
      molten: layer.molten ? ramp(layer.molten) : null, roll: layer.roll, pitch: layer.pitch, light: layer.light ?? DEFAULT_LIGHT, spin: layer.spin, crop,
    };
  }
  if (layer.generator === 'comet') {
    return {
      kind: 'comet', seed: layer.seed, radius: layer.radius, nucleus: layer.nucleus, ramp: ramp(layer.ramp), maxTone: layer.maxTone, night: hex(layer.night),
      coma: ramp(layer.coma), ion: ramp(layer.ion), angle: layer.angle, length: layer.length, spread: layer.spread, bend: layer.bend,
      // The tail streams away from the light, so by default the light comes from straight up the tail.
      light: layer.light ?? { azimuth: layer.angle + 180, elevation: 15, sway: 5, period: 300 }, spin: layer.spin, density: layer.density, crop,
    };
  }
  if (layer.generator === 'leviathan') {
    return {
      kind: 'leviathan', seed: layer.seed, radius: layer.radius, ramp: ramp(layer.ramp), maxTone: layer.maxTone, night: hex(layer.night), lights: ramp(layer.lights),
      heading: layer.heading, swim: layer.swim, light: layer.light ?? DEFAULT_LIGHT, spin: layer.spin, crop,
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
  /** Other binary outputs copied as they are (glyph fonts), relative to the runtime asset directory. */
  readonly files: ReadonlyMap<string, Uint8Array>;
  /** Stable content hashes of every output, keyed by id. */
  readonly hashes: Readonly<Record<string, string>>;
  /** Ship life part layers (M7-SHIP-LIFE): registry blocks, part frames and manifests (empty before the sprites compile). */
  readonly life: LifeBuild;
  /** The atlas page each sprite is packed on: its recipe's `atlasPage`, or its rock family's (M8-WORLD-RED), else 0. */
  readonly pageOf: (id: string) => number;
  readonly errors: readonly string[];
}

const NO_LIFE: LifeBuild = { life: new Map(), frames: new Map(), manifests: new Map(), errors: [] };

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
  // `monuments` (M8-ENDGAME A1): the home monuments are station-kind recipes (lit like a station) on atlas page 1.
  for (const dir of ['hulls', 'kits', 'fx', 'stations', 'buildings', 'drones', 'creatures', 'icons', 'monuments']) {
    for (const file of listJson(join(ART_ROOT, 'recipes', dir))) {
      const parsed = spriteRecipeSchema.safeParse(readJson(file));
      if (!parsed.success) {
        errors.push(`${file}: ${parsed.error.message}`);
        continue;
      }
      const recipe = parsed.data;
      if (recipes.has(recipe.id)) errors.push(`duplicate recipe id ${recipe.id}`);
      const expectedKind = dir === 'hulls' ? 'hull' : dir === 'kits' ? 'kit' : dir === 'stations' || dir === 'monuments' ? 'station' : dir === 'buildings' ? 'building' : dir === 'drones' ? 'drone' : dir === 'creatures' ? 'creature' : dir === 'icons' ? 'icon' : 'fx';
      if (recipe.kind !== expectedKind) errors.push(`${recipe.id}: kind ${recipe.kind} does not belong in recipes/${dir}`);
      errors.push(...validateRecipe(recipe, palette));
      if (dir === 'monuments' && !/^monument\.[a-z0-9-]+$/.test(recipe.id)) errors.push(`${recipe.id}: a recipe in recipes/monuments is monument.<name>`);
      if (dir === 'monuments' && (recipe.size[0] > MONUMENT_MAX || recipe.size[1] > MONUMENT_MAX)) errors.push(`${recipe.id}: a monument is at most ${MONUMENT_MAX} px`);
      recipes.set(recipe.id, recipe);
    }
  }

  const loadouts = listJson(join(ART_ROOT, 'recipes/loadouts')).flatMap((f) => loadoutFileSchema.parse(readJson(f)).loadouts);
  const loadoutIdSet = new Set<string>();
  for (const l of loadouts) {
    if (loadoutIdSet.has(l.id)) errors.push(`duplicate loadout id ${l.id}`);
    loadoutIdSet.add(l.id);
  }
  const engines = enginesFileSchema.parse(readJson(join(ART_ROOT, 'recipes/engines.json')));
  for (const [maker, style] of Object.entries(engines.manufacturers)) if (!engines.styles[style]) errors.push(`engines.json: ${maker} names unknown style ${style}`);
  if (!engines.styles[engines.fallback]) errors.push(`engines.json: unknown fallback style ${engines.fallback}`);
  const animFile = animFileSchema.parse(readJson(join(ART_ROOT, 'recipes/ship-anim.json')));
  if (!animFile.families[animFile.fallback]) errors.push(`ship-anim.json: unknown fallback family ${animFile.fallback}`);
  for (const [maker, fam] of Object.entries(animFile.families)) {
    if (!engines.manufacturers[maker]) errors.push(`ship-anim.json: ${maker} is not a maker in engines.json`);
    if (!palette.data.ramps[fam.lamp[0]] || fam.lamp[1] >= palette.rampLength(fam.lamp[0])) errors.push(`ship-anim.json: ${maker} lamp is not a palette tone`);
  }
  const asteroidFile = asteroidFileSchema.parse(readJson(join(ART_ROOT, 'recipes/asteroids.json')));
  const backgrounds = listJson(join(ART_ROOT, 'recipes/backgrounds')).map((f) => backgroundSchema.parse(readJson(f)));
  for (const l of loadouts) errors.push(...validateLoadout(l, recipes));

  const sprites = new Map<string, CompiledSprite & { approval: 'candidate' | 'approved' }>();
  const images = new Map<string, Raster>();
  const json = new Map<string, unknown>();
  const hashes: Record<string, string> = {};
  if (errors.length > 0) return { palette, recipes, sprites, loadoutIds: [], images, json, files: new Map(), hashes, life: NO_LIFE, pageOf: (id) => recipes.get(id)?.atlasPage ?? 0, errors };

  const add = (s: CompiledSprite, state: 'candidate' | 'approved'): void => {
    if (sprites.has(s.id)) errors.push(`duplicate sprite id ${s.id}`);
    sprites.set(s.id, { ...s, approval: state });
  };
  for (const recipe of recipes.values()) {
    add({ id: recipe.id, raster: rasterizeRecipe(recipe, palette), pivot: recipe.pivot, anchors: recipe.anchors, collisionRadius: recipe.collisionRadius }, recipe.approval);
  }
  // Gun kit parts generated from the authored ones (M6-HARDPOINTS-04): mirrored bases, edge-pivoted and even-width parts.
  for (const recipe of kitPartRecipes(recipes, errors)) {
    errors.push(...validateRecipe(recipe, palette));
    add({ id: recipe.id, raster: rasterizeRecipe(recipe, palette), pivot: recipe.pivot, anchors: recipe.anchors }, recipe.approval);
  }
  for (const l of loadouts) {
    const parts = [l.hull, ...l.mounts.map((m) => m.kit)].map((id) => recipes.get(id)!);
    add(composeLoadout(l, recipes, palette), parts.every((p) => p.approval === 'approved') ? 'approved' : 'candidate');
  }
  const rockRamps = new Map<string, string>();
  const rockPages = new Map<string, number>();
  for (const spec of expandAsteroidLooks(asteroidFile, errors)) {
    rockRamps.set(spec.id, spec.ramp);
    if (spec.atlasPage !== undefined) rockPages.set(spec.id, spec.atlasPage);
    add({ id: spec.id, raster: generateAsteroid(spec, palette), pivot: [spec.size / 2, spec.size / 2], anchors: [] }, asteroidFile.approval);
  }
  const decalIds = addScriptDecals(palette, errors, sprites);
  const pixellabSprites = addBespokeCreatures(errors, sprites);
  const clips = addCreatureClips(errors, sprites);
  for (const frames of clips.values()) for (const ids of Object.values(frames)) for (const id of ids) pixellabSprites.add(id);

  // Style gates that apply to every atlas sprite.
  const allowed = palette.allColours();
  for (const s of sprites.values()) {
    if (s.raster.hasPartialAlpha()) errors.push(`${s.id}: partial alpha is not allowed on hard-pixel sprites`);
    for (const c of s.raster.colours()) if (!allowed.has(c)) errors.push(`${s.id}: colour ${c} is not in ${palette.data.id}`);
  }

  // Atlas pages (M7-STATION-05): the first page was nearly full (2025 of 2048 rows), so a recipe may put its sprite on a
  // later page (`atlasPage`). Page 0 is every sprite without one, packed exactly as before, so `sprites.png`, its light
  // data and its frames do not move; page n is `sprites-n.png` with its own light data and frame data laid out alike.
  const pageOf = (id: string): number => recipes.get(id)?.atlasPage ?? rockPages.get(id) ?? (decalIds.has(id) ? SCRIPT_DECALS.page : 0);
  const grouped = groupAtlasPages([...sprites.values()], (s) => pageOf(s.id));
  errors.push(...grouped.errors);
  const pageIds = grouped.pages.map((list) => list.map((s) => s.id));
  const pageFile = atlasPageFile;
  const pack = packAtlasPage;
  const atlases = packAtlasPages(pageIds.map((ids) => ids.map((id) => ({ id, raster: sprites.get(id)!.raster }))));
  const atlas = atlases[0]!;
  atlases.forEach((a, p) => images.set(pageFile('sprites', p, 'png'), a.raster));
  // Light data laid out exactly like the atlas (M6-ART-LIGHT-01, tools/art/lib/sprite-light.ts) and the ramp table.
  const slots = paletteSlots(palette);
  const lightKind = (id: string): LightKind => {
    if (pixellabSprites.has(id)) return 'creature';
    if (id.startsWith('asteroid.')) return 'rock';
    const kind = recipes.get(id)?.kind ?? (loadouts.some((l) => l.id === id) ? 'hull' : undefined);
    return kind === 'hull' || kind === 'kit' || kind === 'drone' ? 'ship' : kind === 'station' || kind === 'building' ? 'station' : kind === 'creature' ? 'creature' : 'unlit';
  };
  const lightRasters = [...sprites.values()].map((s) => ({ id: s.id, raster: spriteLight(s.raster, lightKind(s.id), slots, rockRamps.get(s.id)) }));
  // Ship life (M7-SHIP-LIFE): each living sprite cut into part layers, the light data cut alike.
  const lightById = new Map(lightRasters.map((l) => [l.id, l.raster]));
  const sameLayout = (a: AtlasResult, b: AtlasResult): boolean => a.raster.width === b.raster.width && a.raster.height === b.raster.height && a.frames.every((f, i) => f.x === b.frames[i]!.x && f.y === b.frames[i]!.y);
  const lightAtlases = pageIds.map((ids, p) => pack(p, ids.map((id) => ({ id, raster: lightById.get(id)! }))));
  lightAtlases.forEach((l, p) => {
    if (!sameLayout(l, atlases[p]!)) errors.push(`sprite light atlas${p === 0 ? '' : ` page ${p}`} does not match the sprite atlas layout`);
    images.set(pageFile('sprites-light', p, 'png'), l.raster);
  });
  const lightAtlas = lightAtlases[0]!;
  const lifeManifests = readLifeManifests(join(ART_ROOT, 'recipes/ship-life'), errors);
  const lifeHulls = new Set(lifeManifests.map((m) => m.hull));
  const hullShapes = new Map([...recipes.values()].filter((r) => r.kind === 'hull').map((r) => [r.id, { size: r.size, pivot: r.pivot }] as const));
  const lifeSources = [...sprites.values()]
    .map((s) => ({ s, hull: recipes.get(s.id)?.kind === 'hull' ? s.id : loadouts.find((l) => l.id === s.id)?.hull }))
    .filter((x): x is { s: (typeof x)['s']; hull: string } => x.hull !== undefined && lifeHulls.has(x.hull))
    .map(({ s, hull }) => ({ id: s.id, hull, raster: s.raster, light: lightById.get(s.id)!, pivot: s.pivot }));
  const life = buildShipLife(lifeManifests, lifeSources, hullShapes, slots);
  errors.push(...life.errors);
  // Experiment (M6-ART-EXP): the same light data with normal-mapped sprites' tilt from their map; only behind ?normals=1.
  const normals = readNormalMaps(errors, sprites);
  if (normals.size > 0) {
    pageIds.forEach((ids, p) => {
      const normalAtlas = pack(
        p,
        ids.map((id) => {
          const map = normals.get(id);
          return { id, raster: map ? spriteLightFromNormal(lightById.get(id)!, map, lightKind(id)) : lightById.get(id)! };
        }),
      );
      if (normalAtlas.raster.width !== atlases[p]!.raster.width || normalAtlas.frames.some((f, i) => f.x !== atlases[p]!.frames[i]!.x || f.y !== atlases[p]!.frames[i]!.y)) errors.push(`normal-map light atlas${p === 0 ? '' : ` page ${p}`} does not match the sprite atlas layout`);
      images.set(pageFile('sprites-light-normal', p, 'png'), normalAtlas.raster);
      hashes[p === 0 ? 'atlas.light-normal' : `atlas.light-normal-${p}`] = normalAtlas.raster.hash();
    });
  }
  const ramps = rampTable(palette);
  images.set('sprites-ramps.png', ramps);
  hashes['atlas.light'] = lightAtlas.raster.hash();
  hashes['atlas.ramps'] = ramps.hash();
  atlases.forEach((a, p) => {
    json.set(pageFile('sprites', p, 'json'), {
      frames: Object.fromEntries(
        a.frames.map((f) => [f.id, { frame: { x: f.x, y: f.y, w: f.w, h: f.h }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: f.w, h: f.h }, sourceSize: { w: f.w, h: f.h } }]),
      ),
      meta: { image: pageFile('sprites', p, 'png'), format: 'RGBA8888', size: { w: a.raster.width, h: a.raster.height }, scale: '1' },
    });
    if (p > 0) {
      hashes[`atlas.sprites-${p}`] = a.raster.hash();
      hashes[`atlas.light-${p}`] = lightAtlases[p]!.raster.hash();
    }
  });

  const registrySprites: Record<string, RegistrySprite> = {};
  // Ship pose frames (M6-SHIP-ANIM-01): a second atlas, so the sprite atlas and its frames stay exactly as they were.
  const poseFrames = new Map<string, Raster>();
  for (const id of [...sprites.keys()].sort()) {
    const s = sprites.get(id)!;
    hashes[id] = s.raster.hash();
    const hullRecipe = recipes.get(loadouts.find((l) => l.id === id)?.hull ?? id);
    const hullMeta = hullRecipe?.kind === 'hull' ? hullRecipe : undefined;
    if (hullMeta?.exhaustFx) for (const n of [0, 1, 2]) if (!recipes.has(`${hullMeta.exhaustFx}-${n}`)) errors.push(`${hullMeta.id}: missing plume frame ${hullMeta.exhaustFx}-${n}`);
    // Engine and damage looks (M6-SHIP-FX-01): from the rule table, the hull's own recipe and these pixels.
    const engine = hullMeta ? resolveEngine(hullMeta, s.anchors, s.raster, s.pivot, engines, palette, errors) : null;
    const damage = hullMeta && engine ? deriveDamage(id, s.raster, s.pivot, palette, gasColour(engines, engine.style, palette)) : null;
    const loadout = loadouts.find((l) => l.id === id) ?? null;
    const anim = hullMeta && engine ? buildShipAnim(id, hullMeta, loadout, s, recipes, palette, animFile) : null;
    if (anim) for (const [frame, raster] of anim.frames) poseFrames.set(frame, raster);
    registrySprites[id] = {
      size: [s.raster.width, s.raster.height],
      pivot: s.pivot,
      anchors: s.anchors,
      ...(s.collisionRadius !== undefined ? { collisionRadius: s.collisionRadius } : {}),
      ...(engine ? { engine } : {}),
      ...(damage ? { damage } : {}),
      ...(lightKind(id) === 'station' ? { lamps: spriteLamps(s.raster, s.pivot, s.anchors, slots) } : {}),
      ...(anim ? { anim: anim.anim } : {}),
      ...(life.life.has(id) ? { life: life.life.get(id)! } : {}),
      ...(hullMeta?.magitech?.signature ? { magic: signatureMagic(hullMeta.magitech, hullMeta.pivot, palette, hullMeta.size[0])! } : {}),
      ...(hullMeta ? { hull: hullMeta.id, exhaustFx: hullMeta.exhaustFx ?? 'fx.exhaust.small', ...(hullMeta.manufacturer ? { manufacturer: hullMeta.manufacturer } : {}), ...(hullMeta.species ? { species: hullMeta.species } : {}), description: hullMeta.description } : {}),
      ...(pixellabSprites.has(id) ? { source: 'pixellab' as const } : {}),
      ...(clips.has(id) ? { clips: clips.get(id)! } : {}),
      ...(pageOf(id) > 0 ? { atlasPage: pageOf(id) } : {}),
      approval: s.approval,
      hash: hashes[id],
    };
  }
  hashes['atlas.sprites'] = atlas.raster.hash();
  for (const [frame, raster] of poseFrames) {
    if (raster.hasPartialAlpha()) errors.push(`${frame}: partial alpha is not allowed on hard-pixel sprites`);
    for (const c of raster.colours()) if (!allowed.has(c)) errors.push(`${frame}: colour ${c} is not in ${palette.data.id}`);
    hashes[frame] = raster.hash();
  }
  const poseAtlas = packAtlas([...poseFrames].map(([frame, raster]) => ({ id: frame, raster })));
  images.set('poses.png', poseAtlas.raster);
  json.set('poses.json', {
    frames: Object.fromEntries(
      poseAtlas.frames.map((f) => [f.id, { frame: { x: f.x, y: f.y, w: f.w, h: f.h }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: f.w, h: f.h }, sourceSize: { w: f.w, h: f.h } }]),
    ),
    meta: { image: 'poses.png', format: 'RGBA8888', size: { w: poseAtlas.raster.width, h: poseAtlas.raster.height }, scale: '1' },
  });
  hashes['atlas.poses'] = poseAtlas.raster.hash();
  // Pose frames take the light like their hull (M6-ART-LIGHT-01): ship light data, laid out exactly like poses.png.
  const poseLight = packAtlas([...poseFrames].map(([frame, raster]) => ({ id: frame, raster: spriteLight(raster, 'ship', slots) })));
  if (poseLight.raster.width !== poseAtlas.raster.width || poseLight.raster.height !== poseAtlas.raster.height || poseLight.frames.some((f, i) => f.id !== poseAtlas.frames[i]!.id || f.x !== poseAtlas.frames[i]!.x || f.y !== poseAtlas.frames[i]!.y)) errors.push('pose light atlas does not match the pose atlas layout');
  images.set('poses-light.png', poseLight.raster);
  hashes['atlas.poses-light'] = poseLight.raster.hash();
  // Ship life part layers (M7-SHIP-LIFE): their own atlas and light data laid out alike, so the sprite atlas is untouched.
  for (const [frame, f] of life.frames) hashes[frame] = f.colour.hash();
  const lifeAtlas = packAtlas([...life.frames].map(([frame, f]) => ({ id: frame, raster: f.colour })));
  const lifeLight = packAtlas([...life.frames].map(([frame, f]) => ({ id: frame, raster: f.light })));
  if (lifeLight.raster.width !== lifeAtlas.raster.width || lifeLight.raster.height !== lifeAtlas.raster.height || lifeLight.frames.some((f, i) => f.id !== lifeAtlas.frames[i]!.id || f.x !== lifeAtlas.frames[i]!.x || f.y !== lifeAtlas.frames[i]!.y)) errors.push('ship life light atlas does not match the ship life atlas layout');
  images.set('life.png', lifeAtlas.raster);
  images.set('life-light.png', lifeLight.raster);
  json.set('life.json', {
    frames: Object.fromEntries(
      lifeAtlas.frames.map((f) => [f.id, { frame: { x: f.x, y: f.y, w: f.w, h: f.h }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: f.w, h: f.h }, sourceSize: { w: f.w, h: f.h } }]),
    ),
    meta: { image: 'life.png', format: 'RGBA8888', size: { w: lifeAtlas.raster.width, h: lifeAtlas.raster.height }, scale: '1' },
  });
  hashes['atlas.life'] = lifeAtlas.raster.hash();
  hashes['atlas.life-light'] = lifeLight.raster.hash();

  const registryBackgrounds: AssetRegistry['backgrounds'] = Object.fromEntries(
    backgrounds.map((bg) => {
      const layers: RegistryBackgroundLayer[] = bg.layers.map((layer) => {
        const sky = skySpec(layer, palette);
        const raster =
          layer.generator === 'stars' ? generateStarTile(layer.seed, layer.size, layer.count, layer.bright, palette)
          : layer.generator === 'dust' ? generateDustTile(layer.seed, layer.size, palette, layer.accent, layer.base)
          : layer.generator === 'static' ? generateStaticTile(layer.seed, layer.size, palette, layer.ramp)
          : layer.generator === 'shards' ? generateShardTile(layer.seed, layer.size, layer.count, palette, layer.ramp)
          : layer.generator === 'opal' ? generateOpalTile(layer.seed, layer.size, palette, layer.ramps, layer.cover)
          : layer.generator === 'spores' ? generateSporeTile(layer.seed, layer.size, layer.count, palette, layer.ramp)
          : layer.generator === 'ribbon' ? generateRibbonTile(layer.seed, layer.size, palette, layer.ramp, layer.accent, layer.width)
          : layer.generator === 'reef' ? generateReefHorizon(layer.seed, layer.width, layer.height, palette, layer.ramp, layer.accent, layer.foot)
          : layer.generator === 'monoliths' ? generateMonolithHorizon(layer.seed, layer.width, layer.height, palette, layer.ramp, layer.accent, layer.foot)
          : layer.generator === 'sanctum' ? generateSanctumGlimpse(layer.seed, layer.radius, palette, layer.ramp, layer.rock)
          : layer.generator === 'lanes' ? generateLanesTile(layer.seed, layer.size, palette, layer.ramp, layer.accent, layer.cover, layer.wakeTone)
          : layer.generator === 'derelicts' ? (layer.kind === 'skyline' || layer.kind === 'arrays' ? generateOrbitalWorks(layer.seed, layer.width, layer.height, palette, layer.ramp, layer.kind) : generateDerelicts(layer.seed, layer.width, layer.height, palette, layer.ramp, layer.kind))
          : generateSkyBody(sky!);
        const landmark = sky !== null || layer.generator === 'derelicts' || layer.generator === 'reef' || layer.generator === 'monoliths' || layer.generator === 'sanctum';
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
      // Planets and comets are lit by the same star as the sprites: their terminators may not point elsewhere.
      for (const l of layers) {
        if (!l.sky || l.sky.kind === 'sun' || l.sky.kind === 'leviathan') continue;
        const off = Math.abs((((l.sky.light.azimuth - bg.light.azimuth) % 360) + 540) % 360 - 180);
        if (off > 50) errors.push(`${l.id}: lit from ${l.sky.light.azimuth} degrees, ${Math.round(off)} away from the sector's star (${bg.light.azimuth})`);
      }
      return [bg.id, { id: bg.id, approval: bg.approval, light: bg.light, backdropColour: toHex(palette.colour(bg.backdropColour.ramp, bg.backdropColour.tone)), layers }];
    }),
  );

  const files = new Map<string, Uint8Array>();
  const bespoke = compileBespoke(errors, images, hashes, files);
  compileScriptScenes(palette, errors, images, hashes, bespoke.scenes);
  compileScriptPortraits(palette, errors, images, hashes, bespoke.portraits);
  compilePaintedMotion(palette, errors, images, hashes, bespoke.scenes);

  const registry: AssetRegistry = {
    registryVersion: 1,
    palette: `${palette.data.id}@${palette.data.version}`,
    atlas: { image: 'sprites.png', data: 'sprites.json', size: [atlas.raster.width, atlas.raster.height], hash: hashes['atlas.sprites'], light: 'sprites-light.png', ramps: 'sprites-ramps.png', ...(normals.size > 0 ? { lightNormal: 'sprites-light-normal.png' } : {}),
      // Later pages (M7-STATION-05), each laid out with its own light data; absent while every sprite is on page 0.
      ...(atlases.length > 1
        ? { pages: atlases.slice(1).map((a, i) => ({ image: pageFile('sprites', i + 1, 'png'), data: pageFile('sprites', i + 1, 'json'), size: [a.raster.width, a.raster.height] as [number, number], hash: hashes[`atlas.sprites-${i + 1}`]!, light: pageFile('sprites-light', i + 1, 'png'), ...(normals.size > 0 ? { lightNormal: pageFile('sprites-light-normal', i + 1, 'png') } : {}) })) }
        : {}) },
    poses: { image: 'poses.png', data: 'poses.json', size: [poseAtlas.raster.width, poseAtlas.raster.height], hash: hashes['atlas.poses'], light: 'poses-light.png' },
    life: { image: 'life.png', data: 'life.json', size: [lifeAtlas.raster.width, lifeAtlas.raster.height], hash: hashes['atlas.life'], light: 'life-light.png' },
    sprites: registrySprites,
    backgrounds: registryBackgrounds,
    portraits: bespoke.portraits,
    scenes: bespoke.scenes,
    items: bespoke.items,
    plates: bespoke.plates,
    fonts: bespoke.fonts,
  };
  json.set('registry.json', registry);

  return { palette, recipes, sprites, loadoutIds: loadouts.map((l) => l.id), images, json, files, hashes, life, pageOf, errors };
}

/** Cleaned PixelLab candidates (owner-approved batches only; never generated here). Raw results stay in art/pixellab/raw. */
export const PIXELLAB_CLEAN = join(ART_ROOT, 'pixellab/clean');

/** What each kind of bespoke image must be: size, alpha rule, colour budget and where it is served from. */
const BESPOKE_KINDS = {
  // A speaking frame (M7-WORLD-SPEAK-01) is `<portrait>.<expression>.talkN`, checked against its base in compileBespoke.
  portrait: { pattern: /^portrait\.[a-z0-9-]+\.[a-z0-9-]+\.[a-z]+(\.talk[1-3])?$/, width: 96, height: 112, opaque: false, maxColours: 32, dir: 'portraits' },
  scene: { pattern: /^scene\.[a-z0-9-]+\.[a-z0-9-]+(\.fg)?$/, width: 480, height: 270, opaque: true, maxColours: 64, dir: 'scenes' },
  // M6-ART-WORLD: item illustrations (item details) and the peoples' field-guide plates (the Codex).
  item: { pattern: /^item\.[a-z0-9-]+$/, width: 64, height: 64, opaque: false, maxColours: 32, dir: 'items' },
  plate: { pattern: /^plate\.[a-z0-9-]+$/, width: 128, height: 128, opaque: false, maxColours: 32, dir: 'plates' },
} as const;

/** The talk frames the hand-edit file lists (empty when it is missing or unreadable; the unit test reports that). */
function talkFrameIds(): Set<string> {
  try {
    return new Set(readTalkFrames(ART_ROOT).frames.map((f) => f.id));
  } catch {
    return new Set();
  }
}

/** Glyph fonts (M6-ART-WORLD): `font.<name>.ttf`, a TrueType file (magic 0x00010000), at most this many bytes. */
const FONT = { pattern: /^font\.[a-z0-9-]+$/, maxBytes: 256 * 1024 } as const;

/** The approval line of a bespoke asset's provenance record (art/provenance/<id>.md), or null when there is none. */
export function bespokeProvenance(id: string): { approval: 'candidate' | 'approved'; tool: string } | null {
  let text: string;
  try {
    text = readFileSync(join(ART_ROOT, 'provenance', `${id}.md`), 'utf8');
  } catch {
    return null;
  }
  const approval = /^- Approval: (candidate|approved)\b/m.exec(text)?.[1] as 'candidate' | 'approved' | undefined;
  const tool = /^- Tool: (.+)$/m.exec(text)?.[1];
  return approval && tool ? { approval, tool } : null;
}

/**
 * Copy cleaned bespoke images into the build after the style gates: exact size, hard alpha (portraits keep
 * a transparent background, scenes are fully opaque), a colour budget, and a provenance record per asset.
 * Pixels are copied as they are: no resampling, no colour conversion.
 */
function compileBespoke(errors: string[], images: Map<string, Raster>, hashes: Record<string, string>, files_: Map<string, Uint8Array>): { portraits: Record<string, RegistryImage>; scenes: Record<string, RegistryImage>; items: Record<string, RegistryImage>; plates: Record<string, RegistryImage>; fonts: Record<string, RegistryFont> } {
  const portraits: Record<string, RegistryImage> = {};
  const scenes: Record<string, RegistryImage> = {};
  const items: Record<string, RegistryImage> = {};
  const plates: Record<string, RegistryImage> = {};
  const fonts: Record<string, RegistryFont> = {};
  let files: string[];
  try {
    files = readdirSync(PIXELLAB_CLEAN).filter((f) => f.endsWith('.png')).sort();
  } catch {
    return { portraits, scenes, items, plates, fonts };
  }
  for (const f of readdirSync(PIXELLAB_CLEAN).filter((x) => x.endsWith('.ttf')).sort()) {
    const id = f.slice(0, -'.ttf'.length);
    const where = `art/pixellab/clean/${f}`;
    if (!FONT.pattern.test(id)) {
      errors.push(`${where}: not a font.<name> id`);
      continue;
    }
    const bytes = new Uint8Array(readFileSync(join(PIXELLAB_CLEAN, f)));
    if (bytes.length > FONT.maxBytes) errors.push(`${where}: ${bytes.length} bytes (at most ${FONT.maxBytes})`);
    if (bytes.length < 12 || bytes[0] !== 0 || bytes[1] !== 1 || bytes[2] !== 0 || bytes[3] !== 0) errors.push(`${where}: not a TrueType font`);
    const provenance = bespokeProvenance(id);
    if (!provenance) errors.push(`${id}: no provenance record art/provenance/${id}.md with "- Tool:" and "- Approval:" lines`);
    else if (!/pixellab/i.test(provenance.tool)) errors.push(`${id}: art/pixellab/clean holds PixelLab output only (provenance says ${provenance.tool})`);
    const file = `fonts/${id}.ttf`;
    files_.set(file, bytes);
    hashes[id] = createHash('sha256').update(bytes).digest('hex');
    fonts[id] = { file, bytes: bytes.length, source: 'pixellab', approval: provenance?.approval ?? 'candidate', hash: hashes[id]! };
  }
  let talkIds: Set<string> | null = null;
  for (const f of files) {
    const id = f.slice(0, -'.png'.length);
    // Creatures are atlas sprites (addBespokeCreatures), not standalone images.
    if (id.startsWith('creature.')) continue;
    const kind = id.startsWith('portrait.') ? BESPOKE_KINDS.portrait : id.startsWith('scene.') ? BESPOKE_KINDS.scene : id.startsWith('item.') ? BESPOKE_KINDS.item : id.startsWith('plate.') ? BESPOKE_KINDS.plate : null;
    if (!kind || !kind.pattern.test(id)) {
      errors.push(`art/pixellab/clean/${f}: not a portrait.<species>.<name>.<expression>[.talkN], scene.<group>.<name>, item.<name> or plate.<name> id`);
      continue;
    }
    const raster = Raster.fromPng(readFileSync(join(PIXELLAB_CLEAN, f)));
    const where = `art/pixellab/clean/${f}`;
    if (raster.width !== kind.width || raster.height !== kind.height) errors.push(`${where}: ${raster.width}x${raster.height}, expected ${kind.width}x${kind.height}`);
    if (raster.hasPartialAlpha()) errors.push(`${where}: partial alpha is not allowed`);
    let clear = 0;
    for (let i = 3; i < raster.data.length; i += 4) if (raster.data[i] === 0) clear++;
    if (kind.opaque && clear > 0) errors.push(`${where}: ${clear} transparent pixels; a scene must be opaque`);
    if (!kind.opaque && clear === 0) errors.push(`${where}: no transparent background`);
    const colours = raster.colours().size;
    if (colours > kind.maxColours) errors.push(`${where}: ${colours} colours (at most ${kind.maxColours})`);
    // A speaking frame (M7-WORLD-SPEAK-01): a few pixels of its base portrait, in the base's own colours, and listed
    // in art/pixellab/talk-frames.json (the hand edits it is rebuilt from).
    const talkBase = talkFrameBase(id);
    if (talkBase !== null) {
      talkIds ??= talkFrameIds();
      if (!talkIds.has(id)) errors.push(`${where}: a talk frame not listed in art/pixellab/talk-frames.json`);
      if (!files.includes(`${talkBase}.png`)) errors.push(`${where}: no base portrait ${talkBase}.png`);
      else errors.push(...talkFrameProblems(id, raster, Raster.fromPng(readFileSync(join(PIXELLAB_CLEAN, `${talkBase}.png`)))));
    }
    const provenance = bespokeProvenance(id);
    if (!provenance) errors.push(`${id}: no provenance record art/provenance/${id}.md with "- Tool:" and "- Approval:" lines`);
    else if (!/pixellab/i.test(provenance.tool)) errors.push(`${id}: art/pixellab/clean holds PixelLab output only (provenance says ${provenance.tool})`);
    const file = `${kind.dir}/${id}.png`;
    images.set(file, raster);
    hashes[id] = raster.hash();
    const entry: RegistryImage = { file, width: raster.width, height: raster.height, source: 'pixellab', approval: provenance?.approval ?? 'candidate', hash: hashes[id]! };
    (kind === BESPOKE_KINDS.portrait ? portraits : kind === BESPOKE_KINDS.scene ? scenes : kind === BESPOKE_KINDS.item ? items : plates)[id] = entry;
  }
  return { portraits, scenes, items, plates, fonts };
}

/**
 * Scenes drawn by a tracked deterministic script instead of PixelLab (M7-SANCTUM-01): the same gates as a bespoke
 * scene (size, opaque, hard alpha, the colour budget, palette colours only) and a provenance record whose tool is the
 * script. A PixelLab image with the same id would be a conflict.
 */
const SCRIPT_SCENES: Readonly<Record<string, { tool: string; draw: (palette: Palette) => Raster }>> = {
  'scene.dock.ninth': { tool: 'tools/art/lib/scene-ninth.ts', draw: drawNinthInterior },
};

function compileScriptScenes(palette: Palette, errors: string[], images: Map<string, Raster>, hashes: Record<string, string>, scenes: Record<string, RegistryImage>): void {
  const kind = BESPOKE_KINDS.scene;
  const allowed = new Set(Object.values(palette.data.ramps).flat().map((hex) => hex.toUpperCase()));
  for (const [id, script] of Object.entries(SCRIPT_SCENES)) {
    if (scenes[id]) errors.push(`${id}: drawn by ${script.tool} and also in art/pixellab/clean`);
    if (!kind.pattern.test(id)) errors.push(`${id}: not a scene.<group>.<name> id`);
    const raster = script.draw(palette);
    if (raster.width !== kind.width || raster.height !== kind.height) errors.push(`${id}: ${raster.width}x${raster.height}, expected ${kind.width}x${kind.height}`);
    if (raster.hasPartialAlpha()) errors.push(`${id}: partial alpha is not allowed`);
    let clear = 0;
    for (let i = 3; i < raster.data.length; i += 4) if (raster.data[i] === 0) clear++;
    if (clear > 0) errors.push(`${id}: ${clear} transparent pixels; a scene must be opaque`);
    const colours = raster.colours();
    if (colours.size > kind.maxColours) errors.push(`${id}: ${colours.size} colours (at most ${kind.maxColours})`);
    for (const c of colours) if (!allowed.has(c.toUpperCase())) errors.push(`${id}: colour ${c} is not in ${palette.data.id}`);
    const provenance = bespokeProvenance(id);
    if (!provenance) errors.push(`${id}: no provenance record art/provenance/${id}.md with "- Tool:" and "- Approval:" lines`);
    else if (!provenance.tool.includes(script.tool)) errors.push(`${id}: provenance tool should name ${script.tool} (says ${provenance.tool})`);
    const file = `${kind.dir}/${id}.png`;
    images.set(file, raster);
    hashes[id] = raster.hash();
    scenes[id] = { file, width: raster.width, height: raster.height, source: 'script', approval: provenance?.approval ?? 'candidate', hash: hashes[id]! };
  }
}

/**
 * Portraits drawn by a tracked deterministic script instead of PixelLab (M8-WORLD-TERMINUS: Archivist-7, a machine, so a
 * machine panel drawn in code; tools/art/lib/machine-portrait.ts): the same gates as a cleaned portrait (96x112, hard
 * alpha, a transparent background, the colour budget), palette colours only, a provenance record whose tool is the
 * script, and each talk frame checked against its base by the talk-frame rule. A PixelLab image with the same id would
 * be a conflict.
 */
export const SCRIPT_PORTRAITS: Readonly<Record<string, { tool: string; draw: (palette: Palette) => Map<string, Raster> }>> = {
  'portrait.ship-ai.archivist-7': { tool: 'tools/art/lib/machine-portrait.ts', draw: archivistImages },
};

function compileScriptPortraits(palette: Palette, errors: string[], images: Map<string, Raster>, hashes: Record<string, string>, portraits: Record<string, RegistryImage>): void {
  const kind = BESPOKE_KINDS.portrait;
  const allowed = new Set(Object.values(palette.data.ramps).flat().map((hex) => hex.toUpperCase()));
  for (const [portrait, script] of Object.entries(SCRIPT_PORTRAITS)) {
    const drawn = script.draw(palette);
    for (const [id, raster] of drawn) {
      if (!id.startsWith(`${portrait}.`)) errors.push(`${id}: drawn by ${script.tool} for ${portrait}, but not one of its images`);
      if (portraits[id]) errors.push(`${id}: drawn by ${script.tool} and also in art/pixellab/clean`);
      if (!kind.pattern.test(id)) errors.push(`${id}: not a portrait.<species>.<name>.<expression>[.talkN] id`);
      if (raster.width !== kind.width || raster.height !== kind.height) errors.push(`${id}: ${raster.width}x${raster.height}, expected ${kind.width}x${kind.height}`);
      if (raster.hasPartialAlpha()) errors.push(`${id}: partial alpha is not allowed`);
      let clear = 0;
      for (let i = 3; i < raster.data.length; i += 4) if (raster.data[i] === 0) clear++;
      if (clear === 0) errors.push(`${id}: no transparent background`);
      const colours = raster.colours();
      if (colours.size > kind.maxColours) errors.push(`${id}: ${colours.size} colours (at most ${kind.maxColours})`);
      for (const c of colours) if (!allowed.has(c.toUpperCase())) errors.push(`${id}: colour ${c} is not in ${palette.data.id}`);
      const base = talkFrameBase(id);
      if (base !== null) {
        const b = drawn.get(base);
        if (!b) errors.push(`${id}: no base portrait ${base}`);
        else errors.push(...talkFrameProblems(id, raster, b));
      }
      const provenance = bespokeProvenance(id);
      if (!provenance) errors.push(`${id}: no provenance record art/provenance/${id}.md with "- Tool:" and "- Approval:" lines`);
      else if (!provenance.tool.includes(script.tool)) errors.push(`${id}: provenance tool should name ${script.tool} (says ${provenance.tool})`);
      const file = `${kind.dir}/${id}.png`;
      images.set(file, raster);
      hashes[id] = raster.hash();
      portraits[id] = { file, width: raster.width, height: raster.height, source: 'script', approval: provenance?.approval ?? 'candidate', hash: hashes[id]! };
    }
  }
}

/** The provenance line that names the motion layers' tool, required on a painting that has motion layers. */
const MOTION_TOOL = 'src/render/painted-motion.ts';

/**
 * Motion layers cut from the montage paintings (M7-INTRO-MONTAGE-2): derived from each compiled painting's own pixels
 * by `deriveMotionLayer` (deterministic, no hand edits) and served beside it as `scenes/<scene>.<kind>.<name>.png`,
 * hashed like the painting. A painting that is not compiled gets none (the intro then draws the live stand-in). Tints
 * must be palette colours; every layer must catch some pixels; the painting's provenance must name the tool.
 */
function compilePaintedMotion(palette: Palette, errors: string[], images: Map<string, Raster>, hashes: Record<string, string>, scenes: Record<string, RegistryImage>): void {
  const allowed = new Set(Object.values(palette.data.ramps).flat().map((hex) => hex.toUpperCase()));
  for (const [scene, layers] of Object.entries(MOTION_LAYERS) as [PaintedScene, (typeof MOTION_LAYERS)[PaintedScene]][]) {
    const base = scenes[scene];
    const painting = base ? images.get(base.file) : undefined;
    if (!base || !painting) continue;
    const provenance = readFileSync(join(ART_ROOT, 'provenance', `${scene}.md`), 'utf8');
    if (!provenance.includes(MOTION_TOOL)) errors.push(`${scene}: has motion layers, so art/provenance/${scene}.md must name ${MOTION_TOOL}`);
    for (const layer of layers) {
      const id = motionLayerId(scene, layer);
      const [x, y, w, h] = layer.rect;
      if (x < 0 || y < 0 || w < 1 || h < 1 || x + w > painting.width || y + h > painting.height) errors.push(`${id}: rectangle ${layer.rect.join(',')} is outside the painting`);
      if (layer.kind === 'tint' && !allowed.has(layer.colour.toUpperCase())) errors.push(`${id}: colour ${layer.colour} is not in ${palette.data.id}`);
      const derived = deriveMotionLayer(painting, layer);
      const raster = new Raster(derived.width, derived.height);
      raster.data.set(derived.data);
      let shown = 0;
      for (let yy = 0; yy < derived.height; yy++) for (let xx = layer.kind === 'cut' ? w : 0; xx < derived.width; xx++) if (raster.alpha(xx, yy) > 0) shown++;
      if (shown < (layer.kind === 'cut' ? 4 : 1)) errors.push(`${id}: catches ${shown} pixels of the painting`);
      const file = `scenes/${id}.png`;
      images.set(file, raster);
      hashes[id] = raster.hash();
      scenes[id] = { file, width: raster.width, height: raster.height, source: base.source, approval: base.approval, hash: hashes[id]! };
    }
  }
}

/** The largest a home monument may be (M8-ENDGAME A1, docs/design/endgame-side-quests-2026-12.md §6.1: at most 48 px). */
const MONUMENT_MAX = 48;

/**
 * Decals drawn by a tracked deterministic script (M8-ENDGAME A1, tools/art/decals.ts; the machine portrait's pattern):
 * atlas sprites on page 1 (page 0 does not move), at most 9 x 9 (each in 9, 7 and 5 px cuts), palette colours and hard alpha (the atlas gates check
 * both), a transparent background, and a provenance record per decal whose tool is the script.
 */
export const SCRIPT_DECALS = { tool: 'tools/art/decals.ts', page: 1, max: 9 } as const;

function addScriptDecals(palette: Palette, errors: string[], sprites: Map<string, CompiledSprite & { approval: 'candidate' | 'approved' }>): Set<string> {
  const ids = new Set<string>();
  for (const [id, raster] of drawDecals(palette)) {
    if (!/^decal\.[a-z0-9-]+(\.(small|tiny))?$/.test(id)) errors.push(`${id}: not a decal.<name>[.small|.tiny] id`);
    if (raster.width > SCRIPT_DECALS.max || raster.height > SCRIPT_DECALS.max) errors.push(`${id}: ${raster.width}x${raster.height}, a decal is at most ${SCRIPT_DECALS.max} x ${SCRIPT_DECALS.max}`);
    let clear = 0;
    for (let i = 3; i < raster.data.length; i += 4) if (raster.data[i] === 0) clear++;
    if (clear === 0) errors.push(`${id}: no transparent background`);
    // A decal's 7 and 5 px cuts share its record (art/provenance/decal.<name>.md).
    const provenance = bespokeProvenance(decalOfCut(id));
    if (!provenance) errors.push(`${id}: no provenance record art/provenance/${decalOfCut(id)}.md with "- Tool:" and "- Approval:" lines`);
    else if (!provenance.tool.includes(SCRIPT_DECALS.tool)) errors.push(`${id}: provenance tool should name ${SCRIPT_DECALS.tool} (says ${provenance.tool})`);
    if (sprites.has(id)) errors.push(`duplicate sprite id ${id}`);
    sprites.set(id, { id, raster, pivot: [Math.floor(raster.width / 2), Math.floor(raster.height / 2)], anchors: [], approval: provenance?.approval ?? 'candidate' });
    ids.add(id);
  }
  return ids;
}

/** Bespoke creature sprites (M5-ART-03): `creature.<name>` or `creature.<name>.<state>`, 32-192 px (masterplan §07.2), at most 32 colours. */
const CREATURE = { pattern: /^creature\.[a-z0-9-]+(\.[a-z0-9-]+)?$/, min: 32, max: 192, maxColours: 32 } as const;

/**
 * Add cleaned PixelLab creature sprites (art/pixellab/clean/creature.*.png) to the atlas, after the same
 * gates as other bespoke images (hard alpha, a transparent background, a colour budget, a PixelLab
 * provenance record); the atlas gate then checks every colour against the palette. The pivot is the
 * image centre (pixel edge). A sprite already built from a recipe or generator under the same id (a
 * procedural placeholder) is replaced: its anchors and collision radius are kept, its pixels and size
 * become the bespoke image's. Pixels are copied as they are. Without creature files nothing changes.
 * Returns the ids that came from PixelLab.
 */
function addBespokeCreatures(errors: string[], sprites: Map<string, CompiledSprite & { approval: 'candidate' | 'approved' }>): Set<string> {
  const ids = new Set<string>();
  let files: string[];
  try {
    files = readdirSync(PIXELLAB_CLEAN).filter((f) => f.startsWith('creature.') && f.endsWith('.png')).sort();
  } catch {
    return ids;
  }
  for (const f of files) {
    const id = f.slice(0, -'.png'.length);
    const where = `art/pixellab/clean/${f}`;
    if (!CREATURE.pattern.test(id)) {
      errors.push(`${where}: not a creature.<name> or creature.<name>.<state> id`);
      continue;
    }
    const raster = Raster.fromPng(readFileSync(join(PIXELLAB_CLEAN, f)));
    if ([raster.width, raster.height].some((d) => d < CREATURE.min || d > CREATURE.max)) errors.push(`${where}: ${raster.width}x${raster.height}, creatures are ${CREATURE.min}-${CREATURE.max} px`);
    if (raster.hasPartialAlpha()) errors.push(`${where}: partial alpha is not allowed`);
    let clear = 0;
    for (let i = 3; i < raster.data.length; i += 4) if (raster.data[i] === 0) clear++;
    if (clear === 0) errors.push(`${where}: no transparent background`);
    const colours = raster.colours().size;
    if (colours > CREATURE.maxColours) errors.push(`${where}: ${colours} colours (at most ${CREATURE.maxColours})`);
    const provenance = bespokeProvenance(id);
    if (!provenance) errors.push(`${id}: no provenance record art/provenance/${id}.md with "- Tool:" and "- Approval:" lines`);
    else if (!/pixellab/i.test(provenance.tool)) errors.push(`${id}: art/pixellab/clean holds PixelLab output only (provenance says ${provenance.tool})`);
    const placeholder = sprites.get(id);
    sprites.set(id, {
      id,
      raster,
      pivot: [raster.width / 2, raster.height / 2],
      anchors: placeholder?.anchors ?? [],
      ...(placeholder?.collisionRadius !== undefined ? { collisionRadius: placeholder.collisionRadius } : {}),
      approval: provenance?.approval ?? 'candidate',
    });
    ids.add(id);
  }
  return ids;
}

/** Creature clips (M6-ART-EXP): horizontal strips of frames, `<sprite id>.<clip>.png`, cleaned PixelLab animation. */
export const PIXELLAB_ANIM = join(ART_ROOT, 'pixellab/anim');
const CLIP_NAME = /^[a-z]+$/;

/**
 * Add each clip's frames to the atlas as `<sprite>.<clip>-<n>`, after these gates: the base sprite exists and is a bespoke
 * creature, the strip is the sprite's height and a whole number of its width, a transparent background and a provenance
 * record `art/provenance/<sprite>.<clip>.md` from PixelLab. The atlas gates (hard alpha, palette colours) then apply to every
 * frame. Frames keep the base sprite's pivot, anchors and collision radius. Returns sprite id -> clip -> frame ids.
 */
function addCreatureClips(errors: string[], sprites: Map<string, CompiledSprite & { approval: 'candidate' | 'approved' }>): Map<string, Record<string, string[]>> {
  const out = new Map<string, Record<string, string[]>>();
  let files: string[];
  try {
    files = readdirSync(PIXELLAB_ANIM).filter((f) => f.endsWith('.png')).sort();
  } catch {
    return out;
  }
  for (const f of files) {
    const where = `art/pixellab/anim/${f}`;
    const stem = f.slice(0, -'.png'.length);
    const dot = stem.lastIndexOf('.');
    const spriteId = stem.slice(0, dot);
    const clip = stem.slice(dot + 1);
    const base = sprites.get(spriteId);
    if (dot < 0 || !CLIP_NAME.test(clip) || !base || !spriteId.startsWith('creature.')) {
      errors.push(`${where}: not <creature sprite id>.<clip> for a creature sprite in the atlas`);
      continue;
    }
    const strip = Raster.fromPng(readFileSync(join(PIXELLAB_ANIM, f)));
    const { width: w, height: h } = base.raster;
    if (strip.height !== h || strip.width % w !== 0 || strip.width === 0) {
      errors.push(`${where}: ${strip.width}x${strip.height}, expected a strip of ${w}x${h} frames`);
      continue;
    }
    const provenance = bespokeProvenance(stem);
    if (!provenance) errors.push(`${stem}: no provenance record art/provenance/${stem}.md with "- Tool:" and "- Approval:" lines`);
    else if (!/pixellab/i.test(provenance.tool)) errors.push(`${stem}: art/pixellab/anim holds PixelLab output only (provenance says ${provenance.tool})`);
    const ids: string[] = [];
    for (let n = 0; n < strip.width / w; n++) {
      const frame = new Raster(w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) frame.set(x, y, strip.get(n * w + x, y));
      let clear = 0;
      for (let i = 3; i < frame.data.length; i += 4) if (frame.data[i] === 0) clear++;
      if (clear === 0) errors.push(`${where}: frame ${n} has no transparent background`);
      const id = `${spriteId}.${clip}-${n}`;
      if (sprites.has(id)) errors.push(`duplicate sprite id ${id}`);
      sprites.set(id, { id, raster: frame, pivot: base.pivot, anchors: base.anchors, ...(base.collisionRadius !== undefined ? { collisionRadius: base.collisionRadius } : {}), approval: provenance?.approval ?? 'candidate' });
      ids.push(id);
    }
    out.set(spriteId, { ...(out.get(spriteId) ?? {}), [clip]: ids });
  }
  return out;
}

/** Normal maps (M6-ART-EXP experiment): `art/pixellab/normal/<sprite id>.png`, each the sprite's size, with a provenance record. */
export const PIXELLAB_NORMAL = join(ART_ROOT, 'pixellab/normal');

function readNormalMaps(errors: string[], sprites: ReadonlyMap<string, CompiledSprite>): Map<string, Raster> {
  const out = new Map<string, Raster>();
  let files: string[];
  try {
    files = readdirSync(PIXELLAB_NORMAL).filter((f) => f.endsWith('.png')).sort();
  } catch {
    return out;
  }
  for (const f of files) {
    const id = f.slice(0, -'.png'.length);
    const where = `art/pixellab/normal/${f}`;
    const s = sprites.get(id);
    if (!s) {
      errors.push(`${where}: no atlas sprite ${id}`);
      continue;
    }
    const map = Raster.fromPng(readFileSync(join(PIXELLAB_NORMAL, f)));
    if (map.width !== s.raster.width || map.height !== s.raster.height) {
      errors.push(`${where}: ${map.width}x${map.height}, the sprite is ${s.raster.width}x${s.raster.height}`);
      continue;
    }
    const provenance = bespokeProvenance(`normal.${id}`);
    if (!provenance) errors.push(`${where}: no provenance record art/provenance/normal.${id}.md with "- Tool:" and "- Approval:" lines`);
    out.set(id, map);
  }
  return out;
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
