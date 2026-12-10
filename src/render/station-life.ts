import { FOUNDRY_KIT } from './foundry-port.ts';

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
 * Parts a kit may add (M7-STATION-02, first used by the Foundry Exchange, src/render/foundry-port.ts):
 * - **Claws:** three-fingered Klykk claws on a boom, drawn as pixels: open as a ship comes, closed on its hull (or on
 *   the rock it hands over) while it locks and is moored, folded back otherwise.
 * - **Tugs:** small craft parked on pads that meet a ship on its line-up into a hangar or bay and push it in.
 * - **Furnace:** a glow that pours every so often (an overlay sprite and sparks), counted on a tally board.
 * - **Conveyor:** chunks of ore running along a belt, many after a delivery.
 * - **Lamps in counts:** a lamp may blink in bursts (`count`) and burn steady while its berth is in use.
 * Reduce motion: claws snap, tugs stay parked, no pour, no sparks, no chunks; the tally shows a still number.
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
  /** The ram's metal (M7-STATION-02: Klykk brass); steel when unset. */
  readonly ram?: 'steel' | 'brass';
}

export interface ChasePart {
  readonly berth: string;
  /** Lamps in the order the chase runs: the last is nearest the berth. */
  readonly lamps: readonly Offset[];
}

export interface CranePart {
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
  /** Blinks this many times inside the lit share (Klykk count in threes); 1 or unset: one blink. */
  readonly count?: number;
  /** The berth it watches: steady while a ship is cleared for, coming into or moored in it. */
  readonly berth?: string;
}

/** A three-fingered claw (M7-STATION-02): a boom out of its mount, a hub and three jointed fingers, drawn as pixels. */
export interface ClawPart {
  readonly berth: string;
  /** The boom's mount, and the way it reaches (radians, 0 = north, clockwise). */
  readonly at: Offset;
  readonly dir: number;
  /** How far the hub sits from the mount folded back, and the most the boom reaches. */
  readonly rest: number;
  readonly reach: number;
  /** A finger's length, root to tip. */
  readonly finger: number;
  /** What it closes on: the moored ship's hull, or the rock the ship hands over (`rock` in the cues). */
  readonly grips: 'hull' | 'rock';
}

/** Tugs (M7-STATION-02): one per pad, parked there, nose north. */
export interface TugPart {
  readonly sprite: string;
  readonly pads: readonly Offset[];
}

/** A furnace that pours (the overlay sprite over its glow) for `pour` seconds every `seconds`. */
export interface FurnacePart {
  readonly sprite: string;
  readonly at: Offset;
  readonly seconds: number;
  readonly pour: number;
}

/** A tally board: marks in threes in its plate (inner bounds), starting from `base`. */
export interface TallyPart {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  readonly base: number;
}

