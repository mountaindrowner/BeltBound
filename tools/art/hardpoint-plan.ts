/**
 * node tools/art/hardpoint-plan.ts [--check] [--apply]
 *
 * M6-HARDPOINTS-01: turns the owner's Hardpoint Grid marks (docs/design/hardpoints/owner-marks-2026-12-05.json) into
 * aligned hull hardpoints (tools/art/lib/hardpoint-plan.ts has the rules) and writes the reviewable plan to
 * content/hardpoint-plan.json. M6-HARDPOINTS-04: then docks each gun kit flush on the hull (tools/art/lib/hardpoint-seat.ts):
 * an edge mount's hardpoint becomes its seated barrel's hinge, and every gun gets the `seat` its kit is drawn with. Deterministic and offline: it reads the compiled hull sprites, never the plan it wrote.
 *
 * - no flag: write content/hardpoint-plan.json.
 * - `--check`: write nothing; fail when the tracked plan differs from the marks and the art, or when content/hulls.json
 *   or a hull recipe's anchors are not the plan's points.
 * - `--apply`: write the plan, then put it into the game's single source, content/hulls.json (weapon slots with mount
 *   and `at`, mining slots with `at`, `extraMounts`), and the hull recipes' `weapon-N` / `mining-N` anchors. Then run
 *   `npm run art:compile -- --update-hashes` and `node tools/art/hull-arcs.ts`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildArt, REPO_ROOT } from './lib/build.ts';
import { maskOf, planHull, solidity, unionMask, type HullPlan, type OwnerHullMarks, type PlannedPoint } from './lib/hardpoint-plan.ts';
import { FORE_BASE, INWARD_PENALTY, LONG_FACE, SEAT_RADIUS, FAR_RADIUS, SEAT_SNAP, SIDE_BASE, TIP_BONUS, seatHull, type SeatedPlan } from './lib/hardpoint-seat.ts';
import type { CompiledSprite } from './lib/composite.ts';

export const MARKS_PATH = join(REPO_ROOT, 'docs/design/hardpoints/owner-marks-2026-12-05.json');
export const PLAN_PATH = join(REPO_ROOT, 'content/hardpoint-plan.json');
const HULLS_PATH = join(REPO_ROOT, 'content/hulls.json');

interface HullJson {
  id: string;
  sprite: string;
  spriteByModule?: Record<string, string>;
  slots: { id: string; type: string; mount?: string; at?: [number, number]; seat?: { on: string; hand?: string } }[];
  extraMounts?: { id: string; mount: string; at: [number, number]; size: string; seat?: { on: string; hand?: string } }[];
  [k: string]: unknown;
}

/** content/combat.json `sizes`: the module sizes each hull class takes, smallest first. */
export type ClassSizes = Readonly<Record<string, readonly string[]>>;

/**
 * An extra spot's size (M6-HARDPOINTS-01, for M6-HARDPOINTS-02's shipyard): the largest module size the hull's class
 * takes (content/combat.json `sizes`), so an opened spot fits what the hull's own weapon slots fit.
 */
export function spotSize(sizes: ClassSizes, hullClass: unknown): string {
  const list = typeof hullClass === 'string' ? sizes[hullClass] : undefined;
  if (list === undefined || list.length === 0) throw new Error(`no module sizes for hull class ${String(hullClass)}`);
  return list[list.length - 1]!;
}

export interface PlanFile {
  readonly note: string;
  readonly rules: Readonly<Record<string, number | string>>;
  readonly hulls: readonly SeatedPlan[];
}

type Sprite = Pick<CompiledSprite, 'raster' | 'pivot'> & { readonly anchors?: CompiledSprite['anchors'] };

/**
 * Hulls that could mine before M6-HARDPOINTS-01 but carry no mining mark (the Mule, the chapter 5 fleet miner and solo
 * hauler): an unmarked category is read as "not placed", not "removed", so the hull keeps its mining slots, each at its
 * recipe's `tool-N` mining anchor. An owner question (docs/production/DECISIONS.md); remove the entry to honour the
 * marks literally.
 */
