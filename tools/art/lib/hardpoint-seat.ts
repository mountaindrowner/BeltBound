import type { HullMountKind } from '../../../src/domain/content-types.ts';
import type { HullPlan, Mask, PlannedPoint } from './hardpoint-plan.ts';

/*
 * Seating (M6-HARDPOINTS-04). The owner, 2026-12-05: "the base should sit aligned to the nearest edge so that it feels
 * like it's a part of it and not just sitting on top of the edge awkwardly … The base should be aligned and touching to
 * the right side of that little nub so that it feels like it's connected to it. And the gun should probably not be
 * coming from the very center of the base, but maybe a little bit near the edge so that it feels like it's kind of
 * pivoted at the edge." And: "It's all about imagining these parts magnetically docking with parts of the ship … we want
 * it to look balanced, intentional, flush, and symmetrical."
 *
 * Every gun kit is a base and a barrel (art/recipes/kits/*-barrel.json, *-base-side.json, *-base-fore.json; the turret
 * kit keeps its one piece). An edge mount (fixed, port, starboard) docks its base on a face of the hull outline,
 * outside the hull: the base's hull-side outline lies on the face's own outline pixels (the seam, so the two share one
 * dark line) and its body covers no hull. Its barrel is hinged on the base's hull-side front corner.
 * - A **side seat** docks on a vertical face: the base beside the nub or flank, the barrel up its hull side.
 * - A **fore seat** docks on a face looking forward: the base ahead of it, the barrel from its front edge, centred.
 * Along a straight face the base sits at the face's forward end (`tip`), its rear end, or its exact centre; on a long
 * flank at the hardpoint's own height (snapped to an end within SEAT_SNAP px). It is never a pixel off an end or centre.
 * Where no straight run is in reach (a rounded corner, a 45° edge) the base sits `touch`: each seam pixel on the hull or
 * right against it.
 *
 * The hinge is the mount's new hardpoint (`at`): the point the barrel turns about and its shots leave along. Every gun
 * kit shares the footprints below, so a seat holds whatever gun is fitted.
 *
 * Hands: a mirrored pair's starboard kit is drawn with its pivot mirrored (`hand: 'right'`), so the pair are exact
 * pixel mirrors; a lone gun on an integer mirror axis is drawn from the even-width variant (`hand: 'centre'`), so it
 * sits exactly on the axis (an odd-width kit centres itself on a half-pixel axis). Turrets keep their ring and their
 * centred swivel; only their hand is decided here.
 */

export type SeatOn = 'port' | 'starboard' | 'fore' | 'top';
export type SeatHand = 'left' | 'right' | 'centre';
export type EdgeSeat = Exclude<SeatOn, 'top'>;

/** What content/hulls.json carries for a gun slot or an extra spot: how its kit is drawn. */
export interface Seat {
  readonly on: SeatOn;
  /** Absent: left (the kit's own pivot). */
  readonly hand?: 'right' | 'centre';
}

/** A side seat's base: `depth` px out from the face, `length` px along it (body pixels; the outline adds one round). */
export const SIDE_BASE = { depth: 3, length: 3 } as const;
/** A fore seat's base: `width` px along the face (`wideWidth` for the centre hand), `depth` px out from it. */
export const FORE_BASE = { width: 3, wideWidth: 4, depth: 2 } as const;
/** A turret ring's footprint (outline included), for keeping edge bases out from under it. */
export const RING_SIZE = 11;
/** A seated barrel at rest points forward: this many px of it should clear the hull (a gun does not lie across its ship). */
export const REST_BARREL = 6;
/** How far (px, hardpoint to the middle of the seam) a seat is looked for; FAR_RADIUS when nothing nearer seats. */
export const SEAT_RADIUS = 10;
export const FAR_RADIUS = 14;
/** A face at least LONG_FACE base lengths long keeps the hardpoint's own place along it, unless within SEAT_SNAP px of an end. */
export const LONG_FACE = 3;
export const SEAT_SNAP = 3;
/** An inward-facing side face (toward the mirror axis) costs this many px more than an outward one. */
export const INWARD_PENALTY = 4;
/** A side base at the free tip of a nub costs this many px less (the owner: "sitting with the base near the tip without going over"). */
export const TIP_BONUS = 2;

