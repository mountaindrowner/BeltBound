import { CROSSING_CUSTOMS_KIT } from './ports/crossing-customs.ts';
import { CROWN_WATCH_KIT } from './ports/crown-watch.ts';

/**
 * Station life (M7-STATION-PILOT): the moving parts of a station, each moving for a reason (owner, 2026-12-10: "dynamic,
 * practical, logical things ... not JPEGs that just are dragged"). Render only and pure: given the time, where the
 * player's ship and the traffic are, and whether a docking sequence runs, it says where each part is. The flight scene
 * draws them (src/render/flight-scene.ts). Nothing here is game state.
 *
 * A kit belongs to a station sprite; a station drawn with a sprite that has no kit is still, as before. Each part names
 * the berth (content id) it serves, so the doors open and the lights chase for the berth a ship is assigned.
 *
 * - **Roof:** the hangar roof is drawn over the ships, so a ship flying into a hangar mouth goes in under it.
 * - **Doors:** a roller door per hangar mouth, rolled up into the roof while a ship is close to its mouth or in it.
 * - **Clamps:** arms on a bay or pier that reach out to the moored hull and lock while a ship is berthed or locking in,
 *   and draw back as it leaves.
 * - **Guide lights:** a chase of lamps that runs toward the berth a ship has been given, from the moment it is cleared.
 * - **Crane:** a gantry crane runs along the cargo yard, its trolley lifting a container from one stack to the other.
 * - **Radar:** the traffic radar turns, a full turn every few seconds.
 * - **Beacon:** the mast's lamp blinks; the hangar lips' lamps blink in turn.
 *
 * Reduce motion: everything holds a still pose (doors and clamps snap to where they should be, no chase, no turning, the
 * beacon lit, the crane parked).
 *
 * More parts (M7-STATION-01, Crown Watch and Crossing Customs; each optional on a kit):
 * - **Shows:** a fixed layer drawn while a state mark holds (Crown Watch's shelves, full once the supply line is done).
 * - **Slits:** lamps along a wall that light where the player's hull is beside them (customs reads it section by section).
 * - **Scan bar:** a bar across a berth that sweeps the hull nose to tail as it comes in, with a length bracket and the
 *   length read out.
 * - **Curtain:** a ward across a lane's far end, up until the scan clears, down while the ship is in or leaving.
 * - **Boom:** a carriage on a rail that runs along a moored hull (a capital is scanned from outside).
 * - **Hoses:** fuel hoses that swing from a tank to a moored hull's side and draw back when it leaves.
 * - Lamps may blink a pattern, light only for the player, or show only while a mark holds; a crane may work only while
 *   one holds. A kit may name its own work craft and the hull moored at it (src/render/station-traffic.ts).
 * A mark is a mission id (done) or a flag key (set), read from the game state (`markHolds`); render never writes it.
 * Reduce motion: shows and lamps as the marks say, slits all lit, the bracket without the sweep, the curtain where it
 * should be, the boom and hoses parked or snapped.
 */

/** A point as an offset from the station's centre, world units (logical pixels at 1x). */
export type Offset = readonly [number, number];

export interface DoorPart {
  readonly berth: string;
  readonly sprite: string;
  /** Where the door's pivot (its top-left pixel corner) sits when shut. */
  readonly at: Offset;
  /** It rolls up this far toward the roof (negative y) to open. */
  readonly travel: number;
  /** Width and height of the doorway it closes (its sprite's size). */
  readonly size: Offset;
}

export interface ClampPart {
  readonly berth: string;
  readonly sprite: string;
  /** Where the clamp's ram leaves its mount. */
  readonly at: Offset;
  /** The way it reaches (radians, 0 = north, clockwise). */
  readonly dir: number;
  /** How far the head sits from the mount drawn back, and the most it can reach. */
  readonly rest: number;
  readonly reach: number;
}

export interface ChasePart {
  readonly berth: string;
  /** Lamps in the order the chase runs: the last is nearest the berth. */
  readonly lamps: readonly Offset[];
}