export const UNMARKED_MINING_KEPT: Readonly<Record<string, number>> = { 'hull.union.mule': 1 };

/** The plan for every marked hull, from the marks and the compiled sprites. */
export function computePlan(marks: readonly OwnerHullMarks[], hulls: readonly HullJson[], sprites: ReadonlyMap<string, Sprite>, errors: string[]): PlanFile {
  const out: SeatedPlan[] = [];
  for (const m of [...marks].sort((a, b) => a.hull.localeCompare(b.hull))) {
    const hull = hulls.find((h) => h.id === m.hull);
    if (!hull) {
      errors.push(`${m.hull}: marked but not in content/hulls.json`);
      continue;
    }
    const shown = [hull.sprite, ...new Set(Object.values(hull.spriteByModule ?? {}))].flatMap((id) => {
      const s = sprites.get(id);
      if (!s) errors.push(`${hull.id}: sprite ${id} is not produced by the art compiler`);
      return s ? [maskOf(s.raster, s.pivot)] : [];
    });
    if (shown.length === 0) continue;
    // The bare hull art (a composite's bolt-on kit, like the Kestrel's cutter, does not make the hull asymmetric).
    const bare = sprites.get(hull.id);
    const mask = unionMask(shown);
    const plan = planHull(m, mask, bare ? maskOf(bare.raster, bare.pivot) : shown[0]);
    const keep = UNMARKED_MINING_KEPT[hull.id] ?? 0;
    if (keep > 0 && plan.mining.length === 0) {
      const mining = Array.from({ length: keep }, (_, i): PlannedPoint => {
        const a = bare?.anchors?.find((x) => x.id === `tool-${i + 1}`);
        if (!a) errors.push(`${hull.id}: keeps mining-${i + 1} but its recipe has no tool-${i + 1} anchor`);
        const at: [number, number] = a ? [a.x, a.y] : [0, 0];
        return { id: `mining-${i + 1}`, what: 'mining', at, marked: at, placed: 'kept', moved: 0, solidity: Math.round(solidity(mask, at) * 1000) / 1000 };
      });
      out.push(seatHull({ ...plan, mining, remarks: [...plan.remarks, `no mining marks: keeps its ${keep} mining slot${keep > 1 ? 's' : ''} from before, at the recipe's tool anchor${keep > 1 ? 's' : ''} (owner question)`] }, mask));
    } else out.push(seatHull(plan, mask));
  }
  for (const h of hulls) if (h.slots.some((s) => s.type === 'weapon') && !marks.some((m) => m.hull === h.id)) errors.push(`${h.id}: has guns but no owner marks`);
  return {
    note: 'Generated by node tools/art/hardpoint-plan.ts (M6-HARDPOINTS-01) from the owner\'s Hardpoint Grid marks (docs/design/hardpoints/owner-marks-2026-12-05.json) and the compiled hull art; rules in tools/art/lib/hardpoint-plan.ts. Points are pixel-edge coordinates from the hull pivot, ship facing north. content/hulls.json is what the game reads; --apply writes the plan into it. Extra spots are planned only: not purchasable yet (owner question). M6-HARDPOINTS-04: each gun is then seated (rules.seat): `at` is the seated hinge, `seated.from` the point before. Candidate until the owner approves.',
    rules: {
      shift: 'note shift applied to the tapped square centres (+ right, - left; "2 to 3" and "3 or 4" read as 3)',
      symmetricScore: 0.92,
      pairSquares: 1.25,
      centreSquares: 0.75,
      interiorSolidity: 0.9,
      frontShare: 0.4,
      noseHalfWidth: 0.3,
      maxSnapSquares: 3,
      mount: 'interior (8x8 block solidity >= interiorSolidity) = turret, fires in any direction over the deck; outline: fixed if in the front frontShare of the hull and within noseHalfWidth of its half-width from the axis, turret if on the axis astern, else port or starboard by side',
      order: 'ids front to back, then port before starboard',
      seat: "M6-HARDPOINTS-04, tools/art/lib/hardpoint-seat.ts: each edge mount (fixed, port, starboard) docks its gun kit's base flush on the nearest straight face of the hull outline, outside the hull (the base's hull-side outline on the face's outline pixels, its body on no hull), at the face's tip, rear end or exact centre, or at the hardpoint's own height on a long face; at becomes the barrel's hinge on the base's hull-side front corner. Mirrored pairs are seated together and mirror exactly. Turrets keep their ring (top). Cost: px from the hardpoint to the middle of the seam, plus inwardPenalty on a face toward the axis, less tipBonus at a nub's free tip",
      sideBase: `${SIDE_BASE.depth}x${SIDE_BASE.length}`,
      foreBase: `${FORE_BASE.width}x${FORE_BASE.depth} (${FORE_BASE.wideWidth} wide on an integer axis)`,
      seatRadius: SEAT_RADIUS,
      farRadius: FAR_RADIUS,
      longFace: LONG_FACE,
      seatSnap: SEAT_SNAP,
      inwardPenalty: INWARD_PENALTY,
      tipBonus: TIP_BONUS,
    },
    hulls: out,
  };
}