/**
 * Where along its face a base sits: the face's forward end (`tip`) or rear end (`end`), its exact `centre`, the
 * hardpoint's own place on a long face (`held`), centred on the mirror axis (`axis`), or (`touch`) against an outline
 * with no straight run long enough, each seam pixel on the hull or right against it.
 */
export type SeatAlign = 'tip' | 'end' | 'centre' | 'held' | 'axis' | 'touch';

/** The pixels a seated kit covers, in the hull's raster coordinates. */
export interface SeatFootprint {
  /** The base's hull-side outline (the seam): on the hull along the base's whole length. */
  readonly seam: readonly (readonly [number, number])[];
  /** For each seam pixel, the pixel beside it on the hull side (a `touch` seat's seam may lie against the hull). */
  readonly behind: readonly (readonly [number, number])[];
  /** The base's body: never on the hull (no straddle, no overhang). */
  readonly body: readonly (readonly [number, number])[];
  /** The base's other outline pixels: off the hull, or (a base nested under a step) sharing the hull's outline. */
  readonly rim: readonly (readonly [number, number])[];
  /** REST_BARREL px of the barrel at rest, up from the base. */
  readonly barrel: readonly (readonly [number, number])[];
}

const range = (a: number, n: number): number[] => Array.from({ length: n }, (_, i) => a + i);

/**
 * The footprint of an edge seat with its hinge at `at` (pixel-edge coordinates from the pivot). Starboard: the hull to
 * the base's left, the hinge on the body's top-left corner, the seam the column left of the body. Port mirrors it (hinge
 * top-right). Fore: the seam the row below the body; the hinge on the body's top edge at its centre column's left edge
 * (left hand), right edge (right hand), or the centre of the even-width body (centre hand).
 */
export function seatFootprint(mask: Pick<Mask, 'pivot'>, on: EdgeSeat, at: readonly [number, number], hand: SeatHand = 'left'): SeatFootprint {
  const hx = at[0] + mask.pivot[0];
  const hy = at[1] + mask.pivot[1];
  const p = (x: number, y: number): readonly [number, number] => [x, y];
  if (on === 'starboard' || on === 'port') {
    const { depth: d, length: l } = SIDE_BASE;
    const left = on === 'starboard' ? hx : hx - d;
    const seamX = on === 'starboard' ? hx - 1 : hx;
    const inner = on === 'starboard' ? -1 : 1;
    const outerX = on === 'starboard' ? hx + d : hx - d - 1;
    const barrelX = on === 'starboard' ? hx : hx - 1;
    return {
      seam: range(hy, l).map((y) => p(seamX, y)),
      behind: range(hy, l).map((y) => p(seamX + inner, y)),
      body: range(left, d).flatMap((x) => range(hy, l).map((y) => p(x, y))),
      rim: [...range(left, d).map((x) => p(x, hy - 1)), ...range(left, d).map((x) => p(x, hy + l)), ...range(hy, l).map((y) => p(outerX, y))],
      barrel: range(hy - 1 - REST_BARREL, REST_BARREL).map((y) => p(barrelX, y)),
    };
  }
  const w = hand === 'centre' ? FORE_BASE.wideWidth : FORE_BASE.width;
  const d = FORE_BASE.depth;
  const left = foreLeft(hx, hand);
  const centreCols = hand === 'centre' ? [hx - 1, hx] : hand === 'right' ? [hx - 1] : [hx];
  return {
    seam: range(left, w).map((x) => p(x, hy + d)),
    behind: range(left, w).map((x) => p(x, hy + d + 1)),
    body: range(left, w).flatMap((x) => range(hy, d).map((y) => p(x, y))),
    rim: [...range(left, w).map((x) => p(x, hy - 1)), ...range(hy, d).map((y) => p(left - 1, y)), ...range(hy, d).map((y) => p(left + w, y))],
    barrel: centreCols.flatMap((x) => range(hy - 1 - REST_BARREL, REST_BARREL).map((y) => p(x, y))),
  };
}

/** A fore base's leftmost body column from its hinge column (raster) and hand. */
function foreLeft(hx: number, hand: SeatHand): number {
  if (hand === 'centre') return hx - FORE_BASE.wideWidth / 2;
  const half = (FORE_BASE.width - 1) / 2;
  return hand === 'right' ? hx - 1 - half : hx - half;
}