export interface CranePart {
  /** Works only while this mark holds (M7-STATION-01); parked otherwise. */
  readonly when?: string;
  readonly bridge: string;
  readonly trolley: string;
  readonly box: string;
  /** The bridge's pivot runs along x between these, at this y. */
  readonly fromX: number;
  readonly toX: number;
  readonly y: number;
  /** The trolley's pivot runs along the bridge between these y. */
  readonly topY: number;
  readonly bottomY: number;
  /** Seconds for one round trip (fetch, carry, set down, return). */
  readonly seconds: number;
}

export interface RadarPart {
  readonly sprite: string;
  readonly at: Offset;
  /** Seconds a turn. */
  readonly seconds: number;
}

export interface LampPart {
  readonly at: Offset;
  /** Seconds a blink cycle, and the share of it the lamp is lit; `phase` 0..1 offsets it. */
  readonly seconds: number;
  readonly lit: number;
  readonly phase: number;
  readonly colour: number;
  /** Blink this pattern over the cycle instead ('1' lit, '0' dark, one step each; M7-STATION-01). */
  readonly pattern?: string;
  /** Only while this mark holds, or does not (a mission id done or a flag set; `markHolds`). */
  readonly when?: string;
  readonly unless?: string;
  /** Only while the player's ship is docking, moored or leaving here (a window lights for you). */
  readonly forPlayer?: boolean;
}

/** A fixed layer shown while a mark holds, or does not (M7-STATION-01). */
export interface ShowPart {
  readonly sprite: string;
  /** Where its pivot sits. */
  readonly at: Offset;
  readonly when?: string;
  readonly unless?: string;
  /** Only while the player's ship is docking, moored or leaving here. */
  readonly forPlayer?: boolean;
}

/** Lamps along a wall that light where the player's hull is beside them, measured along x or y (M7-STATION-01). */
export interface SlitPart {
  readonly berth: string;
  readonly lamps: readonly Offset[];
  readonly along: 'x' | 'y';
}

/** A scan bar across a berth (M7-STATION-01): it runs along the berth's heading over the hull, nose to tail. */
export interface ScanPart {
  readonly berth: string;
  /** Half the bar's length, across the berth's heading. */
  readonly half: number;
}

/** A ward across a lane's far end, from one point to the other (M7-STATION-01). */
export interface CurtainPart {
  readonly berth: string;
  readonly from: Offset;
  readonly to: Offset;
}

/** A carriage that runs a rail along a moored hull, from one end to the other and back (M7-STATION-01). */
export interface BoomPart {
  readonly berth: string;
  readonly sprite: string;
  readonly from: Offset;
  readonly to: Offset;
  /** Seconds for one run there and back. */
  readonly seconds: number;
}

/** A hose from a tank that swings to a moored hull's side (M7-STATION-01). */
export interface HosePart {
  readonly berth: string;
  readonly at: Offset;
  /** Its stowed direction (radians, 0 = north, clockwise) and length. */
  readonly rest: number;
  readonly stowed: number;
  /** The longest it reaches. */
  readonly reach: number;
}

/** A work craft's run at a port, there and back (station-local; src/render/station-traffic.ts). */
export interface WorkRun {
  readonly sprite: string;
  readonly pts: readonly Offset[];
  readonly seconds: number;
  readonly offset: number;
}

export interface StationKit {
  readonly sprite: string;
  readonly roof: { readonly sprite: string; readonly at: Offset } | null;
  readonly doors: readonly DoorPart[];
  readonly clamps: readonly ClampPart[];
  readonly chases: readonly ChasePart[];
  readonly cranes: readonly CranePart[];
  readonly radars: readonly RadarPart[];
  readonly lamps: readonly LampPart[];
  /** M7-STATION-01: more parts (see the module note). */
  readonly shows?: readonly ShowPart[];
  readonly slits?: readonly SlitPart[];
  readonly scans?: readonly ScanPart[];
  readonly curtains?: readonly CurtainPart[];
  readonly booms?: readonly BoomPart[];
  readonly hoses?: readonly HosePart[];
  /** Its own work craft (else Dock Nine's), and the hull moored at a berth (else a dredger at its heavy bay; null: none). */
  readonly work?: readonly WorkRun[];
  readonly moored?: { readonly berth: string; readonly sprite: string } | null;
}

