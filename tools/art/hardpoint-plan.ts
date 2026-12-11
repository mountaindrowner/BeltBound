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
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildArt, REPO_ROOT } from './lib/build.ts';
import { maskOf, noteShift, planHull, solidity, unionMask, type HullPlan, type OwnerHullMarks, type PlannedPoint } from './lib/hardpoint-plan.ts';
import { FORE_BASE, INWARD_PENALTY, LONG_FACE, RACK_FORE, RACK_SIDE, RING_GAP, SEAT_RADIUS, FAR_RADIUS, SEAT_SNAP, SIDE_BASE, TIP_BONUS, TURRET_FAR, TURRET_RADIUS, WALL_RADIUS, WIDE_RADIUS, seatHull, type OwnerSeat, type RingShape, type RingShapes, type SeatedPlan } from './lib/hardpoint-seat.ts';
import { TURRET_RING } from './lib/kit-parts.ts';
import type { CompiledSprite } from './lib/composite.ts';
import { applyMainMounts, MAIN_MOUNTS_PATH, type MainMountFile } from './main-mounts.ts';

/** content/main-mounts.json (M7-MAIN-GUNS), or no main mounts when it is not there yet. */
function readMainMounts(): MainMountFile {
  try {
    return JSON.parse(readFileSync(MAIN_MOUNTS_PATH, 'utf8')) as MainMountFile;
  } catch {
    return { note: '', rules: {}, hulls: {} };
  }
}

export const MARKS_PATH = join(REPO_ROOT, 'docs/design/hardpoints/owner-marks-2026-12-05.json');
/**
 * Marks for hulls added after the owner's marking session (M7-ROSTER-02 onward; docs/design/roster-early-mid-2026-12.md):
 * one file per hull in this folder, the same shape as one entry of the owner's marks, placed by the agent from the
 * roster paper's slot list (for example the Murmur's "one fixed at the nose", the Bell's two mining tools between its
 * tines). Candidate: the owner may re-mark any of them on the Hardpoint Grid page, and the owner's file stays exactly
 * as the owner sent it.
 */
export const NEW_HULL_MARKS_DIR = join(REPO_ROOT, 'docs/design/hardpoints/new-hulls');

/**
 * Every hull's marks: the owner's (2026-12-05), then the new hulls' (NEW_HULL_MARKS_DIR), sorted by file name. A hull
 * marked twice (by the owner and in the folder, or in two files) is refused.
 */
export function readMarks(): OwnerHullMarks[] {
  const owner = (JSON.parse(readFileSync(MARKS_PATH, 'utf8')) as { hulls: OwnerHullMarks[] }).hulls;
  const files = existsSync(NEW_HULL_MARKS_DIR) ? readdirSync(NEW_HULL_MARKS_DIR).filter((f) => f.endsWith('.json')).sort() : [];
  const added = files.map((f) => JSON.parse(readFileSync(join(NEW_HULL_MARKS_DIR, f), 'utf8')) as OwnerHullMarks);
  const seen = new Set(owner.map((o) => o.hull));
  for (const m of added) {
    if (seen.has(m.hull)) throw new Error(`${m.hull}: marked twice (owner's file and ${NEW_HULL_MARKS_DIR}, or two files there)`);
    seen.add(m.hull);
  }
  return [...owner, ...added];
}
export const PLAN_PATH = join(REPO_ROOT, 'content/hardpoint-plan.json');
const HULLS_PATH = join(REPO_ROOT, 'content/hulls.json');

