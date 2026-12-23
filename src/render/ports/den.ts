import type { Offset, StationKit } from '../station-life.ts';

/**
 * The Den as a port (M8-WORLD-RED; docs/design/campaign-ch7-8-2026-12.md §3.2 and §3.4): the Red Wake's house in a
 * hollowed rock in Red Meridian. Its geometry is shared by its art generator (tools/art/den-port.ts), its berths in
 * content (tests/integration/den-port.test.ts holds them together) and its moving parts (`DEN_KIT`). Station-local
 * world units at 1x, y down, north up; headings are the ships' (radians, 0 = north, clockwise).
 *
 * A pirate hall with house rules: dark rock, rust-red scrap plate bolted wherever it was needed, red lamps.
 * - **The keep:** the solid north of the rock, plated over, the Wake's chevron on it and HOUSE RULES over the harbour.
 * - **The harbour:** the rock is hollowed out to the south between two horns. Four open berths for small and medium
 *   ships line the harbour's head (1 to 4, west to east), nosed in to the rock face and held by scrap jaws.
 * - **The clamp mouth:** the horns' tips carry two big jaws. A capital lies broadside across the harbour mouth, nose
 *   west, and the jaws close on its flanks: one clamp berth, as the house allows one capital at a time.
 * - **The Lookout bay** on the keep's north-west face for a heavy, nose in; a prize Chimera usually sits in it.
 * - **The mast** at the north of the keep: the Wake's colours and a red beacon.
 */