/** A fore base's hinge column (raster) from its leftmost body column and hand (the inverse of `foreLeft`). */
function foreHinge(left: number, hand: SeatHand): number {
  if (hand === 'centre') return left + FORE_BASE.wideWidth / 2;
  const half = (FORE_BASE.width - 1) / 2;
  return hand === 'right' ? left + half + 1 : left + half;
}

/**
 * How a footprint sits on `mask`: `flush` every seam pixel on the hull; `touching` every seam pixel on the hull or
 * against it (the pixel behind it hull) and at least one on it; `clear` no body pixel on the hull; `rimClear` no other
 * outline pixel on it; `barrelClear` the barrel at rest off it.
 */
export function checkSeat(mask: Mask, f: SeatFootprint): { flush: boolean; touching: boolean; clear: boolean; rimClear: boolean; barrelClear: boolean } {
  const on = f.seam.map(([x, y]) => mask.opaque(x, y));
  return {
    flush: on.every(Boolean),
    touching: on.some(Boolean) && on.every((o, i) => o || mask.opaque(f.behind[i]![0], f.behind[i]![1])),
    clear: f.body.every(([x, y]) => !mask.opaque(x, y)),
    rimClear: f.rim.every(([x, y]) => !mask.opaque(x, y)),
    barrelClear: f.barrel.every(([x, y]) => !mask.opaque(x, y)),
  };
}

/** Raster column c mirrored about a pivot-relative axis. */
const mirrorCol = (mask: Pick<Mask, 'pivot'>, axis: number, x: number): number => 2 * (axis + mask.pivot[0]) - 1 - x;

/**
 * For a mirrored pair: a mask that is hull only where the hull and its mirror both are (the seam must hold on both
 * sides), and one that is hull where either is (the base must clear both sides).
 */
export function pairMasks(mask: Mask, axis: number): { hull: Mask; solid: Mask } {
  return {
    hull: { ...mask, opaque: (x, y) => mask.opaque(x, y) && mask.opaque(mirrorCol(mask, axis, x), y) },
    solid: { ...mask, opaque: (x, y) => mask.opaque(x, y) || mask.opaque(mirrorCol(mask, axis, x), y) },
  };
}

export interface SeatPlacement {
  readonly on: EdgeSeat;
  readonly hand: SeatHand;
  readonly at: readonly [number, number];
  readonly align: SeatAlign;
  /** Ranking: `distance`, plus INWARD_PENALTY on an inward face, less TIP_BONUS at a free tip. */
  readonly cost: number;
  /** Px from the planned hardpoint to the middle of the seam. */
  readonly distance: number;
}

/**
 * Order on equal cost: on the axis; then, beside a side face, its tip (the owner's nub) before a centred base, and on a
 * forward face a centred base first (balanced: the base square in the middle of the face it docks on); then the rear
 * end, a held place, a touch.
 */
const ALIGN_ORDER: Readonly<Record<SeatAlign, number>> = { axis: 0, tip: 1, centre: 2, end: 3, held: 4, touch: 5 };
const FORE_ORDER: Readonly<Record<SeatAlign, number>> = { axis: 0, centre: 1, tip: 2, end: 3, held: 4, touch: 5 };
const rank = (p: SeatPlacement): number => (p.on === 'fore' ? FORE_ORDER : ALIGN_ORDER)[p.align];

export interface SeatOptions {
  /** The fore seat's hand ('centre' takes only a base centred on `from`'s x). */
  readonly hand?: SeatHand;
  /** The side seat facing the axis, if any: it costs INWARD_PENALTY more. */
  readonly inward?: EdgeSeat | null;
  /** What the base and barrel must clear (default `mask`; a pair passes both sides' union). */
  readonly solid?: Mask;
  /** Raster pixels other kits already cover ("x,y"). */
  readonly blocked?: ReadonlySet<string>;
  /** Require the barrel at rest to clear the hull (default true). */
  readonly barrel?: boolean;
  /** Require the rim to clear the hull (default true); false lets a base nest under a step, outline on outline. */
  readonly rim?: boolean;
  /** Accept a `touch` seat on an outline with no straight run (default false). */
  readonly touch?: boolean;
  /** A pair's port kit: every pixel left of this raster pixel edge (the mirror axis), so it never meets its partner. */
  readonly leftOf?: number;
  readonly radius?: number;
}