/** Dock Nine's geometry (station.union.dock-nine-port), shared by its art generator (tools/art/dock-nine-port.ts). */
export const DOCK_NINE = Object.freeze({
  ring: { inner: 104, outer: 134 },
  hub: 58,
  block: { x0: -106, x1: 106, y0: 118, y1: 217 },
  bays: [
    { berth: 'berth.dock-nine.bay-one', x0: -94, x1: -8 },
    { berth: 'berth.dock-nine.bay-two', x0: 8, x1: 94 },
  ],
  /** The roller doors' rows; the lip (threshold) below them is floor. */
  doorY0: 206,
  doorY1: 212,
  lipY1: 217,
  booms: { y0: 218, y1: 244, xs: [-96, -6, 6, 96] },
  arm: { x0: 134, x1: 258, y0: -46, y1: -28, cab: { x0: 246, x1: 266, y0: -52, y1: -22 }, clamps: [166, 204, 240] },
  pier: { x0: -254, x1: -238, y0: -180, y1: 122, struts: [-64, 52], clamps: [-130, -40, 50] },
  mast: { y0: -232, y1: -128 },
  tanks: { x0: -106, x1: -10, y0: -208, y1: -138, xs: [-84, -58, -32], ys: [-188, -158], r: 12 },
  yard: { x0: 12, x1: 142, y0: -208, y1: -138 },
  radar: [-160, -116] as Offset,
  solar: { x0: 150, x1: 250, y0: -122, y1: -66 },
  radiator: { from: [-100, 100] as Offset, to: [-196, 196] as Offset },
});

const D = DOCK_NINE;
const chaseAlong = (x: number, y0: number, y1: number, step: number): Offset[] => {
  const out: Offset[] = [];
  for (let y = y0; step > 0 ? y <= y1 : y >= y1; y += step) out.push([x, y]);
  return out;
};