/** JSON with short number arrays kept on one line (the repository's hand style). */
export function formatJson(value: unknown): string {
  return (
    JSON.stringify(value, null, 2)
      .replace(/\[\s+(-?\d+(?:\.\d+)?),\s+(-?\d+(?:\.\d+)?)\s+\]/g, '[$1, $2]')
      .replace(/\{\s+"kick": (\d+),\s+"cooldownSeconds": ([\d.]+)\s+\}/g, '{ "kick": $1, "cooldownSeconds": $2 }') + '\n'
  );
}

/** Hulls with the plan applied: guns, mining emitters and extra spots; other slots kept in their order. */
export function applyPlan(hulls: readonly HullJson[], plan: PlanFile, sizes: ClassSizes): HullJson[] {
  return hulls.map((h) => {
    const p = plan.hulls.find((x) => x.hull === h.id);
    if (!p) return h;
    const kept = h.slots.filter((s) => s.type !== 'weapon' && s.type !== 'mining');
    const mining = p.mining.map((m) => ({ id: m.id, type: 'mining', at: [m.at[0], m.at[1]] as [number, number] }));
    const guns = p.guns.map((g) => ({ id: g.id, type: 'weapon', mount: g.mount!, at: [g.at[0], g.at[1]] as [number, number], seat: { ...g.seat } }));
    const out: HullJson = { ...h, slots: [...mining, ...guns, ...kept] };
    delete out.extraMounts;
    if (p.extras.length > 0) {
      // Keep key order readable: extraMounts right after slots.
      const ordered: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(out)) {
        ordered[k] = v;
        if (k === 'slots') ordered['extraMounts'] = p.extras.map((e) => ({ id: e.id, mount: e.mount!, at: [e.at[0], e.at[1]], size: spotSize(sizes, h['class']), seat: { ...e.seat } }));
      }
      return ordered as HullJson;
    }
    return out;
  });
}

/**
 * A hull recipe's text with its `weapon-N`, `mining-N` and `extra-N` anchors replaced by the plan's points (an extra
 * spot's anchor is where a gun fitted there is drawn and fires from, once a shipyard opens it, M6-HARDPOINTS-02).
 */