interface HullJson {
  id: string;
  sprite: string;
  spriteByModule?: Record<string, string>;
  slots: { id: string; type: string; mount?: string; at?: [number, number]; seat?: { on: string; hand?: string; plate?: string } }[];
  extraMounts?: { id: string; mount: string; at: [number, number]; size: string; seat?: { on: string; hand?: string; plate?: string } }[];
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

/**
 * The owner's own placements (M6-HARDPOINTS-05; docs/design/hardpoints/gun-placer/owner-sends.json, confirmed
 * 2026-12-06), seated exactly as the owner put them:
 * - Kestrel (third send): a side gun on the outer wall of each nose prong, mirrored, centred on row -18 (the base's
 *   seam on the prong's outline column, rows -19..-17); one turret centred on the mirror line at y 7. The built-in gun
 *   keeps its starboard prong; extra-1 becomes the port prong's gun (a port mount: it takes what it took as a turret)
 *   and extra-2 the centred turret, so the hull keeps one built-in gun and two extra spots.
 * - Hammerhead (third send): missile racks built into the two ends of the rear bar, flush with its outer edge and
 *   mirrored: extra-3 and extra-4 become port and starboard mounts on the bar's end walls (rows 30..38; rows 42..54
 *   since the M7-SHIP-SCALE-HEAVY redraw, seams carried to the new walls), the base centred on each wall so a rack set
 *   in there fills the bar's end.
 * - Meridian One (owner, 2026-12-07): the two nose guns go on the two flat side faces of the nose (its widest run,
 *   rows -59..-54, outline columns -10 and 9) as an exact mirrored pair of side guns, flush long plates at the face's
 *   front end, barrels forward at rest. The rules stacked them as two turrets on the mirror line, which read cramped;
 *   weapon-1 and weapon-2 become port and starboard mounts (ids and count kept). Redrawn at 246 px
 *   (M7-SHIP-SCALE-CAPITAL): the same faces on the new spire, rows -94..-85, outline columns -15 and 14.
 */
export const OWNER_SEATS: Readonly<Record<string, Readonly<Record<string, OwnerSeat>>>> = {
  'hull.union.kestrel': {
    'weapon-1': { mount: 'fixed', on: 'starboard', seam: [7, -20] },
    'extra-1': { mount: 'port', on: 'port', seam: [-8, -20] },
    'extra-2': { mount: 'turret', on: 'top', at: [0, 7] },
  },
  'hull.union.hammerhead': {
    'extra-3': { mount: 'port', on: 'port', seam: [-42, 46] },
    'extra-4': { mount: 'starboard', on: 'starboard', seam: [41, 46] },
  },
  'hull.meridian.meridian-one': {
    'weapon-1': { mount: 'port', on: 'port', seam: [-15, -94] },
    'weapon-2': { mount: 'starboard', on: 'starboard', seam: [14, -94] },
  },
};

/**
 * Hulls redrawn bigger after the owner marked them (M7-SHIP-SCALE-PILOT; owner, 2026-12-10, docs/design/ship-scale/
 * README.md): the growth in drawn length, old to new. The owner's taps were made on the old art; each is carried to the
 * same place on the new art by scaling its intended point (the tap plus the note's shift) about the hull pivot, and the
 * grid square with it, so the marks file stays exactly as the owner sent it and the redraw keeps the owner's layout.
 */
export const RESIZED_MARKS: Readonly<Record<string, { readonly from: number; readonly to: number }>> = {
  'hull.union.mole': { from: 51, to: 62 },
  'hull.helix.specter': { from: 72, to: 104 },
  'hull.helix.leviathan': { from: 145, to: 210 },
  // M7-SHIP-SCALE-MEDIUM: the nine other medium hulls.
  'hull.vela.lantern': { from: 53, to: 65 },
  'hull.ragline.jackal': { from: 53, to: 65 },
  'hull.helix.wasp': { from: 55, to: 67 },
  'hull.ragline.shade': { from: 57, to: 70 },
  'hull.helix.tern': { from: 58, to: 71 },
  'hull.ragline.sifter': { from: 59, to: 72 },
  'hull.tessel.osprey': { from: 59, to: 72 },
  'hull.pelagi.manta': { from: 60, to: 74 },
  'hull.union.mule': { from: 68, to: 84 },
  // M7-SHIP-SCALE-CAPITAL: the other five capitals.
  'hull.tessel.mothership': { from: 153, to: 227 },
  'hull.meridian.meridian-one': { from: 162, to: 246 },
  'hull.union.forge-ark': { from: 165, to: 252 },
  'hull.union.worldbreaker': { from: 173, to: 269 },
  'hull.helix.dominion': { from: 178, to: 280 },
  // M7-SHIP-SCALE-HEAVY: the other nine heavy hulls.
  'hull.helix.bastion': { from: 84, to: 118 },
  'hull.ragline.chimera': { from: 90, to: 126 },
  'hull.union.dredger': { from: 81, to: 115 },
  'hull.meridian.reliquary': { from: 86, to: 121 },
  'hull.glubbi.hearth': { from: 88, to: 123 },
  'hull.vela.nomad': { from: 96, to: 133 },
  'hull.klykk.atlas': { from: 97, to: 134 },
  'hull.union.hammerhead': { from: 94, to: 130 },
  'hull.union.titan': { from: 107, to: 146 },
};

/** A hull's marks carried onto its redrawn art (unchanged for a hull that was not redrawn). */
export function resizeMarks(m: OwnerHullMarks): OwnerHullMarks {
  const r = RESIZED_MARKS[m.hull];
  if (!r) return m;
  const k = r.to / r.from;
  const shift = noteShift(m.note);
  return {
    ...m,
    cellPx: Math.round(m.cellPx * k),
    cells: m.cells.map((c) => ({ ...c, at: [Math.round((c.at[0] + shift) * k) - shift, Math.round(c.at[1] * k)] as const })),
  };
}

/** The turret ring's opaque pixels (outline included), odd and even width, from the compiled kit sprites. */
export function ringShapes(sprites: ReadonlyMap<string, Pick<CompiledSprite, 'raster' | 'pivot'>>): RingShapes {
  const shape = (id: string): RingShape => {
    const s = sprites.get(id);
    if (!s) throw new Error(`the art compiler produces no ${id}`);
    const pixels: [number, number][] = [];
    for (let y = 0; y < s.raster.height; y++) for (let x = 0; x < s.raster.width; x++) if (s.raster.alpha(x, y) !== 0) pixels.push([x, y]);
    return { size: [s.raster.width, s.raster.height], pivot: [s.pivot[0], s.pivot[1]], pixels };
  };
  return { ring: shape(TURRET_RING), wide: shape(`${TURRET_RING}.wide`) };
}

/** The plan for every marked hull, from the marks and the compiled sprites. */
export function computePlan(marks: readonly OwnerHullMarks[], hulls: readonly HullJson[], sprites: ReadonlyMap<string, Sprite>, errors: string[]): PlanFile {
  const out: SeatedPlan[] = [];
  const rings = ringShapes(sprites);
  for (const m of [...marks].map(resizeMarks).sort((a, b) => a.hull.localeCompare(b.hull))) {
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
      out.push(seatHull({ ...plan, mining, remarks: [...plan.remarks, `no mining marks: keeps its ${keep} mining slot${keep > 1 ? 's' : ''} from before, at the recipe's tool anchor${keep > 1 ? 's' : ''} (owner question)`] }, mask, rings, OWNER_SEATS[hull.id]));
    } else out.push(seatHull(plan, mask, rings, OWNER_SEATS[hull.id]));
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
      seat: "M6-HARDPOINTS-05 (the owner's rules confirmed 2026-12-06), tools/art/lib/hardpoint-seat.ts: each edge mount (fixed, port, starboard) docks its gun kit's base, a flat plate with no outline (sideways on a side wall; the long plate where the face takes it, else the short one, or the tip plate for a centred gun on a needle nose), with its wide edge on a straight face of the hull outline, every seam pixel on the face (never a corner, never past the face's end), its outer row out in space; at the face's tip, rear end or exact centre, or at the hardpoint's own height on a long face (with no straight face within wideRadius, the nearest one within wallRadius: an outer wall or wing end); at is the barrel's hinge on the middle of the base's outer edge (a side gun at rest points forward). A missile rack fitted there is set into the hull (rackSide, rackFore), so every edge seat leaves room for one. Turrets: a 12 px ring (11 on a hull whose mirror line runs through a pixel column) wholly inside the hull, at least ringGap px from every other ring; mirrored pairs move together, a pair that will not fit apart goes on the mirror line, and if two rings will not fit there either the pair becomes mirrored port and starboard mounts (converted; spot ids and counts kept). Mirrored pairs are seated together and mirror exactly. ownerSeats: placed as the owner sent them. Cost: px from the hardpoint to the middle of the seam, plus inwardPenalty on a face toward the axis, less tipBonus at a nub's free tip",
      sideBase: `${SIDE_BASE.depth}x${SIDE_BASE.length} (short plate ${SIDE_BASE.depth}x${SIDE_BASE.shortLength})`,
      foreBase: `${FORE_BASE.width}x${FORE_BASE.depth} (${FORE_BASE.wideWidth} wide on an integer axis; short plate ${FORE_BASE.shortWidth}, ${FORE_BASE.shortWideWidth} wide; tip plate ${FORE_BASE.tipWideWidth} wide, centred on a needle nose)`,
      rackSide: `${RACK_SIDE.depth}x${RACK_SIDE.length}`,
      rackFore: `${RACK_FORE.width}x${RACK_FORE.depth} (${RACK_FORE.wideWidth} wide on an integer axis)`,
      ringGap: RING_GAP,
      turretRadius: TURRET_RADIUS,
      turretFar: TURRET_FAR,
      seatRadius: SEAT_RADIUS,
      farRadius: FAR_RADIUS,
      wideRadius: WIDE_RADIUS,
      wallRadius: WALL_RADIUS,
      longFace: LONG_FACE,
      seatSnap: SEAT_SNAP,
      inwardPenalty: INWARD_PENALTY,
      tipBonus: TIP_BONUS,
      ownerSeats: 'docs/design/hardpoints/gun-placer/owner-sends.json: Kestrel (prong guns, centred turret) and Hammerhead (rear-bar racks); Meridian One (nose side guns, owner 2026-12-07); tools/art/hardpoint-plan.ts OWNER_SEATS',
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
/**
 * content/hulls.json as the plan and the main mounts give it (M7-MAIN-GUNS): the plan's hardpoints, then the main
 * mounts of content/main-mounts.json (tools/art/main-mounts.ts) on top. What --check compares and --apply writes.
 */
export function plannedHulls(hulls: readonly HullJson[], plan: PlanFile, sizes: ClassSizes): HullJson[] {
  type MainHulls = Parameters<typeof applyMainMounts>[0];
  return applyMainMounts(applyPlan(hulls, plan, sizes) as unknown as MainHulls, readMainMounts()) as unknown as HullJson[];
}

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
  const marks = readMarks();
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
    // The main mounts (M7-MAIN-GUNS, tools/art/main-mounts.ts) go on after the plan: they are part of content/hulls.json too.
    const applied = plannedHulls(hulls, plan, sizes);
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
      // The main mounts (M7-MAIN-GUNS) are kept as content/main-mounts.json has them; re-run tools/art/main-mounts.ts --apply after a re-plan.
      writeFileSync(HULLS_PATH, formatJson({ ...raw, hulls: plannedHulls(raw.hulls, plan, sizes) }));
      for (const p of plan.hulls) {
        const file = recipePath(p.hull);
        writeFileSync(file, applyAnchors(readFileSync(file, 'utf8'), p));
      }
      console.log('applied to content/hulls.json and the hull recipes; now run npm run art:compile -- --update-hashes and node tools/art/hull-arcs.ts');
    }
  }
}
