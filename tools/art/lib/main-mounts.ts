import type { Mask } from './hardpoint-plan.ts';
import { RING_GAP, ringFootprint, type RingShapes, type SeatHand } from './hardpoint-seat.ts';

/**
 * Main mounts (M7-MAIN-GUNS; owner 2026-12-09: "main guns should always be mounted on top so that they can shoot from
 * every direction ... every ship should have like a middle section that is for main gun or main guns"). The lead's
 * placement rule, run on the compiled hull art (the owner may overrule):
 *
 * - **The spine** is the hull's mirror line (content/hardpoint-plan.json `axis`) on a symmetric hull, else the column
 *   of the opaque pixel mass (its centroid over the middle section), whole pixels.
 * - **The middle section** is the rows from `BAND[0]` to `BAND[1]` of the hull's opaque length, nose to tail.
 * - **How many:** one main mount on a small or medium hull (class S, M); two on a heavy or capital hull (H, C), one
 *   fore-middle and one aft-middle on the spine (`mainCount`).
 * - **Where:** each main mount is a turret ring on the spine (the turrets' ring, 12 px, or 11 where the mirror line runs
 *   through a pixel column), as near its target row as it goes: the mass's centre row for one; `SPLIT` of the length
 *   fore and aft of it for two (the fore one in the front half of the section, the aft one in the back half).
 * - **Clean:** the ring wholly on the hull; clear of the cockpit glass, the hull's signature magic piece (and every gun
 *   kit at rest clear of a floating piece), every other gun's base, rack and ring (with the rings' gap) and the other
 *   main. It would rather not cover the ward stone (`WARD_COST` rows).
 * - **Promotion:** where the owner already marked a turret on the spine in that part of the section (a hull's own gun or
 *   an extra spot, within `SPINE_SLACK` px of the spine), that mark becomes the main mount in place instead of a new
 *   ring beside it (nothing moved, its seat kept).
 * - **When nothing clean fits** the rule steps down one level at a time and the plan says which (`LEVELS`): the wider
 *   section `WIDE_BAND`; then the ring may lie over a flat signature inlay (a crystal seam or spots set into the hull,
 *   never a floating stone or ring); then it may overhang the hull's edge by up to `OVERHANG_MAX` pixels (a hull too
 *   narrow for a ring at its spine); last, both mains anywhere in the wide section, fore one first.
 *
 * Pure; coordinates are pixel-edge from the hull pivot (ship facing north, x right, y down) unless a name says raster.
 */

export const BAND: readonly [number, number] = [0.3, 0.7];
export const WIDE_BAND: readonly [number, number] = [0.15, 0.85];
/** Two mains sit this share of the hull's length fore and aft of the mass's centre row. */
export const SPLIT = 0.12;
/** A mark this close (px) to the spine is on it: the mirror line of a symmetric hull, or the estimated spine of an asymmetric one. */
export const SPINE_SLACK = 1;
export const ASYM_SLACK = 6;
/** Rows of distance a ring would give up rather than cover the ward stone. */
export const WARD_COST = 6;
/** The most ring pixels that may hang off the hull at the last level. */
export const OVERHANG_MAX = 24;
/** The classes that carry two main mounts. */
export const TWO_MAIN_CLASSES: readonly string[] = ['H', 'C'];

export const mainCount = (hullClass: string): 1 | 2 => (TWO_MAIN_CLASSES.includes(hullClass) ? 2 : 1);

/** The rule's levels, cleanest first. */
export const LEVELS = ['clean', 'wide', 'inlay', 'overhang', 'anywhere'] as const;
export type MainLevel = (typeof LEVELS)[number];

type Px = readonly [number, number];
const key = (x: number, y: number): string => `${x},${y}`;

/** An owner mark that could be promoted: a turret already seated on top. */
export interface MarkedTurret {
  readonly id: string;
  /** `slot` a hull's own weapon slot, `extra` an extra spot. */
  readonly kind: 'slot' | 'extra';
  readonly at: Px;
  readonly hand?: 'right' | 'centre' | undefined;
}

