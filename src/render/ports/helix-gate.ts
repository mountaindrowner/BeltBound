import type { Offset, StationKit } from '../station-life.ts';

/**
 * Helix Gate as a port (M7-STATION-04; docs/design/stations/station-looks-2026-12.md §4.6): the Helix Consortium's hub
 * in Kepler and the campaign's capital yard, about 600 px each way at scale 1. Its geometry is shared by its art
 * generator (tools/art/helix-gate-port.ts), its berths in content (tests/integration/helix-gate-port.test.ts holds them
 * together) and its moving parts (`HELIX_GATE_KIT`). Station-local world units, y down, north up; headings are the
 * ships' (radians, 0 = north, clockwise).
 *
 * Helix Forge, the same company as Crossing Customs (src/render/ports/crossing-customs.ts) and grander: gunmetal,
 * chamfered plates, thin brass status strips, white light slits, no curves, no repairs, and exactly symmetric east to
 * west (the generator draws the east half and mirrors it; pixel x mirrors to -x - 1, a point x to -x):
 * - **the core:** a stepped pyramid seen from above, four chamfered octagonal tiers getting lighter toward the top, an
 *   octagonal humstone seam ring round the summit with its gauge, turret hardpoints on the four diagonal faces;
 * - **the spine:** armoured, north to south over the core, a violet light slit down its middle, ending in two piers lit
 *   white at their tips; HELIX GATE across the south pier's root;
 * - **south pier:** six identical slots for small and medium ships, three a side (S1, S3, S5 east; S2, S4, S6 west, from
 *   the core out), each a sliding door in the pier face between two short fingers: an airport gate. A ship noses up to
 *   the door and a boarding collar reaches out to it;
 * - **north pier:** four heavy bays, two a side (N1, N3 east; N2, N4 west), a heavy nosed up to the pier and clamped;
 * - **the slip yard:** a T-head at the north pier's tip carries two clamp gantries reaching out east and west. A capital
 *   lies along each gantry, nose out (Slip A west, Slip B east); one usually has a Leviathan on it, for sale;
 * - **mirror arrays:** trusses east and west carry two big faceted mirror panels. The black cross with two white panels.
 */

/** A pixel column mirrored across the axis (the generator draws the east half). */
export const mirrorX = (x: number): number => -x - 1;

export interface GateBerth {
  readonly berth: string;
  readonly name: string;
  /** The code painted beside it. */
  readonly code: string;
  /** East (1) or west (-1) of the spine. */
  readonly side: 1 | -1;
  /** The berth's centre line across the pier. */
  readonly y: number;
}

const slot = (n: number, side: 1 | -1, y: number): GateBerth => ({ berth: `berth.helix-gate.slot-s${n}`, name: `Slot S${n}`, code: `S${n}`, side, y });
const bay = (n: number, side: 1 | -1, y: number): GateBerth => ({ berth: `berth.helix-gate.bay-n${n}`, name: `Bay N${n}`, code: `N${n}`, side, y });

/** Slip A, where the Leviathan for sale lies and the welders work. */
const SLIP_A = 'berth.helix-gate.slip-a';

export const HELIX_GATE = Object.freeze({
  sprite: 'station.helix.gate-port',
  /** The core's outer tier (half width, half height, |x| + |y| at most `diag`); each tier steps in by `step`. */
  core: { hx: 132, hy: 92, diag: 176, step: 14, tiers: 4 },
  /** The seam ring: an octagon round the summit (half sizes and diagonal), two pixels wide. */
  seam: { hx: 62, hy: 30, diag: 80 },
  /** The gauge that reads the seam's draw (a dial plate on the summit's east shoulder; mirrored west as a blank). */
  gauge: [70, -6] as Offset,
  /** Piers: half their width, and their tips (the white light bars). */
  pier: { half: 26, north: -292, south: 280 },
  /** Small and medium slots: the ship's centre x, the mouth's x (east side; west is the mirror), the door's half height. */
  slots: [slot(1, 1, 134), slot(2, -1, 134), slot(3, 1, 190), slot(4, -1, 190), slot(5, 1, 246), slot(6, -1, 246)] as readonly GateBerth[],
  slot: { x: 70, mouthX: 128, door: 10, finger: 14, travel: 22 },
  /** Heavy bays: the ship's centre x and mouth x (a Titan's nose rests two pixels off the pier face). */
  bays: [bay(1, 1, -148), bay(2, -1, -148), bay(3, 1, -248), bay(4, -1, -248)] as readonly GateBerth[],
  bay: { x: 102, mouthX: 240 },
  /** The T-head at the north tip, and the gantry rail out to each side; clamps hang off its north face. */
  head: { half: 40, y0: -314, y1: -292 },
  gantry: { y0: -324, y1: -314, x0: 0, x1: 252, clamps: [56, 152, 236] },
  /** The capital slips: a capital's centre and its mouth (crabbed in from the north). Slip A is west, nose west. */
  slips: [
    { berth: SLIP_A, name: 'Slip A', code: 'SLIP A', side: -1 as const },
    { berth: 'berth.helix-gate.slip-b', name: 'Slip B', code: 'SLIP B', side: 1 as const },
  ],
  slip: { x: 156, y: -428, mouthY: -492 },
  /** Mirror arrays (east; west mirrored): the panel and its facets, and the truss from the core. */
  array: { x0: 212, x1: 299, y0: -62, y1: 61, facet: 11 },
  truss: { x0: 128, x1: 212, half: 5 },
  /** Turret hardpoints on the core's diagonal faces (east; mirrored west), each with its barrel's way out. */
  turrets: [[108, -58], [108, 58]] as readonly Offset[],
});

