import type { HullMountKind } from '../../../src/domain/content-types.ts';
import type { HullPlan, Mask, PlannedPoint } from './hardpoint-plan.ts';

/*
 * Seating (M6-HARDPOINTS-04, re-seated to the owner's confirmed rules in M6-HARDPOINTS-05).
 *
 * The owner, 2026-12-05: "It's all about imagining these parts magnetically docking with parts of the ship … balanced,
 * intentional, flush, and symmetrical"; "I also don't like it when the turrets overlap … Design language should be more
 * logical than that." Confirmed 2026-12-06 (docs/design/hardpoints/gun-placer/owner-rules.md; DECISIONS 2026-12-06):
 * "Every side bound attachment should have the widest edge touching the edge of the ship, and the gun on the other side
 * centered with the mount"; a side gun at rest points forward; the front base turned sideways is the side mount; nose
 * and pod guns follow the same rule; missile racks are built into the hull; turret rings are 12 px; turrets keep the
 * dark outline and side-gun parts drop it.
 *
 * Every edge gun kit (fixed, port, starboard) is a base and a barrel. The base is a flat plate, FORE_BASE wide and deep
 * with no outline; a side base is the same plate turned sideways (SIDE_BASE). The plate is the long one (5 px; the
 * owner: "if an outline-free side base reads too small, use a longer flatter plate") wherever the face takes it, and
 * the short one (3 px, the long plate without its end columns) only where no long plate docks as cleanly within reach
 * (a rounded wing tip, a narrow prong): `plate: 'short'` on the seat. A centred gun on a needle nose too narrow even for
 * that takes the tip plate, as wide as its even-width barrel (`plate: 'tip'`). A hull with no straight face near a
 * hardpoint (an organic hull's stepped edge) seats it on its nearest straight face, an outer wall or wing end, within
 * WALL_RADIUS. Its wide edge (the seam) covers the hull's
 * own outline pixels along a straight face, every seam pixel on the face, so metal meets metal along a full edge: never a
 * corner, never floating, never past the face's end. Its other row (column) stands out in space. The joint pixel is the
 * middle of the outer edge; the barrel is hinged on the outer edge there:
 * - a **fore seat** docks on a face looking forward: the barrel stands on the joint, pointing forward;
 * - a **side seat** docks on a vertical face (an outer wall): the hinge is the joint's outer forward corner, so aimed
 *   straight out the barrel leaves from the middle of the outer edge; at rest it points forward, up the outer side.
 * Along its face the base sits at the face's forward end (`tip`), its rear end (`end`), its exact centre, a held place on
 * a long face (the hardpoint's own height, at least SEAT_SNAP px from each end and the centre), on the axis, or where the
 * owner put it (`owner`, docs/design/hardpoints/gun-placer/owner-sends.json).
 *
 * A **missile rack** is built into the hull (the owner's Hammerhead example): on an edge seat it is a block of tubes set
 * into the hull at the seat, its outer edge on the face (flush with the part's outer edge), never outside the outline;
 * on a turret spot it is a deck rack with no ring. Every edge seat leaves room for one (`rack`).
 *
 * **Turrets** keep their ring (with its dark outline). A ring sits wholly inside the hull's outline (every ring pixel on
 * a hull pixel), never overlaps another ring (at least RING_GAP px apart) and never covers an edge seat's
 * rack. Mirrored pairs move together and mirror exactly; a pair that cannot fit apart becomes two turrets on the mirror
 * line, and only if those will not fit either does the pair become mirrored side guns (a port and a starboard mount,
 * listed in `converted`): the owner's "the ship gets one, centred" would drop a spot, and spot and slot ids are saved,
 * so every spot is kept and changes its mount kind instead. Rings are 12 px
 * (the even-width `centre` hand) on a hull whose mirror line is a pixel edge or that has none, 11 px on a hull whose
 * mirror line runs through a pixel column, so a centred ring always sits exactly on the line.
 *
 * The hinge (or swivel) is the mount's hardpoint (`at`): the point the barrel turns about and its shots leave along.
 */

export type SeatOn = 'port' | 'starboard' | 'fore' | 'top';
export type SeatHand = 'left' | 'right' | 'centre';
export type EdgeSeat = Exclude<SeatOn, 'top'>;

/** What content/hulls.json carries for a gun slot or an extra spot: how its kit is drawn. */
export interface Seat {
  readonly on: SeatOn;
  /** Absent: left (the kit's own pivot). */
  readonly hand?: 'right' | 'centre';
  /**
   * Absent: the long plate. `short`: the short plate, on a face too short for the long one. `tip`: the narrowest, a
   * centred fore seat on a needle nose too narrow for the short plate (as wide as the even-width barrel).
   */
  readonly plate?: 'short' | 'tip';
}

/**
 * Which base plate an edge seat takes: the long one wherever its face is long enough, else the short one; a centred
 * fore seat on a needle tip, the tip plate.
 */
export type SeatPlate = 'long' | 'short' | 'tip';

/**
 * A fore seat's base: `width` px along the face (`wideWidth` for the centre hand), `depth` px out from it (seam
 * included). The short plate (`shortWidth`, `shortWideWidth`) is the long one without its two end columns, for a face
 * too short to take the long one flush.
 */
export const FORE_BASE = { width: 5, wideWidth: 6, shortWidth: 3, shortWideWidth: 4, tipWideWidth: 2, depth: 2 } as const;
/** A side seat's base: the fore base turned sideways, `depth` px out from the wall (seam included), `length` px along it. */
export const SIDE_BASE = { depth: FORE_BASE.depth, length: FORE_BASE.width, shortLength: FORE_BASE.shortWidth } as const;

