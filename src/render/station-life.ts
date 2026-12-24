import { FOUNDRY_KIT } from './ports/foundry-exchange.ts';
import { CROSSING_CUSTOMS_KIT } from './ports/crossing-customs.ts';
import { CROWN_WATCH_KIT } from './ports/crown-watch.ts';
import { FREEPORT_KIT } from './ports/freeport.ts';
import { NINTH_KIT } from './ports/ninth.ts';
import { HELIX_GATE_KIT } from './ports/helix-gate.ts';
import { PROCESSION_WATCH_KIT } from './ports/procession-watch.ts';
import { FARWATCH_LAB_KIT } from './ports/farwatch-lab.ts';
import { CHARTER_RING_KIT } from './ports/charter-ring.ts';
import { DEN_KIT } from './ports/den.ts';
import { GATEWATCH_KIT } from './ports/gatewatch.ts';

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
 * Parts a kit may add (M7-STATION-02, first used by the Foundry Exchange, src/render/ports/foundry-exchange.ts):
 * - **Claws:** three-fingered Klykk claws on a boom, drawn as pixels: open as a ship comes, closed on its hull (or on
 *   the rock it hands over) while it locks and is moored, folded back otherwise.
 * - **Tugs:** small craft parked on pads that meet a ship on its line-up into a hangar or bay and push it in.
 * - **Furnace:** a glow that pours every so often (an overlay sprite and sparks), counted on a tally board.
 * - **Conveyor:** chunks of ore running along a belt, many after a delivery.
 * - **Lamps in counts:** a lamp may blink in bursts (`count`) and burn steady while its berth is in use.
 * Reduce motion: claws snap, tugs stay parked, no pour, no sparks, no chunks; the tally shows a still number.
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
  /** The ram's metal (M7-STATION-02: Klykk brass; M7-STATION-05: `soft`, Farwatch's padded green arm); steel when unset. */
  readonly ram?: 'steel' | 'brass' | 'soft';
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
  /** Blinks this many times inside the lit share (Klykk count in threes); 1 or unset: one blink. */
  readonly count?: number;
  /** The berth it watches: steady while a ship is cleared for, coming into or moored in it. */
  readonly berth?: string;
  /** Blink this pattern over the cycle instead ('1' lit, '0' dark, one step each; M7-STATION-01). */
  readonly pattern?: string;
  /** Only while this mark holds, or does not (a mission id done or a flag set; `markHolds`). */
  readonly when?: string;
  readonly unless?: string;
  /** Only while the player's ship is docking, moored or leaving here (a window lights for you). */
  readonly forPlayer?: boolean;
  /** Dark unless its berth is in use or offered to the player (M7-STATION-03: the Freeport's free-spar lamps). */
  readonly onlyInUse?: boolean;
  /**
   * A welding arc on the hull in this berth (M7-STATION-04, Helix Gate's capital slip): it works only while the player's
   * ship is not using the berth (the moored hull is hidden then), and is dark under Reduce motion (no sparks).
   */
  readonly weld?: string;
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
  readonly claws?: readonly ClawPart[];
  readonly tugs?: TugPart;
  readonly furnace?: FurnacePart;
  readonly tally?: TallyPart;
  readonly conveyor?: ConveyorPart;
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
  /** M7-STATION-03 (the Freeport and the Ninth): more parts (see the note on them below `stationCues`). */
  readonly lines?: readonly LinePart[];
  readonly jibs?: readonly JibPart[];
  readonly dishes?: readonly DishPart[];
  readonly bubbles?: readonly BubblePart[];
  readonly apertures?: readonly AperturePart[];
  /** M7-STATION-05 (Procession Watch and Farwatch Lab): more parts (see the note on them at the end of this module). */
  readonly breaths?: readonly BreathPart[];
  readonly ribbons?: readonly RibbonPart[];
  readonly fans?: readonly FanPart[];
  readonly walkers?: readonly WalkerPart[];
  /** The docking view's aim moved off a berth (station-local units added to the berth point while a sequence runs). */
  readonly dockCamera?: readonly { readonly berth: string; readonly offset: Offset }[];
  /**
   * A gathering the flight view frames while `when` is set and `unless` is not (M8-ENDGAME Z1, Dock Nine's Homecoming
   * party): a station-local box (`x0`..`x1`, `y0`..`y1`) the view widens to hold and centres on while the ship is
   * within `near` of it. Render only; the flags are read.
   */
  readonly gathering?: GatheringPart;
}

/** See `StationKit.gathering`. */
export interface GatheringPart {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  readonly near: number;
  readonly when: string;
  readonly unless: string;
}