const G = HELIX_GATE;
const P = G.sprite;
const AMBER = 0xe2ad58;
const RED = 0xef8269;
const WHITE = 0xffffff;
const VIOLET = 0xc8ceff;
const SPARK = 0xffd27a;

/** A slot's or bay's ship centre, mouth and heading (nose to the pier), station-local. */
export function gatePose(b: GateBerth, kind: 'slot' | 'bay'): { x: number; y: number; mouthX: number; mouthY: number; heading: number } {
  const g = kind === 'slot' ? G.slot : G.bay;
  return { x: b.side * g.x, y: b.y, mouthX: b.side * g.mouthX, mouthY: b.y, heading: b.side > 0 ? -Math.PI / 2 : Math.PI / 2 };
}

/** A slip's capital centre and mouth, station-local; nose out (west for Slip A, east for Slip B). */
export function slipPose(side: 1 | -1): { x: number; y: number; mouthX: number; mouthY: number; heading: number } {
  return { x: side * G.slip.x, y: G.slip.y, mouthX: side * G.slip.x, mouthY: G.slip.mouthY, heading: side > 0 ? Math.PI / 2 : -Math.PI / 2 };
}

/** A guide-lamp column (2x2 lamps, left pixel given) on the east half, mirrored for the west. */
const col = (x: number, side: 1 | -1): number => (side > 0 ? x : mirrorX(x + 1));

/** Lamps every 6 from `from` toward `to` along a column (the last nearest the berth). */
function column(x: number, from: number, to: number): Offset[] {
  const out: Offset[] = [];
  const step = to > from ? 6 : -6;
  for (let y = from; step > 0 ? y <= to : y >= to; y += step) out.push([x, y]);
  return out;
}

/** Where each slot's or bay's status strip runs on the pier deck: three columns a side, one per berth, out from the core. */
const SLOT_COL = [4, 8, 12];
const BAY_COL = [6, 12];