/** A fore base's width for its hand and plate. */
export function foreWidth(hand: SeatHand, plate: SeatPlate = 'long'): number {
  if (hand === 'centre') return plate === 'tip' ? FORE_BASE.tipWideWidth : plate === 'short' ? FORE_BASE.shortWideWidth : FORE_BASE.wideWidth;
  if (plate === 'tip') throw new Error('the tip plate is for a centred fore seat only');
  return plate === 'short' ? FORE_BASE.shortWidth : FORE_BASE.width;
}
/** A side base's length for its plate (a side seat takes the long or the short plate). */
export function sideLength(plate: SeatPlate = 'long'): number {
  if (plate === 'tip') throw new Error('the tip plate is for a centred fore seat only');
  return plate === 'short' ? SIDE_BASE.shortLength : SIDE_BASE.length;
}
/**
 * A missile rack set into the hull at an edge seat: `depth` px in from the face (the face's own column included),
 * `length` along it; as long as the seat's plate (the long plate's rack, or `short…` with the short plate).
 */
export const RACK_SIDE = { depth: 4, length: 5, shortDepth: 3, shortLength: 3 } as const;
export const RACK_FORE = { width: 5, wideWidth: 6, depth: 4, shortWidth: 3, shortWideWidth: 4, shortDepth: 3, tipWideWidth: 2 } as const;
/** Ring sizes (outline included): odd on a hull whose mirror line runs through a pixel column, even otherwise. */
export const RING_SIZE = 11;
export const RING_WIDE = 12;
/** Px of clear hull kept between two turret rings. */
export const RING_GAP = 1;
/** How far (px) a turret is moved to find room: first TURRET_RADIUS, then TURRET_FAR. */
export const TURRET_RADIUS = 10;
export const TURRET_FAR = 20;
/** Last resort before a turret pair changes kind: anywhere on the hull. */
export const TURRET_ANY = 200;
/** A seated barrel at rest points forward: this many px of it should clear the hull (a gun does not lie across its ship). */
export const REST_BARREL = 6;
/** How far (px, hardpoint to the middle of the seam) a seat is looked for; FAR_RADIUS, then WIDE_RADIUS, when nothing nearer seats. */
export const SEAT_RADIUS = 10;
export const FAR_RADIUS = 14;
export const WIDE_RADIUS = 20;
/** Last resort on a hull with no straight face near the hardpoint (an organic hull's stepped edge): its nearest outer wall. */
export const WALL_RADIUS = 32;
/** A face at least LONG_FACE base lengths long keeps the hardpoint's own place along it, unless within SEAT_SNAP px of an end. */
export const LONG_FACE = 3;
export const SEAT_SNAP = 3;
/** An inward-facing side face (toward the mirror axis) costs this many px more than an outward one. */
export const INWARD_PENALTY = 4;
/** A side base at the free tip of a nub costs this many px less (the owner: "sitting with the base near the tip without going over"). */
export const TIP_BONUS = 2;

/**
 * Where along its face a base sits: the face's forward end (`tip`) or rear end (`end`), its exact `centre`, the
 * hardpoint's own place on a long face (`held`), centred on the mirror axis (`axis`), or where the owner placed it
 * (`owner`). Turrets: `deck`.
 */
export type SeatAlign = 'tip' | 'end' | 'centre' | 'held' | 'axis' | 'owner' | 'deck';

type Px = readonly [number, number];

/** The pixels a seated edge kit covers, in the hull's raster coordinates. */
export interface SeatFootprint {
  /** The base's hull-side edge: on the face's own outline pixels along the base's whole length. */
  readonly seam: readonly Px[];
  /** The rest of the base: out in space, never on the hull. */
  readonly body: readonly Px[];
  /** Pixels beside the base's outer edge (off the barrel) that must be clear for it not to sit in a slot under a step. */
  readonly rim: readonly Px[];
  /** REST_BARREL px of the barrel at rest, pointing forward from its hinge. */
  readonly barrel: readonly Px[];
  /** Where a missile rack is set into the hull at this seat: every pixel on the hull. */
  readonly rack: readonly Px[];
}

const range = (a: number, n: number): number[] => Array.from({ length: n }, (_, i) => a + i);
const grid = (x0: number, w: number, y0: number, h: number): Px[] => range(y0, h).flatMap((y) => range(x0, w).map((x): Px => [x, y]));

/** A fore base's leftmost column from its hinge column (raster) and hand. */
export function foreLeft(hx: number, hand: SeatHand, plate: SeatPlate = 'long'): number {
  const w = foreWidth(hand, plate);
  if (hand === 'centre') return hx - w / 2;
  const half = (w - 1) / 2;
  return hand === 'right' ? hx - 1 - half : hx - half;
}

/** A fore base's hinge column (raster) from its leftmost column and hand (the inverse of `foreLeft`). */
function foreHinge(left: number, hand: SeatHand, plate: SeatPlate): number {
  const w = foreWidth(hand, plate);
  if (hand === 'centre') return left + w / 2;
  const half = (w - 1) / 2;
  return hand === 'right' ? left + half + 1 : left + half;
}

/**
 * The footprint of an edge seat with its hinge at `at` (pixel-edge coordinates from the pivot).
 * - Starboard (hull to the left): the seam is the column two left of the hinge, the base's outer column the one just
 *   left of it, both on the rows above and below the hinge's row (the joint row); the barrel runs up the column right of
 *   the hinge; the rack is the seam column and the two inside it, three rows each way from the joint.
 * - Port mirrors it.
 * - Fore: the hinge on the base's top edge at its middle column (left hand: that column's left edge; right hand: its
 *   right edge; centre hand: the middle of the even-width base); the seam the row below the outer row; the barrel up
 *   the middle column(s); the rack the seam row and the two below it, centred on the hinge.
 */
