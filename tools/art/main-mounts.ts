/**
 * node tools/art/main-mounts.ts [--check] [--apply]
 *
 * M7-MAIN-GUNS (owner 2026-12-09: "main guns should always be mounted on top so that they can shoot from every
 * direction ... every ship should have like a middle section that is for main gun or main guns"): places every hull's
 * main mount(s) on the spine of its middle section from the compiled hull art, by the rule in
 * tools/art/lib/main-mounts.ts, and writes the reviewable plan to content/main-mounts.json, next to
 * content/hardpoint-plan.json. The owner's hardpoint marks are never moved: a main mount is added beside them, or an
 * owner turret already on the spine middle is promoted to the main mount in place.
 *
 * - no flag: write content/main-mounts.json.
 * - `--check`: write nothing; fail when the tracked plan differs from the art, or when content/hulls.json or a hull
 *   recipe's `main-N` anchors are not the plan's (npm run validate:content runs this).
 * - `--apply`: write the plan, then put it into content/hulls.json (a `main` weapon slot per new mount, after the
 *   hull's guns; a promoted gun's mount set to `main`; a promoted extra spot taken off the hull's spots) and the hull
 *   recipes' `main-N` anchors. Then run `npm run art:compile -- --update-hashes` and `node tools/art/hull-arcs.ts`.
 *
 * Offline and deterministic: it reads the compiled sprites and the tracked hardpoint plan, never the file it writes.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildArt, REPO_ROOT, type ArtBuild } from './lib/build.ts';
import { maskOf, unionMask, type Mask } from './lib/hardpoint-plan.ts';
import { RING_GAP, ringFootprint, type SeatHand } from './lib/hardpoint-seat.ts';
import { keepClear } from './lib/magitech.ts';
import { BAND, LEVELS, mainCount, OVERHANG_MAX, planMainMounts, SPINE_SLACK, SPLIT, TWO_MAIN_CLASSES, WARD_COST, WIDE_BAND, type MainLevel, type MarkedTurret, type PlacedMain } from './lib/main-mounts.ts';
import { rasterizeShaded } from './lib/sprite-recipe.ts';
import { applyPlan, formatJson, recipePath, ringShapes, type ClassSizes, type PlanFile } from './hardpoint-plan.ts';
import { magicLook, magicSheet, SIGNATURE_FRAMES } from '../../src/render/ship-magic.ts';
import { seatedKit, type KitSeat } from '../../src/render/weapon-mounts.ts';
import type { AssetRegistry } from '../../src/render/asset-registry.ts';

export const MAIN_MOUNTS_PATH = join(REPO_ROOT, 'content/main-mounts.json');
const HULLS_PATH = join(REPO_ROOT, 'content/hulls.json');
const PLAN_PATH = join(REPO_ROOT, 'content/hardpoint-plan.json');

type Px = readonly [number, number];
const key = (x: number, y: number): string => `${x},${y}`;

interface SlotJson { id: string; type: string; mount?: string; at?: [number, number]; seat?: KitSeat }
interface ExtraJson { id: string; mount: string; at: [number, number]; size: string; seat?: KitSeat }
export interface HullJson {
  id: string;
  name?: string;
  class: string;
  sprite: string;
  spriteByModule?: Record<string, string>;
  slots: SlotJson[];
  extraMounts?: ExtraJson[];
  [k: string]: unknown;
}

/** One hull's entry in content/main-mounts.json. */
export interface MainMountEntry {
  readonly spine: number;
  readonly middle: readonly [number, number];
  readonly mounts: readonly {
    readonly id: string;
    readonly at: readonly [number, number];
    readonly seat: { readonly on: 'top'; readonly hand?: 'right' | 'centre' };
    readonly place: 'only' | 'fore' | 'aft';
    readonly level: MainLevel;
    readonly promotes: { readonly kind: 'slot' | 'extra'; readonly id: string } | null;
  }[];
  readonly remarks: readonly string[];
}
export interface MainMountFile {
  readonly note: string;
  readonly rules: Readonly<Record<string, unknown>>;
  readonly hulls: Readonly<Record<string, MainMountEntry>>;
}

