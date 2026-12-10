import type { Offset, StationKit } from '../station-life.ts';

/**
 * The Freeport as a port (M7-STATION-03; docs/design/stations/station-looks-2026-12.md §4.3): the Freeport Compact's
 * harbour in the Drift, the one station allowed to borrow other peoples' building languages, because it is made of
 * their hulls. Its geometry is shared by its art generator (tools/art/freeport-port.ts), its berths in content
 * (tests/integration/freeport-port.test.ts holds them together) and its moving parts (`FREEPORT_KIT`). Station-local
 * world units at 1x, y down, north up; bearings are screen angles in degrees (0 = east, clockwise); headings are the
 * ships' (radians, 0 = north, clockwise).
 *
 * - **The old ore carrier** runs north to south through everything, 536 long in the body; its towing yoke at the bow and
 *   the stern bollards are their own layers past it, so the whole station is 640 from yoke to bollards (the body stays
 *   inside the 544 recipe limit; the atlas has no room for a 640 sprite). Its open ore hold is the market.
 * - **The ring** round it is welded from other people's hull sections, each in its maker's look, uneven in radius; one
 *   stretch is still scaffolding, and the salvage crane beside it is fitting the next section.
 * - **Spars** stick out of the ring at uneven angles and lengths: thirteen numbered places, twelve spars and Spar 4, an
 *   empty bracket with a painted 4 (Sorrel: "there is no rule four, but people feel better with four"). Small and
 *   medium ships tie up off a spar's tip on a line, nose to the spar: first come, first served.
 * - **Heavies** lie nose-on to the carrier's hold doors where it runs out past the ring (Port Hold north-west,
 *   Starboard Hold south-east), clamped at the door.
 * - **Capitals** lie nose-on to the bow's towing yoke (The Yoke, north) or to the stern bollards (south).
 */

/** A spar: its number, screen bearing (degrees), tip radius and the maker whose section it hangs from. */
export interface SparGeom {
  readonly n: number;
  readonly bearing: number;
  readonly tip: number;
  /** The section's ramp (its stencil is painted in that maker's colours). */
  readonly ramp: string;
}

/** How far off a spar's tip a ship's centre lies (its nose toward the spar, on a line), and its mouth beyond that. */
export const SPAR_BERTH = 46;
export const SPAR_MOUTH = 116;

const SPARS: readonly SparGeom[] = [
  { n: 1, bearing: 296, tip: 238, ramp: 'helix-gunmetal' },
  { n: 2, bearing: 308, tip: 262, ramp: 'vela-alloy' },
  { n: 3, bearing: 320, tip: 226, ramp: 'industrial-ochre' },
  { n: 5, bearing: 344, tip: 258, ramp: 'ragline-rust' },
  { n: 6, bearing: 356, tip: 230, ramp: 'steel' },
  { n: 7, bearing: 8, tip: 262, ramp: 'pelagi-coral' },
  { n: 8, bearing: 20, tip: 236, ramp: 'klykk-brass' },
  { n: 9, bearing: 156, tip: 240, ramp: 'industrial-ochre' },
  { n: 10, bearing: 168, tip: 262, ramp: 'vela-alloy' },
  { n: 11, bearing: 180, tip: 228, ramp: 'ragline-rust' },
  { n: 12, bearing: 192, tip: 260, ramp: 'helix-gunmetal' },
  { n: 13, bearing: 204, tip: 236, ramp: 'steel' },
];

/** A ring section: from bearing (degrees, 30 wide), the maker's ramp and how far its radius is off the ring's. */
export interface SectionGeom {
  readonly from: number;
  readonly ramp: string;
  readonly wobble: number;
}

const DEG = Math.PI / 180;
const r1 = (v: number): number => Math.round(v * 10000) / 10000;

/** A point `r` out on screen bearing `deg` (whole units). */
export function polar(r: number, deg: number): [number, number] {
  return [Math.round(Math.cos(deg * DEG) * r) + 0, Math.round(Math.sin(deg * DEG) * r) + 0];
}

/** The heading (radians, 0 = north, clockwise) of a ship whose nose points along screen bearing `deg`. */
export function headingAlong(deg: number): number {
  return r1(Math.atan2(Math.cos(deg * DEG), -Math.sin(deg * DEG)));
}

