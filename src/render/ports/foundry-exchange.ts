import type { Offset, StationKit } from '../station-life.ts';

/**
 * The Foundry Exchange as a port (M7-STATION-02; docs/design/stations/station-looks-2026-12.md §4.2): its geometry,
 * shared by its art generator (tools/art/foundry-port.ts), its berths in content (tests/integration/foundry-port.test.ts
 * holds them together) and its moving parts (`FOUNDRY_KIT`, src/render/station-life.ts). Station-local world units, y
 * down, north up. Headings are the ships' (radians, 0 = north, clockwise); bearings are screen angles (0 = east).
 *
 * Klykk three-fold: a hexagonal core under a glass dome with the great crucible in it, and three ribbed arms out of
 * three of its faces, each one party to the contract:
 * - **north arm:** two heavy cradles along its sides, and the Third Arm (the capital clamp) at its tip;
 * - **east arm (east-south-east):** the ore conveyor, the crusher and, at its tip, the Hopper, the claw that takes a
 *   Worldbreaker's whole rock; the third heavy cradle hangs off its north face;
 * - **west arm (west-south-west):** nine hex pods in threes for small and medium ships (three on each face, three round
 *   the tip). The south, between the two lower arms, is the open apron.
 */

/** Screen bearings of the arms: north, east-south-east, west-south-west. */
export const ARM_BEARING = Object.freeze({ north: -Math.PI / 2, east: Math.PI / 6, west: (5 * Math.PI) / 6 });

/** A point `d` out along a bearing and `side` across it (positive: clockwise of it), whole units. */
export function alongArm(bearing: number, d: number, side = 0): [number, number] {
  const ux = Math.cos(bearing);
  const uy = Math.sin(bearing);
  return [Math.round(ux * d - uy * side) + 0, Math.round(uy * d + ux * side) + 0];
}

/** A pod: its centre, the screen bearing its mouth faces (out of the pod), its berth. */
export interface PodGeom {
  readonly berth: string;
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly out: number;
}

/** A heavy cradle: the ship's centre and heading, and its three clamps' mounts and the way they reach (a heading). */
export interface CradleGeom {
  readonly berth: string;
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly clampDir: number;
  readonly mounts: readonly Offset[];
}

const W = ARM_BEARING.west;
const E = ARM_BEARING.east;

function pods(): PodGeom[] {
  const out: PodGeom[] = [];
  // The south-south-east face (anticlockwise of the arm), mouths to the apron; then the north-north-west face.
  [100, 152, 204].forEach((d, i) => {
    const [x, y] = alongArm(W, d, -38);
    out.push({ berth: `berth.foundry.pod-2-${i + 1}`, name: `Pod 2-${i + 1}`, x, y, out: W - Math.PI / 2 });
  });
  [100, 152, 204].forEach((d, i) => {
    const [x, y] = alongArm(W, d, 38);
    out.push({ berth: `berth.foundry.pod-2-${i + 4}`, name: `Pod 2-${i + 4}`, x, y, out: W + Math.PI / 2 });
  });
  // Round the tip's end cap: south-west, west-south-west, west.
  const [cx, cy] = alongArm(W, 236);
  [-Math.PI / 3, 0, Math.PI / 3].forEach((a, i) => {
    const b = W + a;
    out.push({ berth: `berth.foundry.pod-2-${i + 7}`, name: `Pod 2-${i + 7}`, x: Math.round(cx + Math.cos(b) * 56), y: Math.round(cy + Math.sin(b) * 56), out: b });
  });
  return out;
}

function cradles(): CradleGeom[] {
  const c3 = alongArm(E, 150, -72);
  return [
    { berth: 'berth.foundry.cradle-1', name: 'Cradle One', x: 71, y: -160, heading: 0, clampDir: Math.PI / 2, mounts: [[13, -112], [13, -160], [13, -208]] },
    { berth: 'berth.foundry.cradle-2', name: 'Cradle Two', x: -71, y: -160, heading: 0, clampDir: -Math.PI / 2, mounts: [[-13, -112], [-13, -160], [-13, -208]] },
    // Along the east arm's north face, nose out along the arm; its clamps reach off the arm, north-north-east.
    { berth: 'berth.foundry.cradle-3', name: 'Cradle Three', x: c3[0], y: c3[1], heading: E + Math.PI / 2, clampDir: E, mounts: [alongArm(E, 104, -13), alongArm(E, 150, -13), alongArm(E, 196, -13)] },
  ];
}