/** Dock Nine's moving parts. */
export const DOCK_NINE_KIT: StationKit = {
  sprite: 'station.union.dock-nine-port',
  roof: { sprite: 'station.union.dock-nine-port.roof', at: [D.block.x0, D.block.y0] as Offset },
  doors: D.bays.map((b) => ({ berth: b.berth, sprite: 'station.union.dock-nine-port.door', at: [b.x0, D.doorY0] as Offset, travel: D.doorY1 - D.doorY0 + 2, size: [b.x1 - b.x0, D.doorY1 - D.doorY0 + 1] as Offset })),
  clamps: [
    ...D.arm.clamps.map((x) => ({ berth: 'berth.dock-nine.long-arm', sprite: 'station.union.dock-nine-port.clamp', at: [x, D.arm.y1 + 1] as Offset, dir: Math.PI, rest: 3, reach: 30 })),
    ...D.pier.clamps.map((y) => ({ berth: 'berth.dock-nine.breakwater', sprite: 'station.union.dock-nine-port.clamp', at: [D.pier.x0 - 1, y] as Offset, dir: -Math.PI / 2, rest: 3, reach: 40 })),
  ],
  chases: [
    // Down both booms of each bay, from the tips in to the lip.
    { berth: 'berth.dock-nine.bay-one', lamps: [...chaseAlong(-96, 242, 220, -4)] },
    { berth: 'berth.dock-nine.bay-one', lamps: [...chaseAlong(-6, 242, 220, -4)] },
    { berth: 'berth.dock-nine.bay-two', lamps: [...chaseAlong(6, 242, 220, -4)] },
    { berth: 'berth.dock-nine.bay-two', lamps: [...chaseAlong(96, 242, 220, -4)] },
    // Along the arm's underside from its tip in, and down the pier's face from both ends to the middle.
    { berth: 'berth.dock-nine.long-arm', lamps: Array.from({ length: 19 }, (_, i) => [256 - i * 6, D.arm.y1 + 1] as Offset) },
    { berth: 'berth.dock-nine.breakwater', lamps: chaseAlong(D.pier.x0 - 1, D.pier.y0 + 4, -36, 6) },
    { berth: 'berth.dock-nine.breakwater', lamps: chaseAlong(D.pier.x0 - 1, D.pier.y1 - 4, -24, -6) },
  ],
  cranes: [{ bridge: 'station.union.dock-nine-port.crane', trolley: 'station.union.dock-nine-port.trolley', box: 'station.union.dock-nine-port.box', fromX: D.yard.x0 + 14, toX: D.yard.x1 - 14, y: D.yard.y0 - 3, topY: D.yard.y0 + 6, bottomY: D.yard.y1 - 12, seconds: 22 }],
  radars: [{ sprite: 'station.union.dock-nine-port.radar', at: D.radar, seconds: 6 }],
  lamps: [
    { at: [0, D.mast.y0 - 2], seconds: 1.6, lit: 0.25, phase: 0, colour: 0xef8269 },
    { at: [D.arm.cab.x1 - 2, D.arm.cab.y0 + 2], seconds: 2.1, lit: 0.3, phase: 0.4, colour: 0xef8269 },
    { at: [D.pier.x0 + 8, D.pier.y0 + 2], seconds: 2.4, lit: 0.3, phase: 0.2, colour: 0xef8269 },
    { at: [D.pier.x0 + 8, D.pier.y1 - 3], seconds: 2.4, lit: 0.3, phase: 0.7, colour: 0xef8269 },
    { at: [D.block.x0 + 2, D.lipY1 - 1], seconds: 1.2, lit: 0.5, phase: 0, colour: 0xe2ad58 },
    { at: [D.block.x1 - 3, D.lipY1 - 1], seconds: 1.2, lit: 0.5, phase: 0.5, colour: 0xe2ad58 },
  ],
};

export const STATION_KITS: Readonly<Record<string, StationKit>> = Object.freeze({ [DOCK_NINE_KIT.sprite]: DOCK_NINE_KIT, [CROWN_WATCH_KIT.sprite]: CROWN_WATCH_KIT, [CROSSING_CUSTOMS_KIT.sprite]: CROSSING_CUSTOMS_KIT });

/** Every sprite a kit draws (the content check and the atlas test list them). */
export function kitSprites(kit: StationKit): string[] {
  return [
    kit.sprite,
    ...(kit.roof ? [kit.roof.sprite] : []),
    ...new Set([...kit.doors.map((d) => d.sprite), ...kit.clamps.map((c) => c.sprite), ...kit.cranes.flatMap((c) => [c.bridge, c.trolley, c.box]), ...kit.radars.map((r) => r.sprite), ...(kit.shows ?? []).map((s) => s.sprite), ...(kit.booms ?? []).map((b) => b.sprite)]),
  ];
}

/** Every berth a kit's parts name (a test checks each exists in content). */
export function kitBerths(kit: StationKit): string[] {
  return [...new Set([...kit.doors, ...kit.clamps, ...kit.chases, ...(kit.slits ?? []), ...(kit.scans ?? []), ...(kit.curtains ?? []), ...(kit.booms ?? []), ...(kit.hoses ?? [])].map((p) => p.berth))];
}

/**
 * Whether a state mark holds (M7-STATION-01): a mission id is done, or a flag is set. Read only, from the state the
 * scene already has.
 */
export function markHolds(state: { readonly missions: { readonly completed: readonly string[] }; readonly flags: Readonly<Record<string, boolean>> }, mark: string): boolean {
  return mark.startsWith('mission.') ? state.missions.completed.includes(mark) : state.flags[mark] === true;
}

