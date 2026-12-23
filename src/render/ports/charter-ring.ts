import type { Offset, StationKit } from '../station-life.ts';

/**
 * The Charter Ring as a port (M8-WORLD-RED; docs/design/campaign-ch7-8-2026-12.md §3.2 and §3.4): the Klykk Mutual's
 * hall ring on the Siege Line, where four fleets that agree on nothing agree on who counts the votes. Its geometry is
 * shared by its art generator (tools/art/charter-ring-port.ts), its berths in content
 * (tests/integration/charter-ring-port.test.ts holds them together) and its moving parts (`CHARTER_RING_KIT`).
 * Station-local world units at 1x, y down, north up; headings are the ships' (radians, 0 = north, clockwise).
 *
 * Klykk Mutual work, neutral ground: brass plate, hex panels, counting lamps in threes.
 * - **The vote hall** at the hub: a hexagonal hall roof round a round counting table, its rim set with tally lamps in
 *   the four sides' colours (Union ochre, Helix teal, Red Wake red, charter white).
 * - **The hall ring**, brass, CHARTER on its north face, on six spokes.
 * - **Four pledge masts** on the ring's north arc, one per side, each with its colour at the top.
 * - **The Hall Pier** west: four open berths for small and medium ships, two a side (1 and 2 north, 3 and 4 south),
 *   each nosed in to the pier and held by two brass clamps from the cross beams.
 * - **The Muster Bay** on the ring's east-north-east face for a heavy, nose in toward the hub.
 * - **The Long Slip** south: Ivo Serrat's capital slip, two long rails from the ring; a capital lies between them, nose
 *   to the ring, clamped from both rails. A Forge Ark is usually on it, half built, welders working.
 */

/** A pier berth: its number, its side of the pier (north -1, south 1) and the ship's centre x. */
export interface PierGeom {
  readonly n: number;
  readonly side: 1 | -1;
  readonly x: number;
}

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

export const CHARTER_RING = Object.freeze({
  sprite: 'station.red-meridian.charter-ring',
  /** The vote hall (a hexagon, vertex radius) and its counting table (a disc) at the hub. */
  hall: { r: 66, table: 26 },
  /** The hall ring (the main collision circle is its outer edge). */
  ring: { inner: 112, outer: 136 },
  /** The six spokes (screen bearings). */
  spokes: [30, 90, 150, 210, 270, 330] as readonly number[],
  /** The four pledge masts on the ring's north arc (screen bearings, out to `at`), left to right: Union, Helix, Red Wake, charter. */
  masts: [
    { bearing: 236, side: 'union' },
    { bearing: 256, side: 'helix' },
    { bearing: 284, side: 'red-wake' },
    { bearing: 304, side: 'charter' },
  ] as readonly { readonly bearing: number; readonly side: 'union' | 'helix' | 'red-wake' | 'charter' }[],
  mast: { at: 158 },
  /** The Hall Pier west: its half width and its length, from the ring out. */
  pier: { half: 8, x0: -132, x1: -326 },
  /** Four berths, two a side; a ship's centre sits `berth` off the pier, its mouth `mouth` off. */
  berths: [
    { n: 1, side: -1, x: -192 },
    { n: 2, side: -1, x: -278 },
    { n: 3, side: 1, x: -192 },
    { n: 4, side: 1, x: -278 },
  ] as readonly PierGeom[],
  berth: { off: 56, mouth: 136 },
  /** The cross beams between and beyond the berths (x), out to `y` either side of the pier. */
  beams: { xs: [-235, -321] as readonly number[], y: 36 },
  /** The Muster Bay: a heavy nose in toward the hub on the ring's north-east (screen bearing), its berth and mouth radii. */
  bay: { berth: 'berth.charter-ring.muster-bay', name: 'Muster Bay', bearing: 340, r: 216, mouth: 360 },
  /** The Long Slip south: two rails (centre x, half width), from the ring to `y1`; the capital's centre and mouth. */
  slip: { berth: 'berth.charter-ring.long-slip', name: 'The Long Slip', x: 112, half: 6, y0: 70, y1: 456, shipY: 296, mouthY: 520, cross: 140, clamps: [200, 296, 392] as readonly number[] },
});

const CR = CHARTER_RING;

/** A pier berth in content: beside the pier, nose in toward it; its mouth straight out (south is 3.1415: content's headings stay within ±π). */
export function pierBerth(p: PierGeom): { id: string; name: string; x: number; y: number; heading: number; mouthX: number; mouthY: number } {
  return { id: `berth.charter-ring.berth-${p.n}`, name: `Berth ${p.n}`, x: p.x, y: p.side * CR.berth.off, heading: p.side < 0 ? 3.1415 : 0, mouthX: p.x, mouthY: p.side * CR.berth.mouth };
}