/** A circle of the hull (station-local), as content holds it. */
export interface HullCircle {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

const DEG = Math.PI / 180;

/** A point `r` out on screen bearing `deg` (degrees, 0 = east, clockwise; whole units). */
export function polar(r: number, deg: number): [number, number] {
  return [Math.round(Math.cos(deg * DEG) * r) + 0, Math.round(Math.sin(deg * DEG) * r) + 0];
}

export const DEN = Object.freeze({
  sprite: 'station.red-meridian.den',
  /** The keep (the main collision circle) and how far the drawn rock reaches past it. */
  keep: { r: 120 },
  /** The harbour's head, the rock face the berths nose in to (y), and its inner walls (|x|). */
  face: { y: 112 },
  /** The harbour head's and the east horn's circles, from the keep's foot out and down to the tip (the west mirrors them). */
  horn: [
    { x: 60, y: 104, r: 14 },
    { x: 104, y: 96, r: 18 },
    { x: 128, y: 100, r: 16 },
    { x: 150, y: 70, r: 30 },
    { x: 174, y: 104, r: 22 },
    { x: 198, y: 140, r: 24 },
    { x: 200, y: 184, r: 26 },
    { x: 200, y: 228, r: 26 },
    { x: 198, y: 272, r: 26 },
    { x: 194, y: 310, r: 22 },
  ] as readonly HullCircle[],
  /** Four harbour berths, west to east: a ship's centre x; its centre y and mouth y are shared. */
  berths: [-114, -38, 38, 114] as readonly number[],
  berth: { y: 172, mouthY: 282 },
  /** The Lookout bay: a heavy nose in toward the hub on the keep's north-west (screen bearing), berth and mouth radii. */
  bay: { berth: 'berth.den.lookout', name: 'The Lookout', bearing: 225, r: 204, mouth: 350 },
  /** The clamp mouth: the capital broadside across the harbour mouth, nose west; in from the south. */
  mouth: { berth: 'berth.den.jaws', name: 'The Jaws', y: 400, mouthY: 516, jaws: [{ x: 184, y: 324 }] as readonly { x: number; y: number }[] },
  /** The mast north of the keep. */
  mast: { y0: -150, y1: -112 },
});

const D = DEN;

/** A harbour berth in content: nose north to the rock face, its mouth straight south. */
export function harbourBerth(i: number): { id: string; name: string; x: number; y: number; heading: number; mouthX: number; mouthY: number } {
  const x = D.berths[i]!;
  return { id: `berth.den.berth-${i + 1}`, name: `Berth ${i + 1}`, x, y: D.berth.y, heading: 0, mouthX: x, mouthY: D.berth.mouthY };
}

const r4 = (v: number): number => Math.round(v * 10000) / 10000;

/** The Lookout's berth: a heavy nosed in toward the hub along its bearing. */
export function bayBerth(): { id: string; name: string; x: number; y: number; heading: number; mouthX: number; mouthY: number } {
  const b = D.bay;
  const [x, y] = polar(b.r, b.bearing);
  const [mx, my] = polar(b.mouth, b.bearing);
  const toward = (b.bearing + 180) * DEG;
  return { id: b.berth, name: b.name, x, y, heading: r4(Math.atan2(Math.cos(toward), -Math.sin(toward))), mouthX: mx, mouthY: my };
}

/** The Jaws: a capital broadside across the harbour mouth, nose west, crabbed in from the south. */
export function jawsBerth(): { id: string; name: string; x: number; y: number; heading: number; mouthX: number; mouthY: number } {
  return { id: D.mouth.berth, name: D.mouth.name, x: 0, y: D.mouth.y, heading: r4(-Math.PI / 2), mouthX: 0, mouthY: D.mouth.mouthY };
}

/** The Den's hull past the keep (content's `hull`; the keep is the main circle): the harbour head and both horns. Twenty circles. */
export const DEN_HULL: readonly HullCircle[] = (() => {
  const out: HullCircle[] = [];
  for (const side of [-1, 1]) for (const c of D.horn) out.push({ x: side * c.x, y: c.y, r: c.r });
  return out;
})();

/** The keep (the main collision circle) and the dock reach (past the Jaws' mouth). */
export const DEN_DOCK = { collisionRadius: D.keep.r, dockRadius: 560 } as const;

/** Colours (art/style/palette.json): hazard red, ragline rust amber. */
const RED = 0xef8269;
const DEEP_RED = 0xc35454;
const AMBER = 0xe2ad58;

const run = (x0: number, y0: number, x1: number, y1: number, n: number): Offset[] => Array.from({ length: n }, (_, i) => [Math.round(x0 + ((x1 - x0) * i) / (n - 1)), Math.round(y0 + ((y1 - y0) * i) / (n - 1))] as Offset);

/** The Den's moving parts (each with its job; the module note). */
export const DEN_KIT: StationKit = (() => {
  const P = D.sprite;
  const jaw = `${P}.jaw`;
  const bay = bayBerth();
  const jaws = jawsBerth();
  return {
    sprite: P,
    roof: null,
    doors: [],
    clamps: [
      // Each harbour berth: two scrap jaws hang off the rock face either side of the nose and close on its shoulders.
      ...D.berths.map((_, i) => harbourBerth(i)).flatMap((b) => [-1, 1].map((k) => ({ berth: b.id, sprite: jaw, at: [b.x + k * 26, D.face.y] as Offset, dir: Math.PI, rest: 2, reach: 16 }))),
      // The Lookout: two jaws from the keep either side of the heavy's nose.
      ...[-1, 1].map((k) => {
        const [x, y] = polar(D.keep.r - 1, D.bay.bearing + k * 26);
        const [tx, ty] = polar(D.keep.r + 40, D.bay.bearing + k * 18);
        return { berth: bay.id, sprite: jaw, at: [x, y] as Offset, dir: r4(Math.atan2(tx - x, -(ty - y))), rest: 2, reach: 30 };
      }),
      // The Jaws: one big jaw off each horn's tip closes in on the capital, one on its bow and one on its stern.
      ...[-1, 1].map((side) => ({ berth: jaws.id, sprite: jaw, at: [side * D.mouth.jaws[0]!.x, D.mouth.jaws[0]!.y] as Offset, dir: side > 0 ? -Math.PI / 2 : Math.PI / 2, rest: 2, reach: 36 })),
    ],
    chases: [
      // Down the rock face over each berth (red, the house's colour); round the keep to the Lookout; along both horns
      // to the Jaws.
      ...D.berths.map((_, i) => harbourBerth(i)).map((b) => ({ berth: b.id, lamps: run(b.x, D.face.y - 24, b.x, D.face.y - 12, 3) })),
      { berth: bay.id, lamps: [polar(D.keep.r - 6, 195), polar(D.keep.r - 6, 205), polar(D.keep.r - 6, 215)] as Offset[] },
      { berth: jaws.id, lamps: run(-196, 140, -196, 290, 7) },
      { berth: jaws.id, lamps: run(195, 140, 195, 290, 7) },
    ],
    cranes: [],
    radars: [],
    lamps: [
      // The mast's red beacon, and the horn tips' red lamps out of step (a pirate's harbour lights are never in time).
      { at: [0, D.mast.y0 + 3], seconds: 1.8, lit: 0.3, phase: 0, colour: RED },
      { at: [-190, 300], seconds: 2.3, lit: 0.35, phase: 0.1, colour: DEEP_RED },
      { at: [189, 300], seconds: 2.9, lit: 0.35, phase: 0.6, colour: DEEP_RED },
      // HOUSE RULES' lamp: it blinks the house's rhythm (two short, one long), steady while anyone is docking.
      { at: [0, D.face.y - 16], seconds: 3, lit: 1, phase: 0, colour: AMBER, pattern: '1010111100000000' },
      // Each berth's guide lamp over its nose, lit only while it is offered or in use.
      ...D.berths.map((_, i) => harbourBerth(i)).map((b) => ({ at: [b.x + 12, D.face.y - 6] as Offset, seconds: 1, lit: 1, phase: 0, colour: AMBER, berth: b.id, onlyInUse: true })),
    ],
    // A scavenger Gnat noses round the prize side of the keep; a work drone walks the east horn.
    work: [
      { sprite: 'hull.ragline.gnat', pts: [[260, -220], [120, -250], [-40, -260], [120, -250]], seconds: 26, offset: 0.25 },
      { sprite: 'drone.union.miner', pts: [[230, 120], [236, 200], [232, 280], [236, 200]], seconds: 16, offset: 0.6 },
    ],
    // A prize Chimera sits in the Lookout.
    moored: { berth: bay.id, sprite: 'hull.ragline.chimera' },
  };
})();