/**
 * A held place within SEAT_SNAP px of a face's exact centre is not kept (the base snaps to the centre instead: never a
 * pixel or two off it). A face whose centre falls between pixels has no exact centre to snap to.
 */
function nearCentre(held: number, start: number, n: number, len: number): boolean {
  return (n - len) % 2 === 0 && Math.abs(held - (start + (n - len) / 2)) < SEAT_SNAP;
}

/**
 * The seat for an edge mount whose planned hardpoint is `from`: the cheapest placement among `sides` whose seam is flush
 * on a straight face of the outline (or, with `touch`, against any outline), whose body clears the hull and other kits,
 * within the radius. Cost is the distance from `from` to the middle of the seam. Null when there is none.
 */
export function findSeat(mask: Mask, from: readonly [number, number], sides: readonly EdgeSeat[], opts: SeatOptions = {}): SeatPlacement | null {
  const hand = opts.hand ?? 'left';
  const solid = opts.solid ?? mask;
  const blocked = opts.blocked ?? new Set<string>();
  const needBarrel = opts.barrel ?? true;
  const needRim = opts.rim ?? true;
  const fx = from[0] + mask.pivot[0];
  const fy = from[1] + mask.pivot[1];
  const r = opts.radius ?? SEAT_RADIUS;
  const found: SeatPlacement[] = [];
  const off = ([x, y]: readonly [number, number]): boolean => !solid.opaque(x, y) && !blocked.has(`${x},${y}`);
  const free = ([x, y]: readonly [number, number]): boolean => !blocked.has(`${x},${y}`);
  const left = ([x]: readonly [number, number]): boolean => opts.leftOf === undefined || x + 1 <= opts.leftOf;
  const consider = (on: EdgeSeat, hinge: readonly [number, number], align: SeatAlign, mid: readonly [number, number], bonus = 0): void => {
    const at: [number, number] = [hinge[0] - mask.pivot[0], hinge[1] - mask.pivot[1]];
    const f = seatFootprint(mask, on, at, on === 'fore' ? hand : 'left');
    const c = checkSeat(mask, f);
    if (!(align === 'touch' ? c.touching : c.flush)) return;
    if (!f.body.every(off) || !f.rim.every(needRim ? off : free) || (needBarrel && !f.barrel.every(off))) return;
    if (![...f.seam, ...f.body, ...f.rim, ...f.barrel].every(left)) return;
    const distance = Math.round(Math.hypot(mid[0] - fx, mid[1] - fy) * 1000) / 1000;
    const cost = Math.round((distance + (opts.inward === on ? INWARD_PENALTY : 0) - bonus) * 1000) / 1000;
    if (distance <= r) found.push({ on, hand: on === 'fore' ? hand : 'left', at, align, cost, distance });
  };
  for (const on of sides) {
    if (on === 'starboard' || on === 'port') {
      if (hand === 'centre') continue;
      const l = SIDE_BASE.length;
      const dir = on === 'starboard' ? 1 : -1;
      for (let x = fx - r - 1; x <= fx + r; x++) {
        const hx = on === 'starboard' ? x + 1 : x;
        const face = (yy: number): boolean => mask.opaque(x, yy) && !solid.opaque(x + dir, yy);
        for (let y = fy - r - l; y <= fy + r + l; y++) {
          if (opts.touch) consider(on, [hx, y], 'touch', [x + 0.5, y + l / 2]);
          // Each straight run once, from its true start (it may begin above the window).
          if (!face(y) || (face(y - 1) && y > fy - r - l)) continue;
          let y0 = y;
          let y1 = y;
          while (face(y1 + 1)) y1++;
          while (face(y0 - 1)) y0--;
          const n = y1 - y0 + 1;
          if (n < l) continue;
          const cands: [number, SeatAlign][] = [[y0, 'tip'], [y1 - l + 1, 'end']];
          if ((n - l) % 2 === 0) cands.push([y0 + (n - l) / 2, 'centre']);
          if (n >= LONG_FACE * l) {
            const held = Math.round(fy - l / 2);
            if (held - y0 >= SEAT_SNAP && y1 - l + 1 - held >= SEAT_SNAP && !nearCentre(held, y0, n, l)) cands.push([held, 'held']);
          }
          // A nub whose outline steps in above the face ends in a free tip: its gun sits at the tip (the owner's Kestrel).
          const tip = !mask.opaque(x, y0 - 1) ? TIP_BONUS : 0;
          for (const [b0, align] of cands) consider(on, [hx, b0], align, [x + 0.5, b0 + l / 2], align === 'tip' ? tip : 0);
        }
      }
    } else {
      const w = hand === 'centre' ? FORE_BASE.wideWidth : FORE_BASE.width;
      const d = FORE_BASE.depth;
      for (let y = fy - r - d; y <= fy + r + 1; y++) {
        const face = (xx: number): boolean => mask.opaque(xx, y) && !solid.opaque(xx, y - 1);
        if (opts.touch) {
          if (hand === 'centre') consider('fore', [fx, y - d], 'touch', [fx, y + 0.5]);
          else for (let x = fx - r - w; x <= fx + r + w; x++) consider('fore', [foreHinge(x, hand), y - d], 'touch', [x + w / 2, y + 0.5]);
        }
        for (let x = fx - r - w; x <= fx + r + w; x++) {
          if (!face(x) || (face(x - 1) && x > fx - r - w)) continue;
          let x0 = x;
          let x1 = x;
          while (face(x1 + 1)) x1++;
          while (face(x0 - 1)) x0--;
          const n = x1 - x0 + 1;
          if (n < w) continue;
          const cands: [number, SeatAlign][] = [];
          if (hand === 'centre') cands.push([foreLeft(fx, 'centre'), 'axis']);
          else {
            cands.push([x0, 'tip'], [x1 - w + 1, 'end']);
            if ((n - w) % 2 === 0) cands.push([x0 + (n - w) / 2, 'centre']);
            if (n >= LONG_FACE * w) {
              const held = foreLeft(fx, hand);
              if (held - x0 >= SEAT_SNAP && x1 - w + 1 - held >= SEAT_SNAP && !nearCentre(held, x0, n, w)) cands.push([held, 'held']);
            }
          }
          for (const [lft, align] of cands) {
            if (lft < x0 || lft + w - 1 > x1) continue;
            consider('fore', [foreHinge(lft, hand), y - d], align, [lft + w / 2, y + 0.5]);
          }
        }
      }
    }
  }
  found.sort((a, b) => a.cost - b.cost || rank(a) - rank(b) || a.at[1] - b.at[1] || a.at[0] - b.at[0]);
  return found[0] ?? null;
}