/** Whether a part shown by marks shows now. */
export function shown(part: { readonly when?: string; readonly unless?: string }, cues: Pick<StationCues, 'holds'>): boolean {
  return (part.when === undefined || cues.holds(part.when)) && (part.unless === undefined || !cues.holds(part.unless));
}

/** What the station's parts answer to this frame. */
export interface StationCues {
  /** Seconds of game time (stops while paused). */
  readonly t: number;
  /** Berths a ship is coming into or leaving, with how far along (0 far, 1 at or in the berth). */
  readonly approaching: ReadonlyMap<string, number>;
  /** Berths a ship is moored in, clamps locked. */
  readonly moored: ReadonlySet<string>;
  /** Berths cleared for the player (the chase runs toward them). */
  readonly cleared: ReadonlySet<string>;
  /** Clamp reach each berth's moored or locking ship needs (world units from the mount to its hull). */
  readonly clampNeed: ReadonlyMap<string, number>;
  /** The size and heading of the hull in each berth that has one (hoses reach its side; M7-STATION-01). */
  readonly hullSize: ReadonlyMap<string, { readonly size: readonly [number, number]; readonly heading: number }>;
  readonly still: boolean;
  /** M7-STATION-01: the player's ship here (station-local), and whether a state mark holds. */
  readonly player: CuePlayer | null;
  readonly holds: (mark: string) => boolean;
}

/** The player's ship at this station as the parts need it (M7-STATION-01): station-local. */
export interface CuePlayer {
  readonly berth: string | null;
  readonly kind: 'dock' | 'undock' | 'docked';
  readonly phase: string | null;
  readonly u: number;
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly size: readonly [number, number];
}

/** Door openness 0 (shut) to 1 (rolled up) a berth wants now. */
export function doorWanted(door: DoorPart, cues: StationCues): number {
  const near = cues.approaching.get(door.berth);
  return near !== undefined && near > 0.35 ? 1 : 0;
}

/** Ease a part toward what it wants at `rate` a second (Reduce motion: at once). */
export function easePart(now: number, want: number, rate: number, dtSeconds: number, still: boolean): number {
  if (still) return want;
  const step = rate * Math.max(0, Math.min(0.1, dtSeconds));
  return now < want ? Math.min(want, now + step) : Math.max(want, now - step);
}

/** How far a clamp reaches now it wants (rest when no ship needs it). */
export function clampWanted(clamp: ClampPart, cues: StationCues): number {
  const need = cues.clampNeed.get(clamp.berth);
  if (need === undefined || !(cues.moored.has(clamp.berth) || (cues.approaching.get(clamp.berth) ?? 0) >= 0.98)) return clamp.rest;
  return Math.max(clamp.rest, Math.min(clamp.reach, need));
}

/** Brightness 0..1 of each lamp of a chase now: a band that runs toward the berth while it is cleared. */
export function chaseLevels(chase: ChasePart, cues: StationCues): number[] {
  const n = chase.lamps.length;
  if (!cues.cleared.has(chase.berth)) return chase.lamps.map(() => 0.25);
  if (cues.still) return chase.lamps.map(() => 1);
  // Three lamps lit at a time, running toward the berth at about 7 lamps a second.
  const head = (cues.t * 7) % (n + 3);
  return chase.lamps.map((_, i) => (i <= head && i > head - 3 ? 1 : 0.25));
}