const r4 = (v: number): number => Math.round(v * 10000) / 10000;

/** The Muster Bay's berth: a heavy nosed in toward the hub along its bearing. */
export function bayBerth(): { id: string; name: string; x: number; y: number; heading: number; mouthX: number; mouthY: number } {
  const b = CR.bay;
  const [x, y] = polar(b.r, b.bearing);
  const [mx, my] = polar(b.mouth, b.bearing);
  const toward = (b.bearing + 180) * DEG;
  return { id: b.berth, name: b.name, x, y, heading: r4(Math.atan2(Math.cos(toward), -Math.sin(toward))), mouthX: mx, mouthY: my };
}

/** The Long Slip's berth: a capital between the rails, nose north to the ring, in from the south. */
export function slipBerth(): { id: string; name: string; x: number; y: number; heading: number; mouthX: number; mouthY: number } {
  const s = CR.slip;
  return { id: s.berth, name: s.name, x: 0, y: s.shipY, heading: 0, mouthX: 0, mouthY: s.mouthY };
}

/**
 * The Charter Ring's hull past the ring (content's `hull`; the ring is the main circle): the pier every 24, the cross
 * beams' ends, and both slip rails every 40. Twenty-eight circles (content holds at most 32).
 */
export const CHARTER_RING_HULL: readonly HullCircle[] = (() => {
  const out: HullCircle[] = [];
  for (let x = -150; x >= CR.pier.x1 + 6; x -= 24) out.push({ x, y: 0, r: CR.pier.half });
  for (const x of CR.beams.xs) for (const side of [-1, 1]) out.push({ x, y: side * (CR.beams.y - 8), r: 6 });
  for (const side of [-1, 1]) for (let y = 164; y <= CR.slip.y1 - 12; y += 40) out.push({ x: side * CR.slip.x, y, r: 12 });
  return out;
})();

/** The ring's outer edge (the main collision circle) and the dock reach (past the slip's mouth). */
export const CHARTER_RING_DOCK = { collisionRadius: CR.ring.outer, dockRadius: 600 } as const;

/** Colours (art/style/palette.json): klykk-brass amber, the four sides, steel white for the welders. */
const AMBER = 0xe2ad58;
const RED = 0xef8269;
const SPARK = 0xffe1a0;
const WHITE = 0xdce5ea;
/** The four sides' tally colours: Union ochre, Helix teal, Red Wake red, charter white (palette tones). */
export const SIDE_COLOURS: Readonly<Record<'union' | 'helix' | 'red-wake' | 'charter', number>> = { union: 0xe2ad58, helix: 0x74c5b3, 'red-wake': 0xef8269, charter: 0xdce5ea };

const run = (x0: number, y0: number, x1: number, y1: number, n: number): Offset[] => Array.from({ length: n }, (_, i) => [Math.round(x0 + ((x1 - x0) * i) / (n - 1)), Math.round(y0 + ((y1 - y0) * i) / (n - 1))] as Offset);

/** The counting table's tally lamps: twelve round its rim, three per side in turn. */
export function tallyLamps(): { at: Offset; side: 'union' | 'helix' | 'red-wake' | 'charter' }[] {
  const sides = ['union', 'helix', 'red-wake', 'charter'] as const;
  return Array.from({ length: 12 }, (_, i) => ({ at: polar(CR.hall.table - 4, i * 30 + 15) as Offset, side: sides[Math.floor(i / 3)]! }));
}

