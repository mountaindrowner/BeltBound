import type { Offset, StationKit } from '../station-life.ts';

/**
 * Farwatch Lab as a port (M7-STATION-05; docs/design/stations/station-looks-2026-12.md §4.9): Farwatch's research
 * station at the edge of Nacre's gas shell, among its observation buoys. Its geometry is shared by its art generator
 * (tools/art/farwatch-lab-port.ts), its berths in content (tests/integration/farwatch-lab-port.test.ts holds them
 * together) and its moving parts (`FARWATCH_LAB_KIT`). Station-local world units at 1x, y down, north up; headings are
 * the ships' (radians, 0 = north, clockwise).
 *
 * Study before you act: a lab, built to be quiet. Vela white and teal glass, green padding, the Eidu-ribbon green of its
 * instruments; no hazard paint, no clamps, nothing that clangs.
 * - **The greenhouse dome** at the hub: glass ribs over a living garden.
 * - **The habitat ring**, white, with warm windows on its four spokes.
 * - **Five specimen tanks** on struts round the rim, glowing; the north one holds the humstone sample under study.
 * - **The observation telescope** on a boom to the north-east; **two hydrophone vane arrays** west.
 * - **The docking arm** south with **four soft cradles**, two a side (1 and 2 west, 3 and 4 east): a small or medium
 *   ship noses in sideways and padded arms close round it. QUIET APPROACH is painted down the arm.
 * - **The padded bay** on the ring's south-east for a heavy, nose in, padded arms instead of clamps.
 * - **The standoff:** an observation buoy a quiet distance south of the arm's end; a capital rides broadside below it,
 *   tethered bow to buoy, its nose west and its engines away from the hydrophones and the reef.
 */

export interface CradleGeom {
  readonly n: number;
  readonly side: 1 | -1;
  readonly y: number;
}

/** A specimen tank on its strut: its screen bearing (degrees) and whether it holds the humstone sample. */
export interface TankGeom {
  readonly bearing: number;
  readonly sample: boolean;
}