export const FOUNDRY = Object.freeze({
  sprite: 'station.klykk.foundry-port',
  /** The core: a flat-topped hexagon (vertex radius), the dome over the crucible, the crucible itself. */
  core: 80,
  dome: 46,
  crucible: 18,
  /** Arms: half their width, where their ribbed girders leave the core, and where each ends. */
  arm: { half: 11, root: 62, north: 236, east: 206, west: 236 },
  /** Hex pods: vertex radius. */
  podR: 26,
  pods: pods(),
  cradles: cradles(),
  /** The Third Arm: the capital clamp's mount at the north tip, its berth (a capital lies north, nose on the claw). */
  third: { mount: [0, -246] as Offset, berth: 'berth.foundry.third-arm', x: 0, y: -396 },
  /** The crusher block along the east arm (from and to), and its intake mouth at the arm's tip. */
  crusher: { from: 126, to: 206 },
  intake: alongArm(E, 206) as Offset,
  /** The Hopper: its boom leaves the intake going east; the held rock is taken at `grip`. A Worldbreaker lies east of it. */
  hopper: { berth: 'berth.foundry.hopper', mount: [190, 103] as Offset, grip: [250, 103] as Offset },
  /** Tug pads on the apron, where the three tugs park. */
  tugPads: [[-40, 118], [-58, 132], [-22, 132]] as readonly Offset[],
  /** The tally board on the core's south face (inner plate; its marks are drawn live). */
  tally: { x0: -21, y0: 52, x1: 21, y1: 64 },
});

/** A cradle's three limbs: the mount on the arm, the knuckle, the saddle at the end (outer limbs bend toward the middle). */
export function cradleLimbs(c: CradleGeom): { mount: Offset; knuckle: Offset; saddle: Offset }[] {
  const dx = Math.sin(c.clampDir);
  const dy = -Math.cos(c.clampDir);
  const mid = c.mounts[1]!;
  return c.mounts.map(([mx, my]) => {
    const toward = Math.sign((mid[0] - mx) * -dy + (mid[1] - my) * dx) * 7;
    const kx = mx + dx * 56;
    const ky = my + dy * 56;
    return { mount: [mx, my] as Offset, knuckle: [kx, ky] as Offset, saddle: [Math.round(kx + dx * 54 - dy * toward), Math.round(ky + dy * 54 + dx * toward)] as Offset };
  });
}

/** A pod's eye lamp (in its back wall) and its claw's mount just in front of it. */
export function podEye(p: PodGeom): { eye: Offset; claw: Offset } {
  const r = FOUNDRY.podR;
  return {
    eye: [Math.round(p.x - Math.cos(p.out) * (r - 3)), Math.round(p.y - Math.sin(p.out) * (r - 3))],
    claw: [Math.round(p.x - Math.cos(p.out) * (r - 6)), Math.round(p.y - Math.sin(p.out) * (r - 6))],
  };
}

/** A screen bearing (0 = east) as a heading (0 = north, clockwise). */
const headingOfBearing = (b: number): number => Math.atan2(Math.sin(b + Math.PI / 2), Math.cos(b + Math.PI / 2));

const AMBER = 0xe2ad58;
const RED = 0xef8269;

/** Lamps from `a` to `b` (the last nearest the berth), `n` of them, whole units. */
function lampLine(a: Offset, b: Offset, n: number): Offset[] {
  return Array.from({ length: n }, (_, i) => [Math.round(a[0] + ((b[0] - a[0]) * i) / (n - 1)), Math.round(a[1] + ((b[1] - a[1]) * i) / (n - 1))] as Offset);
}