export interface MainMountInput {
  readonly mask: Mask;
  readonly hullClass: string;
  readonly symmetric: boolean;
  /** The mirror line in px from the pivot (a multiple of 0.5) when symmetric. */
  readonly axis: number;
  readonly rings: RingShapes;
  /** Raster pixels a main ring may never cover: the cockpit glass. */
  readonly avoid: ReadonlySet<string>;
  /** Raster pixels of the signature piece (every frame and look). */
  readonly signature: ReadonlySet<string>;
  /** The signature floats over the hull (a stone or a ring): the gun at rest keeps clear of it too, at every level. */
  readonly floating: boolean;
  /** Raster pixels a ring would rather not cover (the ward stone and its clasp). */
  readonly soft: ReadonlySet<string>;
  /** Raster pixels of every other gun's seat (bases, racks), which a ring may not cover. */
  readonly taken: ReadonlySet<string>;
  /** Raster pixels of every other ring with its gap, which a ring may not cover. */
  readonly ringZone: ReadonlySet<string>;
  /** The owner's turret marks on this hull. */
  readonly marks: readonly MarkedTurret[];
  /** Raster pixels of the seat's box and of every gun kit at rest on a ring at `at` with `hand` (base and gun boxes). */
  readonly seatBox: (at: Px, hand: SeatHand) => readonly Px[];
  readonly gunBox: (at: Px, hand: SeatHand) => readonly Px[];
}

export interface PlacedMain {
  readonly id: string;
  readonly at: readonly [number, number];
  readonly seat: { readonly on: 'top'; readonly hand?: 'right' | 'centre' };
  /** The owner mark it promotes (a slot id or an extra spot id), or null for a new ring. */
  readonly promotes: { readonly kind: 'slot' | 'extra'; readonly id: string } | null;
  /** Fore, aft or the only main mount. */
  readonly place: 'only' | 'fore' | 'aft';
  /** How far the rule had to step down. */
  readonly level: MainLevel;
  /** Target row and how far from it the mount sits (px). */
  readonly target: number;
  readonly off: number;
  /** Ring pixels on the ward stone, on a flat signature inlay, and off the hull. */
  readonly ward: number;
  readonly inlay: number;
  readonly overhang: number;
}

export interface MainPlan {
  readonly spine: number;
  readonly hand: SeatHand;
  readonly nose: number;
  readonly tail: number;
  readonly centre: number;
  readonly band: readonly [number, number];
  readonly mains: readonly PlacedMain[];
  readonly remarks: readonly string[];
}

/** The hull's opaque rows (pivot-relative) and its mass's centre row. */
export function massOf(mask: Mask): { nose: number; tail: number; cy: number } {
  let nose = Infinity;
  let tail = -Infinity;
  let sy = 0;
  let n = 0;
  for (let y = 0; y < mask.height; y++) for (let x = 0; x < mask.width; x++) {
    if (!mask.opaque(x, y)) continue;
    nose = Math.min(nose, y - mask.pivot[1]);
    tail = Math.max(tail, y - mask.pivot[1]);
    sy += y - mask.pivot[1] + 0.5;
    n++;
  }
  return { nose, tail, cy: n === 0 ? 0 : sy / n };
}

/** The spine column on an asymmetric hull: the centroid of the opaque pixels in rows `from`..`to`, as a whole pixel edge. */
export function spineOf(mask: Mask, from: number, to: number): number {
  let sx = 0;
  let n = 0;
  for (let y = from; y <= to; y++) for (let x = 0; x < mask.width; x++) {
    if (!mask.opaque(x, y + mask.pivot[1])) continue;
    sx += x - mask.pivot[0] + 0.5;
    n++;
  }
  return n === 0 ? 0 : Math.round(sx / n);
}

const WORDS: Readonly<Record<MainLevel, string>> = {
  clean: 'clean, in the middle section',
  wide: 'no clean place in the middle section: in the wider section',
  inlay: 'no clean place: its ring lies over part of the flat signature inlay (a seam or spots set into the hull, drawn under it)',
  overhang: 'no place where the ring fits on the hull: it overhangs the hull edge',
  anywhere: 'no place in its own half: anywhere in the wider section',
};

