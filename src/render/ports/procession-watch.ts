import type { Offset, StationKit } from '../station-life.ts';

/**
 * Procession Watch as a port (M7-STATION-05; docs/design/stations/station-looks-2026-12.md §4.8): the Choir of Routes'
 * comet watch at the edge of the Procession's coma in the Pale. Its geometry is shared by its art generator
 * (tools/art/procession-watch-port.ts), its berths in content (tests/integration/procession-watch-port.test.ts holds them
 * together) and its moving parts (`PROCESSION_WATCH_KIT`). Station-local world units at 1x, y down, north up; headings
 * are the ships' (radians, 0 = north, clockwise).
 *
 * The Choir is Ool and Nimbri together, so the Watch is built the Ool way and sung the Nimbri way
 * (art/style/design-languages.md): nothing hurries, nothing is armoured.
 * - **The lantern hall:** a round pale hall with a ring of teal windows and a big humstone heart, inside a thin docking
 *   ring on four spokes.
 * - **Four buoyancy sacs** on steel harness struts at the corners, the hall hung between them the way an Ool gondola
 *   hangs under its sac; ribbon vanes trail from the lower two.
 * - **The singing mast** north: horn resonators in three pairs, a fan of Nimbri feather vanes under a cyan lamp.
 * - **Six blessed piers**, three a side east and west, each with the Choir's flight sigil (a square stood on its point)
 *   and its number. Small and medium ships moor nose-in at the pier's tip.
 * - **The procession pier** south: the heavies lie along it one behind the other, First in Line on its west face and
 *   Second in Line further down its east face.
 * - **The Long Line:** a tether from the north-east sac's crown; a capital rides at anchor north of it, nose to the sac.
 * - **The comet-watch telescope** on a short boom south-east, frosted, turning to follow the comet.
 */

/** A pier: its number, its side (1 east, -1 west) and its row. */
export interface PierGeom {
  readonly n: number;
  readonly side: 1 | -1;
  readonly y: number;
}

/** A sac: its centre and radius, and when it breathes (a share of its breath). */
export interface SacGeom {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly phase: number;
}

export const PROCESSION_WATCH = Object.freeze({
  sprite: 'station.choir.procession-watch-port',
  /** The lantern hall (meridian-pale), its window ring and the humstone heart. */
  hall: { r: 62, windows: 50, heart: 15 },
  /** The docking ring round the hall (the station's main collision circle is its outer edge). */
  ring: { inner: 88, outer: 100 },
  sacs: [
    { x: -146, y: -176, r: 48, phase: 0 },
    { x: 146, y: -176, r: 48, phase: 0.3 },
    { x: -162, y: 160, r: 40, phase: 0.55 },
    { x: 162, y: 160, r: 40, phase: 0.8 },
  ] as readonly SacGeom[],
  /** The singing mast: its foot on the ring, its tip; three pairs of horn resonators; the fan's root; the lamp. */
  mast: { y0: -100, y1: -236, horns: [-134, -162, -190] as readonly number[], fan: -212, lamp: -240 },
  /** Six piers, numbered clockwise from the north-east: their tips, the berth and the mouth (east; west mirrored). */
  piers: [
    { n: 1, side: 1, y: -76 },
    { n: 2, side: 1, y: 0 },
    { n: 3, side: 1, y: 76 },
    { n: 4, side: -1, y: 76 },
    { n: 5, side: -1, y: 0 },
    { n: 6, side: -1, y: -76 },
  ] as readonly PierGeom[],
  pier: { tip: 118, berth: 164, mouth: 236, half: 4 },
  /** The procession pier south of the ring, and the heavies' places along it. */
  procession: { half: 5, y0: 100, y1: 292 },
  first: { berth: 'berth.procession-watch.first-in-line', name: 'First in Line', x: -62, y: 190, mouthY: 350 },
  second: { berth: 'berth.procession-watch.second-in-line', name: 'Second in Line', x: 62, y: 248, mouthY: 404 },
  /** The Long Line: the capital rides north of the north-east sac, nose to it, its tether made fast at the sac's crown. */
  line: { berth: 'berth.procession-watch.long-line', name: 'The Long Line', x: 196, y: -380, mouthY: -490, fast: [176, -214] as Offset },
  /** The comet-watch telescope: its boom from the ring, and the turning scope's pivot. */
  telescope: { root: [70, 71] as Offset, at: [104, 108] as Offset, length: 26 },
});

const PW = PROCESSION_WATCH;

/** A pier's berth in content: off its tip, nose in toward the hall; its mouth further out. */
export function pierBerth(p: PierGeom): { id: string; name: string; x: number; y: number; heading: number; mouthX: number; mouthY: number } {
  return { id: `berth.procession-watch.pier-${p.n}`, name: `Pier ${p.n}`, x: p.side * PW.pier.berth, y: p.y, heading: p.side > 0 ? -Math.PI / 2 : Math.PI / 2, mouthX: p.side * PW.pier.mouth, mouthY: p.y };
}