/** A mooring line from a spar's tip to the nose of the hull tied up at its berth (M7-STATION-03, the Freeport). */
export interface LinePart {
  readonly berth: string;
  /** The spar's tip, where the line is made fast. */
  readonly at: Offset;
}

/** A salvage crane's jib (M7-STATION-03): it swings a load on its tip from one bearing to another and back. */
export interface JibPart {
  /** The jib's foot, and its length to the hook. */
  readonly base: Offset;
  readonly length: number;
  /** Screen bearings (radians, 0 = east, clockwise) of the pick-up and of the gap the load is set into. */
  readonly from: number;
  readonly to: number;
  /** Seconds for one round: carry, hold while the seam is welded, swing back empty, pick up again. */
  readonly seconds: number;
  /** The load it carries (a sprite with its pivot at the hook), and the seam it is welded along when set in. */
  readonly load: string;
  readonly seam: readonly Offset[];
}

/** A dish that turns to each of the sector's gates in turn, listening down its lane (M7-STATION-03, the Freeport's mast). */
export interface DishPart {
  readonly sprite: string;
  readonly at: Offset;
  /** Seconds it holds on each gate. */
  readonly seconds: number;
  /**
   * M7-STATION-05: its own aims (station-local) instead of the sector's gates (a telescope following the comet or the
   * living light), and `listen`: within this range of the player's ship it turns to the ship instead (hydrophones).
   */
  readonly aims?: readonly Offset[];
  readonly listen?: number;
}

/** Bubbles rising in a tank's glass (M7-STATION-03, the Freeport's Glubbi tank): inside the box, bottom to top. */
export interface BubblePart {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  /** Seconds a bubble takes to rise. */
  readonly seconds: number;
}

/**
 * A ward gate's aperture (M7-STATION-03, the Ninth): a hexagonal hole in a ward, opened to the hull's measured width
 * plus a margin as a ship comes through it, closed behind it. `readout` is where its width is shown, in whole metres.
 */