export function seatFootprint(mask: Pick<Mask, 'pivot'>, on: EdgeSeat, at: readonly [number, number], hand: SeatHand = 'left', plate: SeatPlate = 'long'): SeatFootprint {
  const hx = at[0] + mask.pivot[0];
  const hy = at[1] + mask.pivot[1];
  if (on === 'starboard' || on === 'port') {
    const l = sideLength(plate);
    const half = (l - 1) / 2;
    const rows = range(hy - half, l);
    const seamX = on === 'starboard' ? hx - 2 : hx + 1;
    const outerX = on === 'starboard' ? hx - 1 : hx;
    const barrelX = on === 'starboard' ? hx : hx - 1;
    const rd = plate === 'short' ? RACK_SIDE.shortDepth : RACK_SIDE.depth;
    const rl = plate === 'short' ? RACK_SIDE.shortLength : RACK_SIDE.length;
    const rackX = on === 'starboard' ? seamX - rd + 1 : seamX;
    return {
      seam: rows.map((y): Px => [seamX, y]),
      body: rows.map((y): Px => [outerX, y]),
      rim: range(hy, half + 1).map((y): Px => [barrelX, y]),
      barrel: range(hy - REST_BARREL, REST_BARREL).map((y): Px => [barrelX, y]),
      rack: grid(rackX, rd, hy - (rl - 1) / 2, rl),
    };
  }
  const w = foreWidth(hand, plate);
  const left = foreLeft(hx, hand, plate);
  const seamY = hy + FORE_BASE.depth - 1;
  const centreCols = hand === 'centre' ? [hx - 1, hx] : hand === 'right' ? [hx - 1] : [hx];
  const short = plate !== 'long';
  const rw = hand === 'centre' ? (plate === 'tip' ? RACK_FORE.tipWideWidth : short ? RACK_FORE.shortWideWidth : RACK_FORE.wideWidth) : short ? RACK_FORE.shortWidth : RACK_FORE.width;
  const rackLeft = hand === 'centre' ? hx - rw / 2 : hand === 'right' ? hx - 1 - (rw - 1) / 2 : hx - (rw - 1) / 2;
  return {
    seam: range(left, w).map((x): Px => [x, seamY]),
    body: range(hy, FORE_BASE.depth - 1).flatMap((y) => range(left, w).map((x): Px => [x, y])),
    rim: range(left, w).filter((x) => !centreCols.includes(x)).map((x): Px => [x, hy - 1]),
    barrel: centreCols.flatMap((x) => range(hy - REST_BARREL, REST_BARREL).map((y): Px => [x, y])),
    rack: grid(rackLeft, rw, seamY, short ? RACK_FORE.shortDepth : RACK_FORE.depth),
  };
}

/**
 * How a footprint sits on `mask`: `flush` every seam pixel on the hull; `clear` no other base pixel on it (with flush:
 * the seam lies on the hull's outline, along a face); `rimClear` the base is not nested under a step; `barrelClear` the
 * barrel at rest is off the hull; `rackInside` a rack set in there is on the hull everywhere.
 */