/** The Charter Ring's moving parts (each with its job; the module note). */
export const CHARTER_RING_KIT: StationKit = (() => {
  const P = CR.sprite;
  const clamp = 'station.klykk.foundry-port.clamp';
  const bay = bayBerth();
  const slip = slipBerth();
  return {
    sprite: P,
    roof: null,
    doors: [],
    clamps: [
      // Each pier berth: a brass clamp from the beam (or the ring's root plate) either side of the ship reaches to its flanks.
      ...CR.berths.flatMap((p) => [-1, 1].map((k) => ({ berth: pierBerth(p).id, sprite: clamp, at: [p.x + k * 40, p.side * 30] as Offset, dir: k < 0 ? Math.PI / 2 : -Math.PI / 2, rest: 2, reach: 22, ram: 'brass' as const }))),
      // The Muster Bay: two clamps from the ring either side of the heavy's nose.
      ...[-1, 1].map((k) => {
        const [x, y] = polar(CR.ring.outer - 1, CR.bay.bearing + k * 24);
        const [tx, ty] = polar(CR.ring.outer + 40, CR.bay.bearing + k * 17);
        return { berth: bay.id, sprite: clamp, at: [x, y] as Offset, dir: r4(Math.atan2(tx - x, -(ty - y))), rest: 2, reach: 28, ram: 'brass' as const };
      }),
      // The Long Slip: three clamps off each rail's inner face reach in to the capital's flanks.
      ...[-1, 1].flatMap((side) => CR.slip.clamps.map((y) => ({ berth: slip.id, sprite: clamp, at: [side * (CR.slip.x - CR.slip.half), y] as Offset, dir: side < 0 ? Math.PI / 2 : -Math.PI / 2, rest: 2, reach: 14, ram: 'brass' as const }))),
    ],
    chases: [
      // Along the pier's face toward each berth, from the ring out; round the ring to the bay; down both slip rails.
      // (the inner berths' chase runs out from the ring, the outer berths' in from the pier's end: no lamp shared).
      ...CR.berths.map((p) => ({ berth: pierBerth(p).id, lamps: p.x > -230 ? run(-142, p.side * (CR.pier.half - 3), -174, p.side * (CR.pier.half - 3), 5) : run(CR.pier.x1 + 8, p.side * (CR.pier.half - 3), -294, p.side * (CR.pier.half - 3), 4) })),
      { berth: bay.id, lamps: [polar(CR.ring.outer - 5, 24), polar(CR.ring.outer - 5, 18), polar(CR.ring.outer - 5, 12)] as Offset[] },
      { berth: slip.id, lamps: run(-CR.slip.x, CR.slip.y1 - 6, -CR.slip.x, 160, 13) },
      { berth: slip.id, lamps: run(CR.slip.x - 1, CR.slip.y1 - 6, CR.slip.x - 1, 160, 13) },
    ],
    cranes: [],
    radars: [],
    lamps: [
      // The counting table: the tally lamps count in threes, each side's three in turn (the Mutual counts out loud).
      ...tallyLamps().map((t, i) => ({ at: t.at, seconds: 4, lit: 0.22, phase: Math.floor(i / 3) * 0.25 + (i % 3) * 0.06, colour: SIDE_COLOURS[t.side] })),
      // Each pledge mast's colour lamp at its top, slow.
      ...CR.masts.map((m, i) => ({ at: polar(CR.mast.at - 2, m.bearing) as Offset, seconds: 3.6, lit: 0.5, phase: i * 0.25, colour: SIDE_COLOURS[m.side] })),
      // A guide lamp on the pier face at each berth, lit only while it is offered or in use.
      ...CR.berths.map((p) => ({ at: [p.x, p.side * (CR.pier.half - 3)] as Offset, seconds: 1, lit: 1, phase: 0, colour: AMBER, berth: pierBerth(p).id, onlyInUse: true })),
      // Red beacons at the pier's end and both slip rails' ends.
      { at: [CR.pier.x1 + 4, 0], seconds: 2.2, lit: 0.3, phase: 0, colour: RED },
      { at: [-CR.slip.x, CR.slip.y1 - 2], seconds: 2.2, lit: 0.3, phase: 0.5, colour: RED },
      { at: [CR.slip.x - 1, CR.slip.y1 - 2], seconds: 2.2, lit: 0.3, phase: 0.5, colour: RED },
      // Welding arcs on the capital being built on the Long Slip; dark while you use the slip and under Reduce motion.
      { at: [-40, 214], seconds: 1.4, lit: 1, phase: 0, colour: SPARK, pattern: '1010010000110000', weld: slip.id },
      { at: [46, 290], seconds: 1.9, lit: 1, phase: 0.4, colour: WHITE, pattern: '0110000101000000', weld: slip.id },
      { at: [-30, 380], seconds: 2.3, lit: 1, phase: 0.7, colour: SPARK, pattern: '1001000000101100', weld: slip.id },
    ],
    // Ivo's yard work: a hauler carries plate from the ring down the east rail to the slip and back; a work drone
    // walks the ring's south-west arc between the pier and the slip; a Kestrel courier runs out along the pier's north side.
    work: [
      { sprite: 'drone.union.hauler', pts: [[150, 150], [150, 260], [150, 400], [150, 260]], seconds: 18, offset: 0.2 },
      { sprite: 'drone.union.miner', pts: [polar(124, 200), polar(124, 160), polar(124, 120), polar(124, 160)] as readonly Offset[], seconds: 24, offset: 0.55 },
      { sprite: 'hull.union.kestrel', pts: [[-460, -190], [-330, -190], [-200, -190]], seconds: 22, offset: 0.35 },
    ],
    // A Forge Ark lies half built on the Long Slip.
    moored: { berth: slip.id, sprite: 'hull.union.forge-ark' },
  };
})();