export const FREEPORT = Object.freeze({
  sprite: 'station.compact.freeport-port',
  carrier: { half: 30, y0: -268, y1: 268 },
  /** The open ore hold (the market), its lamp strings drawn in it. */
  hold: { half: 22, y0: -92, y1: 92 },
  ring: { inner: 146, outer: 170 },
  sections: [
    { from: 0, ramp: 'klykk-brass', wobble: 2 },
    { from: 30, ramp: 'vela-alloy', wobble: -3 },
    { from: 60, ramp: 'industrial-ochre', wobble: 1 },
    { from: 90, ramp: 'steel', wobble: 0 },
    { from: 120, ramp: 'scaffold', wobble: -2 },
    { from: 150, ramp: 'ragline-rust', wobble: 3 },
    { from: 180, ramp: 'helix-gunmetal', wobble: -1 },
    { from: 210, ramp: 'pelagi-coral', wobble: 2 },
    { from: 240, ramp: 'industrial-ochre', wobble: -2 },
    { from: 270, ramp: 'steel', wobble: 0 },
    { from: 300, ramp: 'vela-alloy', wobble: 3 },
    { from: 330, ramp: 'ragline-rust', wobble: -1 },
  ] as readonly SectionGeom[],
  /** The scaffold stretch (degrees), still being built. */
  scaffold: { from: 108, to: 132 },
  spars: SPARS,
  /** Spar 4: an empty bracket on the ring with a painted 4. */
  bracket: { n: 4, bearing: 332 },
  /** The hold doors on the carrier's flanks where it runs out past the ring, and their heavies' berths. */
  portHold: { berth: 'berth.freeport.port-hold', door: { x: -30, y: -232 }, x: -108, y: -232 },
  starboardHold: { berth: 'berth.freeport.starboard-hold', door: { x: 30, y: 232 }, x: 108, y: 232 },
  /** The bow's towing yoke and the stern bollards (their own layers past the body), and the capitals' berths. */
  yoke: { berth: 'berth.freeport.yoke', y0: -268, y1: -312, half: 26, x: 0, y: -462 },
  bollards: { berth: 'berth.freeport.stern-bollards', y0: 268, y1: 300, half: 26, x: 0, y: 462 },
  /** Bolted on: a Glubbi tank (the broker lives in it) and a Klykk pod. */
  tank: { x: -32, y: 184, r: 15 },
  pod: { x: -104, y: -154, r: 14 },
  /** The mast on the carrier's bow with its dish, and the three humstone cells on the spine. */
  mast: { x: 18, y: -246 },
  cells: [104, 118, 132] as readonly number[],
  /** The salvage crane by the scaffold: its foot on the ring, its jib, the stack it takes sections from. */
  crane: { base: [-132, 111] as Offset, length: 59, from: 80, to: 26 },
});

/** A spar's berth in content: off its tip, nose in along the spar; its mouth further out. */
export function sparBerth(s: SparGeom): { id: string; name: string; x: number; y: number; heading: number; mouthX: number; mouthY: number } {
  const [x, y] = polar(s.tip + SPAR_BERTH, s.bearing);
  const [mx, my] = polar(s.tip + SPAR_MOUTH, s.bearing);
  return { id: `berth.freeport.spar-${s.n}`, name: `Spar ${s.n}`, x, y, heading: headingAlong(s.bearing + 180), mouthX: mx, mouthY: my };
}

const AMBER = 0xe2ad58;
const RED = 0xef8269;
const TEAL = 0x74c5b3;

/** Lamps from radius a to b along a bearing, `n` of them (the last nearest b). */
const alongSpar = (deg: number, a: number, b: number, n: number): Offset[] => Array.from({ length: n }, (_, i) => polar(a + ((b - a) * i) / (n - 1), deg) as Offset);
const run = (x0: number, y0: number, x1: number, y1: number, n: number): Offset[] => Array.from({ length: n }, (_, i) => [Math.round(x0 + ((x1 - x0) * i) / (n - 1)), Math.round(y0 + ((y1 - y0) * i) / (n - 1))] as Offset);