export function checkSeat(mask: Mask, f: SeatFootprint): { flush: boolean; clear: boolean; rimClear: boolean; barrelClear: boolean; rackInside: boolean } {
  return {
    flush: f.seam.every(([x, y]) => mask.opaque(x, y)),
    clear: f.body.every(([x, y]) => !mask.opaque(x, y)),
    rimClear: f.rim.every(([x, y]) => !mask.opaque(x, y)),
    barrelClear: f.barrel.every(([x, y]) => !mask.opaque(x, y)),
    rackInside: f.rack.every(([x, y]) => mask.opaque(x, y)),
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
  readonly plate: SeatPlate;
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
 * end, a held place.
 */
const ALIGN_ORDER: Readonly<Record<SeatAlign, number>> = { owner: 0, axis: 0, tip: 1, centre: 2, end: 3, held: 4, deck: 5 };
const FORE_ORDER: Readonly<Record<SeatAlign, number>> = { owner: 0, axis: 0, centre: 1, tip: 2, end: 3, held: 4, deck: 5 };
const rank = (p: SeatPlacement): number => (p.on === 'fore' ? FORE_ORDER : ALIGN_ORDER)[p.align];

export interface SeatOptions {
  /** The fore seat's hand ('centre' takes only a base centred on `from`'s x). */
  readonly hand?: SeatHand;
  /** The side seat facing the axis, if any: it costs INWARD_PENALTY more. */
  readonly inward?: EdgeSeat | null;
  /** What the base and barrel must clear (default `mask`; a pair passes both sides' union). */
  readonly solid?: Mask;
  /** Raster pixels other kits already cover ("x,y"): nothing of this seat may cover them. */
  readonly blocked?: ReadonlySet<string>;
  /** Raster pixels a rack set in here may not cover (turret rings, mining heads). */
  readonly rackBlocked?: ReadonlySet<string>;
  /** Require the barrel at rest to clear the hull (default true). */
  readonly barrel?: boolean;
  /** Require the rim to clear the hull (default true); false lets a base nest under a step. */
  readonly rim?: boolean;
  /** Require room for a missile rack set into the hull here (default true). */
  readonly rack?: boolean;
  /** A pair's port kit: every pixel left of this raster pixel edge (the mirror axis), so it never meets its partner. */
  readonly leftOf?: number;
  readonly radius?: number;
  /** The base plate to seat (default long). */
  readonly plate?: SeatPlate;
}

/**
 * A held place within SEAT_SNAP px of a face's exact centre is not kept (the base snaps to the centre instead: never a
 * pixel or two off it). A face whose centre falls between pixels has no exact centre to snap to.
 */
function nearCentre(held: number, start: number, n: number, len: number): boolean {
  return (n - len) % 2 === 0 && Math.abs(held - (start + (n - len) / 2)) < SEAT_SNAP;
}

/**
 * The seat for an edge mount whose planned hardpoint is `from`: the cheapest placement among `sides` whose seam lies
 * along a straight face of the outline, whose base and barrel clear the hull and other kits and that leaves room for a
 * rack, within the radius. Cost is the distance from `from` to the middle of the seam. Null when there is none.
 */
export function findSeat(mask: Mask, from: readonly [number, number], sides: readonly EdgeSeat[], opts: SeatOptions = {}): SeatPlacement | null {
  const hand = opts.hand ?? 'left';
  const plate = opts.plate ?? 'long';
  const solid = opts.solid ?? mask;
  const blocked = opts.blocked ?? new Set<string>();
  const rackBlocked = opts.rackBlocked ?? new Set<string>();
  const needBarrel = opts.barrel ?? true;
  const needRim = opts.rim ?? true;
  const needRack = opts.rack ?? true;
  const fx = from[0] + mask.pivot[0];
  const fy = from[1] + mask.pivot[1];
  const r = opts.radius ?? SEAT_RADIUS;
  const found: SeatPlacement[] = [];
  const off = ([x, y]: Px): boolean => !solid.opaque(x, y) && !blocked.has(`${x},${y}`);
  const free = ([x, y]: Px): boolean => !blocked.has(`${x},${y}`);
  const left = ([x]: Px): boolean => opts.leftOf === undefined || x + 1 <= opts.leftOf;
  const consider = (on: EdgeSeat, hinge: Px, align: SeatAlign, mid: readonly [number, number], bonus = 0): void => {
    const at: [number, number] = [hinge[0] - mask.pivot[0], hinge[1] - mask.pivot[1]];
    const h = on === 'fore' ? hand : 'left';
    const f = seatFootprint(mask, on, at, h, plate);
    if (!checkSeat(mask, f).flush || !f.seam.every(free)) return;
    if (!f.body.every(off) || !f.rim.every(needRim ? off : free) || !f.barrel.every(needBarrel ? off : free)) return;
    if (needRack && !(checkSeat(mask, f).rackInside && f.rack.every(([x, y]) => !rackBlocked.has(`${x},${y}`)))) return;
    if (![...f.seam, ...f.body, ...f.rim, ...f.barrel, ...f.rack].every(left)) return;
    const distance = Math.round(Math.hypot(mid[0] - fx, mid[1] - fy) * 1000) / 1000;
    const cost = Math.round((distance + (opts.inward === on ? INWARD_PENALTY : 0) - bonus) * 1000) / 1000;
    if (distance <= r) found.push({ on, hand: h, plate, at, align, cost, distance });
  };
  for (const on of sides) {
    if (on === 'starboard' || on === 'port') {
      if (hand === 'centre') continue;
      const l = sideLength(plate);
      const dir = on === 'starboard' ? 1 : -1;
      for (let x = fx - r - 1; x <= fx + r; x++) {
        const face = (yy: number): boolean => mask.opaque(x, yy) && !solid.opaque(x + dir, yy);
        for (let y = fy - r - l; y <= fy + r + l; y++) {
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
          const hx = on === 'starboard' ? x + 2 : x - 1;
          for (const [b0, align] of cands) consider(on, [hx, b0 + (l - 1) / 2], align, [x + 0.5, b0 + l / 2], align === 'tip' ? tip : 0);
        }
      }
    } else {
      const w = foreWidth(hand, plate);
      for (let y = fy - r - FORE_BASE.depth; y <= fy + r + 1; y++) {
        const face = (xx: number): boolean => mask.opaque(xx, y) && !solid.opaque(xx, y - 1);
        for (let x = fx - r - w; x <= fx + r + w; x++) {
          if (!face(x) || (face(x - 1) && x > fx - r - w)) continue;
          let x0 = x;
          let x1 = x;
          while (face(x1 + 1)) x1++;
          while (face(x0 - 1)) x0--;
          const n = x1 - x0 + 1;
          if (n < w) continue;
          const cands: [number, SeatAlign][] = [];
          if (hand === 'centre') cands.push([foreLeft(fx, 'centre', plate), 'axis']);
          else {
            cands.push([x0, 'tip'], [x1 - w + 1, 'end']);
            if ((n - w) % 2 === 0) cands.push([x0 + (n - w) / 2, 'centre']);
            if (n >= LONG_FACE * w) {
              const held = foreLeft(fx, hand, plate);
              if (held - x0 >= SEAT_SNAP && x1 - w + 1 - held >= SEAT_SNAP && !nearCentre(held, x0, n, w)) cands.push([held, 'held']);
            }
          }
          for (const [lft, align] of cands) {
            if (lft < x0 || lft + w - 1 > x1) continue;
            consider('fore', [foreHinge(lft, hand, plate), y - FORE_BASE.depth + 1], align, [lft + w / 2, y + 0.5]);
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

/** The pixels a turret ring covers with its swivel at `at` (raster coordinates): an RING_SIZE or RING_WIDE round ring. */
export function ringFootprint(mask: Pick<Mask, 'pivot'>, at: readonly [number, number], hand: SeatHand, shape: RingShapes): Px[] {
  const hx = at[0] + mask.pivot[0];
  const hy = at[1] + mask.pivot[1];
  const s = hand === 'centre' ? shape.wide : shape.ring;
  // A right hand draws the same art on its mirrored pivot (src/render/weapon-mounts.ts `seatedKit`).
  const px = hand === 'right' ? s.size[0] - s.pivot[0] : s.pivot[0];
  return s.pixels.map(([x, y]): Px => [hx + x - px, hy + y - s.pivot[1]]);
}

/** A ring's opaque pixels in its own sprite (outline included), with the sprite's size and pivot. */
export interface RingShape {
  readonly size: readonly [number, number];
  readonly pivot: readonly [number, number];
  readonly pixels: readonly Px[];
}
export interface RingShapes {
  readonly ring: RingShape;
  readonly wide: RingShape;
}

/** A round ring (outline included) of `size` px with its corners cut like the art's, for the pure tests. */
export function roundRing(width: number, height = RING_SIZE): RingShape {
  const pixels: Px[] = [];
  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (Math.abs(x - cx) + Math.abs(y - cy) <= cx + cy - 3) pixels.push([x, y]);
  return { size: [width, height], pivot: [Math.floor(width / 2), Math.floor(height / 2)], pixels };
}

/** A pixel on the hull (a ring pixel inside the hull's outline: the outline is part of the hull). */
export const inside = (mask: Mask, [x, y]: Px): boolean => mask.opaque(x, y);

/** Pixels within `d` (8-neighbourhood steps) of a set: a ring's keep-clear zone. */
function grow(px: readonly Px[], d: number): Set<string> {
  const out = new Set<string>();
  for (const [x, y] of px) for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) out.add(`${x + dx},${y + dy}`);
  return out;
}

/** A planned point after seating. `at` is the seat's hinge (a turret's swivel); `seated` says where it came from. */
export interface SeatedPoint extends PlannedPoint {
  readonly seat: Seat;
  /**
   * The hardpoint before seating (M6-HARDPOINTS-01's point), how far the hinge moved from it, how far the middle of the
   * seam is from it (`shift`; turrets 0), where along the face the base sits (`deck` for a turret), and what the seat had
   * to give up when nothing cleaner was in reach (`compromise`).
   */
  readonly seated?: { readonly from: readonly [number, number]; readonly moved: number; readonly shift: number; readonly align: SeatAlign; readonly compromise?: string };
}

export interface SeatedPlan extends Omit<HullPlan, 'guns' | 'extras'> {
  readonly guns: readonly SeatedPoint[];
  readonly extras: readonly SeatedPoint[];
  /** Spots whose mount kind the rules changed (a turret pair with no room for two rings, a lone edge mount with no clean seat), each with why. */
  readonly converted?: readonly { readonly id: string; readonly from: HullMountKind; readonly to: HullMountKind; readonly why: string }[];
}

/** The seats an edge mount may take and the inward one (if any). */
function edgeSides(mount: HullMountKind, x: number, axis: number, centre: boolean): { sides: EdgeSeat[]; inward: EdgeSeat | null } {
  if (mount === 'port') return { sides: ['port', 'fore'], inward: null };
  if (mount === 'starboard') return { sides: ['starboard', 'fore'], inward: null };
  if (centre) return { sides: ['fore'], inward: null };
  return x < axis ? { sides: ['port', 'fore', 'starboard'], inward: 'starboard' } : { sides: ['starboard', 'fore', 'port'], inward: 'port' };
}

const key = (x: number, y: number): string => `${x},${y}`;

/** The tries, cleanest first: what each gives up. Rings, racks and other kits are never covered. */
const TRIES: readonly { readonly soft: boolean; readonly rim: boolean; readonly barrel: boolean; readonly radius: number; readonly compromise: string; readonly note?: string }[] = [
  { soft: true, rim: true, barrel: true, radius: SEAT_RADIUS, compromise: '' },
  { soft: false, rim: true, barrel: true, radius: SEAT_RADIUS, compromise: 'beside a mining head' },
  { soft: true, rim: true, barrel: true, radius: FAR_RADIUS, compromise: '' },
  { soft: true, rim: true, barrel: true, radius: WIDE_RADIUS, compromise: '' },
  { soft: false, rim: false, barrel: true, radius: FAR_RADIUS, compromise: 'nested under a step' },
  { soft: false, rim: false, barrel: false, radius: FAR_RADIUS, compromise: 'barrel at rest crosses the hull' },
  { soft: false, rim: false, barrel: false, radius: WIDE_RADIUS, compromise: 'barrel at rest crosses the hull, moved far' },
  { soft: true, rim: true, barrel: true, radius: WALL_RADIUS, compromise: '', note: 'no straight face near its hardpoint: moved to the nearest one (an outer wall or wing end)' },
];

/**
 * An owner-placed seat (docs/design/hardpoints/gun-placer/owner-sends.json): the mount kind the spot becomes and either
 * its base's place (`seam`: the seam's first pixel, pivot coordinates: its column and top row for a side seat, its row
 * and left column for a fore seat) or, for a turret, its swivel. A spot named here is seated exactly so.
 */
export type OwnerSeat =
  | { readonly mount: HullMountKind; readonly on: 'port' | 'starboard'; readonly seam: readonly [number, number] }
  | { readonly mount: 'turret'; readonly on: 'top'; readonly at: readonly [number, number] };

/** The hinge of an owner-placed side seat from its seam's top pixel (pivot coordinates). */
export function ownerHinge(on: 'port' | 'starboard', seam: readonly [number, number]): [number, number] {
  const half = (SIDE_BASE.length - 1) / 2;
  return [on === 'starboard' ? seam[0] + 2 : seam[0] - 1, seam[1] + half];
}

/**
 * Seat every gun and extra spot of a planned hull on `mask` (the hull as shown). Owner-placed spots first, exactly as
 * placed; then turrets, front to back, each ring inside the hull and clear of the rings before it (pairs together and
 * mirrored); then edge mounts, mirrored pairs before lone mounts, each front to back (a pair together: the port point
 * on both sides' hull at once, its partner the exact mirror), each kit and rack clear of everything seated before it
 * on either side and of every ring.
 */
export function seatHull(plan: HullPlan, mask: Mask, rings: RingShapes, owner: Readonly<Record<string, OwnerSeat>> = {}): SeatedPlan {
  const remarks = [...plan.remarks];
  const axis = plan.symmetric ? plan.axis : 0;
  const integerAxis = plan.symmetric && plan.axis % 1 === 0;
  // Ring width per hull: even (12 px, the centre hand) unless the mirror line runs through a pixel column.
  const evenRings = !plan.symmetric || integerAxis;
  // Owner-placed spots take the mount the owner gave them before anything pairs up.
  const converted: { id: string; from: HullMountKind; to: HullMountKind; why: string }[] = [];
  const all0: PlannedPoint[] = [...plan.guns, ...plan.extras].map((p): PlannedPoint => {
    const o = owner[p.id];
    return o ? { ...p, mount: o.mount, placed: o.on === 'top' && plan.symmetric && o.at[0] === plan.axis ? 'centre' : p.placed } : p;
  });
  const isPartner = (a: PlannedPoint, b: PlannedPoint): boolean => a !== b && !owner[a.id] && !owner[b.id] && a.placed === 'pair' && b.placed === 'pair' && a.mount !== undefined && b.mount !== undefined && a.at[1] === b.at[1] && a.at[0] + b.at[0] === 2 * plan.axis;
  // On an asymmetric hull, two turrets or two fixed guns at the same height are a local pair about their midpoint.
  const localPartner = (p: PlannedPoint): PlannedPoint | undefined => all0.find((q) => q !== p && !owner[q.id] && q.mount === p.mount && (p.mount === 'turret' || p.mount === 'fixed') && q.at[1] === p.at[1]);
  const partnerOf = (p: PlannedPoint): PlannedPoint | undefined => (owner[p.id] ? undefined : plan.symmetric ? all0.find((q) => isPartner(p, q)) : localPartner(p));

  const seats = new Map<string, { seat: Seat; at: readonly [number, number]; placed?: PlannedPoint['placed']; seated?: SeatedPoint['seated'] }>();
  const hard = new Set<string>(); // every kit's pixels seated so far
  const ringZone = new Set<string>(); // rings and their keep-clear gap
  const soft = new Set<string>(); // mining heads
  for (const m of plan.mining) {
    const cx = m.at[0] + mask.pivot[0];
    const cy = m.at[1] + mask.pivot[1];
    // The cutter head (6×8, pivot at its bottom centre) stands ahead of its emitter.
    for (let y = cy - 8; y < cy; y++) for (let x = cx - 3; x < cx + 3; x++) soft.add(key(x, y));
  }
  const moved = (a: readonly [number, number], b: readonly [number, number]): number => Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) * 10) / 10;

  // 1. Owner-placed spots.
  for (const p of all0) {
    const o = owner[p.id];
    if (!o) continue;
    if (o.on === 'top') {
      const hand: SeatHand = evenRings ? 'centre' : 'left';
      const px = ringFootprint(mask, o.at, hand, rings);
      for (const k of grow(px, RING_GAP)) ringZone.add(k);
      for (const [x, y] of px) hard.add(key(x, y));
      seats.set(p.id, { seat: { on: 'top', ...(hand === 'left' ? {} : { hand }) }, at: o.at, seated: { from: p.at, moved: moved(o.at, p.at), shift: 0, align: 'owner' } });
    } else {
      const at = ownerHinge(o.on, o.seam);
      const f = seatFootprint(mask, o.on, at);
      for (const [x, y] of [...f.seam, ...f.body, ...f.barrel, ...f.rack]) hard.add(key(x, y));
      seats.set(p.id, { seat: { on: o.on }, at, seated: { from: p.at, moved: moved(at, p.at), shift: 0, align: 'owner' } });
    }
  }

  // 2. Turrets: inside the hull, apart, mirrored.
  const turretHand = (p: PlannedPoint, right: boolean): SeatHand => (evenRings ? 'centre' : integerAxis && p.placed === 'centre' ? 'centre' : right ? 'right' : 'left');
  const centreHand: SeatHand = integerAxis ? 'centre' : 'left';
  const clearOf = (px: readonly Px[], m: Mask): boolean => px.every((q) => inside(m, q) && !ringZone.has(key(q[0], q[1])) && !hard.has(key(q[0], q[1])));
  const claim = (px: readonly Px[]): void => {
    for (const k of grow(px, RING_GAP)) ringZone.add(k);
    for (const [x, y] of px) hard.add(key(x, y));
  };
  const centreX = plan.symmetric ? (integerAxis ? plan.axis : Math.floor(plan.axis)) : 0;
  /** The nearest free spot on the mirror line to row `y0` within `radius` rows, other than `not`. */
  const centreSpot = (y0: number, radius: number, not: readonly Px[] = []): [number, number] | null => {
    const notZone = grow(not, RING_GAP);
    for (let i = 0; i <= 2 * radius; i++) {
      const y = y0 + (i % 2 === 0 ? i / 2 : -(i + 1) / 2);
      const px = ringFootprint(mask, [centreX, y], centreHand, rings);
      if (clearOf(px, mask) && !px.some(([x, yy]) => notZone.has(key(x, yy)))) return [centreX, y];
    }
    return null;
  };
  /** The nearest place for a pair's port ring (its partner mirrored about `ax`) within `radius` px of `from`. */
  const pairSpot = (from: readonly [number, number], ax: number, hl: SeatHand, hr: SeatHand, radius: number): [number, number] | null => {
    const pm = pairMasks(mask, ax).hull;
    let best: { at: [number, number]; cost: number } | null = null;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const at: [number, number] = [from[0] + dx, from[1] + dy];
        const cost = Math.hypot(dx, dy) + Math.abs(dy) * 0.01;
        if (cost > radius || (best && cost >= best.cost)) continue;
        const l = ringFootprint(mask, at, hl, rings);
        if (!clearOf(l, pm)) continue;
        const rg = ringFootprint(mask, [2 * ax - at[0], at[1]], hr, rings);
        const lz = grow(l, RING_GAP);
        if (rg.some(([x, y]) => lz.has(key(x, y))) || !clearOf(rg, mask)) continue;
        best = { at, cost };
      }
    }
    return best?.at ?? null;
  };
  const loneSpot = (from: readonly [number, number], hand: SeatHand, radius: number): [number, number] | null => {
    let best: { at: [number, number]; cost: number } | null = null;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const at: [number, number] = [from[0] + dx, from[1] + dy];
        const cost = Math.hypot(dx, dy) + Math.abs(dy) * 0.01;
        if (cost > radius || (best && cost >= best.cost)) continue;
        if (clearOf(ringFootprint(mask, at, hand, rings), mask)) best = { at, cost };
      }
    }
    return best?.at ?? null;
  };
  const seatTurret = (p: PlannedPoint, at: readonly [number, number], hand: SeatHand, align: SeatAlign, placed?: PlannedPoint['placed']): void => {
    claim(ringFootprint(mask, at, hand, rings));
    seats.set(p.id, { seat: { on: 'top', ...(hand === 'left' ? {} : { hand: hand as 'right' | 'centre' }) }, at, ...(placed ? { placed } : {}), seated: { from: p.at, moved: moved(at, p.at), shift: 0, align } });
  };
  /** A turret pair with no room for two rings: both become a mirrored pair of side guns (ids and count kept; listed). */
  const toSides = (p: PlannedPoint, q: PlannedPoint, why: string): void => {
    const i = all0.findIndex((x) => x.id === p.id);
    const j = all0.findIndex((x) => x.id === q.id);
    all0[i] = { ...all0[i]!, mount: 'port' };
    all0[j] = { ...all0[j]!, mount: 'starboard' };
    converted.push({ id: p.id, from: 'turret', to: 'port', why });
    converted.push({ id: q.id, from: 'turret', to: 'starboard', why });
    remarks.push(why);
  };
  const turrets = all0.filter((p) => p.mount === 'turret' && !owner[p.id]).sort((a, b) => a.at[1] - b.at[1] || a.at[0] - b.at[0]);
  for (const p0 of turrets) {
    const p = all0.find((x) => x.id === p0.id)!;
    if (seats.has(p.id) || p.mount !== 'turret') continue;
    const q = partnerOf(p);
    if (q && q.mount === 'turret' && !seats.has(q.id)) {
      if (q.at[0] < p.at[0]) continue; // seated with its port partner
      // A pair about the mirror line (or, on an asymmetric hull, about their midpoint).
      const ax = plan.symmetric ? plan.axis : (p.at[0] + q.at[0]) / 2;
      const hl = turretHand(p, false);
      const hr = turretHand(q, true);
      const pair = (radius: number): boolean => {
        const at = pairSpot(p.at, ax, hl, hr, radius);
        if (!at) return false;
        const qa: [number, number] = [2 * ax - at[0], at[1]];
        seatTurret(p, at, hl, 'deck');
        seatTurret(q, qa, hr, 'deck');
        if (moved(at, p.at) > 2) remarks.push(`${p.id} and ${q.id} (turrets) moved ${moved(at, p.at)} px to ${at.join(',')} / ${qa.join(',')}: rings inside the hull and apart`);
        return true;
      };
      const onAxis = (radius: number): boolean => {
        if (!plan.symmetric) return false;
        const a = centreSpot(p.at[1], radius);
        if (!a) return false;
        const b = centreSpot(p.at[1], radius, ringFootprint(mask, a, centreHand, rings));
        if (!b) return false;
        const [fore, aft] = a[1] <= b[1] ? [a, b] : [b, a];
        seatTurret(p, fore, centreHand, 'axis', 'centre');
        seatTurret(q, aft, centreHand, 'axis', 'centre');
        remarks.push(`${p.id} and ${q.id} (turrets) would not fit apart side by side: both on the mirror line, at ${fore.join(',')} and ${aft.join(',')}`);
        return true;
      };
      if (pair(TURRET_RADIUS) || pair(TURRET_FAR) || onAxis(TURRET_FAR) || pair(TURRET_ANY) || onAxis(TURRET_ANY)) continue;
      if (plan.symmetric) {
        toSides(p, q, `${p.id} and ${q.id} (turrets): no room on the hull for two rings apart, side by side or on the mirror line; they become a mirrored pair of side guns on outer walls (ids and count kept)`);
        continue;
      }
    }
    // A lone turret: on the mirror line if it was centred there, else the nearest room.
    const centred = plan.symmetric && p.placed === 'centre';
    const hand = centred ? centreHand : turretHand(p, false);
    const at = centred ? centreSpot(p.at[1], TURRET_ANY) : (loneSpot(p.at, hand, TURRET_FAR) ?? loneSpot(p.at, hand, TURRET_ANY));
    if (!at) {
      const i = all0.findIndex((x) => x.id === p.id);
      const to: HullMountKind = centred ? 'fixed' : p.at[0] < axis ? 'port' : 'starboard';
      all0[i] = { ...p, mount: to };
      const why = `${p.id} (turret): no room for its ring anywhere on the hull; it becomes a ${to} gun (id kept)`;
      converted.push({ id: p.id, from: 'turret', to, why });
      remarks.push(why);
      continue;
    }
    seatTurret(p, at, hand, centred ? 'axis' : 'deck');
    if (moved(at, p.at) > 2) remarks.push(`${p.id} (turret) moved ${moved(at, p.at)} px to ${at.join(',')}: ring inside the hull and clear of the others`);
  }

  // 3. Edge mounts.
  /** A set of raster pixels with its mirror about the hull's mirror line added. */
  const sides2 = (px: Iterable<string>): Set<string> => {
    const out = new Set<string>();
    for (const k of px) {
      out.add(k);
      const [x, y] = k.split(',').map(Number) as [number, number];
      out.add(key(2 * (plan.axis + mask.pivot[0]) - 1 - x, y));
    }
    return out;
  };
  // Mirrored pairs first (they need the same face on both sides), then lone mounts; each front to back.
  const lone = (p: PlannedPoint): number => (plan.symmetric && partnerOf(p) !== undefined ? 0 : 1);
  const order = [...all0].sort((a, b) => lone(a) - lone(b) || a.at[1] - b.at[1] || a.at[0] - b.at[0]);
  for (const p of order) {
    if (seats.has(p.id) || p.mount === undefined || p.mount === 'turret') continue;
    const partner = plan.symmetric ? partnerOf(p) : undefined;
    const centre = plan.symmetric && p.placed === 'centre';
    const hand: SeatHand = centre && integerAxis ? 'centre' : 'left';
    const { sides, inward } = edgeSides(p.mount, p.at[0], axis, centre);
    const masks = partner ? pairMasks(mask, plan.axis) : { hull: mask, solid: mask };
    let found: SeatPlacement | null = null;
    let compromise = '';
    let note = '';
    // Each try with the long plate first, then the short one: the short plate only where no long one docks as cleanly.
    for (const t of TRIES) {
      for (const plate of hand === 'centre' ? (['long', 'short', 'tip'] as const) : (['long', 'short'] as const)) {
        // A pair's partner is the exact mirror: whatever blocks it blocks this side too.
        const both = (s: Iterable<string>): Set<string> => (partner ? sides2(s) : new Set(s));
        found = findSeat(masks.hull, p.at, sides, { hand, plate, inward, solid: masks.solid, blocked: both(t.soft ? [...hard, ...soft] : hard), rackBlocked: both([...ringZone, ...hard, ...soft]), barrel: t.barrel, rim: t.rim, radius: t.radius, ...(partner ? { leftOf: plan.axis + mask.pivot[0] } : {}) });
        if (found) break;
      }
      if (found) {
        compromise = t.compromise;
        note = t.note ?? '';
        break;
      }
    }
    // A lone edge mount with no clean seat anywhere in reach becomes a turret where a ring fits (rule 1: a base never
    // floats or crosses the hull; the spot's id is kept and the change listed).
    if (!partner && (!found || compromise !== '')) {
      // On the mirror line when the hull is symmetric and there is room (a lone ring there keeps the hull mirrored).
      const axisAt = plan.symmetric ? centreSpot(p.at[1], TURRET_FAR) : null;
      const h = axisAt ? centreHand : turretHand(p, false);
      const at = axisAt ?? loneSpot(p.at, h, TURRET_FAR);
      if (at) {
        const i = all0.findIndex((x) => x.id === p.id);
        all0[i] = { ...all0[i]!, mount: 'turret' };
        const why = `${p.id} (${p.mount}): no straight face to seat its base on cleanly within ${WALL_RADIUS} px; it becomes a turret on the deck (id kept)`;
        converted.push({ id: p.id, from: p.mount, to: 'turret', why });
        remarks.push(why);
        seatTurret(p, at, h, axisAt ? 'axis' : 'deck', axisAt ? 'centre' : undefined);
        continue;
      }
    }
    if (!found) {
      remarks.push(`${p.id} (${p.mount}) at ${p.at.join(',')}: no straight face within ${WALL_RADIUS} px to seat its base on; left unseated`);
      seats.set(p.id, { seat: { on: 'top' }, at: p.at });
      if (partner) seats.set(partner.id, { seat: { on: 'top' }, at: partner.at });
      continue;
    }
    const f0 = found;
    const place = (q: PlannedPoint, on: EdgeSeat, h: SeatHand, at: readonly [number, number]): void => {
      const shift = Math.round(f0.distance * 10) / 10;
      seats.set(q.id, { seat: { on, ...(h === 'left' ? {} : { hand: h }), ...(f0.plate === 'long' ? {} : { plate: f0.plate }) }, at, seated: { from: q.at, moved: moved(at, q.at), shift, align: f0.align, ...(compromise ? { compromise } : {}) } });
      const f = seatFootprint(mask, on, at, h, f0.plate);
      for (const [x, y] of [...f.seam, ...f.body, ...f.barrel]) hard.add(key(x, y));
      // Its rack (when a missile rack is fitted) is set into the hull: nothing else may be seated over it.
      for (const [x, y] of f.rack) hard.add(key(x, y));
      if (shift > 2) remarks.push(`${q.id} (${q.mount}) seated on a ${on === 'fore' ? 'forward' : on} face (${f0.align}) ${shift} px from its hardpoint ${q.at.join(',')}; hinge at ${at.join(',')}`);
    };
    place(p, found.on, found.hand, found.at);
    if (partner) {
      const on: EdgeSeat = found.on === 'port' ? 'starboard' : found.on === 'starboard' ? 'port' : 'fore';
      place(partner, on, found.on === 'fore' ? 'right' : 'left', [2 * plan.axis - found.at[0], found.at[1]]);
    }
    if (compromise !== '') remarks.push(`${p.id}${partner ? ` and ${partner.id}` : ''}: seated with a compromise, ${compromise} (nothing cleaner in reach)`);
    if (note !== '') remarks.push(`${p.id}${partner ? ` and ${partner.id}` : ''}: ${note}`);
  }
  const seatedOf = (p: PlannedPoint): SeatedPoint => {
    const p0 = all0.find((x) => x.id === p.id)!;
    const s = seats.get(p.id);
    if (!s) return { ...p0, seat: { on: 'top' } };
    return { ...p0, at: [s.at[0], s.at[1]], ...(s.placed ? { placed: s.placed } : {}), seat: s.seat, ...(s.seated ? { seated: s.seated } : {}) };
  };
  return { ...plan, guns: plan.guns.map(seatedOf), extras: plan.extras.map(seatedOf), remarks, ...(converted.length > 0 ? { converted } : {}) };
}