/** Place a hull's main mounts by the rule above. */
export function planMainMounts(input: MainMountInput): MainPlan {
  const { mask } = input;
  const remarks: string[] = [];
  const { nose, tail, cy } = massOf(mask);
  const length = tail - nose + 1;
  const row = (share: number): number => Math.round(nose + share * length);
  const band: [number, number] = [row(BAND[0]), row(BAND[1])];
  const wide: [number, number] = [row(WIDE_BAND[0]), row(WIDE_BAND[1])];
  const centre = Math.min(band[1], Math.max(band[0], Math.round(cy)));
  // Ring width as the turrets' (tools/art/lib/hardpoint-seat.ts): even and centred on an integer mirror line (and on
  // an asymmetric hull's spine), odd on a line through a pixel column.
  const integerAxis = !input.symmetric || input.axis % 1 === 0;
  const hand: SeatHand = integerAxis ? 'centre' : 'left';
  const spine = input.symmetric ? (integerAxis ? input.axis : Math.floor(input.axis)) : spineOf(mask, band[0], band[1]);
  const markSpine = input.symmetric ? input.axis : spine;
  const count = mainCount(input.hullClass);
  const split = Math.round(SPLIT * length);
  const plan: { place: PlacedMain['place']; target: number }[] =
    count === 1 ? [{ place: 'only', target: centre }] : [{ place: 'fore', target: centre - split }, { place: 'aft', target: centre + split }];
  /** The rows a main may sit in at a level (the fore one's own row, for the aft one, at `anywhere`). */
  const rangeOf = (place: PlacedMain['place'], level: MainLevel, foreRow: number | null): [number, number] => {
    const b = level === 'clean' ? band : wide;
    if (place === 'only') return b;
    if (level === 'anywhere') return place === 'fore' ? b : [foreRow === null ? b[0] : foreRow + 1, b[1]];
    return place === 'fore' ? [b[0], centre - 1] : [centre, b[1]];
  };
  const zone = new Set(input.ringZone);
  const mains: PlacedMain[] = [];
  const used = new Set<string>();
  for (const [i, s] of plan.entries()) {
    const id = `main-${i + 1}`;
    const foreRow = mains[0]?.at[1] ?? null;
    let placed: PlacedMain | null = null;
    for (const level of LEVELS) {
      const range = rangeOf(s.place, level, foreRow);
      // 1. An owner turret on the spine in this part of the section.
      const mark = level === 'clean' || level === 'wide'
        ? input.marks
            .filter((m) => !used.has(m.id) && Math.abs(m.at[0] - markSpine) <= (input.symmetric ? SPINE_SLACK : ASYM_SLACK) && m.at[1] >= range[0] && m.at[1] <= range[1])
            .sort((a, b) => Math.abs(a.at[1] - s.target) - Math.abs(b.at[1] - s.target) || (a.kind === 'slot' ? -1 : 1))[0]
        : undefined;
      if (mark !== undefined) {
        used.add(mark.id);
        const px = ringFootprint(mask, mark.at, mark.hand ?? 'left', input.rings);
        placed = { id, at: [mark.at[0], mark.at[1]], seat: { on: 'top', ...(mark.hand === undefined ? {} : { hand: mark.hand }) }, promotes: { kind: mark.kind, id: mark.id }, place: s.place, level, target: s.target, off: Math.abs(mark.at[1] - s.target), ward: px.filter(([x, y]) => input.soft.has(key(x, y))).length, inlay: 0, overhang: 0 };
        break;
      }
      // 2. A new ring on the spine, nearest the target row.
      let best: { at: [number, number]; hand: SeatHand; cost: number; ward: number; inlay: number; overhang: number } | null = null;
      // On an asymmetric hull the spine is an estimate: a pixel either side, and either ring width, are as good.
      const tries: { x: number; hand: SeatHand }[] = input.symmetric ? [{ x: spine, hand }] : [spine, spine - 1, spine + 1].flatMap((x) => [{ x, hand: 'centre' as SeatHand }, { x, hand: 'left' as SeatHand }]);
      for (let y = range[0]; y <= range[1]; y++) for (const t of tries) {
        const at: [number, number] = [t.x, y];
        const px = ringFootprint(mask, at, t.hand, input.rings);
        if (px.some(([x, yy]) => input.avoid.has(key(x, yy)) || input.taken.has(key(x, yy)) || zone.has(key(x, yy)))) continue;
        const overhang = px.filter(([x, yy]) => !mask.opaque(x, yy)).length;
        const allowOver = level === 'overhang' || level === 'anywhere';
        if (overhang > (allowOver ? OVERHANG_MAX : 0) || !mask.opaque(at[0] + mask.pivot[0], at[1] + mask.pivot[1])) continue;
        const seat = input.seatBox(at, t.hand);
        const inlay = input.floating ? 0 : seat.filter(([x, yy]) => input.signature.has(key(x, yy))).length;
        const allowInlay = level !== 'clean' && level !== 'wide';
        if (input.floating ? [...seat, ...input.gunBox(at, t.hand)].some(([x, yy]) => input.signature.has(key(x, yy))) : inlay > 0 && !allowInlay) continue;
        const ward = px.filter(([x, yy]) => input.soft.has(key(x, yy))).length;
        const cost = Math.abs(y - s.target) + Math.abs(t.x - spine) * 0.5 + (t.hand === hand ? 0 : 0.25) + (ward > 0 ? WARD_COST : 0) + inlay * 0.2 + overhang * 0.5 + (y < s.target ? 0.1 : 0);
        if (best === null || cost < best.cost) best = { at, hand: t.hand, cost, ward, inlay, overhang };
      }
      if (best !== null) {
        placed = { id, at: best.at, seat: { on: 'top', ...(best.hand === 'left' ? {} : { hand: best.hand as 'centre' }) }, promotes: null, place: s.place, level, target: s.target, off: Math.abs(best.at[1] - s.target), ward: best.ward, inlay: best.inlay, overhang: best.overhang };
        break;
      }
    }
    const name = s.place === 'only' ? id : `${id} (${s.place})`;
    if (placed === null) {
      remarks.push(`${name}: no place on the spine anywhere in rows ${wide.join('..')}`);
      continue;
    }
    if (placed.promotes !== null) remarks.push(`${name}: the owner's ${placed.promotes.kind === 'slot' ? 'gun' : 'extra spot'} ${placed.promotes.id}, a turret on the spine at ${placed.at.join(',')}, becomes the main mount in place (${placed.level === 'clean' ? 'in the middle section' : 'in the wider section'})`);
    else remarks.push(`${name} at ${placed.at.join(',')}, ${placed.off} px from its target row ${s.target}: ${WORDS[placed.level]}${placed.overhang > 0 ? ` (${placed.overhang} ring px off the hull)` : ''}${placed.inlay > 0 ? ` (${placed.inlay} px of inlay under its seat)` : ''}`);
    if (placed.ward > 0) remarks.push(`${name}: its ring covers ${placed.ward} px of the ward stone (no cleaner place in reach)`);
    for (const [x, y] of ringFootprint(mask, placed.at, placed.seat.hand ?? 'left', input.rings)) for (let dy = -RING_GAP; dy <= RING_GAP; dy++) for (let dx = -RING_GAP; dx <= RING_GAP; dx++) zone.add(key(x + dx, y + dy));
    mains.push(placed);
  }
  // Fore first: a fore mount pushed aft of the aft one (the last level) swaps names with it.
  const ordered = mains.length === 2 && mains[0]!.at[1] > mains[1]!.at[1] ? [{ ...mains[1]!, id: mains[0]!.id, place: mains[0]!.place }, { ...mains[0]!, id: mains[1]!.id, place: mains[1]!.place }] : mains;
  if (ordered !== mains) remarks.push('the two mains were found aft one first: named fore to aft');
  return { spine, hand, nose, tail, centre, band, mains: ordered, remarks };
}
