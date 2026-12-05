import type { ArcDef, CombatRulesDef, MountKind } from './content-types.ts';
import { normalizeAngle } from './flight.ts';

/**
 * Sets of firing arcs (M6-COMBAT-05). A gun's reach is a list of arcs (centre and whole width in degrees, clockwise
 * from the nose): its mount kind's cap (content/combat.json `mounts`) intersected with the bearings its hardpoint can
 * see past its own hull (content/hull-arcs.json, cast from the hull's art by tools/art/hull-arcs.ts). Pure and
 * stateless; all angles in degrees except where a function says radians.
 */

const DEG = Math.PI / 180;
/** Slack at an arc's edge, so a target exactly on it (a float a hair off) still counts as in. */
const EDGE = 1e-6;

/** Degrees into [0, 360). */
function wrap360(d: number): number {
  const r = d % 360;
  return r < 0 ? r + 360 : r;
}

/** An arc as one or two plain intervals [start, end] inside [0, 360]. */
function intervals(a: ArcDef): [number, number][] {
  if (a.width >= 360) return [[0, 360]];
  const start = wrap360(a.centre - a.width / 2);
  const end = start + a.width;
  return end <= 360 ? [[start, end]] : [[start, 360], [0, end - 360]];
}

/** Sorted, merged plain intervals back into arcs (an interval touching both 0 and 360 joins across the stern). */
function toArcs(list: readonly (readonly [number, number])[]): ArcDef[] {
  const sorted = list.filter(([s, e]) => e - s > EDGE).map(([s, e]) => [s, e] as [number, number]).sort((x, y) => x[0] - y[0]);
  const merged: [number, number][] = [];
  for (const [s, e] of sorted) {
    const last = merged[merged.length - 1];
    if (last && s <= last[1] + EDGE) last[1] = Math.max(last[1], e);
    else merged.push([s, e]);
  }
  if (merged.length === 1 && merged[0]![0] <= EDGE && merged[0]![1] >= 360 - EDGE) return [{ centre: 0, width: 360 }];
  if (merged.length > 1 && merged[0]![0] <= EDGE && merged[merged.length - 1]![1] >= 360 - EDGE) {
    const first = merged.shift()!;
    const last = merged.pop()!;
    merged.push([last[0], 360 + first[1]]);
  }
  return merged.map(([s, e]) => {
    const width = Math.round((e - s) * 1e6) / 1e6;
    let centre = Math.round(wrap360((s + e) / 2) * 1e6) / 1e6;
    if (centre > 180) centre -= 360;
    return { centre: centre + 0, width };
  });
}

/** The bearings in both `a` and `b`. */
export function intersectArcs(a: readonly ArcDef[], b: readonly ArcDef[]): ArcDef[] {
  const out: [number, number][] = [];
  for (const [s1, e1] of a.flatMap(intervals)) for (const [s2, e2] of b.flatMap(intervals)) {
    const s = Math.max(s1, s2);
    const e = Math.min(e1, e2);
    if (e > s) out.push([s, e]);
  }
  return toArcs(out);
}

/** The bearings in any of the lists. */
export function unionArcs(lists: readonly (readonly ArcDef[])[]): ArcDef[] {
  return toArcs(lists.flatMap((l) => l.flatMap(intervals)));
}

/** Total width of a set of arcs in degrees (the arcs of one set never overlap). */
export function arcsSpan(arcs: readonly ArcDef[]): number {
  return arcs.reduce((n, a) => n + a.width, 0);
}

/** Is a relative bearing (radians, 0 the nose, clockwise) inside one of the arcs? */
export function arcsContain(arcs: readonly ArcDef[], bearing: number): boolean {
  return arcs.some((a) => a.width >= 360 || Math.abs(normalizeAngle(bearing - a.centre * DEG)) <= (a.width * DEG) / 2 + EDGE);
}

/**
 * Where a gun with these arcs points for a target at `bearing` (radians, relative to the hull): the bearing itself when
 * it is inside an arc, else the nearest arc edge (the gun parks at its limit; M6-COMBAT-03 "a mount's art shows what it
 * can reach"). An empty set points at the nose.
 */
export function aimWithin(arcs: readonly ArcDef[], bearing: number): number {
  if (arcsContain(arcs, bearing)) return normalizeAngle(bearing);
  let best = 0;
  let bestOff = Infinity;
  for (const a of arcs) {
    for (const edge of [a.centre - a.width / 2, a.centre + a.width / 2]) {
      const off = Math.abs(normalizeAngle(bearing - edge * DEG));
      if (off < bestOff) {
        bestOff = off;
        best = normalizeAngle(edge * DEG);
      }
    }
  }
  return best;
}

/**
 * The way a gun turns from `from` to `to` (radians, both relative to the hull) without sweeping through a blind
 * bearing: +1 clockwise, -1 counter-clockwise, 0 already there. The shorter way when both stay inside the arcs (or
 * neither does). Checked every degree along each way; presentation and the domain share it so a drawn gun never swings
 * its barrel across the hull.
 */
export function swingWay(arcs: readonly ArcDef[], from: number, to: number): -1 | 0 | 1 {
  const d = normalizeAngle(to - from);
  if (Math.abs(d) < EDGE) return 0;
  const clear = (dir: 1 | -1, span: number): boolean => {
    for (let k = 1; k * DEG < span; k++) if (!arcsContain(arcs, from + dir * k * DEG)) return false;
    return true;
  };
  const short: 1 | -1 = d > 0 ? 1 : -1;
  const long: 1 | -1 = d > 0 ? -1 : 1;
  if (clear(short, Math.abs(d))) return short;
  return clear(long, Math.PI * 2 - Math.abs(d)) ? long : short;
}

/**
 * A gun's arcs on a hardpoint (M6-COMBAT-05): the reach its mount kind always has (M6-COMBAT-01's arcs, so pointing the
 * nose still brings every hull gun to bear), widened to every bearing inside the kind's cap that its line of fire
 * clears the hull. A gun never loses a bearing it had; it only gains them where the hull allows.
 */
export function gunArcs(combat: CombatRulesDef, kind: MountKind, clear: readonly ArcDef[]): ArcDef[] {
  const mount = combat.mounts[kind];
  return unionArcs([mount.arcs, intersectArcs(mount.cap ?? mount.arcs, clear)]);
}