/** Helix Gate's moving parts (src/render/station-life.ts; why each moves: the design paper §4.6). */
export const HELIX_GATE_KIT: StationKit = (() => {
  const doorSprite = `${P}.door`;
  const collar = `${P}.collar`;
  const clampHead = 'station.helix.crossing-customs-port.clamp';
  const slips = G.slips;
  return {
    sprite: P,
    roof: null,
    // Each slot's door slides north along the pier face into its pocket as a ship comes, and shuts behind it.
    doors: G.slots.map((b) => ({ berth: b.berth, sprite: doorSprite, at: [b.side > 0 ? G.pier.half - 3 : -G.pier.half, b.y - G.slot.door] as Offset, travel: G.slot.travel, size: [3, 2 * G.slot.door] as Offset })),
    clamps: [
      // A boarding collar reaches out of each slot's door to the ship's nose (a small ship rests short of the face).
      ...G.slots.map((b) => ({ berth: b.berth, sprite: collar, at: [b.side * G.pier.half, b.y] as Offset, dir: (b.side * Math.PI) / 2, rest: 2, reach: 30 })),
      // Two clamps out of the pier face take a heavy by the nose.
      ...G.bays.flatMap((b) => [-30, 30].map((dy) => ({ berth: b.berth, sprite: clampHead, at: [b.side * G.pier.half, b.y + dy] as Offset, dir: (b.side * Math.PI) / 2, rest: 3, reach: 44 }))),
      // Each gantry's clamps reach north off the rail to the capital's flank.
      ...slips.flatMap((s) => G.gantry.clamps.map((x) => ({ berth: s.berth, sprite: clampHead, at: [s.side > 0 ? x : -x, G.gantry.y0 - 1] as Offset, dir: 0, rest: 3, reach: 48 }))),
    ],
    chases: [
      // The status strips: amber lamps run along the pier deck from the core toward your slot or bay (your place in the
      // queue), one column per berth so no two share a lamp; along the gantry rail from the T-head out to your slip.
      ...G.slots.map((b, i) => ({ berth: b.berth, lamps: column(col(SLOT_COL[Math.floor(i / 2)]!, b.side), G.core.hy + 20, b.y - 2) })),
      ...G.bays.map((b, i) => ({ berth: b.berth, lamps: column(col(BAY_COL[Math.floor(i / 2)]!, b.side), -G.core.hy - 8, b.y + 2) })),
      ...slips.map((s) => ({ berth: s.berth, lamps: Array.from({ length: 21 }, (_, i) => [s.side > 0 ? G.head.half + 2 + i * 6 : mirrorX(G.head.half + 3 + i * 6), G.gantry.y0 + 4] as Offset) })),
    ],
    cranes: [],
    radars: [],
    lamps: [
      // The seam ring's steady measured pulse at its eight corners, and the gauge's needle lamp reading it in step.
      ...seamCorners().map((at) => ({ at, seconds: 2.4, lit: 0.5, phase: 0, colour: VIOLET })),
      { at: [G.gauge[0] + 4, G.gauge[1] + 3] as Offset, seconds: 2.4, lit: 0.5, phase: 0, colour: AMBER },
      // Each slot's finger-tip lamp: amber, a slow blink while the slot is free, steady while it is in use.
      ...G.slots.map((b, i) => ({ at: [b.side > 0 ? G.pier.half + G.slot.finger - 2 : mirrorX(G.pier.half + G.slot.finger - 2), b.y - 28] as Offset, seconds: 2.8, lit: 0.35, phase: (i * 0.13) % 1, colour: AMBER, berth: b.berth })),
      // Red beacons at the gantry ends and the pier tips.
      { at: [G.gantry.x1 - 3, G.gantry.y0 + 4], seconds: 2, lit: 0.3, phase: 0, colour: RED },
      { at: [mirrorX(G.gantry.x1 - 3), G.gantry.y0 + 4], seconds: 2, lit: 0.3, phase: 0, colour: RED },
      { at: [G.pier.half - 5, G.pier.south - 4], seconds: 2, lit: 0.3, phase: 0.5, colour: RED },
      { at: [mirrorX(G.pier.half - 5), G.pier.south - 4], seconds: 2, lit: 0.3, phase: 0.5, colour: RED },
      // The mirror arrays turn slowly to keep facing the ring giant's light: the glint runs across the facets, corner to
      // corner, once every 9 seconds (still: the panels catch it all at once).
      ...glints(1),
      ...glints(-1),
      // Welding arcs on the capital being built in Slip A, dark while you use the slip and under Reduce motion.
      { at: [-112, -406], seconds: 1.3, lit: 1, phase: 0, colour: SPARK, pattern: '1010010000110000', weld: SLIP_A },
      { at: [-200, -448], seconds: 1.7, lit: 1, phase: 0.4, colour: WHITE, pattern: '0110000101000000', weld: SLIP_A },
      { at: [-150, -380], seconds: 2.1, lit: 1, phase: 0.7, colour: SPARK, pattern: '1001000000101100', weld: SLIP_A },
    ],
    // The yard's work: a hauler runs welding stock from the east array's root up to the slip yard and back; a miner
    // drone walks the Leviathan's flank (the welder); a Wasp holds station south of the slots.
    work: [
      { sprite: 'drone.union.hauler', pts: [[236, -86], [236, -250], [212, -304]], seconds: 14, offset: 0.2 },
      { sprite: 'drone.union.miner', pts: [[-56, -340], [-150, -344], [-240, -340]], seconds: 18, offset: 0.6 },
      { sprite: 'hull.helix.wasp', pts: [[-190, 340], [190, 340]], seconds: 34, offset: 0.35 },
    ],
    moored: { berth: SLIP_A, sprite: 'hull.helix.leviathan' },
  };
})();

/** The seam ring's eight corners (lamp centres), station-local. */
function seamCorners(): Offset[] {
  const s = G.seam;
  const a = s.diag - s.hy;
  const b = s.diag - s.hx;
  return [[a, -s.hy], [s.hx, -b], [s.hx, b], [a, s.hy], [-a, s.hy], [-s.hx, b], [-s.hx, -b], [-a, -s.hy]].map(([x, y]) => [x! < 0 ? x! - 1 : x!, y!] as Offset);
}

/** A glint running across a mirror panel, upper left to lower right (east panel: side 1). */
function glints(side: 1 | -1): { at: Offset; seconds: number; lit: number; phase: number; colour: number }[] {
  const a = G.array;
  return Array.from({ length: 6 }, (_, i) => {
    const x = a.x0 + 8 + i * 14;
    const y = a.y0 + 10 + i * 20;
    return { at: [side > 0 ? x : mirrorX(x), y] as Offset, seconds: 9, lit: 0.08, phase: (1 - i * 0.03) % 1, colour: WHITE };
  });
}
