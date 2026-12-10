import { arcsContain, arcsSpan, intersectArcs } from '../../../src/domain/arc-set.ts';
import type { ArcDef, HullMountKind } from '../../../src/domain/content-types.ts';
import type { CompiledSprite } from './composite.ts';

/**
 * Hull-occlusion arcs (M6-COMBAT-05; owner: "It should swivel at least in every area as far as it doesn't cross over
 * the main ship. Or the mining laser."). For every gun hardpoint and every mining emitter of every hull, cast a ray from
 * the hardpoint at each whole degree and keep the bearings whose line of fire does not pass over the hull's own opaque
 * pixels (in every sprite the hull can show: its base and its composites). Deterministic and offline; written into
 * content/hull-arcs.json by tools/art/hull-arcs.ts and checked against the art by `npm run validate:content`.
 *
 * - The ray is a bullet's width (three parallel lines 0.8 px apart) so it cannot thread a diagonal pixel gap.
 * - Rim mounts (fixed, side, the mining emitter) are kits snapped onto the deck near its edge. Each clears the deck plate
 *   it stands on: pixels closer to the hardpoint than its plate (its shortest way off the hull, plus `slackPx`, at
 *   least `minPlatePx`, at most `maxPlatePx`) never block. Beyond the plate the shot may pass over a thin lip or prong
 *   (`lipPx` of hull in all); more than that is the body, and blocks. So a side gun reaches out over its own flank and
 *   along it, never across the ship; a nose gun reaches ahead and to the sides, never back over the hull.
 * - Raised mounts fire over the deck: only the ship's own engines and their plumes block them (a segment `plumePx` long
 *   behind each exhaust anchor, and each engine anchor, `plumeRadiusPx` wide), so their blind arc is the stern of their
 *   own drive (M6-COMBAT-01's "blind astern", taken from the art). Every dorsal turret is raised; so is a rim mount
 *   the art sets so deep in the hull that its rim arcs inside its mount's cap span less than `minRimSpanDeg` (it stands
 *   on a barbette: the Dominion's broadside batteries, the Nomad's guns behind its forward prongs), and a mining emitter
 *   whose rim beam cannot reach dead ahead (flying at a rock must bring the cutter to bear: the Lantern's arm-mounted
 *   cutter, tucked behind its claws). `raised` records it.
 * - Bearing noise is cleaned the same way every time: blocked runs of `fillBlockedDeg` or fewer degrees are opened (a
 *   one-pixel spike), then open runs narrower than `minOpenDeg` are closed (a gun never aims through a slit).
 * - Arcs are conservative: a run of open whole degrees s..e becomes the arc from s to e.
 */

export interface HullArcMethod {
  readonly slackPx: number;
  readonly minPlatePx: number;
  readonly maxPlatePx: number;
  readonly lipPx: number;
  readonly minRimSpanDeg: number;
  readonly rayStepPx: number;
  readonly rayHalfWidthPx: number;
  readonly plumePx: number;
  readonly plumeRadiusPx: number;
  readonly fillBlockedDeg: number;
  readonly minOpenDeg: number;
}

export const HULL_ARC_METHOD: HullArcMethod = { slackPx: 3, minPlatePx: 3, maxPlatePx: 10, lipPx: 4, minRimSpanDeg: 60, rayStepPx: 0.25, rayHalfWidthPx: 0.4, plumePx: 14, plumeRadiusPx: 2.5, fillBlockedDeg: 2, minOpenDeg: 8 };

export interface HardpointArcs {
  readonly at: readonly [number, number];
  /** The deck plate it clears (px from the hardpoint); a raised mount's is 0 (it fires over the deck). */
  readonly platePx: number;
  /** Fires over the deck (a turret, or a rim mount set deep in the hull): only its own drive blocks it. */
  readonly raised: boolean;
  /** Bearings its line of fire clears the hull (degrees, clockwise from the nose). */
  readonly clear: readonly ArcDef[];
}

export interface HullArcEntry {
  /** The sprites whose pixels were cast against (the base and its composites). */
  readonly sprites: readonly string[];
  readonly guns: Readonly<Record<string, HardpointArcs>>;
  /** Each mining slot's emitter (M6-HARDPOINTS-01: its `at`; a slot without one, the art's first `beam` anchor, else the nose). */
  readonly mining?: Readonly<Record<string, HardpointArcs>>;
  /** Planned extra spots (M6-HARDPOINTS-01), cast as their mount kind would be. */
  readonly extras?: Readonly<Record<string, HardpointArcs>>;
}