/** The Freeport's moving parts (each with its job: docs/design/stations/station-looks-2026-12.md §4.3). */
export const FREEPORT_KIT: StationKit = (() => {
  const F = FREEPORT;
  const P = F.sprite;
  const clamp = 'station.union.dock-nine-port.clamp';
  const ph = F.portHold;
  const sh = F.starboardHold;
  return {
    sprite: P,
    roof: null,
    doors: [],
    clamps: [
      // The hold doors' clamps take a heavy by the nose; the yoke's and the bollards' take a capital.
      ...[-20, 0, 20].map((d) => ({ berth: ph.berth, sprite: clamp, at: [ph.door.x - 1, ph.door.y + d] as Offset, dir: -Math.PI / 2, rest: 2, reach: 14 })),
      ...[-20, 0, 20].map((d) => ({ berth: sh.berth, sprite: clamp, at: [sh.door.x + 1, sh.door.y + d] as Offset, dir: Math.PI / 2, rest: 2, reach: 14 })),
      ...[-F.yoke.half + 2, F.yoke.half - 2].map((x) => ({ berth: F.yoke.berth, sprite: clamp, at: [x, F.yoke.y1 - 1] as Offset, dir: 0, rest: 2, reach: 14 })),
      ...[-F.bollards.half + 2, F.bollards.half - 2].map((x) => ({ berth: F.bollards.berth, sprite: clamp, at: [x, F.bollards.y1 + 1] as Offset, dir: Math.PI, rest: 2, reach: 14 })),
    ],
    chases: [
      // Out along each spar from its root to its tip; along the carrier's flank to each hold door; up the yoke's arms
      // and down the bollards' to the capital.
      ...F.spars.map((s) => ({ berth: sparBerth(s).id, lamps: alongSpar(s.bearing, F.ring.outer + 10, s.tip - 6, 4) })),
      { berth: ph.berth, lamps: run(-27, -190, -27, ph.door.y + 24, 4) },
      { berth: sh.berth, lamps: run(27, 190, 27, sh.door.y - 24, 4) },
      { berth: F.yoke.berth, lamps: run(-F.yoke.half + 4, F.yoke.y0 - 4, -F.yoke.half + 4, F.yoke.y1 + 4, 5) },
      { berth: F.yoke.berth, lamps: run(F.yoke.half - 4, F.yoke.y0 - 4, F.yoke.half - 4, F.yoke.y1 + 4, 5) },
      { berth: F.bollards.berth, lamps: run(-F.bollards.half + 4, F.bollards.y0 + 4, -F.bollards.half + 4, F.bollards.y1 - 4, 4) },
      { berth: F.bollards.berth, lamps: run(F.bollards.half - 4, F.bollards.y0 + 4, F.bollards.half - 4, F.bollards.y1 - 4, 4) },
    ],
    cranes: [],
    radars: [],
    lamps: [
      // Each spar's tip lamp: dark until it is the free spar the harbour offers you, then lit, no blink.
      ...F.spars.map((s) => ({ at: polar(s.tip + 1, s.bearing) as Offset, seconds: 1, lit: 1, phase: 0, colour: AMBER, berth: sparBerth(s).id, onlyInUse: true })),
      // Market lamps in the open hold: strings that never go out, a few of them flickering.
      ...[[-14, -78, '1111111011111101'], [10, -54, '1111101111111111'], [-6, -18, '1110111111011111'], [14, 6, '1111111111101101'], [-12, 42, '1101111111111011'], [8, 70, '1111110111111111']].map(([x, y, pattern], i) => ({ at: [x, y] as Offset, seconds: 1.7 + i * 0.13, lit: 1, phase: (i * 0.29) % 1, colour: 0xffe1a0, pattern: pattern as string })),
      // The mast's red lamp, the Klykk pod's eye in threes, the yoke's and the bollards' ends.
      { at: [F.mast.x, F.mast.y - 12] as Offset, seconds: 2, lit: 0.3, phase: 0, colour: RED },
      { at: [F.pod.x - 3, F.pod.y - 2] as Offset, seconds: 3, lit: 0.45, phase: 0.2, colour: AMBER, count: 3 },
      { at: [-F.yoke.half, F.yoke.y1] as Offset, seconds: 2.4, lit: 0.3, phase: 0.1, colour: RED, berth: F.yoke.berth },
      { at: [F.yoke.half - 1, F.yoke.y1] as Offset, seconds: 2.4, lit: 0.3, phase: 0.6, colour: RED, berth: F.yoke.berth },
      { at: [-F.bollards.half, F.bollards.y1] as Offset, seconds: 2.4, lit: 0.3, phase: 0.3, colour: RED, berth: F.bollards.berth },
      { at: [F.bollards.half - 1, F.bollards.y1] as Offset, seconds: 2.4, lit: 0.3, phase: 0.8, colour: RED, berth: F.bollards.berth },
      // The Glubbi tank's teal service light.
      { at: [F.tank.x + 9, F.tank.y - 11] as Offset, seconds: 3.1, lit: 0.5, phase: 0.4, colour: TEAL },
    ],
    shows: [
      // The yoke and the bollards: the carrier's ends past the body (always shown).
      { sprite: `${P}.yoke`, at: [0, F.yoke.y0] as Offset },
      { sprite: `${P}.bollards`, at: [0, F.bollards.y0] as Offset },
    ],
    // Lines from each spar's tip to the nose of the ship tied up there.
    lines: F.spars.map((s) => ({ berth: sparBerth(s).id, at: polar(s.tip + 2, s.bearing) as Offset })),
    // The salvage crane fits the next section into the scaffold: carry, hold, weld, check the fit.
    jibs: [{ base: F.crane.base, length: F.crane.length, from: F.crane.from * DEG, to: F.crane.to * DEG, seconds: 18, load: `${P}.section`, seam: run(-92, 126, -66, 146, 6) }],
    // The mast dish listens down each gate's lane in turn (the mast that caught the Meridian handshake).
    dishes: [{ sprite: `${P}.dish`, at: [F.mast.x, F.mast.y - 6] as Offset, seconds: 9 }],
    bubbles: [{ x0: F.tank.x - 6, y0: F.tank.y - 9, x1: F.tank.x + 5, y1: F.tank.y + 8, seconds: 3.2 }],
    // A hauler drone carries crates across the market from hold to hold; another ferries scrap to the crane's stack; a
    // tug runs round the harbour from the stern to the bow, outside the spars.
    work: [
      { sprite: 'drone.union.hauler', pts: [[-36, -196], [-12, -110], [12, -20], [-10, 70], [36, 196]], seconds: 20, offset: 0.15 },
      { sprite: 'drone.union.miner', pts: [[-150, 176], [-124, 164], [-96, 150]], seconds: 9, offset: 0.5 },
      { sprite: 'hull.union.burro', pts: [[90, 330], [300, 200], [330, -60], [250, -330], [90, -360]], seconds: 48, offset: 0.35 },
    ],
    moored: { berth: ph.berth, sprite: 'hull.glubbi.hearth' },
  };
})();