/** Every weapon kit the content fits (their art: base and gun parts). */
const GUN_KITS = ['kit.module.autocannon', 'kit.module.pulse-laser', 'kit.module.railgun', 'kit.module.ion-cannon', 'kit.module.plasma-lance', 'kit.module.missile-pod', 'kit.module.point-defence', 'kit.module.phase-emitter'];

/** The raster pixels of a part's box drawn with its pivot at `at` (pivot-relative) on `mask`. */
function partBox(mask: Mask, at: Px, part: { readonly pivot: readonly [number, number]; readonly size: readonly [number, number] } | null): Px[] {
  if (part === null) return [];
  const out: Px[] = [];
  const x0 = at[0] - part.pivot[0] + mask.pivot[0];
  const y0 = at[1] - part.pivot[1] + mask.pivot[1];
  for (let y = y0; y < y0 + part.size[1]; y++) for (let x = x0; x < x0 + part.size[0]; x++) out.push([x, y]);
  return out;
}

/** The main mount plan for every hull, from the compiled art, content/hulls.json and the tracked hardpoint plan. */
export function computeMainMounts(art: Pick<ArtBuild, 'sprites' | 'recipes' | 'palette' | 'json'>, hulls: readonly HullJson[], plan: { readonly hulls: readonly { readonly hull: string; readonly symmetric: boolean; readonly axis: number }[] }, errors: string[]): MainMountFile {
  const registry = art.json.get('registry.json') as AssetRegistry;
  const sprites = registry.sprites;
  const rings = ringShapes(art.sprites);
  const out: Record<string, MainMountEntry> = {};
  for (const hull of [...hulls].sort((a, b) => a.id.localeCompare(b.id))) {
    const p = plan.hulls.find((x) => x.hull === hull.id);
    const recipe = art.recipes.get(hull.id);
    if (!p || !recipe) {
      errors.push(`${hull.id}: no hardpoint plan or no hull recipe`);
      continue;
    }
    const shown = [hull.sprite, ...new Set(Object.values(hull.spriteByModule ?? {}))].flatMap((id) => {
      const s = art.sprites.get(id);
      if (!s) errors.push(`${hull.id}: sprite ${id} is not produced by the art compiler`);
      return s ? [maskOf(s.raster, s.pivot)] : [];
    });
    if (shown.length === 0) continue;
    const mask = unionMask(shown);
    // Recipe raster (the bare hull) to the mask's raster.
    const fromRecipe = (x: number, y: number): string => key(x - recipe.pivot[0] + mask.pivot[0], y - recipe.pivot[1] + mask.pivot[1]);
    const fromPivot = (x: number, y: number): string => key(x + mask.pivot[0], y + mask.pivot[1]);
    // The cockpit glass and the ward stone (tools/art/lib/magitech.ts keepClear, one kind at a time).
    const avoid = new Set<string>();
    const soft = new Set<string>();
    const avoidGun = new Set<string>();
    const m = recipe.magitech;
    if (m) {
      const shaded = rasterizeShaded(recipe, art.palette);
      for (const k of keepClear({ ...m, features: m.features.filter((f) => f.kind === 'glass') }, shaded, art.palette)) {
        const [x, y] = k.split(',').map(Number) as [number, number];
        avoid.add(fromRecipe(x, y));
      }
      for (const k of keepClear({ ...m, signature: undefined, features: m.features.filter((f) => f.kind === 'ward') }, shaded, art.palette)) {
        const [x, y] = k.split(',').map(Number) as [number, number];
        soft.add(fromRecipe(x, y));
      }
    }
    // The signature piece in every frame and look (src/render/ship-magic.ts), as tests/unit/magitech-r2b.test.ts sees it.
    const magic = sprites[hull.id]?.magic;
    let floating = false;
    if (magic) {
      floating = magic.piece.kind === 'stone' || magic.piece.kind === 'ring';
      for (const fire of [undefined, 'ours', 'red', 'green', null] as const) {
        const sheet = magicSheet(magic, magicLook(magic, fire as never, fire === 'ours'));
        for (let f = 0; f < SIGNATURE_FRAMES; f++) {
          const a = sheet.near[f]!;
          for (let i = 0; i < a.length; i++) if (a[i]) avoidGun.add(fromPivot(sheet.x + (i % sheet.w), sheet.y + Math.floor(i / sheet.w)));
        }
      }
    }
    // Every other gun's seat: rings (with their gap) and edge bases and racks.
    const taken = new Set<string>();
    const ringZone = new Set<string>();
    const marks: MarkedTurret[] = [];
    const spots = [...hull.slots.filter((s) => s.type === 'weapon' && s.mount !== 'main'), ...(hull.extraMounts ?? [])];
    for (const s of spots) {
      if (!s.at || !s.seat) continue;
      if (s.seat.on === 'top') {
        const hand: SeatHand = s.seat.hand ?? 'left';
        for (const [x, y] of ringFootprint(mask, s.at, hand, rings)) for (let dy = -RING_GAP; dy <= RING_GAP; dy++) for (let dx = -RING_GAP; dx <= RING_GAP; dx++) ringZone.add(key(x + dx, y + dy));
        if (s.mount === 'turret') marks.push({ id: s.id, kind: hull.slots.includes(s as SlotJson) ? 'slot' : 'extra', at: s.at, hand: s.seat.hand });
        continue;
      }
      for (const kit of ['kit.module.autocannon', 'kit.module.missile-pod']) {
        const seated = seatedKit(sprites, kit, s.seat, s.mount ?? null);
        for (const [x, y] of partBox(mask, s.at, seated.base)) taken.add(key(x, y));
      }
    }
    const seatOf = (hand: SeatHand): KitSeat => ({ on: 'top', ...(hand === 'left' ? {} : { hand: hand as 'right' | 'centre' }) });
    const seatBox = (at: Px, hand: SeatHand): Px[] => partBox(mask, at, seatedKit(sprites, 'kit.module.autocannon', seatOf(hand), 'main').base);
    const gunBox = (at: Px, hand: SeatHand): Px[] => GUN_KITS.flatMap((kit) => {
      const seated = seatedKit(sprites, kit, seatOf(hand), 'main');
      return [...partBox(mask, at, seated.base), ...partBox(mask, at, seated.gun)];
    });
    const planned = planMainMounts({ mask, hullClass: hull.class, symmetric: p.symmetric, axis: p.axis, rings, avoid, signature: avoidGun, floating, soft, taken, ringZone, marks, seatBox, gunBox });
    if (planned.mains.length !== mainCount(hull.class)) errors.push(`${hull.id}: placed ${planned.mains.length} of ${mainCount(hull.class)} main mounts: ${planned.remarks.join('; ')}`);
    out[hull.id] = {
      spine: planned.spine,
      middle: planned.band,
      mounts: planned.mains.map((x: PlacedMain, i, all) => ({ id: x.promotes !== null ? x.promotes.id : `main-${all.slice(0, i + 1).filter((y) => y.promotes === null).length}`, at: x.at, seat: x.seat, place: x.place, level: x.level, promotes: x.promotes })),
      remarks: planned.remarks,
    };
  }
  return {
    note: "Generated by node tools/art/main-mounts.ts (M7-MAIN-GUNS) from the compiled hull art, content/hulls.json and content/hardpoint-plan.json; rules in tools/art/lib/main-mounts.ts. Each hull's main mount(s): a turret ring on the hull's spine in its middle section, with a full circle of fire, that takes the pilot's own guns. Points are pixel-edge coordinates from the hull pivot, ship facing north. content/hulls.json is what the game reads; --apply writes this into it and into the hull recipes' main-N anchors. Candidate until the owner approves.",
    rules: {
      spine: 'the mirror line (content/hardpoint-plan.json axis) on a symmetric hull, else the column of the opaque mass over the middle section',
      middle: `rows ${BAND[0]}..${BAND[1]} of the hull's opaque length, nose to tail`,
      count: `two main mounts on a class ${TWO_MAIN_CLASSES.join(' or ')} hull (fore-middle and aft-middle), else one`,
      target: `one: the mass's centre row (kept in the middle section); two: ${SPLIT} of the length fore and aft of it, each in its own half`,
      clear: 'the ring wholly on the hull, clear of the cockpit glass, the signature magic piece (every gun kit at rest clear of a floating piece), every other gun base, rack and ring (ring gap 1) and the other main',
      ward: `a ring gives up ${WARD_COST} rows rather than cover the ward stone`,
      promote: `an owner turret (a gun or an extra spot) within ${SPINE_SLACK} px of the spine in that part of the middle section becomes the main mount in place`,
      levels: `${LEVELS.join(', ')}: when nothing clean fits, the wider section (rows ${WIDE_BAND[0]}..${WIDE_BAND[1]}), then a ring over a flat signature inlay, then a ring overhanging the hull edge by up to ${OVERHANG_MAX} px, then anywhere in the wider section; each step remarked`,
    },
    hulls: out,
  };
}