export function applyAnchors(recipe: string, p: HullPlan | SeatedPlan): string {
  const lines = recipe.split('\n');
  const weaponLayer = lines.map((l) => /"id": "weapon-\d+".*"layer": (\d+)/.exec(l)?.[1]).find((x) => x !== undefined) ?? '30';
  const kept = lines.filter((l) => !/^\s*\{ "id": "(weapon|mining|extra)-\d+", /.test(l));
  const at = kept.findIndex((l) => /"anchors": \[\s*$/.test(l));
  if (at < 0) throw new Error(`${p.hull}: recipe anchors are not one per line`);
  const indent = /^(\s*)/.exec(kept[at + 1] ?? '    ')![1]!;
  const add = [
    ...p.guns.map((g) => `${indent}{ "id": "${g.id}", "type": "utility", "x": ${g.at[0]}, "y": ${g.at[1]}, "layer": ${weaponLayer} },`),
    ...p.mining.map((m) => `${indent}{ "id": "${m.id}", "type": "mining", "x": ${m.at[0]}, "y": ${m.at[1]}, "layer": 30 },`),
    ...p.extras.map((e) => `${indent}{ "id": "${e.id}", "type": "utility", "x": ${e.at[0]}, "y": ${e.at[1]}, "layer": ${weaponLayer} },`),
  ];
  kept.splice(at + 1, 0, ...add);
  // The list's last anchor carries no comma (a removed anchor may have been the last).
  const close = kept.findIndex((l, i) => i > at && /^\s*\]/.test(l));
  if (close > 0) kept[close - 1] = kept[close - 1]!.replace(/\},\s*$/, '}');
  return kept.join('\n');
}

/** The hull recipe file of a hull id (art/recipes/hulls/<name>.json). */
export function recipePath(hullId: string): string {
  return join(REPO_ROOT, 'art/recipes/hulls', `${hullId.split('.')[2]}.json`);
}

if (import.meta.main) {
  const errors: string[] = [];
  const art = buildArt();
  errors.push(...art.errors);
  const marks = (JSON.parse(readFileSync(MARKS_PATH, 'utf8')) as { hulls: OwnerHullMarks[] }).hulls;
  const hulls = (JSON.parse(readFileSync(HULLS_PATH, 'utf8')) as { hulls: HullJson[] }).hulls;
  const sizes = (JSON.parse(readFileSync(join(REPO_ROOT, 'content/combat.json'), 'utf8')) as { sizes: ClassSizes }).sizes;
  const plan = computePlan(marks, hulls, art.sprites, errors);
  if (errors.length > 0) {
    console.error(`hardpoint-plan failed:\n  ${errors.join('\n  ')}`);
    process.exit(1);
  }
  const text = formatJson(plan);
  if (process.argv.includes('--check')) {
    const problems: string[] = [];
    if (readFileSync(PLAN_PATH, 'utf8') !== text) problems.push('content/hardpoint-plan.json differs from the marks and the art: run node tools/art/hardpoint-plan.ts');
    const applied = applyPlan(hulls, plan, sizes);
    if (JSON.stringify(applied) !== JSON.stringify(hulls)) problems.push('content/hulls.json hardpoints differ from the plan: run node tools/art/hardpoint-plan.ts --apply');
    for (const p of plan.hulls) {
      const recipe = readFileSync(recipePath(p.hull), 'utf8');
      if (applyAnchors(recipe, p) !== recipe) problems.push(`${recipePath(p.hull)}: anchors differ from the plan`);
    }
    if (problems.length > 0) {
      console.error(problems.join('\n'));
      process.exit(1);
    }
    console.log('the hardpoint plan, content/hulls.json and the hull recipes agree');
  } else {
    writeFileSync(PLAN_PATH, text);
    console.log(`wrote ${PLAN_PATH}`);
    if (process.argv.includes('--apply')) {
      const raw = JSON.parse(readFileSync(HULLS_PATH, 'utf8')) as { hulls: HullJson[] };
      writeFileSync(HULLS_PATH, formatJson({ ...raw, hulls: applyPlan(raw.hulls, plan, sizes) }));
      for (const p of plan.hulls) {
        const file = recipePath(p.hull);
        writeFileSync(file, applyAnchors(readFileSync(file, 'utf8'), p));
      }
      console.log('applied to content/hulls.json and the hull recipes; now run npm run art:compile -- --update-hashes and node tools/art/hull-arcs.ts');
    }
  }
}