/**
 * The straight face an edge seat docks on (raster coordinates): the run of face pixels through its seam, `from`..`to`
 * along the face (rows for a side seat, columns for a fore seat), and where the seam starts and how long it is. `masks`
 * as the seat was found with (a mirrored pair's `pairMasks`).
 */
export function faceRun(masks: { readonly hull: Mask; readonly solid: Mask }, on: EdgeSeat, f: SeatFootprint): { from: number; to: number; start: number; size: number } {
  const size = f.seam.length;
  if (on === 'fore') {
    const sy = f.seam[0]![1];
    const face = (x: number): boolean => masks.hull.opaque(x, sy) && !masks.solid.opaque(x, sy - 1);
    const start = f.seam[0]![0];
    let from = start;
    let to = start + size - 1;
    while (face(from - 1)) from--;
    while (face(to + 1)) to++;
    return { from, to, start, size };
  }
  const sx = f.seam[0]![0];
  const dir = on === 'starboard' ? 1 : -1;
  const face = (y: number): boolean => masks.hull.opaque(sx, y) && !masks.solid.opaque(sx + dir, y);
  const start = f.seam[0]![1];
  let from = start;
  let to = start + size - 1;
  while (face(from - 1)) from--;
  while (face(to + 1)) to++;
  return { from, to, start, size };
}

/** A planned point after seating. `at` is the seat's hinge; `seated` says where it came from. */
export interface SeatedPoint extends PlannedPoint {
  readonly seat: Seat;
  /**
   * Edge mounts: the hardpoint before seating (M6-HARDPOINTS-01's point), how far the hinge moved from it, how far the
   * middle of the seam is from it (`shift`, how far the mount moved to find its face), where along the face the base
   * sits, and what the seat had to give up when nothing cleaner was in reach (`compromise`).
   */
  readonly seated?: { readonly from: readonly [number, number]; readonly moved: number; readonly shift: number; readonly align: SeatAlign; readonly compromise?: string };
}