/** Hulls with the main mounts applied: new `main` slots after the guns, promoted guns set to `main`, promoted extra spots removed. */
export function applyMainMounts(hulls: readonly HullJson[], file: MainMountFile): HullJson[] {
  return hulls.map((h) => {
    const e = file.hulls[h.id];
    if (!e) return h;
    const promotedSlots = new Set(e.mounts.filter((m) => m.promotes?.kind === 'slot').map((m) => m.promotes!.id));
    const promotedExtras = new Set(e.mounts.filter((m) => m.promotes?.kind === 'extra').map((m) => m.promotes!.id));
    const base = h.slots.filter((s) => !(s.type === 'weapon' && /^main-\d+$/.test(s.id))).map((s) => (promotedSlots.has(s.id) ? { ...s, mount: 'main' } : s.mount === 'main' ? { ...s, mount: 'turret' } : s));
    const added: SlotJson[] = e.mounts.filter((m) => m.promotes?.kind !== 'slot').map((m) => ({ id: m.id, type: 'weapon', mount: 'main', at: [m.at[0], m.at[1]], seat: { ...m.seat } }));
    const lastGun = base.reduce((n, s, i) => (s.type === 'weapon' ? i : n), -1);
    const slots = [...base.slice(0, lastGun + 1), ...added, ...base.slice(lastGun + 1)];
    const out: HullJson = { ...h, slots };
    if (h.extraMounts !== undefined) {
      const extras = h.extraMounts.filter((x) => !promotedExtras.has(x.id));
      if (extras.length > 0) out.extraMounts = extras;
      else delete out.extraMounts;
    }
    return out;
  });
}

