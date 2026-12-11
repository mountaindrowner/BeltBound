import type { SanctumGeom } from '../sanctum-fx.ts';
import type { Offset, StationKit } from '../station-life.ts';

/**
 * The Ninth as a port (M7-STATION-03; docs/design/stations/station-looks-2026-12.md §4.4): the first sigil sanctum,
 * grown to the paper's size, with a ward gate through the bottom of its bubble. Its geometry is shared by its art
 * generator (tools/art/ninth-port.ts), its berths in content (tests/integration/ninth-port.test.ts holds them together)
 * and its moving parts (`NINTH_KIT`). Station-local world units at 1x, y down, north up.
 *
 * - **The rock and tower** (`station.sanctum.ninth-body`) turn once a minute about the rock's centre, as built; the
 *   gimbal ring (320 across) and the bubble (352 across, the station's collision radius) are drawn by
 *   src/render/sanctum-fx.ts at this size (`NINTH_GEOM`).
 * - **The ward gate** is a steel hexagon through the bottom of the bubble (the ward shape, ADR 0003) with a violet ward
 *   across it. Small and medium ships come in through it to the **Inner Landing**, on the collar, which does not turn;
 *   the ward opens only as wide as the hull plus a margin, and the width is read out on the west beam.
 * - **The outer clamp face:** two steel beams out from the gate's foot, outside the bubble. A heavy lies under the west
 *   beam, a capital under the east, each nose to the beam, clamped. The fixture (`station.sanctum.ninth-port`) is the
 *   gate, its beams and the landing's rails; it does not turn.
 */
export const NINTH = Object.freeze({
  sprite: 'station.sanctum.ninth-port',
  body: 'station.sanctum.ninth-body',
  bubble: 176,
  ring: 160,
  /** The turning body reaches this far from the rock's centre (the tower's mast): the landing is clear of it. */
  sweep: 116,
  /** The ward gate: its centre, the frame's vertex radius and the ward's (the widest the hole opens). */
  gate: { x: 0, y: 212, frame: 54, ward: 46 },
  /** The outer clamp face: two beams from the gate's foot, their top and bottom rows. */
  beams: { y0: 236, y1: 244, west: { x0: -172, x1: -48 }, east: { x0: 48, x1: 244 } },
  landing: { berth: 'berth.ninth.inner-landing', x: 0, y: 162, mouthY: 330 },
  westFace: { berth: 'berth.ninth.outer-face-west', x: -110, y: 320, clamps: [-140, -110, -80] as readonly number[] },
  eastFace: { berth: 'berth.ninth.outer-face-east', x: 146, y: 390, clamps: [100, 146, 192] as readonly number[] },
  /** Where the aperture's width is read out (after the painted APERTURE, before the painted M). */
  readout: [-96, 238] as Offset,
});

/** How the Ninth's ring, bubble and orbiters are drawn at its port size (src/render/sanctum-fx.ts). */
export const NINTH_GEOM: SanctumGeom = { bubble: NINTH.bubble, ring: NINTH.ring, orbit: 2, collar: false };

/** Sanctums drawn as ports: the fixture sprite (content's) to its turning body and its drawn size. */
export const SANCTUM_PORTS: Readonly<Record<string, { readonly body: string; readonly geom: SanctumGeom; readonly fixtureAt: Offset }>> = Object.freeze({
  // The fixture's pivot is the gate's centre (a sprite's pivot lies inside it).
  [NINTH.sprite]: { body: NINTH.body, geom: NINTH_GEOM, fixtureAt: [NINTH.gate.x, NINTH.gate.y] as Offset },
});

const AMBER = 0xe2ad58;
const RED = 0xef8269;
const TEAL = 0x74c5b3;
const VIOLET = 0x8fa0ff;

const G = NINTH.gate;
const B = NINTH.beams;
const by = (B.y0 + B.y1) / 2;
/** The gate frame's six vertices (pointy top and bottom), clockwise from the top. */
const vertex = (i: number, r: number = G.frame): Offset => [Math.round(G.x + Math.sin((i * Math.PI) / 3) * r), Math.round(G.y - Math.cos((i * Math.PI) / 3) * r)];
/** Lamps just outside the frame from vertex to vertex, with one between each pair. */
const frameRun = (vs: readonly number[]): Offset[] =>
  vs.flatMap((v, i) => {
    const p = vertex(v, G.frame + 3);
    if (i === 0) return [p];
    const q = vertex(vs[i - 1]!, G.frame + 3);
    return [[Math.round((p[0] + q[0]) / 2), Math.round((p[1] + q[1]) / 2)] as Offset, p];
  });