export interface SeatedPlan extends Omit<HullPlan, 'guns' | 'extras'> {
  readonly guns: readonly SeatedPoint[];
  readonly extras: readonly SeatedPoint[];
}

/** The seats an edge mount may take and the inward one (if any). */
function edgeSides(mount: HullMountKind, x: number, axis: number, centre: boolean): { sides: EdgeSeat[]; inward: EdgeSeat | null } {
  if (mount === 'port') return { sides: ['port', 'fore'], inward: null };
  if (mount === 'starboard') return { sides: ['starboard', 'fore'], inward: null };
  if (centre) return { sides: ['fore'], inward: null };
  return x < axis ? { sides: ['port', 'fore', 'starboard'], inward: 'starboard' } : { sides: ['starboard', 'fore', 'port'], inward: 'port' };
}

const key = (x: number, y: number): string => `${x},${y}`;

/** The tries, cleanest first: what each gives up. */
const TRIES: readonly { readonly soft: boolean; readonly rim: boolean; readonly barrel: boolean; readonly touch: boolean; readonly radius: number; readonly compromise: string }[] = [
  { soft: true, rim: true, barrel: true, touch: false, radius: SEAT_RADIUS, compromise: '' },
  { soft: false, rim: true, barrel: true, touch: false, radius: SEAT_RADIUS, compromise: 'beside a turret ring or mining head' },
  { soft: false, rim: false, barrel: true, touch: false, radius: SEAT_RADIUS, compromise: 'nested under a step (outline on outline)' },
  { soft: false, rim: false, barrel: false, touch: false, radius: SEAT_RADIUS, compromise: 'barrel at rest crosses the hull' },
  { soft: false, rim: false, barrel: false, touch: true, radius: SEAT_RADIUS, compromise: 'no straight face: seam against the outline' },
  { soft: false, rim: false, barrel: false, touch: true, radius: FAR_RADIUS, compromise: 'no straight face: seam against the outline, moved far' },
];

/**
 * Seat every gun and extra spot of a planned hull on `mask` (the hull as shown). Mirrored pairs on a symmetric hull are
 * seated together: the port point on both sides' hull at once, its partner the exact mirror. Front to back, each kit
 * keeps clear of the kits already seated; of turret rings and mining heads where it can. A mount with no seat in reach
 * keeps its hardpoint, unseated, with a remark (none does today: the unit test holds every edge mount seated).
 */