/** The crane at time t: bridge x, trolley y and whether it carries a box. Still: parked at the start, empty. */
export function cranePose(crane: CranePart, t: number, still: boolean): { x: number; trolleyY: number; carrying: boolean } {
  if (still) return { x: crane.fromX, trolleyY: crane.topY, carrying: false };
  const u = (((t / crane.seconds) % 1) + 1) % 1;
  const span = crane.toX - crane.fromX;
  const smooth = (v: number): number => v * v * (3 - 2 * v);
  // 0-0.1 lift at the first stack, 0.1-0.45 carry across, 0.45-0.55 set down, 0.55-0.9 back empty, 0.9-1 wait.
  if (u < 0.1) return { x: crane.fromX, trolleyY: crane.bottomY + (crane.topY - crane.bottomY) * smooth(u / 0.1), carrying: true };
  if (u < 0.45) return { x: crane.fromX + span * smooth((u - 0.1) / 0.35), trolleyY: crane.topY, carrying: true };
  if (u < 0.55) return { x: crane.toX, trolleyY: crane.topY + (crane.bottomY - crane.topY) * smooth((u - 0.45) / 0.1), carrying: u < 0.5 };
  if (u < 0.9) return { x: crane.toX - span * smooth((u - 0.55) / 0.35), trolleyY: crane.bottomY - (crane.bottomY - crane.topY) * smooth((u - 0.55) / 0.35), carrying: false };
  return { x: crane.fromX, trolleyY: crane.bottomY, carrying: false };
}

/** The radar's heading at time t (still: its rest heading, north). */
export function radarHeading(radar: RadarPart, t: number, still: boolean): number {
  return still ? 0 : ((t / radar.seconds) % 1) * Math.PI * 2;
}

/**
 * Whether a lamp is lit at time t (still: lit). With `cues` (M7-STATION-01): dark while its mark says so, or, for the
 * player's lamp, while the player is not here; a pattern blinks step by step.
 */
export function lampLit(lamp: LampPart, t: number, still: boolean, cues?: Pick<StationCues, 'holds' | 'player'>): boolean {
  if (cues !== undefined && (!shown(lamp, cues) || (lamp.forPlayer === true && cues.player === null))) return false;
  if (still) return true;
  const u = (((t / lamp.seconds + lamp.phase) % 1) + 1) % 1;
  if (lamp.pattern !== undefined && lamp.pattern.length > 0) return lamp.pattern[Math.min(lamp.pattern.length - 1, Math.floor(u * lamp.pattern.length))] === '1';
  return u < lamp.lit;
}

/** Whether a crane works now (M7-STATION-01: some only while a mark holds); parked when not. */
export function craneWorks(crane: CranePart, cues: Pick<StationCues, 'holds'>): boolean {
  return crane.when === undefined || cues.holds(crane.when);
}

/**
 * Brightness 0..1 of each slit now (M7-STATION-01): lit where the player's hull lies beside it, in its berth's lane
 * (coming in, moored or leaving); dim otherwise and in the line-up. Still: all lit while the player is in the lane.
 */
export function slitLevels(slit: SlitPart, cues: StationCues): number[] {
  const p = cues.player;
  if (p === null || p.berth !== slit.berth || (p.kind === 'dock' && p.phase === 'lineup')) return slit.lamps.map(() => 0.2);
  if (cues.still) return slit.lamps.map(() => 1);
  const half = halfExtent(p.size, p.heading, slit.along === 'x' ? Math.PI / 2 : Math.PI);
  const c = slit.along === 'x' ? p.x : p.y;
  return slit.lamps.map(([lx, ly]) => {
    const d = Math.abs((slit.along === 'x' ? lx : ly) - c);
    return d <= half ? 1 : d <= half + 8 ? 0.5 : 0.2;
  });
}

/**
 * The scan bar now (M7-STATION-01), along the berth line from the berth point (+ toward the nose): where the bar is
 * (null: not drawn), and the bracket at the hull's nose and tail with its length in whole metres. The bar runs nose to
 * tail through the enter and the lock and is gone once moored; the bracket stays while the hull is in the berth.
 * Still: the bracket, no bar.
 */
