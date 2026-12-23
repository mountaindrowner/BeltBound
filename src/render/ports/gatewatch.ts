import type { Offset, StationKit } from '../station-life.ts';

/**
 * Gatewatch as a port (M8-WORLD-TERMINUS, ticket T3 of docs/design/campaign-ch7-8-2026-12.md §3.3 and §3.4): the Choir of
 * Routes' camp at the Broken Gate, in Terminus. Its geometry is shared by its art generator (tools/art/gatewatch-port.ts),
 * its berths in content (tests/integration/terminus-world.test.ts holds them together) and its moving parts
 * (`GATEWATCH_KIT`). Station-local world units at 1x, y down, north up; headings are the ships' (radians, 0 = north,
 * clockwise).
 *
 * A camp, not a station: tents of plate on a truss, Choir lanterns strung between them, and a horn that listens down
 * the lanes to the ring that does not answer.
 * - **The spine:** one long truss east to west. Everything hangs off it.
 * - **The lantern mast** on the spine at the middle, its foot a round deck (the main collision circle).
 * - **Tents of plate** on the spine's north side: four small ones and the meeting tent behind the mast, each two pitched
 *   plates on a ridge, lit warm through the seams.
 * - **Four tie-ups** on the spine's south face for small and medium ships, nose in to the spine, a lantern line made
 *   fast to the nose (no clamps: the Choir ties you on).
 * - **The East Tether** at the spine's east end for a heavy, nose in along the spine.
 * - **The North Mooring** past the tents for a capital, broadside and nose west, on a line from the mooring post.
 * - **The listening horn** at the spine's west end, turning to each gate in turn.
 */