/** The Foundry's moving parts (src/render/station-life.ts): claws, cradle clamps, tugs, the pour, the tally, the belt. */
export const FOUNDRY_KIT: StationKit = (() => {
  const F = FOUNDRY;
  const clamp = `${F.sprite}.clamp`;
  return {
    sprite: F.sprite,
    roof: null,
    doors: [],
    // Each cradle's three limbs clamp the hull from the arm, brass rams.
    clamps: F.cradles.flatMap((c) => c.mounts.map((m) => ({ berth: c.berth, sprite: clamp, at: m, dir: c.clampDir, rest: 3, reach: 44, ram: 'brass' as const }))),
    chases: [
      // Into each pod from its mouth, three lamps (Klykk count); along each cradle's middle limb; up the north arm to
      // the Third Arm; along the crusher to the Hopper.
      ...F.pods.map((p) => ({ berth: p.berth, lamps: lampLine([Math.round(p.x + Math.cos(p.out) * 44), Math.round(p.y + Math.sin(p.out) * 44)], [Math.round(p.x + Math.cos(p.out) * 30), Math.round(p.y + Math.sin(p.out) * 30)], 3) })),
      ...F.cradles.map((c) => {
        const mid = cradleLimbs(c)[1]!;
        return { berth: c.berth, lamps: lampLine(mid.saddle, mid.knuckle, 6) };
      }),
      { berth: F.third.berth, lamps: lampLine([0, -150], [0, -228], 9).map(([x, y]) => [x - 14, y] as Offset) },
      { berth: F.hopper.berth, lamps: lampLine(alongArm(E, 130, 27), alongArm(E, 200, 27), 6) },
    ],
    cranes: [],
    radars: [],
    lamps: [
      // Each pod's eye: amber, blinking in threes while the pod is free, steady while it is in use.
      ...F.pods.map((p, i) => ({ at: podEye(p).eye, seconds: 3, lit: 0.45, phase: (i * 0.11) % 1, colour: AMBER, count: 3, berth: p.berth })),
      // Each cradle's saddles, the same.
      ...F.cradles.flatMap((c, i) => cradleLimbs(c).map((l) => ({ at: l.saddle, seconds: 3, lit: 0.45, phase: (0.3 + i * 0.17) % 1, colour: AMBER, count: 3, berth: c.berth }))),
      // The Third Arm's knuckle and the Hopper's socket: red, in threes.
      { at: [F.third.mount[0], F.third.mount[1] - 6] as Offset, seconds: 2.4, lit: 0.5, phase: 0, colour: RED, count: 3, berth: F.third.berth },
      { at: [F.hopper.mount[0] + 3, F.hopper.mount[1] - 8] as Offset, seconds: 2.4, lit: 0.5, phase: 0.5, colour: RED, count: 3, berth: F.hopper.berth },
    ],
    claws: [
      // A pod's claw reaches out of its back wall for the nose.
      ...F.pods.map((p) => ({ berth: p.berth, at: podEye(p).claw, dir: headingOfBearing(p.out), rest: 2, reach: 20, finger: 9, grips: 'hull' as const })),
      // The Third Arm takes a capital by the nose, north of the arm's tip.
      { berth: F.third.berth, at: [F.third.mount[0], F.third.mount[1] - 8] as Offset, dir: 0, rest: 8, reach: 120, finger: 22, grips: 'hull' as const },
      // The Hopper takes the rock out of a Worldbreaker's arms, east of the intake.
      { berth: F.hopper.berth, at: [F.hopper.mount[0] + 4, F.hopper.mount[1]] as Offset, dir: Math.PI / 2, rest: 8, reach: 90, finger: 30, grips: 'rock' as const },
    ],
    tugs: { sprite: `${F.sprite}.tug`, pads: F.tugPads },
    furnace: { sprite: `${F.sprite}.pour`, at: [0, 0] as Offset, seconds: 14, pour: 2.6 },
    tally: { ...F.tally, base: 11 },
    conveyor: { from: alongArm(E, 124, 2), to: alongArm(E, 70, 2), seconds: 6 },
    // Drones carry ingots from the racks on the apron up to the heavy in Cradle One, watch the crusher's rollers, and
    // run between the Third Arm's knuckle and Cradle Two (src/render/station-traffic.ts).
    work: [
      { sprite: 'drone.union.hauler', pts: [[40, 112], [118, -36], [104, -150]], seconds: 16, offset: 0.2 },
      { sprite: 'drone.union.miner', pts: [[136, 60], [198, 52], [214, 96]], seconds: 12, offset: 0.65 },
      { sprite: 'drone.union.hauler', pts: [[-6, -252], [-58, -236], [-96, -176]], seconds: 18, offset: 0.4 },
    ],
    moored: { berth: F.cradles[0]!.berth, sprite: 'hull.klykk.atlas' },
  };
})();