/** A hull recipe's text with its `main-N` anchors set to the plan's new main mounts (after its gun anchors). */
export function applyMainAnchors(recipe: string, e: MainMountEntry): string {
  const lines = recipe.split('\n');
  const weaponLayer = lines.map((l) => /"id": "weapon-\d+".*"layer": (\d+)/.exec(l)?.[1]).find((x) => x !== undefined) ?? '30';
  const kept = lines.filter((l) => !/^\s*\{ "id": "main-\d+", /.test(l));
  const open = kept.findIndex((l) => /"anchors": \[\s*$/.test(l));
  if (open < 0) throw new Error('recipe anchors are not one per line');
  let after = open;
  for (let i = open + 1; i < kept.length && /^\s*\{ "id": "(weapon|mining|extra)-\d+", /.test(kept[i]!); i++) after = i;
  const indent = /^(\s*)/.exec(kept[open + 1] ?? '    ')![1]!;
  const add = e.mounts.filter((m) => m.promotes === null).map((m) => `${indent}{ "id": "${m.id}", "type": "utility", "x": ${m.at[0]}, "y": ${m.at[1]}, "layer": ${weaponLayer} },`);
  // The block before the new lines keeps its comma; the list's last anchor carries none.
  if (add.length > 0 && after > open) kept[after] = kept[after]!.replace(/\}\s*$/, '},');
  kept.splice(after + 1, 0, ...add);
  const close = kept.findIndex((l, i) => i > open && /^\s*\]/.test(l));
  if (close > 0) kept[close - 1] = kept[close - 1]!.replace(/\},\s*$/, '}');
  return kept.join('\n');
}

