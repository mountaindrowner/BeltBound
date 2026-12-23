import { SIM_HZ } from './clock.ts';
import type { BandDef, Content, SectorDef } from './content-types.ts';
import type { GameEvent, GameState } from './state.ts';

/**
 * Moving hazard bands (masterplan 5.1 "pilot through moving hazard bands"; v1.0 §3 Pale "timed mega-haul,
 * navigation"). A band is a strip of comet ice or debris that sweeps right across its sector on a fixed schedule
 * of active time (the tick), so where it is follows from the tick alone: no state, nothing random, the same for
 * every replay and every save. Each cycle has three parts:
 *
 * - **incoming** for `warnSeconds`: the telegraph (HUD warning, edge marker, the map shows its path and lanes);
 * - **sweeping**: it crosses the sector from edge to edge at `speed`;
 * - **idle** for the rest of the period.
 *
 * Inside a sweeping band a ship burns (shields first, then hull, like a heat vent) and loses `slowPermille` of its
 * speed and thrust. Each band has safe **lanes**: openings along its length, fixed corridors parallel to its travel,
 * so a pilot who reads the map can always fly through or wait in one (content validation guarantees a lane wide
 * enough for the largest hull). A docked ship is never touched. Losing the hull here is an ordinary loss (tow).
 *
 * M8-ENGINE: an `arc` band (the Heart Chamber's energy arcs) follows exactly these rules; only its drawing differs (a
 * crackling line). A band with `quietWith` is quiet while that flag is set: left out of its sector's bands entirely
 * (no warning, no sweep, no burn, nothing drawn). Callers pass the state's flags; without them every band is live.
 */

export type BandPhase = 'incoming' | 'sweeping' | 'idle';

export interface BandStatus {
  readonly band: BandDef;
  readonly phase: BandPhase;
  /** Seconds until it enters (incoming), until it has crossed (sweeping), or until its next warning (idle). */
  readonly seconds: number;
  /** Its centre line's position along its travel, world units from the sector centre (meaningful while sweeping; the entry edge before). */
  readonly position: number;
  /** Half the sector's extent along its travel and across it. */
  readonly along: number;
  readonly across: number;
  /** The compass point it comes from, e.g. "the north-west". */
  readonly from: string;
}

const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'] as const;

/** Unit vector of travel (heading 0 = north, i.e. −y; clockwise) and the unit vector across the band. */
export function bandAxes(heading: number): { readonly dx: number; readonly dy: number; readonly nx: number; readonly ny: number } {
  const dx = Math.sin(heading);
  const dy = -Math.cos(heading);
  return { dx, dy, nx: -dy, ny: dx };
}

/** Half extents of a sector rectangle along a band's travel and across it. */
export function bandExtents(band: Pick<BandDef, 'heading'>, sector: Pick<SectorDef, 'halfWidth' | 'halfHeight'>): { readonly along: number; readonly across: number } {
  const a = bandAxes(band.heading);
  return { along: Math.abs(a.dx) * sector.halfWidth + Math.abs(a.dy) * sector.halfHeight, across: Math.abs(a.nx) * sector.halfWidth + Math.abs(a.ny) * sector.halfHeight };
}

/** Ticks a sweep takes: from wholly outside one edge to wholly outside the other. */
export function sweepTicks(band: BandDef, sector: Pick<SectorDef, 'halfWidth' | 'halfHeight'>): number {
  const { along } = bandExtents(band, sector);
  return Math.ceil(((2 * along + band.width) / band.speed) * SIM_HZ);
}