export function scanPose(scan: ScanPart, cues: StationCues): { bar: number | null; nose: number; tail: number; length: number } | null {
  const p = cues.player;
  if (p === null || p.berth !== scan.berth) return null;
  if ((p.kind === 'dock' && p.phase === 'lineup') || (p.kind === 'undock' && p.phase !== 'release')) return null;
  const length = Math.round(p.size[1]);
  const nose = length / 2;
  const tail = -length / 2;
  const s = p.phase === 'enter' ? 0.65 * p.u : p.phase === 'lock' ? 0.65 + 0.35 * p.u : 1;
  return { bar: cues.still || p.kind !== 'dock' || p.phase === 'done' ? null : nose + (tail - nose) * s, nose, tail, length };
}

/** How far down the curtain wants to be, 0 (up, the lane shut) to 1 (down, open): down from the lock on while the player is in its lane, and while leaving. */
export function curtainWanted(curtain: CurtainPart, cues: StationCues): number {
  const p = cues.player;
  if (p === null || p.berth !== curtain.berth) return 0;
  if (p.kind === 'docked') return 1;
  if (p.kind === 'dock') return p.phase === 'lock' || p.phase === 'done' ? 1 : 0;
  return p.phase === 'turn' || p.phase === 'done' ? 0 : 1;
}

/** Whether a berth has a hull in it, or locking in, now. */
function occupied(berth: string, cues: StationCues): boolean {
  return cues.moored.has(berth) || (cues.approaching.get(berth) ?? 0) >= 0.98;
}

/** Where the boom's carriage is, 0 at `from` to 1 at `to` (M7-STATION-01): running while its berth has a hull; parked at `from` otherwise and when still. */
export function boomPose(boom: BoomPart, cues: StationCues): number {
  if (cues.still || !occupied(boom.berth, cues)) return 0;
  const u = (((cues.t / boom.seconds) % 1) + 1) % 1;
  const leg = u < 0.5 ? u * 2 : 2 - u * 2;
  return leg * leg * (3 - 2 * leg);
}

/** The direction and length a hose wants (M7-STATION-01): to the side of the hull in its berth, else stowed. */
export function hoseWanted(hose: HosePart, berth: { readonly x: number; readonly y: number } | undefined, cues: StationCues): { dir: number; length: number } {
  const hull = cues.hullSize.get(hose.berth);
  if (berth === undefined || hull === undefined || !occupied(hose.berth, cues)) return { dir: hose.rest, length: hose.stowed };
  const dx = berth.x - hose.at[0];
  const dy = berth.y - hose.at[1];
  const dir = Math.atan2(dx, -dy);
  return { dir, length: Math.max(hose.stowed, Math.min(hose.reach, Math.hypot(dx, dy) - halfExtent(hull.size, hull.heading, dir))) };
}

/** A berth as the cues need it: content offsets from the station's centre. */
export interface CueBerth {
  readonly id: string;
  readonly kind: string;
  readonly x: number;
  readonly y: number;
  readonly mouthX: number;
  readonly mouthY: number;
}

/** The player's ship as the station sees it this frame. */
export interface PlayerAtStation {
  /** The berth the player's sequence uses or the ship is moored in, or null. */
  readonly berth: string | null;
  /** A docking or undocking sequence (its phase: src/domain/docking.ts DockPhase), moored ('docked'), or null. */
  readonly kind: 'dock' | 'undock' | 'docked' | null;
  readonly phase: string | null;
  readonly u: number;
  /** Heading and the sprite's size (for how far the clamps reach to its hull). */
  readonly heading: number;
  readonly size: readonly [number, number];
  /** Where the ship is in the world (M7-STATION-01: slits and the scan read it); the berth point when left out. */
  readonly x?: number;
  readonly y?: number;
}

/** How far a ship of `size` (a north-facing sprite) at `heading` reaches from its centre the way `dir` points. */
export function halfExtent(size: readonly [number, number], heading: number, dir: number): number {
  const ux = Math.sin(dir);
  const uy = -Math.cos(dir);
  const along = Math.abs(ux * Math.sin(heading) - uy * Math.cos(heading));
  const across = Math.abs(ux * Math.cos(heading) + uy * Math.sin(heading));
  return (along * size[1] + across * size[0]) / 2;
}