export interface HullArcsFile {
  readonly note: string;
  readonly method: HullArcMethod;
  readonly hulls: Readonly<Record<string, HullArcEntry>>;
}

type Sprite = Pick<CompiledSprite, 'raster' | 'pivot' | 'anchors'>;

function opaqueAt(sprites: readonly Sprite[], x: number, y: number): boolean {
  for (const s of sprites) if (s.raster.alpha(Math.floor(s.pivot[0] + x), Math.floor(s.pivot[1] + y)) !== 0) return true;
  return false;
}

function segDistance(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Runs of equal values round a circle of 360 entries, as [start, length, value]. */
function runs(open: readonly boolean[]): [number, number, boolean][] {
  if (open.every((v) => v === open[0])) return [[0, 360, open[0]!]];
  // Start at a change so no run wraps.
  let first = 0;
  while (open[first] === open[(first + 359) % 360]) first++;
  const out: [number, number, boolean][] = [];
  for (let k = 0; k < 360; k++) {
    const i = (first + k) % 360;
    const last = out[out.length - 1];
    if (last && last[2] === open[i]) last[1]++;
    else out.push([i, 1, open[i]!]);
  }
  return out;
}

/** The deck plate a hardpoint stands on: its shortest way off the hull plus the slack, within the method's limits. */
export function platePx(sprites: readonly Sprite[], at: readonly [number, number], method: HullArcMethod = HULL_ARC_METHOD): number {
  let shortest = Infinity;
  for (let deg = 0; deg < 360; deg++) {
    const r = (deg * Math.PI) / 180;
    let t = 0;
    while (t < method.maxPlatePx && opaqueAt(sprites, at[0] + Math.sin(r) * t, at[1] - Math.cos(r) * t)) t += method.rayStepPx;
    shortest = Math.min(shortest, t);
  }
  return Math.min(method.maxPlatePx, Math.max(method.minPlatePx, shortest + method.slackPx));
}

/** The open bearings of one hardpoint, cleaned and turned into arcs, and the plate it clears. */
export function castArcs(sprites: readonly Sprite[], at: readonly [number, number], raised: boolean, method: HullArcMethod = HULL_ARC_METHOD): { platePx: number; clear: ArcDef[] } {
  const base = sprites[0]!;
  const plate = raised ? 0 : platePx(sprites, at, method);
  const reach = Math.max(...sprites.map((s) => Math.hypot(s.raster.width, s.raster.height))) + Math.hypot(at[0], at[1]) + 2;
  const plumes = raised
    ? base.anchors.flatMap((a) => (a.type === 'exhaust' ? [[a.x, a.y, a.x, a.y + method.plumePx] as const] : a.type === 'engine' ? [[a.x, a.y, a.x, a.y] as const] : []))
    : [];
  const blocked = (x: number, y: number): boolean => (raised ? plumes.some((p) => segDistance(x, y, p[0], p[1], p[2], p[3]) <= method.plumeRadiusPx) : opaqueAt(sprites, x, y));
  let open: boolean[] = [];
  for (let deg = 0; deg < 360; deg++) {
    const r = (deg * Math.PI) / 180;
    const dx = Math.sin(r);
    const dy = -Math.cos(r);
    // How much hull the shot passes over beyond its plate: a thin lip or prong it clears, the body it does not.
    const allowance = raised ? 0 : method.lipPx;
    let over = 0;
    for (let t = plate; t <= reach && over <= allowance; t += method.rayStepPx) {
      if ([-method.rayHalfWidthPx, 0, method.rayHalfWidthPx].some((o) => blocked(at[0] + dx * t - dy * o, at[1] + dy * t + dx * o))) over += method.rayStepPx;
    }
    open.push(over <= allowance);
  }
  // Clean: open one-pixel spikes, then close slits.
  for (const [start, len, value] of runs(open)) if (!value && len <= method.fillBlockedDeg && len < 360) for (let k = 0; k < len; k++) open[(start + k) % 360] = true;
  const cleaned = [...open];
  for (const [start, len, value] of runs(open)) if (value && len < method.minOpenDeg) for (let k = 0; k < len; k++) cleaned[(start + k) % 360] = false;
  open = cleaned;
  const out: ArcDef[] = [];
  for (const [start, len, value] of runs(open)) {
    if (!value) continue;
    if (len >= 360) return { platePx: plate, clear: [{ centre: 0, width: 360 }] };
    // Degrees start .. start+len-1 are open: the arc between those two bearings.
    let centre = start + (len - 1) / 2;
    if (centre > 180) centre -= 360;
    out.push({ centre, width: len - 1 });
  }
  return { platePx: plate, clear: out.sort((a, b) => a.centre - b.centre) };
}

/** The mining emitter a hull's art fires its cutter beam from: the first `beam` anchor, else the top of the nose (the renderer's rule). */
export function cutterPoint(sprite: Sprite): readonly [number, number] {
  const beam = sprite.anchors.find((a) => a.type === 'beam');
  return beam ? [beam.x, beam.y] : [0, -sprite.pivot[1]];
}

/** What the cast needs of a hull (content/hulls.json as written). */
export interface HullShape {
  readonly id: string;
  readonly sprite: string;
  readonly spriteByModule?: Readonly<Record<string, string>> | undefined;
  readonly slots: readonly { readonly id: string; readonly type: string; readonly mount?: HullMountKind | undefined; readonly at?: readonly [number, number] | undefined }[];
  readonly extraMounts?: readonly { readonly id: string; readonly mount: HullMountKind; readonly at: readonly [number, number] }[] | undefined;
}

/**
 * One hardpoint: a turret raised; a rim mount cast at the rim, raised instead when that leaves it under `minRimSpanDeg`
 * inside its cap (or, for the mining emitter, without dead ahead).
 */
export function hardpointArcs(sprites: readonly Sprite[], at: readonly [number, number], kind: HullMountKind | 'cutter', cap: readonly ArcDef[], method: HullArcMethod = HULL_ARC_METHOD): HardpointArcs {
  const point: [number, number] = [at[0], at[1]];
  if (kind !== 'turret' && kind !== 'main') {
    const rim = castArcs(sprites, at, false, method);
    const reach = intersectArcs(rim.clear, cap);
    if (arcsSpan(reach) >= method.minRimSpanDeg && (kind !== 'cutter' || arcsContain(reach, 0))) return { at: point, raised: false, ...rim };
  }
  return { at: point, raised: true, ...castArcs(sprites, at, true, method) };
}

/**
 * Every hull's hardpoint arcs from the compiled sprites, given each mount kind's cap (content/combat.json `mounts`; the
 * mining emitter is capped all round). Errors for a hull whose sprite is missing.
 */
export function computeHullArcs(hullList: readonly HullShape[], sprites: ReadonlyMap<string, Sprite>, caps: Readonly<Record<HullMountKind, readonly ArcDef[]>>, errors: string[]): HullArcsFile {
  const hulls: Record<string, HullArcEntry> = {};
  for (const hull of [...hullList].sort((a, b) => a.id.localeCompare(b.id))) {
    const ids = [hull.sprite, ...[...new Set(Object.values(hull.spriteByModule ?? {}))].sort()];
    const shown = ids.flatMap((id) => {
      const s = sprites.get(id);
      if (!s) errors.push(`${hull.id}: sprite ${id} is not produced by the art compiler`);
      return s ? [s] : [];
    });
    if (shown.length === 0) continue;
    const guns: Record<string, HardpointArcs> = {};
    for (const slot of hull.slots) {
      if (slot.type !== 'weapon' || slot.at === undefined || slot.mount === undefined) continue;
      guns[slot.id] = hardpointArcs(shown, slot.at, slot.mount, caps[slot.mount]);
    }
    const mining: Record<string, HardpointArcs> = {};
    for (const slot of hull.slots) if (slot.type === 'mining') mining[slot.id] = hardpointArcs(shown, slot.at ?? cutterPoint(shown[0]!), 'cutter', [{ centre: 0, width: 360 }]);
    const extras: Record<string, HardpointArcs> = {};
    for (const e of hull.extraMounts ?? []) extras[e.id] = hardpointArcs(shown, e.at, e.mount, caps[e.mount]);
    hulls[hull.id] = { sprites: ids, guns, ...(Object.keys(mining).length > 0 ? { mining } : {}), ...(Object.keys(extras).length > 0 ? { extras } : {}) };
  }
  return {
    note: 'Generated by node tools/art/hull-arcs.ts from the compiled hull sprites (M6-COMBAT-05, M6-HARDPOINTS-01): the bearings each gun hardpoint, mining emitter and planned extra spot can fire on without its line of fire crossing the hull. Do not edit by hand; npm run validate:content checks it against the art.',
    method: HULL_ARC_METHOD,
    hulls,
  };
}