const span = (x0: number, x1: number, n: number, y: number): Offset[] => Array.from({ length: n }, (_, i) => [Math.round(x0 + ((x1 - x0) * i) / (n - 1)), y] as Offset);

/** The Ninth's moving parts (each with its job: docs/design/stations/station-looks-2026-12.md §4.4). */
export const NINTH_KIT: StationKit = (() => {
  const clamp = 'station.union.dock-nine-port.clamp';
  const W = NINTH.westFace;
  const E = NINTH.eastFace;
  const L = NINTH.landing;
  return {
    sprite: NINTH.sprite,
    roof: null,
    doors: [],
    clamps: [
      ...W.clamps.map((x) => ({ berth: W.berth, sprite: clamp, at: [x, B.y1 + 1] as Offset, dir: Math.PI, rest: 2, reach: 14 })),
      ...E.clamps.map((x) => ({ berth: E.berth, sprite: clamp, at: [x, B.y1 + 1] as Offset, dir: Math.PI, rest: 2, reach: 14 })),
    ],
    chases: [
      // Up both lower faces of the gate to the landing; along each beam from both ends to its berth's clamps.
      { berth: L.berth, lamps: frameRun([3, 4, 5]) },
      { berth: L.berth, lamps: frameRun([3, 2, 1]) },
      { berth: W.berth, lamps: span(B.west.x0 + 4, W.x - 34, 4, B.y1 + 1) },
      { berth: W.berth, lamps: span(B.west.x1 - 4, W.x + 34, 4, B.y1 + 1) },
      { berth: E.berth, lamps: span(B.east.x1 - 4, E.x + 50, 4, B.y1 + 1) },
      { berth: E.berth, lamps: span(B.east.x0 + 4, E.x - 50, 4, B.y1 + 1) },
    ],
    cranes: [],
    radars: [],
    lamps: [
      // The gate's six vertex lamps, slow, in turn round the frame (it reads at the rock's period, so do they).
      ...Array.from({ length: 6 }, (_, i) => ({ at: vertex(i, G.frame + 1), seconds: 6.1, lit: 1 / 6, phase: i / 6, colour: VIOLET })),
      // The beams' ends: red, slow.
      { at: [B.west.x0 + 1, by] as Offset, seconds: 2.4, lit: 0.3, phase: 0, colour: RED },
      { at: [B.east.x1 - 1, by] as Offset, seconds: 2.4, lit: 0.3, phase: 0.5, colour: RED },
      // The landing's guide light, and the face clamps' amber lamps lit while a ship is clamped there.
      { at: [-28, 128] as Offset, seconds: 1.4, lit: 0.5, phase: 0, colour: TEAL, berth: L.berth },
      { at: [28, 128] as Offset, seconds: 1.4, lit: 0.5, phase: 0.5, colour: TEAL, berth: L.berth },
      { at: [W.x, B.y0 - 2] as Offset, seconds: 1.2, lit: 0.5, phase: 0, colour: AMBER, berth: W.berth },
      { at: [E.x, B.y0 - 2] as Offset, seconds: 1.2, lit: 0.5, phase: 0.5, colour: AMBER, berth: E.berth },
    ],
    // The ward across the gate opens to the hull's width plus six metres; the width is read out on the west beam.
    apertures: [{ berth: L.berth, at: [G.x, G.y] as Offset, max: G.ward, margin: 6, readout: NINTH.readout }],
    // A tuners' reading drone works an arc outside the bubble's north side; a hauler runs over the beams, inside the gate's reach.
    work: [
      { sprite: 'drone.union.miner', pts: [[-200, -40], [-150, -150], [-40, -210], [80, -200], [180, -110], [210, 0]], seconds: 26, offset: 0.2 },
      { sprite: 'drone.union.hauler', pts: [[-170, 216], [-60, 220], [60, 220], [230, 216]], seconds: 18, offset: 0.6 },
    ],
    moored: { berth: W.berth, sprite: 'hull.vela.nomad' },
    // M7-STATION-05: landing, the view aims 120 north of the berth, so the tower stays in view above the gate.
    dockCamera: [{ berth: L.berth, offset: [0, -120] as Offset }],
  };
})();