/**
 * What a station's parts answer to: the player's sequence (its berth cleared, the door up as it nears the mouth, the
 * clamps reaching for its hull as it locks), traffic at a hangar mouth (the door goes up for it too), and moored
 * traffic (clamps closed on it). `station` is the station's centre in the world; traffic is in world coordinates.
 */
export function stationCues(
  kit: StationKit,
  station: { readonly x: number; readonly y: number; readonly berths: readonly CueBerth[] },
  t: number,
  still: boolean,
  player: PlayerAtStation | null,
  traffic: readonly { readonly x: number; readonly y: number }[],
  moored: readonly { readonly berth: string; readonly heading: number; readonly size: readonly [number, number] }[] = [],
  holds: (mark: string) => boolean = () => false,
): StationCues {
  const approaching = new Map<string, number>();
  const mooredSet = new Set<string>();
  const cleared = new Set<string>();
  const clampNeed = new Map<string, number>();
  const hullSize = new Map<string, { readonly size: readonly [number, number]; readonly heading: number }>();
  let cuePlayer: CuePlayer | null = null;
  const need = (berth: CueBerth, heading: number, size: readonly [number, number]): number | undefined => {
    const clamp = kit.clamps.find((c) => c.berth === berth.id);
    if (!clamp) return undefined;
    const ux = Math.sin(clamp.dir);
    const uy = -Math.cos(clamp.dir);
    const to = (berth.x - clamp.at[0]) * ux + (berth.y - clamp.at[1]) * uy;
    return to - halfExtent(size, heading, clamp.dir);
  };
  for (const m of moored) {
    const b = station.berths.find((x) => x.id === m.berth);
    if (!b) continue;
    mooredSet.add(b.id);
    hullSize.set(b.id, { size: m.size, heading: m.heading });
    const n = need(b, m.heading, m.size);
    if (n !== undefined) clampNeed.set(b.id, n);
  }
  if (player !== null && player.berth !== null) {
    const b = station.berths.find((x) => x.id === player.berth);
    if (b) {
      if (player.kind !== null) cuePlayer = { berth: b.id, kind: player.kind, phase: player.phase, u: player.u, x: (player.x ?? station.x + b.x) - station.x, y: (player.y ?? station.y + b.y) - station.y, heading: player.heading, size: player.size };
      hullSize.set(b.id, { size: player.size, heading: player.heading });
      const n = need(b, player.heading, player.size);
      if (n !== undefined) clampNeed.set(b.id, n);
      if (player.kind === 'docked') mooredSet.add(b.id);
      else if (player.kind === 'dock') {
        if (player.phase === 'lineup') {
          cleared.add(b.id);
          approaching.set(b.id, Math.min(0.97, player.u));
        } else if (player.phase === 'enter') {
          cleared.add(b.id);
          approaching.set(b.id, 0.97);
        } else approaching.set(b.id, 1);
      } else if (player.kind === 'undock') approaching.set(b.id, player.phase === 'turn' || player.phase === 'done' ? 0.2 : player.phase === 'release' ? 1 : 0.97);
    }
  }
  // Traffic at a hangar's mouth or inside the bay: the door goes up for it.
  for (const b of station.berths) {
    if (b.kind !== 'hangar') continue;
    const mx = station.x + b.mouthX;
    const my = station.y + b.mouthY;
    const depth = Math.hypot(b.mouthX - b.x, b.mouthY - b.y);
    for (const s of traffic) {
      if (Math.hypot(s.x - mx, s.y - my) < 90 || Math.hypot(s.x - station.x - b.x, s.y - station.y - b.y) < depth) approaching.set(b.id, Math.max(approaching.get(b.id) ?? 0, 0.9));
    }
  }
  return { t, approaching, moored: mooredSet, cleared, clampNeed, hullSize, still, player: cuePlayer, holds };
}