/** A circle of the hull (station-local), as content holds it. */
export interface HullCircle {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

/** A tent of plate on the spine's north side: centre x, half width, and how far north its back reaches. */
export interface TentGeom {
  readonly x: number;
  readonly half: number;
  readonly back: number;
}

export interface TieGeom {
  readonly n: number;
  readonly x: number;
}

export const GATEWATCH = Object.freeze({
  sprite: 'station.terminus.gatewatch',
  /** The lantern mast's deck at the centre (the main collision circle). */
  hub: { r: 26 },
  /** The spine: a truss from x0 to x1 along y 0, `half` either side. */
  spine: { x0: -232, x1: 232, half: 6 },
  /** The tents north of the spine (their front edge on the spine's north face). The meeting tent is the middle one. */
  tents: [
    { x: -170, half: 30, back: -52 },
    { x: -90, half: 30, back: -52 },
    { x: 0, half: 44, back: -92 },
    { x: 90, half: 30, back: -52 },
    { x: 170, half: 30, back: -52 },
  ] as readonly TentGeom[],
  /** The four tie-ups on the spine's south face (S and M): a ship's centre `berth` south, its mouth `mouth` south. */
  ties: [
    { n: 1, x: -150 },
    { n: 2, x: -60 },
    { n: 3, x: 60 },
    { n: 4, x: 150 },
  ] as readonly TieGeom[],
  tie: { berth: 58, mouth: 138 },
  /** The East Tether (H): nose west to the spine's end. */
  tether: { berth: 'berth.gatewatch.east-tether', name: 'East Tether', x: 314, mouth: 446 },
  /** The mooring post between the two west tents, on a short boom from the spine. */
  post: { x: -130, y: -62, r: 5 },
  /** The North Mooring (C): broadside past the tents, nose west, in from the north. */
  mooring: { berth: 'berth.gatewatch.north-mooring', name: 'North Mooring', x: 0, y: -240, mouthY: -372 },
  /** The listening horn on the spine's west end. */
  horn: { x: -236, y: 0 },
});

const G = GATEWATCH;
const r4 = (v: number): number => Math.round(v * 10000) / 10000;

export interface BerthGeom {
  readonly id: string;
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly mouthX: number;
  readonly mouthY: number;
}

/** A tie-up's berth: south of the spine, nose north to it; its mouth straight south. */
export function tieBerth(t: TieGeom): BerthGeom {
  return { id: `berth.gatewatch.tie-${t.n}`, name: `Tie-up ${t.n}`, x: t.x, y: G.tie.berth, heading: 0, mouthX: t.x, mouthY: G.tie.mouth };
}

/** The East Tether's berth: east of the spine's end, nose west. */
export function tetherBerth(): BerthGeom {
  return { id: G.tether.berth, name: G.tether.name, x: G.tether.x, y: 0, heading: r4(-Math.PI / 2), mouthX: G.tether.mouth, mouthY: 0 };
}

/** The North Mooring's berth: broadside past the tents, nose west; in from the north, crabbing. */
export function mooringBerth(): BerthGeom {
  return { id: G.mooring.berth, name: G.mooring.name, x: G.mooring.x, y: G.mooring.y, heading: r4(-Math.PI / 2), mouthX: G.mooring.x, mouthY: G.mooring.mouthY };
}

export const gatewatchBerths = (): readonly BerthGeom[] => [...G.ties.map(tieBerth), tetherBerth(), mooringBerth()];

/**
 * Gatewatch's hull past the mast's deck (content's `hull`; the deck is the main circle): the spine every 20, each tent
 * (two circles for the meeting tent), the mooring post and its boom, and the horn.
 */
export const GATEWATCH_HULL: readonly HullCircle[] = (() => {
  const out: HullCircle[] = [];
  for (let x = G.spine.x0 + 6; x <= G.spine.x1 - 6; x += 20) if (Math.abs(x) > G.hub.r) out.push({ x, y: 0, r: G.spine.half });
  for (const t of G.tents) {
    if (t.x === 0) out.push({ x: 0, y: -48, r: 40 }, { x: 0, y: -72, r: 20 });
    else out.push({ x: t.x, y: -30, r: 22 });
  }
  // The horn's circle is its base on the spine's end (the bell turns past the body, so the hull stops at the base).
  out.push({ x: G.post.x, y: G.post.y, r: G.post.r }, { x: G.horn.x + 7, y: G.horn.y, r: 8 });
  return out;
})();

/** The deck (the main collision circle) and the dock reach (past the East Tether's mouth). */
export const GATEWATCH_DOCK = { collisionRadius: G.hub.r, dockRadius: 500 } as const;

/** Colours (art/style/palette.json): industrial-ochre lantern light, coolant-teal and meridian-seam route lamps. */
const WARM = 0xffe1a0;
const AMBER = 0xd9a21e;
const TEAL = 0x74c5b3;
const SEAM = 0x7fb4ff;
const STREAMER = [0x81502e, 0xba7b38, 0xe2ad58] as const;

/** Gatewatch's moving parts (each with its job). */
export const GATEWATCH_KIT: StationKit = (() => {
  const P = G.sprite;
  const T = tetherBerth();
  const M = mooringBerth();
  return {
    sprite: P,
    roof: null,
    doors: [],
    clamps: [],
    chases: [
      // Lanterns on the spine's south face run in to each tie-up; along the spine's east end to the tether; up the
      // mooring post's boom to the north mooring.
      ...G.ties.map((t) => ({ berth: tieBerth(t).id, lamps: [[t.x - 24, 6], [t.x - 16, 6], [t.x - 8, 6]] as Offset[] })),
      { berth: T.id, lamps: [[184, 6], [198, 6], [212, 6], [226, 6]] as Offset[] },
      { berth: M.id, lamps: [[G.post.x, -12], [G.post.x, -24], [G.post.x, -36], [G.post.x, -48]] as Offset[] },
    ],
    cranes: [],
    radars: [],
    lamps: [
      // The Choir's lanterns on each tent's ridge, slow and warm, each its own breath.
      ...G.tents.map((t, i) => ({ at: [t.x, Math.round((t.back - G.spine.half) / 2)] as Offset, seconds: 5.2 + i * 0.4, lit: 0.7, phase: i * 0.19, colour: i % 2 === 0 ? WARM : AMBER })),
      // The mast's lantern sings a route in three notes, over and over: the ring is not answering.
      { at: [0, -2] as Offset, seconds: 3.6, lit: 1, phase: 0, colour: SEAM, pattern: '110100100000' },
      // Each tie-up's lantern, lit while it is offered or in use.
      ...G.ties.map((t) => ({ at: [t.x, 6] as Offset, seconds: 1, lit: 1, phase: 0, colour: TEAL, berth: tieBerth(t).id, onlyInUse: true })),
      { at: [G.spine.x1 - 2, 0] as Offset, seconds: 1, lit: 1, phase: 0, colour: TEAL, berth: T.id, onlyInUse: true },
      { at: [G.post.x, G.post.y] as Offset, seconds: 1, lit: 1, phase: 0, colour: TEAL, berth: M.id, onlyInUse: true },
    ],
    // A lantern line from the spine (or the post) to the nose of whatever is tied up.
    lines: [...G.ties.map((t) => ({ berth: tieBerth(t).id, at: [t.x, G.spine.half] as Offset })), { berth: T.id, at: [G.spine.x1, 0] as Offset }, { berth: M.id, at: [G.post.x, G.post.y - G.post.r] as Offset }],
    // The horn listens down each lane in turn, the ring's among them.
    dishes: [{ sprite: `${P}.horn`, at: [G.horn.x, G.horn.y] as Offset, seconds: 8 }],
    // Streamers from the mast's head drift in the camp's air vents.
    ribbons: [0, 1, 2, 3].map((i) => ({ from: [i % 2 === 0 ? -3 : 3, -3] as Offset, dir: Math.PI * (0.65 + i * 0.22), length: 14 + (i % 2) * 6, amp: 2, seconds: 3.8 + i * 0.5, phase: i * 0.27, colours: STREAMER })),
    // A tender runs the beacons west of camp and back.
    work: [{ sprite: 'hull.eidu.thread', pts: [[-300, 200], [-520, 260], [-700, 180], [-520, 120], [-300, 160]] as readonly Offset[], seconds: 34, offset: 0.2 }],
    // A Choir hauler waits at the tether.
    moored: { berth: T.id, sprite: 'hull.glubbi.hearth' },
  };
})();