/** Where a pier's stub meets the ring (x, east side; the ring's outer edge at its row). */
export const pierRoot = (y: number): number => Math.floor(Math.sqrt(PW.ring.outer * PW.ring.outer - y * y)) - 2;

/** A circle of the hull (station-local), as content holds it. */
export interface HullCircle {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

/** Circles from `r0` to `r1` out along the ray to (x, y), `n` of them, radius `r` (a strut). */
function strut(x: number, y: number, r0: number, r1: number, n: number, r: number): HullCircle[] {
  const d = Math.hypot(x, y);
  return Array.from({ length: n }, (_, i) => {
    const at = r0 + ((r1 - r0) * (i + 1)) / (n + 1);
    return { x: Math.round((x / d) * at), y: Math.round((y / d) * at), r };
  });
}

/**
 * Procession Watch's hull past the ring (content's `hull`; the ring is the main circle, `collisionRadius`): the sacs
 * and their struts, the mast with its horns, fan and lamp, the pier stubs, the procession pier and the telescope.
 */
export const PROCESSION_WATCH_HULL: readonly HullCircle[] = (() => {
  const out: HullCircle[] = [];
  // Thirty circles (content holds at most 32): a sac and one at its strut's middle; the mast's foot, horns, fan and
  // lamp; each pier stub at its tip; the procession pier every 24; the telescope.
  for (const s of PW.sacs) {
    out.push({ x: s.x, y: s.y, r: s.r });
    out.push(...strut(s.x, s.y, PW.ring.outer, Math.hypot(s.x, s.y) - s.r, 1, 5));
  }
  out.push({ x: 0, y: -112, r: 8 });
  for (const y of PW.mast.horns) out.push({ x: 0, y, r: 12 });
  out.push({ x: 0, y: PW.mast.fan, r: 10 }, { x: 0, y: PW.mast.lamp + 4, r: 8 });
  for (const p of PW.piers) out.push({ x: p.side * (PW.pier.tip - 10), y: p.y, r: 10 });
  for (let y = PW.procession.y0 + 12; y <= PW.procession.y1; y += 24) out.push({ x: 0, y, r: PW.procession.half });
  out.push({ x: PW.telescope.at[0], y: PW.telescope.at[1], r: 10 });
  return out;
})();

/** The ring's outer edge (the main collision circle) and the dock reach (past the Long Line's mouth). */
export const PROCESSION_WATCH_DOCK = { collisionRadius: PW.ring.outer, dockRadius: 536 } as const;

/** Colours (art/style/palette.json): ool-mist, nimbri-plume, the cyan of tessel-trace, coolant-teal. */
const MIST = [0x7c6b98, 0xb29cc4, 0xe0cbe2, 0xfff1f4] as const;
const PLUME = [0x963a3e, 0xce6a4a, 0xefa869, 0xfbe3b0] as const;
const CYAN = 0x9ee6f5;
const TEAL = 0x74c5b3;
const SIGIL = 0xf2ffff;
const AMBER = 0xe2ad58;
const NIMBRI = 0x5a2130;

const run = (x0: number, y0: number, x1: number, y1: number, n: number): Offset[] => Array.from({ length: n }, (_, i) => [Math.round(x0 + ((x1 - x0) * i) / (n - 1)), Math.round(y0 + ((y1 - y0) * i) / (n - 1))] as Offset);

/** The Long Line's chase: up the north-east sac's harness strut, then across the sac to the bollard on its crown. */
function lineChase(): Offset[] {
  const sac = PW.sacs[1]!;
  const d = Math.hypot(sac.x, sac.y);
  const [ux, uy] = [sac.x / d, sac.y / d];
  const end: Offset = [ux * (d - sac.r), uy * (d - sac.r)];
  const fast = PW.line.fast;
  return [
    ...[110, 140, 170].map((r) => [Math.round(ux * r), Math.round(uy * r)] as Offset),
    ...[0.35, 0.7].map((t) => [Math.round(end[0] + (fast[0] - end[0]) * t), Math.round(end[1] + (fast[1] - end[1]) * t)] as Offset),
  ];
}

/** Procession Watch's moving parts (each with its job: docs/design/stations/station-looks-2026-12.md §4.8). */
export const PROCESSION_WATCH_KIT: StationKit = (() => {
  const clamp = 'station.union.dock-nine-port.clamp';
  const F = PW.first;
  const S = PW.second;
  const L = PW.line;
  const ph = PW.procession.half;
  return {
    sprite: PW.sprite,
    roof: null,
    doors: [],
    clamps: [
      // Each pier's tip holds the nose; the procession pier holds a heavy by its flank, two clamps each.
      ...PW.piers.map((p) => ({ berth: pierBerth(p).id, sprite: clamp, at: [p.side * (PW.pier.tip + 1), p.y] as Offset, dir: p.side * (Math.PI / 2), rest: 2, reach: 12 })),
      ...[-40, 40].map((d) => ({ berth: F.berth, sprite: clamp, at: [-ph - 1, F.y + d] as Offset, dir: -Math.PI / 2, rest: 2, reach: 8 })),
      ...[-40, 40].map((d) => ({ berth: S.berth, sprite: clamp, at: [ph + 1, S.y + d] as Offset, dir: Math.PI / 2, rest: 2, reach: 8 })),
    ],
    chases: [
      // Out along each pier from the ring to its tip; down the procession pier to each place; up the north-east sac's
      // strut and over its crown for the Long Line.
      ...PW.piers.map((p) => ({ berth: pierBerth(p).id, lamps: run(p.side * (pierRoot(p.y) + 3), p.y + 3, p.side * (PW.pier.tip - 4), p.y + 3, 4) })),
      { berth: F.berth, lamps: run(-ph + 1, 112, -ph + 1, F.y - 30, 4) },
      { berth: S.berth, lamps: run(ph - 2, 112, ph - 2, S.y - 30, 5) },
      { berth: L.berth, lamps: lineChase() },
    ],
    cranes: [],
    radars: [],
    lamps: [
      // The mast's cyan lamp sings its headings in notes (the song is the fan's: see `fans`).
      { at: [0, PW.mast.lamp] as Offset, seconds: 8, lit: 1, phase: 0, colour: CYAN, pattern: '1101011101000000' },
      // Each pier's flight sigil lights as a ship passes it (the Choir blesses the pier it uses).
      ...PW.piers.map((p) => ({ at: [p.side * (PW.pier.tip - 10), p.y - 8] as Offset, seconds: 1, lit: 1, phase: 0, colour: SIGIL, berth: pierBerth(p).id, onlyInUse: true })),
      { at: [-ph - 8, F.y - 70] as Offset, seconds: 1, lit: 1, phase: 0, colour: SIGIL, berth: F.berth, onlyInUse: true },
      { at: [ph + 8, S.y - 70] as Offset, seconds: 1, lit: 1, phase: 0, colour: SIGIL, berth: S.berth, onlyInUse: true },
      { at: L.fast, seconds: 1, lit: 1, phase: 0, colour: SIGIL, berth: L.berth, onlyInUse: true },
      // Soft teal lamps at each sac's harness ring, slow, out of step (they breathe with it); the pier's end, amber.
      ...PW.sacs.map((s, i) => ({ at: [s.x + Math.sign(-s.x) * Math.round(s.r * 0.55), s.y + Math.sign(-s.y) * Math.round(s.r * 0.55)] as Offset, seconds: 5.2, lit: 0.5, phase: s.phase, colour: TEAL, count: i % 2 === 0 ? 1 : 2 })),
      { at: [0, PW.procession.y1 - 3] as Offset, seconds: 2.6, lit: 0.3, phase: 0.4, colour: AMBER },
    ],
    // The sacs trim the hall in the comet's outflow, each a little out of step.
    breaths: PW.sacs.map((s) => ({ at: [s.x, s.y] as Offset, r: s.r, seconds: 6.5, phase: s.phase })),
    // Ribbon vanes trail from the lower sacs and lean with the tail (it blows from the north-east here).
    ribbons: PW.sacs
      .filter((s) => s.y > 0)
      .flatMap((s, i) => [-12, 10].map((dx, j) => ({ from: [s.x + dx, s.y + s.r - 2] as Offset, dir: Math.PI + 0.22, length: 64 + j * 14, amp: 3, seconds: 4.4 + j * 0.7, phase: i * 0.37 + j * 0.21, colours: MIST }))),
    // The feather vanes fan open while the mast sings and fold between songs.
    fans: [{ at: [0, PW.mast.fan] as Offset, vanes: 7, length: 26, folded: 0.18, open: 0.95, seconds: 8, sing: 0.625, colours: PLUME }],
    // Nimbri cross the hall's windows.
    walkers: [{ at: [0, 0] as Offset, r: PW.hall.windows, count: 5, seconds: 34, colour: NIMBRI }],
    // The telescope follows the comet: slow steps across the north-east sky, where the Procession's head lies.
    dishes: [{ sprite: `${PW.sprite}.telescope`, at: PW.telescope.at, seconds: 14, aims: [[600, -260], [620, -200], [640, -150], [620, -200]] as readonly Offset[] }],
    // The Long Line: a tether from the sac's crown to the capital's nose.
    lines: [{ berth: L.berth, at: L.fast }],
    // The procession: three Choir craft come up from the south one behind the other, round the west sac, and each
    // peels off to wait off a west pier; a beacon tender runs out to the north under the mast and back.
    work: [
      ...(['hull.ool.jellyjar', 'hull.nimbri.rookery', 'hull.ool.jellyjar'] as const).map((sprite, i) => ({ sprite, pts: [[0, 640], [-40, 450], [-200, 340], [-300, 180], [-300, 110 - i * 76], [-310, 76 - i * 76]] as readonly Offset[], seconds: 64, offset: i * 0.035 })),
      { sprite: 'hull.eidu.thread', pts: [[-40, -300], [-60, -420], [0, -480], [50, -420], [40, -300]] as readonly Offset[], seconds: 30, offset: 0.3 },
    ],
    moored: { berth: S.berth, sprite: 'hull.glubbi.hearth' },
  };
})();