/** A circle of the hull (station-local), as content holds it. */
export interface HullCircle {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

const DEG = Math.PI / 180;

/** A point `r` out on screen bearing `deg` (whole units). */
export function polar(r: number, deg: number): [number, number] {
  return [Math.round(Math.cos(deg * DEG) * r) + 0, Math.round(Math.sin(deg * DEG) * r) + 0];
}

export const FARWATCH_LAB = Object.freeze({
  sprite: 'station.farwatch.lab-port',
  /** The greenhouse dome and the habitat ring (the station's main collision circle is the ring's outer edge). */
  dome: { r: 70 },
  ring: { inner: 114, outer: 132 },
  /** The four spokes (screen bearings), each with a row of warm windows. */
  spokes: [45, 135, 225, 315] as readonly number[],
  /** Five tanks round the rim (screen bearings); the north one holds the sample. */
  tanks: [
    { bearing: 270, sample: true },
    { bearing: 300, sample: false },
    { bearing: 345, sample: false },
    { bearing: 225, sample: false },
    { bearing: 150, sample: false },
  ] as readonly TankGeom[],
  tank: { r: 14, at: 162 },
  /** The telescope's boom (bearing, from the ring out to its pivot) and the scope's length. */
  telescope: { bearing: 315, at: 196, length: 28 },
  /** The hydrophone vane arrays west, each turning on a post from the ring (screen bearings, out to `at`). */
  hydrophones: [175, 200] as readonly number[],
  hydrophone: { at: 200, r: 6 },
  /** The docking arm south, and its four soft cradles (two a side), ships nosed in sideways. */
  arm: { half: 8, y0: 128, y1: 304 },
  cradles: [
    { n: 1, side: -1, y: 170 },
    { n: 2, side: -1, y: 256 },
    { n: 3, side: 1, y: 170 },
    { n: 4, side: 1, y: 256 },
  ] as readonly CradleGeom[],
  /** A cradle's berth and mouth (x, east side); its padded beams lie between and below the cradles, out to `beamX`. */
  cradle: { berth: 56, mouth: 136, beams: [213, 299] as readonly number[], beamX: 36 },
  /** The padded bay on the ring's south-east: a heavy nose in toward the hub. */
  bay: { berth: 'berth.farwatch-lab.padded-bay', name: 'Padded Bay', bearing: 30, r: 212, mouth: 360 },
  /** The standoff: the buoy (the observation buoys' own sprite) and the capital broadside below it, nose west. */
  buoy: { x: 0, y: 340 },
  standoff: { berth: 'berth.farwatch-lab.standoff', name: 'The Standoff', x: 0, y: 458, mouthY: 570 },
});

const FW = FARWATCH_LAB;

/** A hydrophone array's post top (where it turns). */
export const hydrophoneAt = (bearing: number): [number, number] => polar(FW.hydrophone.at, bearing);

/** A cradle's berth in content: beside the arm, nose in toward it; its mouth straight out. */
export function cradleBerth(c: CradleGeom): { id: string; name: string; x: number; y: number; heading: number; mouthX: number; mouthY: number } {
  return { id: `berth.farwatch-lab.cradle-${c.n}`, name: `Cradle ${c.n}`, x: c.side * FW.cradle.berth, y: c.y, heading: c.side > 0 ? -Math.PI / 2 : Math.PI / 2, mouthX: c.side * FW.cradle.mouth, mouthY: c.y };
}

const r4 = (v: number): number => Math.round(v * 10000) / 10000;

/** The padded bay's berth: a heavy nosed in toward the hub along its bearing. */
export function bayBerth(): { id: string; name: string; x: number; y: number; heading: number; mouthX: number; mouthY: number } {
  const b = FW.bay;
  const [x, y] = polar(b.r, b.bearing);
  const [mx, my] = polar(b.mouth, b.bearing);
  // Nose toward the hub: the screen bearing turned round, as a ship's heading.
  const toward = (b.bearing + 180) * DEG;
  return { id: b.berth, name: b.name, x, y, heading: r4(Math.atan2(Math.cos(toward), -Math.sin(toward))), mouthX: mx, mouthY: my };
}

/** The standoff's berth: broadside below the buoy, nose west; in from the south, crabbing. */
export function standoffBerth(): { id: string; name: string; x: number; y: number; heading: number; mouthX: number; mouthY: number } {
  const s = FW.standoff;
  return { id: s.berth, name: s.name, x: s.x, y: s.y, heading: r4(-Math.PI / 2), mouthX: s.x, mouthY: s.mouthY };
}

/** Circles along a ray at screen bearing `deg`, from `r0` to `r1` (exclusive), every `step`, radius `r`. */
function ray(deg: number, r0: number, r1: number, step: number, r: number): HullCircle[] {
  const out: HullCircle[] = [];
  for (let at = r0; at < r1; at += step) {
    const [x, y] = polar(at, deg);
    out.push({ x, y, r });
  }
  return out;
}

/**
 * Farwatch Lab's hull past the ring (content's `hull`; the ring is the main circle): the tanks on their struts, the
 * telescope's boom, the hydrophone posts, the arm and its beams, and the standoff's buoy.
 */
export const FARWATCH_LAB_HULL: readonly HullCircle[] = (() => {
  const out: HullCircle[] = [];
  // Twenty-nine circles (content holds at most 32): the tanks (their short struts inside them and the ring), the
  // telescope's boom and pivot, each hydrophone's post and head, the arm every 16, each beam's end, the buoy.
  for (const t of FW.tanks) {
    const [x, y] = polar(FW.tank.at, t.bearing);
    out.push({ x, y, r: FW.tank.r });
  }
  const [tx, ty] = polar(FW.telescope.at, FW.telescope.bearing);
  out.push(...ray(FW.telescope.bearing, FW.ring.outer + 18, FW.telescope.at - 12, 20, 5), { x: tx, y: ty, r: 12 });
  for (const b of FW.hydrophones) {
    const [hx, hy] = hydrophoneAt(b);
    out.push(...ray(b, FW.ring.outer + 30, FW.ring.outer + 31, 1, 5), { x: hx, y: hy, r: FW.hydrophone.r });
  }
  for (let y = FW.ring.outer + 8; y <= FW.arm.y1 - 4; y += 16) out.push({ x: 0, y, r: FW.arm.half });
  for (const y of FW.cradle.beams) for (const side of [-1, 1]) out.push({ x: side * (FW.cradle.beamX - 8), y, r: 6 });
  out.push({ x: FW.buoy.x, y: FW.buoy.y, r: 10 }, { x: FW.buoy.x, y: FW.buoy.y + 12, r: 5 });
  return out;
})();

/** The ring's outer edge (the main collision circle) and the dock reach (past the standoff's mouth). */
export const FARWATCH_LAB_DOCK = { collisionRadius: FW.ring.outer, dockRadius: 578 } as const;

/** Colours (art/style/palette.json): organic-green fronds, eidu-ribbon instruments, coolant-teal, industrial-ochre. */
const FROND = [0x41634a, 0x6d9257, 0xa8c56a] as const;
const TEAL = 0x74c5b3;
const GREEN = 0x96e6a8;
const VIOLET = 0x8fa0ff;
const RED = 0xef8269;
const WARM = 0xffe1a0;

const run = (x0: number, y0: number, x1: number, y1: number, n: number): Offset[] => Array.from({ length: n }, (_, i) => [Math.round(x0 + ((x1 - x0) * i) / (n - 1)), Math.round(y0 + ((y1 - y0) * i) / (n - 1))] as Offset);

/** Farwatch Lab's moving parts (each with its job: docs/design/stations/station-looks-2026-12.md §4.9). */
export const FARWATCH_LAB_KIT: StationKit = (() => {
  const P = FW.sprite;
  const pad = `${P}.pad`;
  const bay = bayBerth();
  const B = standoffBerth();
  return {
    sprite: P,
    roof: null,
    doors: [],
    clamps: [
      // Soft cradles: a padded arm from the beam (or the ring) above and below each berth closes onto the hull's flanks.
      ...FW.cradles.flatMap((c) => [-1, 1].map((k) => ({ berth: cradleBerth(c).id, sprite: pad, at: [c.side * 30, c.y + k * 40] as Offset, dir: k < 0 ? Math.PI : 0, rest: 2, reach: 22, ram: 'soft' as const }))),
      // The padded bay: two padded arms from the ring either side of the heavy's nose, reaching to its flanks.
      ...[-1, 1].map((k) => {
        const [x, y] = polar(FW.ring.outer - 1, FW.bay.bearing + k * 26);
        const [tx, ty] = polar(FW.ring.outer + 40, FW.bay.bearing + k * 18);
        return { berth: bay.id, sprite: pad, at: [x, y] as Offset, dir: Math.round(Math.atan2(tx - x, -(ty - y)) * 10000) / 10000, rest: 2, reach: 26, ram: 'soft' as const };
      }),
    ],
    chases: [
      // Down the arm's face to each cradle; round the ring to the bay; down the arm's tip toward the buoy.
      ...FW.cradles.map((c) => ({ berth: cradleBerth(c).id, lamps: run(c.side > 0 ? FW.arm.half - 3 : 2 - FW.arm.half, c.y - 36, c.side > 0 ? FW.arm.half - 3 : 2 - FW.arm.half, c.y - 12, 4) })),
      { berth: bay.id, lamps: [polar(FW.ring.outer - 5, 6), polar(FW.ring.outer - 5, 14), polar(FW.ring.outer - 5, 22)] as Offset[] },
      { berth: B.id, lamps: run(0, FW.arm.y1 - 20, 0, FW.arm.y1 - 4, 3) },
    ],
    cranes: [],
    radars: [],
    lamps: [
      // The specimen tanks glow, slow; the sample's violet, the others green.
      ...FW.tanks.map((t, i) => ({ at: polar(FW.tank.at, t.bearing) as Offset, seconds: 4.2 + i * 0.3, lit: 0.6, phase: i * 0.23, colour: t.sample ? VIOLET : GREEN })),
      // The buoy blinks red, slow, at its masthead.
      { at: [FW.buoy.x, FW.buoy.y - 16] as Offset, seconds: 3, lit: 0.2, phase: 0, colour: RED },
      // Each cradle's guide lamp, lit while it is offered or in use (quiet: no blinking).
      ...FW.cradles.map((c) => ({ at: [c.side > 0 ? FW.arm.half - 3 : 2 - FW.arm.half, c.y] as Offset, seconds: 1, lit: 1, phase: 0, colour: TEAL, berth: cradleBerth(c).id, onlyInUse: true })),
      { at: polar(FW.ring.outer - 5, FW.bay.bearing) as Offset, seconds: 1, lit: 1, phase: 0, colour: TEAL, berth: bay.id, onlyInUse: true },
      // A warm window on the telescope's boom: someone is always at the eyepiece.
      { at: polar(FW.ring.outer + 20, FW.telescope.bearing) as Offset, seconds: 7, lit: 0.9, phase: 0.1, colour: WARM },
    ],
    // The standoff's buoy, the observation buoys' own hardware (always shown).
    shows: [{ sprite: 'station.farwatch.buoy', at: [FW.buoy.x, FW.buoy.y] as Offset }],
    // The tether from the buoy's foot to the capital's bow.
    lines: [{ berth: B.id, at: [FW.buoy.x, FW.buoy.y + 16] as Offset }],
    // The hydrophones turn to the loudest ship near the lab (yours); the telescope tracks the ribbon of living light.
    dishes: [
      ...FW.hydrophones.map((b) => ({ sprite: `${P}.hydrophone`, at: hydrophoneAt(b) as Offset, seconds: 9, listen: 700, aims: [[-600, -400], [-600, 400]] as readonly Offset[] })),
      { sprite: `${P}.telescope`, at: polar(FW.telescope.at, FW.telescope.bearing) as Offset, seconds: 16, aims: [[500, -500], [560, -420], [600, -340], [560, -420]] as readonly Offset[] },
    ],
    // Specimen tanks bubble.
    bubbles: FW.tanks.map((t) => {
      const [x, y] = polar(FW.tank.at, t.bearing);
      return { x0: x - 6, y0: y - 8, x1: x + 5, y1: y + 7, seconds: 2.6 };
    }),
    // The garden's fronds sway in the dome's air (the circulation fans).
    ribbons: [[-30, 30], [-6, 44], [24, 34], [40, 8], [-44, 0], [10, -38], [-24, -30], [34, -24]].map(([x, y], i) => ({ from: [x!, y!] as Offset, dir: ((i * 47) % 360) * DEG, length: 9 + (i % 3) * 3, amp: 1, seconds: 3.1 + (i % 4) * 0.4, phase: i * 0.19, colours: FROND })),
    // A sample drone runs the tanks north of the ring; a courier Pipit comes in from the east past the bay to the arm's
    // end and back.
    work: [
      { sprite: 'drone.union.miner', pts: [polar(188, 230), polar(188, 270), polar(188, 300), polar(188, 330), polar(188, 300), polar(188, 270)] as readonly Offset[], seconds: 40, offset: 0.1 },
      { sprite: 'hull.vela.pipit', pts: [[560, 120], [360, 260], [180, 330], [40, 316]] as readonly Offset[], seconds: 26, offset: 0.6 },
    ],
    // A Vela survey hull lies in the padded bay.
    moored: { berth: bay.id, sprite: 'hull.vela.nomad' },
  };
})();