export function seatHull(plan: HullPlan, mask: Mask): SeatedPlan {
  const remarks = [...plan.remarks];
  const axis = plan.symmetric ? plan.axis : 0;
  const all = [...plan.guns, ...plan.extras];
  const integerAxis = plan.symmetric && plan.axis % 1 === 0;
  const isPartner = (a: PlannedPoint, b: PlannedPoint): boolean => a !== b && a.placed === 'pair' && b.placed === 'pair' && a.mount !== undefined && b.mount !== undefined && a.at[1] === b.at[1] && a.at[0] + b.at[0] === 2 * plan.axis;
  // On an asymmetric hull, two turrets or two fixed guns at the same height are a local pair about their midpoint.
  const localPartner = (p: PlannedPoint): PlannedPoint | undefined => all.find((q) => q !== p && q.mount === p.mount && (p.mount === 'turret' || p.mount === 'fixed') && q.at[1] === p.at[1]);
  const partnerOf = (p: PlannedPoint): PlannedPoint | undefined => (plan.symmetric ? all.find((q) => isPartner(p, q)) : localPartner(p));
  const rightOf = (p: PlannedPoint): boolean => {
    const q = partnerOf(p);
    return q !== undefined && p.at[0] > q.at[0];
  };

  // Turret rings and mining heads first: edge bases keep out from under them where they can.
  const soft = new Set<string>();
  for (const p of all) {
    if (p.mount !== 'turret') continue;
    const cx = p.at[0] + mask.pivot[0];
    const cy = p.at[1] + mask.pivot[1];
    const h = (RING_SIZE - 1) / 2;
    for (let y = cy - h; y <= cy + h; y++) for (let x = cx - h - 1; x <= cx + h; x++) soft.add(key(x, y));
  }
  for (const m of plan.mining) {
    const cx = m.at[0] + mask.pivot[0];
    const cy = m.at[1] + mask.pivot[1];
    // The cutter head (6×8, pivot at its bottom centre) stands ahead of its emitter.
    for (let y = cy - 8; y < cy; y++) for (let x = cx - 3; x < cx + 3; x++) soft.add(key(x, y));
  }
  const hard = new Set<string>();
  const seats = new Map<PlannedPoint, { seat: Seat; at: readonly [number, number]; seated?: SeatedPoint['seated'] }>();
  const order = [...all].sort((a, b) => a.at[1] - b.at[1] || a.at[0] - b.at[0]);
  for (const p of order) {
    if (seats.has(p) || p.mount === undefined) continue;
    if (p.mount === 'turret') {
      const centre = integerAxis && p.placed === 'centre' && p.at[0] === plan.axis;
      const hand = centre ? 'centre' : rightOf(p) ? 'right' : undefined;
      seats.set(p, { seat: { on: 'top', ...(hand ? { hand } : {}) }, at: p.at });
      continue;
    }
    const partner = plan.symmetric ? partnerOf(p) : undefined;
    const centre = plan.symmetric && p.placed === 'centre';
    const hand: SeatHand = centre && integerAxis ? 'centre' : 'left';
    const { sides, inward } = edgeSides(p.mount, p.at[0], axis, centre);
    const masks = partner ? pairMasks(mask, plan.axis) : { hull: mask, solid: mask };
    let found: SeatPlacement | null = null;
    let compromise = '';
    for (const t of TRIES) {
      found = findSeat(masks.hull, p.at, sides, { hand, inward, solid: masks.solid, blocked: t.soft ? new Set([...hard, ...soft]) : hard, barrel: t.barrel, rim: t.rim, touch: t.touch, radius: t.radius, ...(partner ? { leftOf: plan.axis + mask.pivot[0] } : {}) });
      if (found) {
        compromise = t.compromise;
        break;
      }
    }
    if (!found) {
      remarks.push(`${p.id} (${p.mount}) at ${p.at.join(',')}: no face within ${FAR_RADIUS} px to seat its base on; left unseated`);
      seats.set(p, { seat: { on: 'top' }, at: p.at });
      if (partner) seats.set(partner, { seat: { on: 'top' }, at: partner.at });
      continue;
    }
    const f0 = found;
    const place = (q: PlannedPoint, on: EdgeSeat, h: SeatHand, at: readonly [number, number]): void => {
      const moved = Math.round(Math.hypot(at[0] - q.at[0], at[1] - q.at[1]) * 10) / 10;
      const shift = Math.round(f0.distance * 10) / 10;
      seats.set(q, { seat: { on, ...(h === 'left' ? {} : { hand: h }) }, at, seated: { from: q.at, moved, shift, align: f0.align, ...(compromise ? { compromise } : {}) } });
      const f = seatFootprint(mask, on, at, h);
      for (const [x, y] of [...f.seam, ...f.body, ...f.rim, ...f.barrel]) hard.add(key(x, y));
      if (shift > 2) remarks.push(`${q.id} (${q.mount}) seated on a ${on === 'fore' ? 'forward' : on} face (${f0.align}) ${shift} px from its hardpoint ${q.at.join(',')}; hinge at ${at.join(',')}`);
    };
    place(p, found.on, found.hand, found.at);
    if (partner) {
      const on: EdgeSeat = found.on === 'port' ? 'starboard' : found.on === 'starboard' ? 'port' : 'fore';
      place(partner, on, found.on === 'fore' ? 'right' : 'left', [2 * plan.axis - found.at[0], found.at[1]]);
    }
    if (compromise !== '') remarks.push(`${p.id}${partner ? ` and ${partner.id}` : ''}: seated with a compromise, ${compromise} (nothing cleaner in reach)`);
  }
  const seatedOf = (p: PlannedPoint): SeatedPoint => {
    const s = seats.get(p);
    if (!s) return { ...p, seat: { on: 'top' } };
    return { ...p, at: [s.at[0], s.at[1]], seat: s.seat, ...(s.seated ? { seated: s.seated } : {}) };
  };
  return { ...plan, guns: plan.guns.map(seatedOf), extras: plan.extras.map(seatedOf), remarks };
}