/**
 * Read the tracked inputs: content/hulls.json, and the hulls as the hardpoint plan alone gives them (the owner's marks
 * seated, before any main mount: `base`), which is what main mounts are placed on and applied to.
 */
export function readInputs(): { hulls: HullJson[]; base: HullJson[]; plan: PlanFile } {
  const hulls = (JSON.parse(readFileSync(HULLS_PATH, 'utf8')) as { hulls: HullJson[] }).hulls;
  const plan = JSON.parse(readFileSync(PLAN_PATH, 'utf8')) as PlanFile;
  const sizes = (JSON.parse(readFileSync(join(REPO_ROOT, 'content/combat.json'), 'utf8')) as { sizes: ClassSizes }).sizes;
  return { hulls, base: applyPlan(hulls as never, plan, sizes) as unknown as HullJson[], plan };
}

/** Problems between the tracked plan, content/hulls.json, the recipes and what the art gives now (empty: they agree). */
export function mainMountProblems(art: Pick<ArtBuild, 'sprites' | 'recipes' | 'palette' | 'json'>, errors: string[]): string[] {
  const { hulls, base, plan } = readInputs();
  const file = computeMainMounts(art, base, plan, errors);
  const problems: string[] = [];
  if (readFileSync(MAIN_MOUNTS_PATH, 'utf8') !== formatJson(file)) problems.push('content/main-mounts.json differs from the art: run node tools/art/main-mounts.ts --apply');
  if (JSON.stringify(applyMainMounts(base, file)) !== JSON.stringify(hulls)) problems.push('content/hulls.json main mounts differ from content/main-mounts.json: run node tools/art/main-mounts.ts --apply');
  for (const [id, e] of Object.entries(file.hulls)) {
    const recipe = readFileSync(recipePath(id), 'utf8');
    if (applyMainAnchors(recipe, e) !== recipe) problems.push(`${recipePath(id)}: main-N anchors differ from content/main-mounts.json`);
  }
  return problems;
}

if (import.meta.main) {
  const errors: string[] = [];
  const art = buildArt();
  errors.push(...art.errors);
  const { base, plan } = readInputs();
  const file = computeMainMounts(art, base, plan, errors);
  if (errors.length > 0) {
    console.error(`main-mounts failed:\n  ${errors.join('\n  ')}`);
    process.exit(1);
  }
  if (process.argv.includes('--check')) {
    const problems = mainMountProblems(art, errors);
    if (problems.length > 0) {
      console.error(problems.join('\n'));
      process.exit(1);
    }
    console.log('content/main-mounts.json, content/hulls.json and the hull recipes agree with the art');
  } else {
    writeFileSync(MAIN_MOUNTS_PATH, formatJson(file));
    console.log(`wrote ${MAIN_MOUNTS_PATH}`);
    for (const [id, e] of Object.entries(file.hulls)) console.log(`${id}: ${e.mounts.map((m) => `${m.id} ${m.place} at ${m.at.join(',')}${m.promotes ? ` (promotes ${m.promotes.kind} ${m.promotes.id})` : ''}`).join('; ')}${e.remarks.length ? `\n    ${e.remarks.join('\n    ')}` : ''}`);
    if (process.argv.includes('--apply')) {
      const raw = JSON.parse(readFileSync(HULLS_PATH, 'utf8')) as { hulls: HullJson[] };
      writeFileSync(HULLS_PATH, formatJson({ ...raw, hulls: applyMainMounts(base, file) }));
      for (const [id, e] of Object.entries(file.hulls)) writeFileSync(recipePath(id), applyMainAnchors(readFileSync(recipePath(id), 'utf8'), e));
      console.log('applied to content/hulls.json and the hull recipes; now run npm run art:compile -- --update-hashes and node tools/art/hull-arcs.ts');
    }
  }
}
