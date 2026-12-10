import type { Offset, StationKit } from '../station-life.ts';

/**
 * Crown Watch as a port (M7-STATION-01, `station.union.crown-watch-port`; docs/design/stations/station-looks-2026-12.md
 * §4.7): the Union claims office in Ore Crown, Oriel Banda's post, about 420 px across at scale 1. Not a wheel: a
 * blockhouse claims office bolted to a stake rock of Crown nickel, the filing beacon K-114 on a lattice mast taller than
 * the office, a cage outrigger of shelves to the east with a cradle for heavies at its end, a fuel tank farm to the
 * west under the far clamp's gantry for capitals, and a short two-bay hangar to the south.
 *
 * The geometry is shared by the art generator (tools/art/crown-watch-port.ts) and the moving parts below, so the doors,
 * clamps, hoses, hoist and lamps sit where the art leaves room for them. Offsets are from the station's centre (the
 * office), world units at 1x. Content (`content/sectors.json`) holds the berths and hull circles that match it.
 */
export const CROWN_WATCH = Object.freeze({
  office: { x0: -70, x1: 70, y0: -62, y1: 43 },
  /** Banda's window on the claims room roof (lit live while you dock). */
  window: { x: -24, y: -30, w: 48, h: 6 },
  block: { x0: -94, x1: 94, y0: 44, y1: 160 },
  bays: [
    { berth: 'berth.crown-watch.bay-one', x0: -90, x1: -4 },
    { berth: 'berth.crown-watch.bay-two', x0: 4, x1: 90 },
  ],
  /** The roller doors' rows (Dock Nine's door fits: 86 wide, 7 tall); the lip below them is floor. */
  doorY0: 148,
  doorY1: 154,
  lipY1: 160,
  booms: { y0: 161, y1: 180, xs: [-91, 0, 91] },
  /** The lattice mast up the office's north-east corner, and the filing beacon on top. */
  mast: { x: 40, y0: -202, y1: -62 },
  beacon: [40, -207] as Offset,
  /** The cage outrigger (the shelves): four bays of two cages. */
  shelves: { x0: 70, x1: 198, y0: -32, y1: 28, cols: [75, 106, 137, 168], colW: 28, rows: [-28, 1], rowH: 24 },
  cradle: { x0: 198, x1: 210, y0: -66, y1: 62, clamps: [-44, -2, 40] },
  tanks: { x0: -178, x1: -72, y0: -82, y1: -14, xs: [-152, -120, -88], y: -48, r: 14 },
  gantry: { x0: -208, x1: -72, y0: -94, y1: -86, clamps: [-196, -140, -84] },
  rock: { x: -150, y: 72, r: 54 },
});

const C = CROWN_WATCH;
const P = 'station.union.crown-watch-port';
const BAY_ONE = 'berth.crown-watch.bay-one';
const BAY_TWO = 'berth.crown-watch.bay-two';
const SHELF = 'berth.crown-watch.shelf-berth';
const FAR = 'berth.crown-watch.far-clamp';
/** The deed is won (4.1) and the shelves are stocked (4.2): the marks the station answers to. */
export const CROWN_MARKS = Object.freeze({ settled: 'mission.ch4.ore-crown-dispute', supplied: 'mission.ch4.supply-line' });

const down = (x: number, y0: number, y1: number, step: number): Offset[] => {
  const out: Offset[] = [];
  for (let y = y0; step > 0 ? y <= y1 : y >= y1; y += step) out.push([x, y]);
  return out;
};
const across = (y: number, x0: number, x1: number, step: number): Offset[] => {
  const out: Offset[] = [];
  for (let x = x0; step > 0 ? x <= x1 : x >= x1; x += step) out.push([x, y]);
  return out;
};