/** The compass word for where a band comes from (the opposite of its travel). */
export function bandOrigin(heading: number): string {
  const turn = (((heading + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  return `the ${COMPASS[Math.round(turn / (Math.PI / 4)) % 8]!}`;
}

/** Where a band is in its cycle at `tick`. Pure: the tick, the band and its sector decide everything. */
export function bandStatus(band: BandDef, sector: Pick<SectorDef, 'halfWidth' | 'halfHeight'>, tick: number): BandStatus {
  const period = band.periodSeconds * SIM_HZ;
  const warn = band.warnSeconds * SIM_HZ;
  const sweep = sweepTicks(band, sector);
  const t = (((tick + band.offsetSeconds * SIM_HZ) % period) + period) % period;
  const { along, across } = bandExtents(band, sector);
  const start = -(along + band.width / 2);
  const from = bandOrigin(band.heading);
  if (t < warn) return { band, phase: 'incoming', seconds: (warn - t) / SIM_HZ, position: start, along, across, from };
  if (t < warn + sweep) return { band, phase: 'sweeping', seconds: (warn + sweep - t) / SIM_HZ, position: start + (band.speed * (t - warn)) / SIM_HZ, along, across, from };
  return { band, phase: 'idle', seconds: (period - t) / SIM_HZ, position: start, along, across, from };
}

/** Flags as the bands read them (a band's `quietWith`). */
export type BandFlags = Readonly<Record<string, true | undefined>>;

/** A band is quiet (does nothing) while its `quietWith` flag is set. */
export const bandQuiet = (band: Pick<BandDef, 'quietWith'>, flags: BandFlags | undefined): boolean => band.quietWith !== null && flags?.[band.quietWith] === true;

/** The live bands of a sector (content keeps them by id; dormant ones were never loaded; quiet ones are left out). */
export function bandsIn(content: Content, sectorId: string, flags?: BandFlags): readonly BandDef[] {
  const out: BandDef[] = [];
  for (const b of content.bands.values()) if (b.sector === sectorId && !bandQuiet(b, flags)) out.push(b);
  return out;
}

/** True when (x, y) lies in one of the band's safe lanes. */
export function inLane(band: BandDef, x: number, y: number): boolean {
  const a = bandAxes(band.heading);
  const v = x * a.nx + y * a.ny;
  return band.lanes.some((l) => Math.abs(v - l.at) <= l.width / 2);
}

/** The sweeping band of this sector covering (x, y) outside its lanes, or null. */
export function bandAt(content: Content, sectorId: string, tick: number, x: number, y: number, flags?: BandFlags): BandDef | null {
  const sector = content.sectors.get(sectorId);
  if (!sector) return null;
  for (const band of bandsIn(content, sectorId, flags)) {
    const st = bandStatus(band, sector, tick);
    if (st.phase !== 'sweeping') continue;
    const a = bandAxes(band.heading);
    const u = x * a.dx + y * a.dy;
    if (Math.abs(u - st.position) <= band.width / 2 && !inLane(band, x, y)) return band;
  }
  return null;
}

/** Speed and thrust factor (permille) for a ship at (x, y) now: 1000 outside every band. */
export function bandSlowPermille(content: Content, state: Pick<GameState, 'sectorId' | 'tick' | 'dockedAt' | 'flags'>, x: number, y: number): number {
  if (state.dockedAt !== null) return 1000;
  const band = bandAt(content, state.sectorId, state.tick, x, y, state.flags);
  return band === null ? 1000 : 1000 - band.slowPermille;
}

/** Milli-points a band deals in one tick (at least one). */
export const bandBurn = (band: BandDef): number => Math.max(1, Math.floor((band.damagePerSecond * 1000) / SIM_HZ));

/**
 * One tick of the bands in the ship's sector. Telegraphs: a `BandWarning` the tick a band's warning starts (and
 * when you arrive in a sector while one is already incoming). The ship inside a sweeping band burns, shields
 * first; `BandEntered` once on the way in. A feeding creature with ice plates in a band regrows them.
 * `before` is the state at the start of the tick.
 */
export function stepBands(content: Content, before: GameState, state: GameState, events: GameEvent[]): GameState {
  const bands = bandsIn(content, state.sectorId, state.flags);
  if (bands.length === 0) return state;
  const sector = content.sectors.get(state.sectorId)!;
  let s = state;
  for (const band of bands) {
    const st = bandStatus(band, sector, s.tick);
    const arrived = before.sectorId !== s.sectorId;
    const startsNow = st.phase === 'incoming' && Math.abs(st.seconds - band.warnSeconds) < 1e-9;
    if (st.phase === 'incoming' && (startsNow || arrived)) events.push({ type: 'BandWarning', band: band.id, seconds: Math.ceil(st.seconds), from: st.from });
    if (st.phase === 'idle' && bandStatus(band, sector, s.tick - 1).phase === 'sweeping' && !arrived) events.push({ type: 'BandCleared', band: band.id });
  }
  if (s.dockedAt === null) {
    const band = bandAt(content, s.sectorId, s.tick, s.ship.x, s.ship.y, s.flags);
    if (band !== null) {
      const was = before.sectorId === s.sectorId && before.dockedAt === null ? bandAt(content, before.sectorId, before.tick, before.ship.x, before.ship.y, before.flags) : null;
      if (was?.id !== band.id) events.push({ type: 'BandEntered', band: band.id });
      let burn = bandBurn(band);
      let { shield, hull } = s.combat;
      const fromShield = Math.min(shield, burn);
      shield -= fromShield;
      burn -= fromShield;
      hull = Math.max(0, hull - burn);
      s = { ...s, combat: { ...s.combat, shield, hull, lastHitTick: s.tick } };
    }
  }
  // A creature that feeds on the comet's ice regrows its plates while a band washes over it.
  const enemy = s.encounter.enemy;
  if (enemy !== null) {
    const def = content.enemies.get(enemy.def);
    const phase = def?.boss?.phases[Math.min(enemy.phase, def.boss.phases.length - 1)] ?? null;
    if (def && phase?.plates?.feedsOnBands) {
      const band = bandAt(content, s.sectorId, s.tick, enemy.x, enemy.y, s.flags);
      const cracked = enemy.generatorDownUntilTick > s.tick || enemy.generator > 0;
      if (band !== null && cracked) {
        // Said once when it matters (shattered plates, or a good crack undone), not every tick the meter twitches.
        if (enemy.generatorDownUntilTick > s.tick || enemy.generator * 4 >= phase.plates.strength * 1000) events.push({ type: 'PlatesRegrown', enemy: enemy.id, band: band.id });
        s = { ...s, encounter: { ...s.encounter, enemy: { ...enemy, generator: 0, generatorDownUntilTick: 0 } } };
      }
    }
  }
  return s;
}
