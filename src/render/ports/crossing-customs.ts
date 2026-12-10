import type { Offset, StationKit } from '../station-life.ts';

/**
 * Crossing Customs as a port (M7-STATION-01, `station.helix.crossing-customs-port`; docs/design/stations/
 * station-looks-2026-12.md §4.5): Helix Security's checkpoint in Narrow Crossing, Inspector Varga's post, about 386 px
 * across at scale 1. The only station you fly through: a long east-west inspection lane between two gunmetal walls,
 * white scanner slits down both inner faces, red beacons at the four tips, the stepped customs block on the north wall
 * (Varga's window lit amber, a humstone bar in gunmetal clamps under it, sensor fins), a violet ward curtain across the
 * east end, two holding marks off the west mouth, and an inspection boom on a rail outside the south wall where a
 * capital is scanned, since nothing that big goes in.
 *
 * The geometry is shared by the art generator (tools/art/crossing-customs-port.ts) and the moving parts below. Offsets
 * are from the station's centre (the customs block), world units at 1x. Content (`content/sectors.json`) holds the
 * berths and hull circles that match it.
 */
export const CROSSING_CUSTOMS = Object.freeze({
  block: { x0: -78, x1: 78, y0: -18, y1: 33, top: { x0: -46, x1: 46, y0: -44 } },
  /** The window (Varga's office) and the humstone bar under it. */
  window: { x0: -24, x1: 23, y0: -38, y1: -27 },
  bar: { x0: -30, x1: 29, y0: -14, y1: -10 },
  walls: { x0: -176, x1: 176, north: [34, 57] as Offset, south: [183, 206] as Offset },
  /** The lane's centre line, the curtain's column, the inspection berth's x. */
  laneY: 120,
  curtainX: 171,
  berthX: -20,
  /** The holding marks (the queue) off the west mouth. */
  marks: [[-198, 84], [-198, 156]] as readonly Offset[],
  boom: { x0: -156, x1: 156, y0: 220, y1: 226, struts: [-120, 120], strutY0: 207, clamps: [-100, 0, 100] },
});

const C = CROSSING_CUSTOMS;
const P = 'station.helix.crossing-customs-port';
const LANE = 'berth.crossing-customs.lane';
const BOOM = 'berth.crossing-customs.boom';

const across = (y: number, x0: number, x1: number, step: number): Offset[] => {
  const out: Offset[] = [];
  for (let x = x0; step > 0 ? x <= x1 : x >= x1; x += step) out.push([x, y]);
  return out;
};

/** Crossing Customs' moving parts (each with its job: docs/design/stations/station-looks-2026-12.md §4.5). */
export const CROSSING_CUSTOMS_KIT: StationKit = {
  sprite: P,
  roof: null,
  doors: [],
  clamps: [
    // Hold for scan: a clamp from each wall closes on the hull at the inspection berth.
    ...[-12, 8].map((dx) => ({ berth: LANE, sprite: `${P}.clamp`, at: [C.berthX + dx, C.walls.north[1] + 1] as Offset, dir: Math.PI, rest: 3, reach: 52 })),
    ...[-12, 8].map((dx) => ({ berth: LANE, sprite: `${P}.clamp`, at: [C.berthX + dx, C.walls.south[0] - 1] as Offset, dir: 0, rest: 3, reach: 52 })),
    // The boom's clamps reach down to a capital's side.
    ...C.boom.clamps.map((x) => ({ berth: BOOM, sprite: `${P}.clamp`, at: [x, C.boom.y1 + 1] as Offset, dir: Math.PI, rest: 3, reach: 20 })),
  ],
  chases: [
    // Along both walls' tops from the west tips in, and along the boom's rail from both ends to the middle.
    { berth: LANE, lamps: across(C.walls.north[0] + 3, C.walls.x0 + 4, -60, 6) },
    { berth: LANE, lamps: across(C.walls.south[1] - 4, C.walls.x0 + 4, -60, 6) },
    { berth: BOOM, lamps: across(C.boom.y1 - 2, C.boom.x0 + 2, -8, 6) },
    { berth: BOOM, lamps: across(C.boom.y1 - 2, C.boom.x1 - 2, 8, -6) },
  ],
  cranes: [],
  radars: [],
  lamps: [
    // Red beacons at the four tips; amber on the holding marks; the coffee machine's red fault lamp in Varga's window
    // ("I have a stamp and a coffee machine, and only one of them works").
    { at: [C.walls.x0 + 3, C.walls.north[0] + 3], seconds: 1.8, lit: 0.3, phase: 0, colour: 0xef8269 },
    { at: [C.walls.x1 - 3, C.walls.north[0] + 3], seconds: 1.8, lit: 0.3, phase: 0.5, colour: 0xef8269 },
    { at: [C.walls.x0 + 3, C.walls.south[1] - 3], seconds: 1.8, lit: 0.3, phase: 0.25, colour: 0xef8269 },
    { at: [C.walls.x1 - 3, C.walls.south[1] - 3], seconds: 1.8, lit: 0.3, phase: 0.75, colour: 0xef8269 },
    { at: C.marks[0]!, seconds: 1.4, lit: 0.4, phase: 0, colour: 0xe2ad58 },
    { at: C.marks[1]!, seconds: 1.4, lit: 0.4, phase: 0.5, colour: 0xe2ad58 },
    { at: [C.window.x1 - 4, C.window.y0 + 3], seconds: 1.1, lit: 0.2, phase: 0, colour: 0xef8269, pattern: '1010000000' },
  ],
  slits: [
    { berth: LANE, along: 'x', lamps: across(C.walls.north[1], C.walls.x0 + 12, C.walls.x1 - 12, 8) },
    { berth: LANE, along: 'x', lamps: across(C.walls.south[0], C.walls.x0 + 12, C.walls.x1 - 12, 8) },
  ],
  scans: [{ berth: LANE, half: 60 }],
  curtains: [{ berth: LANE, from: [C.curtainX, C.walls.north[1] + 1] as Offset, to: [C.curtainX, C.walls.south[0] - 1] as Offset }],
  booms: [{ berth: BOOM, sprite: `${P}.carriage`, from: [C.boom.x0 + 12, (C.boom.y0 + C.boom.y1) / 2] as Offset, to: [C.boom.x1 - 12, (C.boom.y0 + C.boom.y1) / 2] as Offset, seconds: 10 }],
  // Two corvettes hold off the lane's ends, reading transponders; nothing is moored (one ship at a time in the lane).
  work: [
    { sprite: 'hull.helix.wasp', pts: [[-300, 20], [-300, -40]], seconds: 24, offset: 0.1 },
    { sprite: 'hull.helix.wasp', pts: [[300, 230], [300, 290]], seconds: 28, offset: 0.6 },
  ],
  moored: null,
};