/** A conveyor belt: chunks run from `from` to `to` in `seconds`. */
export interface ConveyorPart {
  readonly from: Offset;
  readonly to: Offset;
  readonly seconds: number;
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
  readonly claws?: readonly ClawPart[];
  readonly tugs?: TugPart;
  readonly furnace?: FurnacePart;
  readonly tally?: TallyPart;
  readonly conveyor?: ConveyorPart;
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

export const STATION_KITS: Readonly<Record<string, StationKit>> = Object.freeze({ [DOCK_NINE_KIT.sprite]: DOCK_NINE_KIT, [FOUNDRY_KIT.sprite]: FOUNDRY_KIT });

/** Every sprite a kit draws (the content check and the atlas test list them). */
export function kitSprites(kit: StationKit): string[] {
  const extra = [...(kit.tugs ? [kit.tugs.sprite] : []), ...(kit.furnace ? [kit.furnace.sprite] : [])];
  return [kit.sprite, ...(kit.roof ? [kit.roof.sprite] : []), ...new Set([...kit.doors.map((d) => d.sprite), ...kit.clamps.map((c) => c.sprite), ...kit.cranes.flatMap((c) => [c.bridge, c.trolley, c.box]), ...kit.radars.map((r) => r.sprite), ...extra])];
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
  /** Claw reach (to the hub) each berth's moored or locking ship needs, by berth; a rock claw's need is in `rock`. */
  readonly clawNeed: ReadonlyMap<string, number>;
  /** The rock the player's ship holds at its berth (station-local centre and radius), for a claw that grips rocks. */
  readonly rock: { readonly berth: string; readonly x: number; readonly y: number; readonly r: number } | null;
  readonly still: boolean;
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

/** Whether a lamp is lit at time t (still: lit). A counting lamp blinks `count` times inside its lit share. */
export function lampLit(lamp: LampPart, t: number, still: boolean): boolean {
  if (still) return true;
  const u = (((t / lamp.seconds + lamp.phase) % 1) + 1) % 1;
  if (u >= lamp.lit) return false;
  const n = lamp.count ?? 1;
  return n <= 1 || Math.floor((u / lamp.lit) * (2 * n - 1)) % 2 === 0;
}

/** Whether a lamp burns now: steady while its berth is in use, else as `lampLit`. */
export function lampOn(lamp: LampPart, cues: StationCues): boolean {
  if (lamp.berth !== undefined && (cues.cleared.has(lamp.berth) || cues.moored.has(lamp.berth) || cues.approaching.has(lamp.berth))) return true;
  return lampLit(lamp, cues.t, cues.still);
}

/** Where a claw wants to be: hub distance from its mount, openness 0 (closed) to 1 (open), and the rock it closes on. */
export function clawWanted(claw: ClawPart, cues: StationCues): { reach: number; open: number; grip: number | null } {
  const near = cues.approaching.get(claw.berth);
  const locking = cues.moored.has(claw.berth) || (near ?? 0) >= 0.98;
  if (claw.grips === 'rock') {
    const rock = cues.rock !== null && cues.rock.berth === claw.berth ? cues.rock : null;
    if (rock !== null && locking) {
      const ux = Math.sin(claw.dir);
      const uy = -Math.cos(claw.dir);
      const to = (rock.x - claw.at[0]) * ux + (rock.y - claw.at[1]) * uy;
      return { reach: Math.max(claw.rest, Math.min(claw.reach, to - rock.r * 0.55)), open: 0, grip: rock.r };
    }
    if (rock !== null && near !== undefined && near > 0.35) return { reach: claw.rest, open: 1, grip: null };
    return { reach: claw.rest, open: 0, grip: null };
  }
  const need = cues.clawNeed.get(claw.berth);
  if (locking && need !== undefined) return { reach: Math.max(claw.rest, Math.min(claw.reach, need)), open: 0, grip: null };
  if (near !== undefined && near > 0.35) return { reach: claw.rest, open: 1, grip: null };
  return { reach: claw.rest, open: 0, grip: null };
}

/**
 * A claw's fingers as polylines (root, knuckle, tip) from a hub `reach` out of the mount, station-local: the middle
 * finger along the boom, the outer two spread `open` (0 closed, 1 open), curling in as they close. Closed on a rock of
 * radius `grip`, the outer fingers spread round it and their tips curl onto its far side.
 */
export function clawFingers(claw: ClawPart, reach: number, open: number, grip: number | null): { hub: Offset; fingers: readonly (readonly Offset[])[] } {
  const hx = claw.at[0] + Math.sin(claw.dir) * reach;
  const hy = claw.at[1] - Math.cos(claw.dir) * reach;
  const f = claw.finger;
  const fingers = [-1, 0, 1].map((side) => {
    const spread = grip !== null ? Math.min(1.1, Math.asin(Math.min(1, grip / f)) * 1.1) : 0.25 + open * 0.75;
    const curl = grip !== null ? 1.15 : 0.95 - open * 0.75;
    const a0 = claw.dir + side * spread;
    const a1 = a0 - side * curl;
    const len0 = side === 0 ? f * 0.5 : f * 0.55;
    const len1 = side === 0 ? f * (grip !== null ? 0.2 : 0.35) : f * 0.45;
    const kx = hx + Math.sin(a0) * len0;
    const ky = hy - Math.cos(a0) * len0;
    return [[hx, hy], [kx, ky], [kx + Math.sin(a1) * len1, ky - Math.cos(a1) * len1]] as Offset[];
  });
  return { hub: [hx, hy], fingers };
}

/** The player's ship at a station for the tugs: where it is (world), its heading and size, and its berth's kind. */
export interface TugTarget {
  readonly x: number;
  readonly y: number;
  readonly heading: number;
}

/**
 * Where each tug wants to be now (world units): on the player's hull, pushing, from the line-up (past a third of it)
 * through the lock into a hangar or bay; else parked on its pad, nose north. Capitals get none (a claw takes them).
 * Reduce motion: always parked.
 */
export function tugTargets(tugs: TugPart, station: { readonly x: number; readonly y: number }, player: PlayerAtStation | null, berthKind: string | null, still: boolean): { readonly targets: readonly TugTarget[]; readonly pushing: boolean } {
  const parked = tugs.pads.map(([px, py]) => ({ x: station.x + px, y: station.y + py, heading: 0 }));
  const pushing = !still && player !== null && player.kind === 'dock' && player.at !== undefined && (berthKind === 'hangar' || berthKind === 'bay') && ((player.phase === 'lineup' && player.u > 0.35) || player.phase === 'enter' || player.phase === 'lock');
  if (!pushing || player === null || player.at === undefined) return { targets: parked, pushing: false };
  const [sx, sy] = player.at;
  const h = player.heading;
  const fx = Math.sin(h);
  const fy = -Math.cos(h);
  const rx = Math.cos(h);
  const ry = Math.sin(h);
  const halfW = player.size[0] / 2;
  const halfL = player.size[1] / 2;
  const headingTo = (vx: number, vy: number): number => Math.atan2(vx, -vy);
  // One at the stern pushing ahead, one at each flank, a little aft, pushing in.
  const contacts = [
    { x: sx - fx * (halfL + 8), y: sy - fy * (halfL + 8), heading: h },
    { x: sx + rx * (halfW + 8) - fx * halfL * 0.3, y: sy + ry * (halfW + 8) - fy * halfL * 0.3, heading: headingTo(-rx, -ry) },
    { x: sx - rx * (halfW + 8) - fx * halfL * 0.3, y: sy - ry * (halfW + 8) - fy * halfL * 0.3, heading: headingTo(rx, ry) },
  ];
  return { targets: tugs.pads.map((_, i) => contacts[i % contacts.length]!), pushing: true };
}

/** How bright the furnace's pour is at time t (0 none, 1 full): up fast, held, down slow. Still: none. */
export function pourLevel(furnace: FurnacePart, t: number, still: boolean): number {
  if (still) return 0;
  const k = ((t % furnace.seconds) + furnace.seconds) % furnace.seconds;
  if (k >= furnace.pour) return 0;
  const u = k / furnace.pour;
  return u < 0.15 ? u / 0.15 : u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4;
}

/** Pours finished by time t (the tally counts them). */
export function poursBy(furnace: FurnacePart, t: number): number {
  return Math.max(0, Math.floor((t - furnace.pour) / furnace.seconds) + 1);
}

/** Sparks thrown off a pour at time t: up to eight whole-pixel points round the furnace (station-local), none still. */
export function pourSparks(furnace: FurnacePart, t: number, still: boolean, radius: number): Offset[] {
  if (still || pourLevel(furnace, t, false) === 0) return [];
  const k = ((t % furnace.seconds) + furnace.seconds) % furnace.seconds;
  const out: Offset[] = [];
  for (let i = 0; i < 8; i++) {
    // Each spark leaves the rim on its own bearing at its own moment and flies out for 0.6 s.
    const born = (i * 0.37) % (furnace.pour * 0.8);
    const age = k - born;
    if (age < 0 || age > 0.6) continue;
    const a = i * 2.39996 + Math.floor(t / furnace.seconds) * 1.3;
    const d = radius + age * 40;
    out.push([Math.round(furnace.at[0] + Math.cos(a) * d), Math.round(furnace.at[1] + Math.sin(a) * d)]);
  }
  return out;
}

/** The tally's marks (station-local rectangles x, y, w, h): `count` marks in threes, row by row, wiped when full. */
export function tallyMarks(tally: TallyPart, count: number): [number, number, number, number][] {
  const perRow = Math.floor((tally.x1 - tally.x0 - 1) / 7) * 3;
  const rows = Math.floor((tally.y1 - tally.y0 + 1) / 4);
  const n = ((count % (perRow * rows)) + perRow * rows) % (perRow * rows);
  const out: [number, number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / perRow);
    const j = i % perRow;
    out.push([tally.x0 + 1 + Math.floor(j / 3) * 7 + (j % 3) * 2, tally.y0 + 1 + row * 4, 1, 3]);
  }
  return out;
}

/**
 * Chunks on the belt at time t (station-local whole pixels): one every four seconds as the exchange works, one every
 * half second for eight seconds after a delivery reached the crusher at `rushFrom`. Still: none.
 */
export function conveyorChunks(belt: ConveyorPart, t: number, still: boolean, rushFrom: number | null): Offset[] {
  if (still) return [];
  const out: Offset[] = [];
  const place = (born: number): void => {
    const u = (t - born) / belt.seconds;
    if (u < 0 || u > 1) return;
    out.push([Math.round(belt.from[0] + (belt.to[0] - belt.from[0]) * u), Math.round(belt.from[1] + (belt.to[1] - belt.from[1]) * u)]);
  };
  for (let k = Math.floor((t - belt.seconds) / 4); k <= Math.floor(t / 4); k++) place(k * 4);
  if (rushFrom !== null) for (let k = 0; k < 16; k++) place(rushFrom + k * 0.5);
  return out;
}

/**
 * The Hopper's intake after a rock is handed over (`ms` since the ship let go of it): the claw holds it, draws it back
 * to the crusher's mouth, the crusher bites it down (frames large, medium, small) and it is gone; the belt fills at
 * `chunks`, and the furnace pours at `pour`. Under Reduce motion it is gone at once.
 */
export const INTAKE = Object.freeze({ holdMs: 900, drawMs: 1500, biteMs: 900, chunksMs: 3300, pourMs: 7000 });
export function intakePose(ms: number, still: boolean): { readonly draw: number; readonly bite: number; readonly gone: boolean } {
  if (still) return { draw: 1, bite: 3, gone: true };
  const draw = Math.max(0, Math.min(1, (ms - INTAKE.holdMs) / INTAKE.drawMs));
  const b = (ms - INTAKE.holdMs - INTAKE.drawMs) / INTAKE.biteMs;
  const bite = b < 0 ? 0 : Math.min(3, Math.floor(b * 3) + 1);
  return { draw: draw * draw * (3 - 2 * draw), bite, gone: bite >= 3 };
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
  /** Where the ship is now (world), for the tugs that push it (M7-STATION-02). */
  readonly at?: Offset;
  /** The rock it holds in its jaws (world centre and radius), for a claw that takes rocks. */
  readonly rock?: { readonly x: number; readonly y: number; readonly r: number };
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
): StationCues {
  const approaching = new Map<string, number>();
  const mooredSet = new Set<string>();
  const cleared = new Set<string>();
  const clampNeed = new Map<string, number>();
  const clawNeed = new Map<string, number>();
  let rock: StationCues['rock'] = null;
  const reachTo = (part: { readonly at: Offset; readonly dir: number } | undefined, berth: CueBerth, heading: number, size: readonly [number, number]): number | undefined => {
    if (!part) return undefined;
    const ux = Math.sin(part.dir);
    const uy = -Math.cos(part.dir);
    const to = (berth.x - part.at[0]) * ux + (berth.y - part.at[1]) * uy;
    return to - halfExtent(size, heading, part.dir);
  };
  const need = (berth: CueBerth, heading: number, size: readonly [number, number]): void => {
    const n = reachTo(kit.clamps.find((c) => c.berth === berth.id), berth, heading, size);
    if (n !== undefined) clampNeed.set(berth.id, n);
    const w = reachTo(kit.claws?.find((c) => c.berth === berth.id && c.grips === 'hull'), berth, heading, size);
    if (w !== undefined) clawNeed.set(berth.id, w);
  };
  for (const m of moored) {
    const b = station.berths.find((x) => x.id === m.berth);
    if (!b) continue;
    mooredSet.add(b.id);
    need(b, m.heading, m.size);
  }
  if (player !== null && player.berth !== null) {
    const b = station.berths.find((x) => x.id === player.berth);
    if (b) {
      need(b, player.heading, player.size);
      if (player.rock !== undefined) rock = { berth: b.id, x: player.rock.x - station.x, y: player.rock.y - station.y, r: player.rock.r };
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
  return { t, approaching, moored: mooredSet, cleared, clampNeed, clawNeed, rock, still };
}