export interface AperturePart {
  readonly berth: string;
  /** The gate's centre and the ward's vertex radius (a hexagon with a vertex at the top and the bottom). */
  readonly at: Offset;
  readonly max: number;
  /** Metres added to the hull's width. */
  readonly margin: number;
  readonly readout?: Offset;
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

/**
 * Party lights (M8-ENDGAME A1, docs/design/endgame-side-quests-2026-12.md §2.4, §6.1): while Homecoming's party is on
 * (`side.homecoming.party` set, until `side.homecoming.done`: the guests have gone home), every lamp Dock Nine already has, its beacons, every other
 * lamp of its guide chases and a garland along the bays' lip, burns in a run of festive palette colours that chases along
 * each line. They are drawn
 * after the port's own lamps, so they show over them. Reduce motion holds them all lit. Render only; the flag is read.
 */
export const PARTY_MARK = 'side.homecoming.party';
export const PARTY_OVER = 'side.homecoming.done';
/** Hazard red, ochre, teal, violet, green and brass, tone 3 or 4 (art/style/palette.json). */
export const PARTY_COLOURS: readonly number[] = [0xef8269, 0xe2ad58, 0x74c5b3, 0x8fa0ff, 0xa8c56a, 0xf6e08e];
export function partyLamps(lamps: readonly LampPart[], chases: readonly ChasePart[], garland: readonly Offset[] = []): LampPart[] {
  const points = [...lamps.map((l) => l.at), ...chases.flatMap((c) => c.lamps.filter((_, i) => i % 2 === 0)), ...garland];
  return points.map((at, i) => ({ at, seconds: 1.8, lit: 1, phase: (i % 6) / 6, colour: PARTY_COLOURS[i % PARTY_COLOURS.length]!, pattern: '110100', when: PARTY_MARK, unless: PARTY_OVER }));
}

const NINE_CHASES: ChasePart[] = [
  // Down both booms of each bay, from the tips in to the lip.
  { berth: 'berth.dock-nine.bay-one', lamps: [...chaseAlong(-96, 242, 220, -4)] },
  { berth: 'berth.dock-nine.bay-one', lamps: [...chaseAlong(-6, 242, 220, -4)] },
  { berth: 'berth.dock-nine.bay-two', lamps: [...chaseAlong(6, 242, 220, -4)] },
  { berth: 'berth.dock-nine.bay-two', lamps: [...chaseAlong(96, 242, 220, -4)] },
  // Along the arm's underside from its tip in, and down the pier's face from both ends to the middle.
  { berth: 'berth.dock-nine.long-arm', lamps: Array.from({ length: 19 }, (_, i) => [256 - i * 6, D.arm.y1 + 1] as Offset) },
  { berth: 'berth.dock-nine.breakwater', lamps: chaseAlong(D.pier.x0 - 1, D.pier.y0 + 4, -36, 6) },
  { berth: 'berth.dock-nine.breakwater', lamps: chaseAlong(D.pier.x0 - 1, D.pier.y1 - 4, -24, -6) },
];
const NINE_LAMPS: LampPart[] = [
  { at: [0, D.mast.y0 - 2], seconds: 1.6, lit: 0.25, phase: 0, colour: 0xef8269 },
  { at: [D.arm.cab.x1 - 2, D.arm.cab.y0 + 2], seconds: 2.1, lit: 0.3, phase: 0.4, colour: 0xef8269 },
  { at: [D.pier.x0 + 8, D.pier.y0 + 2], seconds: 2.4, lit: 0.3, phase: 0.2, colour: 0xef8269 },
  { at: [D.pier.x0 + 8, D.pier.y1 - 3], seconds: 2.4, lit: 0.3, phase: 0.7, colour: 0xef8269 },
  { at: [D.block.x0 + 2, D.lipY1 - 1], seconds: 1.2, lit: 0.5, phase: 0, colour: 0xe2ad58 },
  { at: [D.block.x1 - 3, D.lipY1 - 1], seconds: 1.2, lit: 0.5, phase: 0.5, colour: 0xe2ad58 },
];

/** A garland strung along the bays' lip, between its two lamps (party lights only). */
const NINE_GARLAND: Offset[] = Array.from({ length: 25 }, (_, i) => [D.block.x0 + 10 + i * 8, D.lipY1 - 1] as Offset);

/** Dock Nine's moving parts. */
export const DOCK_NINE_KIT: StationKit = {
  sprite: 'station.union.dock-nine-port',
  roof: { sprite: 'station.union.dock-nine-port.roof', at: [D.block.x0, D.block.y0] as Offset },
  doors: D.bays.map((b) => ({ berth: b.berth, sprite: 'station.union.dock-nine-port.door', at: [b.x0, D.doorY0] as Offset, travel: D.doorY1 - D.doorY0 + 2, size: [b.x1 - b.x0, D.doorY1 - D.doorY0 + 1] as Offset })),
  clamps: [
    ...D.arm.clamps.map((x) => ({ berth: 'berth.dock-nine.long-arm', sprite: 'station.union.dock-nine-port.clamp', at: [x, D.arm.y1 + 1] as Offset, dir: Math.PI, rest: 3, reach: 30 })),
    ...D.pier.clamps.map((y) => ({ berth: 'berth.dock-nine.breakwater', sprite: 'station.union.dock-nine-port.clamp', at: [D.pier.x0 - 1, y] as Offset, dir: -Math.PI / 2, rest: 3, reach: 40 })),
  ],
  chases: NINE_CHASES,
  cranes: [{ bridge: 'station.union.dock-nine-port.crane', trolley: 'station.union.dock-nine-port.trolley', box: 'station.union.dock-nine-port.box', fromX: D.yard.x0 + 14, toX: D.yard.x1 - 14, y: D.yard.y0 - 3, topY: D.yard.y0 + 6, bottomY: D.yard.y1 - 12, seconds: 22 }],
  radars: [{ sprite: 'station.union.dock-nine-port.radar', at: D.radar, seconds: 6 }],
  // Its own lamps, then the party lights over them (M8-ENDGAME A1).
  lamps: [...NINE_LAMPS, ...partyLamps(NINE_LAMPS, NINE_CHASES, NINE_GARLAND)],
  // The party (M8-ENDGAME Z1): the garland on the lip down to the guests' horseshoe below the bays (content/sectors.json
  // `contact.*-party`), held in one view while the ship is among them. The box reaches above the lip so the lights sit
  // below the HUD's top cards on a phone, not under them, and round every guest's hull as drawn (Kade's Chimera is the
  // largest). M8-ENDGAME-POLISH-01: it was 473 tall, more than the widest view holds (414), so the bottom guests were cut
  // on a phone; now 388, inside the widest view with the view's margin.
  gathering: { x0: -280, y0: D.lipY1 - 70, x1: 175, y1: 535, near: 180, when: PARTY_MARK, unless: PARTY_OVER },
};

export const STATION_KITS: Readonly<Record<string, StationKit>> = Object.freeze({
  [DOCK_NINE_KIT.sprite]: DOCK_NINE_KIT,
  [CROWN_WATCH_KIT.sprite]: CROWN_WATCH_KIT,
  [CROSSING_CUSTOMS_KIT.sprite]: CROSSING_CUSTOMS_KIT,
  [FOUNDRY_KIT.sprite]: FOUNDRY_KIT,
  [FREEPORT_KIT.sprite]: FREEPORT_KIT,
  [NINTH_KIT.sprite]: NINTH_KIT,
  [HELIX_GATE_KIT.sprite]: HELIX_GATE_KIT,
  [PROCESSION_WATCH_KIT.sprite]: PROCESSION_WATCH_KIT,
  [FARWATCH_LAB_KIT.sprite]: FARWATCH_LAB_KIT,
  [CHARTER_RING_KIT.sprite]: CHARTER_RING_KIT,
  [DEN_KIT.sprite]: DEN_KIT,
  [GATEWATCH_KIT.sprite]: GATEWATCH_KIT,
});

/** Every sprite a kit draws (the content check and the atlas test list them). */
export function kitSprites(kit: StationKit): string[] {
  return [
    kit.sprite,
    ...(kit.roof ? [kit.roof.sprite] : []),
    ...new Set([
      ...kit.doors.map((d) => d.sprite),
      ...kit.clamps.map((c) => c.sprite),
      ...kit.cranes.flatMap((c) => [c.bridge, c.trolley, c.box]),
      ...kit.radars.map((r) => r.sprite),
      ...(kit.shows ?? []).map((s) => s.sprite),
      ...(kit.booms ?? []).map((b) => b.sprite),
      ...(kit.tugs ? [kit.tugs.sprite] : []),
      ...(kit.furnace ? [kit.furnace.sprite] : []),
      ...(kit.jibs ?? []).map((j) => j.load),
      ...(kit.dishes ?? []).map((d) => d.sprite),
    ]),
  ];
}

/** Every berth a kit's parts name (a test checks each exists in content). */
export function kitBerths(kit: StationKit): string[] {
  const lamps = kit.lamps.flatMap((l) => [...(l.berth !== undefined ? [{ berth: l.berth }] : []), ...(l.weld !== undefined ? [{ berth: l.weld }] : [])]);
  return [...new Set([...kit.doors, ...kit.clamps, ...kit.chases, ...(kit.slits ?? []), ...(kit.scans ?? []), ...(kit.curtains ?? []), ...(kit.booms ?? []), ...(kit.hoses ?? []), ...(kit.claws ?? []), ...(kit.lines ?? []), ...(kit.apertures ?? []), ...lamps].map((p) => p.berth))];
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
  /** Claw reach (to the hub) each berth's moored or locking ship needs, by berth; a rock claw's need is in `rock`. */
  readonly clawNeed: ReadonlyMap<string, number>;
  /** The rock the player's ship holds at its berth (station-local centre and radius), for a claw that grips rocks. */
  readonly rock: { readonly berth: string; readonly x: number; readonly y: number; readonly r: number } | null;
  /** The size and heading of the hull in each berth that has one (hoses reach its side; M7-STATION-01). */
  readonly hullSize: ReadonlyMap<string, { readonly size: readonly [number, number]; readonly heading: number }>;
  readonly still: boolean;
  /** M7-STATION-01: the player's ship here (station-local), and whether a state mark holds. */
  readonly player: CuePlayer | null;
  readonly holds: (mark: string) => boolean;
  /**
   * M7-STATION-03: the berth this station would give the player now, in its dock reach and not yet docking (the
   * Freeport lights the free spar nearest you). Read by the scene from the domain's own choice (`berthFor`).
   */
  readonly offered?: string | null;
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
 * Whether a lamp is lit at time t (still: lit). A counting lamp blinks `count` times inside its lit share (M7-STATION-02).
 * With `cues` (M7-STATION-01): dark while its mark says so, or, for the player's lamp, while the player is not here; a
 * pattern blinks step by step. A welding lamp (`weld`, M7-STATION-04) is dark when still and while the player uses its berth.
 */
export function lampLit(lamp: LampPart, t: number, still: boolean, cues?: Pick<StationCues, 'holds' | 'player'>): boolean {
  if (cues !== undefined && (!shown(lamp, cues) || (lamp.forPlayer === true && cues.player === null))) return false;
  // A welding arc (M7-STATION-04): no sparks under Reduce motion, none on the player's own hull.
  if (lamp.weld !== undefined && (still || cues?.player?.berth === lamp.weld)) return false;
  if (lamp.onlyInUse === true) return false;
  if (still) return true;
  const u = (((t / lamp.seconds + lamp.phase) % 1) + 1) % 1;
  if (lamp.pattern !== undefined && lamp.pattern.length > 0) return lamp.pattern[Math.min(lamp.pattern.length - 1, Math.floor(u * lamp.pattern.length))] === '1';
  if (u >= lamp.lit) return false;
  const n = lamp.count ?? 1;
  return n <= 1 || Math.floor((u / lamp.lit) * (2 * n - 1)) % 2 === 0;
}

/** Whether a lamp burns now: steady while its berth is in use, else as `lampLit`. */
export function lampOn(lamp: LampPart, cues: StationCues): boolean {
  if (lamp.berth !== undefined && (cues.cleared.has(lamp.berth) || cues.moored.has(lamp.berth) || cues.approaching.has(lamp.berth) || cues.offered === lamp.berth)) return true;
  return lampLit(lamp, cues.t, cues.still, cues);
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
  const pushing = !still && player !== null && player.kind === 'dock' && player.x !== undefined && player.y !== undefined && (berthKind === 'hangar' || berthKind === 'bay') && ((player.phase === 'lineup' && player.u > 0.35) || player.phase === 'enter' || player.phase === 'lock');
  if (!pushing || player === null || player.x === undefined || player.y === undefined) return { targets: parked, pushing: false };
  const sx = player.x;
  const sy = player.y;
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
  holds: (mark: string) => boolean = () => false,
): StationCues {
  const approaching = new Map<string, number>();
  const mooredSet = new Set<string>();
  const cleared = new Set<string>();
  const clampNeed = new Map<string, number>();
  const clawNeed = new Map<string, number>();
  let rock: StationCues['rock'] = null;
  const hullSize = new Map<string, { readonly size: readonly [number, number]; readonly heading: number }>();
  let cuePlayer: CuePlayer | null = null;
  const reachTo = (part: { readonly at: Offset; readonly dir: number } | undefined, berth: CueBerth, heading: number, size: readonly [number, number]): number | undefined => {
    if (!part) return undefined;
    const ux = Math.sin(part.dir);
    const uy = -Math.cos(part.dir);
    const to = (berth.x - part.at[0]) * ux + (berth.y - part.at[1]) * uy;
    return to - halfExtent(size, heading, part.dir);
  };
  const need = (berth: CueBerth, heading: number, size: readonly [number, number]): void => {
    hullSize.set(berth.id, { size, heading });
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
      if (player.kind !== null) cuePlayer = { berth: b.id, kind: player.kind, phase: player.phase, u: player.u, x: (player.x ?? station.x + b.x) - station.x, y: (player.y ?? station.y + b.y) - station.y, heading: player.heading, size: player.size };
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
  return { t, approaching, moored: mooredSet, cleared, clampNeed, clawNeed, rock, hullSize, still, player: cuePlayer, holds };
}

/*
 * Parts M7-STATION-03 adds (the Freeport and the Ninth; each optional on a kit, each tested in
 * tests/unit/station-parts-03.test.ts):
 * - **Lines:** a mooring line from a spar's tip snaps across to the nose of a ship tying up, ripples as it pulls tight
 *   and hangs straight while it is moored; it slackens on release. Reduce motion: a straight line.
 * - **Jibs:** a salvage crane swings a cut hull section into the scaffold gap, holds it while the seam is welded (sparks),
 *   and swings it out a little to check the fit. Reduce motion: parked in the gap, holding the section, no sparks.
 * - **Dishes:** a dish turns to each gate in turn (it reads the lanes' news). Reduce motion: still, facing north.
 * - **Bubbles:** bubbles rise in a tank's glass (a Glubbi lives in it). Reduce motion: none.
 * - **Apertures:** a hexagonal hole opens in a ward to the hull's measured width plus a margin as a ship comes through
 *   and closes behind it, the width read out in metres, a ripple where the hull crosses the ward. Reduce motion: open
 *   while the ship passes, the number shown, one flash ring.
 * - **Offered berth:** a lamp may stay dark until its berth is in use or offered to the player (`onlyInUse`).
 */

/** Whether a berth's hull is the player's in a phase this part answers, and where it is (station-local). */
function hullAt(berth: string, at: { readonly x: number; readonly y: number } | undefined, cues: StationCues): { x: number; y: number; heading: number; size: readonly [number, number]; player: boolean } | null {
  const p = cues.player;
  if (p !== null && p.berth === berth) return { x: p.x, y: p.y, heading: p.heading, size: p.size, player: true };
  const h = cues.hullSize.get(berth);
  if (at !== undefined && h !== undefined && cues.moored.has(berth)) return { x: at.x, y: at.y, heading: h.heading, size: h.size, player: false };
  return null;
}

/**
 * A mooring line now (M7-STATION-03): from its spar's tip toward the nose of the hull tied up at its berth (`berth` is
 * that berth's point, station-local), how far it has run out (0..1) and how far its middle bows (whole units, a ripple
 * that dies away as it pulls tight). Null while nothing is tied up there.
 */
export function linePose(line: LinePart, berth: { readonly x: number; readonly y: number } | undefined, cues: StationCues): { to: Offset; run: number; bow: number } | null {
  const hull = hullAt(line.berth, berth, cues);
  if (hull === null) return null;
  const half = hull.size[1] / 2;
  const to: Offset = [Math.round(hull.x + Math.sin(hull.heading) * half) + 0, Math.round(hull.y - Math.cos(hull.heading) * half) + 0];
  if (!hull.player) return { to, run: 1, bow: cues.still ? 0 : 1 };
  const p = cues.player!;
  if (p.kind === 'docked' || p.phase === 'done') return p.kind === 'undock' ? null : { to, run: 1, bow: cues.still ? 0 : 1 };
  if (p.kind === 'dock') {
    if (p.phase !== 'lock') return null;
    if (cues.still) return { to, run: 1, bow: 0 };
    // Snapped across in the first third of the lock, then it pulls tight: a ripple that dies away.
    const run = Math.min(1, p.u / 0.35);
    const k = Math.max(0, (p.u - 0.35) / 0.65);
    return { to, run, bow: run < 1 ? 0 : Math.round(3 * (1 - k) * Math.sin(cues.t * 18)) };
  }
  // Leaving: it slackens and sags as the clamps let go, and is cast off as the ship backs out.
  if (p.phase === 'release') return { to, run: 1, bow: cues.still ? 0 : 2 + Math.round(p.u * 2) };
  return null;
}

/**
 * A salvage crane's jib at time t (M7-STATION-03): its bearing, and whether the seam is being welded (sparks). It swings
 * the section in, holds it while the seam is welded, swings it out a little to check the fit and waits. Still: in the
 * gap, no sparks.
 */
export function jibPose(jib: JibPart, t: number, still: boolean): { angle: number; welding: boolean } {
  const span = Math.atan2(Math.sin(jib.to - jib.from), Math.cos(jib.to - jib.from));
  if (still) return { angle: jib.to, welding: false };
  const u = (((t / jib.seconds) % 1) + 1) % 1;
  const ease = (v: number): number => v * v * (3 - 2 * v);
  if (u < 0.25) return { angle: jib.from + span * ease(u / 0.25), welding: false };
  if (u < 0.65) return { angle: jib.to, welding: u > 0.3 && u < 0.6 };
  if (u < 0.85) return { angle: jib.to - span * 0.6 * ease((u - 0.65) / 0.2), welding: false };
  return { angle: jib.from + span * 0.4 * ease((u - 0.85) / 0.15), welding: false };
}

/** The jib's hook (station-local, whole units) at a bearing. */
export function jibTip(jib: JibPart, angle: number): Offset {
  return [Math.round(jib.base[0] + Math.cos(angle) * jib.length), Math.round(jib.base[1] + Math.sin(angle) * jib.length)];
}

/** Welding sparks along the seam at time t: a few whole-unit points, none when not welding. */
export function seamSparks(jib: JibPart, t: number, welding: boolean): Offset[] {
  if (!welding || jib.seam.length === 0) return [];
  const step = Math.floor(t * 12);
  const out: Offset[] = [];
  for (let i = 0; i < 3; i++) {
    const s = jib.seam[(step * 5 + i * 7) % jib.seam.length]!;
    out.push([s[0] + ((step + i) % 3) - 1, s[1] + ((step * 2 + i) % 3) - 1]);
  }
  return out;
}

/** The heading a dish wants (radians, 0 = north): toward each of `aims` (station-local) in turn. Still or none: north. */
export function dishHeading(dish: DishPart, aims: readonly Offset[], t: number, still: boolean): number {
  if (still || aims.length === 0) return 0;
  const [x, y] = aims[Math.floor(t / dish.seconds) % aims.length]!;
  return Math.atan2(x - dish.at[0], -(y - dish.at[1]));
}

/** Bubbles in a tank at time t (station-local whole units): five, each rising bottom to top, a little wobble. Still: none. */
export function bubblePoints(tank: BubblePart, t: number, still: boolean): Offset[] {
  if (still) return [];
  const w = tank.x1 - tank.x0 + 1;
  const out: Offset[] = [];
  for (let i = 0; i < 5; i++) {
    const age = t / tank.seconds + i / 5;
    const u = age - Math.floor(age);
    const lane = (Math.floor(age) * 3 + i * 5) % w;
    const x = tank.x0 + lane + (Math.floor(u * 6) % 2);
    out.push([Math.min(tank.x1, x), Math.round(tank.y1 - (tank.y1 - tank.y0) * u)]);
  }
  return out;
}

/** Whether (x, y) from a hexagon's centre is inside it (vertex radius r, vertices at the top and the bottom). */
export function inWardHex(x: number, y: number, r: number): boolean {
  const ax = Math.abs(x);
  return ax <= (r * Math.sqrt(3)) / 2 && ax / Math.sqrt(3) + Math.abs(y) <= r;
}

/**
 * A ward gate's aperture now (M7-STATION-03): the hole's vertex radius it wants (0 shut), the width it reads out in
 * metres (null: nothing to show yet), and the ripple where a hull crosses the ward (0..1 out from the hole to the frame;
 * null none). The player's hull: open from late in the line-up through the enter, shut once it locks; open on release
 * and the way out, shut as it turns away. Traffic at the berth: open as wide as it goes. Still: the same, the ripple a
 * single flash at the frame.
 */
export function apertureWanted(ap: AperturePart, cues: StationCues): { open: number; width: number | null; ripple: number | null } {
  const p = cues.player;
  const hole = (metres: number): number => Math.min(ap.max, metres / 2 / Math.cos(Math.PI / 6));
  if (p !== null && p.berth === ap.berth) {
    const width = Math.round(p.size[0]) + ap.margin;
    const crossing = (p.kind === 'dock' && p.phase === 'enter' && p.u < 0.6) || (p.kind === 'undock' && p.phase === 'out' && p.u < 0.6);
    const open = (p.kind === 'dock' && ((p.phase === 'lineup' && p.u > 0.55) || p.phase === 'enter')) || (p.kind === 'undock' && (p.phase === 'release' || p.phase === 'out'));
    return { open: open ? hole(width) : 0, width, ripple: crossing ? (cues.still ? 1 : p.u / 0.6) : null };
  }
  if ((cues.approaching.get(ap.berth) ?? 0) > 0.35) return { open: ap.max, width: Math.floor(ap.max * Math.sqrt(3)), ripple: null };
  return { open: 0, width: null, ripple: null };
}

/*
 * Parts M7-STATION-05 adds (Procession Watch and Farwatch Lab; each optional on a kit, each tested in
 * tests/unit/station-parts-05.test.ts). All are drawn in whole pixels from palette colours, under the ships:
 * - **Breaths:** a buoyancy sac swells by a pixel and settles, slowly, each a little out of step with the others (they
 *   trim the hall level in the comet's outflow). Reduce motion: settled, no swell.
 * - **Ribbons:** a ribbon vane trails from a sac and ripples (it reads the tail's direction); a garden frond sways in the
 *   dome's air. Reduce motion: hanging straight.
 * - **Fans:** a fan of feather vanes at a mast's head opens while the mast sings and folds between songs. Reduce
 *   motion: open and still.
 * - **Walkers:** small figures cross a ring of lit windows (people work here). Reduce motion: empty lit windows.
 * - **Dishes** may keep their own aims (a telescope) or turn to the player's ship nearby (`listen`: hydrophones).
 * - **Soft rams:** a clamp may be a padded arm (`ram: 'soft'`): it closes round a hull without a clang.
 * - **The docking view** may aim off a berth (`dockCamera`): the Ninth's Inner Landing keeps the tower in view.
 */

/** A buoyancy sac's breathing (M7-STATION-05, Procession Watch). */
export interface BreathPart {
  /** The sac's centre and its drawn radius; the swell is a rim one pixel out. */
  readonly at: Offset;
  readonly r: number;
  readonly seconds: number;
  readonly phase: number;
}

/** A ribbon vane or frond (M7-STATION-05): it hangs from `from` along `dir` (radians, 0 = north, clockwise). */
export interface RibbonPart {
  readonly from: Offset;
  readonly dir: number;
  readonly length: number;
  /** How far its tip swings to each side (whole units), and how long one ripple takes. */
  readonly amp: number;
  readonly seconds: number;
  readonly phase: number;
  /** Its colours, root to tip (palette colours). */
  readonly colours: readonly number[];
}

/** A fan of vanes at a mast's head (M7-STATION-05, Procession Watch's feather vanes). */
export interface FanPart {
  readonly at: Offset;
  readonly vanes: number;
  readonly length: number;
  /** The fan's half spread folded and open (radians either side of north), and its song: period and singing share. */
  readonly folded: number;
  readonly open: number;
  readonly seconds: number;
  readonly sing: number;
  /** Each vane's colours, root to tip (palette colours). */
  readonly colours: readonly number[];
}

/** Figures crossing a ring of windows (M7-STATION-05): `count` walkers on the ring of radius `r` about `at`. */
export interface WalkerPart {
  readonly at: Offset;
  readonly r: number;
  readonly count: number;
  /** Seconds a walker takes round the ring. */
  readonly seconds: number;
  readonly colour: number;
}

/** How far a sac swells now, 0 (settled) or 1 (a pixel out): out for the first share of its breath. Still: settled. */
export function breathSwell(b: BreathPart, t: number, still: boolean): 0 | 1 {
  if (still) return 0;
  const u = (((t / b.seconds + b.phase) % 1) + 1) % 1;
  return u < 0.45 ? 1 : 0;
}

/**
 * The points of a ribbon now (station-local whole units, root first): along its hang with a ripple that grows toward the
 * tip. Still: straight.
 */
export function ribbonPoints(r: RibbonPart, t: number, still: boolean): Offset[] {
  const ux = Math.sin(r.dir);
  const uy = -Math.cos(r.dir);
  const out: Offset[] = [];
  for (let s = 0; s <= r.length; s++) {
    const k = s / Math.max(1, r.length);
    const side = still ? 0 : r.amp * k * Math.sin(Math.PI * 2 * (t / r.seconds + r.phase) - k * 4);
    const p: Offset = [Math.round(r.from[0] + ux * s - uy * side) + 0, Math.round(r.from[1] + uy * s + ux * side) + 0];
    const last = out[out.length - 1];
    if (last === undefined || last[0] !== p[0] || last[1] !== p[1]) out.push(p);
  }
  return out;
}

/** Whether a fan's mast is singing at time t (the first `sing` share of each period). Still: singing (open). */
export function fanSinging(f: FanPart, t: number, still: boolean): boolean {
  if (still) return true;
  const u = (((t / f.seconds) % 1) + 1) % 1;
  return u < f.sing;
}

/** A fan's half spread now (radians): it opens over half a second as the song starts and folds as it ends. Still: open. */
export function fanSpread(f: FanPart, t: number, still: boolean): number {
  if (still) return f.open;
  const k = ((t % f.seconds) + f.seconds) % f.seconds;
  const end = f.seconds * f.sing;
  const open = k < end ? Math.min(1, k / 0.5) * Math.min(1, (end - k) / 0.5) : 0;
  return f.folded + (f.open - f.folded) * open;
}

/** Each vane's line (root, tip), station-local whole units, fanned symmetrically about north. */
export function fanVanes(f: FanPart, spread: number): [Offset, Offset][] {
  return Array.from({ length: f.vanes }, (_, i) => {
    const a = f.vanes === 1 ? 0 : -spread + (2 * spread * i) / (f.vanes - 1);
    // The middle vanes are a little longer: a fan, not a comb.
    const len = f.length - Math.round(Math.abs(a) * 4);
    // Rounded away from north the same on both sides, so the fan is an exact pixel mirror.
    const dx = Math.sign(a) * Math.round(Math.abs(Math.sin(a) * len));
    return [f.at, [f.at[0] + dx + 0, Math.round(f.at[1] - Math.cos(a) * len) + 0]] as [Offset, Offset];
  });
}

/** Where the walkers are now (station-local whole units). Still: none (the windows are lit and empty). */
export function walkerPoints(w: WalkerPart, t: number, still: boolean): Offset[] {
  if (still) return [];
  return Array.from({ length: w.count }, (_, i) => {
    // Half walk one way round, half the other, each at its own pace.
    const dir = i % 2 === 0 ? 1 : -1;
    const a = dir * Math.PI * 2 * (t / (w.seconds * (1 + i * 0.17)) + i / w.count);
    return [Math.round(w.at[0] + Math.cos(a) * w.r) + 0, Math.round(w.at[1] + Math.sin(a) * w.r) + 0] as Offset;
  });
}

/**
 * The heading a dish wants (radians, 0 = north), M7-STATION-05: a listening dish turns to the player's ship when it is
 * within `listen`; else a dish with its own aims takes them in turn, and the others the scene's (the sector's gates).
 * Still: north.
 */
export function dishWant(dish: DishPart, sceneAims: readonly Offset[], player: Offset | null, t: number, still: boolean): number {
  if (still) return 0;
  if (dish.listen !== undefined && player !== null && Math.hypot(player[0] - dish.at[0], player[1] - dish.at[1]) <= dish.listen) return Math.atan2(player[0] - dish.at[0], -(player[1] - dish.at[1]));
  return dishHeading(dish, dish.aims ?? sceneAims, t, false);
}

/** Where the docking view aims for a berth of this kit: station-local units added to the berth point (none: [0, 0]). */
export function dockCameraOffset(kit: StationKit | undefined, berth: string | null): Offset {
  return kit?.dockCamera?.find((c) => c.berth === berth)?.offset ?? [0, 0];
}