/** Crown Watch's moving parts (each with its job: docs/design/stations/station-looks-2026-12.md §4.7). */
export const CROWN_WATCH_KIT: StationKit = {
  sprite: P,
  roof: { sprite: `${P}.roof`, at: [C.block.x0, C.block.y0] as Offset },
  // Standard Union hardware: Dock Nine's roller door and clamp head fit as drawn.
  doors: C.bays.map((b) => ({ berth: b.berth, sprite: 'station.union.dock-nine-port.door', at: [b.x0, C.doorY0] as Offset, travel: C.doorY1 - C.doorY0 + 2, size: [b.x1 - b.x0, C.doorY1 - C.doorY0 + 1] as Offset })),
  clamps: [
    ...C.cradle.clamps.map((y) => ({ berth: SHELF, sprite: 'station.union.dock-nine-port.clamp', at: [C.cradle.x1 + 1, y] as Offset, dir: Math.PI / 2, rest: 3, reach: 30 })),
    ...C.gantry.clamps.map((x) => ({ berth: FAR, sprite: 'station.union.dock-nine-port.clamp', at: [x, C.gantry.y0 - 1] as Offset, dir: 0, rest: 3, reach: 24 })),
  ],
  chases: [
    // Down the booms either side of each bay, tips to lip (the middle boom carries both bays' lamps, side by side).
    { berth: BAY_ONE, lamps: down(-92, 178, 162, -4) },
    { berth: BAY_ONE, lamps: down(-2, 178, 162, -4) },
    { berth: BAY_TWO, lamps: down(0, 178, 162, -4) },
    { berth: BAY_TWO, lamps: down(90, 178, 162, -4) },
    // Up the cradle's face toward the shelf berth, and along the gantry from both ends to the far clamp's middle.
    { berth: SHELF, lamps: down(C.cradle.x1 - 3, C.cradle.y1 - 2, -20, -6) },
    { berth: FAR, lamps: across(C.gantry.y0 - 2, C.gantry.x0 + 2, -150, 6) },
    { berth: FAR, lamps: across(C.gantry.y0 - 2, C.gantry.x1 - 2, -132, -6) },
  ],
  // The shelf hoist lifts crates off a hauler at the cradle and stacks them in the cages: only once there is a supply line.
  cranes: [{ when: CROWN_MARKS.supplied, bridge: `${P}.hoist`, trolley: 'station.union.dock-nine-port.trolley', box: 'station.union.dock-nine-port.box', fromX: C.shelves.x1 - 6, toX: C.shelves.cols[0]! + 14, y: C.shelves.y0 - 6, topY: C.shelves.y0 + 2, bottomY: C.shelves.y1 - 8, seconds: 26 }],
  radars: [],
  lamps: [
    // The filing beacon: a fixed filing rhythm while the claim is disputed (dark a full day and Helix files a lapse),
    // then a plain slow blink: "my beacon is just a beacon again".
    { at: C.beacon, seconds: 3.2, lit: 0.25, phase: 0, colour: 0xef8269, pattern: '1101101110000000', unless: CROWN_MARKS.settled },
    { at: C.beacon, seconds: 2.4, lit: 0.3, phase: 0, colour: 0xef8269, when: CROWN_MARKS.settled },
    { at: [C.block.x0 + 2, C.lipY1 - 1], seconds: 1.2, lit: 0.5, phase: 0, colour: 0xe2ad58 },
    { at: [C.block.x1 - 3, C.lipY1 - 1], seconds: 1.2, lit: 0.5, phase: 0.5, colour: 0xe2ad58 },
    { at: [C.cradle.x1 - 3, C.cradle.y0 + 2], seconds: 2.2, lit: 0.3, phase: 0.3, colour: 0xef8269 },
    { at: [C.cradle.x1 - 3, C.cradle.y1 - 2], seconds: 2.2, lit: 0.3, phase: 0.8, colour: 0xef8269 },
    { at: [C.gantry.x0 + 2, C.gantry.y0 + 3], seconds: 2.6, lit: 0.3, phase: 0.1, colour: 0xef8269 },
  ],
  shows: [
    // The shelves fill once mission 4.2 has landed its hundred units.
    { sprite: `${P}.stock`, at: [C.shelves.x0, C.shelves.y0] as Offset, when: CROWN_MARKS.supplied },
    // Banda's window lights while you dock, and stays lit while you are here.
    { sprite: `${P}.window`, at: [C.window.x, C.window.y] as Offset, forPlayer: true },
  ],
  // Fuel hoses off the tank tops: they swing up over the gantry to a capital at the far clamp (Crown Watch sells fuel).
  hoses: [
    { berth: FAR, at: [C.tanks.xs[1]!, C.tanks.y - C.tanks.r] as Offset, rest: -Math.PI / 2, stowed: 8, reach: 56 },
    { berth: FAR, at: [C.tanks.xs[2]!, C.tanks.y - C.tanks.r] as Offset, rest: -Math.PI / 2, stowed: 8, reach: 56 },
  ],
  work: [
    // A hauler drone takes fuel cells from the tank farm over the office to the shelves; a survey drone carries nickel
    // cores from the stake rock to the assay bench on the office roof; a tug waits off the shelf berth for heavies.
    { sprite: 'drone.union.hauler', pts: [[-120, -70], [-40, -76], [60, -50], [130, -44]], seconds: 16, offset: 0.2 },
    { sprite: 'drone.union.miner', pts: [[-176, 96], [-110, 30], [-40, -20]], seconds: 13, offset: 0.6 },
    { sprite: 'hull.union.burro', pts: [[300, 176], [250, 236], [150, 250]], seconds: 30, offset: 0.4 },
  ],
  moored: { berth: SHELF, sprite: 'hull.union.dredger' },
};
